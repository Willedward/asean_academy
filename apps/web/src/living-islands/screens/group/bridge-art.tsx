"use client";

/* The weekly group quest picture (phase 22): a rope bridge over a river between two cliffs, drawn in the game look.
 * One plank slot for every plank the bridge needs; filled planks are wood, the rest are dashed outlines. The newest
 * planks drop in (li-group-plank, group-anim.css), which Lite mode stops like every animation. The group's hornbills
 * wait on the near cliff and stand by the flag on the far side when the bridge is finished.
 * Confetti only plays when the Celebrations switch is on and Lite mode is off. */
import { standingHornbillMarkup, type Stage } from "../../art/hornbill-art";
import { useLite } from "../../lib/viewport";
import { useCelebrations } from "../misc/celebrate-store";

const X0 = 120, X1 = 520, DECK = 132, SAG = 16;
const deckY = (t: number) => DECK + SAG * Math.sin(Math.PI * t);

export function BridgeArt({ planks, target, members, finished, fresh = 0, freshKey = 0, started = true, label }: {
  planks: number; target: number;
  /** Hornbill stages of the approved members, in join order. */
  members: number[];
  finished: boolean;
  /** How many of the newest planks drop in now, and a key that changes each time. */
  fresh?: number; freshKey?: number;
  /** false: the quest hasn't started (fewer than 3 friends). */
  started?: boolean;
  label: string;
}) {
  const slot = (X1 - X0) / target;
  const birds = members.slice(0, 6);
  return (
    <svg viewBox="0 0 640 260" role="img" aria-label={label} className="block h-auto w-full">
      <defs>
        <linearGradient id="li-gb-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#bfe9e0" /><stop offset="1" stopColor="#e9f7f1" /></linearGradient>
        <linearGradient id="li-gb-sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5cc3cf" /><stop offset="1" stopColor="#2a8fa3" /></linearGradient>
      </defs>
      <rect width="640" height="260" rx="18" fill="url(#li-gb-sky)" />
      <circle cx="560" cy="48" r="22" fill="#ffd36b" stroke="#f2a93b" strokeWidth="3" />
      <path d="M60 60 q14 -12 28 0 q12 -10 24 0 z" fill="#fff" opacity=".9" />
      <path d="M330 40 q12 -10 24 0 q10 -8 20 0 z" fill="#fff" opacity=".8" />
      {/* river */}
      <path d="M0 190 Q160 176 320 190 T640 190 V260 H0 Z" fill="url(#li-gb-sea)" />
      <path d="M150 214 q14 -6 28 0 M300 232 q14 -6 28 0 M420 206 q14 -6 28 0" stroke="#bdeef0" strokeWidth="3" fill="none" strokeLinecap="round" />
      {/* cliffs */}
      <path d="M0 120 H128 L112 260 H0 Z" fill="#c98b4a" stroke="#0a2a2c" strokeWidth="3" strokeLinejoin="round" />
      <path d="M0 112 H132 Q134 124 128 126 H0 Z" fill="#6cc070" stroke="#0a2a2c" strokeWidth="3" strokeLinejoin="round" />
      <path d="M640 120 H512 L528 260 H640 Z" fill="#c98b4a" stroke="#0a2a2c" strokeWidth="3" strokeLinejoin="round" />
      <path d="M640 112 H508 Q506 124 512 126 H640 Z" fill="#6cc070" stroke="#0a2a2c" strokeWidth="3" strokeLinejoin="round" />
      <path d="M30 160 l12 6 M70 196 l14 4 M560 168 l12 5 M600 210 l10 6" stroke="#a5703a" strokeWidth="3" strokeLinecap="round" />
      {/* posts and ropes (up from the start; the planks fill in) */}
      {[X0 - 6, X1 + 6].map((x) => <rect key={x} x={x - 5} y={DECK - 46} width="10" height="52" rx="3" fill="#8a5a2b" stroke="#0a2a2c" strokeWidth="2.5" />)}
      <path d={`M${X0 - 6} ${DECK - 42} Q320 ${DECK + SAG * 2 - 40} ${X1 + 6} ${DECK - 42}`} stroke="#7a4e24" strokeWidth="3.5" fill="none" strokeLinecap="round" />
      <path d={`M${X0 - 6} ${DECK - 2} Q320 ${DECK + SAG * 2 - 2} ${X1 + 6} ${DECK - 2}`} stroke="#7a4e24" strokeWidth="2.5" fill="none" strokeLinecap="round" opacity=".7" />
      {/* plank slots */}
      {Array.from({ length: target }, (_, i) => {
        const t = (i + 0.5) / target, x = X0 + i * slot, y = deckY(t);
        const on = i < planks;
        const isFresh = on && i >= planks - fresh;
        return on ? (
          <g key={isFresh ? `f${freshKey}-${i}` : `p${i}`} className={isFresh ? "li-group-plank" : undefined} style={isFresh ? { animationDelay: `${(i - (planks - fresh)) * 0.12}s` } : undefined}>
            <line x1={x + slot / 2} y1={y - 4} x2={x + slot / 2} y2={DECK - 40 + SAG * 2 * Math.sin(Math.PI * t) * 0.9} stroke="#7a4e24" strokeWidth="1.2" opacity=".55" />
            <rect x={x + 0.8} y={y - 6} width={Math.max(2, slot - 1.6)} height="15" rx="2" fill={i % 2 ? "#c8873a" : "#d6964a"} stroke="#0a2a2c" strokeWidth="1.8" />
          </g>
        ) : (
          <rect key={`e${i}`} x={x + 1.2} y={y - 5} width={Math.max(2, slot - 2.4)} height="13" rx="2" fill="#ffffff" fillOpacity=".35" stroke="#0a2a2c" strokeOpacity=".28" strokeWidth="1.4" strokeDasharray="3 2" />
        );
      })}
      {/* flag on the far side */}
      <line x1={X1 + 6} y1={DECK - 46} x2={X1 + 6} y2={DECK - 84} stroke="#0a2a2c" strokeWidth="3" strokeLinecap="round" />
      <path d={`M${X1 + 6} ${DECK - 84} L${X1 + 38} ${DECK - 74} L${X1 + 6} ${DECK - 62} Z`} fill={finished ? "#f2a93b" : "#fff"} fillOpacity={finished ? 1 : 0.5} stroke="#0a2a2c" strokeWidth="2.5" strokeLinejoin="round" strokeDasharray={finished ? undefined : "4 3"} />
      {/* the group's hornbills */}
      {birds.map((s, i) => ({ s, i })).reverse().map(({ s, i }) => {
        /* two rows of up to three: the back row a little higher and smaller */
        const back = i >= 3, size = back ? 38 : 44, col = i % 3;
        const x = (finished ? 528 : 4) + col * 34 + (back ? 16 : 0);
        const y = 118 - size - (back ? 16 : 0);
        return <svg key={i} x={x} y={y} width={size} height={size} viewBox="40 20 140 140" aria-hidden><g dangerouslySetInnerHTML={{ __html: standingHornbillMarkup(Math.max(0, Math.min(4, s)) as Stage, "happy") }} /></svg>;
      })}
      {!started && (
        <g>
          <rect x="190" y="70" width="260" height="40" rx="12" fill="#fffaf0" stroke="#0a2a2c" strokeWidth="2.5" />
          <text x="320" y="96" textAnchor="middle" fontFamily="Figtree, system-ui, sans-serif" fontWeight="800" fontSize="17" fill="#0f3d40">The bridge waits for 3 friends</text>
        </g>
      )}
    </svg>
  );
}

/** Confetti over the finished bridge (Celebrations on, Lite mode off). */
export function BridgeConfetti() {
  const party = useCelebrations(), lite = useLite();
  if (!party || lite) return null;
  const colors = ["#f2a93b", "#2fb5a5", "#ff9f7a", "#ffd36b", "#1b7f88", "#e86a50"];
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {Array.from({ length: 26 }, (_, i) => (
        <i key={i} className="li-group-confetti absolute top-[-14px] block h-[12px] w-[7px] rounded-[4px]"
          style={{ left: `${(i * 37) % 100}%`, background: colors[i % colors.length], animationDelay: `${(i % 9) * 0.18}s`, animationDuration: `${2.2 + (i % 5) * 0.35}s` }} />
      ))}
    </div>
  );
}
