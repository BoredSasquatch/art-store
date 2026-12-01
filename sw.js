/* Keeps the app itself on the phone so it opens with weak signal. Data lives in the app's own offline copy, not here.
   Gear Cage runs on the same web address, so this file only ever touches caches whose names start with "as-".
   Bump VERSION whenever you upload changed files, so phones pick up the new version. */
const VERSION="as-v3";
const PHOTOS="as-photos";   // item photos stay cached across app updates, so they show offline once seen
const SHELL=["./","index.html","config.js","css/app.css","css/art-store.css","js/store.js","js/logic.js","js/photos.js","js/scan.js","js/labels.js","js/csv.js","js/demo.js","js/app.js",
  "js/views/find.js","js/views/item.js","js/views/catalogue.js","js/views/places.js","js/views/tidy.js",
  "assets/logo-colour.png","assets/logo-white.png","assets/icon-192.png","assets/icon-512.png","manifest.webmanifest",
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.min.js","https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.min.js","https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js"];
/* Photos come from supabase.co without CORS, so the browser hands back an opaque response: keep those too */
const cacheablePhoto=r=>!!r&&(r.ok||r.type==="opaque");
const cachesToDelete=names=>names.filter(k=>k.startsWith("as-")&&k!==VERSION&&k!==PHOTOS);

if(typeof self.registration!=="undefined"){
  self.addEventListener("install",e=>{e.waitUntil(caches.open(VERSION).then(c=>Promise.all(SHELL.map(u=>c.add(new Request(u,{cache:"reload"})).catch(()=>{})))).then(()=>self.skipWaiting()));});
  self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(cachesToDelete(ks).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
  self.addEventListener("fetch",e=>{
    const u=new URL(e.request.url);
    if(e.request.method!=="GET")return;
    if(u.pathname.includes("/storage/v1/object/public/art-photos/")){   // the address changes when a photo is replaced, so the cached copy is always right
      e.respondWith(caches.open(PHOTOS).then(c=>c.match(e.request).then(hit=>hit||fetch(e.request).then(r=>{if(cacheablePhoto(r))c.put(e.request,r.clone());return r;}))));return;}
    if(u.hostname.endsWith("supabase.co")||u.pathname.includes("/auth/"))return;   // live data and sign-in always go to the network
    // app files: network first so updates arrive, cached copy when offline
    const fresh=u.origin===location.origin&&e.request.mode!=="navigate";
    e.respondWith((fresh?fetch(e.request.url,{cache:"no-cache",credentials:"same-origin"}):fetch(e.request)).then(r=>{if(r.ok&&(u.origin===location.origin||u.hostname.includes("jsdelivr")||u.hostname.includes("fonts.g"))){const c=r.clone();caches.open(VERSION).then(x=>x.put(e.request,c));}return r;})
      .catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match("index.html"))));
  });
}else{self.AS_SW={VERSION,PHOTOS,cachesToDelete,cacheablePhoto};}   // loaded as a page script by the tests
