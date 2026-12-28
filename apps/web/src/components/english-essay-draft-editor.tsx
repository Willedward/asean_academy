"use client";

import {
  AlertTriangle,
  Check,
  CheckCircle2,
  CloudOff,
  Info,
  LockKeyhole,
  RefreshCw,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

import {
  Button,
  Callout,
  Card,
  Divider,
  Eyebrow,
  H1,
  H2,
  Muted,
  Tag,
} from "@/beta-kit/components/ui";
import { PAGE_TITLE } from "@/living-islands/components/calm/calm";
import { EnglishEssayFeedbackReport } from "@/components/english-essay-feedback-report";
import { useEssayLearnerView } from "@/components/essay-learner-view";
import { EnglishEssaySelfReview } from "@/components/english-essay-self-review";
import {
  createEnglishEssaySubmission,
  EnglishEssayDraftApiError,
  getEnglishEssayDraft,
  getLatestEnglishEssaySubmission,
  type EnglishEssayDraftResponse,
  type EnglishEssayPreSubmitResponse,
  type EnglishEssaySubmissionResponse,
  preSubmitEnglishEssayDraft,
  updateEnglishEssayDraft,
} from "@/lib/api/english";

/** The learner view's page title: Fraunces, as on the lesson and island pages. */
const ESSAY_TITLE = `${PAGE_TITLE} text-[30px] lg:text-[38px] [font-family:var(--font-display,Fraunces),Georgia,serif]! [font-weight:560]!`;

type SaveState = "saved" | "local" | "saving" | "offline" | "conflict";

type LocalBackup = {
  text: string;
  baseEditRevision: number;
  savedAt: string;
};

function backupKey(draftId: string): string {
  return `nextscholar:english-essay-draft:${draftId}`;
}

/** The server's pre-submit checks are written for staff ("will be snapshotted", "immutable snapshot"). Learners get
 *  the same facts in plain words; a check this list doesn't know keeps the server's own message. */
export function learnerCheckText(
  check: EnglishEssayPreSubmitResponse["checks"][number],
  review: Pick<EnglishEssayPreSubmitResponse, "word_count" | "paragraph_count">,
  minutes: number,
): string {
  const ok = check.status === "pass" || check.status === "info";
  const words = `${review.word_count} ${review.word_count === 1 ? "word" : "words"}`;
  switch (check.check_key) {
    case "revision_snapshot":
      return "We keep a copy of this version. You can keep writing afterwards.";
    case "content_present":
      return ok ? "Your essay has words in it." : "Write some words first, and wait for them to save.";
    case "content_encoding":
      return ok ? "No hidden characters." : "Your essay has hidden characters we can't keep. Retype the part you pasted, then check again.";
    case "word_count_integrity":
      return ok ? `We counted ${words}.` : "The word count didn't match. Wait for your essay to save, then check again.";
    case "response_length":
      return ok ? `This version has ${words}.` : "This is quite short. You can still hand it in.";
    case "paragraph_structure":
      return ok
        ? `It has ${review.paragraph_count} paragraphs.`
        : "We found only one paragraph. Check how your essay is split up before you hand it in.";
    case "timing_context":
      return `${minutes} minutes is a guide for practice. We don't time your writing.`;
    default:
      return check.message;
  }
}

export function countEssayWords(text: string): number {
  return text.match(/[A-Za-z0-9]+(?:[’'-][A-Za-z0-9]+)*/g)?.length ?? 0;
}

function savedLabel(value: string): string {
  return new Intl.DateTimeFormat("en-SG", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Singapore",
  }).format(new Date(value));
}

export function EnglishEssayDraftEditor({
  initialDraft,
  showSimulation = false,
}: {
  showSimulation?: boolean;
  initialDraft: EnglishEssayDraftResponse;
}) {
  const [body, setBody] = useState(initialDraft.body);
  const [lastServerBody, setLastServerBody] = useState(initialDraft.body);
  const [editRevision, setEditRevision] = useState(initialDraft.edit_revision);
  const [updatedAt, setUpdatedAt] = useState(initialDraft.updated_at);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [hydrated, setHydrated] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);
  const [preSubmit, setPreSubmit] =
    useState<EnglishEssayPreSubmitResponse | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [submission, setSubmission] =
    useState<EnglishEssaySubmissionResponse | null>(null);
  const [submissionBusy, setSubmissionBusy] = useState(false);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const bodyRef = useRef(body);
  const savingRef = useRef(false);

  useEffect(() => {
    let active = true;
    void getLatestEnglishEssaySubmission(initialDraft.draft_id).then(
      (latest) => {
        if (active && latest.submission) setSubmission(latest.submission);
      },
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, [initialDraft.draft_id]);

  useEffect(() => {
    bodyRef.current = body;
  }, [body]);

  const localWordCount = countEssayWords(body);
  const guidance = initialDraft.prompt.word_count_guidance;
  const progress = guidance
    ? Math.min(100, Math.round((localWordCount / guidance) * 100))
    : 0;

  useEffect(() => {
    const encoded = window.localStorage.getItem(
      backupKey(initialDraft.draft_id),
    );
    if (encoded) {
      try {
        const backup = JSON.parse(encoded) as LocalBackup;
        if (backup.text !== initialDraft.body) {
          queueMicrotask(() => {
            setBody(backup.text);
            setSaveState(
              backup.baseEditRevision === initialDraft.edit_revision
                ? "local"
                : "conflict",
            );
          });
        }
      } catch {
        window.localStorage.removeItem(backupKey(initialDraft.draft_id));
      }
    }
    queueMicrotask(() => setHydrated(true));
  }, [initialDraft.body, initialDraft.draft_id, initialDraft.edit_revision]);

  useEffect(() => {
    if (!hydrated || body === lastServerBody) return;
    const backup: LocalBackup = {
      text: body,
      baseEditRevision: editRevision,
      savedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(
      backupKey(initialDraft.draft_id),
      JSON.stringify(backup),
    );
  }, [body, editRevision, hydrated, initialDraft.draft_id, lastServerBody]);

  useEffect(() => {
    if (
      !hydrated ||
      body === lastServerBody ||
      saveState === "conflict" ||
      saveState === "offline" ||
      saveState === "saving" ||
      savingRef.current
    )
      return;
    const textToSave = body;
    const revisionToSave = editRevision;
    const timer = window.setTimeout(() => {
      savingRef.current = true;
      setSaveState("saving");
      void updateEnglishEssayDraft(
        initialDraft.draft_id,
        textToSave,
        revisionToSave,
      ).then(
        (saved) => {
          setEditRevision(saved.edit_revision);
          setUpdatedAt(saved.updated_at);
          setLastServerBody(saved.body);
          if (bodyRef.current === saved.body) {
            window.localStorage.removeItem(backupKey(initialDraft.draft_id));
            setSaveState("saved");
          } else {
            setSaveState("local");
          }
          savingRef.current = false;
        },
        (caught: unknown) => {
          savingRef.current = false;
          setSaveState(
            caught instanceof EnglishEssayDraftApiError && caught.status === 409
              ? "conflict"
              : "offline",
          );
        },
      );
    }, 800);
    return () => window.clearTimeout(timer);
  }, [
    body,
    editRevision,
    hydrated,
    initialDraft.draft_id,
    lastServerBody,
    retryNonce,
    saveState,
  ]);

  /* After a dropped connection, save again by itself when the browser is back online (and every 20 seconds while
     the save keeps failing), so Hand in does not stay locked until the learner finds the retry button. */
  useEffect(() => {
    if (saveState !== "offline") return;
    const retry = () => {
      setSaveState("local");
      setRetryNonce((value) => value + 1);
    };
    window.addEventListener("online", retry);
    const timer = window.setInterval(retry, 20_000);
    return () => {
      window.removeEventListener("online", retry);
      window.clearInterval(timer);
    };
  }, [saveState]);

  /** Two tabs: keep this tab's text over the newer saved copy (the other tab's words are replaced). */
  async function keepThisCopy() {
    try {
      const latest = await getEnglishEssayDraft(initialDraft.draft_id);
      setLastServerBody(latest.body);
      setEditRevision(latest.edit_revision);
      setUpdatedAt(latest.updated_at);
      setPreSubmit(null);
      setConfirmed(false);
      setSubmissionError(null);
      /* the autosave sends this text on top of the latest revision */
      setSaveState(latest.body === bodyRef.current ? "saved" : "local");
      if (latest.body === bodyRef.current)
        window.localStorage.removeItem(backupKey(initialDraft.draft_id));
    } catch {
      setSaveState("offline");
    }
  }

  async function loadServerCopy() {
    try {
      const latest = await getEnglishEssayDraft(initialDraft.draft_id);
      setBody(latest.body);
      setLastServerBody(latest.body);
      setEditRevision(latest.edit_revision);
      setUpdatedAt(latest.updated_at);
      window.localStorage.removeItem(backupKey(initialDraft.draft_id));
      setSaveState("saved");
      setPreSubmit(null);
      setConfirmed(false);
      setSubmissionError(null);
    } catch {
      setSaveState("offline");
    }
  }

  async function reviewForSubmission() {
    setSubmissionBusy(true);
    setSubmissionError(null);
    setConfirmed(false);
    try {
      const reviewed = await preSubmitEnglishEssayDraft(
        initialDraft.draft_id,
        editRevision,
      );
      setPreSubmit(reviewed);
    } catch (caught) {
      setPreSubmit(null);
      setSubmissionError(
        caught instanceof EnglishEssayDraftApiError && caught.status === 409
          ? "The saved draft changed before review. Load the latest saved copy and try again."
          : "The pre-submission checks could not be completed. Try again.",
      );
    } finally {
      setSubmissionBusy(false);
    }
  }

  async function submitSnapshot() {
    if (!preSubmit?.can_submit || !confirmed) return;
    setSubmissionBusy(true);
    setSubmissionError(null);
    try {
      const created = await createEnglishEssaySubmission(
        initialDraft.draft_id,
        preSubmit.edit_revision,
      );
      setSubmission(created);
      setPreSubmit(null);
      setConfirmed(false);
    } catch (caught) {
      setSubmissionError(
        caught instanceof EnglishEssayDraftApiError && caught.status === 409
          ? "This saved revision changed or was already submitted. Save a new revision before submitting again."
          : "The permanent snapshot could not be created. Your saved draft is unchanged; try again.",
      );
    } finally {
      setSubmissionBusy(false);
    }
  }

  const status = {
    saved: { icon: Check, text: "Saved remotely", tone: "text-ns-muted" },
    local: {
      icon: Check,
      text: "Backed up on this device",
      tone: "text-ns-muted",
    },
    saving: { icon: RefreshCw, text: "Saving…", tone: "text-ns-muted" },
    offline: {
      icon: CloudOff,
      text: "Saved on this device; remote save failed",
      tone: "text-amber-800",
    },
    conflict: {
      icon: AlertTriangle,
      text: "Another tab saved a newer version",
      tone: "text-red-700",
    },
  }[saveState];
  const StatusIcon = status.icon;
  const learner = useEssayLearnerView();
  const LEARNER_STATUS: Partial<Record<SaveState, string>> = {
    saved: "Saved",
    local: "Saved on this device",
    offline: "Saved on this device. We'll save it online when you're back.",
    conflict: "You changed this essay in another tab too",
  };
  const statusText = learner ? (LEARNER_STATUS[saveState] ?? status.text) : status.text;

  return (
    <div className="flex flex-col gap-5">
      {initialDraft.prompt.development_preview ? (
        <Callout tone="amber" icon={AlertTriangle}>
          <strong>Development preview</strong>
          <span>
            This prompt still requires English and editorial approval.
          </span>
        </Callout>
      ) : null}
      {saveState === "conflict" ? (
        <Callout role="status" tone="amber" icon={AlertTriangle}>
          <strong>{learner ? "Nothing has been lost yet." : "Your text has not been overwritten."}</strong>
          <span>
            {learner
              ? "This essay was saved from another tab or device. Keep the words in this tab, or open the other saved version. The one you don't pick is replaced."
              : "A newer remote revision exists. Keep this tab's text (it replaces the newer revision), or load the latest saved copy (it replaces this tab's text)."}
          </span>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void keepThisCopy()}>
              {learner ? "Keep this tab's words" : "Keep this tab's text"}
            </Button>
            <Button onClick={() => void loadServerCopy()}>
              {learner ? "Open the other version" : "Load latest saved copy"}
            </Button>
          </div>
        </Callout>
      ) : null}
      <section className="flex flex-col gap-2">
        <Eyebrow muted={learner}>{learner ? "Essay · your draft" : "EXTENDED WRITING · WORKING DRAFT"}</Eyebrow>
        {/* learner view: the calm look's Fraunces page title, like the other Living Islands pages */}
        <H1 className={learner ? ESSAY_TITLE : undefined}>{initialDraft.prompt.title}</H1>
        <div className="flex flex-wrap gap-2">
          <Tag>{initialDraft.prompt.time_limit_minutes} minutes</Tag>
          {guidance ? <Tag>About {guidance} words</Tag> : null}
          {learner ? null : (
            <>
              <Tag>Submission available</Tag>
              <Tag tone="amber">AI marking unavailable</Tag>
            </>
          )}
        </div>
      </section>
      <div className="grid items-start gap-5 lg:grid-cols-[360px_minmax(0,1fr)]">
        <Card className="gap-4">
          <H2>Your task</H2>
          <p className="m-0 text-base leading-7 text-ns-ink">
            {initialDraft.prompt.prompt_text}
          </p>
          <Divider />
          <ul className="m-0 flex flex-col gap-2 pl-5 text-sm leading-6 text-ns-muted">
            {initialDraft.prompt.instructions.map((instruction) => (
              <li key={instruction}>{instruction}</li>
            ))}
          </ul>
          <Divider />
          <Muted className="text-sm">
            {learner
              ? "The time and word count are a guide to help you practise, not an official rule."
              : "The 30-minute timing and word count are preparation guidance based on currently reported test information, not an official scoring rule."}
          </Muted>
        </Card>
        <Card className="gap-3">
          <label htmlFor="essay-draft" className="font-semibold text-ns-ink">
            Your essay
          </label>
          <textarea
            id="essay-draft"
            value={body}
            onChange={(event) => {
              setBody(event.target.value);
              if (saveState !== "conflict") setSaveState("local");
              setPreSubmit(null);
              setConfirmed(false);
              setSubmissionError(null);
            }}
            maxLength={20000}
            spellCheck
            aria-describedby="essay-draft-status essay-draft-count"
            className="h-[520px] w-full resize-y rounded-xl border-[1.5px] border-ns-line-strong bg-ns-raised p-4 text-[17px] leading-7 text-ns-ink focus:border-ns-brand focus:outline-none focus:ring-2 focus:ring-ns-brand/20"
          />
          <div className="flex flex-wrap items-center gap-3">
            <span
              id="essay-draft-count"
              className="text-sm font-semibold tabular-nums"
            >
              {localWordCount} words
            </span>
            {guidance ? (
              <Muted className="text-sm">Guidance: about {guidance}</Muted>
            ) : null}
            <span
              id="essay-draft-status"
              role="status"
              className={`ml-auto inline-flex items-center gap-1.5 text-sm font-semibold ${status.tone}`}
            >
              <StatusIcon size={15} aria-hidden /> {statusText}
            </span>
          </div>
          {guidance ? (
            <div
              role="progressbar"
              aria-label={`Words toward ${guidance}`}
              aria-valuenow={progress}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-1.5 overflow-hidden rounded-full bg-ns-line"
            >
              <div
                className="h-full rounded-full bg-ns-amber"
                style={{ width: `${progress}%` }}
              />
            </div>
          ) : null}
          {saveState === "offline" ? (
            <Button
              onClick={() => {
                setSaveState("local");
                setRetryNonce((value) => value + 1);
              }}
            >
              {learner ? "Try saving again" : "Retry remote save"}
            </Button>
          ) : null}
          <Muted className="text-xs">
            {learner
              ? `Last saved ${savedLabel(updatedAt)}`
              : `Remote edit revision ${editRevision} · Last remote save ${savedLabel(updatedAt)}`}
          </Muted>
        </Card>
      </div>
      <section aria-label="Essay submission">
        <Card className="gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <Eyebrow>{learner ? "HAND IN" : "SUBMIT A PERMANENT SNAPSHOT"}</Eyebrow>
              <H2>{learner ? "Check your essay, then hand it in" : "Review your saved revision before submitting"}</H2>
              <Muted>
                {learner
                  ? "We keep this exact version and you review it yourself. It doesn't get a mark. You can keep writing and hand in a newer version later."
                  : "Submission preserves the exact essay, prompt and instructional rubric revisions. It does not request AI feedback or create an official score."}
              </Muted>
            </div>
            <LockKeyhole className="text-ns-brand" aria-hidden />
          </div>
          <Button
            variant="primary"
            onClick={() => void reviewForSubmission()}
            disabled={
              submissionBusy || saveState !== "saved" || body !== lastServerBody
            }
          >
            {submissionBusy && !preSubmit
              ? learner
                ? "Checking…"
                : "Checking saved revision…"
              : learner
                ? "Check before handing in"
                : "Review before submitting"}
          </Button>
          {saveState !== "saved" || body !== lastServerBody ? (
            <Muted className="text-sm">
              {learner
                ? "Wait a moment for your latest changes to save."
                : "Wait for the latest changes to be saved remotely before reviewing."}
            </Muted>
          ) : null}
          {submissionError ? (
            <Callout role="status" tone="amber" icon={AlertTriangle}>
              <strong>{learner ? "Your essay was not handed in." : "Submission was not completed."}</strong>
              <span>{submissionError}</span>
            </Callout>
          ) : null}
          {preSubmit ? (
            <div
              className="flex flex-col gap-4"
              role="region"
              aria-label="Pre-submission checks"
            >
              <Divider />
              <div className="flex flex-wrap gap-2">
                <Tag>{preSubmit.word_count} words</Tag>
                <Tag>{preSubmit.paragraph_count} paragraphs</Tag>
                {learner ? null : (
                  <>
                    <Tag>Draft revision {preSubmit.edit_revision}</Tag>
                    <Tag>
                      Prompt r{preSubmit.prompt_revision} · Rubric r
                      {preSubmit.rubric_revision}
                    </Tag>
                  </>
                )}
              </div>
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {preSubmit.checks
                  /* which prompt and rubric revision is kept matters to staff, not to the learner */
                  .filter((check) => !learner || !/rubric revision/i.test(check.message))
                  .map((check) => {
                  const CheckIcon =
                    check.status === "pass"
                      ? CheckCircle2
                      : check.status === "info"
                        ? Info
                        : AlertTriangle;
                  const tone =
                    check.status === "block"
                      ? "border-red-200 bg-red-50 text-red-800"
                      : check.status === "warning"
                        ? "border-amber-200 bg-amber-50 text-amber-900"
                        : "border-ns-line bg-ns-raised text-ns-ink";
                  return (
                    <li
                      key={check.check_key}
                      className={`flex items-start gap-2 rounded-xl border p-3 text-sm leading-6 ${tone}`}
                    >
                      <CheckIcon
                        size={18}
                        className="mt-0.5 shrink-0"
                        aria-hidden
                      />
                      <span>{learner ? learnerCheckText(check, preSubmit, initialDraft.prompt.time_limit_minutes) : check.message}</span>
                    </li>
                  );
                })}
              </ul>
              {preSubmit.can_submit ? (
                <>
                  <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-ns-line-strong bg-ns-surface p-4 text-sm leading-6 text-ns-ink">
                    <input
                      type="checkbox"
                      checked={confirmed}
                      onChange={(event) => setConfirmed(event.target.checked)}
                      className="mt-1 size-4 accent-ns-brand"
                    />
                    <span>
                      {learner
                        ? "I'm ready to hand in this version. I can't change it afterwards, but I can keep writing and hand in a newer one."
                        : `I understand that this creates a permanent snapshot of saved draft revision ${preSubmit.edit_revision}. I can keep editing afterward and submit a later revision separately.`}
                    </span>
                  </label>
                  <Button
                    variant="primary"
                    onClick={() => void submitSnapshot()}
                    disabled={!confirmed || submissionBusy}
                  >
                    {submissionBusy
                      ? learner
                        ? "Handing in…"
                        : "Submitting snapshot…"
                      : learner
                        ? "Hand in"
                        : "Submit saved revision"}
                  </Button>
                </>
              ) : (
                <Muted>
                  {learner
                    ? "Fix the points marked above, then check again."
                    : "Resolve the blocking checks, save the draft, then run the review again."}
                </Muted>
              )}
            </div>
          ) : null}
          {submission ? (
            <>
              <Callout role="status" tone="success" icon={CheckCircle2}>
                <strong>
                  {learner
                    ? `Version ${submission.submission_revision} is handed in and saved.`
                    : `Submission revision ${submission.submission_revision} is saved permanently.`}
                </strong>
                <span>
                  {learner
                    ? null
                    : `Draft revision ${submission.draft_edit_revision} · `}
                  {submission.word_count} words · Submitted{" "}
                  {savedLabel(submission.submitted_at)}
                </span>
                <span>
                  {learner
                    ? "It has no mark. Review it yourself below, or keep writing and hand in a newer version."
                    : "No AI feedback or official score was generated. You may continue editing this draft and submit a later revision."}
                </span>
              </Callout>
              <Divider />
              <div className="flex flex-col gap-1">
                <Eyebrow>{learner ? "REVIEW YOUR OWN ESSAY" : "LEARNER SELF-REVIEW"}</Eyebrow>
                <H2>
                  {learner
                    ? "How well does it do each job?"
                    : `Review submission ${submission.submission_revision} against its pinned rubric`}
                </H2>
                <Muted>
                  {learner
                    ? "Your choices and notes are for you. They are not marks and they don't change your essay."
                    : "Your choices and notes are reflective evidence, not marks. They do not change the submitted essay."}
                </Muted>
              </div>
              <EnglishEssaySelfReview
                key={submission.submission_id}
                showSimulation={showSimulation}
                submission={submission}
              />
            </>
          ) : null}
        </Card>
      </section>
      {submission ? (
        <EnglishEssayFeedbackReport
          key={`feedback-${submission.submission_id}`}
          draftId={initialDraft.draft_id}
          currentSubmissionId={submission.submission_id}
        />
      ) : null}
    </div>
  );
}
