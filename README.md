# RONDA: Gang Terakhir

Exported from Tesana on 2026-12-07 (game `game-20261030-2c7af648`).

A complete web game: plain TypeScript on Vite, with its source, its assets, and the library versions it was built with. This working copy removes the external Tesana SDK bootstrap for independent local development.

## Run it locally

Needs Node.js 20.19 or newer (Vite 7).

```bash
npm install
npm run dev        # http://localhost:5173, reloads as you edit
npm run build      # a static site in dist/
npm run preview    # serves dist/ on http://localhost:4173
```

`dist/` is plain HTML, JavaScript and assets: put it on any static host. The game loads files from `assets/` by relative URL, so serve `dist/` from a web server (not `file://`).

## What's in this folder

| Path | What it holds |
|---|---|
| `index.html` | the page that boots the game; Vite's entry, it loads `src/main.ts` |
| `src/` | the game's TypeScript source (10 files); `src/main.ts` is the entry |
| `assets/` | everything the game loads at runtime: models, textures, sounds, fonts, data (9 files, 731 KB); listed in `ASSETS.md` |
| `README.md` | this file |
| `ASSETS.md` | every asset: path, kind, size and where it came from |
| `assets.json` | the same list as data, with generation prompts where there are any |
| `package.json` | standalone: the npm scripts and the library versions the game was built with |
| `vite.config.ts` | standalone Vite config: copies `assets/` into the build and three's Draco/Basis decoders into `public/decoders/` |
| `tsconfig.json` | standalone TypeScript settings (the same compiler options as on Tesana) |
| `.gitignore` | keeps `node_modules/`, `dist/` and the copied decoders out of git |

Inside `assets/`:

- `assets/props/` (1 file): prop models
- `assets/ui/` (7 files): UI art and text, and the store-page art Tesana made for the game (cover, banner, poster, icon)

## Visual Upgrade v0.1 — experimental

This is a separate working copy of the original export, with local-only gameplay. It is not a tested release.

- Three.js is the only runtime dependency imported by the game. Phaser, Rapier 2D/3D and three.quarks were removed from package.json.
- The external Tesana bootstrap scripts are removed. The existing optional analytics calls become no-ops. This version does not submit analytics to Tesana; keep the original archive for platform integration.
- Low / Balanced / High are selectable from the intro and pause menus. High enables a 1024 x 1024 flashlight shadow map for opaque static scenery. Pixel ratio caps: 0.85 / 1.25 / 1.75. The browser's device pixel ratio is still an upper bound.
- Wall, brick, wood and roof use Phong materials and a small bump effect derived from existing procedural color textures (not true PBR texture sets). Plaster is generated at 512 x 512; ground has subtle specular lighting. Layout and anomaly code are unchanged.
- While paused, rendering is limited to about 12 FPS. Active gameplay remains uncapped. A held F key no longer toggles the flashlight repeatedly.
- Append `?perf=1` to the local URL to show rendered FPS, draw calls and triangle counts. Compare at the same viewport, position and graphics quality; randomly generated scenery can affect comparisons.

### Validation status

- TypeScript transpile-only syntax check: passed for all source files.
- npm dependency install/build/full typecheck/browser gameplay: not run successfully in the authoring environment (npm DNS/network failure). No verified FPS gain or visual screenshot yet.
- On your PC, run `npm install`, `npm run typecheck`, `npm run build`, then `npm run dev`. Verify all quality modes, flashlight toggle, pause/resume, all six anomaly types, both patrol decisions, eight correct rounds and dawn/restart. Compare FPS with the original export before making further quality changes.

## Assets

9 files: 7 generated, 2 project. Each one's path, kind, size and source is in `ASSETS.md` (and `assets.json`).

## Left out of this zip

- Tesana's own files: version history, the agent's notes and task list, asset jobs and ledgers, generation records (their facts are in the asset list), play-test captures, store-page copy, and run state.
- Build output and installed packages (`web-export/`, `node_modules/`): `npm install` and `npm run build` make them again.
- The Tesana loading screen and watermark the platform adds when it publishes.

## Phase 3
See [PHASE3_README.md](PHASE3_README.md) for the seven new GLB assets, A/B comparison and QA status.
