# Dandori Academy: deep audit of 0.79

A bug and health audit of `main` at 0.79.0, done on 2026-12-07. It covers what was checked, what
was found and fixed in 0.79.1, and what is still open. The design plan stays in `ROADMAP.md`;
the open items here are gathered there as **Phase N**. Design ideas already agreed in Phases I
to L are not repeated.

## How it was checked

- `npm run typecheck` and `npm run lint` are clean. `npm test` passes 1,682 tests in about a
  minute.
- **Collision probe, fields.** A throwaway test put the Warden at the centre of every cell of
  125 fields: the five Story sections, their six caves, every lesson and every challenge. From
  each it pushed across each of the four cell edges with the real movement code (Rapier,
  ledges, terrain grade and deep water). It flagged two cases. The first is a refusal on
  ground that is flat or nearly flat (a rise under 0.3), meaning nothing visible is in the way.
  The second is a refusal that a diagonal move gets past, which would make a path you can't
  cross straight on.
  **Result: none of either on any field.** Every refused move is a real cliff, ledge, wall or
  deep water.
- **Collision probe, home base.** Every solid box near one of the home base's drawn paths
  was listed. That found the southern-path wall (below).
- **Headless play** in Chromium: the title, the home base (walking the south path with S held),
  the globe, a Story day, and the map view.
- **Code review** of input, touch controls, tap-walking (field and home base), the Story's day
  settling, carrying, enemies and the hub layout.

## Fixed in 0.79.1

| #   | Bug                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Fix                                                                                                                                                                                                                                                                                                     |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1  | **The southern path at the home base stopped the Warden halfway.** The Banner Green's five banners stood at x = -12, -6, **0**, 6, 12 on z 32, so the middle one was planted in the south path (x 0, from the plaza to z 38). Its pole is drawn 0.16 thick, and while its section is locked it's a 1.2-high stick. Its solid box was 0.8 wide, so 1.8 wide once the walker's own size is added. The Warden stopped dead on what looked like open path. In a screenshot with S held from the plaza, the Warden stands on the post halfway down the path. | The banners stand either side of the path in section order (-15, -9, -3, 3, 9), and each is solid only at its 0.4-wide footing. One new test checks that no small solid stands on any drawn path. Another walks the south path end to end.                                                              |
| F2  | **Auto-walk into walls from the map.** A tap or click on the map sent the Warden to the nearest open cell under it, with no check that it could be reached. Over a river, up a cliff or into a fenced area, the route search failed, and the Warden walked straight at the target and ground against the edge until the controls were taken back. On a phone that means leaving the map first. The second Warden, walking alone after a switch, did the same.                                                                                           | A tap now walks to the place, or to the nearest place joined to the Warden (`reachableSpot`). A walk that hasn't moved half a unit in 1.5 seconds is given up (`WalkWatch`). It measures movement, not distance to the goal, so a long way round a wall isn't cut short. Tests in `walkTarget.test.ts`. |
| F3  | **The touch stick could stay pushed.** It had no `lostpointercapture` handler, and losing window focus didn't reset it. A system gesture or a notification mid-drag left the Warden walking.                                                                                                                                                                                                                                                                                                                                                            | The stick and whistle let go when capture is lost, and `releaseAll` (blur, field closed) releases the touch controls.                                                                                                                                                                                   |
| F4  | **The back room opened while typing a name.** The `allin` listener ran inside text boxes, so names such as Callin, Gallinger or Mallinson opened the poker room halfway through.                                                                                                                                                                                                                                                                                                                                                                        | Keys typed into inputs, text areas and editable fields are ignored.                                                                                                                                                                                                                                     |

## Why new sessions kept starting on 0.19 (needs the owner)

The repository's **default branch on GitHub is `claude/magical-knuth-1hqb08`**, an old branch
at 0.18/0.19, not `main`. Every new cloud session clones the default branch, so each one starts
on 0.19 unless told otherwise. To fix it once: on GitHub, open **Settings → General → Default
branch**, switch to `main`, and confirm. Old branches can then be deleted if wanted.

## Still open

Ordered by how much a player would notice.

### Gameplay

- **N1. A pod or Sapdrop dug out of a mound is lost for good if it is still lying out at
  sunset.** `settleDay` marks the mound done, and mounds never come back (`returns()` excludes
  them). The revealed pod (`pod-${200 + entity}`) or Sapdrop (`sap-${entity}`) belongs to no list
  the next day rebuilds from. Listed pods already grow back after two days; revealed ones should
  stay where they were left, or come back in their mound. (The Sapdrop's id also shares a name
  space with the level's own `sap-<index>`; give dug-up things their own prefix.)
- **N2. Carriers are placed on a ring with no regard for walls or water** (`arrangeCarriers`).
  Next to a wall or bank they clip into it or stand on water, non-waders included, and a crew
  whistled off there starts inside it.
- **N3. A charge knocks Sproutlings 1.2 units sideways without a wall or water check**
  (`charge()` in `enemySystem.ts`, `prey.x += …`). Use `moveAgent`, or snap to open ground.
- **N4. Tindle stands in the middle of the home base's main east-west path** (7, -16), solid a
  full stride wide. People can be walked round, but a resident should stand at the path's
  edge, not in it. Moving them about 2.5 units north keeps their talking spot on the path.
- **N5. Empty building plots are solid across their whole footprint** (up to 11 × 7) while
  drawn as a cleared lot with stakes. Either make lots and ruins walkable until something is
  built, or draw a low fence so the edge reads as one.
- **N6. Home-base lamp posts aren't solid** while benches, planters and the well are. They're
  walked through. Give them a small footing, or leave it, but pick one rule.
- **N7. A tap on a building walks there and goes in.** On a phone, a stray tap while looking
  round the town starts a walk you didn't mean. Consider walking there but asking before going
  in, or a short press-and-hold for "go in" (fits I5).

### Look and HUD

- **N8. Day 1 stacks two panels over the middle of the field.** The Kiln panel and the Guided
  Morning card sit on top of each other over the Kiln and the Warden. Dock the guide card at the
  bottom, or hide the Kiln panel until its step (fits J3).
- **N9. The minimap is solid black before anything is explored.** It reads as broken. Show the
  field's outline and the Kiln, and fog the rest lightly.
- **N10. The white fence blooms too brightly** in the field view. Lower its emissive and
  colour, or exclude it from bloom.
- **N11. A HUD counter is clipped at the right edge** (a stray "/1" past the minimap at
  1280 × 800). Keep the top-right rail inside the safe area.
- **N12. The console warns that three r187 removed `PCFSoftShadowMap`**, so soft shadows are
  silently plain PCF. Ask for a supported type and tune the radius. (`THREE.Clock` is
  deprecated too; it comes from R3F and goes with an R3F upgrade.)

### Engineering

- **N13. The squad's flow field is a full Dijkstra over the whole field** whenever it is needed
  after the Warden changes cell. That is 81,600 cells on a 340 × 240 section. Bound it to a
  radius round the Warden or spread it over steps, and measure with `performance.test.ts`.
- **N14. Keep the probes.** The two probes from this audit (every field cell, and solids on hub
  paths) are cheap regression tests for invisible walls. The hub one is now in `hub.test.ts`.
  Make the field one a `*.levels.test.ts` so every new section gets it for free.

## Questions for the owner

1. **N1:** should a dug-up pod or Sapdrop left at sunset stay where it lies, or go back into
   its mound for another day?
2. **N5:** walkable empty lots, or a low fence round them?
3. **N7:** should a tap on a building only walk to its door, with going in a second tap?
