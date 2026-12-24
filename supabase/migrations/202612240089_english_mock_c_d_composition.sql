begin;

-- Mocks C and D keep a typed composition, like mocks A and B. The check added in
-- 202612230087 was unnamed, so it is found by the column it guards and then replaced
-- by a named check.
do $$
declare
    composition_check text;
begin
    select conname into composition_check
      from pg_constraint
     where conrelid = 'english_diagnostic_sessions'::regclass
       and contype = 'c'
       and pg_get_constraintdef(oid) like '%composition_response%';
    if composition_check is not null then
        execute format('alter table english_diagnostic_sessions drop constraint %I', composition_check);
    end if;
end
$$;

alter table english_diagnostic_sessions
    add constraint english_diagnostic_sessions_composition_response_check check (
        composition_response is null or (
            purpose in ('mock_a', 'mock_b', 'mock_c', 'mock_d') and status = 'completed'
            and jsonb_typeof(composition_response) = 'object'
        )
    );

commit;
