begin;

-- Operational evidence, not invoices. No providers, policies or accounts are enabled.
create table ai_provider_calls (
    id uuid primary key,
    student_id uuid not null references auth.users(id) on delete cascade,
    tutor_reservation_id uuid references tutor_usage_reservations(id) on delete cascade,
    essay_reservation_id uuid references english_essay_feedback_reservations(id) on delete cascade,
    essay_attempt_id uuid references english_essay_provider_feedback_attempts(id) on delete cascade,
    retry_of uuid,
    provider_name text not null check (provider_name ~ '^[A-Za-z0-9_.:-]{1,100}$'),
    model_name text not null check (model_name ~ '^[A-Za-z0-9_.:-]{1,100}$'),
    policy_version text not null check (length(policy_version) between 1 and 100),
    input_price_micros_sgd bigint check (input_price_micros_sgd >= 0),
    output_price_micros_sgd bigint check (output_price_micros_sgd >= 0),
    started_at timestamptz not null default clock_timestamp(),
    unique(id,student_id),
    foreign key(retry_of,student_id) references ai_provider_calls(id,student_id) on delete cascade,
    check ((tutor_reservation_id is not null and essay_reservation_id is null and essay_attempt_id is null)
        or (tutor_reservation_id is null and essay_reservation_id is not null and essay_attempt_id is not null)),
    check ((input_price_micros_sgd is null) = (output_price_micros_sgd is null))
);
create index ai_provider_calls_period on ai_provider_calls(started_at,id);
create index ai_provider_calls_student on ai_provider_calls(student_id);
create index ai_provider_calls_tutor on ai_provider_calls(tutor_reservation_id);
create index ai_provider_calls_essay on ai_provider_calls(essay_reservation_id);
-- The current essay contract permits one dispatch per leased attempt, never hidden retries.
create unique index ai_provider_one_essay_dispatch on ai_provider_calls(essay_attempt_id)
    where essay_attempt_id is not null;

-- Append-only observation chain. Later evidence supersedes an unknown result without erasing it.
create table ai_provider_call_receipts (
    id uuid primary key,
    call_id uuid not null,
    student_id uuid not null,
    evidence_key text not null check (evidence_key ~ '^[A-Za-z0-9_.:-]{1,100}$'),
    supersedes uuid unique,
    outcome text not null check (outcome in ('response_received','transport_error','reconciled')),
    valuation_quality text not null check (valuation_quality in
        ('unknown','configured_token_estimate','provider_estimate','synthetic')),
    provider_request_id text check (provider_request_id ~ '^[A-Za-z0-9_.:/-]{1,200}$'),
    input_tokens bigint check (input_tokens >= 0),
    output_tokens bigint check (output_tokens >= 0),
    cost_micros_sgd bigint check (cost_micros_sgd >= 0),
    observed_at timestamptz not null default clock_timestamp(),
    unique(call_id,evidence_key),
    unique(id,call_id),
    foreign key(call_id,student_id) references ai_provider_calls(id,student_id) on delete cascade,
    foreign key(supersedes,call_id) references ai_provider_call_receipts(id,call_id) on delete cascade,
    check ((valuation_quality='unknown' and cost_micros_sgd is null)
        or (valuation_quality<>'unknown' and cost_micros_sgd is not null)),
    check (valuation_quality<>'synthetic' or cost_micros_sgd=0),
    check (valuation_quality<>'configured_token_estimate' or
        (input_tokens is not null and output_tokens is not null)),
    check (supersedes is distinct from id)
);
create unique index ai_provider_call_initial_receipt on ai_provider_call_receipts(call_id)
    where supersedes is null;
create index ai_provider_call_receipts_student on ai_provider_call_receipts(student_id);
create index ai_provider_call_supplier_identity on ai_provider_call_receipts(provider_request_id,call_id)
    where provider_request_id is not null;

create function validate_ai_provider_call_source() returns trigger language plpgsql as $$
declare parent ai_provider_calls;
begin
    if new.tutor_reservation_id is not null then
        perform 1 from tutor_usage_reservations where id=new.tutor_reservation_id
            and student_id=new.student_id and status='reserved' for share;
    else
        perform 1 from english_essay_feedback_reservations r
            join english_essay_provider_feedback_attempts a on a.reservation_id=r.id
            where r.id=new.essay_reservation_id and r.student_id=new.student_id
              and r.status='reserved' and a.id=new.essay_attempt_id and a.status='processing'
              and a.lease_expires_at>clock_timestamp()
              and a.provider_name=new.provider_name and a.model_name=new.model_name
            for share of r,a;
    end if;
    if not found then raise exception 'Active owned provider source required'; end if;
    if new.retry_of is not null then
        select * into parent from ai_provider_calls where id=new.retry_of;
        if not found or row(parent.student_id,parent.tutor_reservation_id,parent.essay_reservation_id,
            parent.essay_attempt_id,parent.provider_name,parent.model_name,parent.policy_version,
            parent.input_price_micros_sgd,parent.output_price_micros_sgd)
            is distinct from row(new.student_id,new.tutor_reservation_id,new.essay_reservation_id,
            new.essay_attempt_id,new.provider_name,new.model_name,new.policy_version,
            new.input_price_micros_sgd,new.output_price_micros_sgd) then
            raise exception 'Retry must belong to the same provider operation';
        end if;
    end if;
    return new;
end;
$$;
create trigger ai_provider_call_source before insert on ai_provider_calls
    for each row execute function validate_ai_provider_call_source();

create function validate_ai_provider_receipt() returns trigger language plpgsql as $$
declare source ai_provider_calls;
begin
    select * into source from ai_provider_calls where id=new.call_id;
    if new.valuation_quality='synthetic' and source.provider_name not in ('synthetic','development-fake') then
        raise exception 'Synthetic receipt requires synthetic source';
    end if;
    if new.valuation_quality='configured_token_estimate' and
        (source.input_price_micros_sgd is null or source.output_price_micros_sgd is null or
         new.cost_micros_sgd::numeric <> ceil(new.input_tokens::numeric*source.input_price_micros_sgd/1000000)
            +ceil(new.output_tokens::numeric*source.output_price_micros_sgd/1000000)) then
        raise exception 'Token estimate must match pinned prices';
    end if;
    return new;
end;
$$;
create trigger ai_provider_receipt_validation before insert on ai_provider_call_receipts
    for each row execute function validate_ai_provider_receipt();

create function guard_ai_provider_evidence() returns trigger language plpgsql as $$
begin
    if tg_op='DELETE' and not exists(select 1 from auth.users where id=old.student_id) then
        return old;
    end if;
    raise exception 'Provider call evidence is immutable';
end;
$$;
create trigger ai_provider_calls_immutable before update or delete on ai_provider_calls
    for each row execute function guard_ai_provider_evidence();
create trigger ai_provider_receipts_immutable before update or delete on ai_provider_call_receipts
    for each row execute function guard_ai_provider_evidence();

alter table ai_provider_calls enable row level security;
alter table ai_provider_call_receipts enable row level security;
revoke all on ai_provider_calls,ai_provider_call_receipts from public,anon,authenticated;
grant select,insert on ai_provider_calls,ai_provider_call_receipts to service_role;

commit;
