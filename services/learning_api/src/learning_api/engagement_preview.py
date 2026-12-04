"""Test-only access to one synthetic reward policy and cohort."""

from contextlib import contextmanager
from uuid import UUID

from .engagement_policy import EngagementPolicy, XpRule
from .engagement_repository import EngagementError, EngagementRepository

LEAGUE_KEY = "synthetic-engagement-cohort"
LEAGUE_TITLE = "Synthetic test league"


def synthetic_policy() -> EngagementPolicy:
    return EngagementPolicy(
        policy_key="synthetic-engagement-preview-v1",
        timezone="Asia/Jakarta",
        daily_xp_cap=25,
        time_assignment="server_receipt",
        week_boundary="monday_0000",
        rules=[
            XpRule(subject="maths", action="practice_completed", points=10, qualifies_streak=True),
            XpRule(subject="maths", action="checkpoint_passed", points=15, qualifies_streak=True),
            XpRule(subject="english", action="practice_completed", points=5, qualifies_streak=True),
            XpRule(subject="english", action="checkpoint_passed", points=10, qualifies_streak=True),
        ],
    )


class EngagementPreviewRepository(EngagementRepository):
    @contextmanager
    def _connect(self):
        with super()._connect() as connection:
            connection.execute("set local statement_timeout = '10s'")
            # Fail if database permissions would silently hide league members or XP.
            connection.execute("set local row_security = off")
            yield connection

    @staticmethod
    def _account(connection, learner_id, *, lock=False):
        account, policy = EngagementRepository._account(connection, learner_id, lock=lock)
        if policy != synthetic_policy():
            raise EngagementError(
                "engagement_not_registered",
                "Engagement is not configured for this test learner.",
                404,
            )
        return account, policy

    def summary(self, learner_id: str) -> dict:
        with self._connect() as connection:
            account, policy = self._account(connection, learner_id, lock=True)
            membership = connection.execute(
                """select m.opted_in, m.public_alias
                from engagement_memberships m join engagement_leagues l using(league_key)
                where m.student_id=%s and l.league_key=%s and l.policy_key=%s""",
                (UUID(learner_id), LEAGUE_KEY, policy.policy_key),
            ).fetchone()
            opted_in = bool(membership and membership["opted_in"])
            return {
                **self._progress(connection, learner_id, policy),
                "test_preview": True,
                "daily_xp_cap": policy.daily_xp_cap,
                "league": {
                    "title": LEAGUE_TITLE,
                    "assigned": membership is not None,
                    "eligible": account["eligible"],
                    "opted_in": opted_in,
                    "alias": membership["public_alias"]
                    if opted_in and account["eligible"]
                    else None,
                },
            }
