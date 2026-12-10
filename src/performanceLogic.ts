export function benchmarkRatio(raw:string|null){const n=raw===null||raw.trim()===''?.85:Number(raw);return Number.isFinite(n)?Math.max(.5,Math.min(1.5,n)):.85;}
export function benchmarkQuality(raw:string|null):'low'|'balanced'|'high'{return raw==='low'||raw==='balanced'?raw:'high';}
export type FrameSample={ms:number;calls:number;triangles:number;atMs?:number;routeM?:number;x?:number;z?:number;prepareMs?:number;cpuMs?:number;gpuMs?:number;shadowRefresh?:boolean;lod?:number;rafMs?:number;callbackDelayMs?:number;callbackWorkMs?:number;programs?:number;hidden?:number;castersExcluded?:number;trace?:{newMeshes:string[];newMaterials:string[];programDelta:number}};
export function detailCellSize(raw:string|null,optimized:boolean){return raw==='16'||raw==='24'||raw==='32'?Number(raw):optimized?24:16;}
export function shadowInterval(raw:string|null){return raw==='30'?1000/30:raw==='45'?1000/45:0;}
export function segmentFrames(samples:readonly FrameSample[]){
  const buckets=new Map<number,FrameSample[]>();
  for(const s of samples){const i=Math.floor((s.atMs??0)/5000);if(!buckets.has(i))buckets.set(i,[]);buckets.get(i)!.push(s);}
  return [...buckets.entries()].sort(([a],[b])=>a-b).map(([i,a])=>{
    const gpu=a.filter(s=>s.gpuMs!==undefined);
    return {startMs:i*5000,...summarizeFrames(a),cpuTotal:a.reduce((n,s)=>n+(s.cpuMs??0),0),prepareMean:a.reduce((n,s)=>n+(s.prepareMs??0),0)/a.length,gpuMean:gpu.length?gpu.reduce((n,s)=>n+s.gpuMs!,0)/gpu.length:null,gpuSamples:gpu.length,shadowUpdates:a.filter(s=>s.shadowRefresh).length};
  });
}
export function summarizeFrames(samples:readonly FrameSample[]){
  const n=samples.length;if(!n)return {frames:0,averageFps:0,onePercentLow:0,p99Ms:0,maxMs:0,meanMs:0,meanDrawCalls:0,meanTriangles:0};
  const sorted=samples.map(s=>s.ms).sort((a,b)=>b-a),sum=sorted.reduce((a,b)=>a+b,0),count=Math.max(1,Math.ceil(n*.01));
  const slow=sorted.slice(0,count).reduce((a,b)=>a+b,0)/count;
  return {frames:n,averageFps:1000*n/sum,onePercentLow:1000/slow,p99Ms:sorted[Math.max(0,n-Math.ceil(n*.99))],maxMs:sorted[0],meanMs:sum/n,meanDrawCalls:samples.reduce((a,b)=>a+b.calls,0)/n,meanTriangles:samples.reduce((a,b)=>a+b.triangles,0)/n};
}

export const HOTSPOT_METRES=[24.6,39.6,83.9,128.7] as const;
export function hotspotFrames(samples:readonly FrameSample[],radius=1.5){
 return HOTSPOT_METRES.map(routeM=>{const a=samples.filter(s=>s.routeM!==undefined&&Math.abs(s.routeM-routeM)<=radius);return {routeM,radius,...summarizeFrames(a),maxCpuMs:a.reduce((m,s)=>Math.max(m,s.cpuMs??0),0),programChanges:a.filter(s=>s.trace?.programDelta).length,slowFrames:[...a].sort((x,y)=>y.ms-x.ms).slice(0,3)};});
}
