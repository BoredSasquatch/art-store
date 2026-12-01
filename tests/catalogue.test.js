function catView(state){ASUI.UI.state=Object.assign({catLoc:"l1"},state||{});const d=document.createElement("div");d.innerHTML=ASUI.VIEWS.catalogue();return d;}
const toastText=()=>document.getElementById("toasts").textContent;
test("catalogueSave makes a needs-details item at the place",()=>{const i=AS.catalogueSave({location_id:"l1",type:"prop",name:"Tin can"});
  eq(i.needs_details,true);eq(i.location_id,"l1");eq(i.status,"in_store");eq(i.created_by,ASStore.S.me.id);eq(ASStore.S.events[0].action,"created");});
test("catalogueCounts counts the place and my items today",()=>{const before=AS.catalogueCounts("l1",ASStore.S.me.id);
  AS.catalogueSave({location_id:"l1",type:"prop",name:"Tin can"});ASStore.insert("art_items",{name:"Other",type:"prop",location_id:"l1",created_by:"someone"});
  const after=AS.catalogueCounts("l1",ASStore.S.me.id);eq(after.here,before.here+2);eq(after.todayByMe,before.todayByMe+1);});
test("catalogue warns about a likely duplicate",()=>{const d=catView({catName:"red saree",catType:"costume"});const x=d.querySelector(".dupe");
  ok(x&&x.textContent.includes("Already catalogued?"),"no dupe box");ok(x.querySelector(".tile-img,img"));});
test("catalogue shows the place header with counts",()=>ok(catView({}).textContent.includes("Rack B · 3 here")));
test("saving without a name is blocked",async()=>{document.getElementById("toasts").innerHTML="";ASUI.UI.state={catLoc:"l1",catType:"prop",catName:""};
  const n=AS.items().length;const r=await ASUI.catalogueSubmit();eq(r,null);eq(AS.items().length,n);ok(toastText().includes("Give it a short name, e.g. Red silk saree"));});
test("photo upload failure keeps the item and offers retry",async()=>{
  ASStore._setClient({storage:{from:()=>({upload:async()=>({error:{message:"network"}})})}});
  try{document.getElementById("toasts").innerHTML="";
    const png=await new Promise(r=>{const c=document.createElement("canvas");c.width=40;c.height=40;c.toBlob(r,"image/png");});
    ASUI.UI.state={catLoc:"l1",catType:"prop",catName:"Copper kettle",catFile:new File([png],"k.png",{type:"image/png"})};
    const r=await ASUI.catalogueSubmit();ok(r&&AS.item(r.item.id),"item missing");
    ok(toastText().includes("Saved without the photo. Tap Retry photo."),toastText());
    const d=document.createElement("div");d.innerHTML=ASUI.VIEWS.catalogue();ok(d.querySelector('[data-act="retry-photo"]'),"no retry button");}
  finally{ASStore._setClient(null);}});
test("after a save the draft resets but the place stays",async()=>{ASUI.UI.state={catLoc:"l1",catType:"prop",catName:"Vase",catColours:["Blue"]};
  await ASUI.catalogueSubmit();eq(ASUI.UI.state.catLoc,"l1");eq(ASUI.UI.state.catName||"","");eq(ASUI.UI.state.catColours||[],[]);});
