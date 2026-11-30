/* Photos: read the picked image, make a 1200 px photo and a 300 px square thumbnail on the phone, then upload both.
   Compressing first keeps hundreds of items well inside Supabase's free 1 GB of photo storage. */
(function(){
"use strict";
const FULL=1200, THUMB=300;
async function loadImage(file){
  if(window.createImageBitmap){try{return await createImageBitmap(file,{imageOrientation:"from-image"});}catch(e){}}
  return await new Promise((res,rej)=>{const img=new Image();img.onload=()=>res(img);img.onerror=()=>rej(new Error("This browser can't read that file. Use a JPEG or PNG photo."));img.src=URL.createObjectURL(file);});}
function drawTo(img,max,square){const w=img.width,h=img.height;let sx=0,sy=0,sw=w,sh=h;if(square){const s=Math.min(w,h);sx=(w-s)/2;sy=(h-s)/2;sw=sh=s;}
  const k=Math.min(1,max/Math.max(sw,sh));const c=document.createElement("canvas");c.width=Math.round(sw*k);c.height=Math.round(sh*k);
  const ctx=c.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,sx,sy,sw,sh,0,0,c.width,c.height);return c;}
const toBlob=(c,q)=>new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej(new Error("Couldn't process that photo")),"image/jpeg",q));
async function compress(file){
  if(!file||!/^image\//.test(file.type||""))throw new Error("That isn't a photo. Choose a JPEG or PNG.");
  const img=await loadImage(file);
  return{full:await toBlob(drawTo(img,FULL,false),0.8),thumb:await toBlob(drawTo(img,THUMB,true),0.78)};}
function pick(){return new Promise(res=>{const inp=document.createElement("input");inp.type="file";inp.accept="image/*";inp.setAttribute("capture","environment");inp.style.display="none";
  document.body.appendChild(inp);let done=false;const fin=f=>{if(done)return;done=true;inp.remove();res(f||null);};
  inp.addEventListener("change",()=>fin(inp.files&&inp.files[0]));inp.addEventListener("cancel",()=>fin(null));inp.click();});}
async function attachTo(table,id,file){const St=window.ASStore;const it=St.S[table]&&St.S[table].get(id);if(!it)return{ok:false,message:table==="art_locations"?"place not found":"item not found"};
  if(table==="art_locations"&&(it.photos||[]).length>=4)return{ok:false,message:"A place can have up to 4 photos"};
  if(St.S.mode==="live"&&!navigator.onLine)return{ok:false,message:"Adding a photo needs a connection. Try again when you're online."};
  try{const {full,thumb}=await compress(file);return await St.uploadPhoto(table,it,full,thumb);}
  catch(e){return{ok:false,message:e.message||"Couldn't read that photo"};}}
const attach=(itemId,file)=>attachTo("art_items",itemId,file);
window.ASPhotos={compress,pick,attach,attachTo};
})();
