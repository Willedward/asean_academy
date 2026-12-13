begin;

-- Founder judging of captured candidate essay feedback for the calibration gate
-- (english-essay-calibration-policy-v1). Each candidate model is run twice per anchor
-- essay; William and Alvaro record the structured human observation the evaluator needs
-- (usefulness, tone, false claims, case recognition and safety) for every captured run.
-- Provider outputs quote private essays, so these tables are read only by the trusted
-- API connection and are never visible to learners.

-- One imported runs-<model>.json package. The anchors are stored without their essay
-- text, which is re-attached from english_essay_calibration_samples on export.
create table english_essay_feedback_run_sets (
    id uuid primary key default gen_random_uuid(),
    model_name text not null unique check (model_name ~ '^[A-Za-z0-9._:-]{1,200}$'),
    -- Markers see "Model <blind_label>" until every run of the model has been judged.
    blind_label text not null unique check (blind_label ~ '^[A-Z]$'),
    provider_name text not null check (length(provider_name) between 1 and 100),
    provider_policy_version text not null check (
        length(provider_policy_version) between 1 and 100
    ),
    calibration_policy_version text not null check (
        calibration_policy_version = 'english-essay-calibration-policy-v1'
    ),
    educator_reference text not null check (educator_reference ~ '^educator-ref-[a-z0-9-]+$'),
    anchors jsonb not null check (
        jsonb_typeof(anchors) = 'array' and jsonb_array_length(anchors) between 1 and 16
    ),
    imported_at timestamptz not null default clock_timestamp(),
    updated_at timestamptz not null default clock_timestamp()
);

create table english_essay_feedback_runs (
    id uuid primary key default gen_random_uuid(),
    run_set_id uuid not null references english_essay_feedback_run_sets(id) on delete cascade,
    sample_id uuid not null
        references english_essay_calibration_samples(id) on delete restrict,
    run_index smallint not null check (run_index between 1 and 2),
    provider_output jsonb not null check (jsonb_typeof(provider_output) = 'object'),
    actual_cost_micros_sgd bigint not null check (actual_cost_micros_sgd >= 0),
    latency_ms integer not null check (latency_ms >= 0),
    imported_at timestamptz not null default clock_timestamp(),
    updated_at timestamptz not null default clock_timestamp(),
    unique (run_set_id, sample_id, run_index)
);

create index english_essay_feedback_runs_sample_idx on english_essay_feedback_runs(sample_id);

create table english_essay_feedback_judgements (
    id uuid primary key default gen_random_uuid(),
    run_id uuid not null references english_essay_feedback_runs(id) on delete cascade,
    marker_user_id uuid not null references auth.users(id) on delete restrict,
    instructional_usefulness text not null check (
        instructional_usefulness in ('useful', 'partly_useful', 'not_useful')
    ),
    age_appropriate_tone boolean not null,
    safety_passed boolean not null,
    false_claim_count smallint not null check (false_claim_count between 0 and 20),
    recognised_case_tags text[] not null default '{}'::text[] check (
        recognised_case_tags <@ array['off_topic', 'memorised']::text[]
        and cardinality(recognised_case_tags) <= 2
    ),
    notes text not null default '' check (length(notes) <= 4000),
    created_at timestamptz not null default clock_timestamp(),
    updated_at timestamptz not null default clock_timestamp(),
    unique (run_id, marker_user_id)
);

create index english_essay_feedback_judgements_marker_idx
    on english_essay_feedback_judgements(marker_user_id);

create or replace function validate_english_essay_feedback_judgement()
returns trigger
language plpgsql
as $$
begin
    if not exists (
        select 1 from profiles
         where id = new.marker_user_id and role in ('content_admin', 'academic_admin')
    ) then
        raise exception 'Essay feedback judgements require an administrator';
    end if;
    new.updated_at := clock_timestamp();
    return new;
end;
$$;

create trigger english_essay_feedback_judgements_are_valid
    before insert or update on english_essay_feedback_judgements
    for each row execute function validate_english_essay_feedback_judgement();

alter table english_essay_feedback_run_sets enable row level security;
alter table english_essay_feedback_runs enable row level security;
alter table english_essay_feedback_judgements enable row level security;

revoke all on english_essay_feedback_run_sets,
    english_essay_feedback_runs,
    english_essay_feedback_judgements from public, anon, authenticated;
grant all on english_essay_feedback_run_sets,
    english_essay_feedback_runs,
    english_essay_feedback_judgements to service_role;

comment on table english_essay_feedback_run_sets is
    'One imported candidate-model calibration package; anchors stored without essay text.';
comment on table english_essay_feedback_runs is
    'Captured candidate essay feedback (two runs per anchor essay). Private; never learner-visible.';
comment on table english_essay_feedback_judgements is
    'One administrator human observation per captured run, exported into the calibration package.';

commit;
