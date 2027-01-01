"use client";

/* ------------------------------------------------------------------------------------------------
 * // NEW (16 Dec 2026): light motion for the landing page below the hero (Alvaro asked for web animations).
 * Note: Projects/NextScholar/design/landing-animations-2026-12-16.md.
 *
 *   1. Scroll reveal: headings, cards, steps, questions and the timeline stops fade up once as they come into view,
 *      a few at a time (80 ms apart inside one group).
 *   2. The hornbill mascots float gently and blink now and then (only while on screen).
 *   3. The big numbers (100, 4, 2) count up once when their card appears. The group bars fill and the streak days pop.
 *   4. Two tiny product loops in the "four parts" cards: a GAT pattern question gets answered (with a small
 *      celebration), and essay feedback appears on a sentence. They only run while on screen.
 *
 * Round 2 (20 Dec 2026, "more animations pls"): the timeline line draws itself and the first date glows; stickers
 * pop on; "Free" stamps in; the maths phone slides up into its card; the timetable rows follow each other; a typing
 * bubble comes before the WhatsApp note; tab panels fade in with their chips one by one; the word chest words drop
 * in; the streak, word and group numbers count up; the sign-up mascot peeks over the form; FAQ answers ease open;
 * cards lift a little under the mouse on laptops; the footer wordmark rises.
 *
 * Kept light for Indonesian phones: CSS transitions and keyframes on opacity and transform only, one
 * IntersectionObserver, no libraries. Nothing moves when the browser asks for reduced motion or Lite mode is on
 * (useStill), and nothing is hidden if JavaScript or IntersectionObserver is missing: the page then looks exactly
 * as before. The hero is not touched.
 * ---------------------------------------------------------------------------------------------- */
import { useLayoutEffect, type RefObject } from "react";

import { useStill } from "../../../lib/viewport";

/** What fades up. Items inside a card stay with their card, except the timeline stops, which follow it in turn. */
const REVEAL = "h2, .lede, .card, .steps li, details, .who, .stop, .days li, .wk-visual, .big";
/** Items inside a card that still get their own turn. */
const OWN_TURN = ".stop, .days li";
/** What loops while on screen. */
const LOOPS = ".mas, .loop";
const EASE_OUT = (k: number) => 1 - Math.pow(1 - k, 3);

export function useLandingMotion(root: RefObject<HTMLElement | null>) {
  const still = useStill();
  useLayoutEffect(() => {
    const box = root.current;
    if (!box || still || typeof IntersectionObserver === "undefined") return;
    if (typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const inForm = (el: Element) => !!el.closest(".nk");
    const items = [...box.querySelectorAll<HTMLElement>(REVEAL)].filter((el) =>
      !inForm(el) && !el.matches(".vh") && (el.matches(OWN_TURN) || !el.parentElement?.closest(".card, details")));
    /* stagger: the position among revealed siblings of the same parent, capped so long lists don't drag */
    const seen = new Map<Element | null, number>();
    for (const el of items) {
      const k = seen.get(el.parentElement) ?? 0;
      seen.set(el.parentElement, k + 1);
      el.style.setProperty("--rv", String(Math.min(k, 5)));
      el.classList.add("rv");
    }
    /* the big numbers, and the numbers that start the "short wins" titles (12 days, 8 words, 2 of 4) */
    const counters = [...box.querySelectorAll<HTMLElement>(".stat .n, .tile h3")].filter((el) => /^\d/.test(el.firstChild?.nodeValue ?? ""));
    const finals = counters.map((el) => el.firstChild?.nodeValue ?? "");
    const timers: number[] = [];
    const frames: number[] = [];
    const count = (el: HTMLElement, final: string) => {
      const node = el.firstChild, m = final.match(/^(\d+)(.*)$/s);
      if (!node || !m) return;
      const n = Number(m[1]), rest = m[2]!;
      const card = el.closest<HTMLElement>(".rv");
      const wait = 150 + 80 * Number(card?.style.getPropertyValue("--rv") || 0);
      node.nodeValue = "0" + rest;
      timers.push(window.setTimeout(() => {
        const t0 = performance.now(), dur = n > 9 ? 1100 : 600;
        const step = (now: number) => {
          const k = Math.min(1, (now - t0) / dur);
          node.nodeValue = String(Math.round(n * EASE_OUT(k))) + rest;
          if (k < 1) frames.push(requestAnimationFrame(step));
        };
        frames.push(requestAnimationFrame(step));
      }, wait));
    };
    box.classList.add("mo");

    /* cards in a sideways scroller (the phone's "short wins" tiles) appear together when the row comes into view,
       so a card swiped in from the side is never blank */
    const groups = new Map<Element, HTMLElement[]>();
    for (const el of items) {
      const row = el.parentElement?.closest<HTMLElement>(".tiles");
      /* the footer wordmark sits half outside its clipped footer, so the footer itself says when it is in view */
      const key = el.matches(".big") && el.parentElement ? el.parentElement : row && getComputedStyle(row).overflowX !== "visible" ? row : el;
      groups.set(key, [...(groups.get(key) ?? []), el]);
    }
    const show = (el: HTMLElement) => {
      el.classList.add("in");
      /* once it has arrived, hover and press feel instant (the stagger delay is only for arriving) */
      timers.push(window.setTimeout(() => el.classList.add("done"), 1400));
      const i = counters.findIndex((c) => el.contains(c));
      if (i >= 0) count(counters[i]!, finals[i]!);
    };
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const el = e.target as HTMLElement;
        const group = groups.get(el);
        if (group && e.isIntersecting) {
          group.forEach(show);
          if (!el.matches(LOOPS)) io.unobserve(el);
        }
        if (el.matches(LOOPS)) el.classList.toggle("run", e.isIntersecting);
      }
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
    groups.forEach((_, el) => io.observe(el));
    box.querySelectorAll(LOOPS).forEach((el) => io.observe(el));

    return () => {
      io.disconnect();
      timers.forEach(clearTimeout);
      frames.forEach(cancelAnimationFrame);
      counters.forEach((el, i) => { if (el.firstChild) el.firstChild.nodeValue = finals[i]!; });
      box.classList.remove("mo");
      box.querySelectorAll(".rv, .run").forEach((el) => { el.classList.remove("rv", "in", "run", "done"); (el as HTMLElement).style.removeProperty("--rv"); });
    };
  }, [root, still]);
}

/* The styles. Every rule needs .mo on the section wrapper (set only when motion is allowed), and the media query is a
   second guard. Only opacity and transform properties move (translate/scale are separate from the cards' tilt). */
export const MOTION_CSS = `
@media (prefers-reduced-motion:no-preference) {
.nx.mo .rv { transition:opacity .6s cubic-bezier(.22,.75,.3,1) calc(var(--rv,0)*80ms), translate .7s cubic-bezier(.22,.75,.3,1) calc(var(--rv,0)*80ms) }
.nx.mo .rv:not(.in) { opacity:0;translate:0 26px }
.nx.mo .stop.rv:not(.in) { translate:0 12px }
.nx.mo details.rv:not(.in), .nx.mo .steps li.rv:not(.in) { translate:0 16px }

/* 2. the mascots: a slow float (the shadow stays on the ground) and a blink every few seconds */
.nx.mo .mas.run .li-bob { animation:nx-float 3.6s ease-in-out infinite }
.nx.mo .mas.run .hb-eye { transform-box:fill-box;transform-origin:50% 60%;animation:nx-blink 5.2s infinite }
.nx.mo .found .mas.run .li-bob, .nx.mo .found .mas.run .hb-eye { animation-delay:-1.4s }
.nx.mo .ask .mas.run .li-bob, .nx.mo .ask .mas.run .hb-eye { animation-delay:-2.6s }
.nx.mo .formcard .mas.run .li-bob, .nx.mo .formcard .mas.run .hb-eye { animation-delay:-.7s }
@keyframes nx-float { 50% { transform:translateY(-5px) } }
@keyframes nx-blink { 0%,90%,97%,100% { transform:none } 93.5% { transform:scaleY(.12) } }

/* 3. the group bars fill and the streak days pop in, after their tile appears */
.nx.mo .tile .bar b { transform-origin:left;transition:scale .9s cubic-bezier(.22,.75,.3,1) .35s }
.nx.mo .tile .board div:nth-child(2) .bar b { transition-delay:.5s }
.nx.mo .tile .board div:nth-child(3) .bar b { transition-delay:.65s }
.nx.mo .tile:not(.in) .bar b { scale:0 1 }
.nx.mo .tile .week7 i { transition:scale .35s cubic-bezier(.34,1.56,.64,1), background-color .2s; transition-delay:calc(.3s + var(--d,0)*70ms) }
.nx.mo .tile:not(.in) .week7 i.on { scale:.5;background:#fff }
.nx .week7 i:nth-child(2) { --d:1 } .nx .week7 i:nth-child(3) { --d:2 } .nx .week7 i:nth-child(4) { --d:3 }
.nx .week7 i:nth-child(5) { --d:4 } .nx .week7 i:nth-child(6) { --d:5 } .nx .week7 i:nth-child(7) { --d:6 }

/* 4a. GAT: the missing piece is picked, it fills, a tick and three sparks pop, then it resets (6 s loop) */
.nx.mo .gatw.run .q { animation:nx-q 6s infinite }
.nx.mo .gatw.run .q .qm { animation:nx-qm 6s infinite }
.nx.mo .gatw.run .q .ans { animation:nx-ans 6s infinite }
.nx.mo .gatw.run .q .ok { animation:nx-ok 6s infinite }
.nx.mo .gatw.run .q .spk { animation:nx-spk 6s infinite }
@keyframes nx-q { 0%,8% { scale:1 } 14% { scale:1.12 } 20%,30% { scale:1 } 36% { scale:1.18;border-style:solid } 44%,88% { scale:1;border-style:solid } 94%,100% { scale:1 } }
@keyframes nx-qm { 0%,30% { opacity:1 } 34%,90% { opacity:0 } 96%,100% { opacity:1 } }
@keyframes nx-ans { 0%,30% { opacity:0;scale:.3 } 38%,88% { opacity:1;scale:1 } 94%,100% { opacity:0;scale:1 } }
@keyframes nx-ok { 0%,36% { opacity:0;scale:0 } 42% { opacity:1;scale:1.25 } 46%,86% { opacity:1;scale:1 } 92%,100% { opacity:0;scale:1 } }
@keyframes nx-spk { 0%,36% { opacity:0;transform:rotate(var(--a)) translateY(0) scale(.4) } 40% { opacity:1 } 54% { opacity:0;transform:rotate(var(--a)) translateY(-26px) scale(1) } 100% { opacity:0 } }

/* 4b. English: the vague words get struck through, then the feedback note appears (7 s loop) */
.nx.mo .loop.frag.run s { text-decoration:none;background:linear-gradient(currentColor,currentColor) no-repeat 0 58%/100% 2px;animation:nx-strike 7s infinite }
.nx.mo .loop.frag.run .note { animation:nx-note 7s infinite }
@keyframes nx-strike { 0%,14% { background-size:0% 2px } 26%,92% { background-size:100% 2px } 100% { background-size:0% 2px } }
@keyframes nx-note { 0%,30% { opacity:0;translate:0 6px } 38%,90% { opacity:1;translate:0 0 } 97%,100% { opacity:0;translate:0 0 } }

/* ---------- round 2 (20 Dec) ---------- */
.nx.mo .rv.done { transition-delay:0s }
.nx.mo .big.rv:not(.in) { translate:0 70px }
/* the timeline line draws from stop to stop, and the first date glows three times */
.nx.mo .stop::before { transition:scale .7s cubic-bezier(.22,.75,.3,1) calc(var(--rv,0)*80ms + .15s);transform-origin:50% 0 }
.in-desk .nx.mo .stop::before { transform-origin:0 50% }
.nx.mo .stop:not(.in)::before { scale:1 0 }
.in-desk .nx.mo .stop:not(.in)::before { scale:0 1 }
.nx.mo .stop.key.in::after { animation:nx-glow 1.8s ease-out .6s 3 }
@keyframes nx-glow { 0% { box-shadow:0 0 0 5px var(--amber-l) } 60% { box-shadow:0 0 0 12px rgba(246,227,180,0) } 100% { box-shadow:0 0 0 5px var(--amber-l) } }
/* stickers pop on after their card */
.nx.mo .card .sticker { transition:scale .45s cubic-bezier(.34,1.56,.64,1) calc(var(--rv,0)*80ms + .35s), opacity .2s calc(var(--rv,0)*80ms + .35s) }
.nx.mo .card:not(.in) .sticker { scale:.3;opacity:0 }
/* "Free" drops in (no scaling up: the word is a full-width block, so growing it made the page scroll sideways) */
.nx.mo .price .amt { transition:translate .5s cubic-bezier(.34,1.56,.64,1) .35s, opacity .25s .35s }
.nx.mo .price:not(.in) .amt { translate:0 -22px;opacity:0 }
/* the maths phone slides up into its card */
.nx.mo .b-math .ph .phone { transition:translate .8s cubic-bezier(.22,.75,.3,1) .3s }
.nx.mo .b-math:not(.in) .ph .phone { translate:0 90px }
/* a normal week: the phone arrives, then someone is typing, then the note lands */
.nx.mo .wk-visual .phone { transition:translate .7s cubic-bezier(.22,.75,.3,1), opacity .5s }
.nx.mo .wk-visual:not(.in) .phone { translate:0 40px;opacity:0 }
.nx.mo .wk-visual .wa { transform-origin:0 100% }
.nx.mo .wk-visual:not(.in) .wa { opacity:0 }
.nx.mo .wk-visual.in .wa { animation:nx-bubble .45s cubic-bezier(.34,1.56,.64,1) 1.8s both }
.nx.mo .wk-visual.in > .typing { display:flex;animation:nx-bubble .3s cubic-bezier(.34,1.56,.64,1) .5s both, nx-gone .12s ease-in 1.75s forwards }
.nx.mo .wk-visual.in > .typing i { animation:nx-dot .9s ease-in-out infinite }
.nx.mo .wk-visual.in > .typing i:nth-child(2) { animation-delay:.15s } .nx.mo .wk-visual.in > .typing i:nth-child(3) { animation-delay:.3s }
@keyframes nx-bubble { from { opacity:0;scale:.5 } to { opacity:1;scale:1 } }
@keyframes nx-gone { to { opacity:0;visibility:hidden } }
@keyframes nx-dot { 0%,60%,100% { translate:0 0;opacity:.45 } 30% { translate:0 -4px;opacity:1 } }
/* tabs: the pill colour slides over, the panel fades in and its chips follow one by one */
.nx.mo .tabs button { transition:background-color .2s, box-shadow .2s, translate .12s }
.nx.mo .tabs button:active { translate:1px 1px }
.nx.mo [role=tabpanel] .fact3, .nx.mo [role=tabpanel] .chips span { animation:nx-up .4s cubic-bezier(.22,.75,.3,1) both }
.nx.mo [role=tabpanel] :is(.fact3,.chips span):nth-child(2) { animation-delay:.04s } .nx.mo [role=tabpanel] :is(.fact3,.chips span):nth-child(3) { animation-delay:.08s }
.nx.mo [role=tabpanel] :is(.fact3,.chips span):nth-child(4) { animation-delay:.12s } .nx.mo [role=tabpanel] :is(.fact3,.chips span):nth-child(5) { animation-delay:.16s }
.nx.mo [role=tabpanel] .chips span:nth-child(n+6) { animation-delay:.2s } .nx.mo [role=tabpanel] .chips span:nth-child(n+10) { animation-delay:.26s }
.nx.mo [role=tabpanel] .chips span:nth-child(n+14) { animation-delay:.32s }
@keyframes nx-up { from { opacity:0;translate:0 10px } to { opacity:1;translate:0 0 } }
/* the word chest words drop in */
.nx.mo .tile .words span { transition:translate .45s cubic-bezier(.34,1.56,.64,1), opacity .25s;transition-delay:calc(.3s + var(--d,0)*70ms) }
.nx.mo .tile:not(.in) .words span { translate:0 -14px;opacity:0 }
.nx .words span:nth-child(2) { --d:1 } .nx .words span:nth-child(3) { --d:2 } .nx .words span:nth-child(4) { --d:3 } .nx .words span:nth-child(5) { --d:4 }
/* the founders' round avatars pop */
.nx.mo .who .av, .nx.mo .fcard .av { transition:scale .45s cubic-bezier(.34,1.56,.64,1) calc(var(--rv,0)*80ms + .2s) }
.nx.mo .who:not(.in) .av, .nx.mo .fcard:not(.in) .av { scale:.4 }
/* the sign-up mascot peeks up over the form card */
.nx.mo .formcard .mas { transition:translate .6s cubic-bezier(.34,1.56,.64,1) .45s, opacity .3s .45s }
.nx.mo .formcard:not(.in) .mas { translate:0 36px;opacity:0 }
/* FAQ answers ease open */
.nx.mo details[open] > p { animation:nx-up .3s cubic-bezier(.22,.75,.3,1) }
/* laptop: cards lift a little under the mouse */
@media (hover:hover) and (pointer:fine) {
  .nx.mo .card.done { transition:translate .2s cubic-bezier(.22,.75,.3,1), box-shadow .2s, opacity .6s }
  .nx.mo .card.done:where(.tile, .b-math, .b-eng, .b-gat, .b-int, .stat):hover { translate:-2px -3px;box-shadow:10px 10px 0 var(--shade,var(--ink)) }
  .nx.mo .card.on-ink.done:where(.stat):hover { box-shadow:10px 10px 0 var(--amber) }
  .nx.mo .steps li { transition:translate .2s, box-shadow .2s, opacity .6s }
  .nx.mo .steps li.done:hover { translate:-2px -2px;box-shadow:6px 6px 0 var(--shade,var(--ink)) }
}
}
/* the "typing" bubble sits where the note's bottom-left corner lands */
.nx .wk-visual > .typing { display:none;gap:5px;position:absolute;bottom:30px;left:calc(100% - min(260px,62%));background:var(--wa-bg,#e7f6e9);border:2px solid var(--edge,var(--ink));border-radius:4px 18px 18px 18px;padding:13px 15px;box-shadow:5px 5px 0 var(--shade,var(--ink));transform-origin:0 100%;z-index:1 }
.nx .wk-visual > .typing i { width:7px;height:7px;border-radius:50%;background:var(--wa-meta,#3f5f4c);display:block }
/* the demo parts that only show while moving */
.nx .q { position:relative }
.nx .q .ans, .nx .q .ok, .nx .q .spk { position:absolute;pointer-events:none;opacity:0 }
.nx .q .ans { inset:2px;border-radius:2px;background:linear-gradient(90deg,var(--edge,var(--ink)) 50%,transparent 50%) }
.nx .q .ok { right:-9px;top:-9px;width:16px;height:16px;border-radius:50%;background:#2f9e6a;border:2px solid var(--edge,var(--ink));display:grid;place-items:center }
.nx .q .spk { left:50%;top:50%;width:6px;height:6px;margin:-3px;border-radius:50%;background:var(--amber) }
.nx .q .spk:nth-of-type(1) { --a:-55deg } .nx .q .spk:nth-of-type(2) { --a:0deg;background:var(--teal) } .nx .q .spk:nth-of-type(3) { --a:55deg }
.nx .frag.loop { position:relative }
`;

/* ------------------------------------------------------------------------------------------------
 * // NEW (20 Dec 2026): the hero's app pictures float (Alvaro: "make the first page with the app ui float around and
 * move a bit"). The hero's look, words and layout are unchanged; only the tilted cards move.
 *   - On load the cards pop in one after another.
 *   - Each card drifts slowly on its own loop (a few px and about 1 degree), never in step with the others.
 *   - The app screens inside the cards scroll a little, as if someone were using them.
 *   - Laptop: the cards lean a few px away from the mouse, the nearer-looking ones more (parallax).
 * Paused while the hero is off screen. Off under reduced motion and Lite mode (useStill): then the hero is the
 * still picture it was.
 * ---------------------------------------------------------------------------------------------- */
export function useHeroMotion(root: RefObject<HTMLElement | null>) {
  const still = useStill();
  useLayoutEffect(() => {
    const box = root.current;
    if (!box || still || typeof IntersectionObserver === "undefined") return;
    if (typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    box.classList.add("mo", "run");
    const io = new IntersectionObserver(([e]) => box.classList.toggle("run", !!e?.isIntersecting));
    io.observe(box);
    /* parallax, laptop mice only: one frame per move at most, two numbers on the hero */
    let raf = 0, px = 0, py = 0;
    const fine = typeof window.matchMedia === "function" && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const move = (ev: PointerEvent) => {
      const r = box.getBoundingClientRect();
      px = Math.max(-1, Math.min(1, ((ev.clientX - r.left) / r.width) * 2 - 1));
      py = Math.max(-1, Math.min(1, ((ev.clientY - r.top) / r.height) * 2 - 1));
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; box.style.setProperty("--px", px.toFixed(3)); box.style.setProperty("--py", py.toFixed(3)); });
    };
    const leave = () => { box.style.setProperty("--px", "0"); box.style.setProperty("--py", "0"); };
    if (fine) { box.addEventListener("pointermove", move); box.addEventListener("pointerleave", leave); }
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      box.removeEventListener("pointermove", move);
      box.removeEventListener("pointerleave", leave);
      box.classList.remove("mo", "run");
      box.style.removeProperty("--px"); box.style.removeProperty("--py");
    };
  }, [root, still]);
}

export const HERO_CSS = `
@media (prefers-reduced-motion:no-preference) {
.ns-hero.mo .ns-card { animation:ns-pop .7s cubic-bezier(.34,1.56,.64,1) calc(var(--i,0)*110ms + 150ms) both;
  translate:calc(var(--px,0) * var(--depth,10) * -1px) calc(var(--py,0) * var(--depth,10) * -.7px);transition:translate .6s cubic-bezier(.22,.75,.3,1) }
.ns-hero.mo .ns-drift { animation:ns-drift var(--dur,8s) ease-in-out calc(var(--i,0) * -1.3s) infinite }
.ns-hero.mo .ns-pan { animation:ns-pan 9s ease-in-out calc(var(--i,0) * -2s) infinite }
.ns-hero.mo:not(.run) :is(.ns-drift,.ns-pan) { animation-play-state:paused }
@keyframes ns-pop { from { opacity:0;scale:.82 } to { opacity:1;scale:1 } }
@keyframes ns-drift {
  0%,100% { translate:0 0;rotate:0deg }
  30% { translate:var(--dx) calc(var(--dy) * -1);rotate:var(--dr) }
  65% { translate:calc(var(--dx) * -.7) calc(var(--dy) * .6);rotate:calc(var(--dr) * -.8) }
}
@keyframes ns-pan { 0%,18%,100% { translate:0 0 } 45%,70% { translate:0 -34px } }
}
`;
