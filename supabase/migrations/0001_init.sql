create extension if not exists pgcrypto;

create sequence if not exists hackid_seq start 1;

create or replace function next_hackid() returns text
language sql volatile as $$
  select 'HC-' || to_char(now() at time zone 'utc', 'YYYY') || '-' || lpad(nextval('hackid_seq')::text, 6, '0');
$$;

create or replace function set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table profiles (
  id uuid primary key default gen_random_uuid(),
  hackclub_identity_id text not null unique,
  slack_id text unique,
  first_name text,
  last_name text,
  display_name text not null,
  username text not null unique,
  email text,
  avatar_url text,
  country text check (country is null or country ~ '^[A-Z]{2}$'),
  bio text check (bio is null or char_length(bio) <= 280),
  skills text[] not null default '{}',
  interests text[] not null default '{}',
  social_links jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_login_at timestamptz,
  constraint username_format check (username ~ '^[a-z0-9][a-z0-9_-]{2,29}$')
);
create index profiles_display_name_idx on profiles (lower(display_name));
create index profiles_country_idx on profiles (country);
create index profiles_skills_idx on profiles using gin (skills);
create index profiles_interests_idx on profiles using gin (interests);
create trigger profiles_updated before update on profiles for each row execute function set_updated_at();

create table memberships (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references profiles(id) on delete cascade,
  hackid text not null unique default next_hackid(),
  provider text not null default 'hackclub_auth',
  provider_verification_status text not null default 'needs_submission'
    check (provider_verification_status in ('needs_submission','pending','verified','ineligible')),
  membership_status text not null default 'active' check (membership_status in ('active','suspended')),
  member_since timestamptz not null default now(),
  last_synced_at timestamptz
);

create table verification_records (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references profiles(id) on delete cascade,
  verification_token_hash text not null unique,
  verification_token_enc text not null,
  verification_status text not null default 'not_verified'
    check (verification_status in ('verified','pending','not_verified','revoked')),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger verification_updated before update on verification_records for each row execute function set_updated_at();

create table card_customizations (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references profiles(id) on delete cascade,
  template text not null default 'classic' check (template in ('classic','developer','minimal','creative')),
  theme text not null default 'light' check (theme in ('light','dark')),
  accent_color text not null default '#ec3750' check (accent_color ~ '^#[0-9a-fA-F]{6}$'),
  layout text not null default 'horizontal' check (layout in ('horizontal','vertical')),
  visibility_settings jsonb not null default '{"country":true,"member_since":true,"username":true}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger card_updated before update on card_customizations for each row execute function set_updated_at();

create table public_profiles (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references profiles(id) on delete cascade,
  username text not null unique,
  is_public boolean not null default false,
  show_slack boolean not null default false,
  show_country boolean not null default true,
  show_bio boolean not null default true,
  show_skills boolean not null default true,
  show_interests boolean not null default true,
  show_projects boolean not null default true,
  show_avatar boolean not null default true
);
create index public_profiles_public_idx on public_profiles (is_public) where is_public;

create table projects (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  description text check (description is null or char_length(description) <= 400),
  url text,
  image_url text,
  created_at timestamptz not null default now()
);
create index projects_profile_idx on projects (profile_id);

create table admin_users (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references profiles(id) on delete cascade,
  role text not null default 'moderator' check (role in ('moderator','admin')),
  created_at timestamptz not null default now()
);

create table reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references profiles(id) on delete set null,
  reported_profile_id uuid not null references profiles(id) on delete cascade,
  reason text not null check (char_length(reason) between 5 and 500),
  status text not null default 'open' check (status in ('open','reviewing','resolved','dismissed')),
  created_at timestamptz not null default now()
);
create index reports_status_idx on reports (status, created_at desc);

create table sessions (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  profile_id uuid not null references profiles(id) on delete cascade,
  access_token_enc text,
  refresh_token_enc text,
  access_expires_at timestamptz,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  user_agent text
);
create index sessions_profile_idx on sessions (profile_id);
create index sessions_expires_idx on sessions (expires_at);

create table rate_limits (
  key text not null,
  window_start timestamptz not null,
  count integer not null default 0,
  primary key (key, window_start)
);

create table activity_events (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references profiles(id) on delete cascade,
  kind text not null,
  detail text,
  created_at timestamptz not null default now()
);
create index activity_profile_idx on activity_events (profile_id, created_at desc);
create index activity_recent_idx on activity_events (created_at desc);

create or replace function hit_rate_limit(p_key text, p_window_seconds integer, p_max integer)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  w timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  c integer;
begin
  insert into rate_limits (key, window_start, count) values (p_key, w, 1)
  on conflict (key, window_start) do update set count = rate_limits.count + 1
  returning count into c;
  delete from rate_limits where window_start < now() - interval '1 day';
  return c <= p_max;
end;
$$;

alter table profiles enable row level security;
alter table memberships enable row level security;
alter table verification_records enable row level security;
alter table card_customizations enable row level security;
alter table public_profiles enable row level security;
alter table projects enable row level security;
alter table admin_users enable row level security;
alter table reports enable row level security;
alter table sessions enable row level security;
alter table rate_limits enable row level security;
alter table activity_events enable row level security;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from anon, authenticated;

create policy "public profiles are readable" on public_profiles for select to anon, authenticated using (is_public);
grant select (username, is_public) on public_profiles to anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/webp'])
on conflict (id) do nothing;
