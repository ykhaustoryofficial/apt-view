import * as THREE from 'three';
import {createUnitModel} from '../js/unit-model.js';
import {getUnitData} from './unit-catalog.js';
import {FLOOR_HEIGHT} from './complex-layout.mjs';
const FRONT={'+Z':0,'+X':Math.PI/2,'-Z':Math.PI,'-X':-Math.PI/2};
// All source meshes are centred BoxGeometry. Use positive-determinant instances
// even for mirrored stacks: flipping a box's local X leaves its shape unchanged.
export function createComplexRenderer(){
 const cube=new THREE.BoxGeometry(1,1,1),templates=new Map(),materials=new Map();
 function template(type){
  if(templates.has(type))return templates.get(type);
  const root=createUnitModel(getUnitData(type)),parts=[],geometries=new Set(),sourceMaterials=new Set();
  root.updateMatrixWorld(true);
  root.traverse(m=>{
   if(!m.isMesh)return;
   const p=m.geometry.parameters,mat=m.material;
   if(m.geometry.type!=='BoxGeometry'||Array.isArray(mat)||![p.width,p.height,p.depth].every(n=>Number.isFinite(n)&&n>0))throw Error('지원되지 않는 원본 외벽 형상');
   const key=[mat.color.getHex(),mat.roughness,mat.metalness].join(':');
   if(!materials.has(key))materials.set(key,mat.clone());
   parts.push({key,matrix:m.matrixWorld.clone().multiply(new THREE.Matrix4().makeScale(p.width,p.height,p.depth))});
   geometries.add(m.geometry);sourceMaterials.add(mat);
  });
  geometries.forEach(g=>g.dispose());sourceMaterials.forEach(m=>m.dispose());
  templates.set(type,parts);return parts;
 }
 function build(b){
  const group=new THREE.Group(),batches=new Map();
  for(const line of b.lines){
   const parts=template(line.type);
   for(const p of parts)batches.set(p.key,(batches.get(p.key)||0)+line.topFloor-line.startFloor+1);
  }
  const meshes=new Map(),offsets=new Map();
  for(const [key,n] of batches){const mesh=new THREE.InstancedMesh(cube,materials.get(key),n);mesh.castShadow=false;mesh.receiveShadow=false;group.add(mesh);meshes.set(key,mesh);offsets.set(key,0);}
  const base=new THREE.Matrix4(),m=new THREE.Matrix4(),q=new THREE.Quaternion(),pos=new THREE.Vector3(),scale=new THREE.Vector3(),axis=new THREE.Vector3(0,1,0);
  for(const line of b.lines){
   q.setFromAxisAngle(axis,FRONT[line.front]);scale.set(line.mirror?-1:1,1,1);
   for(let f=line.startFloor;f<=line.topFloor;f++){
    pos.set(line.x,(f-1)*FLOOR_HEIGHT,line.z);base.compose(pos,q,scale);
    for(const p of template(line.type)){
     m.multiplyMatrices(base,p.matrix);
     if(line.mirror){for(let j=0;j<4;j++)m.elements[j]*=-1;}
     const index=offsets.get(p.key);meshes.get(p.key).setMatrixAt(index,m);offsets.set(p.key,index+1);
    }
   }
  }
  for(const mesh of meshes.values()){mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingBox();mesh.computeBoundingSphere();}
  transform(group,b);return group;
 }
 function transform(group,b){group.position.set(b.x,0,b.z);group.rotation.y=b.rotation*Math.PI/180;group.updateMatrixWorld(true);}
 function release(group){group.removeFromParent();group.traverse(m=>{if(m.isInstancedMesh)m.dispose();});}
 function dispose(){cube.dispose();materials.forEach(m=>m.dispose());templates.clear();materials.clear();}
 return {build,transform,release,dispose};
}
