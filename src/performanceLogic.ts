export function benchmarkRatio(raw:string|null){const n=raw===null||raw.trim()===''?.85:Number(raw);return Number.isFinite(n)?Math.max(.5,Math.min(1.5,n)):.85;}
export function benchmarkQuality(raw:string|null):'low'|'balanced'|'high'{return raw==='low'||raw==='balanced'?raw:'high';}
export type FrameSample={ms:number;calls:number;triangles:number};
export function summarizeFrames(samples:readonly FrameSample[]){
  const n=samples.length;if(!n)return {frames:0,averageFps:0,onePercentLow:0,p99Ms:0,maxMs:0,meanMs:0,meanDrawCalls:0,meanTriangles:0};
  const sorted=samples.map(s=>s.ms).sort((a,b)=>b-a),sum=sorted.reduce((a,b)=>a+b,0),count=Math.max(1,Math.ceil(n*.01));
  const slow=sorted.slice(0,count).reduce((a,b)=>a+b,0)/count;
  return {frames:n,averageFps:1000*n/sum,onePercentLow:1000/slow,p99Ms:sorted[Math.max(0,n-Math.ceil(n*.99))],maxMs:sorted[0],meanMs:sum/n,meanDrawCalls:samples.reduce((a,b)=>a+b.calls,0)/n,meanTriangles:samples.reduce((a,b)=>a+b.triangles,0)/n};
}
