import { createContext, useContext } from "react";

/* "Try a free lesson" (25 Dec 2026). When the free lesson is switched on (ASEAN_ACADEMY_TRY_LESSON_ENABLED), the
 * landing's maths-check buttons open it and say so. Off, every label stays as it was. */
export const FreeLessonContext = createContext(false);
export const useFreeLesson = () => useContext(FreeLessonContext);

export const FREE_LESSON = {
  button: { en: "Try a free lesson", id: "Coba 1 pelajaran gratis" },
  quiet: { en: "or try a free lesson first", id: "atau coba 1 pelajaran gratis dulu" },
  stepLine: { en: "About 5 minutes, one real lesson, no account needed.", id: "Sekitar 5 menit, 1 pelajaran sungguhan, tanpa perlu akun." },
  notSure: {
    en: "Let your child try one real lesson. About 5 minutes, no account, and they see their result straight away.",
    id: "Biarkan anak Anda mencoba 1 pelajaran sungguhan. Sekitar 5 menit, tanpa akun, dan hasilnya langsung terlihat.",
  },
  footer: { en: "Free lesson", id: "Pelajaran gratis" },
  bandTitle: { en: "See how your child learns with us", id: "Lihat cara anak Anda belajar bersama kami" },
  bandLine: { en: "One real lesson, about 5 minutes, no payment.", id: "1 pelajaran sungguhan, sekitar 5 menit, tanpa biaya." },
} as const;
