/* Hanu Journal backend: Supabase auth + per-user data sync.
   The app keeps all state in one object S. This file loads S from Supabase
   after sign-in and pushes every change back (diffed, debounced).
   Collections sync row by row; every other top-level field of S goes to
   profiles.settings, onboarding answers to profiles.answers. */
(function(){
const URL_='https://onmzdnlkczgibrwqqdhw.supabase.co';
const KEY='sb_publishable_ckf9PRMHz0awD98xxOC5lA_YmlaYkBQ';
const BUCKET='journal-photos';
const COLS={
  entries:{t:'journal_entries',to:x=>({id:x.id,day:x.date,time:x.time||null,body:x.text||'',sticker:x.sticker||null,photo_path:x.photoPath||null}),
    from:r=>({id:r.id,date:r.day,time:r.time||'',text:r.body,sticker:r.sticker,photo:null,photoPath:r.photo_path})},
  grat:{t:'gratitudes',to:x=>({id:x.id,day:x.date,body:x.text||'',sticker:x.sticker||null}),
    from:r=>({id:r.id,date:r.day,text:r.body,sticker:r.sticker})},
  moods:{t:'mood_logs',to:x=>({id:x.id,day:x.date,time:x.time||null,value:x.v,why:x.why||'',tags:x.tags||[],sticker:x.sticker||null}),
    from:r=>({id:r.id,date:r.day,time:r.time||'',v:r.value,why:r.why||'',tags:r.tags||[],sticker:r.sticker||undefined})},
  focus:{t:'focus_sessions',to:x=>({id:x.id,day:x.date,mins:x.mins,done:!!x.done,sticker:x.sticker||null}),
    from:r=>({id:r.id,date:r.day,mins:r.mins,done:r.done,sticker:r.sticker||undefined})},
  urges:{t:'urge_logs',to:x=>({id:x.id,day:x.date,time:x.time||null,category:x.cat||'',technique:x.tech||'',passed:x.passed??null,note:x.note||''}),
    from:r=>({id:r.id,date:r.day,time:r.time||'',cat:r.category,tech:r.technique,passed:r.passed,note:r.note||''})}
};
const LOCAL=new Set(['v','authed','profile','onboarded','features',...Object.keys(COLS)]);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);

let sb=null,user=null,shadow=null,getS=null,timer=null,busy=false,again=false,fails=0,onStatus=()=>{};
let urgeOwner=null;
const HB={live:false,user:()=>user,canUseUrge:()=>!!user?.id&&urgeOwner===user.id};

HB.init=async()=>{
  if(!window.supabase)return false;
  try{
    sb=window.supabase.createClient(URL_,KEY,{auth:{persistSession:true,autoRefreshToken:true,storageKey:'hanu-auth'}});
    const ctl=new AbortController();const tm=setTimeout(()=>ctl.abort(),6000);
    const r=await fetch(URL_+'/auth/v1/health',{headers:{apikey:KEY},signal:ctl.signal});clearTimeout(tm);
    if(!r.ok)return false;
  }catch(_){return false}
  HB.live=true;
  const {data}=await sb.auth.getSession();user=data.session?.user||null;
  sb.auth.onAuthStateChange((_e,s)=>{user=s?.user||null});
  return true;
};

const nice=m=>/invalid login/i.test(m)?'Email or password is not right.':/rate|too many/i.test(m)?'Too many tries. Wait a minute and try again.':/fetch|network/i.test(m)?'No connection. Check your internet.':m;
HB.signUp=async(email,password)=>{
  let res;
  try{res=await fetch(URL_+'/functions/v1/signup',{method:'POST',headers:{'Content-Type':'application/json',apikey:KEY},body:JSON.stringify({email,password})})}
  catch(_){return{error:'No connection. Check your internet.'}}
  const j=await res.json().catch(()=>({}));
  if(!res.ok)return{error:j.error||'Could not create the account.'};
  return HB.signIn(email,password);
};
HB.signIn=async(email,password)=>{
  const {data,error}=await sb.auth.signInWithPassword({email:email.trim(),password});
  if(error)return{error:nice(error.message)};
  user=data.user;return{user};
};
HB.signOut=async()=>{await HB.flush();await sb.auth.signOut();user=null;urgeOwner=null;shadow=null};

async function all(t){
  const out=[];for(let i=0;;i+=1000){const {data,error}=await sb.from(t).select('*').order('created_at').range(i,i+999);if(error)throw error;out.push(...data);if(data.length<1000)return out}
}

/* Build S for the signed-in user. defaults(createdAt) supplies the app's
   fresh-account settings (start date of the Setu, this month's tree, ...). */
HB.load=async(defaults)=>{
  let {data:p,error}=await sb.from('profiles').select('*').eq('id',user.id).maybeSingle();
  if(error)throw error;
  if(!p){const r=await sb.from('profiles').insert({id:user.id}).select().single();if(r.error)throw r.error;p=r.data}
  urgeOwner=null;
  const owner=user.id;
  // per-user feature switches, set server-side only (table user_features, read-only to the user)
  const fx=await sb.from('user_features').select('feature');
  const features=fx.error?[]:(fx.data||[]).map(r=>r.feature);
  if(user?.id!==owner)throw new Error('Account changed');
  if(features.includes('urge'))urgeOwner=owner;
  const lists=await Promise.all(Object.entries(COLS).map(([k,c])=>k==='urges'&&!HB.canUseUrge()?[]:all(c.t)));
  const S={v:2,authed:true,onboarded:!!p.onboarded,...defaults(new Date(p.created_at)),...(p.settings||{})};
  if(p.answers&&Object.keys(p.answers).length)S.profile=p.answers;
  Object.keys(COLS).forEach((k,i)=>S[k]=lists[i].map(COLS[k].from));
  S.features=features;
  const paths=S.entries.filter(e=>e.photoPath).map(e=>e.photoPath);
  if(paths.length){const {data}=await sb.storage.from(BUCKET).createSignedUrls(paths,60*60*24*7);const m={};(data||[]).forEach(d=>{if(d.signedUrl)m[d.path]=d.signedUrl});S.entries.forEach(e=>{if(e.photoPath)e.photo=m[e.photoPath]||null})}
  shadow=snap(S);
  return S;
};

function settingsOf(S){const o={};for(const k in S)if(!LOCAL.has(k)&&S[k]!==undefined)o[k]=S[k];return o}
function snap(S){
  const s={profile:JSON.stringify({onboarded:!!S.onboarded,answers:S.profile||{},settings:settingsOf(S)})};
  for(const k in COLS){s[k]=new Map();(S[k]||[]).forEach(x=>{if(!x.id)x.id=k[0]+uid();s[k].set(x.id,JSON.stringify(COLS[k].to(x)))})}
  return s;
}

function toBlob(u){const [h,d]=u.split(',');const type=(h.match(/data:([^;]+)/)||[])[1]||'image/jpeg';const b=atob(d),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return new Blob([a],{type})}
async function upPhotos(S){
  for(const e of S.entries){
    if(e.photoPath||!e.photo||!String(e.photo).startsWith('data:'))continue;
    const blob=toBlob(e.photo); // no fetch(data:): the site's CSP blocks it
    const path=user.id+'/'+e.id+'.'+(blob.type.split('/')[1]||'jpg');
    const {error}=await sb.storage.from(BUCKET).upload(path,blob,{contentType:blob.type,upsert:true});
    if(error)throw error;e.photoPath=path;
  }
}

async function push(){
  const S=getS&&getS();if(!S||!user||!shadow||!S.authed)return;
  await upPhotos(S);
  const now=snap(S),jobs=[];
  if(now.profile!==shadow.profile){const v=JSON.parse(now.profile);jobs.push(sb.from('profiles').update({...v,updated_at:new Date().toISOString()}).eq('id',user.id))}
  for(const k in COLS){
    if(k==='urges'&&!HB.canUseUrge())continue;
    const ups=[],dels=[];
    now[k].forEach((v,id)=>{if(shadow[k].get(id)!==v)ups.push({...JSON.parse(v),user_id:user.id})});
    shadow[k].forEach((_,id)=>{if(!now[k].has(id))dels.push(id)});
    if(ups.length)jobs.push(sb.from(COLS[k].t).upsert(ups,{onConflict:'user_id,id'}));
    if(dels.length)jobs.push(sb.from(COLS[k].t).delete().in('id',dels));
  }
  if(!jobs.length)return;
  const rs=await Promise.all(jobs);const bad=rs.find(r=>r.error);if(bad)throw bad.error;
  shadow=now;
}
HB.flush=async()=>{
  clearTimeout(timer);
  if(busy){again=true;return}
  busy=true;
  try{await push();fails=0;onStatus('ok')}
  catch(e){fails++;console.warn('[hanu sync]',e);onStatus('error');clearTimeout(timer);timer=setTimeout(HB.flush,Math.min(30000,2000*2**fails))}
  finally{busy=false;if(again){again=false;HB.flush()}}
};
HB.attach=(fn,status)=>{getS=fn;if(status)onStatus=status};
HB.queue=()=>{if(!HB.live||!user||!shadow)return;clearTimeout(timer);timer=setTimeout(HB.flush,400)};
addEventListener('pagehide',()=>{if(HB.live)HB.flush()});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&HB.live)HB.flush()});
window.HB=HB;
})();
