"""Conservative, audited course enrolment transitions; never erase learner evidence."""
from __future__ import annotations

from uuid import UUID

from psycopg.types.json import Jsonb

from .admin_repository import BetaOperationsError
from .content_sync import verify_database_content


def learner_lock(connection, learner_id):
    connection.execute("select pg_advisory_xact_lock(hashtextextended(%s, 0))",
                       (f"curriculum:{learner_id}",))


def preview_transition(connection, learner_id, course_key, target_revision):
    enrolment = connection.execute("""
        select e.course_id, e.course_version_id, e.status::text, v.revision
        from course_enrolments e join courses c on c.id=e.course_id
        join course_versions v on v.id=e.course_version_id
        where e.student_id=%s and c.course_key=%s for update of e
    """, (learner_id, course_key)).fetchone()
    if not enrolment:
        raise BetaOperationsError("enrolment_not_found", "Course enrolment was not found.", 404)
    target = connection.execute("""
        select id, content_sha256 from course_versions where course_id=%s and revision=%s
    """, (enrolment["course_id"], target_revision)).fetchone()
    if not target:
        raise BetaOperationsError("target_not_imported", "Import the target course first.", 409)
    active = connection.execute(
        "select count(*) as total from practice_sessions where student_id=%s and status='active'",
        (learner_id,),
    ).fetchone()["total"]
    incompatible = connection.execute("""
        select distinct l.lesson_key
        from learner_lesson_progress p join course_lessons l on l.id=p.lesson_id
        where p.student_id=%s
          and l.unit_id in (select id from course_units where course_id=%s)
          and not exists (
            select 1 from unit_version_lessons mapping
            join unit_versions unit on unit.id=mapping.unit_version_id
            where unit.course_version_id=%s and mapping.lesson_version_id=p.lesson_version_id
        )
        union
        select distinct l.lesson_key
        from learner_lesson_section_progress p
        join lesson_sections s on s.id=p.lesson_section_id
        join lesson_versions v on v.id=s.lesson_version_id
        join course_lessons l on l.id=v.lesson_id
        where p.student_id=%s
          and l.unit_id in (select id from course_units where course_id=%s)
          and not exists (
            select 1 from unit_version_lessons mapping
            join unit_versions unit on unit.id=mapping.unit_version_id
            where unit.course_version_id=%s and mapping.lesson_version_id=v.id
        )
    """, (learner_id, enrolment["course_id"], target["id"], learner_id, enrolment["course_id"], target["id"])).fetchall()
    blockers = []
    if enrolment["status"] != "active":
        blockers.append("Only an active enrolment can move.")
    if target_revision <= enrolment["revision"]:
        blockers.append("Choose a newer revision than the current enrolment.")
    if active:
        blockers.append("Finish active practice/checkpoint sessions before moving.")
    if incompatible:
        blockers.append("Progress belongs to changed or removed lessons; evidence migration requires review.")
    return {
        "learner_id": learner_id, "course_key": course_key,
        "from_revision": enrolment["revision"], "target_revision": target_revision,
        "target_hash": target["content_sha256"], "active_sessions": active,
        "incompatible_lessons": sorted(row["lesson_key"] for row in incompatible),
        "blockers": blockers, "allowed": not blockers,
    }, target["id"]


def migrate(
    repository, administrator, learner_id: UUID, body, request_id, catalogue, *, content_verified=False
):
    report = catalogue.reports.get(body.course_key)
    if report is None or body.target_revision != report.course.revision:
        raise BetaOperationsError("unsupported_target", "Choose the course revision served by this release.", 409)
    if not content_verified:
        verify_database_content(repository.database_url, catalogue)
    with repository._connect() as connection:
        learner_lock(connection, learner_id)
        preview, version_id = preview_transition(connection, learner_id, body.course_key, body.target_revision)
        if body.from_revision != preview["from_revision"] or body.target_hash != preview["target_hash"]:
            raise BetaOperationsError("migration_preview_stale", "Enrolment or target changed. Preview again.", 409)
        if not preview["allowed"]:
            raise BetaOperationsError("curriculum_migration_blocked", " ".join(preview["blockers"]), 409)
        connection.execute("""
            update course_enrolments set course_version_id=%s
            where student_id=%s and course_id=(select course_id from course_versions where id=%s)
        """, (version_id, learner_id, version_id))
        connection.execute("""
            insert into beta_audit_events(event_type, actor_user_id, target_user_id, request_id, metadata)
            values ('course_revision_changed', %s, %s, %s, %s)
        """, (administrator.learner_id, learner_id, request_id, Jsonb({
            "course_key": body.course_key, "from_revision": body.from_revision,
            "target_revision": body.target_revision, "reason": body.reason,
            "target_hash": body.target_hash,
        })))
    return {"migrated": True, "learner_id": learner_id, "course_revision": body.target_revision}


def bulk_preview(repository, catalogue, course_key: str) -> dict:
    """Everyone on an older revision of a course, and whether each can move now."""
    report = catalogue.reports.get(course_key)
    if report is None:
        raise BetaOperationsError("course_not_found", "The course was not found.", 404)
    target_revision = report.course.revision
    with repository._connect() as connection:
        learners = connection.execute("""
            select e.student_id, p.display_name, p.email
            from course_enrolments e join courses c on c.id=e.course_id
            join course_versions v on v.id=e.course_version_id
            left join profiles p on p.id=e.student_id
            where c.course_key=%s and e.status='active' and v.revision < %s
            order by p.email nulls last, e.student_id
        """, (course_key, target_revision)).fetchall()
        rows = []
        for learner in learners:
            preview, _ = preview_transition(connection, learner["student_id"], course_key, target_revision)
            rows.append({**preview, "display_name": learner["display_name"], "email": learner["email"]})
        connection.rollback()  # preview_transition locks rows; nothing was changed.
    return {
        "course_key": course_key,
        "target_revision": target_revision,
        "learners": rows,
        "ready": sum(row["allowed"] for row in rows),
    }


def bulk_migrate(repository, administrator, body, request_id, catalogue) -> dict:
    """Move each ready learner in their own transaction. One refusal never stops the rest."""
    from .admin_analytics_contracts import CurriculumMigrationRequest

    preview = bulk_preview(repository, catalogue, body.course_key)
    if preview["target_revision"] != body.target_revision:
        raise BetaOperationsError("migration_preview_stale", "The course changed. Preview again.", 409)
    # Once for the whole batch: it compares the full catalogue, too slow to repeat for every learner.
    verify_database_content(repository.database_url, catalogue)
    chosen = {str(learner_id) for learner_id in body.learner_ids}
    moved, skipped = [], []
    for row in preview["learners"]:
        if str(row["learner_id"]) not in chosen:
            continue
        chosen.discard(str(row["learner_id"]))
        if not row["allowed"]:
            skipped.append({"learner_id": row["learner_id"], "reason": " ".join(row["blockers"])})
            continue
        try:
            migrate(repository, administrator, row["learner_id"], CurriculumMigrationRequest(
                course_key=body.course_key, from_revision=row["from_revision"],
                target_revision=body.target_revision, target_hash=row["target_hash"], reason=body.reason,
            ), request_id, catalogue, content_verified=True)
            moved.append(row["learner_id"])
        except BetaOperationsError as exc:
            skipped.append({"learner_id": row["learner_id"], "reason": str(exc)})
    skipped += [{"learner_id": learner_id, "reason": "Already on this revision or not enrolled."} for learner_id in sorted(chosen)]
    return {"course_key": body.course_key, "target_revision": body.target_revision, "moved": moved, "skipped": skipped}
