import { test } from "node:test";
import assert from "node:assert/strict";
import { Rooms, type ServerMsg } from "./rooms.ts";
import { Game, parseLevel } from "../src/game/engine.ts";
import { LEVELS } from "../src/game/levels.ts";
import { solve } from "../src/game/solver.ts";

function client(rooms: Rooms) {
  const inbox: ServerMsg[] = [];
  const c = rooms.connect((m) => inbox.push(m));
  return { inbox, send: (m: object) => c.message(JSON.stringify(m)), close: c.close, last: () => inbox[inbox.length - 1] };
}

test("make a room, a friend joins, both get the same moves in the same order", () => {
  const rooms = new Rooms();
  const a = client(rooms);
  a.send({ t: "create", level: "2" });
  const room = a.inbox.find((m) => m.t === "room")!;
  assert.ok(room.t === "room" && /^[A-Z]{4}$/.test(room.code) && room.you === 0 && room.level === "2");
  const b = client(rooms);
  b.send({ t: "join", code: room.t === "room" ? room.code.toLowerCase() : "" });
  const joined = b.inbox.find((m) => m.t === "room")!;
  assert.ok(joined.t === "room" && joined.you === 1);
  assert.deepEqual(a.last(), { t: "peers", peers: [true, true] });

  // Play the whole level through the server, each player moving their own character.
  const sol = solve(parseLevel(LEVELS[1]))!;
  for (const m of sol.path) (m.who === 0 ? a : b).send({ t: "move", dir: m.dir });
  const opsA = a.inbox.filter((m) => m.t === "op");
  const opsB = b.inbox.filter((m) => m.t === "op");
  assert.equal(opsA.length, sol.moves);
  assert.deepEqual(opsA, opsB);
  const g = new Game(parseLevel(LEVELS[1]));
  for (const m of opsA) if (m.t === "op") g.apply(m.op);
  assert.equal(g.state.won, true);
});

test("blocked moves are not shared; undo and restart are", () => {
  const rooms = new Rooms();
  const a = client(rooms);
  a.send({ t: "create", level: "1" });
  const n = a.inbox.length;
  a.send({ t: "move", dir: "up" }); // into a wall
  assert.equal(a.inbox.length, n);
  a.send({ t: "move", dir: "right" });
  a.send({ t: "undo" });
  a.send({ t: "undo" }); // nothing left to undo
  assert.deepEqual(a.inbox.slice(n).map((m) => (m.t === "op" ? m.op.k : m.t)), ["move", "undo"]);
});

test("a late joiner gets the moves so far", () => {
  const rooms = new Rooms();
  const a = client(rooms);
  a.send({ t: "create" });
  a.send({ t: "move", dir: "right" });
  const code = (a.inbox[0] as { code: string }).code;
  const b = client(rooms);
  b.send({ t: "join", code });
  const r = b.inbox[0];
  assert.ok(r.t === "room" && r.ops.length === 1 && r.ops[0].k === "move" && r.ops[0].who === 0);
});

test("bad codes, full rooms and junk are refused", () => {
  const rooms = new Rooms();
  const a = client(rooms);
  a.send({ t: "join", code: "ZZZZ" });
  assert.deepEqual(a.last(), { t: "error", error: "not_found" });
  a.send({ t: "create" });
  const code = (a.inbox.find((m) => m.t === "room") as { code: string }).code;
  const b = client(rooms);
  b.send({ t: "join", code });
  const c = client(rooms);
  c.send({ t: "join", code });
  assert.deepEqual(c.last(), { t: "error", error: "full" });
  c.send({ t: "move", dir: "up" });
  assert.deepEqual(c.last(), { t: "error", error: "bad" }, "not in a room");
  const before = a.inbox.length;
  a.send({ t: "move", dir: "sideways" });
  assert.deepEqual(a.last(), { t: "error", error: "bad" });
  a.send({ t: "ping", at: 99999 });
  assert.equal(a.inbox.length, before + 1, "ping off the map is dropped");
  const d = client(rooms);
  d.send({ t: "level", level: "1" });
  assert.deepEqual(d.last(), { t: "error", error: "bad" });
});

test("leaving frees the seat; changing level resets moves; empty rooms expire", () => {
  let now = 0;
  const rooms = new Rooms(() => now);
  const a = client(rooms);
  a.send({ t: "create" });
  const code = (a.inbox[0] as { code: string }).code;
  const b = client(rooms);
  b.send({ t: "join", code });
  b.close();
  assert.deepEqual(a.last(), { t: "peers", peers: [true, false] });
  const c = client(rooms);
  c.send({ t: "join", code });
  assert.equal((c.inbox[0] as { you: number }).you, 1);
  a.send({ t: "move", dir: "right" });
  c.send({ t: "level", level: "6" });
  assert.deepEqual(a.last(), { t: "level", level: "6" });
  c.send({ t: "ping", at: 12 });
  assert.deepEqual(a.last(), { t: "ping", who: 1, at: 12 });
  a.close();
  c.close();
  now = 11 * 60 * 1000;
  rooms.sweep();
  assert.equal(rooms.rooms.size, 0);
});

test("an Endless round sent by a player is checked, shared, and given to late joiners", () => {
  const rooms = new Rooms();
  const a = client(rooms);
  a.send({ t: "create" });
  const code = (a.inbox[0] as { code: string }).code;
  const def = { id: "e3-42", name: "Amber Steps", par: 4, map: ["#####", "#A.a#", "#B.b#", "#####"] };
  a.send({ t: "custom", def });
  assert.deepEqual(a.last(), { t: "level", level: "e3-42", def });
  const b = client(rooms);
  b.send({ t: "join", code });
  const room = b.inbox.find((m) => m.t === "room");
  assert.ok(room && room.t === "room" && room.level === "e3-42");
  assert.deepEqual(room.def, def);
  // bad levels are refused and change nothing
  const bad = [
    { ...def, id: "1" },
    { ...def, name: "<script>" },
    { ...def, map: ["#####", "#A.a#", "#####"] }, // no Nox
    { ...def, map: ["#####", "#A?a#", "#B.b#", "#####"] },
    { ...def, map: Array(30).fill("#A.a#B.b#") },
    { ...def, par: 0 },
  ];
  for (const d of bad) {
    a.send({ t: "custom", def: d });
    assert.deepEqual(a.last(), { t: "error", error: "bad" });
  }
  // a moves on the custom level are checked by the server's engine
  a.send({ t: "move", dir: "right" });
  assert.deepEqual(a.last(), { t: "op", op: { k: "move", who: 0, dir: "right" } });
  // picking a normal level clears the custom one
  a.send({ t: "level", level: "2" });
  const c = client(rooms);
  b.close();
  c.send({ t: "join", code });
  const r2 = c.inbox.find((m) => m.t === "room");
  assert.ok(r2 && r2.t === "room" && r2.level === "2" && r2.def === undefined);
});
