// ANO-003: deterministic road-following state, independent of Three.js and audio.
import {pointAt,projectRoute,ROUTE_LEN,EYE} from './map.ts';
export type Pos={x:number;z:number};
export type Observer=Pos & {s:number;fx:number;fz:number;pitch:number};
type CanStand=(x:number,z:number)=>boolean;
export const FOLLOW_START_CP=6;
export const TARGET_GAP=9;
const MIN_GAP=8, MAX_GAP=12, MIN_DISTANCE=5;
export type Verdict='correct'|'wrong'|'retry';
export function pocongVerdict(dir:'forward'|'back',spawned:boolean,opportunity:boolean):Verdict{
 // A heard clue may justify turning back once present. A never-observable
 // round must not erase progress or award an automatic win.
 if(!spawned)return 'retry';
 if(dir==='back')return 'correct';
 return opportunity?'wrong':'retry';
}
function clamp(x:number,a:number,b:number){return Math.max(a,Math.min(b,x));}
function sight(p:Observer,q:Pos){
 const dx=q.x-p.x,dz=q.z-p.z,dist=Math.hypot(dx,dz),dot=dist>1e-6?(dx*p.fx+dz*p.fz)/dist:1;
 // Conservative horizontal freeze (even if occluded); narrower aim for an opportunity.
 const vertical=Math.atan2(.95-EYE,Math.max(.001,dist));
 const aimed=dot>=.87&&Math.abs(vertical-p.pitch)<.38;
 return {dist,dot,aimed};
}
function corridor(a:Pos,b:Pos,canStand:CanStand,step=.45){
 const n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/step));
 for(let i=1;i<=n;i++){const t=i/n;if(!canStand(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t))return false;}
 return true;
}
function routePos(s:number,side:number):Pos{const q=pointAt(s);return {x:q.x-q.tz*side,z:q.z+q.tx*side};}
export class PocongFollower {
 position:Pos|null=null;
 state:'waiting'|'following'|'watched'|'holding'|'blocked'='waiting';
 opportunity=false;
 private lookTime=0;
 private cueClock=0;
 private initialized=false;
 reset(){this.position=null;this.state='waiting';this.opportunity=false;this.lookTime=0;this.cueClock=0;this.initialized=false;}
 update(dt:number,p:Observer,canStand:CanStand){
  if(!Number.isFinite(dt)||dt<=0)return {spawn:false,moved:false,cue:false};
  dt=Math.min(dt,.1);
  if(!this.position){
   // Never spawn inside the current horizontal view. If no safe spot exists, wait.
   for(const gap of [10,9,11,12,8,13,14,15,16]){
    if(p.s-gap<0)continue;
    for(const side of [.8,-.8,0,1.15,-1.15]){
     const q=routePos(p.s-gap,side),v=sight(p,q);
     if(v.dist<MIN_DISTANCE||v.dot>0.05||!canStand(q.x,q.z))continue;
     this.position=q;this.state='following';this.cueClock=0;this.initialized=true;
     return {spawn:true,moved:false,cue:true};
    }
   }
   return {spawn:false,moved:false,cue:false};
  }
  const q=this.position,v=sight(p,q);
  const s=projectRoute(q.x,q.z).s,gap=p.s-s,absGap=Math.abs(gap);
  // This is a conservative map-corridor proxy, not an exact render occlusion test.
  if(!this.opportunity){
   this.lookTime=v.aimed&&v.dist<=16&&corridor(p,q,canStand)?this.lookTime+dt:0;
   if(this.lookTime>=.25)this.opportunity=true;
  }
  let moved=false;
  if(v.dot>=.5){this.state='watched';}
  else if(absGap<=MIN_GAP||v.dist<=MIN_DISTANCE){this.state='holding';}
  else{
   this.state='blocked';
   const dir=Math.sign(gap),targetS=clamp(s+dir*Math.min(1.3,absGap-TARGET_GAP),0,ROUTE_LEN);
   if(absGap>TARGET_GAP){
    const r=pointAt(s),side=(q.x-r.x)*(-r.tz)+(q.z-r.z)*r.tx;
    const velocity=absGap>MAX_GAP?6.8:3.8;
    for(const lane of [clamp(side,-1.15,1.15),0,.9,-.9,1.15,-1.15]){
     const goal=routePos(targetS,lane),dx=goal.x-q.x,dz=goal.z-q.z,d=Math.hypot(dx,dz);
     if(d<.001)continue;
     const k=Math.min(1,velocity*dt/d),next={x:q.x+dx*k,z:q.z+dz*k};
     if(Math.hypot(p.x-next.x,p.z-next.z)<MIN_DISTANCE||!corridor(q,next,canStand,.08))continue;
     // Don't reduce distance by cutting through a hairpin or jump to another branch.
     if(Math.abs(projectRoute(next.x,next.z).s-s)>velocity*dt+.4)continue;
     this.position=next;moved=true;this.state='following';break;
    }
   }else this.state='holding';
  }
  this.cueClock+=dt;
  const cue=this.initialized&&this.cueClock>=5.5&&v.dot<.5&&v.dist<=22;
  if(cue)this.cueClock=0;
  return {spawn:false,moved,cue};
 }
}
