/* Find: the home screen. Search by words and filters; results as a photo grid; near matches before anyone buys. */
(function(){
"use strict";
const {esc,register,UI}=ASUI;
const opt=(v,t,cur)=>`<option value="${esc(v)}" ${cur===v?"selected":""}>${esc(t)}</option>`;
function params(){const s=UI.state;return{q:s.q||"",type:s.type||"",colours:s.colour?[s.colour]:[],periods:s.period?[s.period]:[],
  size:s.type==="costume"?(s.size||""):"",room:s.room||"",status:s.status||""};}
function filtersHTML(p){const s=UI.state;
  const sizes=[...new Set(AS.items().filter(i=>i.type==="costume"&&i.size).map(i=>i.size))].sort();
  return `<div class="filters">
    <select class="input" data-ui="type" aria-label="Type">${opt("","Any type",s.type||"")}${AS.TYPES.map(([k,t])=>opt(k,t,s.type)).join("")}</select>
    <select class="input" data-ui="colour" aria-label="Colour">${opt("","Any colour",s.colour||"")}${AS.list("colour").map(c=>opt(c.value,c.value,s.colour)).join("")}</select>
    <select class="input" data-ui="period" aria-label="Period or style">${opt("","Any period",s.period||"")}${AS.list("period").map(c=>opt(c.value,c.value,s.period)).join("")}</select>
    ${s.type==="costume"?`<select class="input" data-ui="size" aria-label="Size">${opt("","Any size",s.size||"")}${sizes.map(z=>opt(z,z,s.size)).join("")}</select>`:""}
    <select class="input" data-ui="room" aria-label="Where">${opt("","Anywhere",s.room||"")}${AS.rooms().map(r=>opt(r,r,s.room)).join("")}</select>
    <select class="input" data-ui="status" aria-label="Status">${opt("","Not gone",s.status||"")}${Object.entries(AS.STATUS).map(([k,v])=>opt(k,v[0],s.status)).join("")}</select>
    ${Object.keys(s).some(k=>k!=="q"&&s[k])?`<button class="btn small" data-act="find-clear">Clear filters</button>`:""}
  </div>`;}
function vFind(){const p=params();const res=AS.search(p);const near=AS.nearMatches(p,res);
  const searching=p.q||p.type||p.colours.length||p.periods.length||p.room||p.status;
  const swatch=p.colours[0]&&AS.swatch(p.colours[0]);
  let body="";
  if(!AS.items().length)body=`<div class="panel empty">Nothing catalogued yet. <a href="#catalogue">Start cataloguing</a>.</div>`;
  else{
    body+=`<div class="small muted count">${res.length} ${res.length===1?"item":"items"}${searching?" match":""}${swatch?` <span class="swatch" style="background:${esc(swatch)}"></span>`:""}</div>`;
    if(!res.length&&p.q)body+=`<div class="panel empty">Nothing matching "${esc(p.q)}".</div>`;
    else if(!res.length)body+=`<div class="panel empty">Nothing matches these filters.</div>`;
    body+=ASUI.gridHTML(res.slice(0,240));
    if(searching&&near.length)body+=`<section class="near"><h2>${res.length?"You might use instead":"Before you buy, check these:"}</h2>${ASUI.gridHTML(near)}</section>`;
  }
  return `<h1 class="ptitle">Find</h1>
  <div class="searchbar"><input class="input big" id="find-q" type="search" data-ui="q" data-debounce="150" value="${esc(p.q)}" placeholder="Search, e.g. red saree, brass lamp, 1980s" autocomplete="off" aria-label="Search the art store"></div>
  ${filtersHTML(p)}${body}`;}
register("find",vFind);
ASUI.action("find-clear",()=>{UI.state={q:UI.state.q||""};ASUI.render();});
})();
