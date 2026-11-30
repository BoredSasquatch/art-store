/* Catalogue mode, for the first big round of cataloguing.
   Set the place once, then repeat: photo → type → name → quick tags → Save & next. Details can wait for later. */
(function(){
"use strict";
const {esc,register,UI,toast}=ASUI;
const LS_KEY="as-cat-location";
const NONE="none";   // cataloguing before anything has a place
const st=()=>UI.state;
const draftKeys=["catType","catName","catColours","catPeriods","catSize","catTags","catTagInput","catQty","catFile","catSaveAnyway"];
function placeId(){if(st().catLoc===undefined){try{st().catLoc=localStorage.getItem(LS_KEY)||"";}catch(e){st().catLoc="";}}
  return st().catLoc===NONE||AS.location(st().catLoc)?st().catLoc:"";}
const locOf=id=>id===NONE?null:id;
function setPlace(id){st().catLoc=id;try{localStorage.setItem(LS_KEY,id);}catch(e){}}
let previewUrl="",previewFor=null;
function preview(){const f=st().catFile;if(!f)return"";if(previewFor!==f){if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=URL.createObjectURL(f);previewFor=f;}return previewUrl;}
const toggle=(key,v)=>{const a=(st()[key]||[]).slice();const i=a.indexOf(v);if(i<0)a.push(v);else a.splice(i,1);st()[key]=a;};

function placePicker(){
  return `<h1 class="ptitle">Catalogue</h1>
  <div class="panel stack"><b>Where are you cataloguing?</b><div class="small muted">Scan the label on the rack, shelf, box or bag, or pick it below. It stays set until you change it.</div>
    <button class="btn primary big" data-act="cat-scan-place">${ASUI.IC.scan} Scan the place label</button>
    <div class="stack"><button class="row click" data-act="cat-place" data-id="${NONE}"><div class="grow" style="text-align:left"><b>No place yet</b><div class="small muted">Nothing is organised yet: photograph and name things now, give them a place later</div></div><span class="small muted">${AS.tidy().noPlace.length} so far</span></button>${AS.locations().map(l=>`<button class="row click" data-act="cat-place" data-id="${l.id}"><div class="grow" style="text-align:left">${esc(AS.locationLabel(l))}</div><span class="small muted">${AS.itemsAt(l.id).length} here</span></button>`).join("")
      }</div></div>`;}

function vCatalogue(){
  const pid=placeId();if(!pid)return placePicker();const loc=AS.location(locOf(pid));
  const s=st(),me=ASUI.me()||{};const c=AS.catalogueCounts(loc?loc.id:null,me.id);
  const type=s.catType||"",name=s.catName||"";
  const dupes=type&&name.trim()?AS.possibleDuplicates({name,type,location_id:loc?loc.id:null}):[];
  const chipBtn=(act,v,on,sw)=>`<button type="button" class="qchip ${on?"on":""}" data-act="${act}" data-v="${esc(v)}" aria-pressed="${on}">${sw?`<span class="swatch" style="background:${esc(sw)}"></span>`:""}${esc(v)}</button>`;
  const tagSug=AS.tagSuggestions(s.catTagInput||"",6).filter(t=>!(s.catTags||[]).includes(t));
  const retry=s.catRetry&&AS.item(s.catRetry.itemId);
  return `<div class="cat-head">${loc?`<div><span class="small muted">Cataloguing at</span><div class="cat-place">${esc(loc.name)} · ${c.here} here · ${c.todayByMe} today by you</div><div class="small muted">${esc(AS.locationLabel(loc))}</div></div>`
      :`<div><span class="small muted">Cataloguing with no place yet</span><div class="cat-place">${c.here} without a place · ${c.todayByMe} today by you</div><div class="small muted">Give them a place later from Tidy up</div></div>`}
    <button class="btn small" data-act="cat-change-place">Change place</button></div>
  ${retry?`<div class="banner bad"><div class="grow"><b>${esc(retry.name)}</b> was saved without its photo.</div><button class="btn small" data-act="retry-photo">Retry photo</button><button class="btn small" data-act="retry-skip">Skip</button></div>`:""}
  <div class="cat-form">
    <div class="cat-photo">${s.catFile?`<img src="${esc(preview())}" alt="Photo of the new item"><button class="btn small" data-act="cat-photo">Retake</button><button class="btn small" data-act="cat-photo-clear">No photo</button>`
      :`<button class="cat-shot" data-act="cat-photo">${ASUI.IC.cat}<b>Take photo</b><span class="small muted">or skip it and add one later</span></button>`}</div>
    <div class="cat-types">${AS.TYPES.map(([k,t])=>`<button type="button" class="${type===k?"on":""}" data-act="cat-type" data-v="${k}" aria-pressed="${type===k}">${t}</button>`).join("")}</div>
    <label class="f">Name<input class="input big" id="cat-name" data-ui="catName" data-debounce="250" value="${esc(name)}" placeholder="e.g. Red silk saree" autocomplete="off" enterkeyhint="done"></label>
    ${dupes.length?`<div class="dupe"><b>Already catalogued?</b><span class="small muted">This place already has something similar. Check it isn't the same thing.</span>
      <div class="dupe-list">${dupes.slice(0,3).map(i=>`<a href="#item-${esc(i.id)}" class="dupe-item">${ASUI.photoHTML(i,"tile-img")}<span class="small"><b>${esc(i.name)}</b><br>${esc(ASUI.tagText(i.tag))}</span></a>`).join("")}</div>
      <label class="small"><input type="checkbox" data-ui="catSaveAnyway" ${s.catSaveAnyway?"checked":""}> It's a different item, save it anyway</label></div>`:""}
    <div class="f">Colour<div class="picks">${AS.list("colour").map(x=>chipBtn("cat-colour",x.value,(s.catColours||[]).includes(x.value),x.swatch)).join("")}</div></div>
    <div class="f">Period / style<div class="picks">${AS.list("period").map(x=>chipBtn("cat-period",x.value,(s.catPeriods||[]).includes(x.value))).join("")}</div></div>
    ${type==="costume"?`<div class="f">Size<div class="picks">${["XS","S","M","L","XL","Free size","Child"].map(z=>chipBtn("cat-size",z,s.catSize===z)).join("")}</div></div>`:""}
    <div class="f">Tags<div class="picks">${(s.catTags||[]).map(t=>chipBtn("cat-tag-del",t,true)).join("")}</div>
      <div class="tagrow"><input class="input" id="cat-tag" data-ui="catTagInput" value="${esc(s.catTagInput||"")}" placeholder="e.g. wedding, festival" autocomplete="off"><button type="button" class="btn" data-act="cat-tag-add">Add</button></div>
      ${tagSug.length?`<div class="picks">${tagSug.map(t=>chipBtn("cat-tag-pick",t,false)).join("")}</div>`:""}</div>
    <div class="f">Quantity <span class="small muted">(identical things kept together)</span><div class="stepper"><button type="button" class="btn" data-act="cat-qty" data-v="-1" aria-label="One fewer">−</button><b>${Math.max(1,s.catQty||1)}</b><button type="button" class="btn" data-act="cat-qty" data-v="1" aria-label="One more">+</button></div></div>
  </div>
  <div class="cat-save"><button class="btn primary big" data-act="cat-save" ${dupes.length&&!s.catSaveAnyway?"disabled":""}>${dupes.length&&!s.catSaveAnyway?"Check the match above first":"Save & next"}</button></div>`;}
register("catalogue",vCatalogue);

const recheckPlace=id=>{if(id&&id!==NONE&&window.ASStore.refreshPlace)window.ASStore.refreshPlace(id);};
function resetDraft(){draftKeys.forEach(k=>delete st()[k]);}
function catalogueProblem(){const s=st();
  if(!placeId())return"Pick the place first";
  if(!s.catType)return"Pick a type: costume, prop, tool, make-up, set piece or supplies";
  if(!String(s.catName||"").trim())return"Give it a short name, e.g. Red silk saree";
  return"";}
async function catalogueSubmit(){const s=st();const loc=placeId();
  const problem=catalogueProblem();if(problem){toast(problem,"bad");return null;}
  const file=s.catFile;
  const item=AS.catalogueSave({location_id:locOf(loc),type:s.catType,name:s.catName,colours:s.catColours,periods:s.catPeriods,size:s.catType==="costume"?s.catSize:"",tags:s.catTags,quantity:s.catQty});
  resetDraft();ASUI.render();
  recheckPlace(loc);   // pick up what other phones just saved here, for the next duplicate check
  let photo=null;
  if(file){photo=await ASPhotos.attach(item.id,file);
    if(!photo.ok){st().catRetry={itemId:item.id,file};toast("Saved without the photo. Tap Retry photo.","bad");ASUI.render();return{item,photo};}}
  toast(`Saved ${item.name}`,"ok");
  if(window.AS_TEST)return{item,photo};
  setTimeout(()=>{const n=document.getElementById("cat-name");if(n)n.focus();},50);
  return{item,photo};}
ASUI.catalogueSubmit=catalogueSubmit;

const rerender=()=>ASUI.render();
ASUI.action("cat-place",el=>{setPlace(el.dataset.id);recheckPlace(el.dataset.id);rerender();});
setInterval(()=>{if(ASUI.UI.v==="catalogue"&&!document.hidden&&placeId())recheckPlace(placeId());},20000);
ASUI.action("cat-change-place",()=>{setPlace("");rerender();});
ASUI.action("cat-scan-place",()=>ASUI.openScan&&ASUI.openScan(code=>{const c=AS.parseCode(code);
  if(c.kind==="gear"){toast("That's a Gear Cage label","bad");return false;}
  const l=c.kind==="location"&&AS.byTag(c.tag);if(!l){toast("That isn't a place label","bad");return false;}
  setPlace(l.id);rerender();return true;}));
ASUI.action("cat-photo",async()=>{const f=await ASPhotos.pick();if(f){st().catFile=f;rerender();}});
ASUI.action("cat-photo-clear",()=>{delete st().catFile;rerender();});
ASUI.action("cat-type",el=>{st().catType=el.dataset.v;rerender();setTimeout(()=>{const n=document.getElementById("cat-name");if(n&&!n.value)n.focus();},30);});
ASUI.action("cat-colour",el=>{toggle("catColours",el.dataset.v);rerender();});
ASUI.action("cat-period",el=>{toggle("catPeriods",el.dataset.v);rerender();});
ASUI.action("cat-size",el=>{st().catSize=st().catSize===el.dataset.v?"":el.dataset.v;rerender();});
function addTag(t){t=String(t||"").trim().toLowerCase();if(!t)return;const a=(st().catTags||[]).slice();if(!a.includes(t))a.push(t);st().catTags=a;st().catTagInput="";}
ASUI.action("cat-tag-add",()=>{String(st().catTagInput||"").split(",").forEach(addTag);rerender();});
ASUI.action("cat-tag-pick",el=>{addTag(el.dataset.v);rerender();});
ASUI.action("cat-tag-del",el=>{st().catTags=(st().catTags||[]).filter(t=>t!==el.dataset.v);rerender();});
ASUI.action("cat-qty",el=>{st().catQty=Math.max(1,(st().catQty||1)+Number(el.dataset.v));rerender();});
/* On phones the camera reopens for the next item. Browsers only open it inside the tap itself, so check the form first, then open it, then save. */
ASUI.catReopenCamera=()=>!window.AS_TEST&&!!(window.matchMedia&&matchMedia("(pointer:coarse)").matches);
ASUI.action("cat-save",()=>{const problem=catalogueProblem();if(problem){toast(problem,"bad");return;}
  const next=ASUI.catReopenCamera()?ASPhotos.pick():null;
  catalogueSubmit().then(()=>next&&next.then(f=>{if(f){st().catFile=f;rerender();}}));});
ASUI.action("retry-photo",async()=>{const r=st().catRetry;if(!r)return;toast("Saving photo…");const res=await ASPhotos.attach(r.itemId,r.file);
  if(res.ok){delete st().catRetry;toast("Photo saved","ok");}else toast("Still couldn't save the photo: "+res.message,"bad");rerender();});
ASUI.action("retry-skip",()=>{delete st().catRetry;rerender();});
document.addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target&&e.target.id==="cat-tag"){e.preventDefault();String(st().catTagInput||"").split(",").forEach(addTag);rerender();setTimeout(()=>{const t=document.getElementById("cat-tag");if(t)t.focus();},20);}});
})();
/* Enter in the name box saves, unless a possible duplicate is waiting to be checked */
document.addEventListener("keydown",e=>{if(e.key!=="Enter"||!e.target||e.target.id!=="cat-name")return;e.preventDefault();
  ASUI.UI.state.catName=e.target.value;ASUI.render();
  const b=document.querySelector('[data-act="cat-save"]');if(b&&!b.disabled)ASUI.catalogueSubmit();});
