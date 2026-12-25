"""Sample mentoring data for a disposable local database (25 Dec 2026), for looking at the mentor app.

Makes one active mentor (Rani) with sessions, reports, homework, a live hour and pay months; one mentor still
getting ready (Bima); a parent (Sari) with two children on a pack; and a team admin. Times are relative to now, so
there is always a session about to start, one to write a report for, and some coming up.

Run after migrations and the question-bank imports:
    TEST_DATABASE_URL=... uv run --project services/learning_api python services/learning_api/scripts/seed_mentoring_preview.py
Never run it against a real database: it refuses unless the database name contains "demo", "test" or "e2e".
"""

from __future__ import annotations

import json
import os
from datetime import UTC, datetime, timedelta
from uuid import UUID

import psycopg
from psycopg.rows import dict_row

RANI = UUID("6d000000-0000-4000-8000-000000000001")
BIMA = UUID("6d000000-0000-4000-8000-000000000002")
SARI = UUID("6d000000-0000-4000-8000-000000000003")
DIMAS = UUID("6d000000-0000-4000-8000-000000000004")
AYU = UUID("6d000000-0000-4000-8000-000000000005")
PUTRI = UUID("6d000000-0000-4000-8000-000000000006")
ADMIN = UUID("6d000000-0000-4000-8000-000000000007")

PEOPLE = [
    (RANI, "rani.mentor@example.com", "Rani Pratiwi", "mentor", None),
    (BIMA, "bima.mentor@example.com", "Bima Santoso", "mentor", None),
    (SARI, "sari.parent@example.com", "Sari Wijaya", "guardian", None),
    (DIMAS, "dimas.student@example.com", "Dimas Wijaya", "student", "Sec 1"),
    (AYU, "ayu.student@example.com", "Ayu Wijaya", "student", "Sec 3"),
    (PUTRI, "putri.student@example.com", "Putri Lestari", "student", "Sec 1"),
    (ADMIN, "team.admin@example.com", "Team Admin", "academic_admin", None),
]

RANI_PROFILE = {
    "name": "Rani", "from_city": "Surabaya", "school": "Victoria School", "year": 2021,
    "now": ["Studying engineering at NUS", "Kuliah teknik di NUS"], "subjects": ["maths", "gat", "interview"],
    "entry": "Sec 1",
    "hello": ["I failed my first GAT try. Here's what I changed.", "Saya gagal di GAT pertama. Ini yang saya ubah."],
    "about": [
        "I grew up in Surabaya and moved to Singapore at 12. Maths was my strong subject, but the GAT puzzles scared "
        "me. I practised a little every day and learned to explain my thinking out loud. Now I help children do the same.",
        "Saya besar di Surabaya dan pindah ke Singapura umur 12. Matematika pelajaran andalan saya, tapi soal GAT "
        "membuat saya takut. Saya berlatih sedikit setiap hari dan belajar menjelaskan cara berpikir saya. Sekarang "
        "saya membantu anak-anak melakukan hal yang sama."],
    "helps": [["Word problems with bar models", "Soal cerita dengan model batang"],
              ["Staying calm in the interview", "Tetap tenang saat wawancara"]],
    "ask_me": "What school life in Singapore is really like", "photo_url": None,
}


def main() -> None:
    url = os.environ["TEST_DATABASE_URL"]
    name = psycopg.conninfo.conninfo_to_dict(url).get("dbname", "")
    if not any(word in name for word in ("demo", "test", "e2e")):
        raise SystemExit(f"Refusing to seed {name!r}: use a disposable demo, test or e2e database.")
    now = datetime.now(UTC).replace(second=0, microsecond=0)
    today = now.date()
    with psycopg.connect(url, row_factory=dict_row, autocommit=False) as db:
        for pid, email, full, role, track in PEOPLE:
            db.execute("insert into auth.users(id, email) values (%s, %s) on conflict do nothing", (pid, email))
            db.execute("""insert into profiles(id, email, display_name, role, target_track) values (%s, %s, %s, %s, %s)
                          on conflict (id) do update set display_name = excluded.display_name, role = excluded.role,
                          target_track = excluded.target_track""", (pid, email, full, role, track))
        # Children on the Sec 1 maths course, with some lesson progress.
        course = db.execute("""select c.id as course_id, v.id as version_id from courses c join course_versions v
                               on v.course_id = c.id and v.is_current where c.school_level = 'secondary_1'
                               limit 1""").fetchone() or db.execute(
            """select c.id as course_id, v.id as version_id from courses c join course_versions v
               on v.course_id = c.id and v.is_current limit 1""").fetchone()
        for child in (DIMAS, AYU, PUTRI):
            db.execute("""insert into course_enrolments (student_id, course_id, course_version_id) values (%s, %s, %s)
                          on conflict do nothing""", (child, course["course_id"], course["version_id"]))
        lessons = db.execute(
            """select cl.id as lesson_id, lv.id as version_id from course_units cu join course_lessons cl on cl.unit_id = cu.id
               join lesson_versions lv on lv.lesson_id = cl.id and lv.is_current
               where cu.course_id = %s order by cu.unit_key, cl.lesson_key limit 9""", (course["course_id"],)).fetchall()
        marks = [(92, "mastered"), (85, "proficient"), (41, "in_progress"), (78, "proficient"), (33, "in_progress"),
                 (58, "in_progress"), (88, "proficient"), (64, "in_progress"), (95, "mastered")]
        for i, lesson in enumerate(lessons):
            pct, state = marks[i % len(marks)]
            db.execute(
                """insert into learner_lesson_progress (student_id, lesson_id, lesson_version_id, state, question_count,
                       resolved_count, correct_count, eventual_correct_percentage, started_at, updated_at)
                   values (%s, %s, %s, %s, 10, 10, %s, %s, %s, %s) on conflict do nothing""",
                (DIMAS, lesson["lesson_id"], lesson["version_id"], state, pct // 10, pct, now - timedelta(days=20 - i),
                 now - timedelta(days=9 - i, hours=3)))
        db.execute("insert into guardian_links (guardian_id, student_id) values (%s, %s), (%s, %s) on conflict do nothing",
                   (SARI, DIMAS, SARI, AYU))

        # Mentors.
        db.execute("""insert into mentors (id, status, room_provider, room_link, scholarship_confirmed_at, call_done_at,
                          training, agreement_version, agreement_name, agreement_signed_at, activated_at)
                      values (%s, 'active', 'meet', 'https://meet.google.com/nxs-rani-room', %s, %s, %s,
                              'mentor-2026-12-25', 'Rani Pratiwi', %s, %s) on conflict (id) do nothing""",
                   (RANI, now - timedelta(days=60), now - timedelta(days=58),
                    json.dumps({k: (now - timedelta(days=57)).isoformat() for k in ("sessions", "safety", "reports", "homework")}),
                    now - timedelta(days=57), now - timedelta(days=55)))
        db.execute("""insert into mentors (id, status, scholarship_confirmed_at, training) values (%s, 'getting_ready', %s, %s)
                      on conflict (id) do nothing""",
                   (BIMA, now - timedelta(days=2), json.dumps({"sessions": now.isoformat(), "safety": now.isoformat()})))
        db.execute("""insert into mentor_profile_versions (mentor_id, status, fields, photo_consent, submitted_at, decided_at)
                      values (%s, 'approved', %s, false, %s, %s)""",
                   (RANI, json.dumps(RANI_PROFILE), now - timedelta(days=56), now - timedelta(days=55)))
        bima = dict(RANI_PROFILE, name="Bima", from_city="Medan", school="Anglo-Chinese School", year=2022,
                    subjects=["maths", "english"], hello=["Ask me anything about Sec 3 entry.", "Tanya apa saja soal masuk Sec 3."],
                    entry="Sec 3")
        db.execute("""insert into mentor_profile_versions (mentor_id, status, fields, photo_consent, submitted_at)
                      values (%s, 'pending', %s, false, %s)""", (BIMA, json.dumps(bima), now - timedelta(hours=5)))
        for weekday, start in [(0, "17:00"), (0, "18:00"), (2, "17:00"), (2, "18:00"), (3, "19:00"), (5, "09:00"),
                               (5, "10:00"), (5, "11:00"), (6, "10:00")]:
            db.execute("insert into mentor_weekly_slots values (%s, %s, %s) on conflict do nothing", (RANI, weekday, start))
        db.execute("insert into mentor_away_days values (%s, %s) on conflict do nothing", (RANI, today + timedelta(days=12)))

        # Packs.
        pack = db.execute("""insert into mentoring_packs (student_id, kind, sessions_total, starts_on, ends_on, payment_reference, added_by)
                             values (%s, 'pack8', 8, %s, %s, 'NSP-DEMO01', %s) returning id""",
                          (DIMAS, today - timedelta(days=40), today + timedelta(days=21), ADMIN)).fetchone()["id"]
        ayu_pack = db.execute("""insert into mentoring_packs (student_id, kind, sessions_total, starts_on, ends_on, added_by)
                                 values (%s, 'interview', 3, %s, %s, %s) returning id""",
                              (AYU, today - timedelta(days=5), today + timedelta(days=25), ADMIN)).fetchone()["id"]
        putri_pack = db.execute("""insert into mentoring_packs (student_id, kind, sessions_total, starts_on, ends_on, added_by)
                                   values (%s, 'pack4', 4, %s, %s, %s) returning id""",
                                (PUTRI, today - timedelta(days=10), today + timedelta(days=20), ADMIN)).fetchone()["id"]

        def session(child, pack_id, starts, status, kind="lesson", note=None, cancelled_by=None):
            return db.execute(
                """insert into mentoring_sessions (student_id, mentor_id, pack_id, starts_at, kind, status, family_note,
                       cancelled_by, booked_by, outcome_at) values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s) returning id""",
                (child, RANI, pack_id, starts, kind, status, note, cancelled_by, SARI,
                 None if status in ("booked", "cancelled") else starts + timedelta(minutes=62))).fetchone()["id"]

        def report(sid, child, sent_after, did, well, practise, nxt, lang="en", sheet=None):
            db.execute(
                """insert into mentoring_reports (session_id, mentor_id, student_id, status, language, did, went_well, practise,
                       next_step, score_sheet, sent_at) values (%s, %s, %s, 'sent', %s, %s, %s, %s, %s, %s,
                       (select starts_at from mentoring_sessions where id = %s) + %s)""",
                (sid, RANI, child, lang, did, well, practise, nxt, json.dumps(sheet) if sheet else None, sid, sent_after))

        old = [now - timedelta(days=d, hours=1) for d in (52, 45, 38, 31, 24, 17, 10)]
        for i, at in enumerate(old):
            sid = session(DIMAS if i % 2 == 0 else PUTRI, pack if i % 2 == 0 else putri_pack, at,
                          "child_absent" if i == 3 else "taught")
            if i != 3:
                report(sid, DIMAS if i % 2 == 0 else PUTRI, timedelta(hours=30 if i == 1 else 5),
                       "Fractions of a quantity, then two word problems.", "Drew the bar model without help by the end.",
                       "Checking the units in the answer.", "Ratio, then a short timed set.")
        last = session(DIMAS, pack, now - timedelta(days=3, hours=2), "taught")
        report(last, DIMAS, timedelta(hours=3), "Ratio word problems with bar models, then four timed questions.",
               "He drew the bar model on his own by the third question and explained each step.",
               "Reading the question twice before starting. He rushed question 4.",
               "Percentages, then one short mixed set.")
        session(DIMAS, pack, now - timedelta(hours=20), "taught")  # report still to write
        session(DIMAS, pack, now + timedelta(minutes=6), "booked", note="He finds ratio questions hard.")
        session(AYU, ayu_pack, now + timedelta(days=1, hours=2), "booked", kind="interview",
                note="Her interview is in March. She is shy at first.")
        session(PUTRI, putri_pack, now + timedelta(days=3), "booked")
        session(DIMAS, pack, now + timedelta(days=5), "booked")
        session(PUTRI, putri_pack, now + timedelta(days=2), "cancelled", cancelled_by="family")

        db.execute("""insert into mentoring_homework (student_id, mentor_id, session_id, kind, lesson_key, title, note, set_at, done_at)
                      select %s, %s, %s, 'practice', cl.lesson_key, coalesce(lv.title, cl.lesson_key) || ' practice',
                             'Take your time on question 4.', %s, null
                      from course_lessons cl join lesson_versions lv on lv.lesson_id = cl.id and lv.is_current
                      where cl.id = %s""", (DIMAS, RANI, last, now - timedelta(days=3), lessons[2]["lesson_id"]))
        db.execute("""insert into mentoring_homework (student_id, mentor_id, kind, title, set_at, done_at)
                      values (%s, %s, 'try_again', 'Try again set', %s, %s)""",
                   (DIMAS, RANI, now - timedelta(days=10), now - timedelta(days=8)))

        hour = db.execute("""insert into live_hours (starts_at, topic_en, topic_id, plan, host_id, max_children, created_by)
                             values (%s, 'How to stay calm in the interview', 'Cara tetap tenang saat wawancara', %s, %s, 30, %s)
                             returning id""",
                          (now + timedelta(days=2, hours=1),
                           json.dumps(["Say hello and how the interview day runs (10 min)",
                                       "Three common questions and good answers (25 min)",
                                       "Your questions (20 min)", "One thing to practise this week (5 min)"]), RANI, ADMIN)).fetchone()["id"]
        for child, qs in ((DIMAS, ["What if I forget my answer halfway?"]), (AYU, ["Do they ask about my family?", "How long is it?"]),
                          (PUTRI, [])):
            db.execute("insert into live_hour_signups (live_hour_id, student_id, questions) values (%s, %s, %s)",
                       (hour, child, json.dumps(qs)))
        db.execute("""insert into live_hours (starts_at, topic_en, topic_id, host_id, status, came, host_note, created_by)
                      values (%s, 'Bar models for word problems', 'Model batang untuk soal cerita', %s, 'held', 14,
                              'Good energy. Most questions were about ratio.', %s)""",
                   (now - timedelta(days=12), RANI, ADMIN))

        month = (today.replace(day=1) - timedelta(days=1)).replace(day=1)
        db.execute("insert into mentor_pay_months (mentor_id, month, status, paid_at) values (%s, %s, 'paid', %s)",
                   (RANI, month, now - timedelta(days=15)))
        db.execute("""insert into mentor_concerns (mentor_id, student_id, kind, body) values (%s, %s, 'tech', %s)""",
                   (RANI, PUTRI, "Putri's sound kept cutting out for the first 15 minutes on Tuesday. We used the chat."))
        db.execute("""insert into mentor_reviews (mentor_id, student_id, guardian_id, body, by_line, status, decided_at)
                      values (%s, %s, %s, %s, 'Parent of a Sec 1 student', 'approved', %s)""",
                   (RANI, DIMAS, SARI, "Dimas used to skip word problems. After four sessions with Rani he tries every one.", now))
        db.execute("""insert into mentor_reviews (mentor_id, student_id, guardian_id, body, by_line) values (%s, %s, %s, %s,
                      'Orang tua siswa Sec 1')""", (RANI, PUTRI, SARI, "Kak Rani sabar sekali dan menjelaskan dengan jelas."))
        db.execute("insert into mentor_invites (email, invited_by) values ('new.alumnus@example.com', %s)", (ADMIN,))
        db.commit()
    print("Seeded: Rani (active), Bima (getting ready), Sari with Dimas and Ayu, Putri, team admin.")


if __name__ == "__main__":
    main()
