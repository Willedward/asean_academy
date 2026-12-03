"""Seed two disposable learners for the local league preview."""

import os

import psycopg

from learning_api.engagement_preview import LEAGUE_KEY, LEAGUE_TITLE, synthetic_policy
from learning_api.engagement_repository import EngagementRepository
from learning_api.local_test_database import local_test_database

LEARNER = "40000000-0000-4000-8000-000000000001"
PEER = "40000000-0000-4000-8000-000000000002"
# Enrolled by seed_e2e.py: the Living Islands league journey needs a course and a league.
ENROLLED = "30000000-0000-4000-8000-000000000017"


def main():
    url = os.getenv("TEST_DATABASE_URL")
    if os.getenv("E2E_ENGAGEMENT_PREVIEW") != "true" or not local_test_database(url):
        raise SystemExit(
            "Enable E2E_ENGAGEMENT_PREVIEW and supply a disposable loopback TEST_DATABASE_URL."
        )

    with psycopg.connect(url, connect_timeout=10) as connection:
        # Fail on existing identities so this script cannot change their privacy choices on replay.
        for learner, email in (
            (LEARNER, "league.learner@example.test"),
            (PEER, "league.peer@example.test"),
        ):
            connection.execute("insert into auth.users(id,email) values(%s,%s)", (learner, email))

        enrolled = connection.execute(
            "select 1 from auth.users where id=%s", (ENROLLED,)
        ).fetchone()

    repository = EngagementRepository(url)
    policy = synthetic_policy()
    repository.register_policy(policy)
    repository.create_league(LEAGUE_KEY, policy_key=policy.policy_key, title=LEAGUE_TITLE)
    for learner in (LEARNER, PEER):
        repository.register_account(learner, policy.policy_key)
        repository.register_membership(learner, LEAGUE_KEY)

    if enrolled:  # Off until the journey opts in; no XP, so the other journey's table is unchanged.
        repository.register_account(ENROLLED, policy.policy_key)
        repository.register_membership(ENROLLED, LEAGUE_KEY)

    repository.set_opt_in(PEER, LEAGUE_KEY, True)
    for learner in (LEARNER, PEER):
        repository.award(
            learner,
            subject="maths",
            action="practice_completed",
            source_key="synthetic-preview:browser-fixture",
        )
    print("Seeded two test learners, one synthetic league and two fixture XP awards.")


if __name__ == "__main__":
    main()
