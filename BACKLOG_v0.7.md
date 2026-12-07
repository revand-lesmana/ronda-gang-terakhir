# RONDA v0.7 — High Quality 3D Assets
GitHub issue #4. v0.6 user screenshot High: 39 FPS, 129 draws, 121234 triangles, 1.10 DPR adaptive. Not controlled.
- ART-01: reusable beveled wall caps, pilasters, base strips; feature zones untouched.
- ART-02: ordinary houses get window frames/sills, door lintel, gutter, downpipe and meter box. No full house replacement.
- ART-03: original scooter v3 GLB, 4180 triangles, 2801 vertices, 20 source material primitives; PBR batching into five material categories; original scooter fallback. Generator included. No photo textures/brands.
- ART-04: continuous UV-mapped cat torso, coat texture, slimmer legs and tapered tail; existing procedural rig/behavior retained. Not skeletal GLB or full anatomical replacement.
- ART-05: raised gutter channel/rims and cover plates outside walkable road. No terrain excavation or collider change.
- MAT-01: soften dark puddle painting and reduce albedo darkening, lower roughness for restrained highlight. Not planar reflection.
- MAT-02: real UVs for GLB and bevel trim; PBR paint/metal/rubber/seat/lens and cat coat. Not full photoreal PBR texture set.
- PERF-01: near detail vs base geometry LOD for decorative architecture, distance thresholds 12/20/28 m + hysteresis. No full LOD0/1/2 meshes for every asset.
- PERF-02: detail chunks 16 m, opaque batches 28 m, detail shadows disabled, existing adaptive rendering retained. Benchmark pending.
- QA-01: browser visual/GLSL/FPS/gameplay regression pending.
- QA-02: CI plus new GLB structural test, CD and private source backup.
## A/B
v0.7: https://revand-lesmana.github.io/ronda-gang-terakhir/?perf=1&worldSeed=42
v0.6 assets: https://revand-lesmana.github.io/ronda-gang-terakhir/?perf=1&worldSeed=42&assets=classic
LOD disabled: https://revand-lesmana.github.io/ronda-gang-terakhir/?perf=1&worldSeed=42&lod=0
For benchmark add adaptive=0 and use identical preset, location, view, flashlight state, viewport. Visual changes not accepted until actual playtest.
