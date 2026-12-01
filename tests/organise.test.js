/* Cataloguing before anything is organised, bulk labels with a printed marker, and photos of places. */
function oview(name,state,routeId){ASUI.UI.state=Object.assign({},state||{});ASUI.UI.routeId=routeId||null;const d=document.createElement("div");d.innerHTML=ASUI.VIEWS[name]();return d;}
async function tinyPhoto(){const b=await new Promise(r=>{const c=document.createElement("canvas");c.width=40;c.height=40;c.toBlob(r,"image/png");});return new File([b],"p.png",{type:"image/png"});}
function clickIn(d,sel){document.body.appendChild(d);try{d.querySelector(sel).click();}finally{d.remove();}}

/* ---------- no place yet ---------- */
test("catalogue place picker offers No place yet first",()=>{const d=oview("catalogue",{catLoc:""});const b=d.querySelector('[data-act="cat-place"]');
  ok(b&&b.dataset.id==="none"&&b.textContent.includes("No place yet"),b&&b.outerHTML);});
test("cataloguing with no place saves an item with no place",async()=>{ASUI.UI.state={catLoc:"none",catType:"prop",catName:"Tin can"};
  const r=await ASUI.catalogueSubmit();eq(r.item.location_id,null);eq(AS.locationLabel(AS.location(r.item.location_id)),"No place yet");eq(ASUI.UI.state.catLoc,"none");});
test("catalogue header says no place yet",()=>ok(oview("catalogue",{catLoc:"none"}).textContent.includes("Cataloguing with no place yet")));
test("duplicate check with no place compares unplaced items of the same type",()=>{
  ASStore.insert("art_items",{name:"Red saree",type:"costume",location_id:null,status:"in_store"});
  const d=oview("catalogue",{catLoc:"none",catName:"red saree",catType:"costume"});const x=d.querySelector(".dupe");
  ok(x,"no dupe box");eq(x.querySelectorAll(".dupe-item").length,1);});
test("Tidy lists items with no place yet",()=>{const n=ASStore.insert("art_items",{name:"Loose hat",type:"costume",location_id:null,status:"in_store"});
  eq(AS.tidy().noPlace.map(i=>i.id),[n.id]);const d=oview("tidy",{tidyTab:"noplace"});ok(d.textContent.includes("No place yet (1)"));ok(d.textContent.includes("Loose hat"));});

/* ---------- labels ---------- */
test("markPrinted stamps items and places that have a tag",()=>{const p=ASStore.insert("art_items",{name:"New",type:"prop",location_id:"l1"});ASStore.S.art_items.get(p.id).tag=null;
  AS.markPrinted([AS.item("i1"),AS.location("l1"),AS.item(p.id)]);ok(AS.item("i1").label_printed_at);ok(AS.location("l1").label_printed_at);ok(!AS.item(p.id).label_printed_at);});
test("label page shows printed or not printed and selects only unprinted",()=>{AS.markPrinted([AS.item("i1"),AS.location("l1")]);
  const d=oview("labels",{});ok(d.textContent.includes("not printed"));ok(d.textContent.includes("printed "+new Date().toLocaleDateString(undefined,{day:"numeric",month:"short"})),"no printed date");
  ASUI.labelSelection().clear();clickIn(d,'[data-act="label-unprinted"][data-kind="items"]');const s=ASUI.labelSelection();
  ok(!s.has("i1"),"printed item selected");ok(s.has("i2")&&s.has("i5"),"unprinted missing");ok(!s.has("i6"),"gone item selected");ASUI.labelSelection().clear();});
test("label page filters items by category and by date added",()=>{
  let d=oview("labels",{labelType:"prop"});const ids=[...d.querySelectorAll('[data-act="label-pick"]')].map(x=>x.dataset.id);
  ok(ids.includes("i4")&&!ids.includes("i1"),JSON.stringify(ids));
  const n=ASStore.insert("art_items",{name:"Fresh",type:"prop",location_id:"l1"});
  d=oview("labels",{labelAdded:"today"});const today=[...d.querySelectorAll('[data-act="label-pick"]')].map(x=>x.dataset.id).filter(id=>AS.item(id));
  eq(today,[n.id]);});
test("item and place pages have a Print label button",()=>{ok(oview("item",{},"i1").querySelector('[data-act="item-print"]'));ok(oview("place",{},"l1").querySelector('[data-act="place-print"]'));});

/* ---------- place photos ---------- */
test("a place can have photos, shown on its page, in the list and on its items",async()=>{
  const r=await ASPhotos.attachTo("art_locations","l1",await tinyPhoto());eq(r.ok,true);eq(AS.location("l1").photos.length,1);
  ok(oview("place",{},"l1").querySelector("img.place-photo"),"place page");
  ok(oview("places",{}).querySelector('a[href="#place-l1"] img'),"places list");
  ok(oview("item",{},"i1").querySelector("img.where-photo"),"item page");
  eq(ASStore.S.events[0].location_id,"l1");});
test("a place stops at 4 photos",async()=>{ASStore.patch("art_locations","l1",{photos:[{p:"a"},{p:"b"},{p:"c"},{p:"d"}]});
  const r=await ASPhotos.attachTo("art_locations","l1",await tinyPhoto());eq(r,{ok:false,message:"A place can have up to 4 photos"});});
test("place photos upload under places/ in storage",async()=>{const paths=[];
  ASStore._setClient(fakeClient(()=>({error:null}),{storage:{from:()=>({upload:async(p)=>{paths.push(p);return{error:null};}})}}));
  try{ASStore.S.mode="live";await ASStore.uploadPhoto("art_locations",AS.location("l2"),new Blob(["x"]),new Blob(["y"]));}
  finally{ASStore.S.mode="demo";ASStore._setClient(null);ASStore.S.outbox=[];}
  ok(paths.length===2&&paths.every(p=>p.startsWith("places/l2/")),JSON.stringify(paths));});
test("schema: printed marker and place photos",async()=>{const s=await (await fetch("../supabase/schema.sql?v="+Date.now())).text();
  ok(/art_items add column if not exists label_printed_at timestamptz/.test(s));ok(/art_locations add column if not exists label_printed_at timestamptz/.test(s));
  ok(/art_locations add column if not exists photos jsonb/.test(s));});

/* ---------- final review fixes ---------- */
test("F1: printing a batch sends one bulk update, not one per label",async()=>{
  const c=fakeClient(()=>({error:null,data:[]}));const ids=["i1","i2","i3","i4","i5"];
  await withLive(c,async S=>{AS.markPrinted(ids.map(AS.item));eq(S.outbox.length<=1,true,"outbox "+S.outbox.length);await ASStore.idle();});
  const ups=c.calls.filter(q=>q.method==="update");eq(ups.length,1);eq(ups[0].filters[0],["id",ids]);ok(ups[0].patch.label_printed_at);});
test("F4: marking printed doesn't reorder Find",()=>{const before=AS.item("i2").updated_at;AS.markPrinted([AS.item("i2")]);eq(AS.item("i2").updated_at,before);});
test("F2: select all not printed respects the date filter for places",()=>{const n=ASStore.insert("art_locations",{room:"R",name:"New rack",kind:"rack"});
  const d=oview("labels",{labelAdded:"today"});ASUI.labelSelection().clear();clickIn(d,'[data-act="label-unprinted"][data-kind="places"]');
  const s=ASUI.labelSelection();ok(s.has(n.id));ok(!s.has("l1"),"old place ticked");s.clear();});
test("F3: ticks hidden by the filters aren't printed",()=>{const s=ASUI.labelSelection();s.clear();s.add("l1");
  const d=oview("labels",{labelType:"prop"});ok(d.querySelector('[data-act="label-print"]').textContent.includes("Tick what to print"),d.querySelector('[data-act="label-print"]').textContent);s.clear();});
test("F7: an item's Print label uses a sticker size, never the big sign",()=>{const sel=document.createElement("select");sel.id="label-layout";sel.innerHTML='<option value="shelf">s</option>';document.body.appendChild(sel);
  sel.value="shelf";sel.dispatchEvent(new Event("change",{bubbles:true}));sel.remove();const was=window.print;window.print=()=>{};
  try{clickIn(oview("item",{},"i1"),'[data-act="item-print"]');ok(!/width:190mm/.test(document.getElementById("print-area").innerHTML),"printed as a sign");}
  finally{window.print=was;document.getElementById("print-area").innerHTML="";}});
test("F6: No place yet on an item page opens Tidy's No place yet list",()=>{const n=ASStore.insert("art_items",{name:"Loose",type:"prop",location_id:null,status:"in_store"});
  ok(oview("item",{},n.id).querySelector('.where-big[data-act="open-noplace"]'));});
test("F5: a photo on a box shows as Photo added in its history",async()=>{const b=ASStore.insert("art_locations",{room:"Store Room 2",name:"Kit",kind:"box",parent_id:"l1",status:"in_store",packed:[]});
  await ASPhotos.attachTo("art_locations",b.id,await tinyPhoto());ok(oview("place",{},b.id).querySelector(".history").textContent.includes("Photo added"));});
test("F8: sw version bumped for the update",()=>eq(self.AS_SW.VERSION,"as-v3"));
