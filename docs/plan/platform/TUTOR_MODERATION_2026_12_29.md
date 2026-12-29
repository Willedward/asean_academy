# Tutor safety check (moderation), 29 Dec 2026

Status: built on a local branch, **off**. Not merged. Waiting for Alvaro's OK on the choices below.

## What it does
- Before any AI sees a learner's message, the existing word check runs (`tutor_safety.py`). If it finds nothing and
  moderation is on, the message goes to OpenAI's free moderation endpoint (`omni-moderation-latest`).
- If flagged: the tutor's AI is never called. The learner gets a fixed reply (self-harm: the same caring reply as the
  word check; `sexual/minors`: the "it is not your fault" reply; anything else: "let's keep our chat about this
  question"). Stored with model name `nextscholar-moderation-reply-v1`.
- After the AI replies, its visible text (blocks, suggested replies, next step) is checked. If flagged, it is hidden
  and replaced with a short "I've hidden it, ask again or open the hint" message (`safety_outcome = provider_fallback`,
  so no migration is needed).
- Separate from the tutor provider (`tutor_moderation.py`), so the tutor can move off Gemini without touching it.
- Only message text is sent: no names, emails or ids. OpenAI's data page lists `/v1/moderations` as not used for
  training, no abuse-monitoring retention, and ZDR-eligible (checked 29 Dec 2026).

## Settings (backend)
| Variable | Default | Meaning |
|---|---|---|
| `ASEAN_ACADEMY_TUTOR_MODERATION` | `off` | `off` or `openai` |
| `ASEAN_ACADEMY_TUTOR_MODERATION_OPENAI_API_KEY` | none | Its own key, so it does not depend on the tutor's key. Required when `openai` |
| `ASEAN_ACADEMY_TUTOR_MODERATION_WHEN_DOWN` | `block` | `block`: tutor waits (503, hints still work). `allow`: replies shown unchecked |
| `ASEAN_ACADEMY_TUTOR_MODERATION_TIMEOUT_SECONDS` | `5` | |
| `ASEAN_ACADEMY_TUTOR_MODERATION_MODEL` | `omni-moderation-latest` | |

## Before switching on
1. Run `scripts/tutor_moderation_bahasa_check.py` with the key (Bahasa + slang test; OpenAI publishes no Indonesian score).
2. Nobody is alerted when a child's message is flagged. That is a decision for the founders, not built here.
3. Tests: `tests/test_tutor_moderation.py`.
