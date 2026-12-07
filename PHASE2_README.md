# RONDA — Visual Upgrade v0.2 Experimental

Standalone successor to v0.1, integrating Asset Pipeline Pack 1. This is source code, not a compiled release. No Tesana tokens are required to develop locally.

## Changes
- `src/pbr.ts`: async texture loading, shared building material maps, correct color spaces, PBR `MeshStandardMaterial`, original-material fallback on image load failure, quality switch; ground shader uses matching road/plaza mask and tiled basecolor/roughness. The original painted ground remains the base, including gutters, curbs, patches and route. Ground normal maps and height maps are intentionally not used by the runtime shader yet. All eight source material sets and four decals are bundled.
- `src/world.ts`: deterministic plaster and wood variants only on ordinary procedural houses; static, batched decorative decals on a side wall, not feature houses. Existing vertex colors and geometry remain; variations add batches (not a demonstrated FPS gain).
- `src/main.ts`: low uses original materials and hides decals; balanced/high load PBR; existing high flashlight shadows remain. `?perf=1` shows asset-load status. Changing to low after loading does not unload cached textures. Both balanced and high use the same 512px materials.
- `previews/`: two offline samples using actual Pack 1 maps. Not screenshots of the game; sample alley geometry is illustrative, not a replacement map. Sample lighting is approximate; ground sample uses normal maps for study, game ground currently uses basecolor/roughness only.

## Run locally
Node.js 22.12+ recommended. Extract into a new folder; do not overwrite v0.1. Run `npm install`, `npm run typecheck`, `npm run build`, `npm run dev`. Open `http://localhost:5173/?perf=1`. Check the browser console for `[RONDA PBR]` errors and shader compilation errors. `npm run preview` tests the built version.

## Validation and limitations
- TypeScript transpile syntax only (not dependency-aware typecheck).
- Asset file format/dimensions and references checked; source gameplay files compared against v0.1.
- npm registry DNS failed in this environment. Full dependency installation, TypeScript typecheck, Vite build, actual Three.js shader compilation, runtime visual inspection and gameplay regression tests are **not verified**. Do not release before testing locally.
- If image loading fails, old material is retained. A shader compilation failure cannot be caught by image-loading fallback; choose Low and report console output. No measured FPS or memory gains claimed.

## Acceptance checklist
1. Start in Low, compare v0.1. Switch Balanced and wait for PBR assets ready; test High and switch back.
2. Check all routes/spurs, intersections, plaza, roadblocks and curbs. Verify alignment from both directions.
3. Inspect surface tiling, lighting, readability of six anomaly clues; ensure decals do not resemble new anomalies. Verify all six anomaly types and eight successful patrols, wrong-choice reset, controls, collisions and ending.
4. Compare same resolution/preset and camera positions for frame time, FPS, draw calls, VRAM and initial loading time. Balanced/high may cost more GPU resources.
5. Inspect actual screenshots before producing 1K/2K textures, high-quality 3D models, or ground normal shader.
