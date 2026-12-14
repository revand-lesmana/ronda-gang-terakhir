import {pointAt,projectRoute,walkable,ROUTE_LEN,EYE} from './map.ts';
import type {AnomalyId} from './anomalies';
const IDS:readonly AnomalyId[]=['figure','tree','fence','pocong','window','chair'];
export function inspectionEnabled(params:URLSearchParams){return params.get('debug')==='1'&&params.get('benchmark')!=='1';}
export function inspectionSelection(value:string|null):AnomalyId|null{return IDS.includes(value as AnomalyId)?value as AnomalyId:null;}
type Target={x:number;z:number;y:number};
export function inspectionView(target:Target,id:AnomalyId){
 const aimY=target.y+(id==='tree'?.25:id==='window'?-.2:id==='chair'?.8:.95);
 const p=projectRoute(target.x,target.z);
 let best:{x:number;z:number;yaw:number;pitch:number;score:number}|null=null;
 for(let ds=-9;ds<=9;ds+=.5){
   const q=pointAt(Math.max(0,Math.min(ROUTE_LEN,p.s+ds)));
   for(const side of [0,-.65,.65,-1.15,1.15]){
     const x=q.x-q.tz*side,z=q.z+q.tx*side;
     const dx=target.x-x,dz=target.z-z,d=Math.hypot(dx,dz);
     if(d<2.2||d>10||!walkable(x,z))continue;
     const score=Math.abs(d-4.5)+Math.abs(side)*.15+Math.abs(ds)*.025;
     if(!best||score<best.score)best={x,z,yaw:Math.atan2(-dx,-dz),pitch:Math.max(-1.35,Math.min(1.35,Math.atan2(aimY-(EYE-.02),d))),score};
   }
 }
 return best;
}
export function inspectionPocong(){
 for(let s=90;s<110;s+=.5){const q=pointAt(s);if(walkable(q.x,q.z))return {x:q.x,y:0,z:q.z,faceX:q.x-q.tx*5,faceZ:q.z-q.tz*5};}
 return null;
}
type Controls={initial:AnomalyId|null;classic:boolean;available:boolean;status:string;select:(v:AnomalyId|null)=>void;teleport:()=>void;reset:()=>void;follow:()=>void;speed:(v:number)=>void;model:(v:boolean)=>void;flash:()=>void;lock:()=>void;locked:()=>boolean};
export function createInspectionPanel(c:Controls){
 const panel=document.createElement('aside');panel.id='anomalyDebugPanel';panel.setAttribute('aria-label','Anomaly Inspection Mode');
 panel.style.cssText='position:fixed;right:12px;top:12px;z-index:9;width:min(285px,calc(100vw - 24px));max-height:calc(100vh - 24px);overflow:auto;box-sizing:border-box;padding:14px;border:1px solid #7c8172;border-radius:8px;background:#121a18ed;color:#e7ecdf;font:13px system-ui,sans-serif;box-shadow:0 8px 24px #0008';
 const style=document.createElement('style');style.textContent='#anomalyDebugPanel button,#anomalyDebugPanel select{font:13px system-ui,sans-serif;padding:7px 9px;border:1px solid #727f71;background:#28362f;color:#e7ecdf;border-radius:5px;box-sizing:border-box;width:100%;margin:3px 0}#anomalyDebugPanel button:disabled{opacity:.5}#anomalyDebugPanel label{display:block;margin-top:8px}#anomalyDebugPanel input{width:100%;accent-color:#bdc6b1}#anomalyDebugPanel p{margin:8px 0;line-height:1.4}';document.head.appendChild(style);
 const title=document.createElement('strong');title.textContent='ANOMALY INSPECTION';panel.appendChild(title);
 const help=document.createElement('p');help.textContent='ESC: buka kontrol · H: sembunyikan panel · F: senter';panel.appendChild(help);
 const label=(t:string)=>{const l=document.createElement('label');l.textContent=t;panel.appendChild(l);return l};
 const select=document.createElement('select');for(const [v,t] of [['','None — tanpa anomali'],['figure','Kunti Figure'],['tree','Kunti Tree'],['fence','Kunti Fence'],['pocong','Pocong (spawn debug)'],['window','Window silhouette'],['chair','Old man — chair']]){const o=document.createElement('option');o.value=v;o.textContent=t;select.appendChild(o);}select.value=c.initial??'';label('Anomali').appendChild(select);
 const button=(t:string,fn:()=>void)=>{const b=document.createElement('button');b.type='button';b.textContent=t;b.addEventListener('click',fn);panel.appendChild(b);return b};
 select.onchange=()=>{c.select(inspectionSelection(select.value));c.teleport();};
 button('Teleport / lihat anomali',c.teleport);
 const startFollow=()=>{select.value='pocong';c.follow();};
 button('Uji Pocong penguntit',startFollow);
 const model=document.createElement('select');for(const [v,t] of [['new','Kunti Phase 1'],['classic','Kunti Classic']]){const o=document.createElement('option');o.value=v;o.textContent=t;model.appendChild(o);}model.value=c.classic||!c.available?'classic':'new';model.disabled=!c.available;model.onchange=()=>c.model(model.value==='classic');label('Model Kunti ('+c.status+')').appendChild(model);
 const range=document.createElement('input');range.type='range';range.min='0';range.max='2';range.step='.25';range.value='1';const speedLabel=label('Kecepatan animasi: 1.00×');speedLabel.appendChild(range);range.oninput=()=>{c.speed(Number(range.value));speedLabel.firstChild!.textContent='Kecepatan animasi: '+Number(range.value).toFixed(2)+'×';};
 button('Pause / play animasi',()=>{range.value=Number(range.value)>0?'0':'1';range.dispatchEvent(new Event('input'));});
 button('Reset animasi',c.reset);button('Toggle senter',c.flash);
 const lockButton=button('Kontrol kamera (WASD / mouse)',c.lock);
 const exit=document.createElement('a');exit.href='./';exit.textContent='Kembali ke game normal';exit.style.cssText='display:block;margin-top:10px;color:#d4d8c4';panel.appendChild(exit);
 document.body.appendChild(panel);
 const refreshLock=()=>{lockButton.textContent=c.locked()?'ESC untuk mengakses panel':'Kontrol kamera (WASD / mouse)';lockButton.disabled=c.locked();};
 return {refreshLock,startFollow,toggle(){panel.hidden=!panel.hidden;}};
}
