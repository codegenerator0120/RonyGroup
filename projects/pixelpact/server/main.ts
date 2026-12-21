// Serves the game and runs online rooms on one port.
//   npm run dev    Vite in middleware mode (hot reload)
//   npm start      the built game from ./dist
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocketServer, type WebSocket } from "ws";
import { Rooms } from "./rooms.ts";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const dev = process.argv.includes("--dev");
const port = Number(process.env.PORT) || 3400;

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml",
  ".png": "image/png", ".woff2": "font/woff2", ".woff": "font/woff", ".json": "application/json",
  ".webmanifest": "application/manifest+json", ".ico": "image/x-icon", ".txt": "text/plain",
};

async function serveStatic(req: IncomingMessage, res: ServerResponse) {
  const dist = join(root, "dist");
  const url = new URL(req.url ?? "/", "http://x");
  let path = normalize(join(dist, decodeURIComponent(url.pathname)));
  if (!path.startsWith(dist)) return void res.writeHead(403).end();
  try {
    if ((await stat(path)).isDirectory()) path = join(path, "index.html");
  } catch {
    path = join(dist, "index.html"); // single page: unknown paths get the game
  }
  try {
    const body = await readFile(path);
    const immutable = path.includes(`${join("dist", "assets")}`);
    res.writeHead(200, {
      "content-type": TYPES[extname(path)] ?? "application/octet-stream",
      "cache-control": immutable ? "public, max-age=31536000, immutable" : "no-cache",
      "x-content-type-options": "nosniff",
    });
    res.end(body);
  } catch {
    res.writeHead(404).end("Not found");
  }
}

const server = createServer();
let handler: (req: IncomingMessage, res: ServerResponse) => void = serveStatic;

if (dev) {
  const { createServer: createVite } = await import("vite");
  const vite = await createVite({ root, server: { middlewareMode: true, hmr: { server } }, appType: "spa" });
  handler = (req, res) => vite.middlewares(req, res);
}

server.on("request", (req, res) => {
  if (req.url === "/healthz") return void res.writeHead(200, { "content-type": "text/plain" }).end("ok");
  handler(req, res);
});

// Online rooms on /ws.
const rooms = new Rooms();
const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 });
server.on("upgrade", (req, socket, head) => {
  if (new URL(req.url ?? "/", "http://x").pathname !== "/ws") return; // e.g. Vite's hot reload
  wss.handleUpgrade(req, socket, head, (ws) => wss.emit("connection", ws));
});

wss.on("connection", (ws: WebSocket) => {
  const client = rooms.connect((msg) => {
    if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg));
  });
  // Up to 30 messages a second, in bursts of 60.
  let tokens = 60;
  let last = Date.now();
  let alive = true;
  ws.on("pong", () => (alive = true));
  ws.on("message", (data) => {
    const t = Date.now();
    tokens = Math.min(60, tokens + ((t - last) / 1000) * 30);
    last = t;
    if (tokens < 1) return;
    tokens -= 1;
    client.message(String(data));
  });
  ws.on("close", () => client.close());
  const beat = setInterval(() => {
    if (!alive) return ws.terminate();
    alive = false;
    ws.ping();
  }, 30_000);
  ws.on("close", () => clearInterval(beat));
});
setInterval(() => rooms.sweep(), 60_000).unref();

server.listen(port, () => console.log(`Pixel Pact on http://localhost:${port}${dev ? " (dev)" : ""}`));
