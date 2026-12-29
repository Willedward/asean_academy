"""Disposable local browser fixture; never publishes authored files or accesses hosted data.

Use --prepare to import into an already migrated local *_test database and create
one synthetic learner. Use --serve to run the matching API (port 8105).
"""

import argparse
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlparse
from uuid import uuid4

import psycopg
from question_bank.catalogue_repository import CatalogueImporter
from question_bank.course_repository import CourseImporter
from question_bank.english_repository import EnglishObjectiveImporter
from question_bank.practice import solution_for
from test_maths_mocks import published_papers
from test_mixed_islands import ROOT, build_mixed_catalogue, finish_topic_islands_postgres

from learning_api.config import Settings
from learning_api.main import create_app


def main():
    parser = argparse.ArgumentParser(__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--prepare", action="store_true")
    mode.add_argument("--serve", action="store_true")
    parser.add_argument("--output", type=Path, default=Path("/tmp/mixed-islands-fixture.json"))
    args = parser.parse_args()
    url = os.environ["TEST_DATABASE_URL"]
    parsed = urlparse(url)
    if parsed.hostname not in {"localhost", "127.0.0.1", "::1"} or not parsed.path.endswith(
        "_test"
    ):
        parser.error("Use a disposable loopback PostgreSQL database named *_test")
    with TemporaryDirectory(prefix="mixed-islands-") as directory:
        catalogue = build_mixed_catalogue(Path(directory))
        for report in catalogue.reports.values():
            report.course = report.course.model_copy(update={"status": "published"})
        papers = published_papers(catalogue)
        if args.prepare:
            learner = str(uuid4())
            email = f"mixed-{learner}@example.test"
            with psycopg.connect(url) as conn:
                reports = catalogue.reports.values()
                banks = [bank for report in reports for bank in report.bank_reports.values()]
                CatalogueImporter(conn).import_all(
                    banks[0].catalogue, [(bank.blueprint, bank.questions) for bank in banks]
                )
                for report in catalogue.reports.values():
                    CourseImporter(conn).import_all(report.course, report.lessons, report.pools)
                EnglishObjectiveImporter(conn).import_all(catalogue.english_learner_report)
                conn.execute("insert into auth.users(id,email) values(%s,%s)", (learner, email))
                conn.execute(
                    "insert into profiles(id,email,display_name) values(%s,%s,'Mixed local test')",
                    (learner, email),
                )
                conn.execute(
                    """insert into course_enrolments(student_id,course_id,course_version_id)
                    select %s,c.id,v.id from courses c join course_versions v on v.course_id=c.id
                    where v.is_current and c.course_key in ('g3-sec1-math','g3-sec2-math')""",
                    (learner,),
                )
            finish_topic_islands_postgres(url, learner)  # the mixed islands open after the rest
            args.output.write_text(
                json.dumps(
                    {
                        "id": learner,
                        "email": email,
                        "mock_answers": {
                            form.stable_key: [
                                {
                                    str(part["position"]): part["canonical_answer"]
                                    for part in solution_for(q)["parts"]
                                }
                                for q in questions
                            ]
                            for form, questions in papers
                        },
                        "mock_marks": {
                            form.stable_key: sum(q.total_marks for q in questions)
                            for form, questions in papers
                        },
                        "answers": {
                            q.stable_key: {
                                str(p["position"]): p["canonical_answer"]
                                for p in solution_for(q)["parts"]
                            }
                            for q in catalogue.all_questions
                            if q.stable_key
                            in {
                                key
                                for report in catalogue.reports.values()
                                for key in report.mixed_placements
                            }
                        },
                    }
                )
            )
            args.output.chmod(0o600)
            print(f"Prepared disposable fixture: {args.output}")
        else:
            import uvicorn

            from learning_api import maths_mocks

            # This local-only fixture supplies published copies; authored files remain drafts.
            maths_mocks.load_papers = lambda _: papers

            app = create_app(
                Settings(
                    environment="test",
                    cors_origins=("http://127.0.0.1:3105",),
                    log_level="ERROR",
                    repository_root=ROOT,
                    allow_draft_content=True,
                    database_url=url,
                    e2e_auth_secret="asean-academy-local-e2e-secret-2026-only",
                    mixed_islands_enabled=True,
                    maths_mocks_enabled=True,
                )
            )
            app.state.course_catalogue = catalogue
            uvicorn.run(app, host="127.0.0.1", port=8105)


if __name__ == "__main__":
    main()
