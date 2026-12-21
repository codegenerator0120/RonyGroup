# Pixel Pact

**A puzzle for two. Neither of you can finish it alone.** A Rony Originals game.

Sol (amber) and Nox (teal) share one small pixel world, but some floor only holds one of them. Plates open
gates, crates hold plates down and fill pits, and when both stand on the pact stones they swap places.
Twelve levels, from "Two of us" to "Keep the pact".

- **One keyboard:** WASD moves Sol, the arrows move Nox. Play both yourself, or share the keyboard.
- **Online with a friend:** "Play online" gives you a room code and a link. Your friend plays the other
  character, both of you move in real time, and you can ping a tile to point at it.
- **Phones:** a d-pad and a button that switches character.
- Z undo · R restart · Esc menu. Progress and best scores are kept in the browser.

## Run it

```bash
npm install
npm run dev      # http://localhost:3400 with hot reload
npm test         # engine, all 12 levels (solver), online rooms
npm run par      # every level's par checked against the solver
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

## Not in v1

Level editor, more than two players, leaderboards, accounts.
