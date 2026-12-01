/* Shared test data. seed() resets the store to two places and six items before every test. */
window.FX={};
window.seed=function(){
  const L1={id:"l1",tag:"LOC-0001",room:"Store Room 2",name:"Rack B",kind:"rack",offsite:false};
  const L2={id:"l2",tag:"LOC-0002",room:"Warehouse",name:"Bay 1",kind:"area",offsite:true};
  const base={subtype:"",colours:[],periods:[],tags:[],size:"",quantity:1,condition:"good",status:"in_store",status_note:"",needs_details:false,photos:[],notes:"",updated_at:"2026-11-01T00:00:00Z",created_at:"2026-11-01T00:00:00Z"};
  const it=(id,tag,o)=>Object.assign({},base,{id,tag},o);
  const items=[
    it("i1","ART-0001",{name:"Red silk saree",type:"costume",subtype:"Saree",colours:["Red"],periods:["Traditional Sri Lankan"],location_id:"l1",updated_at:"2026-11-05T00:00:00Z"}),
    it("i2","ART-0002",{name:"Maroon saree",type:"costume",subtype:"Saree",colours:["Maroon"],location_id:"l1"}),
    it("i3","ART-0003",{name:"Blue denim jacket",type:"costume",subtype:"Jacket",colours:["Blue"],periods:["1980s"],location_id:"l1"}),
    it("i4","ART-0004",{name:"Brass oil lamp",type:"prop",colours:["Gold"],location_id:"l2"}),
    it("i5","ART-0005",{name:"Old wine glasses",type:"prop",quantity:12,location_id:"l2"}),
    it("i6","ART-0006",{name:"Broken chair",type:"set_piece",status:"gone",location_id:"l2"})
  ];
  ASStore.loadDemo({items,locations:[L1,L2],lists:[{kind:"colour",value:"Red",swatch:"#D4000D",parent:"",sort:7},{kind:"colour",value:"Blue",swatch:"#1E63C9",parent:"",sort:16},{kind:"period",value:"1980s",swatch:"",parent:"",sort:4}]});
  FX.L1=L1;FX.L2=L2;
};
window.beforeEachTest=()=>window.seed();
/* A stand-in for the Supabase client. result(q) decides each answer; q = {table, method, row, patch, opts, filters, range}. */
window.fakeClient=function(result,extra){const calls=[];
  function builder(table){const q={table,filters:[]};const b={
    upsert(row,opts){q.method="upsert";q.row=row;q.opts=opts;return b;},update(p){q.method="update";q.patch=p;return b;},delete(){q.method="delete";return b;},
    select(c){if(!q.method)q.method="select";q.cols=c;return b;},eq(k,v){q.filters.push([k,v]);return b;},in(k,v){q.filters.push([k,v]);return b;},
    order(){return b;},limit(){return b;},range(a,z){q.range=[a,z];return b;},maybeSingle(){return b;},
    then(res,rej){calls.push(q);return Promise.resolve(result(q)).then(res,rej);}};return b;}
  return Object.assign({from:builder,calls,auth:{refreshSession:async()=>{calls.push({method:"refreshSession"});return{};}},
    storage:{from:()=>({upload:async()=>({error:null}),remove:async()=>({error:null})})}},extra||{});};
window.withLive=async function(client,fn){const S=ASStore.S;S.mode="live";S.session={user:{id:S.me.id}};ASStore._setClient(client);
  try{await fn(S);}finally{await ASStore.idle();S.mode="demo";S.session=null;ASStore._setClient(null);S.outbox=[];S.failed=[];S.storageFull=false;}};
