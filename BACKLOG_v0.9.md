# RONDA v0.9 — Performance Optimization & Visual Polish
Issue #7. Baseline screenshot v0.8 High 43 FPS, 168 draws, 105530 triangles, DPR .90, 1% low 24, max 50ms, warmup 9136ms. Different views are not controlled.
- PERF-01/02: 24m detail cells (previously 16m), indexed full-attribute vertex welding. Existing cloth/grass instancing retained; no new instanced vehicle pipeline.
- PERF-03: existing frustum culling/detail LOD retained, larger detail cells trade calls for potentially more geometry. No aggressive occlusion culling.
- PERF-04/05: existing paced shadows retained; both flashlight shader variants still actually rendered, restore-state extra render removed in optimized mode; avoid redundant warmup if same quality; timings split.
- PERF-06/07: slower resolution recovery requiring FPS headroom on High or eight stable samples near 60 FPS on Balanced/Low; constant-time flicker lookup. Indexed geometry intended to reduce duplicated vertices; memory/performance not yet profiled.
- ART-01: scooter paint/seat/lens roughness tuning only; no new mesh, texture or color variants.
- MAT-01/02: reduced plaster normal/bump amplitude; softer, smaller contact decals.
- QA-01: standalone render-only benchmark 3s settle + 30s route, fixed seed 42/preset/DPR, flashlight ON, JSON report includes frame intervals, draws, triangles, 1% low, P99 and settings. Stops on resize/tab hidden. No gameplay progression; no live ambient simulation/audio. Not a gameplay stress test.
- QA-02: manual browser shader/visual, toggle, audio, collision, eight-round anomaly regression pending.
- QA-03: CI, deployment, private Drive source backup.
## URLs
Optimized gameplay: https://revand-lesmana.github.io/ronda-gang-terakhir/?perf=1&worldSeed=42
Benchmark: https://revand-lesmana.github.io/ronda-gang-terakhir/?benchmark=1&quality=high&dpr=0.85
Comparison benchmark: https://revand-lesmana.github.io/ronda-gang-terakhir/?benchmark=1&quality=high&dpr=0.85&opt=0
Comparison disables selected v0.9 changes but is not exact v0.8 binary; same viewport and device required. Targets not verified.
