test("the app only clears its own old caches",()=>eq(AS_SW.cachesToDelete(["as-v0",AS_SW.VERSION,"as-photos","gc-v7","gc-photos","other"]),["as-v0"]));
test("cache names start with as-",()=>{ok(AS_SW.VERSION.startsWith("as-"));ok(AS_SW.PHOTOS.startsWith("as-"));});
