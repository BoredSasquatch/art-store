/* Category tags, make-up and supplies, and boxes and bags that move and go out on shoots. */
const box=(o)=>ASStore.insert("art_locations",Object.assign({room:"",name:"Wedding kit",kind:"box",use:"kit",parent_id:"l1",status:"in_store",packed:[]},o||{}));
const put=(name,locId,o)=>ASStore.insert("art_items",Object.assign({name,type:"costume",location_id:locId,status:"in_store",colours:[],periods:[],tags:[],photos:[]},o||{}));

/* ---------- tags ---------- */
test("tags: demo items get their category's prefix and own counter",()=>{
  eq(put("Hat","l1").tag,"CST-0001");eq(put("Lamp","l1",{type:"prop"}).tag,"PRP-0001");eq(put("Coat","l1").tag,"CST-0002");
  eq(put("Lipstick","l1",{type:"makeup"}).tag,"MKP-0001");eq(put("Hangers","l1",{type:"supplies"}).tag,"SPL-0001");});
test("tags: demo places get their kind's prefix",()=>{eq(box().tag,"BOX-0001");
  eq(ASStore.insert("art_locations",{room:"R",name:"Cupboard 1",kind:"cupboard"}).tag,"CPB-0001");
  eq(ASStore.insert("art_locations",{room:"R",name:"Bag 1",kind:"bag"}).tag,"BAG-0001");});
test("tags: numbers grow past 9999",()=>{ASStore.patch("art_items","i1",{tag:"CST-9999"});eq(put("Hat","l1").tag,"CST-10000");});
test("parseCode: every new prefix, with or without a dash",()=>{
  eq(AS.parseCode("AS:PRP-0042"),{kind:"item",tag:"PRP-0042"});eq(AS.parseCode("mkp0003"),{kind:"item",tag:"MKP-0003"});
  eq(AS.parseCode("AS:BOX-0012"),{kind:"location",tag:"BOX-0012"});eq(AS.parseCode("rck-10001"),{kind:"location",tag:"RCK-10001"});
  eq(AS.parseCode("SPL-0001").kind,"item");eq(AS.parseCode("SET-0001").kind,"item");});
test("parseCode: Gear Cage prefixes stay Gear Cage, old tags still work",()=>{
  eq(AS.parseCode("SUP-0001").kind,"gear");eq(AS.parseCode("CSE0004").kind,"gear");eq(AS.parseCode("GC:PRP-0001").kind,"gear");
  eq(AS.parseCode("ART-0003").kind,"item");eq(AS.parseCode("LOC-0001").kind,"location");});
test("types and kinds",()=>{eq(AS.TYPES.map(t=>t[0]),["costume","prop","tool","makeup","set_piece","supplies"]);
  eq(AS.KINDS,["cupboard","rack","shelf","area","box","bag"]);ok(AS.isMovable({kind:"bag"}));ok(!AS.isMovable({kind:"rack"}));});
test("schema: new types, kinds, prefixes and no-truncate padding",async()=>{const s=await (await fetch("../supabase/schema.sql?v="+Date.now())).text();
  ok(/'makeup'/.test(s)&&/'supplies'/.test(s),"types");ok(/'cupboard','rack','shelf','area','box','bag'/.test(s),"kinds");
  ["CST","PRP","TOL","MKP","SET","SPL","CPB","RCK","SHF","ARA","BOX","BAG"].forEach(p=>ok(s.includes("'"+p+"'"),p));
  ok(/kind = 'box' where kind = 'bin'/.test(s),"bin to box");ok(/greatest\(4/.test(s)||/length\(n::text\)/.test(s),"pad without truncating");
  ok(/packed jsonb/.test(s)&&/parent_id uuid/.test(s),"box columns");});

/* ---------- boxes ---------- */
test("a box's label and room come from what it sits in",()=>{const b=box();eq(AS.locationLabel(b),"Store Room 2 › Rack B › Wedding kit");eq(AS.roomOf(b),"Store Room 2");
  put("Kandyan jacket",b.id);eq(AS.search({room:"Store Room 2",q:"kandyan"}).length,1);});
test("sending a box out saves what was packed and marks its items",()=>{const b=box();const a=put("Kandyan jacket",b.id),c=put("Gold belt",b.id);
  eq(AS.setBoxStatus(b.id,"on_shoot","Wedding ad, Day 1"),{ok:true});
  eq(AS.location(b.id).packed.map(p=>p.id).sort(),[a.id,c.id].sort());eq(AS.statusOf(a).status,"on_shoot");eq(AS.statusOf(a).box.id,b.id);
  eq(AS.search({status:"on_shoot",q:"gold belt"}).length,1);eq(AS.search({status:"in_store",q:"gold belt"}).length,0);
  ok(ASStore.S.events[0].note.includes("Gold belt"),ASStore.S.events[0].note);});
test("a box going out needs the shoot name",()=>eq(AS.setBoxStatus(box().id,"on_shoot",""),{ok:false,message:"Add the shoot name"}));
test("an item's own status wins over its box",()=>{const b=box();const a=put("Kandyan jacket",b.id,{status:"lent",status_note:"Nimal"});
  AS.setBoxStatus(b.id,"on_shoot","Ad");eq(AS.statusOf(a).status,"lent");});
test("the packed list flags items taken out and added since",()=>{const b=box();const a=put("Kandyan jacket",b.id),c=put("Gold belt",b.id);
  AS.setBoxStatus(b.id,"on_shoot","Ad");AS.moveItem(c.id,"l2");const d=put("Spare sash",b.id);
  const r=AS.packedCheck(b.id);eq(r.rows.find(x=>x.id===a.id).here,true);eq(r.rows.find(x=>x.id===c.id).here,false);eq(r.added.map(i=>i.id),[d.id]);});
test("back in store clears the packed list and frees the items",()=>{const b=box();const a=put("Kandyan jacket",b.id);
  AS.setBoxStatus(b.id,"on_shoot","Ad");AS.setBoxStatus(b.id,"in_store","");eq(AS.location(b.id).packed,[]);eq(AS.statusOf(a).status,"in_store");});
test("moving a box takes its room with it, only into a fixed place",()=>{const b=box();
  eq(AS.moveBox(b.id,"l2"),{ok:true});eq(AS.roomOf(AS.location(b.id)),"Warehouse");eq(AS.location(b.id).room,"Warehouse");
  const b2=box({name:"Other"});eq(AS.moveBox(b.id,b2.id),{ok:false,message:"A box or bag can only sit in a fixed place"});
  eq(AS.moveBox("l1","l2"),{ok:false,message:"Only boxes and bags can move"});});
test("a place with boxes on it can't be deleted",()=>{const l=ASStore.insert("art_locations",{room:"R",name:"Rack 9",kind:"rack"});box({parent_id:l.id});
  eq(AS.deletePlace(l.id),{ok:false,message:"Move the 1 box or bag on it first"});});

/* ---------- screens ---------- */
function bview(name,id){ASUI.UI.state={};ASUI.UI.routeId=id||null;const d=document.createElement("div");d.innerHTML=ASUI.VIEWS[name]();return d;}
test("box page while out shows Should be in this box",()=>{const b=box();put("Kandyan jacket",b.id);AS.setBoxStatus(b.id,"on_shoot","Wedding ad");
  const d=bview("place",b.id);ok(d.textContent.includes("Should be in this box (1)"),d.textContent.slice(0,300));ok(d.textContent.includes("Kandyan jacket"));
  ok(d.textContent.includes("Wedding ad"));ok(d.querySelector('[data-act="box-status"]'));ok(d.querySelector('input[type="checkbox"]'));});
test("box page in store shows its contents and where it sits",()=>{const b=box();put("Kandyan jacket",b.id);const d=bview("place",b.id);
  ok(d.textContent.includes("Sits in"));ok(d.textContent.includes("Rack B"));eq(d.querySelectorAll(".tile").length,1);ok(d.textContent.includes("Kit"));});
test("rack page lists the boxes on it",()=>{box();ok(bview("place","l1").textContent.includes("Wedding kit"));});
test("item in an out box says so on its page and tile",()=>{const b=box();const a=put("Kandyan jacket",b.id);AS.setBoxStatus(b.id,"on_shoot","Ad");
  const d=bview("item",a.id);ok(d.textContent.includes("On a shoot"));ok(d.textContent.includes("in "+b.tag),d.textContent.slice(0,400));
  ok(ASUI.tileHTML(AS.item(a.id)).includes("On a shoot"));});
test("place form shows Sits in for boxes",()=>{ok(document.createElement("div"),"");const html=ASUI.placeFormHTML({kind:"box"});ok(html.includes("Sits in"));ok(html.includes("Kit"));});
test("CSV accepts make-up and supplies",()=>{const {rows,errors}=ASCSV.parseItems("Name,Type\nLipstick,Make-up\nHangers,supplies\n");eq(errors,[]);eq(rows.map(r=>r.type),["makeup","supplies"]);
  ok(ASCSV.parseItems("Name,Type\nX,Gadget\n").errors[0].includes("Make-up"));});
test("demo seed has a kit box with items, make-up and supplies",()=>{ASStore.loadDemo({});AS_DEMO_SEED(ASStore);
  const b=AS.locations().find(l=>l.kind==="box");ok(b&&b.parent_id&&AS.itemsAt(b.id).length);ok(AS.items().some(i=>i.type==="makeup"));ok(AS.items().some(i=>i.type==="supplies"));
  ok(AS.locations().every(l=>AS.KINDS.includes(l.kind)));});

/* ---------- final review fixes ---------- */
test("R1: a place can't be chosen to sit in itself",()=>{const d=document.createElement("div");d.innerHTML=ASUI.placeFormHTML(AS.location("l1"));
  ok(![...d.querySelectorAll('select[name=parent_id] option')].some(o=>o.value==="l1"),"own id offered");});
test("R2: turning an out box into a fixed place clears its shoot status",()=>{const b=box();put("Hat",b.id);AS.setBoxStatus(b.id,"on_shoot","Ad");
  ASUI.modal(ASUI.placeFormHTML(AS.location(b.id)));const f=document.querySelector('form[data-form=place]');f.kind.value="rack";f.room.value="Store Room 2";f.requestSubmit();
  const l=AS.location(b.id);eq(l.kind,"rack");eq(l.status,"in_store");eq(l.packed,[]);ASUI.closeModal();});
test("R3: lent items still pointing at a box aren't packed",()=>{const b=box();put("Hat",b.id);put("Sash",b.id,{status:"lent",status_note:"Nimal"});
  AS.setBoxStatus(b.id,"on_shoot","Ad");eq(AS.location(b.id).packed.map(p=>p.name),["Hat"]);});
test("R5: typed codes are padded to four digits",()=>{eq(AS.parseCode("prp42"),{kind:"item",tag:"PRP-0042"});eq(AS.parseCode("BOX-7").tag,"BOX-0007");eq(AS.parseCode("PRP-10001").tag,"PRP-10001");});
test("R6: a rack holding only boxes isn't an empty place",()=>{const l=ASStore.insert("art_locations",{room:"R",name:"Rack 9",kind:"rack"});box({parent_id:l.id});put("Hat",AS.locations().find(x=>x.parent_id===l.id).id);
  ok(!AS.tidy().emptyPlaces.some(x=>x.id===l.id));});
