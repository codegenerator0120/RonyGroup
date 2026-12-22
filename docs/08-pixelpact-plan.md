# Pixel Pact: build plan

**Division:** Rony Originals · **Status:** v1 built (2026-12-21) · **Folder:** `projects/pixelpact` (port 3400)

## What it is

A co-op pixel-art puzzle game for two. **Sol** (amber) and **Nox** (teal) share one small world, but
some floor only holds one of them. Plates, gates, crates, pits and "pact stones" are spread across both
halves, so no level can be finished by one of them alone: one holds the door, the other carries the crate,
and they swap places when both stand on the pact stones.

**Decision: browser game, not Unity.** The portfolio card said Unity. A browser game can be played straight
from the portfolio with no download, costs nothing to host, and online play needs only a tiny Node server.

## How you play

- **Local (one keyboard):** WASD moves Sol, arrow keys move Nox. One person can play both (that is the
  puzzle), or two people can share a keyboard. On phones: a d-pad and a Sol/Nox toggle.
- **Online with a friend:** "Play online" makes a room with a 4-letter code and a link. The friend opens it and
  plays the other character. Both move freely in real time; **ping** (E, or click a tile) shows your partner
  where to look.
- Z = undo (shared), R = restart, Esc = menu. Progress and best scores are kept in the browser.

## The world (mechanics)

| Thing | Rule |
|---|---|
| Amber floor / teal floor | Only Sol / only Nox can stand on it. Crates can go anywhere. |
| Plate + gate (4 linked sets, each with its own colour **and** symbol) | A gate is open while any linked plate has a character or a crate on it. A gate never closes on someone. |
| Crate | Pushed by either character. Holds plates down. Pushed into a pit, it fills it and becomes floor. |
| Pit | Nobody can walk into it until it is filled. |
| Pact stones (always a pair) | When both characters stand on the two stones, they swap places. Step off and on to swap again. |
| Exits | Sol's sun door and Nox's moon door. The level is done when both are on their own door. |

**12 levels**, each teaching one idea and then combining them: Two of us, Hold the door, Your turn, Heavy
lifting, Mind the gap, The pact, Over there, Relay, Crossfire, Bridgework, Switchback, Keep the pact.
Every level has a **par** (the fewest total moves), computed by a solver; finishing on par earns a star.

## Look and feel (design pass)

- **Pixel art drawn by code.** 16×16 tiles and characters defined as pixel maps, rendered at native
  resolution and scaled by whole numbers, so it stays crisp. No image files are needed, so nothing is waiting
  on GPT.
- **Palette:** dusk night (deep indigo #14112a to #231d45), Sol amber #ffb547, Nox teal #3ee0c5, link
  colours rose, lime, sky and violet. Walls have a lit top and a shadowed face for depth.
- **Motion:** characters bob and blink while idle, squash when they move, and bump into walls. Gates slide
  into the floor, plates sink, pact stones pulse and flash when they swap, crates thud into pits with dust,
  and the doors sparkle. The level is drawn in when it starts and a confetti burst plays when you finish.
  Respects reduced motion.
- **Type:** Silkscreen (pixel font, OFL) for the logo and headings, Inter for everything else. No serif.
- **Screens:** the title (an animated diorama with both characters, Play / Play online / Levels), level
  select (12 cards with live mini-maps, stars), the game (HUD with moves/par, undo, restart, sound) and
  "Pact kept!" (moves, par, star, next).
- **Sound:** small synthesized blips (step, push, plate, gate, swap, door) with Web Audio. Mute toggle.

## Tech

- **Vite + TypeScript + Canvas 2D.** No game engine and no framework: menus are plain DOM.
- **Deterministic engine** (`src/game/engine.ts`): state + move → new state. The same code runs in the
  browser, on the server and in tests.
- **Online:** a Node `http` + `ws` server (`server/main.ts`) serves the game and keeps rooms. Clients send
  intents, and the server checks each one with the engine and sends the ordered result to both players, so
  they can never drift apart. Rooms expire when empty; messages are size- and rate-limited.
- **Solver** (`src/game/solver.ts`): breadth-first search over both characters, crates and pits. Tests prove
  every level is solvable and that its stored par is the true minimum.

## Tests

- **Engine:** colour floors, push rules, gates holding, pit filling, swap once per arrival, undo, win.
- **Levels:** every level parses, is solvable, and its par is correct.
- **Server:** two clients make and join a room, moves reach both in the same order, bad codes are refused,
  and a full room is refused.
- **Browser:** title → level → solve level 1 with the keyboard → star → level select; online room with
  two browsers; phone layout; no console errors.

## Not in v1

Level editor, more than two players, leaderboards, accounts.

## Build notes (v1)

- Built as planned. Tests: 8 engine tests, 13 level tests (every level solvable at its exact par and impossible
  for one character alone) and 5 room tests. A 34-step browser test plays real levels by keyboard, plays one
  level online in two browsers to the win, and covers undo, restart, menus, bad room codes, the partner
  leaving and the phone d-pad.
- Level 1's hint explains the controls for the device and mode (keyboard, phone, online).
- An arrow marks the character you control (online, or the active one on a phone).
- The title screen plays itself: the solver's solutions to Crossfire, The pact and Mind the gap on a loop.

## Endless mode (v1.1)

- Asked for: "about infinite rounds… make them more difficult". Twelve hand-made levels stay as the story;
  Endless adds rounds without end.
- Each round is generated, solved and tidied (pieces that don't change the best solution are removed, unreachable
  floor is walled in). Difficulty rises with the round: room size, crates, gates, pits, pact stones, a score
  target (moves, pushes, fills, swaps, gates held for the partner, kinds of pieces) and a teamwork minimum.
- The solver got faster for this (precomputed plate lists, a compact state key, no event lists while searching).
- A Web Worker builds rounds; the next round is built while the current one is played, so "Next round" and
  skips are usually instant. A 9-second budget keeps the slowest late rounds from stalling.
- The run (seed, round, skips, built rounds) and the best round are kept in localStorage. 3 skips per run.
- Online: a player's browser builds the round and sends it; the server checks it (id, name, size ≤ 24×20,
  known tiles, parses) and gives it to both players and to anyone who rejoins.
- Tests: 7 generator tests, 1 new room test (34 total). A new 18-step browser test plays rounds locally and
  online, skips, reloads mid-run and checks the phone layout; the original 34-step test still passes.
