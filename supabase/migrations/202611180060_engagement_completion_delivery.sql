begin;

-- Nothing is enabled by this migration. Trusted operators explicitly register test accounts.
create table engagement_delivery_accounts (
    student_id uuid primary key references engagement_accounts(student_id) on delete cascade,
    enabled boolean not null default false,
    activated_at timestamptz not null default clock_timestamp()
);
create table engagement_completion_outbox (
    id uuid primary key default gen_random_uuid(),
    student_id uuid not null references auth.users(id) on delete cascade,
    source_kind text not null check (source_kind in
        ('maths_practice','maths_checkpoint','english_practice','english_checkpoint','gat_preview')),
    source_id uuid not null,
    captured_at timestamptz not null default clock_timestamp(),
    status text not null default 'pending' check (status in ('pending','delivered','ignored')),
    event_id uuid,
    reason_code text,
    processed_at timestamptz,
    attempt_count integer not null default 0 check (attempt_count>=0),
    last_attempt_at timestamptz,
    last_error_code text,
    unique(student_id,source_kind,source_id),
    foreign key(event_id,student_id) references engagement_xp_events(id,student_id) on delete cascade,
    check ((status='pending' and processed_at is null and event_id is null and reason_code is null)
        or (status='delivered' and processed_at is not null and event_id is not null and reason_code is null)
        or (status='ignored' and processed_at is not null and event_id is null and reason_code is not null))
);
create index engagement_completion_pending on engagement_completion_outbox(captured_at,id)
    where status='pending';

-- The same view powers transactional capture and bounded repair of missed deliveries.
-- It deliberately excludes diagnostics, mocks, essays, hint use and retry-review sessions.
create view engagement_completion_candidates as
    select s.student_id, 'maths_practice'::text as source_kind, s.id as source_id,
        s.created_at as started_at,s.completed_at as received_at
    from practice_sessions s where s.status='completed' and s.scope->>'mode'='guided_practice'
    union all
    select s.student_id, 'maths_checkpoint', s.id, s.created_at,s.completed_at
    from practice_sessions s where s.status='completed' and s.scope->>'mode'='checkpoint'
      and exists(select 1 from mastery_events m where m.student_id=s.student_id
          and m.source_practice_session_id=s.id and m.event_type='checkpoint_passed')
    union all
    select s.student_id, 'english_practice', s.id, s.created_at,s.completed_at
    from english_practice_sessions s where s.status='completed' and s.mode='guided_practice'
    union all
    select s.student_id, 'english_checkpoint', s.id, s.created_at,s.completed_at
    from english_checkpoint_sessions s where s.status='completed' and s.passed
    union all
    select s.student_id, 'gat_preview', s.id, s.started_at,s.submitted_at
    from gat_sessions s where s.status='submitted';

create function capture_engagement_completion() returns trigger language plpgsql as $$
declare
    source uuid;
begin
    if tg_table_name='mastery_events' then
        source := (to_jsonb(new)->>'source_practice_session_id')::uuid;
    else
        source := new.id;
    end if;
    insert into engagement_completion_outbox(student_id,source_kind,source_id,captured_at)
    select c.student_id,c.source_kind,c.source_id,c.received_at from engagement_completion_candidates c
    join engagement_delivery_accounts a on a.student_id=c.student_id
    where a.enabled and c.started_at >= a.activated_at and c.source_id=source
      and c.student_id=new.student_id
    on conflict(student_id,source_kind,source_id) do nothing;
    return new;
end;
$$;
create trigger engagement_maths_completion after insert or update of status on practice_sessions
    for each row when (new.status='completed') execute function capture_engagement_completion();
create trigger engagement_maths_checkpoint after insert on mastery_events
    for each row when (new.event_type='checkpoint_passed') execute function capture_engagement_completion();
create trigger engagement_english_practice after insert or update of status on english_practice_sessions
    for each row when (new.status='completed') execute function capture_engagement_completion();
create trigger engagement_english_checkpoint after insert or update of status on english_checkpoint_sessions
    for each row when (new.status='completed' and new.passed) execute function capture_engagement_completion();
create trigger engagement_gat_preview after insert or update of status on gat_sessions
    for each row when (new.status='submitted') execute function capture_engagement_completion();

create function guard_engagement_delivery_evidence() returns trigger language plpgsql as $$
begin
    if tg_op='DELETE' then
        if not exists(select 1 from auth.users where id=old.student_id) then return old; end if;
        raise exception 'Completion delivery evidence cannot be deleted';
    end if;
    if row(new.student_id,new.source_kind,new.source_id,new.captured_at)
        is distinct from row(old.student_id,old.source_kind,old.source_id,old.captured_at)
        or old.status <> 'pending' then
        raise exception 'Completion delivery identity and final receipts are immutable';
    end if;
    return new;
end;
$$;
create trigger engagement_completion_receipts before update or delete on engagement_completion_outbox
    for each row execute function guard_engagement_delivery_evidence();
create function guard_engagement_delivery_activation() returns trigger language plpgsql as $$
begin
    if row(new.student_id,new.activated_at) is distinct from row(old.student_id,old.activated_at) then
        raise exception 'Completion delivery activation is pinned';
    end if;
    return new;
end;
$$;
create trigger engagement_delivery_activation before update on engagement_delivery_accounts
    for each row execute function guard_engagement_delivery_activation();

alter table engagement_delivery_accounts enable row level security;
alter table engagement_completion_outbox enable row level security;
revoke all on engagement_delivery_accounts,engagement_completion_outbox,
    engagement_completion_candidates from public,anon,authenticated;
grant all on engagement_delivery_accounts,engagement_completion_outbox to service_role;
grant select on engagement_completion_candidates to service_role;

commit;
