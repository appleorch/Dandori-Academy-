# Performance budgets (H2)

Measured in 3.32.2 in headless Chromium at 1280x720, with the F3 overlay's figures (draw calls and
triangles per frame, every post-processing pass included). Frame times from a headless browser
mean nothing; draw calls and triangles do, as they are what a phone's CPU and GPU pay for.

| Where                                        | Graphics | Draw calls | Triangles |
| -------------------------------------------- | -------- | ---------- | --------- |
| The story's first field, day 1, close camera | low      | about 150  | 857k      |
| A story field, day 2, wide scene camera      | low      | 1,785      | 1.0M      |
| The same                                     | medium   | 1,338      | 2.7M      |
| The same                                     | high     | 1,371      | 2.8M      |

## The budget

- **Low graphics, a story field:** under 2,600 draw calls and 1.6 million triangles in any view.
  The e2e test "a story field keeps within the low-graphics draw budget" reads the F3 overlay and
  fails past either. It is set well above today's figures, to catch a change that makes the work
  many times heavier, not noise.
- **The simulation:** ten seconds of the biggest field with a full squad in under four seconds
  (`src/game/simulation/performance.test.ts`); the stress test covers the worst crowds.

## What was found

- On low graphics a wide view draws more calls than on medium: low skips the modelled parts, and
  the built-in shapes draw each beast, prop and treasure as several meshes (about 1,900 visible
  meshes in the wide view, nearly all in small groups of 3 to 30). Medium's models merge them.
  Low still draws far fewer triangles, which is what a weak GPU needs most.
- The next saving, if a phone needs one, is instancing the built-in beast and prop shapes on low
  graphics, as the Sproutlings already are.
