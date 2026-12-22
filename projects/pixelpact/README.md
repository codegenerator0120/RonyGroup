# Pixel Pact

**A puzzle for two. Neither of you can finish it alone.** A Rony Originals game.

Sol (amber) and Nox (teal) share one small pixel world, but some floor only holds one of them. Plates open
gates, crates hold plates down and fill pits, and when both stand on the pact stones they swap places.
Twelve hand-made levels, from "Two of us" to "Keep the pact", then **Endless**: new rounds forever, each a
little harder than the last.

- **One keyboard:** WASD moves Sol, the arrows move Nox. Play both yourself, or share the keyboard.
- **Online with a friend:** "Play online" gives you a room code and a link. Your friend plays the other
  character, both of you move in real time, and you can ping a tile to point at it.
- **Endless:** every round is a brand-new puzzle, built in your browser and solved before you see it. Your run
  and best round are kept, and you get 3 skips per run. Online, "Play Endless together" sends the same round
  to both players.
- **Phones:** a d-pad and a button that switches character.
- Z undo · R restart · Esc menu. Progress and best scores are kept in the browser.

## Run it

```bash
npm install
npm run dev      # http://localhost:3400 with hot reload
npm test         # engine, all 12 levels (solver), Endless generator, online rooms
npm run par      # every level's par checked against the solver
npm run gen -- 1 20 7 --maps   # build Endless rounds 1-20 of run 7 and print them
npm run build && npm start
```

## How it works

- **No engine, no framework.** TypeScript, Canvas 2D and plain DOM, built with Vite. The JS bundle is about
  17 kB gzipped.
- **Pixel art drawn by code.** Characters are pixel maps in `src/client/sprites.ts`. Tiles are drawn at
  16×16 into a small buffer and scaled up by whole numbers, so every pixel stays square. Lighting, particles,
  the sky and sounds (Web Audio) are generated too. There are no image or sound files.
- **One deterministic engine** (`src/game/engine.ts`) runs in the browser, on the server and in the tests.
- **Online** (`server/`): one Node process serves the game and a WebSocket at `/ws`. The server is the
  referee: it checks each move with the engine and sends the ordered result to both players, so they can't
  drift apart. Rooms are four letters, empty rooms expire after 10 minutes, and messages are size- and
  rate-limited.
- **Solver** (`src/game/solver.ts`): breadth-first search over both characters, crates and pits. The tests
  prove every level is solvable, that its par is the true minimum, and that neither character can finish it
  alone.

- **Endless generator** (`src/game/generator.ts`): makes a random room (sometimes split in two halves joined
  only by gates, so the characters must help each other), places pieces, and keeps it only if the solver
  can finish it. Then it removes every piece that doesn't change the best solution, walls off tiles nobody
  can reach, and scores what is left: length, pushes, filled pits, swaps, gates held open for the partner,
  and how many kinds of pieces matter. Each round asks for a higher score, more teamwork and bigger rooms.
  The same round and seed always build the same level. It runs in a Web Worker and builds the next round
  while you play the current one; after 9 seconds it takes the best level it has found so far.
  Online, the server checks a sent level's size, tiles and shape before both players get it.

## Not in v1

Level editor, more than two players, leaderboards, accounts.
