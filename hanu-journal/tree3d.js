/* Hanu Journal: 3D meadow around the month's journal tree (three.js r149, loaded lazily).
   Tree3D.mount(el, opts)  opts = {key, count, days:[{k,d,n}], month, hanu, onDay(k)}
   The scene's health h (0..1) comes from the month's note count. */
(function(){
'use strict';
const T=window.THREE;
if(T.ColorManagement)T.ColorManagement.legacyMode=false; // hex colours are sRGB
const TAU=Math.PI*2;
const easeIO=p=>p<.5?2*p*p:1-Math.pow(-2*p+2,2)/2;
let R=null; // persistent renderer state

function rng(seed){let s=seed>>>0||1;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296}}
const lerp=(a,b,t)=>a+(b-a)*t;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const col=(a,b,t)=>new T.Color(a).lerp(new T.Color(b),clamp(t,0,1));

/* sway shader: bends geometry by its local height (position.y * amp) after the instance matrix */
function swayMat(mat,amp,U){
  mat.onBeforeCompile=sh=>{
    sh.uniforms.uTime=U.time;sh.uniforms.uWind=U.wind;sh.uniforms.uTouch=U.touch;sh.uniforms.uRip=U.rip;
    sh.vertexShader='uniform float uTime;uniform float uWind;uniform vec4 uTouch;uniform vec4 uRip;\n'+sh.vertexShader.replace('#include <project_vertex>',`
      vec4 mvPosition=vec4(transformed,1.0);
      #ifdef USE_INSTANCING
        mvPosition=instanceMatrix*mvPosition;
      #endif
      vec4 wp=modelMatrix*mvPosition;
      float hg=max(position.y,0.0);
      float k=hg*${amp.toFixed(3)}*uWind;
      float gust=0.75+0.55*sin(wp.x*0.33+wp.z*0.18-uTime*1.4);
      float ph=uTime*1.7+wp.x*0.55+wp.z*0.4;
      mvPosition.x+=(sin(ph)+0.35*sin(ph*2.3+1.0))*k*gust;
      mvPosition.z+=cos(uTime*1.25+wp.x*0.7)*0.5*k*gust;
      vec2 dv=wp.xz-uTouch.xz;float dd=length(dv)+0.001;
      float push=uTouch.w*max(0.0,1.0-dd/1.4);push*=push;
      float rt=uTime-uRip.z;vec2 rv=wp.xz-uRip.xy;float rd=length(rv)+0.001;
      float ring=rt>0.0?exp(-pow(rd-rt*4.0,2.0)*2.5)*exp(-rt*1.3)*uRip.w:0.0;
      mvPosition.xz+=(dv/dd*push+rv/rd*ring*0.7)*hg*0.45;
      mvPosition.y-=push*hg*0.1;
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
  const body=new T.Mesh(new T.SphereGeometry(.16,16,12),lam(color));body.scale.set(1,.9,1.35);g.add(body);
  const belly=new T.Mesh(new T.SphereGeometry(.12,14,10),lam(0xFFF3DC));belly.position.set(0,-.04,.07);belly.scale.set(1,.8,1.2);g.add(belly);
  const head=new T.Mesh(new T.SphereGeometry(.12,16,12),lam(color));head.position.set(0,.13,.15);g.add(head);
  const beak=new T.Mesh(new T.ConeGeometry(.035,.09,4),lam(0xF5A623));beak.rotation.x=Math.PI/2;beak.position.set(0,.12,.28);g.add(beak);
  const eyeM=new T.MeshBasicMaterial({color:0x222222});
  [-1,1].forEach(s=>{const e=new T.Mesh(new T.SphereGeometry(.022,6,6),eyeM);e.position.set(s*.075,.16,.23);g.add(e)});
  const tail=new T.Mesh(new T.ConeGeometry(.07,.18,4),lam(color));tail.rotation.x=-Math.PI/2-.4;tail.position.set(0,.03,-.24);g.add(tail);
  const wings=[-1,1].map(s=>{const p=new T.Group();p.position.set(s*.12,.05,0);
    const w=new T.Mesh(new T.SphereGeometry(.13,12,8),lam(new T.Color(color).offsetHSL(0,0,-.08)));w.scale.set(1,.16,.75);w.position.x=s*.12;p.add(w);g.add(p);return p});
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

/* ---------- natural meadow (game mode): rolling terrain, path, stream, shader grass, pines, rocks ---------- */
const nz=(x,z)=>Math.sin(x*.13+1.3)*Math.cos(z*.11-.7)+.55*Math.sin(x*.27-z*.19+2.1)+.3*Math.cos(x*.51+z*.43);
const PATH=[[.4,2],[.9,6],[.2,10],[-1.6,14],[-2.4,19],[-1.2,25],[1.5,32]];
function pathDist(x,z){let best=1e9;for(let i=0;i<PATH.length-1;i++){const [ax,az]=PATH[i],[bx,bz]=PATH[i+1];const dx=bx-ax,dz=bz-az;const t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1);best=Math.min(best,Math.hypot(x-ax-dx*t,z-az-dz*t))}return best}
// a stream curving across the far side of the meadow
const riverX=z=>15+Math.sin(z*.12)*4;
const riverD=(x,z)=>z<-34?99:Math.abs(x-riverX(z))-1.6-Math.sin(z*.3)*.4;
function hgt(x,z){const r=Math.hypot(x,z);if(r<8.5)return 0;
  const k=smooth(8.5,17,r);let y=k*(1.2+nz(x,z)*1.1+Math.max(0,r-17)*.11+Math.max(0,r-55)*.2*(1.1+nz(x*.45,z*.45)*.6));
  const pd=pathDist(x,z);y*=1-.35*(1-smooth(0,2.5,pd));
  const rd=riverD(x,z);if(rd<3){y=lerp(-.75,y,smooth(-1.2,3,rd))}
  return y}
function smooth(a,b,v){const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)}
function natureTerrain(S,grassCol,h){
  const N=window.innerWidth<=600?200:240,SZ=300,g=new T.PlaneGeometry(SZ,SZ,N,N);g.rotateX(-Math.PI/2);
  const p=g.attributes.position,cols=new Float32Array(p.count*3);
  const base=grassCol.clone().offsetHSL(.005,.02,-.07),dark=grassCol.clone().offsetHSL(.01,.04,-.13),light=grassCol.clone().offsetHSL(-.02,.05,.0),dirt=new T.Color(0xC9A374),dirtD=new T.Color(0xA98258),sand=col(0xB59A72,0xE6D3A0,smooth(.04,.6,S.h)),c=new T.Color();
  for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);const y=hgt(x,z);p.setY(i,y);
    const n=nz(x*2.3,z*2.3);c.copy(base).lerp(n>0?light:dark,Math.min(1,Math.abs(n)*.55));
    const pd=pathDist(x,z);if(pd<1.3)c.lerp(pd<.7?dirt:dirtD,1-smooth(.45,1.3,pd));
    const rd=riverD(x,z);if(rd<1.6)c.lerp(sand,1-smooth(-.4,1.6,rd));
    cols[i*3]=c.r;cols[i*3+1]=c.g;cols[i*3+2]=c.b}
  g.setAttribute('color',new T.BufferAttribute(cols,3));g.computeVertexNormals();
  const m=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true}));m.receiveShadow=true;S.scene.add(m);S.terrain=m;
  // water
  const wg=new T.PlaneGeometry(1,1,1,40);const wp=[];const zs=[];for(let i=0;i<=60;i++)zs.push(-34+i*1.4);
  const wf=smooth(.04,.65,S.h),wy=lerp(-.72,-.32,wf);const pos=[],ix=[];zs.forEach((z,i)=>{const cx=riverX(z),w=(2.4+Math.sin(z*.3)*.4)*lerp(.15,1,wf);pos.push(cx-w,wy,z,cx+w,wy,z);if(i){const a=(i-1)*2;ix.push(a,a+2,a+1,a+1,a+2,a+3)}});
  const rg=new T.BufferGeometry();rg.setAttribute('position',new T.Float32BufferAttribute(pos,3));rg.setIndex(ix);
  const wm=new T.ShaderMaterial({uniforms:{uTime:S.U.time,fogColor:{value:S.scene.fog.color},fogNear:{get value(){return S.scene.fog.near}},fogFar:{get value(){return S.scene.fog.far}}},transparent:true,depthWrite:false,
    vertexShader:'varying vec3 vW;varying float vD;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vec4 mv=viewMatrix*w;vD=-mv.z;gl_Position=projectionMatrix*mv;}',
    fragmentShader:'uniform float uTime;uniform vec3 fogColor;uniform float fogNear,fogFar;varying vec3 vW;varying float vD;void main(){float s=sin(vW.z*1.7+uTime*1.8+sin(vW.x*2.3)*1.2)*.5+.5;float s2=sin(vW.z*.9-uTime*1.1+vW.x*1.4)*.5+.5;vec3 c=mix(vec3(.30,.62,.74),vec3(.52,.80,.86),s*.6);c+=pow(s*s2,6.)*.5;float f=smoothstep(fogNear,fogFar,vD);gl_FragColor=vec4(mix(c,fogColor,f),.88);}'});
  wm.fog=false;const water=new T.Mesh(rg,wm);water.visible=wf>.03;S.scene.add(water);S.water=wm;
  wg.dispose();
}
function natureGrass(S,h,grassCol){
  // lush stylized grass: soft wide blades in tufts, root colour = ground colour, bright sunlit tips
  const mob=window.innerWidth<=600;const NG=Math.round((mob?44000:64000)*lerp(.8,1,h));
  const ys=[0,.3,.6,.85,1],ws=[.085,.08,.06,.035,0],pos=[],idx=[];
  ys.forEach((y,j)=>{const bend=.32*y*y;pos.push(-ws[j],y,bend, ws[j],y,bend)});
  for(let j=0;j<4;j++){const a=j*2;idx.push(a,a+1,a+2,a+1,a+3,a+2)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);
  S.fogN={get value(){return S.scene.fog.near}};S.fogF={get value(){return S.scene.fog.far}};
  const U=S.U;U.tip=U.tip||{value:new T.Color()};U.root=U.root||{value:new T.Color()};U.shadow=U.shadow||{value:new T.Vector4(0,0,0,0)};U.mid=U.mid||{value:new T.Color()};
  U.root.value.copy(grassCol).offsetHSL(.005,.02,-.07);U.mid.value.copy(grassCol).offsetHSL(-.01,.06,.03);U.tip.value.copy(grassCol).offsetHSL(-.045,.08,.17);
  const mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{uTime:U.time,uWind:U.wind,uTouch:U.touch,uRip:U.rip,uTip:U.tip,uMid:U.mid,uRoot:U.root,uShadow:U.shadow,fogColor:{value:S.scene.fog.color},fogNear:S.fogN,fogFar:S.fogF},
    vertexShader:`uniform float uTime,uWind;uniform vec4 uTouch,uRip;varying float vH;varying vec3 vC;varying float vD;varying float vG;varying vec2 vXZ;varying float vS;
    void main(){float hg=position.y;vH=hg;
      vec4 wp=modelMatrix*instanceMatrix*vec4(position,1.);float bl=length(instanceMatrix[1].xyz);
      float w=sin(wp.x*.18+uTime*1.3)+.7*sin(wp.z*.15+uTime*.9+wp.x*.07);float gust=smoothstep(-.3,1.8,w);vG=gust;
      float b=(.1+gust*.5)*uWind*hg*hg*bl;
      wp.x+=b*.8+sin(uTime*2.4+wp.z*2.1+wp.x)*.025*hg*bl;wp.z+=b*.45;wp.y-=b*b*.5;
      vec2 dv=wp.xz-uTouch.xz;float dd=length(dv)+.001;float push=uTouch.w*max(0.,1.-dd/1.4);push*=push;
      float rt=uTime-uRip.z;vec2 rv=wp.xz-uRip.xy;float rd=length(rv)+.001;float ring=rt>0.?exp(-pow(rd-rt*4.,2.)*2.5)*exp(-rt*1.3)*uRip.w:0.;
      wp.xz+=(dv/dd*push+rv/rd*ring*.7)*hg*.45;wp.y-=push*hg*.1;
      #ifdef USE_INSTANCING_COLOR
      vC=instanceColor;
      #else
      vC=vec3(1.);
      #endif
      // blades leaning toward the sun catch more light
      vec3 fw=normalize(mat3(modelMatrix*instanceMatrix)*vec3(0.,0.,1.));vS=clamp(dot(fw.xz,normalize(vec2(-.8,-.5)))*.5+.5,0.,1.);
      vXZ=wp.xz;vec4 mv=viewMatrix*wp;vD=-mv.z;gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`uniform vec3 uTip,uMid,uRoot,fogColor;uniform float fogNear,fogFar;uniform vec4 uShadow;varying float vH;varying vec3 vC;varying float vD;varying float vG;varying vec2 vXZ;varying float vS;
    void main(){vec3 c=mix(uRoot,uMid*vC,smoothstep(0.,.55,vH));c=mix(c,uTip*vC,smoothstep(.5,1.,vH));
      c*=.9+.22*vS*vH;c+=vec3(.07,.07,.02)*vG*vH;
      float sd=length(vXZ-uShadow.xy);c*=mix(1.,.7,(1.-smoothstep(uShadow.z*.55,uShadow.z,sd))*uShadow.w);
      float f=smoothstep(fogNear,fogFar,vD);gl_FragColor=vec4(mix(c,fogColor,f),1.);
      #include <encodings_fragment>
    }`});
  const im=new T.InstancedMesh(g,mat,NG);im.frustumCulled=false;
  const M=new T.Matrix4(),Q=new T.Quaternion(),P=new T.Vector3(),SC=new T.Vector3(),E=new T.Euler(),c=new T.Color(),r=rng(41);
  const yel=new T.Color(0xFFF0A8),cool=new T.Color(0xB8E0B0);let n=0,tries=0;
  while(n<NG&&tries<NG*3){tries++;
    // tufts: 5-9 blades fanning out from one root, denser near the tree
    const R=r()<.55?1+Math.sqrt(r())*9.5:9+Math.pow(r(),1.25)*26;const a=r()*TAU;const cx=Math.cos(a)*R,cz=Math.sin(a)*R;
    const pdc=pathDist(cx,cz);if(R<1.1||pdc<.5||riverD(cx,cz)<.25)continue;
    const k=nz(cx*1.5,cz*1.5),k2=nz(cx*.6+9,cz*.6);const th=(lerp(.38,.5,h)+Math.max(0,k)*.16)*(1+Math.min(R,22)*.022)*(1-.5*(1-smooth(.5,1.4,pdc)));
    const tc=c.setRGB(1,1,1).lerp(k2>.25?yel:cool,Math.min(.45,Math.abs(k2)*.35)).clone();
    const nb=5+Math.floor(r()*5);
    for(let b=0;b<nb&&n<NG;b++){const ba=r()*TAU,off=r()*.09;const x=cx+Math.cos(ba)*off,z=cz+Math.sin(ba)*off;
      E.set(0,ba+Math.PI/2+(r()-.5)*.6,0,'YXZ');E.x=-(.12+r()*.3);Q.setFromEuler(E);
      const bh=th*(.6+r()*.6);P.set(x,hgt(x,z)-.01,z);SC.set(.8+r()*.6,bh,bh);M.compose(P,Q,SC);im.setMatrixAt(n,M);
      c.copy(tc).multiplyScalar(.93+r()*.12);im.setColorAt(n,c);n++}}
  im.count=n;S.scene.add(im);S.disp.push(g,mat);
}
// props near the camera dissolve (dithered) so a pine never blocks the view while orbiting
const CAMU={value:new T.Vector3(0,8,15)};
function camFade(m,d){m.onBeforeCompile=sh=>{sh.uniforms.uCam=CAMU;sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vFW;').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvFW=(modelMatrix*vec4(transformed,1.)).xyz;\n#ifdef USE_INSTANCING\nvFW=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;\n#endif');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vFW;uniform vec3 uCam;').replace('void main() {','void main() {\n float cfd=distance(vFW,uCam);float cfl=max('+d.toFixed(1)+',length(uCam)+1.);float cfk=smoothstep(cfl-5.,cfl,cfd);if(cfk<fract(dot(gl_FragCoord.xy,vec2(.7548,.5698))*7.13))discard;')};m.customProgramCacheKey=()=>'cf'+d}
function natureProps(S,h){
  const sc=S.scene,r=rng(91);
  // pines: stacked jagged cones in one instanced mesh
  const parts=[];const trunk=new T.CylinderGeometry(.12,.18,1.2,6);trunk.translate(0,.6,0);parts.push([trunk,0x6B4A35,0x6B4A35]);
  for(let k=0;k<5;k++){const rr=1.15-k*.2,hh=1.3-k*.1;const cg=new T.ConeGeometry(rr,hh,10,1);cg.translate(0,1.05+k*.62+hh/2,0);
    const pp=cg.attributes.position;for(let i=0;i<pp.count;i++){if(pp.getY(i)<1.05+k*.62+.01){const a=Math.atan2(pp.getZ(i),pp.getX(i));const j=1+.14*Math.sin(a*5+k);pp.setX(i,pp.getX(i)*j);pp.setZ(i,pp.getZ(i)*j);pp.setY(i,pp.getY(i)-.12*Math.abs(Math.sin(a*5+k)))}}
    cg.computeVertexNormals();parts.push([cg,0x2F5A45,0x5E9455])}
  const pos=[],nor=[],cl=[];parts.forEach(([gg,c0,c1])=>{gg=gg.index?gg.toNonIndexed():gg;const p=gg.attributes.position,nn=gg.attributes.normal;const b=gg.boundingBox||(gg.computeBoundingBox(),gg.boundingBox);const A=new T.Color(c0),B=new T.Color(c1),cc=new T.Color();
    for(let i=0;i<p.count;i++){pos.push(p.getX(i),p.getY(i),p.getZ(i));nor.push(nn.getX(i),nn.getY(i),nn.getZ(i));cc.copy(A).lerp(B,clamp((p.getY(i)-b.min.y)/(b.max.y-b.min.y),0,1));cl.push(cc.r,cc.g,cc.b)}});
  const pg=new T.BufferGeometry();pg.setAttribute('position',new T.Float32BufferAttribute(pos,3));pg.setAttribute('normal',new T.Float32BufferAttribute(nor,3));pg.setAttribute('color',new T.Float32BufferAttribute(cl,3));
  const pm=new T.MeshLambertMaterial({vertexColors:true,flatShading:true});camFade(pm,9);
  const NP=170,pines=new T.InstancedMesh(pg,pm,NP);const M=new T.Matrix4(),Q=new T.Quaternion(),P=new T.Vector3(),SC=new T.Vector3();let n=0;
  while(n<NP){const a=r()*TAU,R=n<70?17+r()*22:39+Math.pow(r(),.8)*80;let x=Math.cos(a)*R,z=Math.sin(a)*R;
    // keep the opening view toward the tree clear, cluster the rest in groves
    if(pathDist(x,z)<2.5||riverD(x,z)<1.2)continue;if(z>0&&Math.abs(x)<10)continue;
    const s=(1.1+r()*1.1)*lerp(.85,1.1,h);Q.setFromAxisAngle(new T.Vector3(0,1,0),r()*TAU);P.set(x,hgt(x,z)-.1,z);SC.set(s,s*(1+r()*.35),s);M.compose(P,Q,SC);pines.setMatrixAt(n++,M)}
  pines.castShadow=false;sc.add(pines);S.codePines=pines;S.disp.push(pg,pm);
  // rocks and a few big cliff stones, low-poly and warm grey
  const rg=new T.IcosahedronGeometry(1,1);const rp=rg.attributes.position;const rv=rng(3);
  for(let i=0;i<rp.count;i++){const v=new T.Vector3(rp.getX(i),rp.getY(i),rp.getZ(i));const j=.78+Math.abs(Math.sin(v.x*3.1+v.y*2.3)*Math.cos(v.z*2.7))*.4;v.multiplyScalar(j);v.y=Math.max(v.y,-.35);rp.setXYZ(i,v.x,v.y,v.z)}
  rg.computeVertexNormals();const rcl=[];const top=new T.Color(0xE4DCC8),bot=new T.Color(0x9A9080);for(let i=0;i<rp.count;i++){const c=bot.clone().lerp(top,clamp((rp.getY(i)+.35)/1.35,0,1));rcl.push(c.r,c.g,c.b)}
  rg.setAttribute('color',new T.Float32BufferAttribute(rcl,3));
  const rm=new T.MeshLambertMaterial({vertexColors:true,flatShading:true});camFade(rm,6);const NR=34,rocks=new T.InstancedMesh(rg,rm,NR);n=0;
  while(n<NR){const big=n<8;const a=r()*TAU,R=big?24+r()*10:6.5+r()*16;const x=Math.cos(a)*R,z=Math.sin(a)*R;if(pathDist(x,z)<1.4||riverD(x,z)<.5)continue;if(!big&&z>2&&Math.abs(x)<4)continue;
    const s=big?2.2+r()*2.6:.25+r()*.55;Q.setFromEuler(new T.Euler(r()*.4,r()*TAU,r()*.3));P.set(x,hgt(x,z)-s*.15,z);SC.set(s*(1+r()*.6),s*(big?1.2+r():.7+r()*.4),s);M.compose(P,Q,SC);rocks.setMatrixAt(n++,M)}
  rocks.castShadow=true;rocks.receiveShadow=true;sc.add(rocks);S.disp.push(rg,rm);
  // painted clouds
  const cc=document.createElement('canvas');cc.width=256;cc.height=128;const x=cc.getContext('2d');
  [[70,80,40],[120,62,52],[175,78,38],[95,92,34],[150,90,36]].forEach(([px,py,rr])=>{const gr=x.createRadialGradient(px,py-rr*.3,rr*.2,px,py,rr);gr.addColorStop(0,'#fff');gr.addColorStop(.75,'#F4F7FB');gr.addColorStop(1,'#E6EDF5'+'00');x.fillStyle=gr;x.beginPath();x.arc(px,py,rr,0,TAU);x.fill()});
  x.globalCompositeOperation='source-atop';const sh=x.createLinearGradient(0,40,0,128);sh.addColorStop(0,'#fff0');sh.addColorStop(1,'#B9C8DC88');x.fillStyle=sh;x.fillRect(0,0,256,128);
  const ct=new T.CanvasTexture(cc);ct.encoding=T.sRGBEncoding;S.disp.push(ct);S.clouds=[];
  for(let i=0;i<9;i++){const m=new T.Sprite(new T.SpriteMaterial({map:ct,transparent:true,depthWrite:false,fog:false}));const a=r()*TAU;const CR=110+r()*40;m.position.set(Math.cos(a)*CR,34+r()*16,Math.sin(a)*CR);m.scale.set(50+r()*30,24+r()*10,1);sc.add(m);S.clouds.push({g:m,a,sp:.004+r()*.004,R:CR})}
}

/* ---------- Quaternius Stylized Nature MegaKit (CC0) props, instanced ---------- */
let KIT=null,GLP=null;const gltfL=()=>T.GLTFLoader?Promise.resolve():(GLP||(GLP=addScript('vendor/GLTFLoader.js')));
function loadKit(){return KIT||(KIT=gltfL().then(()=>fetch('m3d/kit.json')).then(r=>{if(!r.ok)throw 0;return r.json()}).then(j=>new Promise((ok,no)=>{
  const s2=atob(j.b64),u=new Uint8Array(s2.length);for(let i=0;i<s2.length;i++)u[i]=s2.charCodeAt(i);
  new T.GLTFLoader().parse(u.buffer,'',gl=>{const out={},mats={};
    const matOf=m=>{if(mats[m.uuid])return mats[m.uuid];const leaf=m.alphaTest>0||m.transparent||/Leaves|Leaf|Flowers|Grass/.test(m.name);const tex=m.map;
      const L=new T.MeshLambertMaterial({map:tex,emissiveMap:tex,emissive:tex?0xffffff:0,emissiveIntensity:leaf?.55:.25,alphaTest:leaf?.45:0,side:leaf?T.DoubleSide:T.FrontSide});L.name=m.name;camFade(L,7);return mats[m.uuid]=L};
    gl.scenes.forEach(sc=>{const top=sc.children[0];if(!top)return;sc.updateMatrixWorld(true);const parts=[];
      sc.traverse(o=>{if(!o.isMesh)return;const g=new T.BufferGeometry();const src=o.geometry;
        ['position','normal','uv'].forEach(k=>{const a=src.attributes[k];if(!a)return;const n=a.itemSize,f=new Float32Array(a.count*n);for(let i=0;i<a.count;i++){f[i*n]=a.getX(i);if(n>1)f[i*n+1]=a.getY(i);if(n>2)f[i*n+2]=a.getZ(i)}g.setAttribute(k,new T.BufferAttribute(f,n))});
        if(src.index)g.setIndex(Array.from(src.index.array));g.applyMatrix4(o.matrixWorld);if(!g.attributes.normal)g.computeVertexNormals();
        (Array.isArray(o.material)?o.material:[o.material]).forEach(m=>parts.push({g,m:matOf(m)}))});
      const bb=new T.Box3();parts.forEach(p=>{p.g.computeBoundingBox();bb.union(p.g.boundingBox)});out[top.name]={parts,bb}});
    ok(out)},no)})).catch(e=>{console.warn('kit off',e);return null}))}
function kitPlace(S,K,name,list){const k=K[name];if(!k||!list.length)return;const ims=[];
  k.parts.forEach(p=>{const im=new T.InstancedMesh(p.g,p.m,list.length);list.forEach((M,i)=>im.setMatrixAt(i,M));im.castShadow=false;im.receiveShadow=true;S.scene.add(im);ims.push(im);S.disp.push(p.g)});
  (S.kitMeshes=S.kitMeshes||[]).push(...ims)}
function natureKit(S,h){loadKit().then(K=>{if(!K||S.dead)return;
  const r=rng(313),M=()=>new T.Matrix4(),Q=new T.Quaternion(),P=new T.Vector3(),V=new T.Vector3(),UP=new T.Vector3(0,1,0);
  const mat=(name,x,z,hgtW,yr,sink)=>{const k=K[name];const bh=k.bb.max.y-k.bb.min.y||1;const s=hgtW/bh;Q.setFromAxisAngle(UP,yr==null?r()*TAU:yr);P.set(x,hgt(x,z)-(sink||0)*hgtW-k.bb.min.y*s,z);V.set(s,s,s);return M().compose(P,Q,V)};
  const D=lerp(.18,1,smooth(0,.9,h)),dry=col(0xD9C27A,0xFFFFFF,smooth(.05,.85,h));
  new Set(Object.values(K).flatMap(k=>k.parts.map(p=>p.m))).forEach(m=>{if(/Leaves|Leaf|Flowers/.test(m.name)){m.color.copy(dry);m.emissive.copy(dry)}});
  const free=(x,z,pd,rd)=>pathDist(x,z)>pd&&riverD(x,z)>rd&&Math.hypot(x-2.7,z-3.1)>1.1&&Math.hypot(x+2.5,z-3)>.9;
  const bucket={};const add=(n,m)=>(bucket[n]=bucket[n]||[]).push(m);
  // forest: MegaKit pines and broadleaf trees replace the code pines
  if(S.codePines)S.codePines.visible=false;
  const PN=['Pine_1','Pine_2','Pine_4','Pine_5'],BL=['CommonTree_1','CommonTree_3','CommonTree_5'];let n=0,tries=0;
  while(n<150*D&&tries<3000){tries++;const inner=n<60;const a=r()*TAU,R=inner?16+r()*16:32+Math.pow(r(),.8)*85;const x=Math.cos(a)*R,z=Math.sin(a)*R;
    if(!free(x,z,2.6,1.4))continue;if(z>0&&Math.abs(x)<9&&R<30)continue;
    const broad=inner?r()<.45:r()<.2;const nm=broad?BL[Math.floor(r()*BL.length)]:PN[Math.floor(r()*PN.length)];
    add(nm,mat(nm,x,z,(broad?5.5+r()*2.5:7+r()*5)*lerp(.85,1.08,h),null,.02));n++}
  // natural broadleaf trees replace the round background banyans around the meadow
  S.kitOn=1;S.noGrass=1;if(S.G)S.G.bgTrees.forEach(g=>g.visible=false);if(S.island)oakHero(S);
  for(let i=0,t=0;i<13*D&&t<800;t++){const a=r()*TAU,R=10.5+r()*7;const x=Math.cos(a)*R,z=Math.sin(a)*R;if(!free(x,z,2.2,1.4))continue;if(z>0&&Math.abs(x)<6)continue;const nm=BL[Math.floor(r()*BL.length)];add(nm,mat(nm,x,z,(4.6+r()*2)*lerp(.85,1.05,h),null,.02));i++}
  // bushes ring the meadow
  for(let i=0,t=0;i<46*D&&t<900;t++){const a=r()*TAU,R=8.6+r()*12;const x=Math.cos(a)*R,z=Math.sin(a)*R;if(!free(x,z,1.2,.8))continue;
    const nm=r()<.4?'Bush_Common_Flowers':'Bush_Common';add(nm,mat(nm,x,z,.9+r()*.8));i++}
  // ferns, leafy plants and clover in soft patches
  const UND=[['Fern_1',.75,.3],['Plant_1_Big',.7,.25],['Fern_1',.55,.2],['Plant_1_Big',.5,.25]];
  for(let i=0,t=0;i<150*D&&t<2400;t++){const a=r()*TAU,R=3.4+Math.pow(r(),.7)*20;const x=Math.cos(a)*R,z=Math.sin(a)*R;if(!free(x,z,.85,.4))continue;
    if(nz(x*1.3+5,z*1.3)<-.1&&R>8.5)continue;const u=r(),k=UND[u<.3?0:u<.55?1:u<.75?2:3];add(k[0],mat(k[0],x,z,k[1]*(.8+r()*.5)));i++}
  // wildflower clumps
  for(let i=0,t=0;i<38*D*D&&t<1500;t++){const a=r()*TAU,R=5+r()*22;const x=Math.cos(a)*R,z=Math.sin(a)*R;if(!free(x,z,.9,.6))continue;if(nz(x*.9,z*.9-3)<.15)continue;
    const nm=r()<.5?'Flower_3_Group':'Flower_4_Group';add(nm,mat(nm,x,z,.3+r()*.16));i++}
  // tall wispy grass along the path and the river bank
  for(let i=0,t=0;i<120&&t<2500;t++){const x=-30+r()*60,z=-34+r()*70;const pd=pathDist(x,z),rd=riverD(x,z);
    if(!((pd>.75&&pd<1.6)||(rd>.15&&rd<1.4)))continue;if(S.noGrass)break;if(Math.hypot(x,z)<3)continue;add('Grass_Wispy_Tall',mat('Grass_Wispy_Tall',x,z,.55+r()*.35));i++}
  // stepping stones down the dirt path, pebbles by the water, medium rocks in the grass
  for(let i=0;i<PATH.length-1;i++){const [ax,az]=PATH[i],[bx,bz]=PATH[i+1];const L=Math.hypot(bx-ax,bz-az);for(let d=0;d<L;d+=1.05){const t=d/L;const x=ax+(bx-ax)*t+(r()-.5)*.35,z=az+(bz-az)*t+(r()-.5)*.35;if(Math.hypot(x,z)<4.2)continue;
    const nm='RockPath_Round_Small_'+(1+Math.floor(r()*3));const k=K[nm];if(!k)continue;const w=Math.max(k.bb.max.x-k.bb.min.x,k.bb.max.z-k.bb.min.z)||1;const s=(.55+r()*.25)/w;
    Q.setFromAxisAngle(UP,r()*TAU);P.set(x,hgt(x,z)-k.bb.min.y*s-.03,z);V.set(s,s,s);add(nm,M().compose(P,Q,V))}}
  for(let i=0,t=0;i<50&&t<2000;t++){const z=-34+r()*70,x=riverX(z)+(r()<.5?-1:1)*(2.2+r()*1.4);if(riverD(x,z)<0||Math.hypot(x,z)<9)continue;const nm=r()<.5?'Pebble_Round_1':'Pebble_Round_2';add(nm,mat(nm,x,z,.12+r()*.18,null,.2));i++}
  for(let i=0,t=0;i<26&&t<900;t++){const a=r()*TAU,R=6+r()*18;const x=Math.cos(a)*R,z=Math.sin(a)*R;if(!free(x,z,1.2,.6))continue;const nm='Rock_Medium_'+(1+Math.floor(r()*3));add(nm,mat(nm,x,z,.35+r()*.6,null,.15));i++}
  Object.keys(bucket).forEach(nm=>kitPlace(S,K,nm,bucket[nm]));
})}
/* code-built cliffs: stacked jagged rock columns with grassy caps, out on the hills */
function natureCliffs(S){const r=rng(57),parts=[];const side=new T.Color(0xB9A992),dark=new T.Color(0x8C7E6C),cap=new T.Color(0x7FAE4A),c=new T.Color();
  const pos=[],cols=[];
  const spots=[[-38,-46],[44,-40],[-60,8],[58,22],[-30,62],[18,-70],[66,-6],[-52,-34]];
  spots.forEach(([cx,cz])=>{const base=hgt(cx,cz);const N=4+Math.floor(r()*4);
    for(let i=0;i<N;i++){const w=2.2+r()*3,ht=7+r()*12,x=cx+(r()-.5)*9,z=cz+(r()-.5)*9;const g=new T.CylinderGeometry(w*(.75+r()*.2),w,ht,6+Math.floor(r()*3),3);
      const p=g.attributes.position;for(let k=0;k<p.count;k++){const y=p.getY(k),a=Math.atan2(p.getZ(k),p.getX(k));const j=1+.22*Math.sin(a*3+y*.7+i)+.1*Math.sin(a*7-y);if(Math.abs(y)<ht/2-.01){p.setX(k,p.getX(k)*j);p.setZ(k,p.getZ(k)*j)}}
      g.translate(x,base+ht/2-1.5,z);const ng=g.toNonIndexed();ng.computeVertexNormals();const pp=ng.attributes.position,nn=ng.attributes.normal;
      for(let k=0;k<pp.count;k++){pos.push(pp.getX(k),pp.getY(k),pp.getZ(k));const up=nn.getY(k);if(up>.6)c.copy(cap);else{c.copy(dark).lerp(side,clamp((pp.getY(k)-base)/ht,0,1)*.8+.2*Math.sin(pp.getY(k)*1.7));}cols.push(c.r,c.g,c.b)}
      g.dispose();ng.dispose()}});
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(cols,3));g.computeVertexNormals();
  const m=new T.MeshLambertMaterial({vertexColors:true,flatShading:true});camFade(m,9);const mesh=new T.Mesh(g,m);S.scene.add(mesh);S.disp.push(g,m)}

/* ---------- scene build ---------- */
function build(opts){
  const S={opts,objs:[],tags:[],birds:[],flies:[],leaves:[],sprites:[],disp:[]};
  const c=opts.count,h=clamp(c/25,0,1),sad=h<.2;S.h=h;
  const mon=opts.month;const season=mon>=2&&mon<=3?'spring':mon>=5&&mon<=7?'monsoon':mon>=8&&mon<=9?'autumn':'base';
  const scene=new T.Scene();S.scene=scene;
  const U={time:{value:0},wind:{value:1},touch:{value:new T.Vector4(0,0,0,0)},rip:{value:new T.Vector4(0,0,-99,0)}};S.U=U;const G=!!opts.game;
  const skyT=G?col(0x86B4DE,0x6FA6E0,smooth(0,.9,h)).getStyle():col(0xA9AEB8,0xB3A6CC,h).getStyle(),skyM=G?col(0xC9DCE6,0xB4D7EE,smooth(0,.9,h)).getStyle():col(0xC9C8CB,0xD8C2D6,h).getStyle(),skyB=G?col(0xE2D5B4,0xD9E9EE,smooth(0,.9,h)).getStyle():col(0xDCD8D0,0xF2D9CC,h).getStyle();
  scene.background=skyTex(skyT,skyM,skyB);S.disp.push(scene.background);
  scene.fog=G?new T.Fog(new T.Color(skyB),17,44):new T.Fog(new T.Color(skyB),22,48);

  const hemi=G?new T.HemisphereLight(col(0xD9E2EA,0xE4EEF6,h),col(0x6F6A4A,0x5B7E36,h),.9):new T.HemisphereLight(col(0xD8D8DC,0xF3E6F0,h),col(0x7D7656,0x5E8A3C,h),.95);scene.add(hemi);
  const sun=new T.DirectionalLight(col(0xFFF4E0,0xFFE9CF,h),lerp(.9,1.45,h));sun.position.set(-7,10,4);if(G){sun.position.set(-8,9,-5);sun.color.set(col(0xFFE7C2,0xFFDDA8,h));sun.intensity=lerp(1.2,1.6,h)}sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-7,right:7,top:7,bottom:-7,near:1,far:30});sun.shadow.bias=-.0015;sun.shadow.radius=3;
  scene.add(sun);

  const grassCol=G?col(0xC2AE68,0x74B440,smooth(0,.85,h)):col(0xA9A86A,0x79A847,Math.pow(h,.7)),grassDark=G?col(0x5E8A36,0x3F8A2E,Math.pow(h,.7)):col(0xA09D63,0x6F9F42,Math.pow(h,.7));
  let gMat=new T.MeshLambertMaterial({color:grassCol});
  if(G){const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');const gr=rng(5);
    x.fillStyle=grassCol.getStyle();x.fillRect(0,0,256,256);
    const blot=(cc,n,r0,r1,a)=>{for(let i=0;i<n;i++){const px=gr()*256,py=gr()*256,rr=r0+gr()*(r1-r0);for(const [ox,oy] of [[0,0],[256,0],[-256,0],[0,256],[0,-256]]){const g2=x.createRadialGradient(px+ox,py+oy,0,px+ox,py+oy,rr);g2.addColorStop(0,cc+a+')');g2.addColorStop(1,cc+'0)');x.fillStyle=g2;x.fillRect(px+ox-rr,py+oy-rr,rr*2,rr*2)}}};
    const dk=grassDark,lt=col(0xD2D97E,0xCDEB74,h);blot(`rgba(${dk.r*255|0},${dk.g*255|0},${dk.b*255|0},`,26,20,60,.55);blot(`rgba(${lt.r*255|0},${lt.g*255|0},${lt.b*255|0},`,22,16,50,.5);
    // tiny clover and flower specks
    for(let i=0;i<900;i++){x.fillStyle=gr()<.85?`rgba(${dk.r*200|0},${dk.g*230|0},${dk.b*200|0},.5)`:(h>.15?['#fff','#F8D84A','#F6A8CC'][i%3]:'#E8E2B0');x.fillRect(gr()*256,gr()*256,gr()<.8?2:3,2)}
    const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(14,14);t.anisotropy=4;S.disp.push(t);gMat=new T.MeshLambertMaterial({map:t})}
  const r=rng(7);
  if(G){S.island=(opts.painted?window.getPaintedIsland:window.getHanuIsland)(U,!!opts.unity);
    if(opts.unity)scene.background=null;
    const morning=opts.sky==='morning',night=opts.sky==='night';
    if(S.island.uni.valley)S.island.uni.valley.value=+!!opts.valley;
    S.island.uni.night.value=+night;S.island.uni.dawn.value=+morning;
    if(morning||night){
      hemi.color.set(night?0x8baeff:0xffd4b1);hemi.groundColor.set(night?0x574677:0x977181);
      hemi.intensity=night?.48:1.04;sun.color.set(night?0x9dbfff:0xffae61);
      sun.intensity=night?.87:1.75;sun.position.set(7,morning?3:6,-7);
      scene.fog.color.set(night?0x252b53:0xffc99d);
    }
    scene.add(S.island.scene);S.clouds=[]}else{const ground=new T.Mesh(new T.CircleGeometry(48,48),gMat);ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);}
  // gentle hills
  const hillM=new T.MeshLambertMaterial({color:grassCol,flatShading:false});
  for(let i=0;i<(G?0:9);i++){const a=r()*TAU,d=11+r()*14,s=2+r()*4;const m=new T.Mesh(new T.SphereGeometry(1,18,10),hillM);m.scale.set(s*1.6,s*.45,s);m.position.set(Math.cos(a)*d,-s*.12,Math.sin(a)*d);m.receiveShadow=true;scene.add(m)}
  // path of stepping stones toward the camera side
  const stoneM=new T.MeshLambertMaterial({color:0xC9C3B6,flatShading:true});
  for(let i=0;i<5;i++){const m=new T.Mesh(new T.CylinderGeometry(.32+r()*.1,.36,.1,7),stoneM);m.position.set(Math.sin(i*.7)*.5+.4,.04,2+i*1.05);m.rotation.y=r()*3;m.receiveShadow=true;scene.add(m)}

  // background trees ring (stacked cones + round crowns), chunky and flat-shaded
  const coneM=new T.MeshLambertMaterial({color:col(0x4E6660,0x24534E,h)});
  const roundM=new T.MeshLambertMaterial({color:col(0x77845A,0x4E8B45,h)});
  const roundM2=new T.MeshLambertMaterial({color:col(0x868F62,0x5E9C4D,h)});
  const trunkM=new T.MeshLambertMaterial({color:0x6E5546});
  const SPH=new T.SphereGeometry(1,20,14);
  for(let i=0;i<(G?0:16);i++){const a=i/16*TAU+r()*.3,d=10.5+r()*7;const g=new T.Group();g.position.set(Math.cos(a)*d,0,Math.sin(a)*d);
    const s=1+r()*.8;const tk=new T.Mesh(new T.CylinderGeometry(.18,.25,1.4,6),trunkM);tk.position.y=.7;g.add(tk);
    if(i%3===0){tk.scale.y=.6;for(let k=0;k<3;k++){const cn=new T.Mesh(SPH,coneM);cn.scale.set(.95-k*.22,1.5-k*.15,.95-k*.22);cn.position.y=1.9+k*1.35;g.add(cn)}g.scale.y=1.25}
    else{for(let k=-1;k<=1;k+=2){const br=new T.Mesh(new T.CylinderGeometry(.07,.12,1.3,6),trunkM);br.position.set(k*.35,1.75,0);br.rotation.z=-k*.55;g.add(br)}
      [[0,2.6,0,1.15,roundM],[-.95,2.25,.1,.85,roundM2],[.95,2.3,-.1,.9,roundM2],[.3,3.3,.2,.8,roundM]].forEach(([x,y,z,s,m])=>{const b=new T.Mesh(SPH,m);b.scale.setScalar(s);b.position.set(x,y,z);g.add(b)})}
    g.scale.setScalar(s*lerp(.85,1.1,h));g.traverse(o=>{if(o.isMesh)o.castShadow=true});g.userData.ph=r()*6;g.userData.bg=1;S.objs.push(g);scene.add(g)}
  // bushes
  const bushM=new T.MeshLambertMaterial({color:col(0x95985E,0x6E9E43,h)});
  const nb=Math.round(lerp(3,10,h));
  for(let i=0;i<nb;i++){if(G){r();r();r();r();r();continue}const a=r()*TAU,d=4.6+r()*3.6;const g=new T.Group();g.position.set(Math.cos(a)*d,0,Math.sin(a)*d);
    for(let k=0;k<3;k++){const b=new T.Mesh(new T.SphereGeometry(.45-k*.08,16,10),bushM);b.position.set((k-1)*.38,.3-k*.03,(r()-.5)*.2);b.castShadow=true;g.add(b)}
    g.scale.setScalar(lerp(.7,1.15,h));scene.add(g)}

  // grass blades (instanced, swaying)
  const bladeG=new T.BufferGeometry();
  // both windings with an upward normal, so the back of a blade is lit like its front
  const gd=grassDark.toArray();
  if(!G){bladeG.setAttribute('position',new T.Float32BufferAttribute([-.05,0,0, .05,0,0, 0,1,0, .05,0,0, -.05,0,0, 0,1,0],3));
  bladeG.setAttribute('normal',new T.Float32BufferAttribute([0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0],3));
  bladeG.setAttribute('color',new T.Float32BufferAttribute([...gd,...gd,1,1,1,...gd,...gd,1,1,1],3));}
  else{ // a soft curved blade: 3 tapered segments that lean forward
    const ys=[0,.38,.72,1],ws=[.075,.062,.038,0],pos=[],nor=[],cl=[];const pt=(j,sd)=>[sd*ws[j],ys[j],.22*ys[j]*ys[j]];
    const cAt=j=>gd.map(v=>v+(1-v)*Math.pow(ys[j],1.3));
    const tri=(a,b,c2)=>{[a,b,c2].forEach(q=>{pos.push(...pt(q[0],q[1]));nor.push(0,1,0);cl.push(...cAt(q[0]))})};
    for(let j=0;j<3;j++){const quad=[[j,-1],[j,1],[j+1,1],[j+1,-1]];
      [[quad[0],quad[1],quad[2]],[quad[0],quad[2],quad[3]]].forEach(([a,b,c2])=>{tri(a,b,c2);tri(a,c2,b)})}
    bladeG.setAttribute('position',new T.Float32BufferAttribute(pos,3));bladeG.setAttribute('normal',new T.Float32BufferAttribute(nor,3));bladeG.setAttribute('color',new T.Float32BufferAttribute(cl,3));}
  const bladeM=swayMat(new T.MeshLambertMaterial({vertexColors:true}),.16,U);
  const NG=Math.round(G?lerp(3400,5200,h):lerp(450,2400,h));
  const grass=new T.InstancedMesh(bladeG,bladeM,NG);const M=new T.Matrix4(),Q=new T.Quaternion(),P=new T.Vector3(),SC=new T.Vector3(),E=new T.Euler();
  const tipA=G?col(0xB8CC6A,0xA6D65A,h):col(0xBDB57A,0x93BE55,h),tipB=G?col(0xD2D97E,0xCDEB74,h):col(0xCBC184,0xA9CC62,h);
  const GR=G?12:9.5;let tx=0,tz=0,tl=0;
  for(let i=0;i<NG;i++){let x,z,d;
    if(G&&r()<.65){if(tl<=0){do{tx=(r()*2-1)*GR;tz=(r()*2-1)*GR}while(Math.hypot(tx,tz)>GR||Math.hypot(tx,tz)<1);tl=6+r()*10}tl--;const a=r()*TAU,rr=Math.sqrt(r())*.32;x=tx+Math.cos(a)*rr;z=tz+Math.sin(a)*rr;d=Math.hypot(x,z)}
    else do{x=(r()*2-1)*GR;z=(r()*2-1)*GR;d=Math.hypot(x,z)}while(d>GR||d<.75);
    const sh=(G?lerp(.32,.5,h):lerp(.2,.38,h))*(.6+r()*.8)*(1-d/(G?24:18));E.set((r()-.5)*.35,r()*TAU,(r()-.5)*.35);Q.setFromEuler(E);P.set(x,G?S.island.height(x,z):0,z);SC.set(G?1+r()*.8:1.4+r()*1.2,sh,G?sh:1);
    M.compose(P,Q,SC);grass.setMatrixAt(i,M);grass.setColorAt(i,tipA.clone().lerp(tipB,r()))}
  grass.receiveShadow=true;if(G){grass.dispose();queueMicrotask(()=>{if(!S.dead)oakHero(S)})}else scene.add(grass);

  // wildflowers in clumps: pink spikes, yellow "eye" flowers, white daisies, little blue ones
  const NF=Math.round((G?35:320)*h*h+(h>.12?8:0));
  if(NF>0){
    const types=G?[0xf697b7,0xffc653,0xfffefa,0x9dabff].map((c,i)=>({w:.25,g:meadowBloom(c,.36,.109),stem:.36})):[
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
      let x=Math.cos(a)*dd+(r()-.5)*1.2,z=Math.sin(a)*dd+(r()-.5)*1.2;
      if(G){const [cx,cz]=S.island.beds[i%2];x=cx+2.55*Math.sin(i*2.4);z=cz+1.82*Math.cos(i*1.8)}
      const sc=lerp(.6,1.15,h)*(.75+r()*.5);E.set(0,r()*TAU,0);Q.setFromEuler(E);P.set(x,G?S.island.height(x,z):0,z);SC.set(sc,sc*(.85+r()*.4),sc);
      if(!G||Math.hypot(x,z)>5.9)lists[ti].push(new T.Matrix4().compose(P,Q,SC))}
    types.forEach((t,ti)=>{const L=lists[ti];if(!L.length)return;
      const sg=new T.CylinderGeometry(G?.006:.012,G?.008:.016,t.stem,4);sg.translate(0,t.stem/2,0);
      const st=new T.InstancedMesh(sg,stemM,L.length),hd=new T.InstancedMesh(t.g,headM,L.length);
      L.forEach((m,i)=>{st.setMatrixAt(i,m);hd.setMatrixAt(i,m)});st.castShadow=hd.castShadow=true;scene.add(st,hd)});
  }
  // soft round mounds in the meadow (lighter green)
  const moundM=new T.MeshLambertMaterial({color:col(0xA6A46C,0x86B24E,h)});
  for(let i=0;i<(G?0:Math.round(lerp(4,12,h)));i++){const a=r()*TAU,d=3+r()*6.5,s=.35+r()*.45;const m=new T.Mesh(new T.SphereGeometry(1,18,10,0,TAU,0,Math.PI/2),moundM);m.scale.set(s,s*.8,s);m.position.set(Math.cos(a)*d,0,Math.sin(a)*d);m.castShadow=m.receiveShadow=true;scene.add(m)}

  /* ----- the journal tree ----- */
  const tree=new T.Group();scene.add(tree);S.tree=tree;
  const barkM=new T.MeshLambertMaterial({color:G?0x8E5A3E:0x7A5C48});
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
  const leafC=season==='autumn'?col(0xB8935A,0xF0A23C,h):season==='monsoon'?col(0x8E9A5C,0x3FA45A,h):G?col(0xA0A060,0x86C944,h):col(0x9A9C62,0x5E9A48,h);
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
  const hanuSprite=()=>{const hm=new T.SpriteMaterial({transparent:true});const hs=new T.Sprite(hm);hs.center.set(.5,0);hs.position.set(1.9,.02,1.5);scene.add(hs);S.hanu=hs;
    loadImg(opts.hanu).then(im=>{if(!im)return;const t=new T.Texture(im);t.encoding=T.sRGBEncoding;t.needsUpdate=true;hm.map=t;hm.needsUpdate=true;S.disp.push(t);const H=1.55;hs.scale.set(H*im.width/im.height,H,1)})};
  if(opts.hanu&&!(G&&opts.hanu3d))hanuSprite();
  if(opts.hanu&&!(G&&opts.hanu3d)){const hsh=new T.Mesh(new T.PlaneGeometry(1.1,.7),shM);hsh.rotation.x=-Math.PI/2;hsh.position.set(1.9,.03,1.5);scene.add(hsh)}
  S.hanuSprite=hanuSprite;S.shM=shM;

  /* ----- birds: they come either way; on a happy tree they stay ----- */
  const nBirds=Math.max(1,Math.round(lerp(1,6,h)));const stay=h<.2?0:Math.max(1,Math.round(lerp(0,nBirds,Math.min(1,(h-.15)/.6))));
  const bcol=[0x5FA8E8,0xF3C33B,0xE9745A,0x7BCB8C,0xB58AE0,0xF29BC0];
  // perches: nest first, then canopy tops, then branch tips, then the ground
  const perches=[nestP.clone().add(new T.Vector3(0,.1,0))];
  blobs.slice(0,6).forEach(b=>perches.push(b.p.clone().add(new T.Vector3(0,b.s*.95,0))));
  tips.forEach(t=>perches.push(t.clone().add(new T.Vector3(0,.12,0))));
  for(let i=0;i<nBirds;i++){const g=G?S.island.islandBird(i).bird:makeBird(bcol[i%bcol.length]);g.scale.setScalar(G?1.05:1.6);scene.add(g);
    const st={g,stay:i<stay,perch:perches[i===0?0:(1+(i*3)%(perches.length-1))],state:'away',t:-(i*2.2+.5),dur:1,from:new T.Vector3(),to:new T.Vector3(),ctl:new T.Vector3(),hop:0};
    g.position.set(30,8,-20);g.visible=false;S.birds.push(st)}

  // butterflies
  const nfly=G?0:h<.25?0:Math.round(lerp(1,7,(h-.25)/.75));
  const fcol=[0xF7D84A,0xF49AC1,0x8EC5FF,0xFFFFFF,0xF6A33B];
  for(let i=0;i<nfly;i++){const g=makeButterfly(fcol[i%fcol.length]);scene.add(g);S.flies.push({g,ph:i*1.9,cx:(r()-.5)*8,cz:(r()-.5)*8,rad:1.2+r()*2})}

  // falling leaves on a sad tree, petals on a happy one
  const NLv=sad?7:h>.55?10:3;
  const lvM=new T.MeshLambertMaterial({color:sad?0xC2A15A:(season==='autumn'?0xF0A23C:0xF8B8D4),side:T.DoubleSide});
  const lvG=new T.PlaneGeometry(.12,.08);
  for(let i=0;i<NLv;i++){const m=new T.Mesh(lvG,lvM);scene.add(m);S.leaves.push({m,t:r()*8,x:(r()-.5)*2.4,z:(r()-.5)*2.4,sp:.25+r()*.2})}

  // clouds
  const cloudM=new T.MeshLambertMaterial({color:0xffffff,emissive:0x8a7f86});if(!G)S.clouds=[];
  for(let i=0;i<(G?0:5);i++){const g=new T.Group();for(let k=0;k<4;k++){const b=new T.Mesh(new T.SphereGeometry(1.1-Math.abs(k-1.5)*.3,14,10),cloudM);b.position.set((k-1.5)*1.2,0,0);g.add(b)}
    const a=r()*TAU;g.position.set(Math.cos(a)*26,11+r()*5,Math.sin(a)*26);g.scale.setScalar(1+r());scene.add(g);S.clouds.push({g,a,sp:.01+r()*.01})}

  U.wind.value=lerp(.7,1,h);
  if(G)gameify(S);
  return S;
}

/* ---------- game mode: real 3D models, light, pollen, flock and tap toys ---------- */
const MODELS={};
function loadModel(n){
  return MODELS[n]||(MODELS[n]=Promise.all([fetch('m3d/'+n+'.json').then(r=>{if(!r.ok)throw new Error(n);return r.json()}).then(j=>{const s=atob(j.b64),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u.buffer}),loadImg('m3d/'+n+'.webp')]).then(([b,img])=>{
    // compact format: nv, ni, bbox min/max, u16 positions, u16 uvs, u16 indices, i8 normals
    const hd=new Uint32Array(b,0,2),nv=hd[0],ni=hd[1],mm=new Float32Array(b,8,6);let o=32;
    const pq=new Uint16Array(b,o,nv*3);o+=nv*6;const uq=new Uint16Array(b,o,nv*2);o+=nv*4;const ix=new Uint16Array(b,o,ni);o+=ni*2;const nq=new Int8Array(b,o,nv*3);
    const p=new Float32Array(nv*3),uv=new Float32Array(nv*2),nn=new Float32Array(nv*3);
    for(let i=0;i<nv*3;i++){const k=i%3;p[i]=mm[k]+pq[i]/65535*(mm[3+k]-mm[k]);nn[i]=nq[i]/127}
    for(let i=0;i<nv*2;i++)uv[i]=uq[i]/65535;
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.BufferAttribute(nn,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex(new T.BufferAttribute(ix,1));
    g.computeBoundingBox();g.computeBoundingSphere();
    let tex=null;if(img){tex=new T.Texture(img);tex.encoding=T.sRGBEncoding;tex.flipY=false;tex.anisotropy=4;tex.needsUpdate=true}
    return {g,tex,img,min:[mm[0],mm[1],mm[2]],max:[mm[3],mm[4],mm[5]]};
  }).catch(()=>null));
}
// the models carry baked soft light; a little scene light on top keeps them part of the meadow
function modelMesh(m,height,glow){
  const mat=new T.MeshLambertMaterial({map:m.tex,emissiveMap:m.tex,emissive:0xffffff,emissiveIntensity:glow==null?.45:glow});
  const mesh=new T.Mesh(m.g,mat);const s=height/(m.max[1]-m.min[1]);mesh.scale.setScalar(s);mesh.position.y=-m.min[1]*s;
  mesh.castShadow=true;mesh.receiveShadow=false;return mesh;
}
function glowTex(r,g,b){const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');
  const gr=x.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,`rgba(${r},${g},${b},1)`);gr.addColorStop(.35,`rgba(${r},${g},${b},.45)`);gr.addColorStop(1,`rgba(${r},${g},${b},0)`);
  x.fillStyle=gr;x.fillRect(0,0,64,64);return new T.CanvasTexture(c)}
function heartTex(){const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');
  x.fillStyle='#FF6FA5';x.beginPath();x.moveTo(32,54);x.bezierCurveTo(4,36,6,10,22,10);x.bezierCurveTo(28,10,32,16,32,20);x.bezierCurveTo(32,16,36,10,42,10);x.bezierCurveTo(58,10,60,36,32,54);x.fill();
  x.fillStyle='#fff8';x.beginPath();x.ellipse(21,20,5,3.5,-.6,0,TAU);x.fill();const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;return t}

/* ---------- focus flowers: every finished focus session blooms around the hero tree ---------- */
// tier by minutes: 0 bud (<20), 1 daisy (20-35), 2 marigold (36-50), 3 lotus (>50)
const ftier=m=>m<20?0:m<=35?1:m<=50?2:3;
function petal(w,l,t){const g=new T.SphereGeometry(1,8,6);g.scale(w,t,l);g.translate(0,0,l*.9);return g}
function ring(parts,n,mk,rad,y,tilt,c,off){for(let i=0;i<n;i++){const g=mk();g.rotateX(-tilt);g.rotateY(i/n*TAU+(off||0));g.translate(0,y,0);if(rad)g.translate(Math.sin(i/n*TAU+(off||0))*rad,0,Math.cos(i/n*TAU+(off||0))*rad);parts.push([g,0,0,0,c])}}
function stemParts(h,parts){const s=new T.CylinderGeometry(.016,.026,h,5);s.translate(0,h/2,0);parts.push([s,0,0,0,0x4F8A3A]);
  const l=petal(.05,.11,.012);l.rotateX(-.5);l.rotateY(.6);parts.push([l,0,h*.3,0,0x5E9C44]);const l2=petal(.045,.1,.012);l2.rotateX(-.6);l2.rotateY(3.6);parts.push([l2,0,h*.45,0,0x5E9C44])}
// Six cupped petals with the proportions of the island daisies.
function meadowBloom(color,h,w,stem=false){
  const parts=[];
  if(stem)parts.push([new T.CylinderGeometry(.006,.009,h,5),0,h/2,0,0x759138]);
  for(let i=0;i<6;i++){
    const a=TAU*i/6;
    const g=new T.IcosahedronGeometry(1,1);
    g.scale(w*.31,.018,w*.75);g.rotateX(-.47);g.rotateY(a);
    parts.push([g,.61*w*Math.sin(a),h,.61*w*Math.cos(a),color])
  }
  parts.push([new T.IcosahedronGeometry(w*.25,1),0,h+.007,0,0xffcf46]);
  return merge(parts)
}
function flowerGeos(){return [0xff6388,0x9861ef,0xff9327,0xed419b].map((c,i)=>meadowBloom(c,.35+i*.03,.125+i*.008,true))}
function focusGarden(S){const G=S.G,list=S.opts.flowers||[];G.flowers=[];if(!list.length)return;
  const geos=flowerGeos(),mat=new T.MeshLambertMaterial({vertexColors:true,emissive:0x2A2420});geos.forEach(g=>S.disp.push(g));S.disp.push(mat);
  const glowM=new T.SpriteMaterial({map:G.glowW,color:0xFFC9DD,transparent:true,opacity:.55,depthWrite:false,blending:T.AdditiveBlending});S.disp.push(glowM);
  const r=rng(77),N=list.length;
  const SC=[1.1,1.22,1.34,1.46];
  list.forEach((f,i)=>{
    const tr=ftier(f.mins),a=i*2.39996+r()*.12;
    const rad=Math.sqrt(i)*Math.min(.32,2.12/Math.sqrt(N));
    const x=-29+Math.cos(a)*rad,z=41+Math.sin(a)*rad*.83;
    const s=SC[tr]*(.9+r()*.2);
    const m=new T.Mesh(geos[tr],mat);m.position.set(x,S.island.height(x,z),z);m.rotation.y=r()*TAU;m.scale.setScalar(.001);m.castShadow=tr>1;m.userData.flower=f;
    if(tr===3){const gl=new T.Sprite(glowM);gl.position.set(0,.44,0);gl.scale.setScalar(.9);m.add(gl)}
    S.scene.add(m);G.flowers.push({g:m,s,t:-(.5+i*Math.min(.05,2.4/N)),ph:r()*TAU})})}
function flowerStep(S,dt,now){const F=S.G&&S.G.flowers;if(!F)return;
  F.forEach(f=>{f.t+=dt;const p=clamp(f.t/.7,0,1);const k=p<1?(1-Math.pow(1-p,3))*(1+.18*Math.sin(p*Math.PI)):1;f.g.scale.setScalar(Math.max(.001,f.s*k));
    f.g.rotation.z=Math.sin(now*1.3+f.ph+f.g.position.x*.4)*.18*S.U.wind.value;f.g.rotation.x=Math.cos(now*1.1+f.ph)*.04})}

function addChests(S){
 const I=S.island;
 S.hintDelay=6;
 S.chests=[[-102,-24],[-42,68],[-50,-13],[38,-16],[57,68],[72,5.7]].map(([x,z],id)=>{
   while(I.trees.some(([a,b,r])=>Math.hypot(x-a,z-b)<r+2.5))x+=1.2;
   const g=new T.Group(),lid=new T.Group();S.scene.add(g);
   g.position.set(x,I.height(x,z)+.06,z);g.rotation.y=id===5?.22:Math.atan2(-x,-z);
   const gold=new T.MeshStandardMaterial({color:0xffbb38,emissive:0x774100,roughness:.42}),
   oak=new T.MeshStandardMaterial({color:0xb45626,emissive:0x411405}),dark=new T.MeshStandardMaterial({color:0x462135});
   function part(parent,m,w,h,d,x,y,z){
     const box=new T.Mesh(new T.BoxGeometry(w,h,d),m);
     box.position.set(x,y,z);parent.add(box)
   }
   part(g,oak,1.23,.62,.83,0,.36,0);
   part(g,dark,1.16,.04,.76,0,.68,0);
   for(const y of [.1,.62])part(g,gold,1.29,.078,.88,0,y,0);
   for(const x of [-.46,.46])part(g,gold,.095,.58,.87,x,.36,0);
   lid.position.set(0,.68,-.42);g.add(lid);
   for(const [x,w,m] of [[0,1.26,oak],[-.46,.11,gold],[.46,.11,gold]]){
     const top=new T.Mesh(new T.CylinderGeometry(.44,.44,w,16,1,false,0,Math.PI),m);
     top.rotation.z=Math.PI/2;top.position.set(x,0,.42);lid.add(top)
   }
   part(lid,gold,.27,.28,.09,0,-.01,.89);
   part(lid,dark,.07,.12,.025,0,-.02,.945);
   const open=!!S.opts.found[id];if(open)lid.rotation.x=-1.85;
   return {id,g,lid,open}
 })
}
function chestStep(S,r,H,dt){
 const el=r.canvas.parentElement;
 let btn=el.querySelector('.chestHint');
 if(!btn){
   btn=document.createElement('button');btn.className='chestHint';btn.hidden=true;
   btn.innerHTML='<svg width="26" height="26" viewBox="0 0 28 28"><path d="M14 2 25 24 14 19 3 24Z" fill="#ffca4c" stroke="#754319" stroke-width="2" stroke-linejoin="round"/></svg>';
   el.appendChild(btn)
 }
 btn.hidden=true;S.near=null;
 if(!H||H.sleeping||S.play?.flight||S.play?.phase)return;
 const pos=H.g.position;
 let target,dist=Infinity;
 for(const c of S.chests){
   if(c.id===5 && (pos.z>9.45||pos.z<3.75||Math.abs(pos.x-72)>2.55))continue;
   if(c.open){c.lid.rotation.x=Math.max(-1.85,c.lid.rotation.x-dt*5);continue}
   const d=Math.hypot(c.g.position.x-pos.x,c.g.position.z-pos.z);
   if(d<dist){dist=d;target=c}
 }
 if(!target)return;
 if(H.walking)S.hintDelay-=dt;
 const near=dist<4.4;
 if(!near&&(!H.walking||S.hintDelay>0))return;
 if(S.hintDelay< -3.2)S.hintDelay=14+Math.random()*12;
 const w=el.clientWidth,h=el.clientHeight;
 const mark=target.g.position.clone();mark.y+=1.55;mark.project(r.cam);
 let x=(1+mark.x)*w/2,y=(1-mark.y)*h/2,angle=Math.PI;
 if(near){
   S.near=target;
   if(dist<3&&!target.paused){H.walking=false;target.paused=true}
   if(dist>3.5)target.paused=false;
   btn.onclick=()=>openChest(S,target);
 }else if(mark.z>1||x<26||x>w-26||y<h*.38||y>h*.8){
   const delta=target.g.position.clone().sub(pos).applyQuaternion(r.cam.quaternion.clone().invert());
   angle=Math.atan2(delta.x,-delta.y);
   x=w*.5+Math.sin(angle)*w*.39;y=h*(.59-.19*Math.cos(angle))
 }
 btn.hidden=false;btn.disabled=!near;btn.setAttribute('aria-label',near?'Open hidden chest':'Treasure nearby');
 btn.style.cssText='left:'+clamp(x,26,w-26)+'px;top:'+clamp(y,h*.37,h*.82)+'px;pointer-events:'+(near?'auto':'none');
 btn.firstChild.style.transform='rotate('+angle+'rad)'
}
function openChest(S,c){
 if(!c||c.open||S.near!==c)return;
 c.open=true;window.IslandBook?.mark(S,'treasure');S.G.hanu.walking=false;S.hintDelay=16;
 spawnSparks(S,c.g.position.clone().add(new T.Vector3(0,1,0)),0xffcb42,24);
 S.opts.onChest(c.id)
}

// A closed, flattened boulder. Only the crown carries lettering.
function setuRock(n,w){
  const geo=new T.SphereGeometry(1,48,32),v=geo.attributes.position,uv=geo.attributes.uv;
  const colors=[],gold=n===4,depth=[0,.89,.84,.78,.74][n],height=.54+n*.044;
  const shape=t=>Math.sign(t)*Math.pow(Math.abs(t),1.02-n*.085);
  for(let i=0;i<v.count;i++){
    const x=v.getX(i),y=v.getY(i),z=v.getZ(i),a=Math.atan2(z,x);
    const radius=1+Math.hypot(x,z)*(.031*Math.sin(3*a+n)+.019*Math.cos(5*a-n)+.011*Math.sin(9*a+y));
    const u=shape(x)*radius,b=shape(z)*radius;
    const level=Math.sign(y)*Math.pow(Math.abs(y),.62);
    const h=(level-1)*height*.5+.016*Math.sin(5*u+3*b)*Math.hypot(u,b);
    v.setXYZ(i,u*w*.5,h,b*w*depth*.5);
    uv.setXY(i,.5+.46*u,y>=0?.5-.46*b:.5-.46*Math.sign(b||1)*Math.sqrt(Math.max(0,1-x*x)));
    const tint=.66+.34*level+.035*Math.sin(14*x+9*z+6*y);
    colors.push(tint,tint,tint);
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
  const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
  const ctx=canvas.getContext('2d'),random=rng(918+n);
  ctx.fillStyle=['','#a5abb8','#c9aba0','#dabfa4','#ffbe45'][n];ctx.fillRect(0,0,512,512);
  for(let i=0;i<19000;i++){
    ctx.fillStyle=random()<.5?'#fff7dc21':'#45221714';
    ctx.fillRect(random()*512,random()*512,random()*3,random()*2);
  }
  ctx.font='bold 164px "Noto Sans Devanagari","Kohinoor Devanagari",sans-serif';
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle='#fff2c2';ctx.fillText('राम',256,264,278);
  ctx.fillStyle='#9d341b';ctx.fillText('राम',256,259,278);
  const tex=new T.CanvasTexture(canvas);tex.encoding=T.sRGBEncoding;tex.anisotropy=8;
  const mat=new T.MeshStandardMaterial({map:tex,vertexColors:true,roughness:gold?.32:.72,metalness:gold?.25:0,
    bumpMap:tex,bumpScale:.016,emissive:gold?0xff970c:0x000000,emissiveMap:tex,emissiveIntensity:.37});
  return {geo,mat,tex};
}
function setuFlowers(){
  const parts=[];
  for(const k of [-1,1]){
    const x=k*.83,z=-k*.5;
    for(let j=0;j<10;j++){
      const a=j*TAU/10,g=new T.SphereGeometry(1,8,5);
      g.scale(.044,.05,.086);g.rotateY(a);
      parts.push([g,x+.079*Math.sin(a),-.025,z+.079*Math.cos(a),j%2?0xff8108:0xffac09]);
    }
    parts.push([new T.SphereGeometry(.072,10,6),x,.007,z,0xb44907]);
  }
  return merge(parts);
}
// The map's 375px layout scaled into world units, heading out from the north beach.
function buildSetu(S){
  const list=S.opts.setu||[];
  // Keep the silhouette beyond the last earned stone on the southern horizon.
  const coast=new T.Group();S.scene.add(coast);coast.position.set(0,-3,340);
  // Unity already has offshore cliffs beyond the crossing.
  coast.visible=!S.opts.unity;
  const distant=new T.MeshBasicMaterial({color:S.opts.sky==='night'?0x191f38:0x818b9d,fog:false});
  const ridge=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),distant,23);
  const roofs=new T.InstancedMesh(new T.CylinderGeometry(.27,1,1,8),distant,11);
  for(let i=0;i<23;i++){
   const x=(i-11)*5,height=6+17*Math.exp(-x*x/390)+5*Math.sin(i*1.61);
   ridge.setMatrixAt(i,new T.Matrix4().makeScale(14,height,13).setPosition(x,0,Math.sin(i)*6))
  }
  for(let i=0;i<11;i++){
   const h=13+22*Math.exp(-Math.pow(i-5,2)/6)+3*Math.sin(i*4);
   roofs.setMatrixAt(i,new T.Matrix4().makeScale(3,h,3).setPosition((i-5)*4.6,h/2,0))
  }
  coast.add(ridge,roofs);

  if(!list.length)return;
  const unit=.029, start=127, x=0;
  const points=[new T.Vector3(x,S.island.height(x,start),start)];
  const types=new Map();
  list.forEach(({n,width,offset},i)=>{
    const w=width*unit;
    const p=new T.Vector3(x+offset*3.75*unit,-2.02,start+(i+1)*62*unit);
    points.push(p);
    if(!types.has(n)){
      const type=setuRock(n,w);
      S.disp.push(type.geo,type.mat,type.tex);
      if(n===4){
        type.petals=setuFlowers();
        type.paint=new T.MeshLambertMaterial({vertexColors:true});
        S.disp.push(type.petals,type.paint);
      }
      types.set(n,type);
    }
    const {geo,mat,petals,paint}=types.get(n),stone=new T.Mesh(geo,mat);
    if(i===list.length-1&&n===4)S.lastGold=stone;stone.position.copy(p);stone.rotation.y=.12*Math.sin(i*2.4);S.scene.add(stone);
    if(n===4){
      stone.add(new T.Mesh(petals,paint));
      const halo=new T.SpriteMaterial({map:S.G.glowO,blending:T.AdditiveBlending,transparent:true,opacity:.58,depthWrite:false});
      const light=new T.Sprite(halo);light.scale.set(4,2.6,1);light.position.y=.12;stone.add(light);S.disp.push(halo);
    }
  });
  S.setu=points;
}
function setuStep(S,H,x,z,step,dz){
  const path=S.setu;
  if(!path)return false;
  const start=path[0],p=H.g.position;
  if(!H.crossing){
    if(z<start.z||Math.abs(x-start.x)>1.55||dz<=0)return false;
    H.crossing={i:0,to:0,t:0};window.IslandBook?.mark(S,'setu');
  }
  const c=H.crossing;
  if(c.i===c.to){
    const next=c.i+(dz>0?1:-1);
    if(next<0){H.crossing=null;H.deck=null;return false}
    if(next>=path.length){H.walking=false;return true}
    c.to=next;c.t=0;
  }
  const a=path[c.i],b=path[c.to];
  c.t=Math.min(1,c.t+step/a.distanceTo(b));
  p.x=lerp(a.x,b.x,c.t);p.z=lerp(a.z,b.z,c.t);
  H.deck=lerp(a.y,b.y,c.t);
  H.setuHop=.49*Math.sin(Math.PI*c.t);
  if(c.t===1)c.i=c.to;
  return true;
}

function makeTroupe(S){
 const troupe=[];
 const sphere=new T.SphereGeometry(1,12,9),materials=new Map();
 function part(parent,c,x,y,z,w,h,d){
   if(!materials.has(c))materials.set(c,new T.MeshStandardMaterial({color:c}));
   const m=new T.Mesh(sphere,materials.get(c));m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m
 }
 for(let i=0;i<5;i++){
   const a=(i-2)*.69,x=-44+Math.sin(a)*2.2,z=-11+Math.cos(a)*1.65;
   const body=new T.Group(),fur=[0x874427,0xc57136,0x7c3b27,0xa05227,0x934926][i],cream=0xffcc8c;
   part(body,fur,0,.47,0,.235,.32,.21);part(body,cream,0,.46,.113,.18,.24,.125);
   part(body,fur,0,.93,0,.37,.344,.322);
   const arms=[];
   for(const side of [-1,1]){
     part(body,fur,side*.34,.94,.01,.146,.161,.077);
     part(body,0xf59376,side*.37,.94,.056,.09,.105,.046);
     part(body,cream,side*.118,.96,.222,.167,.18,.112);


     part(body,fur,side*.132,.203,0,.09,.185,.087);
     part(body,cream,side*.135,.072,.05,.104,.065,.139);
     const arm=new T.Group();arm.position.set(side*.189,.615,0);body.add(arm);
     part(arm,fur,0,-.16,0,.068,.198,.075);part(arm,cream,0,-.338,0,.085,.088,.081);
     arms.push(arm)
   }
   for(const k of [-1,1]){
    part(body,0xf38c75,k*.206,.868,.303,.057,.028,.018);
    part(body,0x3d231d,k*.126,1.056,.322,.06,.014,.013).rotation.z=-.25*k;
    part(body,0x492117,k*.114,.947,.341,.062,.081,.041);
    part(body,0x1f1016,k*.114,.957,.356,.051,.06,.034);
    part(body,0xffffff,k*.114-.02,.983,.389,.018,.019,.01);
    part(body,0xffffff,k*.114+.024,.935,.385,.008,.008,.005)
   }
   const scarf=i%2?0xe9932a:0x158e87;
   part(body,scarf,0,.618,.033,.267,.067,.248);
   part(body,scarf,.179,.523,.2,.057,.155,.052).rotation.z=.44;
   for(let j=-1;j<2;j++)part(body,fur,j*.066,1.254-.016*j*j,0,.074,.106,.085).rotation.z=-.54;
   if(i%2){
    for(let j=0;j<5;j++)part(body,0xfff4dc,.277+.063*Math.sin(j*1.257),1.154+.063*Math.cos(j*1.257),.201,.047,.048,.038);
    part(body,0xffb531,.277,1.154,.233,.042,.042,.027)
   }
   part(body,cream,0,.813,.294,.2,.114,.104);
   part(body,0x5b281e,0,.866,.395,.043,.026,.02);
   part(body,0x6b2624,0,.788,.397,.064,.034,.013);
   part(body,scarf,0,.67,0,.26,.066,.245);
   const tail=new T.CatmullRomCurve3([[0,.32,-.1],[.3,.25,-.32],[.54,.38,-.36],[.56,.7,-.28],[.45,.67,-.2]].map(p=>new T.Vector3(...p)));
   body.add(new T.Mesh(new T.TubeGeometry(tail,18,.035,6),materials.get(fur)));
   // Keep the arm pivots independent while batching all rigid details.
   const furMat=new T.MeshStandardMaterial({vertexColors:true});
   for(const joint of [body,...arms]){
    const pieces=[];
    for(const mesh of [...joint.children])if(mesh.isMesh){
     mesh.updateMatrix();pieces.push([mesh.geometry.clone().applyMatrix4(mesh.matrix),0,0,0,mesh.material.color]);
     joint.remove(mesh)
    }
    joint.add(new T.Mesh(merge(pieces),furMat))
   }
   body.position.set(x,0,z);body.scale.setScalar(.91+i%3*.09);S.scene.add(body);
   troupe.push({body,arms,y:S.island.height(x,z)})
 }
 return troupe
}
function flightCape(H){
 const geo=new T.PlaneGeometry(1,1,16,28),mat=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.78});
 const rgb=[];
 for(let j=0;j<=28;j++)for(let i=0;i<=16;i++){
   const edge=i===1||i===15||j===27;
   rgb.push(...new T.Color(edge?0xffc55b:0xc02126).toArray())
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 H.cape=new T.Mesh(geo,mat);H.cape.frustumCulled=false;H.g.add(H.cape)
}
function waveCape(H,t){
 const geo=H.cape.geometry,p=geo.attributes.position;
 for(let j=0;j<=28;j++)for(let i=0;i<=16;i++){
   const v=j/28,u=i/8-1,wave=Math.sin(9*v-5*t+u*.86);
   p.setXYZ(j*17+i,u*(.275+v*.37)+.19*v*v*Math.sin(t*2.4-v*5),
     .83-v*(H.walking?.36:.7)+v*(.16*wave+.046*Math.cos(9*u+v*3-t*3)),
     -.19-v*(H.walking?2.21:1.37)+.065*v*Math.sin(9*u+2*t))
 }
 p.needsUpdate=true;geo.computeVertexNormals()
}
// The northeast trail forks at (45,-23). Keep the route elevation local
// to this scene so the cached island can also be reused after theme changes.
function addMountain(S){
 const origin=51,baseZ=-40,I=S.island,route=[],island=Object.create(I);
 let elevation=.53;
 S.island=island;
 const inside=(x,z)=>x>25&&x<75&&z< -23;
 const nearest=(x,z)=>{
  let distance=Infinity,p;
  for(const q of route){
   if(Math.abs(q.y-elevation)>1.2)continue;
   const d=(x-q.x)**2+(z-q.z)**2;
   if(d<distance){distance=d;p=q}
  }
  return {p,d:Math.sqrt(distance)}
 };
 island.height=(x,z)=>{
  if(!inside(x,z))return I.height(x,z);
  const {p,d}=nearest(x,z);
  if(!p||d>1.5)return I.height(x,z);
  let height=0,total=0;
  for(const q of route){
   if(Math.abs(q.y-p.y)>1.2)continue;
   const w=Math.max(0,1-(q.x-p.x)**2-(q.z-p.z)**2);
   height+=w*q.y;total+=w
  }
  return total?height/total:p.y
 };
 S.mountain={step(pos,x,z){
  const entering=!inside(pos.x,pos.z);
  if(entering&&!inside(x,z))return false;
  // Only the open end of the paving joins the meadow. Never snap a
  // walker coming from the beach to a switchback above the cave.
  if(entering){
   if(Math.abs(x-45)>1||pos.z< -23)return true;
   elevation=.53;
  }else if(z>=-23&&Math.abs(x-45)<1.2){
   elevation=.53;return false
  }
  const {p,d}=nearest(x,z);
  if(!p||d>1.25||Math.abs(island.height(x,z)-island.height(pos.x,pos.z))>.42)return true;
  const k=Math.min(1,.76/(d||1));
  pos.x=p.x+(x-p.x)*k;pos.z=p.z+(z-p.z)*k;elevation=p.y;
  return true
 }};
 async function load(){
  const response=await fetch('models/spring.bin?v=1');
  if(!response.ok)throw Error('Mountain download failed');
  let buf=await response.arrayBuffer();
  if(new Uint8Array(buf)[0]===31)buf=await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  if(S.dead)return;
  const dv=new DataView(buf),len=dv.getUint32(0,true);
  const [meshes,trees,paths]=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,len)));
  if(S.opts.unity){
   // Unity draws Sanjeevani. Retain the original walkable switchbacks.
   for(const path of paths)for(const [x,y,z] of path)route.push(new T.Vector3(origin+x,y,baseZ+z));
   return
  }
  let offset=4+len;
  const group=new T.Group();group.position.set(origin,0,baseZ);group.visible=false;S.scene.add(group);
  const details=new T.Group();group.add(details);
  const edge=(x,y,z)=>{
   const blend=smooth(-34,-24,x)*smooth(-60,-53,z)*smooth(0,2,19-z);
   return blend===1?y:lerp(I.height(origin+x,baseZ+z)-.3,y,blend)
  };
  for(const [name,hex,n,f] of meshes){
   const g=new T.BufferGeometry(),a=new Float32Array(n*3);
   for(let i=0;i<a.length;i++,offset+=2)a[i]=dv.getInt16(offset,true)/400;
   // Taper the original standalone terrain at the meadow and coastal edges.
   for(let i=0;i<a.length;i+=3){
    a[i+1]=edge(a[i],a[i+1],a[i+2]);
   }
   g.setAttribute('position',new T.BufferAttribute(a,3));
   const idx=new Uint32Array(buf.slice(offset,offset+12*f));offset+=12*f;
   g.setIndex(new T.BufferAttribute(idx,1));g.computeVertexNormals();
   const flow=name==='foam'||name==='fall',pool=name==='pool';
   const mat=new T.MeshLambertMaterial({color:parseInt(hex,16),side:T.DoubleSide});
   if(['granite','shale','basalt','turf','trail','sand','cream','olive','fern'].includes(name)){
    mat.customProgramCacheKey=()=>'springStone';
    mat.onBeforeCompile=sh=>{
     sh.vertexShader='varying vec3 slab;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nslab=position;');
     sh.fragmentShader=`varying vec3 slab;
      float grain(vec2 p){
       vec3 v=fract(p.xyx*.1031);v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);
      }
      float rock(vec2 p){
       vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
       return mix(mix(grain(i),grain(i+vec2(1,0)),f.x),mix(grain(i+vec2(0,1)),grain(i+1.),f.x),f.y);
      }\n`+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
       vec2 q=slab.xy+slab.z*vec2(.37,.83);
       diffuseColor.rgb*=.52+.42*rock(q*2.)+.31*rock(q*13.)+.22*rock(q*83.);
      `);
    }
   }
   if(flow||pool){
    mat.transparent=flow;mat.depthWrite=!flow;
    mat.emissive.setHex(flow?0x567688:0x063b40);
    mat.customProgramCacheKey=()=>flow?'springFlow':'springPool';
    mat.onBeforeCompile=sh=>{
     sh.uniforms.springTime=S.U.time;
     sh.vertexShader='varying vec3 site;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsite=position;');
     sh.fragmentShader='varying vec3 site;uniform float springTime;\n'+sh.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+(flow?
      'float v=sin(site.y*4.+springTime*10.+sin(site.x*17.)*4.);diffuseColor.a=.42+.23*v;diffuseColor.rgb*=1.+.2*v;':
      'if(site.y<.2 && length((site.xz-vec2(4.,5.))/vec2(11.,11.))>1.)discard;float v=sin(site.x*6.+springTime*1.8+sin(site.z*9.+springTime))*sin(site.z*7.+springTime);diffuseColor.rgb*=.86+.2*v;diffuseColor.rgb+=.28*smoothstep(.8,1.,v);'))
    }
   }
   if(name==='ice'||name==='glow')mat.emissive.copy(mat.color);
   const layer=['turf','trail','fall','pool','granite'].includes(name)?group:details;
   layer.add(new T.Mesh(g,mat));
   if(n>20000)await new Promise(requestAnimationFrame);
   if(S.dead)return
  }
  for(const type of new Set(trees.map(t=>t[0]))){
   const list=trees.filter(t=>t[0]===type),o=I.oak(type,list.length);
   list.forEach(([,x,y,z,k,angle],i)=>o.setMatrixAt(i,new T.Matrix4().makeRotationY(angle).scale(new T.Vector3(k,k,k)).setPosition(x+origin,edge(x,y,z),z+baseZ)));
   o.position.set(-origin,0,-baseZ);o.frustumCulled=false;group.add(o)
  }
  const light=new T.PointLight(0xff9029,2,8);light.position.set(10,2,-6);group.add(light);
  for(const path of paths)for(const [x,y,z] of path)route.push(new T.Vector3(origin+x,y,baseZ+z));
  Object.assign(S.mountain,{group,details})
 }
 load().catch(e=>{if(!S.dead){console.warn(e);S.opts.play.notify('Mountain trail unavailable. Reload to retry.')}})
}
async function islandModel(S,name,attach){
 try{
  const [response]=await Promise.all([fetch('models/'+name+'.bin?v=1'),gltfL()]);
  if(!response.ok)throw Error(name+' download failed');
  let bytes=await response.arrayBuffer();
  if(new Uint8Array(bytes)[0]===31)bytes=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  if(S.dead)return;
  const asset=await new Promise((resolve,reject)=>new T.GLTFLoader().parse(bytes,'',resolve,reject));
  if(!S.dead)attach(asset.scene)
 }catch(e){if(!S.dead){console.warn(e);S.opts.play.notify('Scenery unavailable. Reload to retry.')}}
}
function harbor(x,z){
 const d=-(x+z)*Math.SQRT1_2;
 return d>=124&&d<148&&Math.abs(x-z)*Math.SQRT1_2<(d>138?5.15:1.34)
}
function villageBlocked(x,z){
 const u=x+49,v=z-25;
 if(Math.abs(u)>14||Math.abs(v)>15)return false;
 return Math.hypot(u+2.35,v)<1.38||Math.hypot(u+9.84,v-1.52)<2.45||
  Math.hypot(u+4.93,v+10.59)<2.65||Math.hypot(u-4.56,v+11.11)<2.65||
  (Math.abs(u+6)<2.68&&Math.abs(v+4.8)<2.12)||
  (Math.abs(u-.42)<2.68&&Math.abs(v+7.36)<2.12)||
  (Math.abs(u-7)<3.31&&Math.abs(v+5)<3.01)||
  (Math.hypot((u-5)/4.22,(v-3.04)/3.42)<1&&Math.abs(u-6.7)>.68)
}
function sacredPlaces(S){
 const root=new T.Group();S.scene.add(root);
 islandModel(S,'seva-huts',scene=>{
  const oak=S.island.oak();
  oak.setMatrixAt(0,new T.Matrix4().makeScale(1.2,1.2,1.2).setPosition(-55.14,1.4,27));
  oak.instanceMatrix.needsUpdate=true;
  root.add(oak);
  scene.position.set(-49,1.4,25);
  scene.traverse(m=>{
   if(!m.isMesh)return;
   if(/buds|sun|rose|olive|lime\.|sage|leaf/.test(m.name))(S.villageDetails??=[]).push(m);
   m.material.side=T.DoubleSide;
   const water=m.name.startsWith('Seva_pool');
   if(!water&&!/slate|sand|cream|teak|reed|flax|limewash|clay|plaster|tile/.test(m.name))return;
   m.material.customProgramCacheKey=()=>water?'villagePool':'villageSurface';
   m.material.onBeforeCompile=shader=>{
    shader.uniforms.sevaTime=S.U.time;
    shader.vertexShader='varying vec3 localP;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalP=position;');
    shader.fragmentShader='varying vec3 localP;uniform float sevaTime;\n'+grain+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+(water?`
      vec2 q=localP.xz*vec2(3.,9.);
      float ripple=grainAt(q+vec2(sevaTime*.42,sevaTime*.31));
      diffuseColor.rgb=mix(vec3(.012,.24,.26),vec3(.08,.68,.56),ripple)+.46*smoothstep(.78,.96,ripple);
    `:`
      vec2 q=localP.xy+localP.z*vec2(.56,.9);
      diffuseColor.rgb*=.65+.44*grainAt(q*5.)+.29*grainAt(q*79.);
    `));
   };
  });
  root.add(scene);S.village=scene;
 });
 const mats=new Map(),ball=new T.SphereGeometry(1,16,12),cube=new T.BoxGeometry(1,1,1),rock=new T.DodecahedronGeometry(1,0);
 function group(parent,x,y,z){const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g}
 function shape(parent,geo,color,x,y,z,w=1,h=1,d=1){
  if(!mats.has(color))mats.set(color,new T.MeshStandardMaterial({color,roughness:.76,emissive:color===gold?0x673400:0x000000}));
  const m=new T.Mesh(geo,mats.get(color));m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m
 }
 const gold=0xffb633,ivory=0xfff0cc,rose=0xae3925,ink=0x3d2426,stone=0xb47957;
 const oval=(g,c,...v)=>shape(g,ball,c,...v),box=(g,c,...v)=>shape(g,cube,c,...v);
 function column(g,c,x,y,z,a,b,h,n=16){return shape(g,new T.CylinderGeometry(a,b,h,n),c,x,y,z)}
 const Iland=S.island;
 // Timber waymarkers and the four paths around the sanctuary.
 const lettering=(parent,label,x,y,z,w,h,colour)=>{
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;
  const ctx=canvas.getContext('2d');ctx.fillStyle=colour;ctx.fillRect(0,0,512,128);
  ctx.strokeStyle='#f1bd6b';ctx.lineWidth=6;ctx.strokeRect(8,8,496,112);
  ctx.fillStyle='#fff6d3';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='bold 70px Georgia, serif';ctx.fillText(label,256,68,464);
  const texture=new T.CanvasTexture(canvas);texture.encoding=T.sRGBEncoding;S.disp.push(texture);
  const panel=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture}));
  panel.position.set(x,y,z);parent.add(panel);return panel
 };
 S.waymarks=[];
 for(const [x,z,title,tint] of window.IslandPlan.signs){
  const sign=group(root,x,Iland.height(x,z),z);
  column(sign,0x613d23,0,1,0,.078,.104,2.04);
  box(sign,0x774127,0,1.79,0,2.82,.8,.13);
  lettering(sign,title,0,1.79,.071,2.73,.72,tint);
  S.waymarks.push(sign)
 }
 // Weathered pavers around the hero tree and at the four exits.
 const paving=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),new T.MeshStandardMaterial({roughness:1}),180);
 const pavingRand=rng(186),stoneMatrix=new T.Object3D();
 for(let i=0;i<paving.count;i++){
  const angle=Math.floor(i/2)*TAU/90+(i%2)*.023,dr=(i%2?1:-1)*.44;
  const x=(15+dr)*Math.sin(angle),z=(13+dr)*Math.cos(angle);
  stoneMatrix.position.set(x,Iland.height(x,z)+.019,z);
  stoneMatrix.rotation.set(.028*pavingRand(),angle+.14*pavingRand(),.024*pavingRand());
  stoneMatrix.scale.set(.61+.13*pavingRand(),.066+.045*pavingRand(),.51+.07*pavingRand());
  stoneMatrix.updateMatrix();paving.setMatrixAt(i,stoneMatrix.matrix);
  paving.setColorAt(i,new T.Color([0xd8b385,0xc69566,0xdabc93,0xb69876][Math.floor(4*pavingRand())]))
 }
 root.add(paving);
 const journal=group(root,10,Iland.height(10,2),2);
 for(const x of [-1.65,1.65])for(const z of [-1.22,1.22]){
  column(journal,0x87462b,x,1.5,z,.118,.155,3);
  column(journal,gold,x,2.71,z,.21,.24,.19);
 }
 for(let i=0;i<6;i++){
  const roof=shape(journal,new T.CylinderGeometry(2.9-i*.49,3.42-i*.49,.29,4),i%2?0xbe5023:0xd76a31,0,3+.24*i,0);
  roof.rotation.y=Math.PI/4;roof.scale.z=.85
 }
 column(journal,gold,0,4.45,0,.035,.18,.61);
 box(journal,0x633c25,0,.84,-.2,2.35,.14,1.1);
 for(const x of [-.9,.9])box(journal,0x844523,x,.42,-.2,.18,.84,.48);
 for(const side of [-1,1])box(journal,0xffdf9e,side*.32,.998,-.2,.65,.093,.78).rotation.z=side*.14;
 lettering(journal,'Hanuman Journal',0,2.5,1.27,3.12,.68,'#853e21');
 const garden=group(root,39,1.1,34);
 for(let j=0;j<22;j++){
  const a=j*TAU/22;
  column(garden,j%2?0xe3b77a:0xd19e64,3.45*Math.sin(a),.045,3.45*Math.cos(a),.49,.51,.12,8);
 }
 for(const x of [-3,3])column(garden,0x633522,x,1.9,-2.48,.13,.19,3.9);
 box(garden,0x773920,0,3.7,-2.48,6.94,.26,.29);
 for(let j=-3;j<=3;j++){
  const y=2.59+.12*Math.abs(j);
  column(garden,0x714627,j*.82,(3.67+y)/2,-2.48,.033,.033,3.67-y);
  column(garden,gold,j*.82,y,-2.48,.13,.265,.4);
  column(garden,0xffcb52,j*.82,y-.2,-2.48,.29,.32,.08);
  oval(garden,ink,j*.82,y-.3,-2.48,.069,.09,.069)
 }
 lettering(garden,'राम',0,1.39,-2.48,1.74,.95,'#a73516');
 const temple=group(root,0,21,-46);
 for(let j=0;j<3;j++)box(temple,j===1?stone:ivory,0,.09*j,0,7.2-j*.38,.18,6-j*.38);
 const trim=group(temple,0,0,0);
 for(const x of [-2.7,2.7])for(const z of [-2,0,2]){
  column(trim,stone,x,2,z,.215,.25,3.6,8);
  for(const y of [.43,.8,3.18,3.62])column(trim,y===.8||y===3.18?gold:ivory,x,y,z,.36,.39,.18,8)
 }
 box(temple,rose,0,2,-2.2,5.4,3.5,.32);
 for(let i=0;i<4;i++)box(temple,[stone,ivory,rose,gold][i],0,3.78+i*.17,0,7.52-.37*i,.2,6.37-.33*i);
 for(let j=0;j<8;j++){
  const r=3.53-j*.36;
  column(trim,j%2?0xf4b96b:0xd36032,0,4.62+j*.54,0,r-.64,r,.63,8);
  column(trim,ivory,0,4.34+j*.54,0,r+.03,r+.04,.12,8)
 }
 oval(trim,gold,0,9,0,.54,.63,.54);column(temple,gold,0,10,0,.035,.065,2.2);
 const flag=shape(temple,new T.PlaneGeometry(2.1,1,14,2).translate(1.05,0,0),0xff6011,0,10.54,0);flag.material.side=T.DoubleSide;
 const bell=group(temple,0,3.72,2);
 column(bell,gold,0,-.38,0,.038,.038,.76);
 column(bell,gold,0,-1,0,.2,.46,.68);
 column(bell,gold,0,-1.34,0,.46,.55,.11);
 oval(bell,ink,0,-1.48,0,.1,.15,.1);
 for(const y of [-1.32,-1.21,-.78])column(bell,0xc48524,0,y,0,y===-.78?.29:.488,y===-.78?.31:.51,.035);
 column(bell,gold,0,-.64,0,.167,.274,.12);
 const smoke=[];
 for(const k of [-1,1]){
  column(temple,gold,k*1.8,.52,1.9,.22,.11,.5);
  column(temple,ink,k*1.8,1,1.9,.014,.018,.65);
  for(let j=0;j<12;j++){
   const puff=oval(temple,ivory,k*1.8,1.34,1.9,.06,.06,.06);
   puff.material=new T.MeshBasicMaterial({color:0xffedd6,transparent:true,depthWrite:false});
   smoke.push({puff,k,j})
  }
 }
 // Reclining Nandi with folded legs, a raised hump and a flower collar.
 const bull=group(temple,-2.15,.12,3.65);bull.rotation.y=1.12;
 const fallbackTemple=temple.children.filter(c=>c!==bull&&c!==bell&&!smoke.some(s=>s.puff===c));
 islandModel(S,'ram-grove',scene=>{
   fallbackTemple.forEach(c=>c.visible=false);
   temple.children.filter(c=>c.userData.oldStone).forEach(c=>c.visible=false);
   scene.scale.setScalar(2.1);
   scene.position.set(0,.13,-7.5);
   scene.traverse(m=>{
    if(!m.isMesh)return;
    m.material.side=T.DoubleSide;
    if(/buds|sun|rose|lichen|orange|red|ivory|lime|shade/.test(m.name))(S.groveDetails??=[]).push(m);
    if(m.name.includes('flag')){
     m.material.onBeforeCompile=shader=>{
      shader.uniforms.groveTime=S.U.time;
      shader.vertexShader='uniform float groveTime;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n transformed.z+=.09*sin(position.x*5.-groveTime*3.);')
     }
    }
    if(/sand|cream|honey|bark|teak/.test(m.name)){
     m.material.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 slab;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n slab=position;');
      shader.fragmentShader='varying vec3 slab;\n'+grain+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
       vec2 q=slab.xy+slab.z*vec2(.4,.8);
       float worn=.48*grainAt(q*3.7)+.31*grainAt(q*13.)+.21*grainAt(q*46.);
       float grainFine=grainAt(q*117.);
       diffuseColor.rgb*=.46+.72*smoothstep(.25,.73,worn)+.36*(grainFine-.5);
       float moss=smoothstep(.59,.79,worn+.12*grainFine)*(1.-smoothstep(.05,1.68,slab.y));
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.14,.17,.037),moss*.74);
      `);
     };
    }
   });
   temple.add(scene);S.mandir=scene
 });
 column(bull,stone,0,0,0,1.43,1.5,.25,16).scale.x=.73;
 oval(bull,ivory,0,.73,0,.666,.61,1.12);
 oval(bull,ivory,0,1.11,.41,.5,.54,.53);
 oval(bull,ivory,0,1,.86,.48,.61,.55);
 const head=group(bull,0,1.44,1.08);
 oval(head,ivory,0,0,0,.49,.49,.48);
 oval(head,0xf2bca1,0,-.21,.39,.37,.24,.26);
 for(const k of [-1,1]){
  oval(bull,ivory,k*.47,.37,-.05,.27,.23,.96);
  oval(bull,ink,k*.48,.32,.91,.16,.13,.22);
  oval(head,ivory,k*.51,.06,0,.28,.13,.13).rotation.z=.35*k;
  oval(head,0xe99c85,k*.56,.07,.07,.17,.073,.07).rotation.z=.35*k;
  column(head,ink,k*.32,.48,0,.025,.132,.55).rotation.z=-.42*k;
  oval(head,gold,k*.43,.73,0,.052,.072,.052);
  oval(head,ink,k*.263,.039,.384,.061,.078,.05);
  oval(head,ink,k*.125,-.2,.63,.045,.034,.026);
  for(let j=0;j<8;j++)oval(bull,j%2?gold:rose,k*.49*Math.cos(j*.21),1.15-.44*Math.sin(j*.21),.94+.42*Math.sin(j*.21),.084,.09,.086)
 }
 for(let j=0;j<3;j++)oval(head,0xfffef9,0,.135+j*.058,.46-j*.027,.181,.02,.018);
 oval(head,rose,0,.171,.47,.037,.073,.02);
 column(bull,gold,0,.625,1.36,.066,.125,.18);
 const lamp=new T.PointLight(0xffb74b,1.55,8);lamp.position.set(0,2.42,1.6);temple.add(lamp);
 const cave=group(root,72,1,6),random=rng(413);
 const pearlLight=new T.PointLight(0x78cbef,2.4,5.8);pearlLight.position.set(0,2,1);cave.add(pearlLight);
 const fallback=group(cave,0,0,0);
 for(const k of [-1,1])shape(fallback,rock,0x565856,k*5,3,0,3,6.8,4);
 shape(fallback,rock,0x394441,0,5,-3.9,6,6,2);
 shape(fallback,rock,0x57605c,0,6.6,0,6,1.9,3.6);
 // Use the same light sources as the characters. Surface grain follows the stone.
 gltfL().then(()=>new T.GLTFLoader().load('models/highlands.glb?v=craft2',asset=>{
  if(S.dead){asset.scene.traverse(m=>{m.geometry?.dispose();m.material?.dispose()});return}
  for(const mesh of [...asset.scene.children]){
   const ravine=mesh.name==='Ravine',peak=['Crest','Summits'].includes(mesh.name),carved=mesh.name==='Sandstone';
   if(mesh.name==='Banks')mesh.position.set(-31,1.52,-38);
   const parent=peak||mesh.name==='Banks'?root:mesh.name==='Ravine'?cave:temple;
   if(parent===temple){mesh.userData.oldStone=true;mesh.visible=!S.mandir}
   parent.add(mesh);
   const mat=mesh.material;
   mat.side=T.DoubleSide;
   if(peak){mat.fog=false;mat.emissive.setHex(S.opts.sky==='night'?0x070d19:mesh.name==='Summits'?0x68849e:0x354d61)}
   mat.customProgramCacheKey=()=>mesh.name;
   mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 rockP;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrockP=position;');
    shader.fragmentShader='varying vec3 rockP;\n'+grain+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
     ${ravine?`float wet=1.-smoothstep(2.4,4.3,abs(rockP.x));
     float interior=(1.-smoothstep(.55,4.5,rockP.z))*(1.-smoothstep(5.2,7.2,rockP.y));
     diffuseColor.rgb*=mix(vec3(1.),vec3(.32,.56,.64),wet*.82+interior*.18);
     diffuseColor.rgb*=1.-.55*interior;`:''}
     vec2 q=vec2(rockP.x+.68*rockP.z,rockP.y+.139*rockP.x-.065*rockP.z);
     float broad=grainAt(q*1.72);
     float bands=grainAt(q*vec2(3.1,23.)+broad*2.8);
     float vein=1.-smoothstep(.012,.049,abs(bands-.53));
     float grit=grainAt(q*95.);
     diffuseColor.rgb*=1.+${carved?'.35':'1.'}*(.44*(broad-.5)+.29*(bands-.5)+.33*(grit-.5)+vein*.095);
    `)
   }
  }
  fallback.visible=false;trim.visible=false
 },undefined,e=>console.warn('Highlands unavailable',e)));
 const grain=`
 float fleck(vec2 p){vec3 p3=fract(p.xyx*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
 float grainAt(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(fleck(i),fleck(i+vec2(1,0)),f.x),mix(fleck(i+vec2(0,1)),fleck(i+1.),f.x),f.y);}
 `;
 const flow={t:{value:0},light:{value:S.opts.sky==='night'?new T.Vector3(.45,.63,.81):new T.Vector3(1,1,1)}};
 const water=new T.ShaderMaterial({uniforms:flow,transparent:true,side:T.DoubleSide,depthWrite:false,
 vertexShader:`varying vec2 v;uniform float t;
 void main(){
  v=uv;float u=1.-uv.y;
  vec3 p=position;
  p.y=8.25*(1.-u*u)-.03;
  p.z=2.35+1.5*(1.-exp(-u*6.))+.85*u+.23*sin(p.x*5.)+.052*sin(7.*p.x+t*1.4-u*6.);
  p.x*=.91+.17*u*u;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`,
 fragmentShader:grain+`uniform float t;uniform vec3 light;varying vec2 v;
 void main(){
  float u=1.-v.y,x=v.x;
  float drift=x+.007*sin(29.*x-4.*u+t)+.018*u*grainAt(vec2(31.*x,u*9.-t*6.));
  float veil=grainAt(vec2(11.*x,t*.42));
  float thread=grainAt(vec2(102.*drift,u*5.-t*4.7));
  float spray=grainAt(vec2(223.*drift,u*22.-t*16.));
  float crest=grainAt(vec2(39.*drift,u*15.-t*11.));
  float edge=smoothstep(.02,.13,min(x,1.-x)+.045*(crest-.5));
  float mass=veil*.39+thread*.33+.17*spray+.22*crest;
  float foam=smoothstep(.86,1.,u)+.34*(1.-smoothstep(0.,.19,u));
  float splits=smoothstep(.008,.062,abs(drift-.34))*.8+.2;
  splits*=.28+.72*smoothstep(.008,.043,abs(drift-.764));
  float alpha=edge*clamp(splits*smoothstep(.15,.72,mass)+foam,0.,.98);
  vec3 c=mix(vec3(.205,.594,.643),vec3(.955,1.,1.),smoothstep(.22,.788,mass+foam*.24));
  gl_FragColor=vec4(c*light,alpha);
 }`});
 const geo=new T.PlaneGeometry(6.5,1,84,38);
 // Match the curved drop for CPU picking as well as rendering.
 const xyz=geo.attributes.position;
 for(let i=0;i<xyz.count;i++){
  const u=1-geo.attributes.uv.getY(i);
  xyz.setY(i,8.25*(1-u*u));xyz.setZ(i,2.35+1.5*(1-Math.exp(-u*6))+.85*u)
 }
 const falls=new T.Mesh(geo,water);cave.add(falls);
 const pool=new T.Mesh(new T.PlaneGeometry(10,5.6).rotateX(-Math.PI/2),new T.ShaderMaterial({
  uniforms:flow,transparent:true,depthWrite:false,
  vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:grain+`uniform float t;uniform vec3 light;varying vec2 v;
  void main(){
   vec2 p=v*2.-1.;float n=grainAt(p*8.+t*.39);float r=length(p)+.124*(n-.5);
   float d=length(vec2(max(0.,abs(p.x)-.44),p.y-.1));
   float w=grainAt(vec2(p.x*31.,p.y*42.+t*1.21));
   float froth=1.-smoothstep(.04,.54,d+.27*(w-.5)+.19*(n-.5));
   float ripple=pow(.5+.5*cos(d*64.-t*5.+n*6.),6.)*.33;
   vec3 c=mix(vec3(.04,.365,.414),vec3(.34,.788,.706),n);
   gl_FragColor=vec4(light*mix(c,vec3(.89,1.,.96),min(1.,froth+ripple+.17*w)),1.-smoothstep(.8,.99,r));
  }`
 }));
 pool.position.set(0,.094,4.97);cave.add(pool);
 const mist=glowTex(216,249,248);S.disp.push(mist);
 const spray=[];
 for(let i=0;i<26;i++){
  const s=new T.Sprite(new T.SpriteMaterial({map:mist,transparent:true,depthWrite:false,opacity:.28}));
  s.position.set(random()*5.67-2.84,.25,4.63+random()*.61);
  s.scale.setScalar(1.2+random()*1.7);cave.add(s);spray.push(s)
 }
 // Group rigid parts into a single draw per animated joint.
 const lacquer=new T.MeshStandardMaterial({vertexColors:true,roughness:.55});
 function bake(joint){
  const parts=[];
  for(const m of [...joint.children])if(m.isMesh&&m.material!==S.shM){
   m.updateMatrix();
   parts.push([(joint.name==="featherFan"?new T.SphereGeometry(1,10,6):m.geometry.clone()).applyMatrix4(m.matrix),0,0,0,m.material.color]);
   joint.remove(m)
  }
  if(parts.length)joint.add(new T.Mesh(merge(parts),lacquer))
 }
 function curve(parent,c,r,points){
  const path=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)));
  return shape(parent,new T.TubeGeometry(path,22,r,10),c,0,0,0)
 }
 function eyes(parent,k,x,y,z,s){
  const eye=group(parent,k*x,y,z);eye.scale.setScalar(s);eye.rotation.y=k*.26;
  oval(eye,0xfffafa,0,0,0,.145,.177,.076);
  oval(eye,0x381d29,-k*.012,.008,.03,.128,.16,.077);
  oval(eye,0xaf5731,0,-.055,.08,.093,.08,.028);
  oval(eye,0x180f22,0,.024,.084,.092,.114,.04);
  oval(eye,0xffffff,-.045,.081,.122,.04,.04,.015);
  oval(eye,0xffffff,.049,-.032,.12,.018,.019,.01);
  curve(eye,ink,.019,[[-.128,.199,0],[0,.241,.02],[.117,.194,0]]);
  bake(eye)
 }
 const skin=0xffb28b,blush=0xf97873,ruby=0xde2648,blue=0x2050bd,jade=0x029b87;
 const ganesh=group(temple,1.43,.29,1.16),face=group(ganesh,0,1.59,0),palm=group(ganesh,-.63,.86,.36);
 ganesh.rotation.y=-.13;
 column(ganesh,gold,0,.1,0,.95,1,.2,32);
 for(let i=0;i<14;i++){
  const a=i*TAU/14;
  oval(ganesh,i%2?0xff618b:0xff98ae,.74*Math.sin(a),.23,.74*Math.cos(a),.213,.133,.308).rotation.set(-.36,a,0,'YXZ')
 }
 oval(ganesh,skin,0,.86,0,.528,.586,.5);
 for(const k of [-1,1]){
  oval(ganesh,0xff7713,k*.357,.47,.165,.46,.264,.48);
  oval(ganesh,skin,k*.273,.43,.573,.194,.136,.124);
  oval(ganesh,skin,k*.53,.901,.11,.153,.305,.162).rotation.z=k*.534;
  oval(face,skin,k*.654,0,-.062,.386,.476,.17).rotation.z=-k*.25;
  oval(face,blush,k*.719,0,.03,.27,.353,.103);
  oval(face,gold,k*.745,-.316,.102,.066,.087,.057);
  oval(face,ruby,k*.745,-.408,.103,.052,.075,.047);
  eyes(face,k,.291,.001,.534,1);
  oval(face,blush,k*.408,-.143,.462,.1,.05,.041);
  column(face,ivory,k*.183,-.321,.558,.075,.007,k<0?.22:.145).rotation.z=k*.48;
 }
 oval(face,skin,0,0,0,.694,.601,.602);
 curve(face,skin,.135,[[0,-.096,.563],[0,-.335,.68],[.037,-.534,.716],[.222,-.609,.729],[.374,-.514,.755]]);
 oval(face,skin,.378,-.495,.76,.141,.122,.14);
 oval(face,0xa94c44,.38,-.444,.88,.074,.033,.02);
 curve(face,ivory,.024,[[-.083,.338,.493],[-.066,.209,.564],[0,.159,.58],[.066,.209,.564],[.083,.338,.493]]);
 oval(face,ruby,0,.292,.536,.025,.082,.03);
 oval(face,gold,0,.473,0,.61,.324,.544);
 for(let i=0;i<4;i++)column(face,i===1?0xef7612:gold,0,.45+i*.112,0,.557-i*.119,.62-i*.124,.118,32);
 oval(face,gold,0,.952,0,.089,.12,.089);
 for(let i=-6;i<=6;i++){
  const a=i*.23;
  oval(face,i===0?ruby:ivory,.59*Math.sin(a),.439,.579*Math.cos(a),.05,i===0?.104:.047,.05);
  oval(ganesh,i%2?gold:ruby,.46*Math.sin(a),.81+.26*(1-Math.cos(a)),.504*Math.cos(a),.058,.06,.06)
 }
 oval(palm,skin,0,.127,0,.151,.199,.083);
 oval(palm,ruby,0,.13,.08,.04,.04,.01);
 column(palm,gold,0,0,0,.14,.142,.072);
 oval(ganesh,skin,.632,.778,.432,.203,.112,.21);
 column(ganesh,gold,.633,.856,.452,.23,.15,.065);
 column(ganesh,ivory,.634,.968,.452,.012,.148,.203,10);
 [ganesh,face,palm].forEach(bake);
 // One meadow peacock. The train folds behind the body between displays.
 const peacock=group(root,43,1.2,7),neck=group(peacock,0,.89,.193),train=group(peacock,0,.36,-.32);
 train.name="featherFan";
 for(let i=-9;i<=9;i++){
  const a=i*.157,c=Math.cos(a),s=Math.sin(a),len=2.32-.49*s*s;
  const plume=(color,y,z,w,h,d)=>oval(train,color,s*y,c*y,z,w,h,d).rotation.z=-a;
  plume(i%2?0x087f69:0x066460,len*.56,-.12*s*s,.216,len*.558,.048);
  for(let j=0;j<6;j++)for(const k of [-1,1]){
   const v=len*(.35+j*.087),x=.069*k;
   oval(train,[0x1aba97,0x48ca98,0x81ce6a][j%3],s*v+c*x,c*v-s*x,.044-.12*s*s,.032,.182,.013).rotation.z=-a-.53*k
  }
  plume(0x89dc64,len*.56,.046-.12*s*s,.012,len*.448,.011);
  for(const [j,col] of [0x64cf55,0xffbd27,0x00cbe4,0x172273].entries()){
   plume(col,len*.965-j*.013,.05+j*.021-.12*s*s,.174-.033*j,.245-.045*j,.024)
  }
 }
 oval(peacock,blue,0,.64,0,.392,.462,.468);
 oval(peacock,0x18b9d1,0,.618,.292,.286,.341,.218);
 oval(neck,blue,0,.238,0,.484,.453,.434);
 for(const k of [-1,1]){
  column(peacock,gold,k*.138,.22,0,.044,.036,.34);
  oval(peacock,gold,k*.138,.077,.07,.091,.049,.169);
  oval(peacock,jade,k*.34,.624,-.06,.148,.28,.387).rotation.x=-.54;
  oval(neck,ivory,k*.217,.247,.33,.207,.191,.092).rotation.y=.45*k;
  eyes(neck,k,.191,.234,.406,.805);
  oval(neck,blush,k*.291,.122,.354,.073,.036,.024)
 }
 for(let k=-1;k<=1;k++){
  column(neck,gold,k*.088,.751,0,.014,.016,.324).rotation.z=-k*.5;
  oval(neck,jade,k*.169,.904-.037*k*k,0,.069,.092,.054)
 }
 column(neck,gold,0,.134,.498,.013,.12,.223).rotation.x=1.71;
 for(const k of [-1,1])for(let j=0;j<4;j++){
  oval(peacock,[0x16a68a,0x12c0b5,0x1c86b9,0x1851ac][j],k*(.32+j*.018),.72-j*.068,.121-.06*j,.126,.18,.232).rotation.x=-.59
 }
 for(let j=-3;j<=3;j++)oval(peacock,gold,.303*Math.sin(j*.43),.849,.18+.242*Math.cos(j*.43),.034,.04,.038);
 oval(neck,0xff882b,0,.094,.501,.088,.039,.088);
 [train,neck,peacock].forEach(bake);
 const bless=()=>{S.landmarks.blessing=2.6;window.IslandBook?.mark(S,'ganesh');spawnHearts(S,new T.Vector3(1.4,23.6,-44.6));S.opts.play.notify('Ganeshji blesses your journey.')};
 const display=()=>{S.landmarks.dance=6;window.IslandBook?.mark(S,'peacock');};
 const I=S.island,land=(x,z)=>group(root,x,I.height(x,z),z);
 const life=S.life={feed:0,shake:0,riding:false,school:[],fruit:[],legs:[],crumbs:[]};
 function shade(obj,w,d){
  const m=new T.Mesh(new T.PlaneGeometry(w,d),S.shM);m.rotation.x=-Math.PI/2;m.position.y=.085;obj.add(m)
 }
 // Little painted timber swing with a garland and brass fittings.
 const frame=land(-36,-15),pivot=group(frame,0,3.45,0);
 life.frame=frame;life.pivot=pivot;shade(frame,4,2);
 for(const k of [-1,1]){
  for(const z of [-1,1])column(frame,0x994c27,k*1.35,1.6,z*.45,.097,.135,4).rotation.x=-z*.26;
  oval(frame,gold,k*1.35,3.62,0,.165,.218,.165);
  column(pivot,0xf4c87a,k*.730,-1.34,0,.032,.032,2.68);
  for(let j=0;j<6;j++)oval(pivot,j%2?rose:gold,k*.73,-.26-j*.103,0,.072,.082,.072)
 }
 box(frame,0x754028,0,3.455,0,3.26,.187,.211);
 for(let j=-8;j<=8;j++){
  const y=3.11+j*j*.005;
  oval(frame,j%2?0xff9632:ivory,j*.15,y,0,.104,.093,.106);
  oval(frame,0x4d9848,j*.15,y+.09,0,.08,.162,.064).rotation.z=j*.83
 }
 for(let j=-1;j<=1;j++)box(pivot,j?stone:0xd49659,0,-2.69,j*.186,1.64,.11,.18);
 bake(frame);bake(pivot);
 // Use the island oak, including its own foliage, wind and lighting shader.
 const mango=life.mango=land(-34,11),oak=I.oak();
 shade(mango,6,5);
 root.add(oak);
 const transform=new T.Matrix4();
 life.tiltMango=angle=>{
  // The island shader reads the instance matrix in world coordinates.
  transform.makeRotationZ(angle).setPosition(mango.position);
  oak.setMatrixAt(0,transform);
  oak.instanceMatrix.needsUpdate=true
 };
 life.tiltMango(0);
 // Pick lower leaf vertices in twelve sectors so each stem meets the canopy.
 const leaves=oak.geometry.attributes,anchors=Array(12).fill(null);
 for(let i=0;i<leaves.position.count;i++){
  if(leaves.color.getY(i)<=leaves.color.getX(i))continue;
  const v=new T.Vector3().fromBufferAttribute(leaves.position,i);
  const radius=Math.hypot(v.x,v.z);
  if(radius<1.35)continue;
  const sector=Math.floor(12*(Math.atan2(v.x,v.z)+Math.PI)/TAU)%12;
  const score=v.y+.35*Math.abs(radius-2);
  if(!anchors[sector]||score<anchors[sector].score)anchors[sector]={v,score}
 }
 for(const {v} of anchors.filter(Boolean)){
  const f=group(mango,v.x,v.y-.27,v.z);
  column(f,0x6c8136,0,.34,0,.014,.019,.32,6);
  oval(f,0xffb328,0,0,0,.19,.29,.16).rotation.z=.37;
  oval(f,0xf67b32,-.045,.098,0,.168,.199,.158);
  oval(f,0x408242,.113,.279,0,.189,.059,.083).rotation.z=.37;
  bake(f);life.fruit.push({f,home:f.position.clone()})
 }
 // Pond shoal and feeding jetty.
 const pier=group(root,-57,.25,-11);
 for(let j=0;j<9;j++)box(pier,j%2?stone:0xd49a69,-j*.36,0,0,.347,.15,2.38);
 for(const k of [-1,1])for(const x of [0,-2.9]){
  column(pier,0x734026,x,-.074,k*1.11,.118,.126,1.18);
  column(pier,gold,x,.374,k*1.11,.12,.12,.067)
 }
 bake(pier);
 for(let j=0;j<8;j++){
  const fish=group(root,-62,.1,-11),c=[0xfc612b,ivory,0xffb312][j%3];
  oval(fish,c,0,0,0,.2,.131,.466);
  oval(fish,j%3===1?rose:ivory,0,.034,.12,.196,.116,.148);
  for(const k of [-1,1]){
   oval(fish,c,k*.116,0,-.474,.102,.044,.213).rotation.y=-k*.63;
   oval(fish,ink,k*.105,.082,.293,.031,.027,.041)
  }
  bake(fish);life.school.push(fish);
  life.crumbs.push(oval(root,0xffda78,-61,.09,-11,.06,.046,.06))
 }
 if(S.opts.play.gauri){
  const cow=life.cow=land(-31,40),muzzle=life.muzzle=group(cow,0,1.14,.65);
  const milk=0xfff4df,patch=0xd68953;
  shade(cow,2.5,3);
  oval(cow,milk,0,.94,0,.58,.58,.92);
  oval(cow,patch,.33,1.22,-.23,.265,.274,.418);
  oval(cow,patch,-.413,1.09,.145,.2,.327,.3);
  for(const k of [-1,1]){
   for(const z of [-.49,.49]){
    const leg=group(cow,k*.32,.781,z);
    column(leg,milk,0,-.31,0,.159,.09,.74);oval(leg,ink,0,-.662,.018,.121,.104,.147);
    bake(leg);life.legs.push(leg)
   }
   oval(muzzle,milk,k*.53,.168,.305,.28,.138,.128).rotation.z=k*.5;
   oval(muzzle,blush,k*.576,.177,.381,.176,.084,.061).rotation.z=k*.5;
   column(muzzle,0x78564a,k*.327,.451,.25,.017,.093,.38).rotation.z=-k*.47;
   eyes(muzzle,k,.22,.05,.752,.812);
   oval(muzzle,ink,k*.135,-.185,.957,.049,.035,.026)
  }
  oval(muzzle,milk,0,.058,.341,.501,.455,.48);
  oval(muzzle,0xffb498,0,-.245,.759,.369,.221,.211);
  oval(muzzle,patch,0,.339,.61,.179,.122,.168);
  oval(muzzle,rose,0,-.31,.234,.397,.08,.351);
  oval(muzzle,gold,0,-.443,.54,.11,.134,.11);
  life.tail=group(cow,0,1.153,-.824);
  curve(life.tail,patch,.031,[[0,0,0],[.11,-.35,-.2],[.04,-.745,-.193]]);
  oval(life.tail,ink,.04,-.777,-.193,.069,.142,.076);
  [life.tail,cow,muzzle].forEach(bake)
 }
 // Use each animated joint as the pivot for its authored replacement.
 const joints={Ganesha:ganesh,GaneshaHead:face,Blessing:palm,Nandi:bull,NandiHead:head,Peacock:peacock,PeacockHead:neck,Fan:train};
 gltfL().then(()=>new T.GLTFLoader().load('models/companions.glb?v=craft2',file=>{
  if(S.dead){file.scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});return}
  const pivots=new Set(Object.values(joints)),removed=new Set();
  for(const [name,parent] of Object.entries(joints)){
   const model=file.scene.getObjectByName(name);if(!model)continue;
   for(const part of [...parent.children]){
    if(pivots.has(part))continue;
    parent.remove(part);part.traverse(o=>{if(o.geometry)removed.add(o.geometry)})
   }
   model.material.roughness=.68;model.material.metalness=.025;
   if(name==='Fan')model.material.side=T.DoubleSide;
   parent.add(model)
  }
  // Shared primitive buffers still serve the other animals and props.
  root.traverse(o=>removed.delete(o.geometry));removed.forEach(g=>g.dispose())
 },undefined,e=>console.warn('Companion art unavailable',e)));
 S.landmarks={ganesh,face,palm,peacock,train,neck,display,bless,dance:0,blessing:0,falls,bull,head,bell,flag,smoke,water,spray,ring:0};
}
// Island soundscape. One context for the page, unlocked by a user gesture.
const soundscape=(()=>{
 let ctx,master,fx,music,noise,night,scene,last,step=0,nextBird=0,nextBell=0,nextChirp=0,lastMix=-1,paused=true,jaapSrc=null,jaapGain=null,jaapActive=false,jaapCount=0,jaapOnCount=null;
 const tracks={},clips={};
 function bus(dest,gain=0){
  const node=ctx.createGain();node.gain.value=gain;node.connect(dest);return node
 }
 function channel(key){
  const pan=ctx.createStereoPanner();pan.connect(fx);
  return tracks[key]={pan,input:bus(pan)}
 }
 function move(key,x,z,volume){
  const t=ctx.currentTime,c=tracks[key];
  c.input.gain.setTargetAtTime(volume,t,.19);
  c.pan.pan.setTargetAtTime(clamp(x/Math.max(1,Math.hypot(x,z)),-.93,.93),t,.12)
 }
 function hiss(dest,hz,q,rate=1){
  const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
  src.buffer=noise;src.loop=true;src.playbackRate.value=rate;
  filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=q;
  src.connect(filter).connect(dest);src.start(0,Math.random()*2);return src
 }
 function init(){
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio)return;
  ctx=new Audio();master=bus(ctx.destination);fx=bus(master);music=bus(master);
  noise=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate);
  const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  for(const [key,hz,q,rate] of [['falls',1150,.46,1],['sea',380,.65,.78],['surf',1700,.72,.86],['wind',820,.63,1.12],['leaves',3700,.85,1.24]])hiss(channel(key).input,hz,q,rate);
  for(const key of ['bell','leftBird','rightBird','cricket'])channel(key);
  nextBell=12;nextBird=1;
 }
 function load(key){
  if(clips[key])return;
  clips[key]=true;
  fetch('audio/'+key+'.mp3').then(r=>{if(!r.ok)throw Error(r.status);return r.arrayBuffer()})
   .then(data=>ctx.decodeAudioData(data)).then(buf=>{
    clips[key]=buf;
    if(key==='flute'){
     const src=ctx.createBufferSource();src.buffer=buf;src.loop=true;src.connect(music);src.start()
    }
   }).catch(e=>{delete clips[key];console.warn('Island audio',key,e)})
 }
 function fade(g,v,seconds=.14){g.gain.setTargetAtTime(v,ctx.currentTime,seconds)}
 function resume(){
  const f=scene?.opts.play?.flags;
  if(!f||document.hidden||!R?.canvas.isConnected||(!f.music&&!f.sounds))return;
  if(!ctx)init();if(!ctx)return;
  if(ctx.state!=='running')ctx.resume().catch(()=>{});
  if(f.music)load('flute');
  if(f.sounds)load('birds')
 }
 function pause(){
  stopJaap();
  if(!ctx||paused)return;
  paused=true;last=null;step=0;fade(master,0,.045);
  setTimeout(()=>{if(paused&&ctx.state==='running')ctx.suspend().catch(()=>{})},280)
 }
 // iOS Chrome requires the AudioContext resume to happen during the initial
 // touch gesture. pointerup can arrive after the gesture's activation window.
 for(const name of ['pointerdown','touchstart','pointerup','keydown','click'])document.addEventListener(name,resume,{capture:true,passive:true});
 document.addEventListener('visibilitychange',()=>document.hidden?pause():ctx&&resume());
 function tone(out,hz,vol,start,length){
  const osc=ctx.createOscillator(),env=bus(out);
  osc.frequency.value=hz;env.gain.setValueAtTime(.00001,start);
  env.gain.exponentialRampToValueAtTime(vol,start+.009);
  env.gain.exponentialRampToValueAtTime(.00001,start+length);
  osc.connect(env);osc.start(start);osc.stop(start+length+.02);osc.onended=()=>env.disconnect()
 }
 function bell(manual=false){
  if(!ctx||!scene?.opts.play?.flags.sounds)return;
  const t=ctx.currentTime;nextBell=t+42+Math.random()*36;
  for(const [hz,v] of [[392,.086],[784,.034],[1053,.021],[1587,.016]])
   tone(manual?fx:tracks.bell.input,hz,v,t,4.2)
 }
 function foot(x,z,I,H){
  const edge=I.shore(x,z),r=Math.hypot(x,z);
  const stone=H.crossing||H.deck!=null||Math.hypot(x,z+46)<5||Math.hypot(x-72,z-6)<4||z>1&&z<12&&Math.abs(x-.55+3*Math.sin((z-6)*.118))<1.3;
  const sand=edge<14||Math.abs(r-51-5*Math.cos(4*Math.atan2(-z,-x))-3*Math.sin(3*Math.atan2(-z,-x)))<2.4;
  const t=ctx.currentTime,env=bus(fx),dur=stone ? .081:sand ? .21:.14;
  const src=hiss(env,stone?1150:sand?2450:4350,stone?1.7:.74,.87+Math.random()*.23);
  env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(stone ? .24:.118,t+.012);
  env.gain.exponentialRampToValueAtTime(.0001,t+dur);src.stop(t+dur+.01);src.onended=()=>env.disconnect();
  tone(fx,stone?178:95,stone ? .063:.034,t,.12)
 }
 function mix(S,cam){
  if(!ctx||!S.play||!S.G?.hanu)return;
  const f=S.opts.play.flags;
  if(!f.sounds&&!f.music){pause();return}
  if(paused){paused=false;fade(master,.8,.42);fade(fx,f.sounds?1:0);fade(music,f.music ? .225:0,.65);if(ctx.state==='suspended')ctx.resume().catch(()=>{})}
  const t=ctx.currentTime;
  if(!f.sounds||t-lastMix<.055)return;lastMix=t;
  const H=S.G.hanu,p=H.g.position,I=S.island;
  const listener=S.observe?S.observe.audioTarget:p;
  const {x,z}=listener,y=S.observe?0:H.lift||0;
  const m=cam.matrixWorld.elements,rightX=m[0],rightZ=m[2];
  const at=(name,a,b,vol,range)=>{
   const u=a-x,v=b-z;
   move(name,u*rightX+v*rightZ,v*rightX-u*rightZ,vol/(1+(u*u+v*v+y*y)/(range*range)))
  };
  night=S.opts.sky==='night';
  const east=Math.hypot(x-52,z+38)<Math.hypot(x-72,z-10);
  at('falls',east?52:72,east?-38:10,.32,6.8);
  at('bell',0,-44,.76,19);
  const shore=Math.max(0,I.shore(x,z)),amp=1/(1+(shore/10)**2+(y/9)**2),wave=.5+.5*Math.sin(t*.96+.36*Math.sin(t*1.4));
  for(const [name,v] of [['sea',.29+.25*wave],['surf',.034+.113*wave*wave]])move(name,(x*rightX+z*rightZ)*.64,Math.hypot(x,z),amp*v);
  let d=Infinity,tx=0,tz=0;
  for(const [a,b] of I.trees){const dist=(a-x)**2+(b-z)**2;if(dist<d){d=dist;tx=a;tz=b}}
  const breeze=.68+.21*Math.sin(t*.55)+.11*Math.sin(t*1.23);
  move('wind',rightX*.35,1,.067*breeze);at('leaves',tx,tz,.056*breeze,6);
  at('leftBird',-5,3,night?0:.71,21);at('rightBird',13,-8,night?0:.64,23);
  if(!night&&t>nextBird&&clips.birds?.duration){
   const s=ctx.createBufferSource(),env=bus(tracks[Math.random()<.5?'leftBird':'rightBird'].input);
   s.buffer=clips.birds;s.playbackRate.value=.88+Math.random()*.21;
   env.gain.linearRampToValueAtTime(1,t+.27);env.gain.setTargetAtTime(0,t+2.6,.23);
   s.connect(env);s.start(t,Math.random()*9,4);s.onended=()=>env.disconnect();nextBird=t+6+Math.random()*6
  }
  if(night&&t>nextChirp){
   move('cricket',Math.sin(t*.7),.7,1);
   const hz=4090+Math.random()*450;
   for(let i=0;i<4;i++)tone(tracks.cricket.input,hz,.011,t+i*.089,.082);
   nextChirp=t+.8+Math.random()*1.6
  }
  if(t>nextBell)bell();
  if(last&&!S.play.flight&&!S.life.riding&&H.j<0&&!H.sleeping&&(H.walking||H.crossing)){
   const stride=Math.hypot(p.x-last.x,p.z-last.z);
   if(stride<1.6)step+=stride;
   if(step>.89){foot(p.x,p.z,I,H);step=0}
  }else step=0;
  if(!last)last=p.clone();else last.copy(p)
 }
 function note(hz){
  if(!ctx||!scene?.opts.play?.flags.sounds)return;
  const t=ctx.currentTime;for(const [ratio,v] of [[1,.16],[2,.052],[3.02,.031]])tone(fx,hz*ratio,v,t,.85/ratio)
 }
 function stopJaap(){
  jaapActive=false;jaapOnCount=null;
  if(jaapSrc){try{jaapSrc.stop()}catch(_){}jaapSrc=null}
  if(jaapGain&&ctx)fade(jaapGain,0,.08);
 }
 function playJaap(){
  if(!jaapActive||!ctx)return;
  const buf=clips.jaap;if(!buf){return}
  jaapSrc=ctx.createBufferSource();jaapSrc.buffer=buf;jaapSrc.playbackRate.value=.92;
  jaapGain??=bus(master,.72);jaapSrc.connect(jaapGain);jaapSrc.start();
  jaapSrc.onended=()=>{jaapSrc=null;if(!jaapActive)return;jaapCount++;jaapOnCount?.(jaapCount);if(jaapCount<108)setTimeout(playJaap,180);else jaapActive=false}
 }
 function startJaap(onCount){
  if(!ctx)init();if(!ctx)return;
  stopJaap();jaapActive=true;jaapCount=0;jaapOnCount=onCount;fade(music,0,.12);fade(master,.82,.2);
  if(clips.jaap){playJaap();return}
  fetch('audio/ram-jaap.wav').then(r=>r.arrayBuffer()).then(a=>ctx.decodeAudioData(a)).then(b=>{clips.jaap=b;playJaap()}).catch(e=>{jaapActive=false;console.warn('Ram Naam audio',e)})
 }
 return {mix,pause,bell,note,startJaap,stopJaap,channels(sounds,music){if(!scene?.opts.play)return;pause();Object.assign(scene.opts.play.flags,{sounds,music});resume()},mount(S){pause();scene=S;if(ctx)resume()}}
})();
function chimeTemple(S){
 S.landmarks.ring=1;window.IslandBook?.mark(S,'temple');
 soundscape.bell(true)
}
function landmarkFrame(S,H,t,dt){
 const l=S.landmarks,p=H.g.position,g=S.play;
 for(const sign of S.waymarks){
  const d=sign.position.distanceTo(p);sign.visible=d<34;
  if(sign.visible)sign.rotation.y=Math.atan2(R.cam.position.x-sign.position.x,R.cam.position.z-sign.position.z)
 }
 l.water.uniforms.t.value=t;
 l.blessing=Math.max(0,l.blessing-dt);
 const wave=Math.sin(l.blessing*Math.PI/2.6);
 l.face.rotation.z=.044*Math.sin(t*1.6);l.face.rotation.x=.14*wave;
 l.palm.position.y=.86+.27*wave;l.palm.rotation.z=wave*.34*Math.sin(6*t);
 const bird=l.peacock,nearBird=Math.hypot(p.x-43,p.z-7)<5;
 l.dance=Math.max(0,l.dance-dt);
 const dance=l.dance>0;
 bird.position.x=43+.12*Math.sin(t*.74);
 bird.position.y=S.island.height(bird.position.x,7)+(dance?.13*Math.abs(Math.sin(t*5)):0);
 bird.rotation.y=.31*Math.sin(t*(dance?4:.83));
 l.train.rotation.x+=((dance||nearBird?-.19:-1.29)-l.train.rotation.x)*Math.min(1,dt*3);
 l.train.rotation.z=.056*Math.sin(t*(dance?10:2));
 l.neck.rotation.z=.17*Math.sin(t*2.6);
 l.neck.rotation.x=.17*Math.cos(t*3.7);
 const inside=Math.abs(p.x-72)<2.65&&p.z<9.7&&p.z>3.5&&!g.flight;
 l.falls.visible=!inside;
 if(inside&&!l.inside){window.IslandBook?.mark(S,'falls');R.orb.tPh=1.23;R.orb.tR=9;R.orb.tTh=.22}
 l.inside=inside;
 l.spray.forEach((m,i)=>{
  const u=(t*.78+i*.618)%1;
  m.position.y=.12+u*(.8+.55*Math.sin(i*4));
  m.material.opacity=.36*Math.sin(Math.PI*u);
 });
 l.ring=Math.max(0,l.ring-dt*.29);l.bell.rotation.z=.55*l.ring*Math.sin(8*t);
 l.smoke.forEach(({puff,k,j})=>{
  const u=(j/12+t*.28)%1;puff.position.set(k*1.8+u*.27*Math.sin(5*u+t),1.33+u*1.96,1.9+.22*u);
  puff.material.opacity=.17*(1-u);puff.scale.setScalar(.028+u*.126)
 });
 const v=l.flag.geometry.attributes.position;
 for(let i=0;i<v.count;i++)v.setZ(i,.13*v.getX(i)*Math.sin(5*v.getX(i)-t*4));v.needsUpdate=true;
 const close=Math.hypot(p.x+2,p.z+42)<5;
 l.head.rotation.y=close?clamp(Math.atan2(p.x+2.15,p.z+42.35)-1.12,-.74,.74):.16*Math.sin(t*.85);
 l.head.rotation.x=.05*Math.sin(t*1.4)+(l.bow||0)*.49;l.bow=Math.max(0,(l.bow||0)-dt*.56);
 if(g.phase||g.flight||g.carry!==null||g.returning)return;
 if(Math.hypot(p.x,p.z+43)<7){
  if(!l.arrived){H.walking=false;l.arrived=true}
  g.buttons('temple',[['Ring bell',()=>chimeTemple(S)],['Nandi',()=>{
    l.bow=1;window.IslandBook?.mark(S,'nandi');spawnHearts(S,new T.Vector3(-2,23,-42))
  }],['Ganeshji',l.bless],['View',()=>{H.walking=false;l.lookout=!l.lookout;R.orb.tTh=l.lookout?-1.94:-.14;R.orb.tPh=l.lookout?1.33:1.46;R.orb.tR=l.lookout?12:23}]]);
 }else l.arrived=false;
}

// [approach x, approach z, camera azimuth, elevation from vertical, radius]
const arrivals={
 setuShore:[0,122,Math.PI,1.13,15],
 temple:[0,-39,-.07,1.49,24],seva:[-50,32,0,1.08,17],
 spring:[45,-20,-.25,1.26,16],lotus:[-32,47,Math.PI,.94,12],
 jetty:[-91,-91,.785,1.12,15],cottage:[-68,23,0,1.36,16],
 bridge:[-31,-30,0,1.08,12],breathe:[72,8,.19,1.25,9],
 library:[-99,-99,.785,1.35,16],stars:[48,89,0,1.22,14],
 bamboo:[-31,-19,0,1.04,14],ghat:[-32,68,0,1.02,14],
 shells:[-85,95,-.7,.96,11],ridge:[-104,-22,1.57,1.25,14],
 garden:[39,37,0,1.17,14],sanctuary:[42,8,0,1.25,12],practice:[66,35,0,1.18,14],
 journal:[10,5,0,1.3,12],meadow:[-29,41,0,1.12,14]
};
const readings=[
 ['2.47','कर्मण्येवाधिकारस्ते मा फलेषु कदाचन','Give your attention to the work. Its outcome is never entirely yours to command.'],
 ['2.48','समत्वं योग उच्यते','Yoga means keeping your balance in success and disappointment alike.'],
 ['6.26','यतो यतो निश्चरति मनश्चञ्चलमस्थिरम्','Whenever the restless mind wanders, gently bring it back.'],
 ['9.26','पत्रं पुष्पं फलं तोयं','Even a leaf, a flower, a fruit or water can be an offering when given with devotion.']
];
function discover(S){
 const a=S.opts.play,I=S.island,group=new T.Group();S.scene.add(group);
 const D=S.discover={group,lotuses:[],shells:[],bamboo:[],lamps:[],ready:false,mode:'',index:0,age:0};
 const data=a.discovery;
 gltfL().then(()=>new T.GLTFLoader().load('models/places.glb?v=craft2',file=>{
  if(S.dead){file.scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});return}
  // Grain follows each plank, including the underside seen from the ravine.
  for(const m of file.scene.children){
   const mat=m.material;
   mat.roughness=.88;
   mat.customProgramCacheKey=()=> 'island-grain-'+m.name;
   mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 localP;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalP=position;');
    shader.fragmentShader='varying vec3 localP;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
     vec3 p=localP;
     float knot=sin(3.8*p.x+sin(7.*p.z))+sin(p.y*14.+p.z*8.);
     float ring=sin(119.*p.z+82.*p.y+2.4*knot+1.4*sin(p.x*5.+p.z*21.));
     float stipple=fract(sin(dot(floor(p*97.),vec3(12.99,3.24,7.23)))*4237.);
     float patina=sin(p.y*6.+knot)*sin(3.5*p.x+p.z*6.5);
     diffuseColor.rgb*=.97+.12*patina+.14*(stipple-.5)+${['Jetty','Bridge','Boat'].includes(m.name)?'.115':'.046'}*ring;
    `)
   }
  }
  function put(name,x,z,y=I.height(x,z),angle=0){
   const o=file.scene.getObjectByName(name).clone();o.position.set(x,y,z);o.rotation.y=angle;group.add(o);return o
  }
  put('Cottage',-68,19);put('Library',-102,-102,-.98,Math.PI/4);
  const dock=new T.Group();group.add(dock);dock.rotation.y=Math.PI/4;
  const wood=new T.MeshStandardMaterial({color:0xa66a37,roughness:.91});
  const boards=new T.InstancedMesh(new T.BoxGeometry(1,1,1),wood,53);
  for(let j=0;j<53;j++){
   const z=124+j*.46,w=z>138?11:3.1;
   boards.setMatrixAt(j,new T.Matrix4().makeScale(w,.24,.445).setPosition(0,-1.1,-z))
  }
  dock.add(boards);
  for(const side of [-1,1])for(let j=0;j<7;j++){
   const post=new T.Mesh(new T.CylinderGeometry(.11,.15,2.45,8),wood);
   post.position.set(side*1.48,-1.84,-125-2*j);dock.add(post)
  }
  put('Observatory',48,86);put('Bridge',-31,-38,1.52);
  put('Ghat',-32,68,.84,Math.PI);put('Jetty',-95,-92,-1.13,Math.PI/4);
  D.boat=put('Boat',-104.3,-87.7,-2.26,Math.PI/4);
  put('Sanctum',72,8,1).scale.setScalar(.63);
  const r=rng(415);
  for(let j=0;j<22;j++){
   const x=-31+(j%2?1:-1)*(4.6+r()*1.6),z=-26+j*.59;
   const b=put('Bamboo',x,z,I.height(x,z)-.19,r()*TAU);
   b.material.side=T.DoubleSide;b.scale.setScalar(.72+r()*.52);D.bamboo.push(b)
  }
  for(let i=0;i<9;i++){
   const x=-32+3.9*Math.sin(i*2.4),z=52.3+1.55*Math.cos(i*2.4);
   const flower=put('Lotus',x,z,.49,i);flower.scale.setScalar(.79);
   D.lotuses.push(flower)
  }
  D.offering=put('Lotus',-32,49.37,.85);D.offering.visible=false;
  for(let i=0;i<5;i++){
   const z=95+(i-2)*1.9,x=-85+(i-2)*1.9;
   const shell=put('Shell',x,z,I.height(x,z)+.14,i*2);
   shell.material=shell.material.clone();shell.material.emissive.setHex(0x783910);
   shell.visible=!((data.shells||0)&(1<<i));D.shells.push(shell)
  }
  const badges=a.badges;
  const loader=new T.TextureLoader();
  D.hang=()=>{
   if(D.art){D.art.visible=false;D.art=null}
   const badge=badges.find(b=>b[0]===data.art);
   if(!badge)return;
   D.gallery??=new Map();
   if(!D.gallery.has(badge[0])){
    const map=loader.load(badge[2]);map.encoding=T.sRGBEncoding;S.disp.push(map);
    const art=new T.Mesh(new T.PlaneGeometry(1.12,1.12),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
    art.position.set(-68,I.height(-68,19)+3.76,21.55);group.add(art);D.gallery.set(badge[0],art)
   }
   D.art=D.gallery.get(badge[0]);D.art.visible=true
  };
  D.hang();D.ready=true
 },undefined,()=>{if(!S.dead)a.notify('Island scenery could not load. Reopen this destination to retry.')}));
}
function floatLamp(S){window.IslandBook?.mark(S,'ghat');
 const d=S.discover,g=new T.Group();d.group.add(g);
 const bowl=new T.Mesh(new T.CylinderGeometry(.22,.1,.115,20),new T.MeshStandardMaterial({color:0xd55c23}));
 const flame=new T.Mesh(new T.SphereGeometry(.083,10,8),new T.MeshBasicMaterial({color:0xffe98a}));
 flame.scale.y=2;flame.position.y=.185;
 if(!d.glow){d.glow=glowTex(255,162,40);S.disp.push(d.glow)}
 const halo=new T.Sprite(new T.SpriteMaterial({map:d.glow,blending:T.AdditiveBlending,transparent:true,depthWrite:false}));
 halo.position.y=.22;halo.scale.setScalar(1.55);g.add(bowl,flame,halo);
 d.lamps.push({g,t:0,x:Math.random()*3-1.5})
}
function placeFrame(S,H,t,dt){
 const D=S.discover,g=S.play,a=S.opts.play,data=a.discovery,p=H.g.position,o=R.orb;
 if(!D.ready)return false;
 D.message="";
 const dist=(x,z)=>Math.hypot(p.x-x,p.z-z);
 for(const f of D.lotuses)if(!f.visible&&t>f.userData.regrow)f.visible=true;
 if(D.offering.visible){D.offering.position.z=-20.37-(t-D.offer)*.57;D.offering.position.y=.59;if(t-D.offer>6){D.offering.visible=false;D.offering.position.z=-20.37}}
 D.bamboo.forEach((b,i)=>{
  const bySwing=S.observe?.moment?.[0]==='swing'&&Math.hypot(b.position.x+36,b.position.z+15)<2.6;
  b.visible=!bySwing&&(dist(b.position.x,b.position.z)<47||!!S.observe||R.orb.r>30);
  if(b.visible)b.rotation.z=.047*Math.sin(t*1.22+b.position.z*.22)+.029*Math.sin(t*.64+i)
 });
 D.lotuses.forEach((f,i)=>f.position.y=.49+.027*Math.sin(t*1.84+i));
 D.shells.forEach((f,i)=>f.material.emissiveIntensity=.6+.48*Math.sin(i+t*2));
 for(const lamp of D.lamps){
  const u=lamp.t+=dt;
  lamp.g.position.set(-32+lamp.x+.39*Math.sin(u*.73),.55+.023*Math.sin(t*3+u),65-u*.28);
  if(u>33){
   D.group.remove(lamp.g);lamp.g.children.forEach(m=>{if(!m.isSprite)m.geometry.dispose();m.material.dispose()})
  }
 }
 D.lamps=D.lamps.filter(l=>l.t<=33);
 D.boat.rotation.z=.035*Math.sin(t*1.76);D.boat.position.y=-2.21+.055*Math.sin(t*1.47);
 if(g.phase||g.flight||g.returning||g.carry!==null||H.crossing||H.sleeping||S.life.riding)return false;
 const ui=(key,items,text='')=>{g.buttons('place-'+key,items);D.message=text;return true};
 const stop=()=>{D.mode='';D.age=0;D.message='';H.walking=false;g.last='';g.hud.classList.remove('skywatch');if(D.chart){D.chart.remove();D.chart=null}};
 const begin=mode=>{D.age=0;D.mode=mode;H.walking=false;S.opts.play.quiet()};
 const save=()=>a.persistDiscovery(data);
 D.message='';
 if(D.mode){
  D.age+=dt;H.walking=false;
  if(D.mode==='meditation')return true;
  if(D.mode==='boat'){
   const u=D.age,angle=Math.max(0,u-2)*.095;
   const heading=angle-2.27,r=136.3+33*Math.min(1,u/2);
   const b=D.boat;b.position.x=r*Math.sin(heading);b.position.z=r*Math.cos(heading);
   b.rotation.y=heading+Math.PI/2;
   p.copy(b.position);p.y+=.15;H.g.rotation.y=b.rotation.y;H.sh.visible=false;
   o.tTh=heading+.64;
   return ui('sailing',[['Return to jetty',()=>{
    b.position.set(-104.3,-2.21,-87.7);b.rotation.y=Math.PI/4;p.set(-91,-.98,-91);o.tTh=.785;stop()
   }]],'Island cruise · '+Math.floor(angle/TAU*100)%100+'%')
  }
  if(D.mode==='breath'){
   if(D.age>=40){window.IslandBook?.mark(S,'breathe');stop();a.notify('Four peaceful breaths. Jai Shri Ram!');return false}
   const u=D.age%10;
   H.g.scale.multiplyScalar(1+.064*(u<4?u/4:(10-u)/6));
   return ui('breathing',[['Finish',stop]],(u<4?'Breathe in · '+Math.ceil(4-u):'Breathe out · '+Math.ceil(10-u))+'   ·   '+(1+Math.floor(D.age/10))+'/4')
  }
  if(D.mode==='read'){
   const [n,line,meaning]=readings[D.index];
   return ui('reading',[['Next verse',()=>D.index=(D.index+1)%readings.length],['Close',stop]],'Bhagavad Gita '+n+'\n'+line+'\n'+meaning)
  }
  if(D.mode==='stars'){
   if(!D.chart){
    D.chart=document.createElement('div');D.chart.className='starChart';g.hud.prepend(D.chart);
    const dots=Array.from({length:170},(_,i)=>'<circle cx="'+(i*73.9%360)+'" cy="'+(i*i*9.37%620)+'" r="'+(.3+i%5*.16)+'" fill="#c6e2ff"/>').join('');
    D.backdrop=dots
   }
   if(D.chart.dataset.map!==String(D.sky)){
    D.chart.dataset.map=D.sky;
    const points=['49,199 88,175 124,195 159,243 241,233 258,309 181,317 159,243','98,148 146,231 181,222 211,209 245,138 98,148 146,231 119,355 248,369 211,209','44,194 108,287 169,217 222,279 300,156'][D.sky];
    D.chart.innerHTML='<svg viewBox="0 0 360 620">'+D.backdrop+'<polyline points="'+points+'" stroke="#90dcff" fill="none" pathLength="1"/>'+points.split(' ').map(pair=>{const [x,y]=pair.split(',');return '<circle cx="'+x+'" cy="'+y+'" r="3.5" fill="#fff4c9"/>'}).join('')+'</svg>'
   }
   g.hud.classList.add('skywatch');
   return ui('watching',[['Next constellation',()=>{D.sky=(D.sky+1)%3;D.age=0}],['Return',stop]],['Ursa Major · Big Dipper','Orion','Cassiopeia'][D.sky])
  }
 }
 if(dist(10,2)<3.1)return ui('journal',[['Open journal',()=>document.querySelector('[data-tab="journal"]')?.click()]]);
 if(dist(39,34)<5.8)return ui('naam',[['Chant राम',()=>{
  soundscape.note([392,440,494,587][(D.chants||0)%4]);
  D.chants=(D.chants||0)+1;window.IslandBook?.mark(S,'garden');
  spawnHearts(S,p.clone().add(new T.Vector3(0,1.5,0)))
 }]],'राम · '+(D.chants||0));
 if(dist(-32,48)<4.5){
  return ui('lotus'+(data.flowers||0),[['Pick lotus',()=>{
   const available=D.lotuses.find(f=>f.visible);
   if(!available){a.notify('Let the lotuses bloom again.');return}
   available.visible=false;available.userData.regrow=t+16;data.flowers=(data.flowers||0)+1;save()
  }],['Offer lotus',()=>{
   if(!data.flowers){a.notify('Pick a lotus first.');return}
   data.flowers--;data.offerings=(data.offerings||0)+1;save();D.offering.visible=true;D.offer=t;
   spawnHearts(S,D.offering.position.clone())
  }]],(data.flowers||0)+' held · '+(data.offerings||0)+' offered')
 }
 if(dist(-91,-91)<4.3)return ui('boat',[['Set sail',()=>{begin('boat');window.IslandBook?.mark(S,'jetty');o.tR=14;o.tPh=1.15}]]);
 if(dist(-68,22)<4.7){
  const badges=a.badges,idx=badges.findIndex(b=>b[0]===data.art);
  return ui('decorate'+idx,[['Hang sticker',()=>{if(!badges.length)return;data.art=badges[(idx+1)%badges.length][0];window.IslandBook?.mark(S,'cottage');D.hang();save()}],['Remove',()=>{data.art=null;D.hang();save()}]],badges[idx]?.[1]||'Decorate with your earned stickers')
 }
 if(dist(-99,-99)<5.1)return ui('library',[['Read a verse',()=>{begin('read');window.IslandBook?.mark(S,'library')}]]);
 if(dist(72,8)<1.97&&p.z<9.65)return ui('breath',[['Guided breathing',()=>begin('breath')]]);
 if(dist(48,86)<5)return ui('stars',[['Stargaze',()=>{D.sky=0;begin('stars');window.IslandBook?.mark(S,'stars');}]]);
 if(dist(-32,68)<4.9)return ui('ghat',[['Float diya',()=>{if(D.lamps.length<14)floatLamp(S)}]]);
 if(dist(-85,95)<10){
  const f=D.shells.filter(f=>f.visible).sort((a,b)=>a.position.distanceTo(p)-b.position.distanceTo(p))[0];
  const count=D.shells.filter(f=>!f.visible).length;
  return ui('shell'+count,f?[['Collect shell',()=>{
   if(f.position.distanceTo(p)>4){a.notify('Walk closer to the glowing shell.');return}
   data.shells=(data.shells||0)|(1<<D.shells.indexOf(f));f.visible=false;save();spawnHearts(S,f.position.clone())
  }]]:[],count===5?'All five shells collected!':count+' / 5 shells · '+Math.ceil(f.position.distanceTo(p))+' m to the next')
 }
 if(Math.abs(p.x+31)<2.7&&Math.abs(p.z+38)<9)return ui('bridge',[['Cross bridge',()=>{D.cross=p.z> -38?-1:1;p.x=-31;H.walking=true;o.tTh=D.cross<0?0:Math.PI}]]);
 return false
}

function startSport(S,key){
 if(!S.G?.hanu||S.sport||!window.IslandGames?.find(key))return;
 takeControl();R.ptr.clear();
 S.sport=IslandGames.open(T,S,R,key,soundscape.note,id=>startSport(S,id))
}
// Camera bearing points from the seat back toward the viewer. Elevated
// switchbacks use the trail mesh's actual Y, independent of the active path.
const retreats=[
 ['sit-summit','Sanjeevani Summit',40.53,-85.2,Math.PI,31.28,'Look beyond the last bend in the trail.','Which step today took courage?','Let the open sky hold that memory.'],
 ['sit-spring','Spring Lookout',64,-47,-1.3,12.25,'Follow the water with your eyes.','Where could you soften your grip today?','Let the current carry one worry away.'],
 ['sit-mandir','Mandir Terrace',0,-40,0,null,'Rest your gaze on the temple.','If you like, say Ram quietly to yourself.','Listen for the quiet after the sound.'],
 ['sit-harbour','Harbour Light',-93,-93,2.3,-.98,'Watch how the boat rests on the water.','What helps you feel anchored?','Return to the gentle rise of your breath.'],
 ['sit-sunset','Sunset Ridge',-104,-22,1.57,null,'Find the line where sky meets sea.','What part of your day can you let go of?','Let the horizon widen your view.'],
 ['sit-ravine','Ravine Edge',-31,-50,3.14,null,'Look along the bridge, one plank at a time.','What small step feels possible today?','For now, you can stay right here.'],
 ['sit-pond','Stillwater Pond',-51,-11,1.57,null,'Look for a ripple on the pond.','A thought can come and go like that.','Wait for the water to settle.'],
 ['sit-seva','Seva Overlook',-50,35,0,null,'Notice the rooftops of the village.','Who made your day a little easier?','Offer them a quiet thank you.'],
 ['sit-lotus','Lotus Bank',-32,46,3.14,null,'Let your eyes rest on a lotus.','What is slowly opening up in your life?','Let it unfold in its own time.'],
 ['sit-beach','Seashell Beach',-85,95,2.4,null,'Watch a wave approach the sand.','Notice a thought without chasing it.','Let it recede with the water.'],
 ['sit-setu','Setu Shore',0,119,3.14,null,'Look out toward the far shore.','Remember one small effort you made today.','One stone at a time is enough.'],
 ['sit-stars','Stargazing Hill',48,91,2.5,null,'Notice how far the sky stretches.','Can you name that feeling gently?','There is space here for that feeling.'],
 ['sit-garden','Ram Naam Garden',39,41,0,null,'Notice the bells among the flowers.','Try a silent Ram on your next exhale.','Rest in the pause before the next breath.'],
 ['sit-cascade','Cascade Pool',72,14.5,-.19,null,'Follow the falling water down to the pool.','Notice where you are holding tension.','Let your shoulders drop a little.'],
 ['sit-cape','Eastern Cape',105,47,-1.94,null,'Find a patch of light in the distance.','What brought you a moment of joy today?','Stay with that memory for one breath.']
];
window.IslandBook?.registerRetreats(retreats);
function makeRetreats(S){
 const sites=retreats.map(([id,name,x,z,angle,level,...lines])=>{
  let y=level??S.island.height(x,z);
  if(level==null)for(let i=0;i<12;i++)y=Math.max(y,S.island.height(x+1.18*Math.sin(i*TAU/12),z+1.18*Math.cos(i*TAU/12)));
  return {id,name,x,z,y:y+.23,angle,lines,blooms:[]}
 });
 const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
 const c=canvas.getContext('2d');c.translate(256,256);
 for(const [r,color] of [[256,'#663529'],[247,'#edb453'],[238,'#a94a29'],[211,'#f9cc76'],[205,'#803034']]){
  c.fillStyle=color;c.beginPath();c.arc(0,0,r,0,TAU);c.fill()
 }
 for(let i=0;i<16;i++){
  c.rotate(TAU/16);c.fillStyle=i%2?'#ffa743':'#ffe6a2';c.beginPath();
  c.moveTo(0,24);c.bezierCurveTo(-40,94,-34,126,0,194);c.bezierCurveTo(34,126,40,94,0,24);c.fill();
  c.beginPath();c.arc(0,224,6,0,TAU);c.fill()
 }
 const map=new T.CanvasTexture(canvas);map.encoding=T.sRGBEncoding;S.disp.push(map);
 function layer(geo,mat,offset){
  const mesh=new T.InstancedMesh(geo,mat,sites.length);
  sites.forEach(({x,y,z},i)=>mesh.setMatrixAt(i,new T.Matrix4().makeTranslation(x,y+offset,z)));
  S.scene.add(mesh)
 }
 layer(new T.CylinderGeometry(1.31,1.48,1.12,32),new T.MeshLambertMaterial({color:0xa0714b}),-.61);
 layer(new T.CylinderGeometry(1.36,1.36,.12,32),new T.MeshLambertMaterial({color:0xffc865}),-.065);
 layer(new T.CircleGeometry(1.34,48).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map}),0);
 return sites
}
// Reuse the Focus flower shapes. One instanced batch per duration and site
// keeps repeated visits from adding a draw call for every individual bloom.
function plantRetreatFlower(S,q,mins,fresh){
 if(!S.retreatArt){
  const geo=flowerGeos(),mat=new T.MeshLambertMaterial({vertexColors:true,emissive:0x2a2420});
  S.retreatArt={geo,mat};S.disp.push(...geo,mat)
 }
 const tier=ftier(mins),art=S.retreatArt;
 let batch=q.blooms[tier];
 if(!batch||batch.count===batch.instanceMatrix.count){
  const next=new T.InstancedMesh(art.geo[tier],art.mat,batch?batch.count*2:8);
  next.count=batch?.count||0;
  if(batch){
   next.instanceMatrix.array.set(batch.instanceMatrix.array);
   S.scene.remove(batch);batch.dispose()
  }
  next.position.set(q.x,q.y,q.z);S.scene.add(next);q.blooms[tier]=batch=next
 }
 const i=q.blooms.reduce((sum,b)=>sum+b.count,0);
 // First flowers flank the seat. Stagger later rings around the rim.
 const ring=Math.floor(i/18),a=q.angle+1.94+(i*7%18)*TAU/18+ring*.19;
 const ledge=q.y>25||q.id==='sit-harbour';
 const radius=ledge?1.22-(ring%3)*.11:1.54+Math.sqrt(ring)*.42;
 const x=Math.sin(a)*radius,z=Math.cos(a)*radius;
 const floor=ledge?q.y:S.island.height(q.x+x,q.z+z);
 const size=1.36+tier*.12;
 const matrix=new T.Matrix4().makeRotationY(a).scale(new T.Vector3(size,size,size)).setPosition(x,floor-q.y,z);
 const slot=batch.count++;
 batch.setMatrixAt(slot,matrix);batch.instanceMatrix.needsUpdate=true;
 if(fresh)S.newBloom={batch,slot,matrix,age:0}
}
function retreatFrame(S,H,host,dt){
 if(S.newBloom){
  const f=S.newBloom,k=1-Math.pow(1-Math.min(1,(f.age+=dt)/.85),3);
  f.batch.setMatrixAt(f.slot,f.matrix.clone().scale(new T.Vector3(k,k,k)));
  f.batch.instanceMatrix.needsUpdate=true;
  if(k===1)S.newBloom=null
 }
 const g=S.play,D=S.discover,p=H.g.position;
 if(S.sit){S.sit.tick(dt);return}
 if(!g.meditate||g.meditate.parentNode!==g.hud){
  const b=g.meditate=document.createElement('button');b.className='meditate';b.textContent='Meditate';
  b.onclick=e=>{e.stopPropagation();if(g.seat)openRetreat(S,H,host,g.seat)};
  g.hud.append(b)
 }
 g.seat=!S.observe&&!S.sport&&!D.mode&&!D.cross&&!g.flight&&!g.trip&&!g.returning&&!g.phase&&g.carry===null&&!H.crossing&&!H.sleeping&&!S.life.riding&&H.j<0&&R.orb.tR<=26&&
  S.retreats.find(q=>Math.abs(q.y-p.y)<1.6&&Math.hypot(p.x-q.x,p.z-q.z)<3.25);
 g.meditate.hidden=!g.seat;
 g.meditate.classList.toggle('raised',!!g.task.childElementCount)
}
function meditationCamera(pane,q,reduced){
 const view={angle:q.angle,tilt:q.y>30?.31:.175};
 let drag=null,resume=0;
 pane.addEventListener('pointerdown',e=>{
  if(!pane.classList.contains('sitting')||drag||e.button!==0||e.target.closest('button'))return;
  pane.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,angle:view.angle,tilt:view.tilt}
 });
 pane.addEventListener('pointermove',e=>{
  if(drag?.id!==e.pointerId)return;
  view.angle=drag.angle-(e.clientX-drag.x)*Math.PI/pane.clientWidth;
  view.tilt=clamp(drag.tilt+(e.clientY-drag.y)*.005,.04,.98)
 });
 function release(e){
  if(drag?.id!==e.pointerId)return;
  drag=null;resume=-1.5
 }
 for(const type of ['pointerup','pointercancel','lostpointercapture'])pane.addEventListener(type,release);
 view.advance=dt=>{
  if(drag||reduced)return;
  resume=Math.min(1,resume+dt);
  view.angle+=dt*TAU/90*easeIO(Math.max(0,resume))
 };
 return view
}
function openRetreat(S,H,host,q){
 const api=S.opts.play;
 if(S.sit||!api.canMeditate())return;
 takeControl();api.quiet();S.play.controller.reset();R.intro=null;
 const p=H.g.position,origin=p.clone(),yaw=H.yaw;
 H.walking=false;H.input=null;H.em=null;H.yaw=q.angle+Math.PI;
 p.set(q.x,q.y,q.z);S.discover.mode='meditation';
 const pane=document.createElement('div');pane.className='retreat';
 pane.setAttribute('role','dialog');pane.setAttribute('aria-label',q.name);
 const templeJaap=q.id==='sit-mandir';
 pane.classList.toggle('jaapMode',templeJaap);
 pane.innerHTML='<div class="sitTitle"><strong></strong><time></time><div class="jaapCount" hidden>Ram Naam · <b>0</b> / 108</div></div><p aria-live="polite"></p><section><b>'+(templeJaap?'108 Ram Naam jaap':'How long would you like to sit?')+'</b><div class="sitOptions"></div><small>'+(templeJaap?'The island music will pause during jaap.':'Free counts up. Time is added to Focus.')+'</small><div class="sitActions"><button>Cancel</button><button>Begin</button></div></section>';
 host.append(pane);pane.querySelector('strong').textContent=q.name;
 const clock=pane.querySelector('time'),prompt=pane.querySelector('p'),options=pane.querySelector('.sitOptions');
 const jaapCountEl=pane.querySelector('.jaapCount'),jaapNumber=jaapCountEl?.querySelector('b');
 const [cancel,start]=pane.querySelectorAll('.sitActions button');
 let limit=0,began=null,last=-1,finished=false;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const format=s=>[Math.floor(s/60),s%60].map(n=>String(n).padStart(2,'0')).join(':');
 for(const minutes of (templeJaap?[]:[0,15,30,45,60])){
  const b=document.createElement('button');b.textContent=minutes?minutes+'m':'Free';options.append(b);
  b.onclick=()=>{limit=minutes*60;clock.textContent=format(limit);for(const child of options.children)child.setAttribute('aria-pressed',String(child===b))};
  b.setAttribute('aria-pressed',String(!minutes))
 }
 clock.textContent='00:00';
 const lines=['Settle in. Notice your breathing.',q.lines[0],'How are you feeling right now?',...q.lines.slice(1),'Stay here as long as you like.'];
 const elapsed=()=>began===null?0:(performance.now()-began)/1000;
 function finish(){
  if(finished)return;
  finished=true;
  const seconds=began===null?0:Math.min(limit||Infinity,Math.floor(elapsed()));
  soundscape.stopJaap();S.sit=null;S.discover.mode='';S.play.last='';p.copy(origin);H.yaw=yaw;
  pane.remove();takeControl();
  const credit=seconds>0&&api.recordMeditation(seconds,q.id);
  if(credit){
   // Mark before updating the in-memory tally so the first visit gets a banner.
   window.IslandBook?.meditation(S,q.id,credit);
   api.meditations.push({site:q.id,mins:seconds/60});
   plantRetreatFlower(S,q,seconds/60,true)
  }
 }
 cancel.onclick=finish;
 start.onclick=()=>{
  if(began!==null)return finish();
  began=performance.now();pane.classList.add('sitting');start.textContent='Finish';start.focus();
  if(templeJaap){jaapCountEl.hidden=false;soundscape.startJaap(n=>{jaapNumber.textContent=n;if(n===108){prompt.textContent='108 Ram Naam complete. Rest in the quiet.';setTimeout(finish,1200)}})}
 };
 pane.onkeydown=e=>{if(e.key==='Escape')finish()};
 pane.addEventListener('click',e=>e.stopPropagation());
 start.focus({preventScroll:true});
 S.sit={q,finish,camera:meditationCamera(pane,q,reduced),tick(dt){
  const t=Math.floor(elapsed());
  if(began!==null)this.camera.advance(dt);
  if(began===null||t===last)return;
  last=t;if(limit&&t>=limit)return finish();
  clock.textContent=format(limit?limit-t:t);
  const i=Math.floor((t-10)/5),message=lines[i]||'';
  if(prompt.textContent!==message){
   prompt.textContent=message;
   prompt.getAnimations().forEach(a=>a.cancel());
   if(message&&!reduced)prompt.animate([{opacity:0},{opacity:1,offset:.13},{opacity:1,offset:.86},{opacity:0}],{duration:5000,fill:'forwards'})
  }
 }};
}

function islandPlay(S){
 S.retreats=makeRetreats(S);
 for(const {site,mins} of S.opts.play.meditations){
  const q=S.retreats.find(q=>q.id===site);
  if(q)plantRetreatFlower(S,q,mins,false)
 }
 S.sports=window.IslandGames?.stations(T,S,gltfL)||[];
 S.sportsTroupe=()=>{
   if(!S.extraTeam){
    const group=new T.Group();group.visible=false;S.scene.add(group);
    S.extraTeam=makeTroupe({scene:group,island:S.island})
   }
   return S.extraTeam
 };
 window.IslandBook?.build(T,S,gltfL);
 discover(S);
 sacredPlaces(S);
 const a=S.opts.play,flags=a.flags,I=S.island;
 I.resetDaisies(a.moves);
 const game=S.play={flight:flags.flight&&!S.opts.visit&&!a.mission,alt:6,troupe:flags.monkeys?makeTroupe(S):[],carry:null,phase:a.mission?.phase};
 if(flags.stones){
   const pile=game.pile=new T.Group();pile.position.set(-4,.4,17);S.scene.add(pile);
   for(let i=0;i<6;i++){
     const n=[1,3,2,2,1,4][i],type=setuRock(n,[0,46,58,72,86][n]*.015);
     S.disp.push(type.tex);
     const stone=new T.Mesh(type.geo,type.mat);
     stone.position.set(...[[-.75,.37,0],[0,.42,-.23],[.91,.35,0],[.48,.37,.67],[-.37,.39,.65],[0,.91,.13]][i]);
     stone.rotation.y=.42*Math.sin(i);pile.add(stone);
     if(i===5){game.prize=stone;type.mat.emissiveIntensity=.08}
   }
 }
 if(game.phase&&S.lastGold){
   S.lastGold.visible=false;game.goal=S.setu.pop();
   game.phase='pick';
   Object.assign(R.orb,{th:0,tTh:0,ph:1.04,tPh:1.04,r:10,tR:10});
 }
}
function plantable(I,x,z){return I.shore(x,z)>10&&I.height(x,z)>-.62&&I.lake(x,z)>1.07&&Math.hypot(x+32,z-58)>9.2&&Math.hypot(x,z)>1}
// Drag from Hanu to move independently of the camera.
function playerControls(S,H,hud){
 const g=S.play;
 const keys=new Set();
 let dragging=false;
 const blocked=()=>g.reading||S.sport||g.phase||g.trip||S.discover.mode||S.discover.cross||S.life.riding||R.orb.tR>26;
 function steer(x,y){
  const length=Math.hypot(x,y);
  if(length<.13||blocked()){
   if(H.input)H.walking=false;
   H.input=null;return
  }
  takeControl();R.intro=null;
  if(!H.input){
   H.sleeping=false;H.em=null;
   if(!g.flight&&!g.near)S.opts.onWalk?.()
  }
  const full=length>=1;
  H.input={angle:Math.atan2(-x,-y),speed:full&&H.sprintAt&&performance.now()>=H.sprintAt?1.6:Math.min(1,.18+.82*length)};
  H.walking=true
 }
 function leap(){
  if(blocked()||g.flight||H.j>=0)return;
  takeControl();H.sleeping=false;H.em=null;H.j=0;
  soundscape.note(523)
 }
 function fly(){
  if(blocked()||!g||H.j>=0)return;
  takeControl();H.sleeping=false;H.em=null;H.walking=false;g.flight=true;g.alt=Math.max(5,g.alt||6);
 }
 const axes={KeyW:[0,-1],ArrowUp:[0,-1],KeyS:[0,1],ArrowDown:[0,1],KeyA:[-1,0],ArrowLeft:[-1,0],KeyD:[1,0],ArrowRight:[1,0]};
 function keyboard(){
  let x=0,y=0;
  for(const key of keys){x+=axes[key][0];y+=axes[key][1]}
  steer(x,y)
 }
 g.controller={
  drag(dx,dy){
   dragging=true;H.releaseAt=0;
   const length=Math.hypot(dx,dy);
   if(length>=44){H.sprintAt??=performance.now()+2000}else H.sprintAt=0;
   steer(dx/44,dy/44);
  },
  release(){if(dragging){dragging=false;H.sprintAt=0;if(H.input){H.releaseAt=performance.now()+240;H.input.speed=Math.min(H.input.speed,.72)}else keyboard()}},
  travel(x,z){
   if(blocked()||g.flight)return;
   const dx=x-H.g.position.x,dz=z-H.g.position.z,d=Math.hypot(dx,dz);
   if(d<.7)return;
   H.target={x,z};H.input={angle:Math.atan2(-dx,-dz)-R.orb.th,speed:.72};H.walking=true;H.releaseAt=0;takeControl();H.sleeping=false;H.em=null;S.opts.onWalk?.();
  },
  fly,
  key(e){
   if(e.type==='keyup'){if(keys.delete(e.code)&&!dragging)keyboard();return}
   if(blocked()||e.altKey||e.ctrlKey||e.metaKey||document.hidden||!hud.isConnected||!R.visible||R.canvas.style.visibility==='hidden'||e.target.closest?.('input,textarea,select,[contenteditable=true]'))return;
   if(e.code==='Space'){
    if(e.target.closest?.('button')&&e.target!==g.bookKey&&e.target.matches(':focus-visible'))return;
    e.preventDefault();if(!e.repeat)leap()
   }else if(axes[e.code]){
    e.preventDefault();if(!keys.has(e.code)){keys.add(e.code);if(!dragging)keyboard()}
   }
  },
  reset(){dragging=false;keys.clear();H.sprintAt=0;H.target=null;steer(0,0)},
  update(){
   if((H.input||keys.size||dragging)&&blocked())this.reset();
   if(H.releaseAt&&performance.now()>H.releaseAt){H.releaseAt=0;H.input=null;H.walking=false;H.target=null}
  }
 };
 g.controller.update()
}

function outingHUD(S,H,host){
 const g=S.play,a=S.opts.play;g.reading=null;
 const hud=document.createElement('div');hud.className='trailUI';
 hud.innerHTML='<div class="talk" role="status"></div><div class="task"></div><div class="altitude" hidden></div>';
 host.appendChild(hud);playerControls(S,H,hud);g.hud=hud;g.site=null;g.task=hud.querySelector('.task');g.talk=hud.querySelector('.talk');g.controls=hud.querySelector('.altitude');g.last='';
 const button=(parent,label,fn,aria=label)=>{
  const b=document.createElement('button');b.textContent=label;b.setAttribute('aria-label',aria);
  b.onclick=e=>{e.stopPropagation();fn()};parent.appendChild(b)
 };
 for(const sign of [1,-1])button(g.controls,sign>0?'+':'−',()=>{g.alt=clamp(g.alt+sign*1.5,1.5,15)},sign>0?'Fly higher':'Fly lower');
 button(g.controls,'Land',()=>{
   const p=H.g.position,I=S.island;
   if(!plantable(I,p.x,p.z)||I.trees.some(([x,z,r])=>Math.hypot(x-p.x,z-p.z)<r+.8)){a.notify('Fly over open ground to land.');return}
   H.walking=false;g.flight=false;a.land()
 });
 g.buttons=(key,items)=>{
   if(g.last===key)return;g.last=key;g.task.replaceChildren();
   for(const [label,fn] of items)button(g.task,label,fn)
 };
}
function handleStone(S,H,action){
 const g=S.play,a=S.opts.play,p=H.g.position;
 H.walking=false;H.sleeping=false;H.j=-1;
 if(action==='pick'){
   g.phase='carry';a.mission.phase='carry';H.g.add(g.prize);
   g.prize.position.set(0,2.53,0);g.prize.scale.setScalar(.69);
   spawnSparks(S,p.clone().add(new T.Vector3(0,1,0)),0xffbf42,20)
 }else if(action==='carry'){
   g.phase='journey';
   g.trip={from:p.clone(),end:S.setu.length-1,age:0};
   R.orb.tTh=Math.PI;R.orb.tPh=1.04;R.orb.tR=11;
 }else{
   if(action==='place'){
     g.fall={from:g.prize.getWorldPosition(new T.Vector3()),age:0};
     S.scene.attach(g.prize);
   }else{g.prize.visible=false;S.lastGold.visible=true}
   S.setu.push(g.goal);
   g.phase=null;g.goal=null;a.mission=null;
   if(action==='place'||H.crossing){
     g.returning=true
   }
   a.delivered()
 }
}
function pickWhite(S,H,id){
 const g=S.play,site=S.island.daisySites[id];
 if(g.carry!==null||!site||site.hidden)return;
 H.walking=false;g.carry=id;S.island.moveDaisy(id,site.x,site.z,true);
 if(!g.bloom){
  g.bloom=new T.Mesh(meadowBloom(0xfffefa,.4,.145,true),new T.MeshLambertMaterial({vertexColors:true}));
  H.g.add(g.bloom);g.bloom.position.set(.34,.37,.23);g.bloom.rotation.z=-.55
 }
 g.bloom.visible=true;S.opts.play.notify('Tap a spot on the ground to plant the daisy.')
}
function plantWhite(S,H,x,z){
 const g=S.play,I=S.island;
 if(!plantable(I,x,z)){S.opts.play.notify('Choose dry ground on the island.');return}
 I.moveDaisy(g.carry,x,z);window.IslandBook?.mark(S,'daisy');S.opts.play.plant(g.carry,x,z);
 g.carry=null;g.bloom.visible=false;H.walking=false;
 spawnSparks(S,new T.Vector3(x,I.height(x,z)+.3,z),0xffec8f,12)
}
function outingTap(S,ray){
 const g=S.play,H=S.G.hanu,I=S.island;
 if(!g||!H||S.discover?.mode||S.life.riding||g.flight||H.sleeping||H.crossing)return false;
 if(!g.phase&&Math.hypot(H.g.position.x-43,H.g.position.z-7)<8&&ray.intersectObject(S.landmarks.peacock,true).length){S.landmarks.display();return true}
 if(!g.phase&&Math.hypot(H.g.position.x-72,H.g.position.z-11)<5&&ray.intersectObject(S.landmarks.falls,true).length&&!S.landmarks.inside){
   R.orb.th=R.orb.tTh=Math.atan2(H.g.position.x-72,H.g.position.z-5.7);H.walking=true;return true
 }
 if(!g.phase&&Math.hypot(H.g.position.x,H.g.position.z+43)<8){
   if(ray.intersectObject(S.landmarks.ganesh,true).length){S.landmarks.bless();return true}
   if(ray.intersectObject(S.landmarks.bell,true).length){chimeTemple(S);return true}
   if(ray.intersectObject(S.landmarks.bull,true).length){S.landmarks.bow=1;window.IslandBook?.mark(S,'nandi');spawnHearts(S,new T.Vector3(-2,23,-42));return true}
 }
 if(g.phase==='pick'&&ray.intersectObject(g.pile,true).length){handleStone(S,H,'pick');return true}
 if(g.phase||!S.opts.play.flags.daisies)return false;
 const r=ray.ray,p=H.g.position;
 if(g.carry!==null){
   const pt=new T.Vector3();
   for(let d=.2;d<120;d+=.09){
     r.at(d,pt);
     if(pt.y<=I.height(pt.x,pt.z)){
       plantWhite(S,H,pt.x,pt.z);return true
     }
   }
   return true
 }
 let best=.27,id=-1;
 for(let i=0;i<I.daisySites.length;i++){
   const f=I.daisySites[i];if(Math.abs(f.x-p.x)>7||Math.abs(f.z-p.z)>7)continue;
   const dist=r.distanceToPoint(new T.Vector3(f.x,I.height(f.x,f.z)+.32,f.z));
   if(dist<best){id=i;best=dist}
 }
 if(id<0)return false;pickWhite(S,H,id);return true
}
const rollAxis=new T.Vector3(0,0,1);
function islandLife(S,H,t,dt){
 const L=S.life,p=H.g.position,g=S.play,I=S.island;
 const dist=(x,z)=>Math.hypot(p.x-x,p.z-z);
 L.feed=Math.max(0,L.feed-dt);
 L.school.forEach((fish,i)=>{
  const a=t*(.41+i*.026)+i*2.4,d=1-Math.min(1,L.feed*.6);
  const x=-61.3-d*1.9+(d*1.6+.69)*Math.sin(a),z=-11+(1.03+2.86*d)*Math.cos(a);
  fish.rotation.y=Math.atan2(x-fish.position.x,z-fish.position.z);
  fish.position.set(x,.066+.032*Math.sin(a*6)+(1-d)*.117*Math.max(0,Math.sin(a*8)),z);
  const crumb=L.crumbs[i],q=Math.min(1,6-L.feed);
  crumb.visible=L.feed>1.1+.43*i;
  crumb.position.set(S.observe?.moment?.[0]==='fish'?-59-q*(2.3+.68*Math.cos(i)):-56.5-q*(4.8+.68*Math.cos(i)),.13+1.18*(1-q)+2*Math.sin(q*Math.PI),-11+q*Math.sin(i))
 });
 L.shake=Math.max(0,L.shake-dt);
 const q=3-L.shake;
 const tilt=.078*Math.sin(q*19)*Math.max(0,1-q);
 if(q<1||L.tilted) L.tiltMango(tilt);
 L.tilted=q<1;
 L.fruit.forEach(({f,home},i)=>{
  const u=clamp((q-.4-i*.05)/1.15,0,1);
  f.position.copy(home);
  if(tilt)f.position.applyAxisAngle(rollAxis,tilt*(1-u));
  if(L.shake&&i%2===0){
   f.position.y-=Math.min(home.y-.23,5*u*u);
   f.position.lerp(L.collect,Math.pow(u,5));
   f.scale.setScalar(1-Math.pow(u,8))
  }else f.scale.setScalar(Math.min(1,(t-(L.harvest||-10))/2))
 });
 const cow=L.cow;
 if(cow){
  const c=cow.position,d=dist(c.x,c.z),follow=d>2.35&&H.walking&&d<10&&Math.sin(t*.43)>-.38&&!g.flight;
  let walking=false;
  if(follow){
   const x=c.x+(p.x-c.x)*dt*1.34/d,z=c.z+(p.z-c.z)*dt*1.34/d;
   if(plantable(I,x,z)&&Math.hypot(x+31,z-40)<12&&!villageBlocked(x,z)&&I.trees.every(([a,b,r])=>Math.hypot(x-a,z-b)>r+1.1)){
    c.set(x,I.height(x,z),z);walking=true
   }
  }
  const turn=(d<10?Math.atan2(p.x-c.x,p.z-c.z):.83)-cow.rotation.y;
  cow.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*dt*2;
  L.legs.forEach((leg,i)=>leg.rotation.x=walking ? .4*Math.sin(t*7+(i===0||i===3?0:Math.PI)):0);
  L.muzzle.rotation.x+=((walking||d<3||(S.observe&&!S.observe.moment&&S.observe.shot===0) ? .1 :.7+.61*Math.sin(t*1.27))-L.muzzle.rotation.x)*dt*3;
  L.tail.rotation.z=.46*Math.sin(t*2.6)
 }
 if(g.phase||g.flight||g.returning||H.crossing||H.sleeping||g.carry!==null)return false;
 const swing=L.pivot;
 swing.rotation.x=(L.riding ? .46 : .036)*Math.sin(t*1.73);
 if(L.riding){
  const a=swing.rotation.x;
  H.walking=false;H.yaw=0;H.j=-1;H.em=null;H.sh.visible=false;
  p.set(-36,L.frame.position.y+3.45-2.92*Math.cos(a),-15-2.92*Math.sin(a)+.13);
  H.g.rotation.set(a*.68,0,0);
  if(!L.thighs)L.thighs=['LeftUpLeg','RightUpLeg'].map(n=>H.g.getObjectByName(n)).filter(Boolean);
  for(const bone of L.thighs){
   if(!bone.userData.seated){bone.userData.seated=bone.quaternion.clone();bone.rotateX(-1.25);bone.userData.pose=bone.quaternion.clone()}
   bone.quaternion.copy(bone.userData.pose)
  }
  g.buttons('stand',[['Hop off',()=>{L.riding=false;for(const b of L.thighs)b.quaternion.copy(b.userData.seated);p.set(-36,I.height(-36,-13),-13);H.j=0}]])
 }else if(dist(-36,-15)<4){
  g.buttons('swing',[['Sit on swing',()=>{H.walking=false;L.riding=true;window.IslandBook?.mark(S,'swing');R.orb.tTh=.45;R.orb.tR=10}]])
 }else if(dist(-34,11)<4.6){
  g.buttons('mango'+(S.opts.play.mangoes||0),[['Shake tree · '+(S.opts.play.mangoes||0)+' mangoes',()=>{
   if(L.shake)return;
   H.walking=false;L.shake=3;window.IslandBook?.mark(S,'mango');L.collect=p.clone().sub(L.mango.position);L.collect.y+=.85;
   S.opts.play.mangoes=S.opts.play.harvest();L.harvest=t+3;
   S.opts.play.notify('6 mangoes collected!')
  }]])
 }else if(dist(-57,-11)<4.8){
  g.buttons('fish',[['Feed fish',()=>{H.walking=false;L.feed=6;window.IslandBook?.mark(S,'fish');H.em={k:'nod',t:0,d:1};R.orb.tTh=Math.PI/2;R.orb.tPh=.72;R.orb.tR=12}]])
 }else if(cow&&dist(cow.position.x,cow.position.z)<4){
  g.buttons('gauri',[['Pet Gauri',()=>{window.IslandBook?.mark(S,'cow');spawnHearts(S,cow.position.clone().add(new T.Vector3(0,1.7,0)))}]])
 }else return false;
 g.checked=0;return true
}
function adventureFrame(S,H,t,dt,host){
 const g=S.play,a=S.opts.play,p=H.g.position,I=S.island;
 if(g.trip){
   const trip=g.trip, u=Math.min(1,(trip.age+=dt)/5.5),q=.5-.5*Math.cos(Math.PI*u);
   const dest=S.setu[trip.end];
   p.lerpVectors(trip.from,dest,q);
   p.y+=Math.sin(Math.PI*q)*18+3*Math.sin(Math.PI*u);
   H.deck=p.y;H.g.rotation.y=Math.PI*Math.min(1,u*4);
   if(u===1){
     g.trip=null;g.phase='place';H.deck=dest.y;
     H.crossing={i:trip.end,to:trip.end,t:0};H.setuHop=0;
     R.orb.tTh=Math.PI;R.orb.tPh=.88;R.orb.tR=8
   }
 }
 if(g.fall){
   const f=g.fall,k=Math.min(1,(f.age+=dt)/.86);
   g.prize.position.lerpVectors(f.from,S.lastGold.position,k);
   g.prize.position.y+=1.1*Math.sin(k*Math.PI);
   g.prize.rotation.y=2*Math.PI*k;g.prize.scale.setScalar(.69+1.21*k);
   if(k===1){
     g.prize.visible=false;S.lastGold.visible=true;g.fall=null;
     spawnSparks(S,S.lastGold.position.clone(),0xffcf48,40)
   }
 }
 if(g.hud?.parentNode!==host)outingHUD(S,H,host);
 g.controls.hidden=!g.flight;
 if(g.flight||H.lift>.05){
  if(!H.cape)flightCape(H);
  H.cape.visible=true;waveCape(H,t);
  H.g.rotation.x=H.walking?.37:.04;
  H.g.rotation.z=.13*Math.sin(t*2);H.g.position.y+=H.lift+.075*Math.sin(t*2.8);
 }else if(H.cape)H.cape.visible=false;
 let near=false;
 for(const [i,m] of g.troupe.entries()){
   const b=m.body,dx=p.x-b.position.x,dz=p.z-b.position.z;
   const jump=Math.max(0,Math.sin((3.4+i*.21)*t+i*1.43));
   if(Math.hypot(dx,dz)<4.8&&H.lift<2)near=true;
   b.position.y=m.y+.55*jump*jump;b.rotation.y=Math.atan2(dx,dz);
   b.rotation.z=.17*Math.sin(t*4.2+i);
   m.arms.forEach((arm,k)=>arm.rotation.z=(k?1:-1)*(1.32+Math.sin(t*5+i+k*.9)))
 }
 if(near&&!g.near&&!g.phase&&!g.flight){
  R.orb.tTh=Math.atan2(p.x+44,p.z+10);R.orb.tPh=1.18;R.orb.tR=15;
  a.quiet();g.greeting=t;H.walking=false
 }
 g.near=near;
 let message='';
 if(near&&g.greeting){
   message=['Moti · Hanu! Come dance with us!','Hanu · Ready? One, two, jump!','Chiku · Double-tap Hanu to join in!'][Math.floor((t-g.greeting)/3)]||'';
   if(H.j>=0&&!g.cheered){g.cheered=t;window.IslandBook?.mark(S,'monkeys');spawnSparks(S,p.clone(),0xffbd42,24)}
   if(g.cheered)message=t-g.cheered<3?'Moti · What a leap! Jai Shri Ram!':''
 }else g.cheered=0;
 const familiar=islandLife(S,H,t,dt);
 const active=placeFrame(S,H,t,dt)||familiar;
 if(S.discover.message)message=S.discover.message;
 if(g.phase){
   g.prize.material.emissiveIntensity=.8+.48*Math.sin(t*4);
   if(g.phase==='pick'){
     g.prize.position.y=1.04+.09*Math.sin(t*3);
     message='Your golden stone is glowing on the Setu path.'
   }
   const stage=g.phase;
   const labels={pick:'Pick up stone',carry:'Go to Ram Setu',place:'Place stone'};
   if(g.trip){message='Across the sea to Ram Setu…';g.buttons(stage,[])}
   else g.buttons(stage,[[labels[stage],()=>handleStone(S,H,stage)],['Auto',()=>handleStone(S,H,'auto')]])
 }else if(g.returning){
   g.buttons('return',[['Back to the tree',()=>{
     H.crossing=null;H.deck=null;H.setuHop=0;H.walking=false;g.returning=false;p.set(2.1,0,2.5);
     Object.assign(R.orb,{th:.7,tTh:.7,ph:1.29,tPh:1.29,r:13,tR:13})
   }]])
 }else if(g.carry!==null){
   g.buttons('plant',[['Plant here',()=>plantWhite(S,H,p.x+Math.sin(H.yaw),p.z+Math.cos(H.yaw))]])
 }else if(!g.flight&&Math.hypot(p.x,p.z+43)<7){
   g.checked=0;
 }else if(active){g.checked=0}
 else if(a.flags.daisies&&!g.flight&&!H.sleeping&&!H.walking&&!near){
   let min=1.6,id=-1;
   if(!g.checked||t-g.checked>.35||g.last==='plant'){
    g.checked=t;
    I.daisySites.forEach((site,i)=>{const d=(site.x-p.x)**2+(site.z-p.z)**2;if(d<min){min=d;id=i}});
    g.buttons('flower'+id,id<0?[]:[['Pick daisy',()=>pickWhite(S,H,id)]])
   }
 }else{g.checked=0;g.buttons('none',[])}
 landmarkFrame(S,H,t,dt);
 retreatFrame(S,H,host,dt);
 window.IslandGames?.nearby(S,H,t,id=>startSport(S,id));
 g.talk.classList.toggle('troupe',!!(near&&message));
 if(g.talk.textContent!==message)g.talk.textContent=message
}

function gameify(S){
  addChests(S);
  const sc=S.scene,r=rng(77),h=S.h,G={blooms:[],fx:[],pollen:null,flock:[],hanu:null,diyas:[],bgTrees:[]};S.G=G;
  const glowW=glowTex(255,250,225),glowO=glowTex(255,190,90);S.disp.push(glowW,glowO);G.glowW=glowW;G.glowO=glowO;
  focusGarden(S);buildSetu(S);islandPlay(S);
  const hT=heartTex();S.disp.push(hT);G.heartT=hT;
  // sun disc and halo low in the sky, behind the tree from the opening view
  const sunM=new T.SpriteMaterial({map:glowW,color:0xFFF3D6,transparent:true,depthWrite:false,fog:false,blending:T.AdditiveBlending});
  const sunS=new T.Sprite(sunM);sunS.position.set(-70,62,-190);sunS.scale.setScalar(70);sc.add(sunS);
  const sunC=new T.Sprite(new T.SpriteMaterial({map:glowW,color:0xFFFFFF,transparent:true,depthWrite:false,fog:false,blending:T.AdditiveBlending}));sunC.position.copy(sunS.position);sunC.scale.setScalar(6);sc.add(sunC);
  // soft mist banks on the horizon
  const mistM=new T.SpriteMaterial({map:glowW,color:0xFFFFFF,transparent:true,opacity:.3,depthWrite:false});
  for(let i=0;i<10;i++){const a=i/10*TAU+r()*.4,d=36+r()*6;const m=new T.Sprite(mistM);m.position.set(Math.cos(a)*d,3+r(),Math.sin(a)*d);m.scale.set(26+r()*10,6,1);sc.add(m)}
  // pollen / light motes drifting in the air
  const NP=Math.round(lerp(50,170,h)),pp=new Float32Array(NP*3);G.pd=[];
  for(let i=0;i<NP;i++){const a=r()*TAU,d=Math.sqrt(r())*8;G.pd.push({x:Math.cos(a)*d,y:.3+r()*4.2,z:Math.sin(a)*d,ph:r()*TAU,sp:.15+r()*.25})}
  const pg=new T.BufferGeometry();pg.setAttribute('position',new T.BufferAttribute(pp,3));
  G.pollen=new T.Points(pg,new T.PointsMaterial({size:.13,map:glowW,color:h<.2?0xEDE3C8:0xFFF1A8,transparent:true,depthWrite:false,blending:T.AdditiveBlending,sizeAttenuation:true}));sc.add(G.pollen);
  // a little flock that circles high over the meadow (more of them on a happy tree)
  const nf=S.island?0:Math.round(lerp(2,6,h));for(let i=0;i<nf;i++){const b=makeBird([0xFFFFFF,0xF7E7C6,0xE8F1FF][i%3]);b.scale.setScalar(.85);sc.add(b);G.flock.push({g:b,ph:i*.55,off:new T.Vector3((r()-.5)*1.6,(r()-.5)*.8,(r()-.5)*1.6)})}
  // flower kinds for the tap-to-bloom toy
  G.bloomG=[0xff95b8,0xffcc55,0xfffefa,0xffac68].map(c=>meadowBloom(c,.39,.126));
  G.bloomM=new T.MeshLambertMaterial({vertexColors:true});G.stemM=new T.MeshLambertMaterial({color:0x4F9A3A});
  G.stemG=new T.CylinderGeometry(.006,.009,.4,5);G.stemG.translate(0,.2,0);
  S.disp.push(...G.bloomG,G.stemG,G.bloomM,G.stemM);
  // models
  const k=S.key;
  const placeHanu=(g,extra)=>{if(arrivals[S.opts.visit]){
     const [x,z]=arrivals[S.opts.visit];g.position.set(x,S.island.height(x,z),z)
    }
    else if(S.opts.visit==='pond')g.position.set(-56,S.island.height(-56,-11),-11);
    else if(S.opts.visit==='mango')g.position.set(-32,S.island.height(-32,13),13);
    else if(S.opts.visit==='swing')g.position.set(-36,S.island.height(-36,-13),-13);
    else if(S.opts.visit==='cow'&&S.life.cow)g.position.set(3.72,0,-4.65);
    else if(S.opts.visit==='monkeys')g.position.set(-44,1,-6);
    else if(S.opts.visit==='peacock')g.position.set(42,1.2,9);
    else if(S.opts.visit==='falls')g.position.set(72,1,13);
    else if(S.opts.shorePreview&&S.setu)g.position.set(0,-1,124);else if(S.play.phase)g.position.set(-2.98,.4,19);
    else if(S.play.flight){g.position.set(4.5,0,6.7);Object.assign(R.orb,{th:Math.PI,tTh:Math.PI,ph:1.17,tPh:1.17})}
    else g.position.set(2.1,0,2.5);sc.add(g);G.hanu=Object.assign({g,j:-1,hop:3+Math.random()*4,yaw:0,path:[]},extra);
    const sh=new T.Mesh(new T.PlaneGeometry(1.1,.8),S.shM);sh.rotation.x=-Math.PI/2;sh.position.set(2.7,.03,3.1);sc.add(sh);G.hanu.sh=sh;
    const label=document.createElement('canvas');label.width=160;label.height=96;
    const ctx=label.getContext('2d');ctx.font='bold 56px sans-serif';ctx.lineWidth=7;ctx.strokeStyle='#38526b';ctx.fillStyle='white';
    ctx.strokeText('Zzz',18,69);ctx.fillText('Zzz',18,69);
    const map=new T.CanvasTexture(label);S.disp.push(map);
    const zz=new T.Sprite(new T.SpriteMaterial({map,depthTest:false,depthWrite:false}));zz.scale.set(1.15,.69,1);zz.visible=false;zz.renderOrder=100;sc.add(zz);G.hanu.zz=zz};
  const staticHanu=()=>loadModel('hanu').then(m=>{if(S.dead)return;if(!m){S.hanuSprite();return}const g=new T.Group();g.add(modelMesh(m,1.45));placeHanu(g,{})});
  // the walking Hanu: a rigged model with a walk cycle; falls back to the still model
  if(S.opts.hanu3d)loadWalker().then(w=>{if(S.dead)return;if(!w){staticHanu();return}
    // The animated model is cached across meadow changes. Restore the source material on exit.
    w.root.traverse(o=>{
      if(!o.isMesh)return;
      const base=o.userData.originalMat??=o.material;
      if(!S.opts.valley){o.material=base;return}
      const cel=o.material=base.clone();
      cel.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <output_fragment>',`
          vec3 nrm=normalize(normal);
          float lit=dot(nrm,normalize(vec3(-.55,.72,.45)));
          vec3 tone=mix(vec3(.44,.47,.64),vec3(1.02,.96,.83),smoothstep(.08,.14,lit));
          outgoingLight=mix(diffuseColor.rgb*tone,outgoingLight,.22);
          outgoingLight=mix(vec3(.035,.021,.042),outgoingLight,smoothstep(.12,.21,abs(nrm.z)));
          #include <output_fragment>
          gl_FragColor.a=.42;
        `);
      };
    });
    const g=new T.Group();g.add(w.root);const mixer=new T.AnimationMixer(w.root);const act=mixer.clipAction(w.clip);act.play();act.timeScale=0;
    placeHanu(g,{mixer,act,walker:1})});
  // one lit diya on the ground for every day of the current streak, scattered around the clearing (capped at 60)
  const NDY=Math.min(60,Math.max(0,S.opts.streak|0));G.diyas=[];
  if(NDY)loadModel('diya').then(m=>{if(S.dead||!m)return;const base=modelMesh(m,.55,.55);
    const scatter=rng(317),spots=[];
    for(let i=0;i<NDY;i++){
      let x,z;
      for(let j=0;j<100;j++){
        const a=.94+i*2.39996+(scatter()-.5)*(j?6:.45),radius=2.2+scatter()*3.3;
        x=Math.cos(a)*radius;z=Math.sin(a)*radius;
        if(Math.hypot(x+5.7,z-3.4)>2.6 && Math.hypot(x-2.1,z-2.5)>1 &&
           !(z>0 && Math.abs(x)<1.2) && spots.every(([u,v])=>Math.hypot(x-u,z-v)>.78))break;
      }
      spots.push([x,z]);
      const g=new T.Group();g.position.set(x,0,z);g.rotation.y=r()*TAU;
      const mesh=base.clone();g.add(mesh);sc.add(g);
      const gl=new T.Sprite(new T.SpriteMaterial({map:glowO,color:0xFFC870,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));gl.position.set(0,.44,0);gl.scale.setScalar(1.05);g.add(gl);
      G.diyas.push({g,mesh,gl,flare:0,ph:r()*TAU})}});
  // the journal tree itself: the same storybook model (a fuller banyan once the month is lush)
  // every tree is the banyan model crossed three ways, so it is round from all sides
  roundTree().then(m=>{if(S.dead||!m)return;heroTree(S,m);if(S.island)return;
    sc.children.filter(o=>o.userData.bg).forEach(o=>{o.visible=false});
    const rr=rng(19);const mat=new T.MeshLambertMaterial({map:m.tex,emissiveMap:m.tex,emissive:0xffffff,emissiveIntensity:.5});
    const tint=col(0xD8CFA6,0xFFFFFF,clamp((h-.05)/.4,0,1));mat.color.copy(tint);mat.emissive.copy(tint);S.disp.push(mat);
    for(let i=0;i<11;i++){const ang=i/11*TAU+rr()*.3,d=11.5+rr()*6;const g=new T.Group();g.position.set(Math.cos(ang)*d,0,Math.sin(ang)*d);
      const H=lerp(2.8,3.8,h)*(.8+rr()*.5),mesh=new T.Mesh(m.g,mat);const s2=H/(m.max[1]-m.min[1]);mesh.scale.set(s2*1.2,s2,s2*1.2);mesh.position.y=-m.min[1]*s2-H*.04;
      g.rotation.y=rr()*TAU;g.add(mesh);g.userData.ph=rr()*6;sc.add(g);G.bgTrees.push(g);if(S.kitOn)g.visible=false}
  });
}
function spawnSparks(S,p,color,n){const G=S.G;const N=n||14,pos=new Float32Array(N*3),v=[];
  for(let i=0;i<N;i++){pos[i*3]=p.x;pos[i*3+1]=p.y;pos[i*3+2]=p.z;const a=Math.random()*TAU,u=Math.random();v.push(new T.Vector3(Math.cos(a)*(1+u*1.6),1.5+Math.random()*2.2,Math.sin(a)*(1+u*1.6)))}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));
  const pts=new T.Points(g,new T.PointsMaterial({size:.2,map:G.glowW,color,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));S.scene.add(pts);
  G.fx.push({kind:'spark',o:pts,v,t:0,life:1})}
function spawnHearts(S,p){const G=S.G;for(let i=0;i<3;i++){const s=new T.Sprite(new T.SpriteMaterial({map:G.heartT,transparent:true,depthWrite:false}));
  s.position.copy(p).add(new T.Vector3((i-1)*.3,0,0));s.scale.setScalar(.01);S.scene.add(s);G.fx.push({kind:'heart',o:s,t:-i*.12,life:1.4,x:(i-1)*.35})}}
function spawnBloom(S,p){const G=S.G;
  if(G.blooms.length>=28){const old=G.blooms.shift();old.die=0}
  const ti=Math.floor(Math.random()*G.bloomG.length);const g=new T.Group();g.position.set(p.x,0,p.z);g.rotation.y=Math.random()*TAU;
  g.add(new T.Mesh(G.stemG,G.stemM),new T.Mesh(G.bloomG[ti],G.bloomM));g.children[1].position.y=.01;g.traverse(o=>{if(o.isMesh)o.castShadow=true});
  g.scale.setScalar(.001);S.scene.add(g);const b={g,t:0,s:.9+Math.random()*.5};G.blooms.push(b);G.fx.push({kind:'bloom',b})}
function leafBurst(S){const G=S.G,m=new T.MeshLambertMaterial({color:S.h<.2?0xC2A15A:0x8FD14F,side:T.DoubleSide}),geo=new T.PlaneGeometry(.14,.09);
  for(let i=0;i<12;i++){const l=new T.Mesh(geo,m);if(G.hero){const a=G.heroLeaf[Math.floor(Math.random()*G.heroLeaf.length)];l.position.copy(a).applyMatrix4(S.canopy.matrixWorld)}
    else{const b=S.blobs[i%S.blobs.length];l.position.copy(b.p).add(new T.Vector3((Math.random()-.5)*b.s,-b.s*.5,(Math.random()-.5)*b.s))}S.scene.add(l);
    G.fx.push({kind:'leaf',o:l,t:0,life:3.2,sx:(Math.random()-.5)*.8,sz:(Math.random()-.5)*.8,ph:Math.random()*6})}
  G.fx.push({kind:'disp',t:0,life:3.3,list:[m,geo]})}
let WALK=null;
function addScript(src){return new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=no;document.head.appendChild(s)})}
function loadWalker(){return WALK||(WALK=gltfL().then(()=>fetch('m3d/hanu_walk.json')).then(r=>{if(!r.ok)throw 0;return r.json()}).then(j=>new Promise((ok,no)=>{
    const s2=atob(j.b64),u=new Uint8Array(s2.length);for(let i=0;i<s2.length;i++)u[i]=s2.charCodeAt(i);
    new T.GLTFLoader().parse(u.buffer,'',gl=>{
      const root=gl.scene,clip=gl.animations[0];if(!clip){no();return}
      // keep him walking on the spot: drop sideways/forward root motion, keep the bob
      clip.tracks.forEach(t=>{if(/position$/.test(t.name)){const v=t.values;for(let i=3;i<v.length;i+=3){v[i]=v[0];v[i+2]=v[2]}}});
      root.traverse(o=>{if(o.isMesh){const m0=o.material;const tex=m0&&m0.map;o.material=new T.MeshLambertMaterial({map:tex,emissiveMap:tex,emissive:tex?0xffffff:0,emissiveIntensity:.38});
        o.castShadow=true;o.frustumCulled=false}});
      root.updateMatrixWorld(true);
      // size him from his skeleton (a skinned mesh's box ignores the armature's scale)
      let y0=1e9,y1=-1e9;const v=new T.Vector3();root.traverse(o=>{if(o.isBone){o.getWorldPosition(v);y0=Math.min(y0,v.y);y1=Math.max(y1,v.y)}});
      if(!(y1>y0)){const bb=new T.Box3().setFromObject(root);y0=bb.min.y;y1=bb.max.y}
      const k=1.45/((y1-y0)*1.06||1);root.scale.multiplyScalar(k);root.position.y=-y0*k;
      ok({root,clip})},no)})).catch(()=>null))}
let ROUND=null;
function roundTree(){return ROUND||(ROUND=loadModel('banyan').then(m=>{if(!m)return null;
  const P=m.g.attributes.position.array,N=m.g.attributes.normal.array,UV=m.g.attributes.uv.array,I=m.g.index.array,n=P.length/3,K=3;
  const pos=new Float32Array(n*3*K),nor=new Float32Array(n*3*K),uv=new Float32Array(n*2*K),idx=new Uint32Array(I.length*K);
  for(let k=0;k<K;k++){const a=k*Math.PI/K,c=Math.cos(a),sn=Math.sin(a);
    for(let i=0;i<n;i++){const x=P[i*3],y=P[i*3+1],z=P[i*3+2]*1.25,o=(k*n+i)*3;pos[o]=x*c+z*sn;pos[o+1]=y;pos[o+2]=-x*sn+z*c;
      const nx=N[i*3],nz=N[i*3+2];nor[o]=nx*c+nz*sn;nor[o+1]=N[i*3+1];nor[o+2]=-nx*sn+nz*c;uv[(k*n+i)*2]=UV[i*2];uv[(k*n+i)*2+1]=UV[i*2+1]}
    for(let j=0;j<I.length;j++)idx[k*I.length+j]=I[j]+k*n}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex(new T.BufferAttribute(idx,1));
  g.computeBoundingBox();g.computeBoundingSphere();const bb=g.boundingBox;
  return {g,tex:m.tex,img:m.img,min:[bb.min.x,bb.min.y,bb.min.z],max:[bb.max.x,bb.max.y,bb.max.z]};
}))}
/* canopy points from the model's own texture: green, outward-facing vertices, around the whole crown */
function canopyPts(m){
  const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.drawImage(m.img,0,0,128,128);const px=x.getImageData(0,0,128,128).data;
  const P=m.g.attributes.position.array,N=m.g.attributes.normal.array,UV=m.g.attributes.uv.array,n=P.length/3;
  const y0=m.min[1],yr=m.max[1]-y0,x0=m.min[0],xr=m.max[0]-x0;const green=[];
  for(let i=0;i<n;i++){const u=Math.min(127,Math.floor(UV[i*2]*128)),v=Math.min(127,Math.floor(UV[i*2+1]*128));const k=(v*128+u)*4,r=px[k],g=px[k+1],b=px[k+2];
    if(g>r*1.05&&g>b*1.15&&P[i*3+1]>y0+yr*.46)green.push(i)}
  const NB=12,low=[],top=[];for(let b=0;b<NB;b++){low.push([]);top.push(null)}
  green.forEach(i=>{const x=P[i*3],z=P[i*3+2],rl=Math.hypot(x,z)||1;const b=Math.floor(((Math.atan2(z,x)/TAU)+1)%1*NB);
    if(!top[b]||P[i*3+1]>P[top[b]*3+1])top[b]=i;if((N[i*3]*x+N[i*3+2]*z)/rl>.3&&rl>xr*.18)low[b].push(i)});
  const anchors=[];low.forEach(L=>{if(!L.length)return;L.sort((a,b)=>P[a*3+1]-P[b*3+1]);const yMin=P[L[0]*3+1];
    const pick=L.filter(i=>P[i*3+1]<yMin+yr*.12).slice(0,40);const i=pick[Math.floor(pick.length/2)];const v=new T.Vector3(P[i*3],P[i*3+1],P[i*3+2]);v.userData=Math.atan2(v.z,v.x);anchors.push(v)});
  const perches=top.filter(i=>i!=null).map(i=>new T.Vector3(P[i*3],P[i*3+1],P[i*3+2]));
  return {anchors,perches};
}
/* hero tree from the MegaKit: the broadleaf tree with the widest crown, notes hung from its lower leaves */
function oakHero(S){
  const G=S.G,H=1.13*lerp(10.5,13,S.h),grp=S.island.oak(),s=H/5.962;
  grp.setMatrixAt(0,new T.Matrix4().makeScale(s*.74,s,s*.74));
  if(S.opts.sky==='night'){
    // The oak owns its material, so the rest of the forest stays moonlit.
    grp.material.fragmentShader=grp.material.fragmentShader.replace('gl_FragColor=vec4(col,1.);',`
      float rim=pow(1.-abs(dot(normalize(N),normalize(cameraPosition-P))),2.);
      float flecks=fb(P.xy*2.4+P.z*.36);
      float warmth=K.g>K.r ? .095+.21*rim+.27*smoothstep(.44,.83,flecks) : .085+.12*rim+.12*exp(-abs(P.y)*.8);
      col+=vec3(1.,.655,.216)*warmth*(.96+.04*sin(time*1.4+P.y));
      gl_FragColor=vec4(col,1.);`);
    const c=document.createElement('canvas');c.width=c.height=128;
    const ctx=c.getContext('2d'),fade=ctx.createRadialGradient(64,64,0,64,64,64);
    fade.addColorStop(0,'white');fade.addColorStop(.45,'rgba(255,255,255,.44)');fade.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle=fade;ctx.fillRect(0,0,128,128);
    const map=new T.CanvasTexture(c);S.disp.push(map);
    const light={map,color:0xffbd54,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false};
    const halo=new T.Sprite(new T.SpriteMaterial({...light,opacity:.14}));
    halo.position.y=H*.64;halo.scale.set(H*1.48,H*1.38,1);S.canopy.add(halo);
    const pool=new T.Mesh(new T.PlaneGeometry(7,7),new T.MeshBasicMaterial({...light,opacity:.22}));
    pool.rotation.x=-Math.PI/2;pool.position.y=.185;S.scene.add(pool);
  }
  const pts=[],{position,color}=grp.geometry.attributes;
  for(let i=0;i<position.count;i++){
    if(color.getY(i)>color.getX(i))pts.push(new T.Vector3().fromBufferAttribute(position,i).multiply(new T.Vector3(s*.74,s,s*.74)));
  }
  if(G.heroMesh&&G.heroMesh.parent)G.heroMesh.parent.remove(G.heroMesh);
  if(!G.hero){S.tree.visible=false;S.canopy.children.forEach(o=>{if(o.isMesh)o.visible=false});const hero=new T.Group();S.scene.add(hero);hero.add(S.canopy);G.hero=hero}
  S.canopy.add(grp);grp.visible=!S.opts.unity;G.heroMesh=grp;S.kitHero=1;
  // leaf vertices in canopy space: low outer ones hold notes, the top ones are perches
  if(!pts.length)return;let y0=1e9,y1=-1e9;pts.forEach(v=>{y0=Math.min(y0,v.y);y1=Math.max(y1,v.y)});const yr=y1-y0;
  const NB=12,anchors=[],perches=[],NA=Math.max(16,Math.min(30,S.tags.length+4));
  for(let bI=0;bI<NB;bI++){const L=pts.filter(v=>{const a=((Math.atan2(v.z,v.x)/TAU)+1)%1;return Math.floor(a*NB)===bI});if(!L.length)continue;
    const top=L.reduce((m,v)=>v.y>m.y?v:m,L[0]);perches.push(top.clone());
  }
  // note anchors: NA angular slots round the crown's lower edge, alternating two heights so 25+ notes don't touch
  for(let bI=0;bI<NA;bI++){const L=pts.filter(v=>{const a=((Math.atan2(v.z,v.x)/TAU)+1)%1;return Math.floor(a*NA)===bI});if(!L.length)continue;
    const band=bI%2?.22:.1;const low=L.filter(v=>v.y<y0+yr*band).sort((a,b)=>Math.hypot(b.x,b.z)-Math.hypot(a.x,a.z));const c=low[Math.floor(low.length*.15)]||L.reduce((m,v)=>v.y<m.y?v:m,L[0]);anchors.push(c.clone())}
  if(anchors.length){anchors.sort((a,b)=>Math.atan2(a.x,a.z)-Math.atan2(b.x,b.z));
    const na=anchors.length,st=[7,5,11,13].find(q=>na%q)||1;S.tags.forEach((piv,i)=>{const a=anchors[(i*st)%na],out=new T.Vector3(a.x,0,a.z).normalize();const tier=Math.floor(i/na);
      piv.position.set(out.x*(3.55+tier*.25),Math.min(a.y,3.65+i%3*.48)-tier*.18,out.z*(3.55+tier*.25))})}
  G.perch=perches.map(l=>({l,w:new T.Vector3()}));S.birds.forEach((b,i)=>{if(G.perch.length)b.perch=G.perch[(i*3+1)%G.perch.length].w});
  G.heroLeaf=anchors.length?anchors:[new T.Vector3(0,H*.7,0)];
}
function heroTree(S,m){
  if(S.kitHero)return;const G=S.G,hh=S.h;const H=lerp(4.2,5.3,hh);const mesh=modelMesh(m,H,.42);
  // a thin month looks dry and pale; it greens up as notes come in
  const tint=col(0xD9C58E,0xFFFFFF,clamp((hh-.05)/.4,0,1));mesh.material.color.copy(tint);mesh.material.emissive.copy(tint);
  S.tree.visible=false;S.canopy.children.forEach(o=>{if(o.isMesh)o.visible=false});
  const hero=new T.Group();S.scene.add(hero);hero.add(S.canopy);S.canopy.add(mesh);G.heroMesh=mesh;mesh.position.y-=H*.045; // sink the model's grass base into the meadow
  mesh.scale.x*=1.2;mesh.scale.z*=1.2; // a wider, rounder crown
  const sc=mesh.scale.y,sw=mesh.scale.x,oy=mesh.position.y,toL=v=>new T.Vector3(v.x*sw,v.y*sc+oy,v.z*sw);
  const cp=canopyPts(m);
  // hang the day notes from the canopy's lower edge, spread left to right
  const A=cp.anchors.map(toL);
  if(A.length){A.sort((a,b)=>Math.atan2(a.x,a.z)-Math.atan2(b.x,b.z));const n=S.tags.length;
    S.tags.forEach((piv,i)=>{const a=A[(i*5)%A.length],out=new T.Vector3(a.x,0,a.z).normalize();const tier=Math.floor(i/A.length);
      piv.position.set(a.x+out.x*(.12+tier*.25),a.y-.05-tier*.18,a.z+out.z*(.12+tier*.25))})}
  // birds perch on the crown and follow it as the tree turns
  const per=cp.perches.map(toL);
  G.perch=per.map(l=>({l,w:new T.Vector3()}));
  S.birds.forEach((b,i)=>{if(G.perch.length){b.perch=G.perch[(i*3+1)%G.perch.length].w}});
  G.hero=hero;G.heroLeaf=A.length?A:[new T.Vector3(0,H*.7,0)];
}
const easeOutBack=t=>{const c=1.9;return 1+(c+1)*Math.pow(t-1,3)+c*Math.pow(t-1,2)};
// Undo the previous additive pose before the animation mixer evaluates its next sample.
function restorePose(H){
 if(H.rig)for(const joint of H.rig)joint.bone.quaternion.copy(joint.base)
}
function animatePose(H,t,dt,walk,turn,fly,riding){
 if(!H.walker||riding)return;
 if(!H.rig){
  H.rig=[];H.joints={};
  for(const name of ['Head','Spine01','LeftArm','RightArm','LeftForeArm','RightForeArm','LeftUpLeg','RightUpLeg','LeftLeg','RightLeg']){
   const bone=H.g.getObjectByName(name);if(!bone)continue;
   H.joints[name]=bone;H.rig.push({bone,base:bone.quaternion.clone()})
  }
 }
 for(const j of H.rig)j.base.copy(j.bone.quaternion);
 const ease=1-Math.exp(-10*dt);
 H.pace=(H.pace||0)+((walk?H.input?.speed||1:0)-(H.pace||0))*ease;
 H.lean=(H.lean||0)+(clamp(turn,-1,1)*H.pace-(H.lean||0))*ease;
 const q=H.j/1.05,air=q>.15&&q<.85?Math.sin(Math.PI*(q-.15)/.7):0;
 const bend=q>=0&&q<1?Math.max(0,1-Math.abs(q-.133)*7.5,1-Math.abs(q-.89)*9):0;
 const idle=(1-H.pace)*(1-H.rest)*(H.j<0&&!fly?1:0);
 const glance=idle*Math.sin(t*.91)*Math.max(0,Math.sin(t*.53));
 const b=H.joints;
 if(b.Head){b.Head.rotateY(.35*glance+.18*H.lean);b.Head.rotateX(.045*idle*Math.sin(t*2.7)-.12*air);b.Head.rotateZ(.08*glance)}
 if(b.Spine01){b.Spine01.rotateX(.12*H.pace+.22*bend+.035*idle*Math.cos(t*2.7));b.Spine01.rotateZ(-.15*H.lean+.034*idle*Math.sin(t*1.6))}
 for(const side of ['Left','Right']){
  const sign=side==='Left'?1:-1;
  b[side+'Arm']?.rotateZ(sign*(.67*air+.055*idle*Math.sin(t*2.7)+(fly?.8:0)));
  b[side+'ForeArm']?.rotateX(-.34*air-.19*bend);
  b[side+'UpLeg']?.rotateX(-.37*bend-(sign===1?.66:.24)*air);
  b[side+'Leg']?.rotateX(.68*bend+.66*air)
 }
}

function gameStep(S,dt,now,cam){
  const G=S.G;if(!G)return;flowerStep(S,dt,now);
  // pollen
  const pa=G.pollen.geometry.attributes.position.array;
  G.pd.forEach((q,i)=>{q.y+=q.sp*dt*.35;if(q.y>4.6)q.y=.2;pa[i*3]=q.x+Math.sin(now*q.sp*2+q.ph)*.45;pa[i*3+1]=q.y+Math.sin(now*1.3+q.ph)*.08;pa[i*3+2]=q.z+Math.cos(now*q.sp*1.7+q.ph)*.45});
  G.pollen.geometry.attributes.position.needsUpdate=true;
  // flock: a wide lazy loop, each bird bobbing behind the leader
  G.flock.forEach((f,i)=>{const t=now*.22-f.ph*.18;const p=new T.Vector3(Math.cos(t)*6.5+f.off.x,9.2+Math.sin(t*2.1)*.6+f.off.y,Math.sin(t)*5.5+f.off.z);
    const q=new T.Vector3(Math.cos(t+.05)*6.5+f.off.x,p.y,Math.sin(t+.05)*5.5+f.off.z);f.g.position.copy(p);f.g.lookAt(q);
    const fl=Math.sin(now*14+i)*.8*(Math.sin(now*.9+i)>-.2?1:.15);f.g.userData.wings[0].rotation.z=fl;f.g.userData.wings[1].rotation.z=-fl});
  const H=G.hanu;if(H){
    const pos=H.g.position;
    const flying=S.play.flight;
    H.lift=lerp(H.lift||0,flying?S.play.alt:0,Math.min(1,dt*4));
    const visit=S.discover;
    if(H.input&&!H.sleeping)H.walking=true;
    if(H.input&&H.sprintAt&&performance.now()>=H.sprintAt)H.input.speed=1.6;
    if(visit.mode)H.walking=false;
    if(visit.cross&&H.sleeping)visit.cross=0;
    if(visit.cross&&(!H.walking||Math.abs(pos.z+38)>8.4)){if(visit.cross*(pos.z+38)>8.4)window.IslandBook?.mark(S,'bridge');visit.cross=0;H.walking=false}
    let walking=H.walking&&!H.sleeping,face=visit.cross?(visit.cross<0?0:Math.PI):S.observe?.heading??(R.orb.th+(H.input?.angle||0));
    if(H.target&&!flying){
      const tx=H.target.x-pos.x,tz=H.target.z-pos.z,td=Math.hypot(tx,tz);
      if(td<.72){H.target=null;H.walking=false;H.input=null;walking=false}
      else {face=Math.atan2(-tx,-tz);if(H.input)H.input.angle=face-R.orb.th}
    }
    // Keep the follow camera behind the direction of travel. The user still
    // gets a smooth orbit while stationary, but one-finger movement feels
    // like steering Hanumanji instead of dragging a separate camera.
    if(walking&&!flying&&!S.observe)R.orb.tTh=face;
    if(flying&&!walking)face+=Math.PI;
    if(walking||H.crossing&&H.crossing.i!==H.crossing.to){
      const dx=-Math.sin(face),dz=-Math.cos(face),step=dt*(S.observe?1.15:flying?7:3.3)*(H.input?.speed||1);
      face+=Math.PI;
      const I=S.island,x=pos.x+dx*step,z=pos.z+dz*step;
      if(S.mountain?.step(pos,x,z)){ /* constrained to the mountain paths */ }else if(!flying&&(S.village&&villageBlocked(x,z)||(Math.abs(x+31)<13&&Math.abs(z+38)<6.8&&Math.abs(x+31)>1.04)||
        (Math.abs(x-72)<7&&z>2&&z<9.45&&(Math.abs(x-72)>2.55||z<3.75))||(S.mandir?Math.abs(x)<8.7&&z< -47.52&&z> -59.6:Math.abs(x)<3.1&&Math.abs(z+48.2)<.4))){
        H.walking=walking=false;
      }else if(flying){
        if(I.shore(x,z)>1){pos.x=x;pos.z=z}else walking=H.walking=false
      }else if(setuStep(S,H,x,z,step,dz)){walking=H.walking}
      else if(Math.abs(x+31)<1.01&&Math.abs(z+38)<8.3){pos.x=x;pos.z=z}
      else if(harbor(x,z)||(I.shore(x,z)>3.7&&I.lake(x,z)>1.07&&(I.height(x,z)>-.65||I.shore(x,z)<16||Math.abs(x+31)<1.5))||
              (S.setu&&Math.abs(x)<3.5&&z<=127&&z>105)){
        pos.x=x;pos.z=z;
      }else walking=H.walking=false;
      if(!flying)for(const [tx,tz,radius] of I.trees){
        const vx=pos.x-tx,vz=pos.z-tz,dist=Math.hypot(vx,vz);
        if(dist<radius+1.05 && vx*dx+vz*dz<0){
          H.away=Math.atan2(-vx,-vz);
          walking=H.walking=false;
          H.sleeping=true;H.em=null;
          break;
        }
      }
    }
    const onBridge=Math.abs(pos.x+31)<1.15&&Math.abs(pos.z+38)<7.1;
    const deck=onBridge&&!flying?1.59-.92*Math.cos((pos.z+38)*Math.PI/14):null;
    const footbridge=S.village&&Math.abs(pos.x+42.3)<.72&&pos.z>=24.3&&pos.z<=31.7;
    const steps=S.mandir&&Math.abs(pos.x)<4.12&&pos.z< -43.2&&pos.z>=-47.53;
    H.bridge=flying?null:footbridge?1.555+1.05*Math.sin(Math.PI*(pos.z-24.3)/7.4):
     steps?21.13+1.89*clamp((-43.2-pos.z)/4.26,0,1):deck;
    const floor=visit.mode==='boat'?null:Math.abs(pos.x-72)<1.06&&Math.abs(pos.z-8)<1.06?1.187:
     harbor(pos.x,pos.z)?-.98:null;
    const platform=S.retreats.find(q=>Math.abs(pos.y-q.y)<1.65&&Math.abs(pos.x-q.x)<1.35&&Math.hypot(pos.x-q.x,pos.z-q.z)<1.35);
    const ground=(platform?.y??H.bridge??floor??H.deck??(flying?Math.max(-.4,S.island.height(pos.x,pos.z)):S.island.height(pos.x,pos.z)))+(H.setuHop||0);
    H.sh.position.set(pos.x,ground+.035,pos.z);H.sh.visible=!S.opts.unity&&!S.play.trip&&H.lift<.3;
    if(H.sleeping)face=H.away+Math.PI;else if(S.play.near&&!walking)face=Math.atan2(-44-pos.x,-10-pos.z);
    H.rest=clamp((H.rest||0)+dt*(H.sleeping&&H.j<0?1.65:-3),0,1);
    restorePose(H);
    if(H.act){H.act.timeScale+=((walking&&!flying?(S.observe ? .85 : 1.725*(H.input?.speed||1)):0)-H.act.timeScale)*Math.min(1,dt*8);if(!walking&&H.act.timeScale<.05){H.act.timeScale=0;H.act.time+=(0-H.act.time)*(-Math.expm1(-dt*6.32))}H.mixer.update(dt)}
    let d=face-H.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));H.yaw-=d*Math.expm1(-dt*(walking?7.4:2.24));
    animatePose(H,now,dt,walking,d,flying,S.life.riding);
    if(S.sit){
     H.yaw=S.sit.q.angle+Math.PI;
     for(const side of ['Left','Right']){
      const thigh=H.joints?.[side+'UpLeg'];
      thigh?.rotateX(-1.36);thigh?.rotateZ(side==='Left' ? .65 : -.65);
      H.joints?.[side+'Leg']?.rotateX(1.85);
      H.joints?.[side+'ForeArm']?.rotateX(-.42)
     }
    }
    let y=0,sx=1,sy=1,spin=0;
    if(H.j>=0){H.j+=dt;const p=H.j/1.05;
      if(p<.15){const q=p/.15;sy=1-.22*Math.sin(q*Math.PI/2);sx=1+.12*Math.sin(q*Math.PI/2)}
      else if(p<.85){const q=(p-.15)/.7;y=5.35*q*(1-q);sy=1+.12*Math.cos(q*Math.PI);sx=1-.06*Math.cos(q*Math.PI);spin=walking?0:q*TAU}
      else if(p<1){const q=(p-.85)/.15;sy=1-.18*Math.sin(q*Math.PI);sx=1+.1*Math.sin(q*Math.PI)}
      else H.j=-1}
    else if(walking){H.em=null}
    else if(H.em){const E=H.em;E.t+=dt;const p=E.t/E.d;
      if(p>=1)H.em=null;
      else if(E.k==='bounce'){const q=(p*3)%1;y=Math.sin(q*Math.PI)*.38;sy=1+(q<.12||q>.88?-.12:.06);sx=1+(q<.12||q>.88?.08:-.03)}
      else if(E.k==='spin'){spin=easeIO(p)*TAU*2;y=Math.sin(p*Math.PI)*.25}
      else if(E.k==='wiggle'){H.g.rotation.z=Math.sin(p*TAU*3)*.28*(1-p);sy=1+Math.sin(p*TAU*6)*.04}
      else if(E.k==='nod'){sy=1-Math.abs(Math.sin(p*TAU*2))*.16;sx=1+Math.abs(Math.sin(p*TAU*2))*.09}
      else if(E.k==='grow'){const k=Math.sin(p*Math.PI);sx=sy=1+k*.3;y=k*.15}}
    else{H.hop-=dt;sy=1+Math.sin(now*2.2)*.018;sx=1-Math.sin(now*2.2)*.01;
      if(H.hop<0&&!H.walker){const q=-H.hop/.5;if(q<1){y=Math.sin(q*Math.PI)*.22}else H.hop=5+Math.random()*5}}
    const rest=easeIO(H.rest);
    H.g.position.y=S.sit?S.sit.q.y-(H.walker ? .32 : 0):ground+y+rest*(.44+.022*Math.sin(now*2));
    H.g.rotation.order='YXZ';H.g.rotation.y=H.yaw+spin;
    H.g.rotation.x=-rest*1.49;
    if(H.zz){H.zz.visible=!!H.sleeping&&rest>.5;H.zz.position.copy(pos);H.zz.position.y+=.98+.085*Math.sin(now*2.4)}
    H.g.rotation.y=H.yaw+spin;if(!H.em||H.em.k!=='wiggle')H.g.rotation.z=0;H.g.scale.set(sx,sy,sx);if(H.sh)H.sh.scale.setScalar(1-Math.min(.5,y*.4))}
  if(H)adventureFrame(S,H,now,dt,R.canvas.parentElement);
  // diya flame breathes
  G.diyas.forEach(D=>{D.flare*=Math.pow(.15,dt);const f=1+Math.sin(now*9+D.ph)*.06+Math.sin(now*23+D.ph)*.04+D.flare*1.2;D.gl.scale.setScalar(1.05*f);D.gl.material.opacity=.75+Math.sin(now*13+D.ph)*.1});
  if(G.hero){G.hero.updateMatrixWorld(true);
    const mw=S.canopy.matrixWorld;G.perch.forEach(p=>p.w.copy(p.l).applyMatrix4(mw).add(tmpV.set(0,.06,0)))}
  // horizon trees turn to face the camera
  G.bgTrees.forEach(g=>{g.children[0].rotation.z=Math.sin(now*.8+g.userData.ph)*.015});
  // touch point fades when the finger lifts
  const tu=S.U.touch.value;tu.w+=((S.touching?1:0)-tu.w)*Math.min(1,dt*(S.touching?10:3));
  // effects
  for(let i=G.fx.length-1;i>=0;i--){const e=G.fx[i];e.t+=dt;
    if(e.kind==='spark'){const a=e.o.geometry.attributes.position.array;e.v.forEach((v,j)=>{v.y-=4.5*dt;a[j*3]+=v.x*dt;a[j*3+1]=Math.max(.05,a[j*3+1]+v.y*dt);a[j*3+2]+=v.z*dt});
      e.o.geometry.attributes.position.needsUpdate=true;e.o.material.opacity=1-e.t/e.life;e.o.material.size=.22*(1-e.t/e.life*.5);
      if(e.t>=e.life){S.scene.remove(e.o);e.o.geometry.dispose();e.o.material.dispose();G.fx.splice(i,1)}}
    else if(e.kind==='heart'){if(e.t<0)continue;const p=e.t/e.life;e.o.position.y+=dt*1.1;e.o.position.x+=Math.sin(e.t*6)*dt*.4;e.o.scale.setScalar(.45*easeOutBack(Math.min(1,p*3)));e.o.material.opacity=1-Math.max(0,(p-.6)/.4);
      if(p>=1){S.scene.remove(e.o);e.o.material.dispose();G.fx.splice(i,1)}}
    else if(e.kind==='bloom'){const b=e.b;if(b.die!=null){b.die+=dt;b.g.scale.setScalar(b.s*Math.max(0,1-b.die*3));if(b.die>.34){S.scene.remove(b.g);G.fx.splice(i,1)}}
      else{const p=Math.min(1,b.t+=dt/.7);b.g.scale.setScalar(b.s*easeOutBack(p));b.g.rotation.z=Math.sin(now*1.7+b.g.position.x)*.17}}
    else if(e.kind==='leaf'){const p=e.t/e.life;e.o.position.y=Math.max(.03,e.o.position.y-dt*1.1);e.o.position.x+=(e.sx+Math.sin(e.t*5+e.ph)*.6)*dt;e.o.position.z+=(e.sz+Math.cos(e.t*4+e.ph)*.5)*dt;
      if(e.o.position.y>.04)e.o.rotation.set(e.t*6+e.ph,e.t*4,e.t*3);if(p>=1){S.scene.remove(e.o);G.fx.splice(i,1)}}
    else if(e.kind==='disp'){if(e.t>=e.life){e.list.forEach(x=>x.dispose());G.fx.splice(i,1)}}
  }
}
// a generous screen-space box around Hanu (feet to above the head), so a finger always finds him
function hanuNear(R,e){const H=R.S&&R.S.G&&R.S.G.hanu;if(!H||!H.g.visible)return false;const rc=R.canvas.getBoundingClientRect();
  const sp=y=>{const v=H.g.position.clone();v.y+=y;v.project(R.cam);return [rc.left+(v.x+1)/2*rc.width,rc.top+(1-v.y)/2*rc.height,v.z]};
  const f=sp(-.25),h=sp(H.sleeping?.85:1.65);if(f[2]>1)return false;const ht=Math.max(40,f[1]-h[1]),hw=Math.max(46,ht*.5);
  return Math.abs(e.clientX-(f[0]+h[0])/2)<hw&&e.clientY>h[1]-Math.max(34,ht*.3)&&e.clientY<f[1]+Math.max(24,ht*.15)}
function hanuTap(R){const S=R.S,G=S.G;const H=G.hanu;
  if(S.play?.phase)return;
  S.play?.controller?.reset();
  if(S.play?.near&&H){
    H.walking=false;
    const now=performance.now();
    if(now-(H.tapTime??-1000)<420){H.j=0;H.walking=false;H.tapTime=-1000}
    else H.tapTime=now;
    return
  }
  if(S.play?.flight&&H){H.walking=false;return}
  if(H.sleeping){
    H.sleeping=false;H.walking=false;
    const o=R.orb;o.tTh=o.th=H.away;o.vt=0;
    return;
  }
  const now=performance.now();
  if(now-(H.tapTime??-1000)<420){H.j=0;H.walking=false;H.input=null;H.tapTime=-1000}
  else{H.tapTime=now;H.wasWalking=H.walking;H.walking=false}
  if(S.opts.onHanu)S.opts.onHanu();else{if(G.hanu.j<0)G.hanu.j=0;spawnHearts(S,G.hanu.g.position.clone().add(new T.Vector3(0,1.7,0)))}}
function gameTap(R,e){
  const S=R.S,G=S.G;const rc=R.canvas.getBoundingClientRect();ndc.set((e.clientX-rc.left)/rc.width*2-1,-(e.clientY-rc.top)/rc.height*2+1);ray.setFromCamera(ndc,R.cam);
  const hit=(objs)=>{const x=ray.intersectObjects(objs.filter(Boolean),true);return x[0]||null};
  if(G.hanu&&(hanuNear(R,e)||hit([G.hanu.g]))){hanuTap(R);return}
  if(outingTap(S,ray))return;
  if(G.diyas.length){const dh=hit(G.diyas.map(d=>d.g));if(dh){const D=G.diyas.find(d=>{let o=dh.object;while(o){if(o===d.g)return true;o=o.parent}return false});if(D){D.flare=1;spawnSparks(S,D.g.position.clone().add(new T.Vector3(0,.5,0)),0xFFB54A,18)}return}}
  const bh=hit(S.birds.filter(b=>b.g.visible).map(b=>b.g));
  if(bh){const b=S.birds.find(x=>{let o=bh.object;while(o){if(o===x.g)return true;o=o.parent}return false});if(b&&b.state==='sit')b.t=b.sit+1;return}
  if(G.flowers&&G.flowers.length){const fh=hit(G.flowers.map(f=>f.g));if(fh){let o=fh.object;while(o&&!o.userData.flower)o=o.parent;if(o){const f=G.flowers.find(x=>x.g===o);if(f)f.t=.25;spawnSparks(S,o.position.clone().setY(.7),0xFFD6E4,12);S.opts.onFlower&&S.opts.onFlower(o.userData.flower)}return}}
  if(hit([G.hero||S.tree])){S.shake=1;leafBurst(S);S.birds.forEach(b=>{if(b.state==='sit'&&Math.random()<.7)b.t=b.sit+1});return}
  const gp=groundPoint(S);
  if(gp&&S.play?.controller){S.play.controller.travel(gp.x,gp.z);return}
  if(gp&&Math.hypot(gp.x,gp.z)<9.5){spawnSparks(S,gp.clone().setY(.3),0xFFF2B0,10);S.U.rip.value.set(gp.x,gp.z,S.U.time.value,1)}
}
function groundAt(R,e){const rc=R.canvas.getBoundingClientRect();ndc.set((e.clientX-rc.left)/rc.width*2-1,-(e.clientY-rc.top)/rc.height*2+1);ray.setFromCamera(ndc,R.cam);
  return groundPoint(R.S)}
function groundPoint(S){
  if(!S?.opts.unity)return ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),0),new T.Vector3());
  // Intersect the actual slope, including the mountain path above the cave.
  const p=new T.Vector3(),gap=d=>{ray.ray.at(d,p);return p.y-S.island.height(p.x,p.z)};
  for(let d=.25;d<165;d+=.45){
    if(gap(d)>0)continue;
    let lo=Math.max(0,d-.45),hi=d;
    for(let i=0;i<8;i++){const mid=(hi+lo)*.5;if(gap(mid)>0)lo=mid;else hi=mid}
    return ray.ray.at(hi,p)
  }
  return null
}

/* bird state machine */
function bezier(o,a,c,b,t){const u=1-t;o.set(u*u*a.x+2*u*t*c.x+t*t*b.x,u*u*a.y+2*u*t*c.y+t*t*b.y,u*u*a.z+2*u*t*c.z+t*t*b.z);return o}
const tmpV=new T.Vector3(),tmpV2=new T.Vector3();
function farAngle(){const c=R&&R.cam?R.cam.position:{x:0,z:1};return Math.atan2(c.z,c.x)+Math.PI+(Math.random()-.5)*1.6}
function birdStep(S,b,dt,now){
  b.t+=dt;const g=b.g;
  if(g.userData.head)g.userData.wings.forEach((w,i)=>{w.rotation.order='YXZ';w.rotation.y=b.state==='sit'?(i?1:-1)*1.38:0});
  const fly=(from,to,dur,next)=>{b.from.copy(from);b.to.copy(to);b.ctl.copy(from).lerp(to,.5);b.ctl.y=Math.max(from.y,to.y)+1.6;b.dur=dur;b.t=0;b.state=next};
  if(b.state==='away'){g.visible=false;if(b.t>0){const a=farAngle();tmpV.set(Math.cos(a)*22,7+Math.random()*4,Math.sin(a)*22);g.visible=true;fly(tmpV,b.perch,4.2,'in')}return}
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
    const hp=(now*1.3+g.id)%3;if(hp<.25)g.position.y+=Math.sin(hp/.25*Math.PI)*.1;(g.userData.head||g.children[2]).rotation.y=wiggle;
    if(b.t>b.sit){
      if(b.stay){ // a short loop around the tree, then back to its perch
        const a=Math.atan2(b.perch.z,b.perch.x)+2.2;tmpV.set(Math.cos(a)*3.5,b.perch.y+1.2,Math.sin(a)*3.5);
        b.loopBack=true;fly(b.perch,tmpV,2.2,'loop');}
      else{const a=farAngle();tmpV.set(Math.cos(a)*24,9,Math.sin(a)*24);fly(b.perch,tmpV,4,'out')}
    }
    return}
}
// loop -> return to perch
function birdLoopFix(b){if(b.state==='sit'&&b.loopBack){b.loopBack=false}}

/* ---------- renderer / camera ---------- */
function ensure(){
  if(R)return R;
  const canvas=document.createElement('canvas');canvas.className='t3dc';
  let renderer;try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'})}catch(e){return null}
  renderer.setPixelRatio(Math.min(window.innerWidth<=600?1.75:2,window.devicePixelRatio||1));renderer.outputEncoding=T.sRGBEncoding;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const cam=new T.PerspectiveCamera(42,1,.1,320);
  R={canvas,renderer,cam,S:null,key:null,raf:0,last:0,
    orb:{th:.35,ph:1.2,r:10,vt:0,vp:0,tTh:.35,tPh:1.2,tR:10,idle:0},ptr:new Map(),moved:0,pinch:0};
  for(const type of ['keydown','keyup'])window.addEventListener(type,e=>R.S?.play?.controller?.key(e));
  const release=()=>R.S?.play?.controller?.reset();
  window.addEventListener('blur',release);document.addEventListener('visibilitychange',release);
  bindInput(R);
  return R;
}
function bindInput(R){
  const c=R.canvas,o=R.orb;
  c.style.touchAction='none';
  const touchAt=e=>{if(!R.S||!R.S.G)return;const g=groundAt(R,e);if(g){R.S.U.touch.value.x=g.x;R.S.U.touch.value.z=g.z;R.S.touching=1}else R.S.touching=0};
  c.addEventListener('pointerdown',e=>{c.setPointerCapture(e.pointerId);R.ptr.set(e.pointerId,{x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY});R.pinchGesture=R.ptr.size>1;R.moved=0;R.tapOK=0;o.idle=0;o.vt=0;R.intro=null;touchAt(e);
    if(R.ptr.size===1&&R.S?.G?.hanu&&o.tR<=26){const p=R.ptr.get(e.pointerId);p.onHanu=hanuNear(R,e);if(p.onHanu&&(R.S?.opts.unity||e.pointerType!=='mouse'))p.longTimer=setTimeout(()=>{if(R.ptr.has(e.pointerId)&&R.moved<14){p.longTriggered=true;R.S?.play?.controller?.fly?.()}},560)}
    if(R.ptr.size===2){for(const p of R.ptr.values())clearTimeout(p.longTimer);R.S?.play?.controller?.release();const [a,b]=[...R.ptr.values()];R.pinch=Math.hypot(a.x-b.x,a.y-b.y)}});
  c.addEventListener('pointermove',e=>{const p=R.ptr.get(e.pointerId);
    if(!p){hover(R,e);if(e.pointerType==='mouse')touchAt(e);return}
    if(R.ptr.size===1)touchAt(e);
    const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;p.lt=performance.now();R.moved+=Math.abs(dx)+Math.abs(dy);o.idle=0;
    if(R.ptr.size===1){
      if(!R.pinchGesture&&R.S?.play?.controller&&(e.pointerType!=='mouse'||(R.S.opts.unity&&e.buttons===1&&!e.shiftKey))){
        if(R.moved>=8)R.S.play.controller.drag(p.x-p.sx,p.y-p.sy);
        return
      }
      o.tTh-=dx*.0085;o.vt=R.S?.G?0:-dx*.0085;o.tPh=clamp(o.tPh-dy*.006,.42,1.42)}
    else if(R.ptr.size===2){if(R.S?.G?.hanu)R.S.G.hanu.walking=false;const [a,b]=[...R.ptr.values()];const d=Math.hypot(a.x-b.x,a.y-b.y);if(R.pinch){o.tR=clamp(o.tR*Math.pow(R.pinch/d,1.65),R.S?.opts.unity?4.6:6.5,R.S&&R.S.G?156:17)}R.pinch=d}});
  const up=e=>{const p=R.ptr.get(e.pointerId);if(p?.longTimer)clearTimeout(p.longTimer);if((R.S?.opts.unity||e.pointerType!=='mouse')&&!p?.longTriggered)R.S?.play?.controller?.release();R.ptr.delete(e.pointerId);if(R.ptr.size<2)R.pinch=0;if(!R.ptr.size&&R.S&&e.pointerType!=='mouse')R.S.touching=0;
    if(p&&performance.now()-(p.lt||0)>90)o.vt=0;
    if(p&&o.tR>26&&R.moved<8&&!R.pinchGesture){o.tR=16;return}
    if(p&&!p.longTriggered&&!R.S?.discover?.mode&&!R.S?.life?.riding&&e.pointerId!==wakePointer&&!R.pinchGesture&&R.moved<8&&R.ptr.size===0){R.tapOK=1;
      // Hanu opens no sheet, so answer him at once on pointerup: iOS can delay or drop the click of a quick second tap
      if(R.S?.book?.visible&&R.S.G?.hanu&&!R.S.discover.mode&&R.S.G.hanu.g.position.distanceTo(R.S.book.position)<9){
        const b=c.getBoundingClientRect();
        ndc.set(2*(e.clientX-b.left)/b.width-1,1-2*(e.clientY-b.top)/b.height);
        ray.setFromCamera(ndc,R.cam);
        if(ray.intersectObject(R.S.book,true).length){R.tapOK=0;window.IslandBook.open(R.S);return}
      }
      if(R.S?.near){
        const rect=c.getBoundingClientRect();
        ndc.set((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2);
        ray.setFromCamera(ndc,R.cam);
        if(ray.intersectObject(R.S.near.g,true).length){R.tapOK=0;openChest(R.S,R.S.near);return}
      }
      if(R.S&&R.S.G&&hanuNear(R,e)){R.tapOK=0;hanuTap(R)}}};
  // open a note on the click that follows the tap, not on pointerup: a sheet opened on pointerup
  // would catch that click on its backdrop and close at once
  c.addEventListener('click',e=>{if(R.tapOK){R.tapOK=0;if(!R.S?.life?.riding)tap(R,e)}});
  c.addEventListener('pointerup',up);c.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'&&R.S)R.S.touching=0});c.addEventListener('pointercancel',e=>{clearTimeout(R.ptr.get(e.pointerId)?.longTimer);R.S?.play?.controller?.release();R.ptr.delete(e.pointerId);R.pinch=0});
  c.addEventListener('wheel',e=>{e.preventDefault();o.idle=0;o.tR=clamp(o.tR*Math.exp(e.deltaY*.0012),R.S?.opts.unity?4.6:6.5,R.S&&R.S.G?156:17)},{passive:false});
}
const ray=new T.Raycaster(),ndc=new T.Vector2();ray.params.Line.threshold=.01;ray.params.Points.threshold=.01; // note strings and pollen must not catch taps
function pick(R,e){if(!R.S)return null;const rc=R.canvas.getBoundingClientRect();ndc.set((e.clientX-rc.left)/rc.width*2-1,-(e.clientY-rc.top)/rc.height*2+1);
  ray.setFromCamera(ndc,R.cam);const hit=ray.intersectObjects(R.S.sprites,false)[0];return hit?hit.object:null}
function hover(R,e){if(e.pointerType!=='mouse')return;const h=pick(R,e);R.canvas.style.cursor=h?'pointer':'grab';R.hov=h}
function tap(R,e){const h=pick(R,e);if(R.S?.play?.phase){outingTap(R.S,ray);return}if(h){h.scale.multiplyScalar(1.25);setTimeout(()=>h.scale.set(.72,.84,1),180);R.S.opts.onDay&&R.S.opts.onDay(h.userData.k);return}
  if(R.S&&R.S.G){gameTap(R,e);return}
  // tapping the tree shakes it a little; birds don't mind
  if(R.S){R.S.shake=1}}

function dispose(S){if(!S)return;S.dead=1;if(S.island)S.scene.remove(S.island.scene);S.scene.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>{m.dispose()})}});S.disp.forEach(t=>t.dispose&&t.dispose())}

let lastInput=performance.now(),wakePointer=null;
function takeControl(e){
 lastInput=performance.now();
 const S=R?.S;
 if(e?.type==='pointerdown'){wakePointer=S?.observe?e.pointerId:null;if(R?.canvas===e.target)firstVisit=false}
 if(!S?.observe)return;
 R.orb.tTh=S.observe.angle;
 const H=S.G.hanu;
 H.walking=false;H.em=null;
 S.observe=null;
 document.getElementById('phone')?.classList.remove('observing')
}
for(const type of ['pointerdown','pointerup','pointercancel','wheel','keydown','visibilitychange','click'])
 document.addEventListener(type,takeControl,{capture:true,passive:true});
window.addEventListener('blur',takeControl);
// Five-second island vignettes. Apply only for rendering, after gameplay has
// stepped. The camera never moves the player or completes a real activity.
const moments=[
 // action, x, z, facing, camera bearing, distance, polar angle, focus height
 ['swing',-36,-15,0,.02,7.25,1.38,1.23],
 ['fish',-58.8,-11,-1.57,-.05,9,.62,.34],
 ['nap',-1.8,1.8,.85,1.42,4.8,1.08,.57],
 ['monkeys',-44,-8.25,0,.06,9.6,1.28,1.12],
 ['waterfall',72,14.5,Math.PI,-.17,6.5,1.36,1.15],
 ['mango',-33,13,-.18,.25,4.8,1.32,.95],
 ['reading',10,4,0,-.38,5.2,1.28,.87],
 ['butterfly',39,3,-.53,.25,4.9,1.28,1.04],
 ['kite',0,114,0,3.14,10,1.49,2.62],
 ['diya',-32,66,-Math.PI,1.6,10.2,.71,.55],
 ['prayer',0,-40,Math.PI,.04,8.7,1.39,1.47],
 ['flowers',-29,42.5,-.38,.32,5.1,1.31,.77],
 ['bird',-36,32,-.45,.42,4.8,1.33,1.04],
 ['stones',-92,91,-.78,2.56,8.9,.98,.46],
 ['fireflies',-32,46,-.2,.25,6,1.34,1.05]
];
let firstVisit=true;
function chooseMoment(S,opening){
 const pool=moments.filter(([id])=>id!=='monkeys'||S.play.troupe.length);
 const key=opening?'hanuOpenings':'hanuInterludes';
 let seen=[];
 try{const value=JSON.parse(localStorage.getItem(key));if(Array.isArray(value))seen=value}catch{}
 let choices=pool.filter(([id])=>!seen.includes(id));
 if(!choices.length){choices=pool.filter(([id])=>id!==seen.at(-1));seen=[]}
 const preferred=choices.filter(([id])=>id!==S.lastMoment);
 if(preferred.length)choices=preferred;
 const chosen=choices[Math.floor(Math.random()*choices.length)];
 S.lastMoment=chosen[0];
 try{localStorage.setItem(key,JSON.stringify([...seen,chosen[0]]))}catch{}
 return chosen
}
function momentProps(S,id){
 const root=new T.Group();S.scene.add(root);
 const part=(geo,color,x,y,z,lit=true)=>{
  const mat=lit?new T.MeshLambertMaterial({color,side:T.DoubleSide}):new T.MeshBasicMaterial({color,side:T.DoubleSide});
  if(lit){mat.emissive.setHex(color);mat.emissiveIntensity=.28}
  const m=new T.Mesh(geo,mat);m.position.set(x,y,z);root.add(m);return m
 };
 const oval=(c,x,y,z,w,h,d,lit)=>{const m=part(new T.SphereGeometry(1,14,10),c,x,y,z,lit);m.scale.set(w,h,d);return m};
 const box=(c,x,y,z,w,h,d)=>part(new T.BoxGeometry(w,h,d),c,x,y,z);
 const gold=0xffbb33,red=0xad3028;
 if(id==='mango'){
  oval(0xffa71b,0,0,0,.14,.2,.13).rotation.z=-.4;
  oval(0x52952d,-.03,.18,0,.125,.03,.05).rotation.z=.29
 }else if(id==='reading'){
  for(const side of [-1,1]){
   box(red,.175*side,0,0,.36,.065,.45).rotation.z=.16*side;
   box(0xffedc2,.17*side,.055,0,.34,.055,.42).rotation.z=.16*side;
   for(let i=0;i<5;i++)box(0x965226,.17*side,.086,-.14+i*.064,.25,.006,.009).rotation.z=.16*side
  }
  root.page=box(0xfff6d7,0,.066,0,.33,.007,.41);root.page.geometry.translate(.165,0,0)
 }else if(id==='butterfly'||id==='bird'){
  root.friend=id==='bird'?makeBird(0x279bc6):makeButterfly(0xffae16);root.add(root.friend)
 }else if(id==='flowers'){
  const bloom=new T.Mesh(meadowBloom(0xff7492,.37,.16,true),new T.MeshLambertMaterial({vertexColors:true}));root.add(bloom)
 }else if(id==='kite'){
  for(const side of [-1,1]){
   const shape=new T.Shape();shape.moveTo(0,.86);shape.lineTo(.69*side,0);shape.lineTo(0,-1);shape.closePath();
   part(new T.ShapeGeometry(shape),side>0?0xff8c1a:0xde2540,0,0,0,false)
  }
  box(0xffea91,0,0,0,1.38,.034,.042);box(0xffea91,0,-.07,0,.03,1.88,.04);
  for(let i=0;i<6;i++)box(i%2?gold:red,0,-1.1-i*.2,0,.23,.12,.04);
  const line=root.line=new T.Line(new T.BufferGeometry().setFromPoints(Array.from({length:16},()=>new T.Vector3())),new T.LineBasicMaterial({color:0x4d3424}));
  line.frustumCulled=false;root.add(line)
 }else if(id==='diya'||id==='fireflies'){
  if(id==='diya'){
   oval(0xa8491c,0,0,0,.26,.113,.21);
   oval(gold,0,.07,0,.228,.055,.18);
   oval(0xffed97,0,.22,0,.057,.16,.057,false)
  }
  for(let i=0;i<(id==='diya'?1:14);i++){
   const spark=new T.Sprite(new T.SpriteMaterial({map:S.G.glowO,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
   spark.position.y=.26;spark.scale.setScalar(id==='diya'?1.3:.22);root.add(spark)
  }
 }else if(id==='stones'){
  root.rock=oval(0x867660,0,0,0,.11,.065,.106);
  root.rings=[0,1,2].map(()=>{const m=part(new T.RingGeometry(.94,1,32),0xceffff,0,0,0,false);m.rotation.x=-Math.PI/2;return m})
 }
 return root
}
function momentLens(S,H,view,shot,t,now){
 const [id,x,z,yaw,theta,d,phi,h]=shot,L=S.life,a=S.observe;
 const stand=S.retreats.find(q=>Math.hypot(q.x-x,q.z-z)<.8);
 const y=id==='fish' ? .34 : id==='diya' ? .85 : stand?.y??S.island.height(x,z);
 const target=new T.Vector3(x,y+h,z),body=H.g;
 a.audioTarget=target;
 view.clearViewOffset();view.fov=48;
 view.position.setFromSphericalCoords(d-.11*Math.sin(t*.65),phi,theta+.105*Math.sin(.65*t-1.6)).add(target);
 view.position.y=Math.max(view.position.y,S.island.height(view.position.x,view.position.z)+.36);
 view.updateProjectionMatrix();
 if(id==='fish')target.x-=1.16;
 if(id==='diya')target.z-=1.21;
 if(id==='stones')target.add(new T.Vector3(-1,0,1));
 view.lookAt(target);a.focus=view.position.distanceTo(target);
 const cache=S.momentCache??=new Map();
 if(!cache.has(id))cache.set(id,momentProps(S,id));
 const props=cache.get(id);props.visible=true;
 const {sin,cos,PI}=Math,beat=sin(t*2.5),pulse=.5-.5*cos(t*2.5);
 body.position.set(x,y,z);body.rotation.set(0,yaw,0,'YXZ');body.scale.setScalar(1);
 H.sh.position.set(x,y+.055,z);
 const bones=H.joints||{};
 const sit=['swing','reading','waterfall','flowers','diya'].includes(id);
 if(sit){
  body.position.y-=.29;
  for(const side of ['Left','Right']){
   const thigh=bones[side+'UpLeg'];thigh?.rotateX(-1.36);
   if(id!=='swing')thigh?.rotateZ(side==='Left'?.65:-.65);
   bones[side+'Leg']?.rotateX(id==='swing'?1.1+.38*beat:1.85)
  }
 }
 const point=(dx,dy,dz)=>new T.Vector3(x+dx*cos(yaw)+dz*sin(yaw),y+dy,z+dz*cos(yaw)-dx*sin(yaw));
 const arm=(side,raise,spread=0)=>{
  const sign=side==='Left'?1:-1;
  const upper=bones[side+'Arm'],fore=bones[side+'ForeArm'];
  if(upper&&fore){
   // Point the upper arm and forearm along the gesture in world space.
   const aim=(bone,end,angle)=>{
    const from=bone.getWorldPosition(new T.Vector3()),v=end.getWorldPosition(new T.Vector3()).sub(from).normalize();
    const dir=new T.Vector3(sign*spread,-cos(angle),sin(angle)).applyAxisAngle(new T.Vector3(0,1,0),yaw).normalize();
    const turn=new T.Quaternion().setFromUnitVectors(v,dir);
    const q=bone.parent.getWorldQuaternion(new T.Quaternion());
    bone.quaternion.premultiply(q.clone().invert().multiply(turn).multiply(q))
   };
   aim(upper,fore,raise);
   const hand=fore.children[0];
   if(hand){aim(fore,hand,raise+.45);return hand.getWorldPosition(new T.Vector3())}
  }
  return point(sign*.33,.7,.43)
 };
 const left=(angle,spread)=>arm('Left',angle,spread);
 const right=(angle,spread)=>arm('Right',angle,spread);
 const head=(nod,turn=0)=>{bones.Head?.rotateX(nod);bones.Head?.rotateY(turn)};
 if(id==='swing'){
  const u=.36*sin(t*1.83);
  L.pivot.rotation.x=u;body.position.set(x,y+3.45-2.97*cos(u),z-2.97*sin(u));
  body.rotation.x=u*.64;left(1.76,1);right(1.67,1);head(-.11*beat)
 }else if(id==='fish'){
  if(t<.2&&L.feed<1)L.feed=6
  left(1.35+.74*beat);head(.24,.17*beat)
 }else if(id==='nap'){
  body.rotation.x=-1.48;body.position.y+=.49+.018*beat;head(.08,-.18);
  body.rotateY(-1.72);H.zz.visible=true;H.zz.position.set(x-.66,y+1.75+.09*beat,z-.68)
 }else if(id==='monkeys'){
  const j=Math.max(0,sin(now*5+.45));
  body.position.y+=.63*j*j;body.rotation.z=.11*sin(now*5);
  left(.74+j*1.45,.97);right(.74+j*1.45,.97);
  for(const m of S.play.troupe)m.body.rotation.y=Math.atan2(x-m.body.position.x,z-m.body.position.z)
 }else if(id==='waterfall'){
  head(.12+.04*beat);body.scale.y=1+.018*sin(t*1.35);
  left(.9,.16);right(.98,.14)
 }else if(id==='prayer'){
  const bow=.5-.5*cos(t*TAU/5);
  body.rotation.x=.29*bow;head(.28*bow);left(1.68,-.58);right(1.74,-.6)
 }else if(id==='mango'){
  const bite=Math.pow(pulse,.63);
  props.position.copy(left(1.23+.79*bite,-.32));props.position.y+=.045;
  props.rotation.z=-.2+.4*bite;head(.14*bite,.17);right(.6+.38*bite,-.15)
 }else if(id==='reading'){
  const flip=clamp((t-1.7)/1.3,0,1);
  props.position.copy(point(-.075,.34,.62));props.rotation.x=-.88;
  props.page.rotation.z=.17+2.8*easeIO(flip);
  left(1.37+.4*sin(flip*PI),-.22);right(1.28,-.19);head(.26,.16*beat)
 }else if(id==='butterfly'||id==='bird'){
  const bird=id==='bird',flight=Math.pow(1-clamp((t-.2)/2.1,0,1),2);
  props.position.copy(left(1.54+.09*beat,1.02));
  props.position.x+=(bird ? .07 : .24)+flight*(bird ? .95 : .8);props.position.y+=(bird ? .13 : .27)+flight*(1.2+.21*sin(t*9));
  props.position.z+=flight*.62;props.rotation.y=bird?-1.17:.38;head(.04-.24*flight,.42);
  const wings=bird?props.friend.userData.wings:props.friend.userData.w;
  wings.forEach((w,i)=>w.rotation.z=(i?1:-1)*sin(t*19)*(bird?flight:1.05))
 }else if(id==='kite'){
  const hand=left(2.06+.24*beat,.38);head(-.33,.22*beat);
  props.position.copy(point(sin(t*1.35)*1.3,5.45+.46*beat,4.42));props.rotation.y=theta;props.rotation.z=.28*cos(t*1.35);
  for(let i=0;i<6;i++)props.children[i+4].position.x=.12*sin(t*5-i*.64);
  const end=props.worldToLocal(hand),pos=props.line.geometry.attributes.position;
  for(let i=0;i<16;i++){const u=i/15;pos.setXYZ(i,end.x*u,end.y*u-.34*sin(PI*u),end.z*u)}
  pos.needsUpdate=true
 }else if(id==='diya'){
  const u=easeIO(clamp(t/4,0,1));body.rotation.x=.23*sin(t*1.4);
  left(1.33);right(1.34);props.position.copy(point(-.18+.21*u,0,.69+u*1.72));props.position.y=.55+.019*beat;
  props.children[3].material.opacity=.75+.16*sin(t*16)
 }else if(id==='flowers'){
  props.position.copy(left(.93+.52*pulse,.51));props.rotation.z=.35*beat;head(.27,.34*beat)
 }else if(id==='stones'){
  const u=clamp((t-1.3)/3.2,0,1),throwing=easeIO(clamp((t-.68)/.72,0,1));
  body.rotation.y+=.4-.75*throwing;head(.11);
  const hand=left(-.65+2.1*throwing,.63);
  props.rock.visible=u<1;props.rock.position.copy(hand).lerp(point(0,0,15),u);
  props.rock.position.y=lerp(hand.y,-2.25,Math.min(1,u*3))+Math.abs(sin(u*3*PI))*(1-u)*.64;
  props.rings.forEach((ring,i)=>{const age=(t-1.3)*3/3.2-i-1;ring.visible=age>=0&&age<.92;
   if(ring.visible){ring.position.copy(point(0,0,5*(i+1)));ring.position.y=-2.22;ring.scale.setScalar(.08+age*.8)}})
 }else if(id==='fireflies'){
  head(.08-.32*pulse,.32*beat);left(1.39+.46*pulse,-.17);right(1.36+.5*pulse,-.26);
  props.children.forEach((f,i)=>{
   const u=easeIO(clamp((t-1-i*.035)/2.7,0,1));
   f.position.copy(point(.13*cos(i)+u*1.68*sin(i*4+t),.71+.07*sin(i)+u*(1.58+.82*cos(i+t)),.51+u*cos(i+t)));
   f.material.opacity=(.36+.52*u)*(.77+.23*sin(t*4+i))
  })
 }
 return props
}

// A visit opens with one vignette. Later, alternate character moments
// with the existing scenic shots. Never simulate a user action to do so.
function observeIsland(r,S,dt){
 const H=S.G?.hanu,g=S.play;
 if(!H||!g)return;
 if(S.sit||H.input||S.discover?.mode||S.discover?.cross||S.life.riding||r.orb.tR>26||!S.opts.play.flags.observe||r.ptr.size||H.sleeping||H.crossing||H.j>=0||g.phase||g.flight||g.trip||g.returning||g.carry!==null||S.landmarks.inside){
  firstVisit=false;takeControl();return
 }
 const opening=firstVisit;
 if(!S.observe&&!opening&&performance.now()-lastInput<10000)return;
 if(!S.observe){
  firstVisit=false;
  S.opts.play.quiet();
  H.walking=false;H.em=null;
  document.getElementById('phone')?.classList.add('observing');
  S.observe={start:performance.now(),angle:r.orb.tTh,opening}
 }
 const a=S.observe,elapsed=(performance.now()-a.start)/1000;
 if(a.opening&&elapsed>=5){takeControl();return}
 const cut=Math.floor(elapsed/5);
 if(a.cut!==cut){
  a.cut=cut;
  a.moment=cut%2===0?chooseMoment(S,a.opening):null;
  if(a.moment?.[0]==='fish')S.life.feed=6
 }
}
function renderMoment(S,H,view,now){
 const a=S.observe,b=H.g,p=b.position.clone(),rot=b.rotation.clone(),scale=b.scale.clone();
 const shadow=H.sh.position.clone(),zz=H.zz.visible;
 const props=momentLens(S,H,view,a.moment,((now-a.start/1000)%5),now);
 a.restore=()=>{
  b.position.copy(p);b.rotation.copy(rot);b.scale.copy(scale);H.sh.position.copy(shadow);H.zz.visible=zz;
  props.visible=false;restorePose(H);a.restore=null
 }
 return view
}
// A separate lens keeps the player's aim and zoom intact through camera cuts.
// Blur only pixels outside the featured subject's focus range on WebGL2.
function drawIsland(r,S,lens){
 const renderer=r.renderer;
 if(S.opts.unity){
  // Keep the original game arenas at their original sea level. Outside them
  // the only painted geometry is the interactive layer above Unity.
  S.island.sky.visible=S.island.sea.visible=!!S.sport;
  for(const material of S.island.receivers)material.visible=!S.sport;
  renderer.setClearAlpha(0);
  renderer.render(S.scene,lens);
  const p=S.G.hanu?.g.position||lens.position;
  YatraHome.camera(lens,p,S.opts.sky,!!S.sport);
  return
 }
 if((!S.observe&&!S.opts.valley)||!renderer.capabilities.isWebGL2){renderer.render(S.scene,lens);return}
 if(!r.focus){
  const target=new T.WebGLRenderTarget(1,1);
  // r149 selects display encoding for screen and XR targets only.
  // Keep standard materials in the same space as the hand-colored island shaders.
  target.isXRRenderTarget=true;
  target.texture.encoding=renderer.outputEncoding;
  target.texture.internalFormat='RGBA8';
  target.depthTexture=new T.DepthTexture(1,1);
  const uniforms={sceneColor:{value:target.texture},depthMap:{value:target.depthTexture},valley:{value:false},focus:{value:8},pixel:{value:new T.Vector2()},planes:{value:new T.Vector2()}};
  const pass=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,1);
  pass.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
   uniforms,depthTest:false,depthWrite:false,
   vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
   fragmentShader:`varying vec2 v;
    uniform sampler2D sceneColor,depthMap;
    uniform vec2 pixel,planes;
    uniform float focus;
    uniform bool valley;
    // Four overlapping neighbourhoods. Weight smooth regions most to avoid bleeding across silhouettes.
    vec4 patchMean(vec3 c,vec3 a,vec3 b,vec3 d,vec3 e){
      vec3 avg=(c+a+b+d+e)*.2;
      vec3 variance=max(vec3(0.),(c*c+a*a+b*b+d*d+e*e)*.2-avg*avg);
      float w=1./(.001+dot(variance,vec3(.27,.52,.21)));
      return vec4(avg,1.)*(w*w);
    }
    float ink(float a){return 1.-smoothstep(.009,.025,abs(a-.42));}
    vec3 wash(){
      vec4 center=texture2D(sceneColor,v);
      vec3 c=center.rgb;
      if(ink(center.a)>.5)return c;
      float size=1.48;
      if(focus>0.){
        float z = texture2D(depthMap,v).x;
        float dist=planes.x*planes.y/mix(planes.y,planes.x,z);
        size+=1.15*smoothstep(.2,.75,abs(1.-focus/dist));
      }
      vec2 x=pixel*vec2(size,.23),y=pixel*vec2(-.16,size*.83);
      vec4 a=texture2D(sceneColor,v+x),b=texture2D(sceneColor,v+y);
      vec4 d=texture2D(sceneColor,v-x),e=texture2D(sceneColor,v-y);
      float rim=max(max(ink(a.a),ink(b.a)),max(ink(d.a),ink(e.a)));
      vec4 sum=patchMean(c,a.rgb,b.rgb,texture2D(sceneColor,v+x+y).rgb,texture2D(sceneColor,v+.46*(x+y)).rgb)
              +patchMean(c,b.rgb,d.rgb,texture2D(sceneColor,v-x+y).rgb,texture2D(sceneColor,v+.46*(y-x)).rgb)
              +patchMean(c,d.rgb,e.rgb,texture2D(sceneColor,v-x-y).rgb,texture2D(sceneColor,v-.46*(x+y)).rgb)
              +patchMean(c,e.rgb,a.rgb,texture2D(sceneColor,v+x-y).rgb,texture2D(sceneColor,v+.46*(x-y)).rgb);
      vec3 paint=mix(c,sum.rgb/sum.a,.91);
      float lum=dot(paint,vec3(.24,.64,.12));
      float level=lum*14.;
      float band=(floor(level)+smoothstep(.34,.66,fract(level)))/14.;
      paint+=.55*(band-lum);
      paint=mix(paint,paint*vec3(.76,.92,1.04)+vec3(.024,.023,.06),.66*(1.-smoothstep(.16,.65,lum)));
      return mix(paint,vec3(.185,.135,.19),rim*.82);
    }

    void main(){
     if(valley){gl_FragColor=vec4(wash(),1.);return;}
     float z=texture2D(depthMap,v).x;
     float distanceZ=planes.x*planes.y/mix(planes.y,planes.x,z);
     float radius=2.2*smoothstep(.19,.74,abs(1.-focus/distanceZ));
     vec3 color=texture2D(sceneColor,v).rgb*2.;
     if(radius==0.){gl_FragColor=vec4(color*.5,1.);return;}
     for(int i=0;i<10;i++){
      float a=float(i)*2.39996;
      color+=texture2D(sceneColor,v+pixel*radius*sqrt((float(i)+1.)*.1)*vec2(cos(a),sin(a))).rgb;
     }
     gl_FragColor=vec4(color/12.,1.);
    }`
  })));
  r.focus={target,uniforms,pass,cam}
 }
 const {target,uniforms,pass,cam}=r.focus;
 const w=r.canvas.width,h=r.canvas.height;
 target.setSize(w,h);
 uniforms.pixel.value.set(renderer.getPixelRatio()/w,renderer.getPixelRatio()/h);
 uniforms.valley.value=!!S.opts.valley;
 uniforms.focus.value=S.observe?.focus||0;
 uniforms.planes.value.set(lens.near,lens.far);
 renderer.setRenderTarget(target);
 renderer.render(S.scene,lens);
 renderer.setRenderTarget(null);
 renderer.render(pass,cam)
}
function islandLens(r,S,H){
 const o=r.orb,L=S.life,a=S.observe,view=r.view||(r.view=r.cam.clone());
 if(!H||!L)return r.cam;
 if(S.sit){
  const {q,camera:{angle,tilt}}=S.sit;
  view.copy(r.cam);view.clearViewOffset();view.fov=61;
  const d=6.35*Math.cos(tilt),x=q.x+d*Math.sin(angle),z=q.z+d*Math.cos(angle);
  view.position.set(x,Math.max(q.y+1.55+6.35*Math.sin(tilt),S.island.height(x,z)+.65),z);
  view.lookAt(q.x,q.y+1.55,q.z);view.updateProjectionMatrix();return view
 }
 if(S.discover?.mode==='boat'){
  view.copy(r.cam);const target=H.g.position.clone();target.y+=.36;
  view.position.setFromSphericalCoords(14,1.15,o.th).add(target);view.lookAt(target);return view
 }
 if(a){
  const elapsed=(performance.now()-a.start)/1000,u=elapsed%5;
  if(a.moment)return renderMoment(S,H,view,performance.now()/1000);
  // Build the tour once per idle session. Moving subjects keep live positions.
  if(!a.shots){
   const fixed=(x,y,z,d,angle,tilt)=>{
    const shot=[new T.Vector3(x,y,z),0,d,angle,tilt];
    return ()=>shot
   };
   const ground=(x,z,h,...camera)=>fixed(x,S.island.height(x,z)+h,z,...camera);
   a.shots=[
    L.cow&&(()=>[L.cow.position,.89,8,L.cow.rotation.y+.43,1.28]),
    ground(-49,25,2.5,26,.24,.87), // Seva Village rooftops
    ()=>[S.landmarks.peacock.position,1.23,12,0,1.4],
    fixed(-32,.62,52.3,8,3.03,1.08), // lotus pond
    S.play.troupe.length?()=>[new T.Vector3(-44,1,-10),1,16,Math.atan2(H.g.position.x+44,H.g.position.z+10),1.17]:null,
    fixed(-31,1.32,-38,12,.04,1.04), // hanging bridge
    fixed(0,24.64,-43,23,.12,1.36),
    fixed(-104.3,-1,-87.7,13,-.91,1.18), // boat at the jetty
    fixed(39,3.36,31.52,11,.08,1.39), // Ram Naam bells
    fixed(72,4.7,10,23,.145,1.47),
    ground(-68,19,1.85,15,.28,1.23), // cottage
    fixed(42,34,-91,25,-.48,1.05), // Sanjeevani summit
    fixed(-62,.1,-11,12,1.51,.48),
    fixed(-102,1,-102,17,.79,1.25), // floating library
    ()=>[L.mango.position,2.22,15,-.68,1.21],
    ground(48,86,1.9,16,.32,1.16), // observatory
    ground(10,2,2.1,12,.09,1.31) // Journal pavilion
   ].filter(Boolean)
  }
  const shots=a.shots;
  const index=Math.floor(elapsed/10)%shots.length;
  const [target,h,d,theta,phi]=shots[index]();
  if(a.shot!==index){
   a.shot=index;
   if(target===S.landmarks.peacock.position)S.landmarks.dance=6
  }
  a.audioTarget=target;const look=target.clone();look.y+=h;
  const angle=theta+(u-2.5)*.069;
  view.clearViewOffset();view.fov=44;
  view.position.setFromSphericalCoords(d-.15*u,phi,angle).add(look);
  view.position.y=Math.max(view.position.y,S.island.height(view.position.x,view.position.z)+.65);
  a.focus=view.position.distanceTo(look);view.lookAt(look);view.updateProjectionMatrix();
  return view
 }
 const top=clamp((o.r-26)/130,0,1);
 if(!top)return r.cam;
 view.copy(r.cam);
 view.fov=42+36*top;
 view.far=1800;
 const center=H.g.position.clone().multiplyScalar(1-top);
 const radius=lerp(o.r,162/Math.min(1,view.aspect)/Math.tan(view.fov*Math.PI/360),top);
 view.position.setFromSphericalCoords(radius,lerp(o.ph,.012,top),o.th).add(center);
 view.setViewOffset(r.canvas.width,r.canvas.height,0,-r.canvas.height*.2*(1-top),r.canvas.width,r.canvas.height);
 view.lookAt(center);view.updateProjectionMatrix();
 return view
}
// The island is cached across mounts. Build its spatial index just once.
// All bounds are in world space (the island root stays at the origin).
function islandVisibility(scene){
  const view=new T.Frustum(),vp=new T.Matrix4(),updates=[];
  const key=(x,z,size)=>Math.floor(x/size)*65536+Math.floor(z/size);
  function shared(g){
    const part=new T.BufferGeometry();
    for(const name in g.attributes)part.setAttribute(name,g.attributes[name]);
    return part
  }
  // Reorder triangle indices once, sharing the original vertex buffers.
  // Each tile draws a contiguous range. Include vertices across tile edges.
  function terrain(mesh){
    const g=mesh.geometry,p=g.attributes.position,idx=g.index?.array;
    const size=g.parameters?.width===790?100:24,tiles=new Map();
    const n=idx?idx.length:p.count,sorted=new Uint32Array(n),point=new T.Vector3();
    function tileAt(i){
      const a=idx?idx[i]:i;
      return key(p.getX(a),p.getZ(a),size)
    }
    for(let i=0;i<n;i+=3){
      const k=tileAt(i);
      let tile=tiles.get(k);
      if(!tile)tiles.set(k,tile={count:0,box:new T.Box3()});
      tile.count+=3;
    }
    let start=0;
    for(const tile of tiles.values()){tile.cursor=start;start+=tile.count}
    for(let i=0;i<n;i+=3){
      const tile=tiles.get(tileAt(i));
      for(let j=i;j<i+3;j++){
        const a=idx?idx[j]:j;
        sorted[tile.cursor++]=a;
        tile.box.expandByPoint(point.fromBufferAttribute(p,a));
      }
    }
    const index=new T.BufferAttribute(sorted,1);
    for(const {box,count,cursor} of tiles.values()){
      const part=shared(g);
      part.setIndex(index);part.setDrawRange(cursor-count,count);
      box.expandByScalar(size===100?5:1);
      part.boundingSphere=box.getBoundingSphere(new T.Sphere());
      const patch=new T.Mesh(part,mesh.material);
      patch.position.copy(mesh.position);patch.receiveShadow=mesh.receiveShadow;
      patch.renderOrder=mesh.renderOrder;patch.frustumCulled=false;
      scene.add(patch);
      updates.push(()=>{patch.visible=view.intersectsBox(box)})
    }
    scene.remove(mesh)
  }
  // Preserve the source matrices for picking and replanting. Compact visible
  // tiles into a single draw per batch, including the wind anchors.
  function instances(src){
    const g=src.geometry,part=shared(g),tiles=new Map();
    part.setIndex(g.index);
    const out=new T.InstancedMesh(part,src.material,src.count);
    out.frustumCulled=false;
    const streams=[[src.instanceMatrix,out.instanceMatrix]];
    for(const a in g.attributes){
      const attr=g.attributes[a];
      if(attr.isInstancedBufferAttribute){
        part.setAttribute(a,attr.clone());streams.push([attr,part.attributes[a]])
      }
    }
    if(src.instanceColor){out.instanceColor=src.instanceColor.clone();streams.push([src.instanceColor,out.instanceColor])}
    for(const [,dest] of streams)dest.setUsage(T.DynamicDrawUsage);
    if(!g.boundingSphere)g.computeBoundingSphere();
    const bounds=new T.Box3(),matrix=new T.Matrix4(),sphere=new T.Sphere();
    let version=-1;
    scene.add(out);scene.remove(src);
    updates.push(()=>{
      let dirty=version!==src.instanceMatrix.version;
      if(dirty){
        version=src.instanceMatrix.version;tiles.clear();
        for(let i=0;i<src.count;i++){
          src.getMatrixAt(i,matrix);
          sphere.copy(g.boundingSphere).applyMatrix4(matrix);
          const k=key(sphere.center.x,sphere.center.z,8);
          let tile=tiles.get(k);
          if(!tile)tiles.set(k,tile={ids:[],box:new T.Box3()});
          tile.ids.push(i);tile.box.union(sphere.getBoundingBox(bounds))
        }
        for(const tile of tiles.values())tile.box.expandByScalar(1.5)
      }
      for(const tile of tiles.values()){
        const show=view.intersectsBox(tile.box);
        if(tile.show!==show){dirty=true;tile.show=show}
      }
      if(!dirty)return;
      for(const [source,dest] of streams){
        const stride=source.itemSize,a=source.array,b=dest.array;
        let cursor=0;
        for(const tile of tiles.values())if(tile.show){
          for(const id of tile.ids){
            const first=id*stride;
            for(let j=0;j<stride;j++)b[cursor++]=a[first+j]
          }
        }
        out.count=cursor/stride;
        if(cursor){dest.updateRange.count=cursor;dest.needsUpdate=true}
      }
      out.visible=out.count>0
    })
  }
  for(const obj of [...scene.children]){
    if(obj.userData.unityBackdrop)continue;
    if(obj.isInstancedMesh&&obj.count>8)instances(obj);
    else if(obj.isMesh&&!obj.isInstancedMesh&&!obj.geometry.isInstancedBufferGeometry&&
      obj.geometry.attributes.position.count>50000)terrain(obj)
  }
  // Keep articulated rigs for animation. Submit visible parts together by
  // shape, with per-instance color instead of a material per feather.
  const rigs=[],shapes=new Map(),extent=new T.Sphere();
  for(const root of [...scene.children]){
    if(!root.userData.islandWildlife)continue;
    const parts=[];
    root.traverse(node=>{
      if(!node.isMesh)return;
      let shape=shapes.get(node.geometry);
      if(!shape)shapes.set(node.geometry,shape={capacity:0});
      shape.capacity++;
      node.updateMatrix();node.matrixAutoUpdate=false;
      parts.push({node,shape})
    });
    rigs.push({root,parts});scene.remove(root)
  }
  const material=new T.MeshStandardMaterial({side:T.DoubleSide});
  for(const [geometry,shape] of shapes){
    const mesh=shape.mesh=new T.InstancedMesh(geometry,material,shape.capacity);
    mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(shape.capacity*3),3);
    mesh.instanceColor.setUsage(T.DynamicDrawUsage);
    scene.add(mesh)
  }
  updates.push(()=>{
    for(const {mesh} of shapes.values())mesh.count=0;
    for(const {root,parts} of rigs){
      extent.center.copy(root.position);extent.radius=root.scale.x*1.4;
      if(!root.visible||!view.intersectsSphere(extent))continue;
      root.updateMatrixWorld(true);
      for(const {node,shape} of parts){
        const mesh=shape.mesh;
        mesh.setMatrixAt(mesh.count,node.matrixWorld);
        mesh.setColorAt(mesh.count++,node.material.color)
      }
    }
    for(const {mesh} of shapes.values()){
      mesh.visible=mesh.count>0;
      if(!mesh.visible)continue;
      mesh.instanceMatrix.updateRange.count=mesh.count*16;
      mesh.instanceColor.updateRange.count=mesh.count*3;
      mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
    }
  })
  return camera=>{
    camera.updateMatrixWorld();
    view.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const update of updates)update()
  }
}

function frame(ts){
  const r=R;if(!r)return;
  if(!r.canvas.isConnected||document.hidden){r.S?.play?.controller?.reset();if(!r.canvas.isConnected){r.S?.sit?.finish();r.S?.sport?.close()}soundscape.pause();document.getElementById("phone")?.classList.remove("islandMap");takeControl();r.last=0;r.raf=0;return}
  if(!r.S?.opts.unity)r.raf=requestAnimationFrame(frame);
  if(r.S?.play?.reading?.isConnected){r.last=0;soundscape.pause();return}
  const open=!!document.querySelector('#layer>:not(.toast),#gold,#game,#fconf'); // hide under sheets/pop-ups (not toasts) so iOS taps reach them
  r.canvas.style.visibility=open?'hidden':'';if(open||!r.visible){r.S?.play?.controller?.reset();r.last=0;soundscape.pause();takeControl();return}
  const dt=Math.min(.067,r.last?(ts-r.last)/1000:.016);r.last=ts;const now=ts/1000;const S=r.S;if(!S)return;
  if(S.pendingSport&&S.G?.hanu){const key=S.pendingSport;S.pendingSport=null;startSport(S,key)}
  S.play?.controller?.update();
  if(S.sport){
   const game=S.sport,lens=game.cam;
   game.tick(dt);CAMU.value.copy(lens.position);S.U.time.value=now;
   S.island.update(dt,lens,lens.position);S.island.cull??=islandVisibility(S.island.scene);S.island.cull(lens);
   soundscape.mix(S,lens);drawIsland(r,S,lens);return
  }
  observeIsland(r,S,dt);
  const o=r.orb;o.idle+=dt;if(!S.G&&o.idle>3.5&&r.ptr.size===0)o.tTh+=dt*.09;
  // a fling keeps turning and slows down, like a game camera
  if(r.ptr.size===0&&o.vt){o.tTh+=o.vt*dt*60;o.vt*=Math.pow(.04,dt);if(Math.abs(o.vt)<1e-4)o.vt=0}
  if(r.intro){const I=r.intro;I.t+=dt;const p=Math.min(1,I.t/2.8),e=p<.5?4*p*p*p:1-Math.pow(-2*p+2,3)/2;
    o.th=lerp(I.th,o.tTh,e);o.ph=lerp(I.ph,o.tPh,e);o.r=lerp(I.r,o.tR,e);if(p>=1)r.intro=null}
  else{o.th+=(o.tTh-o.th)*(-Math.expm1(-dt*7.4));o.ph+=(o.tPh-o.ph)*(-Math.expm1(-dt*7.4));o.r+=(o.tR-o.r)*(-Math.expm1(-dt*6.32))}
  const actor=S.G?.hanu;
  const tgt=actor?actor.g.position.clone():new T.Vector3(0,2.5,0);
  if(actor)tgt.y=(actor.bridge??actor.deck??S.island.height(tgt.x,tgt.z))+(actor.lift||0)+.83-.34*(actor.rest||0);
  const old=tgt.clone();
  r.cam.position.set(tgt.x+o.r*Math.sin(o.ph)*Math.sin(o.th),tgt.y+o.r*Math.cos(o.ph),tgt.z+o.r*Math.sin(o.ph)*Math.cos(o.th));
  CAMU.value.copy(r.cam.position);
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
  S.clouds.forEach(c=>{c.a+=c.sp*dt;c.g.position.x=Math.cos(c.a)*(c.R||26);c.g.position.z=Math.sin(c.a)*(c.R||26)});
  if(S.G){S.scene.fog.near=o.r+3+Math.max(0,o.r-15)*.4;S.scene.fog.far=Math.min(o.r*2.6+12,o.r+44+Math.max(0,o.r-34)*.8)}
  gameStep(S,dt,now,r.cam);
  if(actor){
    tgt.copy(actor.g.position);tgt.y=(actor.bridge??actor.deck??S.island.height(tgt.x,tgt.z))+(actor.lift||0)+.83-.34*actor.rest;
    if(actor.rest)tgt.addScaledVector(new T.Vector3(Math.sin(actor.away),0,Math.cos(actor.away)),.68*actor.rest);
    r.cam.position.add(tgt.clone().sub(old));
    r.cam.position.y=Math.max(r.cam.position.y,S.island.height(r.cam.position.x,r.cam.position.z)+.65);
    if(S.opts.unity&&o.r<26&&!S.observe&&!S.sit){
      // Shorten the boom in front of occluding trunks. Ease it back out
      // when clear instead of discarding pixels around the character.
      const eye=r.cam.position,dx=eye.x-tgt.x,dz=eye.z-tgt.z,dy=eye.y-tgt.y;
      const len=Math.hypot(dx,dz);
      let limit=len;
      if(len>1){
       const a=YatraHome.trunks;
       for(let i=0;i<a.length;i+=4){
        const x=a[i]-tgt.x,z=a[i+2]-tgt.z,f=(x*dx+z*dz)/(len*len);
        if(f<=0||f>1.15||tgt.y+dy*f>a[i+1]+6.5)continue;
        const radius=a[i+3]+.42;
        const side=Math.abs(x*dz-z*dx)/len;
        if(side<radius)limit=Math.min(limit,Math.max(4.1,f*len-Math.sqrt(radius*radius-side*side)))
       }
       const distance=S.boom=Math.min(limit,(S.boom??len)+dt*6);
       eye.lerp(tgt,1-distance/len);
       eye.y=Math.max(eye.y,S.island.height(eye.x,eye.z)+.55)
      }
    }
    r.cam.lookAt(tgt);CAMU.value.copy(r.cam.position);
  }
  // Keep silhouettes at map distance. Draw individual blossoms and
  // ornamental leaves only when the camera can resolve them.
  if(S.G)S.scene.fog.far=Math.max(S.scene.fog.far,90);
  const lens=islandLens(r,S,actor);
  const subject=S.observe?.audioTarget||tgt;
  if(S.village){
   const d=Math.hypot(subject.x+49,subject.z-25);
   S.village.visible=o.r>35||d<66;
   for(const part of S.villageDetails||[])part.visible=d<26&&o.r<40
  }
  if(S.mandir){
   const d=Math.hypot(subject.x,subject.z+53);
   S.mandir.visible=o.r>35||d<78;
   for(const part of S.groveDetails||[])part.visible=d<24&&o.r<40
  }
  if(S.mountain?.group){
   const distance=Math.hypot(subject.x-45,subject.z+40);
   S.mountain.group.visible=distance<79||o.r>35;
   S.mountain.details.visible=distance<34&&o.r<42;
   S.scene.fog.far+=65*(1-smooth(24,58,distance));
  }
  if(lens!==r.cam)CAMU.value.copy(lens.position);
  if(S.life){
   const overhead=o.r>35;
   if(overhead){
    const range=lens.position.length();
    S.scene.fog.near=range+18;S.scene.fog.far=range+98
   }
   document.getElementById('phone')?.classList.toggle('islandMap',overhead);
   for(const tag of S.tags)tag.visible=!overhead&&!S.observe&&!(S.life.cow&&actor&&actor.g.position.distanceTo(S.life.cow.position)<4);
  }
  if(S.island)S.island.update(dt,lens,S.G?.hanu?.g.position);
  if(S.island){S.island.cull??=islandVisibility(S.island.scene);S.island.cull(lens)}
  if(S.chests&&!S.observe)chestStep(S,r,actor,dt);
  soundscape.mix(S,lens);
  S.bookFrame?.(lens,now);
  try{drawIsland(r,S,lens)}finally{S.observe?.restore?.()}
}

function resize(){const r=R;if(!r||!r.canvas.parentNode)return;const el=r.canvas.parentNode;const w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;
  r.renderer.setSize(w,h,false);r.cam.aspect=w/h;const sy=(r.S&&r.S.opts.shiftY)||0;if(sy)r.cam.setViewOffset(w,h,0,-h*sy,w,h);else r.cam.clearViewOffset();r.cam.updateProjectionMatrix()}

window.Tree3D={
  channels:soundscape.channels,
  mount(el,opts){
    takeControl();
    const r=ensure();if(!r)return false;
    r.S?.sit?.finish();r.S?.play?.controller?.reset();r.S?.sport?.close();
    // Reuse the current island for travel instead of rebuilding its meshes.
    const current=r.S,h=current?.G?.hanu,play=current?.play;
    const target=arrivals[opts.visit];
    if(target&&h&&play&&r.key===opts.key&&!current.discover?.mode&&!current.life?.riding&&
       !play.phase&&!play.trip&&!play.returning&&play.carry===null&&!h.crossing){
     const [x,z]=target;
     h.g.position.set(x,current.island.height(x,z),z);
     Object.assign(h,{walking:false,sleeping:false,input:null,deck:null,bridge:null,j:-1,lift:0,rest:0});
     play.flight=false;current.landmarks.arrived=false;current.discover.cross=0;
     current.opts=opts;
    }else if(opts.visit||r.key!==opts.key){if(r.S?.G?.hanu)restorePose(r.S.G.hanu);dispose(r.S);r.S=build(opts);r.key=opts.key}else r.S.opts=opts;
    if(!opts.visit&&r.orb.tR>26)r.orb.tR=r.orb.r=16;
    if(opts.camR&&(!r.camSet||!!current?.opts.unity!==!!opts.unity)){r.camSet=1;Object.assign(r.orb,{r:opts.camR,tR:opts.camR})}
    if(opts.game&&!r.introDone){r.introDone=1;Object.assign(r.orb,opts.shorePreview&&r.S.setu?{th:Math.PI,tTh:Math.PI,ph:.96,tPh:.96,r:12,tR:12}:opts.unity?{th:.21,tTh:.21,ph:1.33,tPh:1.33,r:9,tR:9}:{th:.28,tTh:.28,ph:1.19,tPh:1.19,r:19,tR:19})}
    if(opts.game&&r.valley!==!!opts.valley){
     r.valley=!!opts.valley;
     if(r.valley||!opts.shorePreview)r.orb.ph=r.orb.tPh=r.valley?1.34:1.15
    }
    if(opts.visit){
     const [th,ph,dist]=arrivals[opts.visit]?.slice(2)||({monkeys:[Math.PI,1.18,15],pond:[Math.PI/2,.8,13],mango:[0,1.31,15],swing:[.24,1.32,13],cow:[.12,1.28,13],falls:[-.4,1.34,16],peacock:[.05,1.32,12]})[opts.visit]||[0,1.46,16];
     Object.assign(r.orb,{th,tTh:th,ph,tPh:ph,r:dist,tR:dist})
    }
    if(opts.game&&!r.S.mountain)addMountain(r.S);
    if(opts.visit||opts.sport||opts.shorePreview)firstVisit=false;
    r.S.pendingSport=opts.sport;
    const ratio=Math.min(devicePixelRatio||1,opts.unity?1.5:innerWidth<=600?1.75:2);
    if(r.renderer.getPixelRatio()!==ratio)r.renderer.setPixelRatio(ratio);
    el.appendChild(r.canvas);soundscape.mount(r.S);
    if(opts.game&&!el.querySelector('.t3fx')){const fx=document.createElement('div');fx.className='t3fx';fx.innerHTML='<i></i><i></i><i></i><b></b>';el.appendChild(fx)}
    if(!r.ro){r.ro=new ResizeObserver(resize);}r.ro.disconnect();r.ro.observe(el);resize();
    if(r.io)r.io.disconnect();r.visible=true;
    if('IntersectionObserver' in window){r.io=new IntersectionObserver(es=>{r.visible=es[0].isIntersecting});r.io.observe(el)}
    if(opts.unity){
      cancelAnimationFrame(r.raf);r.raf=0;r.last=0;
      YatraHome.run(frame)
    }else if(!r.raf){r.last=0;r.raf=requestAnimationFrame(frame)}
    return true;
  },
  // for tests: render one frame at time t without the loop
  _step(t){if(R&&R.S){R.visible=true;const k=R.raf;frame(t);cancelAnimationFrame(R.raf);R.raf=k}},
  _hanu(){const H=R&&R.S&&R.S.G&&R.S.G.hanu;return H?{x:H.g.position.x,z:H.g.position.z,walker:!!H.walker,t:H.act?H.act.timeScale:0,path:H.path.length,j:H.j,em:H.em?H.em.k:null}:null},
  hanuEmote(k){const H=R&&R.S&&R.S.G&&R.S.G.hanu;if(!H||H.j>=0||H.sleeping||H.walking)return;H.em={k,t:0,d:k==='spin'?1.1:k==='bounce'?1.2:1};if(k==='grow')spawnHearts(R.S,H.g.position.clone().add(new T.Vector3(0,1.7,0)))},
  hanuJump(){const S=R&&R.S,G=S&&S.G;if(!G||!G.hanu)return;if(G.hanu.j<0)G.hanu.j=0;spawnHearts(S,G.hanu.g.position.clone().add(new T.Vector3(0,1.7,0)))},
  hanuScreen(){const H=R&&R.S&&R.S.G&&R.S.G.hanu;if(!H||!R.visible)return null;const v=H.g.position.clone();v.y+=2.05+(H.walker?0:.1);v.project(R.cam);if(v.z>1||Math.abs(v.x)>1.2||Math.abs(v.y)>1.2)return null;const rc=R.canvas.getBoundingClientRect();return [rc.left+(v.x+1)/2*rc.width,rc.top+(1-v.y)/2*rc.height]},
  _screen(x,y,z){if(!R)return null;const v=new T.Vector3(x,y,z).project(R.cam);const rc=R.canvas.getBoundingClientRect();return [rc.left+(v.x+1)/2*rc.width,rc.top+(1-v.y)/2*rc.height]},
  _dbg(){const gl=R.renderer.getContext();const p=R.renderer.info.programs.find(p=>p.cacheKey.endsWith('cf9'));const sh=p&&gl.getAttachedShaders(p.program);return {cam:R.cam.position.toArray().map(v=>+v.toFixed(1)),src:sh?sh.map(s=>{const t=gl.getShaderSource(s);const i=t.indexOf('cf');return t.slice(Math.max(0,i-80),i+300)}):null}},
  _orbit(th,ph,rr){if(R){Object.assign(R.orb,{th,tTh:th,ph,tPh:ph,r:rr,tR:rr})}}
};
let awayAt=0;
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){awayAt=Date.now();return}
 if(awayAt&&Date.now()-awayAt>60000&&R?.canvas.isConnected&&!R.S?.sport&&!R.S?.play?.reading&&!R.S?.discover?.mode)firstVisit=true;
 if(!document.hidden&&R&&R.canvas.isConnected&&!R.S?.opts.unity&&!R.raf){R.last=0;R.raf=requestAnimationFrame(frame)}});
})();
