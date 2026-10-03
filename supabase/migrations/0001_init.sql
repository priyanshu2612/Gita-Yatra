-- Gita Yatra backend. Run once in the Supabase SQL editor.
-- No sign-in yet: devices are identified by a random UUID generated on the phone.
-- Tables have RLS enabled; the anon role can only do what is granted below.

-- ───────── Content (public read-only; edited by you via dashboard / service key) ─────────
create table if not exists public.content_items (
  kind        text not null check (kind in ('shlok','lesson','collection','episode')),
  id          text not null,
  sort_index  int  not null default 0,
  data        jsonb not null,
  version     int  not null default 1,
  published   boolean not null default true,
  updated_at  timestamptz not null default now(),
  primary key (kind, id)
);
alter table public.content_items enable row level security;
drop policy if exists "content is publicly readable" on public.content_items;
create policy "content is publicly readable" on public.content_items
  for select to anon, authenticated using (published);

-- ───────── Per-device progress backup ─────────
-- No policies on purpose: anon cannot touch the table directly, only via the functions below.
create table if not exists public.device_state (
  device_id   uuid primary key,
  state       jsonb not null,
  updated_at  timestamptz not null default now()
);
alter table public.device_state enable row level security;

create or replace function public.upsert_device_state(p_device_id uuid, p_state jsonb)
returns void language sql security definer set search_path = public as $$
  insert into public.device_state (device_id, state, updated_at)
  values (p_device_id, p_state, now())
  on conflict (device_id) do update set state = excluded.state, updated_at = now();
$$;

create or replace function public.get_device_state(p_device_id uuid)
returns jsonb language sql security definer set search_path = public stable as $$
  select state from public.device_state where device_id = p_device_id;
$$;

create or replace function public.delete_device_data(p_device_id uuid)
returns void language sql security definer set search_path = public as $$
  delete from public.device_state where device_id = p_device_id;
  delete from public.analytics_events where device_id = p_device_id;
$$;

-- ───────── Analytics (insert-only from the app) ─────────
create table if not exists public.analytics_events (
  id          bigint generated always as identity primary key,
  device_id   uuid not null,
  name        text not null check (char_length(name) <= 64),
  props       jsonb not null default '{}'::jsonb check (pg_column_size(props) <= 2048),
  at          timestamptz not null,
  received_at timestamptz not null default now()
);
create index if not exists analytics_events_name_at on public.analytics_events (name, at);
alter table public.analytics_events enable row level security;
drop policy if exists "anyone can insert events" on public.analytics_events;
create policy "anyone can insert events" on public.analytics_events
  for insert to anon, authenticated with check (true);

-- ───────── Lock down function execution ─────────
revoke all on function public.upsert_device_state(uuid, jsonb) from public;
revoke all on function public.get_device_state(uuid) from public;
revoke all on function public.delete_device_data(uuid) from public;
grant execute on function public.upsert_device_state(uuid, jsonb) to anon, authenticated;
grant execute on function public.get_device_state(uuid) to anon, authenticated;
grant execute on function public.delete_device_data(uuid) to anon, authenticated;
