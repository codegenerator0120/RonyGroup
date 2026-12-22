// Online rooms. The server is the referee: every move is checked with the same engine the players run,
// then sent to both players in one order, so their games can never drift apart.
import { DIRS, Game, parseLevel, type Dir, type LevelDef, type Op, type Who } from "../src/game/engine.ts";
import { LEVELS } from "../src/game/levels.ts";

export type ClientMsg =
  | { t: "create"; level?: string }
  | { t: "join"; code: string; want?: Who }
  | { t: "move"; dir: Dir }
  | { t: "undo" }
  | { t: "restart" }
  | { t: "level"; level: string }
  | { t: "custom"; def: LevelDef } // an Endless round built by a player's browser
  | { t: "ping"; at: number };

export type ServerMsg =
  | { t: "room"; code: string; you: Who; level: string; def?: LevelDef; ops: Op[]; peers: [boolean, boolean] }
  | { t: "op"; op: Op }
  | { t: "level"; level: string; def?: LevelDef }
  | { t: "peers"; peers: [boolean, boolean] }
  | { t: "ping"; who: Who; at: number }
  | { t: "error"; error: "not_found" | "full" | "bad" | "busy" };

type Send = (msg: ServerMsg) => void;
type Room = { code: string; level: string; def?: LevelDef; game: Game; ops: Op[]; seats: [Send | null, Send | null]; idleSince: number };

const LETTERS = "BCDFGHJKLMNPQRSTVWXZ";
const MAX_ROOMS = 1000;
const MAX_OPS = 5000;
const IDLE_MS = 10 * 60 * 1000;

const levelById = (id: string) => LEVELS.find((l) => l.id === id);

/** Checks a level sent by a player: the right shape, a sane size, only known tiles, and it parses. */
export function checkCustom(v: unknown): LevelDef | null {
  if (!v || typeof v !== "object") return null;
  const d = v as Record<string, unknown>;
  if (typeof d.id !== "string" || !/^e\d{1,4}-\d{1,10}$/.test(d.id)) return null;
  if (typeof d.name !== "string" || d.name.length > 40 || !/^[\w ]+$/.test(d.name)) return null;
  if (!Number.isInteger(d.par) || (d.par as number) < 1 || (d.par as number) > 500) return null;
  if (!Array.isArray(d.map) || d.map.length < 3 || d.map.length > 20) return null;
  if (!d.map.every((r) => typeof r === "string" && r.length <= 24 && /^[ .#smoab*ABc1234!@$%]*$/.test(r))) return null;
  const def: LevelDef = { id: d.id, name: d.name, par: d.par as number, map: d.map as string[] };
  try {
    parseLevel(def);
  } catch {
    return null;
  }
  return def;
}

export class Rooms {
  rooms = new Map<string, Room>();
  private now: () => number;
  constructor(now: () => number = Date.now) {
    this.now = now;
  }

  private newCode(): string {
    for (;;) {
      let code = "";
      for (let i = 0; i < 4; i++) code += LETTERS[Math.floor(Math.random() * LETTERS.length)];
      if (!this.rooms.has(code)) return code;
    }
  }

  private peers(room: Room): [boolean, boolean] {
    return [room.seats[0] !== null, room.seats[1] !== null];
  }

  private broadcast(room: Room, msg: ServerMsg) {
    for (const s of room.seats) s?.(msg);
  }

  /** Removes rooms nobody has been in for a while. */
  sweep() {
    const t = this.now();
    for (const [code, room] of this.rooms) {
      if (!room.seats[0] && !room.seats[1] && t - room.idleSince > IDLE_MS) this.rooms.delete(code);
    }
  }

  /** One connection. Returns handlers for its messages and its close. */
  connect(send: Send) {
    let room: Room | null = null;
    let who: Who = 0;

    const seat = (r: Room, w: Who) => {
      room = r;
      who = w;
      r.seats[w] = send;
      send({ t: "room", code: r.code, you: w, level: r.level, ...(r.def ? { def: r.def } : {}), ops: r.ops, peers: this.peers(r) });
      this.broadcast(r, { t: "peers", peers: this.peers(r) });
    };

    const leave = () => {
      if (!room) return;
      room.seats[who] = null;
      room.idleSince = this.now();
      this.broadcast(room, { t: "peers", peers: this.peers(room) });
      room = null;
    };

    const message = (raw: string) => {
      let msg: ClientMsg;
      try {
        msg = JSON.parse(raw);
      } catch {
        return send({ t: "error", error: "bad" });
      }
      if (!msg || typeof msg !== "object") return send({ t: "error", error: "bad" });

      if (msg.t === "create") {
        leave();
        this.sweep();
        if (this.rooms.size >= MAX_ROOMS) return send({ t: "error", error: "busy" });
        const def = levelById(String(msg.level ?? "1")) ?? LEVELS[0];
        const r: Room = { code: this.newCode(), level: def.id, game: new Game(parseLevel(def)), ops: [], seats: [null, null], idleSince: this.now() };
        this.rooms.set(r.code, r);
        return seat(r, 0);
      }
      if (msg.t === "join") {
        const r = this.rooms.get(String(msg.code ?? "").toUpperCase());
        if (!r) return send({ t: "error", error: "not_found" });
        if (room === r) return;
        const want = msg.want === 0 || msg.want === 1 ? msg.want : null;
        const free: Who | null = want !== null && !r.seats[want] ? want : !r.seats[0] ? 0 : !r.seats[1] ? 1 : null;
        if (free === null) return send({ t: "error", error: "full" });
        leave();
        return seat(r, free);
      }

      if (!room) return send({ t: "error", error: "bad" });
      const r: Room = room;

      if (msg.t === "move" || msg.t === "undo" || msg.t === "restart") {
        if (r.ops.length >= MAX_OPS) return;
        let op: Op;
        if (msg.t === "move") {
          if (!DIRS.includes(msg.dir)) return send({ t: "error", error: "bad" });
          op = { k: "move", who, dir: msg.dir };
        } else op = { k: msg.t };
        if (!r.game.apply(op)) return; // a bump: nothing changes, nothing to share
        r.ops.push(op);
        return this.broadcast(r, { t: "op", op });
      }
      if (msg.t === "level") {
        const def = levelById(String(msg.level));
        if (!def) return send({ t: "error", error: "bad" });
        r.level = def.id;
        r.def = undefined;
        r.game = new Game(parseLevel(def));
        r.ops = [];
        return this.broadcast(r, { t: "level", level: def.id });
      }
      if (msg.t === "custom") {
        const def = checkCustom(msg.def);
        if (!def) return send({ t: "error", error: "bad" });
        r.level = def.id;
        r.def = def;
        r.game = new Game(parseLevel(def));
        r.ops = [];
        return this.broadcast(r, { t: "level", level: def.id, def });
      }
      if (msg.t === "ping") {
        const at = Number(msg.at);
        if (!Number.isInteger(at) || at < 0 || at >= r.game.level.tiles.length) return;
        return this.broadcast(r, { t: "ping", who, at });
      }
      send({ t: "error", error: "bad" });
    };

    return { message, close: leave };
  }
}
