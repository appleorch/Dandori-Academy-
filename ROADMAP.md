# Dandori Academy: roadmap from 0.56

This is the one plan for the game. It replaces the 0.19 roadmap, the graphics plan, the hosting
handoff and the request tracker; those are kept, finished or overtaken, in `docs-design/archive/`.

It comes from a design review of 0.56 (the home base, the museum, the story sections, hazards and
water) and the owner's answers to it. Each **chunk** is sized for one working session, says what
to read first, and ends with what "done" means, so it can be checked. The **Status** column in the
table at the end is kept up to date as chunks land.

After every chunk: `npm run typecheck`, `npm run lint`, `npm test`; `npm run paces` or
`npm run balance` when level content moved; bump the version and the changelog
(`src/game/core/changelog.ts`); commit and push.

---

## What the review found

- **The world is flat.** Raised ground is boxes on boxes with ramps, height is only drawn (the
  rules walk a flat grid), and water is a rectangle Dewlings may enter and nobody can go down
  into. No cliffs to look over, valleys, beaches or lake beds.
- **Hazards are placed, not motivated.** Vents and coils sit in pairs at loose coordinates; a coil
  6–10 units wide on a 340×240 field is walked round without thinking.
- **The sections are open without being authored.** No landmark that pulls you on, few views of
  things you can see but not yet reach, few shortcuts that loop back to the Kiln: a collect-fest.
- **The home base is a fixed camera over a grid of plots.** No zoom, long flat walks, a panel at
  every door.
- **The museum is a list.** Plinths, and a count of beasts beaten.

## Pillars (every chunk is checked against these)

1. **Character before openness.** Every section and cave has a landmark, districts with their own
   personality, a loop of a main way with branches off it, shortcuts that open back toward the
   Kiln, and one signature moment. Open, never linear, never a field of scattered pickups.
2. **Depth is real.** Height and water depth are part of the rules, not only the picture: slopes
   slow, cliffs block, drops are one-way, throws arc over terrain and fall short of high ground,
   high ground sees farther, and water has shallows, deeps and a floor.
3. **Every hazard has a source and a purpose.** A vent is a flue of a furnace, a coil is a snapped
   lamp-wire along a path. Each one guards a way, a shortcut or a reward, can be read from a
   distance, and is taught before it is tested (introduce, develop, twist, combine).
4. **The Warden is vulnerable.** Every source of harm hurts the Warden, not only beasts. Gear
   from bosses protects **the Warden only**, never the squad: the kinds keep their jobs.
5. **Beasts live in a world.** They have allies, neutrals, rivals and prey, among themselves and
   with the world (water, fire, walls, fruit). Interactions happen **where the player can see
   them**; off screen the world stays alive in a cheaper, deterministic way (nests grow, herds
   move, a gate is found broken the next morning), never as hidden fights.
6. **Hubs are small, shaped and changing.** The home base, museum and globe are places to enjoy,
   with something to do, that change a little after every day.
7. **Deterministic and tested.** The simulation stays fixed-step and replayable; every rule
   change comes with tests, and the test player still clears every field.

## Decisions taken

| Question                           | Decision                                                                                                                 |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Height in the rules or only shown? | In the rules (pillar 2). The nav grid stays a grid, but its cells carry height and its moves are judged by it.           |
| Gear from bosses                   | Warden only. Warden damage enabled from every source first.                                                              |
| Named veteran Sproutlings, graves  | **Dropped.** With hundreds lost and hundreds surviving it would mean a crowd of super Sproutlings and a field of graves. |
| The globe                          | Kept. Zooming into a section turns it into a living tabletop diorama of that section.                                    |
| How many sections                  | Plan every section through the new kit, and add two more (chunk C6).                                                     |
| Old markdown plans                 | Archived in `docs-design/archive/`.                                                                                      |

---

## Phase A: Foundations

### A1. Terrain with depth

Read first: `src/game/world/heightMap.ts`, `course.ts`, `levelTypes.ts`, `level.ts`,
`src/game/navigation/NavGrid.ts`, `steering.ts`, `src/game/pathfinding/flowField.ts`,
`src/game/simulation/Simulation.ts`, `src/game/throwing/throwSystem.ts`,
`src/game/rendering/Terrain.tsx`, `ground.ts`.

- A **heightfield** per level, built deterministically from authored **terrain features**: hills,
  ridges (a path with width and height), valleys and riverbeds (a path carved down), mesas with
  cliff or soft edges, basins (lake beds), beaches (a slope into water), terraces and steps. The
  old plateaus and ramps are converted into features, so every existing level still loads.
- The **rules read it**: a move between neighbouring cells is allowed up a rise no steeper than a
  step, allowed down any drop no deeper than a jump (so ledges come out of the ground, one way),
  and blocked otherwise. Walking speed follows the slope (slower uphill, a little faster down).
  Hauls take the same rules with a smaller drop. Transforms carry ground height plus airborne
  height.
- **Throws arc over the ground**: from the Warden's height to the target's; a throw that would
  hit a ridge lands against it; high ground can only be reached by a throw strong enough
  (Sparklings reach highest). Enemies on high ground notice from farther; ridges block their
  line of sight.
- **Drawn from the same data**: one terrain mesh from the heightfield, with cliff faces where the
  slope is steep, and ground types (grass, sand, mud, rock) painted by height and slope.

Done when: all existing levels load and pass their level tests unchanged in outcome; new tests
cover cliffs, one-way drops, slope speed, throws onto and against high ground, and line of sight.

### A2. Water with depth

- Each water body has a **surface level**; depth is surface minus ground. **Shallows** (ankle to
  knee): anyone wades slowly, hauls go slower. **Deeps**: Dewlings only (others flounder as now);
  the Warden cannot enter without gear. **The floor** is drawn under the surface and things can
  lie on it (sunk relics, wrecks), fetched by Dewlings.
- Water levels can **change** during the story (a drained cistern, a raised sluice), which
  changes what is shallow and what is deep.
- Beaches, banks and fords come from the terrain, not from boxes.

Done when: shallows and deeps behave as above in tests, a level can lower its water mid-story,
and the existing water levels play the same or better.

### A3. The Warden can be hurt, and Warden gear

- Every source of harm reaches the Warden: vents, spark arcs, drips, deep water, spit, slams,
  bites, falls from high drops. Clear telegraphs, short invulnerability after a hit, a downed
  state that ends the day early if health runs out (squad returns to the Kiln), and a HUD heart.
- **Gear** (story only), each dropped by a boss and kept for good: **Ember Mantle** (the Warden
  ignores fire), **Insulated Boots** (the Warden ignores spark arcs), **Diving Bell** (the Warden
  walks through deep water), **Grapple Vine** (the Warden climbs ledges and cliff faces up to 6.5 high). None of it
  protects the squad.
- Gear opens Warden-only routes (a shortcut lever behind a vent, a cliff path to a lookout), and
  some parts become reachable only with gear (a return trip), the way the Clock's gifts already
  do.

Done when: tests cover each source of harm on the Warden and each piece of gear; the test player
still clears every lesson (Warden damage is tuned so lessons stay fair).

### A4. Hazards with a source and a purpose

- Hazards become **fixtures**: a furnace with its flues, a lamp-wire with its pylons along a
  path, a cracked pipe that drips over a doorway. A fixture is drawn as the thing it is.
- A **level lint** (a test over every level) checks each hazard sits on a route, a chokepoint, or
  beside a reward, and is not in open ground that is walked round.
- A dev-only **level viewer** (top-down, with height, water depth, hazards, routes and the test
  player's path) to author and review fields.

Done when: the lint passes on every level (existing fields fixed where it fails) and the viewer
works in dev.

---

## Phase B: The vertical slice

### B1. The Wild Quad, rebuilt

The first section through the new kit, to decide by playing before the rest follow.

- A **landmark** seen from the Kiln (the Clock tower, or the high terrace's stone stair), and
  sightlines from every high point to the next place to go.
- **Districts** with their own shape: the lawn (a soft valley), the hedge garden (a sunken
  maze), the river (a real riverbed with a ford and deep pools), the old terraces (cliffs and a
  switchback stair), the lake (beaches, an island, a submerged boathouse floor), the Sunken Lane
  (a cutting with banks), the glasshouse (raised beds and gantries).
- A **main loop** with branches, **shortcuts** that open back toward the Kiln (a fallen tree you
  push over, a sluice gate, a ledge you drop from), and fog that lifts as you explore.
- Hazards rebuilt to A4's rules; one **signature moment** (opening the sluice that drains the
  pond into the river and uncovers its bed).
- The Quad's boss (the Gravelmaw) drops the first gear: the Insulated Boots, so the snapped
  lamp-wires and the stair's fence wire become Warden shortcuts on return trips.

Done when: the section plays end to end, the test player clears it, and the owner signs it off.

### B2. Review checkpoint

Play it on desktop and phone, list what to keep and change, and fold the lessons into the
level-design notes in `docs-design/LEVEL_DESIGN.md` before Phase C.

---

## Phase C: Every section and cave

Each chunk rebuilds one section with A1–A4 and B2's notes: landmark, districts, loop, shortcuts,
fog, hazards with sources, a signature moment, and a boss fight that uses the terrain.

- **C1. The Sunken Orchard**: the cistern drain (the water really falls, uncovering the orchard
  floor); the Diving Bell.
- **C2. The Clockwork Foundry**: restarting the belts; a furnace hall whose flues fire in sequence;
  the Ember Mantle.
- **C3. The Frostglass Observatory**: the dome's gantries and the telescope; spark lines strung
  between instruments. Its boss is the final one, so it drops no gear: the Boots come from the
  Quad, and the Observatory's spark lines are where they pay off.
- **C4. The Autumn Wilds**: the ridge over the waterfall pool, the ha-ha, the hedge maze;
  the Grapple Vine. (Their bosses' fights on ground that matters are left to C7.)
- **C5. The caves**: every cave a hand-built puzzle dungeon, with height (shafts, galleries,
  flooded chambers).
  _The Ice House in 0.131:_ a gallery up a ramp, behind an ice wall, with a one-way drop at its
  end; a melt pool over the ice pit, drained by a sluice. _The Root Cellar in 0.132:_ the Kiln on
  a shelf with a drop down and a ramp back, a wading pool, a root-walled pocket behind a tangle.
  _The Sunken Cistern in 0.133:_ a deep channel to swim, bridge or go round, and a brick walk.
  _The Flue in 0.134:_ two tiers up to the flue's mouth, a drop back, vents breathing in turn.
  _The Star Vault in 0.135:_ the chart room behind a spark line, its fuse box up on the gallery.
  _The Crypt in 0.136:_ a bell loft with a drop, a sump its sluice lets down. C5 done.
- **C6. Two new sections**: candidates are the Bell Tower rooftops (vertical, wind) and the
  Ice House grounds (frozen ponds that crack under weight). Each with its own beasts and gear.
  _Ice House Grounds done in 0.137:_ a sixth section (`icehouse.ts`, opens at 34 parts, no Clock
  parts) on a new `winter` look and tune. Bridges can be pond ice (`BridgeSpawn.ice`): standing at
  dawn, strained by carried weight-seconds (and by the Icebuck, four times over when charging),
  cracking into open water past their strength, frozen again next day. Its boss, the Icebuck,
  flounders on the bank if it goes through; it carries the Hobnail Boots (the Warden walks frozen
  ponds). Its own 34 Grounds relics, secret glade, Sparkling ledge, after-Clock relics, outfit and
  achievements.
  _Bell Tower Rooftops done in 0.138:_ a seventh section (`rooftops.ts`, opens at 38 parts, no
  Clock parts) on a new `rooftop` look and tune, built of terraces: the leads, two ranges, the
  belfry and its top, the clock-face gallery. Gust lanes (`gustSystem.ts`, `LevelSpec.gusts`) blow
  in bursts with a warning, pushing workers, loose and carried hauls, throws in flight and the
  Warden downwind (off ledges where the lane runs to one); wind weather shortens their period. A
  new beast, the Gargoyle (armoured, slams); a Galewing keeps the belfry and carries the Leaden
  Soles (gusts no longer move the Warden). Its own 34 Grounds relics, secret, ledge relic,
  after-Clock relics, outfit and achievement. C6 done.
- **C7. Boss arenas**: every boss fought on ground that matters (high ground, water, an arena that
  changes between phases).
  _Started in 0.130:_ a boss spawn's `arena` lists what changes at each phase (lakes rising or
  falling, belts set running, spark lines put out), for the day. The Mire Lord's pond rises round
  it at each phase (`MIRE_ARENA`). The rest already stand on ground that matters: the Quad's
  Gravelmaw on its mesa, the Galewing over the Foundry's tower top and its vent, the Observatory's
  Gravelmaw and the Hollow Warden among spark lines a fuse box puts out, the Wilds' Gravelmaw by a
  spark line and the Bellwether above the ha-ha's drop. C7 done.
- **C8. Challenges and lessons through the new kit**: re-pace challenge fields and lessons that
  gain terrain; keep medal times honest. _Done in 0.79:_ an expert test player (throws on the
  move, full crews) joins the greedy one; every lesson and timed challenge is paced at the best of
  eight styles (`npm run paces:expert`, winning style kept in `paceStyles.ts`), Diamond at 85% of
  it, Gold and Silver at 1.3 and 1.8 times it, Bronze half the haul. The Lean Squad Trial has
  small locked squads, more beasts and medals by losses at every tier. _Done in 0.144:_ a planner. Two
  more styles (`plans` in `BotStyle`) start the long hauls first, weighing each haul's way home
  against the walk to it, rather than taking jobs nearest-first; fifteen lessons and timed
  challenge fields came in faster and were re-paced. C8 done.

---

## Phase D: A living world

### D1. Beast ecology

- A **relationship table**: allies (a Bogspitter covers a Mossback), neutrals, rivals (Ramhorns
  butt each other), predator and prey, and links with the world (Bogspitters avoid water, a
  Ramhorn breaks a wall it charges into, so it can be lured to open a gate; beasts flee fire).
- Interactions run **only near the player**, inside the camera's view and a margin, so the player
  sees them. Off screen: a cheap deterministic **daily tick** (nests grow, herds move between
  districts, a gate is found broken next morning, fruit falls and is eaten).

### D2. New beasts for the roles

Not more beasts in each field, but more kinds to fill the ecology: a grazer that wanders and can
be herded, a scavenger that steals hauls, a pollinator that regrows Glowcaps, a neutral hauler
that carries for you when fed, and a predator that hunts the others. Each modelled and in the
field guide.

### D3. Weather and time of day

Rain raises water in the Orchard (shallows become deeps), wind in the Foundry bends spark arcs and
carries embers, frost at dawn in the Observatory. Told at the start of the day, and part of the
plan.

---

## Phase E: Home base, museum, globe

### E1. The home base, rebuilt

About 60% of today's footprint, as a village climbing to the Clock tower, the lake below, winding
paths and steps. A camera that pulls back on paths and comes in at doors and residents; pinch and
wheel zoom with limits and a snap back; quick travel from the notice board.

### E2. Things to do at home, and a town that changes

A throwing range with medals, a pod garden to plant and tend, residents who move and talk about
the last day, and small visible changes after every day (a new stall, a repaired bridge, banners
for sections done).

### E3. The museum

A habitat per beast, built in the style of its home section, where it does its idle behaviour
(grazes, paces, lobs at targets) and more appear as more are beaten. Tap a habitat to watch its
telegraphs and attacks, and practise dodging them in safety. Relics in small dioramas of where
they were found.

### E4. The field camera

Photograph beasts in the field (a new action); a photo fills the beast's plaque in the museum and
its page in the field guide, with a few photo goals per beast.

### E5. The globe and its dioramas

Keep the globe. Zooming into a section turns it into a tabletop diorama of that section that
comes back to life as it is restored (water returns, belts turn, lights come on), with the parts
still out marked on it.

---

## Phase F: Story and characters

- **F1. The cast**: better models and their own traits, walk and voice for Proctor Ashwick, the
  rival Warden and the residents.
  _Done in 0.141:_ Warden Quill, the rival, has a model and a place at the base by the notice
  board once the Foundry is open (`residentsHere`), with a habit (striding, tossing a pebble,
  reading the battle boards) and lines of their own on the day's pace and idling. Every resident
  walks their own way (Ashwick's beat, Tindle's hops, Sprocket's waddle, Quill's strides) and
  greets the Warden aloud in their own voice. F1 done.
- **F2. Stakes and scenes**: the stopped Clock shown in the world as days pass; arcs for Ashwick
  and the rival; short in-engine scenes at each section's end. Relics are themed by section:
  today the collection is handed out in order, so a Foundry-sounding find (a coal-scuttle handle)
  can turn up in the Orchard.
  _Relics themed in 0.124:_ each section deals its own corner of the Grounds Collection
  (`groundsFor`) and the ordinary relics that belong there (`RELIC_HOMES`) before the shared rest.
  _The stopped Clock in 0.125:_ ivy creeps up its dais a day at a time while it is unfinished
  (`clockIvy`), cut back by parts brought home. _Section ends in 0.126:_ each Clock section's
  ending scene (`endingScene`) plays the morning after its parts are all home, carrying Ashwick
  (to pride) and Quill (to ally) along their arcs. F2 done.
- **F3. The day's log**: a card at the end of every day that sums it up and gives a lead for
  tomorrow.

## Phase G: Music

- **G1.** A theme for each area as a variation on the main theme, with layers that answer
  danger, finds and the time of day.
  _Done in 0.127:_ the layers were there already (parts that join with danger, a jingle per haul
  for finds, morning, day and sunset arrangements); now each of the story's places quotes the
  Clock's theme once in every sixteen bars in its own mode and voice (`themeBar`).

## Phase H: Mobile, performance, release

- **H1.** Mobile comfort: camera, touch targets, zoom and tap walking in the field and the hub.
  _Started in 0.79:_ the field's map view fits the whole field on any screen, pans and zooms on
  its own, rests the Warden's controls, and walks the Warden to a tapped place (the other Warden
  keeps walking when switched away). Still open: tap walking outside the map, hub touch targets.
  _Done in 0.128:_ every button at the home base and on the globe is at least 44px tall on a touch
  screen. Tap walking outside the map is dropped: in play a touch on the field throws (I5), and
  the map view is where a tap walks. H1 done.
- **H2.** Performance budgets re-checked after Phases A–E on low, medium and high.
  _Done in 0.129:_ measured in docs-design/PERFORMANCE.md; an e2e test holds a story field on low
  graphics under 2,600 draw calls and 1.6 million triangles. Next saving if needed: instancing
  the built-in beast and prop shapes on low.
- **H3.** Release pass: changelog, store pages, desktop builds.
  _Checked at 0.129:_ the changelog is kept with every release and shown in the game; store pages
  are dropped (the game is on GitHub Pages only, by the owner's decision); `npm run build:desktop`
  packs a working Linux zip from the current build (Windows the same way). H3 done.

---

## Phase I: Feel and fewer buttons (owner's notes, 0.79 play test)

What the owner found on a phone after 0.79, and ideas to talk over. The aim for this phase:
fewer buttons, less text, more done by touching the world itself.

- **I1. Upgrades at home that show.** Fixes first:
  - On a phone the Upgrade button covers a building's other buttons.
  - It stays live once an upgrade has started. Instead, it greys out and reads "Building…".
  - Nothing shows the work. Add scaffolding, Sproutlings hammering and a crane or frame that
    rises as it goes. The building pops into its new look when done, with a small fanfare.
  - _Done in 0.80:_ the room bar is one short row on a phone, with the zoom buttons, cards and
    prompts stacked above it; a site's button reads "Building…", greyed. Sites raise their
    scaffold when paid for, a crane turns over them and Sproutlings hammer on the boards (heard
    close by). The homecoming tour shows each site, then the building springs up with dust and a
    fanfare; the tour waits for the 3D view, so a slow phone no longer misses it.
- **I2. Home base rebuilt as a place, not menus.** Building, laying out and moving buildings
  feel like a browser game with text. The aim is free building like _Cult of the Lamb_, with as
  little and as plain text as _Kirby and the Forgotten Land_. Like _Bastion_, each building has a
  short, clear choice, its own look and animation, and something to do with it.
  - Place a building by carrying a blueprint and setting down a ghost of it on the ground. It
    snaps to a soft grid, can be turned, and turns red where it won't fit. Moving a building
    works the same way: pick it up and set it down.
  - Each building has one signature thing to do, shown and not written. Examples: the Forge
    hammering gear, the Kiln's hatchery, the museum's dioramas, the throwing range.
  - Building cards show icons and costs, and one line at most.
  - _Done in 0.83 (with I2a):_ buildings go anywhere on open ground
    (`src/game/hub/placement.ts`: 1-unit grid, quarter turns, a path's width between
    buildings, the door kept clear; `buildMode.ts`: closed districts, the plaza and pier kept
    clear, and a flood fill so nothing is walled off). Stored as `placed` on the story save;
    old plot trades still load. The tray's cards are an icon and a cost or rank, a hold shows
    the one line.
  - _Done in 0.85:_ each building has its own thing to do (`roomShow.ts`, a `show` station in
    `rooms.ts`): ring for breakfast and the sleepers bounce awake, water the seedlings, trim the
    lamp, fill the nectar trough, ring for a bout, start a haul, stoke the green kiln, and one per
    kind's hall (fan the coal, stir the pool, lift the stone, open the jar, prune the briar). The
    Sproutlings in the room gather round, bop or cheer, with a burst of sparks, water, dust,
    petals or glow and its own sound. No text beyond the station's name.
- **I2a. Build mode with a free camera, like an RTS.** Owner's choice. Walking around to
  build is hard on a phone, and a free camera makes rearranging easy. Drag to pan, pinch to
  zoom, and pick buildings from a tray along the bottom. Here, short explanations fit
  (tooltips on hold).
  - _Done in 0.83:_ the Build button; the view looks at the point you drag to
    (`buildPan.ts`, `BuildView.tsx`), and a carried building sits at the middle of it, so on a
    phone one finger does everything. Turn, Set down (Build here · cost for a blueprint) and
    Cancel; a tap on a building picks it up.
- **I3. A home with a reason.** Like Pikmin 4's base, the place should have a story. Candidates,
  to pick one:
  - a walled garden on a hilltop above the fog that beasts can't climb, reached by a lift;
  - an island in the Quad's pond, cut off by the water;
  - the top of the old clock tower itself.
    The base grows as the Clock is restored: new terraces open, and the view below changes.

  **Owner's direction: all three, as an expanding base.**
  - The home starts small. The other places are expansions reached by building your way there:
    a bridge to the island, a lift up the hill, stairs into the tower.
  - Extra parts brought home are thrown onto a dock, and those parts build the way.
  - Each new area has a small event or fight to make it safe.
  - Each brings its own building choices, things to discover and a little game of its own,
    played on the home ground.
  - Expansions can be done in any order. What opens them is what you bring back from the world:
    parts, treasures, and the ideas and knowledge of the people you rescue (I8).
  - _Done in 0.86 (first part):_ spare parts (`src/game/hub/expansions.ts`): every relic home
    brings one, stored as `grounds` on the story (old stories get one for each relic already
    home) and heaped as crates on the dock by the pier. Three ways, 12 spare parts each, in
    any order: a bridge over the Banner Green's pond to Pond Island, a lift up the cliff behind
    the Yards to the Hill Garden (6 Clock parts home), and stairs up the Clock's tower to its
    crown (12 parts home). Each place is an outdoor room (`placeFor` in `rooms.ts`: water, fog
    or sky round about) with one event to make it safe: clear the brambles, shoo the grazers,
    free the great bell. Then it has its own things to do. Rescued people's ideas as keys came
    with I8 in 0.87.
  - _Done in 0.88 (the places' games):_ `src/game/hub/placeGames.ts` and
    `src/ui/hub/PlaceGame.tsx`. Pond Island: skip stones (a power meter, then a tap on each
    touch of the water as its ring closes). The Hill Garden: the grazers are a fight (tap to
    throw; two hits send one off; keep a bed and the garden is safe), and after that the same
    at dusk, harder, is its game. The Clock's crown: four coloured bells play a tune to ring
    back, a note longer each round. Bests kept on the grounds, with medals and coins the
    first time.
  - _Done in 0.89 (the places' buildings):_ `src/game/hub/placeBuildings.ts`: a plot in each
    safe place with a choice of two (swap later at full price), for coins and spare parts,
    each helping at home overnight and never on the field: fish weir (+15 coins a homecoming)
    or boat shed (+1 spare part); beehive (2 more fed) or herb terrace (1 more of the lost back);
    clockmaker's bench (+2 spare parts a Clock part) or cradle loft (1 more raised). I3 is done.

- **I4. Map by zooming out, no Map button.** On a phone the map view would not zoom or pan, and
  normal play could zoom out further than the map, so the map adds nothing. Replace it:
  - Pinch past the furthest play zoom and the camera snaps out to the map, with a clear jump and
    a sound. In the map a tap walks the Warden there instead of throwing. Pinching back in
    returns to play.
  - Keep the 0.79 parts: the walk ring, the other Warden walking on, and drag to pan.
  - Remove the Map button and the V key (a pad can keep Y as a shortcut).
  - _Done in 0.81:_ one zoom ladder (`src/game/camera/zoomLadder.ts`): play zoom stops at 70% of
    the map's fit, so the map always shows more; a pinch well past the end, or the wheel, keys
    or D-pad pushed against it for a moment, jumps out with a quick camera move and a whoosh,
    and the same inward drops back to play. Map button and V gone (old saved V bindings let go).
- **I5. Fewer buttons, more gestures** (proposals to discuss):
  - **One action button** that changes with what is under the aim or near the Warden: throw,
    knock, go down, open the Kiln, lift. It replaces separate prompt chips.
  - **Whistle and dismiss on the Warden:** press and hold on the Warden to whistle (the circle
    grows under the finger), and double-tap the Warden to dismiss.
  - **Choose a kind by swiping on the throw button:** swipe up or down to change kind, or hold
    for the kind wheel. This replaces the row of kind chips.
  - **Panels open on a tap, not by walking near.** The Kiln panel today pops up whenever the
    Warden stands by it, even over the map.
  - **Switch Wardens by tapping the other one** on screen, at the screen's edge, or on the
    map (zoomed out). Drag from one
    Warden to the other to split the squad, replacing the split button.
  - **Idle Sproutlings join the Warden on their own** when the Warden walks right past them,
    so there's less whistling for stragglers.
  - **Fast-forward** only when nothing needs the player (everyone busy), with a single tap.
  - **Haptics** on a phone: a light buzz for a throw, a stronger one for a hit taken.
  - _Done in 0.83:_ a touch that starts on a Warden is a Warden gesture
    (`src/game/commands/wardenGesture.ts`): hold to whistle (drag carries the ring), double-tap
    to dismiss, tap the other Warden to switch, flick onto them to split. No touch throw button
    exists (the field is the throw), so the swipe went on the Kind button
    (`kindSwipe.ts`: tap, swipe up or down, hold for the wheel; the wheel now has five slices).
    One action button on a phone (`src/ui/fieldAction.ts`) replaces the prompt chips; the Kiln
    panel opens on a tap. Idle Sproutlings join when the Warden walks within 1.4 of them, once
    the Warden has been 4 away (so a dismissal holds); SIM_VERSION 2. Fast-forward runs only
    while everyone is busy (`fastForward.ts`), a tap toggle on a phone. Haptics through
    `navigator.vibrate`, with a Vibration setting. Left for I7: removing the Whistle, Dismiss
    and split buttons and the kind chips once the owner has tried the gestures on a phone.
- **I5a. Press-and-hold that works on every phone.** A long press must never select text,
  open the copy menu or callout, or start the browser's drag. Set this on the canvas and every
  control: no text selection, no touch callout, no default touch actions, no context menu, and
  prevent the default on touch start where needed. Check it on iOS Safari and Android Chrome
  with a test that does a long press.
  - _Done in 0.82:_ `src/ui/pressGuard.ts` (with unit tests) stops the copy menu, selection
    and image drags page-wide; the stylesheet turns off selection, the callout and the tap
    flash everywhere but text fields and `.selectable`; `e2e/longPress.spec.ts` long-presses
    on a phone-sized Chromium. Headless Chromium has no long-press menu to trigger, and WebKit
    is not installed here, so the owner's phone remains the check on iOS.
- **I6. Less text everywhere.** Briefings, tutorials and results become icons, one short line
  and showing by doing (a ghost finger that does the move once). Results show the medal with a
  short animation and three numbers at most, with the rest a tap away.
  - _Done in 0.83:_ results open on the medal ceremony, the stamp and at most three numbers with
    pictures (`src/ui/resultNumbers.ts`) and one or two short lines; the rest sits behind More.
    Briefings show the field, a row of picture chips (Sunshards, squad by kind, clock) and one
    sentence (`src/ui/glance.ts`), the rest behind More. The guided morning's lines are one short
    sentence each, and on a phone a ghost finger (`src/ui/GhostFinger.tsx`, driven by
    `ghostMove` in `guide.ts`) does the move once where it is done.

- **I7. Default controls made for each device.** One set of bindings for all three devices
  is a compromise.
  - **Touch:** tap the ground to throw. Whistle starts at the Warden and is dragged out. Pinch
    out for the map, where a tap walks. Panels open on a tap.
  - **Pad:** the right stick aims, with the triggers to throw and whistle.
  - **Mouse and keyboard:** click to throw and right-click to whistle, with keys for kinds.
  - Each device gets its own tutorial prompts. Rebinding stays as it is.
  - _Done in 0.84:_ the defaults already matched (touch from I5, RT/LT and the right stick on a
    pad, click and right-click with number keys on a keyboard); the gaps were Thornlings with
    no number key (now 5, "any kind" moved to 6 with a save migration) and no pad buttons for
    two Wardens (R3 switches, L3 splits). The home base's hint and Map button name only the
    device in hand. The Whistle, Dismiss and split buttons and kind chips stay until the
    owner has tried the I5 gestures on a phone.
- **I8. Wardens and characters with their own character, and people to rescue.**
  - The Wardens look and feel different: silhouette, idle animations, voice sounds and one
    small perk each (one throws further, one whistles wider, say).
  - Out in the sections there are characters to rescue: stuck in a cave, held by a boss, lost
    in the fog. Each is one of a kind, moves into the home base, and brings a building, a
    service or an idea that opens an expansion (I3). Each has a little story told in a few
    lines.
  - _Done in 0.87 (the Wardens):_ the second Warden is Fern (`src/game/captain/wardens.ts`),
    in a slate-blue coat, brass trim and a hood, taller and narrower with a bouncier step; the
    first wears the player's outfit. Each is drawn as themself whichever is in play (the one
    aside is a full figure now, not a capsule), has a voice chirp on being taken up, and is
    named on the HUD with their knack. Knacks, only on a day with both out (solo days are
    unchanged): the first throws 15% further, Fern's whistle reaches 30% wider. SIM_VERSION 3.
    The eighth gift had no name or text in the game's text; it now introduces Fern.
    People to rescue (`src/game/story/castaways.ts`): Pip, Wick and Hob are caged by the
    Quad's, Orchard's and Foundry's bosses in the story, found by walking up once the boss is
    beaten (`'found'` event, `sim.found`). They live at the base and can be talked to; Pip adds
    half again spare parts, Wick opens the lift and Hob the stairs (in place of Clock parts).

---

## Phase J: Whole-game review (0.79), with the owner's answers

- **J1. Front menu: three doors, not eight.**
  - **Players:** no card of its own. The icons at the top right ("Press Start to join", B on
    the second pad to leave) are enough.
  - **In the story, not the menu:** Journal, Field Guide and Wardrobe become things in the home
    base.
  - **Credits:** removed entirely.
  - **Settings:** cut down to three tabs: Controls, Graphics/Audio/Play, Accessibility. No full
    changelog in it.
  - **What's new:** tapping the version number on the title screen opens a small pop-up with
    the latest version's main points only.
  - **Challenges:** one card. It opens a set of identical-looking doors, one per challenge
    type, with Battles and Time Attack among them. Each door opens a map picker in the manner
    of Pikmin 3's challenge select. At the top, a blurb gives the type's rules, scoring and
    limits.
  - **Leaderboard:** shown on hover or select of each map in the picker (top times beside the
    map), not as a full text screen of its own.
  - _Done in 0.90 (first part):_ the main menu is three doors (story, challenges, settings);
    Time Attack, Battles and the leaderboard are tabs behind Challenges (`MODE_SCREENS`); the
    Players card and the Extras are gone (the P2 chip stays). Journal, Field Guide, trophies
    and secrets are stations in the cottage (`HOME_SCREENS`, Back goes home to the same spot);
    the Wardrobe was already there. Settings in three tabs; the version number opens a
    pop-up of the latest version's main points (`mainPoint`); Credits screen and changelog
    removed from the menus.
  - _Done in 0.91:_ the Challenges door opens a row of identical doors (each challenge type,
    Time Attack, Battles); Back from anything behind them returns to the doors (`CHALLENGE_SCREENS`).
    A challenge's door opens a map picker: rules on top (folded on a phone), the twelve fields
    as pictures drawn from their layouts (`FieldSketch`), and the picked field's card with its
    Platinum line, your best and the board's top five (`useBoard`, shared with the full board).
    Hover, focus or a first tap picks; click, A or a second tap plays. The leaderboard tab is
    gone; "Whole board" opens it on the picked field.
- **J1a. Challenge types that are truly different, or merged.** Check each type against the
  others.
  - **Time Attack, Treasure Hunt, Mission and Dandori:** is each a different game, or the same
    day with different scoring? If they can't be made truly different, merge them into one and
    let the maps' variety be the excitement.
    - _Done in 0.92:_ they were the same day scored three ways, so the Mission and the Dandori
      Challenge are merged into the Treasure Hunt, which keeps its rule (treasure, survivors,
      time left) and all 36 fields, ordered by the test player's re-measured pace. Medals won on
      the old fields carry over to the same field (`mergedHuntMedals`); their scores and board
      runs, judged by the old rules, do not. Time Attack stays apart: it is the lessons against
      the clock, with ghosts and splits.
  - **Escort, rebuilt:**
    - The level starts with prep: the beasts are not out yet.
    - Once the relic moves, beasts spawn in waves and the player defends the carriers. Drop the
      relic and you lose.
    - Scored by distance reached and time.
    - Second form: escort a person from the story while they research, collect or travel.
      Beasts spawn in, so the way can't be cleared ahead.
    - _Done in 0.93 (first form):_ an Escort day starts quiet; the field's beasts come out when
      the relic is first lifted, and its ambushes are timed from that moment. Once it has set
      off, five seconds unlifted loses the day (`relicDropped`). Scored by the share of the path
      home it came (`Simulation.escort.best`, 10 points a percent) and, once home, the time left.
      The HUD shows the way home and counts down a drop. Paces re-measured; briefs updated.
      Still open: the second form, escorting a person from the story.
    - _Done in 0.140 (second form):_ an Escort field can have a guest (`LevelSpec.guest`: a
      castaway, an errand and a route with stops) instead of a relic. They set off when the Warden
      comes to them, walk while the Warden keeps within nine paces, stop to study where the route
      says, and cower from a beast close by. Beasts go for them first and any blow that lands by
      them costs a heart; out of six, the day is lost (`guestLost`). Three fields, after the
      twelve relic ones: Wick's Survey, Pip's Gathering and Hob's Errand. The test player walks
      at the guest's shoulder and fights what comes near them.
  - **Expedition:** keep the cave diving, but make sure it plays differently from Time Attack
    with caves (for example, resources carried between floors, a squad you can't replace below,
    a choice of route down). Otherwise merge it.
    - _Done in 0.93 (first part):_ the floors' Kilns take treasure but grow nobody (a squad you
      can't replace below): grow on the surface, then go down with what you have. Paces
      (headcounts) re-measured. Still open: resources carried between floors and a choice of
      route down.
    - _Done in 0.139:_ a field or floor can have more than one way down (`LevelSpec.descents`,
      the builder's `.descent` called again); the one nearest the Warden is taken, and the squad
      comes back up it. The Catacombs and Glowcap Grotto fork to a side cave each. Seed pods and
      Sapdrops lying within four paces of the stair go down with the squad, and a pod brought
      down grows Sproutlings at a floor's Kiln, which otherwise grows nobody.
  - **Every challenge map** is rebuilt for its own type on the new kit, as the story sections
    were.
    - _First pass in 0.142:_ raised ground where it serves the type, each re-measured by the test
      player: knolls for the Sleeping Giants and a bluff for Bridge Watch (Trial: where losses
      happen), corner mounds with drops on Orchard Ring (Growing: carcasses home quicker), a
      Spitter's mound on Herd and Harvest (Hunt), and a high bank the beasts come down from on
      Two Paths (Escort). Tried and dropped: a hamper on Picnic Blanket (the test player could no
      longer clear it). Still open: the rest of the fields, field by field.
    - _Second pass in 0.143:_ rock shelves under two of Wasp Grove's nests (Trial), a rise for
      Mound Meadow's Bogspitter and a high pasture on Beast Country (Growing), quarry benches
      on The Old Mine's surface (Expedition), Sapdrop lofts in The Sap Works and a barrow on Mound Field
      (Hunt), and a relic dais on The Crossroads (Escort).
    - _Where it ends:_ after the two passes, every challenge type has fields standing on raised
      ground where its idea is about height (losses at a cliff's foot, a carcass brought off a
      drop, beasts arriving from above, a relic coming down). The rest are already built on the
      kit's other pieces, each around its own: bridges and fords, belts, vents, coils, drips,
      gates in wall gaps, beacons, buried finds and mounds. Raising those (the moated and walled
      keeps above all) would fight the gates in their gaps, so they stay as they are. J1a done.
- **J2. A new game and a day's start that are played, not read.**
  - A short opening scene, then into play.
  - The pre-day camp screen goes. Players walk out of the gate.
  - Each mechanic is explained when it opens up and is first needed, never all at once.
  - **Graded hints, at the player's own pace:**
    - first a highlight on the thing to do;
    - if they still haven't done it after a while, a ghost hand doing the move;
    - only then a one-line text.
  - The moment the player does the thing, its highlight, hand or text goes away and never
    lingers. A quick player never waits for a tutorial, and a new player is never left without
    help.
  - _Done in 0.96:_ a new story goes from the menu straight onto the field and its opening
    scene; story days have no briefing (the globe is the choice, the field the start). The
    guided morning's hints are graded: a mint ring on the field (and a glow on the phone's stick
    or button) from the start, the ghost finger after 4 seconds, the line after 10 (6 without a
    finger). Left: walking out of a gate instead of the ship's globe, and graded hints for the
    mechanics met after the first morning (the coach's tips still come as text).
  - _Done in 0.119:_ the coach's tips about a place (`idle`, `dazed`, `boss-open`, `beacon`)
    have a `spot`: a mint ring there (`coachRing`, drawn by WalkMarkers) for `RING_SECONDS`, said
    only if the rule still applies, dropped at once if the player has dealt with it. Left:
    walking out of a gate instead of the ship's globe.
  - _Done in 0.123:_ the home base's south hedge has a gate past the pond (`FIELD_GATE`);
    walking out through it (`throughGate`) sets off for the place last gone to, with no globe.
    The ship's globe stays for anywhere else and for packing supplies.
- **J3. A calm HUD that opens up when it matters.** Keep the information, but condense it and
  show only what matters now.
  - Changing the Sproutling kind shows each kind's count for a moment, then folds back to the
    total.
  - Similarly:
    - the shard count opens on a delivery, then folds back;
    - money shows when earned or spent;
    - health shows when it changes or is low;
    - the boss bar shows only in a fight;
    - pace marks show only near a rank's time.
  - The prompts merge into the one action button (I5).
  - Ask the owner when something is unclear.
  - _Done in 0.95:_ the squad chip folds to the chosen kind and the total, opening on a change of
    kind or a tap; shards, coins and health open on a change (health stays while low); the boss
    bar shows only for a roused boss, or a hurt one close by; pace marks show from 30 seconds
    before their time. The More toggle opens everything. The prompts were merged in I5.
- **J4. Ceremonies only for big moments.**
  - Clock parts fly in quickly, and several can animate at once: a day can bring many home.
  - Challenge results come up at once, so replaying for a better time is never slowed down.
  - Full ceremonies are kept for the biggest events (a boss beaten, the Clock rebuilt, a new
    area opened).
  - _Done in 0.94:_ the day's parts fly up to the Clock together, staggered a third of a second
    apart, each chiming as it is in; results for anything played for a better time (challenges,
    Time Attack, battles) come up at once with the fanfare. Story days keep the full ceremony.
- **J5. Game feel (juice).** Go through every action for a sound, a little squash and stretch,
  and a camera beat:
  - throws, landings, carry chants, deliveries, chain sounds, hits, losses;
  - one consistent animation language, and a limit on screen shake.
  - **Sproutlings' cheers and mourning:** never a cutscene and never a pause. A blink-and-you-
    miss-it moment, and rare: collecting and losing happen all day.
  - _Done in 0.122: every event already had a sound and a cheer, and the shake is capped with a
    calm setting; idle friends near a loss now bow their heads for a second._
- **J6. Losses you can read, without stopping.** Where a Sproutling is lost, a small icon of
  what got it (fire, water, a beast's bite) floats up and fades in a second, in the field.
  The player learns the cause without anything pausing. The day's card can tally causes in
  icons. Danger also shows on the zoomed-out map. Nothing pauses the game, since losses are
  frequent.
  - _Done in 0.97:_ each loss carries its cause (fire, water, shock, crushed, eaten); its icon
    floats up where it fell and fades in a second and a half, the map shows it for three
    seconds, and the day's card counts losses by cause in icons. The map already showed beasts
    and Sproutlings in danger.
- **J7. Goals the player picks.** The next goals can be pinned or unpinned by the player, so
  they take only the room the player wants. Medals and finds unlock decorations and outfits
  for the base and the Wardens.
  - _Done in 0.97 (goals):_ a Goals list at the home base (the story's lead, the section's
    parts and relics, achievements under way, nearest first) with a pin on each, up to three;
    pinned goals show under the home base's buttons and on a story day's field (behind More on
    a phone). Outfits were already earned by medals and finds; decorations for the base earned
    the same way are still to come.
- **J8. (Dropped: watching the bot's run would spoil learning a map yourself.)** A daily
  seeded challenge with its own board may still come later.
- **J9. (Dropped: days are long by design and there is a pause; no saving in the middle of a
  day.)**
- **J10. More character in Sproutling models.** Extra colour and shape cues go in the
  Accessibility settings, not on the HUD.
  - _Done in 0.99:_ a gait for each kind (bounce, waddle, stomp, skitter, march) and a Big kind
    crowns setting (half as big again). The colour-blind palettes and the crowns' distinct
    outlines were already there.
- **J11. Consistent, shallow menus (owner agreed).**
  - Every menu uses one layout: the same header, the same card style, and the Back button in
    the same place on every screen. The phone's back gesture, Escape and the pad's B all do the
    same thing.
  - Menus are as shallow as possible: every screen within two taps of the title, no button that
    needs a scroll to reach.
  - Goes with J1: items move out of the menus into the story.
  - Touch, pad and keyboard checked to work alike on every screen.
  - _Done in 0.121:_ the last of it was the phone's back gesture: `useBackGesture` keeps a
    history entry and sends `popstate` to the same `back()` as Escape and B (a running day
    pauses), letting it leave the page only from the main menu. Every screen off the menu
    already had `MenuNav`'s Back (the players lobby has Done, Escape and B); e2e checks the
    gesture.
- **J12. Story told by acting, not reading.**
  - Lines appear as speech bubbles over the character, and walking away skips them.
  - Short lines with voice sounds, at most two lines at a time.
  - Text is removed wherever showing will do.
  - _Done in 0.120:_ scenes no longer hold the day (their `camera` was never used): the loop
    times each line and ends the scene once the Warden walks `SCENE_WALK_AWAY` (8) from where
    it began; start-of-day scenes queue one after another per day. Tindle's and the Warden's
    lines are a `.bubble` over the Warden (`wardenScreen`), the radio's stay along the bottom,
    raised above the touch controls.
- **J13. Sharing (owner agreed).** A photo card or a replay link to share, and co-op invites
  from a phone.
  - _Done in 0.98:_ the photo card was there (results, Share a card); now a board run kept
    with its replay has a Share link that opens the game on that replay (`?watch=`), and hosting
    an online room offers Invite a friend, a link that opens the battles and joins the room
    (`?join=`). Both use the phone's share sheet, or copy the link. Co-op in the story is
    two players on one device, so its invite is the online room's.

## Phase K: Further proposals, with the owner's answers

- **K1. Show it in the world, not on the HUD (agreed).**
  - A small crew count over each haul as it is staffed (2/4), gone once it moves.
  - The aim ring shows which job a throw will join.
  - _Done in 0.100:_ the crew count hides once a haul moves; a gold ring marks the haul or
    beast a throw at the cursor would join, found the way a landing Sproutling finds its job.
- **K2. Sound as information (agreed).**
  - Distinct short cues: a haul fully staffed, a Sproutling gone idle, one in danger (heard
    from its direction).
  - Fewer things need watching on screen.
  - _Done in 0.101:_ three positional cues: a rising chime when a haul's crew lifts it, a
    falling note when a Sproutling stays idle 2 s after a job (at most one every 4 s), and a
    sharp double beep when one falls into danger.
- **K3. Sunset shown in the field (agreed, with a rule).** As sunset comes, the field shows it:
  a short animation of who is safe and who is not.
  - Sproutlings do **not** run home by themselves. Leaving some behind through carelessness is
    part of the game.
  - Only those inside a Kiln's or a beacon's circle are safe. The rest are left to the night,
    as now.
  - The count of the safe and the lost is shown in the field, quickly and skippable, instead of
    a tally screen.
  - _Done in 0.103:_ when a story day ends (sunset, or called early) the field holds for about
    three seconds: rings pop up from the Kiln outwards (mint safe, amber brought in on the first
    night or spared on Relaxed, red left), with the count over the field; a tap goes on. The
    field and the settled day use one rule (`sunsetFates`). The day's card drops the two rows.
- **K4. Free moves at home (agreed).** Moving a building costs nothing, and the last placement
  can be undone, to encourage trying layouts.
  - _Done in 0.100:_ moves were already free; build mode now has Undo move for the last move
    (a new building is not unbuilt this way: it was paid for).
- **K5. (Dropped.)** A short blurb at the top of each challenge type's map picker is enough;
  the first map teaches the rest. No separate tutorial.
- **K6. One matching style across the game (agreed).** One style for kinds, resources,
  buttons, prompts and menus, written down as a short style guide so new screens match.
  - _Done in 0.104:_ `docs-design/STYLE_GUIDE.md` (what each colour means, one icon per
    resource, one main button, panels, prompts, a checklist); kind colours from `palette.ts`
    only (`KIND_BODY`) in the hub, menus and manual; Thornlings styled wherever kinds are, with
    a test that every kind-coloured rule covers all five.
- **K7. (Dropped.)** The owner reports by message. The version number appears only on the title
  screen (see J1).
- **K8. Residents who notice (agreed).** The people in the home base change their one-line
  remarks as the story moves on, and comment on new buildings and rescued friends.
  - _Done in 0.102:_ a remark per resident for each stage of the Clock (none, a third, two
    thirds, nearly, whole); news of a friend brought home or a new building, then a standing
    remark about the newest friend and way; Pip, Wick and Hob each remark on the base as it is.
- **K9. (Dropped.)** No assist options. Bronze is the gentle goal and challenges are meant to
  challenge. The story stays balanced so a casual player can finish it while experts excel by
  speed and by how much they get done each day.

## Phase L: Critic's pass over the whole game, with the owner's answers

### The moment-to-moment loop

- **L1. Send a crew in one gesture (agreed).**
  - Double-tap (or double-click) a haul to send exactly the crew it needs.
  - Press and hold on it to send a full crew (twice its weight: the fastest).
  - The squad's nearest fitting kind goes. Single taps still throw one at a time.
  - _Done in 0.110:_ `commands/crewGesture.ts` reads any throw press (click, tap, pad) for a
    double (320 ms, same spot) or a still hold (450 ms); `sendCrew` (workers/squad.ts) picks the
    haul under the cursor within 22 units of the Warden, counts those holding it, on their way or
    in the air to it, and sends the nearest followers that can reach it (waders for water) up to
    its weight or its full crew; a full send stops the held throw. Logged as replay events
    `crew`/`crewFull`; not offered in online battles.
- **L2. Idle you can see (agreed, keeping the counter).** An idle Sproutling sits down with a
  small "?" over it, visible from the map zoom. The idle counter stays on the HUD, so the
  player knows there are some to look for. It folds away to nothing when nobody is idle (J3).
  - _Done in 0.105:_ after 1.5 s idle a Sproutling sits (unless chatting) and gets a "?"
    badge, one instanced billboard sized to the camera's height; the Idle chip hides at 0
    (shown with the HUD's details).
- **L3. A lob without a new input (agreed, changed so it doesn't clash with L1).** Holding
  is taken by L1, so the lob is chosen by the throw itself:
  - aimed at a ledge within the kind's reach, or over a low wall, the Sproutling goes in a high
    arc;
  - otherwise it is thrown flat and fast.
  - The aim ring shows which arc is coming. No hold, no extra button.
  - _Done in 0.111:_ `isLob` (throwing/throwSystem.ts) lobs when the landing is over
    `THROW.lobRise` (0.6) above the Warden's feet, a wall breaks the line (`wadeNav`), or the
    ground along it crests that far above both ends. A lob keeps the old 3.5 arc; a flat throw rises
    only 1.1. Both take the same time (a slower lob would have meant re-measuring every
    Platinum time), so the rules and replays are unchanged. `AimArc` draws the same choice (big
    amber dots for a lob).
- **L4. Fights with a rhythm (agreed).**
  - Every beast gets a moment when it is open: staggered after a hit to its weak point,
    flipped, or winded. Throwing then does extra damage.
  - A charge order sends the squad in a wedge.
  - Read-and-react rather than swarm-and-wait, without new buttons.
  - _Done in 0.112:_ `hitFromBehind` (enemies/combat.ts): a Sproutling thrown from behind a
    beast (more than ~107° off its facing) puts it in `recover` for 1.4 s, then `openCool`
    keeps it from another stagger for 6 s; bosses and the beasts with their own openings
    (shellback, grub, hedgehog, mimic, slug, moth, galewing, wasps) are left out. Any open beast
    (`recover` or `isOpen`) takes double impact from a thrown Sproutling. `rushSquad` sends the
    squad to `wedgeSpot`s, point on the cursor, instead of a random spread. Stars show a stagger.
    `SIM_VERSION` 4.

### Planning (the heart of dandori)

- **L5. Plan on the map (agreed).** In the zoomed-out map, drop up to three numbered pins as
  the plan for the day. They show in the field as faint markers. A pin clears itself when the
  Warden reaches its spot, and a tap removes one by hand.
  - _Done in 0.106:_ a press held 0.45 s still on the map (or a right click) drops a pin; a tap
    on a pin removes it, elsewhere it still walks; pins are for the day only (`commands/plan.ts`),
    drawn as a mint ring and post with a numbered badge sized to the zoom, over the map's cloud.
- **L6. See your day afterwards (agreed).** On the day's card (F3), a tap plays a fast-forward of
  the Warden's path over the map (already recorded as `sim.track`), with deliveries flashing
  as they land. Only on a tap.
  - _Done in 0.107:_ the store keeps the day's `sim.track` and delivery times (story days);
    `DayReplay` draws them over `SectionMap` (now with an overlay and a cropped view) in 8 s,
    with Again and Close.

### The story's pacing and freshness (all agreed)

- **L7. Field events on revisits.** Now and then a section has an event for the day: a nectar
  shower, a beast migration across the lawn, a visiting trader at the base, fog with glowing
  finds.
  - _Done in 0.114:_ `campaign/fieldEvents.ts`: about one revisited day in three (not before day 3) has a nectar shower (dew on every pod's plant), a migration (beaten small beasts back
    without `REGROW_DAYS`, only when some are away) or, on misty days only, a glowing fog
    (Glowcaps up by 5 s, twice as long). A trader calls about one evening in five from day 4,
    selling supplies at half price, Trading Post or not. Fixed by section and day, so forecast
    on the results screen and the globe. `dayEvent` and `dayField` in campaign.ts.
- **L8. A dusk run, by choice.** After some days, a short optional run at dusk: glowing beasts,
  rare finds, high risk, only the safe circles to retreat to.
  - _Done in 0.115:_ `campaign/dusk.ts`: from day 6, and three days apart, `setOff(…, atDusk)`
    marks the day a dusk run (`state.dusk`, then `lastDusk`). `dayField` makes it 40% long, Hard,
    with every returning beast back and the Glowcaps up from the start at double weight;
    `sunsetFates` then counts only the safe rings. `level.dusk` dims the light (SkyLight) and
    makes the beasts glow (EnemyMeshes).
- **L9. After the Clock.** Once the Clock is whole: the sections remixed (beasts moved, new
  finds, harder weather) as a second round, plus the last of the collectibles.
  - _Done in 0.116:_ `campaign/afterClock.ts`: with `clockWhole`, `dayField` swaps the
    returning beasts' spots by a shuffle fixed per section (`remixBeasts`, newts only with newts,
    list places kept for the records), adds `afterTreasures` (two per section at its first parts'
    spots, relics in `story/afterRelics.ts`, settled as relics) and `weatherFor(…, after)` turns
    clear and mist to the section's rough weather.
- **L10. A twist at the middle.** A turn halfway through the story (the Hollow Warden taking a
  section back, or a rescued character revealing why the Clock stopped), planned with F2.
  - _Done in 0.117:_ the Hollow Warden takes a section back. `withTwist` in `settleDay`, the
    night `allPartsHome` reaches `TWIST_AT` (half the parts): the section record with the most
    gates, beacons and beasts done (`openedUp`) is `reclaim`ed (bramble gates, beacons and
    returning beasts undone) and `state.twist` is kept. `twistScene` plays the next morning;
    the log entry says so. (Sprocket's confession already opens the Observatory.)

### Economy and collecting (agreed)

- **L11. One currency audit.** Every currency and token (coins, Clock parts, relics, nectar,
  dock parts in I3) gets one clear use and one clear source. Any that overlap are merged.
  - _Done in 0.113:_ `docs-design/CURRENCIES.md` lists each currency's one source and one use.
    Two overlaps merged: sprays are brewed from berries only (`buySpray` and `SPRAY_PRICES`
    gone), and the places' buildings cost spare parts alone (6/6/8/8/10/10, no coins). The
    mini-games' first-medal coins stay as a one-off prize.
- **L12. Rare sights.** Very rare variants to spot (a golden Sproutling, a beast with a
  different coat), noted in the Field Guide.
  - _Done in 0.109:_ `rendering/rareSights.ts` rolls each Sproutling (1/800, golden) and beast
    (1/60, pale coat; not the Mimic, the nest or structures) once per day, render-side only, so
    the sim and replays never see it. Within 12 units of the Warden a sight is saved
    (`save.rareSights`), named once by the Headmaster, and listed in the Field Guide.

### Sound and look (agreed)

- **L13. A carry chant nearby.** Carriers hum as they go, louder and higher with a fuller crew.
  Each treasure type has its own short jingle home. The chant is heard only near the Warden:
  it fades out as they walk away, so a busy field never turns into noise.
  - _Done in 0.108:_ the existing heave beat (nearest moving haul within range, fading with
    distance) now scales with crew fullness, in gain and pitch; deliveries carry their haul
    type on the event (`SimEvent.haul`) and play `audio.jingle` for it.
- **L14. Readable at every zoom.** At the map zoom, crowds of Sproutlings and beasts draw as clear
  coloured blobs and icons, not specks. This is also cheaper to draw on a phone (H2).
  - _Done in 0.108:_ `MapBlobs` clusters Sproutlings by 6-unit cells into discs in the
    palette's kind colour (sized by count and camera height), beasts as dark-hearted red rings
    (bosses larger, gates, mounds and mimics left out, unseen ground skipped); the worker models
    are hidden at the map zoom.
- **L15. One art direction pass.** One palette per section, the same outline and lighting rules,
  a golden-hour sunset that matches K3, and silhouettes that read at a glance (with K6).
  - _Done in 0.118:_ each section already has its own look (`THEMES` in rendering/theme.ts:
    meadow, marsh, dusk, terrarium, autumn), one ink outline (PostFx) and K6's silhouettes. What
    was off was the sunset: the marsh, dusk and terrarium skies turned at 0.88 and the dusk one
    went magenta. Every outdoor sky now has a warm golden stop at `SUNSET_STOP` (0.85, shared
    with SkyLight's story sunset), checked by theme.test.ts.

### Playing together

- **L16. Two players in the story: already in the game.** A second pad joins the story or a
  challenge (Press Start to join), and the second player takes their own Warden and squad.
  What is left is to make it easy to find (the top-right join icons, J1) and to try it again
  on the rebuilt sections. Online co-op for the story could come later if wanted.
- **L17. (Dropped.)** No special speedrun features. Speedrunners work within the game as it is.

### Quality and tooling

- **L18. Learn from the owner's own play (replaces the nightly bot).** A nightly bot is not
  needed: the level tests already replay every field whenever a change touches it. Instead:
  - the owner's posted runs carry their replays (the board keeps them);
  - wherever the owner beats the expert bot, the replay is studied for what the bot does
    worse: route order, crew sizes, when to fight, where to throw from;
  - the bot is taught those habits;
  - Diamond can then be checked against the owner's best (a very good player), rather than
    guessed.
  - Owner's part: post runs to the board as usual. There is no machine learning: the replays
    are read step by step and the bot's rules are improved from them.
- **L19. Phone checks on every build (agreed).** Every build is screenshot at a phone's size for
  the main screens (home, field, map zoom, menus). Buttons off screen, overlaps and text that
  doesn't fit are flagged before the owner sees them.
  - _Done in 0.108:_ `e2e/phone.spec.ts` runs with every e2e: menu, challenges, settings, home,
    globe and field at 390×844 with touch, each screenshot kept in the test results, failing on a
    button off the side, text wider than its button, or two buttons overlapping (inside the
    topmost dialog when one is open).

---

## Order and status

| Order | Chunk                                    | Depends on | Status                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ----- | ---------------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | A3 Warden can be hurt (damage half)      |            | done (0.57)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 2     | A1 Terrain with depth                    |            | done (0.57)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 3     | A2 Water with depth                      | A1         | done (0.57)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 4     | A4 Hazards with a source and a purpose   | A1         | done (0.58)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 5     | A3 Warden gear                           | A1, A2     | done (0.58)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 6     | B1 The Wild Quad rebuilt, B2 review      | A1–A4      | B1 done: owner approved the Quad (0.61); B2 notes in docs-design/LEVEL_DESIGN.md (0.64)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 7     | E1–E3 Home base, things to do, museum    |            | E1 done (0.59–0.61); E2 throwing range (0.62), pod garden and a town that changes (0.63); E3 done: garden habitats (0.61), telegraph practice (0.68), relic dioramas (0.69)                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 8     | C1–C4 Sections                           | B2         | C1 Orchard rebuilt on terrain, Cistern and Mire Lord sluices (0.64); C2 Foundry flues in sequence, jammed belts (0.65); C3 Observatory and C4 Wilds water on terrain, every story hazard with a purpose (0.66); C3 fuse boxes, dome gantry, telescope deck and C4 Ridge cliffs, waterfall, ha-ha (0.78): done                                                                                                                                                                                                                                                                                                           |
| 9     | D1–D2 Ecology and new beasts             | A1         | D1 first pass (0.60), fields regrow on revisits (0.61); D2 scavenger Snatchwhisker (0.71), grazer Mossgrazer (0.72), pollinator Glowbumble (0.73), hauler Lugbeetle (0.74), predator Duskprowler (0.75): done                                                                                                                                                                                                                                                                                                                                                                                                           |
| 10    | C5–C8 Caves, new sections, bosses, modes | C1–C4      | C8 ranks re-tiered on the expert bot, lean trials (0.79); C7 boss arenas (0.130); C5 the Ice House (0.131), the Root Cellar (0.132), the Sunken Cistern (0.133), the Flue (0.134), the Star Vault (0.135), the Crypt (0.136): C5 done; C6 the Ice House Grounds (0.137) and the Bell Tower Rooftops (0.138); C8 planner styles (0.144): C5–C8 done                                                                                                                                                                                                                                                                      |
| 11    | D3 Weather, E4 camera, E5 globe          |            | field fog of war in the map view (0.61); D3 weather: rain, wind, frost, mist (0.70); E4 field camera with photo goals (0.76); E5 globe dioramas (0.77): done                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 12    | F1–F3 Story, G1 Music                    |            | F1 residents modelled with habits (0.62); F3 the day's lead for tomorrow (0.67); F2 relics themed by section (0.124), the stopped Clock's ivy (0.125), section-end scenes (0.126): F2 done; G1 (0.127); F1 Quill at the base, the cast's walks and voices (0.141): F–G done                                                                                                                                                                                                                                                                                                                                             |
| 13    | H1–H3 Mobile, performance, release       |            | H1 map view and tap walking (0.79), touch targets (0.128): H1 done; H2 budgets (0.129); H3 checked (0.129): H done                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 14    | I1–I8 Feel, fewer buttons, home rebuilt  | E1–E3      | I1 done: sites show the work, buildings pop up on the tour, Building… state, phone room bar (0.80); I4 done: map by zooming out, no Map button (0.81); I5a long press (0.82); I5 gestures, action button, stragglers join, I2/I2a build mode, I6 less text (0.83); I7 controls per device (0.84); I2 each building's own thing to do (0.85); I3 spare parts, three ways and places (0.86); I8 Fern, the Wardens' knacks and people to rescue (0.87); I3 the places' games and the hill's fight (0.88), the places' buildings (0.89): I done, but for I5's leftover buttons, which wait on the owner trying the gestures |
| 15    | J1–J13 Whole-game review                 | I          | agreed with the owner (J8, J9 dropped); J1 done (0.90–0.91); J1a: Treasure Hunt merge (0.92), Escort and Expedition reworked (0.93); J2 (0.96, first part; graded tips 0.119), J3 (0.95), J4 (0.94), J6 and J7's goals (0.97), J10 (0.99), J13 (0.98), J12 (0.120), J11 (0.121), J5 (0.122), J2's gate (0.123); J1a Expedition's routes and supplies (0.139); J1a's second Escort form (0.140); J1a's maps on the new kit, first and second passes (0.142, 0.143): J done                                                                                                                                               |
| 16    | K1–K9 Further proposals                  | J          | agreed: K1–K4, K6, K8 (K5, K7, K9 dropped); K1, K4 done (0.100); K2 (0.101); K8 (0.102); K3 (0.103); K6 (0.104): K done                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 17    | L1–L19 Critic's pass                     |            | agreed with the owner (L16 already in the game, L17 dropped, L18 reworked to learn from the owner's runs); L2 (0.105), L5 (0.106), L6 (0.107), L13, L14 and L19 (0.108), L12 (0.109), L1 (0.110), L3 (0.111), L4 (0.112), L11 (0.113), L7 (0.114), L8 (0.115), L9 (0.116), L10 (0.117), L15 (0.118) done                                                                                                                                                                                                                                                                                                                |
