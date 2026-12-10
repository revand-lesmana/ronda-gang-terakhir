# RONDA v0.8 — Living Environment
Issue #6. Base 7390886 (v0.7.1). Screenshot High 48 FPS, 1% low 30, 100702 triangles, 114 draws, DPR .85; non-controlled.
- Ordinary houses only, maximum 22 near road. Existing protected zones excluded, no new colliders or random draws.
- Laundry: original instanced cloth and supports, mild vertex motion. Static grass instances. House signs and notices via one generated atlas. Utility meter/cable, non-emissive porch fixture, bicycle and broom/cardboard modules. Existing curtains unchanged.
- Ambient particles: up to 12/24, moth-like sprites near non-flickering lamps and ground flecks; reduced motion and low disable particles. No actual leaf physics, new dynamic lights or branch shadows.
- One reusable spatialized house sound based on nearest occupied ordinary house, muffled synthesized noise (not recorded speech), existing TV now directional. Cricket transient routing cleaned on completion.
- Existing detail LOD used for added static modules; cloth/grass use instancing. PBR async slot update O(1) per completion instead of whole-list scan; single DPR buffer resize; stationary shadow refresh at 100ms max interval, movement/toggle invalidates. Shader warmup retained. FPS gains not measured.
- Tests: existing tests + nearest audio, shadow refresh, particle budget. Manual browser gameplay, anomaly parity, visuals, FPS and 1% low still pending.
## A/B
Default: https://revand-lesmana.github.io/ronda-gang-terakhir/?perf=1&worldSeed=42
Environment off: https://revand-lesmana.github.io/ronda-gang-terakhir/?perf=1&worldSeed=42&living=0
Pacing off: https://revand-lesmana.github.io/ronda-gang-terakhir/?perf=1&worldSeed=42&pacing=0
For fair comparison add adaptive=0; compare same viewpoint, preset, F state and dimensions. Pacing off isolates shadow/DPR changes; not a full binary rollback. Keep gameplay and existing six anomaly anchors intact.
