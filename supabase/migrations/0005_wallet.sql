-- Nothing here is active until WALLET_ENABLED=true and the Apple credentials are set.
create table if not exists wallet_passes (
  profile_id uuid primary key references profiles(id) on delete cascade,
  serial_number text not null unique,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists wallet_registrations (
  id uuid primary key default gen_random_uuid(),
  serial_number text not null references wallet_passes(serial_number) on delete cascade,
  device_library_identifier text not null check (char_length(device_library_identifier) between 1 and 128),
  push_token text not null check (char_length(push_token) between 1 and 256),
  created_at timestamptz not null default now(),
  unique (device_library_identifier, serial_number)
);
create index if not exists wallet_registrations_device_idx on wallet_registrations (device_library_identifier);

alter table wallet_passes enable row level security;
alter table wallet_registrations enable row level security;
revoke all on wallet_passes, wallet_registrations from anon, authenticated;
