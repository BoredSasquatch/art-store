/* CSV export (a backup anyone can open in Excel) and import (for any list that turns up later).
   One column layout for both, so an export can be edited and imported back. Lists inside a cell are separated by "; ". */
(function(){
"use strict";
const HEADERS=["Tag","Name","Type","Subtype","Colours","Periods","Tags","Size","Quantity","Condition","Room","Place","Status","Status note","Needs details","Cost","Notes"];
const KEYS=["tag","name","type","subtype","colours","periods","tags","size","quantity","condition","room","place","status","status_note","needs_details","cost","notes"];
const ALIASES={tag:"tag",name:"name",item:"name",type:"type",subtype:"subtype",category:"subtype",colours:"colours",colour:"colours",colors:"colours",color:"colours",
  periods:"periods",period:"periods",style:"periods",periodstyle:"periods",tags:"tags",size:"size",quantity:"quantity",qty:"quantity",condition:"condition",
  room:"room",place:"place",shelf:"place",location:"place",status:"status",statusnote:"status_note",needsdetails:"needs_details",cost:"cost",notes:"notes",note:"notes"};
const cell=v=>{v=v==null?"":String(v);return/[",\n\r;]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;};
const normH=h=>String(h||"").toLowerCase().replace(/[^a-z0-9]/g,"");
const list=v=>String(v||"").split(/[;|]/).map(s=>s.trim()).filter(Boolean);

function exportItems(items){
  const rows=[HEADERS,...items.map(i=>{const l=AS.location(i.location_id)||{};
    return [i.tag||"",i.name,AS.TYPE_LABEL[i.type]||i.type,i.subtype||"",(i.colours||[]).join("; "),(i.periods||[]).join("; "),(i.tags||[]).join("; "),
      i.size||"",i.quantity||1,AS.CONDITION[i.condition]||"",AS.roomOf(l)||"",l.name||"",(AS.STATUS[i.status]||AS.STATUS.in_store)[0],i.status_note||"",
      i.needs_details?"Yes":"No",i.cost==null?"":i.cost,i.notes||""];})];
  return "﻿"+rows.map(r=>r.map(cell).join(",")).join("\r\n");}

function parseCSV(t){t=String(t).replace(/^﻿/,"");const first=t.split(/\r?\n/,1)[0]||"";const cnt=c=>first.split(c).length-1;
  const d=[",",";","\t"].sort((a,b)=>cnt(b)-cnt(a))[0];const rows=[];let row=[],f="",q=false;
  for(let i=0;i<t.length;i++){const c=t[i];
    if(q){if(c==='"'){if(t[i+1]==='"'){f+='"';i++;}else q=false;}else f+=c;}
    else if(c==='"')q=true;else if(c===d){row.push(f);f="";}
    else if(c==="\n"||c==="\r"){if(c==="\r"&&t[i+1]==="\n")i++;row.push(f);rows.push(row);row=[];f="";}
    else f+=c;}
  if(f!==""||row.length){row.push(f);rows.push(row);}
  return rows.filter(r=>r.some(x=>String(x).trim()!==""));}

const pick=(map,v)=>{const n=AS.norm(v);if(!n)return"";for(const [k,label] of Object.entries(map)){const l=Array.isArray(label)?label[0]:label;if(AS.norm(k.replace(/_/g," "))===n||AS.norm(l)===n)return k;}return null;};
function parseItems(text){const all=parseCSV(text);if(!all.length)return{rows:[],errors:["The file is empty"]};
  const cols=all[0].map(h=>ALIASES[normH(h)]||null);const rows=[],errors=[];
  all.slice(1).forEach((r,n)=>{const line=n+2,o={};cols.forEach((k,c)=>{if(k)o[k]=String(r[c]??"").trim();});
    const err=m=>errors.push(`Row ${line}: ${m}`);
    if(!o.name){err("give it a name");return;}
    const type=pick(AS.TYPE_LABEL,o.type);if(!type){err("type must be one of: "+AS.TYPES.map(t=>t[1]).join(", "));return;}
    let location_id=null;
    if(o.room||o.place){const l=AS.locations().find(x=>AS.norm(AS.roomOf(x))===AS.norm(o.room)&&AS.norm(x.name)===AS.norm(o.place));
      if(!l){err(`no place called '${o.place}' in ${o.room}`);return;}location_id=l.id;}
    const status=o.status?pick(AS.STATUS,o.status):"in_store";if(status===null){err(`status '${o.status}' isn't one of: ${Object.values(AS.STATUS).map(s=>s[0]).join(", ")}`);return;}
    const condition=o.condition?pick(AS.CONDITION,o.condition):"good";if(condition===null){err(`condition '${o.condition}' isn't Good, Worn or Needs repair`);return;}
    const cost=o.cost?Number(String(o.cost).replace(/[^\d.\-]/g,"")):null;
    const existing=o.tag&&AS.items().find(i=>i.tag===o.tag.toUpperCase());
    rows.push({id:existing?existing.id:undefined,name:o.name,type,subtype:o.subtype||"",colours:list(o.colours),periods:list(o.periods),tags:list(o.tags).map(t=>t.toLowerCase()),
      size:o.size||"",quantity:Math.max(1,parseInt(o.quantity,10)||1),condition:condition||"good",location_id,status:status||"in_store",status_note:o.status_note||"",
      needs_details:o.needs_details?/^(y|yes|true|1)$/i.test(o.needs_details):true,cost:cost===null||isNaN(cost)?null:cost,notes:o.notes||""});});
  return{rows,errors};}

function importRows(rows){const St=window.ASStore;let n=0;
  rows.forEach(r=>{const row=Object.assign({},r);delete row.id;
    if(r.id&&AS.item(r.id)){St.patch("art_items",r.id,row);St.log("edited",{item_id:r.id,note:"CSV import"});}
    else{const it=St.insert("art_items",Object.assign(row,{photos:[],created_by:St.S.me&&St.S.me.id}));St.log("created",{item_id:it.id,location_id:it.location_id,note:"CSV import"});}
    n++;});
  return n;}
function download(name,text){const blob=new Blob([text],{type:"text/csv;charset=utf-8"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;
  document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},500);}
window.ASCSV={HEADERS,exportItems,parseItems,importRows,download};
})();
