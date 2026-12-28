-- =====================================================================
-- Haushaltsbuch: Einrichtung der Datenbank (einmal ausführen)
-- Supabase > SQL Editor > New query > alles einfügen > "Run"
-- Das Skript kann gefahrlos mehrfach ausgeführt werden.
-- =====================================================================

-- 1) Tabellen
create table if not exists public.kategorien (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  typ text not null check (typ in ('E','A')),       -- E = Einnahme, A = Ausgabe
  gruppe text not null,                              -- Bereich, z. B. "Wohnen"; bei Einnahmen "Einnahmen"
  sortierung int not null default 0,
  aktiv boolean not null default true,
  unique (user_id, typ, name)
);

create table if not exists public.buchungen (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  datum date not null,
  typ text not null check (typ in ('E','A')),
  betrag numeric(12,2) not null,
  text text not null,                                -- Händler / Buchungstext
  kategorie text not null,
  notiz text,
  erstellt_am timestamptz not null default now(),
  belege text[] not null default '{}',               -- Pfade zu Beleg-Fotos/PDFs
  split_id uuid                                      -- verbindet aufgeteilte Einkäufe
);
alter table public.buchungen add column if not exists belege text[] not null default '{}';
alter table public.buchungen add column if not exists split_id uuid;
create index if not exists buchungen_user_datum on public.buchungen (user_id, datum);
create index if not exists buchungen_split on public.buchungen (split_id) where split_id is not null;

-- 2) Zugriffsregeln: jede Person sieht nur ihre eigenen Daten
alter table public.kategorien enable row level security;
alter table public.buchungen enable row level security;

drop policy if exists "eigene Kategorien" on public.kategorien;
create policy "eigene Kategorien" on public.kategorien for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "eigene Buchungen" on public.buchungen;
create policy "eigene Buchungen" on public.buchungen for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Tabellenrechte für angemeldete Benutzer (neue Supabase-Projekte vergeben sie nicht mehr automatisch).
-- Nicht angemeldete Besucher (anon) bekommen keinen Zugriff.
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.kategorien, public.buchungen to authenticated;
revoke all on public.kategorien, public.buchungen from anon;

-- 3) Speicher für Belege (Fotos/PDFs, max. 10 MB, nicht öffentlich)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('belege', 'belege', false, 10485760,
        array['image/jpeg','image/png','image/webp','image/heic','image/heif','application/pdf'])
on conflict (id) do nothing;

drop policy if exists "belege lesen" on storage.objects;
create policy "belege lesen" on storage.objects for select to authenticated
  using (bucket_id = 'belege' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "belege hochladen" on storage.objects;
create policy "belege hochladen" on storage.objects for insert to authenticated
  with check (bucket_id = 'belege' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "belege loeschen" on storage.objects;
create policy "belege loeschen" on storage.objects for delete to authenticated
  using (bucket_id = 'belege' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- 4) Standard-Kategorien (in der App unter "Kategorien" jederzeit änderbar)
create or replace function public.standard_kategorien(p_user uuid)
returns void language sql security definer set search_path = '' as $$
  insert into public.kategorien (user_id, typ, gruppe, name, sortierung)
  select p_user, k.typ, k.gruppe, k.name, k.sortierung
  from (values
    ('E','Einnahmen','Gehalt',1), ('E','Einnahmen','Familienbeihilfe',2),
    ('E','Einnahmen','Zinsen & Dividenden',3), ('E','Einnahmen','Rückerstattungen',4),
    ('E','Einnahmen','Sonstige Einnahmen',5),

    ('A','Wohnen','Miete / Kredit',100), ('A','Wohnen','Betriebskosten',101),
    ('A','Wohnen','Strom & Gas',102), ('A','Wohnen','Internet & Telefon',103),
    ('A','Wohnen','Rundfunkgebühr',104),
    ('A','Versicherungen','Haushaltsversicherung',110), ('A','Versicherungen','Kfz-Versicherung',111),
    ('A','Versicherungen','Kranken- & Unfallversicherung',112), ('A','Versicherungen','Lebensversicherung',113),
    ('A','Lebensmittel','Supermarkt',120), ('A','Lebensmittel','Bäckerei',121),
    ('A','Lebensmittel','Markt & Spezialitäten',122),
    ('A','Essen außer Haus','Restaurant',130), ('A','Essen außer Haus','Lieferdienst',131),
    ('A','Essen außer Haus','Kaffee & Snacks',132),
    ('A','Mobilität','Tanken / Laden',140), ('A','Mobilität','Öffentliche Verkehrsmittel',141),
    ('A','Mobilität','Parken & Maut',142), ('A','Mobilität','Auto-Service & Reparatur',143),
    ('A','Mobilität','Taxi',144),
    ('A','Haushalt','Drogerie & Hygiene',150), ('A','Haushalt','Haushaltswaren',151),
    ('A','Haushalt','Möbel & Einrichtung',152), ('A','Haushalt','Elektrogeräte',153),
    ('A','Gesundheit','Arzt',160), ('A','Gesundheit','Apotheke',161),
    ('A','Kinder','Kinderbetreuung',170), ('A','Kinder','Schule',171),
    ('A','Kinder','Spielzeug',172), ('A','Kinder','Taschengeld',173),
    ('A','Freizeit','Abos & Streaming',180), ('A','Freizeit','Hobbys & Sport',181),
    ('A','Freizeit','Ausflüge',182), ('A','Freizeit','Urlaub',183), ('A','Freizeit','Geschenke',184),
    ('A','Bekleidung','Kleidung',190), ('A','Bekleidung','Schuhe',191),
    ('A','Sonstiges','Gebühren & Steuern',200), ('A','Sonstiges','Spenden',201),
    ('A','Sonstiges','Sonstiges',202)
  ) as k(typ, gruppe, name, sortierung)
  on conflict (user_id, typ, name) do nothing;
$$;
revoke execute on function public.standard_kategorien(uuid) from public, anon, authenticated;

-- Neue Benutzer bekommen die Standard-Kategorien automatisch
create or replace function public.neuer_benutzer()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.standard_kategorien(new.id);
  return new;
end $$;
revoke execute on function public.neuer_benutzer() from public, anon, authenticated;

drop trigger if exists haushaltsbuch_neuer_benutzer on auth.users;
create trigger haushaltsbuch_neuer_benutzer after insert on auth.users
  for each row execute function public.neuer_benutzer();

-- Benutzer, die schon vor diesem Skript angelegt wurden und noch keine Kategorien haben
select public.standard_kategorien(u.id)
from auth.users u
where not exists (select 1 from public.kategorien k where k.user_id = u.id);

-- Fertig
select 'Fertig! Die Datenbank ist eingerichtet.' as ergebnis;
