# Art sources

3D models for Dandori Academy, made **entirely from code**: Python scripts drive Blender to
build each mesh, paint its colours, rig it, key its animations and export glTF. There are no
hand-made `.blend` files; to change a model, change its script and run it again.

| Model     | Script                  | Output                 | Triangles | Size (Meshopt) | Clips                          |
| --------- | ----------------------- | ---------------------- | --------- | -------------- | ------------------------------ |
| Emberling | `scripts/sproutling.py` | `export/emberling.glb` | ~11,800   | 109 KB         | Idle, Walk, Run, Carry, Thrown |
| Flowerpot | `scripts/flowerpot.py`  | `export/flowerpot.glb` | ~24,100   | 113 KB         | (none)                         |

This is a trial (see `GRAPHICS_PLAN.md`). The game does not load these files yet: Sproutlings
are drawn as an instanced crowd (`src/game/rendering/WorkerInstances.tsx`) and the flowerpot
prop by the kit (`src/game/rendering/kit.ts`). Wiring them in is chunks G2, G6 and G7 of the
plan. `src/assets/models/` is where finished models for the game's model slots go.

## Running the scripts

Blender is installed as a Python module from PyPI (no Blender app needed, runs headless):

```sh
uv venv -p 3.13 .venv-art && VIRTUAL_ENV=.venv-art uv pip install bpy pillow
.venv-art/bin/python art/scripts/sproutling.py     # writes art/export/emberling.glb
.venv-art/bin/python art/scripts/flowerpot.py      # writes art/export/flowerpot.glb
# compress (the exporter writes uncompressed files)
npx @gltf-transform/cli optimize art/export/emberling.glb art/export/emberling.glb --compress meshopt --texture-compress false
```

Preview renders (Cycles on the CPU, about 15 s a frame on 4 cores):

```sh
.venv-art/bin/python art/scripts/render.py emberling /some/folder
.venv-art/bin/python art/scripts/render.py flowerpot /some/folder
```

## Seeing them in the game's shading

`npm run dev`, then open `/model-viewer.html` (views: `?view=game`, `close`, `pot`, `poses`).
It loads `art/export/*.glb` with the game's toon shading (`src/game/rendering/toon.ts`), its
meadow daylight, tone mapping and camera field of view, so what it shows is what the game
would show. Drag to orbit. It is dev-only and not part of the build.

## Conventions

- Blender is Z-up and the model faces -Y with its feet at the origin; the exporter turns that
  into glTF's +Y up, facing +Z (what `src/assets/models/README.md` asks for).
- Colours are painted per vertex (`COLOR_0`) rather than textured, following
  `docs-design/ART_DIRECTION.md` ("materials read by colour, not by texture"). No pure black or
  white: ink is `#2a1d14`.
- The Emberling is built at a 0.78-unit body; the game's Sproutling is 0.6 tall, so it is
  scaled by 0.6 / 0.78 when placed. The flowerpot is built at its game size (6 across, 5.4 tall).
- Bones: `root`, `body`, `eyes` (blinks by scaling), `stalk1`, `stalk2`, `arm.L/R`, `leg.L/R`.
  Pose rotations (radians, bone-local XYZ): negative X swings a limb forward; arms raise
  outward with negative Z on the left and positive Z on the right.

Comparison pictures are in `docs-design/art/models-*.jpg`.
