// One WebGL player for the lifetime of the tab. Its canvas can move between
// Home renders without restarting Unity or replacing the journal's save data.
window.YatraHome=(()=>{
 const canvas=document.createElement('canvas');
 canvas.id='unity-canvas';
 canvas.setAttribute('aria-hidden','true');
 canvas.style.pointerEvents='none';
 const url=ext=>new URL('unity/YatraWeb.'+ext+'?v=tide5',document.baseURI).href;
 const view=new Float32Array(29);
 let task,ready,fail,player,host,tick,last=0,invalid=false,progress=0,watch;
 const home={
  join(field){home.field=field;ready()},
  height(x,z){
   const a=home.field,u=Math.max(0,Math.min(640,x*2+320)),v=Math.max(0,Math.min(640,320-z*2));
   const i=Math.min(639,u|0),j=Math.min(639,v|0),k=i+641*j;
   // Match the diagonal of each Unity terrain triangle.
   const s=u-i,t=v-j;
   return s+t<=1?a[k]*(1-s-t)+a[k+1]*s+a[k+641]*t:
    a[k+642]*(s+t-1)+a[k+1]*(1-t)+a[k+641]*(1-s)
  },
  async start(el,fallback){
   host=el;home.fallback=fallback;
   el.prepend(canvas);
   if(invalid)throw Error('Unity unavailable');
   if(!task){
    const joined=new Promise((resolve,reject)=>{ready=resolve;fail=reject});
    const loader=new Promise((resolve,reject)=>{
     const script=document.createElement('script');
     script.src=url('loader.js');script.onload=resolve;script.onerror=()=>reject(Error('Unity loader unavailable'));
     document.head.append(script)
    });
    const boot=loader.then(()=>createUnityInstance(canvas,{
     dataUrl:url('data'),frameworkUrl:url('framework.js'),codeUrl:url('wasm'),
     streamingAssetsUrl:'unity/StreamingAssets',companyName:'Hanu Journal',productName:'Yatra',productVersion:'2',
     devicePixelRatio:Math.min(devicePixelRatio||1,1.5,Math.sqrt(860000/Math.max(1,el.clientWidth*el.clientHeight))),
     showBanner(message,type){if(type==='error')abort(Error(message));else console.warn(message)}
    },p=>{progress=p;update()})).then(instance=>{player=instance;if(invalid)instance.Quit()});
    const timeout=setTimeout(()=>fail(Error('Island took too long to start')),90000);
    task=Promise.all([boot,joined]).finally(()=>clearTimeout(timeout));
   }
   update();await task
  },
  run(fn){
   tick=fn;last=performance.now();
   clearInterval(watch);
   watch=setInterval(()=>{
    if(!host.isConnected||!tick){clearInterval(watch);return}
    if(document.hidden)last=performance.now();
    else if(performance.now()-last>15000)abort(Error('Unity render loop stopped'))
   },3000)
  },
  draw(){
   if(!tick||invalid)return;
   last=performance.now();
   home.submitted=false;
   try{tick(last)}catch(error){abort(error);return}
   if(!host.isConnected)tick=null;
   return home.submitted?view:null
  },
  camera(lens,actor,sky,arena){
   const m=lens.matrixWorld.elements;
   view.set([m[12],m[13],m[14],-m[8],-m[9],-m[10],m[4],m[5],m[6]]);
   view.set(lens.projectionMatrix.elements,9);
   view.set([actor.x,actor.y,actor.z,sky==='night'?1:sky==='morning'?-1:0],25);
   // The self-contained sports arenas have their own backdrop and water.
   home.submitted=!arena;
   canvas.style.visibility=arena?'hidden':'';
   if(host.classList.contains('finding')&&window.Tree3D._hanu()){
    const target=host;
    target.classList.remove('finding');
    requestAnimationFrame(()=>target.querySelector('.islandLoading')?.remove())
   }
  },
  detach(){tick=null;clearInterval(watch);canvas.remove()},
  release(){invalid=true;home.detach();player?.Quit();home.field=null;home.trunks=null}
 };
 function update(){
  const panel=host.querySelector('.islandLoading');
  if(!panel)return;
  panel.querySelector('progress').value=progress;
  panel.querySelector('strong').textContent=progress<.42?'Finding Hanumanji…':progress<.87?'Waking up the island…':'Getting things ready for you…'
 }
 function abort(error){
  if(invalid)return;
  console.warn(error);fail?.(error);invalid=true;
  if(tick)queueMicrotask(()=>home.fallback(error))
 }
 canvas.addEventListener('webglcontextlost',()=>abort(Error('Unity context lost')));
 document.addEventListener('visibilitychange',()=>{last=performance.now()});
 return home
})();
