import * as THREE from 'three';
import { Batcher, boxGeo, mat } from './batch';

/** Small reusable procedural models. All meshes are batched with the existing material groups. */
export function porchProp(B: Batcher, base: THREE.Matrix4, kind: number, style: number) {
  const box = (c: number,w: number,h: number,d: number,x: number,y: number,z: number,ry = 0,rx = 0) =>
    B.put('plain',c,boxGeo(w,h,d),mat(base,x,y,z,rx,ry));
  const cyl = (c: number,rt: number,rb: number,h: number,x: number,y: number,z: number,open = false) =>
    B.put('model',c,new THREE.CylinderGeometry(rt,rb,h,12,1,open),mat(base,x,y,z));
  const ring = (c: number,r: number,t: number,x: number,y: number,z: number,rx = Math.PI / 2) =>
    B.put('model',c,new THREE.TorusGeometry(r,t,5,16),mat(base,x,y,z,rx));
  const ell = (c: number,x: number,y: number,z: number,sx: number,sy: number,sz: number,rx = 0,ry = 0,rz = 0) =>
    B.put('model',c,new THREE.SphereGeometry(1,8,6),mat(base,x,y,z,rx,ry,rz,sx,sy,sz));
  const rod = (c: number,a: THREE.Vector3,b: THREE.Vector3,r: number) => {
    const delta = b.clone().sub(a);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),delta.clone().normalize());
    const m = new THREE.Matrix4().compose(a.clone().addScaledVector(delta,.5),q,new THREE.Vector3(1,1,1));
    B.put('model',c,new THREE.CylinderGeometry(r,r,delta.length(),6),base.clone().multiply(m));
  };
  switch(kind) {
    case 0: { // Open plastic bucket with rim, bottom and wire handle.
      const c = [0x44798b,0x536949,0x9a5140][style % 3];
      cyl(c,.15,.115,.28,0,.15,0,true);
      cyl(c,.115,.115,.025,0,.025,0);
      ring(c,.15,.012,0,.29,0);
      const handle = new THREE.TorusGeometry(.152,.008,5,14,Math.PI);
      B.put('model',0x91918b,handle,mat(base,0,.28,0,0,0,0,1,1,1));
      break;
    }
    case 1: { // Terracotta pot, soil and tropical foliage.
      cyl(0x985d3c,.17,.115,.24,0,.13,0);
      ring(0xb07b52,.17,.015,0,.25,0);
      cyl(0x4b3c2a,.15,.15,.012,0,.25,0);
      for (let i=0;i<6;i++) {
        const a=i*Math.PI/3, x=Math.cos(a)*.17,z=Math.sin(a)*.17;
        rod(0x687e3a,new THREE.Vector3(0,.25,0),new THREE.Vector3(x,.49,z),.008);
        ell(i%2?0x3f662e:0x577b3b,x,.49,z,.052,.025,.13,-.6,a);
      }
      ell(0x698446,0,.56,0,.045,.14,.045);
      break;
    }
    case 2: { // Small lidded household rubbish bin.
      cyl(0x4b554b,.19,.15,.43,0,.23,0);
      cyl(0x363f38,.20,.20,.055,0,.47,0);
      box(0x242a26,.11,.03,.06,0,.512,0);
      for (let i=0;i<8;i++) {
        const a=i*Math.PI/4;
        box(0x59635a,.012,.31,.025,Math.cos(a)*.175,.23,Math.sin(a)*.175,-a);
      }
      break;
    }
    case 3: { // Pair of rubber flip-flops, straps modeled separately.
      for (const side of [-1,1]) {
        const x=side*.07,z=side*.025;
        ell(0x33363a,x,.022,z,.049,.021,.13,0,side*.09);
        const tip = new THREE.Vector3(x,.075,z+.055);
        rod(0x3e8090,tip,new THREE.Vector3(x-.035,.03,z-.018),.009);
        rod(0x3e8090,tip,new THREE.Vector3(x+.035,.03,z-.018),.009);
      }
      break;
    }
    default: { // Refillable 19 L water jug, molded ribs and cap (opaque for performance).
      const blue=0x557e93;
      cyl(blue,.135,.135,.27,0,.15,0);
      ell(blue,0,.29,0,.135,.10,.135);
      cyl(blue,.052,.074,.075,0,.37,0);
      cyl(0x244f82,.055,.055,.035,0,.422,0);
      for (const y of [.065,.135,.205]) ring(0x6c97aa,.133,.008,0,y,0);
    }
  }
}

/** Extra trim on the existing GLB scooter; same wheelbase and parking footprint. */
export function scooterDetails(B: Batcher, base: THREE.Matrix4, variant: number) {
  const trim=[0x873d38,0x526b91,0x667b5b,0x85817b][variant%4];
  const box=(c:number,w:number,h:number,d:number,x:number,y:number,z:number,rx=0,ry=0,rz=0) =>
    B.put('model',c,boxGeo(w,h,d),mat(base,x,y,z,rx,ry,rz));
  const ell=(c:number,x:number,y:number,z:number,sx:number,sy:number,sz:number,rx=0,ry=0,rz=0) =>
    B.put('model',c,new THREE.SphereGeometry(1,10,7),mat(base,x,y,z,rx,ry,rz,sx,sy,sz));
  for (const side of [-1,1]) {
    ell(trim,side*.155,.62,-.26,.055,.105,.27);
    box(0xaca7a0,.012,.021,.19,side*.203,.64,-.22,0,0,side*.12);
    ell(0xc17b34,side*.105,.91,.575,.038,.028,.027);
    ell(0xc17b34,side*.096,.68,-.75,.028,.025,.028);
    box(0x383c3d,.075,.025,.14,side*.19,.42,.04);
    // Brake discs and hub nuts mounted outside existing wheels.
    for (const z of [-.62,.62]) {
      B.put('model',0x777d80,new THREE.CylinderGeometry(.125,.125,.012,14),mat(base,side*.081,.32,z,0,0,Math.PI/2));
      B.put('model',0x393d40,new THREE.CylinderGeometry(.036,.036,.027,8),mat(base,side*.095,.32,z,0,0,Math.PI/2));
    }
  }
  // Fender arcs, not additional collision geometry.
  for (const z of [-.62,.62]) B.put('model',trim,new THREE.TorusGeometry(.30,.024,5,16,Math.PI),mat(base,0,.32,z,0,Math.PI/2));
  box(0x323739,.19,.06,.015,0,.55,-.805);
  box(0xa6a39a,.13,.009,.004,0,.558,-.815);
  box(0xa6a39a,.085,.008,.004,0,.539,-.815);
  ell(0x272c30,0,1.075,.5,.08,.025,.055);
  ell(0x8b9a9c,0,1.094,.5,.06,.008,.038);
}
