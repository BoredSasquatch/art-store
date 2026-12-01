/* Item page: photos, details, where it is, whether it's away, and its history. Edit, move, change status and delete from here. */
(function(){
"use strict";
const {esc,register,UI,modal,closeModal,mh,toast,chip}=ASUI;
const St=window.ASStore;
const when=s=>s?new Date(s).toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"}):"";
const who=id=>{const p=St.S.profiles.get(id);return p?(p.name||p.email||""):"";};
let photoIdx=0,lastId=null;

function vItem(){const i=AS.item(UI.routeId);if(!i)return `<div class="panel empty">This item isn't in the art store. <a href="#find">Back to Find</a></div>`;
  if(lastId!==i.id){photoIdx=0;lastId=i.id;}
  const ph=i.photos||[];photoIdx=Math.min(photoIdx,Math.max(0,ph.length-1));
  const so=AS.statusOf(i);const st=AS.STATUS[so.status]||AS.STATUS.in_store;const loc=AS.location(i.location_id);
  const fact=(k,v)=>v?`<div><dt>${k}</dt><dd>${v}</dd></div>`:"";
  const sw=c=>{const s=AS.swatch(c);return `<span class="chip">${s?`<span class="swatch" style="background:${esc(s)}"></span>`:""}${esc(c)}</span>`;};
  const hist=St.S.events.filter(e=>e.item_id===i.id).slice(0,30);
  return `<div class="item-head"><a href="#find" class="btn small">← Find</a>${i.needs_details?chip("Needs details","warn"):""}</div>
  <div class="item-grid" data-type="${esc(i.type)}">
   <div class="item-photos">
    ${ph.length?`<img class="photo-main" src="${esc(St.photoUrl(ph[photoIdx],false))}" alt="${esc(i.name)}">`:`<div class="photo-main ph">${ASUI.IC.ph}<span class="small muted">No photo yet</span></div>`}
    ${ph.length>1?`<div class="photo-strip">${ph.map((p,n)=>`<button class="${n===photoIdx?"on":""}" data-act="photo-pick" data-n="${n}" aria-label="Photo ${n+1}"><img src="${esc(St.photoUrl(p,true))}" alt=""></button>`).join("")}</div>`:""}
    <div class="photo-acts" data-write>${ph.length<AS.PHOTO_MAX?`<button class="btn" data-act="photo-add" data-id="${i.id}">${ASUI.IC.cat} Add photo</button>`:`<span class="small muted">${AS.PHOTO_MAX} photos (the most)</span>`}
      ${ph.length?`<button class="btn" data-act="photo-del" data-id="${i.id}" data-confirm="Remove this photo?">Remove photo</button>`:""}</div>
   </div>
   <div class="stack">
    <div><span class="tag">${esc(ASUI.tagText(i.tag))}</span> <span class="muted small">${esc(AS.TYPE_LABEL[i.type]||"")}${i.subtype?" · "+esc(i.subtype):""}</span></div>
    <h1 class="ptitle" style="margin:0">${esc(i.name)}</h1>
    <div class="status-line">${chip(st[0],st[1])}${so.box?` <span>in <a href="#place-${esc(so.box.id)}">${esc(ASUI.tagText(so.box.tag))} ${esc(so.box.name)}</a></span>`:""}${so.note?` <span>${esc(so.note)}</span>`:""}${so.status!=="in_store"&&so.since?` <span class="small muted">since ${when(so.since)}</span>`:""}</div>
    ${(()=>{const ph=loc&&((loc.photos||[]).length?loc:AS.parentOf(loc));const pp=ph&&(ph.photos||[])[0];   // what the place looks like, for anyone new
      return `<a class="where-big ${pp?"with-photo":""}" href="${loc?"#place-"+esc(loc.id):"#tidy"}" ${loc?"":`data-act="open-noplace"`}>${pp?`<img class="where-photo" src="${esc(St.photoUrl(pp,true))}" alt="Photo of ${esc(ph.name)}">`:""}<span>${esc(AS.locationLabel(loc))}</span></a>`;})()}
    <div class="btnrow" data-write><button class="btn primary" data-act="status-open" data-id="${i.id}">Change status</button><button class="btn" data-act="move-open" data-id="${i.id}">Move</button><button class="btn" data-act="edit-open" data-id="${i.id}">Edit details</button><button class="btn" data-act="item-print" data-id="${i.id}">Print label</button></div>
    <dl class="facts">
      ${fact("Colours",(i.colours||[]).map(sw).join(" "))}${fact("Period / style",(i.periods||[]).map(p=>chip(p)).join(" "))}
      ${fact("Size",esc(i.size))}${fact("Quantity",i.quantity>1?String(i.quantity):"")}${fact("Condition",esc(AS.CONDITION[i.condition]||""))}
      ${fact("Tags",(i.tags||[]).map(t=>chip(t)).join(" "))}${fact("Notes",esc(i.notes))}${fact("Cost",i.cost!=null&&i.cost!==""?esc(String(i.cost)):"")}
    </dl>
    <h2>History</h2>
    <div class="history">${hist.length?hist.map(e=>`<div class="small"><b>${esc(e.action==="status"?e.note:e.action==="moved"?"Moved to "+e.note:e.action==="photo"?"Photo added":e.action==="created"?"Catalogued":"Details edited")}</b> <span class="muted">${when(e.at)}${who(e.by)?" · "+esc(who(e.by)):""}</span></div>`).join(""):`<div class="small muted">Catalogued ${when(i.created_at)}${who(i.created_by)?" by "+esc(who(i.created_by)):""}</div>`}</div>
    ${ASUI.isAdmin()?`<div><button class="btn danger small" data-act="item-del" data-id="${i.id}" data-confirm="Delete ${esc(i.name)} from the art store? This can't be undone. To keep a record, set its status to Gone instead.">Delete item</button></div>`:""}
   </div>
  </div>`;}
register("item",vItem);

/* status */
ASUI.action("status-open",el=>{const i=AS.item(el.dataset.id);
  modal(`${mh("Change status")}<form data-form="status" data-id="${i.id}"><div class="mb">
    <div class="seg-grid">${Object.entries(AS.STATUS).map(([k,v])=>`<label class="pick"><input type="radio" name="status" value="${k}" ${i.status===k?"checked":""}><span>${esc(v[0])}</span></label>`).join("")}</div>
    <label class="f">Note <span class="small muted">(shoot name, who has it, where it went)</span><input class="input" name="note" value="${esc(i.status_note||"")}" autocomplete="off"></label>
  </div><div class="mf"><button type="button" class="btn" data-act="close-modal">Cancel</button><button class="btn primary">Save</button></div></form>`);});
ASUI.form("status",(f,fd)=>{const st=fd.get("status"),note=String(fd.get("note")||"").trim();
  if(st==="on_shoot"&&!note){toast("Add the shoot name","bad");return;}
  if(st==="lent"&&!note){toast("Add who has it","bad");return;}
  AS.setStatus(f.dataset.id,st,st==="in_store"?"":note);closeModal();toast("Status saved","ok");});

/* move */
ASUI.action("move-open",el=>{const i=AS.item(el.dataset.id);
  modal(`${mh("Move to")}<div class="mb"><button class="btn" data-act="move-scan" data-id="${i.id}">${ASUI.IC.scan} Scan the new place's label</button>
    <div class="stack">${AS.locations().map(l=>`<button class="row click ${l.id===i.location_id?"on":""}" data-act="move-to" data-id="${i.id}" data-loc="${l.id}"><div class="grow" style="text-align:left">${esc(AS.locationLabel(l))}</div><span class="small muted">${AS.itemsAt(l.id).length}</span></button>`).join("")||`<div class="muted">No places yet. Add one under Places.</div>`}</div></div>`);});
ASUI.action("move-to",el=>{AS.moveItem(el.dataset.id,el.dataset.loc);closeModal();toast("Moved to "+AS.locationLabel(AS.location(el.dataset.loc)),"ok");});
ASUI.action("move-scan",el=>{const id=el.dataset.id;closeModal();ASUI.openScan&&ASUI.openScan(code=>{const c=AS.parseCode(code);const l=c.kind==="location"&&AS.byTag(c.tag);
  if(!l){toast(c.kind==="gear"?"That's a Gear Cage label":"That isn't a place label","bad");return false;}
  AS.moveItem(id,l.id);toast("Moved to "+AS.locationLabel(l),"ok");return true;});});

/* edit */
function editForm(i){const v=(k)=>esc(i[k]??"");
  const subs=AS.list("subtype",i.type);
  const checks=(name,vals,cur)=>vals.map(x=>`<label class="pick small"><input type="checkbox" name="${name}" value="${esc(x.value)}" ${(cur||[]).includes(x.value)?"checked":""}><span>${x.swatch?`<span class="swatch" style="background:${esc(x.swatch)}"></span>`:""}${esc(x.value)}</span></label>`).join("");
  return `${mh("Edit details")}<form data-form="edit" data-id="${i.id}"><div class="mb">
    <label class="f">Name<input class="input" name="name" value="${v("name")}" required></label>
    <div class="grid2"><label class="f">Type<select class="input" name="type">${AS.TYPES.map(([k,t])=>`<option value="${k}" ${i.type===k?"selected":""}>${t}</option>`).join("")}</select></label>
    <label class="f">Sub-type<input class="input" name="subtype" value="${v("subtype")}" list="subs"><datalist id="subs">${subs.map(s=>`<option value="${esc(s.value)}">`).join("")}</datalist></label></div>
    <div class="f">Colours<div class="picks">${checks("colours",AS.list("colour"),i.colours)}</div></div>
    <div class="f">Period / style<div class="picks">${checks("periods",AS.list("period"),i.periods)}</div></div>
    <div class="grid2"><label class="f">Size / shade <span class="small muted">(costumes, make-up)</span><input class="input" name="size" value="${v("size")}" list="sizes"><datalist id="sizes">${["XS","S","M","L","XL","XXL","Free size","Child"].map(s=>`<option value="${s}">`).join("")}</datalist></label>
    <label class="f">Quantity<input class="input" name="quantity" type="number" min="1" value="${i.quantity||1}"></label></div>
    <div class="grid2"><label class="f">Condition<select class="input" name="condition">${Object.entries(AS.CONDITION).map(([k,t])=>`<option value="${k}" ${i.condition===k?"selected":""}>${t}</option>`).join("")}</select></label>
    <label class="f">Cost <span class="small muted">(optional)</span><input class="input" name="cost" type="number" min="0" step="any" value="${v("cost")}"></label></div>
    <label class="f">Tags <span class="small muted">(comma between them)</span><input class="input" name="tags" value="${esc((i.tags||[]).join(", "))}"></label>
    <label class="f">Notes<textarea class="input" name="notes" rows="3">${v("notes")}</textarea></label>
  </div><div class="mf"><button type="button" class="btn" data-act="close-modal">Cancel</button><button class="btn primary">Save details</button></div></form>`;}
ASUI.action("edit-open",el=>modal(editForm(AS.item(el.dataset.id))));
ASUI.form("edit",(f,fd)=>{const g=n=>String(fd.get(n)??"").trim();
  if(!g("name")){toast("Give it a short name, e.g. Red silk saree","bad");return;}
  AS.saveDetails(f.dataset.id,{name:g("name"),type:g("type"),subtype:g("subtype"),colours:fd.getAll("colours"),periods:fd.getAll("periods"),size:g("size"),
    quantity:Math.max(1,parseInt(g("quantity"),10)||1),condition:g("condition"),cost:g("cost")===""?null:Number(g("cost")),
    tags:[...new Set(g("tags").split(",").map(t=>t.trim().toLowerCase()).filter(Boolean))],notes:g("notes")});
  closeModal();toast("Details saved","ok");});

/* photos */
ASUI.action("photo-pick",el=>{photoIdx=Number(el.dataset.n);ASUI.render();});
ASUI.action("photo-add",async el=>{const id=el.dataset.id;const f=await ASPhotos.pick();if(!f)return;toast("Saving photo…");
  const r=await ASPhotos.attach(id,f);if(r.ok){photoIdx=(AS.item(id).photos||[]).length-1;toast("Photo saved","ok");}else toast("Couldn't save the photo: "+r.message,"bad");});
ASUI.action("photo-del",async el=>{const r=await St.removeItemPhoto(AS.item(el.dataset.id),photoIdx);toast(r.ok?"Photo removed":"Couldn't remove it: "+r.message,r.ok?"ok":"bad");});
ASUI.action("item-print",el=>ASUI.printLabels([AS.item(el.dataset.id)],ASUI.stickerLayout()));   // a sticker, never the big shelf sign
ASUI.action("open-noplace",()=>{UI.state.tidyTab="noplace";ASUI.go("tidy");});
ASUI.action("item-del",el=>{St.remove("art_items",el.dataset.id);toast("Deleted","ok");ASUI.go("find");});
})();
