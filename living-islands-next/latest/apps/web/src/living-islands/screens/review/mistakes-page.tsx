"use client";

/* "Why I miss questions" (target "mistakes", "mistakes:empty" for a new student): the reasons tapped after a miss, week by
 * week, and one plain thing to do for each. Rules: mistake-rules.ts. */
import type { ExtraProps } from "../../preview/extra/types";
import { S, StudyPage } from "../after-mock/study-page";
import { cx, kb, useCompact } from "../learn-ui";
import { ENOUGH, REASON, REASONS, changeLine, countReasons, mainReason, total, weekCounts, type Reason } from "./mistake-rules";
import { mistakeStore, useMistakes } from "./mistake-store";

/* each reason keeps its colour, and the count is always written too */
const FILL: Record<Reason, string> = { unknown: "bg-[#0f3d40] text-white", careless: "bg-[#f2c46b] text-[#0f3d40]", time: "bg-[#8fc3c4] text-[#0f3d40]", guess: "bg-[#e9b3a2] text-[#0f3d40]" };
const whenLine = (ago: number) => (ago <= 0 ? "Today" : ago === 1 ? "Yesterday" : `${ago} days ago`);

export function MistakesPage({ arg, onClose, onAction }: Pick<ExtraProps, "arg" | "onClose" | "onAction">) {
  const s = useMistakes(), compact = useCompact(), today = mistakeStore.today();
  const all = [...(arg === "empty" ? [] : s.sample), ...s.mine], weeks = weekCounts(all, today), inWeeks = all.filter((x) => x.day >= weeks[0]!.from);
  const c = countReasons(inWeeks), n = total(c), main = mainReason(c), change = changeLine(weeks);
  const order = [...REASONS].sort((a, b) => c[b] - c[a]), most = Math.max(1, ...weeks.map((w) => total(w.counts)));
  const latest = [...inWeeks].map((x, i) => ({ x, i })).sort((a, b) => b.x.day - a.x.day || b.i - a.i).slice(0, 6).map((v) => v.x);
  return (
    <StudyPage label="Why I miss questions" onClose={onClose}>
      <header className="flex flex-col gap-2">
        <h1 className={S.h1}>{main ? REASON[main].most : n >= ENOUGH ? "Your misses have mixed reasons" : "Why do you miss questions?"}</h1>
        <p className={S.text}>{main ? `You said so for ${c[main]} of your ${n} misses in the last 4 weeks.` : n >= ENOUGH ? "No single reason stands out. Start with the one at the top of the list." : "After a question you got wrong, tap the reason. One tap is enough. Once you have 5, this page shows what to work on."}</p>
      </header>

      {n === 0 ? (
        <section className={S.card} aria-label="Start">
          <h2 className={S.h2}>Nothing here yet</h2>
          <p className={S.text}>You can tap a reason in Review, and in a mock when you look at your answers.</p>
          <button type="button" className={kb("", true, "self-start")} onClick={() => onAction("review")}>Start review</button>
        </section>
      ) : <>
        <div className={compact ? "flex flex-col gap-4" : "grid grid-cols-[1fr_420px] items-start gap-5"}>
          <section className={S.card} aria-label="What to do about each one">
            <h2 className={S.h2}>What to do about each one</h2>
            <ul className="m-0 flex list-none flex-col p-0">
              {order.filter((r) => c[r] > 0).map((r) => (
                <li key={r} className={cx(S.row, "flex items-start gap-4")}>
                  <span className={cx("flex h-10 min-w-10 flex-none items-center justify-center rounded-[10px] px-2 text-[18px] font-extrabold tabular-nums", FILL[r])}><span className="sr-only">{c[r]} of {n}: </span><span aria-hidden>{c[r]}</span></span>
                  <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
                    <b className="text-[17px] font-bold leading-[1.3]">{REASON[r].name}</b>
                    <p className={S.small}>{REASON[r].advice}</p>
                    <button type="button" className="min-h-11 cursor-pointer text-[14px] font-bold text-[#176f77] underline underline-offset-3 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]" onClick={() => onAction(REASON[r].go[1])}>{REASON[r].go[0]}</button>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <div className={compact ? "contents" : "flex flex-col gap-5"}>
            <section className={S.card} aria-label="The last 4 weeks">
              <h2 className={S.h2}>The last 4 weeks</h2>
              <ol className="m-0 flex list-none flex-col gap-3 p-0">
                {weeks.map((w) => {
                  const t = total(w.counts);
                  return (
                    <li key={w.from} className="flex flex-col gap-1">
                      <span className="flex justify-between text-[14px]"><span>{w.label}</span><span className="font-medium text-[#4e6667]">{t} missed</span></span>
                      <span className="flex h-8 gap-[2px] overflow-hidden rounded-[8px] bg-[#f3f1ea]" role="img" aria-label={REASONS.filter((r) => w.counts[r]).map((r) => `${REASON[r].name} ${w.counts[r]}`).join(", ") || "None"}>
                        {REASONS.filter((r) => w.counts[r]).map((r) => <span key={r} className={cx("flex items-center justify-center text-[14px] font-bold", FILL[r])} style={{ width: `${(w.counts[r] / most) * 100}%` }}>{w.counts[r]}</span>)}
                      </span>
                    </li>
                  );
                })}
              </ol>
              <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0" aria-hidden>
                {REASONS.map((r) => <li key={r} className="flex items-center gap-1.5 text-[13px] font-medium text-[#4e6667]"><i className={cx("size-3 rounded-[4px]", FILL[r])} />{REASON[r].name}</li>)}
              </ul>
              {change && <p className={S.text}>{change}</p>}
            </section>
            <section className={S.card} aria-label="Your latest">
              <h2 className={S.h2}>Your latest</h2>
              <ul className="m-0 flex list-none flex-col p-0">
                {latest.map((x) => (
                  <li key={`${x.where}${x.key}`} className={cx(S.row, "flex flex-col gap-0.5")}>
                    <b className="text-[15px] font-bold leading-[1.35]">{x.title}</b>
                    <span className={S.small}>{REASON[x.reason].tap} · {x.topic} · {whenLine(today - x.day)}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
        {arg !== "empty" && <p className={S.small}>Demo: the {s.sample.length} older ones are made up. The ones you tap now are added to them.</p>}
      </>}
    </StudyPage>
  );
}
