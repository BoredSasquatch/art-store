/* Tidy up: what still needs a proper look after the first round of cataloguing,
   the lists people pick from (admins), and CSV backup / import. */
(function(){
"use strict";
const {esc,register,UI,modal,closeModal,mh,toast}=ASUI;
const St=window.ASStore;
const TABS=[["noplace","No place yet"],["needs","Needs details"],["photo","No photo"],["empty","Empty places"]];

function listsHTML(){
  const sec=(title,kind,parent)=>{const vals=AS.list(kind,parent);
    return `<div class="listbox"><b>${esc(title)}</b><div class="picks">${vals.map((x,n)=>`<span class="qchip">${x.swatch?`<span class="swatch" style="background:${esc(x.swatch)}"></span>`:""}${esc(x.value)}
      ${n?`<button class="mini" data-act="list-up" data-id="${x.id}" aria-label="Move ${esc(x.value)} earlier">↑</button>`:""}<button class="mini" data-act="list-rename" data-id="${x.id}" aria-label="Rename ${esc(x.value)}">✎</button><button class="mini" data-act="list-del" data-id="${x.id}" aria-label="Remove ${esc(x.value)}">×</button></span>`).join("")}</div>
      <form class="tagrow" data-form="list-add" data-kind="${kind}" data-parent="${esc(parent||"")}">${kind==="colour"?`<input type="color" name="swatch" value="#888888" aria-label="Colour swatch" class="swatch-pick">`:""}<input class="input" name="value" placeholder="Add to ${esc(title.toLowerCase())}" required><button class="btn">Add</button></form></div>`;};
  return `<h2>Lists people pick from</h2><div class="small muted">Keep these short so everyone uses the same words. Renaming a value also renames it on every item that uses it.</div>
  <div class="panel stack">${sec("Colours","colour")}${sec("Periods / styles","period")}${AS.TYPES.map(([k,t])=>sec(t+" sub-types","subtype",k)).join("")}</div>`;}

function vTidy(){const t=AS.tidy();const tab=UI.state.tidyTab||"needs";
  const counts={noplace:t.noPlace.length,needs:t.needsDetails.length,photo:t.noPhoto.length,empty:t.emptyPlaces.length};
  const itemRow=i=>`<a class="row click" href="#item-${esc(i.id)}">${ASUI.photoHTML(i,"thumb")}<div class="grow"><b>${esc(i.name)}</b><div class="small muted">${esc(ASUI.tagText(i.tag))} · ${esc(AS.locationLabel(AS.location(i.location_id)))}</div></div></a>`;
  const body=tab==="empty"?t.emptyPlaces.map(l=>`<button class="row click" data-act="place-catalogue" data-id="${l.id}"><div class="grow"><b>${esc(l.name)}</b><div class="small muted">${esc(l.room)} · nothing catalogued yet</div></div><span class="btn small">Catalogue here</span></button>`).join("")
    :(tab==="photo"?t.noPhoto:tab==="noplace"?t.noPlace:t.needsDetails).slice(0,300).map(itemRow).join("");
  return `<h1 class="ptitle">Tidy up</h1>
  <div class="seg tidy-tabs">${TABS.map(([k,l])=>`<button class="${tab===k?"on":""}" data-act="tidy-tab" data-v="${k}">${l} (${counts[k]})</button>`).join("")}</div>
  <div class="panel" style="margin:10px 0 22px">${body||`<div class="empty">Nothing here. Nice work.</div>`}</div>
  <h2>Backup and import</h2><div class="btnrow" style="margin-bottom:22px"><button class="btn" data-act="csv-export">Export CSV</button><button class="btn" data-write data-act="csv-import">Import CSV</button></div>
  ${ASUI.isAdmin()?listsHTML():""}`;}
register("tidy",vTidy);

ASUI.action("tidy-tab",el=>{UI.state.tidyTab=el.dataset.v;ASUI.render();});
ASUI.action("csv-export",()=>{ASCSV.download(`art-store-${new Date().toISOString().slice(0,10)}.csv`,ASCSV.exportItems(AS.items().sort((a,b)=>String(a.tag||"~").localeCompare(String(b.tag||"~")))));});
let pending=null;
ASUI.action("csv-import",()=>{const inp=document.createElement("input");inp.type="file";inp.accept=".csv,text/csv";inp.style.display="none";document.body.appendChild(inp);
  inp.addEventListener("change",async()=>{const f=inp.files&&inp.files[0];inp.remove();if(!f)return;
    const {rows,errors}=ASCSV.parseItems(await f.text());pending=rows;
    modal(`${mh("Import CSV")}<div class="mb"><div><b>${rows.length}</b> row${rows.length===1?"":"s"} ready (${rows.filter(r=>r.id).length} update existing items by tag).</div>
      ${errors.length?`<div class="banner bad"><div class="grow"><b>${errors.length} row${errors.length===1?"":"s"} can't be imported:</b><br>${errors.slice(0,15).map(esc).join("<br>")}${errors.length>15?"<br>…":""}</div></div>
      <div class="small muted">Add any missing places under Places first, then import again. Rows that can't be imported are skipped.</div>`:""}</div>
      <div class="mf"><button class="btn" data-act="close-modal">Cancel</button><button class="btn primary" data-act="csv-import-run" ${rows.length?"":"disabled"}>Import ${rows.length}</button></div>`);});
  inp.click();});
ASUI.action("csv-import-run",()=>{if(!pending)return;const n=ASCSV.importRows(pending);pending=null;closeModal();toast(`Imported ${n} item${n===1?"":"s"}`,"ok");});

/* lists (admin) */
ASUI.form("list-add",(f,fd)=>{const value=String(fd.get("value")||"").trim();if(!value)return;const kind=f.dataset.kind,parent=f.dataset.parent||"";
  if(AS.list(kind,parent).some(x=>AS.norm(x.value)===AS.norm(value))){toast(`${value} is already on the list`,"bad");return;}
  const max=Math.max(0,...AS.list(kind,parent).map(x=>x.sort||0));St.insert("art_lists",{kind,parent,value,swatch:kind==="colour"?String(fd.get("swatch")||""):"",sort:max+1});toast(`Added ${value}`,"ok");});
ASUI.action("list-del",el=>{const x=St.S.art_lists.get(el.dataset.id);if(!x)return;
  const used=AS.items().filter(i=>(x.kind==="colour"?i.colours:x.kind==="period"?i.periods:[i.subtype]).includes(x.value)).length;
  if(!confirm(`Remove ${x.value} from the list?${used?` ${used} item${used>1?"s":""} still use it and will keep it.`:""}`))return;St.remove("art_lists",x.id);});
ASUI.action("list-up",el=>{const x=St.S.art_lists.get(el.dataset.id);const vals=AS.list(x.kind,x.parent);const n=vals.findIndex(v=>v.id===x.id);if(n<1)return;
  vals.forEach((v,k)=>{const want=k===n?n:k===n-1?n+1:k+1;if((v.sort||0)!==want)St.patch("art_lists",v.id,{sort:want});});});
ASUI.action("list-rename",el=>{const x=St.S.art_lists.get(el.dataset.id);const nv=(prompt(`Rename ${x.value} to:`,x.value)||"").trim();if(!nv||nv===x.value)return;
  St.patch("art_lists",x.id,{value:nv});const field=x.kind==="colour"?"colours":x.kind==="period"?"periods":"subtype";
  let n=0;AS.items().forEach(i=>{if(field==="subtype"){if(i.subtype===x.value&&i.type===x.parent){St.patch("art_items",i.id,{subtype:nv});n++;}}
    else if((i[field]||[]).includes(x.value)){St.patch("art_items",i.id,{[field]:i[field].map(v=>v===x.value?nv:v)});n++;}});
  toast(`Renamed to ${nv}${n?` on ${n} item${n>1?"s":""}`:""}`,"ok");});
})();
