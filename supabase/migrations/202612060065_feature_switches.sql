begin;

-- Staff on/off switches that take effect without a redeploy. Only the API writes here,
-- and only for an administrator. No row means the switch falls back to the deploy setting.
create table feature_switches (
    switch_key text primary key check (switch_key in ('league')),
    enabled boolean not null,
    updated_by uuid references auth.users(id) on delete set null,
    updated_at timestamptz not null default clock_timestamp()
);

alter table feature_switches enable row level security;
revoke all on feature_switches from public, anon, authenticated;

commit;
