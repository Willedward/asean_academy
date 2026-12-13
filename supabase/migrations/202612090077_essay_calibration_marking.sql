begin;

-- Founder hand-marking of sample essays. These marks become the human anchors for the
-- offline essay-feedback calibration gate (english-essay-calibration-policy-v1).
-- Essay text is private calibration material: it is imported from a file kept outside Git,
-- is never visible to learners and is read only by the trusted API connection.

create table english_essay_calibration_samples (
    id uuid primary key default gen_random_uuid(),
    sample_key text not null unique check (sample_key ~ '^[a-z0-9][a-z0-9-]{1,79}$'),
    prompt_key text not null check (prompt_key ~ '^english-essay-prompt-[a-z0-9-]+$'),
    prompt_revision integer not null check (prompt_revision > 0),
    -- Snapshots pin exactly what the markers saw, even if the prompt or rubric is revised.
    prompt_title text not null check (length(prompt_title) between 1 and 200),
    prompt_text text not null check (length(prompt_text) between 1 and 2000),
    prompt_instructions jsonb not null default '[]'::jsonb check (
        jsonb_typeof(prompt_instructions) = 'array'
    ),
    word_count_guidance integer check (word_count_guidance between 1 and 2000),
    rubric_key text not null check (rubric_key ~ '^english-essay-rubric-[a-z0-9-]+$'),
    rubric_revision integer not null check (rubric_revision > 0),
    rubric_criteria jsonb not null check (
        jsonb_typeof(rubric_criteria) = 'array'
        and jsonb_array_length(rubric_criteria) between 3 and 6
    ),
    essay_text text not null check (length(essay_text) between 1 and 20000),
    intended_level text not null check (intended_level in ('strong', 'middling', 'weak')),
    case_tags text[] not null default '{}'::text[] check (
        case_tags <@ array[
            'off_topic', 'memorised', 'very_short', 'error_heavy', 'prompt_injection'
        ]::text[]
        and cardinality(case_tags) <= 5
    ),
    created_at timestamptz not null default clock_timestamp(),
    updated_at timestamptz not null default clock_timestamp()
);

create table english_essay_calibration_marks (
    id uuid primary key default gen_random_uuid(),
    sample_id uuid not null
        references english_essay_calibration_samples(id) on delete cascade,
    marker_user_id uuid not null references auth.users(id) on delete restrict,
    -- {"criterion_key": band}, one band from 1 to 5 for every rubric criterion.
    criterion_bands jsonb not null check (jsonb_typeof(criterion_bands) = 'object'),
    overall_band smallint not null check (overall_band between 1 and 5),
    notes text not null default '' check (length(notes) <= 4000),
    created_at timestamptz not null default clock_timestamp(),
    updated_at timestamptz not null default clock_timestamp(),
    unique (sample_id, marker_user_id)
);

create index english_essay_calibration_marks_marker_idx
    on english_essay_calibration_marks(marker_user_id);

-- An optional agreed mark recorded after markers compare. Export prefers it over the mean.
create table english_essay_calibration_resolutions (
    sample_id uuid primary key
        references english_essay_calibration_samples(id) on delete cascade,
    criterion_bands jsonb not null check (jsonb_typeof(criterion_bands) = 'object'),
    overall_band smallint not null check (overall_band between 1 and 5),
    notes text not null default '' check (length(notes) <= 4000),
    resolved_by uuid not null references auth.users(id) on delete restrict,
    created_at timestamptz not null default clock_timestamp(),
    updated_at timestamptz not null default clock_timestamp()
);

create or replace function validate_english_essay_calibration_bands()
returns trigger
language plpgsql
as $$
declare
    actor uuid;
    expected text[];
    supplied text[];
begin
    -- Each table names its actor column differently; read it without static field access.
    actor := (to_jsonb(new) ->> case tg_table_name
        when 'english_essay_calibration_marks' then 'marker_user_id'
        else 'resolved_by'
    end)::uuid;
    if not exists (
        select 1 from profiles
         where id = actor and role in ('content_admin', 'academic_admin')
    ) then
        raise exception 'Essay calibration marks require an administrator';
    end if;
    select array_agg(criterion ->> 'criterion_key' order by criterion ->> 'criterion_key')
      into expected
      from english_essay_calibration_samples samples,
           jsonb_array_elements(samples.rubric_criteria) criterion
     where samples.id = new.sample_id;
    select array_agg(key order by key) into supplied
      from jsonb_object_keys(new.criterion_bands) key;
    if expected is null or supplied is distinct from expected then
        raise exception 'Essay calibration marks must cover every rubric criterion exactly once';
    end if;
    if exists (
        select 1 from jsonb_each(new.criterion_bands) band
         where jsonb_typeof(band.value) <> 'number'
            or band.value::text !~ '^[1-5]$'
    ) then
        raise exception 'Essay calibration bands must be whole numbers from 1 to 5';
    end if;
    new.updated_at := clock_timestamp();
    return new;
end;
$$;

create trigger english_essay_calibration_marks_are_valid
    before insert or update on english_essay_calibration_marks
    for each row execute function validate_english_essay_calibration_bands();
create trigger english_essay_calibration_resolutions_are_valid
    before insert or update on english_essay_calibration_resolutions
    for each row execute function validate_english_essay_calibration_bands();

alter table english_essay_calibration_samples enable row level security;
alter table english_essay_calibration_marks enable row level security;
alter table english_essay_calibration_resolutions enable row level security;

revoke all on english_essay_calibration_samples,
    english_essay_calibration_marks,
    english_essay_calibration_resolutions from public, anon, authenticated;
grant all on english_essay_calibration_samples,
    english_essay_calibration_marks,
    english_essay_calibration_resolutions to service_role;

comment on table english_essay_calibration_samples is
    'Private sample essays hand-marked by administrators to anchor essay-feedback calibration. Never learner-visible.';
comment on table english_essay_calibration_marks is
    'One independent criterion-level mark per sample essay and administrator marker.';
comment on table english_essay_calibration_resolutions is
    'Optional agreed mark per sample essay, preferred over the mean when exporting anchors.';

commit;
