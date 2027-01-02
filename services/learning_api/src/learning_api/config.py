"""Environment-backed settings with safe development defaults."""

from __future__ import annotations

import os
import re
from dataclasses import dataclass
from pathlib import Path
from uuid import UUID

from .learner_clock import DEFAULT_LEARNER_TIMEZONE, valid_timezone

DEFAULT_REPOSITORY_ROOT = Path(__file__).resolve().parents[4]
REQUIRED_SCHEMA_REVISION = "202701010104"
# Catches a model left over from the other provider; names are otherwise free to change.
_GEMINI_MODEL_PATTERN = re.compile(r"^gemini-", re.IGNORECASE)
_OPENAI_MODEL_PATTERN = re.compile(r"^(gpt-|chatgpt-|o\d)", re.IGNORECASE)


def _csv(name: str, default: str) -> tuple[str, ...]:
    values = tuple(item.strip() for item in os.getenv(name, default).split(",") if item.strip())
    if not values:
        raise RuntimeError(f"{name} must contain at least one value")
    return values


def _boolean(name: str, default: bool) -> bool:
    raw = os.getenv(name, "true" if default else "false").strip().lower()
    if raw in {"1", "true", "yes", "on"}:
        return True
    if raw in {"0", "false", "no", "off"}:
        return False
    raise RuntimeError(f"{name} must be true or false")


def _optional_text(name: str) -> str | None:
    value = os.getenv(name, "").strip()
    return value or None


def _positive_integer(name: str, default: int) -> int:
    try:
        value = int(os.getenv(name, str(default)))
    except ValueError as exc:
        raise RuntimeError(f"{name} must be a positive integer") from exc
    if value <= 0:
        raise RuntimeError(f"{name} must be a positive integer")
    return value


def _non_negative_integer(name: str, default: int) -> int:
    try:
        value = int(os.getenv(name, str(default)))
    except ValueError as exc:
        raise RuntimeError(f"{name} must be a non-negative integer") from exc
    if value < 0:
        raise RuntimeError(f"{name} must be a non-negative integer")
    return value


def _optional_non_negative_integer(name: str) -> int | None:
    if not os.getenv(name, "").strip():
        return None
    return _non_negative_integer(name, 0)


@dataclass(frozen=True, slots=True)
class Settings:
    environment: str
    cors_origins: tuple[str, ...]
    log_level: str
    log_format: str = "text"
    slow_request_ms: int = 1000
    release_sha: str = "local"
    deployment_id: str | None = None
    repository_root: Path = DEFAULT_REPOSITORY_ROOT
    allow_draft_content: bool = False
    # A passed content check is reused this long; content changes only on deploy. 0 = every probe.
    readiness_content_cache_seconds: int = 300
    practice_database: Path | None = None
    development_learner_id: str | None = None
    database_url: str | None = None
    supabase_url: str | None = None
    supabase_anon_key: str | None = None
    supabase_jwt_audience: str = "authenticated"
    e2e_auth_secret: str | None = None
    # Opens GAT to enrolled learners, and only when published sets exist. Off until William decides.
    maths_mocks_enabled: bool = False
    mixed_islands_enabled: bool = False
    gat_enabled: bool = False
    gat_test_preview_enabled: bool = False
    essay_job_test_preview_enabled: bool = False
    engagement_test_preview_enabled: bool = False
    rate_limits_enabled: bool = True
    # The public landing-page sign-up. Off until the page and its wording are approved.
    waitlist_enabled: bool = False
    # Cloudflare Turnstile on the public forms. Off until the secret is set.
    turnstile_secret_key: str | None = None
    turnstile_timeout_seconds: int = 5
    turnstile_when_down: str = "allow"
    waitlist_early_capacity: int = 30
    # The real league for enrolled learners. Off until the reward rules are approved (January).
    league_enabled: bool = False
    # Mentoring: alumni mentors, family packs, bookings and reports. Off until Alvaro and William agree to open it.
    mentoring_enabled: bool = False
    # The paywall. Off: learner access is unchanged. On: students need paid or free-beta access.
    paid_access_enabled: bool = False
    # "Try a free lesson" on the landing page: one short lesson with no account. Off until approved.
    try_lesson_enabled: bool = False
    # Entry levels the free lesson offers. OPEN DECISION (25 Dec 2026): Sec 3 only until Sec 1 practice is
    # ready, to match the landing page ("Secondary 1 · coming later"). Add sec1 with ASEAN_ACADEMY_TRY_LESSON_LEVELS=sec1,sec3.
    try_lesson_levels: tuple[str, ...] = ("sec3",)
    # Daily study reminders by Web Push. Off until the VAPID keys are set and the founders approve.
    web_push_enabled: bool = False
    vapid_public_key: str | None = None
    vapid_private_key: str | None = None
    # A mailto: or https: contact the push services can reach (RFC 8292). Needed to send.
    vapid_subject: str | None = None
    abuse_hash_secret: str = "development-only-abuse-hash-secret"
    # Signs the learner's address between the web proxy and this API. Unset: abuse_hash_secret.
    client_address_secret: str | None = None
    # Derives payment status links and invitation codes. Unset: abuse_hash_secret.
    payment_token_secret: str | None = None
    # /docs and /openapi.json. Off unless turned on; development turns it on by default.
    api_docs_enabled: bool = False
    trust_proxy_headers: bool = False
    # Proxies in front of the API that append to X-Forwarded-For (Render's edge is one).
    trusted_proxy_hops: int = 1
    # On: only signed-in accounts (or a parent's private upgrade link) can hold an amount code.
    payment_hold_requires_sign_in: bool = False
    max_request_body_bytes: int = 65536
    tutor_enabled: bool = False
    # "staff" hides the tutor from learners. Deployments must name "everyone" to open it.
    tutor_audience: str = "everyone"
    tutor_provider: str = "disabled"
    tutor_daily_message_limit: int = 50
    tutor_daily_token_limit: int = 400000
    tutor_monthly_cost_limit_micros_sgd: int = 10_000_000
    tutor_academy_monthly_cost_limit_micros_sgd: int = 600_000_000
    tutor_max_input_tokens: int = 5000
    # A lesson chat reads the whole lesson: up to about 4,000 tokens for the longest one.
    tutor_lesson_max_input_tokens: int = 7000
    # The spam rule: at least this many seconds between one learner's tutor messages. 0 turns it off.
    tutor_min_seconds_between_messages: int = 5
    tutor_max_output_tokens: int = 1000
    tutor_max_turn_cost_micros_sgd: int = 250_000
    tutor_model_policy_version: str = "math-tutor-policy-v1"
    tutor_prompt_version: str = "math-tutor-prompt-v6"
    tutor_gemini_api_key: str | None = None
    tutor_gemini_model: str = "gemini-3.8-flash"
    tutor_hybrid_routing_enabled: bool = False
    tutor_hybrid_routing_shadow_enabled: bool = False
    tutor_routing_cohort: str = "off"
    tutor_economy_max_output_tokens: int = 500
    tutor_premium_provider: str = "openai"
    tutor_routing_policy_version: str = "math-tutor-routing-v1"
    tutor_premium_threshold: int = 5
    tutor_max_premium_turns_per_session: int = 3
    tutor_premium_max_output_tokens: int = 700
    # A stronger model from the same or another provider. When unset, the premium provider's own
    # model and prices are used, which needs a provider different from the economy one.
    tutor_premium_model: str | None = None
    tutor_premium_input_cost_per_million_micros_sgd: int | None = None
    tutor_premium_output_cost_per_million_micros_sgd: int | None = None
    tutor_openai_api_key: str | None = None
    tutor_openai_model: str = "gpt-4o-2024-11-20"
    tutor_provider_timeout_seconds: int = 20
    # Second safety check on tutor chats, separate from the tutor's own AI. Off until set.
    tutor_moderation: str = "off"
    tutor_moderation_openai_api_key: str | None = None
    tutor_moderation_model: str = "omni-moderation-latest"
    tutor_moderation_timeout_seconds: int = 5
    tutor_moderation_when_down: str = "block"
    tutor_provider_max_attempts: int = 2
    tutor_gemini_input_cost_per_million_micros_sgd: int = 0
    tutor_gemini_output_cost_per_million_micros_sgd: int = 0
    tutor_openai_input_cost_per_million_micros_sgd: int = 0
    tutor_openai_output_cost_per_million_micros_sgd: int = 0
    english_essay_feedback_enabled: bool = False
    english_essay_provider_name: str = "disabled"
    english_essay_model_name: str = "disabled"
    english_essay_provider_policy_version: str = "english-essay-feedback-policy-v1"
    english_essay_consent_policy_version: str = "english-essay-consent-v1"
    english_essay_monthly_feedback_limit: int = 15
    english_essay_monthly_cost_limit_micros_sgd: int = 4_000_000
    english_essay_academy_monthly_cost_limit_micros_sgd: int = 500_000_000
    english_essay_max_feedback_cost_micros_sgd: int = 1_000_000
    # OpenAI essay-feedback adapter. Inert unless english_essay_provider_name == "openai".
    english_essay_openai_api_key: str | None = None
    english_essay_fallback_model_name: str | None = None
    english_essay_input_cost_per_million_micros_sgd: int = 0
    english_essay_cached_input_cost_per_million_micros_sgd: int | None = None
    english_essay_output_cost_per_million_micros_sgd: int = 0
    english_essay_fallback_input_cost_per_million_micros_sgd: int | None = None
    english_essay_fallback_output_cost_per_million_micros_sgd: int | None = None
    english_essay_max_output_tokens: int = 3000
    english_essay_provider_timeout_seconds: int = 45
    # The live essay-feedback worker: an in-process loop. Off by default; it also refuses to run
    # unless the provider is OpenAI with a key and the release gate records that provider and model.
    english_essay_worker_enabled: bool = False
    english_essay_worker_poll_seconds: int = 30
    # Essay privacy and grammar hints for the AI marker. All off by default.
    # off | standard (patterns, name list, cues) | strict (also every mid-sentence capital).
    essay_redaction_mode: str = "off"
    # Self-hosted Presidio analyzer for extra name detection (optional; needs redaction on).
    essay_presidio_url: str | None = None
    # Self-hosted LanguageTool server for grammar hints (English only). Never the public one.
    essay_languagetool_url: str | None = None
    essay_languagetool_language: str = "en-GB"
    # Parent emails over SMTP (payment approved/rejected). Off by default.
    email_enabled: bool = False
    smtp_host: str | None = None
    smtp_port: int = 587
    smtp_username: str | None = None
    smtp_password: str | None = None
    email_from: str | None = None
    email_reply_to: str | None = None
    # "Your plan ends soon" emails to parents, sent from Admin > Payments. Off by default, and they also
    # need email_enabled. The admin list of plans ending soon works without either.
    renewal_emails_enabled: bool = False
    # The web app's public address, for links in emails. Defaults to the first CORS origin.
    public_web_url: str | None = None
    # Founders who get one email a month per AI feature when the academy's spending reaches
    # this percent of the feature's monthly academy cap. Empty: no email, the admin page still warns.
    ai_spend_alert_emails: tuple[str, ...] = ()
    ai_spend_alert_percent: int = 80
    # The pilot's calendar for learners without an engagement account. Proposed value,
    # not yet confirmed by William; set ASEAN_ACADEMY_LEARNER_TIMEZONE to change it.
    learner_timezone: str = DEFAULT_LEARNER_TIMEZONE

    @property
    def proxy_signature_secret(self) -> str:
        """The secret the web proxy signs client addresses with (shared with the web service)."""
        return self.client_address_secret or self.abuse_hash_secret

    @property
    def payment_link_secret(self) -> str:
        """The secret payment status links and invitation codes are derived from (API only)."""
        return self.payment_token_secret or self.abuse_hash_secret

    @classmethod
    def from_environment(cls) -> Settings:
        environment = os.getenv("ASEAN_ACADEMY_ENV", "development").strip().lower()
        if environment not in {"development", "test", "preview", "production"}:
            raise RuntimeError(
                "ASEAN_ACADEMY_ENV must be development, test, preview, or production"
            )
        log_level = os.getenv("ASEAN_ACADEMY_LOG_LEVEL", "INFO").strip().upper()
        if log_level not in {"DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"}:
            raise RuntimeError("ASEAN_ACADEMY_LOG_LEVEL is invalid")
        log_format = (
            os.getenv(
                "ASEAN_ACADEMY_LOG_FORMAT",
                "json" if environment in {"preview", "production"} else "text",
            )
            .strip()
            .lower()
        )
        if log_format not in {"text", "json"}:
            raise RuntimeError("ASEAN_ACADEMY_LOG_FORMAT must be text or json")
        release_sha = (
            os.getenv("ASEAN_ACADEMY_RELEASE_SHA")
            or os.getenv("RAILWAY_GIT_COMMIT_SHA")
            or os.getenv("RENDER_GIT_COMMIT")
            or os.getenv("OTEL_SERVICE_VERSION")
            or "local"
        ).strip()
        if not release_sha or len(release_sha) > 128:
            raise RuntimeError("ASEAN_ACADEMY_RELEASE_SHA must contain 1 to 128 characters")
        database_url = (
            value
            if (
                value := os.getenv(
                    "ASEAN_ACADEMY_DATABASE_URL", os.getenv("DATABASE_URL", "")
                ).strip()
            )
            else None
        )
        development_learner_value = os.getenv("ASEAN_ACADEMY_DEVELOPMENT_LEARNER_ID")
        if environment in {"development", "test"}:
            if development_learner_value is None:
                development_learner_id = None if database_url else "development-learner"
            else:
                development_learner_id = development_learner_value.strip() or None
        else:
            development_learner_id = None
        e2e_auth_secret = os.getenv("ASEAN_ACADEMY_E2E_AUTH_SECRET", "").strip() or None
        if e2e_auth_secret and environment != "test":
            raise RuntimeError("ASEAN_ACADEMY_E2E_AUTH_SECRET is allowed only in test")
        if e2e_auth_secret and len(e2e_auth_secret) < 32:
            raise RuntimeError("ASEAN_ACADEMY_E2E_AUTH_SECRET must contain at least 32 characters")
        try:
            learner_timezone = valid_timezone(
                os.getenv("ASEAN_ACADEMY_LEARNER_TIMEZONE", DEFAULT_LEARNER_TIMEZONE).strip()
            )
        except ValueError as exc:
            raise RuntimeError(
                "ASEAN_ACADEMY_LEARNER_TIMEZONE must be a valid IANA timezone"
            ) from exc
        settings = cls(
            environment=environment,
            learner_timezone=learner_timezone,
            cors_origins=_csv("ASEAN_ACADEMY_CORS_ORIGINS", "http://localhost:3000"),
            log_level=log_level,
            log_format=log_format,
            slow_request_ms=_positive_integer("ASEAN_ACADEMY_SLOW_REQUEST_MS", 1000),
            release_sha=release_sha,
            deployment_id=(
                value
                if (
                    value := (
                        os.getenv("RAILWAY_DEPLOYMENT_ID")
                        or os.getenv("RENDER_INSTANCE_ID")
                        or ""
                    ).strip()
                )
                else None
            ),
            repository_root=Path(
                os.getenv("ASEAN_ACADEMY_REPOSITORY_ROOT", DEFAULT_REPOSITORY_ROOT)
            )
            .expanduser()
            .resolve(),
            readiness_content_cache_seconds=_non_negative_integer(
                "ASEAN_ACADEMY_READINESS_CONTENT_CACHE_SECONDS", 300
            ),
            allow_draft_content=_boolean(
                "ASEAN_ACADEMY_ALLOW_DRAFT_CONTENT",
                environment in {"development", "test"},
            ),
            practice_database=(
                Path(value).expanduser().resolve()
                if (value := os.getenv("ASEAN_ACADEMY_PRACTICE_DATABASE"))
                else None
            ),
            development_learner_id=development_learner_id,
            database_url=database_url,
            supabase_url=(
                value.rstrip("/") if (value := os.getenv("SUPABASE_URL", "").strip()) else None
            ),
            supabase_anon_key=(
                value if (value := os.getenv("SUPABASE_ANON_KEY", "").strip()) else None
            ),
            supabase_jwt_audience=os.getenv("SUPABASE_JWT_AUDIENCE", "authenticated").strip(),
            e2e_auth_secret=e2e_auth_secret,
            essay_job_test_preview_enabled=_boolean(
                "ASEAN_ACADEMY_ESSAY_JOB_TEST_PREVIEW_ENABLED", False
            ),
            engagement_test_preview_enabled=_boolean(
                "ASEAN_ACADEMY_ENGAGEMENT_TEST_PREVIEW_ENABLED", False
            ),
            maths_mocks_enabled=_boolean("ASEAN_ACADEMY_MATHS_MOCKS_ENABLED", False),
            mixed_islands_enabled=_boolean("ASEAN_ACADEMY_MIXED_ISLANDS_ENABLED", False),
            gat_enabled=_boolean("ASEAN_ACADEMY_GAT_ENABLED", False),
            gat_test_preview_enabled=_boolean("ASEAN_ACADEMY_GAT_TEST_PREVIEW_ENABLED", False),
            rate_limits_enabled=_boolean("ASEAN_ACADEMY_RATE_LIMITS_ENABLED", True),
            waitlist_enabled=_boolean("ASEAN_ACADEMY_WAITLIST_ENABLED", False),
            turnstile_secret_key=(
                value if (value := os.getenv("ASEAN_ACADEMY_TURNSTILE_SECRET_KEY", "").strip()) else None
            ),
            turnstile_timeout_seconds=_positive_integer("ASEAN_ACADEMY_TURNSTILE_TIMEOUT_SECONDS", 5),
            turnstile_when_down=os.getenv("ASEAN_ACADEMY_TURNSTILE_WHEN_DOWN", "allow").strip().lower() or "allow",
            waitlist_early_capacity=_positive_integer("ASEAN_ACADEMY_WAITLIST_EARLY_CAPACITY", 30),
            league_enabled=_boolean("ASEAN_ACADEMY_LEAGUE_ENABLED", False),
            mentoring_enabled=_boolean("ASEAN_ACADEMY_MENTORING_ENABLED", False),
            paid_access_enabled=_boolean("ASEAN_ACADEMY_PAID_ACCESS_ENABLED", False),
            try_lesson_enabled=_boolean("ASEAN_ACADEMY_TRY_LESSON_ENABLED", False),
            try_lesson_levels=_csv("ASEAN_ACADEMY_TRY_LESSON_LEVELS", "sec3"),
            web_push_enabled=_boolean("ASEAN_ACADEMY_WEB_PUSH_ENABLED", False),
            vapid_public_key=_optional_text("ASEAN_ACADEMY_VAPID_PUBLIC_KEY"),
            vapid_private_key=_optional_text("ASEAN_ACADEMY_VAPID_PRIVATE_KEY"),
            vapid_subject=_optional_text("ASEAN_ACADEMY_VAPID_SUBJECT"),
            abuse_hash_secret=os.getenv(
                "ASEAN_ACADEMY_ABUSE_HASH_SECRET",
                "development-only-abuse-hash-secret",
            ).strip(),
            client_address_secret=_optional_text("ASEAN_ACADEMY_CLIENT_ADDRESS_SECRET"),
            payment_token_secret=_optional_text("ASEAN_ACADEMY_PAYMENT_TOKEN_SECRET"),
            api_docs_enabled=_boolean("ASEAN_ACADEMY_API_DOCS_ENABLED", environment == "development"),
            trust_proxy_headers=_boolean("ASEAN_ACADEMY_TRUST_PROXY_HEADERS", False),
            trusted_proxy_hops=_positive_integer("ASEAN_ACADEMY_TRUSTED_PROXY_HOPS", 1),
            payment_hold_requires_sign_in=_boolean("ASEAN_ACADEMY_PAYMENT_HOLD_REQUIRES_SIGN_IN", False),
            max_request_body_bytes=_positive_integer(
                "ASEAN_ACADEMY_MAX_REQUEST_BODY_BYTES", 65536
            ),
            tutor_enabled=_boolean("ASEAN_ACADEMY_TUTOR_ENABLED", False),
            tutor_audience=os.getenv("ASEAN_ACADEMY_TUTOR_AUDIENCE", "staff").strip().lower(),
            tutor_provider=os.getenv("ASEAN_ACADEMY_TUTOR_PROVIDER", "disabled")
            .strip()
            .lower(),
            tutor_daily_message_limit=_positive_integer(
                "ASEAN_ACADEMY_TUTOR_DAILY_MESSAGE_LIMIT", 50
            ),
            tutor_daily_token_limit=_positive_integer(
                "ASEAN_ACADEMY_TUTOR_DAILY_TOKEN_LIMIT", 400000
            ),
            tutor_monthly_cost_limit_micros_sgd=_positive_integer(
                "ASEAN_ACADEMY_TUTOR_MONTHLY_COST_LIMIT_MICROS_SGD", 10_000_000
            ),
            tutor_academy_monthly_cost_limit_micros_sgd=_positive_integer(
                "ASEAN_ACADEMY_TUTOR_ACADEMY_MONTHLY_COST_LIMIT_MICROS_SGD",
                600_000_000,
            ),
            tutor_max_input_tokens=_positive_integer(
                "ASEAN_ACADEMY_TUTOR_MAX_INPUT_TOKENS", 5000
            ),
            tutor_lesson_max_input_tokens=_positive_integer(
                "ASEAN_ACADEMY_TUTOR_LESSON_MAX_INPUT_TOKENS", 7000
            ),
            tutor_min_seconds_between_messages=_non_negative_integer(
                "ASEAN_ACADEMY_TUTOR_MIN_SECONDS_BETWEEN_MESSAGES", 5
            ),
            tutor_max_output_tokens=_positive_integer(
                "ASEAN_ACADEMY_TUTOR_MAX_OUTPUT_TOKENS", 1000
            ),
            tutor_max_turn_cost_micros_sgd=_positive_integer(
                "ASEAN_ACADEMY_TUTOR_MAX_TURN_COST_MICROS_SGD", 250_000
            ),
            tutor_model_policy_version=os.getenv(
                "ASEAN_ACADEMY_TUTOR_MODEL_POLICY_VERSION", "math-tutor-policy-v1"
            ).strip(),
            tutor_prompt_version=os.getenv(
                "ASEAN_ACADEMY_TUTOR_PROMPT_VERSION", "math-tutor-prompt-v6"
            ).strip(),
            tutor_gemini_api_key=(
                value if (value := os.getenv("GEMINI_API_KEY", "").strip()) else None
            ),
            tutor_gemini_model=os.getenv(
                "ASEAN_ACADEMY_TUTOR_GEMINI_MODEL", "gemini-3.8-flash"
            ).strip(),
            tutor_hybrid_routing_enabled=_boolean(
                "ASEAN_ACADEMY_TUTOR_HYBRID_ROUTING_ENABLED", False
            ),
            tutor_hybrid_routing_shadow_enabled=_boolean(
                "ASEAN_ACADEMY_TUTOR_HYBRID_ROUTING_SHADOW_ENABLED", False
            ),
            tutor_routing_cohort=os.getenv(
                "ASEAN_ACADEMY_TUTOR_ROUTING_COHORT", "off"
            )
            .strip()
            .lower(),
            tutor_economy_max_output_tokens=_positive_integer(
                "ASEAN_ACADEMY_TUTOR_ECONOMY_MAX_OUTPUT_TOKENS", 500
            ),
            tutor_premium_provider=os.getenv(
                "ASEAN_ACADEMY_TUTOR_PREMIUM_PROVIDER", "openai"
            )
            .strip()
            .lower(),
            tutor_routing_policy_version=os.getenv(
                "ASEAN_ACADEMY_TUTOR_ROUTING_POLICY_VERSION",
                "math-tutor-routing-v1",
            ).strip(),
            tutor_premium_threshold=_positive_integer(
                "ASEAN_ACADEMY_TUTOR_PREMIUM_THRESHOLD", 5
            ),
            tutor_max_premium_turns_per_session=_positive_integer(
                "ASEAN_ACADEMY_TUTOR_MAX_PREMIUM_TURNS_PER_SESSION", 3
            ),
            tutor_premium_max_output_tokens=_positive_integer(
                "ASEAN_ACADEMY_TUTOR_PREMIUM_MAX_OUTPUT_TOKENS", 700
            ),
            tutor_premium_model=_optional_text("ASEAN_ACADEMY_TUTOR_PREMIUM_MODEL"),
            tutor_premium_input_cost_per_million_micros_sgd=_optional_non_negative_integer(
                "ASEAN_ACADEMY_TUTOR_PREMIUM_INPUT_COST_PER_MILLION_MICROS_SGD"
            ),
            tutor_premium_output_cost_per_million_micros_sgd=_optional_non_negative_integer(
                "ASEAN_ACADEMY_TUTOR_PREMIUM_OUTPUT_COST_PER_MILLION_MICROS_SGD"
            ),
            tutor_openai_api_key=(
                value if (value := os.getenv("OPENAI_API_KEY", "").strip()) else None
            ),
            tutor_openai_model=os.getenv(
                "ASEAN_ACADEMY_TUTOR_OPENAI_MODEL", "gpt-4o-2024-11-20"
            ).strip(),
            tutor_provider_timeout_seconds=_positive_integer(
                "ASEAN_ACADEMY_TUTOR_PROVIDER_TIMEOUT_SECONDS", 20
            ),
            tutor_moderation=os.getenv("ASEAN_ACADEMY_TUTOR_MODERATION", "off").strip().lower() or "off",
            tutor_moderation_openai_api_key=(
                value if (value := os.getenv("ASEAN_ACADEMY_TUTOR_MODERATION_OPENAI_API_KEY", "").strip())
                else None
            ),
            tutor_moderation_model=os.getenv(
                "ASEAN_ACADEMY_TUTOR_MODERATION_MODEL", "omni-moderation-latest"
            ).strip(),
            tutor_moderation_timeout_seconds=_positive_integer(
                "ASEAN_ACADEMY_TUTOR_MODERATION_TIMEOUT_SECONDS", 5
            ),
            tutor_moderation_when_down=(
                os.getenv("ASEAN_ACADEMY_TUTOR_MODERATION_WHEN_DOWN", "block").strip().lower() or "block"
            ),
            tutor_provider_max_attempts=_positive_integer(
                "ASEAN_ACADEMY_TUTOR_PROVIDER_MAX_ATTEMPTS", 2
            ),
            tutor_gemini_input_cost_per_million_micros_sgd=_non_negative_integer(
                "ASEAN_ACADEMY_TUTOR_GEMINI_INPUT_COST_PER_MILLION_MICROS_SGD", 0
            ),
            tutor_gemini_output_cost_per_million_micros_sgd=_non_negative_integer(
                "ASEAN_ACADEMY_TUTOR_GEMINI_OUTPUT_COST_PER_MILLION_MICROS_SGD", 0
            ),
            tutor_openai_input_cost_per_million_micros_sgd=_non_negative_integer(
                "ASEAN_ACADEMY_TUTOR_OPENAI_INPUT_COST_PER_MILLION_MICROS_SGD", 0
            ),
            tutor_openai_output_cost_per_million_micros_sgd=_non_negative_integer(
                "ASEAN_ACADEMY_TUTOR_OPENAI_OUTPUT_COST_PER_MILLION_MICROS_SGD", 0
            ),
            english_essay_feedback_enabled=_boolean(
                "ASEAN_ACADEMY_ENGLISH_ESSAY_FEEDBACK_ENABLED", False
            ),
            english_essay_provider_name=os.getenv(
                "ASEAN_ACADEMY_ENGLISH_ESSAY_PROVIDER_NAME", "disabled"
            ).strip(),
            english_essay_model_name=os.getenv(
                "ASEAN_ACADEMY_ENGLISH_ESSAY_MODEL_NAME", "disabled"
            ).strip(),
            english_essay_provider_policy_version=os.getenv(
                "ASEAN_ACADEMY_ENGLISH_ESSAY_PROVIDER_POLICY_VERSION",
                "english-essay-feedback-policy-v1",
            ).strip(),
            english_essay_consent_policy_version=os.getenv(
                "ASEAN_ACADEMY_ENGLISH_ESSAY_CONSENT_POLICY_VERSION",
                "english-essay-consent-v1",
            ).strip(),
            english_essay_monthly_feedback_limit=_positive_integer(
                "ASEAN_ACADEMY_ENGLISH_ESSAY_MONTHLY_FEEDBACK_LIMIT", 15
            ),
            english_essay_monthly_cost_limit_micros_sgd=_positive_integer(
                "ASEAN_ACADEMY_ENGLISH_ESSAY_MONTHLY_COST_LIMIT_MICROS_SGD",
                4_000_000,
            ),
            english_essay_academy_monthly_cost_limit_micros_sgd=_positive_integer(
                "ASEAN_ACADEMY_ENGLISH_ESSAY_ACADEMY_MONTHLY_COST_LIMIT_MICROS_SGD",
                500_000_000,
            ),
            english_essay_max_feedback_cost_micros_sgd=_positive_integer(
                "ASEAN_ACADEMY_ENGLISH_ESSAY_MAX_FEEDBACK_COST_MICROS_SGD",
                1_000_000,
            ),
            english_essay_openai_api_key=(
                value if (value := os.getenv("OPENAI_API_KEY", "").strip()) else None
            ),
            english_essay_fallback_model_name=(
                value
                if (value := os.getenv("ASEAN_ACADEMY_ENGLISH_ESSAY_FALLBACK_MODEL_NAME", "").strip())
                else None
            ),
            english_essay_input_cost_per_million_micros_sgd=_non_negative_integer(
                "ASEAN_ACADEMY_ENGLISH_ESSAY_INPUT_COST_PER_MILLION_MICROS_SGD", 0
            ),
            english_essay_cached_input_cost_per_million_micros_sgd=_optional_non_negative_integer(
                "ASEAN_ACADEMY_ENGLISH_ESSAY_CACHED_INPUT_COST_PER_MILLION_MICROS_SGD"
            ),
            english_essay_output_cost_per_million_micros_sgd=_non_negative_integer(
                "ASEAN_ACADEMY_ENGLISH_ESSAY_OUTPUT_COST_PER_MILLION_MICROS_SGD", 0
            ),
            english_essay_fallback_input_cost_per_million_micros_sgd=_optional_non_negative_integer(
                "ASEAN_ACADEMY_ENGLISH_ESSAY_FALLBACK_INPUT_COST_PER_MILLION_MICROS_SGD"
            ),
            english_essay_fallback_output_cost_per_million_micros_sgd=_optional_non_negative_integer(
                "ASEAN_ACADEMY_ENGLISH_ESSAY_FALLBACK_OUTPUT_COST_PER_MILLION_MICROS_SGD"
            ),
            english_essay_max_output_tokens=_positive_integer(
                "ASEAN_ACADEMY_ENGLISH_ESSAY_MAX_OUTPUT_TOKENS", 3000
            ),
            english_essay_provider_timeout_seconds=_positive_integer(
                "ASEAN_ACADEMY_ENGLISH_ESSAY_PROVIDER_TIMEOUT_SECONDS", 45
            ),
            english_essay_worker_enabled=_boolean(
                "ASEAN_ACADEMY_ENGLISH_ESSAY_WORKER_ENABLED", False
            ),
            english_essay_worker_poll_seconds=_positive_integer(
                "ASEAN_ACADEMY_ENGLISH_ESSAY_WORKER_POLL_SECONDS", 30
            ),
            essay_redaction_mode=os.getenv("ASEAN_ACADEMY_ESSAY_REDACTION_MODE", "off")
            .strip()
            .lower()
            or "off",
            essay_presidio_url=_optional_text("ASEAN_ACADEMY_ESSAY_PRESIDIO_URL"),
            essay_languagetool_url=_optional_text("ASEAN_ACADEMY_ESSAY_LANGUAGETOOL_URL"),
            essay_languagetool_language=os.getenv(
                "ASEAN_ACADEMY_ESSAY_LANGUAGETOOL_LANGUAGE", "en-GB"
            ).strip()
            or "en-GB",
            email_enabled=_boolean("ASEAN_ACADEMY_EMAIL_ENABLED", False),
            smtp_host=_optional_text("SMTP_HOST"),
            smtp_port=_positive_integer("SMTP_PORT", 587),
            smtp_username=_optional_text("SMTP_USERNAME"),
            # Gmail shows app passwords in groups of four; spaces are never part of a password.
            smtp_password=(
                value.replace(" ", "")
                if (value := os.getenv("SMTP_PASSWORD", "").strip())
                else None
            ),
            email_from=_optional_text("ASEAN_ACADEMY_EMAIL_FROM"),
            email_reply_to=_optional_text("ASEAN_ACADEMY_EMAIL_REPLY_TO"),
            renewal_emails_enabled=_boolean("ASEAN_ACADEMY_RENEWAL_EMAILS_ENABLED", False),
            public_web_url=(
                value.rstrip("/") if (value := _optional_text("ASEAN_ACADEMY_PUBLIC_WEB_URL")) else None
            ),
            ai_spend_alert_emails=tuple(
                item.strip()
                for item in os.getenv("ASEAN_ACADEMY_AI_SPEND_ALERT_EMAILS", "").split(",")
                if item.strip()
            ),
            ai_spend_alert_percent=_positive_integer("ASEAN_ACADEMY_AI_SPEND_ALERT_PERCENT", 80),
        )
        if environment in {"preview", "production"}:
            if not settings.supabase_url:
                raise RuntimeError("SUPABASE_URL is required in preview and production")
            if not settings.database_url:
                raise RuntimeError(
                    "ASEAN_ACADEMY_DATABASE_URL is required in preview and production"
                )
        if environment == "production" and settings.allow_draft_content:
            raise RuntimeError("Draft course content cannot be enabled in production")
        if settings.rate_limits_enabled and len(settings.abuse_hash_secret) < 32:
            raise RuntimeError(
                "ASEAN_ACADEMY_ABUSE_HASH_SECRET must contain at least 32 characters"
            )
        if environment in {"preview", "production"} and (
            settings.abuse_hash_secret == "development-only-abuse-hash-secret"
        ):
            raise RuntimeError(
                "ASEAN_ACADEMY_ABUSE_HASH_SECRET must be set in preview and production"
            )
        for name, value in (
            ("ASEAN_ACADEMY_CLIENT_ADDRESS_SECRET", settings.client_address_secret),
            ("ASEAN_ACADEMY_PAYMENT_TOKEN_SECRET", settings.payment_token_secret),
        ):
            if value is not None and len(value) < 32:
                raise RuntimeError(f"{name} must contain at least 32 characters")
        if settings.database_url and settings.development_learner_id:
            try:
                UUID(settings.development_learner_id)
            except ValueError as exc:
                raise RuntimeError(
                    "ASEAN_ACADEMY_DEVELOPMENT_LEARNER_ID must be a UUID when PostgreSQL is enabled"
                ) from exc
        if settings.english_essay_feedback_enabled and (
            not settings.database_url
            or not settings.english_essay_provider_name
            or not settings.english_essay_model_name
            or settings.english_essay_provider_name == "disabled"
            or settings.english_essay_model_name == "disabled"
        ):
            raise RuntimeError(
                "Live English essay feedback requires PostgreSQL and an explicit provider/model identity"
            )
        if (
            settings.english_essay_feedback_enabled
            and settings.english_essay_provider_name == "openai"
            and not settings.english_essay_openai_api_key
        ):
            raise RuntimeError("OpenAI essay feedback requires OPENAI_API_KEY")
        if settings.essay_redaction_mode not in ("off", "standard", "strict"):
            raise RuntimeError("ASEAN_ACADEMY_ESSAY_REDACTION_MODE must be off, standard or strict")
        if settings.essay_presidio_url and settings.essay_redaction_mode == "off":
            raise RuntimeError(
                "ASEAN_ACADEMY_ESSAY_PRESIDIO_URL needs ASEAN_ACADEMY_ESSAY_REDACTION_MODE on"
            )
        for name, url in (
            ("ASEAN_ACADEMY_ESSAY_PRESIDIO_URL", settings.essay_presidio_url),
            ("ASEAN_ACADEMY_ESSAY_LANGUAGETOOL_URL", settings.essay_languagetool_url),
        ):
            if url and not re.fullmatch(r"https?://[^\s/]+(?:/[^\s]*)?", url):
                raise RuntimeError(f"{name} must be an http(s) URL")
            # Children's essays never go to the public LanguageTool or any third-party host.
            if url and re.search(r"(?i)^https?://(?:[^/]*\.)?languagetool\.(?:org|com)", url):
                raise RuntimeError(f"{name} must be a self-hosted server, not the public one")
        if not re.fullmatch(r"[a-z]{2}(?:-[A-Z]{2})?", settings.essay_languagetool_language):
            raise RuntimeError("ASEAN_ACADEMY_ESSAY_LANGUAGETOOL_LANGUAGE must look like en-GB")
        if settings.email_enabled and not (settings.smtp_host and settings.email_from):
            raise RuntimeError(
                "ASEAN_ACADEMY_EMAIL_ENABLED requires SMTP_HOST and ASEAN_ACADEMY_EMAIL_FROM"
            )
        if settings.email_enabled and bool(settings.smtp_username) != bool(settings.smtp_password):
            raise RuntimeError("SMTP_USERNAME and SMTP_PASSWORD must be set together")
        if settings.smtp_port > 65535:
            raise RuntimeError("SMTP_PORT must be a valid port")
        if settings.public_web_url and not re.fullmatch(r"https?://[^\s/]+", settings.public_web_url):
            raise RuntimeError("ASEAN_ACADEMY_PUBLIC_WEB_URL must be an origin such as https://example.com")
        if any("@" not in address for address in settings.ai_spend_alert_emails):
            raise RuntimeError("ASEAN_ACADEMY_AI_SPEND_ALERT_EMAILS must be comma-separated email addresses")
        if not 1 <= settings.ai_spend_alert_percent <= 99:
            raise RuntimeError("ASEAN_ACADEMY_AI_SPEND_ALERT_PERCENT must be between 1 and 99")
        if settings.english_essay_max_output_tokens > 32_000:
            raise RuntimeError("ASEAN_ACADEMY_ENGLISH_ESSAY_MAX_OUTPUT_TOKENS must be at most 32000")
        if settings.english_essay_provider_timeout_seconds > 300:
            raise RuntimeError(
                "ASEAN_ACADEMY_ENGLISH_ESSAY_PROVIDER_TIMEOUT_SECONDS must be at most 300"
            )
        if settings.tutor_provider not in {"disabled", "synthetic", "gemini", "openai"}:
            raise RuntimeError(
                "ASEAN_ACADEMY_TUTOR_PROVIDER must be disabled, synthetic, gemini, or openai"
            )
        if settings.tutor_moderation not in {"off", "openai"}:
            raise RuntimeError("ASEAN_ACADEMY_TUTOR_MODERATION must be off or openai")
        if settings.tutor_moderation == "openai" and not settings.tutor_moderation_openai_api_key:
            raise RuntimeError(
                "ASEAN_ACADEMY_TUTOR_MODERATION=openai needs ASEAN_ACADEMY_TUTOR_MODERATION_OPENAI_API_KEY"
            )
        if settings.tutor_moderation_when_down not in {"block", "allow"}:
            raise RuntimeError("ASEAN_ACADEMY_TUTOR_MODERATION_WHEN_DOWN must be block or allow")
        if settings.turnstile_when_down not in {"allow", "block"}:
            raise RuntimeError("ASEAN_ACADEMY_TURNSTILE_WHEN_DOWN must be allow or block")
        if settings.tutor_premium_provider not in {"gemini", "openai"}:
            raise RuntimeError(
                "ASEAN_ACADEMY_TUTOR_PREMIUM_PROVIDER must be gemini or openai"
            )
        if settings.tutor_provider == "synthetic" and environment != "test":
            raise RuntimeError(
                "ASEAN_ACADEMY_TUTOR_PROVIDER=synthetic is allowed only in test"
            )
        if settings.tutor_enabled and settings.tutor_provider == "disabled":
            raise RuntimeError(
                "ASEAN_ACADEMY_TUTOR_PROVIDER must name a live provider when the tutor is enabled"
            )
        if settings.tutor_provider == "gemini" and not settings.tutor_gemini_model:
            raise RuntimeError("ASEAN_ACADEMY_TUTOR_GEMINI_MODEL must not be empty")
        if settings.tutor_provider == "gemini" and not _GEMINI_MODEL_PATTERN.match(
            settings.tutor_gemini_model
        ):
            raise RuntimeError(
                "ASEAN_ACADEMY_TUTOR_GEMINI_MODEL must name a Gemini model when "
                f"ASEAN_ACADEMY_TUTOR_PROVIDER=gemini, not {settings.tutor_gemini_model!r}"
            )
        if settings.tutor_enabled and settings.tutor_provider == "gemini":
            if not settings.tutor_gemini_api_key:
                raise RuntimeError("GEMINI_API_KEY is required when the Gemini tutor is enabled")
            if (
                settings.tutor_gemini_input_cost_per_million_micros_sgd == 0
                or settings.tutor_gemini_output_cost_per_million_micros_sgd == 0
            ):
                raise RuntimeError(
                    "Gemini tutor shadow input and output prices must be configured when enabled"
                )
        if settings.tutor_provider == "openai" and not settings.tutor_openai_model:
            raise RuntimeError("ASEAN_ACADEMY_TUTOR_OPENAI_MODEL must not be empty")
        if settings.tutor_provider == "openai" and not _OPENAI_MODEL_PATTERN.match(
            settings.tutor_openai_model
        ):
            raise RuntimeError(
                "ASEAN_ACADEMY_TUTOR_OPENAI_MODEL must name an OpenAI model when "
                f"ASEAN_ACADEMY_TUTOR_PROVIDER=openai, not {settings.tutor_openai_model!r}"
            )
        if settings.tutor_enabled and settings.tutor_provider == "openai":
            if not settings.tutor_openai_api_key:
                raise RuntimeError("OPENAI_API_KEY is required when the OpenAI tutor is enabled")
            if (
                settings.tutor_openai_input_cost_per_million_micros_sgd == 0
                or settings.tutor_openai_output_cost_per_million_micros_sgd == 0
            ):
                raise RuntimeError(
                    "OpenAI tutor shadow input and output prices must be configured when enabled"
                )
        if (
            settings.tutor_hybrid_routing_enabled
            and settings.tutor_hybrid_routing_shadow_enabled
        ):
            raise RuntimeError(
                "Live and shadow hybrid tutor routing cannot both be enabled"
            )
        routing_policy_enabled = (
            settings.tutor_hybrid_routing_enabled
            or settings.tutor_hybrid_routing_shadow_enabled
        )
        if settings.tutor_audience not in {"staff", "everyone"}:
            raise RuntimeError("ASEAN_ACADEMY_TUTOR_AUDIENCE must be staff or everyone")
        if settings.tutor_routing_cohort not in {"off", "admins", "all"}:
            raise RuntimeError(
                "ASEAN_ACADEMY_TUTOR_ROUTING_COHORT must be off, admins, or all"
            )
        if settings.tutor_routing_cohort != "off" and not routing_policy_enabled:
            raise RuntimeError(
                "A tutor routing cohort requires shadow or live hybrid routing"
            )
        if routing_policy_enabled:
            if not settings.tutor_enabled:
                raise RuntimeError(
                    "Hybrid tutor routing requires ASEAN_ACADEMY_TUTOR_ENABLED=true"
                )
            same_provider = settings.tutor_premium_provider == settings.tutor_provider
            if same_provider and settings.tutor_premium_model in {None, _economy_model(settings)}:
                raise RuntimeError(
                    "Hybrid tutor routing requires a different premium provider or "
                    "ASEAN_ACADEMY_TUTOR_PREMIUM_MODEL naming a different model"
                )
            if (settings.tutor_premium_model is None) != (
                settings.tutor_premium_input_cost_per_million_micros_sgd is None
            ) or (settings.tutor_premium_model is None) != (
                settings.tutor_premium_output_cost_per_million_micros_sgd is None
            ):
                raise RuntimeError(
                    "ASEAN_ACADEMY_TUTOR_PREMIUM_MODEL needs its own input and output prices"
                )
            if settings.tutor_premium_model is not None and (
                not settings.tutor_premium_input_cost_per_million_micros_sgd
                or not settings.tutor_premium_output_cost_per_million_micros_sgd
            ):
                raise RuntimeError("Premium tutor model prices must be greater than zero")
            if (
                settings.tutor_premium_provider == "gemini"
                and settings.tutor_premium_model is not None
                and not _GEMINI_MODEL_PATTERN.match(settings.tutor_premium_model)
            ):
                raise RuntimeError(
                    "ASEAN_ACADEMY_TUTOR_PREMIUM_MODEL must name a Gemini model, not "
                    f"{settings.tutor_premium_model!r}"
                )
            if settings.tutor_premium_provider == "openai":
                if (
                    settings.tutor_hybrid_routing_enabled
                    and not settings.tutor_openai_api_key
                ):
                    raise RuntimeError(
                        "OPENAI_API_KEY is required when live hybrid tutor routing uses OpenAI"
                    )
                if settings.tutor_premium_model is None and (
                    settings.tutor_openai_input_cost_per_million_micros_sgd == 0
                    or settings.tutor_openai_output_cost_per_million_micros_sgd == 0
                ):
                    raise RuntimeError(
                        "OpenAI premium shadow input and output prices must be configured"
                    )
            if settings.tutor_premium_provider == "gemini":
                if (
                    settings.tutor_hybrid_routing_enabled
                    and not settings.tutor_gemini_api_key
                ):
                    raise RuntimeError(
                        "GEMINI_API_KEY is required when live hybrid tutor routing uses Gemini"
                    )
                if settings.tutor_premium_model is None and (
                    settings.tutor_gemini_input_cost_per_million_micros_sgd == 0
                    or settings.tutor_gemini_output_cost_per_million_micros_sgd == 0
                ):
                    raise RuntimeError(
                        "Gemini premium shadow input and output prices must be configured"
                    )
        if settings.tutor_premium_max_output_tokens > settings.tutor_max_output_tokens:
            raise RuntimeError(
                "The premium tutor output limit must not exceed the global tutor output limit"
            )
        if settings.tutor_economy_max_output_tokens > settings.tutor_max_output_tokens:
            raise RuntimeError(
                "The economy tutor output limit must not exceed the global tutor output limit"
            )
        if (
            not settings.tutor_model_policy_version
            or not settings.tutor_prompt_version
            or not settings.tutor_routing_policy_version
        ):
            raise RuntimeError("Tutor policy, prompt, and routing versions must not be empty")
        if (
            settings.english_essay_max_feedback_cost_micros_sgd
            > settings.english_essay_monthly_cost_limit_micros_sgd
        ):
            raise RuntimeError(
                "The essay-feedback request ceiling must not exceed the learner monthly ceiling"
            )
        if (
            settings.english_essay_monthly_cost_limit_micros_sgd
            > settings.english_essay_academy_monthly_cost_limit_micros_sgd
        ):
            raise RuntimeError(
                "The learner essay-feedback ceiling must not exceed the academy ceiling"
            )
        return settings


def _economy_model(settings: Settings) -> str | None:
    if settings.tutor_provider == "gemini":
        return settings.tutor_gemini_model
    if settings.tutor_provider == "openai":
        return settings.tutor_openai_model
    return None
