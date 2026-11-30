import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {emptySite,validateSite,parseBundle,patchBuilding,moduleCount} from './builders/complex-layout.mjs';
import {createComplexRenderer} from './builders/complex-renderer.js';
const $=id=>document.getElementById(id),value=id=>$(id).valueAsNumber,storageKey='haustory.complex.layout.v1';
let site=emptySite(),selected=null,image=null,replaceId=null,busy=false;
const objects=new Map(),builder=createComplexRenderer(),scene=new THREE.Scene();scene.background=new THREE.Color(0xdfe8e5);
const renderer=new THREE.WebGLRenderer({antialias:!matchMedia('(pointer:coarse)').matches,powerPreference:'low-power'});renderer.setPixelRatio(Math.min(devicePixelRatio,matchMedia('(pointer:coarse)').matches?1:1.5));$('view').append(renderer.domElement);
const camera=new THREE.PerspectiveCamera(45,1,.2,6000),controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=false;controls.maxPolarAngle=Math.PI/2-.015;controls.maxDistance=3500;controls.minDistance=3;
scene.add(new THREE.HemisphereLight(0xffffff,0xa5b0a8,2.2));const sun=new THREE.DirectionalLight(0xffffff,2.2);sun.position.set(-100,150,80);scene.add(sun);
const plane=new THREE.PlaneGeometry(1,1),ground=new THREE.Mesh(plane,new THREE.MeshStandardMaterial({color:0xb9c7bd}));ground.rotation.x=-Math.PI/2;ground.position.y=-.04;scene.add(ground);
const overlay=new THREE.Mesh(plane,new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));overlay.rotation.order='YXZ';overlay.rotation.x=-Math.PI/2;overlay.visible=false;overlay.position.y=-.02;scene.add(overlay);
let grid=null,helper=null,raf=0;
function render(){if(!raf)raf=requestAnimationFrame(()=>{raf=0;renderer.render(scene,camera)});}
controls.addEventListener('change',render);
function resize(){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();render();}window.addEventListener('resize',resize);resize();
function notify(s,error=false){$('notice').textContent=s;$('notice').dataset.error=String(error);}
function run(fn){if(busy)return;busy=true;Promise.resolve().then(fn).catch(e=>notify(e.message||String(e),true)).finally(()=>busy=false);}
function persist(){try{localStorage.setItem(storageKey,JSON.stringify(site));}catch{notify('자동 저장 실패: JSON으로 저장해 주세요.',true);}}
function selection(){if(helper){helper.removeFromParent();helper.geometry.dispose();helper.material.dispose();helper=null;}if(objects.has(selected)){helper=new THREE.BoxHelper(objects.get(selected),0xe5a315);scene.add(helper);}render();}
function updateGround(){ground.scale.set(site.site.width,site.site.depth,1);if(grid){grid.removeFromParent();grid.geometry.dispose();grid.material.dispose();}const span=Math.max(site.site.width,site.site.depth);grid=new THREE.GridHelper(span,Math.min(100,Math.ceil(span/5)),0x8eaa9b,0xa7b8ad);grid.position.y=-.01;grid.visible=!image;scene.add(grid);const o=site.overlay;overlay.scale.set(o.width,o.depth,1);overlay.position.set(o.x,-.015,o.z);overlay.rotation.y=o.rotation*Math.PI/180;overlay.material.opacity=o.opacity;overlay.visible=!!image;render();}
function inputValues(){for(const k of ['width','depth'])$('site-'+k).value=site.site[k];for(const k of ['width','depth','x','z','rotation','opacity'])$('overlay-'+k).value=site.overlay[k];}
function refresh(){const list=$('buildings');list.replaceChildren();$('stats').textContent=site.buildings.length+'개 동 · '+site.buildings.reduce((n,b)=>n+moduleCount(b.lines),0)+'세대모듈 · 층고 2.85m';
 for(const b of site.buildings){const el=document.createElement('button');el.type='button';el.setAttribute('aria-current',String(b.id===selected));const name=document.createElement('strong');name.textContent=b.name;const desc=document.createElement('small');desc.textContent=b.lines.length+'라인 · '+moduleCount(b.lines)+'모듈 · X '+b.x+' / Z '+b.z+' · '+b.rotation+'°';el.append(name,desc);el.onclick=()=>select(b.id);list.append(el);}
 const b=site.buildings.find(b=>b.id===selected);$('building-form').hidden=!b;if(b){for(const k of ['name','x','z','rotation'])$(k).value=b[k];$('detail').textContent='최고 '+Math.max(...b.lines.map(r=>r.topFloor))+'층 · 원본 라인 간격과 주택형 유지';}selection();}
function select(id){selected=id;refresh();}
function commit(raw){const next=validateSite(raw),newObjects=new Map();
 try{for(const b of next.buildings){const before=site.buildings.find(x=>x.id===b.id);if(!objects.has(b.id)||JSON.stringify(before?.lines)!==JSON.stringify(b.lines))newObjects.set(b.id,builder.build(b));}}
 catch(e){for(const g of newObjects.values())builder.release(g);throw e;}
 for(const [id,g] of objects)if(!next.buildings.some(b=>b.id===id)||newObjects.has(id)){builder.release(g);objects.delete(id);}
 for(const [id,g] of newObjects){objects.set(id,g);scene.add(g);}
 site=next;for(const b of site.buildings)builder.transform(objects.get(b.id),b);if(!objects.has(selected))selected=null;
 updateGround();inputValues();refresh();persist();}
function patch(p){commit(patchBuilding(site,selected,p));}
function fit(top=false){const box=new THREE.Box3().setFromObject(ground);for(const g of objects.values())box.union(new THREE.Box3().setFromObject(g));const center=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3());const distance=Math.max(size.x,size.y,size.z,10)*1.4/Math.min(1,camera.aspect);controls.target.copy(center);camera.position.copy(center).add(top?new THREE.Vector3(0,distance,.001):new THREE.Vector3(distance*.65,distance*.62,distance*.8));controls.update();render();}
function newId(){return 'B'+crypto.randomUUID().replaceAll('-','');}
function add(lines,name){const b={id:newId(),name:name.slice(0,40)||'새 동',x:0,z:0,rotation:0,lines};commit({...site,buildings:[...site.buildings,b]});select(b.id);notify('동 추가 완료. 좌표를 조정해 주세요.');}
async function readJSON(file){if(!file||file.size>2*1024*1024)throw Error('JSON 파일은 2MB 이하여야 합니다.');return JSON.parse(await file.text());}
$('add').onclick=()=>{replaceId=null;$('bundle-file').click();};$('replace').onclick=()=>{replaceId=selected;$('bundle-file').click();};
$('bundle-file').onchange=e=>{const file=e.target.files[0],target=replaceId;e.target.value='';if(!file)return;run(async()=>{const lines=parseBundle(await readJSON(file));if(target){if(!confirm('선택 동의 라인만 교체할까요?'))return;commit(patchBuilding(site,target,{lines}));select(target);}else add(lines,file.name.replace(/\.json$/i,''));});};
$('demo').onclick=()=>run(()=>add([{id:'L01',type:'A',front:'+Z',mirror:false,startFloor:1,topFloor:8,x:0,z:0}],'연습용 동 (실제 배치 아님)'));
$('building-form').onsubmit=e=>{e.preventDefault();run(()=>patch({name:$('name').value,x:value('x'),z:value('z'),rotation:value('rotation')}));};
document.querySelectorAll('[data-dx]').forEach(b=>b.onclick=()=>run(()=>{const s=site.buildings.find(x=>x.id===selected);if(s)patch({x:s.x+Number(b.dataset.dx),z:s.z+Number(b.dataset.dz)});}));
$('rotate').onclick=()=>run(()=>{const b=site.buildings.find(x=>x.id===selected);if(b)patch({rotation:b.rotation+90});});
$('duplicate').onclick=()=>run(()=>{const b=site.buildings.find(x=>x.id===selected);if(!b)return;const n={...b,id:newId(),name:(b.name+' 복제').slice(0,40),x:Math.min(1000,b.x+25)};commit({...site,buildings:[...site.buildings,n]});select(n.id);});
$('remove').onclick=()=>run(()=>{if(selected&&confirm('선택한 동을 삭제할까요?'))commit({...site,buildings:site.buildings.filter(b=>b.id!==selected)});});
$('site-form').onsubmit=e=>{e.preventDefault();run(()=>commit({...site,site:{width:value('site-width'),depth:value('site-depth')}}));};
$('overlay-form').onsubmit=e=>{e.preventDefault();run(()=>commit({...site,overlay:Object.fromEntries(['width','depth','x','z','rotation','opacity'].map(k=>[k,value('overlay-'+k)]))}));};
function removeImage(){image?.dispose();image=null;overlay.material.map=null;overlay.material.needsUpdate=true;updateGround();}
$('image-add').onclick=()=>$('image-file').click();$('image-remove').onclick=()=>run(removeImage);
$('image-file').onchange=e=>{const f=e.target.files[0];e.target.value='';if(!f)return;run(async()=>{if(f.size>15*1024*1024||!['image/png','image/jpeg','image/webp'].includes(f.type))throw Error('PNG/JPEG/WebP 15MB 이하만 지원합니다.');const url=URL.createObjectURL(f);try{const img=new Image();img.src=url;await img.decode();if(img.width>8192||img.height>8192)throw Error('이미지 최대 크기는 8192px입니다.');const c=document.createElement('canvas'),ratio=Math.min(1,2048/Math.max(img.width,img.height));c.width=Math.max(1,Math.round(img.width*ratio));c.height=Math.max(1,Math.round(img.height*ratio));c.getContext('2d').drawImage(img,0,0,c.width,c.height);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;image?.dispose();image=t;overlay.material.map=t;overlay.material.needsUpdate=true;updateGround();notify('배치도 적용 완료. 실제 길이를 기준으로 축척을 맞춰 주세요.');}finally{URL.revokeObjectURL(url);}});};
$('save').onclick=()=>run(()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(site,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='haustory-complex-v1.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
$('load').onclick=()=>$('site-file').click();$('site-file').onchange=e=>{const file=e.target.files[0];e.target.value='';if(file)run(async()=>{const next=validateSite(await readJSON(file));if(confirm('현재 단지 배치를 교체할까요?')){commit(next);fit();notify('단지 JSON 불러오기 완료');}});};
$('clear').onclick=()=>run(()=>{if(confirm('단지 배치를 초기화할까요?')){commit(emptySite());removeImage();fit();}});
$('fit').onclick=()=>fit();$('top').onclick=()=>fit(true);$('toggle').onclick=()=>{const p=$('panel');p.hidden=!p.hidden;$('toggle').setAttribute('aria-expanded',String(!p.hidden));};
const ray=new THREE.Raycaster(),hit=new THREE.Vector3(),pointer=new THREE.Vector2();let down=null;
renderer.domElement.addEventListener('pointerdown',e=>{down=down?null:{id:e.pointerId,x:e.clientX,y:e.clientY};});renderer.domElement.addEventListener('pointercancel',()=>down=null);
renderer.domElement.addEventListener('pointerup',e=>{const p=down;down=null;if(!p||p.id!==e.pointerId||Math.hypot(e.clientX-p.x,e.clientY-p.y)>6||e.button!==0)return;pointer.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);ray.setFromCamera(pointer,camera);let best=null,d=Infinity;for(const [id,g] of objects){if(ray.ray.intersectBox(new THREE.Box3().setFromObject(g),hit)){const dist=ray.ray.origin.distanceTo(hit);if(dist<d){d=dist;best=id;}}}if(best)select(best);});
try{const saved=localStorage.getItem(storageKey);commit(saved?validateSite(JSON.parse(saved)):emptySite());}catch(e){notify('이전 배치 불러오기 실패: '+e.message,true);inputValues();refresh();updateGround();}fit();
