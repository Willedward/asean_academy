begin;

-- A learner under 18 joins only after a parent or guardian agreed. The agreement itself is kept in
-- the team's private folder; this stores its date and the notice it covered, never the parent's details.
alter table beta_invitations
    add column participant text not null default 'student'
        check (participant in ('student', 'adult')),
    add column birth_month date
        check (birth_month is null or extract(day from birth_month) = 1),
    add column parent_agreed_on date,
    add column parent_notice_version text
        check (parent_notice_version is null or length(parent_notice_version) between 1 and 40),
    add constraint beta_invitations_agreement_complete check (
        (birth_month is null and parent_agreed_on is null and parent_notice_version is null)
        or (participant = 'student' and max_uses = 1 and birth_month is not null
            and parent_agreed_on is not null and parent_notice_version is not null)
    );

comment on column beta_invitations.participant is
    'A student without a recorded parent agreement cannot join, including invitations made before this column.';

commit;
