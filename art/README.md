# Art sources

3D models for Dandori Academy, made **entirely from code**: Python scripts drive Blender to
build each mesh, paint its colours, rig it, key its animations and export glTF. There are no
hand-made `.blend` files; to change a model, change its script and run it again.

| Model     | Script                  | Output                 | Triangles | Size (Meshopt) | Clips                          |
| --------- | ----------------------- | ---------------------- | --------- | -------------- | ------------------------------ |
| Emberling | `scripts/sproutling.py` | `export/emberling.glb` | ~11,800   | 109 KB         | Idle, Walk, Run, Carry, Thrown |
| Flowerpot | `scripts/flowerpot.py`  | `export/flowerpot.glb` | ~24,100   | 113 KB         | (none)                         |

`export/` holds the whole, rigged Emberling and the flowerpot as standalone models (for the
viewer, for reference, and as a starting point for an artist).

### In the game: `scripts/game_parts.py`

The game draws the Sproutling as an instanced crowd, a part at a time
(`src/game/rendering/WorkerInstances.tsx`), and the kit's pots as instanced pieces
(`src/game/rendering/KitMeshes.tsx`). `game_parts.py` builds the same designs as parts in those
renderers' frames and writes them straight into the game:

| File                                     | Triangles                                                       | Size (Meshopt) |
| ---------------------------------------- | --------------------------------------------------------------- | -------------- |
| `src/assets/models/sproutling-parts.glb` | ~3,000 per Sproutling, plus its crown (50 to 600)               | 43 KB          |
| `src/assets/models/garden-props.glb`     | 1,600 a pot, 3,600 a planter; props capped at 2,400; wall parts | 246 KB         |

All five crowns are modelled (flame, droplet, square cap with tassel, crossed bolt, burr of
thorns), each with the outline and size of the built-in shape in
`src/game/rendering/sproutCrowns.ts`, so the kinds still read by silhouette alone. The glowing
ones are shaded darker than they look in Blender (`0.4` up to `1.0`): the game multiplies them by
a glow of up to 1.9, and lighter shading burns out to white. Preview:
`render.py crowns /some/folder`.

The walls get unit parts from `scripts/wall_parts.py`: `brick`, `plank` (fence posts, rails,
pickets), `clump` (hedge leaves), `bark` (root), `book`, `slate` (tile walls) and `gear` (a whole
gear: the kit's separate teeth and hub are left out once it loads, via `hiddenBy`). Each has the size and centre of the kit's unit
shape it replaces (box, ico, capsule), so the wall builders in `kit.ts` place, scale and tint them
as before; a piece names its part with `part`, and keeps its shape until the model loads. Bricks
are the most numerous piece in the game and stay at 44 triangles. In game the bricks are the clear
gain (separate, rounded bricks with mortar showing); the hedge's lobes are a smaller one, and the
bark ridges and plank grain barely show at play distance. Preview: `render.py walls /some/folder`.

The household props come from `scripts/household_props.py`: teacup, acorn cap, conker, spool,
pocket watch (`watch-case` metal + `watch-face`), thimble, coin, candle, book stack, plant label
and lily pad, from about 150 to 2,400 triangles each. A candle keeps the kit's glowing flame (the
models carry no light), and the gear prop reuses the walls' `gear` part at its own size.
`src/game/rendering/models/gardenModels.test.ts` checks that every part the kit asks for is in
the shipped file under its exact name: a missing or renamed part (`button.001`) would otherwise
fall back to the built-in shapes without a word. Preview: `render.py household /some/folder`.

The meadow props come from `scripts/meadow_props.py` and are built at their kit footprint
(`src/game/rendering/kit.ts`), so a level's `scale` and `turn` place them as before. Each is
drawn whole, one instanced mesh per part, in the finish its material wants:

| Prop         | Parts (finish)                          | Triangles |
| ------------ | --------------------------------------- | --------- |
| Watering can | `watering-can` (metal)                  | ~2,400    |
| Trowel       | `trowel-blade` (metal), `trowel-handle` | ~900      |
| Glove        | `glove`                                 | ~2,400    |
| Croquet hoop | `croquet-hoop`                          | ~600      |
| Button       | `button`                                | ~400      |

Keep painted colours below about `#e0d8c4`: brighter near-whites trip the game's bloom on
sunlit faces.

Budget: a field holds up to 100 Sproutlings and each is drawn twice (the shadow pass too), so a
Sproutling stays near 3,000 triangles (the body is decimated to about 1,000). Measured with the
F3 overlay on Many Hands (ten Emberlings): 202 draw calls before the models and after.

Weak laptops: `game_parts.py` caps every garden part on export (`PROP_BUDGET`, 2,400 triangles;
the pot 1,600, the planter 3,600) with a collapse decimate, which keeps the outline and the paint;
raise a model's detail in its own script and the cap still holds it. The modelled Sproutlings are
drawn on high graphics only; medium keeps the modelled props and walls but the built-in
Sproutlings, and low keeps the built-in shapes throughout. Triangles per frame on Many Hands:

| Graphics | Built-in shapes | With the models |
| -------- | --------------- | --------------- |
| Low      | 58k             | 58k             |
| Medium   | 79k             | 94k             |
| High     | 83k             | 129k            |

### Creatures: `scripts/creatures.py`

`creatures.py` writes `src/assets/models/creature-parts.glb` for
`src/game/rendering/EnemyMeshes.tsx`: the most common enemies so far.

| Creature   | Parts                                                                                 | Triangles |
| ---------- | ------------------------------------------------------------------------------------- | --------- |
| Skitter    | plated shell, head with feelers, hooked jaws, leg (x6)                                | ~3,800    |
| Mossback   | body under lumpy moss with tufts and toadstools, head, jaw, leg (x4)                  | ~3,600    |
| Spitter    | spotted, ribbed bulb with a thick-lipped spout, foot (x6)                             | ~2,600    |
| Ramhorn    | shaggy body with mane and tail, head with ridged horn, hoofed leg (x4)                | ~3,400    |
| Mound      | crumbly heap with pebbles, clods and roots (the glint stays built-in)                 | ~760      |
| Gravelmaw  | faceted boulder segments with lichen, head with brow and tusks (belly stays built-in) | ~2,000    |
| Bellwether | curly wool and collar, long face with curled horns, brass bell, hoofed leg (x4)       | ~3,500    |

Each part is built at a radius of 1 in the frame of the built-in shapes it replaces, so the
game's own animation (legs swinging from the hip, a jaw gaping before a bite, a spitter's
wriggling feet), its eyes, glows and the hit flash work as before. A field holds a handful of
enemies, not a hundred, so creatures are drawn from medium graphics up; low keeps the built-in
shapes. Comparisons (built-in on the left, modelled on the right):
`docs-design/art/models-skitter-in-game.jpg`, `docs-design/art/models-creatures-in-game.jpg`;
Blender render of the shipped parts: `docs-design/art/models-creatures.jpg`.

### The rest of the creatures, the bosses and the Warden

`beasts.py` (built by `creatures.py` into the same file) models the snuffer, moth, grub,
shellback, slug, newt, hedgehog, mimic, wasp nest, spark wasp, lanternroot and root knot, and the
bosses: the Galewing, the Mirelord (the newt with a gilded crest and pond-weed garland) and the
Hollow Warden. As before, what the game moves stays a separate part (wings beat about the body's
long axis from the body, jaws gape, legs swing) and whatever glows (feelers, bellies, the knot's
core, the clockwork heart) is still the game's.

`warden_parts.py` writes `warden-parts.glb` for `CaptainMesh.tsx`: the coat, trim, pack, coat
tails, sleeves, gloves, legs and boots, face and the wide-brimmed hat. The coat, trim and hat are
painted in light greys that the outfit's colours tint, so every outfit still works; other hat
styles keep their built-in shapes. Both are drawn from medium graphics up.

### Home base decor: `scripts/hub_decor.py`

`hub_decor.py` writes `src/assets/models/hub-decor.glb` for `src/game/hub/Decor.tsx`: three kinds
of tree (round, fir, fruit), two shrubs, three colours of flower clump, grass tufts, a lantern
post, mossy rocks, a toadstool ring, a fallen log and path-edge stepping stones. Every part stands
on its origin in world units and is drawn as instanced copies, each turned, scaled and lightly
tinted; between 20 and 930 triangles a part. The grounds use them from medium graphics up; low
keeps the cone trees and ball bushes. In game: `docs-design/art/models-hub-decor.jpg`.

### Printable STLs: `scripts/stl.py`

Every model above is also in `art/stl/` as a printable STL (one watertight solid each, in
millimetres, standing on the plate): see `art/stl/README.md`. Run `stl.py` again after changing
a model; add new models to its `MODELS` table.

The game's own animation code drives the parts, so every state it already draws (carrying,
flailing, wading, cowering, chatting, fright, blinking) works as before; the clips in
`emberling.glb` are not used there.

## Running the scripts

Blender is installed as a Python module from PyPI (no Blender app needed, runs headless):

```sh
uv venv -p 3.13 .venv-art && VIRTUAL_ENV=.venv-art uv pip install bpy pillow
.venv-art/bin/python art/scripts/sproutling.py     # writes art/export/emberling.glb
.venv-art/bin/python art/scripts/flowerpot.py      # writes art/export/flowerpot.glb
.venv-art/bin/python art/scripts/game_parts.py     # writes the game's parts into src/assets/models/
# compress (the exporter writes uncompressed files); keep the parts as they are
npx @gltf-transform/cli optimize in.glb out.glb --compress meshopt --texture-compress false \
  --join false --flatten false --instance false --simplify false
```

Preview renders (Cycles on the CPU, about 15 s a frame on 4 cores):

```sh
.venv-art/bin/python art/scripts/render.py emberling /some/folder
.venv-art/bin/python art/scripts/render.py flowerpot /some/folder
.venv-art/bin/python art/scripts/render.py meadow /some/folder
.venv-art/bin/python art/scripts/render.py crowns /some/folder
.venv-art/bin/python art/scripts/render.py walls /some/folder
.venv-art/bin/python art/scripts/render.py household /some/folder
```

## Seeing them in the game's shading

`npm run dev`, then open `/model-viewer.html` (views: `?view=game`, `close`, `pot`, `poses`).
It loads `art/export/*.glb` with the game's toon shading (`src/game/rendering/toon.ts`), its
meadow daylight, tone mapping and camera field of view, so what it shows is what the game
would show. Drag to orbit. It is dev-only and not part of the build.

## Conventions

- Blender is Z-up and the model faces -Y with its feet at the origin; the exporter turns that
  into glTF's +Y up, facing +Z (what `src/assets/models/README.md` asks for).
- Faces must point outward: the game draws one side of each face (Blender's renders draw both,
  so a flipped face only shows up in the game). `lathe()` fixes closed solids itself, `outward()`
  fixes any closed mesh, and `scripts/check_faces.py` lists every inside-out piece in the game's
  parts: run it after changing a model.
- Colours are painted per vertex (`COLOR_0`) rather than textured, following
  `docs-design/ART_DIRECTION.md` ("materials read by colour, not by texture"). No pure black or
  white: ink is `#2a1d14`.
- The Emberling is built at a 0.78-unit body; the game's Sproutling is 0.6 tall, so it is
  scaled by 0.6 / 0.78 when placed. The flowerpot is built at its game size (6 across, 5.4 tall).
- Bones: `root`, `body`, `eyes` (blinks by scaling), `stalk1`, `stalk2`, `arm.L/R`, `leg.L/R`.
  Pose rotations (radians, bone-local XYZ): negative X swings a limb forward; arms raise
  outward with negative Z on the left and positive Z on the right.

Comparison pictures are in `docs-design/art/models-*.jpg`.
