# RONDA v0.5 — Cinematic Horror Update
Track: https://github.com/revand-lesmana/ronda-gang-terakhir/issues/2

- VIS-01: softer/wider flashlight beam, reduced hotspot, shadow distance 24 m (classic 32 m); F toggle and wrong-call logic retained.
- VIS-02: scene light palette and ACES exposure tuning, no full-screen LUT.
- VIS-03: matched night background/fog and exponential distance fog, dawn transition retained. Not volumetric fog.
- VIS-04: instanced soft contact decals for existing static circles and animated cat, Balanced/High only. Not screen-space ambient occlusion.
- VIS-05: existing lamp sprites tuned for localized glow, not full-screen bloom.
- VIS-06: subtle static grain/vignette on Balanced/High, grain omitted for reduced-motion preference, fades at dawn.
- PERF-01: automatic DPR reduction/recovery with 2-second active samples, 2 slow / 5 fast windows; menu/hidden tab excluded. Fixed mode via adaptive=0.
- PERF-02: high flashlight shadow map reduced to 512, excludes foliage, no update when paused or flashlight off.
- QA: adaptive unit tests, typecheck, production build and asset verification in CI. Manual browser comparison and FPS/collision/anomaly regression pending.

## A/B playtest
Same seed=42, quality, camera position, flashlight state and display dimensions; walk to the same spot and compare after settling.
- Classic v0.4 visual profile: https://revand-lesmana.github.io/ronda-gang-terakhir/?perf=1&worldSeed=42&visual=classic
- Cinematic adaptive: https://revand-lesmana.github.io/ronda-gang-terakhir/?perf=1&worldSeed=42
- Cinematic fixed DPR: https://revand-lesmana.github.io/ronda-gang-terakhir/?perf=1&worldSeed=42&adaptive=0
Classic profile is not a separate binary; it restores earlier lighting/shadow/resolution and disables new effects. Geometry and gameplay shared.
Baseline High screenshot: 25 FPS, 78 draws, 328262 triangles, PBR ready, GLB 7/7. FPS improvements not measured yet.
