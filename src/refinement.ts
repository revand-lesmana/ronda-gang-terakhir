import * as THREE from 'three';
import { HOTSPOT_METRES } from './performanceLogic';
/** Optional AABB rejection, only for immutable world batches. Preserve LOD, anomaly visibility and off-camera shadow casters. */
export class StaticVisibility {
  private entries:{mesh:THREE.Mesh;box:THREE.Box3}[]=[];
  private hidden:THREE.Mesh[]=[];
  private casters:THREE.Mesh[]=[];
  private view=new THREE.Frustum();
  private shadow=new THREE.Frustum();
  private matrix=new THREE.Matrix4();
  private viewEnabled:boolean;
  private casterEnabled:boolean;
  constructor(scene:THREE.Scene,viewEnabled:boolean,casterEnabled:boolean){
    this.viewEnabled=viewEnabled;this.casterEnabled=casterEnabled;
    if(!viewEnabled&&!casterEnabled)return;
    scene.updateMatrixWorld(true);
    scene.traverse(o=>{
      if(o instanceof THREE.Mesh && o.name.startsWith('batch_') && o.geometry.boundingBox && !Array.isArray(o.material) && !o.material.transparent && !o.name.startsWith('batch_decal_')){
        this.entries.push({mesh:o,box:o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld).expandByScalar(.08)});
      }
    });
  }
  render(renderer:THREE.WebGLRenderer,scene:THREE.Scene,camera:THREE.PerspectiveCamera,flash:THREE.SpotLight){
    if(!this.entries.length){renderer.render(scene,camera);return {hidden:0,casters:0};}
    scene.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
    this.view.setFromProjectionMatrix(this.matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const shadowActive=this.casterEnabled&&flash.visible&&flash.castShadow&&renderer.shadowMap.enabled&&(renderer.shadowMap.autoUpdate||renderer.shadowMap.needsUpdate);
    if(shadowActive){
      flash.shadow.updateMatrices(flash);
      const sc=flash.shadow.camera;
      this.shadow.setFromProjectionMatrix(this.matrix.multiplyMatrices(sc.projectionMatrix,sc.matrixWorldInverse));
    }
    try{
      for(const e of this.entries){
        if(!e.mesh.visible)continue;
        // Never hide a caster from the main scene just because it is outside the camera.
        if(this.viewEnabled&&!e.mesh.castShadow&&!this.view.intersectsBox(e.box)){e.mesh.visible=false;this.hidden.push(e.mesh);}
        if(shadowActive&&e.mesh.castShadow&&!this.shadow.intersectsBox(e.box)){e.mesh.castShadow=false;this.casters.push(e.mesh);}
      }
      renderer.render(scene,camera);
      return {hidden:this.hidden.length,casters:this.casters.length};
    }finally{
      for(const o of this.hidden)o.visible=true;
      for(const o of this.casters)o.castShadow=true;
      this.hidden.length=0;this.casters.length=0;
    }
  }
}
/** Diagnostic mode only: track objects/materials first submitted to the main pass near known hotspots. */
export class RenderTrace {
  readonly enabled:boolean;
  private restorers:(()=>void)[]=[];
  private seenMeshes=new Set<number>();
  private seenMaterials=new Set<string>();
  private newMeshes:string[]=[];
  private newMaterials:string[]=[];
  constructor(scene:THREE.Scene,enabled:boolean){
    this.enabled=enabled;if(!enabled)return;
    scene.traverse(o=>{
      if(!(o instanceof THREE.Mesh))return;
      const mesh=o,original=mesh.onBeforeRender;
      mesh.onBeforeRender=(...args:Parameters<THREE.Mesh['onBeforeRender']>)=>{
        if(!this.seenMeshes.has(mesh.id)){this.seenMeshes.add(mesh.id);this.newMeshes.push((mesh.name||mesh.type)+'#'+mesh.id);}
        const mat=args[4];
        if(!this.seenMaterials.has(mat.uuid)){this.seenMaterials.add(mat.uuid);this.newMaterials.push((mat.name||mat.type)+'#'+mat.uuid);}
        original.apply(mesh,args);
      };
      this.restorers.push(()=>{mesh.onBeforeRender=original;});
    });
  }
  begin(){if(this.enabled){this.newMeshes.length=0;this.newMaterials.length=0;}}
  end(routeM:number,programDelta:number){
    if(!HOTSPOT_METRES.some(m=>Math.abs(m-routeM)<=2)&&!programDelta)return undefined;
    return {newMeshes:this.newMeshes.slice(0,32),newMaterials:this.newMaterials.slice(0,24),programDelta};
  }
  dispose(){for(const restore of this.restorers)restore();this.restorers.length=0;}
}
