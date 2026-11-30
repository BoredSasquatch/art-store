-- Art Store database schema, added to the same Supabase project as Gear Cage.
-- Run once in Supabase: Dashboard > SQL Editor > New query > paste everything > Run.
-- Safe to run again: it only creates what is missing. It does not change any Gear Cage table.
-- Needs Gear Cage's schema first (it uses public.profiles, public.is_member(), public.is_admin() and public.touch()).

create extension if not exists pgcrypto;

-- ---------- tag numbers come from the database, so two phones never hand out the same one ----------
create sequence if not exists public.art_item_tag_seq;
create sequence if not exists public.art_location_tag_seq;

-- ---------- places: a room, then a cupboard, rack, shelf or area in it; boxes and bags sit in those and can move ----------
create table if not exists public.art_locations (
  id uuid primary key default gen_random_uuid(),
  tag text unique,                                   -- RCK-0001, BOX-0012 ..., set by the database
  room text not null,
  name text not null,
  kind text not null default 'shelf',                -- checked below
  offsite boolean not null default false,
  notes text default '',
  photo_path text,
  example boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- costumes, props, tools and set pieces ----------
create table if not exists public.art_items (
  id uuid primary key default gen_random_uuid(),
  tag text unique,                                   -- CST-0001, PRP-0042 ..., set by the database
  name text not null,
  type text not null,                                -- checked below
  subtype text default '',
  colours text[] not null default '{}',
  periods text[] not null default '{}',
  tags text[] not null default '{}',
  size text default '',
  quantity int not null default 1 check (quantity >= 1),
  condition text not null default 'good' check (condition in ('good','worn','needs_repair')),
  location_id uuid references public.art_locations(id) on delete restrict,
  status text not null default 'in_store' check (status in ('in_store','on_shoot','cleaning_repair','lent','gone')),
  status_note text default '',
  status_since timestamptz,
  needs_details boolean not null default true,       -- quick catalogue entries wait for a full look later
  photos jsonb not null default '[]'::jsonb,         -- up to 4: [{"p":"<item id>/<photo id>","v":123}]
  cost numeric,
  notes text default '',
  created_by uuid references public.profiles(id) on delete set null,
  example boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists art_items_location_idx on public.art_items(location_id);

-- ---------- categories, boxes and bags (also upgrades a database set up with the first version) ----------
alter table public.art_items drop constraint if exists art_items_type_check;
alter table public.art_items add constraint art_items_type_check check (type in ('costume','prop','tool','makeup','set_piece','supplies'));
alter table public.art_locations drop constraint if exists art_locations_kind_check;
update public.art_locations set kind = 'box' where kind = 'bin';
update public.art_locations set kind = 'area' where kind = 'wall';
alter table public.art_locations add constraint art_locations_kind_check check (kind in ('cupboard','rack','shelf','area','box','bag'));
-- boxes and bags only: where it normally sits, what it is for, and whether it is out on a shoot with what was packed
alter table public.art_locations add column if not exists parent_id uuid references public.art_locations(id) on delete set null;
alter table public.art_locations add column if not exists use text not null default 'storage';
alter table public.art_locations add column if not exists status text not null default 'in_store';
alter table public.art_locations add column if not exists status_note text default '';
alter table public.art_locations add column if not exists status_since timestamptz;
alter table public.art_locations add column if not exists packed jsonb not null default '[]'::jsonb;   -- [{"id","tag","name"}] while out
alter table public.art_locations drop constraint if exists art_locations_use_check;
alter table public.art_locations add constraint art_locations_use_check check (use in ('storage','kit'));
alter table public.art_locations drop constraint if exists art_locations_status_check;
alter table public.art_locations add constraint art_locations_status_check check (status in ('in_store','on_shoot'));
create index if not exists art_locations_parent_idx on public.art_locations(parent_id);
-- photos of places, so new people can see what a cupboard or rack looks like; and when each label was last printed
alter table public.art_locations add column if not exists photos jsonb not null default '[]'::jsonb;
alter table public.art_locations add column if not exists label_printed_at timestamptz;
alter table public.art_items add column if not exists label_printed_at timestamptz;
-- one counter per prefix, so PRP-0001 and CST-0001 can both exist
do $$ declare p text; begin
  foreach p in array array['CST','PRP','TOL','MKP','SET','SPL','CPB','RCK','SHF','ARA','BOX','BAG'] loop
    execute format('create sequence if not exists public.art_tag_%s', lower(p));
    execute format('grant usage, select on sequence public.art_tag_%s to authenticated', lower(p));
  end loop;
end $$;

-- ---------- the fixed lists people pick from (so "maroon" and "burgundy" don't split the search) ----------
create table if not exists public.art_lists (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('colour','period','subtype')),
  value text not null,
  swatch text default '',                            -- colours only, e.g. #B22222
  parent text not null default '',                   -- subtypes only: the item type, e.g. costume or makeup
  sort int not null default 0,
  unique (kind, parent, value)
);

-- ---------- history: every move and status change ----------
create table if not exists public.art_events (
  id uuid primary key,                               -- made on the phone so a retried save isn't counted twice
  at timestamptz not null default now(),
  by uuid,
  item_id uuid references public.art_items(id) on delete cascade,
  location_id uuid references public.art_locations(id) on delete set null,
  action text not null,                              -- created, edited, moved, status, photo
  note text default ''
);
create index if not exists art_events_item_idx on public.art_events(item_id, at desc);

-- ---------- tags and updated_at ----------
-- PRP-0042: padded to 4 digits, never cut short (PRP-9999 is followed by PRP-10000). A tag never changes once set.
create or replace function public.art_tag_number(p text) returns text language plpgsql as $$
declare n bigint;
begin
  n := nextval(format('public.art_tag_%s', lower(p))::regclass);
  return p || '-' || lpad(n::text, greatest(4, length(n::text)), '0');
end $$;
create or replace function public.art_set_tag() returns trigger language plpgsql as $$
begin
  if new.tag is null or new.tag = '' then
    if tg_table_name = 'art_items' then
      new.tag := public.art_tag_number(case new.type when 'costume' then 'CST' when 'prop' then 'PRP' when 'tool' then 'TOL'
        when 'makeup' then 'MKP' when 'set_piece' then 'SET' when 'supplies' then 'SPL' end);
    else
      new.tag := public.art_tag_number(case new.kind when 'cupboard' then 'CPB' when 'rack' then 'RCK' when 'shelf' then 'SHF'
        when 'area' then 'ARA' when 'box' then 'BOX' when 'bag' then 'BAG' end);
    end if;
  end if;
  return new;
end $$;
drop trigger if exists art_items_tag on public.art_items;
create trigger art_items_tag before insert on public.art_items for each row execute function public.art_set_tag();
drop trigger if exists art_locations_tag on public.art_locations;
create trigger art_locations_tag before insert on public.art_locations for each row execute function public.art_set_tag();
-- like Gear Cage's touch(), but printing a label doesn't count as a change, so Find's "recently changed" order stays put
create or replace function public.art_touch() returns trigger language plpgsql as $$
begin
  if (to_jsonb(new) - 'label_printed_at' - 'updated_at') = (to_jsonb(old) - 'label_printed_at' - 'updated_at') then
    new.updated_at := old.updated_at;
  else
    new.updated_at := now();
  end if;
  return new;
end $$;
drop trigger if exists touch_art_items on public.art_items;
create trigger touch_art_items before update on public.art_items for each row execute function public.art_touch();
drop trigger if exists touch_art_locations on public.art_locations;
create trigger touch_art_locations before update on public.art_locations for each row execute function public.art_touch();

-- ---------- access rules: members read and write; only admins delete ----------
alter table public.art_locations enable row level security;
alter table public.art_items enable row level security;
alter table public.art_lists enable row level security;
alter table public.art_events enable row level security;

do $$ declare t text; begin
  foreach t in array array['art_items','art_locations'] loop
    execute format('drop policy if exists m_read on public.%1$s; create policy m_read on public.%1$s for select using (public.is_member());', t);
    execute format('drop policy if exists m_ins on public.%1$s; create policy m_ins on public.%1$s for insert with check (public.is_member());', t);
    execute format('drop policy if exists m_upd on public.%1$s; create policy m_upd on public.%1$s for update using (public.is_member());', t);
    execute format('drop policy if exists m_del on public.%1$s; create policy m_del on public.%1$s for delete using (public.is_admin());', t);
  end loop;
end $$;

-- lists: everyone reads, admins change
drop policy if exists l_read on public.art_lists;
create policy l_read on public.art_lists for select using (public.is_member());
drop policy if exists l_ins on public.art_lists;
create policy l_ins on public.art_lists for insert with check (public.is_admin());
drop policy if exists l_upd on public.art_lists;
create policy l_upd on public.art_lists for update using (public.is_admin());
drop policy if exists l_del on public.art_lists;
create policy l_del on public.art_lists for delete using (public.is_admin());

-- history: members read and add; nobody edits or deletes it
drop policy if exists e_read on public.art_events;
create policy e_read on public.art_events for select using (public.is_member());
drop policy if exists e_ins on public.art_events;
create policy e_ins on public.art_events for insert with check (public.is_member() and by = auth.uid());

-- ---------- photos ----------
-- Photos can be viewed by anyone who has a photo's exact web address (addresses contain random IDs, so they can't be guessed).
-- Only signed-in members can add, replace or remove them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('art-photos', 'art-photos', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

drop policy if exists "art store photos read" on storage.objects;
create policy "art store photos read" on storage.objects for select using (bucket_id = 'art-photos' and public.is_member());
drop policy if exists "art store photos add" on storage.objects;
create policy "art store photos add" on storage.objects for insert with check (bucket_id = 'art-photos' and public.is_member());
drop policy if exists "art store photos replace" on storage.objects;
create policy "art store photos replace" on storage.objects for update using (bucket_id = 'art-photos' and public.is_member());
drop policy if exists "art store photos remove" on storage.objects;
create policy "art store photos remove" on storage.objects for delete using (bucket_id = 'art-photos' and public.is_member());

-- ---------- starting lists (admins can change these in the app under Tidy up) ----------
insert into public.art_lists (kind, value, swatch, sort) values
  ('colour','Black','#1D1D1B',1),('colour','White','#FFFFFF',2),('colour','Cream','#F3E9D2',3),('colour','Grey','#8C8C88',4),
  ('colour','Brown','#7A4E2D',5),('colour','Beige','#D8C3A0',6),('colour','Red','#D4000D',7),('colour','Maroon','#7A1022',8),
  ('colour','Pink','#F48FB1',9),('colour','Orange','#F57C00',10),('colour','Yellow','#FFC300',11),('colour','Gold','#C9A227',12),
  ('colour','Green','#00A34C',13),('colour','Olive','#7D7F1E',14),('colour','Teal','#00BEC0',15),('colour','Blue','#1E63C9',16),
  ('colour','Navy','#183684',17),('colour','Purple','#6A3FA0',18),('colour','Silver','#C0C0C0',19),('colour','Multi','',20)
on conflict (kind, parent, value) do nothing;
insert into public.art_lists (kind, value, sort) values
  ('period','Contemporary',1),('period','2000s',2),('period','1990s',3),('period','1980s',4),('period','1970s',5),('period','1960s',6),
  ('period','1950s',7),('period','1940s & earlier',8),('period','Colonial',9),('period','Traditional Sri Lankan',10),
  ('period','Period / historical',11),('period','Fantasy',12),('period','Sci-fi',13)
on conflict (kind, parent, value) do nothing;
insert into public.art_lists (kind, parent, value, sort) values
  ('subtype','costume','Saree',1),('subtype','costume','Dress',2),('subtype','costume','Shirt',3),('subtype','costume','Trousers',4),
  ('subtype','costume','Jacket',5),('subtype','costume','Uniform',6),('subtype','costume','Headwear',7),('subtype','costume','Footwear',8),
  ('subtype','costume','Jewellery',9),('subtype','costume','Accessory',10),
  ('subtype','prop','Tableware',1),('subtype','prop','Food & drink',2),('subtype','prop','Decor',3),('subtype','prop','Lamp & light',4),
  ('subtype','prop','Paper & signage',5),('subtype','prop','Tech & gadgets',6),('subtype','prop','Toy',7),('subtype','prop','Weapon (fake)',8),
  ('subtype','prop','Bag & luggage',9),('subtype','prop','Plant',10),
  ('subtype','tool','Hand tool',1),('subtype','tool','Power tool',2),('subtype','tool','Sewing',3),('subtype','tool','Paint & finish',4),
  ('subtype','tool','Fixings',5),('subtype','tool','Cleaning',6),
  ('subtype','set_piece','Furniture',1),('subtype','set_piece','Flat / wall',2),('subtype','set_piece','Door & window',3),
  ('subtype','set_piece','Rug & textile',4),('subtype','set_piece','Backdrop',5),('subtype','set_piece','Structure',6),('subtype','set_piece','Signage',7),
  ('subtype','makeup','Foundation & base',1),('subtype','makeup','Lips',2),('subtype','makeup','Eyes',3),('subtype','makeup','Wigs & hair',4),
  ('subtype','makeup','Prosthetics & FX',5),('subtype','makeup','Brushes & tools',6),('subtype','makeup','Removers',7),
  ('subtype','supplies','Hangers',1),('subtype','supplies','Garment bags',2),('subtype','supplies','Tape',3),('subtype','supplies','Pins & clips',4),('subtype','supplies','Cleaning',5)
on conflict (kind, parent, value) do nothing;
