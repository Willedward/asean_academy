/* Me > Badges (prototype badgesTab). Sample data until the rewards API exists. The League is in screens/league (phase 22). */
import { BADGES, type Tier } from "./data";
import { medalMarkup } from "./icons";
import { FOCUS, PHEAD, h2, pbadge, small, useCard } from "./ui";
import { useCompact } from "../../../components/compact";

const TIER_BG: Record<Tier, string> = { gold: "bg-[#f2a93b]", silver: "bg-[#dfe7e6]", bronze: "bg-[#e9b48a]" };
const BITEM = "flex flex-col items-center gap-1 rounded-[20px] border-2 border-[#efe4cc] bg-white p-3 text-center text-ns-ink";

export function BadgesTab({ act }: { act: (target: string) => void }) {
  const got = BADGES.filter((b) => b.earned).length;
  const card = useCard(), cc = useCompact();
  return (
    <div className={card("left-10 top-[156px] h-[618px] w-[1200px]")}>
      <div className={PHEAD}><h2 className={h2()}>Badges</h2><span className={pbadge("soft")}>{got} of {BADGES.length} earned</span></div>
      <div className={cc ? "grid grid-cols-2 gap-3 @min-[560px]:grid-cols-3" : "grid grid-cols-5 gap-3"}>
        {BADGES.map((b, bi) => {
          const inner = (
            <>
              <span className="[&_svg]:block [&_svg]:h-[74px] [&_svg]:w-[74px]" dangerouslySetInnerHTML={{ __html: medalMarkup(b.icon, b.tier, b.earned) }} />
              <b className={`text-[15px] ${b.earned ? "" : "text-[#4e6667]"}`}>{b.name}</b>
              <span className={small()}>{b.how}</span>
              {b.earned ? <span className={`rounded-[8px] border-2 border-ns-dark px-2 py-[2px] text-[13px] font-black uppercase tracking-[.06em] ${TIER_BG[b.tier]}`}>{b.tier}</span> : (
                <>
                  <span className="block h-[10px] w-full overflow-hidden rounded-full bg-[#f1e4c6]"><i className="block h-full rounded-full bg-[#2fb5a5]" style={{ width: `${Math.round(((b.got ?? 0) / (b.need ?? 1)) * 100)}%` }} /></span>
                  <span className={small()}>{b.got} of {b.need}</span>
                </>
              )}
            </>
          );
          return b.earned
            ? <button key={b.name} type="button" className={`${BITEM} cursor-pointer hover:border-[#f2a93b] ${FOCUS}`} aria-label={`${b.name}, see badge`} onClick={() => act(`badge:${bi}`)}>{inner}</button>
            : <div key={b.name} className={BITEM}>{inner}</div>;
        })}
      </div>
    </div>
  );
}

/* The League moved to screens/league/league-screen.tsx (phase 22). */
