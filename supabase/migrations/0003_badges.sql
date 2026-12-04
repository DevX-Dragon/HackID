create table if not exists badge_definitions (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,40}$'),
  name text not null check (char_length(name) between 1 and 60),
  description text not null check (char_length(description) between 1 and 200),
  icon text not null default 'award',
  color text not null default '#ec3750' check (color ~ '^#[0-9a-fA-F]{6}$'),
  kind text not null check (kind in ('manual', 'verified')),
  auto_rule text,
  auto_config jsonb not null default '{}'::jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check ((kind = 'verified') = (auto_rule is not null))
);

create table if not exists member_badges (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  badge_id uuid not null references badge_definitions(id) on delete restrict,
  source text not null check (source in ('manual', 'verified')),
  issued_by uuid references profiles(id) on delete set null,
  issued_at timestamptz not null default now(),
  note text check (note is null or char_length(note) <= 200),
  revoked_at timestamptz,
  revoked_by uuid references profiles(id) on delete set null,
  revoke_reason text check (revoke_reason is null or char_length(revoke_reason) <= 200),
  unique (profile_id, badge_id)
);
create index if not exists member_badges_profile_idx on member_badges (profile_id) where revoked_at is null;
create index if not exists member_badges_recent_idx on member_badges (issued_at desc) where revoked_at is null;

-- Append-only achievement history.
create table if not exists badge_events (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  badge_id uuid not null references badge_definitions(id) on delete restrict,
  action text not null check (action in ('issued', 'reissued', 'revoked', 'restored')),
  source text not null check (source in ('manual', 'verified')),
  actor_id uuid references profiles(id) on delete set null,
  actor_username text,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists badge_events_profile_idx on badge_events (profile_id, created_at desc);

alter table public_profiles add column if not exists show_badges boolean not null default true;

alter table badge_definitions enable row level security;
alter table member_badges enable row level security;
alter table badge_events enable row level security;
revoke all on badge_definitions, member_badges, badge_events from anon, authenticated;

insert into badge_definitions (slug, name, description, icon, color, kind, auto_rule, auto_config) values
  ('early-member', 'Early HackID Member', 'One of the first verified members to join HackID.', 'rocket', '#ec3750', 'verified', 'early_member', '{"max_sequence": 250}'),
  ('event-participant', 'Hack Club Event Participant', 'Took part in a Hack Club event.', 'calendar-check', '#338eda', 'manual', null, '{}'),
  ('community-contributor', 'Community Contributor', 'Helped make the Hack Club community better.', 'heart-handshake', '#33d6a6', 'manual', null, '{}'),
  ('project-builder', 'Project Builder', 'Shipped a project reviewed by the HackID team.', 'hammer', '#ff8c37', 'manual', null, '{}'),
  ('open-source', 'Open Source Contributor', 'Contributed to an open source project.', 'git-branch', '#a633d6', 'manual', null, '{}'),
  ('mentor', 'Mentor', 'Guides other Hack Clubbers.', 'graduation-cap', '#5bc0de', 'manual', null, '{}')
on conflict (slug) do nothing;
