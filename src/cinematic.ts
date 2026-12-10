import * as THREE from 'three';
import type { Circle } from './map';
export { AdaptiveResolution, renderBounds } from './adaptive';

/** Localized glow: reuse existing streetlamp sprites, no extra lights or postprocess passes. */
export function configureLampGlow(lamps: THREE.PointLight[]) {
  for (const l of lamps) {
    const sprite = l.userData.sprite as THREE.Sprite | undefined;
    if (!sprite) continue;
    sprite.scale.multiplyScalar(1.26);
    sprite.material.color.copy(l.color).multiplyScalar(.68);
    // Existing Ambient flicker still controls opacity.
  }
}

/** Soft grounding decals. Static colliders are captured before dynamic anomalies exist.
 * One instanced plane draw + one dynamic cat plane; no extra light or shadow map.
 */
export function createContactShadows(scene: THREE.Scene, obstacles: readonly Circle[], optimized = false) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(32,32,2,32,32,31);
  gradient.addColorStop(0,optimized?'rgba(0,0,0,.69)':'rgba(0,0,0,.8)');
  gradient.addColorStop(.35,optimized?'rgba(0,0,0,.32)':'rgba(0,0,0,.48)');
  gradient.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle = gradient; ctx.fillRect(0,0,64,64);
  const map = new THREE.CanvasTexture(canvas);
  const geometry = new THREE.PlaneGeometry(1,1);
  geometry.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ map, transparent:true, depthWrite:false, opacity:.42, polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-1 });
  const staticMesh = new THREE.InstancedMesh(geometry,mat,obstacles.length);
  staticMesh.name='contact_static';
  const transform = new THREE.Object3D();
  for (let i=0;i<obstacles.length;i++) {
    const c=obstacles[i];
    transform.position.set(c.x,.012,c.z);
    transform.scale.set(c.r*(optimized?2.15:2.45),1,c.r*(optimized?2.15:2.45));
    transform.updateMatrix(); staticMesh.setMatrixAt(i,transform.matrix);
  }
  staticMesh.instanceMatrix.needsUpdate=true; staticMesh.computeBoundingSphere();
  scene.add(staticMesh);
  const cat = new THREE.Mesh(geometry,mat.clone());
  cat.name='contact_cat'; cat.scale.set(.42,1,.68); scene.add(cat);
  return {
    count:obstacles.length,
    setEnabled(enabled:boolean) { staticMesh.visible=cat.visible=enabled; },
    updateCat(pos:THREE.Vector3,dawn:number) {
      cat.position.set(pos.x,.014,pos.z);
      mat.opacity=.42*(1-dawn*.5);
      cat.material.opacity=.48*(1-dawn*.5);
    },
  };
}
