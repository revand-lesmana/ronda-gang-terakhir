import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Batcher } from './batch';

export const MODEL_IDS = ['house_facade','pos_ronda','scooter','plastic_chair','bakso_cart','banana_tree','fruit_tree'] as const;
export type ModelId = typeof MODEL_IDS[number];
export type Models = Partial<Record<ModelId, THREE.Object3D>>;
/** Each model is loaded only once. Legacy geometry is kept if a file cannot load. */
export async function loadModels(upgrade = false): Promise<Models> {
  if (new URLSearchParams(location.search).has('legacyModels')) return {};
  const loader = new GLTFLoader();
  const results = await Promise.allSettled(MODEL_IDS.map(async id => {
    let gltf;
    let newScooter = false;
    if (upgrade && id === 'scooter') {
      try { gltf = await loader.loadAsync('assets/models/phase7/scooter.glb'); newScooter = true; }
      catch(e) { console.warn('[RONDA] scooter v3 fallback',e); }
    }
    gltf ??= await loader.loadAsync(`assets/models/phase3/${id}.glb`);
    if (newScooter) gltf.scene.userData.assetVersion = 3;
    gltf.scene.updateMatrixWorld(true);
    let count = 0;
    gltf.scene.traverse(o => { if (o instanceof THREE.Mesh && o.geometry.getAttribute('color')) count++; });
    if (!count) throw new Error(`Missing vertex colors for ${id}`);
    return [id,gltf.scene] as const;
  }));
  const models: Models = {};
  results.forEach((r,i) => {
    if (r.status === 'fulfilled') models[r.value[0]] = r.value[1];
    else console.warn('[RONDA models] fallback:',MODEL_IDS[i],r.reason);
  });
  return models;
}
/** Batch static geometry in world coordinates; preserve GLB vertex colors. */
export function putModel(B: Batcher, models: Models, id: ModelId, transform: THREE.Matrix4): boolean {
  const model = models[id]; if (!model) return false;
  model.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    if (model.userData.assetVersion === 3 && o.material instanceof THREE.MeshStandardMaterial) {
      const keys: Record<string,string> = {paint:'vehiclePaint',rubber:'vehicleRubber',seat:'vehicleSeat',metal:'vehicleMetal',lens:'vehicleLens'};
      const key = keys[o.material.name] ?? 'model';
      B.put(key,o.material.color.getHex(),o.geometry,transform.clone().multiply(o.matrixWorld));
    } else B.put('model', 0xffffff, o.geometry, transform.clone().multiply(o.matrixWorld), true);
  });
  return true;
}
/** Execute legacy builder even when replaced to preserve the existing random-call sequence. */
export function replaceModel(B: Batcher, models: Models, id: ModelId, transform: THREE.Matrix4, legacy: () => void) {
  if (putModel(B, models, id, transform)) B.withSuppressedGeometry(legacy);
  else legacy();
}
