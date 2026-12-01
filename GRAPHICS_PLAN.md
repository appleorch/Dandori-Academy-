# Dandori Academy: the plan for console-grade 3D

Written at 0.19.1. This plan answers one question: _is the browser what keeps Dandori Academy
from looking like a console game, and if not, what does?_ It then lays out the work, phase by
phase, in the same copy-paste **chunk** format as `ROADMAP.md`. It extends ROADMAP chunks 1, 3,
4 and 5 and supersedes their art tasks where the two overlap.

---

## 1. The short answer: the browser is not the limit. The missing art pipeline is.

### Why the Halo port looks better

The browser builds of Halo look like a console game because **they are a console game's
content running on a new engine layer**. The engine code was recovered and compiled to
WebAssembly, with its rendering moved onto WebGL/WebGPU. Everything you actually _see_ came
along for free: thousands of hand-made models, painted textures, skeletal animations, baked
lightmaps, shaders tuned by a professional studio, and years of art direction by dozens of
artists. The browser did not make those. It only had to be fast enough to draw them, and it
is: Halo targeted the hardware of 2001 to 2004, and a mid-range laptop's GPU today is many times
faster than that.

### Why Dandori Academy looks the way it does

| What a console game has                                      | What Dandori Academy has today                                                          |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| Characters modelled and sculpted in Blender/Maya             | Sproutlings, the Warden and creatures built from spheres, capsules and boxes at runtime |
| Painted and PBR texture sets (albedo, normal, roughness, AO) | Flat colours plus a few procedural canvas textures (`textures.ts`)                      |
| Skeletal animation authored by animators                     | Procedural bobbing and limb swings in code                                              |
| Baked lighting (lightmaps, light probes)                     | Real-time lights only, one shadow map                                                   |
| Sculpted terrain and set dressing                            | A flat plane with box terraces and box walls                                            |
| Hundreds of MB of streamed assets                            | **Zero asset files**. One 6 MB JavaScript bundle holds everything                       |

The renderer underneath (three.js 0.187 with react-three-fiber, soft shadows, GTAO, bloom, tilt-shift,
ACES tone mapping) is already capable of much more than it is being asked to draw. **The gap is
content and the pipeline that produces it, not the platform.**

### What the browser really does cost you (and why it is fine for this game)

| Real browser limit                                    | How much it matters here | Mitigation                                                                                                                                                                                   |
| ----------------------------------------------------- | ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Download size: players will not wait for 2 GB         | Medium                   | Stream per level; compress (Meshopt + KTX2 shrink assets 5 to 10x); cache with a service worker. A 150 to 300 MB game that loads its first field in under 10 s is realistic.                 |
| JavaScript is single-threaded by default              | Medium                   | Move the deterministic simulation into a Web Worker; render on the main thread (or OffscreenCanvas).                                                                                         |
| WebGL2 is a 2007-era API                              | Was large, now small     | WebGPU ships in Chrome, Edge, Firefox and Safari. three.js `WebGPURenderer` uses it and falls back to WebGL2 by itself. Compute shaders, indirect draws and modern shading become available. |
| No hardware ray tracing                               | Small                    | A stylised miniature world does not need it. Baked light, GTAO, screen-space reflections and good art carry the look.                                                                        |
| Mobile memory caps (iOS tabs crash past ~1 to 1.5 GB) | Medium on phones         | Quality tiers and texture resolution tiers; the phone build uses smaller textures.                                                                                                           |
| Garbage-collection hitches                            | Small                    | The sim already avoids allocation in hot paths; keep it that way in render code.                                                                                                             |
| Roughly 70 to 90% of native performance               | Small                    | A top-down squad game at insect scale is far from what a modern GPU can do.                                                                                                                  |

**Verdict.** Keep the browser as the primary target. It is the reason anyone can play from a
link, it is what the serverless leaderboard and itch.io page are built around, and it is not
what limits the look. If you want an executable as well (Steam, Steam Deck, offline play),
wrap the same build in **Tauri** or **Electron**: that is one extra chunk (G10), not a rewrite.

### Should we change engines?

| Option                                             | Verdict                                                                                                                                                                                                          |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Stay on three.js + R3F, move to WebGPURenderer** | **Recommended.** Keeps 41,000 lines of tested code, the deterministic sim, replays and the leaderboard. three.js has everything this plan needs: glTF, skinning, node materials (TSL), compute, post-processing. |
| Babylon.js / PlayCanvas                            | Comparable to three.js, with better built-in editors. Switching would mean rewriting every renderer file for no gain in what the screen can show.                                                                |
| Unity (web export)                                 | Good tools, but web builds are heavy (tens of MB of runtime before content) and slow to start, and the TypeScript sim would have to be ported to C#.                                                             |
| Godot 4 (web export)                               | The web export uses the reduced "Compatibility" renderer and has threading caveats. A rewrite in GDScript or C#.                                                                                                 |
| Unreal                                             | Dropped HTML5 export years ago. Not an option for the browser.                                                                                                                                                   |

---

## 2. Target: what "console-grade" means for this game

The aim is not Halo's look. It is a **premium stylised miniature world**: a garden at insect scale,
soft sunlight, giant everyday objects, characters full of personality, and a picture that looks
like a high-quality toy photographed with a macro lens. Concretely:

- **Characters**: sculpted, rigged and hand-animated Sproutlings (growth stages, 30+ animations),
  the Warden and every creature. Facial expressions. Squash and stretch.
- **World**: sculpted terrain, authored hero props (flowerpots, watering cans, teacups, pocket
  watches), dense instanced foliage with wind, stylised water, baked light plus a dynamic sun
  that follows the day clock.
- **Picture**: physically based materials with a painterly toon ramp, image-based lighting,
  temporal anti-aliasing, ambient occlusion, bloom, depth of field that sells the miniature scale,
  colour grading per setting.
- **Motion**: 60 fps, a camera with spring follow and authored cinematic shots, in-engine cutscenes.
- **Interface**: a styled, animated HUD and menus that feel like part of the world (brass,
  paper, botanical labels), not web pages over a canvas.

### Performance budgets (to check every chunk against)

| Tier   | Target hardware                   | Frame rate | Resolution                | Draw calls | Triangles on screen | Texture memory |
| ------ | --------------------------------- | ---------- | ------------------------- | ---------- | ------------------- | -------------- |
| High   | Discrete GPU / Apple M-series     | 60         | native up to 1440p        | < 400      | 2 to 4 M            | 1 GB           |
| Medium | 5-year-old laptop, integrated GPU | 60         | 1080p, dynamic resolution | < 250      | ~1 M                | 512 MB         |
| Low    | Recent phone or tablet            | 30 to 60   | 720p to 900p              | < 150      | ~300 K              | 256 MB         |

First-field load: under 10 s on a 50 Mbit connection with a cold cache; under 2 s warm.

---

## 3. Where the art comes from (the honest part)

Code and shaders can be written in sessions like this one. **Production art cannot be conjured
from code alone**: the Halo port looks good because artists made it. Pick a mix:

| Source                                                                                        | Good for                                                               | Cost                                                                                           | Notes                                                                                                                               |
| --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| **Commissioned 3D artist(s)**                                                                 | Sproutlings, the Warden, bosses, hero props: anything players stare at | Roughly a few hundred to a couple of thousand US dollars per character, rigged; less for props | The highest leverage money in the whole project. Commission from an art bible (G1) so pieces match.                                 |
| **CC0 and licensed asset libraries** (Poly Haven, ambientCG, Kenney, Quaternius; paid stores) | Textures, HDRIs, rocks, plants, generic props                          | Free to low                                                                                    | Re-texture to the art bible so it does not look like a kit-bash. Check every licence.                                               |
| **AI 3D generation** (text/image to 3D tools)                                                 | Background props, blockouts, concept exploration                       | Low                                                                                            | Output usually needs retopology, UV clean-up and re-texturing. Never for hero characters without an artist's pass.                  |
| **Procedural, scripted in Blender (bpy) or in TSL**                                           | Terrain, foliage, rocks, bricks, books, gears, fences                  | Session time                                                                                   | Claude can write these scripts. This is how the current game was made; it scales to world dressing but not to appealing characters. |
| **Animation**: hand-keyed, or motion capture as a base                                        | All characters                                                         | Medium                                                                                         | Small cartoon creatures want hand-keyed animation; mocap is a starting point at most.                                               |

A realistic split: commission the ~6 hero characters and ~4 bosses, license or generate
background props and textures, and script terrain and foliage procedurally.

---

## 4. Architecture of the new rendering stack

```
 Blender sources (.blend, Git LFS)          art/ (in repo, not shipped)
        │  export script (bpy)
        ▼
 glTF 2.0 (.glb) ──► gltf-transform pipeline (npm run assets)
        │             · Meshopt geometry compression
        │             · KTX2 / Basis Universal textures (UASTC for normals, ETC1S for colour)
        │             · LOD generation (simplify), instancing hints
        │             · budget check: fail the build if an asset breaks its budget
        ▼
 public/assets/<pack>/…  + manifest.json (hashed names, sizes, LOD list)
        │
        ▼
 AssetStreamer (per level pack, prefetch next field, service-worker cache)
        │
        ▼
 WebGPURenderer (WebGL2 fallback) + TSL node materials
   · ToonPBR material (PBR inputs, painted ramp, rim, outline)
   · Lightmaps / light probes for static scenery, dynamic sun + cascaded shadows
   · GPU-instanced crowds: Sproutlings via baked vertex animation textures (VAT)
   · Compute-shader particles and foliage
   · Node post-processing: TAA, GTAO, bloom, DOF, colour grading LUT
        ▲
        │ reads interpolated state only
 Simulation in a Web Worker (unchanged deterministic rules, fixed step)
```

The one rule that keeps everything safe: **rendering never changes the rules.** The sim, its
tests, `npm run balance` and `npm run paces` must produce identical numbers after every chunk.
Visual meshes dress the gameplay shapes; they never replace collision or navigation.

---

## 5. Phases at a glance

| Phase       | Chunks     | Outcome                                                                                 |
| ----------- | ---------- | --------------------------------------------------------------------------------------- |
| Foundations | G0, G1, G2 | Fast loading, measured frames, an art bible, an asset pipeline that can take real files |
| Renderer    | G3, G4     | WebGPU, the toon-PBR look, real lighting                                                |
| Content     | G5, G6, G7 | Real characters, crowds of 100 animated Sproutlings, an authored world                  |
| Polish      | G8, G9     | VFX, camera, cinematics, a console-style interface                                      |
| Ship        | G10, G11   | Scalable performance on every tier; browser and desktop releases                        |

G0 is ROADMAP chunk 1. Do it first if it is not done.

---

## Chunk G1: Art bible, reference frames and the vertical-slice target

```
You are working on Dandori Academy (React 19 + react-three-fiber + three.js 0.187 + Rapier,
Vite). We are moving from primitive shapes to authored, console-grade 3D. Before any asset is
made, set the target so every artist, script and shader aims at the same picture.

Read first: GRAPHICS_PLAN.md (all), ROADMAP.md chunk 3, src/game/rendering/theme.ts,
GameCanvas.tsx, PostFx.tsx, Scenery.tsx, Architecture.tsx.

Tasks:
1. Write docs-design/ART_BIBLE.md (not docs/, which is the build output): scale (a Sproutling is
   2 cm tall), camera lens and angle per mode (the miniature look comes from a long lens and
   shallow depth of field), palette per setting with hex values, the shading model (PBR inputs
   with a three-band painted ramp, rim light, ink outline on characters only), silhouette rules,
   texel density (e.g. 512 px per metre of game world for props), polygon and texture budgets
   per asset class (hero character, creature, boss, hero prop, background prop, foliage card),
   naming conventions, and the list of giant everyday objects per setting.
2. Write docs-design/ASSET_LIST.md: every model, animation and texture set the game needs,
   grouped by priority (vertical slice first), each with its budget and source (commission,
   library, AI-generated plus clean-up, procedural script).
3. Write an artist brief, docs-design/BRIEF_SPROUTLING.md, that a freelance 3D artist could
   quote from: turnarounds needed, rig requirements (bone names, max 4 influences per vertex,
   blend shapes for faces), the animation list with frame counts, export settings (glTF 2.0,
   Y-up, metres, 30 fps), and how the files will be checked.
4. Choose the vertical slice: one field (Lesson 1, Many Hands) plus the Warden, one Sproutling
   kind, one creature. Every later chunk proves itself on this slice first.

Done when: the three documents exist and agree with GRAPHICS_PLAN.md budgets, and a stranger
could commission the first character from the brief. No code changes. Commit and push.
```

---

## Chunk G2: The asset pipeline

```
You are working on Dandori Academy. The game has no asset files: every model is built from
primitives at runtime. Build the pipeline that lets real glTF assets flow from Blender into the
game, compressed, budgeted and streamed.

Read first: GRAPHICS_PLAN.md section 4, docs-design/ART_BIBLE.md, vite.config.ts, package.json,
src/game/rendering/models/RelicModel.tsx, src/game/rendering/GameCanvas.tsx.

Tasks:
1. Repository layout: art/ for sources (.blend, .psd, tracked with Git LFS via .gitattributes),
   public/assets/ for processed output. Add art/README.md describing how artists hand files in.
2. `npm run assets`: a Node script using @gltf-transform/core and @gltf-transform/functions that
   reads art/export/**/*.glb and writes public/assets/**: dedup, prune, weld, Meshopt
   compression, KTX2 textures (UASTC for normal maps, ETC1S for colour) via the toktx or basisu
   encoder, optional LOD levels with simplify, and a manifest.json with hashed file names and
   byte sizes. Fail with a clear message when an asset exceeds its ART_BIBLE budget.
3. Runtime: an AssetStreamer module that loads a level's pack (GLTFLoader + MeshoptDecoder +
   KTX2Loader, decoders served from public/), exposes a Suspense-friendly hook
   useAsset(name), prefetches the next field's pack during the results screen, and caches packs
   with a service worker (versioned by manifest hash).
4. A fallback contract: if an asset is missing or fails, the existing procedural mesh renders.
   The game must remain fully playable with public/assets/ empty.
5. Prove it end to end with placeholder assets: export one CC0 prop (e.g. a flowerpot) and one
   CC0 rigged character through the pipeline and show them in Lesson 1 behind a dev flag.
6. Tests: the manifest is valid, every referenced asset exists, budgets are enforced.

Done when: `npm run assets` turns a .glb in art/export into a compressed, budget-checked file the
game streams; removing it falls back cleanly; `npm run build` still passes; all tests pass and
`npm run balance` is unchanged. Commit and push.
```

---

## Chunk G3: WebGPU renderer and the node-material look

```
You are working on Dandori Academy. Move rendering to three.js WebGPURenderer (it falls back
to WebGL2 automatically) and build the shared look as TSL node materials.

Read first: GRAPHICS_PLAN.md sections 2 and 4, docs-design/ART_BIBLE.md (shading model),
src/game/rendering/GameCanvas.tsx, PostFx.tsx, Scenery.tsx (its onBeforeCompile shaders),
WorkerInstances.tsx, textures.ts, theme.ts.

Tasks:
1. Renderer: create the renderer with react-three-fiber's async `gl` factory
   (new WebGPURenderer(props); await renderer.init()). Keep a setting to force WebGL2. Report
   the active backend in the F3 overlay.
2. Port every onBeforeCompile / ShaderMaterial in rendering/ to TSL so it works on both
   backends. List anything that cannot be ported and why.
3. ToonPBR: one node material taking PBR maps (albedo, normal, ORM) and producing a three-band
   painted ramp, rim light, and an optional inverted-hull or post-process ink outline. Use it for
   loaded glTF assets and the procedural fallbacks alike.
4. Post-processing: rebuild PostFx on three's node post-processing pipeline: TAA (replacing MSAA
   when post is on), GTAO, bloom, a proper bokeh depth of field focused on the Warden (the
   miniature look), a colour-grading LUT per setting, vignette. Keep the overlay layer logic.
5. Quality tiers map to feature sets as in GRAPHICS_PLAN.md budgets.

Done when: the game runs on WebGPU in Chrome and Safari and on WebGL2 when forced, the
vertical-slice field looks at least as good as before on both, frame time on "high" is within
the budget, and all tests pass. Before/after screenshots (deviceScaleFactor 2) in docs-design/.
Commit and push.
```

---

## Chunk G4: Lighting: image-based light, baked light, a sun that tells the time

```
You are working on Dandori Academy. Lighting is what makes a scene look expensive. Add
image-based lighting, baked light for static scenery and a dynamic sun tied to the day clock.

Read first: src/game/rendering/SkyLight.tsx, Atmosphere.tsx, Terrain.tsx, Architecture.tsx,
GameCanvas.tsx, docs-design/ART_BIBLE.md (palettes).

Tasks:
1. IBL: a CC0 HDRI per setting (meadow morning, autumn afternoon, marsh overcast, dusk, cave),
   prefiltered into an environment map, processed by the asset pipeline.
2. Baked light: a script (Blender bpy, run offline) or an in-browser bake at level load (a few
   hundred ms of GPU time, cached in IndexedDB) that bakes ambient occlusion and bounce light for
   static walls, props and terrain into lightmaps, plus a grid of light probes for moving
   characters. Static geometry is known from the LevelDefinition, so this can be automated per
   field. Pick the approach, justify it, implement it for the vertical slice.
3. Sun: cascaded shadow maps (or a tight shadow frustum that follows the camera) with a
   colour and angle driven by the day clock: gold morning, white noon, long orange sunset in
   the last 90 s, then blue dusk. Caves use lantern lights and no sun.
4. Volumetric touches: light shafts through foliage, height fog per setting, both cheap and
   off on low.

Done when: the vertical slice and two other fields look lit by a real sky, the sunset is
unmistakable, shadows are crisp near the camera, budgets hold, all tests pass. Screenshots in
docs-design/. Commit and push.
```

---

## Chunk G5: Real characters: the Warden, Sproutlings and the first creature

```
You are working on Dandori Academy. Replace the primitive Warden, one Sproutling kind and one
creature with authored, rigged, animated glTF characters (from the artist brief in
docs-design/BRIEF_SPROUTLING.md, or CC0 stand-ins with the same rig until those arrive).

Read first: src/game/rendering/CaptainMesh.tsx, WorkerInstances.tsx, EnemyMeshes.tsx,
src/game/workers/*, src/game/enemies/*, the AssetStreamer from chunk G2.

Tasks:
1. An animation state machine per character, driven only by simulation state the renderer
   already reads (idle, walk, run, carry, thrown, land, attack, hurt, death, celebrate, plucked,
   whistled). Cross-fade with AnimationMixer; foot-locking or simple two-bone IK so feet do not
   slide on slopes.
2. Faces: blend-shape expressions (happy, scared, effort, sleepy) chosen from state, with blinks.
3. The Warden: authored model and animations, a hat or lantern secondary motion via a spring.
4. One creature (the Mossback or the most common beast): authored model, telegraph animations
   whose timing matches the existing hitbox timings exactly (read them from the sim, never
   change them).
5. Fallback to the procedural meshes when assets are missing.

Done when: the vertical slice plays with the new characters, telegraphs read at least as
clearly as before, nothing in the rules changed (all tests pass, balance unchanged), and frame
time holds with a full squad. Short screen recordings or screenshot strips in docs-design/.
Commit and push.
```

---

## Chunk G6: A hundred animated Sproutlings at 60 fps

```
You are working on Dandori Academy. Skinned meshes cost a draw call and a skeleton each; a
squad of 100 needs crowd rendering.

Read first: src/game/rendering/WorkerInstances.tsx, the G5 Sproutling asset and its animations.

Tasks:
1. Bake every Sproutling animation into a vertex animation texture (VAT) at build time
   (a gltf-transform step in `npm run assets`): positions and normals per frame, stored as
   half-float or RGBA16 KTX2 or raw EXR as the backend allows.
2. Render the squad as one InstancedMesh per Sproutling kind with a TSL vertex node that samples
   the VAT; per-instance attributes for clip, phase, blend weight, tint, growth stage and face.
3. LOD: full skinned mesh for the 4 to 8 Sproutlings nearest the camera in close-up shots,
   VAT for the rest, an impostor or reduced mesh beyond a distance.
4. Stress test: 100 Sproutlings plus 10 creatures on the medium tier at 60 fps; add it to the
   F3 overlay benchmark mode.

Done when: 100 Sproutlings animate smoothly with no visible difference from skinned ones at
play distance, the stress benchmark meets the medium budget, and all tests pass. Commit and push.
```

---

## Chunk G7: An authored world: terrain, props, foliage and water

```
You are working on Dandori Academy. Turn box walls and flat ground into a sculpted miniature
garden without changing a single rule. Supersedes the art tasks of ROADMAP chunks 3 and 4.

Read first: src/game/rendering/Terrain.tsx, Architecture.tsx, Scenery.tsx, WaterAndBridges.tsx,
src/game/world/levelTypes.ts, heightMap.ts, docs-design/ART_BIBLE.md and ASSET_LIST.md.

Tasks:
1. Wall dressing: each Wall gets an authored kit piece (flowerpot rim, brick, book spine, hedge,
   root, glass pane, gear) scaled to fill its box, chosen by WallLook. The box stays the
   collision; the art may overhang by at most a set margin that never hides a Sproutling.
2. Hero props: a non-blocking `props` list per level for landmarks (a watering can, a teacup, a
   fallen clock face), streamed per pack, instanced when repeated, ignored by layout tests.
3. Terrain: a render mesh with sculpted cosmetic noise (under 0.15 units), splat-blended
   materials (grass, soil, moss, stone) from a mask derived from the level, and decals for worn
   paths between the Kiln and treasures.
4. Foliage: compute-shader or instanced grass, clover and flowers with wind and trampling,
   density by tier.
5. Water: stylised depth tint, bank foam, ripples and caustics; lily pads in the marsh.
6. Re-dress the vertical slice, then one field of every setting.

Done when: every setting has one field that looks like a finished miniature world at all three
tiers, all tests pass, `npm run balance` and `npm run paces` are unchanged, budgets hold.
Screenshots in docs-design/. Commit and push.
```

---

## Chunk G8: VFX, camera and in-engine cinematics

```
You are working on Dandori Academy. Make actions feel weighty and the world feel alive.

Read first: src/game/rendering/ParticleField.tsx, particles.ts, feedback.ts, CursorFx.tsx,
the camera code in GameCanvas.tsx, src/game/story/*.

Tasks:
1. GPU particles in compute (with a WebGL2 fallback path): dust on landing, leaf bursts,
   sparks on the Kiln, soft splashes, pollen, a spirit rising when a Sproutling is lost.
   Flipbook textures authored or generated, processed by the asset pipeline.
2. Hit-stop, screen shake (with an accessibility toggle), squash and stretch on throws.
3. Camera: spring-damped follow, look-ahead toward the aim, collision-free framing in tight
   spaces, a smooth zoom curve, and an authored shot list (field intro fly-over, treasure
   delivery close-up, boss reveal) played through a small spline-camera system.
4. Cinematics: a tiny timeline format (JSON: camera splines, character animation cues, text,
   music cues) and a player for in-engine scenes; author the story intro and the first boss
   reveal with it. Skippable, never during timed play.

Done when: the vertical slice has the new effects and an intro fly-over, the story intro plays
as an in-engine scene, frame time holds, all tests pass. Commit and push.
```

---

## Chunk G9: A console-style interface

```
You are working on Dandori Academy. Make the HUD and menus feel like part of a premium game
rather than web pages over a canvas. Coordinates with ROADMAP chunk 18.

Read first: src/ui/* (all 32 files), src/App.tsx, docs-design/ART_BIBLE.md.

Tasks:
1. A UI art direction section in the art bible: materials (brass, botanical paper, pressed
   leaves), a type pairing, an icon set, motion rules (every screen enters and leaves; nothing
   pops).
2. Rebuild the HUD around 3D-rendered elements where it helps: the squad counter as a small
   3D brass dial, treasure icons as live renders of the actual models (render-to-texture),
   creature portraits from the real assets.
3. Menus: navigable fully by gamepad and keyboard with focus rings and sounds; the title screen
   as a live 3D diorama of the Academy with a slow camera drift; the pause menu blurs and
   desaturates the frozen scene behind it.
4. Text and layout scale to TV distance (10-foot UI option) and to phones.

Done when: every screen is reachable by gamepad, the title screen is a 3D scene, the HUD uses
real asset renders, all tests pass. Screenshots in docs-design/. Commit and push.
```

---

## Chunk G10: Scalable performance on every tier

```
You are working on Dandori Academy. Lock in the budgets in GRAPHICS_PLAN.md section 2 on real
hardware tiers.

Read first: GRAPHICS_PLAN.md section 2, src/game/rendering/GameLoop.tsx, GameCanvas.tsx,
src/game/simulation/*, the F3 overlay.

Tasks:
1. Move the simulation to a Web Worker: the fixed-step loop runs there; the main thread
   receives compact snapshots (typed arrays, transferable) and interpolates. Determinism tests
   must still pass byte for byte.
2. Automatic quality: a 3-second GPU benchmark on first launch picks a tier; dynamic
   resolution keeps the frame rate on target; the player can override.
3. Culling and LOD everywhere: frustum culling per instanced batch, distance LOD for props,
   texture resolution tiers in the asset manifest (phones load half-size textures).
4. Memory: unload packs on leaving a field; a hard cap per tier with a test that loads every
   field in sequence and checks the cap.
5. A benchmark scene (`?bench=1`) that flies a fixed path through the busiest field and prints
   frame-time percentiles, for CI and for comparing machines.

Done when: high, medium and low meet their budgets on representative hardware (record the
machines and numbers in docs-design/PERF.md), there are no frame hitches over 33 ms during a
normal day, all tests pass. Commit and push.
```

---

## Chunk G11: Shipping: browser and desktop

```
You are working on Dandori Academy. Ship the same build to the browser and as a desktop
executable.

Read first: package.json, vite.config.ts, README.md (deployment), the AssetStreamer and service
worker from chunk G2.

Tasks:
1. Browser: host assets on a CDN with long-lived cache headers (hashed names), keep docs/ or
   move to a static host that serves large files well; make the game an installable PWA with
   offline play for downloaded packs; update the itch.io page build.
2. Desktop: wrap the production build with Tauri (small binaries, uses the system webview) or
   Electron (bundled Chromium, most consistent WebGPU). Pick one and justify it against the
   WebGPU support of each platform's webview. Produce Windows, macOS and Linux builds; check
   Steam Deck (Linux) with a gamepad.
3. Steam readiness checklist in docs-design/RELEASE.md: achievements mapping, cloud saves
   from the existing save system, controller config, store capsule art requirements.

Done when: the game installs as a PWA and runs offline for cached fields, desktop builds launch
on all three operating systems from one command, all tests pass. Commit and push.
```

---

## 6. Order of work and checkpoints

1. **G0 → G1 → G2.** Nothing visual changes much, but after G2 the game can accept real art.
   Commission the first characters as soon as G1's brief exists: artists take weeks, and the
   code chunks can run in parallel.
2. **G3 → G4.** The same content suddenly looks better. This is the first checkpoint worth
   showing people.
3. **G5 → G6 → G7** on the vertical slice first, then across the game. **Checkpoint: the
   vertical slice should now look like a console game.** Judge the whole plan here: if the slice
   does not hold up next to the games you admire, fix the art bible before scaling content.
4. **G8 → G9**, then **G10 → G11** to ship.

The browser stays the primary platform throughout. The thing that separates Dandori Academy
from the Halo port is not where it runs: it is the art, and this plan is how the game gets it.
