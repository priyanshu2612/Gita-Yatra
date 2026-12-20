// Island sports share the meadow renderer, audio bus and account save.
(()=>{
/** @type {Array<[id:string, name:string, icon:string, x:number, z:number, instructions:string]>} */
const sports=[
 ['classic','Classic archery','🏹',-8,17,'Aim at the centre. Drag to adjust, release to shoot. Five arrows, 100 points each.'],
 ['moving','Moving targets','🎯',-8,17,'Lead the moving bullseye. Drag to aim and release five arrows.'],
 ['smash','Gada smash','🔨',-6,8,'Tap as the marker crosses the gold zone. Break the stack in six strikes.'],
 ['disc','Golden disc','🌀',9,17,'Thread all three rings with one throw. Drag to line up the dotted path, then release.'],
 ['bowling','Coconut bowling','🥥',-4,72,'Drag to line up a roll. Release to bowl. Clear ten pins in two rolls.'],
 ['pots','Matka breaking','🏺',12,5,'Aim ahead of the swinging pots. Break all five with seven stones.'],
 ['spear','Spear throw','🔱',24,25,'Drag to raise the spear. Aim above the target to offset gravity. Five throws.'],
 ['kite','Kite flying','🪁',29,30,'Drag your kite into the stars. Counter the wind and collect as many as you can in 40 seconds.'],
 ['race','Boat race','🛶',0,82,'Drag left and right to steer through twelve gates. Each clean pass builds speed.'],
 ['chase','Monkey chase','🐒',5,12,'Drag left and right to catch the monkeys holding mangoes. Dodge the rocks.'],
 ['bells','Musical bells','🔔',20,-10,'Watch the coloured bells and repeat their tune. Five melodies grow longer each round.']
];
const PI=Math.PI,clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
for(const sport of sports)[sport[3],sport[4]]=window.IslandPlan.games[sport[0]];
const practices=[
 ['rhythm','Temple Bell Rhythm','🔔',4,-39,'Listen to a pair of bells. Echo them at your own pace as the music slows.'],
 ['release','Gada Smash · Release','🌄',14,7,'Name what feels heavy. Tap when the light reaches the centre to break each stone. Take as many turns as you like.'],
 ['herbs','Sanjeevani Herb Hunt','🌿',47,-21,'Find three glowing herbs before the mist rolls in. Tap the matching leaves to bring them home.'],
 ['dhyana','Dhyana Challenge','🪷',-28,46,'Follow the lotus at a comfortable pace. Hold as it opens, release as it closes. Keep your attention on Hanu through three cycles.']
];
sports.push(...practices);
const find=id=>sports.find(s=>s[0]===id);
function kit(T){
 const vec=(...p)=>new T.Vector3(...p);
 function put(g,m,x,y,z){g.add(m);m.position.set(x,y,z);return m}
 const group=(g,x=0,y=0,z=0)=>put(g,new T.Group(),x,y,z);
 const mesh=(g,geo,c,...p)=>put(g,new T.Mesh(geo,new T.MeshStandardMaterial({color:c,roughness:.67})),...p);
 const box=(g,c,x,y,z,w,h,d)=>mesh(g,new T.BoxGeometry(w,h,d),c,x,y,z);
 function oval(g,c,x,y,z,w,h=w,d=w){const m=mesh(g,new T.SphereGeometry(1,18,12),c,x,y,z);m.scale.set(w,h,d);return m}
 function pole(g,c,x,y,z,r,h,b=r){return mesh(g,new T.CylinderGeometry(r,b,h,20),c,x,y,z)}
 function line(g,c,r,a,b){
  const u=vec(...a),v=vec(...b),mid=u.clone().lerp(v,.5);
  const m=pole(g,c,mid.x,mid.y,mid.z,r,u.distanceTo(v));
  m.quaternion.setFromUnitVectors(vec(0,1,0),v.sub(u).normalize());return m
 }
 function ring(g,c,x,y,z,r,t){return mesh(g,new T.TorusGeometry(r,t,8,44),c,x,y,z)}
 return {vec,put,group,mesh,box,oval,pole,line,ring}
}
const gold=0xffbb26,teal=0x008c89,red=0xcf3732,wood=0x854330,cream=0xfff0bb;
// One GLB contains independent meshes with the same pivots as the physics.
let equipment;
function useModel(parent,name,options={}){
 equipment.then(lib=>{
  if(!lib||parent.userData.released)return;
  const model=lib.scene.getObjectByName(name)?.clone();
  if(!model)return;
  for(const child of [...parent.children]){
   if(options.keep?.includes(child))continue;
   parent.remove(child);
   child.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
  }
  model.geometry=model.geometry.clone();model.material=model.material.clone();
  model.material.metalness=.04;model.material.roughness=.59;
  model.position.set(0,options.y||0,0);
  if(options.marker){
   if(name==='Bow'||name==='Chakra')model.rotation.x=.97;
   if(name==='Spear')model.rotation.x=-1.34;
   const bound=new THREE.Box3().setFromObject(model);
   const scale=.97/Math.max(...bound.getSize(new THREE.Vector3()).toArray());
   model.scale.setScalar(scale);model.position.copy(bound.getCenter(new THREE.Vector3())).multiplyScalar(-scale)
  }
  parent.add(model);options.ready?.(model)
 })
}
function stations(T,S,loader){
 equipment??=loader().then(()=>new T.GLTFLoader().loadAsync('models/games.glb?v=2')).catch(e=>{console.warn('Sports equipment fallback',e);return null});
 const {group,pole,ring}=kit(T),sites=[];
 const names={classic:'Target',pots:'Jar',bowling:'Pin',smash:'Gada',disc:'Chakra',spear:'Spear',kite:'Kite',chase:'Mango',race:'Gate',bells:'Bell'};
 for(const [id,name,,x,z] of sports){
  if(id==='moving')continue;
  const mark=group(S.scene,x,S.island.height(x,z),z);
  pole(mark,wood,0,.57,0,.058,1.25,.078);pole(mark,gold,0,1.2,0,.18,.095);
  const flag=group(mark,0,1.79,0);
  ring(flag,gold,0,0,0,.39,.05);
  if(names[id])useModel(flag,names[id],{marker:true});
  else for(let i=0;i<8;i++){
   const a=i*PI/4;
   const petal=pole(flag,i%2?cream:gold,.19*Math.sin(a),.19*Math.cos(a),0,.014,.29,.07);
   petal.rotation.z=-a
  }
  if(['classic','bowling','pots','spear','disc'].includes(id)){
   for(const side of [-1,1]){
    const px=x+side*2.35,pz=z-2.4;
    const h=S.island.height(px,pz)-mark.position.y;
    const prop=group(mark,side*2.35,h+(id==='bowling'?.53:1.43),-2.4);
    useModel(prop,id==='spear'?'Target':names[id],{marker:true});
    if(id!=='bowling')pole(mark,wood,side*2.35,h+.61,-2.4,.067,1.26,.078)
   }
  }
  sites.push({id,name,x,z,mark,flag})
 }
 return sites
}
function nearby(S,H,t,launch){
 const g=S.play,p=H.g.position;
 if(!g.hud)return;
 const ready=!S.observe&&!g.phase&&!g.trip&&!g.returning&&!g.flight&&g.carry===null&&!H.sleeping&&!H.crossing&&!S.discover.mode&&!S.life.riding;
 let next=null;
 for(const s of S.sports){
  const d=Math.hypot(p.x-s.x,p.z-s.z);
  s.mark.visible=d<23&&s.id!=='bells';
  if(s.mark.visible){s.flag.position.y=1.83+.058*Math.sin(t*2+s.x);s.flag.rotation.y=.65*Math.sin(t*.91)}
  if(d<3.6&&ready)next=s
 }
 if(g.site===next)return;
 g.site=next;g.sportBtn?.remove();
 if(!next)return;
 const b=document.createElement('button');b.className='sportNear';b.textContent='Play · '+next.name;
 b.onclick=()=>launch(next.id);g.hud.appendChild(b);g.sportBtn=b
}
function open(T,S,r,id,note,again){
 const spec=find(id);if(!spec)return;
 const practice=practices.includes(spec);
 const {vec,put,group,mesh,box,oval,pole,line,ring}=kit(T);
 const H=S.G.hanu,opts=S.opts.play,D=opts.discovery;
 opts.quiet();H.walking=false;
 const host=r.canvas.parentElement,phone=host.closest('#phone');
 const hud=document.createElement('div');hud.className='sportsHUD';
 host.appendChild(hud);phone.classList.add('playingSport');
 const best=Number(D.records?.[id])||0;
 hud.innerHTML='<header><button class="sportExit" aria-label="Exit game">×</button><strong>'+spec[1]+'</strong><b class="sportScore">0</b></header><div class="sportStatus"></div><div class="sportPad"></div><div class="sportMessage" aria-live="polite"></div><footer></footer><section></section>';
 const get=s=>hud.querySelector(s),pad=get('.sportPad'),footer=get('footer'),panel=get('section');
 const cam=new T.PerspectiveCamera(45,r.cam.aspect,.08,310),sea=id==='race',air=id==='kite';
 const stage=group(S.scene,62,sea?-2.25:-.52,sea?224:187);
 const saved={pos:H.g.position.clone(),rot:H.g.rotation.clone(),scale:H.g.scale.clone(),visible:H.g.visible,shadow:H.sh.visible,rate:H.act?.timeScale};
 H.g.visible=false;H.sh.visible=false;
 const borrowed=[],effects=[],tempLights=new T.HemisphereLight(0xfff3df,0x9c775a,.45);stage.add(tempLights);
 const screen=vec(),point=vec(),origin=stage.position;
 let clock=0,elapsed=0,score=0,playing=false,finished=false,closed=false,mode={},pointer=null,msgUntil=0;
 function status(t){if(get('.sportStatus').textContent!==t)get('.sportStatus').textContent=t}
 function say(t,d=1){get('.sportMessage').textContent=t;msgUntil=clock+d}
 function points(n){score+=n;get('.sportScore').textContent=score}
 function button(label,fn,parent=footer){
  const b=document.createElement('button');b.textContent=label;b.onclick=fn;parent.appendChild(b);return b
 }
 function card(title,body,label,fn){
  panel.hidden=false;panel.innerHTML='<div><small>ISLAND GAMES &nbsp; · &nbsp; BEST '+Math.max(score,best)+'</small><h3>'+title+'</h3><p>'+body+'</p></div>';
  if(practice)panel.querySelector('small').textContent='HANU  ·  '+({rhythm:'FOCUS',release:'RELEASE',herbs:'RECOVER',dhyana:'CALM'})[id];
  button(label,fn,panel.firstChild);
  if(id==='moving'||id==='classic')button(id==='classic'?'Moving targets':'Classic archery',()=>restart(id==='classic'?'moving':'classic'),panel.firstChild);
 }
 function finish(text){
  if(finished)return;
  playing=false;finished=true;
  window.IslandBook?.mark(S,id);
  if(score>best){D.records={...D.records,[id]:score};opts.persistDiscovery(D)}
  if(practice)card(spec[1],text,'Play again',()=>restart(id));
  else card(score+' points', (score>best?'New personal best! ':'')+text,'Play again',()=>restart(id));
  button('Return to island',close,panel.firstChild);
  footer.hidden=true;note(660)
 }
 function restart(key){close();again(key)}
 function close(){
  if(closed)return;closed=true;
  H.g.position.copy(saved.pos);H.g.rotation.copy(saved.rot);H.g.scale.copy(saved.scale);H.g.visible=saved.visible;H.sh.visible=saved.shadow;
  if(H.act)H.act.timeScale=saved.rate;
  for(const b of borrowed)b.removeFromParent();
  grain?.dispose();stage.removeFromParent();stage.traverse(o=>{o.userData.released=true;o.geometry?.dispose();o.material?.dispose()});
  hud.remove();phone.classList.remove('playingSport');S.sport=null;r.last=0;
  document.removeEventListener('keydown',keys)
 }
 function keys(e){if(e.key==='Escape')close()}
 document.addEventListener('keydown',keys);get('.sportExit').onclick=close;
 function camera(x,y,z,tx,ty,tz){
  cam.position.set(x,y,z).add(origin);cam.lookAt(tx+origin.x,ty+origin.y,tz+origin.z);cam.updateMatrixWorld()
 }
 function coords(e,z){
  const b=pad.getBoundingClientRect();
  screen.set((e.clientX-b.left)/b.width*2-1,1-2*(e.clientY-b.top)/b.height,.5).unproject(cam).sub(cam.position);
  return point.copy(cam.position).sub(origin).addScaledVector(screen,(z+origin.z-cam.position.z)/screen.z).clone()
 }
 function burst(p,c=gold){
  for(let i=0;i<15;i++){
   const m=box(stage,i%3?c:cream,p.x,p.y,p.z,.053,.13,.045);
   effects.push({m,v:vec(Math.sin(i*7)*2,1+Math.random()*3,Math.cos(i*7)*2),life:.66})
  }
 }
 function actor(x,y,z){
  H.g.visible=true;H.g.position.set(x,y,z).add(origin);H.g.rotation.set(0,PI,0);
  if(H.act){H.act.timeScale=sea?0:1.75;H.mixer.update(delta)}
 }
 let grain;
 const planks=[];
 function deck(){
  const canvas=document.createElement('canvas');
  canvas.width=768;canvas.height=96;
  const ctx=canvas.getContext?.('2d');
  if(ctx){
   ctx.fillStyle='#faf2e7';ctx.fillRect(0,0,768,96);
   for(let j=0;j<235;j++){
    const x=Math.random()*768,y=Math.random()*96;
    ctx.strokeStyle=j%3?'#64332226':'#ffffff99';
    ctx.lineWidth=.3+Math.random();ctx.beginPath();ctx.moveTo(x-125,y);
    ctx.bezierCurveTo(x,y+6,x+24,y-5,x+140,y);ctx.stroke()
   }
   for(const x of [48,720])for(const y of [18,78]){
    ctx.fillStyle='#493528';ctx.beginPath();ctx.arc(x,y,3.8,0,2*PI);ctx.fill()
   }
   grain=new T.CanvasTexture(canvas);grain.encoding=T.sRGBEncoding;grain.anisotropy=4
  }
  for(let i=-18;i<=5;i++){
   const board=box(stage,[0xc58046,0xbb7240,0xd88e50,0xbf7840][(i+20)%4],0,-.155,i,8,.3,.987);
   if(grain)board.material.map=grain;planks.push(board);
   for(const k of [-1,1])if(i%3===0){
    pole(stage,wood,3.78*k,.09,i,.105,1.66);pole(stage,gold,3.78*k,.86,i,.129,.13);
    if(i<3)line(stage,cream,.037,[3.78*k,.7,i],[3.78*k,.7,i+3])
   }
  }
  for(const k of [-1,1]){
   pole(stage,wood,3.35*k,2,-12,.067,4.2);
   for(let j=0;j<6;j++){
    const x=k*(.29+j*.55),y=3.23+.064*x*x;
    line(stage,wood,.014,[x-k*.285,y-.04,-12],[x+k*.285,y+.04,-12]);
    const f=pole(stage,[red,teal,gold][j%3],x,y-.16,-12,.26, .34,.002);f.scale.z=.13
   }
  }
 }
 if(!sea&&!air)deck();
 camera(0,3.5,7,0,1.23,-5);
 let delta=0;
 function range(){
  const pots=id==='pots',disc=id==='disc',spear=id==='spear',moving=id==='moving';
  const limit=pots?7:5,depth=spear?-10:-7,speed=spear?20:14,gravity=spear?9.81:disc?.8:5.4;
  const start=vec(0,1.13,1.5),aim=vec(0,1.7,depth),targets=[];
  const projectile=group(stage),rig=group(stage),guide=[];
  let used=0,broken=0,shot=null,cool=0;
  function discFace(g,c,z,r){pole(g,c,0,0,z,r,.045).rotation.x=PI/2}
  if(disc){
   for(let i=0;i<3;i++){
    const z=-3-i*3,g=group(stage,0,1.64,z);
    ring(g,gold,0,0,0,.77,.072);ring(g,teal,0,0,-.025,.87,.037);
    const cord=line(g,wood,.016,[0,.82,0],[0,2.8,0]);
    useModel(g,'Hoop',{keep:[cord]});
    targets.push(g)
   }
   ring(projectile,gold,0,0,0,.234,.052).rotation.x=PI/2;
   for(let i=0;i<4;i++)box(projectile,cream,0,0,0,.035,.025,.45).rotation.y=i*PI/4
  }else if(pots){
   box(stage,wood,0,4.1,depth,5.9,.16,.2);
   for(const k of [-1,1])pole(stage,wood,2.84*k,2,depth,.104,4.18);
   for(let i=0;i<5;i++){
    const pivot=group(stage,(i-2)*1.01,4.1,depth),l=i%2?1.39:2.71;
    pole(pivot,cream,0,-l/2,0,.018,l);const jar=group(pivot,0,-l,0);
    oval(jar,0xc85429,0,0,0,.409,.4,.409);pole(jar,0xa03921,0,.315,0,.23,.17,.267);
    for(const [y,r,c] of [[0,.41,cream],[.106,.4,teal],[.39,.235,gold]])ring(jar,c,0,y,0,r,.032).rotation.x=PI/2;
    targets.push(jar)
   }
   oval(projectile,0x79614e,0,0,0,.123)
  }else{
   const target=group(stage,0,1.7,depth);targets.push(target);
   for(const k of [-1,1])line(target,wood,.065,[k*.57,-1.72,-.16],[0,.34,-.16]);
   for(const [i,c] of [wood,cream,0x243f53,0x179698,red,gold].entries())discFace(target,c,i*.05,[1.21,1.13,.92,.7,.475,.24][i]);
   ring(target,0xf4ae5b,0,0,.04,1.19,.038);
   line(projectile,wood,spear?.033:.017,[0,0,0],[0,0,spear?1.48:.88]);
   pole(projectile,0xdde7ee,0,0,0,.001,.25,spear?.092:.056).rotation.x=-PI/2;
   for(let j=0;j<3;j++)box(projectile,red,0,0,spear?1.21:.73,.016,.132,.184).rotation.z=j*PI/3;
   if(!spear){
    const curve=new T.CatmullRomCurve3([[-1.08,.26,0],[-.55,-.075,.19],[0,-.14,.24],[.55,-.075,.19],[1.08,.26,0]].map(a=>vec(...a)));
    mesh(rig,new T.TubeGeometry(curve,30,.041,8),wood,0,0,0);
    for(const k of [-1,1]){line(rig,cream,.008,[1.08*k,.26,0],[0,-.03,.57]);oval(rig,gold,1.08*k,.26,0,.06)}
    box(rig,gold,0,-.14,.24,.26,.108,.104)
   }
  }
  if(disc)useModel(projectile,'Chakra');
  else if(pots)targets.forEach(j=>useModel(j,'Jar'));
  else{
   useModel(projectile,spear?'Spear':'Arrow');
   if(!spear)useModel(rig,'Bow');
   const face=group(targets[0]);
   useModel(face,'Target',{ready:()=>{for(const m of targets[0].children.slice(2,-1))m.visible=false}})
  }
  const cursor=group(stage);
  ring(cursor,0x17253b,0,0,0,.153,.039);ring(cursor,0xfffaf0,0,0,.045,.153,.022);oval(cursor,cream,0,0,.047,.036);
  for(let i=0;i<18;i++)guide.push(oval(stage,cream,0,0,0,.03));
  function path(q,d){
   const u=d/(start.z-depth),p=start.clone().lerp(q,u);
   p.y+=.5*gravity*((start.z-depth)/speed)**2*(spear?-u*u:u-u*u);
   return p
  }
  function steer(e){
   if(shot||cool>0)return;
   const v=coords(e,depth);aim.set(clamp(v.x,-3,3),clamp(v.y,.25,4.25),depth)
  }
  function fire(e){
   if(shot||cool>0)return;
   steer(e);used++;shot={q:aim.clone(),d:0,hits:0};note(210)
  }
  function tick(dt){
   if(moving)targets[0].position.x=1.52*Math.sin(clock*1.75);
   if(pots)targets.forEach((m,i)=>m.parent.rotation.z=.205*Math.sin(clock*(1.34+i*.12)+i*1.65));
   if(disc)targets.forEach((m,i)=>{m.position.x=.56*Math.sin(clock*1.12+i*.42);m.position.y=1.64+.23*Math.cos(clock+i*.55)});
   status((limit-used)+' '+(pots?'stones':disc?'discs':spear?'spears':'arrows')+' left'+(pots?'  ·  '+broken+'/5 pots':''));
   if(cool>0){
    cool-=dt;if(cool<=0&&(used>=limit||broken===5))finish(pots?broken+' of 5 pots broken':score+' of '+(disc?450:500)+' possible points');
    return
   }
   cursor.visible=rig.visible=!shot;guide.forEach(m=>m.visible=!shot);
   if(!shot){
    projectile.visible=true;projectile.position.copy(start);
    rig.position.copy(start);rig.rotation.z=-aim.x*.09;
    cursor.position.copy(aim).lerp(start,.065);
    guide.forEach((m,i)=>m.position.copy(path(aim,(i+1)*(start.z-depth)/19)));
    if(spear)projectile.rotation.x=Math.atan2(aim.y-start.y,start.z-depth);
    return
   }
   const prev=shot.d;shot.d+=speed*dt;
   projectile.position.copy(path(shot.q,shot.d));
   if(disc)projectile.rotation.y+=dt*24;
   else projectile.rotation.x=Math.atan2(path(shot.q,shot.d+.1).y-projectile.position.y,.1);
   for(const m of targets){
    if(!m.parent.visible)continue;
    const centre=m.getWorldPosition(vec()).sub(origin),d=start.z-centre.z;
    if(prev>=d||shot.d<d)continue;
    const hit=path(shot.q,d),err=hit.distanceTo(centre);
    let award=0;
    if(pots&&err<.51){m.parent.visible=false;broken++;award=100}
    if(disc&&err<.61)award=30;
    if(!disc&&!pots&&err<1.19)award=100-20*Math.min(4,Math.floor(err/.24));
    if(award){
     shot.hits++;points(award);burst(hit,pots?0xe77937:gold);note(440+award*3+shot.hits*75);
     say(disc?shot.hits+(shot.hits===1?' ring':' rings')+'  ·  +30':award===100&&!pots?'Bullseye!  +100':'+'+award);
     if(!disc){projectile.position.copy(hit);break}
    }
   }
   if(shot.d>=start.z-(disc?-9:depth)||(!disc&&shot.hits)){
    if(!shot.hits)say('Miss',.57);
    cool=.69;shot=null;projectile.visible=!pots&&!disc
   }
  }
  return {tick,down:steer,move:steer,up:fire}
 }
 function smash(){
  camera(0,3.2,7,0,1.51,-1);
  const rocks=[],hammer=group(stage,0,3.03,-1);
  for(let i=0;i<6;i++){
   const m=mesh(stage,new T.DodecahedronGeometry(1,0),[0x686f81,0x949285,0x565569][i%3],0,.205+i*.365,-1);
   const slab=group(stage,0,.205+i*.365,-1);slab.add(m);
   m.position.set(0,0,0);m.scale.set(1.07,.263,.74);
   slab.rotation.y=i*1.7;useModel(slab,'Slate'+i%3);rocks.push(slab)
  }
  line(hammer,wood,.068,[0,0,0],[0,1.65,0]);
  oval(hammer,gold,0,1.39,0,.49,.47,.49);
  for(let i=0;i<8;i++)oval(hammer,0xe47714,.41*Math.cos(i*PI/4),1.39,.41*Math.sin(i*PI/4),.096,.37,.096);
  pole(hammer,red,0,1,0,.265,.16);pole(hammer,gold,0,1.9,0,.025,.34,.153);
  useModel(hammer,'Gada');
  footer.innerHTML='<div class="sportMeter"><i></i></div>';
  const marker=footer.querySelector('i');let n=0,beat=0,hit=0,power=0,phase=0;
  function strike(){if(!playing||hit>0)return;power=Math.abs(beat-.5);hit=.56;n++;note(155)}
  button('Smash',strike);
  return {down:strike,tick(dt){
   status(practice?burden+'  ·  '+rocks.length+' stones':(6-n)+' strikes left  ·  '+rocks.length+' rocks');
   if(!hit){phase+=dt*(practice?2:3.3+n*.46);beat=.5+.5*Math.sin(phase);marker.style.left=(100*beat)+'%';hammer.rotation.z=-.88;return}
   const old=hit;hit=Math.max(0,hit-dt);
   const swing=Math.sin(PI*(1-hit/.56));
   hammer.rotation.z=-.88-(PI-.88)*swing;
   hammer.position.y=3.03+swing*(rocks.length*.365+1.82-3.03);
   if(old>.28&&hit<=.28){
    const count=Math.min(rocks.length,power<.095?2:power<.235?1:0);
    for(let j=0;j<count;j++){const m=rocks.pop();m.visible=false;burst(m.position,0x96919a)}
    points(count*50);note(count?110:78);say(practice?(count?'Let your shoulders soften':'Wait for the next pass'):['Too far','Good! +50','Perfect! +100'][count],.53)
   }
   if(!hit&&practice&&!rocks.length)finish('Take a moment. What would you like to do next?')
   else if(!hit&&!practice&&(!rocks.length||n===6))finish((6-rocks.length)+' of 6 rocks smashed')
  }}
 }
 function groundShadow(subject,radius){
  const shade=oval(stage,0x431e13,0,.004,0,radius,.007,radius*.85);
  shade.material.transparent=true;shade.material.opacity=.35;shade.material.depthWrite=false;
  return ()=>{shade.position.x=subject.position.x;shade.position.z=subject.position.z}
 }
 function bowling(){
  camera(0,4.45,7,0,.35,-5);
  const pins=[],ball=group(stage,0,.36,1),dots=[];
  oval(ball,0x743e23,0,0,0,.367);
  for(let j=0;j<3;j++)oval(ball,0x341c17,.11*Math.sin(j*2.1),.11*Math.cos(j*2.1),.347,.044);
  for(let j=0;j<4;j++)for(let i=0;i<=j;i++){
   const m=group(stage,(i-j*.5)*.71,0,-6-j*.68);
   oval(m,0xf3c478,0,.32,0,.214,.36,.214);pole(m,red,0,.681,0,.111,.19);
   oval(m,cream,0,.844,0,.145,.18,.145);
   pins.push({m,v:vec(),down:false})
  }
  for(let i=0;i<12;i++)dots.push(oval(stage,cream,0,.05,.33-i*.58,.045));
  useModel(ball,"Coconut");pins.forEach(p=>useModel(p.m,"Pin"));
  const shadows=[groundShadow(ball,.4),...pins.map(p=>groundShadow(p.m,.285))];
  let slope=0,rolling=false,rolls=0;
  function steer(e){if(!rolling)slope=clamp(coords(e,-6).x/7,-.36,.36)}
  return {down:steer,move:steer,up(e){if(!rolling){steer(e);rolling=true;rolls++;note(173)}},tick(dt){
   shadows.forEach(update=>update());
   status((2-rolls)+' rolls left  ·  '+score/10+'/10 pins');
   dots.forEach(m=>{m.visible=!rolling;m.position.x=(1-m.position.z)*slope});
   if(!rolling)return;
   ball.position.z-=dt*9;ball.position.x=(1-ball.position.z)*slope;ball.rotation.x-=dt*24;
   for(const p of pins){
    if(p.down){
     p.m.position.addScaledVector(p.v,dt);p.v.multiplyScalar(Math.exp(-dt*3));p.m.rotation.x=Math.max(-1.48,p.m.rotation.x-dt*6);continue
    }
    const a=p.m.position;
    const source=[ball,...pins.filter(q=>q.down&&q.v.length()>1.8).map(q=>q.m)].find(m=>Math.hypot(a.x-m.position.x,a.z-m.position.z)<(m===ball?.58:.47));
    if(!source)continue;
    p.down=true;p.v.set(8*(a.x-source.position.x)+slope*4,0,-5.4);points(10);note(260+score*3)
   }
   if(ball.position.z< -14){
    if(rolls===2||score===100)return finish(score===100?(rolls===1?'Strike!':'Spare!'):score/10+' pins down');
    rolling=false;ball.position.set(0,.36,1);pins.forEach(p=>p.m.visible=!p.down);say('One more roll')
   }
  }}
 }
 function runner(){
  camera(0,4.9,8,0,.52,-5);
  const lane=sea?1.32:1.26,total=sea?12:16,rows=[],team=[];
  let boat=null,x=0,want=0,travel=0,speed=5,passed=0,clean=0;
  if(!sea){
   // Borrow the same articulated monkeys as the meadow.
   const source=S.play.troupe.length?S.play.troupe:S.sportsTroupe();
   for(let j=0;j<3;j++){
    const monkey=source[j].body.clone();borrowed.push(monkey);
    const actor=group(stage);actor.add(monkey);monkey.position.set(0,0,0);
    const mango=group(actor,.32,.65,.36);useModel(mango,"Mango");
    oval(mango,gold,0,0,0,.18,.218,.17);
    oval(mango,0x6bb447,.09,.206,0,.106,.044,.057);
    team.push(actor)
   }
  }
  const pool=[];
  for(let i=0;i<3;i++){
   const g=sea?group(stage):team[i];
   if(sea){
    for(const k of [-1,1]){
     oval(g,teal,k*.93,.16,0,.27,.34,.27);
     pole(g,cream,k*.93,1,0,.038,1.84);
     box(g,k===1?gold:red,k*1.13,1.71,0,.47,.33,.056)
    }
    ring(g,gold,0,.96,0,1.06,.055);useModel(g,"Gate")
   }
   const stone=sea?null:mesh(stage,new T.DodecahedronGeometry(.45),0x726461,0,0,0);
   pool.push({g,stone})
  }
  const initial=Math.random()*PI*2;
  for(let i=0;i<total;i++){
   const a=sea?Math.sin(i*1.63+initial)*lane:((i+Math.floor(i/3))%3-1)*lane;
   rows.push({x:a,d:8+i*(sea?8:6.8)})
  }
  const wakes=[];
  for(let i=0;i<16;i++)wakes.push(oval(stage,sea?0xcafff4:0xffdfa3,0,0,0,.07,.032,.158));
  function steer(e){want=clamp(coords(e,0).x,-1.65,1.65)}
  function tick(dt){
   if(sea&&!boat&&S.discover.boat){
    boat=S.discover.boat.clone();stage.add(boat);borrowed.push(boat);boat.scale.setScalar(.61)
   }
   if(sea&&!boat&&!wakes[0].userData.hull){
    const hull=oval(stage,wood,0,.15,0,.57,.226,1.43);wakes[0].userData.hull=hull
   }
   if(sea&&wakes[0].userData.hull){const m=wakes[0].userData.hull;m.visible=!boat;m.position.x=x}
   if(playing){
    travel+=speed*dt;
    if(!sea)planks.forEach((board,i)=>board.position.z=i-18+travel%1);
    x+=(want-x)*(1-Math.exp(-dt*7));
    for(let i=0;i<rows.length;i++){
     const row=rows[i];if(row.done||travel<row.d)continue;
     passed++;row.done=true;
     const dx=Math.abs(row.x-x),hit=dx<(sea?.84:.68);
     if(hit){
      points(sea?100:50);clean++;note(500+clean*21);burst(vec(x,1,0));say(sea?'Gate!  +100':'Mango!  +50',.6);
      speed=Math.min(8.6,speed+.28)
     }else if(!sea&&Math.abs(x-(row.x>0?-lane:lane))<.61){
      speed=3.6;say('Rock! Slowed down',.7);note(97)
     }else{speed=Math.max(4.5,speed-.42);say('Missed',.5)}
     if(passed===total)return finish(clean+' of '+total+(sea?' gates':' mangoes')+' in '+elapsed.toFixed(1)+' s')
    }
   }
   if(boat){boat.position.set(x,.1+.05*Math.sin(clock*4),0);boat.rotation.z=(x-want)*.12}
   actor(x,sea?.28+.055*Math.sin(clock*4):.035,sea?.32:0);
   H.g.rotation.y+=.17*(x-want);
   if(sea)H.g.scale.setScalar(.73);
   for(const {g,stone} of pool){g.visible=false;if(stone)stone.visible=false}
   for(let i=passed;i<Math.min(passed+3,total);i++){
    const row=rows[i],{g,stone}=pool[i%3],z=travel-row.d;
    g.visible=z> -17.5;
    g.position.set(row.x,sea?.08*Math.sin(i+clock*2):.13+.14*Math.sin(clock*9+i),z);
    if(stone){stone.visible=g.visible;stone.position.set(row.x>0?-lane:lane,.26,z);g.rotation.z=.15*Math.sin(clock*6)}
   }
   wakes.forEach((m,i)=>{
    const t=(clock*1.37+i*.17)%1;m.position.set(x+(i%2?1:-1)*(.32+t*.41),sea?.106:.04,.4+t*2.7);m.scale.x=.08*(1-t)
   });
   status((sea?'Gate ':'Monkey ')+Math.min(passed+1,total)+' / '+total+'  ·  '+elapsed.toFixed(1)+' s')
  }
  return {down:steer,move:steer,tick}
 }
 function kite(){
  camera(0,1.9,8,0,4.35,-4);
  const k=group(stage,0,4,-4),target=group(stage),tail=[],want=vec(0,4,-4),velocity=vec();
  const corners=[[0,1,0],[.73,.04,0],[0,-1.15,0],[-.73,.04,0]];
  for(let j=0;j<4;j++){
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([0,0,.23,...corners[j],...corners[(j+1)%4]],3));g.computeVertexNormals();
   mesh(k,g,[red,gold,teal,cream][j],0,0,0).material.side=T.DoubleSide;
   line(k,wood,.016,[0,0,.24],corners[j])
  }
  for(let i=0;i<12;i++)tail.push(box(stage,[gold,red,teal][i%3],0,0,0,.164,.099,.055));
  useModel(k,"Kite");
  const star=new T.Shape();
  for(let i=0;i<10;i++){const a=i*.2*PI,r=i%2?.228:.492;star[i?'lineTo':'moveTo'](Math.sin(a)*r,Math.cos(a)*r)}
  star.closePath();
  mesh(target,new T.ExtrudeGeometry(star,{depth:.065,bevelThickness:.024,bevelSize:.035,bevelSegments:2}),gold,0,0,0);
  ring(target,cream,0,0,0,.626,.024);
  function moveStar(){
   const p=target.position;
   do{p.set(Math.random()*3.34-1.67,2.31+Math.random()*4.23,-4)}while(p.distanceTo(k.position)<1.6)
  }
  moveStar();
  function steer(e){want.copy(coords(e,-4));want.x=clamp(want.x,-2.26,2.26);want.y=clamp(want.y,1.76,7)}
  return {down:steer,move:steer,tick(dt){
   const wind=Math.sin(clock*1.18)*6+Math.cos(clock*2.61)*3;
   status(Math.ceil(Math.max(0,40-elapsed))+' s  ·  Wind '+(wind<0?'← ':'→ ')+Math.abs(wind).toFixed(1));
   if(playing){
    velocity.x+=((want.x-k.position.x)*14+wind)*dt;velocity.y+=((want.y-k.position.y)*14+2*Math.sin(clock))*dt;
    velocity.multiplyScalar(Math.exp(-4.4*dt));k.position.addScaledVector(velocity,dt);
    k.position.x=clamp(k.position.x,-2,2);k.position.y=clamp(k.position.y,1.72,7);
    if(k.position.distanceTo(target.position)<.72){points(50);burst(target.position);note(864);moveStar()}
    if(elapsed>=40)return finish(score/50+' stars collected')
   }
   target.rotation.z=clock*.72;k.rotation.z=-.086*velocity.x+.035*wind;
   tail.forEach((m,i)=>{m.position.copy(k.position);m.position.y-=1.12+i*.162;m.position.x+=k.rotation.z+.052*i*Math.sin(clock*5-i*.42);m.rotation.z=clock+i})
  }}
 }
 function bells(){
  camera(0,2.22,7,0,2,-4);
  const colors=[red,gold,teal,0x5255ab],bells=[],tune=[],buttons=[];
  let listen=true,index=0,level=1,wait=.6,tries=3;
  box(stage,wood,0,3.66,-4,4.7,.23,.18);
  for(const k of [-1,1])pole(stage,wood,k*2.17,1.8,-4,.097,3.7);
  for(let i=0;i<4;i++){
   const g=group(stage,(i-1.5)*1.04,3.58,-4),len=1.25-.14*i;
   pole(g,wood,0,-len/2,0,.031,len);
   const shell=pole(g,colors[i],0,-len-.38,0,.194,.73,.418);
   ring(g,gold,0,-len-.744,0,.418,.05).rotation.x=PI/2;
   oval(g,gold,0,-len-.82,0,.132);
   const bell={g,shell,flash:0};bells.push(bell);
   const body=group(g,0,-len-.51,0);
   useModel(body,'Bell',{ready:model=>{
    g.children.slice(1,-1).forEach(m=>m.visible=false);bell.shell=model;
    const band=ring(body,colors[i],0,-.07,0,.365,.049);band.rotation.x=PI/2
   }});
   const b=button(['Sa','Re','Ga','Pa'][i],()=>tap(i));b.style.backgroundColor='#'+colors[i].toString(16).padStart(6,'0');buttons.push(b)
  }
  footer.classList.add('bellKeys');
  function play(i){bells[i].flash=.44;note([392,440,494,587][i])}
  function sequence(){index=0;listen=true;wait=.82;tune.push(Math.floor(Math.random()*4))}
  tune.push(Math.floor(Math.random()*4));sequence();
  function tap(i){
   if(!playing||listen)return;
   play(i);
   if(tune[index++]!==i){
    if(!practice&&!--tries)return finish('You completed '+(level-1)+' melodies.');
    say('Listen again');listen=true;index=0;wait=1.25
   }else if(index===tune.length){
    points(level*50);if(practice&&level===3)return finish('Let the last note fade. What else can you hear?');
    if(level===5)return finish('All five melodies complete!');
    level++;say('Beautiful!');sequence()
   }
  }
  return {down(e){const i=Math.round(coords(e,-4).x/1.04+1.5);if(i>=0&&i<4)tap(i)},tick(dt){
   if(playing&&listen&&(wait-=dt)<=0){
    if(index<tune.length){play(tune[index++]);wait=practice?.7+.28*level:.72}else{listen=false;index=0}
   }
   status(practice?level+' / 3  ·  '+(listen?'Listen':'Echo the bells'):'Round '+level+'/5  ·  '+(listen?'Listen':'Your turn '+index+'/'+tune.length)+'  ·  '+tries+' lives');
   bells.forEach(({g,shell},i)=>{
    const f=bells[i].flash=Math.max(0,bells[i].flash-dt);
    g.rotation.z=.34*Math.sin(f*14)*f*2;shell.material.emissive.setScalar(f*2);
    buttons[i].classList.toggle('lit',f>0)
   })
  }}
 }
 function herbs(){
  camera(0,3,8,0,2,-2);
  const plants=[],targets=new Set();
  while(targets.size<3)targets.add(Math.floor(Math.random()*9));
  for(let i=0;i<9;i++){
   const g=group(stage,(i%3-1)*1.25,.62+Math.floor(i/3)*1.17,-2);
   const healing=targets.has(i);
   oval(g,wood,0,-.19,0,.42,.16,.26);
   for(let j=-2;j<=2;j++){
    const leaf=oval(g,healing?0x55ffcf:0x689448,j*.15,.22-Math.abs(j)*.055,0,.105,.32,.09);
    leaf.rotation.z=-j*.52;
    if(healing)leaf.material.emissive.setHex(0x168d75)
   }
   if(healing)ring(g,cream,0,.16,-.1,.48,.018);
   plants.push(g)
  }
  footer.innerHTML='<span>Find the glowing leaves</span>';
  return {down(e){
   const p=coords(e,-2);
   const i=plants.findIndex(g=>g.visible&&Math.hypot(g.position.x-p.x,g.position.y+.13-p.y)<.58);
   if(i<0)return;
   if(!targets.delete(i))return say('Look for the golden halo');
   plants[i].visible=false;burst(plants[i].position,0x71ffd1);note(660);points(1);
   if(!targets.size)finish('You brought the herbs home. What small act of care could you offer yourself today?')
  },tick(){
   status((3-targets.size)+' / 3  ·  '+Math.ceil(35-elapsed)+'s');
   targets.forEach(i=>plants[i].scale.setScalar(1+.06*Math.sin(clock*3+i)));
   if(elapsed>=35&&playing){
    playing=false;
    card('Mist on the trail','Take another look when you’re ready.','Try again',()=>restart(id));
    button('Return to island',close,panel.firstChild)
   }
  }}
 }
 function dhyana(){
  camera(0,2.5,5,0,1.1,-1);
  const petals=[],motes=[];
  for(let i=0;i<12;i++){
   const a=i*PI/6,g=group(stage,0,.14,-1);
   g.rotation.y=a;petals.push(oval(g,i%2?0xff93af:0xffd3c4,0,0,.54,.23,.1,.52))
  }
  for(let i=0;i<6;i++)motes.push(oval(stage,gold,0,0,-1,.045));
  footer.innerHTML='<span>Hold anywhere above</span>';
  let held=false,matched=0,cycle=0,steady=0;
  return {down(){held=true},up(){held=false},tick(dt){
   const t=elapsed%8,open=(1-Math.cos(t*PI/4))/2;
   H.g.visible=true;H.g.position.set(0,.21+.07*open,-1).add(origin);
   H.g.rotation.set(0,0,0);
   if(H.act)H.act.timeScale=0;
   petals.forEach(p=>p.rotation.x=-.65+.64*open);
   motes.forEach((m,i)=>m.position.set(Math.sin(clock+i)*1.12,1.4+.65*Math.cos(i+clock),-.45));
   if(!playing)return;
   if(held)matched+=t<4?dt:-dt;
   H.g.rotation.z=held===(t<4)?0:.09*Math.sin(clock*3);
   status(steady+' / 3  ·  '+(t<4?'Breathe in · Hold touch':'Breathe out · Release'));
   if(Math.floor(elapsed/8)>cycle){
    cycle++;if(matched>1.8){steady++;points(1);note(440)}else say('Follow the petals again',1.6);
    matched=0;
    if(steady===3)finish('Let your breath return to its own rhythm.')
   }
  }}
 }
 let burden='Doubt';
 if(practice)get('.sportScore').hidden=true;
 mode=id==='herbs'?herbs():id==='dhyana'?dhyana():['bells','rhythm'].includes(id)?bells():['smash','release'].includes(id)?smash():id==='bowling'?bowling():air?kite():sea||id==='chase'?runner():range();
 if(!footer.children.length)footer.innerHTML='<span>'+({kite:'Drag to fly',race:'Drag to steer',chase:'Drag to chase',bowling:'Drag to aim · Release to roll'}[id]||(['classic','moving'].includes(id)?'Drag to aim · Release to shoot':'Drag to aim · Release to throw'))+'</span>';
 const begin=()=>{panel.hidden=true;playing=true};
 card(spec[1],spec[5],id==='release'?'Doubt':'Start',begin);
 if(id==='release')for(const word of ['Fear','Anger'])button(word,()=>{burden=word;begin()},panel.firstChild);
 pad.onpointerdown=e=>{
  if(!playing||pointer!==null)return;
  pointer=e.pointerId;pad.setPointerCapture(pointer);mode.down?.(e)
 };
 pad.onpointermove=e=>{if(playing&&pointer===e.pointerId)mode.move?.(e)};
 pad.onpointerup=e=>{if(pointer!==e.pointerId)return;pointer=null;if(playing)mode.up?.(e)};
 pad.onpointercancel=()=>{pointer=null;if(id==='dhyana')mode.up()};
 return {close,cam,tick(dt){
  delta=dt;clock+=dt;
  const aspect=r.cam.aspect;
  if(aspect!==cam.aspect||!cam.userData.fit){
   cam.aspect=aspect;cam.fov=Math.max(45,Math.atan(.202/aspect)*360/PI);cam.updateProjectionMatrix();cam.userData.fit=true
  }
  if(playing)elapsed+=dt;
  if(!finished)mode.tick(dt);
  if(msgUntil&&clock>msgUntil){say('',0);msgUntil=0}
  for(let i=effects.length-1;i>=0;i--){
   const f=effects[i];f.m.position.addScaledVector(f.v,dt);f.v.y-=dt*7;f.m.rotation.z+=dt*6;
   if((f.life-=dt)<0){stage.remove(f.m);f.m.geometry.dispose();f.m.material.dispose();effects.splice(i,1)}
  }
 }}
}
window.IslandGames={sports,find,stations,nearby,open}
})();
