const decode=b=>createImageBitmap(b);
async function bigPhoto(){const c=document.createElement("canvas");c.width=3000;c.height=2000;const x=c.getContext("2d");x.fillStyle="#c33";x.fillRect(0,0,3000,2000);
  const b=await new Promise(r=>c.toBlob(r,"image/png"));return new File([b],"p.png",{type:"image/png"});}
test("compress makes a 1200 px photo and a 300 px square thumbnail",async()=>{
  const {full,thumb}=await ASPhotos.compress(await bigPhoto());
  const f=await decode(full),t=await decode(thumb);
  eq([f.width,f.height],[1200,800]);eq([t.width,t.height],[300,300]);eq(full.type,"image/jpeg");eq(thumb.type,"image/jpeg");});
test("compress refuses a file that isn't a photo",async()=>{
  let msg="";try{await ASPhotos.compress(new File(["x"],"a.txt",{type:"text/plain"}));}catch(e){msg=e.message;}
  eq(msg,"That isn't a photo. Choose a JPEG or PNG.");});
test("attach uploads through the store",async()=>{const r=await ASPhotos.attach("i3",await bigPhoto());eq(r.ok,true);eq(AS.item("i3").photos.length,1);});
