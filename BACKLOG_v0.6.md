# RONDA v0.6 — Material Realism & Environmental Weathering
GitHub issue #3. Baseline user screenshot v0.5: High 45 FPS, 100 draws, 326874 triangles, adaptive DPR 1.00. Not a controlled benchmark.
## Implementation
- Plaster normal strength .65→.21; fallback bump .018→.005. Brick tile generated deterministically with varied tones, softened mortar and reduced bump.
- World-space macro color modulation, moss/damp base and drip streaks. No extra wall texture fetches.
- Road mask unchanged; damp patches darken color and lower roughness for light highlights, not actual mirror reflections.
- Decorative fruit tree canopies and large beringin have alpha-cutout leaf cards; original anomaly branch and anchor retained. Banana trees retain existing GLBs. No new random draws to world RNG.
- Static cloud sky dome, dawn fades it; original v0.5 lights/fog/flashlight/control parameters unchanged.
- 28 m spatial batches for opaque materials, material names preserved, PBR surfaces shared. Trade-off: more draw calls, fewer off-screen triangles. Disable spatial=0 for profiling.
## Playtest
- v0.6: https://revand-lesmana.github.io/ronda-gang-terakhir/?perf=1&worldSeed=42
- v0.5 material baseline: https://revand-lesmana.github.io/ronda-gang-terakhir/?perf=1&worldSeed=42&material=classic
- v0.6 global batching: https://revand-lesmana.github.io/ronda-gang-terakhir/?perf=1&worldSeed=42&spatial=0
For controlled FPS: add adaptive=0, same preset, location, view, display dimensions, F state. Compare after assets load. Check shader console, sky at dawn, tree anomaly visibility, pavement, props and all existing game rules. Browser QA remains pending until measured.
