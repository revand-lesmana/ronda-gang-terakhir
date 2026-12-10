# RONDA v0.9.1 Performance Hotfix (#8)
Run A incomplete: 23.149s, 50.67 FPS, 18.92 1% low; Run B matched prefix 50.88 FPS, 21.72 1% low, 9 vs 4 spikes >40ms. Full Run B 49.93 FPS. PBR wait 10.56s first run / .094s second; cache confound. Both shader preparation ~.74s.
- Per-frame path coordinates, CPU prepare/submission time, optional asynchronous GPU timer query (gpu=1), shadow updates, LOD; 5-second segments and top 20 spikes. CPU submission is not total CPU or GPU time. GPU sample coverage depends on extension and queue.
- Early PBR requests overlap model loading and scene build; reuse ground and decal promises, preserve original maps. Resource Timing fields added (zero transfer bytes may be cache, not proof). No texture compression or service worker.
- Static batch upload warmup beneath menu (prewarm=0 disables); real ON/OFF shader warmup retained. Extra startup work may trade load time for reduced first-view spikes; measure.
- Batch experiments batch=16/24/32, default unchanged. Existing culling retained; no speculative occlusion culling.
- Optional shadowHz=30/45 and benchmark shadow=0 for isolation; default unchanged. Capped shadows may lag when moving, not recommended until playtest.
- Deduplicate material dirty flags; remove idle RAF during benchmark. Gameplay files unchanged.
- Compare with hotfix=0&batch=24&prewarm=0&prefetch=0 (not exact old binary). Keep same viewport, cache state, fixed DPR .85, quality High; GPU profiling opt-in, compare like with like.
- Manual benchmark and gameplay acceptance pending. No claimed FPS improvement.
