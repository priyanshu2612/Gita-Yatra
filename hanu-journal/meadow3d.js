/* Hanu Journal: free-orbit 3D meadow built from the painted art.
   A painted sky panorama wraps the scene, the ground is painted grass, and the painted
   tree, flowers, rocks, birds and Hanu stand in 3D as cut-outs that always face you.
   Meadow3D.mount(el,{key,count,days:[{k,d,n}],month,hanu,noteSrc,img,onDay}) */
(function(){
'use strict';
const T=window.THREE;if(T.ColorManagement)T.ColorManagement.legacyMode=false;
const TAU=Math.PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
function rng(seed){let s=seed>>>0||1;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296}}
let R=null;
const texCache={};
function tex(url,fn){if(texCache[url])return texCache[url];const t=new T.TextureLoader().load(url,fn);t.encoding=T.sRGBEncoding;t.anisotropy=4;texCache[url]=t;return t}
const imgCache={};
function loadImg(src){return imgCache[src]||(imgCache[src]=new Promise(res=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>res(null);i.src=src}))}
/* where notes hang on each tree painting (fractions of width/height from top-left), and its aspect */
const TREES={1:{img:'mw_tree_1',ar:640/844,hang:[.2,.14,.8,.44],nest:[.78,.2]},2:{img:'mw_tree_2',ar:640/742,hang:[.17,.14,.83,.42],nest:[.8,.2]},3:{img:'mw_tree_3',ar:640/849,hang:[.13,.15,.87,.48],nest:[.82,.22]}};
const ASP={mw_fl_1:260/814,mw_fl_2:260/673,mw_rock_1:260/199,mw_rock_2:260/205,mw_rock_3:260/188,mw_rock_4:260/197,mw_tree_1:640/844,mw_tree_2:640/742,mw_tree_3:640/849};

function blobTex(){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');
  const gr=g.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(40,60,20,.42)');gr.addColorStop(1,'rgba(40,60,20,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);return new T.CanvasTexture(c)}
async function noteTex(noteSrc,day,n){
  const im=await loadImg(noteSrc);const c=document.createElement('canvas');c.width=128;c.height=150;const g=c.getContext('2d');const k=Math.min(n,3);
  for(let j=0;j<k;j++){g.save();g.translate(64+(j-(k-1)/2)*12,70+j*6);g.rotate((j-(k-1)/2)*.28);if(im)g.drawImage(im,-48,-58,96,116);else{g.fillStyle='#F6D776';g.fillRect(-44,-54,88,108)}g.restore()}
  g.fillStyle='#6b5420';g.font='800 40px "Plus Jakarta Sans",system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(String(day),64+(k-1)*6,82+(k-1)*5);
  const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;return t}

/* an upright painted cut-out whose base sits at its origin */
function cut(S,url,h,ar,o={}){
  const g=new T.PlaneGeometry(h*ar,h);g.translate(0,h/2,0);
  const m=new T.MeshBasicMaterial({map:tex(url),alphaTest:.45,side:T.DoubleSide,color:o.tint||0xffffff,fog:o.fog!==false});
  const mesh=new T.Mesh(g,m);mesh.rotation.order='YXZ';S.disp.push(g,m);return mesh}
function shadow(S,x,z,w,d){const m=new T.Mesh(S.shG,S.shM);m.rotation.x=-Math.PI/2;m.scale.set(w,d,1);m.position.set(x,.02,z);S.scene.add(m);return m}

function makeButterfly(color){const g=new T.Group();const m=new T.MeshBasicMaterial({color,side:T.DoubleSide});
  const wg=new T.CircleGeometry(.1,10);wg.translate(.09,0,0);const lw=new T.Group(),rw=new T.Group();const L=new T.Mesh(wg,m),Rw=new T.Mesh(wg,m);Rw.rotation.y=Math.PI;lw.add(L);rw.add(Rw);g.add(lw,rw);g.userData.w=[lw,rw];return g}

function build(o){
  const I=o.img,c=o.count,h=clamp(c/20,0,1),st=c<4?1:c<12?2:3,dry=st===1,r=rng(23);
  const S={o,h,st,disp:[],bills:[],sway:[],tags:[],hits:[],birds:[],flies:[],parts:[]};
  const scene=new T.Scene();S.scene=scene;
  const skyTop=dry?0xD0D7D9:0x96CFEA,haze=dry?0xBDB59C:0xB9CC86;
  scene.background=new T.Color(skyTop);scene.fog=new T.Fog(haze,16,40);
  // painted sky + mountains panorama on a cylinder (never fogged)
  const st2=tex(I(dry?'mw_sky_dry':'mw_sky_lush'));st2.wrapS=T.RepeatWrapping;st2.repeat.x=2;
  const RAD=34,CH=2*Math.PI*RAD/2/(2048/553);
  const cyl=new T.Mesh(new T.CylinderGeometry(RAD,RAD,CH,64,1,true),new T.MeshBasicMaterial({map:st2,side:T.BackSide,fog:false}));
  cyl.position.y=CH/2-2.2;scene.add(cyl);S.disp.push(cyl.geometry,cyl.material);
  // painted grass ground, mirrored tiles
  const gt=tex(I(dry?'mw_ground_dry':'mw_ground_lush'));gt.wrapS=gt.wrapT=T.MirroredRepeatWrapping;gt.repeat.set(11,11*330/200);
  const ground=new T.Mesh(new T.CircleGeometry(RAD+1,64),new T.MeshBasicMaterial({map:gt}));ground.rotation.x=-Math.PI/2;scene.add(ground);S.disp.push(ground.geometry,ground.material);
  // soft light and shade patches over the grass so the tiling doesn't show
  {const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');const pr=rng(9);
    for(let i=0;i<90;i++){const x=pr()*512,y=pr()*512,rad=20+pr()*70;const gr=g.createRadialGradient(x,y,0,x,y,rad);const lt=pr()<.5;
      gr.addColorStop(0,lt?'rgba(255,255,200,.22)':'rgba(40,70,20,.22)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(x-rad,y-rad,rad*2,rad*2)}
    const pt=new T.CanvasTexture(c);pt.wrapS=pt.wrapT=T.RepeatWrapping;pt.repeat.set(3,3);
    const pm=new T.MeshBasicMaterial({map:pt,transparent:true,depthWrite:false});const pl=new T.Mesh(new T.CircleGeometry(RAD,48),pm);pl.rotation.x=-Math.PI/2;pl.position.y=.01;scene.add(pl);S.disp.push(pt,pm,pl.geometry)}
  S.shG=new T.PlaneGeometry(1,1);const bt=blobTex();S.shM=new T.MeshBasicMaterial({map:bt,transparent:true,depthWrite:false});S.disp.push(S.shG,S.shM,bt);
  // stepping-stone path to the tree
  const stoneM=new T.MeshBasicMaterial({map:tex(I('mw_stone')),color:dry?0xE8E2D2:0xffffff});
  const sideM=new T.MeshBasicMaterial({color:dry?0x9C978A:0x9A9A9E});
  for(let i=0;i<7;i++){const s=new T.Mesh(new T.CylinderGeometry(.5,.55,.12,24),[sideM,stoneM,sideM]);s.scale.z=.7;s.position.set(Math.sin(i*.8)*.6+.3,.05,2.1+i*1.25);s.rotation.y=Math.sin(i)*.4;scene.add(s);S.disp.push(s.geometry)}
  S.disp.push(stoneM,sideM);
  const face=(m,x,z,sway)=>{m.position.set(x,0,z);scene.add(m);S.bills.push(m);if(sway)S.sway.push([m,r()*6,sway])};
  // distant painted trees ringing the meadow
  for(let i=0;i<16;i++){const a=i/16*TAU+r()*.3,d=13+r()*9,k=dry?(i%2?1:2):(i%3?3:2);const hh=4+r()*3;
    const m=cut(S,I('mw_tree_'+k),hh,ASP['mw_tree_'+k],{tint:dry?0xE6DCC0:0xffffff});face(m,Math.cos(a)*d,Math.sin(a)*d,.012);shadow(S,m.position.x,m.position.z,hh*.7,hh*.35)}
  // rocks
  for(let i=0;i<9;i++){const a=r()*TAU,d=3+r()*8,k=1+i%4,hh=.55+r()*.6;const m=cut(S,I('mw_rock_'+k),hh,ASP['mw_rock_'+k],{tint:dry?0xD9CFAE:0xffffff});face(m,Math.cos(a)*d,Math.sin(a)*d);shadow(S,m.position.x,m.position.z,hh*1.4,hh*.6)}
  // flowers grow with notes, in clumps
  const nf=dry?0:Math.round(lerp(6,70,h));
  for(let i=0;i<nf;i++){const cl=Math.floor(r()*12),cr=rng(cl*31+5);const a=cr()*TAU,d=2+cr()*8;const k=1+(cl%2);const hh=(.7+r()*.6)*lerp(.8,1.2,h);
    const m=cut(S,I('mw_fl_'+k),hh,ASP['mw_fl_'+k]);face(m,Math.cos(a)*d+(r()-.5)*1.3,Math.sin(a)*d+(r()-.5)*1.3,.06)}
  /* the journal tree with its notes; the group turns to face the camera */
  const TR=TREES[st],TH=st===1?6:st===2?6.2:6.8,TW=TH*TR.ar;
  const tree=new T.Group();scene.add(tree);S.tree=tree;S.bills.push(tree);
  const tm=cut(S,I(TR.img),TH,TR.ar);tree.add(tm);S.treeMesh=tm;S.hits.push(tm);tm.userData.tree=1;
  shadow(S,0,0,TW*.9,TW*.5);
  const [hx0,hy0,hx1,hy1]=TR.hang;const N=o.days.length;const tagR=rng(41);
  const strM=new T.LineBasicMaterial({color:0x6b4f3a});S.disp.push(strM);
  o.days.forEach((d,i)=>{const a=i*2.399,rr=Math.sqrt((i+.5)/Math.max(N,6));
    const fx=.5+Math.cos(a)*rr*(hx1-hx0)/2,fy=(hy0+hy1)/2+Math.sin(a)*rr*(hy1-hy0)/2;
    const piv=new T.Group();piv.position.set((fx-.5)*TW,TH*(1-fy),.06+tagR()*.04);tree.add(piv);
    const len=.18+tagR()*.15;const lg=new T.BufferGeometry().setFromPoints([new T.Vector3(0,0,0),new T.Vector3(0,-len,0)]);piv.add(new T.Line(lg,strM));S.disp.push(lg);
    const pm=new T.MeshBasicMaterial({transparent:true,alphaTest:.3,side:T.DoubleSide});const pg=new T.PlaneGeometry(.68,.8);pg.translate(0,-.4,0);
    const p=new T.Mesh(pg,pm);p.position.y=-len;p.userData.k=d.k;piv.add(p);S.hits.push(p);S.disp.push(pm,pg);piv.userData.ph=tagR()*6;S.tags.push(piv);
    noteTex(o.noteSrc,d.d,d.n).then(t=>{pm.map=t;pm.needsUpdate=true;S.disp.push(t)})});
  // nest
  const nest=new T.Group();nest.position.set((TR.nest[0]-.5)*TW,TH*(1-TR.nest[1]),.12);
  const nm=new T.MeshBasicMaterial({color:0x8C6440});const nm2=new T.MeshBasicMaterial({color:0x5a3d22});
  const ng=new T.CylinderGeometry(.3,.2,.2,16,1,true),ng2=new T.CircleGeometry(.28,16);
  const n1=new T.Mesh(ng,nm),n2=new T.Mesh(ng2,nm2);n2.rotation.x=-Math.PI/2;n2.position.y=.08;nest.add(n1,n2);tree.add(nest);S.disp.push(nm,nm2,ng,ng2);
  if(st===3){const em=new T.MeshBasicMaterial({color:0xBFE3F2});const eg=new T.SphereGeometry(.08,10,8);[[-.08,0],[.09,.04]].forEach(([a,b])=>{const e=new T.Mesh(eg,em);e.scale.y=1.25;e.position.set(a,.12,b);nest.add(e)});S.disp.push(em,eg)}
  S.nest=nest;
  // perches (tree-local): nest, crown top, crown sides
  S.perch=[new T.Vector3(nest.position.x,nest.position.y+.32,nest.position.z),new T.Vector3(-TW*.18,TH*.97,.1),new T.Vector3(TW*.1,TH*.99,.1),new T.Vector3(-TW*.38,TH*.8,.12)];
  /* Hanu beside the path */
  if(o.hanu){const hm=new T.MeshBasicMaterial({alphaTest:.4,side:T.DoubleSide});S.disp.push(hm);
    loadImg(o.hanu).then(im=>{if(!im)return;const t=new T.Texture(im);t.encoding=T.sRGBEncoding;t.needsUpdate=true;hm.map=t;hm.needsUpdate=true;S.disp.push(t);
      const H=1.45,g=new T.PlaneGeometry(H*im.width/im.height,H);g.translate(0,H/2,0);S.hanu.geometry.dispose();S.hanu.geometry=g;S.disp.push(g)});
    const hu=new T.Mesh(new T.PlaneGeometry(.01,.01),hm);hu.rotation.order='YXZ';hu.userData.hanu=1;face(hu,2.3,2.2);S.hanu=hu;S.hits.push(hu);shadow(S,2.3,2.2,1.1,.5)}
  /* birds: on a thirsty tree they land and fly off; on a happy one they stay */
  const nb=st===1?1:st===2?2:4,stay=st===1?0:st===2?1:4;
  const sitT=tex(I('mw_bird_sit')),flyT=tex(I('mw_bird_fly'));S.sitT=sitT;S.flyT=flyT;
  for(let i=0;i<nb;i++){const m=new T.SpriteMaterial({map:flyT});const sp=new T.Sprite(m);sp.scale.set(.5,.5,1);sp.visible=false;scene.add(sp);S.disp.push(m);sp.userData.bird=1;S.hits.push(sp);
    S.birds.push({sp,stay:i<stay,perch:S.perch[i%S.perch.length],state:'away',t:-(i*2+.6),from:new T.Vector3(),to:new T.Vector3(),ctl:new T.Vector3(),dur:1,toPerch:true})}
  // butterflies on a happy meadow
  const nfly=st===3?Math.round(lerp(3,8,h)):st===2?2:0;const fc=[0xF7E04A,0xF49AC1,0x8EC5FF,0xffffff,0xF6A33B];
  for(let i=0;i<nfly;i++){const g=makeButterfly(fc[i%fc.length]);scene.add(g);S.flies.push({g,ph:i*1.7,cx:(r()-.5)*8,cz:(r()-.5)*8,rad:1+r()*2})}
  // falling dry leaves or drifting petals
  const pc=dry?0xC2A15A:0xF8B8D4,np=dry?8:st===3?12:4;const pm=new T.MeshBasicMaterial({color:pc,side:T.DoubleSide});const pg=new T.PlaneGeometry(.13,.09);S.disp.push(pm,pg);
  for(let i=0;i<np;i++){const m=new T.Mesh(pg,pm);scene.add(m);S.parts.push({m,t:r()*8,x:(r()-.5)*TW*.8,z:(r()-.5)*1.5,sp:.12+r()*.1,top:TH*.85})}
  return S;
}

/* birds */
function bez(o,a,c,b,t){const u=1-t;return o.set(u*u*a.x+2*u*t*c.x+t*t*b.x,u*u*a.y+2*u*t*c.y+t*t*b.y,u*u*a.z+2*u*t*c.z+t*t*b.z)}
const v1=new T.Vector3(),v2=new T.Vector3(),camR=new T.Vector3();
function birdStep(S,b,dt,now,cam){
  b.t+=dt;const sp=b.sp;const perchW=S.tree.localToWorld(v2.copy(b.perch)).clone();
  const fly=(from,to,dur,next)=>{b.from.copy(from);b.to.copy(to);b.ctl.copy(from).lerp(to,.5);b.ctl.y=Math.max(from.y,to.y)+2;b.dur=dur;b.t=0;b.state=next;sp.material.map=S.flyT};
  if(b.state==='away'){sp.visible=false;if(b.t>0){const a=Math.random()*TAU;v1.set(Math.cos(a)*24,9+Math.random()*3,Math.sin(a)*24);sp.visible=true;fly(v1,perchW,4,'in')}return}
  if(b.state==='in'||b.state==='out'||b.state==='loop'){const p=clamp(b.t/b.dur,0,1),e=p<.5?2*p*p:1-Math.pow(-2*p+2,2)/2;
    if(b.state==='in')b.to.copy(perchW);
    bez(sp.position,b.from,b.ctl,b.to,e);bez(v1,b.from,b.ctl,b.to,Math.min(1,e+.02)).sub(sp.position);
    camR.setFromMatrixColumn(cam.matrixWorld,0);const dir=v1.dot(camR)>=0?1:-1;sp.scale.set(.5*dir,.5*(1+Math.sin(now*20)*.06),1);
    if(p>=1){if(b.state==='out'){b.state='away';b.t=-(2.5+Math.random()*3)}else{b.state='sit';b.t=0;b.sit=b.stay?5+Math.random()*8:2.5+Math.random()*1.5;sp.material.map=S.sitT}}return}
  if(b.state==='sit'){sp.position.copy(perchW);const hp=(now*1.2+b.perch.x)%3;if(hp<.25)sp.position.y+=Math.sin(hp/.25*Math.PI)*.12;
    if(b.t>b.sit){if(b.stay){const a=Math.random()*TAU;v1.set(Math.cos(a)*4,perchW.y+1.5,Math.sin(a)*4);fly(perchW,v1,2.2,'loop');b.back=true}
      else{const a=Math.random()*TAU;v1.set(Math.cos(a)*26,10,Math.sin(a)*26);fly(perchW,v1,4,'out')}}}
}

function ensure(){
  if(R)return R;const canvas=document.createElement('canvas');canvas.className='t3dc';
  let renderer;try{renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})}catch(e){return null}
  renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));renderer.outputEncoding=T.sRGBEncoding;
  const cam=new T.PerspectiveCamera(50,1,.1,120);
  R={canvas,renderer,cam,S:null,key:null,raf:0,last:0,orb:{th:0,ph:1.22,r:10.5,tTh:0,tPh:1.22,tR:10.5,idle:0},ptr:new Map(),moved:0,pinch:0};
  const c=canvas,o=R.orb;c.style.touchAction='none';
  c.addEventListener('pointerdown',e=>{c.setPointerCapture(e.pointerId);R.ptr.set(e.pointerId,{x:e.clientX,y:e.clientY});R.moved=0;R.tapOK=0;o.idle=0;if(R.ptr.size===2){const [a,b]=[...R.ptr.values()];R.pinch=Math.hypot(a.x-b.x,a.y-b.y)}});
  c.addEventListener('pointermove',e=>{const p=R.ptr.get(e.pointerId);if(!p){if(e.pointerType==='mouse'){const h=pick(e);c.style.cursor=h?'pointer':'grab'}return}
    const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;R.moved+=Math.abs(dx)+Math.abs(dy);o.idle=0;
    if(R.ptr.size===1){o.tTh-=dx*.008;o.tPh=clamp(o.tPh-dy*.005,.62,1.48)}
    else if(R.ptr.size===2){const [a,b]=[...R.ptr.values()];const d=Math.hypot(a.x-b.x,a.y-b.y);if(R.pinch)o.tR=clamp(o.tR*R.pinch/d,5.5,15);R.pinch=d}});
  const up=e=>{const had=R.ptr.has(e.pointerId);R.ptr.delete(e.pointerId);if(R.ptr.size<2)R.pinch=0;if(had&&R.moved<8&&R.ptr.size===0)R.tapOK=1};
  // open the note on the click that follows the tap, not on pointerup: a sheet opened on pointerup
  // catches that click on its backdrop and closes at once
  c.addEventListener('click',e=>{if(R.tapOK){R.tapOK=0;tap(e)}});
  c.addEventListener('pointerup',up);c.addEventListener('pointercancel',e=>{R.ptr.delete(e.pointerId);R.pinch=0});
  c.addEventListener('wheel',e=>{e.preventDefault();o.idle=0;o.tR=clamp(o.tR*Math.exp(e.deltaY*.0012),5.5,15)},{passive:false});
  return R;
}
const ray=new T.Raycaster(),ndc=new T.Vector2();
function pick(e){if(!R.S)return null;const rc=R.canvas.getBoundingClientRect();ndc.set((e.clientX-rc.left)/rc.width*2-1,-(e.clientY-rc.top)/rc.height*2+1);ray.setFromCamera(ndc,R.cam);
  const hs=ray.intersectObjects(R.S.hits,false);for(const h of hs){const u=h.object.userData;if(u.k||u.hanu||u.bird)return h.object;if(u.tree){// only count the painted part of the tree
      return h.object}}return null}
function tap(e){const S=R.S;if(!S)return;const h=pick(e);if(!h)return;const u=h.userData;
  if(u.k){h.scale.setScalar(1.25);setTimeout(()=>h.scale.setScalar(1),180);S.o.onDay&&S.o.onDay(u.k)}
  else if(u.hanu)S.jump=1;else if(u.tree)S.shake=1;else if(u.bird){const b=S.birds.find(b=>b.sp===h);if(b&&b.state==='sit')b.t=b.sit+1}}

function dispose(S){if(!S)return;S.disp.forEach(x=>x&&x.dispose&&x.dispose())}
function frame(ts){
  if(!R)return;if(!R.canvas.isConnected||document.hidden){R.raf=0;return}R.raf=requestAnimationFrame(frame);
  const open=!!document.querySelector('#layer>:not(.toast),#gold,#game,#fconf'); // hide under any sheet or pop-up (toasts excepted) so iOS taps reach it
  R.canvas.style.visibility=open?'hidden':'';if(open)return;
  if(!R.visible||!R.S)return;
  const dt=Math.min(.05,R.last?(ts-R.last)/1000:.016);R.last=ts;const now=ts/1000,S=R.S,o=R.orb,cam=R.cam;
  o.idle+=dt;if(o.idle>4&&R.ptr.size===0)o.tTh+=dt*.08;
  o.th+=(o.tTh-o.th)*Math.min(1,dt*7);o.ph+=(o.tPh-o.ph)*Math.min(1,dt*7);o.r+=(o.tR-o.r)*Math.min(1,dt*6);
  const ty=2.6;cam.position.set(o.r*Math.sin(o.ph)*Math.sin(o.th),ty+o.r*Math.cos(o.ph),o.r*Math.sin(o.ph)*Math.cos(o.th));if(cam.position.y<.5)cam.position.y=.5;cam.lookAt(0,ty,0);cam.updateMatrixWorld();
  // every cut-out turns to face the camera (around its upright axis)
  S.bills.forEach(m=>{m.rotation.y=Math.atan2(cam.position.x-m.position.x,cam.position.z-m.position.z)});
  S.sway.forEach(([m,ph,a])=>{m.rotation.z=Math.sin(now*1.5+ph)*a});
  S.shake=(S.shake||0)*Math.pow(.03,dt);S.treeMesh.rotation.z=Math.sin(now*.8)*.01+Math.sin(now*16)*.03*S.shake;
  S.tags.forEach(p=>{p.rotation.z=Math.sin(now*1.6+p.userData.ph)*.18});
  if(S.hanu){S.jump=(S.jump||0)>0?S.jump-dt*1.6:0;S.hanu.position.y=Math.abs(Math.sin(now*1.8))*.05+(S.jump>0?Math.sin((1-S.jump)*Math.PI)*.8:0)}
  S.birds.forEach(b=>birdStep(S,b,dt,now,cam));
  S.flies.forEach(f=>{const t=now*.45+f.ph;f.g.position.set(f.cx+Math.cos(t)*f.rad,.8+Math.sin(t*2.3)*.4,f.cz+Math.sin(t*1.3)*f.rad);f.g.rotation.y=-t+Math.PI/2;const w=Math.sin(now*18+f.ph)*1.1;f.g.userData.w[0].rotation.z=w;f.g.userData.w[1].rotation.z=-w});
  S.parts.forEach(p=>{p.t+=dt*p.sp;const y=p.top-(p.t%1)*p.top;v1.set(p.x+Math.sin(p.t*6)*.4,y,p.z+Math.cos(p.t*5)*.3);p.m.position.copy(S.tree.localToWorld(v1));p.m.rotation.set(p.t*7,p.t*5,p.t*3)});
  R.renderer.render(S.scene,cam);
}
function resize(){if(!R||!R.canvas.parentNode)return;const el=R.canvas.parentNode,w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;R.renderer.setSize(w,h,false);R.cam.aspect=w/h;R.cam.updateProjectionMatrix()}
window.Meadow3D={
  mount(el,o){const r=ensure();if(!r)return false;
    if(r.key!==o.key){dispose(r.S);r.S=build(o);r.key=o.key}else r.S.o=o;
    el.appendChild(r.canvas);if(!r.ro)r.ro=new ResizeObserver(resize);r.ro.disconnect();r.ro.observe(el);resize();
    if(r.io)r.io.disconnect();r.visible=true;if('IntersectionObserver' in window){r.io=new IntersectionObserver(es=>{r.visible=es[0].isIntersecting});r.io.observe(el)}
    if(!r.raf){r.last=0;r.raf=requestAnimationFrame(frame)}return true}
};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&R&&R.canvas.isConnected&&!R.raf){R.last=0;R.raf=requestAnimationFrame(frame)}});
})();
