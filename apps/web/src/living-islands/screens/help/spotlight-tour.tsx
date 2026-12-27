"use client";

/* ------------------------------------------------------------------------------------------------
 * A short spotlight tour of the map for a new student (28 Dec 2026, waiting for Alvaro's OK on the look).
 * Five small cards in kid-friendly Indonesian; each one lights up the part of the screen it talks about (Driver.js,
 * MIT). "Lewati" (skip), the X and Escape end it at once. Shown once per learner: it uses the same "welcome" flag as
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

export const SPOTLIGHT_STEPS: readonly TourStep[] = [
  { title: "Selamat datang di pulaumu!", text: "Setiap pulau adalah satu topik. Kamu belajar satu pulau dulu, lalu terbang ke pulau berikutnya." },
  { target: "up-next", title: "Mulai dari sini", text: "Tekan tombol kuning untuk membuka pelajaran berikutnya. Satu pelajaran kira-kira 10 menit." },
  { target: "subjects", title: "Pilih pelajaran", text: "Pindah antara Matematika, Bahasa Inggris, dan GAT kapan saja." },
  { target: "practise", title: "Latihan lagi", text: "Soal yang masih sulit akan muncul lagi di sini, supaya kamu makin ingat." },
  { target: "me", title: "Kamu dan hornbill-mu", text: "Lihat kemajuanmu di sini. Hornbill-mu ikut tumbuh setiap kali kamu belajar." },
];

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

export function SpotlightTour({ onClose, delay = 600 }: {
  /** Finished, skipped or closed: it doesn't come back. */
  onClose: () => void;
  /** Wait for the map to settle (the hornbill's flight) before the first card. */
  delay?: number;
}) {
  const closed = useRef(onClose);
  useEffect(() => { closed.current = onClose; }, [onClose]);

  useEffect(() => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    let tour: ReturnType<typeof driver> | null = null;
    const t = window.setTimeout(() => {
      const steps = stepsOnScreen();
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
        progressText: "{{current}} dari {{total}}",
        showButtons: ["next", "previous", "close"],
        nextBtnText: "Lanjut",
        prevBtnText: "Kembali",
        doneBtnText: "Ayo mulai!",
        onPopoverRender: (popover, { driver: d }) => {
          popover.closeButton.setAttribute("aria-label", "Tutup tur");
          if (d.isLastStep()) return;
          const skip = document.createElement("button");
          skip.type = "button";
          skip.className = "ns-tour-skip";
          skip.textContent = "Lewati";
          skip.addEventListener("click", () => d.destroy());
          popover.footer.prepend(skip);
        },
        onDestroyed: () => { tour = null; closed.current(); },
      });
      tour.drive();
    }, reduce ? 0 : delay);
    return () => { window.clearTimeout(t); tour?.destroy(); };
  }, [delay]);

  return null;
}
