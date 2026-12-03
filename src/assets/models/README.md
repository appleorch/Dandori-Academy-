# Models

Drop a glTF binary (`.glb`) named after a slot here and the game uses it in place of its own
procedural model. Remove the file to go back. The build finds files by itself
(`src/game/rendering/models/modelLibrary.ts`).

| Slot       | File         | Height | Clips used            |
| ---------- | ------------ | ------ | --------------------- |
| The Warden | `warden.glb` | 1.7 m  | `Idle`, `Walk`, `Run` |

### Parts (made by `art/scripts/game_parts.py`)

Two files are not whole characters but sets of named parts, swapped into the instanced renderers
in place of their built-in shapes (`src/game/rendering/models/modelParts.ts`), from medium
graphics up. Remove a file to go back to the built-in shapes.

| File                   | Parts                                                                                                                                                                                                                                                                                                                                                                                                      | Used by                                                                                                   |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `sproutling-parts.glb` | `body`, `eye`, `pupil`, `arm`, `leg`, `foot`, `stalk`, `leaf`; crowns `ember`, `dew`, `stone`, `spark`, `thorn`                                                                                                                                                                                                                                                                                            | `WorkerInstances.tsx`                                                                                     |
| `garden-props.glb`     | `pot` (the kit's unit pot), whole props: `flowerpot`, `watering-can`, `trowel-blade` + `trowel-handle`, `glove`, `croquet-hoop`, `button`, `teacup`, `acorn-cap`, `conker`, `spool`, `watch-case` + `watch-face`, `thimble`, `coin`, `candle`, `book-stack`, `plant-label`, `lily-pad`; wall unit parts `brick`, `plank`, `clump`, `bark`, `book`, `slate`, `gear`; ruin parts `masonry`, `moss`, `rubble` | `KitMeshes.tsx`, `Architecture.tsx`                                                                       |
| `creature-parts.glb`   | every creature and boss: `skitter-*`, `mossback-*`, `spitter-*`, `ramhorn-*`, `mound-heap`, `gravelmaw-*`, `bellwether-*`, `snuffer-*`, `moth-*`, `grub-body`, `shellback-*`, `slug-*`, `newt-*`, `mirelord-crest`, `hedgehog-*`, `mimic-*`, `waspnest-body`, `sparkwasp-body`, `galewing-*`, `lanternroot-*`, `rootknot-knot`, `hollowwarden-*` (see `art/scripts/creatures.py` and `beasts.py`)          | `EnemyMeshes.tsx`                                                                                         |
| `warden-parts.glb`     | `warden-coat`, `warden-trim`, `warden-gear`, `warden-tail`, `warden-sleeve`, `warden-glove`, `warden-leg`, `warden-head`, `warden-hat`, `warden-hatband`                                                                                                                                                                                                                                                   | `CaptainMesh.tsx`                                                                                         |
| `relic-parts.glb`      | the twelve Relics of Harmony, each as `relic-<shape>-body`, `-trim` (tinted by the relic's material), `-detail` (own colours), `-glass` and `-core` (the Sunshard) (see `art/scripts/relics.py`)                                                                                                                                                                                                           | `models/RelicModel.tsx`                                                                                   |
| `field-parts.glb`      | the Kiln `kiln-legs`, `kiln-dome`, `kiln-chimney` (also the kind Kilns, smaller); `beacon-pillar`, `beacon-bowl`, `beacon-detail`; `telescope-tripod`, `-tube`, `-trim`, `-detail`; hazards `coil-pylon`, `coil-wire`, `vent-grate`; hauls `haul-bloom-*`, `haul-pod-*`, `haul-berry`, `haul-sap`, `haul-log-*`, `haul-carcass-*` at radius 1 (see `art/scripts/field_parts.py`)                           | `Terrain.tsx`, `KindKilns.tsx`, `Beacons.tsx`, `Telescope.tsx`, `HazardMeshes.tsx`, `CarryableMeshes.tsx` |
| `home-parts.glb`       | the Great Clock's case `clock-case`, `-trim`, `-roof`, `-detail`, its dais `clock-dais`, every kind of part `clockpart-<shape>` at size 1; the ship `ship-*`; the buildings' pieces `bld-window-frame`, `-window-glass`, `-door`, `-door-frame`, `-door-iron`, `-step`, `-roof` (a unit roof panel), `-turret-cap`, `-chimney`, `-lantern`, `-lantern-glass` (see `art/scripts/home_parts.py`)             | `GreatClock.tsx`, `hub/HubWorld.tsx`, `hub/BuildingMesh.tsx`                                              |
| `hub-decor.glb`        | `tree-round`, `tree-pine`, `tree-fruit`, `bush`, `bush-berry`, `flowers-a`, `flowers-b`, `flowers-c`, `tuft`, `lamp`, `rock`, `mushrooms`, `log`, `stone`                                                                                                                                                                                                                                                  | `hub/Decor.tsx`                                                                                           |

Each part is built in the frame its renderer places it in, and coloured per vertex with shading
only where the game tints it (a Sproutling's body by kind and state, a pot by its clay). Do not
rename the parts or move their origins without changing the renderer to match.

More slots (Emberlings, beasts, relics) are added in `MODEL_SLOTS` as models arrive.

## Making a model

- **Up is +Y, the model faces +Z**, feet on the ground. Blender's glTF exporter does this by
  default ("+Y Up" on) if the character faces Blender's -Y (front view).
- **Size does not matter**: the game scales each model to its slot's height and stands it on the
  ground at its centre.
- **Animations** are picked by name, ignoring case: one containing `idle` (or `stand`), one
  containing `walk`, one containing `run` (or `jog`, `sprint`). Any may be missing: a walk alone
  plays at every speed, frozen when standing. Loop them; they cross-fade with speed.
- **Keep it light**: a few thousand triangles and one or two 1024px textures per character.
  Compress before adding it:

  ```sh
  npx @gltf-transform/cli optimize in.glb src/assets/models/warden.glb --compress meshopt --texture-compress webp
  ```

  Meshopt compression is decoded by the game; Draco is not.

Free, CC0 starting points: [Kenney](https://kenney.nl/assets?q=3d) and
[Quaternius](https://quaternius.com) (animated characters with Idle/Walk/Run). Check each pack's
licence before adding it.
