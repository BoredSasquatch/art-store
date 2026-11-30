/* Art Store data layer.
   Every change is applied on the phone at once, written to an outbox kept on the device, and sent to Supabase
   when there is a connection. Uses the same Supabase project and sign-in as Gear Cage.
   Gear Cage runs on the same web address, so every key this file stores starts with "as-". */
(function(){
"use strict";
const CFG=window.AS_CONFIG||{};
const TABLES=["art_items","art_locations","art_lists","profiles"];
const TAGGED={art_items:"ART-",art_locations:"LOC-"};
/* each category has its own prefix and counter (the database does the same in art_set_tag) */
const ITEM_PREFIX={costume:"CST",prop:"PRP",tool:"TOL",makeup:"MKP",set_piece:"SET",supplies:"SPL"};
const KIND_PREFIX={cupboard:"CPB",rack:"RCK",shelf:"SHF",area:"ARA",box:"BOX",bag:"BAG"};
const prefixFor=(table,row)=>{const p=table==="art_items"?ITEM_PREFIX[row&&row.type]:KIND_PREFIX[row&&row.kind];return p?p+"-":TAGGED[table];};
const LS={
  get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d;}catch(e){return d;}},
  set(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true;}catch(e){return false;}}
};
const uuid=()=>(crypto.randomUUID?crypto.randomUUID():
  "10000000-1000-4000-8000-100000000000".replace(/[018]/g,c=>(c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>c/4).toString(16)));
const nowISO=()=>new Date().toISOString();

const S={
  mode:(CFG.supabaseUrl&&CFG.supabaseAnonKey)?"live":"demo",
  art_items:new Map(),art_locations:new Map(),art_lists:new Map(),profiles:new Map(),
  events:[],me:null,session:null,online:navigator.onLine,syncing:false,lastSync:null,loaded:false,
  outbox:[],failed:[],error:""
};
let listeners=[];
const emit=()=>listeners.forEach(f=>{try{f();}catch(e){console.error(e);}});

/* ---------- cache on the device ---------- */
const uid=()=>S.me&&S.me.id||"anon";
const CACHE_KEY=()=>S.mode==="demo"?"as-demo-data":"as-cache-"+uid();
function saveCache(){
  const o={savedAt:nowISO(),me:S.me,events:S.events.slice(0,300)};
  TABLES.forEach(t=>o[t]=[...S[t].values()]);
  if(!LS.set(CACHE_KEY(),o))console.warn("Could not save the offline copy (storage full?)");
}
function loadCache(){
  const o=LS.get(CACHE_KEY(),null);if(!o)return false;
  TABLES.forEach(t=>{S[t]=new Map((o[t]||[]).map(r=>[r.id,r]));});
  S.events=o.events||[];if(o.me&&!S.me)S.me=o.me;S.lastSync=o.savedAt;return true;
}
const saveOutbox=()=>LS.set("as-outbox-"+uid(),S.outbox);
const loadOutbox=()=>{S.outbox=LS.get("as-outbox-"+uid(),[]);};
const saveFailed=()=>LS.set("as-failed",S.failed);

function nextTag(table,row){const pre=prefixFor(table,row);let n=0;
  S[table].forEach(r=>{const m=String(r.tag||"").match(/-(\d+)$/);if(r.tag&&r.tag.startsWith(pre)&&m)n=Math.max(n,Number(m[1]));});
  return pre+String(n+1).padStart(4,"0");}   // padStart never cuts: 10000 stays 10000

/* ---------- changes ---------- */
function applyOp(op){const m=S[op.table];if(!m)return;
  if(op.t==="in")m.set(op.row.id,Object.assign({},m.get(op.row.id)||{},op.row));
  else if(op.t==="pa"){const r=m.get(op.id);if(r)m.set(op.id,Object.assign({},r,op.patch));}
  else if(op.t==="pm")op.ids.forEach(id=>{const r=m.get(id);if(r)m.set(id,Object.assign({},r,op.patch));});
  else if(op.t==="del")m.delete(op.id);}
function queue(op){
  if(S.mode==="demo"){saveCache();emit();return;}
  S.outbox.push(op);
  S.storageFull=!saveOutbox();   // the phone ran out of room: changes only live in memory until they sync
  saveCache();emit();flush();
}
const Store={S,uuid,nowISO,ITEM_PREFIX,KIND_PREFIX,
  on(f){listeners.push(f);},
  emit,
  insert(table,row){
    row=Object.assign({},row);if(!row.id)row.id=uuid();
    if(table!=="art_lists"){row.created_at=row.created_at||nowISO();row.updated_at=nowISO();}
    if(TAGGED[table]&&!row.tag)row.tag=S.mode==="demo"?nextTag(table,row):null;   // live: the database hands out the number
    S[table].set(row.id,row);queue({t:"in",table,row:Object.assign({},row)});return row;},
  patch(table,id,patch){const cur=S[table].get(id);if(!cur)return;
    const p=Object.assign({},patch);if(table!=="art_lists")p.updated_at=nowISO();
    S[table].set(id,Object.assign({},cur,p));queue({t:"pa",table,id,patch:p});},
  /* one change to many rows (e.g. labels printed): saved once and sent in a few bulk requests; updated_at is left alone so Find's order doesn't change */
  patchMany(table,ids,patch){ids=(ids||[]).filter(id=>S[table].has(id));if(!ids.length)return;
    ids.forEach(id=>S[table].set(id,Object.assign({},S[table].get(id),patch)));
    for(let i=0;i<ids.length;i+=300)queue({t:"pm",table,ids:ids.slice(i,i+300),patch:Object.assign({},patch)});},
  remove(table,id){S[table].delete(id);queue({t:"del",table,id});},
  log(action,f){const row=Object.assign({id:uuid(),at:nowISO(),by:S.me&&S.me.id,action,note:""},f||{});
    S.events.unshift(row);queue({t:"ev",row});return row;},
  pending:()=>S.outbox.length,
  saveFailed,
  /* tests and demo: replace everything in memory without saving */
  loadDemo(data){
    S.art_items=new Map((data.items||[]).map(r=>[r.id,Object.assign({},r)]));
    S.art_locations=new Map((data.locations||[]).map(r=>[r.id,Object.assign({},r)]));
    S.art_lists=new Map((data.lists||[]).map(r=>{r=Object.assign({id:uuid()},r);return[r.id,r];}));
    S.events=[];S.outbox=[];S.failed=[];
    if(!S.me)S.me={id:"demo-me",name:"You",email:"",role:"admin"};
    S.profiles=new Map([[S.me.id,S.me]]);S.loaded=true;emit();}
};

/* ---------- sending changes to Supabase (live mode) ---------- */
let sb=null,flushing=null,retryTimer=null;
/* A dropped connection, an expired sign-in, a busy or broken server: keep the change and try again.
   Anything else means the server refused it, so it moves to the failed list. (Safari says "Load failed".) */
function isRetryable(err,status){
  if(!navigator.onLine)return true;
  const m=String(err&&err.message||err||"");
  return status===0||status===401||status===408||status===429||status>=500||/fetch|network|load failed|timeout|jwt/i.test(m);
}
function flush(){
  if(S.mode==="demo"||!sb||!S.outbox.length)return Promise.resolve();
  if(!navigator.onLine){S.online=false;emit();return Promise.resolve();}
  if(flushing)return flushing;
  flushing=(async()=>{S.syncing=true;emit();
    try{
      while(S.outbox.length){
        const op=S.outbox[0];let res;
        try{
          if(op.t==="in"){const row=Object.assign({},op.row);if(row.tag==null)delete row.tag;
            res=await sb.from(op.table).upsert(row).select(TAGGED[op.table]?"id,tag":"id");
            if(!res.error&&res.data&&res.data[0]&&TAGGED[op.table]){const cur=S[op.table].get(row.id);if(cur&&!cur.tag)S[op.table].set(row.id,Object.assign({},cur,{tag:res.data[0].tag}));}}
          else if(op.t==="pa")res=await sb.from(op.table).update(op.patch).eq("id",op.id);
          else if(op.t==="pm")res=await sb.from(op.table).update(op.patch).in("id",op.ids);
          else if(op.t==="del")res=await sb.from(op.table).delete().eq("id",op.id);
          else if(op.t==="ev")res=await sb.from("art_events").upsert(op.row,{onConflict:"id",ignoreDuplicates:true});
        }catch(e){res={error:{message:String(e&&e.message||e)},status:0};}
        if(res&&res.error){
          if(isRetryable(res.error,res.status)){if(res.status===401){try{await sb.auth.refreshSession();}catch(e){}}break;}
          S.failed.unshift({at:nowISO(),op,message:res.error.message});saveFailed();
        }
        S.outbox.shift();S.storageFull=!saveOutbox();
      }
    }finally{S.syncing=false;S.online=navigator.onLine;saveCache();emit();}
    if(S.outbox.length){clearTimeout(retryTimer);retryTimer=setTimeout(flush,15000);}
  })().finally(()=>{flushing=null;});
  return flushing;
}
/* Supabase sends at most 1,000 rows at a time, so read in pages */
async function fetchAll(table,build){const out=[],size=1000;
  for(let from=0;;from+=size){let q=sb.from(table).select("*");if(build)q=build(q);
    const {data,error}=await q.range(from,from+size-1);if(error)throw error;out.push(...data);if(data.length<size)break;}
  return out;}
async function refresh(){
  if(S.mode==="demo"||!sb||!S.session||!navigator.onLine)return;
  if(!S.me||!(S.me.role==="admin"||S.me.role==="crew"))return;
  await flush();
  try{
    const [it,lo,li,pr]=await Promise.all([fetchAll("art_items"),fetchAll("art_locations"),fetchAll("art_lists"),fetchAll("profiles")]);
    const ev=await sb.from("art_events").select("*").order("at",{ascending:false}).limit(300);
    S.art_items=new Map(it.map(r=>[r.id,r]));S.art_locations=new Map(lo.map(r=>[r.id,r]));
    S.art_lists=new Map(li.map(r=>[r.id,r]));S.profiles=new Map(pr.map(r=>[r.id,r]));
    if(ev&&!ev.error&&ev.data){const ids=new Set(ev.data.map(e=>e.id));S.events=S.events.filter(e=>!ids.has(e.id)&&S.outbox.some(o=>o.row&&o.row.id===e.id)).concat(ev.data);}
    S.outbox.forEach(applyOp);   // keep changes that haven't reached the server yet, including ones made while this was loading
    S.error="";S.lastSync=nowISO();saveCache();emit();
  }catch(e){
    S.error=isRetryable(e,e&&e.status)?"":/relation .* does not exist/i.test(e&&e.message||"")?"The Art Store tables aren't set up yet. Run supabase/schema.sql in Supabase (see SETUP.md).":"Couldn't load from the server: "+(e&&e.message||e);emit();
  }
}
/* Catalogue mode: fetch one place again, so the duplicate check sees what other phones just saved there */
async function refreshPlace(locId){
  if(S.mode==="demo"||!sb||!S.session||!navigator.onLine||!locId)return;
  try{const rows=await fetchAll("art_items",q=>q.eq("location_id",locId));
    rows.forEach(r=>S.art_items.set(r.id,r));S.outbox.forEach(applyOp);emit();}catch(e){}
}
Store.refreshPlace=refreshPlace;
Store.idle=()=>flushing||Promise.resolve();   // resolves once nothing is being sent
Store.refresh=refresh;Store.flush=flush;

/* ---------- photos (Supabase Storage bucket "art-photos"; demo keeps them on the device) ---------- */
const BUCKET="art-photos",PHOTO_MAX=4;
Store.photoUrl=function(ph,thumb){if(!ph)return"";
  if(ph.t)return thumb?ph.t:(ph.f||ph.t);
  return `${String(CFG.supabaseUrl).replace(/\/$/,"")}/storage/v1/object/public/${BUCKET}/${ph.p}${thumb?"-t":""}.jpg?v=${ph.v||0}`;};
const blobToDataURL=b=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(b);});
/* items keep photos under <item id>/..., places under places/<place id>/... */
Store.uploadPhoto=async function(table,item,full,thumb){const place=table==="art_locations";
  if(!item)return{ok:false,message:place?"place not found":"item not found"};
  const list=(item.photos||[]).slice();
  if(list.length>=PHOTO_MAX)return{ok:false,message:`${place?"A place":"An item"} can have up to ${PHOTO_MAX} photos`};
  const p=(place?"places/":"")+item.id+"/"+uuid();
  if(S.mode==="demo"&&!sb){const t=await blobToDataURL(thumb);const f=full.size<350000?await blobToDataURL(full):t;list.push({p,t,f,v:Date.now()});}
  else{
    const opt={contentType:"image/jpeg",upsert:true,cacheControl:"31536000"};
    for(const [suffix,blob] of [["",full],["-t",thumb]]){
      let error;try{({error}=await sb.storage.from(BUCKET).upload(p+suffix+".jpg",blob,opt));}catch(e){error={message:e.message||"network error"};}
      if(error)return{ok:false,message:/bucket not found/i.test(error.message)?"photo storage isn't set up yet (run supabase/schema.sql)":error.message};
    }
    list.push({p,v:Date.now()});
  }
  Store.patch(table,item.id,{photos:list});Store.log("photo",place?{location_id:item.id}:{item_id:item.id});return{ok:true};
};
Store.uploadItemPhoto=(item,full,thumb)=>Store.uploadPhoto("art_items",item,full,thumb);
Store.removePhoto=async function(table,item,idx){
  const list=(item&&item.photos||[]).slice();const ph=list[idx];if(!ph)return{ok:false,message:"photo not found"};
  if(sb&&!ph.t){const {error}=await sb.storage.from(BUCKET).remove([ph.p+".jpg",ph.p+"-t.jpg"]);if(error)return{ok:false,message:error.message};}
  list.splice(idx,1);Store.patch(table,item.id,{photos:list});return{ok:true};
};
Store.removeItemPhoto=(item,idx)=>Store.removePhoto("art_items",item,idx);
Store._setClient=c=>{sb=c;};   // tests only: stand in a fake Supabase client

/* ---------- sign-in (Microsoft only) ---------- */
Store.signInMicrosoft=function(){
  return sb.auth.signInWithOAuth({provider:"azure",options:{scopes:"email openid profile",redirectTo:location.origin+location.pathname}});
};
Store.signOut=async function(){
  if(S.outbox.length){window.ASUI&&ASUI.toast("Some changes haven't synced yet. Connect to the internet and wait for them to sync before signing out.","bad");return;}
  try{if(sb)await sb.auth.signOut();}catch(e){}
  S.session=null;S.me=null;LS.set("as-last-me",null);emit();
};

Store.boot=async function(){
  S.failed=LS.get("as-failed",[]);
  if(S.mode==="demo"){
    S.me={id:"demo-me",name:"You",email:"",role:"admin"};
    if(!loadCache()){window.AS_DEMO_SEED&&window.AS_DEMO_SEED(Store);}
    S.profiles.set(S.me.id,S.me);S.loaded=true;saveCache();emit();return;
  }
  if(!window.supabase){S.error="The app couldn't load its sign-in library. Check your connection and reload.";
    const last=LS.get("as-last-me",null);if(last){S.me=last;loadCache();loadOutbox();}S.loaded=true;emit();return;}
  // No custom storage key: the sign-in is shared with Gear Cage on the same web address.
  sb=window.supabase.createClient(CFG.supabaseUrl,CFG.supabaseAnonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:"pkce"}});
  const last=LS.get("as-last-me",null);
  if(last){S.me=last;loadCache();loadOutbox();S.loaded=true;emit();}
  let session=null;
  try{({data:{session}}=await sb.auth.getSession());}catch(e){}
  if(session)await onSession(session);
  else if(!navigator.onLine&&last){/* offline: keep working from the cache */}
  else{S.me=null;S.loaded=true;emit();}
  sb.auth.onAuthStateChange((ev,sess)=>{
    if(ev==="SIGNED_OUT"){S.session=null;S.me=null;LS.set("as-last-me",null);emit();return;}
    if(sess&&(!S.session||S.session.user.id!==sess.user.id))onSession(sess);else if(sess)S.session=sess;
  });
  window.addEventListener("online",()=>{S.online=true;emit();refresh();});
  window.addEventListener("offline",()=>{S.online=false;emit();});
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)refresh();});
  setInterval(()=>{if(!document.hidden)refresh();},60000);
};
async function onSession(session){
  S.session=session;const id=session.user.id;
  if(!S.me||S.me.id!==id){S.me={id,email:session.user.email,name:"",role:"pending"};loadCache();loadOutbox();}
  try{const {data}=await sb.from("profiles").select("*").eq("id",id).maybeSingle();if(data){S.me=data;LS.set("as-last-me",data);}}catch(e){}
  S.loaded=true;emit();refresh();
}
Store.recheck=async function(){if(S.session)await onSession(S.session);};

window.ASStore=Store;
})();
