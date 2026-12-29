begin;

-- Plan tiers (16 Dec 2026). Every paid plan is either "practice" (the whole course, no AI) or "practice_tutor"
-- (the same, plus the AI tutor, the "Ask about this lesson" chat and essay feedback). Plans, payments and access
-- grants made before tiers existed sold the whole course, so they become "practice_tutor" and nothing changes
-- for anyone who has paid. New rows must name their tier.
alter table payment_plans
    add column tier text not null default 'practice_tutor' check (tier in ('practice', 'practice_tutor'));
alter table payment_plans alter column tier drop default;

-- What the parent paid for, kept even if the plan is edited later (like plan_kind and plan_label).
-- An upgrade points at the first payment of the plan it upgrades (always the first, never another upgrade),
-- and its amount is only the difference.
alter table payment_requests
    add column plan_tier text not null default 'practice_tutor' check (plan_tier in ('practice', 'practice_tutor')),
    add column upgrade_of uuid references payment_requests(id) on delete restrict,
    add constraint payment_requests_upgrade_not_self check (upgrade_of is null or upgrade_of <> id);
alter table payment_requests alter column plan_tier drop default;
create index payment_requests_upgrade_idx on payment_requests(upgrade_of) where upgrade_of is not null;

-- The tier a grant opens. Access uses the highest tier among the grants that cover now.
alter table payment_access_grants
    add column tier text not null default 'practice_tutor' check (tier in ('practice', 'practice_tutor'));
alter table payment_access_grants alter column tier drop default;

commit;
