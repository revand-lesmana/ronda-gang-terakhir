import * as THREE from 'three';
import { buildWorld } from './world';
import { loadModels, MODEL_IDS } from './models';
import { PbrController, prefetchPbr, type Quality } from './pbr';
import { Player } from './player';
import { Anomalies } from './anomalies';
import { isKunti } from './kuntiMotion';
import { createInspectionPanel, inspectionEnabled, inspectionSelection, inspectionView, inspectionPocong } from './inspection';
import { Game } from './game';
import { Audio } from './audio';
import { Ambient } from './ambient';
import { pointAt, ROUTE_LEN, projectRoute, CIRCLES, walkable } from './map';
import { createContactShadows, configureLampGlow, AdaptiveResolution, renderBounds } from './cinematic';
import { createWeatherSky } from './weathering';
import { DetailLOD } from './architecture';
import { ShadowRefresh, nearestAudible } from './livingLogic';
import { runBenchmark } from './benchmark';
import { benchmarkRatio, benchmarkQuality, detailCellSize, shadowInterval } from './performanceLogic';
import { prewarmStatic, resourceProfile, ShadowBudget } from './hotfix';
import { StaticVisibility } from './refinement';

async function bootstrap() {
const startButton = document.getElementById('startBtn') as HTMLButtonElement;
startButton.disabled = true;
const params = new URLSearchParams(location.search);
const classic = params.get('visual') === 'classic';
const weather = !classic && params.get('material') !== 'classic';
const spatial = weather && params.get('spatial') !== '0';
const upgrade = weather && params.get('assets') !== 'classic';
const livingEnabled = upgrade && params.get('living') !== '0';
const pacing = !classic && params.get('pacing') !== '0';
const optimized = !classic && params.get('opt') !== '0';
const benchmarkMode = params.get('benchmark') === '1';
const debugMode = inspectionEnabled(params);
const adaptiveEnabled = !benchmarkMode && !classic && params.get('adaptive') !== '0';
const fixedRatio = benchmarkRatio(params.get('dpr'));
const bootStart=performance.now();
const hotfix=!classic && params.get('hotfix')!=='0';
const cells=detailCellSize(params.get('batch'),optimized);
const shadowMs=shadowInterval(params.get('shadowHz'));
const shadowBudget=new ShadowBudget(shadowMs);
const refined=!classic && params.get('refine')!=='0';
const prewarmEnabled=hotfix && (refined ? params.get('prewarm')==='1' : params.get('prewarm')!=='0');
const visibilityEnabled=refined && params.get('visibility')==='1';
const casterEnabled=refined && params.get('caster')==='1';
let initialQuality:Quality='balanced';
try{const q=localStorage.getItem('ronda.graphics');if(q==='low'||q==='balanced'||q==='high')initialQuality=q;}catch{}
if(benchmarkMode)initialQuality=benchmarkQuality(params.get('quality'));
if(hotfix && params.get('prefetch')!=='0' && initialQuality!=='low')prefetchPbr();
const models = await loadModels(upgrade);
const modelStatus = `GLB ${Object.keys(models).length}/${MODEL_IDS.length}${upgrade ? (models.scooter?.userData.assetVersion === 3 ? ' | motor v3' : ' | motor fallback') : ''}`;
const $ = (id: string) => document.getElementById(id)!;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
renderer.setSize(Math.max(2, innerWidth), Math.max(2, innerHeight));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = classic ? 1.1 : 1.02;
renderer.shadowMap.type = THREE.PCFShadowMap;
$('game').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const NIGHT_BG = new THREE.Color(classic ? 0x05070d : 0x101824), DAWN_BG = new THREE.Color(0xc8a8a0);
const NIGHT_FOG = new THREE.Color(classic ? 0x080a12 : 0x101824), DAWN_FOG = new THREE.Color(0xb8b0b4);
const NIGHT_DENSITY = classic ? 0.05 : 0.035;
const NIGHT_HEMI = classic ? 0.9 : 1.22;
const NIGHT_HEMI_COLOR = classic ? 0x3a4870 : 0x64758f;
const NIGHT_MOON = classic ? 0.35 : 0.49;
const NIGHT_MOON_COLOR = classic ? 0x8090c0 : 0x8da8cf;
const FLASH_BASE = classic ? 45 : 30;
scene.background = NIGHT_BG.clone();
const fog = new THREE.FogExp2(NIGHT_FOG.getHex(), NIGHT_DENSITY);
scene.fog = fog;
const camera = new THREE.PerspectiveCamera(70, Math.max(2, innerWidth) / Math.max(2, innerHeight), 0.05, 400);
scene.add(camera);

const hemi = new THREE.HemisphereLight(NIGHT_HEMI_COLOR, classic ? 0x100c08 : 0x332a25, NIGHT_HEMI);
scene.add(hemi);
const moonL = new THREE.DirectionalLight(NIGHT_MOON_COLOR, NIGHT_MOON);
moonL.position.set(-40, 60, -30); scene.add(moonL);

const flash = new THREE.SpotLight(classic ? 0xfff0d8 : 0xfff3df, FLASH_BASE, classic ? 32 : 28, classic ? 0.42 : 0.53, classic ? 0.55 : 0.85, classic ? 1.4 : 1.55);
flash.position.set(0.2, -0.2, 0); camera.add(flash);
flash.target.position.set(0, -0.15, -1); camera.add(flash.target);
flash.shadow.mapSize.set(classic ? 1024 : 512, classic ? 1024 : 512);
flash.shadow.camera.near = 0.15;
flash.shadow.camera.far = classic ? 32 : 24;
flash.shadow.radius = classic ? 1 : 2;
flash.shadow.bias = -0.00015;
flash.shadow.normalBias = 0.025;

// Optional deterministic scenery for comparisons; default random behaviour remains intact.
const seedText = benchmarkMode ? '42' : params.get('worldSeed');
function buildScenery() {
  if (seedText === null || !Number.isFinite(Number(seedText))) return buildWorld(scene, models, weather, spatial, upgrade, livingEnabled, optimized, cells);
  const original = Math.random;
  let state = Number(seedText) >>> 0;
  Math.random = () => { state = (Math.imul(1664525, state) + 1013904223) >>> 0; return state / 4294967296; };
  try { return buildWorld(scene, models, weather, spatial, upgrade, livingEnabled, optimized, cells); } finally { Math.random = original; }
}
const refs = buildScenery();
// Capture static obstacles before Anomalies registers its dynamic colliders.
const contacts = classic ? null : createContactShadows(scene, CIRCLES.filter(c => c.on !== false), optimized);
if (!classic) configureLampGlow(refs.lamps);
const pbr = new PbrController(scene, weather, upgrade, optimized);
const detailLOD = new DetailLOD(scene, upgrade && spatial && params.get('lod') !== '0');
const sky = weather ? createWeatherSky(scene) : null;
const stars = scene.getObjectByName('stars') as THREE.Points;
const starStrength = weather ? .36 : 1;
(stars.material as THREE.PointsMaterial).transparent = true;
(stars.material as THREE.PointsMaterial).opacity = starStrength;
// Static opaque scenery casts shadows only when the high preset is selected.
scene.traverse((o) => {
  if (!(o instanceof THREE.Mesh)) return;
  o.receiveShadow = o.name === 'ground' || o.name.startsWith('batch_');
  const solid = ['batch_plaster', 'batch_plasterDamp', 'batch_brick', 'batch_roof', 'batch_wood', 'batch_woodPainted', 'batch_plain', 'batch_model'];
  o.castShadow = !o.userData.lodDetail && (solid.includes(o.name) || ['batch_vehiclePaint','batch_vehicleRubber','batch_vehicleMetal','batch_vehicleSeat'].includes(o.name) || (classic && o.name === 'batch_leaf'));
});
const visibility = new StaticVisibility(scene,visibilityEnabled,casterEnabled);
const requestedAnomaly=params.get('anomaly');
const benchmarkAnomaly=benchmarkMode&&isKunti(requestedAnomaly)?requestedAnomaly:null;
const anomalies = new Anomalies(scene, refs,debugMode||params.get('kunti')!=='classic',matchMedia('(prefers-reduced-motion: reduce)').matches,debugMode);
await anomalies.kuntiReady;
const player = new Player(camera);
const audio = new Audio();
const game = new Game(player, anomalies);
const ambient = new Ambient(scene, refs);
const living = refs.living;
const shadowRefresh = new ShadowRefresh();
let houseAudioClock = 0;
let houseAudio = { gain:0, pan:0 };

const QUALITY = { low: { ratio: 0.85, shadows: false }, balanced: { ratio: 1.25, shadows: false }, high: { ratio: 1.75, shadows: true } } as const;
let quality: Quality = 'balanced';
try { const saved = localStorage.getItem('ronda.graphics'); if (saved === 'low' || saved === 'balanced' || saved === 'high') quality = saved; } catch { /* storage can be blocked */ }
if (benchmarkMode) quality=benchmarkQuality(params.get('quality'));
const qualityInputs = [$('qualityIntro'), $('qualityPause')] as HTMLSelectElement[];
if(benchmarkMode) qualityInputs.forEach(input=>input.disabled=true);
const film = $('filmLook');
const scale = new AdaptiveResolution(renderBounds(quality, devicePixelRatio, classic), adaptiveEnabled, optimized);
function ratioForRender(){return benchmarkMode ? fixedRatio : scale.ratio;}
function resizeRender() {
  const width=Math.max(2,innerWidth),height=Math.max(2,innerHeight);
  if (pacing) {
    renderer.setDrawingBufferSize(width,height,ratioForRender());
    renderer.domElement.style.width=width+'px'; renderer.domElement.style.height=height+'px';
  } else { renderer.setPixelRatio(ratioForRender()); renderer.setSize(width,height); }
  shadowRefresh.invalidate(); shadowBudget.invalidate();
}
function setFilm(q: Quality, morning = 0) {
  const strength = classic || q === 'low' ? 0 : (1 - morning);
  film.style.opacity = String(strength);
  if (contacts) contacts.setEnabled(q !== 'low');
}
function applyQuality(next: Quality) {
  quality = next;
  pbr.setQuality(next);
  living?.setQuality(next);
  const config = {...QUALITY[next],shadows:QUALITY[next].shadows && !(benchmarkMode&&params.get('shadow')==='0')};
  const changed = renderer.shadowMap.enabled !== config.shadows;
  renderer.shadowMap.enabled = config.shadows;
  flash.castShadow = config.shadows;
  if (changed) {
    const materials=new Set<THREE.Material>();
    scene.traverse(o=>{if(o instanceof THREE.Mesh)for(const mat of Array.isArray(o.material)?o.material:[o.material])materials.add(mat);});
    for(const mat of materials)mat.needsUpdate=true;
  }
  scale.reset(renderBounds(next, devicePixelRatio, classic));
  resizeRender();
  setFilm(next, Number(film.dataset.dawn || 0));
  qualityInputs.forEach((input) => { input.value = next; });
  if(!benchmarkMode) try { localStorage.setItem('ronda.graphics', next); } catch { /* optional */ }
}
qualityInputs.forEach((input) => input.addEventListener('change', () => {
  applyQuality(input.value as Quality);
  requestWarmup();
}));
applyQuality(quality);
const controlPairs = ['Intro', 'Pause'].map(s => ({
  range: $('sens' + s) as HTMLInputElement,
  value: $('sensValue' + s) as HTMLOutputElement,
  invert: $('invert' + s) as HTMLInputElement,
  reset: $('resetControls' + s) as HTMLButtonElement,
}));
let sensitivity = 100, invertY = false;
try {
  const raw = localStorage.getItem('ronda.controls');
  if (raw) {
    const saved = JSON.parse(raw);
    if (typeof saved?.sensitivity === 'number' && Number.isFinite(saved.sensitivity)) sensitivity = saved.sensitivity;
    invertY = saved?.invertY === true;
  }
} catch { /* invalid/unavailable storage: default controls */ }
function applyControls(next: number, inverted: boolean) {
  sensitivity = Number.isFinite(next) ? Math.max(40, Math.min(250, Math.round(next / 10) * 10)) : 100;
  invertY = inverted;
  player.setMouseSettings(sensitivity / 100, invertY);
  for (const c of controlPairs) {
    c.range.value = String(sensitivity);
    c.value.value = sensitivity + '%';
    c.invert.checked = invertY;
  }
  try { localStorage.setItem('ronda.controls', JSON.stringify({ sensitivity, invertY })); } catch { /* optional */ }
}
for (const c of controlPairs) {
  c.range.addEventListener('input', () => applyControls(c.range.valueAsNumber, c.invert.checked));
  c.invert.addEventListener('change', () => applyControls(sensitivity, c.invert.checked));
  c.reset.addEventListener('click', () => applyControls(100, false));
}
applyControls(sensitivity, invertY);
ambient.onMeow = (pan, vol) => audio.meow(pan, vol);
game.onBoard = (n) => refs.boardDraw(n);
game.onPocongCue=(x,z)=>{const dx=x-player.pos.x,dz=z-player.pos.z;const f=player.forward2();audio.pocongCue(dx*Math.cos(player.yaw)-dz*Math.sin(player.yaw),dx*f.x+dz*f.y,Math.hypot(dx,dz));};

let paused = true, started = false, ending = false, dawn = 0;
const hintEl = $('hint');
let hintT = 0;
function hint(t: string, dur = 4) { hintEl.textContent = t; hintEl.style.opacity = '1'; hintT = dur; }
game.onHint = (t) => hint(t);
game.onEnding = () => { ending = true; audio.setMorning(true); };
player.onStep = () => audio.step(player.run);

/* Wrong call: flashlight and streetlights stutter, the edges close in, a whisper is heard. Same for every kind of mistake. */
const SPOOK_DUR = 3.2;
const spookEl = $('spook');
let spookT = 0;
game.onWrong = () => { spookT = SPOOK_DUR; audio.whisper(); };
function clearSpook() {
  spookT = 0; ambient.spook = 1; flash.intensity = FLASH_BASE; spookEl.style.opacity = '0';
  if (!ending) hemi.intensity = NIGHT_HEMI;
}
function updateSpook(dt: number) {
  if (spookT <= 0) return;
  spookT = Math.max(0, spookT - dt);
  if (spookT === 0) { clearSpook(); return; }
  const e = SPOOK_DUR - spookT;
  const fade = Math.min(1, spookT / 1.2);
  const h = Math.abs(Math.sin(Math.floor(e * 17) * 12.9898) * 43758.5453) % 1;
  let k = e < 0.1 ? 1 : h < 0.5 ? 0.04 + h * 0.5 : 0.55 + h * 0.45;
  if (e > 0.5 && e < 0.85) k = 0.02;           // one short blackout
  k = 1 - (1 - k) * fade;
  ambient.spook = k;
  flash.intensity = FLASH_BASE * k;
  if (!ending) hemi.intensity = NIGHT_HEMI * (0.5 + 0.5 * k);
  spookEl.style.opacity = String(Math.min(1, e / 0.3) * fade * (0.6 + 0.4 * Math.sin(e * 5)));
}

const START = { x: 2, z: 0, yaw: -Math.PI / 2 };
player.reset(START.x, START.z, START.yaw);
if(benchmarkMode||debugMode) anomalies.reset(); else game.prepareRound();

const lock = () => { renderer.domElement.requestPointerLock()?.catch?.(() => {}); };
let debugSpeed=1;
let debugFollower=false;
let debugPocongSpot:ReturnType<typeof inspectionPocong>=null;
let debugPanel:ReturnType<typeof createInspectionPanel>|null=null;
function debugFlash(){flash.visible=!flash.visible;shadowRefresh.invalidate();shadowBudget.invalidate();if(flash.visible&&renderer.shadowMap.enabled)renderer.shadowMap.needsUpdate=true;}
function selectInspection(id:ReturnType<typeof inspectionSelection>){
  debugFollower=false;game.follower.reset();anomalies.activate(id);debugPocongSpot=null;
  if(id==='pocong'){const q=debugPocongSpot=inspectionPocong();if(q)anomalies.spawnPocong(q.x,q.z,q.faceX,q.faceZ);else hint('Lokasi Pocong tidak tersedia.');}
}
function startFollowerInspection(){
  selectInspection(null);
  // Spawn the player just beyond CP6, with a forward-facing view and safe footing.
  const cp6=10+5*(ROUTE_LEN-20)/9;
  for(let s=cp6+2;s<=cp6+12;s+=.5){const q=pointAt(s);if(!walkable(q.x,q.z))continue;
    player.reset(q.x,q.z,Math.atan2(-q.tx,-q.tz));player.bobT=0;player.update(0);
    anomalies.activate('pocong');debugFollower=true;game.follower.reset();shadowRefresh.invalidate();shadowBudget.invalidate();hint('Pocong mengikuti dari belakang. Berjalan, lalu lihat ke belakang.',5);return;
  }
  hint('Tidak menemukan posisi test penguntit yang aman.');
}
function teleportInspection(){
  if(debugFollower){startFollowerInspection();return;}
  const id=anomalies.active;if(!id){player.reset(START.x,START.z,START.yaw);player.update(0);return;}
  const q=id==='pocong'?debugPocongSpot:refs[id];if(!q){hint('Lokasi tidak tersedia.');return;}
  const spot=inspectionView(q,id);if(!spot){hint('Tidak menemukan posisi inspeksi yang aman.');return;}
  player.reset(spot.x,spot.z,spot.yaw);player.bobT=0;player.pitch=spot.pitch;player.update(0);shadowRefresh.invalidate();shadowBudget.invalidate();
}
if(debugMode){
  $('intro').querySelector('h2')!.textContent='Anomaly Inspection Mode · Debug';
  $('intro').querySelector('.quote')!.textContent='Pilih anomali, teleport, dan amati tanpa batas waktu. Progress ronde dinonaktifkan.';
  startButton.textContent='Mulai inspeksi';$('benchmarkLink').classList.add('hidden');
}
// Precompile the actual ON/OFF lighting variants after PBR material swaps.
const resumeButton = $('resumeBtn') as HTMLButtonElement;
const startLabel = startButton.textContent;
let warmupRunning = false, warmupRevision = 0;
let warmupStatus = params.get('warmup') === '0' ? 'disabled' : 'pending';
let warmupMs = 0, warmupAssetsMs = 0, warmupShaderMs = 0, bootReadyMs = 0;
let warmedQuality: Quality | null = null;
let staticWarmupMs=0, staticWarmupCount=0;
let kuntiWarmupMs=0,kuntiWarmupDone=false;
function requestWarmup() {
  warmupRevision++;
  if (warmupRunning) return;
  if (optimized && warmedQuality === quality && warmupStatus === 'ready') return;
  if (params.get('warmup') === '0') { if(!bootReadyMs)bootReadyMs=performance.now()-bootStart; startButton.disabled = false; return; }
  warmupRunning = true;
  startButton.disabled = true;
  resumeButton.disabled = true;
  startButton.textContent = 'Menyiapkan pencahayaan...';
  void (async () => {
    const begin = performance.now();
    try {
      let revision: number;
      do {
        revision = warmupRevision;
        warmupStatus = 'warming';
        const assetStart=performance.now();
        if (quality !== 'low') await pbr.whenReady();
        warmupAssetsMs=performance.now()-assetStart;
        const shaderStart=performance.now();
        if (revision !== warmupRevision) continue;
        const wasVisible = flash.visible;
        const wasAutoUpdate = renderer.shadowMap.autoUpdate;
        try {
          player.update(0);
          sky?.follow(camera.position);
          // compileAsync prepares programs; real renders also initialize textures,
          // shadow targets and draw-time shader variants under the menu overlay.
          // Both actual light variants must still be rendered. Finish on the real state.
          if(prewarmEnabled && !staticWarmupCount){
            const t=performance.now();
            staticWarmupCount=prewarmStatic(renderer,scene,camera);
            staticWarmupMs=performance.now()-t;
          }
          for (const on of optimized ? [!wasVisible, wasVisible] : [true, false]) {
            flash.visible = on;
            renderer.shadowMap.autoUpdate = on && renderer.shadowMap.enabled;
            await renderer.compileAsync(scene, camera);
            if (revision !== warmupRevision) break;
            if(!kuntiWarmupDone&&params.get('kuntiWarmup')!=='0'){
              const kStart=performance.now();anomalies.warmKunti(()=>renderer.render(scene,camera));kuntiWarmupMs+=performance.now()-kStart;
            }
            renderer.render(scene, camera);
          }
          if(revision===warmupRevision)kuntiWarmupDone=true;
        } finally {
          flash.visible = wasVisible;
          renderer.shadowMap.autoUpdate = wasAutoUpdate;
        }
        // Restore the real visible scene before enabling gameplay.
        if (revision === warmupRevision) {
          if (!optimized) {
            if (flash.visible && renderer.shadowMap.enabled) renderer.shadowMap.needsUpdate = true;
            renderer.render(scene, camera);
          }
          warmupShaderMs=performance.now()-shaderStart;
        }
      } while (revision !== warmupRevision);
      warmupStatus = 'ready'; warmedQuality=quality;
    } catch (error) {
      warmupStatus = 'fallback';
      console.warn('[RONDA flashlight warmup]', error);
    } finally {
      warmupMs = performance.now() - begin;
      warmupRunning = false;
      if(!bootReadyMs)bootReadyMs=performance.now()-bootStart;
      startButton.textContent = benchmarkMode ? 'Mulai Benchmark' : startLabel;
      startButton.disabled = false;
      resumeButton.disabled = false;
    }
  })();
}
let benchmarkRunning=false, benchmarkFinished=false;
if(benchmarkMode) {
  $('intro').querySelector('h2')!.textContent='Benchmark rendering · 30 detik · seed 42';
  $('intro').querySelector('.quote')!.textContent=benchmarkAnomaly?'Benchmark Kunti '+benchmarkAnomaly+'; simulasi gameplay tidak berjalan. Jangan pindah tab atau ubah ukuran jendela.':'Jalur kamera otomatis. Anomali dan simulasi gameplay tidak berjalan. Jangan pindah tab atau ubah ukuran jendela.';
  startButton.textContent='Mulai Benchmark';
  $('benchmarkLink').classList.add('hidden');
}
$('startBtn').onclick = () => {
  if(benchmarkMode){
    if(warmupRunning || benchmarkRunning || benchmarkFinished)return;
    benchmarkRunning=true;$('intro').classList.add('hidden');
    if(benchmarkAnomaly)anomalies.activate(benchmarkAnomaly);
    let benchLast:number|null=null;
    void runBenchmark({
      renderer,scene,camera,flash,quality,ratio:fixedRatio,
      config:{ version:'0.9.2-kunti-p1',benchmarkAnomaly,kuntiStatus:anomalies.kuntiStatus,kuntiWarmupMs,optimized,hotfix,refined,cells,shadowMs,visibilityEnabled,casterEnabled,textureFormat:import.meta.env.VITE_LOSSLESS_TEXTURES==='1' && params.get('textures')!=='png'?'lossless-webp-with-png-fallback':'png',prewarmEnabled,staticWarmupCount,staticWarmupMs,resources:resourceProfile(),seed:42,weather,spatial,upgrade,living:livingEnabled,pacing,adaptive:false,shadow:renderer.shadowMap.enabled,models:modelStatus,pbr:pbr.status,warmupStatus,warmupMs,warmupAssetsMs,warmupShaderMs,bootReadyMs },
      prepare(now:number){if(benchmarkAnomaly){anomalies.update(benchLast===null?0:(now-benchLast)/1000);benchLast=now;}sky?.follow(camera.position);detailLOD.update(camera.position,quality,now);contacts?.updateCat(ambient.catPos,0);renderer.shadowMap.autoUpdate=false;
        const refresh=flash.visible&&renderer.shadowMap.enabled&&shadowBudget.allow(now);
        if(refresh)renderer.shadowMap.needsUpdate=true;
        return {shadowRefresh:refresh,lod:detailLOD.visible};},
      render(){return visibility.render(renderer,scene,camera,flash);},
    }).finally(()=>{anomalies.reset();benchmarkRunning=false;benchmarkFinished=true;});
    return;
  }
  audio.start(); started = true; paused = false; $('intro').classList.add('hidden');
  if(debugMode){
    if(params.get('kunti')==='classic')anomalies.setInspectionClassic(true);
    const selection=inspectionSelection(params.get('anomaly')??'figure');selectInspection(selection);teleportInspection();
    debugPanel=createInspectionPanel({initial:selection,classic:anomalies.inspectionClassic,available:anomalies.kuntiStatus==='ready',status:anomalies.kuntiStatus,select:selectInspection,teleport:teleportInspection,reset:()=>debugFollower?startFollowerInspection():anomalies.resetInspectionMotion(),follow:startFollowerInspection,speed:v=>{debugSpeed=v;},model:v=>anomalies.setInspectionClassic(v),flash:debugFlash,lock,locked:()=>document.pointerLockElement===renderer.domElement});
    if(params.get('follow')==='1'){debugPanel.startFollow();}else hint('Klik Kontrol kamera untuk WASD / mouse. ESC untuk panel.',5);return;
  }
  lock(); hint('Senter menyala. Tekan F untuk mematikan atau menyalakannya.', 5);
};
$('resumeBtn').onclick = () => { audio.start(); paused = false; $('pause').classList.add('hidden'); lock(); };
$('restartBtn').onclick = () => restart();
renderer.domElement.addEventListener('click', () => { if (started && !paused && !document.pointerLockElement) lock(); });
document.addEventListener('pointerlockchange', () => {
  if(debugMode){player.keys.clear();debugPanel?.refreshLock();return;}
  if (!document.pointerLockElement && started && !paused && !($('end').classList.contains('hidden') === false)) {
    paused = true; $('pause').classList.remove('hidden');
  }
});
addEventListener('keydown', (e) => {
  if(debugMode&&started&&e.code==='KeyH'&&!e.repeat){debugPanel?.toggle();return;}
  if(debugMode&&document.pointerLockElement!==renderer.domElement)return;
  if (!benchmarkMode && e.code === 'KeyF' && !e.repeat && started && !paused) {
    flash.visible = !flash.visible;
    shadowRefresh.invalidate(); shadowBudget.invalidate();
    if (flash.visible && renderer.shadowMap.enabled) renderer.shadowMap.needsUpdate=true;
    audio.click();
    if (showPerf) { toggleSamples = 2; toggleFrameMs = 0; toggleCount++; }
  }
  if (e.code === 'Escape' && paused && started && $('end').classList.contains('hidden')) $('resumeBtn').click();
});

function restart() {
  ending = false; dawn = 0; clearSpook();
  $('end').classList.add('hidden'); ($('end') as HTMLElement).style.background = '';
  player.reset(START.x, START.z, START.yaw); ambient.resetCat();
  game.restart();
  audio.setMorning(false);
  applyDawn(0);
  paused = false; started = true; lock();
}

const tmpC = new THREE.Color();
const DAWN_HEMI = new THREE.Color(0xffe0d0), DAWN_MOON = new THREE.Color(0xffc8a0);
function applyDawn(k: number) {
  (scene.background as THREE.Color).copy(NIGHT_BG).lerp(DAWN_BG, k);
  fog.color.copy(NIGHT_FOG).lerp(DAWN_FOG, k);
  fog.density = NIGHT_DENSITY + (0.018 - NIGHT_DENSITY) * k;
  hemi.intensity = NIGHT_HEMI + (3.1 - NIGHT_HEMI) * k;
  hemi.color.copy(tmpC.set(NIGHT_HEMI_COLOR)).lerp(DAWN_HEMI, k);
  moonL.intensity = NIGHT_MOON + (1.75 - NIGHT_MOON) * k; moonL.color.set(NIGHT_MOON_COLOR).lerp(DAWN_MOON, k);
  film.dataset.dawn = String(k); setFilm(quality, k);
  for (const l of refs.lamps) l.userData.dawnF = 1 - k * 0.85;
  (stars.material as THREE.PointsMaterial).opacity = starStrength * (1-k);
  sky?.setDawn(k);
}

addEventListener('resize', () => { if (innerWidth < 2 || innerHeight < 2) return; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); scale.reset(renderBounds(quality, devicePixelRatio, classic)); resizeRender(); });

function stepSim(dt: number) {
  if(debugMode&&document.pointerLockElement!==renderer.domElement){player.keys.clear();player.update(0);}else player.update(dt);
  if(!debugMode)game.update(dt);
  else if(debugFollower)game.updatePocong(dt*debugSpeed);
  anomalies.update(debugMode?dt*debugSpeed:dt);
  updateSpook(dt);
  const tvDx=refs.tvPos.x-player.pos.x,tvDz=refs.tvPos.z-player.pos.z;
  const tvDist=Math.hypot(tvDx,tvDz);
  const tvPan=tvDist>0 ? (tvDx*Math.cos(player.yaw)-tvDz*Math.sin(player.yaw))/tvDist : 0;
  if (living) {
    houseAudioClock+=dt;
    if(houseAudioClock>=.25){
      houseAudioClock=0;
      houseAudio=nearestAudible(living.sources,player.pos.x,player.pos.z,player.yaw,13);
    }
    living.update(dt,player.pos,dawn);
  }
  audio.update(dt,tvDist,livingEnabled?tvPan:0,houseAudio.gain,houseAudio.pan);
  ambient.update(dt, { x: player.pos.x, z: player.pos.z, yaw: player.yaw, running: player.run, moving: player.moving }, flash.visible);
  audio.setBuzz(ambient.buzz);
  if (ending && dawn < 1) {
    dawn = Math.min(1, dawn + dt / 14); applyDawn(dawn);
    if (dawn > 0.45 && $('end').classList.contains('hidden')) {
      $('end').classList.remove('hidden');
      requestAnimationFrame(() => (($('end') as HTMLElement).style.background = 'rgba(255,236,214,.55)'));
      document.exitPointerLock();
    }
  }
}

let last = performance.now(), lastRender = -Infinity;
const perfEl = $('perf');
const showPerf = debugMode || new URLSearchParams(location.search).has('perf');
perfEl.hidden = !showPerf;
let rendered = 0, perfStart = last;
let activeFrames = 0, activeSince = last;
let sampling = false;
// Raw RAF intervals (not capped simulation dt), last 240 active frames.
const frameTimes: number[] = [];
let lastGameplayFrame: number | null = null;
let toggleSamples = 0, toggleFrameMs = 0, toggleCount = 0;
function frameStats() {
  if (!frameTimes.length) return 'frame -- ms | 1% low --';
  const slow = [...frameTimes].sort((a, b) => b - a);
  const count = Math.max(1, Math.ceil(slow.length * .01));
  const low = 1000 / (slow.slice(0, count).reduce((sum, ms) => sum + ms, 0) / count);
  return `frame ${frameTimes[frameTimes.length - 1].toFixed(1)} ms | max ${slow[0].toFixed(1)} ms | 1% low ${Math.round(low)} FPS`;
}
function frame(now: number) {
  if(benchmarkRunning || benchmarkFinished)return;
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!paused) stepSim(dt);
  if (hintT > 0) { hintT -= dt; if (hintT <= 0) hintEl.style.opacity = '0'; }
  // Menus remain responsive while reducing GPU work; active play is uncapped.
  if (!warmupRunning && !document.hidden && (!paused || now - lastRender >= 1000 / 12)) {
    if (paused) player.update(0);
    if (contacts) contacts.updateCat(ambient.catPos, dawn);
    sky?.follow(camera.position);
    detailLOD.update(camera.position, quality, now);
    // Avoid flashlight shadow passes while paused or when the flashlight is off.
    if (!classic) {
      renderer.shadowMap.autoUpdate = !paused && flash.visible && !pacing;
      if (pacing && !paused && flash.visible && renderer.shadowMap.enabled && shadowRefresh.shouldRefresh(now,camera.position,camera.quaternion) && shadowBudget.allow(now)) renderer.shadowMap.needsUpdate=true;
    }
    visibility.render(renderer,scene,camera,flash);
    lastRender = now;
    rendered++;
  }
  if (showPerf) {
    if (paused || document.hidden || warmupRunning) {
      lastGameplayFrame = null; frameTimes.length = 0; toggleSamples = 0;
    } else {
      if (lastGameplayFrame !== null) {
        const ms = now - lastGameplayFrame;
        if (ms > 0) {
          frameTimes.push(ms);
          if (frameTimes.length > 240) frameTimes.shift();
          // Include the following interval: synchronous render work may delay it.
          if (toggleSamples > 0) { toggleFrameMs = Math.max(toggleFrameMs, ms); toggleSamples--; }
        }
      }
      lastGameplayFrame = now;
    }
  }
  // Sample only uninterrupted, visible gameplay; never menu FPS or a hidden tab.
  if (paused || document.hidden || warmupRunning) { shadowRefresh.invalidate(); shadowBudget.invalidate(); sampling = false; activeFrames = 0; activeSince = now; scale.clearSamples(); }
  else if (!sampling) { sampling = true; activeFrames = 0; activeSince = now; }
  else {
    activeFrames++;
    const elapsed = now - activeSince;
    if (elapsed >= 2000) {
      if (elapsed < 5000 && scale.sample(activeFrames * 1000 / elapsed)) resizeRender();
      else if (elapsed >= 5000) scale.clearSamples();
      activeFrames = 0; activeSince = now;
    }
  }
  if (showPerf && now - perfStart >= 1000) {
    const fps = Math.round(rendered * 1000 / (now - perfStart));
    const info = renderer.info.render;
    perfEl.textContent = `${quality} | ${fps} FPS (rendered)\n${info.calls} draws | ${info.triangles.toLocaleString()} triangles\n${pbr.status} | ${modelStatus}\n${classic ? 'v0.4 look' : livingEnabled ? (optimized ? (hotfix?(refined?'v0.9.2 refinement':'v0.9.1 comparison'):'v0.9 optimized') : 'v0.8 comparison') : upgrade ? 'v0.7.1 polish' : weather ? 'v0.6 weathered' : 'v0.5 cinematic'} | ${ratioForRender().toFixed(2)}x DPR | ${adaptiveEnabled ? 'adaptive' : 'fixed'}${upgrade ? ` | detail LOD ${detailLOD.visible}/${detailLOD.total}` : ''}`;
    if(debugMode)perfEl.textContent += `\nINSPECTION | ${anomalies.active??'none'} | Kunti ${anomalies.inspectionClassic?'classic':anomalies.kuntiStatus} | ${debugSpeed.toFixed(2)}x`;
    if(debugMode&&debugFollower){const q=game.follower.position;perfEl.textContent+=`\nPOCONG ${game.follower.state} | gap ${q?Math.abs(projectRoute(player.pos.x,player.pos.z).s-projectRoute(q.x,q.z).s).toFixed(1)+' m':'--'} | opportunity ${game.follower.opportunity?'yes':'no'}`;}
    if (living) perfEl.textContent += `\nliving ${living.stats()} | shadow ${pacing?'paced':'full'}`;
    perfEl.textContent += `\n${frameStats()}\nF #${toggleCount}: ${toggleCount ? toggleFrameMs.toFixed(1) + ' ms peak' : '--'} | warmup ${warmupStatus} ${Math.round(warmupMs)} ms (${Math.round(warmupAssetsMs)} assets / ${Math.round(warmupShaderMs)} shaders) | static ${Math.round(staticWarmupMs)} ms`;
    perfStart = now; rendered = 0;
  }
  requestAnimationFrame(frame);
}
requestWarmup();
requestAnimationFrame(frame);

// Test hooks: drive the player physically along the road (no teleporting).
(window as any).__ronda = {
  game, player, anomalies, ambient, refs, ROUTE_LEN,
  perfStats: () => ({ warmupStatus, warmupMs, toggleCount, toggleFrameMs, frameTimes: [...frameTimes] }),
  visualStats: () => ({ classic, weather, spatial, upgrade, livingEnabled, pacing, optimized, livingStats: living?.stats(), lod: detailLOD.visible, quality, ratio: scale.ratio, adaptive: adaptiveEnabled, contacts: contacts?.count ?? 0 }),
  /** walk to arc length `s` along the loop, physically, simulating dt steps */
  walkTo(targetS: number, maxSteps = 20000) {
    const dt = 1 / 60;
    for (let i = 0; i < maxSteps; i++) {
      const pr = (window as any).__ronda.proj();
      if (Math.abs(pr.s - targetS) < 0.3 && pr.dist < 0.8) break;
      const ahead = pointAt(pr.s + Math.sign(targetS - pr.s) * Math.min(2, Math.abs(targetS - pr.s)));
      player.autoDir = new THREE.Vector2(ahead.x - player.pos.x, ahead.z - player.pos.z);
      stepSim(dt);
    }
    player.autoDir = null;
  },
  walkToPoint(x: number, z: number, steps = 600) {
    for (let i = 0; i < steps; i++) { player.autoDir = new THREE.Vector2(x - player.pos.x, z - player.pos.z); if (player.autoDir.length() < 0.2) break; stepSim(1 / 60); }
    player.autoDir = null;
  },
  sim(sec: number) { for (let i = 0; i < sec * 60; i++) stepSim(1 / 60); },
  proj: () => { const m = (window as any).__rondaProj; return m(player.pos.x, player.pos.z); },
  start() { $('startBtn').click(); },
  restart,
};
(window as any).__rondaProj = projectRoute;

}
void bootstrap().catch(error => { console.error('[RONDA startup]',error); const intro = document.getElementById('intro'); if (intro) { const msg = document.createElement('p'); msg.textContent = 'Gagal memulai game. Muat ulang halaman atau coba ?legacyModels=1.'; intro.appendChild(msg); } });
