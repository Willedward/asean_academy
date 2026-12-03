"""Authorize diagrams against the same owned, pinned content as learner APIs."""

from __future__ import annotations

from uuid import UUID

import psycopg
from question_bank.course_repository import lesson_content_hash
from question_bank.repository import content_hash

from .course_catalogue import CatalogueError, public_lesson_section
from .gat_learning import GatLearningRepository


def _references(value, asset_key: str) -> bool:
    if isinstance(value, dict):
        return (value.get("type") == "asset_ref" and value.get("asset_key") == asset_key) or any(
            _references(item, asset_key) for item in value.values()
        )
    if isinstance(value, list):
        return any(_references(item, asset_key) for item in value)
    return False


def _not_found():
    raise CatalogueError("content_asset_not_found", "The diagram was not found.", 404)


def authorize_content_asset(settings, learner, catalogue, kind, stable_key, asset_key):
    model = catalogue.asset_model(kind, stable_key)
    asset = next((item for item in model.assets if item.asset_key == asset_key), None)
    if asset is None:
        _not_found()
    # Explicit local previews remain useful without publishing source content.
    if settings.environment in {"development", "test"} and settings.allow_draft_content:
        return
    if not settings.database_url:
        if kind == "lesson":
            lesson = catalogue.lesson(stable_key)  # Includes course and lesson visibility.
            if _references(lesson.sections, asset_key):
                return
        _not_found()
    with psycopg.connect(settings.database_url, connect_timeout=10) as connection:
        role = connection.execute(
            "select role::text from profiles where id=%s", (learner.learner_id,)
        ).fetchone()
        if role and role[0] in {"content_admin", "academic_admin"}:
            return  # Reviewer permission comes from the database, never JWT metadata.
        if not connection.execute(
            "select 1 from course_enrolments where student_id=%s and status='active' limit 1",
            (learner.learner_id,),
        ).fetchone():
            _not_found()
        if kind == "lesson":
            allowed = connection.execute(
                """
                select 1 from course_lessons lessons
                join lesson_versions versions on versions.lesson_id=lessons.id
                join lesson_assets assets on assets.lesson_version_id=versions.id
                join unit_version_lessons items on items.lesson_version_id=versions.id
                join unit_versions units on units.id=items.unit_version_id
                join course_versions courses on courses.id=units.course_version_id
                join course_enrolments enrolments on enrolments.course_version_id=courses.id
                where lessons.lesson_key=%s and versions.revision=%s
                  and versions.content_sha256=%s
                  and versions.status='published' and courses.status='published'
                  and enrolments.student_id=%s and enrolments.status='active'
                  and assets.asset_key=%s and assets.content_sha256=%s
                limit 1
                """,
                (
                    stable_key,
                    model.revision,
                    lesson_content_hash(model),
                    learner.learner_id,
                    asset_key,
                    asset.sha256,
                ),
            ).fetchone()
            public_sections = [public_lesson_section(section) for section in model.sections]
            if allowed and _references(public_sections, asset_key):
                return
            _not_found()
        # Only assigned question versions may serve diagrams; a guessed key is not access.
        version = connection.execute(
            """
            select versions.id, banks.bank_role from math_question_versions versions
            join math_questions questions on questions.id=versions.question_id
            join math_question_banks banks on banks.id=questions.bank_id
            join math_question_assets assets on assets.question_version_id=versions.id
            where questions.stable_key=%s and versions.revision=%s
              and versions.content_sha256=%s
              and questions.status='published'
              and assets.asset_key=%s and assets.content_sha256=%s
            """,
            (stable_key, model.revision, content_hash(model), asset_key, asset.sha256),
        ).fetchone()
        if not version:
            _not_found()
        public = [block.model_dump(mode="json") for block in model.stem]
        public.extend(
            block.model_dump(mode="json") for part in model.parts for block in part.prompt
        )
        if version[1] == "diagnostic":
            assigned = connection.execute(
                """
                select 1 from diagnostic_sessions sessions
                join diagnostic_form_items items on items.form_id=sessions.form_id
                join diagnostic_forms forms on forms.id=sessions.form_id
                where sessions.student_id=%s and sessions.state='in_progress'
                  and forms.status='published'
                  and items.question_version_id=%s
                limit 1
                """,
                (learner.learner_id, version[0]),
            ).fetchone()
            if assigned and _references(public, asset_key):
                return
        else:
            assignments = connection.execute(
                """
                select assigned.highest_hint_stage, assigned.status::text
                from session_questions assigned
                join practice_sessions sessions on sessions.id=assigned.practice_session_id
                where sessions.student_id=%s and assigned.question_version_id=%s
                  and sessions.status <> 'abandoned'
                """,
                (learner.learner_id, version[0]),
            ).fetchall()
            for hint_stage, status in assignments:
                visible = list(public)
                for part in model.parts:
                    visible.extend(
                        hint.model_dump(mode="json")
                        for hint in part.hints
                        if hint.stage <= hint_stage
                    )
                    if status == "gave_up":
                        visible.extend(step.model_dump(mode="json") for step in part.solution)
                if _references(visible, asset_key):
                    return
        _not_found()


def gat_picture(settings, learner, catalogue, kind, owner, asset_key) -> str:
    """Return one GAT picture: staff by question key, learners only through their own session."""

    if not settings.database_url:
        _not_found()
    if kind == "gat_question":
        with psycopg.connect(settings.database_url, connect_timeout=10) as connection:
            role = connection.execute(
                "select role::text from profiles where id=%s", (learner.learner_id,)
            ).fetchone()
        source = catalogue.gat_bank_source
        if not role or role[0] not in {"content_admin", "academic_admin"} or source is None:
            _not_found()
        svg = source.assets.get((owner, asset_key))
    else:
        try:
            UUID(owner)
        except ValueError:
            _not_found()
        svg = (
            GatLearningRepository(settings.database_url).picture(
                learner.learner_id, kind, owner, asset_key
            )
            if settings.gat_enabled
            else None
        )
    if svg is None:
        _not_found()
    return svg
