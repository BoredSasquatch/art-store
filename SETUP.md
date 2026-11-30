# Art Store setup guide

Art Store is the art department's inventory of costumes, props, tools, make-up, set pieces and supplies, and the boxes and bags they're kept in. It runs the same way as Gear Cage:

- a website on **GitHub Pages**
- data in the **same Supabase project** as Gear Cage
- sign-in with **Kehelmala Microsoft 365 accounts**

Gear Cage already did the hard part, so this takes about 20 minutes.

> **Try it first.** Blank the two values in `config.js` and open the site: it runs in **demo mode** with example items. Nothing is shared in demo mode. Put the values back before you upload.

---

## 1. Add the Art Store tables to Supabase

1. Open your Gear Cage project on **supabase.com**.
2. Go to **SQL Editor**, then **New query**.
3. Open `supabase/schema.sql` from this folder, copy everything, paste it in, and click **Run**. You should see "Success. No rows returned".

This adds new tables whose names start with `art_`, plus a photo folder called `art-photos`. It doesn't change any of Gear Cage's tables. It's safe to run again. If you ran an earlier version of this file, run the new one once more: it upgrades the tables and keeps what's there.

## 2. Put the app on GitHub Pages

1. On **github.com**, sign in to the **same account as Gear Cage**. Both apps need the same web address so one sign-in works for both.
2. Click **New repository**.
   - Name: `art-store`
   - Visibility: **Public**. Only the app's code is public. The inventory stays in Supabase behind sign-in.
3. Click **uploading an existing file**.
4. In Finder, open this `art-store-team` folder and select **everything inside it**: `index.html`, `config.js`, `sw.js`, `manifest.webmanifest`, and the `css`, `js`, `assets` and `supabase` folders. Drag them onto the GitHub page. Leave the `tests` folder out if you like; it isn't needed.
5. Click **Commit changes**.
6. Open the repository's **Settings**, then **Pages**.
   - Source: **Deploy from a branch**.
   - Branch: **main**, folder **/ (root)**. Click **Save**.
   - After a minute or two the page shows your address, such as `https://YOUR-NAME.github.io/art-store/`.

## 3. Let sign-in come back to Art Store

1. In **Supabase**, go to **Authentication**, then **URL Configuration**.
2. Under **Redirect URLs**, click **Add URL** and add your Art Store address from step 2.6, including the trailing `/`. Save.

**Don't change the Site URL.** That stays as Gear Cage.

`config.js` is already filled in with the same Supabase address and key as Gear Cage, so there's nothing to edit.

## 4. Update Gear Cage once

Gear Cage and Art Store share a web address, so they must not clear each other's offline copies. This folder came with a fixed `sw.js` for Gear Cage: it's in `gear-cage-team/sw.js`, and its version is now `gc-v8`.

Upload that one file to your **gear-cage** repository the same way you uploaded the rest, replacing the old one.

## 5. First day

1. **Sign in.** Open the Art Store address and click **Sign in with Microsoft**. Anyone already approved in Gear Cage is in. New people (interns included) are approved in **Gear Cage**, under **More**, then **People**. One approval covers both apps.
2. **Install it on phones.**
   - iPhone: open it in Safari, tap **Share**, then **Add to Home Screen**.
   - Android: open it in Chrome and tap **Install app**.
3. **Add your places.** Go to **Places**, then **Add a place**.
   - First add each room's fixed places: cupboards, racks, shelves and areas.
   - Then add the boxes and bags, and choose where each one sits. Set **Use** to **Kit** for boxes that go to set and **Storage** for ones that stay put. You can change it later.
4. **Print place labels.**
   - Go to **More**, then **Print QR labels**.
   - Tick the places and print.
   - In the print dialog, set scale to **100%** and margins to **None**.
   - Stick each label on its rack, shelf, box or bag.
   - **Print label** on a place's own page prints a large sign (2 per A4 sheet) for racks and cupboards.
5. **Hand the interns Catalogue.** Each intern does this:
   1. Opens **Catalogue** and scans the label of the place in front of them.
   2. For each item: **Take photo**, tap the type, type a short name, tap a colour or period if it's obvious, then **Save & next**. About 15 seconds an item.
   3. If the app says **Already catalogued?**, they look at the match before saving.
   4. For things you count rather than look up one by one, like hangers, they use **Supplies** and set the quantity (for example "Wooden hangers × 120").
6. **Tidy up later.**
   - Go to **More**, then **Tidy up**. It lists items that still need details or a photo, and places with nothing catalogued.
   - Open an item and click **Edit details** to finish it.
   - Admins can also change the colour, period and sub-type lists here.

## Every day

- **Before buying anything,** search **Find**. If nothing matches, it shows the closest things you already own.
- **Taking something to a shoot:** open it and click **Change status**, then **On a shoot**, and add the shoot name. Set it back to **In store** when it's back on its shelf.
- **Moving something:** open it and click **Move**, then scan the new place's label.
- **Scan any label** to open that item or place.

## Updating the app later

Upload new versions of the files to the `art-store` repository the same way. They replace the old ones.

Also open `sw.js` and change `VERSION` (for example `as-v1` to `as-v2`) so phones pick up the update. Don't rename it to anything that doesn't start with `as-`.

## Limits and costs

- **Supabase Free:** 1 GB for photos. The app shrinks each photo to about 150–200 KB, so about 1,000 items with one or two photos each use around 300 MB. Gear Cage's photos share the same 1 GB.
- **The project pauses after 7 days with no activity** (shared with Gear Cage). Open the Supabase dashboard and click **Restore**. Nothing is lost.
- **GitHub Pages:** free for public repositories.

## If something goes wrong

- **"The Art Store tables aren't set up yet":** run step 1.
- **Sign-in goes back to Gear Cage, or loops:** check that step 3's Redirect URL exactly matches the Art Store address, including the trailing `/`.
- **"Waiting for approval":** an admin approves you in Gear Cage under **More**, then **People**.
- **A photo didn't save:** the item is still saved. Tap **Retry photo**, or open the item later and click **Add photo**.
- **An item shows "Tag pending":** it was saved without signal and gets its number (such as `PRP-0042`) when the phone syncs. You can't print its label until then.
- **The camera doesn't open:** allow camera access for the site in the browser's settings, or type the tag in the box under the camera.

## Tag numbers

Each category has its own prefix and counter, so a tag tells you what something is:

| Items | | Places | |
|---|---|---|---|
| Costume | `CST` | Cupboard | `CPB` |
| Prop | `PRP` | Rack | `RCK` |
| Tool | `TOL` | Shelf | `SHF` |
| Make-up | `MKP` | Area | `ARA` |
| Set piece | `SET` | Box | `BOX` |
| Supplies | `SPL` | Bag | `BAG` |

A tag never changes once it's given, even if the category is corrected later, so a printed label always matches. Numbers carry on past 9999.

## Boxes and bags going to set

1. Open the box's page (scan its label) and tap **Send out on a shoot**. Type the shoot name.
2. Everything in it now shows as **On a shoot**, and the box's page shows **Should be in this box**: the list of what was packed, with photos.
3. On set or on return, tick through the list to check. The ticks aren't saved. Anything moved out of the box since it left is marked **taken out since**, and anything added shows under **Added since it went out**.
4. Back at the store, tap **Back in store**. If something on the packed list isn't in the box, the app asks first. The box's history keeps a note of what was packed.

## Cataloguing before anything is organised

- In **Catalogue**, choose **No place yet** at the top. Photograph, pick the type, name it, then **Save & next**, one item at a time.
- Everything shows up straight away in **Find**. **Tidy up → No place yet** lists what still needs a home. Give each one a place later with **Move** on its page, or by scanning it into a box.

## Printing labels in batches, and replacing worn ones

- **More → Print QR labels → Select all not printed yet** picks every label you haven't printed. Narrow it with the category and "Added today / this week" filters.
- Labels count as printed when you tap **Print**. If the printer jams, tick those again and reprint.
- To replace a worn or lost label, open the item or place and tap **Print label**. The new label is identical to the old one.

## Photos of places

- Open a place and tap **Add photo** (up to 4). The photo shows on the place's page, in the Places list, and next to "where it is" on every item kept there, so new people can find the right cupboard.
