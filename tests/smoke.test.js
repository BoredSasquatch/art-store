test("runner works",()=>eq(1+1,2));
test("ASUI exists",()=>ok(window.ASUI&&typeof ASUI.register==="function"));
test("esc escapes html",()=>eq(ASUI.esc('<a href="x">'),"&lt;a href=&quot;x&quot;&gt;"));
