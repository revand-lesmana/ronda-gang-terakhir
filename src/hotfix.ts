import * as THREE from 'three';
import type { FrameSample } from './performanceLogic';
/** Upload static batches in the actual renderer, under the intro overlay; restore all flags.
 * Does not modify gameplay, camera, materials, resolution or geometry. */
export function prewarmStatic(renderer:THREE.WebGLRenderer,scene:THREE.Scene,camera:THREE.Camera){
  const meshes:THREE.Mesh[]=[];
  scene.traverse(o=>{if(o instanceof THREE.Mesh&&o.name.startsWith('batch_')&&o.visible&&o.frustumCulled)meshes.push(o);});
  try{for(const o of meshes)o.frustumCulled=false;renderer.render(scene,camera);}
  finally{for(const o of meshes)o.frustumCulled=true;}
  return meshes.length;
}
export function resourceProfile(){
  return (performance.getEntriesByType('resource') as PerformanceResourceTiming[])
    .filter(r=>/\/assets\//.test(r.name)).map(r=>({path:new URL(r.name).pathname,duration:r.duration,transferBytes:r.transferSize,encodedBytes:r.encodedBodySize,decodedBytes:r.decodedBodySize,responseEnd:r.responseEnd}));
}
/** Optional diagnostic shadow cap. Default zero retains original full-motion shadow policy. */
export class ShadowBudget{
  private last=-Infinity;
  private interval:number;
  constructor(interval:number){this.interval=interval;}
  invalidate(){this.last=-Infinity;}
  allow(now:number){if(now-this.last+.2<this.interval)return false;this.last=now;return true;}
}
type TimerExtension={TIME_ELAPSED_EXT:number;GPU_DISJOINT_EXT:number};
/** Nonblocking GPU timing. Never gl.finish/readPixels; unavailable on some browsers. */
export class GpuTimer{
  private gl:WebGL2RenderingContext;
  private ext:TimerExtension|null;
  private pending:{query:WebGLQuery;sample:FrameSample}[]=[];
  constructor(renderer:THREE.WebGLRenderer,enabled:boolean){
    this.gl=renderer.getContext() as WebGL2RenderingContext;
    this.ext=enabled?this.gl.getExtension('EXT_disjoint_timer_query_webgl2'):null;
  }
  get supported(){return !!this.ext;}
  begin(){if(!this.ext||this.pending.length>=8||this.gl.isContextLost())return null;
    const q=this.gl.createQuery();if(q)this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT,q);return q;
  }
  end(query:WebGLQuery|null,sample:FrameSample){if(!query||!this.ext)return;this.gl.endQuery(this.ext.TIME_ELAPSED_EXT);this.pending.push({query,sample});}
  poll(){
    if(!this.ext)return;
    if(this.gl.getParameter(this.ext.GPU_DISJOINT_EXT)){this.dispose();return;}
    while(this.pending.length){
      const first=this.pending[0];if(!this.gl.getQueryParameter(first.query,this.gl.QUERY_RESULT_AVAILABLE))break;
      const ns=this.gl.getQueryParameter(first.query,this.gl.QUERY_RESULT) as number;
      if(Number.isFinite(ns)&&ns>=0)first.sample.gpuMs=ns/1e6;
      this.gl.deleteQuery(first.query);this.pending.shift();
    }
  }
  dispose(){for(const p of this.pending)this.gl.deleteQuery(p.query);this.pending.length=0;}
}
