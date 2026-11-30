/* Places: rooms and the cupboards, racks, shelves and areas in them, plus boxes and bags that sit in those and can go out on shoots.
   A place page shows everything there; a box that is out shows what should be in it.
   Also the QR label printer and the scanner (camera or typed tag). */
(function(){
"use strict";
const {esc,register,UI,modal,closeModal,mh,toast,chip,go}=ASUI;
const St=window.ASStore;
const $=s=>document.querySelector(s);

/* ---------- places list ---------- */
const kindText=l=>`${AS.KIND_LABEL[l.kind]||l.kind}${AS.isMovable(l)?` · ${AS.USE[l.use]||"Storage"}`:""}`;
const boxChip=l=>AS.isMovable(l)&&l.status==="on_shoot"?" "+chip("On a shoot","acc"):"";
function vPlaces(){const locs=AS.locations();const byRoom={};
  /* fixed places first, each followed by the boxes and bags sitting in it */
  const fixed=locs.filter(l=>!AS.isMovable(l)),loose=locs.filter(l=>AS.isMovable(l)&&!AS.location(l.parent_id));
  fixed.concat(loose).forEach(l=>{const r=AS.roomOf(l)||"No room";(byRoom[r]=byRoom[r]||[]).push(l);if(!AS.isMovable(l))AS.boxesIn(l.id).forEach(b=>byRoom[r].push(b));});
  const row=l=>`<a class="row click ${AS.parentOf(l)?"nested":""}" href="#place-${esc(l.id)}">${ASUI.photoHTML(l,"thumb")}<span class="tag">${esc(ASUI.tagText(l.tag))}</span><div class="grow"><b>${esc(l.name)}</b> <span class="small muted">${esc(kindText(l))}${AS.parentOf(l)?" · in "+esc(AS.parentOf(l).name):""}</span>${boxChip(l)}</div><span class="small muted">${AS.itemsAt(l.id).length} items</span></a>`;
  return `<div class="ptitle-row"><h1 class="ptitle">Places</h1><span><a class="btn" href="#labels">Print labels</a> <button class="btn primary" data-write data-act="place-new">Add a place</button></span></div>
  ${locs.length?Object.entries(byRoom).map(([room,ls])=>`<section class="room"><h2>${esc(room)}${ls.some(l=>l.offsite&&!AS.isMovable(l))?` ${chip("Off-site","warn")}`:""}</h2><div class="panel">
    ${ls.map(row).join("")}
  </div></section>`).join(""):`<div class="panel empty">No places yet. Add your rooms and the cupboards, racks and shelves in them, then your boxes and bags, and print their labels.</div>`}`;}
register("places",vPlaces);

/* ---------- one place ---------- */
const when=s=>s?new Date(s).toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"}):"";
function packedHTML(l){const r=AS.packedCheck(l.id);
  const row=p=>{const it=p.item;return `<label class="row check-row ${p.here?"":"missing"}"><input type="checkbox" aria-label="Checked ${esc(p.name)}">${it?ASUI.photoHTML(it,"thumb"):`<span class="thumb ph">${ASUI.IC.ph}</span>`}
    <div class="grow"><b>${esc(it?it.name:p.name)}</b><div class="small muted">${esc(p.tag||ASUI.tagText(it&&it.tag))}${p.here?"":` · <span class="warn-t">taken out since${it&&it.location_id!==l.id?": now at "+esc(AS.locationLabel(AS.location(it.location_id))):""}</span>`}</div></div>
    ${it?`<a class="btn small" href="#item-${esc(it.id)}">Open</a>`:""}</label>`;};
  return `<h2>Should be in this box (${r.rows.length})</h2><div class="small muted" style="margin:-4px 0 8px">Packed when it went out. Tick things off as you check them; ticks aren't saved.</div>
  <div class="panel">${r.rows.map(row).join("")||`<div class="empty">It went out empty.</div>`}</div>
  ${r.added.length?`<h2>Added since it went out (${r.added.length})</h2>${ASUI.gridHTML(r.added)}`:""}`;}
let placePhotoIdx=0,lastPlace=null;
function placePhotosHTML(l){const ph=l.photos||[];if(lastPlace!==l.id){placePhotoIdx=0;lastPlace=l.id;}placePhotoIdx=Math.min(placePhotoIdx,Math.max(0,ph.length-1));
  return `<div class="place-photos">${ph.length?`<img class="place-photo" src="${esc(St.photoUrl(ph[placePhotoIdx],false))}" alt="Photo of ${esc(l.name)}">`
      +(ph.length>1?`<div class="photo-strip">${ph.map((p,n)=>`<button class="${n===placePhotoIdx?"on":""}" data-act="place-photo-pick" data-n="${n}" aria-label="Photo ${n+1}"><img src="${esc(St.photoUrl(p,true))}" alt=""></button>`).join("")}</div>`:"")
    :`<div class="small muted">No photo of this place yet. Add one so new people can spot it.</div>`}
    <div class="photo-acts" data-write>${ph.length<AS.PHOTO_MAX?`<button class="btn small" data-act="place-photo-add" data-id="${l.id}">${ASUI.IC.cat} Add photo</button>`:""}${ph.length?`<button class="btn small" data-act="place-photo-del" data-id="${l.id}" data-confirm="Remove this photo?">Remove photo</button>`:""}</div></div>`;}
function vPlace(){const l=AS.location(UI.routeId);if(!l)return `<div class="panel empty">This place isn't in the art store. <a href="#places">Back to Places</a></div>`;
  const list=AS.itemsAt(l.id).sort((a,b)=>a.name.localeCompare(b.name));const box=AS.isMovable(l),out=box&&l.status==="on_shoot",parent=AS.parentOf(l);
  const boxes=box?[]:AS.boxesIn(l.id);
  const hist=box?St.S.events.filter(e=>e.location_id===l.id&&!e.item_id).slice(0,20):[];
  return `<div class="item-head"><a href="#places" class="btn small">← Places</a><span class="tag">${esc(ASUI.tagText(l.tag))}</span>${box?chip(AS.USE[l.use]||"Storage"):""}${out?chip("On a shoot","acc"):""}${!box&&l.offsite?chip("Off-site","warn"):""}</div>
  <h1 class="ptitle">${esc(l.name)}</h1><div class="muted" style="margin:-6px 0 12px">${esc(AS.roomOf(l))} · ${esc(AS.KIND_LABEL[l.kind]||l.kind)} · ${list.length} ${list.length===1?"item":"items"}</div>
  ${placePhotosHTML(l)}
  ${box?`<div class="where-line">Sits in: ${parent?`<a href="#place-${esc(parent.id)}">${esc(AS.locationLabel(parent))}</a>`:`<span class="muted">nowhere yet</span>`}</div>`:""}
  ${out?`<div class="banner"><div class="grow"><b>On a shoot:</b> ${esc(l.status_note)} <span class="small muted">since ${when(l.status_since)}</span></div></div>`:""}
  <div class="btnrow" style="margin-bottom:14px">
    ${box?`<button class="btn primary" data-write data-act="box-status" data-id="${l.id}">${out?"Back in store":"Send out on a shoot"}</button><button class="btn" data-write data-act="box-move" data-id="${l.id}">Move box</button>`:""}
    <button class="btn ${box?"":"primary"}" data-write data-act="place-catalogue" data-id="${l.id}">Catalogue here</button><button class="btn" data-act="place-print" data-id="${l.id}">Print label</button><button class="btn" data-write data-act="place-edit" data-id="${l.id}">Edit</button>
    ${ASUI.isAdmin()?`<button class="btn danger" data-act="place-del" data-id="${l.id}">Delete</button>`:""}</div>
  ${l.notes?`<p class="muted">${esc(l.notes)}</p>`:""}
  ${out?packedHTML(l)+`<h2>In this box now (${list.length})</h2>`:""}
  ${list.length?ASUI.gridHTML(list):`<div class="panel empty">Nothing catalogued here yet.</div>`}
  ${boxes.length?`<h2>Boxes and bags here (${boxes.length})</h2><div class="panel">${boxes.map(b=>`<a class="row click" href="#place-${esc(b.id)}"><span class="tag">${esc(ASUI.tagText(b.tag))}</span><div class="grow"><b>${esc(b.name)}</b> <span class="small muted">${esc(kindText(b))}</span>${boxChip(b)}</div><span class="small muted">${AS.itemsAt(b.id).length} items</span></a>`).join("")}</div>`:""}
  ${hist.length?`<h2>History</h2><div class="history">${hist.map(e=>`<div class="small"><b>${esc(e.action==="moved"?"Moved to "+e.note:e.action==="photo"?"Photo added":e.note)}</b> <span class="muted">${when(e.at)}</span></div>`).join("")}</div>`:""}`;}
register("place",vPlace);

function placeFormHTML(l){l=l||{};const rooms=AS.rooms();const kind=l.kind||"shelf";const movable=AS.MOVABLE.includes(kind);
  const fixed=AS.locations().filter(x=>!AS.isMovable(x)&&x.id!==l.id);   // never itself
  return `${mh(l.id?"Edit place":"Add a place")}<form data-form="place" data-id="${esc(l.id||"")}"><div class="mb">
    <label class="f">Kind<select class="input" name="kind" data-act-change="place-kind">${AS.KINDS.map(k=>`<option value="${k}" ${kind===k?"selected":""}>${AS.KIND_LABEL[k]}</option>`).join("")}</select></label>
    <label class="f">Name<input class="input" name="name" value="${esc(l.name||"")}" required placeholder="${movable?"e.g. Wedding kit, Wig box 2":"e.g. Rack B, Shelf C2, Cupboard 1"}" autocomplete="off"></label>
    <div class="movable-only" ${movable?"":"hidden"}>
      <label class="f">Sits in <span class="small muted">(where it lives when it's not out)</span><select class="input" name="parent_id"><option value="">Choose a rack, shelf, cupboard or area</option>${fixed.map(x=>`<option value="${x.id}" ${l.parent_id===x.id?"selected":""}>${esc(AS.locationLabel(x))}</option>`).join("")}</select></label>
      <label class="f">Use<select class="input" name="use">${Object.entries(AS.USE).map(([k,t])=>`<option value="${k}" ${(l.use||"storage")===k?"selected":""}>${t}${k==="kit"?" (goes to set)":" (stays here)"}</option>`).join("")}</select></label></div>
    <div class="fixed-only" ${movable?"hidden":""}>
      <label class="f">Room<input class="input" name="room" list="rooms" value="${esc(l.room||"")}" placeholder="e.g. Store Room 1" autocomplete="off"><datalist id="rooms">${rooms.map(r=>`<option value="${esc(r)}">`).join("")}</datalist></label>
      <label class="small"><input type="checkbox" name="offsite" ${l.offsite?"checked":""}> This room is off-site (e.g. a warehouse)</label></div>
    <label class="f">Notes<textarea class="input" name="notes" rows="2">${esc(l.notes||"")}</textarea></label>
  </div><div class="mf"><button type="button" class="btn" data-act="close-modal">Cancel</button><button class="btn primary">${l.id?"Save":"Add place"}</button></div></form>`;}
document.addEventListener("change",e=>{const t=e.target;if(!t||t.name!=="kind"||!t.form||t.form.dataset.form!=="place")return;const m=AS.MOVABLE.includes(t.value);
  t.form.querySelector(".movable-only").hidden=!m;t.form.querySelector(".fixed-only").hidden=m;});
ASUI.action("place-new",()=>modal(placeFormHTML()));
ASUI.action("place-edit",el=>modal(placeFormHTML(AS.location(el.dataset.id))));
ASUI.form("place",(f,fd)=>{const g=n=>String(fd.get(n)??"").trim();const kind=g("kind"),movable=AS.MOVABLE.includes(kind);
  const row={name:g("name"),kind,notes:g("notes")};
  if(movable){const p=AS.location(g("parent_id"));
    if(!p||AS.isMovable(p)||p.id===f.dataset.id){toast("Choose where it sits: a rack, shelf, cupboard or area","bad");return;}
    Object.assign(row,{parent_id:p.id,room:p.room,offsite:!!p.offsite,use:g("use")||"storage"});}
  else{Object.assign(row,{room:g("room"),offsite:fd.get("offsite")==="on",parent_id:null,status:"in_store",status_note:"",packed:[]});   // a fixed place is never out
    if(!row.room){toast("A place needs a room","bad");return;}}
  if(!row.name){toast("Give it a name","bad");return;}
  if(f.dataset.id){const cur=AS.location(f.dataset.id);
    if(cur&&!AS.isMovable(cur)&&movable&&AS.boxesIn(cur.id).length){toast("Move the boxes and bags off it first","bad");return;}
    St.patch("art_locations",f.dataset.id,row);
    if(!movable)AS.boxesIn(f.dataset.id).forEach(b=>St.patch("art_locations",b.id,{room:row.room,offsite:row.offsite}));   // boxes on it follow a renamed room
    closeModal();toast("Saved","ok");return;}
  const l=St.insert("art_locations",Object.assign({status:"in_store",packed:[]},row));closeModal();toast(`Added ${row.name}`,"ok");go("place-"+l.id);});
ASUI.action("place-catalogue",el=>{ASUI.UI.state.catLoc=el.dataset.id;try{localStorage.setItem("as-cat-location",el.dataset.id);}catch(e){}go("catalogue");});
ASUI.action("place-del",el=>{const l=AS.location(el.dataset.id);if(!confirm(`Delete ${l.name}? This can't be undone.`))return;
  const r=AS.deletePlace(l.id);if(!r.ok){toast(r.message,"bad");return;}toast("Place deleted","ok");go("places");});
ASUI.action("place-print",el=>{printLabels([AS.location(el.dataset.id)],"shelf");});
ASUI.action("place-photo-pick",el=>{placePhotoIdx=Number(el.dataset.n);ASUI.render();});
ASUI.action("place-photo-add",async el=>{const id=el.dataset.id;const f=await ASPhotos.pick();if(!f)return;toast("Saving photo…");
  const r=await ASPhotos.attachTo("art_locations",id,f);if(r.ok){placePhotoIdx=(AS.location(id).photos||[]).length-1;toast("Photo saved","ok");}else toast("Couldn't save the photo: "+r.message,"bad");ASUI.render();});
ASUI.action("place-photo-del",async el=>{const r=await St.removePhoto("art_locations",AS.location(el.dataset.id),placePhotoIdx);toast(r.ok?"Photo removed":"Couldn't remove it: "+r.message,r.ok?"ok":"bad");});

/* ---------- boxes: out on a shoot and back, and moving ---------- */
ASUI.action("box-status",el=>{const b=AS.location(el.dataset.id);
  if(b.status==="on_shoot"){const r=AS.packedCheck(b.id);const missing=r.rows.filter(p=>!p.here).length;
    if(missing&&!confirm(`${missing} packed item${missing>1?"s aren't":" isn't"} in the box any more. Mark it back in store anyway?`))return;
    AS.setBoxStatus(b.id,"in_store");toast(`${b.name} is back in store`,"ok");return;}
  const n=AS.itemsAt(b.id).length;
  modal(`${mh("Send out on a shoot")}<form data-form="box-out" data-id="${b.id}"><div class="mb">
    <div class="muted">${esc(b.name)} and the ${n} item${n===1?"":"s"} in it will show as on a shoot. The app keeps a list of what's in it now, so the crew can check it on set and when it comes back.</div>
    <label class="f">Shoot name<input class="input" name="note" required autocomplete="off" placeholder="e.g. Wedding ad, Day 1" autofocus></label>
  </div><div class="mf"><button type="button" class="btn" data-act="close-modal">Cancel</button><button class="btn primary">Send out</button></div></form>`);});
ASUI.form("box-out",(f,fd)=>{const r=AS.setBoxStatus(f.dataset.id,"on_shoot",fd.get("note"));if(!r.ok){toast(r.message,"bad");return;}closeModal();toast("Sent out. The packed list is on this page.","ok");});
ASUI.action("box-move",el=>{const b=AS.location(el.dataset.id);
  modal(`${mh("Move "+b.name)}<div class="mb"><button class="btn" data-act="box-move-scan" data-id="${b.id}">${ASUI.IC.scan} Scan where it's going</button>
    <div class="stack">${AS.locations().filter(l=>!AS.isMovable(l)).map(l=>`<button class="row click ${l.id===b.parent_id?"on":""}" data-act="box-move-to" data-id="${b.id}" data-loc="${l.id}"><div class="grow" style="text-align:left">${esc(AS.locationLabel(l))}</div></button>`).join("")||`<div class="muted">Add a rack, shelf, cupboard or area first.</div>`}</div></div>`);});
ASUI.action("box-move-to",el=>{const r=AS.moveBox(el.dataset.id,el.dataset.loc);closeModal();toast(r.ok?"Moved to "+AS.locationLabel(AS.location(el.dataset.loc)):r.message,r.ok?"ok":"bad");});
ASUI.action("box-move-scan",el=>{const id=el.dataset.id;closeModal();ASUI.openScan&&ASUI.openScan(code=>{const c=AS.parseCode(code);const l=c.kind==="location"&&AS.byTag(c.tag);
  if(!l){toast(c.kind==="gear"?"That's a Gear Cage label":"That isn't a place label","bad");return false;}
  const r=AS.moveBox(id,l.id);if(!r.ok){toast(r.message,"bad");return false;}toast("Moved to "+AS.locationLabel(l),"ok");return true;});});

/* ---------- labels ---------- */
const sel=new Set();let layout=(()=>{try{return localStorage.getItem("as-label-layout")||"medium";}catch(e){return"medium";}})();
function vLabels(){const s=UI.state,since=labelSince();
  const locs=labelPlaces(),its=labelItems();
  const printed=x=>x.label_printed_at?`<span class="small muted">printed ${new Date(x.label_printed_at).toLocaleDateString(undefined,{day:"numeric",month:"short"})}</span>`:`<span class="small warn-t">not printed</span>`;
  const row=x=>`<label class="row click"><input type="checkbox" data-act="label-pick" data-id="${esc(x.id)}" ${sel.has(x.id)?"checked":""} ${x.tag?"":"disabled"}><span class="tag">${esc(ASUI.tagText(x.tag))}</span><div class="grow">${esc(x.room||AS.isMovable(x)?AS.locationLabel(x):x.name)}</div>${printed(x)}</label>`;
  const n=labelTicked().length;
  const opt=(v,t,cur)=>`<option value="${esc(v)}" ${cur===v?"selected":""}>${esc(t)}</option>`;
  return `<h1 class="ptitle">Print QR labels</h1>
  <div class="panel stack"><label class="f">Label sheet<select class="input" data-act-change="label-layout" id="label-layout">${Object.entries(ASLabels.LAYOUTS).map(([k,L])=>`<option value="${k}" ${layout===k?"selected":""}>${esc(L.name)}</option>`).join("")}</select></label>
    <div class="small muted">In the print dialog set scale to 100% and margins to None. Things still waiting to sync show "Tag pending" and can't be printed yet. A reprinted label is the same as the original, so you can replace a worn one any time.</div>
    <div class="btnrow"><button class="btn primary big" data-act="label-print" ${n?"":"disabled"}>${n?`Print ${n} label${n>1?"s":""}`:"Tick what to print"}</button>${n?`<button class="btn" data-act="label-clear">Clear ticks</button>`:""}</div></div>
  <div class="filters"><select class="input" data-ui="labelType" aria-label="Category">${opt("","Every category",s.labelType||"")}${AS.TYPES.map(([k,t])=>opt(k,t,s.labelType)).join("")}</select>
    <select class="input" data-ui="labelAdded" aria-label="Added">${opt("","Added any time",s.labelAdded||"")}${opt("today","Added today",s.labelAdded)}${opt("week","Added this week",s.labelAdded)}</select></div>
  ${s.labelType?"":`<h2>Places <button class="btn small" data-act="label-unprinted" data-kind="places">Select all not printed yet</button> <button class="btn small" data-act="label-all" data-kind="places">Select all</button></h2><div class="panel">${locs.map(row).join("")||`<div class="empty">No places${since?" added then":" yet"}.</div>`}</div>`}
  <h2>Items <button class="btn small" data-act="label-unprinted" data-kind="items">Select all not printed yet</button> <button class="btn small" data-act="label-all" data-kind="items">Select all</button></h2>
  <input class="input" id="label-q" data-ui="labelQ" data-debounce="150" value="${esc(s.labelQ||"")}" placeholder="Filter items by name or tag" style="margin-bottom:8px">
  <div class="panel">${its.map(row).join("")||`<div class="empty">No items match.</div>`}</div>${its.length>=LABEL_MAX?`<div class="small muted">Showing the first ${LABEL_MAX}. Use the filters to narrow it down.</div>`:""}`;}
/* the items the label page is showing, so "select all" means what you can see */
function labelItems(){const s=UI.state,q=AS.norm(s.labelQ||""),since=labelSince();
  return AS.items().filter(i=>i.status!=="gone"&&(!s.labelType||i.type===s.labelType)&&(!since||new Date(i.created_at||0).getTime()>=since)&&(!q||AS.norm(i.name+" "+(i.tag||"")).includes(q)))
    .sort((a,b)=>String(a.tag||"~").localeCompare(String(b.tag||"~"))).slice(0,LABEL_MAX);}
const LABEL_MAX=1000;
const labelSince=()=>{const v=UI.state.labelAdded;return v==="today"?new Date(new Date().toDateString()).getTime():v==="week"?Date.now()-7*86400000:0;};
function labelPlaces(){if(UI.state.labelType)return[];const since=labelSince();return AS.locations().filter(l=>!since||new Date(l.created_at||0).getTime()>=since);}
/* only ticked things the filters still show get printed, so a hidden tick never prints by surprise */
function labelTicked(){return labelPlaces().concat(labelItems()).filter(x=>sel.has(x.id)&&x.tag);}
register("labels",vLabels);
ASUI.action("label-pick",el=>{const id=el.dataset.id;if(sel.has(id))sel.delete(id);else sel.add(id);ASUI.render();});
const labelPool=kind=>kind==="items"?labelItems():labelPlaces();
ASUI.action("label-all",el=>{labelPool(el.dataset.kind).filter(x=>x.tag).forEach(x=>sel.add(x.id));ASUI.render();});
ASUI.action("label-unprinted",el=>{labelPool(el.dataset.kind).filter(x=>x.tag&&!x.label_printed_at).forEach(x=>sel.add(x.id));ASUI.render();});
ASUI.action("label-clear",()=>{sel.clear();ASUI.render();});
ASUI.action("label-print",()=>printLabels(labelTicked(),layout));
document.addEventListener("change",e=>{if(e.target&&e.target.id==="label-layout"){layout=e.target.value;try{localStorage.setItem("as-label-layout",layout);}catch(x){}}});
function printLabels(list,key){list=(list||[]).filter(Boolean);const html=ASLabels.sheetHTML(list,key||layout,0);if(!/class="lbl"/.test(html)){toast("Nothing to print yet: tags appear once items have synced","bad");return;}
  AS.markPrinted(list);   // counted as printed when you tap Print; reprint any time
  $("#print-area").innerHTML=html;setTimeout(()=>window.print(),80);}

/* ---------- scanning ---------- */
function handleScan(code){const c=AS.parseCode(code);
  if(c.kind==="gear"){toast("That's a Gear Cage label. Open it in Gear Cage.","bad");return false;}
  const x=(c.kind==="item"||c.kind==="location")&&AS.byTag(c.tag);
  if(!x){toast(c.kind==="unknown"?"Not an Art Store label":`Nothing in the art store has the tag ${c.tag}`,"bad");return false;}
  go((c.kind==="item"?"item-":"place-")+x.id);return true;}
let onCode=null;
async function openScan(cb){onCode=cb||handleScan;const el=$("#scanner");
  el.innerHTML=`<div class="sh"><div class="grow">Scan an Art Store label</div><button class="btn small" data-act="scan-close">Done</button></div>
    <div class="vf"><video id="scan-video" playsinline muted></video><div class="reticle"></div></div>
    <div class="sf"><div class="msg" id="scan-msg">Point the camera at a QR label.</div>
      <form class="scanbar" data-form="scan-manual" autocomplete="off"><input class="input" name="code" placeholder="Or type a tag, e.g. PRP-0042" enterkeyhint="go"><button class="btn primary">Go</button></form></div>`;
  el.hidden=false;
  try{await window.GCScan.start($("#scan-video"),code=>{const done=onCode(code);window.GCScan.beep(!!done);if(done)stopScan();else{const m=$("#scan-msg");if(m){m.className="msg bad";m.textContent="That label didn't match. Try another.";}}});}
  catch(e){const m=$("#scan-msg");if(m){m.className="msg bad";m.textContent=(e&&e.name==="NotAllowedError")?"Camera access is blocked. Allow the camera for this site in your browser settings, or type the tag below.":(e.message||"The camera isn't available. Type the tag below.");}}}
function stopScan(){window.GCScan.stop();const el=$("#scanner");el.hidden=true;el.innerHTML="";onCode=null;ASUI.render();}
ASUI.action("scan",()=>openScan());
ASUI.action("scan-close",()=>stopScan());
ASUI.form("scan-manual",(f,fd)=>{const v=String(fd.get("code")||"").trim();if(!v)return;if((onCode||handleScan)(v))stopScan();});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("#scanner").hidden)stopScan();});
Object.assign(ASUI,{handleScan,openScan,stopScan,placeFormHTML,printLabels,labelSelection:()=>sel,stickerLayout:()=>layout==="shelf"?"medium":layout});
})();
