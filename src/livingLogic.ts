export type AudioAnchor={x:number;z:number};
export function nearestAudible(sources:readonly AudioAnchor[],x:number,z:number,yaw:number,range:number){
  let best=range,dx=0,dz=0;
  for(const s of sources){const xx=s.x-x,zz=s.z-z,d=Math.hypot(xx,zz);if(d<best){best=d;dx=xx;dz=zz;}}
  if(best>=range||range<=0)return {gain:0,pan:0};
  return {gain:(1-best/range)**2,pan:best>.001?Math.max(-1,Math.min(1,(dx*Math.cos(yaw)-dz*Math.sin(yaw))/best)):0};
}
type P={x:number;y:number;z:number};type Q=P&{w:number};
/** Full shadow rate during camera motion; stationary refresh at most every 100 ms. */
export class ShadowRefresh {
  private last=-Infinity;
  private p:P={x:0,y:0,z:0};
  private q:Q={x:0,y:0,z:0,w:1};
  invalidate(){this.last=-Infinity;}
  shouldRefresh(now:number,p:P,q:Q){
    const distance=(p.x-this.p.x)**2+(p.y-this.p.y)**2+(p.z-this.p.z)**2;
    const dot=Math.abs(q.x*this.q.x+q.y*this.q.y+q.z*this.q.z+q.w*this.q.w);
    if(now-this.last<100&&distance<.000025&&dot>.999999)return false;
    this.last=now;this.p.x=p.x;this.p.y=p.y;this.p.z=p.z;this.q.x=q.x;this.q.y=q.y;this.q.z=q.z;this.q.w=q.w;return true;
  }
}
export function particleBudget(quality:'low'|'balanced'|'high'){return quality==='low'?0:quality==='balanced'?12:24;}
