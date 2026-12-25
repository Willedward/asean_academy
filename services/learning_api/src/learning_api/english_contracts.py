"""Learner-safe contracts for the Layer 1 objective-English vertical slice."""

from __future__ import annotations

from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import Field, StringConstraints

from .contracts import ApiModel

EnglishLessonState = Literal[
    "not_started", "in_progress", "practice_completed", "proficient", "mastered"
]
EnglishPracticeMode = Literal["guided_practice", "retry_review"]
EnglishDiagnosticPurpose = Literal["baseline", "endline", "mock_a", "mock_b", "mock_c", "mock_d"]
EnglishMockPurpose = Literal["mock_a", "mock_b", "mock_c", "mock_d"]
EnglishDiagnosticTaskType = Literal[
    "vocabulary_in_context", "banked_cloze", "open_cloze", "reading_comprehension"
]
EnglishErrorCategory = Literal[
    "unknown_meaning",
    "missed_clue",
    "option_trap",
    "tone_mismatch",
    "clause_structure",
    "boundary_choice",
    "agreement_control",
    "gap_role",
    "local_grammar",
    "cohesion_clue",
    "entry_accuracy",
    "task_topic",
    "command_word",
    "audience_scope",
    "evidence_plan",
    "paper_format",
    "instruction_control",
    "timing_control",
    "independent_conditions",
]


class EnglishLessonMap(ApiModel):
    stable_key: str
    lesson_code: str
    position: int
    title: str
    outcome_code: str
    outcome: str
    route_tags: list[Literal["full", "core", "sprint"]]
    content_status: Literal["planned", "draft", "reviewed", "published", "retired"]
    authored: bool
    available: bool
    href: str | None
    progress_state: EnglishLessonState = "not_started"
    retry_question_count: int = 0


class EnglishModuleMap(ApiModel):
    module_code: str
    position: int
    stage: Literal["orientation", "toolkit", "paper_application", "composition"]
    title: str
    purpose: str
    lessons: list[EnglishLessonMap]


class EnglishExamProfilePartResponse(ApiModel):
    position: int
    part_key: str
    title: str
    task_type: str
    reported_format: str
    reported_word_count: int | None
    word_count_status: Literal["not_applicable", "guidance", "strict"]
    configurable_fields: list[str]


class EnglishExamProfileSectionResponse(ApiModel):
    position: int
    section_key: str
    title: str
    reported_minutes: int
    parts: list[EnglishExamProfilePartResponse]


class EnglishExamProfileResponse(ApiModel):
    profile_key: str
    status: Literal["reported", "corroborated", "official"]
    evidence_boundary: str
    entry_level: Literal["secondary_3_entry"]
    effective_from: str
    review_due: str
    sections: list[EnglishExamProfileSectionResponse]
    excluded_task_types: list[str]


class EnglishCourseMapResponse(ApiModel):
    stable_key: Literal["asean-scholarship-english"] = "asean-scholarship-english"
    revision: int = 1
    title: str
    description: str
    subject: Literal["English"] = "English"
    content_status: Literal["draft", "reviewed", "published", "retired"]
    development_preview: bool
    exam_profile: EnglishExamProfileResponse
    modules: list[EnglishModuleMap]


class EnglishEssayPromptResponse(ApiModel):
    stable_key: str = Field(pattern=r"^english-essay-prompt-[a-z0-9-]+$")
    revision: int = Field(ge=1)
    title: str
    prompt_family: Literal[
        "reflective_personal_expository",
        "narrative",
        "opinion_discursive",
        "general_expository",
    ]
    prompt_text: str
    instructions: list[str]
    time_limit_minutes: int = Field(ge=10, le=120)
    time_limit_evidence: Literal["official", "candidate_reported", "inferred"]
    word_count_guidance: int | None = Field(default=None, ge=50, le=2000)
    word_count_status: Literal["not_stated", "guidance", "strict"]
    content_status: Literal["draft", "reviewed", "published", "retired"]
    development_preview: bool


class EnglishEssayDraftResponse(ApiModel):
    draft_id: str
    prompt: EnglishEssayPromptResponse
    body: str
    word_count: int = Field(ge=0)
    edit_revision: int = Field(ge=1)
    created_at: datetime
    updated_at: datetime
    submission_available: bool = True
    ai_feedback_available: Literal[False] = False


class CreateEnglishEssayDraftRequest(ApiModel):
    prompt_key: str = Field(pattern=r"^english-essay-prompt-[a-z0-9-]+$")
    prompt_revision: int = Field(ge=1)


class UpdateEnglishEssayDraftRequest(ApiModel):
    body: Annotated[str, StringConstraints(max_length=20000)]
    expected_edit_revision: int = Field(ge=1)


class PreSubmitEnglishEssayRequest(ApiModel):
    expected_edit_revision: int = Field(ge=1)


class EnglishEssayPreSubmitCheckResponse(ApiModel):
    check_key: str
    status: Literal["pass", "warning", "block", "info"]
    message: str


class EnglishEssayPreSubmitResponse(ApiModel):
    draft_id: str
    edit_revision: int = Field(ge=1)
    prompt_key: str
    prompt_revision: int = Field(ge=1)
    rubric_key: str
    rubric_revision: int = Field(ge=1)
    word_count: int = Field(ge=0)
    paragraph_count: int = Field(ge=0)
    body_sha256: str = Field(pattern=r"^[0-9a-f]{64}$")
    prompt_time_limit_minutes: int = Field(ge=10, le=120)
    time_limit_evidence: Literal["official", "candidate_reported", "inferred"]
    continuous_timing_observed: Literal[False] = False
    checks: list[EnglishEssayPreSubmitCheckResponse]
    can_submit: bool


class CreateEnglishEssaySubmissionRequest(ApiModel):
    draft_id: UUID
    expected_edit_revision: int = Field(ge=1)
    confirmed: Literal[True]


class EnglishEssaySubmissionResponse(ApiModel):
    submission_id: str
    draft_id: str
    prompt_key: str
    prompt_revision: int = Field(ge=1)
    rubric_key: str
    rubric_revision: int = Field(ge=1)
    draft_edit_revision: int = Field(ge=1)
    submission_revision: int = Field(ge=1)
    body: str
    body_sha256: str = Field(pattern=r"^[0-9a-f]{64}$")
    word_count: int = Field(gt=0)
    paragraph_count: int = Field(gt=0)
    deterministic_checks: list[EnglishEssayPreSubmitCheckResponse]
    draft_created_at: datetime
    draft_updated_at: datetime
    draft_age_seconds: int = Field(ge=0)
    submitted_at: datetime
    immutable: Literal[True] = True
    ai_feedback_available: Literal[False] = False
    official_score_available: Literal[False] = False


class EnglishEssayLatestSubmissionResponse(ApiModel):
    submission: EnglishEssaySubmissionResponse | None = None


class EnglishEssayRubricBandResponse(ApiModel):
    level: int = Field(ge=1, le=5)
    label: str
    descriptor: str


class EnglishEssayRubricCriterionResponse(ApiModel):
    criterion_key: str = Field(pattern=r"^[a-z][a-z0-9_]+$")
    title: str
    description: str
    weight_percent: int = Field(ge=1, le=100)
    bands: list[EnglishEssayRubricBandResponse]


class EnglishEssaySelfReviewCriterionRequest(ApiModel):
    criterion_key: str = Field(pattern=r"^[a-z][a-z0-9_]+$")
    selected_band_level: int = Field(ge=1, le=5)
    evidence_note: Annotated[str, StringConstraints(min_length=1, max_length=1000)]
    improvement_action: Annotated[str, StringConstraints(min_length=1, max_length=1000)]


class CreateEnglishEssaySelfReviewRequest(ApiModel):
    criterion_reflections: list[EnglishEssaySelfReviewCriterionRequest] = Field(
        min_length=3, max_length=6
    )
    overall_reflection: Annotated[str, StringConstraints(min_length=1, max_length=2000)]
    disclaimer_acknowledged: Literal[True]


class EnglishEssaySelfReviewCriterionResponse(ApiModel):
    criterion_key: str
    criterion_title: str
    selected_band_level: int = Field(ge=1, le=5)
    selected_band_label: str
    selected_band_descriptor: str
    evidence_note: str
    improvement_action: str


class EnglishEssaySelfReviewResponse(ApiModel):
    self_review_id: str
    submission_id: str
    rubric_key: str
    rubric_revision: int = Field(ge=1)
    criterion_reflections: list[EnglishEssaySelfReviewCriterionResponse]
    overall_reflection: str
    disclaimer_acknowledged: Literal[True]
    completed_at: datetime
    immutable: Literal[True] = True
    learner_authored: Literal[True] = True
    ai_feedback_available: Literal[False] = False
    official_score_available: Literal[False] = False


class EnglishEssaySelfReviewWorkspaceResponse(ApiModel):
    submission: EnglishEssaySubmissionResponse
    rubric_title: str
    rubric_purpose: str
    rubric_key: str
    rubric_revision: int = Field(ge=1)
    learner_disclaimer: str
    criteria: list[EnglishEssayRubricCriterionResponse]
    self_review: EnglishEssaySelfReviewResponse | None = None


class EnglishEssayMarkingCriterionFeedbackResponse(ApiModel):
    criterion_key: str
    criterion_title: str
    observed_evidence: str
    what_works: str
    next_step: str


class EnglishEssayMarkingFeedbackResponse(ApiModel):
    feedback_id: str
    job_id: str
    submission_id: str
    rubric_key: str
    rubric_revision: int = Field(ge=1)
    fixture_version: str
    criterion_feedback: list[EnglishEssayMarkingCriterionFeedbackResponse]
    overall_summary: str
    strengths: list[str] = Field(min_length=1)
    priorities: list[str] = Field(min_length=1)
    learner_disclaimer: str
    created_at: datetime
    immutable: Literal[True] = True
    fixture_generated: Literal[True] = True
    ai_feedback_available: Literal[False] = False
    official_score_available: Literal[False] = False


class EnglishEssayMarkingJobResponse(ApiModel):
    job_id: str
    submission_id: str
    rubric_key: str
    rubric_revision: int = Field(ge=1)
    mode: Literal["deterministic_fixture"]
    status: Literal[
        "queued",
        "processing",
        "retryable_failed",
        "succeeded",
        "permanent_failed",
    ]
    attempt_count: int = Field(ge=0)
    max_attempts: int = Field(ge=1, le=5)
    run_after: datetime
    last_error_code: str | None = None
    last_error_message: str | None = None
    created_at: datetime
    updated_at: datetime
    completed_at: datetime | None = None
    external_provider_used: Literal[False] = False


class EnglishEssayMarkingWorkspaceResponse(ApiModel):
    submission_id: str
    job: EnglishEssayMarkingJobResponse | None = None
    feedback: EnglishEssayMarkingFeedbackResponse | None = None
    learner_disclaimer: str = (
        "This is deterministic development-fixture feedback, not live AI marking, "
        "an official ASEAN Scholarship score or a score prediction."
    )


class EnglishEssayFeedbackAllowanceResponse(ApiModel):
    live_feedback_available: bool
    availability: Literal[
        "available",
        "provider_not_released",
        "allowance_exhausted",
        "cost_ceiling_reached",
        "academy_circuit_breaker",
    ]
    monthly_feedback_limit: int = Field(ge=1)
    monthly_feedback_remaining: int = Field(ge=0)
    resets_at: datetime
    fixture_feedback_consumes_allowance: Literal[False] = False
    learner_notice: str = (
        "Development fixture feedback is free and does not use the future live-feedback allowance."
    )


EnglishEssayFeedbackSource = Literal["development_fixture", "validated_ai"]
EnglishEssayUsefulnessRating = Literal["helpful", "partly_helpful", "not_helpful"]


class EnglishEssayEvidenceSpanResponse(ApiModel):
    quote: str
    start: int = Field(ge=0)
    end: int = Field(gt=0)


class EnglishEssayFeedbackCriterionReportResponse(ApiModel):
    criterion_key: str
    criterion_title: str
    preparation_level: int | None = Field(default=None, ge=1, le=5)
    evidence_spans: list[EnglishEssayEvidenceSpanResponse] = Field(default_factory=list)
    observed_evidence: str | None = None
    what_works: str
    next_step: str


class EnglishEssayUsefulnessResponse(ApiModel):
    usefulness_id: str
    submission_id: str
    feedback_id: str
    feedback_source: EnglishEssayFeedbackSource
    rating: EnglishEssayUsefulnessRating
    note: str | None = None
    created_at: datetime
    immutable: Literal[True] = True


class CreateEnglishEssayUsefulnessRequest(ApiModel):
    feedback_id: UUID
    feedback_source: EnglishEssayFeedbackSource
    rating: EnglishEssayUsefulnessRating
    note: Annotated[str | None, StringConstraints(strip_whitespace=True, max_length=1000)] = None


class EnglishEssayFeedbackReportDetailResponse(ApiModel):
    feedback_id: str
    submission_id: str
    rubric_key: str
    rubric_revision: int = Field(ge=1)
    feedback_source: EnglishEssayFeedbackSource
    preparation_estimate: (
        Literal["limited", "emerging", "developing", "secure", "strong"] | None
    ) = None
    criterion_feedback: list[EnglishEssayFeedbackCriterionReportResponse]
    overall_summary: str
    strengths: list[str] = Field(min_length=1)
    priorities: list[str] = Field(min_length=1)
    revision_task: str | None = None
    transfer_goal: str | None = None
    learner_disclaimer: str
    created_at: datetime
    immutable: Literal[True] = True
    official_score_available: Literal[False] = False


class EnglishEssayFeedbackReportResponse(ApiModel):
    submission: EnglishEssaySubmissionResponse
    feedback: EnglishEssayFeedbackReportDetailResponse | None = None
    usefulness_response: EnglishEssayUsefulnessResponse | None = None
    exact_submission_notice: str = (
        "Feedback is pinned to this immutable essay submission and does not change later drafts."
    )


class EnglishEssaySubmissionHistoryItemResponse(ApiModel):
    submission_id: str
    submission_revision: int = Field(ge=1)
    draft_edit_revision: int = Field(ge=1)
    word_count: int = Field(gt=0)
    paragraph_count: int = Field(gt=0)
    submitted_at: datetime
    feedback_id: str | None = None
    feedback_source: EnglishEssayFeedbackSource | None = None
    feedback_created_at: datetime | None = None
    usefulness_rating: EnglishEssayUsefulnessRating | None = None


class EnglishEssayHistoryResponse(ApiModel):
    draft_id: str
    prompt_key: str
    prompt_revision: int = Field(ge=1)
    prompt_title: str
    current_draft_edit_revision: int = Field(ge=1)
    submissions: list[EnglishEssaySubmissionHistoryItemResponse]


class EnglishLessonSectionResponse(ApiModel):
    position: int
    section_type: Literal[
        "retrieval_warmup",
        "explicit_model",
        "worked_analysis",
        "guided_practice",
        "independent_application",
        "error_classification",
        "exit_ticket",
    ]
    title: str
    content: list[str]
    question_count: int


class EnglishPracticeEntry(ApiModel):
    lesson_key: str
    question_count: int = Field(ge=1, le=40)
    available: bool
    development_available: bool = False
    retry_question_count: int = 0


class EnglishLessonResponse(ApiModel):
    stable_key: str
    revision: int
    lesson_code: str
    outcome_code: str
    title: str
    summary: str
    estimated_minutes: int
    content_status: Literal["draft", "reviewed", "published", "retired"]
    development_preview: bool
    sections: list[EnglishLessonSectionResponse]
    practice: EnglishPracticeEntry


class CreateEnglishPracticeSessionRequest(ApiModel):
    lesson_key: str = Field(pattern=r"^e[0-9]+-lesson-[0-9]{2}$")
    mode: EnglishPracticeMode = "guided_practice"


class CreateEnglishCheckpointSessionRequest(ApiModel):
    module_code: str = Field(pattern=r"^E(?:0|[1-9][0-9]*)$")


class CreateEnglishDiagnosticSessionRequest(ApiModel):
    expected_purpose: EnglishDiagnosticPurpose | None = None


class EnglishPracticeSessionResponse(ApiModel):
    session_id: str
    status: Literal["active", "completed"]
    exam_profile_key: str
    lesson_key: str
    lesson_revision: int
    mode: EnglishPracticeMode
    question_count: int
    assigned_count: int
    resolved_count: int
    correct_count: int
    incorrect_count: int
    development_drafts: bool


class EnglishCheckpointSessionResponse(ApiModel):
    session_id: str
    status: Literal["active", "completed"]
    exam_profile_key: str
    form_key: str
    form_revision: int
    module_code: str
    mastery_lesson_keys: list[str]
    question_count: int
    assigned_count: int
    resolved_count: int
    correct_parts: int
    total_parts: int
    score: float | None
    passed: bool | None
    development_drafts: bool


class EnglishDiagnosticTaskScoreResponse(ApiModel):
    task_type: EnglishDiagnosticTaskType
    correct_parts: int = Field(ge=0)
    total_parts: int = Field(ge=1)
    percentage: float = Field(ge=0, le=100)
    recommended_lesson_key: str
    recommended_lesson_title: str


class EnglishCompositionSave(ApiModel):
    topic: Literal["narrative", "discursive"]
    text: str = Field(max_length=12000)
    version: int = Field(ge=0)
    submit: bool = False


class EnglishCompositionWindow(ApiModel):
    topic: Literal["narrative", "discursive"] | None = None
    text: str = ""
    version: int = 0
    submitted_at: datetime | None = None
    starts_at: datetime
    ends_at: datetime
    narrative: str | None = None
    discursive: str | None = None


class EnglishDiagnosticSessionResponse(ApiModel):
    composition: EnglishCompositionWindow | None = None
    deadline_at: datetime | None = None
    server_now: datetime | None = None
    session_id: str
    status: Literal["active", "completed"]
    purpose: EnglishDiagnosticPurpose
    exam_profile_key: str
    form_key: str
    form_revision: int
    title: str
    question_count: int = Field(ge=1)
    expected_part_count: int = Field(ge=1)
    resolved_count: int = Field(ge=0)
    correct_parts: int = Field(ge=0)
    total_parts: int = Field(ge=0)
    score: float | None = Field(default=None, ge=0, le=1)
    percentage: float | None = Field(default=None, ge=0, le=100)
    band: Literal["foundation", "developing", "secure"] | None = None
    task_scores: list[EnglishDiagnosticTaskScoreResponse]
    development_drafts: bool
    started_at: datetime
    completed_at: datetime | None = None


class EnglishDiagnosticNextResponse(ApiModel):
    status: Literal["content_pending", "start", "resume", "baseline_complete", "completed"]
    purpose: EnglishDiagnosticPurpose | None = None
    session_id: str | None = None
    result_session_id: str | None = None
    title: str
    message: str
    estimated_minutes: int | None = None
    question_count: int | None = None
    expected_part_count: int | None = None


class EnglishMockActionResponse(ApiModel):
    purpose: EnglishMockPurpose
    status: Literal["content_pending", "locked", "start", "resume", "completed"]
    title: str
    message: str
    session_id: str | None = None
    result_session_id: str | None = None
    estimated_minutes: int
    expected_part_count: int | None = None


class EnglishMockListResponse(ApiModel):
    mocks: list[EnglishMockActionResponse]


class CreateEnglishMockSessionRequest(ApiModel):
    purpose: EnglishMockPurpose


class EnglishChoiceOptionResponse(ApiModel):
    key: str
    text: str


class EnglishQuestionPartResponse(ApiModel):
    position: int
    prompt: str
    response_type: Literal["single_choice", "multiple_response", "short_text"]
    options: list[EnglishChoiceOptionResponse]


class EnglishFurtherReadingResponse(ApiModel):
    """A "Liked this? Read more" suggestion: enrichment only, never part of an answer."""

    title: str
    source: str
    url: str | None = None
    note: str


class EnglishPassageResponse(ApiModel):
    stable_key: str
    revision: int
    title: str
    text_type: str
    paragraphs: list[str]
    attribution: str
    further_reading: EnglishFurtherReadingResponse | None = None


class EnglishPublicQuestionResponse(ApiModel):
    stable_key: str
    revision: int
    title: str
    difficulty: int = Field(ge=1, le=5)
    outcome_code: str
    question_type: str
    exposure_pool: str
    instructions: str
    passage: EnglishPassageResponse | None = None
    word_bank: list[EnglishChoiceOptionResponse] | None = None
    parts: list[EnglishQuestionPartResponse]


class EnglishNextQuestionResponse(ApiModel):
    status: Literal["active", "completed"]
    session: EnglishPracticeSessionResponse
    position: int | None = None
    question: EnglishPublicQuestionResponse | None = None


class EnglishCheckpointNextQuestionResponse(ApiModel):
    status: Literal["active", "completed"]
    session: EnglishCheckpointSessionResponse
    position: int | None = None
    question: EnglishPublicQuestionResponse | None = None


class EnglishDiagnosticNextQuestionResponse(ApiModel):
    status: Literal["active", "completed"]
    session: EnglishDiagnosticSessionResponse
    position: int | None = None
    question: EnglishPublicQuestionResponse | None = None


EnglishAnswerText = Annotated[str, StringConstraints(max_length=1000)]
EnglishAnswerList = Annotated[list[EnglishAnswerText], Field(max_length=20)]


class SubmitEnglishAttemptRequest(ApiModel):
    session_id: str
    question_key: str = Field(pattern=r"^(ev|eg|eb|eo|er|ex)-l[1-5]-[0-9]{3,4}$")
    question_revision: int = Field(ge=1)
    answers: dict[str, EnglishAnswerText | EnglishAnswerList] = Field(min_length=1, max_length=20)


class SubmitEnglishCheckpointAttemptRequest(ApiModel):
    session_id: str
    question_key: str = Field(pattern=r"^(ev|eg|eb|eo|er|ex)-l[1-5]-[0-9]{3,4}$")
    question_revision: int = Field(ge=1)
    answers: dict[str, EnglishAnswerText | EnglishAnswerList] = Field(min_length=1, max_length=20)


class SubmitEnglishDiagnosticAttemptRequest(SubmitEnglishCheckpointAttemptRequest):
    pass


class EnglishCheckpointAttemptResponse(ApiModel):
    attempt_id: str
    accepted: Literal[True] = True
    checkpoint_completed: bool
    session: EnglishCheckpointSessionResponse


class EnglishDiagnosticAttemptResponse(ApiModel):
    attempt_id: str
    accepted: Literal[True] = True
    diagnostic_completed: bool
    session: EnglishDiagnosticSessionResponse


class EnglishAttemptPartResult(ApiModel):
    position: int
    correct: bool
    error: str | None
    feedback: str


class EnglishAttemptResponse(ApiModel):
    attempt_id: str
    attempt_number: int
    correct: bool
    correct_parts: int = Field(ge=0)
    total_parts: int = Field(ge=1)
    score: float = Field(ge=0, le=1)
    threshold_met: bool
    hint_used: bool
    parts: list[EnglishAttemptPartResult]
    question_finished: Literal[True] = True
    retry_queued: bool
    needs_error_classification: bool
    lesson_state: EnglishLessonState


class ClassifyEnglishErrorRequest(ApiModel):
    category: EnglishErrorCategory


class EnglishErrorClassificationResponse(ApiModel):
    attempt_id: str
    category: EnglishErrorCategory
    recorded: bool = True


class EnglishLessonProgressResponse(ApiModel):
    lesson_key: str
    lesson_revision: int
    state: EnglishLessonState
    question_count: int
    resolved_count: int
    correct_count: int
    incorrect_count: int
    retry_question_count: int
    last_session_id: str | None
    updated_at: str


class EnglishCheckpointProgressResponse(ApiModel):
    module_code: str = Field(pattern=r"^E(?:0|[1-9][0-9]*)$")
    module_title: str
    state: Literal["locked", "available", "in_progress", "passed"]
    mastery_lesson_keys: list[str]
    question_count: int = Field(ge=1)
    passing_percentage: Literal[75] = 75
    attempt_count: int = Field(ge=0)
    last_session_id: str | None
    last_form_key: str | None
    last_percentage: float | None = Field(default=None, ge=0, le=100)


class EnglishProgressResponse(ApiModel):
    learner_id: str
    lessons: list[EnglishLessonProgressResponse]
    checkpoints: list[EnglishCheckpointProgressResponse]


class EnglishHintResponse(ApiModel):
    question_key: str
    parts: list[str]
    hint_used: Literal[True] = True
