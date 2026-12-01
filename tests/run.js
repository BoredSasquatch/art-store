/* Tiny browser test runner. test(name, fn) registers; fn may be async. Results go to #report and document.title. */
(function(){
"use strict";
const T=[];
window.test=(name,fn)=>T.push({name,fn});
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
window.eq=(a,b,msg)=>{if(!same(a,b))throw new Error((msg?msg+": ":"")+"expected "+JSON.stringify(b)+" but got "+JSON.stringify(a));};
window.ok=(v,msg)=>{if(!v)throw new Error(msg||"expected a truthy value, got "+JSON.stringify(v));};
window.beforeEachTest=null;
async function run(){
  const fails=[];
  for(const t of T){
    try{if(window.beforeEachTest)await window.beforeEachTest();await t.fn();}
    catch(e){fails.push(t.name+" — "+(e&&e.message||e));}
  }
  const head=fails.length?`FAILED ${fails.length} of ${T.length}`:`ALL PASSED (${T.length} tests)`;
  document.title=head;
  const r=document.getElementById("report");
  r.textContent=[head,...fails].join("\n");
  try{Object.keys(localStorage).filter(k=>k.startsWith("as-")).forEach(k=>localStorage.removeItem(k));}catch(e){}   // leave the demo app clean
}
window.addEventListener("tests-ready",()=>setTimeout(run,20));
})();
