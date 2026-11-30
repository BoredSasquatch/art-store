/* Demo mode: example places and items so the app can be tried before Supabase is connected. Saved on this device only. */
(function(){
"use strict";
window.AS_DEMO_SEED=function(St){
  const S=St.S;
  const lists=[["colour",[["Black","#1D1D1B"],["White","#FFFFFF"],["Cream","#F3E9D2"],["Grey","#8C8C88"],["Brown","#7A4E2D"],["Beige","#D8C3A0"],["Red","#D4000D"],["Maroon","#7A1022"],["Pink","#F48FB1"],["Orange","#F57C00"],["Yellow","#FFC300"],["Gold","#C9A227"],["Green","#00A34C"],["Olive","#7D7F1E"],["Teal","#00BEC0"],["Blue","#1E63C9"],["Navy","#183684"],["Purple","#6A3FA0"],["Silver","#C0C0C0"],["Multi",""]]],
    ["period",["Contemporary","2000s","1990s","1980s","1970s","1960s","1950s","1940s & earlier","Colonial","Traditional Sri Lankan","Period / historical","Fantasy","Sci-fi"]]];
  lists.forEach(([kind,vals])=>vals.forEach((v,n)=>{const [value,swatch]=Array.isArray(v)?v:[v,""];St.insert("art_lists",{kind,value,swatch,parent:"",sort:n+1});}));
  const subs={costume:["Saree","Dress","Shirt","Trousers","Jacket","Uniform","Headwear","Footwear","Jewellery","Accessory"],prop:["Tableware","Food & drink","Decor","Lamp & light","Paper & signage","Tech & gadgets","Toy","Bag & luggage","Plant"],
    tool:["Hand tool","Power tool","Sewing","Paint & finish","Fixings"],makeup:["Foundation & base","Lips","Eyes","Wigs & hair","Prosthetics & FX","Brushes & tools","Removers"],
    supplies:["Hangers","Garment bags","Tape","Pins & clips","Cleaning"],set_piece:["Furniture","Flat / wall","Door & window","Rug & textile","Backdrop","Signage"]};
  Object.entries(subs).forEach(([parent,vals])=>vals.forEach((value,n)=>St.insert("art_lists",{kind:"subtype",parent,value,swatch:"",sort:n+1})));
  const L={};
  [["a","Store Room 1","Costume rail A","rack"],["b","Store Room 1","Costume rail B","rack"],["c","Store Room 1","Shelf C2","shelf"],["d","Store Room 2","Prop shelves","shelf"],["e","Store Room 2","Tool cupboard","cupboard"],["f","Warehouse","Bay 1","area",true]]
    .forEach(([k,room,name,kind,offsite])=>{L[k]=St.insert("art_locations",{room,name,kind,offsite:!!offsite,example:true}).id;});
  /* boxes and bags sit on a fixed place and can go out on shoots */
  [["g","Wedding kit","box","kit","c"],["h","Make-up bag 1","bag","kit","c"],["i","Spare hangers box","box","storage","e"]]
    .forEach(([k,name,kind,use,on])=>{const p=S.art_locations.get(L[on]);L[k]=St.insert("art_locations",{room:p.room,name,kind,use,parent_id:p.id,offsite:false,status:"in_store",status_note:"",packed:[],example:true}).id;});
  const I=(name,type,subtype,colours,periods,loc,o)=>St.insert("art_items",Object.assign({name,type,subtype,colours,periods,tags:[],size:"",quantity:1,condition:"good",location_id:L[loc],status:"in_store",status_note:"",needs_details:false,photos:[],notes:"",example:true,created_by:S.me&&S.me.id},o||{}));
  I("Red silk saree","costume","Saree",["Red","Gold"],["Traditional Sri Lankan"],"a",{tags:["wedding"],size:"Free size"});
  I("Maroon Kandyan saree","costume","Saree",["Maroon"],["Traditional Sri Lankan"],"a",{tags:["wedding","festival"]});
  I("Cream osariya","costume","Saree",["Cream","Gold"],["Traditional Sri Lankan"],"a");
  I("Blue denim jacket","costume","Jacket",["Blue"],["1980s"],"b",{size:"M"});
  I("Police uniform (2 sets)","costume","Uniform",["Khaki"],["Contemporary"],"b",{quantity:2,size:"L",status:"on_shoot",status_note:"Dialog ad, Day 2"});
  I("Floral summer dress","costume","Dress",["Yellow","Green"],["1960s"],"b",{size:"S"});
  I("White national dress","costume","Shirt",["White"],["Traditional Sri Lankan"],"b",{size:"L",needs_details:true});
  I("Leather sandals","costume","Footwear",["Brown"],["Contemporary"],"c",{size:"42"});
  I("Gold bangles (set of 6)","costume","Jewellery",["Gold"],["Traditional Sri Lankan"],"c",{quantity:6});
  I("Straw hat","costume","Headwear",["Beige"],["Contemporary"],"c",{condition:"worn"});
  I("Brass oil lamp","prop","Lamp & light",["Gold"],["Traditional Sri Lankan"],"d",{tags:["temple","festival"]});
  I("Old wine glasses","prop","Tableware",["Silver"],["Contemporary"],"d",{quantity:12});
  I("Clay pots","prop","Tableware",["Brown"],["Traditional Sri Lankan"],"d",{quantity:5});
  I("Retro rotary phone","prop","Tech & gadgets",["Red"],["1970s"],"d",{status:"lent",status_note:"Studio 3 shoot"});
  I("Fake newspaper stack","prop","Paper & signage",["White","Black"],["1990s"],"d",{needs_details:true});
  I("Plastic fruit bowl","prop","Food & drink",["Multi"],["Contemporary"],"d");
  I("Cordless drill","tool","Power tool",["Teal"],[],"e");
  I("Staple gun","tool","Hand tool",["Black"],[],"e");
  I("Sewing kit","tool","Sewing",["Multi"],[],"e");
  I("Teak armchair","set_piece","Furniture",["Brown"],["Colonial"],"f",{condition:"needs_repair"});
  I("Arched door flat","set_piece","Door & window",["White"],["Colonial"],"f");
  I("Persian-style rug","set_piece","Rug & textile",["Maroon","Navy"],["Period / historical"],"f");
  I("Shop sign: Perera Stores","set_piece","Signage",["Yellow","Red"],["1980s"],"f",{needs_details:true});
  I("Kandyan jacket","costume","Jacket",["Maroon","Gold"],["Traditional Sri Lankan"],"g",{size:"M"});
  I("Gold waist belt","costume","Jewellery",["Gold"],["Traditional Sri Lankan"],"g");
  I("Red lipstick set","makeup","Lips",["Red"],[],"h",{quantity:4});
  I("Grey wig, short","makeup","Wigs & hair",["Grey"],["1970s"],"h");
  I("Wooden hangers","supplies","Hangers",["Brown"],[],"i",{quantity:120});
  I("Green velvet backdrop","set_piece","Backdrop",["Green"],[],"f",{status:"cleaning_repair",status_note:"At the cleaner"});
};
})();
