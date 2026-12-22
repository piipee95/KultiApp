-- Un visitante sin cuenta ve las fotos del catálogo y ninguna de pedidos (SCHEMA_V56_1.sql).
create schema private; create schema storage;
do $$ begin if not exists(select 1 from pg_roles where rolname = 'anon') then create role anon; end if; end $$;
create table public.workspace_settings(workspace_id uuid primary key, catalog_slug text);
create table public.products(workspace_id uuid, photo_path text, catalog_visible boolean, status text);
create table storage.objects(bucket_id text, name text);
alter table storage.objects enable row level security;
grant usage on schema storage, private to anon; grant select on storage.objects to anon;
\ir ../../docs/migraciones/SCHEMA_V56_1.sql
create policy product_photos_public_read on storage.objects for select to anon
 using(bucket_id = 'product-photos' and private.is_public_photo(name));
\set a '11111111-1111-1111-1111-111111111111'
\set b '22222222-2222-2222-2222-222222222222'
insert into public.workspace_settings values (:'a', 'taller'), (:'b', null);
insert into public.products values
 (:'a', :'a' || '/p1.jpg', true, 'active'), (:'a', :'a' || '/oculto.jpg', false, 'active'),
 (:'a', :'b' || '/orders/o1/ajena.jpg', true, 'active'), (:'b', :'b' || '/sin-catalogo.jpg', true, 'active');
insert into storage.objects select 'product-photos', n from unnest(array[:'a' || '/p1.jpg', :'a' || '/oculto.jpg',
 :'a' || '/orders/o1/a.jpg', :'b' || '/orders/o1/ajena.jpg', :'b' || '/sin-catalogo.jpg']) n;
set role anon;
do $$ begin
 if (select array_agg(name) from storage.objects) is distinct from array['11111111-1111-1111-1111-111111111111/p1.jpg'] then
  raise exception 'FALLÓ: el visitante ve %', (select array_agg(name) from storage.objects);
 end if;
 raise notice 'TODO OK: fotos públicas';
end $$;
