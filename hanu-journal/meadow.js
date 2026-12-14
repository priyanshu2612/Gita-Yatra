/* Hanu Journal: painted 2.5D meadow around the month's journal tree.
   Layers of painted art move at different depths as you drag (or tilt the phone), so it feels 3D.
   Meadow.mount(el, {key,count,days:[{k,d,n}],month,hanu,noteSrc,onDay,img}) */
(function(){
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
function rng(seed){let s=seed>>>0||1;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296}}

/* where notes can hang on each tree painting, as % of the image box: [x0,y0,x1,y1] */
const TREES={1:{img:'mw_tree_1',hang:[18,14,82,44]},2:{img:'mw_tree_2',hang:[16,14,84,44]},3:{img:'mw_tree_3',hang:[12,16,88,50]}};
let M=null; // live state

function stage(c){return c<4?1:c<12?2:3}

function build(el,o){
  const I=o.img,h=clamp(o.count/20,0,1),st=stage(o.count),r=rng(17);
  const root=document.createElement('div');root.className='mw';
  const L=(cls,depth)=>{const d=document.createElement('div');d.className='mwl '+cls;d.dataset.depth=depth;root.appendChild(d);return d};
  // 1 sky + valley painting, thirsty version fades in when there are few notes
  const bg=L('bg',.22);
  bg.innerHTML=`<img src="${I('mw_bg_lush')}" alt=""><img class="dry" src="${I('mw_bg_dry')}" alt="" style="opacity:${(1-clamp((o.count-2)/8,0,1)).toFixed(2)}">`;
  // 2 sky birds passing by
  const sky=L('sky',.35);
  // 3 the tree with its notes
  const tl=L('treel',.62);
  const T=TREES[st];
  const tw=document.createElement('div');tw.className='mwtree';tw.innerHTML=`<img class="ti" src="${I(T.img)}" alt="This month's tree">`;tl.appendChild(tw);
  const [x0,y0,x1,y1]=T.hang;
  o.days.forEach((d,i)=>{const a=i*2.399,rr=Math.sqrt((i+.5)/Math.max(o.days.length,6));
    const x=50+Math.cos(a)*rr*(x1-x0)/2,y=(y0+y1)/2+Math.sin(a)*rr*(y1-y0)/2;
    const b=document.createElement('button');b.className='mwn';b.dataset.k=d.k;b.style.left=x+'%';b.style.top=y+'%';b.style.animationDelay=(-(i*.53)%3)+'s';
    b.setAttribute('aria-label','Notes from day '+d.d);
    b.innerHTML=`<i></i>${Array.from({length:Math.min(d.n,3)},(_,j)=>`<img src="${o.noteSrc}" style="transform:translate(${j*4}px,${j*4}px) rotate(${(j-(Math.min(d.n,3)-1)/2)*16}deg)" alt="">`).join('')}<b>${d.d}</b>`;
    tw.appendChild(b)});
  // nest on the tree
  const nest=document.createElement('div');nest.className='mwnest';nest.style.left=(x1-6)+'%';nest.style.top=(y0+8)+'%';tw.appendChild(nest);
  // 4 meadow props: boulders, flower clumps (more with more notes)
  const mid=L('mid',.85);
  const nfl=Math.round(lerp(0,16,h*h))+(o.count>=4?2:0);
  const spots=[];for(let i=0;i<16;i++)spots.push([6+r()*88,64+r()*24]);
  for(let i=0;i<nfl;i++){const [x,y]=spots[i%spots.length];const k=1+(i%2);const im=document.createElement('img');im.className='mwfl sway';im.src=I('mw_fl_'+k);
    im.style.cssText=`left:${x}%;top:${y}%;width:${(4+r()*2.5)*(y/75)}%;animation-delay:${-r()*3}s;z-index:${Math.round(y)}`;mid.appendChild(im)}
  for(let i=0;i<3;i++){const im=document.createElement('img');im.className='mwrock';im.src=I('mw_rock_'+(1+i));const x=[12,80,60][i],y=[78,74,90][i];
    im.style.cssText=`left:${x}%;top:${y}%;width:${[16,13,10][i]}%;z-index:${y}`;mid.appendChild(im)}
  if(h<.2)mid.querySelectorAll('.mwrock').forEach(e=>e.style.filter='saturate(.4) sepia(.35)');
  // Hanu beside the tree
  if(o.hanu){const hu=document.createElement('img');hu.className='mwhanu';hu.src=o.hanu;hu.alt='Hanu';mid.appendChild(hu)}
  // 5 foreground clumps (closest, move most)
  const fr=L('front',1.15);
  if(h>.15){[[6,100,9],[92,99,10]].forEach(([x,y,w],i)=>{const im=document.createElement('img');im.className='mwfl sway';im.src=I('mw_fl_'+(i?2:1));im.style.cssText=`left:${x}%;top:${y}%;width:${w}%;animation-delay:${-i*1.3}s`;fr.appendChild(im)})}
  // falling leaves (thirsty) or drifting petals/butterflies (happy)
  const fx=L('fx',.7);
  const nl=st===1?7:st===3?9:3;
  for(let i=0;i<nl;i++){const p=document.createElement('i');p.className=st===1?'leaf':'petal';p.style.left=(30+r()*40)+'%';p.style.animationDelay=(-r()*8)+'s';p.style.animationDuration=(6+r()*4)+'s';fx.appendChild(p)}
  const nb=st===3?Math.round(lerp(2,6,h)):st===2?1:0;
  for(let i=0;i<nb;i++){const b=document.createElement('i');b.className='bfly';b.style.left=(10+r()*80)+'%';b.style.top=(55+r()*25)+'%';b.style.animationDelay=(-r()*10)+'s';b.style.setProperty('--c',['#F7E04A','#F49AC1','#8EC5FF','#fff'][i%4]);fx.appendChild(b)}
  el.insertBefore(root,el.firstChild);
  return {root,layers:[...root.querySelectorAll('.mwl')],tw,nest,sky,st,h,o,birds:[],timers:[]};
}

/* birds: they always come; on a thirsty tree they land and leave, on a happy one they stay */
function birds(S,I){
  const n=S.st===1?1:S.st===2?2:4,stay=S.st===1?0:S.st===2?1:4;
  for(let i=0;i<n;i++){
    const b=document.createElement('img');b.className='mwbird';b.src=I('mw_bird_fly');b.alt='';b.style.opacity=0;S.tw.appendChild(b);
    const nx=parseFloat(S.nest.style.left),ny=parseFloat(S.nest.style.top);
    const perch=i===0?[nx+2,ny-6]:[30+i*14,16+(i%2)*6];
    const visit=()=>{if(!b.isConnected)return;const from=Math.random()<.5?-30:130;
      b.src=I('mw_bird_fly');b.style.transform=`scaleX(${from<0?1:-1})`;
      const an=b.animate([{left:from+'%',top:(perch[1]-30)+'%',opacity:1},{left:perch[0]+'%',top:perch[1]+'%',opacity:1}],{duration:2600,easing:'cubic-bezier(.3,.6,.4,1)',fill:'forwards'});
      an.onfinish=()=>{b.src=I('mw_bird_sit');
        if(i<stay){b.classList.add('hop');return}
        S.timers.push(setTimeout(()=>{if(!b.isConnected)return;b.src=I('mw_bird_fly');b.classList.remove('hop');
          const to=Math.random()<.5?-40:140;b.style.transform=`scaleX(${to<0?-1:1})`;
          const a2=b.animate([{left:perch[0]+'%',top:perch[1]+'%',opacity:1},{left:to+'%',top:(perch[1]-40)+'%',opacity:1}],{duration:2600,easing:'cubic-bezier(.5,0,.8,.6)',fill:'forwards'});
          a2.onfinish=()=>S.timers.push(setTimeout(visit,2500+Math.random()*3000))},2600+Math.random()*1500))};
    };
    S.timers.push(setTimeout(visit,600+i*1400));
  }
}

/* drag / tilt / pinch moves the layers */
function input(el){
  const P={x:0,y:0,tx:0,ty:0,z:1,tz:1,ptr:new Map(),moved:0,pinch:0,tilt:null};
  el.addEventListener('pointerdown',e=>{el.setPointerCapture(e.pointerId);P.ptr.set(e.pointerId,{x:e.clientX,y:e.clientY});P.moved=0;
    if(P.ptr.size===2){const [a,b]=[...P.ptr.values()];P.pinch=Math.hypot(a.x-b.x,a.y-b.y)}
    if(window.DeviceOrientationEvent&&DeviceOrientationEvent.requestPermission&&!P.asked){P.asked=1;DeviceOrientationEvent.requestPermission().catch(()=>{})}});
  el.addEventListener('pointermove',e=>{const p=P.ptr.get(e.pointerId);if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;P.moved+=Math.abs(dx)+Math.abs(dy);
    if(P.ptr.size===1){P.tx=clamp(P.tx+dx/el.clientWidth*2,-1,1);P.ty=clamp(P.ty+dy/el.clientHeight*2,-1,1)}
    else if(P.ptr.size===2){const [a,b]=[...P.ptr.values()];const d=Math.hypot(a.x-b.x,a.y-b.y);if(P.pinch)P.tz=clamp(P.tz*d/P.pinch,1,1.6);P.pinch=d}});
  const up=e=>{P.ptr.delete(e.pointerId);if(P.ptr.size<2)P.pinch=0};
  el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);
  el.addEventListener('wheel',e=>{e.preventDefault();P.tz=clamp(P.tz*Math.exp(-e.deltaY*.0015),1,1.6)},{passive:false});
  el.addEventListener('click',e=>{if(P.moved>8){e.stopPropagation();e.preventDefault()}},true);
  return P;
}
addEventListener('deviceorientation',e=>{if(!M||e.gamma==null)return;M.P.tilt=[clamp(e.gamma/25,-1,1),clamp((e.beta-45)/30,-1,1)]});

function frame(){
  if(!M)return;if(!M.el.isConnected){M.raf=0;return}
  M.raf=requestAnimationFrame(frame);
  // while a sheet or pop-up is open, hide the scene so iOS can't route taps to it
  const open=!!document.querySelector('#layer>:not(.toast),#gold,#game,#fconf'); // hide under any sheet or pop-up (toasts excepted) so iOS taps reach it
  M.S.root.style.visibility=open?'hidden':'';if(open)return;
  const P=M.P;let tx=P.tx,ty=P.ty;
  if(P.tilt&&P.ptr.size===0){tx=clamp(tx+P.tilt[0]*.6,-1,1);ty=clamp(ty+P.tilt[1]*.4,-1,1)}
  if(P.ptr.size===0&&!P.tilt){P.idle=(P.idle||0)+1;if(P.idle>200)P.tx=Math.sin(P.idle/260)*.5}else P.idle=0;
  P.x+=(tx-P.x)*.08;P.y+=(ty-P.y)*.08;P.z+=(P.tz-P.z)*.12;
  const W=M.el.clientWidth,H=M.el.clientHeight;
  M.S.layers.forEach(l=>{const d=+l.dataset.depth;l.style.transform=`translate(${(P.x*d*W*.22).toFixed(1)}px,${(P.y*d*H*.04).toFixed(1)}px) scale(${(1+(P.z-1)*d).toFixed(3)})`});
}

window.Meadow={
  mount(el,o){
    if(M&&M.key===o.key&&M.S.root.isConnected===false){/* re-render of same month: rebuild DOM but keep camera */}
    const keepP=M&&M.key===o.key?M.P:null;
    if(M)M.S.timers.forEach(clearTimeout);
    const S=build(el,o);birds(S,o.img);
    const P=input(el);if(keepP)Object.assign(P,{x:keepP.x,y:keepP.y,tx:keepP.tx,ty:keepP.ty,z:keepP.z,tz:keepP.tz,tilt:keepP.tilt});
    S.tw.addEventListener('click',e=>{const b=e.target.closest('.mwn');if(b){e.stopPropagation();b.animate([{transform:'scale(1.3)'},{transform:'scale(1)'}],{duration:220});o.onDay&&o.onDay(b.dataset.k)}});
    M={el,S,P,key:o.key,raf:M&&M.raf};
    if(!M.raf)M.raf=requestAnimationFrame(frame);
    return true;
  }
};
})();
