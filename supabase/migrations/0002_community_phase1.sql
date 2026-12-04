create extension if not exists pg_trgm;

alter table profiles add column if not exists cover_url text;

alter table public_profiles add column if not exists show_in_directory boolean not null default true;
alter table public_profiles add column if not exists featured_at timestamptz;


create index if not exists profiles_username_trgm_idx on profiles using gin (username gin_trgm_ops);
create index if not exists profiles_display_name_trgm_idx on profiles using gin (display_name gin_trgm_ops);
create index if not exists public_profiles_listed_idx on public_profiles (profile_id) where is_public and show_in_directory;
create index if not exists public_profiles_featured_idx on public_profiles (featured_at desc) where featured_at is not null;

create table if not exists audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references profiles(id) on delete set null,
  actor_username text,
  action text not null,
  target_type text not null,
  target_id uuid,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists audit_log_created_idx on audit_log (created_at desc);
create index if not exists audit_log_target_idx on audit_log (target_type, target_id, created_at desc);
alter table audit_log enable row level security;
revoke all on audit_log from anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portfolio', 'portfolio', true, 3145728, array['image/webp'])
on conflict (id) do nothing;
