# Level design notes

What the Wild Quad's rebuild (B1, approved by the owner in 2.3.1) taught, written down for the
rest of the sections (C1–C6). Each section rebuild should be checked against this list.

## The ground

- **Terrain first, walls second.** Shape districts with `terrain` features (hills, valleys,
  basins, mesas, slopes, flats) and let walls do only what ground can't: buildings, hedges,
  fences, gates. A cliff is a mesa with no edge, not a ring of boxes.
- **Grades.** `MAX_GRADE` is 0.8. A cosine edge is steepest in its middle, about
  `1.57 × depth / edge`, so an edge of at least twice the depth keeps a bank walkable. Use a
  sheer edge (or a very short one) only where the steepness is the point: a cliff, a slot drain.
- **Stuck checks.** A basin or slot steeper than a step can only be dropped into. Anything a find
  sits in must have a walkable (or swimmable) way out: the "every find can be carried home"
  test catches this, as it did for the Orchard's first well (too narrow and deep).
- **One landmark seen from the Kiln,** and sightlines from each high point (a knoll, a terrace)
  to the next place to go.

## Water

- **Lakes replace flat water.** A lake is a rectangle with a surface level; the shore is the
  terrain's own contour. Put the old flat `water` list to `[]` once a section has lakes.
- **Shallow is a choice, deep is a wall.** Under 0.7 deep, anyone wades (slowly); deeper is
  Dewlings only (and the Warden with the Diving Bell). Use shallow water for slow alternative
  routes (a ford, an overflow channel beside its bridge) and deep water to gate finds for
  Dewlings.
- **Bridge sites** sit on a flat at −0.26, just under a −0.2 surface: a built bridge stands on
  dry ground, an unbuilt one is solid.
- **Sluices.** A `style: 'sluice'` gate with `drains: { lake, to }` lowers a lake for good once
  broken. Give the draining water somewhere to go (a channel down to a river or race), and give
  the uncovered floor something worth having. A sluice can also change a fight (the Orchard's
  Mire Lord pond).
- Lakes are indexed: name the indexes with constants next to the list, so sluices and tests read
  them by name.

## Hazards

- Every drip, vent and coil guards a find (within 7), lies on a way home, or closes a passage.
  The lint (`hazardLint.test.ts`) enforces it; a rebuilt section leaves the pending list.
- The easiest honest fix for a stray hazard is to move its source over a find: a leaf dripping
  on a relic is a reason to time the walk in.

## Story save order

- Story saves record beasts, gates and pods by their place in each list. **Append** new entries;
  never reorder or delete old ones (move a beast by overriding its position instead, as the
  Orchard's `MOVED_BEASTS` does).
- Treasures are keyed by id, so those can be moved or added freely.

## Loops and shortcuts

- A main loop from the Kiln with branches off it, and shortcuts that open back toward the Kiln
  later in the story: a sluice, a bridge, a ledge to drop from, a gate broken from the far side.
- Gear pays off on return trips: a Warden-only route that the boss's gear opens.

## Checking a section

1. `npx vitest run src/game/campaign/<section>Terrain.test.ts` (finds reachable, the signature
   moment works, crossings behave).
2. The dev level viewer (`/level-viewer.html?level=<id>`): height, water depth, hazards (red
   means no purpose), ways home.
3. The story test (`campaign.levels.test.ts`, slow) still clears every day.
4. A look in the game itself, on a phone-sized screen too.
