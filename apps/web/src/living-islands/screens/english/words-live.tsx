"use client";

/* ------------------------------------------------------------------------------------------------
 * Words (19 Dec 2026): the daily word list. Up to five new words a day, each a card and one quick check, then the
 * words due for review (1, 3, 7 and 21 days after learning). The server builds the questions, keeps the answers
 * and marks each one; this screen only shows what it is given. English and Bahasa Indonesia.
 * ---------------------------------------------------------------------------------------------- */
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { ApiRequestError } from "@/lib/api/errors";
import {
  getWordsToday, submitWordAnswer,
  type WordAnswer, type WordCard, type WordPurpose, type WordQuestion, type WordsToday,
} from "@/lib/api/words";

import { ENGLISH_HOME } from "../../api/english";

export type WordsLang = "en" | "id";

export interface WordsApi {
  today: () => Promise<WordsToday>;
  answer: (wordId: string, purpose: WordPurpose, answer: string) => Promise<WordAnswer>;
}

const LIVE_API: WordsApi = { today: getWordsToday, answer: submitWordAnswer };

const POS: Record<string, [string, string]> = {
  noun: ["noun", "kata benda"],
  verb: ["verb", "kata kerja"],
  adjective: ["adjective", "kata sifat"],
  adverb: ["adverb", "kata keterangan"],
  conjunction: ["conjunction", "kata sambung"],
  preposition: ["preposition", "kata depan"],
  phrase: ["phrase", "frasa"],
};

type Say = (en: string, id: string) => string;

/** One step of today's session: a new word (its card, then its check) or a review. */
type Item =
  | { kind: "new"; wordId: string; card: WordCard; question: WordQuestion }
  | { kind: "review"; wordId: string; question: WordQuestion };

const itemsOf = (today: WordsToday): Item[] => [
  ...today.new_words.map((w): Item => ({ kind: "new", wordId: w.card.word_id, card: w.card, question: w.check })),
  ...today.reviews.map((r): Item => ({ kind: "review", wordId: r.word_id, question: r.question })),
];

/** "5 new words today · 3 due tomorrow". Not "learned": a word answered wrong counts too (it comes back as a review). */
export function doneLine(t: Say, met: number, dueTomorrow: number): string {
  return t(
    `${met} new ${met === 1 ? "word" : "words"} today · ${dueTomorrow} due tomorrow`,
    `${met} kata baru hari ini · ${dueTomorrow} diulang besok`,
  );
}

/* The EN / ID choice stays on this device, so a refresh or the next visit keeps it. */
const LANG_KEY = "nextscholar:words-lang";
function savedLang(): WordsLang | null {
  try {
    const v = window.localStorage.getItem(LANG_KEY);
    return v === "en" || v === "id" ? v : null;
  } catch {
    return null;
  }
}

function errorText(t: Say, error: unknown): string {
  const code = error instanceof ApiRequestError ? error.code : "";
  if (code === "plan_upgrade_required") return t("Words is part of the full course. Ask your parent to choose a plan.", "Kata adalah bagian dari kursus lengkap. Minta orang tuamu memilih paket.");
  if (code === "word_list_not_found") return t("Words isn't open yet.", "Kata belum dibuka.");
  if (code === "word_question_changed" || code === "word_not_today" || code === "word_not_due") return t("Today's words have changed. Reload to carry on.", "Kata hari ini sudah berubah. Muat ulang untuk lanjut.");
  return t("Words could not be loaded. Try again.", "Kata tidak bisa dimuat. Coba lagi.");
}

function CardView({ card, t }: { card: WordCard; t: Say }) {
  const pos = POS[card.part_of_speech];
  return (
    <div className="flex flex-col gap-3">
      <div>
        <p className="m-0 text-sm font-black uppercase tracking-wider text-[#17796f]">{card.theme_title}</p>
        <h2 className="m-0 text-3xl font-black break-words">{card.word}</h2>
        <p className="m-0 text-base italic text-[#4e6667]">{pos ? t(pos[0], pos[1]) : card.part_of_speech}</p>
      </div>
      <dl className="m-0 grid gap-2">
        <div><dt className="text-sm font-black text-[#4e6667]">{t("Meaning", "Arti")}</dt><dd className="m-0 text-lg">{card.meaning}</dd></div>
        <div><dt className="text-sm font-black text-[#4e6667]">{t("Example", "Contoh")}</dt><dd className="m-0 text-lg">“{card.example}”</dd></div>
        <div><dt className="text-sm font-black text-[#4e6667]">{t("Goes with", "Sering dipakai dengan")}</dt><dd className="m-0 text-lg">{card.collocation}</dd></div>
        {card.word_family.length > 0 && (
          <div><dt className="text-sm font-black text-[#4e6667]">{t("Word family", "Keluarga kata")}</dt><dd className="m-0 text-lg">{card.word_family.join(", ")}</dd></div>
        )}
      </dl>
      {card.note_for_indonesian_speakers && (
        <aside className="rounded-xl border-2 border-[#f2a93b] bg-[#fff1d6] p-3">
          <p className="m-0 text-sm font-black">{t("Note for Indonesian speakers", "Catatan untuk penutur bahasa Indonesia")}</p>
          <p className="m-0">{card.note_for_indonesian_speakers}</p>
        </aside>
      )}
    </div>
  );
}

function prompt(t: Say, q: WordQuestion): string {
  if (q.kind === "meaning") return t(`What does “${q.word ?? ""}” mean?`, `Apa arti “${q.word ?? ""}”?`);
  if (q.kind === "gap") return t("Choose the word for the gap.", "Pilih kata untuk bagian yang kosong.");
  return t("Which word completes the phrase?", "Kata mana yang melengkapi frasa ini?");
}

function QuestionView({ q, t, picked, result, busy, onPick }: {
  q: WordQuestion; t: Say; picked: string | null; result: WordAnswer | null; busy: boolean; onPick: (option: string) => void;
}) {
  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-3 border-0 p-0">
      <legend className="mb-1 p-0 text-xl font-black">{prompt(t, q)}</legend>
      {q.text && <p className="m-0 rounded-xl bg-[#f6efe0] p-3 text-lg">{q.text}</p>}
      {q.form_may_change && <p className="m-0 text-sm text-[#4e6667]">{t("The word may change form in the sentence.", "Bentuk kata bisa berubah di dalam kalimat.")}</p>}
      <div className="grid gap-2">
        {q.options.map((option) => {
          const chosen = picked === option;
          const isAnswer = result !== null && option === result.correct_answer;
          const tone = result === null
            ? chosen ? "border-[#0f3d40] bg-[#e8f4f0]" : "border-[#e2d5b8] bg-white"
            : isAnswer ? "border-[#1f9d6b] bg-[#dff5ec]" : chosen ? "border-[#c2412d] bg-[#ffece6]" : "border-[#e2d5b8] bg-white opacity-70";
          return (
            <button key={option} type="button" disabled={busy || result !== null} aria-pressed={chosen} onClick={() => onPick(option)}
              className={`min-h-12 rounded-xl border-2 px-4 py-2 text-left text-base font-bold ${tone} focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0f3d40]`}>
              {option}
            </button>
          );
        })}
      </div>
      {result && (
        <p role="status" className={`m-0 text-lg font-black ${result.correct ? "text-[#1f7a55]" : "text-[#b5462d]"}`}>
          {result.correct ? t("Right!", "Benar!") : t(`Not quite. The answer is “${result.correct_answer}”.`, `Belum tepat. Jawabannya “${result.correct_answer}”.`)}
        </p>
      )}
    </fieldset>
  );
}

export function WordsLive({ lang: lang0, api = LIVE_API }: { lang?: WordsLang; api?: WordsApi }) {
  const [lang, setLangState] = useState<WordsLang>(lang0 ?? "en");
  /* ?lang= in the link wins; otherwise the learner's last choice on this device */
  useEffect(() => {
    const kept = lang0 ? null : savedLang();
    if (kept) queueMicrotask(() => setLangState(kept));
  }, [lang0]);
  const setLang = (l: WordsLang) => {
    setLangState(l);
    try { window.localStorage.setItem(LANG_KEY, l); } catch { /* private mode: the choice lasts this visit */ }
  };
  const t: Say = (en, id) => (lang === "id" ? id : en);
  const [today, setToday] = useState<WordsToday | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [index, setIndex] = useState(0);
  const [showCheck, setShowCheck] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [result, setResult] = useState<WordAnswer | null>(null);
  const [summary, setSummary] = useState<WordsToday["summary"] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [reload, setReload] = useState(0);
  /* new words already done today before this visit, so a refresh still says "New word 4 of 5", not "1 of 2" */
  const [doneBefore, setDoneBefore] = useState(0);

  useEffect(() => {
    let active = true;
    void api.today().then(
      (data) => {
        if (!active) return;
        setToday(data); setItems(itemsOf(data)); setSummary(data.summary);
        setDoneBefore(data.new_words.length ? Math.min(data.summary.learned_today, Math.max(0, data.words_per_day - data.new_words.length)) : 0);
        setIndex(0); setShowCheck(false); setPicked(null); setResult(null); setError(null);
      },
      (e: unknown) => { if (active) setError(e); },
    );
    return () => { active = false; };
  }, [api, reload]);

  const item = items[index];
  const pick = useCallback(async (option: string) => {
    if (!item || busy || result) return;
    setPicked(option); setBusy(true); setError(null);
    try {
      const marked = await api.answer(item.wordId, item.kind, option);
      setResult(marked); setSummary(marked.summary);
    } catch (e) {
      setPicked(null); setError(e);
    } finally {
      setBusy(false);
    }
  }, [api, item, busy, result]);
  const next = () => { setIndex((n) => n + 1); setShowCheck(false); setPicked(null); setResult(null); };

  const newCount = today?.new_words.length ?? 0;
  const reviewCount = today?.reviews.length ?? 0;
  const done = today !== null && index >= items.length;

  return (
    <div className="absolute inset-0 overflow-y-auto bg-[#fffaf0] px-4 py-5 text-[#0f3d40] sm:px-10" lang={lang}>
      <div className="mx-auto flex max-w-[640px] flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link href={ENGLISH_HOME} className="w-fit rounded-lg border border-[#0f3d40] px-4 py-2 font-bold">‹ {t("Back to harbour", "Kembali ke pelabuhan")}</Link>
          <span role="group" aria-label={t("Language", "Bahasa")} className="flex gap-1">
            {(["en", "id"] as const).map((l) => (
              <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)}
                className={`min-h-10 min-w-11 rounded-lg border-2 px-2 font-black ${lang === l ? "border-[#0f3d40] bg-[#0f3d40] text-white" : "border-[#e2d5b8] bg-white"}`}>{l.toUpperCase()}</button>
            ))}
          </span>
        </div>
        <div>
          <p className="mb-1 text-sm font-black uppercase tracking-wider text-[#17796f]">{t("English · Daily words", "Bahasa Inggris · Kata harian")}</p>
          <h1 className="m-0 text-3xl font-black sm:text-4xl">{t("Words", "Kata")}</h1>
        </div>

        {error !== null && (
          <div role="alert" className="rounded-xl border border-[#b5462d] bg-[#ffece6] p-4">
            {errorText(t, error)}
            <button type="button" onClick={() => setReload((n) => n + 1)} className="ml-3 underline">{t("Reload", "Muat ulang")}</button>
          </div>
        )}
        {today === null && error === null && <p role="status">{t("Loading Words…", "Memuat Kata…")}</p>}

        {item && (
          <section className="flex flex-col gap-4 rounded-2xl border-2 border-b-[5px] border-[#0f3d40] bg-white p-4 sm:p-6" aria-live="polite">
            <p className="m-0 text-sm font-black text-[#4e6667]">
              {item.kind === "new"
                ? t(`New word ${doneBefore + index + 1} of ${doneBefore + newCount}`, `Kata baru ${doneBefore + index + 1} dari ${doneBefore + newCount}`)
                : t(`Review ${index - newCount + 1} of ${reviewCount}`, `Ulangan ${index - newCount + 1} dari ${reviewCount}`)}
            </p>
            {item.kind === "new" && !showCheck && (
              <>
                <CardView card={item.card} t={t} />
                <button type="button" onClick={() => setShowCheck(true)} className="min-h-12 rounded-xl bg-[#007f77] px-5 py-2 font-black text-white">{t("Got it, check me", "Paham, uji saya")}</button>
              </>
            )}
            {(item.kind === "review" || showCheck) && (
              <QuestionView q={item.question} t={t} picked={picked} result={result} busy={busy} onPick={(o) => void pick(o)} />
            )}
            {result && item.kind === "review" && (
              <div className="rounded-xl bg-[#f6efe0] p-3">
                <p className="m-0 font-black">{result.card.word} — {result.card.meaning}</p>
                <p className="m-0">“{result.card.example}”</p>
              </div>
            )}
            {result && (
              <button type="button" onClick={next} className="min-h-12 rounded-xl bg-[#007f77] px-5 py-2 font-black text-white">
                {index + 1 < items.length ? t("Next", "Lanjut") : t("Finish", "Selesai")}
              </button>
            )}
          </section>
        )}

        {done && summary && (
          <section className="flex flex-col gap-2 rounded-2xl border-2 border-b-[5px] border-[#0f3d40] bg-white p-5" aria-label={t("Done for today", "Selesai untuk hari ini")}>
            <h2 className="m-0 text-2xl font-black">{items.length ? t("Done for today", "Selesai untuk hari ini") : t("Nothing to do right now", "Belum ada tugas sekarang")}</h2>
            {!items.length && <p className="m-0">{t("No new words or reviews right now. Come back tomorrow.", "Belum ada kata baru atau ulangan sekarang. Kembali lagi besok.")}</p>}
            <p className="m-0 text-lg font-bold">{doneLine(t, summary.learned_today, summary.due_tomorrow)}</p>
            <p className="m-0 text-sm text-[#4e6667]">{t(`${summary.learned_total} of ${summary.words_in_list} words met so far.`, `${summary.learned_total} dari ${summary.words_in_list} kata sudah dipelajari.`)}</p>
            <Link href={ENGLISH_HOME} className="mt-2 w-fit rounded-xl border border-[#0f3d40] px-5 py-2 font-black">{t("Back to harbour", "Kembali ke pelabuhan")}</Link>
          </section>
        )}
      </div>
    </div>
  );
}
