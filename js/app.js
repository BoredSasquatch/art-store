/* Art Store shell: routing, sign-in screens, the page frame, and small helpers every screen uses.
   Screens live in js/views/*.js and register themselves with ASUI.register(name, render). */
(function(){
"use strict";
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const St=()=>window.ASStore, S=()=>window.ASStore&&window.ASStore.S;

const IC={
  find:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
  cat:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
  scan:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><path d="M7 12h10"/></svg>',
  places:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16v5H4zM4 9v11h16V9M9 14h6"/></svg>',
  more:'<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
  ph:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M21 17l-5-5-8 7"/></svg>'
};

const VIEWS={}, ACTS={}, FORMS={};
const NAV_OF={item:"find",place:"places",tidy:"more",labels:"more"};
const UI={v:"find",routeId:null,state:{},IC};
let chromeBuilt=false, started=false;

function register(name,fn){VIEWS[name]=fn;}
function action(name,fn){ACTS[name]=fn;}
function form(name,fn){FORMS[name]=fn;}
function toast(msg,kind){const box=$("#toasts");if(!box)return;const t=document.createElement("div");t.className="toast "+(kind||"");t.textContent=msg;box.appendChild(t);
  while(box.children.length>3)box.firstChild.remove();setTimeout(()=>t.remove(),kind==="bad"?4500:2800);}
const chip=(txt,k)=>`<span class="chip ${k||""}">${esc(txt)}</span>`;
const me=()=>{const s=S();return s&&s.me;};
const canWrite=()=>{const m=me();return !!m&&(m.role==="admin"||m.role==="crew");};
const isAdmin=()=>{const m=me();return !!m&&m.role==="admin";};

/* photos and tiles, shared by every screen that lists items */
function photoHTML(i,cls){const ph=i&&(i.photos||[])[0];
  return ph?`<img class="${cls||"tile-img"}" src="${esc(St().photoUrl(ph,true))}" alt="" loading="lazy">`:`<span class="${cls||"tile-img"} ph" aria-hidden="true">${IC.ph}</span>`;}
function statusBadge(i){const st=i&&AS.statusOf(i);if(!st||st.status==="in_store")return"";const x=AS.STATUS[st.status]||["",""];return `<span class="badge ${x[1]}">${esc(x[0])}</span>`;}   // includes the box's status
function tileHTML(i){return `<a class="tile" data-type="${esc(i.type)}" href="#item-${esc(i.id)}">${photoHTML(i)}${statusBadge(i)}<span class="tile-cat">${esc(AS.TYPE_LABEL[i.type]||"")}</span>
  <span class="tile-t"><b>${esc(i.name)}</b><span class="small muted">${esc(AS.locationLabel(AS.location(i.location_id)))}</span>${i.quantity>1?`<span class="small muted">× ${i.quantity}</span>`:""}</span></a>`;}
const gridHTML=list=>`<div class="grid">${list.map(tileHTML).join("")}</div>`;
const tagText=t=>t||"Tag pending";

function modal(html){const m=$("#modal");m.innerHTML=`<div class="modal" role="dialog" aria-modal="true">${html}</div>`;m.hidden=false;const f=m.querySelector("[autofocus]");if(f)f.focus();}
function closeModal(){const m=$("#modal");m.hidden=true;m.innerHTML="";}
const mh=t=>`<div class="mh"><h2>${esc(t)}</h2><button class="btn small" data-act="close-modal">Close</button></div>`;

function route(){const h=decodeURIComponent((location.hash||"").slice(1));const m=h.match(/^(item|place)-(.+)$/);
  if(m){UI.v=m[1];UI.routeId=m[2];}else{UI.v=VIEWS[h]?h:"find";UI.routeId=null;}
  render();}
function go(h){if(location.hash==="#"+h)route();else location.hash=h;}
let rq=false;function schedule(){if(rq)return;rq=true;requestAnimationFrame(()=>{rq=false;render();});}

function signInHTML(){const s=S();return `<div class="signin"><div class="card">
  <img class="logo-colour" src="assets/logo-colour.png" alt="Kehelmala, inspired storytelling" style="display:var(--logo-colour)"><img class="logo-white" src="assets/logo-white.png" alt="" style="display:var(--logo-white)">
  <h1>Art Store</h1><div class="muted">Sign in with your Kehelmala Microsoft 365 account.</div>
  <button class="btn primary big" data-act="signin-ms">Sign in with Microsoft</button>
  ${s&&s.error?`<div class="small" style="color:var(--bad)">${esc(s.error)}</div>`:""}</div></div>`;}
function pendingHTML(){const m=me();const off=m.role==="disabled";return `<div class="signin"><div class="card"><img src="assets/logo-colour.png" alt="Kehelmala" style="display:var(--logo-colour)"><img src="assets/logo-white.png" alt="" style="display:var(--logo-white)">
  <h1>${off?"Access removed":"Waiting for approval"}</h1>
  <div class="muted">${off?"Your access has been turned off. Ask the studio admin if this is a mistake.":`You're signed in as ${esc(m.email||m.name)}. An admin can approve you in Gear Cage under More → People.`}</div>
  <button class="btn" data-act="recheck">Check again</button><button class="btn" data-act="signout">Sign out</button></div></div>`;}
function chromeHTML(){
  const tab=(h,ic,t)=>`<a href="#${h}" data-nav="${h}">${IC[ic]}<span>${t}</span></a>`;
  return `<header class="top"><div class="wrap"><div class="top-row">
    <a class="brand" href="#find"><img class="logo-colour" src="assets/logo-colour.png" alt="Kehelmala, inspired storytelling"><img class="logo-white" src="assets/logo-white.png" alt="Kehelmala, inspired storytelling">
      <div class="app"><b>Art Store</b><span>Art department inventory</span></div></a>
    <nav class="desk">${["find:Find","catalogue:Catalogue","places:Places","tidy:Tidy up"].map(x=>{const[h,t]=x.split(":");return`<a href="#${h}" data-nav="${h}">${t}</a>`;}).join("")}
      <a href="#more" data-nav="more">More</a></nav>
    <span id="sync"></span>
    <button class="btn primary small" data-act="scan" style="min-height:38px">${IC.scan} Scan</button>
  </div></div></header>
  <div class="wrap" id="banners"></div>
  <main class="wrap" id="view"></main>
  <nav class="tabbar">${tab("find","find","Find")}${tab("catalogue","cat","Catalogue")}
    <button class="scanbtn" data-act="scan" aria-label="Scan a QR label"><span class="c">${IC.scan}</span></button>
    ${tab("places","places","Places")}${tab("more","more","More")}</nav>`;
}
function syncHTML(){const s=S();const n=s.outbox?s.outbox.length:0;let cls="",t="Synced";
  if(s.mode==="demo"){cls="wait";t="Demo mode";}
  else if(!s.online){cls="off";t=n?`Offline · ${n} waiting`:"Offline";}
  else if(s.syncing){cls="wait";t="Syncing…";}
  else if(n){cls="wait";t=`${n} waiting`;}
  return `<span id="sync" class="sync ${cls}" title="${esc(t)}"><i></i><span class="t">${esc(t)}</span></span>`;}
function bannersHTML(){const s=S();let h="";
  if(s.mode==="demo")h+=`<div class="banner"><div class="grow"><b>Demo mode.</b> Example items, saved on this device only.</div></div>`;
  if(s.storageFull)h+=`<div class="banner bad"><div class="grow"><b>This phone's storage is full.</b> Stay online and keep the app open until changes sync, or they could be lost.</div></div>`;
  if(s.error)h+=`<div class="banner bad"><div class="grow">${esc(s.error)}</div></div>`;
  if(s.failed&&s.failed.length)h+=`<div class="banner bad"><div class="grow">${s.failed.length} change${s.failed.length>1?"s":""} couldn't be saved to the server. ${esc(s.failed[0].message||"")}</div><button class="btn small" data-act="clear-failed">Dismiss</button></div>`;
  return h;}
function vMore(){return `<h1 class="ptitle">More</h1><div class="panel stack">
  <a class="row click" href="#tidy"><div class="grow"><b>Tidy up</b><div class="small muted">Items missing details or photos, and empty places</div></div></a>
  <a class="row click" href="#labels"><div class="grow"><b>Print QR labels</b><div class="small muted">For racks, shelves, boxes and bags, and items that can carry a sticker</div></div></a>
  <a class="row click" href="../gear-cage/#people"><div class="grow"><b>Manage people (in Gear Cage)</b><div class="small muted">Approve interns and crew. One approval covers both apps.</div></div></a>
  ${S().mode==="live"?`<button class="row click" data-act="signout"><div class="grow" style="text-align:left"><b>Sign out</b><div class="small muted">${esc((me()||{}).email||"")}</div></div></button>`:""}</div>`;}
register("more",vMore);

function render(){
  if(window.AS_TEST)return;   // the test page checks views directly
  const app=$("#app"), s=S();
  if(!app||!s||!s.loaded)return;
  if(s.mode==="live"&&!s.me){chromeBuilt=false;app.innerHTML=signInHTML();return;}
  if(s.me&&(s.me.role==="pending"||s.me.role==="disabled")){chromeBuilt=false;app.innerHTML=pendingHTML();return;}
  if(!chromeBuilt){app.innerHTML=chromeHTML();chromeBuilt=true;}
  document.body.classList.toggle("ro",!canWrite());
  const ae=document.activeElement;let fid=null,sel=null;
  if(ae&&ae.id&&ae.closest&&ae.closest("#view")){fid=ae.id;try{sel=[ae.selectionStart,ae.selectionEnd];}catch(e){}}
  const nav=NAV_OF[UI.v]||UI.v;
  document.querySelectorAll("[data-nav]").forEach(a=>a.classList.toggle("on",a.dataset.nav===nav));
  $("#sync").outerHTML=syncHTML();
  $("#banners").innerHTML=bannersHTML();
  let html="";try{html=(VIEWS[UI.v]||VIEWS.find||(()=>""))();}catch(e){console.error(e);html=`<div class="panel empty">Something went wrong showing this page. ${esc(e.message)}</div>`;}
  $("#view").innerHTML=html;
  if(fid){const el=document.getElementById(fid);if(el){el.focus({preventScroll:true});if(sel&&el.setSelectionRange&&sel[0]!=null){try{el.setSelectionRange(sel[0],sel[1]);}catch(e){}}}}
}

/* events: buttons carry data-act, forms data-form, filter inputs data-ui (stored in UI.state) */
document.addEventListener("click",e=>{
  if(e.target.id==="modal"){closeModal();return;}
  const el=e.target.closest("[data-act]");if(!el)return;const a=el.dataset.act;
  if(el.dataset.confirm&&!confirm(el.dataset.confirm))return;
  if(a==="close-modal"){closeModal();if(el.tagName!=="A")e.preventDefault();return;}
  if(a==="signin-ms"){St().signInMicrosoft();return;}
  if(a==="signout"){St().signOut();return;}
  if(a==="recheck"){St().recheck&&St().recheck();return;}
  if(a==="clear-failed"){S().failed=[];St().saveFailed&&St().saveFailed();render();return;}
  if(a==="scan"){if(ACTS.scan)ACTS.scan(el,e);return;}
  if(ACTS[a]){e.preventDefault();ACTS[a](el,e);}
});
let uiTimer=0;
document.addEventListener("input",e=>{const t=e.target;if(!t.dataset||!t.dataset.ui)return;
  UI.state[t.dataset.ui]=t.type==="checkbox"?t.checked:t.value;
  clearTimeout(uiTimer);uiTimer=setTimeout(schedule,t.dataset.debounce?Number(t.dataset.debounce):0);});
document.addEventListener("submit",e=>{const f=e.target;const k=f.dataset.form;if(!k||!FORMS[k])return;e.preventDefault();FORMS[k](f,new FormData(f));});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("#modal").hidden)closeModal();});
window.addEventListener("hashchange",()=>{route();window.scrollTo(0,0);});

function start(){if(started)return;started=true;const st=St();if(!st)return;st.on(schedule);route();st.boot&&st.boot();}

window.ASUI={$,esc,toast,chip,go,register,action,form,render,schedule,modal,closeModal,mh,canWrite,isAdmin,me,UI,IC,route,start,bannersHTML,photoHTML,statusBadge,tileHTML,gridHTML,tagText,
  get routeId(){return UI.routeId;}, VIEWS};
})();
