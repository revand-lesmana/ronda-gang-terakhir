# RONDA v0.4 — Controls & Kampung Props
Track: https://github.com/revand-lesmana/ronda-gang-terakhir/issues/1

| ID | Deliverable | Status |
|---|---|---|
| CTRL-01 | Mouse multiplier 40–250%, step 10%, default 100% | Implemented |
| CTRL-02 | Intro/pause slider, reset, invert Y, browser-local persistence | Implemented |
| ART-01 | Scooter detail overlay with four trim colors | Implemented |
| ART-02 | Cat silhouette, whiskers, ears, coat choices | Implemented |
| ART-03 | Five procedural props, deterministic placement outside walkable road/plaza | Implemented |
| QA-01 | CI typecheck, production build, assets, Pages deployment | Pending CI |
| QA-02 | Playtest and FPS/collision/anomaly regression | Pending manual |

## Playtest
- Mouse controls: test 40%, 100%, 250%; reset restores 100% and disables invert Y. Change in pause, resume, refresh; both menus reflect the saved setting.
- Cat: default ginger, query parameter catCoat=black or catCoat=gray. Existing walk/flee/groom behavior remains.
- Compare with worldSeed=42 and legacyModels=1 (note: legacyModels also switches off earlier GLBs and new porch props).
- Check multiple ordinary house porches and parked scooters. Props are decorative, not new collision obstacles.
- Confirm all six anomaly anchors and route are unchanged; measure FPS in Low/Balanced/High using perf=1.
- No new runtime dependencies. New assets are procedural Three.js geometry, not standalone GLB or imported external art.
