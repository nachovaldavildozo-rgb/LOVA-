-- =====================================================================
--  LÖVA · Etapa 1 · base de datos segura (Supabase)
--  Cómo usarlo: Supabase > SQL Editor > New query > pega TODO esto > Run.
--  Si avisa de RLS, elige "Run and enable RLS".
--  Es seguro ejecutarlo más de una vez.
-- =====================================================================

-- 1) Administradores ---------------------------------------------------
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  creado  timestamptz not null default now()
);
alter table public.admins enable row level security;
drop policy if exists "admin se ve a si mismo" on public.admins;
create policy "admin se ve a si mismo" on public.admins for select to authenticated using (user_id = auth.uid());
revoke all on public.admins from anon, authenticated;
grant select on public.admins to authenticated;

create or replace function public.es_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;
revoke all on function public.es_admin() from public;
grant execute on function public.es_admin() to anon, authenticated;

-- 2) Pedidos -----------------------------------------------------------
create table if not exists public.pedidos (
  id              uuid primary key,
  codigo          text not null unique,
  nombre          text not null check (char_length(nombre) between 3 and 80),
  telefono        text not null check (char_length(telefono) between 7 and 20),
  notas           text check (char_length(notas) <= 400),
  items           jsonb not null,
  total           numeric(10,2) not null check (total > 0 and total < 100000),
  grande          boolean not null default false,
  comprobante_path text not null,
  archivos        jsonb not null default '[]'::jsonb,
  estado          text not null default 'nuevo' check (estado in ('nuevo','verificado','produccion','listo','entregado','cancelado')),
  ip_hash         text,
  created_at      timestamptz not null default now()
);
alter table public.pedidos enable row level security;

revoke all on public.pedidos from anon, authenticated;
grant insert on public.pedidos to anon;
grant select, update, delete on public.pedidos to authenticated;

drop policy if exists "clientes crean pedidos" on public.pedidos;
create policy "clientes crean pedidos" on public.pedidos for insert to anon
with check (
  estado = 'nuevo'
  and jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 60
  and pg_column_size(items) < 250000
  and jsonb_typeof(archivos) = 'array' and jsonb_array_length(archivos) <= 200
  and codigo = 'LOVA-' || upper(substr(id::text, 1, 6))
  and comprobante_path like id::text || '/%'
);
drop policy if exists "admin ve pedidos" on public.pedidos;
create policy "admin ve pedidos" on public.pedidos for select to authenticated using (public.es_admin());
drop policy if exists "admin edita pedidos" on public.pedidos;
create policy "admin edita pedidos" on public.pedidos for update to authenticated using (public.es_admin()) with check (public.es_admin());
drop policy if exists "admin borra pedidos" on public.pedidos;
create policy "admin borra pedidos" on public.pedidos for delete to authenticated using (public.es_admin());

-- Antes de guardar: limita pedidos por conexión (anti-spam) y guarda una huella de la IP (no la IP).
create or replace function public.pedidos_antes() returns trigger
language plpgsql security definer set search_path = public as $$
declare h text; n int;
begin
  h := md5(coalesce(nullif(split_part(coalesce(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ''), ',', 1), ''), '?') || ':lova');
  select count(*) into n from public.pedidos where ip_hash = h and created_at > now() - interval '1 hour';
  if n >= 8 then raise exception 'Demasiados pedidos desde tu conexión. Inténtalo en un rato o escríbenos por WhatsApp.'; end if;
  new.ip_hash := h; new.estado := 'nuevo';
  return new;
end $$;
drop trigger if exists pedidos_antes on public.pedidos;
create trigger pedidos_antes before insert on public.pedidos for each row execute function public.pedidos_antes();

-- 3) Noticias de la portada -------------------------------------------
create table if not exists public.noticias (
  id bigint generated always as identity primary key,
  tag text not null check (char_length(tag) between 1 and 20),
  titulo text not null check (char_length(titulo) between 1 and 80),
  texto text not null check (char_length(texto) between 1 and 220),
  publicado boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.noticias enable row level security;
revoke all on public.noticias from anon, authenticated;
grant select on public.noticias to anon;
grant select, insert, update, delete on public.noticias to authenticated;
drop policy if exists "todos leen noticias" on public.noticias;
create policy "todos leen noticias" on public.noticias for select to anon, authenticated using (publicado or public.es_admin());
drop policy if exists "admin gestiona noticias" on public.noticias;
create policy "admin gestiona noticias" on public.noticias for all to authenticated using (public.es_admin()) with check (public.es_admin());

-- 4) Archivos privados (diseños, fotos con caras, comprobantes) --------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pedidos', 'pedidos', false, 5242880, array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do update set public = false, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','application/pdf'];

-- Solo se puede subir a la carpeta de un pedido creado hace menos de 20 minutos y con pocos archivos.
create or replace function public.puede_subir(carpeta text) returns boolean
language sql stable security definer set search_path = public, storage as $$
  select carpeta ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and exists (select 1 from public.pedidos p where p.id = carpeta::uuid and p.created_at > now() - interval '20 minutes')
    and (select count(*) from storage.objects o where o.bucket_id = 'pedidos' and o.name like carpeta || '/%') < 200;
$$;
revoke all on function public.puede_subir(text) from public;
grant execute on function public.puede_subir(text) to anon, authenticated;

drop policy if exists "clientes suben a su pedido" on storage.objects;
create policy "clientes suben a su pedido" on storage.objects for insert to anon
with check (bucket_id = 'pedidos' and name ~ '^[0-9a-f-]{36}/[A-Za-z0-9._-]{1,80}$' and public.puede_subir((storage.foldername(name))[1]));
drop policy if exists "admin ve archivos" on storage.objects;
create policy "admin ve archivos" on storage.objects for select to authenticated using (bucket_id = 'pedidos' and public.es_admin());
drop policy if exists "admin borra archivos" on storage.objects;
create policy "admin borra archivos" on storage.objects for delete to authenticated using (bucket_id = 'pedidos' and public.es_admin());

-- 5) Avisos en tiempo real para el panel de administrador ---------------
do $$ begin
  alter publication supabase_realtime add table public.pedidos;
exception when duplicate_object then null; when undefined_object then null; end $$;

-- =====================================================================
-- DESPUÉS de crear tu usuario en Authentication > Users, ejecuta ESTO
-- (cambia el correo por el tuyo) para volverte administrador:
--
--   insert into public.admins (user_id)
--   select id from auth.users where email = 'tu-correo@gmail.com';
-- =====================================================================
