import * as THREE from 'three';
import { EYE, pointAt, ROUTE_LEN } from './map';
import { summarizeFrames, segmentFrames, hotspotFrames, type FrameSample } from './performanceLogic';
import { RenderTrace } from './refinement';
import { GpuTimer } from './hotfix';
import type { Quality } from './pbr';

type Context={renderer:THREE.WebGLRenderer;scene:THREE.Scene;camera:THREE.PerspectiveCamera;flash:THREE.SpotLight;quality:Quality;ratio:number;config:Record<string,unknown>;prepare(now:number):{shadowRefresh:boolean;lod:number};render():{hidden:number;casters:number}};
/** Render-only camera path: never calls player/game/ambient update, no round progression. */
export function runBenchmark(c:Context):Promise<void>{
  const status=document.getElementById('benchmarkStatus')!,result=document.getElementById('benchmarkResult')!,report=document.getElementById('benchmarkReport')!,save=document.getElementById('benchmarkSave') as HTMLButtonElement;
  const start=performance.now(),warm=3000,duration=30000;
  const viewport=[innerWidth,innerHeight],buffer=new THREE.Vector2();c.renderer.getDrawingBufferSize(buffer);
  const samples:FrameSample[]=[];let previous:number|null=null,previousRaf:number|null=null,last:FrameSample|null=null,lastText=-Infinity,aborted='';
  const gpuRequested=new URLSearchParams(location.search).get('gpu')==='1';
  const gpu=new GpuTimer(c.renderer,gpuRequested);
  const trace=new RenderTrace(c.scene,new URLSearchParams(location.search).get('diagnostics')==='1');
  const abortVisibility=()=>{if(document.hidden)aborted='Tab tidak terlihat';};
  const abortResize=()=>{aborted='Ukuran jendela berubah';};
  document.addEventListener('visibilitychange',abortVisibility);addEventListener('resize',abortResize);
  if(document.hidden)aborted='Tab tidak terlihat';
  status.hidden=false;save.disabled=true;
  (document.getElementById('benchmarkRetry') as HTMLAnchorElement).href=location.search;
  return new Promise(resolve=>{
    function finish(){
      document.removeEventListener('visibilitychange',abortVisibility);removeEventListener('resize',abortResize);
      status.hidden=true;result.classList.remove('hidden');
      gpu.poll();gpu.dispose();trace.dispose();
      const metrics=summarizeFrames(samples);
      const segments=segmentFrames(samples);
      const slowFrames=[...samples].sort((a,b)=>b.ms-a.ms).slice(0,20);
      const data={...c.config,timingVersion:2,intervalClock:'performance.now callback start',diagnostics:trace.enabled,hotspots:hotspotFrames(samples),quality:c.quality,dpr:c.ratio,viewport,buffer:[buffer.x,buffer.y],durationMs:duration,settleMs:warm,complete:!aborted,abortReason:aborted||null,metrics,segments,slowFrames,gpuRequested,gpuSupported:gpuRequested?gpu.supported:null,rawSamples:samples};
      const line=(n:number)=>n.toFixed(1);
      report.textContent=(aborted?'Pengujian dibatalkan: '+aborted+'\nHasil parsial, jangan digunakan untuk perbandingan.\n':'Benchmark selesai\n')+
        'Preset: '+c.quality+' | DPR '+c.ratio.toFixed(2)+' | '+buffer.x+' × '+buffer.y+'\n'+
        'Average FPS: '+line(metrics.averageFps)+'\n1% low FPS: '+line(metrics.onePercentLow)+'\nMean / P99 / Max frame: '+line(metrics.meanMs)+' / '+line(metrics.p99Ms)+' / '+line(metrics.maxMs)+' ms\n'+
        'Avg draws: '+line(metrics.meanDrawCalls)+' | triangles: '+Math.round(metrics.meanTriangles)+'\n'+
        'Frames: '+metrics.frames+' | warmup: '+Math.round(Number(c.config.warmupMs))+' ms\n'+
        'Assets / shaders: '+Math.round(Number(c.config.warmupAssetsMs))+' / '+Math.round(Number(c.config.warmupShaderMs))+' ms\n'+
        'Startup to ready: '+Math.round(Number(c.config.bootReadyMs))+' ms\n'+
        'CPU render submission: '+line(segments.reduce((s,x)=>s+x.cpuTotal,0)/Math.max(1,samples.length))+' ms/frame\n'+
        'GPU samples: '+samples.filter(s=>s.gpuMs!==undefined).length+' | shadow '+(c.config.shadow?'ON':'OFF')+'\n'+
        'Seed 42 | render-only | flashlight ON';
      save.disabled=false;save.onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='RONDA-v0.9.2-kunti-p1-'+(c.config.benchmarkAnomaly?'anomaly-'+String(c.config.benchmarkAnomaly)+'-':'')+(c.config.shadow?'shadow-on':'shadow-off')+'-'+(c.config.prewarmEnabled?'prewarm':'no-prewarm')+'-batch'+c.config.cells+(c.config.visibilityEnabled?'-visibility':'')+(c.config.casterEnabled?'-caster':'')+(trace.enabled?'-diagnostics':'')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
      resolve();
    }
    function tick(rafNow:number){
      const now=performance.now();
      try{
        if(aborted){finish();return;}
        const elapsed=now-start,t=Math.max(0,Math.min(1,(elapsed-warm)/duration));
        // The previous interval corresponds to the prior rendered frame.
        gpu.poll();
        if(elapsed>=warm&&previous!==null&&last&&now>previous){last.ms=now-previous;last.rafMs=previousRaf===null?undefined:rafNow-previousRaf;samples.push(last);}
        if(elapsed>=warm+duration){finish();return;}
        const s=ROUTE_LEN*t,p=pointAt(s),ahead=pointAt(Math.min(ROUTE_LEN,s+2));
        c.camera.position.set(p.x,EYE,p.z);
        const dx=ahead.x-p.x,dz=ahead.z-p.z;
        c.camera.lookAt(p.x+(Math.hypot(dx,dz)>.01?dx:p.tx),EYE-.06,p.z+(Math.hypot(dx,dz)>.01?dz:p.tz));
        c.flash.visible=true;
        const prepareStart=performance.now(),state=c.prepare(now),renderStart=performance.now();
        const sample:FrameSample={ms:0,calls:0,triangles:0,atMs:Math.max(0,elapsed-warm),routeM:s,x:p.x,z:p.z,prepareMs:renderStart-prepareStart,shadowRefresh:state.shadowRefresh,lod:state.lod};
        const programsBefore=c.renderer.info.programs?.length??0;
        trace.begin();
        const query=elapsed>=warm?gpu.begin():null;
        try{const counts=c.render();sample.hidden=counts.hidden;sample.castersExcluded=counts.casters;}finally{gpu.end(query,sample);}
        sample.cpuMs=performance.now()-renderStart;
        sample.callbackDelayMs=now-rafNow;
        sample.programs=c.renderer.info.programs?.length??0;
        if(trace.enabled)sample.trace=trace.end(sample.routeM??0,sample.programs-programsBefore);
        sample.calls=c.renderer.info.render.calls;sample.triangles=c.renderer.info.render.triangles;last=sample;
        previous=elapsed>=warm?now:null;previousRaf=elapsed>=warm?rafNow:null;
        if(now-lastText>250){lastText=now;status.textContent=elapsed<warm?'Stabilisasi...':'Benchmark '+Math.floor(t*100)+'%';}
        sample.callbackWorkMs=performance.now()-now;
        requestAnimationFrame(tick);
      }catch(e){aborted=String(e);finish();}
    }
    requestAnimationFrame(tick);
  });
}
