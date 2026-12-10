import * as THREE from 'three';
import { EYE, pointAt, ROUTE_LEN } from './map';
import { summarizeFrames, type FrameSample } from './performanceLogic';
import type { Quality } from './pbr';

type Context={renderer:THREE.WebGLRenderer;scene:THREE.Scene;camera:THREE.PerspectiveCamera;flash:THREE.SpotLight;quality:Quality;ratio:number;config:Record<string,unknown>;prepare(now:number):void};
/** Render-only camera path: never calls player/game/ambient update, no round progression. */
export function runBenchmark(c:Context):Promise<void>{
  const status=document.getElementById('benchmarkStatus')!,result=document.getElementById('benchmarkResult')!,report=document.getElementById('benchmarkReport')!,save=document.getElementById('benchmarkSave') as HTMLButtonElement;
  const start=performance.now(),warm=3000,duration=30000;
  const viewport=[innerWidth,innerHeight],buffer=new THREE.Vector2();c.renderer.getDrawingBufferSize(buffer);
  const samples:FrameSample[]=[];let previous:number|null=null,lastCalls=0,lastTriangles=0,lastText=-Infinity,aborted='';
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
      const metrics=summarizeFrames(samples);
      const data={...c.config,quality:c.quality,dpr:c.ratio,viewport,buffer:[buffer.x,buffer.y],durationMs:duration,settleMs:warm,complete:!aborted,abortReason:aborted||null,metrics,rawSamples:samples};
      const line=(n:number)=>n.toFixed(1);
      report.textContent=(aborted?'Pengujian dibatalkan: '+aborted+'\nHasil parsial, jangan digunakan untuk perbandingan.\n':'Benchmark selesai\n')+
        'Preset: '+c.quality+' | DPR '+c.ratio.toFixed(2)+' | '+buffer.x+' × '+buffer.y+'\n'+
        'Average FPS: '+line(metrics.averageFps)+'\n1% low FPS: '+line(metrics.onePercentLow)+'\nMean / P99 / Max frame: '+line(metrics.meanMs)+' / '+line(metrics.p99Ms)+' / '+line(metrics.maxMs)+' ms\n'+
        'Avg draws: '+line(metrics.meanDrawCalls)+' | triangles: '+Math.round(metrics.meanTriangles)+'\n'+
        'Frames: '+metrics.frames+' | warmup: '+Math.round(Number(c.config.warmupMs))+' ms\n'+
        'Assets / shaders: '+Math.round(Number(c.config.warmupAssetsMs))+' / '+Math.round(Number(c.config.warmupShaderMs))+' ms\n'+
        'Startup to ready: '+Math.round(Number(c.config.bootReadyMs))+' ms\n'+
        'Seed 42 | render-only | flashlight ON';
      save.disabled=false;save.onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='RONDA-v0.9-benchmark-'+(c.config.optimized?'optimized':'baseline')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
      resolve();
    }
    function tick(now:number){
      try{
        if(aborted){finish();return;}
        const elapsed=now-start,t=Math.max(0,Math.min(1,(elapsed-warm)/duration));
        // The previous interval corresponds to the prior rendered frame.
        if(elapsed>=warm&&previous!==null&&now>previous)samples.push({ms:now-previous,calls:lastCalls,triangles:lastTriangles});
        if(elapsed>=warm+duration){finish();return;}
        const s=ROUTE_LEN*t,p=pointAt(s),ahead=pointAt(Math.min(ROUTE_LEN,s+2));
        c.camera.position.set(p.x,EYE,p.z);
        const dx=ahead.x-p.x,dz=ahead.z-p.z;
        c.camera.lookAt(p.x+(Math.hypot(dx,dz)>.01?dx:p.tx),EYE-.06,p.z+(Math.hypot(dx,dz)>.01?dz:p.tz));
        c.flash.visible=true;c.prepare(now);c.renderer.render(c.scene,c.camera);
        lastCalls=c.renderer.info.render.calls;lastTriangles=c.renderer.info.render.triangles;
        previous=elapsed>=warm?now:null;
        if(now-lastText>250){lastText=now;status.textContent=elapsed<warm?'Stabilisasi...':'Benchmark '+Math.floor(t*100)+'%';}
        requestAnimationFrame(tick);
      }catch(e){aborted=String(e);finish();}
    }
    requestAnimationFrame(tick);
  });
}
