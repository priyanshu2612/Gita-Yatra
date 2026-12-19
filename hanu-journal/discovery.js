// Discovery is stored with the owner's existing island save. 1 = found, 2 = done.
window.IslandBook=(()=>{
 const chapters=['Places','Friends','Games','Meditation'];
 /** @typedef {[string,string,string,string,number?,number?,number?]} Listing */
 /** @type {Listing[]} */
 const listings=[
 ['ridge','Sunset Ridge','Reach the western lookout','🌅',-104,-22,6],
 ['garden','Ram Naam Garden','Chant राम by the bells','🪔',39,34,6],
 ['sanctuary','Butterfly Sanctuary','Visit the wildflowers','🦋',42,5,5],
 ['spring','Sanjeevani Mountain','Reach the summit','⛰️',45,-23,7],
 ['meadow','Seva Meadow','Visit the Focus flowers','🌼',-29,41,5],
 ['journal','Journal pavilion','Walk to the writing desk','📖',10,2,3],
 ['seva','Seva Village','Walk to the courtyard well','🏘️',-51.35,25,9],
 ['temple','Ram Naam Mandir','Ring the temple bell','🔔',0,-43,7],
 ['falls','Waterfall','Step through the falling water','💧',72,12,6],
 ['breathe','Meditation cave','Finish four guided breaths','🕯️',72,8,2],
 ['bridge','Hanging bridge','Cross the ravine','🌉',-31,-38,9],
 ['setu','Ram Setu','Step onto the sacred stones','🪨',0,124,7],
 ['lotus','Lotus garden','Offer a lotus','🪷',-32,48,5],
 ['jetty','Boat jetty','Set sail','🛶',-91,-91,5],
 ['cottage','Hanu’s cottage','Hang a sticker','🏡',-68,22,5],
 ['library','Floating library','Read a verse','📜',-99,-99,5],
 ['stars','Stargazing hill','Watch the stars','🌌',48,86,5],
 ['bamboo','Bamboo grove','Walk among the bamboo','🎋',-31,-19,4],
 ['ghat','Prayer ghat','Float a diya','🪔',-32,68,5],
 ['shells','Seashell beach','Collect all five shells','🐚',-85,95,10],
 ['treasure','Hidden chests','Open a treasure chest','🎁'],
 ['daisy','Wildflower meadow','Replant a daisy','🌼'],
 ['swing','Forest swing','Sit on the swing','🍃',-36,-15,4],
 ['mango','Mango tree','Shake down some mangoes','🥭',-34,11,5],
 ['fish','Fish pond','Feed the fish','🐟',-57,-11,5],
 ['nandi','Nandi','Greet Nandi','🐂',-2,-42,6],
 ['ganesh','Ganeshji','Receive a blessing','🌺',1,-44,7],
 ['peacock','Peacock','Tap to see a dance','🦚',43,7,5],
 ['monkeys','Baby monkeys','Jump with the troupe','🐒',-44,-10,5],
 ['cow','Gauri','Pet Gauri after a 7-day streak','🐄']
 ];
 /** @type {Array<[string,string,string,string,number,number?,number?,number?]>} */
 const entries=listings.map(([id,name,goal,icon,x,z,r],i)=>[id,name,goal,icon,i<listings.findIndex(row=>row[0]==='swing')?0:1,x,z,r]);
 for(const [key,name,icon,x,z] of window.IslandGames.sports)
   entries.push([key,name,'Finish a round',icon,2,x,z,4]);
 // No proximity coordinates here. Only a recorded session unlocks a seat.
 function registerRetreats(sites){
  for(const [id,name] of sites){
   if(!entries.some(row=>row[0]===id))entries.push([id,name,'Meditate here to unlock','🪷',3])
  }
 }
 function meditationCounts(S){
  const counts=new Map();
  for(const {site} of S.opts.play.meditations||[])counts.set(site,(counts.get(site)||0)+1);
  return counts
 }
 // Only an unseen entry earns a banner. The book also knows about pre-existing saves.
 function record(S,id,value,credit){
  const d=S.opts.play.discovery,old=d.book?.[id]||0;
  if(old>=value)return false;
  if(!old&&!state(S)[id]){
   const entry=entries.find(row=>row[0]===id);
   if(entry)(S.unlocks??=[]).push({entry,credit})
  }
  d.book={...d.book,[id]:value};
  return true
 }
 function mark(S,id,value=2){
  if(record(S,id,value))S.opts.play.persistDiscovery(S.opts.play.discovery)
 }
 function meditation(S,id,credit){
  if(record(S,id,2,credit)){
   S.opts.play.persistDiscovery(S.opts.play.discovery)
  }else{
   const entry=entries.find(row=>row[0]===id);
   if(entry)(S.unlocks??=[]).push({entry,credit,repeat:true})
  }
 }
 function announce(S,t){
  const g=S.play,queue=S.unlocks;
  if(!queue?.length)return;
  // The canvas creates a stacking context below the home carousel.
  const layer=g.hud.parentElement.parentElement.querySelector('.unlockLayer');
  if(!layer)return;
  const blocked=S.observe||S.sport||g.phase||g.reading||S.discover.mode||S.discover.cross||g.hud.closest('.islandMap');
  if(g.banner&&(blocked||g.banner.parentElement!==layer)){
   g.banner.remove();g.banner=null
  }
  if(blocked)return;
  if(g.banner){
   const dt=Math.min(.1,t-g.bannerTime);g.bannerTime=t;
   if(document.activeElement!==g.banner&&!g.holding)g.remaining-=dt;
   if(g.remaining<=0){g.banner.remove();g.banner=null;queue.shift()}
   return
  }
  const {entry,credit,repeat}=queue[0],[,name,,icon]=entry;
  const title=repeat?'Meditation complete':'New discovery unlocked';
  const b=g.banner=document.createElement('button');
  b.className='unlockToast';b.type='button';
  b.setAttribute('aria-label',title+'. Open '+name+' in the discovery book');
  b.innerHTML='<i aria-hidden="true">'+icon+'</i><span><small>'+title+'</small><b>'+name+'</b></span><svg width="17" height="20" viewBox="0 0 17 20" aria-hidden="true"><path d="m5 4 6 6-6 6" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="3"/></svg>';
  if(credit){
   const line=document.createElement('small');line.textContent=credit+' added to Focus';
   b.querySelector('span').append(line)
  }
  g.remaining=5;g.bannerTime=t;g.holding=false;
  b.onpointerdown=()=>{g.holding=true};
  b.onpointerup=b.onpointercancel=b.onpointerleave=()=>{g.holding=false};
  b.onclick=()=>{
   if(g.banner!==b)return;
   open(S,entry);
   if(g.reading){b.remove();g.banner=null;queue.shift()}
  };
  layer.appendChild(b)
 }
 function state(S){
  const a=S.opts.play,d=a.discovery,out={...d.book};
  for(const [key,yes] of Object.entries({mango:a.mangoes,daisy:Object.keys(a.moves||{}).length,treasure:Object.keys(S.opts.found||{}).length,lotus:d.offerings,cottage:d.art,shells:(d.shells&31)===31}))
   if(yes)out[key]=2;
  if(d.shells&&!out.shells)out.shells=1;
  if(d.flowers&&!out.lotus)out.lotus=1;
  for(const key of Object.keys(d.records||{}))out[key]=2;
  for(const id of meditationCounts(S).keys())out[id]=2;
  return out
 }
 function open(S,selected){
  const g=S.play,H=S.G.hanu;
  if(S.sport||g.phase||S.discover.mode||g.reading)return;
  g.controller?.reset();H.walking=false;S.opts.play.quiet();
  const host=g.hud.parentElement,overlay=document.createElement('div');
  g.reading=overlay;overlay.className='fieldCover';
  const seen=state(S),found=entries.filter(([id])=>seen[id]).length,done=entries.filter(([id])=>seen[id]===2).length;
  overlay.innerHTML='<section role="dialog" aria-modal="true" aria-label="Island discoveries"><header><button aria-label="Close book">×</button><small>✦ &nbsp; HANU’S FIELD GUIDE</small><h2>Island discoveries</h2><div>'+found+' of '+entries.length+' found &nbsp; · &nbsp; '+done+' done</div><progress max="'+entries.length+'" value="'+found+'"></progress></header><nav>'+chapters.map(c=>'<button>'+c+'</button>').join('')+'</nav><p>Come close to unlock an entry. Complete its activity to earn a check.</p><div class="fieldList"></div></section>';
  host.appendChild(overlay);
  const closeButton=overlay.querySelector('header').querySelector('button');
  const tabs=[...overlay.querySelector('nav').querySelectorAll('button')],list=overlay.querySelector('.fieldList');
  const close=()=>{overlay.remove();g.reading=null;g.bookKey?.focus({preventScroll:true})};
  closeButton.onclick=close;
  overlay.onclick=e=>{if(e.target===overlay)close()};
  overlay.onkeydown=e=>{
   if(e.key==='Escape')close();
   if(e.key==='Tab'){
    const buttons=[...overlay.querySelectorAll('button')],i=buttons.findIndex(b=>b===document.activeElement);
    e.preventDefault();buttons[(i+(e.shiftKey?-1:1)+buttons.length)%buttons.length].focus()
   }
  };
  const counts=meditationCounts(S),intro=overlay.querySelector('p'),defaultHint=intro.textContent;
  const total=[...counts.values()].reduce((sum,n)=>sum+n,0);
  function page(n,target){
   intro.textContent=n===3?counts.size+' of '+entries.filter(row=>row[4]===3).length+' spots unlocked · '+total+' meditation'+(total===1?'':'s')+'. Each session grows a flower where you sat.':defaultHint;
   tabs.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===n)));
   list.innerHTML=entries.filter(row=>row[4]===n).map(([id,name,goal,icon])=>{
    const v=seen[id]||0;
    if(n===3&&v){
     const sessions=counts.get(id)||0;
     goal=sessions===1?'1 meditation · 1 flower':sessions+' meditations · '+sessions+' flowers'
    }
    if(id==='shells'&&v)goal+=' · '+(((S.opts.play.discovery.shells||0)&31).toString(2).split('1').length-1)+'/5';
    if(n===2&&v===2)goal='Best score · '+(Number(S.opts.play.discovery.records?.[id])||0);
    return '<article class="level'+v+'"'+(target===id?' aria-current="true" tabindex="-1"':'')+'><i aria-hidden="true">'+(v?icon:'🔒')+'</i><div><b>'+name+'</b><span>'+goal+'</span></div><strong>'+(n===3&&v?'✓ Unlocked':v===2?'✓ Done':v?'Found':'Locked')+'</strong></article>'
   }).join('');
   list.scrollTop=0
  }
  tabs.forEach((b,i)=>b.onclick=()=>page(i));page(selected?.[4]??0,selected?.[0]);
  const row=Array.from(list.querySelectorAll('article')).find(el=>el.hasAttribute('aria-current'));
  if(row)list.scrollTop+=row.getBoundingClientRect().top-list.getBoundingClientRect().top-(list.clientHeight-row.clientHeight)/2;
  (row||closeButton).focus({preventScroll:true})
 }
 function build(T,S,loader){
  const book=S.book=new T.Group();book.position.set(.94,S.island.height(.94,3.56)+1.55,3.56);
  book.userData.base=book.position.y;S.scene.add(book);
  loader().then(()=>new T.GLTFLoader().loadAsync('models/book.glb')).then(({scene})=>{
   if(S.dead)return;
   scene.traverse(m=>{if(m.isMesh){m.material.metalness=.05;m.material.roughness=.5;m.castShadow=true}});
   book.add(scene)
  }).catch(()=>{if(!S.dead)book.add(new T.Mesh(new T.BoxGeometry(1.4,1.7,.36),new T.MeshStandardMaterial({color:0x137264})))});
  const pos=new T.Vector3();let last=-10;
  S.bookFrame=(lens,t)=>{
   const g=S.play,p=S.G.hanu?.g.position;
   if(!p||!g.hud)return;
   if(g.bookKey?.parentElement!==g.hud){
    const b=g.bookKey=document.createElement('button');b.className='guideKey';b.textContent='Discover';b.setAttribute('aria-label','Open discovery book');b.onclick=()=>open(S);g.hud.appendChild(b)
   }
   const range=Math.hypot(book.position.x-p.x,book.position.z-p.z);
   book.visible=range<26&&range>.54&&!g.phase;
   book.position.y=book.userData.base+.086*Math.sin(1.8*t);
   book.rotation.set(-.12,Math.atan2(lens.position.x-book.position.x,lens.position.z-book.position.z),.075*Math.sin(t),'YXZ');
   pos.copy(book.position);pos.y-=.96;pos.project(lens);
   const key=g.bookKey;
   key.hidden=!book.visible||range>6||pos.z>1||pos.z< -1||Math.abs(pos.x)>.91||Math.abs(pos.y)>.6||!!S.observe;
   if(!key.hidden){key.style.left=(50+pos.x*50)+'%';key.style.top=(50-pos.y*50)+'%'}
   announce(S,t);
   if(S.observe||t-last<.35)return;
   last=t;
   const a=S.opts.play,d=a.discovery;
   let changed=false;
   const discover=(id,v=1)=>{if(record(S,id,v))changed=true};
   for(const [id,,,,,x,z,r] of entries){
    if(x==null||id==='monkeys'&&!g.troupe.length||id==='setu'&&!S.setu)continue;
    if(Math.hypot(p.x-x,p.z-z)<r)discover(id,['ridge','meadow','journal','sanctuary','bamboo'].includes(id)||(id==='seva'&&Math.hypot(p.x-x,p.z-z)<3)?2:1)
   }
   if(p.y>30&&Math.hypot(p.x-42,p.z+91)<3)discover('spring',2);
   if(S.near)discover('treasure');
   if(g.carry!=null||g.last?.startsWith("flower")&&g.last!=="flower-1")discover('daisy');
   const c=S.life.cow?.position;if(c&&Math.hypot(p.x-c.x,p.z-c.z)<4)discover('cow');
   if(changed)a.persistDiscovery(d)
  }
 }
 return {build,open,mark,state,entries,registerRetreats,meditation}
})();
