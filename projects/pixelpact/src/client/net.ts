// The online connection: one WebSocket to /ws, reconnecting to the same room and seat if it drops.
import type { ClientMsg, ServerMsg } from "../../server/rooms.ts";
import type { Who } from "../game/engine.ts";

export class Net {
  ws: WebSocket | null = null;
  code: string | null = null;
  you: Who | null = null;
  closed = false;
  private queue: ClientMsg[] = [];
  private retry = 0;
  onMessage: (m: ServerMsg) => void = () => {};
  onStatus: (s: "connecting" | "open" | "lost") => void = () => {};

  open() {
    this.closed = false;
    const url = `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`;
    this.onStatus("connecting");
    const ws = new WebSocket(url);
    this.ws = ws;
    ws.onopen = () => {
      this.retry = 0;
      this.onStatus("open");
      if (this.code) ws.send(JSON.stringify({ t: "join", code: this.code, want: this.you ?? undefined }));
      for (const m of this.queue.splice(0)) ws.send(JSON.stringify(m));
    };
    ws.onmessage = (e) => {
      let m: ServerMsg;
      try {
        m = JSON.parse(String(e.data));
      } catch {
        return;
      }
      if (m.t === "room") {
        this.code = m.code;
        this.you = m.you;
      }
      this.onMessage(m);
    };
    ws.onclose = () => {
      if (this.ws !== ws || this.closed) return;
      this.onStatus("lost");
      const wait = Math.min(8000, 500 * 2 ** this.retry++);
      setTimeout(() => !this.closed && this.open(), wait);
    };
  }

  send(m: ClientMsg) {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m));
    else this.queue.push(m);
  }

  close() {
    this.closed = true;
    this.code = null;
    this.you = null;
    this.queue = [];
    this.ws?.close();
    this.ws = null;
  }
}
