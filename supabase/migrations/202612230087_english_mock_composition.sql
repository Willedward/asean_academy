begin;

-- Inherits the session's owner-only reads and account-deletion cascade.
alter table english_diagnostic_sessions add column composition_response jsonb
    check (composition_response is null or (
        purpose in ('mock_a', 'mock_b') and status = 'completed'
        and jsonb_typeof(composition_response) = 'object'
    ));

commit;
