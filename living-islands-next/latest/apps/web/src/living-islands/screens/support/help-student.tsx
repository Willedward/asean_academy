"use client";

/* "Talk to us" for students (23 Dec 2026), opened from Me. Target "help" ("help:answer" starts the form on a wrong
 * answer). English, the calm study look. The student writes to us in the app; WhatsApp is shown as the parent's way
 * in, since a founder should not be chatting one to one with a child on a private app. */
import type { ExtraProps } from "../../preview/extra/types";
import { S, StudyPage } from "../after-mock/study-page";
import { Faqs, Hours, NextSteps, NumberLine, ReportForm, lookOf } from "./help-parts";
import { STUDENT_FAQ, STUDENT_KINDS, type Pair, type ReportKind } from "./support-copy";

const t = (p: Pair) => p[0];

export function HelpStudent({ start, onClose, onAction }: { start?: ReportKind; onClose: () => void; onAction: ExtraProps["onAction"] }) {
  const c = lookOf("study");
  return (
    <div className="contents" data-ui="study" data-calm>
      <StudyPage label="Talk to us" onClose={onClose}>
        <header className="flex flex-col gap-2">
          <h1 className={S.h1}>Talk to us</h1>
          <p className={S.text}>Stuck, found a bug, or think an answer is wrong? Tell us here. A founder reads every message.</p>
        </header>
        <div className="grid grid-cols-1 items-start gap-5 @min-[900px]:grid-cols-[1fr_380px]">
          <ReportForm t={t} look="study" kinds={STUDENT_KINDS} start={start} intro={["For a bug, a wrong answer or mark, signing in, or an idea.", ""]} example={["For example: the Island 3 map page stays blank after I tap Start.", ""]} />
          <div className="flex flex-col gap-5">
            <section className={S.card} aria-labelledby="help-parent-wa">
              <h2 id="help-parent-wa" className={S.h2}>Your parent can WhatsApp us</h2>
              <p className={S.text}>For paying, signing in or anything about your account, ask your parent to message a founder.</p>
              <NumberLine t={t} look="study" />
            </section>
            <Hours t={t} look="study" />
          </div>
        </div>
        <Faqs items={STUDENT_FAQ} t={t} look="study" onGo={onAction} title="Common questions" />
        <NextSteps t={t} look="study" title="What happens after you write" />
        <p className={S.small}>What we keep about you, and the beta rules: <button type="button" className={`${c.link} min-h-0! text-[14px]!`} onClick={() => onAction("privacy-terms:privacy:en")}>Privacy and terms</button></p>
      </StudyPage>
    </div>
  );
}
