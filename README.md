# Phrogger

A road-and-river hopping game where the other frogs have been replaced by pods.

Open `index.html` in a browser. There is nothing to install or build.

- **Move:** arrow keys or WASD. On a touch screen, use the pad, or swipe (tap hops forward).
- **Pause:** P or Esc. **Sound:** M.

Fill all five beds to survive the night. Stay awake, sit still when a phrog is looking at you, and squash pods before they hatch.

| File | What it holds |
| --- | --- |
| `game.js` | The rules and difficulty settings, with no browser code |
| `sprites.js` | All the artwork, drawn in code |
| `app.js` | Screen, sound and controls |
| `test/` | Rule tests, plus a solver that checks sample nights can be won |

Run the tests with `node --test` (Node 20 or later).
