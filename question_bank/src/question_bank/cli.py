"""Command-line entry point for question-bank tooling."""

import argparse
import json
import os
from dataclasses import asdict
from pathlib import Path

from pydantic import ValidationError

from .authoring import (
    export_reviewer_batch,
    plan_all_batches,
    plan_extension_batch,
    validate_authoring_pipeline,
    write_authoring_schemas,
    write_missing_blueprints,
)
from .authoring_executor import (
    AuthoringExecutionError,
    OpenAIResponsesProvider,
    execute_authoring_work_order,
    response_file_provider,
)
from .authoring_runner import create_authoring_work_order, next_authoring_batch
from .catalogue import write_schemas as write_catalogue_schemas
from .catalogue_repository import CatalogueImporter
from .collaboration import (
    check_pull_request,
    claim_batch,
    release_batch_claim,
    validate_claim_registry,
)
from .course_preview import serve_course
from .course_registry import validate_course_registry
from .course_repository import CourseImporter
from .course_validation import validate_course, write_schemas
from .diagnostic_authoring import plan_diagnostic_authoring_banks
from .diagnostic_plan import validate_diagnostic_plan, write_diagnostic_plan
from .diagnostic_repository import DiagnosticFormImporter
from .diagrams.common import DATA_CHART_RENDERER, PLANE_GEOMETRY_RENDERER
from .diagrams.regenerate import regenerate_batch, regenerate_lessons
from .english_authoring import (
    claim_english_batch,
    export_english_reviewer_batch,
    export_english_route_reviewer_packet,
    release_english_batch,
    validate_english_authoring,
)
from .english_form_equivalence import form_equivalence_report, render_markdown
from .english_quality import english_quality_findings, write_quality_baseline
from .english_repository import EnglishObjectiveImporter
from .english_validation import validate_english_foundation, write_english_schemas
from .english_word_list import validate_word_lists
from .english_word_list_repository import WordListImporter
from .practice import PracticeEngine
from .practice_web import serve_practice
from .preview import serve
from .review_readiness import audit_review_readiness, write_readiness_report
from .validation import validate_bank, validate_catalogue

REPOSITORY_ROOT = Path(__file__).resolve().parents[3]
DEFAULT_BANK = (
    REPOSITORY_ROOT
    / "backend_resources/question_bank/g3_math/secondary_1/n1/v1"
)
DEFAULT_COURSE = (
    REPOSITORY_ROOT
    / "backend_resources/courses/g3_math/secondary_1/n1/v1"
)
DEFAULT_COURSE_CATALOGUE = REPOSITORY_ROOT / "backend_resources/courses/g3_math"
DEFAULT_BANK_CATALOGUE = REPOSITORY_ROOT / "backend_resources/question_bank/g3_math"
DEFAULT_COURSE_BANKS = DEFAULT_BANK_CATALOGUE
DEFAULT_SYLLABUS = REPOSITORY_ROOT / "backend_resources/syllabi/g3_math/v1/catalogue.json"
DEFAULT_COURSE_REGISTRY = (
    REPOSITORY_ROOT / "backend_resources/courses/g3_math/v1/registry.json"
)
DEFAULT_HOUSE_RULES = (
    REPOSITORY_ROOT / "backend_resources/question_bank/authoring/house-rules-v2.json"
)
DEFAULT_AUTHORING_SCHEMA = REPOSITORY_ROOT / "backend_resources/question_bank/schema"
DEFAULT_CLAIMS = (
    REPOSITORY_ROOT / "backend_resources/question_bank/authoring/batch-claims-v1.json"
)
DEFAULT_MATH_FIX_WORKLIST = REPOSITORY_ROOT / "docs/plan/CONTENT_FIX_LEDGER.json"
DEFAULT_DIAGNOSTIC_PLAN = (
    REPOSITORY_ROOT
    / "backend_resources/diagnostics/g3_math/secondary_1_2/v1/plan.json"
)
DEFAULT_ENGLISH_FOUNDATION = REPOSITORY_ROOT / "backend_resources/english/v1"
DEFAULT_ENGLISH_SCHEMA = REPOSITORY_ROOT / "backend_resources/english/schema"
DEFAULT_ENGLISH_CLAIMS = DEFAULT_ENGLISH_FOUNDATION / "authoring/claims.json"


def parser():
    root = argparse.ArgumentParser(description="Validate, preview and import authored questions")
    commands = root.add_subparsers(dest="command", required=True)
    validate = commands.add_parser("validate", help="Validate a question-bank source directory")
    validate.add_argument("bank", type=Path, nargs="?", default=DEFAULT_BANK)
    validate.add_argument("--publish", action="store_true", help="Require a complete reviewed bank")
    validate.add_argument(
        "--strict-geometry",
        action="store_true",
        help="Treat warnings for legacy fixed-template geometry diagrams as errors",
    )
    preview = commands.add_parser("preview", help="Serve the local reviewer preview")
    preview.add_argument("bank", type=Path, nargs="?", default=DEFAULT_BANK)
    preview.add_argument("--host", default="127.0.0.1")
    preview.add_argument("--port", type=int, default=8765)
    practice = commands.add_parser(
        "practice", help="Serve the local practice API and placeholder student interface"
    )
    practice.add_argument("bank", type=Path, nargs="?", default=DEFAULT_BANK)
    practice.add_argument("--host", default="127.0.0.1")
    practice.add_argument("--port", type=int, default=8766)
    practice.add_argument(
        "--database",
        type=Path,
        default=REPOSITORY_ROOT / "question_bank/practice-local.sqlite3",
    )
    practice.add_argument(
        "--development-drafts",
        action="store_true",
        help="Allow draft questions in this localhost-only development application",
    )
    importer = commands.add_parser("import-db", help="Import validated questions into PostgreSQL")
    importer.add_argument("bank", type=Path, nargs="?", default=DEFAULT_BANK)
    importer.add_argument("--publish", action="store_true", help="Require publication validation")
    course_validate = commands.add_parser(
        "course-validate", help="Validate course, lesson and question-pool sources"
    )
    course_validate.add_argument("course", type=Path, nargs="?", default=DEFAULT_COURSE)
    course_validate.add_argument("--bank", type=Path, default=DEFAULT_COURSE_BANKS)
    course_validate.add_argument(
        "--publish", action="store_true", help="Require complete reviewed course content"
    )
    course_validate.add_argument(
        "--strict-geometry",
        action="store_true",
        help="Treat warnings for legacy fixed-template geometry diagrams as errors",
    )
    course_registry_validate = commands.add_parser(
        "course-registry-validate",
        help="Validate the complete planned and authored course registry",
    )
    course_registry_validate.add_argument(
        "registry", type=Path, nargs="?", default=DEFAULT_COURSE_REGISTRY
    )
    course_registry_validate.add_argument(
        "--syllabus", type=Path, default=DEFAULT_SYLLABUS
    )
    course_preview = commands.add_parser(
        "course-preview", help="Serve the local course-map author preview"
    )
    course_preview.add_argument("course", type=Path, nargs="?", default=DEFAULT_COURSE)
    course_preview.add_argument("--bank", type=Path, default=DEFAULT_COURSE_BANKS)
    course_preview.add_argument("--host", default="127.0.0.1")
    course_preview.add_argument("--port", type=int, default=8767)
    course_schema = commands.add_parser(
        "course-schema", help="Generate JSON Schemas for course authoring"
    )
    course_schema.add_argument(
        "output",
        type=Path,
        nargs="?",
        default=REPOSITORY_ROOT / "backend_resources/courses/schema",
    )
    course_importer = commands.add_parser(
        "course-import-db",
        help="Import validated course snapshots into PostgreSQL in one transaction",
    )
    course_importer.add_argument(
        "courses",
        type=Path,
        nargs="*",
        help="Course snapshot directories. Defaults to every course in the catalogue.",
    )
    course_importer.add_argument("--bank", type=Path, default=DEFAULT_COURSE_BANKS)
    course_importer.add_argument(
        "--publish", action="store_true", help="Require publication validation"
    )
    catalogue_validate = commands.add_parser(
        "catalogue-validate", help="Validate the syllabus and every discovered question bank"
    )
    catalogue_validate.add_argument(
        "banks", type=Path, nargs="?", default=DEFAULT_BANK_CATALOGUE
    )
    catalogue_validate.add_argument("--syllabus", type=Path, default=DEFAULT_SYLLABUS)
    catalogue_validate.add_argument(
        "--publish", action="store_true", help="Require a complete reviewed catalogue"
    )
    catalogue_validate.add_argument(
        "--strict-geometry",
        action="store_true",
        help="Treat warnings for legacy fixed-template geometry diagrams as errors",
    )
    diagrams_regenerate = commands.add_parser(
        "diagrams-regenerate",
        help="Regenerate checked geometry or data-chart diagrams for one question batch",
    )
    diagrams_regenerate.add_argument("bank", type=Path)
    diagrams_regenerate.add_argument(
        "--batch", required=True, help="Batch id, for example B001 or g3-sec2-g4-b001"
    )
    diagrams_regenerate.add_argument(
        "--output", type=Path, help="Write previews, manifest.json and findings.md here"
    )
    diagrams_regenerate.add_argument(
        "--add",
        action="append",
        default=[],
        help="Text-only question in this batch that needs a new figure; repeat as needed",
    )
    diagrams_regenerate.add_argument(
        "--renderer",
        choices=("geometry", "chart"),
        default="geometry",
        help="Renderer family for newly added figures; existing assets keep their renderer",
    )
    diagrams_regenerate.add_argument(
        "--requests",
        type=Path,
        help=(
            "JSON object mapping --add question keys to explicit chart template and inputs; "
            "use when prompt parsing would be ambiguous"
        ),
    )
    diagrams_regenerate.add_argument(
        "--apply",
        action="store_true",
        help="Write revisioned SVGs into the bank and update the question JSON",
    )
    lesson_diagrams_regenerate = commands.add_parser(
        "lesson-diagrams-regenerate",
        help="Regenerate the registered right-triangle and mensuration lesson diagrams",
    )
    lesson_diagrams_regenerate.add_argument("course", type=Path)
    lesson_diagrams_regenerate.add_argument(
        "--lesson", action="append", required=True, help="Lesson stable key; repeat as needed"
    )
    lesson_diagrams_regenerate.add_argument("--output", type=Path)
    lesson_diagrams_regenerate.add_argument(
        "--apply",
        action="store_true",
        help="Write revisioned SVGs into the course and update the lesson JSON",
    )
    catalogue_schema = commands.add_parser(
        "catalogue-schema", help="Generate syllabus and bank blueprint JSON Schemas"
    )
    catalogue_schema.add_argument(
        "output",
        type=Path,
        nargs="?",
        default=REPOSITORY_ROOT / "backend_resources/syllabi/schema",
    )
    catalogue_importer = commands.add_parser(
        "catalogue-import-db",
        help="Seed syllabus metadata and import every validated question bank",
    )
    catalogue_importer.add_argument(
        "banks", type=Path, nargs="?", default=DEFAULT_BANK_CATALOGUE
    )
    catalogue_importer.add_argument("--syllabus", type=Path, default=DEFAULT_SYLLABUS)
    catalogue_importer.add_argument(
        "--publish", action="store_true", help="Require publication validation"
    )
    authoring_blueprints = commands.add_parser(
        "authoring-blueprints",
        help="Create missing 104-question blueprints for all syllabus topic groups",
    )
    authoring_blueprints.add_argument(
        "banks", type=Path, nargs="?", default=DEFAULT_BANK_CATALOGUE
    )
    authoring_blueprints.add_argument("--syllabus", type=Path, default=DEFAULT_SYLLABUS)
    authoring_blueprints.add_argument("--question-count", type=int, default=104)
    authoring_plan = commands.add_parser(
        "authoring-plan",
        help="Create controlled 20–30-question batch manifests for incomplete banks",
    )
    authoring_plan.add_argument("banks", type=Path, nargs="?", default=DEFAULT_BANK_CATALOGUE)
    authoring_plan.add_argument("--syllabus", type=Path, default=DEFAULT_SYLLABUS)
    authoring_plan.add_argument("--house-rules", type=Path, default=DEFAULT_HOUSE_RULES)
    authoring_plan.add_argument("--batch-size", type=int, default=26)
    authoring_plan_extension = commands.add_parser(
        "authoring-plan-extension",
        help="Grow one topic past its blueprint with a 1–10-question mock or challenge batch",
    )
    authoring_plan_extension.add_argument("blueprint", type=Path)
    authoring_plan_extension.add_argument("--kind", choices=("mock", "challenge"), required=True)
    authoring_plan_extension.add_argument(
        "--cell",
        action="append",
        required=True,
        metavar="OUTCOME:DIFFICULTY:COUNT",
        help="For example 7.4:5:3. Repeat for each cell; difficulty must be 4 or 5.",
    )
    authoring_plan_extension.add_argument("--syllabus", type=Path, default=DEFAULT_SYLLABUS)
    authoring_plan_extension.add_argument("--house-rules", type=Path, default=DEFAULT_HOUSE_RULES)
    authoring_validate = commands.add_parser(
        "authoring-validate",
        help="Validate blueprints, manifests, answers, assets, and cross-bank duplicates",
    )
    authoring_validate.add_argument(
        "banks", type=Path, nargs="?", default=DEFAULT_BANK_CATALOGUE
    )
    authoring_validate.add_argument("--syllabus", type=Path, default=DEFAULT_SYLLABUS)
    authoring_validate.add_argument("--near-duplicate-threshold", type=float, default=0.82)
    review_readiness = commands.add_parser(
        "review-readiness",
        help="Report which Mathematics batches are technically safe to assign to reviewers",
    )
    review_readiness.add_argument(
        "banks", type=Path, nargs="?", default=DEFAULT_BANK_CATALOGUE
    )
    review_readiness.add_argument("--syllabus", type=Path, default=DEFAULT_SYLLABUS)
    review_readiness.add_argument("--claims", type=Path, default=DEFAULT_CLAIMS)
    review_readiness.add_argument(
        "--worklist", type=Path, default=DEFAULT_MATH_FIX_WORKLIST
    )
    review_readiness.add_argument("--output", type=Path)
    review_readiness.add_argument("--include-diagnostics", action="store_true")
    review_readiness.add_argument(
        "--require-all-ready",
        action="store_true",
        help="Return a failing exit status while any batch is still in progress or blocked",
    )
    authoring_export = commands.add_parser(
        "authoring-export", help="Export one authored batch for mathematics and editorial review"
    )
    authoring_export.add_argument("manifest", type=Path)
    authoring_export.add_argument("output", type=Path)
    authoring_export.add_argument("--syllabus", type=Path, default=DEFAULT_SYLLABUS)
    authoring_schema = commands.add_parser(
        "authoring-schema", help="Generate batch-manifest and house-rule JSON Schemas"
    )
    authoring_schema.add_argument(
        "output", type=Path, nargs="?", default=DEFAULT_AUTHORING_SCHEMA
    )
    authoring_claim = commands.add_parser(
        "authoring-claim", help="Claim one planned authoring batch for a named Git branch"
    )
    authoring_claim.add_argument("batch_id")
    authoring_claim.add_argument("--owner", required=True)
    authoring_claim.add_argument("--branch", required=True)
    authoring_claim.add_argument("--claims", type=Path, default=DEFAULT_CLAIMS)
    authoring_claim.add_argument("--banks", type=Path, default=DEFAULT_BANK_CATALOGUE)
    authoring_release = commands.add_parser(
        "authoring-release", help="Release a completed or abandoned batch claim"
    )
    authoring_release.add_argument("batch_id")
    authoring_release.add_argument("--owner", required=True)
    authoring_release.add_argument("--claims", type=Path, default=DEFAULT_CLAIMS)
    authoring_claims_validate = commands.add_parser(
        "authoring-claims-validate",
        help="Validate exclusive batch claims against the current manifests",
    )
    authoring_claims_validate.add_argument("--claims", type=Path, default=DEFAULT_CLAIMS)
    authoring_claims_validate.add_argument(
        "--banks", type=Path, default=DEFAULT_BANK_CATALOGUE
    )
    authoring_pr_check = commands.add_parser(
        "authoring-pr-check",
        help="Validate changed authoring files, claims, duplicates, and reviewer artifacts",
    )
    authoring_pr_check.add_argument("--changed-files", type=Path, required=True)
    authoring_pr_check.add_argument("--head-branch", required=True)
    authoring_pr_check.add_argument("--output", type=Path, required=True)
    authoring_pr_check.add_argument("--claims", type=Path, default=DEFAULT_CLAIMS)
    authoring_pr_check.add_argument("--banks", type=Path, default=DEFAULT_BANK_CATALOGUE)
    authoring_pr_check.add_argument("--syllabus", type=Path, default=DEFAULT_SYLLABUS)
    authoring_next = commands.add_parser(
        "authoring-next",
        help="Select the next unclaimed planned batch and print exact claim instructions",
    )
    authoring_next.add_argument("--owner", required=True)
    authoring_next.add_argument("--claims", type=Path, default=DEFAULT_CLAIMS)
    authoring_next.add_argument("--banks", type=Path, default=DEFAULT_BANK_CATALOGUE)
    authoring_next.add_argument("--syllabus", type=Path, default=DEFAULT_SYLLABUS)
    authoring_next.add_argument(
        "--school-level", choices=("secondary_1", "secondary_2")
    )
    authoring_next.add_argument("--topic")
    authoring_next.add_argument(
        "--bank-role", choices=("learning", "diagnostic")
    )
    authoring_work_order = commands.add_parser(
        "authoring-work-order",
        help="Package one planned batch as a deterministic model work order",
    )
    authoring_work_order.add_argument("manifest", type=Path)
    authoring_work_order.add_argument("output", type=Path)
    authoring_work_order.add_argument("--syllabus", type=Path, default=DEFAULT_SYLLABUS)
    authoring_work_order.add_argument(
        "--house-rules",
        type=Path,
        help="Override only when it exactly matches the manifest's tracked reference",
    )
    authoring_execute = commands.add_parser(
        "authoring-execute",
        help="Generate, validate and package one authoring work order",
    )
    authoring_execute.add_argument("work_order", type=Path)
    authoring_execute.add_argument(
        "--provider", choices=("openai", "response-file"), required=True
    )
    authoring_execute.add_argument(
        "--recorded-provider",
        help="Generator provider recorded in the manifest; useful for saved responses",
    )
    authoring_execute.add_argument("--model")
    authoring_execute.add_argument("--response-file", type=Path)
    authoring_execute.add_argument("--authored-by", default="ASEAN Academy content pipeline")
    authoring_execute.add_argument("--max-repairs", type=int, default=2)
    authoring_execute.add_argument("--max-output-tokens", type=int, default=50_000)
    authoring_execute.add_argument("--review-output", type=Path)
    authoring_execute.add_argument("--claims", type=Path, default=DEFAULT_CLAIMS)
    authoring_execute.add_argument("--dry-run", action="store_true")
    diagnostic_plan_create = commands.add_parser(
        "diagnostic-plan-create",
        help="Create the deterministic 38+38 full-syllabus diagnostic plan",
    )
    diagnostic_plan_create.add_argument(
        "output", type=Path, nargs="?", default=DEFAULT_DIAGNOSTIC_PLAN
    )
    diagnostic_plan_create.add_argument("--syllabus", type=Path, default=DEFAULT_SYLLABUS)
    diagnostic_plan_validate = commands.add_parser(
        "diagnostic-plan-validate",
        help="Validate diagnostic coverage, isolation and matched form difficulty",
    )
    diagnostic_plan_validate.add_argument(
        "plan", type=Path, nargs="?", default=DEFAULT_DIAGNOSTIC_PLAN
    )
    diagnostic_plan_validate.add_argument("--syllabus", type=Path, default=DEFAULT_SYLLABUS)
    diagnostic_import = commands.add_parser(
        "diagnostic-import-db",
        help="Publish the diagnostic forms once the plan and all their questions are approved",
    )
    diagnostic_import.add_argument(
        "plan", type=Path, nargs="?", default=DEFAULT_DIAGNOSTIC_PLAN
    )
    diagnostic_import.add_argument("--syllabus", type=Path, default=DEFAULT_SYLLABUS)
    diagnostic_authoring_plan = commands.add_parser(
        "diagnostic-authoring-plan",
        help="Create 19 isolated four-question diagnostic banks and manifests",
    )
    diagnostic_authoring_plan.add_argument(
        "--plan", type=Path, default=DEFAULT_DIAGNOSTIC_PLAN
    )
    diagnostic_authoring_plan.add_argument(
        "--banks", type=Path, default=DEFAULT_BANK_CATALOGUE
    )
    diagnostic_authoring_plan.add_argument(
        "--syllabus", type=Path, default=DEFAULT_SYLLABUS
    )
    diagnostic_authoring_plan.add_argument(
        "--house-rules", type=Path, default=DEFAULT_HOUSE_RULES
    )
    english_validate = commands.add_parser(
        "english-foundation-validate",
        help="Validate the English curriculum, sources, lessons, passages and objective banks",
    )
    english_validate.add_argument(
        "root", type=Path, nargs="?", default=DEFAULT_ENGLISH_FOUNDATION
    )
    english_validate.add_argument(
        "--publish", action="store_true", help="Require reviewed learner-visible content"
    )
    english_schema = commands.add_parser(
        "english-schema", help="Generate JSON Schemas for English source contracts"
    )
    english_schema.add_argument(
        "output", type=Path, nargs="?", default=DEFAULT_ENGLISH_SCHEMA
    )
    english_authoring_validate = commands.add_parser(
        "english-authoring-validate",
        help="Validate English batches, assignments and cross-bank prompt duplicates",
    )
    english_authoring_validate.add_argument(
        "root", type=Path, nargs="?", default=DEFAULT_ENGLISH_FOUNDATION
    )
    english_authoring_validate.add_argument(
        "--near-duplicate-threshold", type=float, default=0.9
    )
    english_word_list_validate = commands.add_parser(
        "english-word-list-validate",
        help="Validate the English daily word lists under word_list/",
    )
    english_word_list_validate.add_argument(
        "root", type=Path, nargs="?", default=DEFAULT_ENGLISH_FOUNDATION
    )
    english_quality_baseline = commands.add_parser(
        "english-quality-baseline",
        help="Rewrite the known English quality findings after fixing some of them",
    )
    english_quality_baseline.add_argument(
        "root", type=Path, nargs="?", default=DEFAULT_ENGLISH_FOUNDATION
    )
    english_export = commands.add_parser(
        "english-authoring-export", help="Export a protected English reviewer packet"
    )
    english_export.add_argument("batch", type=Path)
    english_export.add_argument("output", type=Path)
    english_export.add_argument("--root", type=Path, default=DEFAULT_ENGLISH_FOUNDATION)
    english_route_export = commands.add_parser(
        "english-route-review-export",
        help="Export one consolidated protected English route reviewer packet",
    )
    english_route_export.add_argument("output", type=Path)
    english_route_export.add_argument(
        "--route", choices=("full", "core", "sprint"), default="sprint"
    )
    english_route_export.add_argument(
        "--root", type=Path, default=DEFAULT_ENGLISH_FOUNDATION
    )
    english_claim = commands.add_parser(
        "english-authoring-claim", help="Claim one English batch for a branch"
    )
    english_claim.add_argument("batch_id")
    english_claim.add_argument("--owner", required=True)
    english_claim.add_argument("--branch", required=True)
    english_claim.add_argument("--root", type=Path, default=DEFAULT_ENGLISH_FOUNDATION)
    english_claim.add_argument("--claims", type=Path, default=DEFAULT_ENGLISH_CLAIMS)
    english_release = commands.add_parser(
        "english-authoring-release", help="Release an active English batch claim"
    )
    english_release.add_argument("batch_id")
    english_release.add_argument("--owner", required=True)
    english_release.add_argument("--claims", type=Path, default=DEFAULT_ENGLISH_CLAIMS)
    english_equivalence = commands.add_parser(
        "english-form-equivalence",
        help="Report how closely the English baseline, endline and reserve forms match",
    )
    english_equivalence.add_argument(
        "root", type=Path, nargs="?", default=DEFAULT_ENGLISH_FOUNDATION
    )
    english_equivalence.add_argument(
        "--format", choices=("markdown", "json"), default="markdown"
    )
    english_equivalence.add_argument("--output", type=Path)
    english_importer = commands.add_parser(
        "english-import-db",
        help="Import a validation-clean English snapshot into PostgreSQL",
    )
    english_importer.add_argument(
        "root", type=Path, nargs="?", default=DEFAULT_ENGLISH_FOUNDATION
    )
    english_importer.add_argument(
        "--publish", action="store_true", help="Require reviewed publication-ready content"
    )
    return root


def main(argv=None):
    args = parser().parse_args(argv)
    if args.command == "english-foundation-validate":
        report = validate_english_foundation(args.root, publish=args.publish)
        print(json.dumps(report.as_dict(), indent=2))
        return 0 if report.valid else 1
    if args.command == "english-schema":
        write_english_schemas(args.output)
        print(json.dumps({"status": "complete", "output": str(args.output)}, indent=2))
        return 0
    if args.command == "english-authoring-validate":
        report = validate_english_authoring(
            args.root, near_duplicate_threshold=args.near_duplicate_threshold
        )
        print(json.dumps(report.as_dict(), indent=2))
        return 0 if report.valid else 1
    if args.command == "english-word-list-validate":
        results = validate_word_lists(args.root)
        print(
            json.dumps(
                {str(path): report.as_dict() for path, report in results}, indent=2
            )
        )
        return 0 if results and all(report.valid for _, report in results) else 1
    if args.command == "english-quality-baseline":
        foundation = validate_english_foundation(args.root.resolve())
        count = write_quality_baseline(
            args.root.resolve(),
            english_quality_findings(
                foundation.questions, foundation.lessons, foundation.forms, foundation.passages
            ),
        )
        print(json.dumps({"accepted_findings": count}, indent=2))
        return 0
    if args.command == "english-form-equivalence":
        report = form_equivalence_report(args.root)
        text = (
            render_markdown(report)
            if args.format == "markdown"
            else json.dumps(report, indent=2, ensure_ascii=False) + "\n"
        )
        if args.output:
            args.output.write_text(text)
        else:
            print(text, end="")
        return 0
    if args.command == "english-authoring-export":
        result = export_english_reviewer_batch(args.root, args.batch, args.output)
        print(json.dumps({"status": "complete", **result}, indent=2))
        return 0
    if args.command == "english-route-review-export":
        result = export_english_route_reviewer_packet(
            args.root,
            args.output,
            route=args.route,
        )
        print(json.dumps({"status": "complete", **result}, indent=2))
        return 0
    if args.command == "english-authoring-claim":
        result = claim_english_batch(
            args.claims,
            args.root,
            batch_id=args.batch_id,
            owner=args.owner,
            branch=args.branch,
        )
        print(json.dumps({"status": "complete", **result}, indent=2))
        return 0
    if args.command == "english-authoring-release":
        result = release_english_batch(
            args.claims, batch_id=args.batch_id, owner=args.owner
        )
        print(json.dumps({"status": "complete", **result}, indent=2))
        return 0
    if args.command == "english-import-db":
        foundation = validate_english_foundation(args.root, publish=args.publish)
        authoring = validate_english_authoring(args.root)
        if not foundation.valid or not authoring.valid:
            print(
                json.dumps(
                    {
                        "valid": False,
                        "foundation": foundation.as_dict(),
                        "authoring": authoring.as_dict(),
                    },
                    indent=2,
                )
            )
            return 1
        database_url = os.environ.get("DATABASE_URL")
        if not database_url:
            raise SystemExit("Set DATABASE_URL before running english-import-db")
        try:
            import psycopg
        except ImportError as exc:
            raise SystemExit("Install the postgres extra: uv sync --extra postgres") from exc
        with psycopg.connect(database_url, prepare_threshold=None) as connection:
            result = EnglishObjectiveImporter(connection).import_all(foundation)
            words = WordListImporter(connection).import_all(args.root)
        print(json.dumps({"status": "complete", "result": result, "word_lists": words}, indent=2))
        return 0
    if args.command == "diagnostic-authoring-plan":
        result = plan_diagnostic_authoring_banks(
            args.plan,
            args.banks,
            REPOSITORY_ROOT,
            args.syllabus,
            args.house_rules,
        )
        print(json.dumps({"status": "complete", **result}, indent=2))
        return 0
    if args.command == "diagnostic-plan-create":
        plan = write_diagnostic_plan(args.syllabus, args.output)
        print(
            json.dumps(
                {
                    "status": "complete",
                    "plan_key": plan.plan_key,
                    "forms": len(plan.forms),
                    "questions": sum(len(form.items) for form in plan.forms),
                    "output": str(args.output),
                },
                indent=2,
            )
        )
        return 0
    if args.command == "diagnostic-plan-validate":
        plan, issues = validate_diagnostic_plan(args.plan, args.syllabus)
        errors = [issue for issue in issues if issue.severity == "error"]
        print(
            json.dumps(
                {
                    "valid": plan is not None and not errors,
                    "plan_key": plan.plan_key if plan else None,
                    "forms": len(plan.forms) if plan else 0,
                    "questions": sum(len(form.items) for form in plan.forms) if plan else 0,
                    "error_count": len(errors),
                    "warning_count": len(issues) - len(errors),
                    "issues": [asdict(issue) for issue in issues],
                },
                indent=2,
            )
        )
        return 0 if plan is not None and not errors else 1
    if args.command == "authoring-next":
        result = next_authoring_batch(
            args.banks,
            args.claims,
            owner=args.owner,
            syllabus_path=args.syllabus,
            school_level=args.school_level,
            topic_code=args.topic,
            bank_role=args.bank_role,
        )
        print(json.dumps(result, indent=2))
        return 0
    if args.command == "authoring-work-order":
        result = create_authoring_work_order(
            args.manifest,
            args.output,
            repository_root=REPOSITORY_ROOT,
            syllabus_path=args.syllabus,
            house_rules_path=args.house_rules,
        )
        print(json.dumps({"status": "complete", **result}, indent=2))
        return 0
    if args.command == "authoring-execute":
        try:
            if args.provider == "openai":
                if not args.model:
                    raise AuthoringExecutionError(
                        "--model is required when --provider openai is selected"
                    )
                provider_call = OpenAIResponsesProvider(
                    args.model, max_output_tokens=args.max_output_tokens
                )
                model = args.model
            else:
                if args.response_file is None:
                    raise AuthoringExecutionError(
                        "--response-file is required when --provider response-file is selected"
                    )
                provider_call = response_file_provider(args.response_file)
                model = args.model or "saved-structured-response"
            result = execute_authoring_work_order(
                args.work_order,
                provider_call,
                repository_root=REPOSITORY_ROOT,
                provider=args.recorded_provider or args.provider,
                model=model,
                authored_by=args.authored_by,
                max_repairs=args.max_repairs,
                review_output=args.review_output,
                dry_run=args.dry_run,
                claim_registry_path=args.claims,
                execution_adapter=args.provider,
            )
        except (OSError, ValueError, ValidationError) as exc:
            raise SystemExit(str(exc)) from exc
        print(json.dumps(result, indent=2))
        return 0
    if args.command == "authoring-claim":
        try:
            result = claim_batch(
                args.claims,
                args.banks,
                batch_id=args.batch_id,
                owner=args.owner,
                branch=args.branch,
            )
        except (OSError, ValueError, ValidationError) as exc:
            raise SystemExit(str(exc)) from exc
        print(json.dumps({"status": "complete", **result}, indent=2))
        return 0
    if args.command == "authoring-release":
        try:
            result = release_batch_claim(
                args.claims,
                batch_id=args.batch_id,
                owner=args.owner,
            )
        except (OSError, ValueError, ValidationError) as exc:
            raise SystemExit(str(exc)) from exc
        print(json.dumps({"status": "complete", **result}, indent=2))
        return 0
    if args.command == "authoring-claims-validate":
        registry, issues = validate_claim_registry(args.claims, args.banks)
        errors = [issue for issue in issues if issue.severity == "error"]
        active = [claim for claim in registry.claims if claim.active] if registry else []
        print(
            json.dumps(
                {
                    "valid": not errors,
                    "active_claim_count": len(active),
                    "history_count": len(registry.claims) if registry else 0,
                    "issues": [asdict(issue) for issue in issues],
                },
                indent=2,
            )
        )
        return 0 if not errors else 1
    if args.command == "authoring-pr-check":
        report = check_pull_request(
            changed_files=args.changed_files.read_text().splitlines(),
            head_branch=args.head_branch,
            repository_root=REPOSITORY_ROOT,
            bank_root=args.banks,
            syllabus_path=args.syllabus,
            registry_path=args.claims,
            output=args.output,
        )
        print(
            json.dumps(
                {
                    "valid": report.valid,
                    "changed_batches": report.changed_batches,
                    "exported_batches": report.exported_batches,
                    "error_count": len(report.errors),
                    "warning_count": len(report.warnings),
                    "output": str(args.output),
                },
                indent=2,
            )
        )
        return 0 if report.valid else 1
    if args.command == "authoring-blueprints":
        result = write_missing_blueprints(
            args.syllabus, args.banks, question_count=args.question_count
        )
        print(json.dumps({"status": "complete", **result}, indent=2))
        return 0
    if args.command == "authoring-plan":
        result = plan_all_batches(
            args.banks,
            REPOSITORY_ROOT,
            args.syllabus,
            args.house_rules,
            preferred_batch_size=args.batch_size,
        )
        print(json.dumps({"status": "complete", **result}, indent=2))
        return 0
    if args.command == "authoring-plan-extension":
        allocation: dict[tuple[str, int], int] = {}
        for cell in args.cell:
            outcome, difficulty, count = cell.split(":")
            allocation[(outcome, int(difficulty))] = (
                allocation.get((outcome, int(difficulty)), 0) + int(count)
            )
        path = plan_extension_batch(
            args.blueprint,
            REPOSITORY_ROOT,
            args.syllabus,
            args.house_rules,
            allocation,
            kind=args.kind,
        )
        print(json.dumps({"status": "complete", "planned": str(path)}, indent=2))
        return 0
    if args.command == "authoring-validate":
        report = validate_authoring_pipeline(
            args.banks,
            args.syllabus,
            repository_root=REPOSITORY_ROOT,
            near_duplicate_threshold=args.near_duplicate_threshold,
        )
        print(json.dumps(report.as_dict(), indent=2))
        return 0 if report.valid else 1
    if args.command == "review-readiness":
        report = audit_review_readiness(
            args.banks,
            args.syllabus,
            args.claims,
            repository_root=REPOSITORY_ROOT,
            worklist_path=args.worklist,
            include_diagnostics=args.include_diagnostics,
        )
        if args.output:
            write_readiness_report(report, args.output)
        summary = report.as_dict()
        summary.pop("batches")
        print(json.dumps({**summary, "output": str(args.output) if args.output else None}, indent=2))
        if not report.valid:
            return 1
        if args.require_all_ready and not report.all_ready_or_complete:
            return 1
        return 0
    if args.command == "authoring-export":
        result = export_reviewer_batch(
            args.manifest,
            args.output,
            repository_root=REPOSITORY_ROOT,
            syllabus_path=args.syllabus,
        )
        print(json.dumps({"status": "complete", **result}, indent=2))
        return 0
    if args.command == "authoring-schema":
        write_authoring_schemas(args.output)
        print(json.dumps({"status": "complete", "output": str(args.output)}, indent=2))
        return 0
    if args.command == "course-registry-validate":
        report = validate_course_registry(args.registry, args.syllabus)
        print(json.dumps(report.as_dict(), indent=2))
        return 0 if report.valid else 1
    if args.command == "catalogue-validate":
        report = validate_catalogue(
            args.banks,
            args.syllabus,
            publish=args.publish,
            strict_geometry=args.strict_geometry,
        )
        print(json.dumps(report.as_dict(), indent=2))
        return 0 if report.valid else 1
    if args.command == "catalogue-schema":
        write_catalogue_schemas(args.output)
        print(json.dumps({"status": "complete", "output": str(args.output)}, indent=2))
        return 0
    if args.command == "diagnostic-import-db":
        plan, issues = validate_diagnostic_plan(args.plan, args.syllabus)
        if plan is None or any(issue.severity == "error" for issue in issues):
            print(json.dumps([asdict(issue) for issue in issues], indent=2))
            return 1
        database_url = os.environ.get("DATABASE_URL")
        if not database_url:
            raise SystemExit("Set DATABASE_URL before running diagnostic-import-db")
        try:
            import psycopg
        except ImportError as exc:
            raise SystemExit("Install the postgres extra: uv sync --extra postgres") from exc
        with psycopg.connect(database_url, prepare_threshold=None) as connection:
            result = DiagnosticFormImporter(connection).import_plan(plan)
        print(json.dumps(result, indent=2))
        return 0
    if args.command == "catalogue-import-db":
        report = validate_catalogue(args.banks, args.syllabus, publish=args.publish)
        if not report.valid:
            print(json.dumps(report.as_dict(), indent=2))
            return 1
        database_url = os.environ.get("DATABASE_URL")
        if not database_url:
            raise SystemExit("Set DATABASE_URL before running catalogue-import-db")
        try:
            import psycopg
        except ImportError as exc:
            raise SystemExit("Install the postgres extra: uv sync --extra postgres") from exc
        banks = [
            (bank.blueprint, bank.questions)
            for bank in report.banks
            if bank.blueprint is not None
        ]
        with psycopg.connect(database_url, prepare_threshold=None) as connection:
            result = CatalogueImporter(connection).import_all(report.syllabus, banks)
        print(json.dumps({"status": "complete", "result": result}, indent=2))
        return 0
    if args.command == "diagrams-regenerate":
        requests = None
        if args.requests is not None:
            requests = json.loads(args.requests.read_text(encoding="utf-8"))
            if not isinstance(requests, dict):
                raise ValueError("--requests must contain a JSON object keyed by question key.")
        result = regenerate_batch(
            args.bank,
            args.batch,
            output=args.output,
            apply=args.apply,
            add=args.add,
            renderer=(
                DATA_CHART_RENDERER if args.renderer == "chart" else PLANE_GEOMETRY_RENDERER
            ),
            requests=requests,
        )
        print(json.dumps(result.as_dict(), indent=2, ensure_ascii=False))
        return 0 if result.ok else 1
    if args.command == "lesson-diagrams-regenerate":
        result = regenerate_lessons(args.course, args.lesson, output=args.output, apply=args.apply)
        print(json.dumps(result.as_dict(), indent=2, ensure_ascii=False))
        return 0 if result.ok else 1
    if args.command == "validate":
        report = validate_bank(
            args.bank, publish=args.publish, strict_geometry=args.strict_geometry
        )
        print(json.dumps(report.as_dict(), indent=2))
        return 0 if report.valid else 1
    if args.command == "preview":
        report = validate_bank(args.bank)
        if not report.valid:
            print(json.dumps(report.as_dict(), indent=2))
            return 1
        serve(args.bank, args.host, args.port)
        return 0
    if args.command == "practice":
        report = validate_bank(args.bank)
        if not report.valid:
            print(json.dumps(report.as_dict(), indent=2))
            return 1
        engine = PracticeEngine(
            args.database,
            report.questions,
            allow_drafts=args.development_drafts,
        )
        serve_practice(engine, args.bank, args.host, args.port)
        return 0
    if args.command == "course-validate":
        report = validate_course(
            args.course,
            args.bank,
            publish=args.publish,
            strict_geometry=args.strict_geometry,
        )
        print(json.dumps(report.as_dict(), indent=2))
        return 0 if report.valid else 1
    if args.command == "course-preview":
        report = validate_course(args.course, args.bank)
        if not report.valid:
            print(json.dumps(report.as_dict(), indent=2))
            return 1
        serve_course(report, args.host, args.port)
        return 0
    if args.command == "course-schema":
        write_schemas(args.output)
        print(json.dumps({"status": "complete", "output": str(args.output)}, indent=2))
        return 0
    if args.command == "course-import-db":
        course_roots = args.courses or [
            path.parent for path in sorted(DEFAULT_COURSE_CATALOGUE.glob("**/v1/course.json"))
        ]
        reports = [
            validate_course(course_root, args.bank, publish=args.publish)
            for course_root in course_roots
        ]
        invalid = [report for report in reports if not report.valid]
        if invalid or not reports:
            print(json.dumps([report.as_dict() for report in invalid], indent=2))
            return 1
        database_url = os.environ.get("DATABASE_URL")
        if not database_url:
            raise SystemExit("Set DATABASE_URL before running course-import-db")
        try:
            import psycopg
        except ImportError as exc:
            raise SystemExit("Install the postgres extra: uv sync --extra postgres") from exc
        with psycopg.connect(database_url, prepare_threshold=None) as connection:
            # One connection commits on exit, so a failure imports no course at all.
            importer = CourseImporter(connection)
            results = [
                importer.import_all(report.course, report.lessons, report.pools)
                for report in reports
            ]
        print(json.dumps({"status": "complete", "results": results}, indent=2))
        return 0
    report = validate_bank(args.bank, publish=args.publish)
    if not report.valid:
        print(json.dumps(report.as_dict(), indent=2))
        return 1
    database_url = os.environ.get("DATABASE_URL")
    if not database_url:
        raise SystemExit("Set DATABASE_URL before running import-db")
    try:
        import psycopg
    except ImportError as exc:
        raise SystemExit("Install the postgres extra: uv sync --extra postgres") from exc
    with psycopg.connect(database_url, prepare_threshold=None) as connection:
        result = CatalogueImporter(connection).import_all(
            report.catalogue,
            [(report.blueprint, report.questions)],
        )
    print(json.dumps({"status": "complete", "result": result}, indent=2))
    return 0
