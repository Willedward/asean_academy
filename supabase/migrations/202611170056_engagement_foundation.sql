begin;

create table engagement_policies (
    policy_key text primary key check (length(policy_key) between 1 and 120),
    content_sha256 text not null check (content_sha256 ~ '^[0-9a-f]{64}$'),
    payload jsonb not null check (jsonb_typeof(payload) = 'object')
);
create table engagement_accounts (
    student_id uuid primary key references auth.users(id) on delete cascade,
    policy_key text not null references engagement_policies(policy_key) on delete restrict,
    eligible boolean not null default true,
    unique(student_id,policy_key)
);
create table engagement_xp_events (
    id uuid primary key default gen_random_uuid(),
    student_id uuid not null references auth.users(id) on delete cascade,
    policy_key text not null references engagement_policies(policy_key) on delete restrict,
    kind text not null check (kind in ('award', 'reversal')),
    subject text not null check (subject in ('maths', 'english', 'gat')),
    action text not null check (action in ('lesson_completed', 'practice_completed', 'checkpoint_passed')),
    source_key text not null check (length(source_key) between 1 and 200),
    points integer not null check (points between -1000 and 1000),
    qualifies_streak boolean not null,
    credited_at timestamptz not null,
    credit_day date not null,
    credit_week date not null check (extract(isodow from credit_week) = 1),
    created_at timestamptz not null,
    reverses_event_id uuid unique,
    reason_code text,
    unique(id, student_id),
    foreign key(student_id,policy_key)
        references engagement_accounts(student_id,policy_key) on delete cascade,
    foreign key(reverses_event_id, student_id)
        references engagement_xp_events(id, student_id) on delete cascade,
    check ((kind = 'award' and points >= 0 and reverses_event_id is null and reason_code is null)
        or (kind = 'reversal' and points <= 0 and reverses_event_id is not null
            and reason_code is not null and qualifies_streak = false))
);
create unique index engagement_award_identity on engagement_xp_events(student_id,subject,action,source_key)
    where kind = 'award';
create index engagement_student_period on engagement_xp_events(student_id,credit_week,credit_day);

create table engagement_leagues (
    league_key text primary key check (length(league_key) between 1 and 120),
    policy_key text not null references engagement_policies(policy_key) on delete restrict,
    title text not null check (length(title) between 1 and 200)
);
create table engagement_memberships (
    id uuid primary key default gen_random_uuid(),
    league_key text not null references engagement_leagues(league_key) on delete restrict,
    student_id uuid not null references auth.users(id) on delete cascade,
    public_alias text not null check (public_alias ~ '^Hornbill [0-9A-F]{12}$'),
    opted_in boolean not null default false,
    ranking_since timestamptz,
    unique(league_key,student_id),
    unique(league_key,public_alias),
    check (not opted_in or ranking_since is not null)
);

create function guard_engagement_policy() returns trigger language plpgsql as $$
begin
    raise exception 'Engagement policy versions are immutable';
end;
$$;
create trigger engagement_policy_immutable before update or delete on engagement_policies
    for each row execute function guard_engagement_policy();
create trigger engagement_league_configuration_immutable before update or delete on engagement_leagues
    for each row execute function guard_engagement_policy();

create function guard_engagement_account_policy() returns trigger language plpgsql as $$
begin
    if new.policy_key is distinct from old.policy_key or new.student_id is distinct from old.student_id then
        raise exception 'Engagement account policy and timezone are pinned';
    end if;
    return new;
end;
$$;
create trigger engagement_account_policy_pinned before update on engagement_accounts
    for each row execute function guard_engagement_account_policy();

create function guard_engagement_xp_evidence() returns trigger language plpgsql as $$
begin
    if tg_op = 'DELETE' then
        -- Allow account-erasure cascades only, after auth.users is removed.
        if not exists(select 1 from auth.users where id = old.student_id) then
            return old;
        end if;
    end if;
    raise exception 'XP evidence is append-only; use a compensating event';
end;
$$;
create trigger engagement_xp_append_only before update or delete on engagement_xp_events
    for each row execute function guard_engagement_xp_evidence();

alter table engagement_policies enable row level security;
alter table engagement_accounts enable row level security;
alter table engagement_xp_events enable row level security;
alter table engagement_leagues enable row level security;
alter table engagement_memberships enable row level security;
revoke all on engagement_policies,engagement_accounts,engagement_xp_events,
    engagement_leagues,engagement_memberships from public,anon,authenticated;

commit;
