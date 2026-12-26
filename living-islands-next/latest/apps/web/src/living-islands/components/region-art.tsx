import { memo } from "react";

import {
  ENGLISH_STOP_ART, GAT_ISLET_ART, MATHS_ISLAND_ART, MATHS_ROUTE, OUTLINE as D, PAL as C, SINGAPORE_ART, DUSK_ART,
} from "../art/region-art";
/* phase 35: the same drawings with hook classes (li-sea, li-boat, li-side, li-prop ...) and the extras dropped;
   look-world.css redraws them as a sea chart in the Focus look (see art/world-look.ts) */
import {
  ENGLISH_BACKGROUND_ART as ENGLISH_BACKGROUND, ENGLISH_STOP_BODY, GAT_BACKGROUND_ART as GAT_BACKGROUND, GAT_ISLET_BODY,
  MATHS_BACKGROUND_ART as MATHS_BACKGROUND, MATHS_HOME_ART as MATHS_HOME, MATHS_ISLAND_BODY,
} from "../art/world-look";
import type { MapPlace, PlaceState, Subject } from "../types";
/* night map (25 Dec 2026): moon, reflected stars and a glow round where you are, dark mode only */
import { NightGlow, NightSky } from "./night-lights";

/* ------------------------------------------------------------------------------------------------
 * The region pictures, drawn from progress (phase 3). The fixed parts (sea, shore, island shapes, landmarks) are the
 * prototype's drawings; everything that depends on progress is drawn here, in the prototype's order and style:
 *   maths   the gold route so far, done flags, mist on locked islands, numbered or ticked badges, the pulse, labels
 *   English the stop tags (done / lesson 2 of 6 / 6 lessons / coming soon), done ticks, mist on unreleased stops,
 *           and the word chest and harbour board tags
 *   GAT     the numbered badges (teal once practised), name tags, a "Learned" tag once practised, "Hard" tags, the tide pools tag
 * ---------------------------------------------------------------------------------------------- */

const r1 = (n: number) => Math.round(n * 10) / 10;
const html = (s: string) => ({ __html: s });

function T({ x, y, children, fill = C.ink, size = 13 }: { x: number; y: number; children: React.ReactNode; fill?: string; size?: number }) {
  return <text x={x} y={y} fontSize={size} fill={fill} textAnchor="middle">{children}</text>;
}

/** The cream name tag used in English and GAT (prototype rgTag). `cur` = orange. */
function Tag({ x, y, text, sub, cur }: { x: number; y: number; text: string; sub?: string; cur?: boolean }) {
  const w = Math.max(70, text.length * 7.4 + 24, (sub?.length ?? 0) * 6.4 + 24);
  return (
    <g className={`li-label${cur ? " is-cur" : ""}`} transform={`translate(${x} ${y})`}>
      <rect x={-w / 2} y={0} width={w} height={sub ? 34 : 22} rx={9} fill={cur ? "#f2a93b" : "#fffaf0"} stroke={D} strokeWidth={2.5} />
      <text x={0} y={15} textAnchor="middle" fontFamily="Fredoka, sans-serif" fontWeight={600} fontSize={12.5} fill="#0f3d40">{text}</text>
      {sub && <text x={0} y={29} textAnchor="middle" fontFamily="Fredoka, sans-serif" fontWeight={600} fontSize={11} fill="#4e6667">{sub}</text>}
    </g>
  );
}


/* ---------------- maths ---------------- */
type MiniState = "done" | "cur" | "lock";
const mini = (s: PlaceState): MiniState => (s === "done" ? "done" : s === "current" ? "cur" : "lock");

/** A small padlock (cream body, dark outline) for a locked badge. */
function MiniLock({ x, y }: { x: number; y: number }) {
  return (
    <g className="li-keep" transform={`translate(${x} ${y})`} aria-hidden="true">
      <path d="M-3.5 -1 v-3 a3.5 3.5 0 0 1 7 0 v3" fill="none" stroke={D} strokeWidth={2} />
      <rect x={-5.5} y={-1.5} width={11} height={9} rx={2} fill={C.cream} stroke={D} strokeWidth={2} />
    </g>
  );
}

function IslandOverlay({ i, st }: { i: number; st: MiniState }) {
  const a = MATHS_ISLAND_ART[i]!, { cx, cy, W, H } = a;
  const by = r1(cy + H * 0.36);
  const top = st === "done" ? C.teal : st === "cur" ? C.gold : C.lock, bot = st === "done" ? C.tealD : st === "cur" ? C.goldD : C.lockD;
  const fx = r1(cx + W * 0.3), w = 18 + a.label.length * 7.6, ly = r1(cy + H * 0.5 + 24);
  return (
    <>
      {st === "done" && (
        <g className="li-flag-done">
          <path d={`M${fx} ${r1(cy + 2)} L ${fx} ${r1(cy - 30)}`} stroke={D} strokeWidth={3} />
          <path className="flag" d={`M${fx} ${r1(cy - 30)} L ${r1(fx + 18)} ${r1(cy - 25)} L ${fx} ${r1(cy - 20)}Z`} fill={C.gold} stroke={D} strokeWidth={2} />
        </g>
      )}
      {st === "lock" && (
        <g className="li-mist" opacity={0.88}>
          <ellipse cx={r1(cx - W * 0.16)} cy={r1(cy - 6)} rx={r1(W * 0.3)} ry={r1(H * 0.26)} fill="#fff" />
          <ellipse cx={r1(cx + W * 0.16)} cy={r1(cy - 2)} rx={r1(W * 0.32)} ry={r1(H * 0.28)} fill="#fff" />
          <ellipse cx={cx} cy={r1(cy + 10)} rx={r1(W * 0.42)} ry={r1(H * 0.2)} fill="#eef7f5" />
        </g>
      )}
      {st === "cur" && <g transform={`translate(${cx} ${by})`}><circle className="pulse" cx={0} cy={0} r={17} fill="none" stroke={C.gold} strokeWidth={5} /></g>}
      <circle className="li-lip" cx={cx} cy={by + 4} r={15} fill={bot} stroke={D} strokeWidth={3} />
      <circle className="li-badge" cx={cx} cy={by} r={15} fill={top} stroke={D} strokeWidth={3} />
      {st === "done"
        ? <path d={`M${cx - 6} ${by} L ${cx - 1.5} ${by + 5} L ${cx + 7} ${by - 5}`} stroke="#fff" strokeWidth={3.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        : <T x={cx} y={by + 5} fill={st === "cur" ? C.ink : C.muted} size={15}>{i + 1}</T>}
      {/* A-15: locked is not shown by grey alone; a small padlock sits on the badge */}
      {st === "lock" && <MiniLock x={cx + 12} y={by + 8} />}
      <g className="li-label" transform={`translate(${cx} ${ly})`} opacity={st === "lock" ? 0.7 : undefined}>
        <rect x={r1(-w / 2)} y={-12} width={r1(w)} height={23} rx={7} fill={C.cream} stroke={D} strokeWidth={2.5} />
        <T x={0} y={5}>{a.label}</T>
      </g>
    </>
  );
}

/** Route vertex for an island (home is 0, the Level 2 gate sits between islands 10 and 11). */
const vertex = (i: number | "f") => (i === "f" ? MATHS_ROUTE.cum.length - 1 : i < 10 ? i + 1 : i + 2);

const MathsArt = memo(function MathsArt({ places, dusk }: { places: MapPlace[]; dusk?: boolean }) {
  const islands = places.flatMap((p) => (p.kind === "island" ? [p.island] : []));
  const finished = places.some((p) => p.kind === "finale" && !p.locked);
  const cur = islands.findIndex((i) => i.state === "current");
  const doneLen = finished ? MATHS_ROUTE.cum[MATHS_ROUTE.cum.length - 1]! : cur < 0 ? 0 : MATHS_ROUTE.cum[vertex(cur)]!;
  const S = SINGAPORE_ART, sgBy = S.y + 6;
  return (
    <svg className="scene" viewBox="0 0 2560 800" width={2560} height={800} role="img" aria-label="World map">
      <g dangerouslySetInnerHTML={html(MATHS_BACKGROUND)} />
      <NightSky id="nmath" w={2560} stars={80} moon={[660, 100]} />
      {cur >= 0 && <NightGlow id="nmathg" x={MATHS_ISLAND_ART[cur]!.cx} y={MATHS_ISLAND_ART[cur]!.cy} r={130} />}
      <path className="li-route-ahead" d={MATHS_ROUTE.d} fill="none" stroke="#ffffff" strokeWidth={5} strokeDasharray="1 13" strokeLinecap="round" opacity={0.95} />
      <path d={MATHS_ROUTE.d} fill="none" stroke={C.gold} strokeWidth={6} strokeLinecap="round" strokeDasharray={`${r1(doneLen)} 99999`} className="li-route" />
      <g dangerouslySetInnerHTML={html(MATHS_HOME)} />
      {islands.map((isl, i) => (
        <g key={isl.key} className={`mini is-${mini(isl.state)}`}>
          <g className="li-isle" dangerouslySetInnerHTML={html(MATHS_ISLAND_BODY[i]!)} />
          <IslandOverlay i={i} st={mini(isl.state)} />
        </g>
      ))}
      <g className={`li-isle li-sg${finished ? "" : " is-lock"}`} dangerouslySetInnerHTML={html(S.body)} />
      <circle className="li-lip" cx={S.x} cy={sgBy + 4} r={15} fill={finished ? C.tealD : C.lockD} stroke={D} strokeWidth={3} />
      <circle className="li-badge" cx={S.x} cy={sgBy} r={15} fill={finished ? C.teal : C.lock} stroke={D} strokeWidth={3} />
      {/* V-20: the star is a path, not a font glyph */}
      <path className="li-keep" transform={`translate(${S.x} ${sgBy}) scale(0.62) translate(-12 -12)`} d="M12 2.8 L14.7 8.6 L21 9.3 L16.3 13.6 L17.6 19.9 L12 16.7 L6.4 19.9 L7.7 13.6 L3 9.3 L9.3 8.6Z" fill={finished ? "#fff" : C.muted} />
      {!finished && <MiniLock x={S.x + 12} y={sgBy + 8} />}
      <g className="li-label" transform={`translate(${S.x - 10} ${S.y + 48})`}>
        <rect x={-44} y={-12} width={88} height={23} rx={7} fill={C.cream} stroke={D} strokeWidth={2.5} />
        <T x={0} y={5}>Singapore</T>
      </g>
      {dusk && <g dangerouslySetInnerHTML={html(DUSK_ART)} />}
    </svg>
  );
});

/* ---------------- English ---------------- */
const EnglishArt = memo(function EnglishArt({ places }: { places: MapPlace[] }) {
  return (
    <svg className="scene" viewBox="0 0 1280 800" width={1280} height={800} role="img" aria-label="Harbour town of words">
      <g dangerouslySetInnerHTML={html(ENGLISH_BACKGROUND)} />
      <NightSky id="neng" h={640} stars={36} moon={[600, 170]} />
      {places.map((p, k) => (p.kind === "module" && p.module.state === "current" ? <NightGlow key="glow" id="nengg" x={ENGLISH_STOP_ART[places.filter((q, j) => q.kind === "module" && j < k).length]!.p[0]} y={ENGLISH_STOP_ART[places.filter((q, j) => q.kind === "module" && j < k).length]!.p[1]} r={120} /> : null))}
      {places.map((p, k) => {
        if (p.kind === "module") {
          const i = places.filter((q, j) => q.kind === "module" && j < k).length, m = p.module, [x, y] = ENGLISH_STOP_ART[i]!.p;
          const sub = m.soon ? "coming soon" : m.state === "done" ? "Learned" : m.state === "current" ? `lesson ${m.onLesson ?? 1} of ${m.lessons}` : `${m.lessons} lessons`;
          return (
            <g key={m.code}>
              <g className={`li-isle${m.soon ? " is-lock" : ""}`} dangerouslySetInnerHTML={html(ENGLISH_STOP_BODY[i]!)} />
              <Tag x={x} y={y + 28} text={`${m.code} · ${m.title}`} sub={sub} cur={m.state === "current"} />
              {m.state === "done" && (
                <g className="li-keep" transform={`translate(${x + 50} ${y - 30})`}>
                  <circle r={11} fill="#2fb5a5" stroke={D} strokeWidth={2.5} />
                  <path d="M-5 0 L-1 4 L6 -4" stroke="#fffaf0" strokeWidth={3} fill="none" strokeLinecap="round" />
                </g>
              )}
              {m.soon && <ellipse className="li-mist" cx={x} cy={y - 14} rx={86} ry={46} fill="#ffffff" opacity={0.62} />}
            </g>
          );
        }
        if (p.kind === "chest") return <Tag key="chest" x={430} y={726} text="Word chest" sub={`${p.wordsDue} ready to review`} />;
        if (p.kind === "board") return <Tag key="board" x={600} y={726} text="Harbour board" sub={`${p.tasks.filter((t) => t.done).length} of ${p.tasks.length} this week`} />;
        return null;
      })}
    </svg>
  );
});

/* ---------------- GAT ---------------- */
const GatArt = memo(function GatArt({ places }: { places: MapPlace[] }) {
  return (
    <svg className="scene" viewBox="0 0 1280 800" width={1280} height={800} role="img" aria-label="Pattern Atoll">
      <g dangerouslySetInnerHTML={html(GAT_BACKGROUND)} />
      {places.map((p) => {
        if (p.kind === "tidepools") return <Tag key="tide" x={615} y={712} text="Tide pools · Today's 5" sub={p.dailyDone ? "done today" : "5 puzzles"} />;
        if (p.kind !== "islet") return null;
        const art = GAT_ISLET_ART[p.n - 1]!, [x, y] = art.p, ok = p.rule.practised;
        return (
          <g key={p.rule.id}>
            <g className="li-isle" dangerouslySetInnerHTML={html(GAT_ISLET_BODY[p.n - 1]!)} />
            <g className="li-keep" transform={`translate(${x - 54} ${y - 40})`}>
              <circle r={12} fill={ok ? "#2fb5a5" : "#fffaf0"} stroke={D} strokeWidth={2.5} />
              <text y={4.5} textAnchor="middle" fontFamily="Fredoka, sans-serif" fontWeight={600} fontSize={12} fill={ok ? "#fffaf0" : "#0f3d40"}>{p.n}</text>
            </g>
            <Tag x={x} y={y + 30} text={p.rule.name} sub={ok ? "Learned" : undefined} />
            {p.rule.tag === "Hard" && (
              <g className="li-keep" transform={`translate(${x + 46} ${y - 36})`}>
                <rect x={-18} y={-9} width={36} height={16} rx={6} fill="#ff9f7a" stroke={D} strokeWidth={2} />
                <text y={3.5} textAnchor="middle" fontFamily="Fredoka, sans-serif" fontWeight={600} fontSize={10} fill="#4a1b08">Hard</text>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
});

/** The picture for one region, drawn from its places. */
export function RegionArt({ subject, places, dusk }: { subject: Subject; places: MapPlace[]; dusk?: boolean }) {
  if (subject === "maths") return <MathsArt places={places} dusk={dusk} />;
  if (subject === "english") return <EnglishArt places={places} />;
  return <GatArt places={places} />;
}
