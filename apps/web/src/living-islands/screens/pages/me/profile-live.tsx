/* Me > Profile for a real learner: the hornbill and its name, what the server knows about their progress, and the next
 * step. Levels, XP, ranks and outfits have nothing behind them yet, so they are left out, not shown as zeros. */
import type { LiveData } from "../../../api/live-data";
import { HornbillPortrait } from "../../../components/hornbills";
import { useCompact } from "../../../components/compact";
import { useHornbillName } from "../../../student-store";
import type { MapProgress, Player, Subject } from "../../../types";
import type { Stage } from "../../../art/hornbill-art";
import { enCounts, mathsCounts } from "./data";
import { ProgRing } from "./icons";
import { NEXT_BTN, nextTarget } from "./progress-tab";
import { PHEAD, h2, kb, small, useCard } from "./ui";

const COLOUR = { maths: "#2fb5a5", english: "#e07a5f" } as const;

export function ProfileLive({ live, player, progress, stage, act, onProgress, onMap }: {
  live: LiveData;
  player: Player;
  progress: MapProgress;
  stage: Stage;
  act: (target: string) => void;
  onProgress: () => void;
  onMap: (subject?: Subject) => void;
}) {
  const card = useCard(), cc = useCompact(), name = useHornbillName();
  const mc = mathsCounts(live.maths), ec = enCounts(progress), next = live.maths.next;
  const row = (label: string, colour: string, done: number, of: number, line: string, button: string, go: () => void) => (
    <div className="flex min-w-0 items-center gap-3 rounded-[16px] border border-[#e4e1d8] bg-white p-3">
      <ProgRing pct={of ? done / of : 0} col={colour} className="size-14 flex-none" />
      <span className="flex min-w-0 flex-1 flex-col">
        <b className="text-[16px] text-ns-ink">{label}: {done} of {of} lessons</b>
        <span className={small("text-[14px]")}>{line}</span>
      </span>
      <button className={kb("g", "sm", cc ? "min-h-11" : "")} type="button" onClick={go}>{button}</button>
    </div>
  );
  return (
    <>
      <div className={card("left-10 top-[156px] h-[330px] w-[470px] justify-center", { dir: cc ? "flex-row items-center" : "flex-col items-center", gap: cc ? "gap-4" : "gap-3" })}>
        <div className="flex-none"><HornbillPortrait stage={stage} size={cc ? 84 : 150} mood="happy" /></div>
        <div className={`flex min-w-0 flex-col gap-1 ${cc ? "" : "items-center text-center"}`}>
          <h2 className={h2(cc ? "text-[26px]" : "text-[32px]")}>{name}</h2>
          <span className={small("text-[15px]", "font-bold")}>{player.displayName} · {player.intake}</span>
        </div>
      </div>

      <div className={card("left-[530px] top-[156px] h-[330px] w-[710px]", { gap: "gap-3" })}>
        <div className={PHEAD}><h2 className={h2()}>Your progress</h2><button className={kb("g", "sm", cc ? "min-h-11" : "")} type="button" onClick={onProgress}>See all progress</button></div>
        <div className="flex items-center gap-3 rounded-[16px] bg-[#fdf0d5] px-4 py-3">
          <span className="min-w-0 flex-1 text-[16px] text-[#6b4a10]"><b className="text-[22px]">{live.streakDays}</b> {live.streakDays === 1 ? "day" : "days"} in a row</span>
          <button className={kb("g", "sm", cc ? "min-h-11" : "")} type="button" onClick={() => act("streak")}>See your days</button>
        </div>
        {row("Maths", COLOUR.maths, mc.prof, mc.total, `${mc.mastered} of ${mc.cps} islands done`, "Open", () => onMap("maths"))}
        {row("English", COLOUR.english, ec.pf, ec.tot, `${ec.stops} of 10 stops done`, "Open", () => onMap("english"))}
      </div>

      <div className={card("left-10 top-[506px] h-[170px] w-[1200px]", { gap: "gap-2" })} data-tile="sea">
        <h2 className={h2()}>{next.title}</h2>
        <p className={`m-0 max-w-[70ch] ${small("text-[16px]")}`}>{next.description}</p>
        {next.type === "course_complete"
          ? <button className={kb("p", "md", "mt-auto self-start")} type="button" onClick={() => onMap("maths")}>Back to the map</button>
          : <button className={kb("p", "md", "mt-auto self-start")} type="button" onClick={() => act(nextTarget(next))}>{NEXT_BTN[next.type]}</button>}
      </div>
    </>
  );
}
