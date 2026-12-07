# RONDA v0.3 — 3D Asset Replacement (Experimental)

Based on the v0.2 PBR experimental archive. This is a separate source build, not an update to the original Tesana game. No Tesana connection is necessary for local development. Preserve v0.2 as a backup.

## Contents
- Seven original, metre-scale, Y-up GLBs under `assets/models/phase3/` with vertex colors and normals. Manifest includes bounds, size and triangle counts. No third-party model assets added.
- `src/models.ts` loads each GLB once in parallel; a failed model falls back to its original procedural geometry. `src/batch.ts` preserves vertex colors and merges the new models into one static material batch. The old builders still consume the same random values, to avoid shifting the procedural scenery sequence when replacing models.
- Existing route, collision declarations, signs, lamp positions, progress board, warung, anomaly-specific chair, tree branch and window remain. The regular red chairs are upgraded; blue chair is intentionally unchanged. House facade is an add-on (not a whole replacement). Model placement and collision fit need runtime inspection.
- New GLBs use a shared rough vertex-color PBR material, not the v0.2 external normal/roughness maps. Existing buildings and road retain v0.2 materials. New cart display is open-framed; actual transparent glass and per-model maps are future work. No new animations or anomaly models.
- `tools/generate_phase3.py` regenerates the models without Blender using Python 3, numpy and trimesh (tested with trimesh 4.11.1). `tools/render_phase3_preview.py` renders a model sheet offline using Pillow, OpenCV, numpy and trimesh; the facade preview includes a simplified house mockup. Preview is not an in-game screenshot.

## Run locally
Use Node.js 22.12+ (or another compatible release), extract ZIP, open terminal in project folder:

```sh
npm install
npm run typecheck
npm run build
npm run dev
```

Compare with the same optional scenery seed (gameplay/anomaly randomness stays independent):
- New models: `http://localhost:5173/?perf=1&worldSeed=42`
- Old models: `http://localhost:5173/?perf=1&worldSeed=42&legacyModels=1`

Start the game before recording FPS; the menu renders at ~12 FPS by design. `GLB 7/7` in the perf panel means all assets loaded, not that gameplay passed testing. Low/Balanced/High retain v0.2 quality settings; new geometry is shared by all presets unless legacyModels is set. Compare same graphics preset, resolution, route and camera direction. The seed option controls static scenery construction only.

## QA status
- GLB header/version/file size, normals and vertex colors present, all seven models reloaded by trimesh; finite vertices and bounds; model triangle counts in manifest.
- All 12 TS files parsed by TypeScript 5.x with no syntax errors; this is not typechecking or bundling.
- `map.ts`, `game.ts`, `anomalies.ts`, `player.ts`, `ambient.ts`, `audio.ts`, `pbr.ts`, `textures.ts` unchanged byte-for-byte from v0.2. World placement and collision declarations retained; actual parity not runtime tested.
- Full typecheck, Vite build, WebGL rendering, shader compilation, gameplay/collision regression and FPS benchmark NOT verified: npm registry DNS fails (EAI_AGAIN) in the authoring environment.

## Acceptance test before release
1. Install dependencies, typecheck and build successfully.
2. On the seeded URLs, confirm seven GLBs load; legacy URL shows 0/7 by design. Rename one GLB locally and confirm fallback (restore afterward).
3. Compare signs, board, house windows, streetlight and route alignment. Check walkable area beside scooter, cart, pos and chairs.
4. Complete patrol; test each of the six existing anomalies, correct and incorrect reports, ending and restart. Confirm old branch/chair/window positions.
5. Compare Low/Balanced/High at same resolution; watch FPS, triangles, draw calls. New assets add geometry; batching does not guarantee higher FPS.
6. Check tree leaves, sign legibility and roof appearance under flashlight, verify ground shader. Log issues before Phase 4.
