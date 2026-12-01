const names=a=>a.map(i=>i.name);
test("search: plural query finds sarees, newest first",()=>eq(names(AS.search({q:"Sarees"})),["Red silk saree","Maroon saree"]));
test("search: case, spaces and accents ignored",()=>eq(AS.search({q:"  SARÉE "}).length,2));
test("search: gone items hidden unless asked",()=>{eq(AS.search({q:"chair"}).length,0);eq(AS.search({q:"chair",status:"gone"}).length,1);});
test("search: type filter",()=>eq(AS.search({type:"prop"}).length,2));
test("search: colour filter matches any",()=>eq(AS.search({colours:["Blue","Red"]}).length,2));
test("search: room filter excludes gone",()=>eq(AS.search({room:"Warehouse"}).length,2));
test("near matches for blue saree include jacket and sarees",()=>{
  const p={q:"blue saree",type:"costume"};const n=names(AS.nearMatches(p,AS.search(p)));
  ok(n.includes("Blue denim jacket")&&n.includes("Red silk saree")&&n.includes("Maroon saree"),JSON.stringify(n));});
test("near matches empty with 6 results",()=>eq(AS.nearMatches({q:"x"},[1,2,3,4,5,6]),[]));
test("similarName",()=>{ok(AS.similarName("Red silk saree","red saree"));ok(!AS.similarName("Red saree","Brass oil lamp"));});
test("duplicates include an unsynced item made on this phone",()=>{
  const n=ASStore.insert("art_items",{name:"Red saree",type:"costume",location_id:"l1"});
  ok(AS.possibleDuplicates({name:"red silk saree",type:"costume",location_id:"l1"}).length>=2);
  ok(!AS.possibleDuplicates({name:"red saree",type:"costume",location_id:"l1"},n.id).some(i=>i.id===n.id));});
test("parseCode",()=>{
  eq(AS.parseCode("AS:LOC-0012"),{kind:"location",tag:"LOC-0012"});
  eq(AS.parseCode("art-0003 "),{kind:"item",tag:"ART-0003"});
  eq(AS.parseCode("GC:CSE-0001").kind,"gear");eq(AS.parseCode("ACC0001").kind,"gear");eq(AS.parseCode("hello").kind,"unknown");});
test("locationLabel off-site",()=>eq(AS.locationLabel(FX.L2),"Off-site: Warehouse › Bay 1"));
test("tidy empty places",()=>{eq(AS.tidy().emptyPlaces,[]);const l3=ASStore.insert("art_locations",{room:"Store Room 2",name:"Bin 9",kind:"bin"});eq(AS.tidy().emptyPlaces.map(l=>l.id),[l3.id]);});
test("tagSuggestions by use",()=>{ASStore.patch("art_items","i1",{tags:["wedding"]});ASStore.patch("art_items","i2",{tags:["wedding","festival"]});eq(AS.tagSuggestions("we"),["wedding"]);});
test("byTag finds items and places",()=>{eq(AS.byTag("ART-0004").name,"Brass oil lamp");eq(AS.byTag("loc-0002").name,"Bay 1");eq(AS.byTag("ART-9999"),null);});
