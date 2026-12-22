-- KultiApp 5.6.1: sin cuenta solo se leen las fotos del catálogo público.
-- Aplicada el 22-12-2026 como `kultiapp_v561_fotos_de_pedidos_privadas`. Reemplaza la función de SCHEMA_V32.sql.
-- Las fotos de un pedido las entrega la función `fotos-seguimiento`, que exige el token del enlace.
create or replace function private.is_public_photo(p_name text) returns boolean
language sql security definer stable set search_path = '' as $$
 select exists(select 1 from public.products p join public.workspace_settings s on s.workspace_id = p.workspace_id
               where p.photo_path = p_name and p.catalog_visible and p.status = 'active' and s.catalog_slug is not null
                 and split_part(p_name, '/', 1) = p.workspace_id::text);
$$;
