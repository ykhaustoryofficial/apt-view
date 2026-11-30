// Versioned interchange format. All distances are metres, Y is up.
export const FLOOR_HEIGHT=2.85;
export const LIMITS=Object.freeze({buildings:64,lines:128,units:3000,extent:1000});
const fail=m=>{throw new Error(m)};
const number=(v,min,max,label)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max)fail(label+' 범위를 확인해 주세요.');return v;};
const integer=(v,min,max,label)=>{number(v,min,max,label);if(!Number.isInteger(v))fail(label+'는 정수여야 합니다.');return v;};
const id=(v,label)=>{if(typeof v!=='string'||!/^[A-Za-z0-9_-]{1,64}$/.test(v))fail(label+' ID가 올바르지 않습니다.');return v;};
const title=v=>{if(typeof v!=='string'||!v.trim()||v.trim().length>40)fail('동 이름은 1~40자입니다.');return v.trim();};
const rotation=v=>((number(v,-3600,3600,'회전각')%360)+360)%360;
export function validateLines(rows){
 if(!Array.isArray(rows)||!rows.length||rows.length>LIMITS.lines)fail('라인은 1~128개여야 합니다.');
 const seen=new Set();let count=0;
 const result=rows.map(r=>{
  if(!r||typeof r!=='object')fail('라인 형식 오류');
  const key=id(r.id,'라인');if(seen.has(key))fail('중복 라인 ID');seen.add(key);
  if(!['A','B','C','D','E','F'].includes(r.type)||!['+X','-X','+Z','-Z'].includes(r.front)||typeof r.mirror!=='boolean')fail('주택형·방향·반전 정보를 확인해 주세요.');
  const startFloor=integer(r.startFloor,1,60,'시작층'),topFloor=integer(r.topFloor,startFloor,60,'최고층');
  count+=topFloor-startFloor+1;if(count>LIMITS.units)fail('세대모듈 한도를 초과했습니다.');
  return {id:key,type:r.type,front:r.front,mirror:r.mirror,startFloor,topFloor,x:number(r.x,-500,500,'라인 X'),z:number(r.z,-500,500,'라인 Z')};
 });
 return result;
}
export function parseBundle(raw){
 if(!raw||raw.format!=='HAUSTORY_BUILDING_LAYOUT'||raw.version!==1||raw.floorHeight!==FLOOR_HEIGHT)fail('기존 번들러의 v1 JSON 파일이 필요합니다.');
 // Centre on the line-anchor bounding rectangle, preserving all relative distances.
 const rows=validateLines(raw.layout),xs=rows.map(r=>r.x),zs=rows.map(r=>r.z);
 const cx=(Math.min(...xs)+Math.max(...xs))/2,cz=(Math.min(...zs)+Math.max(...zs))/2;
 return rows.map(r=>({...r,x:r.x-cx,z:r.z-cz}));
}
export function moduleCount(lines){return lines.reduce((n,r)=>n+r.topFloor-r.startFloor+1,0);}
export function emptySite(){return {format:'HAUSTORY_COMPLEX_LAYOUT',version:1,floorHeight:FLOOR_HEIGHT,site:{width:300,depth:300},overlay:{width:300,depth:300,x:0,z:0,rotation:0,opacity:.65},buildings:[]};}
export function validateSite(raw){
 if(!raw||raw.format!=='HAUSTORY_COMPLEX_LAYOUT'||raw.version!==1||raw.floorHeight!==FLOOR_HEIGHT)fail('단지 배치 v1 JSON 파일이 필요합니다.');
 const s=raw.site,o=raw.overlay;
 if(!s||!o||!Array.isArray(raw.buildings)||raw.buildings.length>LIMITS.buildings)fail('단지 형식 또는 동 개수 오류');
 const seen=new Set();let units=0;
 const buildings=raw.buildings.map(b=>{
  if(!b||typeof b!=='object')fail('동 형식 오류');
  const key=id(b.id,'동');if(seen.has(key))fail('중복 동 ID');seen.add(key);
  const lines=validateLines(b.lines);units+=moduleCount(lines);if(units>LIMITS.units)fail('단지 세대모듈 3,000개 한도 초과');
  return {id:key,name:title(b.name),x:number(b.x,-LIMITS.extent,LIMITS.extent,'동 X'),z:number(b.z,-LIMITS.extent,LIMITS.extent,'동 Z'),rotation:rotation(b.rotation),lines};
 });
 return {format:raw.format,version:1,floorHeight:FLOOR_HEIGHT,site:{width:number(s.width,10,2000,'부지 가로'),depth:number(s.depth,10,2000,'부지 세로')},overlay:{width:number(o.width,1,2000,'배치도 가로'),depth:number(o.depth,1,2000,'배치도 세로'),x:number(o.x,-1000,1000,'배치도 X'),z:number(o.z,-1000,1000,'배치도 Z'),rotation:rotation(o.rotation),opacity:number(o.opacity,0,1,'투명도')},buildings};
}
export function patchBuilding(site,key,patch){if(!site.buildings.some(b=>b.id===key))fail('동을 먼저 선택해 주세요.');return validateSite({...site,buildings:site.buildings.map(b=>b.id===key?{...b,...patch,id:key}:b)});}
export function localToWorld(x,z,b){const a=b.rotation*Math.PI/180,c=Math.cos(a),s=Math.sin(a);return [b.x+c*x+s*z,b.z-s*x+c*z];}
