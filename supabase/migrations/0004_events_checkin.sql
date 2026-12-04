create table if not exists event_organizers (
  profile_id uuid primary key references profiles(id) on delete cascade,
  granted_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 100),
  description text check (description is null or char_length(description) <= 1000),
  location text check (location is null or char_length(location) <= 120),
  starts_at timestamptz not null,
  ends_at timestamptz,
  status text not null default 'draft' check (status in ('draft', 'open', 'closed')),
  require_verified boolean not null default true,
  created_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at)
);
create index if not exists events_created_by_idx on events (created_by, starts_at desc);
create index if not exists events_starts_idx on events (starts_at desc);

create table if not exists event_attendance (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  profile_id uuid not null references profiles(id) on delete cascade,
  checked_in_at timestamptz not null default now(),
  checked_in_by uuid references profiles(id) on delete set null,
  method text not null check (method in ('qr', 'manual')),
  unique (event_id, profile_id)
);
create index if not exists event_attendance_event_idx on event_attendance (event_id, checked_in_at desc);
create index if not exists event_attendance_profile_idx on event_attendance (profile_id);

create table if not exists checkin_tokens (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists checkin_tokens_profile_idx on checkin_tokens (profile_id);
create index if not exists checkin_tokens_expires_idx on checkin_tokens (expires_at);

alter table event_organizers enable row level security;
alter table events enable row level security;
alter table event_attendance enable row level security;
alter table checkin_tokens enable row level security;
revoke all on event_organizers, events, event_attendance, checkin_tokens from anon, authenticated;

update badge_definitions
set kind = 'verified', auto_rule = 'event_attendance', auto_config = '{"min_events": 1}',
    description = 'Checked in to a Hack Club event through HackID.'
where slug = 'event-participant' and kind = 'manual';
