/* Art Store rules: search, near matches, duplicate checks, reading QR codes, and the small changes screens make.
   Screens call these; these call the store. Nothing here touches the page. */
(function(){
"use strict";
const St=window.ASStore, S=St.S;

const TYPES=[["costume","Costume"],["prop","Prop"],["tool","Tool"],["makeup","Make-up"],["set_piece","Set piece"],["supplies","Supplies"]];
const TYPE_LABEL=Object.fromEntries(TYPES);
const STATUS={in_store:["In store","ok"],on_shoot:["On a shoot","acc"],cleaning_repair:["Cleaning / repair","warn"],lent:["Lent out","warn"],gone:["Gone",""]};
const CONDITION={good:"Good",worn:"Worn",needs_repair:"Needs repair"};
const KINDS=["cupboard","rack","shelf","area","box","bag"];
const KIND_LABEL={cupboard:"Cupboard",rack:"Rack",shelf:"Shelf",area:"Area",box:"Box",bag:"Bag"};
const MOVABLE=["box","bag"];   // boxes and bags can move and go out on shoots; the rest stay put
const isMovable=l=>!!l&&MOVABLE.includes(l.kind);
const USE={storage:"Storage",kit:"Kit"};
const BOX_STATUS={in_store:STATUS.in_store,on_shoot:STATUS.on_shoot};
const PHOTO_MAX=4, NEAR_THRESHOLD=6, NEAR_LIMIT=8;

/* ---------- lookups ---------- */
const items=()=>[...S.art_items.values()];
const item=id=>S.art_items.get(id)||null;
const locations=()=>[...S.art_locations.values()].sort((a,b)=>(a.room||"").localeCompare(b.room||"")||(a.name||"").localeCompare(b.name||"",undefined,{numeric:true}));
const location=id=>S.art_locations.get(id)||null;
const live=()=>items().filter(i=>i.status!=="gone");
const parentOf=l=>l&&isMovable(l)&&l.parent_id?location(l.parent_id):null;
const roomOf=l=>{const p=parentOf(l);return p?p.room:(l?l.room:"");};
const offsiteOf=l=>{const p=parentOf(l);return p?!!p.offsite:!!(l&&l.offsite);};
const itemsAt=id=>live().filter(i=>i.location_id===id);
const locationLabel=l=>{if(!l)return"No place yet";const p=parentOf(l);
  return `${offsiteOf(l)?"Off-site: ":""}${roomOf(l)} › ${p?p.name+" › ":""}${l.name}`;};
const rooms=()=>[...new Set(locations().map(roomOf).filter(Boolean))];
/* an item in a box that is out on a shoot is out too, unless it has a status of its own (lent, cleaning, gone) */
function statusOf(i){const b=i&&location(i.location_id);
  if(i&&i.status==="in_store"&&isMovable(b)&&b.status&&b.status!=="in_store")return{status:b.status,note:b.status_note||"",since:b.status_since,box:b};
  return{status:(i&&i.status)||"in_store",note:(i&&i.status_note)||"",since:i&&i.status_since,box:null};}

/* ---------- words ---------- */
const norm=s=>String(s??"").normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/\s+/g," ").trim();
/* simple plurals: dresses→dress, accessories→accessory, boxes→box, sarees→saree, lamps→lamp (glass, dress, bus stay as they are) */
function stem(w){if(w.length<4)return w;
  if(/ies$/.test(w))return w.slice(0,-3)+"y";
  if(/(ss|x|z|ch|sh)es$/.test(w))return w.slice(0,-2);
  if(/(ss|us|is)$/.test(w))return w;
  return w.endsWith("s")?w.slice(0,-1):w;}
const words=s=>norm(s).split(/[^a-z0-9]+/).filter(Boolean).map(stem);
const itemWords=i=>words([i.name,i.subtype,(i.tags||[]).join(" "),i.notes,(i.colours||[]).join(" "),(i.periods||[]).join(" "),i.tag,TYPE_LABEL[i.type]].join(" "));
const hits=(qw,ws)=>qw.every(q=>ws.some(w=>w.startsWith(q)));
const shares=(a,b)=>(a||[]).some(x=>(b||[]).includes(x));
const newest=(a,b)=>String(b.updated_at||"").localeCompare(String(a.updated_at||""));

function search(p){p=p||{};const qw=words(p.q);
  const out=items().filter(i=>{
    if(p.status){if(statusOf(i).status!==p.status)return false;}else if(i.status==="gone")return false;
    if(p.type&&i.type!==p.type)return false;
    if(p.colours&&p.colours.length&&!shares(i.colours,p.colours))return false;
    if(p.periods&&p.periods.length&&!shares(i.periods,p.periods))return false;
    if(p.size&&norm(i.size)!==norm(p.size))return false;
    if(p.locationId&&i.location_id!==p.locationId)return false;
    if(p.room){const l=location(i.location_id);if(!l||norm(roomOf(l))!==norm(p.room))return false;}
    return !qw.length||hits(qw,itemWords(i));
  });
  const rank=i=>qw.length&&hits(qw,words(i.name))?0:1;
  return out.sort((a,b)=>rank(a)-rank(b)||newest(a,b));
}
function nearMatches(p,results){p=p||{};results=results||[];
  if(results.length>=NEAR_THRESHOLD)return[];
  const qw=words(p.q),seen=new Set(results.map(r=>r&&r.id));
  const subs=new Set([p.subtype,...results.map(r=>r&&r.subtype)].filter(Boolean));
  return live().filter(i=>!seen.has(i.id)&&(!p.type||i.type===p.type)).map(i=>{
    const ws=itemWords(i);let s=0;
    (p.colours||[]).forEach(c=>{if((i.colours||[]).includes(c))s+=2;});
    (p.periods||[]).forEach(c=>{if((i.periods||[]).includes(c))s+=2;});
    qw.forEach(q=>{if(ws.some(w=>w.startsWith(q)))s+=2;});
    if(i.subtype&&subs.has(i.subtype))s+=1;
    return{i,s};
  }).filter(x=>x.s>0).sort((a,b)=>b.s-a.s||newest(a.i,b.i)).slice(0,NEAR_LIMIT).map(x=>x.i);
}
function similarName(a,b){const A=new Set(words(a)),B=new Set(words(b));if(!A.size||!B.size)return false;
  const inter=[...A].filter(x=>B.has(x)).length;
  if(inter===A.size||inter===B.size)return true;
  return inter/(A.size+B.size-inter)>=0.5;}
const samePlace=(i,locId)=>locId?i.location_id===locId:!location(i.location_id);   // no place: compare with other unplaced items
const possibleDuplicates=(d,exceptId)=>live().filter(i=>i.id!==exceptId&&samePlace(i,d.location_id)&&i.type===d.type&&similarName(i.name,d.name));

/* ---------- codes on labels ---------- */
const ITEM_PRE=Object.values(St.ITEM_PREFIX).concat("ART"), PLACE_PRE=Object.values(St.KIND_PREFIX).concat("LOC");
function parseCode(raw){let s=String(raw??"").trim().toUpperCase();
  if(s.startsWith("GC:"))return{kind:"gear",tag:s.slice(3)};
  if(s.startsWith("AS:"))s=s.slice(3);
  const m=s.match(/^([A-Z]{3})-?(\d+)$/);   // typed codes may skip the dash: PRP0042
  const t=m&&m[1]+"-"+m[2].padStart(4,"0");   // PRP42 → PRP-0042
  if(m&&ITEM_PRE.includes(m[1]))return{kind:"item",tag:t};
  if(m&&PLACE_PRE.includes(m[1]))return{kind:"location",tag:t};
  if(/^[A-Z]{3}-?\d{3,}/.test(s))return{kind:"gear",tag:s};
  return{kind:"unknown",tag:s};}
function byTag(tag){const t=String(tag||"").trim().toUpperCase();if(!t)return null;
  return items().find(i=>i.tag===t)||locations().find(l=>l.tag===t)||null;}

/* ---------- lists and suggestions ---------- */
function tagSuggestions(prefix,limit){const pre=norm(prefix),n={};
  live().forEach(i=>(i.tags||[]).forEach(t=>{n[t]=(n[t]||0)+1;}));
  return Object.keys(n).filter(t=>norm(t).startsWith(pre)).sort((a,b)=>n[b]-n[a]||a.localeCompare(b)).slice(0,limit||8);}
const list=(kind,parent)=>[...S.art_lists.values()].filter(x=>x.kind===kind&&(kind!=="subtype"||x.parent===(parent||""))).sort((a,b)=>(a.sort||0)-(b.sort||0)||a.value.localeCompare(b.value));
const swatch=c=>{const x=list("colour").find(l=>l.value===c);return x?x.swatch:"";};

/* ---------- tidy up ---------- */
const tidy=()=>({needsDetails:live().filter(i=>i.needs_details),noPhoto:live().filter(i=>!(i.photos||[]).length),
  noPlace:live().filter(i=>!location(i.location_id)),
  emptyPlaces:locations().filter(l=>!itemsAt(l.id).length&&!boxesIn(l.id).length)});

/* ---------- changes screens make ---------- */
function setStatus(id,status,note){if(!item(id)||!STATUS[status])return;
  St.patch("art_items",id,{status,status_note:note||"",status_since:St.nowISO()});St.log("status",{item_id:id,note:STATUS[status][0]+(note?": "+note:"")});}
function moveItem(id,locationId){if(!item(id))return;St.patch("art_items",id,{location_id:locationId});St.log("moved",{item_id:id,location_id:locationId,note:locationLabel(location(locationId))});}
function saveDetails(id,fields){if(!item(id))return;St.patch("art_items",id,Object.assign({},fields,{needs_details:false}));St.log("edited",{item_id:id});}
/* ---------- catalogue mode ---------- */
function catalogueSave(d){
  const row=St.insert("art_items",{name:String(d.name||"").trim(),type:d.type,subtype:d.subtype||"",colours:d.colours||[],periods:d.periods||[],
    tags:d.tags||[],size:d.size||"",quantity:Math.max(1,parseInt(d.quantity,10)||1),condition:"good",location_id:d.location_id||null,
    status:"in_store",status_note:"",needs_details:true,photos:[],notes:"",created_by:S.me&&S.me.id});
  St.log("created",{item_id:row.id,location_id:row.location_id});return row;}
const sameDay=(a,b)=>{const x=new Date(a),y=new Date(b);return x.getFullYear()===y.getFullYear()&&x.getMonth()===y.getMonth()&&x.getDate()===y.getDate();};
function catalogueCounts(locId,userId){const now=new Date();
  return{here:live().filter(i=>samePlace(i,locId)).length,todayByMe:items().filter(i=>!i.example&&i.created_by===userId&&i.created_at&&sameDay(i.created_at,now)).length};}

function deletePlace(id){const l=location(id);if(!l)return{ok:false,message:"That place isn't in the art store"};
  const isAdmin=S.me&&S.me.role==="admin";if(!isAdmin)return{ok:false,message:"Only an admin can delete places"};
  const n=items().filter(i=>i.location_id===id).length;   // gone items still point here, so they count too
  if(n)return{ok:false,message:`Move the ${n} item${n>1?"s":""} first`};
  const b=locations().filter(x=>x.parent_id===id).length;
  if(b)return{ok:false,message:`Move the ${b} ${b>1?"boxes or bags":"box or bag"} on it first`};
  St.remove("art_locations",id);return{ok:true};}

/* ---------- boxes and bags ---------- */
function setBoxStatus(id,status,note){const b=location(id);note=String(note||"").trim();
  if(!isMovable(b))return{ok:false,message:"Only boxes and bags go out on shoots"};
  if(!BOX_STATUS[status])return{ok:false,message:"A box is either in store or on a shoot"};
  if(status==="on_shoot"&&!note)return{ok:false,message:"Add the shoot name"};
  if(status==="on_shoot"){const inside=itemsAt(id).filter(i=>i.status==="in_store");   // lent or at the cleaner: not physically in the box   // what should come back, kept with the box while it is out
    St.patch("art_locations",id,{status,status_note:note,status_since:St.nowISO(),packed:inside.map(i=>({id:i.id,tag:i.tag||"",name:i.name}))});
    St.log("status",{location_id:id,note:`On a shoot: ${note}. Packed ${inside.length}: ${inside.map(i=>i.name).join(", ")||"nothing"}`});}
  else{St.patch("art_locations",id,{status:"in_store",status_note:"",status_since:St.nowISO(),packed:[]});St.log("status",{location_id:id,note:"Back in store"});}
  return{ok:true};}
function packedCheck(id){const b=location(id);const packed=(b&&b.packed)||[];const ids=new Set(packed.map(p=>p.id));
  return{rows:packed.map(p=>{const it=item(p.id);return Object.assign({},p,{item:it,here:!!it&&it.location_id===id&&it.status!=="gone"});}),
    added:itemsAt(id).filter(i=>!ids.has(i.id))};}
function moveBox(id,parentId){const b=location(id),p=location(parentId);
  if(!isMovable(b))return{ok:false,message:"Only boxes and bags can move"};
  if(!p||isMovable(p))return{ok:false,message:"A box or bag can only sit in a fixed place"};
  St.patch("art_locations",id,{parent_id:p.id,room:p.room,offsite:!!p.offsite});St.log("moved",{location_id:id,note:locationLabel(p)});return{ok:true};}
/* labels: remember when each was last printed, so a batch can print only the new ones (reprinting is always allowed) */
function markPrinted(list){const at=St.nowISO(),by={art_items:[],art_locations:[]};
  (list||[]).forEach(x=>{if(x&&x.tag)by[S.art_locations.has(x.id)?"art_locations":"art_items"].push(x.id);});
  Object.entries(by).forEach(([table,ids])=>St.patchMany(table,ids,{label_printed_at:at}));}
const boxesIn=id=>locations().filter(l=>l.parent_id===id&&isMovable(l));

window.AS={markPrinted,deletePlace,KIND_LABEL,MOVABLE,isMovable,USE,BOX_STATUS,roomOf,parentOf,statusOf,setBoxStatus,packedCheck,moveBox,boxesIn,catalogueSave,catalogueCounts,TYPES,TYPE_LABEL,STATUS,CONDITION,KINDS,PHOTO_MAX,NEAR_THRESHOLD,NEAR_LIMIT,
  items,item,locations,location,itemsAt,locationLabel,rooms,norm,words,search,nearMatches,similarName,possibleDuplicates,
  parseCode,byTag,tagSuggestions,list,swatch,tidy,setStatus,moveItem,saveDetails};
})();
