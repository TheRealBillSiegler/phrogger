# Phrogger

A road-and-river hopping game about a phrog: someone who secretly lives in other people's houses. You watch the families on their own cameras, and some of them are being replaced by pods.

Open `index.html` in a browser. There is nothing to install or build.

- **Move:** arrow keys or WASD. On a touch screen, use the pad, or swipe (tap hops forward).
- **Pause:** P or Esc. **Sound:** M.

Hide in all five houses to survive the night. Watch the camera feeds and hop back into any house with a pod in its cellar. Stay awake, and sit still when a pod copy is looking your way. Screams, and thumping on a roof you're already under, make owners suspicious; three slip-ups and they find you.

| File | What it holds |
| --- | --- |
| `game.js` | The rules and difficulty settings, with no browser code |
| `sprites.js` | All the artwork, drawn in code |
| `app.js` | Screen, sound and controls |
| `test/` | Rule tests, plus a solver that checks sample nights can be won |

Run the tests with `node --test` (Node 20 or later).
