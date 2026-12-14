/* Hanu Journal: 3D meadow around the month's journal tree (three.js r149, loaded lazily).
   Tree3D.mount(el, opts)  opts = {key, count, days:[{k,d,n}], month, hanu, onDay(k)}
   The scene's health h (0..1) comes from the month's note count. */
(function(){
'use strict';
const T=window.THREE;
if(T.ColorManagement)T.ColorManagement.legacyMode=false; // hex colours are sRGB
const TAU=Math.PI*2;
let R=null; // persistent renderer state

function rng(seed){let s=seed>>>0||1;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296}}
const lerp=(a,b,t)=>a+(b-a)*t;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const col=(a,b,t)=>new T.Color(a).lerp(new T.Color(b),clamp(t,0,1));

/* sway shader: bends geometry by its local height (position.y * amp) after the instance matrix */
function swayMat(mat,amp,U){
  mat.onBeforeCompile=sh=>{
    sh.uniforms.uTime=U.time;sh.uniforms.uWind=U.wind;
    sh.vertexShader='uniform float uTime;uniform float uWind;\n'+sh.vertexShader.replace('#include <project_vertex>',`
      vec4 mvPosition=vec4(transformed,1.0);
      #ifdef USE_INSTANCING
        mvPosition=instanceMatrix*mvPosition;
      #endif
      vec4 wp=modelMatrix*mvPosition;
      float k=max(position.y,0.0)*${amp.toFixed(3)}*uWind;
      float ph=uTime*1.7+wp.x*0.55+wp.z*0.4;
      mvPosition.x+=(sin(ph)+0.35*sin(ph*2.3+1.0))*k;
      mvPosition.z+=cos(uTime*1.25+wp.x*0.7)*0.5*k;
      mvPosition=modelViewMatrix*mvPosition;
      gl_Position=projectionMatrix*mvPosition;`);
  };
  return mat;
}

function skyTex(top,mid,bot){
  const c=document.createElement('canvas');c.width=4;c.height=256;const g=c.getContext('2d');
  const gr=g.createLinearGradient(0,0,0,256);gr.addColorStop(0,top);gr.addColorStop(.55,mid);gr.addColorStop(1,bot);
  g.fillStyle=gr;g.fillRect(0,0,4,256);const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;return t;
}
function blobTex(){
  const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');
  const gr=g.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(30,50,20,.38)');gr.addColorStop(1,'rgba(30,50,20,0)');
  g.fillStyle=gr;g.fillRect(0,0,64,64);return new T.CanvasTexture(c);
}

/* note tag texture: folded note image(s) + the day number */
const imgCache={};
function loadImg(src){return imgCache[src]||(imgCache[src]=new Promise(res=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>res(null);i.src=src}))}
async function noteTex(noteSrc,day,n){
  const im=await loadImg(noteSrc);const c=document.createElement('canvas');c.width=128;c.height=150;const g=c.getContext('2d');
  const k=Math.min(n,3);
  for(let j=0;j<k;j++){g.save();g.translate(64+(j-(k-1)/2)*12,70+j*6);g.rotate((j-(k-1)/2)*.28);
    if(im)g.drawImage(im,-48,-58,96,116);else{g.fillStyle='#F6D776';g.fillRect(-44,-54,88,108)}g.restore()}
  g.fillStyle='#6b5420';g.font='800 40px "Plus Jakarta Sans",system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';
  g.fillText(String(day),64+(k-1)*6,82+(k-1)*5);
  const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;t.anisotropy=2;return t;
}

function makeBird(color){
  const g=new T.Group();
  const lam=c=>new T.MeshLambertMaterial({color:c});
  const body=new T.Mesh(new T.IcosahedronGeometry(.16,1),lam(color));body.scale.set(1,.9,1.35);g.add(body);
  const belly=new T.Mesh(new T.IcosahedronGeometry(.12,1),lam(0xFFF3DC));belly.position.set(0,-.04,.07);belly.scale.set(1,.8,1.2);g.add(belly);
  const head=new T.Mesh(new T.IcosahedronGeometry(.12,1),lam(color));head.position.set(0,.13,.15);g.add(head);
  const beak=new T.Mesh(new T.ConeGeometry(.035,.09,4),lam(0xF5A623));beak.rotation.x=Math.PI/2;beak.position.set(0,.12,.28);g.add(beak);
  const eyeM=new T.MeshBasicMaterial({color:0x222222});
  [-1,1].forEach(s=>{const e=new T.Mesh(new T.SphereGeometry(.022,6,6),eyeM);e.position.set(s*.075,.16,.23);g.add(e)});
  const tail=new T.Mesh(new T.ConeGeometry(.07,.18,4),lam(color));tail.rotation.x=-Math.PI/2-.4;tail.position.set(0,.03,-.24);g.add(tail);
  const wings=[-1,1].map(s=>{const p=new T.Group();p.position.set(s*.12,.05,0);
    const w=new T.Mesh(new T.BoxGeometry(.26,.025,.2),lam(new T.Color(color).offsetHSL(0,0,-.08)));w.position.x=s*.13;p.add(w);g.add(p);return p});
  g.userData.wings=wings;g.traverse(o=>{if(o.isMesh)o.castShadow=true});
  return g;
}
function makeButterfly(color){
  const g=new T.Group();const m=new T.MeshLambertMaterial({color,side:T.DoubleSide});
  const wg=new T.CircleGeometry(.12,10);wg.translate(.11,0,0);
  const L=new T.Mesh(wg,m),Rw=new T.Mesh(wg,m);Rw.rotation.y=Math.PI;
  const lw=new T.Group(),rw=new T.Group();lw.add(L);rw.add(Rw);g.add(lw,rw);
  const b=new T.Mesh(new T.CylinderGeometry(.015,.015,.16,5),new T.MeshLambertMaterial({color:0x3b2a1a}));b.rotation.x=Math.PI/2;g.add(b);
  g.userData.w=[lw,rw];return g;
}
function flat(g){g.scale(1,.45,1);return g}
/* merge simple geometries with a baked vertex colour each: [[geom,x,y,z,color],...] */
function merge(parts){const pos=[],nor=[],cols=[];
  parts.forEach(([g,x,y,z,c])=>{g=g.index?g.toNonIndexed():g;g.translate(x,y,z);const cc=new T.Color(c);
    const p=g.attributes.position.array,n=g.attributes.normal.array;for(let i=0;i<p.length;i+=3){pos.push(p[i],p[i+1],p[i+2]);nor.push(n[i],n[i+1],n[i+2]);cols.push(cc.r,cc.g,cc.b)}});
  const out=new T.BufferGeometry();out.setAttribute('position',new T.Float32BufferAttribute(pos,3));out.setAttribute('normal',new T.Float32BufferAttribute(nor,3));out.setAttribute('color',new T.Float32BufferAttribute(cols,3));return out}

/* ---------- scene build ---------- */
function build(opts){
  const S={opts,objs:[],tags:[],birds:[],flies:[],leaves:[],sprites:[],disp:[]};
  const c=opts.count,h=clamp(c/20,0,1),sad=h<.2;S.h=h;
  const mon=opts.month;const season=mon>=2&&mon<=3?'spring':mon>=5&&mon<=7?'monsoon':mon>=8&&mon<=9?'autumn':'base';
  const scene=new T.Scene();S.scene=scene;
  const U={time:{value:0},wind:{value:1}};S.U=U;
  const skyT=col(0xA9AEB8,0xB3A6CC,h).getStyle(),skyM=col(0xC9C8CB,0xD8C2D6,h).getStyle(),skyB=col(0xDCD8D0,0xF2D9CC,h).getStyle();
  scene.background=skyTex(skyT,skyM,skyB);S.disp.push(scene.background);
  scene.fog=new T.Fog(new T.Color(skyB),22,48);

  const hemi=new T.HemisphereLight(col(0xD8D8DC,0xF3E6F0,h),col(0x7D7656,0x5E8A3C,h),.95);scene.add(hemi);
  const sun=new T.DirectionalLight(col(0xFFF4E0,0xFFE9CF,h),lerp(.9,1.45,h));sun.position.set(-7,10,4);sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-7,right:7,top:7,bottom:-7,near:1,far:30});sun.shadow.bias=-.0015;sun.shadow.radius=3;
  scene.add(sun);

  const grassCol=col(0xA9A86A,0x79A847,Math.pow(h,.7)),grassDark=col(0xA09D63,0x6F9F42,Math.pow(h,.7));
  const ground=new T.Mesh(new T.CircleGeometry(48,48),new T.MeshLambertMaterial({color:grassCol}));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
  // gentle hills
  const r=rng(7);
  const hillM=new T.MeshLambertMaterial({color:grassCol,flatShading:false});
  for(let i=0;i<9;i++){const a=r()*TAU,d=11+r()*14,s=2+r()*4;const m=new T.Mesh(new T.SphereGeometry(1,18,10),hillM);m.scale.set(s*1.6,s*.45,s);m.position.set(Math.cos(a)*d,-s*.12,Math.sin(a)*d);m.receiveShadow=true;scene.add(m)}
  // path of stepping stones toward the camera side
  const stoneM=new T.MeshLambertMaterial({color:0xC9C3B6,flatShading:true});
  for(let i=0;i<5;i++){const m=new T.Mesh(new T.CylinderGeometry(.32+r()*.1,.36,.1,7),stoneM);m.position.set(Math.sin(i*.7)*.5+.4,.04,2+i*1.05);m.rotation.y=r()*3;m.receiveShadow=true;scene.add(m)}

  // background trees ring (stacked cones + round crowns), chunky and flat-shaded
  const coneM=new T.MeshLambertMaterial({color:col(0x4E6660,0x24534E,h)});
  const roundM=new T.MeshLambertMaterial({color:col(0x77845A,0x4E8B45,h)});
  const roundM2=new T.MeshLambertMaterial({color:col(0x868F62,0x5E9C4D,h)});
  const trunkM=new T.MeshLambertMaterial({color:0x6E5546});
  const SPH=new T.SphereGeometry(1,20,14);
  for(let i=0;i<16;i++){const a=i/16*TAU+r()*.3,d=10.5+r()*7;const g=new T.Group();g.position.set(Math.cos(a)*d,0,Math.sin(a)*d);
    const s=1+r()*.8;const tk=new T.Mesh(new T.CylinderGeometry(.18,.25,1.4,6),trunkM);tk.position.y=.7;g.add(tk);
    if(i%3===0){tk.scale.y=.6;for(let k=0;k<3;k++){const cn=new T.Mesh(SPH,coneM);cn.scale.set(.95-k*.22,1.5-k*.15,.95-k*.22);cn.position.y=1.9+k*1.35;g.add(cn)}g.scale.y=1.25}
    else{for(let k=-1;k<=1;k+=2){const br=new T.Mesh(new T.CylinderGeometry(.07,.12,1.3,6),trunkM);br.position.set(k*.35,1.75,0);br.rotation.z=-k*.55;g.add(br)}
      [[0,2.6,0,1.15,roundM],[-.95,2.25,.1,.85,roundM2],[.95,2.3,-.1,.9,roundM2],[.3,3.3,.2,.8,roundM]].forEach(([x,y,z,s,m])=>{const b=new T.Mesh(SPH,m);b.scale.setScalar(s);b.position.set(x,y,z);g.add(b)})}
    g.scale.setScalar(s*lerp(.85,1.1,h));g.traverse(o=>{if(o.isMesh)o.castShadow=true});g.userData.ph=r()*6;S.objs.push(g);scene.add(g)}
  // bushes
  const bushM=new T.MeshLambertMaterial({color:col(0x95985E,0x6E9E43,h)});
  const nb=Math.round(lerp(3,10,h));
  for(let i=0;i<nb;i++){const a=r()*TAU,d=4.6+r()*3.6;const g=new T.Group();g.position.set(Math.cos(a)*d,0,Math.sin(a)*d);
    for(let k=0;k<3;k++){const b=new T.Mesh(new T.SphereGeometry(.45-k*.08,16,10),bushM);b.position.set((k-1)*.38,.3-k*.03,(r()-.5)*.2);b.castShadow=true;g.add(b)}
    g.scale.setScalar(lerp(.7,1.15,h));scene.add(g)}

  // grass blades (instanced, swaying)
  const bladeG=new T.BufferGeometry();
  // both windings with an upward normal, so the back of a blade is lit like its front
  bladeG.setAttribute('position',new T.Float32BufferAttribute([-.05,0,0, .05,0,0, 0,1,0, .05,0,0, -.05,0,0, 0,1,0],3));
  bladeG.setAttribute('normal',new T.Float32BufferAttribute([0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0],3));
  const gd=grassDark.toArray();bladeG.setAttribute('color',new T.Float32BufferAttribute([...gd,...gd,1,1,1,...gd,...gd,1,1,1],3));
  const bladeM=swayMat(new T.MeshLambertMaterial({vertexColors:true}),.16,U);
  const NG=Math.round(lerp(450,2400,h));
  const grass=new T.InstancedMesh(bladeG,bladeM,NG);const M=new T.Matrix4(),Q=new T.Quaternion(),P=new T.Vector3(),SC=new T.Vector3(),E=new T.Euler();
  const tipA=col(0xBDB57A,0x93BE55,h),tipB=col(0xCBC184,0xA9CC62,h);
  for(let i=0;i<NG;i++){let x,z,d;do{x=(r()*2-1)*9.5;z=(r()*2-1)*9.5;d=Math.hypot(x,z)}while(d>9.5||d<.75);
    const sh=lerp(.2,.38,h)*(.6+r()*.8)*(1-d/18);E.set((r()-.5)*.3,r()*TAU,(r()-.5)*.3);Q.setFromEuler(E);P.set(x,0,z);SC.set(1.4+r()*1.2,sh,1);
    M.compose(P,Q,SC);grass.setMatrixAt(i,M);grass.setColorAt(i,tipA.clone().lerp(tipB,r()))}
  grass.receiveShadow=true;scene.add(grass);

  // wildflowers in clumps: pink spikes, yellow "eye" flowers, white daisies, little blue ones
  const NF=Math.round(320*h*h+(h>.12?8:0));
  if(NF>0){
    const types=[
      {w:season==='autumn'?0:.32,g:merge([[new T.SphereGeometry(.06,8,6),0,.36,0,0xF39AC4],[new T.SphereGeometry(.07,8,6),0,.47,0,0xF6A8CC],[new T.SphereGeometry(.06,8,6),0,.57,0,0xF8B8D4],[new T.SphereGeometry(.045,8,6),0,.65,0,0xFBC9DE]]),stem:.62},
      {w:.3,g:merge([[flat(new T.SphereGeometry(.085,10,6)),0,.34,0,season==='autumn'?0xF29B38:0xF4D63A],[new T.SphereGeometry(.04,8,6),0,.37,.02,0x2A2620]]),stem:.34},
      {w:.2,g:merge([[flat(new T.SphereGeometry(.07,10,6)),0,.3,0,0xFFFFFF],[new T.SphereGeometry(.03,8,6),0,.32,0,0xF4C842],[flat(new T.SphereGeometry(.06,10,6)),.09,.26,.04,0xFFFFFF],[new T.SphereGeometry(.026,8,6),.09,.28,.04,0xF4C842]]),stem:.3},
      {w:.18,g:merge([[flat(new T.SphereGeometry(.055,8,6)),0,.22,0,0x3F6FD8],[new T.SphereGeometry(.022,6,4),0,.24,0,0xF7F3E8]]),stem:.22}];
    const tw=types.reduce((a,t)=>a+t.w,0);
    const stemM=swayMat(new T.MeshLambertMaterial({color:0x4F8A3A}),.5,U);
    const headM=swayMat(new T.MeshLambertMaterial({vertexColors:true}),.5,U);
    const lists=types.map(()=>[]);
    for(let i=0;i<NF;i++){
      const ca=Math.floor(r()*18);const cr=rng(ca*97+3);const a=cr()*TAU,dd=1.4+cr()*7.8;
      let q=cr()*tw,ti=0;while(q>types[ti].w&&ti<3){q-=types[ti].w;ti++}
      const x=Math.cos(a)*dd+(r()-.5)*1.2,z=Math.sin(a)*dd+(r()-.5)*1.2;
      const sc=lerp(.6,1.15,h)*(.75+r()*.5);E.set(0,r()*TAU,0);Q.setFromEuler(E);P.set(x,0,z);SC.set(sc,sc*(.85+r()*.4),sc);
      lists[ti].push(new T.Matrix4().compose(P,Q,SC))}
    types.forEach((t,ti)=>{const L=lists[ti];if(!L.length)return;
      const sg=new T.CylinderGeometry(.012,.016,t.stem,4);sg.translate(0,t.stem/2,0);
      const st=new T.InstancedMesh(sg,stemM,L.length),hd=new T.InstancedMesh(t.g,headM,L.length);
      L.forEach((m,i)=>{st.setMatrixAt(i,m);hd.setMatrixAt(i,m)});st.castShadow=hd.castShadow=true;scene.add(st,hd)});
  }
  // soft round mounds in the meadow (lighter green)
  const moundM=new T.MeshLambertMaterial({color:col(0xA6A46C,0x86B24E,h)});
  for(let i=0;i<Math.round(lerp(4,12,h));i++){const a=r()*TAU,d=3+r()*6.5,s=.35+r()*.45;const m=new T.Mesh(new T.SphereGeometry(1,18,10,0,TAU,0,Math.PI/2),moundM);m.scale.set(s,s*.8,s);m.position.set(Math.cos(a)*d,0,Math.sin(a)*d);m.castShadow=m.receiveShadow=true;scene.add(m)}

  /* ----- the journal tree ----- */
  const tree=new T.Group();scene.add(tree);S.tree=tree;
  const barkM=new T.MeshLambertMaterial({color:0x7A5C48});
  const trunk=new T.Mesh(new T.CylinderGeometry(.3,.5,2.6,8,3),barkM);trunk.position.y=1.3;trunk.castShadow=true;tree.add(trunk);
  // roots
  for(let i=0;i<4;i++){const rt=new T.Mesh(new T.ConeGeometry(.18,.9,5),barkM);rt.rotation.z=Math.PI/2.6;rt.rotation.y=i/4*TAU+.4;rt.position.set(Math.cos(i/4*TAU+.4)*.38,.12,-Math.sin(i/4*TAU+.4)*.38);tree.add(rt)}
  // branches (droop when sad)
  const droop=lerp(.55,0,h);
  const BR=[[0,.9],[2.1,.75],[4.2,.85]];const tips=[];
  BR.forEach(([a,len])=>{const b=new T.Mesh(new T.CylinderGeometry(.08,.16,1.5*len,6),barkM);b.geometry.translate(0,.75*len,0);
    const p=new T.Group();p.position.set(0,2.2,0);p.rotation.set(0,a,-(.95-droop*.6));p.add(b);b.castShadow=true;tree.add(p);
    p.updateMatrixWorld(true);tips.push(new T.Vector3(0,1.5*len,0).applyMatrix4(b.matrixWorld))});
  // canopy blobs: a fixed set; how many show grows with h
  const cr=rng(11);const cand=[[0,3.55,0,1.25]];
  for(let i=0;i<15;i++){const a=i*2.4+cr()*.5,el=cr()*.9-.2,rad=1.05+cr()*.35;cand.push([Math.cos(a)*rad*Math.cos(el),3.45+Math.sin(el)*1+cr()*.3,Math.sin(a)*rad*Math.cos(el),.62+cr()*.3])}
  const nBlob=Math.round(lerp(3,16,Math.pow(h,.8)));
  const leafC=season==='autumn'?col(0xB8935A,0xF0A23C,h):season==='monsoon'?col(0x8E9A5C,0x3FA45A,h):col(0x9A9C62,0x5E9A48,h);
  const leafM=new T.MeshLambertMaterial({color:leafC});
  const leafM2=new T.MeshLambertMaterial({color:leafC.clone().offsetHSL(.02,.05,.06)});
  const canopy=new T.Group();tree.add(canopy);S.canopy=canopy;const blobs=[];
  for(let i=0;i<nBlob;i++){const [x,y,z,s]=cand[i];const sz=s*lerp(.55,1,h);
    const m=new T.Mesh(new T.SphereGeometry(sz,22,16),i%3?leafM:leafM2);m.position.set(x*lerp(.7,1,h),y-lerp(.25,0,h),z*lerp(.7,1,h));m.castShadow=true;canopy.add(m);blobs.push({p:m.position,s:sz})}
  // blossoms on a happy tree
  const NB=Math.round(Math.max(0,h-.35)*90);
  if(NB>0){const bm=new T.InstancedMesh(new T.IcosahedronGeometry(.07,0),new T.MeshLambertMaterial({color:0xffffff,flatShading:true}),NB);
    const bc=season==='autumn'?[0xF7D04A,0xF08A3C]:season==='monsoon'?[0xffffff,0xF7D84A]:[0xF8A5C8,0xFFFFFF,0xF27BA8];
    for(let i=0;i<NB;i++){const b=blobs[i%blobs.length];const v=new T.Vector3(cr()-.5,cr()-.2,cr()-.5).normalize().multiplyScalar(b.s*.98);
      P.copy(b.p).add(v);Q.identity();SC.setScalar(.8+cr()*.7);M.compose(P,Q,SC);bm.setMatrixAt(i,M);bm.setColorAt(i,new T.Color(bc[i%bc.length]))}
    canopy.add(bm)}
  S.blobs=blobs;

  // nest on a branch tip
  const nestP=tips[1].clone().add(new T.Vector3(0,.05,0));S.nestP=nestP;
  const nest=new T.Group();nest.position.copy(nestP);
  const nm=new T.MeshLambertMaterial({color:0x9C7448,flatShading:true});
  const tor=new T.Mesh(new T.TorusGeometry(.22,.09,6,12),nm);tor.rotation.x=Math.PI/2;nest.add(tor);
  const bot=new T.Mesh(new T.SphereGeometry(.22,8,6,0,TAU,Math.PI/2,Math.PI/2),nm);nest.add(bot);
  if(h>=.45){const em=new T.MeshLambertMaterial({color:0xBFE3F2});[[-.06,0],[.07,.03]].forEach(([a,b])=>{const e=new T.Mesh(new T.SphereGeometry(.06,8,6),em);e.scale.y=1.25;e.position.set(a,.02,b);nest.add(e)})}
  nest.traverse(o=>{if(o.isMesh)o.castShadow=true});tree.add(nest);

  // the tree droops a little when it is sad
  tree.rotation.z=sad?.04:0;

  /* ----- note tags hanging from the canopy (one per day) ----- */
  const tagR=rng(31);const strM=new T.LineBasicMaterial({color:0x7a5a3a});
  opts.days.forEach((dd,i)=>{
    const b=blobs[(i*5+2)%blobs.length];
    const a=(i*2.399)%TAU;const v=new T.Vector3(Math.cos(a)*.8,-.75-tagR()*.3,Math.sin(a)*.8).normalize().multiplyScalar(b.s*.92);
    const anchor=b.p.clone().add(v);const len=.3+tagR()*.25;
    const piv=new T.Group();piv.position.copy(anchor);canopy.add(piv);
    const geo=new T.BufferGeometry().setFromPoints([new T.Vector3(0,0,0),new T.Vector3(0,-len,0)]);piv.add(new T.Line(geo,strM));
    const sm=new T.SpriteMaterial({transparent:true,depthWrite:false});
    const sp=new T.Sprite(sm);sp.center.set(.5,.95);sp.position.y=-len;sp.scale.set(.72,.84,1);sp.renderOrder=2;piv.add(sp);
    sp.userData.k=dd.k;piv.userData.ph=tagR()*6;
    noteTex(opts.noteSrc,dd.d,dd.n).then(t=>{sm.map=t;sm.needsUpdate=true;S.disp.push(t)});
    S.tags.push(piv);S.sprites.push(sp);
  });

  /* ----- Hanu standing in the meadow ----- */
  const blobT=blobTex();S.disp.push(blobT);
  const shM=new T.MeshBasicMaterial({map:blobT,transparent:true,depthWrite:false});
  const tsh=new T.Mesh(new T.PlaneGeometry(4.2,4.2),shM);tsh.rotation.x=-Math.PI/2;tsh.position.y=.02;scene.add(tsh);
  if(opts.hanu){const hm=new T.SpriteMaterial({transparent:true});const hs=new T.Sprite(hm);hs.center.set(.5,0);hs.position.set(1.9,.02,1.5);scene.add(hs);S.hanu=hs;
    loadImg(opts.hanu).then(im=>{if(!im)return;const t=new T.Texture(im);t.encoding=T.sRGBEncoding;t.needsUpdate=true;hm.map=t;hm.needsUpdate=true;S.disp.push(t);const H=1.55;hs.scale.set(H*im.width/im.height,H,1)});
    const hsh=new T.Mesh(new T.PlaneGeometry(1.1,.7),shM);hsh.rotation.x=-Math.PI/2;hsh.position.set(1.9,.03,1.5);scene.add(hsh)}

  /* ----- birds: they come either way; on a happy tree they stay ----- */
  const nBirds=Math.max(1,Math.round(lerp(1,6,h)));const stay=h<.2?0:Math.max(1,Math.round(lerp(0,nBirds,Math.min(1,(h-.15)/.6))));
  const bcol=[0x5FA8E8,0xF3C33B,0xE9745A,0x7BCB8C,0xB58AE0,0xF29BC0];
  // perches: nest first, then canopy tops, then branch tips, then the ground
  const perches=[nestP.clone().add(new T.Vector3(0,.1,0))];
  blobs.slice(0,6).forEach(b=>perches.push(b.p.clone().add(new T.Vector3(0,b.s*.95,0))));
  tips.forEach(t=>perches.push(t.clone().add(new T.Vector3(0,.12,0))));
  for(let i=0;i<nBirds;i++){const g=makeBird(bcol[i%bcol.length]);g.scale.setScalar(1.6);scene.add(g);
    const st={g,stay:i<stay,perch:perches[i===0?0:(1+(i*3)%(perches.length-1))],state:'away',t:-(i*2.2+.5),dur:1,from:new T.Vector3(),to:new T.Vector3(),ctl:new T.Vector3(),hop:0};
    g.position.set(30,8,-20);g.visible=false;S.birds.push(st)}

  // butterflies
  const nfly=h<.25?0:Math.round(lerp(1,7,(h-.25)/.75));
  const fcol=[0xF7D84A,0xF49AC1,0x8EC5FF,0xFFFFFF,0xF6A33B];
  for(let i=0;i<nfly;i++){const g=makeButterfly(fcol[i%fcol.length]);scene.add(g);S.flies.push({g,ph:i*1.9,cx:(r()-.5)*8,cz:(r()-.5)*8,rad:1.2+r()*2})}

  // falling leaves on a sad tree, petals on a happy one
  const NLv=sad?7:h>.55?10:3;
  const lvM=new T.MeshLambertMaterial({color:sad?0xC2A15A:(season==='autumn'?0xF0A23C:0xF8B8D4),side:T.DoubleSide});
  const lvG=new T.PlaneGeometry(.12,.08);
  for(let i=0;i<NLv;i++){const m=new T.Mesh(lvG,lvM);scene.add(m);S.leaves.push({m,t:r()*8,x:(r()-.5)*2.4,z:(r()-.5)*2.4,sp:.25+r()*.2})}

  // clouds
  const cloudM=new T.MeshLambertMaterial({color:0xffffff,emissive:0x8a7f86});S.clouds=[];
  for(let i=0;i<5;i++){const g=new T.Group();for(let k=0;k<4;k++){const b=new T.Mesh(new T.SphereGeometry(1.1-Math.abs(k-1.5)*.3,14,10),cloudM);b.position.set((k-1.5)*1.2,0,0);g.add(b)}
    const a=r()*TAU;g.position.set(Math.cos(a)*26,11+r()*5,Math.sin(a)*26);g.scale.setScalar(1+r());scene.add(g);S.clouds.push({g,a,sp:.01+r()*.01})}

  U.wind.value=lerp(.7,1,h);
  return S;
}

/* bird state machine */
function bezier(o,a,c,b,t){const u=1-t;o.set(u*u*a.x+2*u*t*c.x+t*t*b.x,u*u*a.y+2*u*t*c.y+t*t*b.y,u*u*a.z+2*u*t*c.z+t*t*b.z);return o}
const tmpV=new T.Vector3(),tmpV2=new T.Vector3();
function birdStep(S,b,dt,now){
  b.t+=dt;const g=b.g;
  const fly=(from,to,dur,next)=>{b.from.copy(from);b.to.copy(to);b.ctl.copy(from).lerp(to,.5);b.ctl.y=Math.max(from.y,to.y)+1.6;b.dur=dur;b.t=0;b.state=next};
  if(b.state==='away'){g.visible=false;if(b.t>0){const a=Math.random()*TAU;tmpV.set(Math.cos(a)*22,7+Math.random()*4,Math.sin(a)*22);g.visible=true;fly(tmpV,b.perch,4.2,'in')}return}
  if(b.state==='in'||b.state==='out'||b.state==='loop'){
    const p=clamp(b.t/b.dur,0,1);const e=p<.5?2*p*p:1-Math.pow(-2*p+2,2)/2;
    bezier(tmpV,b.from,b.ctl,b.to,e);bezier(tmpV2,b.from,b.ctl,b.to,Math.min(1,e+.02));
    g.position.copy(tmpV);tmpV2.y=tmpV.y+(tmpV2.y-tmpV.y)*.3;if(tmpV2.distanceToSquared(tmpV)>1e-6)g.lookAt(tmpV2.x,tmpV.y,tmpV2.z);
    const f=Math.sin(now*22)*.9*(1-Math.pow(p,6)*.8);g.userData.wings[0].rotation.z=f;g.userData.wings[1].rotation.z=-f;
    if(p>=1){if(b.state==='out'){b.state='away';b.t=-(2.5+Math.random()*3)}else{b.state='sit';b.t=0;b.sit=b.stay?6+Math.random()*10:2.4+Math.random()*1.5}}
    return}
  if(b.state==='sit'){g.position.copy(b.perch);
    const wiggle=Math.sin(now*3+g.id)*.25;g.rotation.set(0,g.rotation.y+(Math.sin(now*.7+g.id)>.96?.05:0),0);
    g.userData.wings[0].rotation.z=.08;g.userData.wings[1].rotation.z=-.08;
    // little hops and head turns
    const hp=(now*1.3+g.id)%3;if(hp<.25)g.position.y+=Math.sin(hp/.25*Math.PI)*.1;g.children[2].rotation.y=wiggle;
    if(b.t>b.sit){
      if(b.stay){ // a short loop around the tree, then back to its perch
        const a=Math.atan2(b.perch.z,b.perch.x)+2.2;tmpV.set(Math.cos(a)*3.5,b.perch.y+1.2,Math.sin(a)*3.5);
        b.loopBack=true;fly(b.perch,tmpV,2.2,'loop');}
      else{const a=Math.random()*TAU;tmpV.set(Math.cos(a)*24,9,Math.sin(a)*24);fly(b.perch,tmpV,4,'out')}
    }
    return}
}
// loop -> return to perch
function birdLoopFix(b){if(b.state==='sit'&&b.loopBack){b.loopBack=false}}

/* ---------- renderer / camera ---------- */
function ensure(){
  if(R)return R;
  const canvas=document.createElement('canvas');canvas.className='t3dc';
  let renderer;try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})}catch(e){return null}
  renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));renderer.outputEncoding=T.sRGBEncoding;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const cam=new T.PerspectiveCamera(42,1,.1,120);
  R={canvas,renderer,cam,S:null,key:null,raf:0,last:0,
    orb:{th:.35,ph:1.2,r:10,vt:0,vp:0,tTh:.35,tPh:1.2,tR:10,idle:0},ptr:new Map(),moved:0,pinch:0};
  bindInput(R);
  return R;
}
function bindInput(R){
  const c=R.canvas,o=R.orb;
  c.style.touchAction='none';
  c.addEventListener('pointerdown',e=>{c.setPointerCapture(e.pointerId);R.ptr.set(e.pointerId,{x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY});R.moved=0;R.tapOK=0;o.idle=0;
    if(R.ptr.size===2){const [a,b]=[...R.ptr.values()];R.pinch=Math.hypot(a.x-b.x,a.y-b.y)}});
  c.addEventListener('pointermove',e=>{const p=R.ptr.get(e.pointerId);
    if(!p){hover(R,e);return}
    const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;R.moved+=Math.abs(dx)+Math.abs(dy);o.idle=0;
    if(R.ptr.size===1){o.tTh-=dx*.0085;o.tPh=clamp(o.tPh-dy*.006,.42,1.42)}
    else if(R.ptr.size===2){const [a,b]=[...R.ptr.values()];const d=Math.hypot(a.x-b.x,a.y-b.y);if(R.pinch){o.tR=clamp(o.tR*R.pinch/d,6.5,17)}R.pinch=d}});
  const up=e=>{const p=R.ptr.get(e.pointerId);R.ptr.delete(e.pointerId);if(R.ptr.size<2)R.pinch=0;
    if(p&&R.moved<8&&R.ptr.size===0)R.tapOK=1};
  // open a note on the click that follows the tap, not on pointerup: a sheet opened on pointerup
  // would catch that click on its backdrop and close at once
  c.addEventListener('click',e=>{if(R.tapOK){R.tapOK=0;tap(R,e)}});
  c.addEventListener('pointerup',up);c.addEventListener('pointercancel',e=>{R.ptr.delete(e.pointerId);R.pinch=0});
  c.addEventListener('wheel',e=>{e.preventDefault();o.idle=0;o.tR=clamp(o.tR*Math.exp(e.deltaY*.0012),6.5,17)},{passive:false});
}
const ray=new T.Raycaster(),ndc=new T.Vector2();
function pick(R,e){if(!R.S)return null;const rc=R.canvas.getBoundingClientRect();ndc.set((e.clientX-rc.left)/rc.width*2-1,-(e.clientY-rc.top)/rc.height*2+1);
  ray.setFromCamera(ndc,R.cam);const hit=ray.intersectObjects(R.S.sprites,false)[0];return hit?hit.object:null}
function hover(R,e){if(e.pointerType!=='mouse')return;const h=pick(R,e);R.canvas.style.cursor=h?'pointer':'grab';R.hov=h}
function tap(R,e){const h=pick(R,e);if(h){h.scale.multiplyScalar(1.25);setTimeout(()=>h.scale.set(.72,.84,1),180);R.S.opts.onDay&&R.S.opts.onDay(h.userData.k);return}
  // tapping the tree shakes it a little; birds don't mind
  if(R.S){R.S.shake=1}}

function dispose(S){if(!S)return;S.scene.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>{m.dispose()})}});S.disp.forEach(t=>t.dispose&&t.dispose())}

function frame(ts){
  const r=R;if(!r)return;
  if(!r.canvas.isConnected||document.hidden){r.raf=0;return}
  r.raf=requestAnimationFrame(frame);
  const open=!!document.querySelector('#layer>:not(.toast),#gold,#game,#fconf'); // hide under sheets/pop-ups (not toasts) so iOS taps reach them
  r.canvas.style.visibility=open?'hidden':'';if(open)return;
  if(!r.visible)return;
  const dt=Math.min(.05,r.last?(ts-r.last)/1000:.016);r.last=ts;const now=ts/1000;const S=r.S;if(!S)return;
  const o=r.orb;o.idle+=dt;if(o.idle>3.5&&r.ptr.size===0)o.tTh+=dt*.09;
  o.th+=(o.tTh-o.th)*Math.min(1,dt*7);o.ph+=(o.tPh-o.ph)*Math.min(1,dt*7);o.r+=(o.tR-o.r)*Math.min(1,dt*6);
  const tgt=new T.Vector3(0,2.5,0);
  r.cam.position.set(tgt.x+o.r*Math.sin(o.ph)*Math.sin(o.th),tgt.y+o.r*Math.cos(o.ph),tgt.z+o.r*Math.sin(o.ph)*Math.cos(o.th));
  if(r.cam.position.y<.6)r.cam.position.y=.6;r.cam.lookAt(tgt);
  S.U.time.value=now;
  // canopy sway + tap shake
  S.shake=(S.shake||0)*Math.pow(.02,dt);
  S.canopy.rotation.z=Math.sin(now*.9)*.025+Math.sin(now*14)*.05*S.shake;S.canopy.rotation.x=Math.cos(now*.7)*.02;
  S.tags.forEach(p=>{p.rotation.z=Math.sin(now*1.6+p.userData.ph)*.18;p.rotation.x=Math.cos(now*1.2+p.userData.ph)*.1});
  S.objs.forEach(g=>{g.rotation.z=Math.sin(now*.8+g.userData.ph)*.02});
  if(S.hanu){S.hanu.position.y=.02+Math.abs(Math.sin(now*1.8))*.05}
  S.birds.forEach(b=>birdStep(S,b,dt,now));
  S.flies.forEach(f=>{const t=now*.45+f.ph;f.g.position.set(f.cx+Math.cos(t)*f.rad,.7+Math.sin(t*2.3)*.35,f.cz+Math.sin(t*1.3)*f.rad);
    f.g.rotation.y=-t+Math.PI/2;const w=Math.sin(now*18+f.ph)*1.1;f.g.userData.w[0].rotation.z=w;f.g.userData.w[1].rotation.z=-w});
  S.leaves.forEach(l=>{l.t+=dt*l.sp;const y=4-(l.t%1)*4;l.m.position.set(l.x+Math.sin(l.t*6)*.4,y,l.z+Math.cos(l.t*5)*.3);l.m.rotation.set(l.t*7,l.t*5,l.t*3)});
  S.clouds.forEach(c=>{c.a+=c.sp*dt;c.g.position.x=Math.cos(c.a)*26;c.g.position.z=Math.sin(c.a)*26});
  r.renderer.render(S.scene,r.cam);
}

function resize(){const r=R;if(!r||!r.canvas.parentNode)return;const el=r.canvas.parentNode;const w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;
  r.renderer.setSize(w,h,false);r.cam.aspect=w/h;const sy=(r.S&&r.S.opts.shiftY)||0;if(sy)r.cam.setViewOffset(w,h,0,-h*sy,w,h);else r.cam.clearViewOffset();r.cam.updateProjectionMatrix()}

window.Tree3D={
  mount(el,opts){
    const r=ensure();if(!r)return false;
    if(r.key!==opts.key){dispose(r.S);r.S=build(opts);r.key=opts.key}else r.S.opts=opts;
    if(opts.camR&&!r.camSet){r.camSet=1;Object.assign(r.orb,{r:opts.camR,tR:opts.camR})}
    el.appendChild(r.canvas);
    if(!r.ro){r.ro=new ResizeObserver(resize);}r.ro.disconnect();r.ro.observe(el);resize();
    if(r.io)r.io.disconnect();r.visible=true;
    if('IntersectionObserver' in window){r.io=new IntersectionObserver(es=>{r.visible=es[0].isIntersecting});r.io.observe(el)}
    if(!r.raf){r.last=0;r.raf=requestAnimationFrame(frame)}
    return true;
  },
  // for tests: render one frame at time t without the loop
  _step(t){if(R&&R.S){R.visible=true;const k=R.raf;frame(t);cancelAnimationFrame(R.raf);R.raf=k}},
  _orbit(th,ph,rr){if(R){Object.assign(R.orb,{th,tTh:th,ph,tPh:ph,r:rr,tR:rr})}}
};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&R&&R.canvas.isConnected&&!R.raf){R.last=0;R.raf=requestAnimationFrame(frame)}});
})();
