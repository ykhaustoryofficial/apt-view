import test from 'node:test';
import assert from 'node:assert/strict';
import {emptySite,validateSite,parseBundle,patchBuilding,localToWorld,moduleCount} from '../prototype/builders/complex-layout.mjs';
const row={id:'L01',type:'A',front:'+X',mirror:true,startFloor:2,topFloor:25,x:21.025,z:-22.82};
const bundle={format:'HAUSTORY_BUILDING_LAYOUT',version:1,floorHeight:2.85,layout:[row,{...row,id:'L02',type:'F',mirror:false,x:31.025,z:-20.82}]};
const building={id:'B1',name:'검증용 동',x:20,z:30,rotation:90,lines:parseBundle(bundle)};
test('existing bundle import keeps line spacing, type, direction, mirror and floor range',()=>{
 const a=parseBundle(bundle);assert.equal(a[0].type,'A');assert.equal(a[0].front,'+X');assert.equal(a[0].mirror,true);assert.equal(a[0].startFloor,2);assert.equal(a[0].topFloor,25);assert.equal(moduleCount(a),48);assert.ok(Math.abs(a[1].x-a[0].x-10)<1e-9);assert.ok(Math.abs(a[1].z-a[0].z-2)<1e-9);
 assert.throws(()=>parseBundle({...bundle,floorHeight:3}));assert.throws(()=>parseBundle({...bundle,layout:[row,row]}));assert.throws(()=>parseBundle({...bundle,layout:[{...row,x:'12'}]}));assert.throws(()=>parseBundle({...bundle,layout:[{...row,topFloor:100}]}));
});
test('site roundtrip and independent building transforms',()=>{
 const s=validateSite({...emptySite(),buildings:[building,{...building,id:'B2',x:60}]});assert.deepEqual(validateSite(JSON.parse(JSON.stringify(s))),s);const n=patchBuilding(s,'B1',{x:45,rotation:-90});assert.equal(n.buildings[0].rotation,270);assert.deepEqual(n.buildings[0].lines,s.buildings[0].lines);assert.deepEqual(n.buildings[1],s.buildings[1]);assert.equal(s.buildings[0].x,20);
 const [x,z]=localToWorld(10,5,building);assert.ok(Math.abs(x-25)<1e-9);assert.ok(Math.abs(z-20)<1e-9);
});
test('invalid layouts rejected before state change; total unit cap enforced',()=>{
 const s={...emptySite(),buildings:[building]};assert.throws(()=>validateSite({...s,buildings:[building,building]}));assert.throws(()=>patchBuilding(s,'B1',{x:Infinity}));assert.throws(()=>validateSite({...s,overlay:{...s.overlay,opacity:1.1}}));assert.throws(()=>validateSite({...s,buildings:Array.from({length:64},(_,i)=>({...building,id:'B'+i}))}));
 assert.equal(validateSite(emptySite()).buildings.length,0);
});
