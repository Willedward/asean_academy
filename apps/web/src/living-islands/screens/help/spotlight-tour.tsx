"use client";

/* ------------------------------------------------------------------------------------------------
 * A short spotlight tour of the map for a new student (28 Dec 2026, waiting for Alvaro's OK on the look).
 * Five small cards in kid-friendly English (Bahasa Indonesia when lang="id", 28 Dec: English by default like the rest of the app); each one lights up the part of the screen it talks about (Driver.js,
 * MIT). "Skip", the X and Escape end it at once. Shown once per learner: it uses the same "welcome" flag as
 * WelcomeTour, so nobody sees both.
 * In the app it is off by default: live-shell.tsx shows it in place of WelcomeTour only when
 * NEXT_PUBLIC_ASEAN_ACADEMY_SPOTLIGHT_TOUR is "true" (spotlightTourEnabled).
 * Parts it points at carry data-tour: up-next, subjects, practise, me. A part that is not on screen (another layout)
 * is left out; the first card has no target and sits in the middle.
 * Less motion: Driver.js's own fades and slides are turned off.
 * ---------------------------------------------------------------------------------------------- */
import { useEffect, useRef } from "react";
import { driver, type DriveStep } from "driver.js";
import "driver.js/dist/driver.css";

export interface TourStep { target?: string; title: string; text: string }

export type TourLang = "en" | "id";

export const SPOTLIGHT_STEPS_BY_LANG: Readonly<Record<TourLang, readonly TourStep[]>> = {
  en: [
    { title: "Welcome to your islands!", text: "Each island is one topic. You learn one island first, then fly on to the next one." },
    { target: "up-next", title: "Start here", text: "Press the yellow button to open your next lesson. One lesson takes about 10 minutes." },
    { target: "subjects", title: "Pick a subject", text: "Switch between Maths, English and GAT any time." },
    { target: "practise", title: "Practise again", text: "Questions you still find hard come back here, so you remember them better." },
    { target: "me", title: "You and your hornbill", text: "See how you are doing here. Your hornbill grows every time you learn." },
  ],
  id: [
    { title: "Selamat datang di pulaumu!", text: "Setiap pulau adalah satu topik. Kamu belajar satu pulau dulu, lalu terbang ke pulau berikutnya." },
    { target: "up-next", title: "Mulai dari sini", text: "Tekan tombol kuning untuk membuka pelajaran berikutnya. Satu pelajaran kira-kira 10 menit." },
    { target: "subjects", title: "Pilih pelajaran", text: "Pindah antara Matematika, Bahasa Inggris, dan GAT kapan saja." },
    { target: "practise", title: "Latihan lagi", text: "Soal yang masih sulit akan muncul lagi di sini, supaya kamu makin ingat." },
    { target: "me", title: "Kamu dan hornbill-mu", text: "Lihat kemajuanmu di sini. Hornbill-mu ikut tumbuh setiap kali kamu belajar." },
  ],
};

/** English by default, like the rest of the app. */
export const SPOTLIGHT_STEPS: readonly TourStep[] = SPOTLIGHT_STEPS_BY_LANG.en;

const BUTTONS: Readonly<Record<TourLang, { progress: string; next: string; prev: string; done: string; close: string; skip: string }>> = {
  en: { progress: "{{current}} of {{total}}", next: "Next", prev: "Back", done: "Let's start!", close: "Close tour", skip: "Skip" },
  id: { progress: "{{current}} dari {{total}}", next: "Lanjut", prev: "Kembali", done: "Ayo mulai!", close: "Tutup tur", skip: "Lewati" },
};

/** Off unless a deployment opts in (NEXT_PUBLIC_, so the browser bundle can read it). */
export function spotlightTourEnabled(value: string | undefined = process.env.NEXT_PUBLIC_ASEAN_ACADEMY_SPOTLIGHT_TOUR): boolean {
  return ["1", "true", "yes", "on"].includes((value ?? "").trim().toLowerCase());
}

/** The first visible element for a data-tour name, or undefined. */
function visible(name: string): Element | undefined {
  return [...document.querySelectorAll(`[data-tour="${name}"]`)].find((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && !el.closest("[inert]");
  });
}

/** The tour's steps for what is on screen now (exported for the tests). */
export function stepsOnScreen(steps: readonly TourStep[] = SPOTLIGHT_STEPS): DriveStep[] {
  return steps.flatMap((s) => {
    const el = s.target ? visible(s.target) : undefined;
    if (s.target && !el) return [];
    return [{ element: el, popover: { title: s.title, description: s.text, ...(el ? {} : { align: "center" as const }) } }];
  });
}

export function SpotlightTour({ onClose, delay = 600, lang = "en" }: {
  /** Finished, skipped or closed: it doesn't come back. */
  onClose: () => void;
  /** Wait for the map to settle (the hornbill's flight) before the first card. */
  delay?: number;
  /** "en" (default) or "id" for Bahasa Indonesia. */
  lang?: TourLang;
}) {
  const closed = useRef(onClose);
  useEffect(() => { closed.current = onClose; }, [onClose]);

  useEffect(() => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    let tour: ReturnType<typeof driver> | null = null;
    const t = window.setTimeout(() => {
      const steps = stepsOnScreen(SPOTLIGHT_STEPS_BY_LANG[lang]);
      const b = BUTTONS[lang];
      if (!steps.length) return closed.current();
      tour = driver({
        steps,
        animate: !reduce,
        smoothScroll: false,
        allowClose: true,
        allowKeyboardControl: true,
        overlayColor: "#0a2a2c",
        overlayOpacity: 0.45,
        stagePadding: 8,
        stageRadius: 18,
        popoverClass: "ns-tour",
        popoverOffset: 12,
        showProgress: true,
        progressText: b.progress,
        showButtons: ["next", "previous", "close"],
        nextBtnText: b.next,
        prevBtnText: b.prev,
        doneBtnText: b.done,
        onPopoverRender: (popover, { driver: d }) => {
          popover.closeButton.setAttribute("aria-label", b.close);
          if (d.isLastStep()) return;
          const skip = document.createElement("button");
          skip.type = "button";
          skip.className = "ns-tour-skip";
          skip.textContent = b.skip;
          skip.addEventListener("click", () => d.destroy());
          popover.footer.prepend(skip);
        },
        onDestroyed: () => { tour = null; closed.current(); },
      });
      tour.drive();
    }, reduce ? 0 : delay);
    return () => { window.clearTimeout(t); tour?.destroy(); };
  }, [delay, lang]);

  return null;
}
