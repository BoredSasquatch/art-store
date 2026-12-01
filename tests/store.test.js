test("demo insert hands out the next tag for its category",()=>eq(ASStore.insert("art_items",{name:"Hat",type:"costume",location_id:"l1"}).tag,"CST-0001"));
test("log records who did it",()=>{const e=ASStore.log("moved",{item_id:"i1"});eq(e.by,ASStore.S.me.id);eq(ASStore.S.events[0].id,e.id);});
test("only as- keys are written to localStorage",()=>{
  const before=new Set(Object.keys(localStorage));
  ASStore.insert("art_items",{name:"Fan",type:"prop",location_id:"l1"});ASStore.log("created",{});
  const added=Object.keys(localStorage).filter(k=>!before.has(k));
  ok(Object.keys(localStorage).some(k=>k.startsWith("as-")),"expected an as- key");
  ok(added.every(k=>k.startsWith("as-")),"unexpected keys: "+added.join(","));});
function failingClient(){return{storage:{from:()=>({upload:async()=>({error:{message:"network"}}),remove:async()=>({error:null})})}};}
test("photo upload failure leaves the item's photos unchanged",async()=>{
  ASStore._setClient(failingClient());
  try{const r=await ASStore.uploadItemPhoto(AS.item("i1"),new Blob(["x"],{type:"image/jpeg"}),new Blob(["y"],{type:"image/jpeg"}));
    eq(r.ok,false);eq(AS.item("i1").photos,[]);}
  finally{ASStore._setClient(null);}});
test("a fifth photo is refused",async()=>{
  ASStore.patch("art_items","i1",{photos:[{p:"a"},{p:"b"},{p:"c"},{p:"d"}]});
  const r=await ASStore.uploadItemPhoto(AS.item("i1"),new Blob(["x"]),new Blob(["y"]));
  eq(r,{ok:false,message:"An item can have up to 4 photos"});});
test("demo photo upload adds a photo",async()=>{
  const r=await ASStore.uploadItemPhoto(AS.item("i2"),new Blob(["x"],{type:"image/jpeg"}),new Blob(["y"],{type:"image/jpeg"}));
  eq(r.ok,true);eq(AS.item("i2").photos.length,1);ok(ASStore.photoUrl(AS.item("i2").photos[0],true).startsWith("data:"));});
