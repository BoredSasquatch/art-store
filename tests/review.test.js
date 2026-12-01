/* Fixes from the final review. Each of these failed before its fix. */
const ok0=()=>({data:[],error:null});
test("C1: an iPhone 'Load failed' keeps the change waiting, not failed",()=>withLive(fakeClient(q=>q.method==="upsert"?{data:null,error:{message:"TypeError: Load failed"},status:0}:ok0()),async S=>{
  ASStore.insert("art_items",{name:"Fan",type:"prop",location_id:"l1"});await ASStore.flush();eq(S.outbox.length,1);eq(S.failed.length,0);}));
test("C1: an expired session keeps the change and refreshes sign-in",()=>{const c=fakeClient(q=>q.method==="upsert"?{data:null,error:{message:"JWT expired"},status:401}:ok0());
  return withLive(c,async S=>{ASStore.insert("art_items",{name:"Fan",type:"prop",location_id:"l1"});await ASStore.flush();eq(S.outbox.length,1);ok(c.calls.some(x=>x.method==="refreshSession"));});});
test("C1: a refused change still moves to failed",()=>withLive(fakeClient(q=>q.method==="upsert"?{data:null,error:{message:"violates foreign key constraint"},status:409}:ok0()),async S=>{
  ASStore.insert("art_items",{name:"Fan",type:"prop",location_id:"l1"});await ASStore.flush();eq(S.outbox.length,0);eq(S.failed.length,1);}));
test("I2: a refresh already running doesn't wipe a change made meanwhile",()=>{let release;const gate=new Promise(r=>release=r);
  const c=fakeClient(q=>q.method==="select"?gate.then(()=>({data:[],error:null})):q.method==="upsert"?{data:null,error:{message:"Load failed"},status:0}:ok0());
  return withLive(c,async S=>{const p=ASStore.refresh();await new Promise(r=>setTimeout(r,10));const it=ASStore.insert("art_items",{name:"New saree",type:"costume",location_id:"l1"});
    release();await p;ok(S.art_items.get(it.id),"the new item vanished");});});
test("I3: refresh pages past 1,000 rows",()=>{const row=n=>({id:"x"+n,name:"Item "+n,type:"prop",location_id:"l1",status:"in_store",tag:"ART-"+n});
  const c=fakeClient(q=>{if(q.method!=="select")return ok0();if(q.table!=="art_items")return{data:[],error:null};const [a]=q.range||[0];
    return{data:a===0?Array.from({length:1000},(_,n)=>row(n)):a===1000?Array.from({length:5},(_,n)=>row(1000+n)):[],error:null};});
  return withLive(c,async S=>{await ASStore.refresh();eq(S.art_items.size,1005);});});
test("I4: Check again re-reads my approval",()=>{const was=ASStore.recheck;let called=false;ASStore.recheck=async()=>{called=true;};
  const b=document.createElement("button");b.dataset.act="recheck";document.body.appendChild(b);try{b.click();ok(called,"recheck not called");}finally{b.remove();ASStore.recheck=was;}});
test("I5: plurals with -es and -ies find the singular",()=>{ASStore.insert("art_items",{name:"Red dress",type:"costume",location_id:"l1",status:"in_store"});
  ASStore.insert("art_items",{name:"Hair accessory",type:"costume",location_id:"l1",status:"in_store"});ASStore.insert("art_items",{name:"Shoe box",type:"prop",location_id:"l1",status:"in_store"});
  eq(AS.search({q:"dresses"}).map(i=>i.name),["Red dress"]);eq(AS.search({q:"accessories"}).map(i=>i.name),["Hair accessory"]);
  eq(AS.search({q:"boxes"}).map(i=>i.name),["Shoe box"]);eq(AS.search({q:"glass"}).map(i=>i.name),["Old wine glasses"]);eq(AS.search({q:"glasses"}).map(i=>i.name),["Old wine glasses"]);});
test("I6: the duplicate check sees what another phone just saved at this place",()=>{
  const other={id:"o1",tag:"ART-0099",name:"Red silk saree",type:"costume",location_id:"l1",status:"in_store",colours:[],periods:[],tags:[],photos:[]};
  const c=fakeClient(q=>q.method==="select"&&q.table==="art_items"?{data:[other],error:null}:ok0());
  return withLive(c,async S=>{ASStore.remove("art_items","i1");S.outbox=[];await ASStore.refreshPlace("l1");
    ok(AS.possibleDuplicates({name:"red silk saree",type:"costume",location_id:"l1"}).some(i=>i.id==="o1"));});});
test("I6: catalogue checks the place again after each save",async()=>{const was=ASStore.refreshPlace;let got=null;ASStore.refreshPlace=async id=>{got=id;};
  try{ASUI.UI.state={catLoc:"l1",catType:"prop",catName:"Lamp shade"};await ASUI.catalogueSubmit();eq(got,"l1");}finally{ASStore.refreshPlace=was;}});
test("I7: Save & next reopens the camera on phones",async()=>{const wasPick=ASPhotos.pick,wasRe=ASUI.catReopenCamera;const f=new File(["x"],"n.jpg",{type:"image/jpeg"});let countAtPick=-1;
  ASPhotos.pick=()=>{countAtPick=AS.items().length;return Promise.resolve(f);};ASUI.catReopenCamera=()=>true;
  const b=document.createElement("button");b.dataset.act="cat-save";document.body.appendChild(b);
  try{ASUI.UI.state={catLoc:"l1",catType:"prop",catName:"Teapot"};const n=AS.items().length;b.click();await new Promise(r=>setTimeout(r,50));
    eq(countAtPick,n,"camera must open in the tap, before saving");eq(ASUI.UI.state.catFile,f);ok(AS.items().some(i=>i.name==="Teapot"));}
  finally{b.remove();ASPhotos.pick=wasPick;ASUI.catReopenCamera=wasRe;delete ASUI.UI.state.catFile;}});
test("I8: photos from Supabase are cached even as opaque responses",()=>{ok(AS_SW.cacheablePhoto({ok:true,type:"cors"}));ok(AS_SW.cacheablePhoto({ok:false,type:"opaque",status:0}));ok(!AS_SW.cacheablePhoto({ok:false,type:"cors",status:404}));});
test("I9: a full phone storage is reported",()=>{const was=Storage.prototype.setItem;
  return withLive(fakeClient(q=>q.method==="upsert"?{data:null,error:{message:"Load failed"},status:0}:ok0()),async S=>{
    Storage.prototype.setItem=function(){throw new Error("QuotaExceededError");};
    try{ASStore.insert("art_items",{name:"Fan",type:"prop",location_id:"l1"});}finally{Storage.prototype.setItem=was;}
    eq(S.storageFull,true);ok(ASUI.bannersHTML().includes("storage is full"));});});
test("M1→I: retried events don't trip the no-update rule",()=>{const c=fakeClient(ok0);return withLive(c,async S=>{ASStore.log("moved",{item_id:"i1"});await ASStore.flush();
  const ev=c.calls.find(x=>x.table==="art_events");ok(ev&&ev.opts&&ev.opts.ignoreDuplicates===true,JSON.stringify(ev&&ev.opts));});});
test("M8→I: text boxes are 16px so iPhones don't zoom",()=>{const i=document.createElement("input");i.className="input";document.body.appendChild(i);
  try{ok(parseFloat(getComputedStyle(i).fontSize)>=16,getComputedStyle(i).fontSize);}finally{i.remove();}
  const s=document.createElement("select");s.className="input";const w=document.createElement("div");w.className="filters";w.appendChild(s);document.body.appendChild(w);
  try{ok(parseFloat(getComputedStyle(s).fontSize)>=16,"filters "+getComputedStyle(s).fontSize);}finally{w.remove();}});
