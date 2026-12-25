"use client";

/* The mentor app (25 Dec 2026): what an alumni mentor sees after signing in. One page at /mentor with views in the
 * address (?v=sessions, ?v=session&id=...), so the back button and shared links work. Plan and defaults:
 * design/mentor-app-2026-12/README.md in the vault. */
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import "./mentor.css";
import { api, ApiError, type Lang, type Mentor, t, type T } from "./lib";
import { Btn, cx, Icon, Muted } from "./ui";
import { Welcome } from "./screens/welcome";
import { Setup, Training, AgreementPage } from "./screens/setup";
import { Today } from "./screens/today";
import { SessionsList, SessionPage } from "./screens/sessions";
import { StudentsList, StudentPage } from "./screens/students";
import { Times } from "./screens/times";
import { ProfilePage } from "./screens/profile";
import { LiveHours, LiveHourPage } from "./screens/live";
import { Pay } from "./screens/pay";
import { Help } from "./screens/help";
import { More } from "./screens/more";

export type View =
  | "today" | "setup" | "training" | "agreement" | "sessions" | "session" | "students" | "student" | "times"
  | "profile" | "live" | "live-hour" | "pay" | "help" | "more";
export type Theme = "light" | "dark" | "device";

type Ctx = {
  lang: Lang; setLang: (l: Lang) => void; w: T;
  theme: Theme; setTheme: (t: Theme) => void;
  mentor: Mentor; setMentor: (m: Mentor) => void; reload: () => Promise<void>;
  go: (v: View, id?: string) => void;
  toast: (text: string) => void;
};
const MentorContext = createContext<Ctx | null>(null);
export function useMentor(): Ctx {
  const value = useContext(MentorContext);
  if (!value) throw new Error("useMentor outside the mentor app");
  return value;
}

const NAV: [View, string, string, string][] = [
  ["today", "today", "Today", "Hari ini"],
  ["sessions", "sessions", "Sessions", "Sesi"],
  ["students", "students", "Students", "Siswa"],
  ["times", "times", "Free times", "Waktu luang"],
  ["live", "live", "Live hour", "Live hour"],
  ["pay", "pay", "Sessions and pay", "Sesi dan honor"],
  ["profile", "profile", "Profile", "Profil"],
  ["help", "help", "Help and safety", "Bantuan dan keamanan"],
];
const PHONE_NAV: View[] = ["today", "sessions", "students", "times", "more"];
const PARENT_OF: Partial<Record<View, View>> = { session: "sessions", student: "students", "live-hour": "live",
  training: "setup", agreement: "setup" };

function stored<T extends string>(key: string, fallback: T, allowed: readonly T[]): T {
  if (typeof window === "undefined") return fallback;
  const value = window.localStorage.getItem(key) as T | null;
  return value && allowed.includes(value) ? value : fallback;
}

export function MentorApp({ startLang }: { startLang?: Lang }) {
  const [lang, setLangState] = useState<Lang>(startLang ?? "en");
  const [theme, setThemeState] = useState<Theme>("light");
  const [mentor, setMentor] = useState<Mentor | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "not-mentor" | "left" | "error">("loading");
  const [error, setError] = useState("");
  const [toastText, setToast] = useState("");
  const w = useMemo(() => t(lang), [lang]);
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const view = (params.get("v") as View | null) ?? "today";
  const id = params.get("id") ?? undefined;

  const setLang = (l: Lang) => { setLangState(l); window.localStorage.setItem("mentor-lang", l); };
  const setTheme = (x: Theme) => { setThemeState(x); window.localStorage.setItem("mentor-theme", x); };

  const reload = useCallback(async () => {
    try {
      const me = await api<Mentor>("mentor/me");
      // Saved choices are read once the first answer is back, so the server and browser draw the same first frame.
      if (!startLang) setLangState(stored<Lang>("mentor-lang", "en", ["en", "id"]));
      setThemeState(stored<Theme>("mentor-theme", "light", ["light", "dark", "device"]));
      setMentor(me);
      setState("ready");
    } catch (caught) {
      if (caught instanceof ApiError && caught.code === "mentor_required") setState("not-mentor");
      else if (caught instanceof ApiError && caught.code === "mentor_left") setState("left");
      else { setError(caught instanceof Error ? caught.message : String(caught)); setState("error"); }
    }
  }, [startLang]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reload only sets state after the network answers
  useEffect(() => { void reload(); }, [reload]);
  useEffect(() => { if (!toastText) return; const x = setTimeout(() => setToast(""), 3600); return () => clearTimeout(x); }, [toastText]);
  const first = useRef(true);
  useEffect(() => {
    window.scrollTo({ top: 0 });
    // After the first page, move focus to the new page so screen readers hear the change.
    if (first.current) { first.current = false; return; }
    document.getElementById("mentor-main")?.focus({ preventScroll: true });
  }, [view, id]);

  const hrefFor = useCallback((v: View, next?: string) => {
    const q = new URLSearchParams();
    if (v !== "today") q.set("v", v);
    if (next) q.set("id", next);
    return q.size ? `${pathname}?${q}` : pathname;
  }, [pathname]);
  const go = useCallback((v: View, next?: string) => router.push(hrefFor(v, next)), [hrefFor, router]);

  const shell = (body: ReactNode) => (
    <div className="mt min-h-dvh" data-theme={theme} lang={lang}>{body}</div>
  );
  if (state === "loading") return shell(<p role="status" className="p-10 text-center">{w("Loading", "Memuat")}</p>);
  if (state === "not-mentor") return shell(<Welcome lang={lang} setLang={setLang} onDone={reload} />);
  if (state === "left" || state === "error" || !mentor) {
    return shell(
      <main className="mx-auto flex max-w-[560px] flex-col gap-4 p-8">
        <h1 className="mt-title text-[28px]">{state === "left" ? w("This mentor account is closed", "Akun mentor ini sudah ditutup") : w("We could not open the mentor app", "Kami tidak bisa membuka aplikasi mentor")}</h1>
        <Muted>{state === "left" ? w("If this is a mistake, write to the NextScholar team in your mentor group.", "Jika ini keliru, tulis ke tim NextScholar di grup mentor Anda.") : error}</Muted>
        {state === "error" && <Btn onClick={() => { setState("loading"); void reload(); }}>{w("Try again", "Coba lagi")}</Btn>}
      </main>,
    );
  }

  const ctx: Ctx = { lang, setLang, w, theme, setTheme, mentor, setMentor, reload, go, toast: setToast };
  const gettingReady = mentor.status === "getting_ready";
  const current: View = view === "today" && gettingReady ? "setup" : view;
  let page: ReactNode;
  switch (current) {
    case "setup": page = <Setup />; break;
    case "training": page = <Training />; break;
    case "agreement": page = <AgreementPage />; break;
    case "sessions": page = <SessionsList />; break;
    case "session": page = id ? <SessionPage id={id} /> : <SessionsList />; break;
    case "students": page = <StudentsList />; break;
    case "student": page = id ? <StudentPage id={id} /> : <StudentsList />; break;
    case "times": page = <Times />; break;
    case "profile": page = <ProfilePage />; break;
    case "live": page = <LiveHours />; break;
    case "live-hour": page = id ? <LiveHourPage id={id} /> : <LiveHours />; break;
    case "pay": page = <Pay />; break;
    case "help": page = <Help sessionId={id} />; break;
    case "more": page = <More />; break;
    default: page = <Today />;
  }
  const active = PARENT_OF[current] ?? (current === "setup" ? "today" : current);
  const name = mentor.profile.approved?.name ?? mentor.profile.draft?.name ?? mentor.full_name ?? "";

  return (
    <MentorContext.Provider value={ctx}>
      {shell(
        <div className="flex min-h-dvh">
          <a href="#mentor-main" className="fixed top-3 left-3 z-50 -translate-y-20 rounded-full bg-[var(--mt-ink)] px-4 py-2 text-[14px] font-semibold text-[var(--mt-page)] focus:translate-y-0">
            {w("Skip to content", "Lewati ke isi")}
          </a>
          <nav aria-label={w("Mentor menu", "Menu mentor")} className="sticky top-0 hidden h-dvh w-[248px] flex-none flex-col gap-1 border-r border-[var(--mt-line)] bg-[var(--mt-card)] px-3 py-5 lg:flex">
            <div className="flex flex-col gap-1 px-3 pb-4">
              <span className="mt-title text-[22px] font-semibold">NextScholar</span>
              <span className="text-[13px] font-semibold text-[var(--mt-muted)]">{w("Mentor", "Mentor")}{name ? ` · ${name}` : ""}</span>
            </div>
            {NAV.map(([v, icon, en, idText]) => (
              <Link key={v} href={hrefFor(v === "today" && gettingReady ? "setup" : v)} aria-current={active === v ? "page" : undefined}
                className={cx("mt-press flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border-0 px-3 text-left text-[15px] font-semibold no-underline",
                  active === v ? "bg-[var(--mt-sea)] text-[var(--mt-ink)]" : "bg-transparent text-[var(--mt-muted)] hover:bg-[var(--mt-sea)] hover:text-[var(--mt-ink)]")}>
                <Icon name={icon} />{v === "today" && gettingReady ? w("Getting ready", "Persiapan") : w(en, idText)}
              </Link>
            ))}
            <div className="mt-auto flex flex-col gap-2 px-3 pt-4">
              <LangSwitch />
              <form action="/auth/signout" method="post">
                <button type="submit" className="min-h-10 cursor-pointer border-0 bg-transparent p-0 text-[14px] font-semibold text-[var(--mt-muted)] underline-offset-4 hover:underline">{w("Sign out", "Keluar")}</button>
              </form>
            </div>
          </nav>
          <div className="flex min-w-0 flex-1 flex-col">
            <main id="mentor-main" tabIndex={-1} className="mx-auto box-border flex w-full max-w-[980px] flex-1 flex-col gap-4 px-4 pt-5 pb-28 outline-none sm:px-6 lg:px-10 lg:pt-8 lg:pb-12">
              {mentor.status === "paused" && current !== "help" && (
                <div role="status" className="rounded-xl border border-[var(--mt-gold-edge)] bg-[var(--mt-gold-soft)] px-4 py-3 text-[15px]">
                  {w("Your account is paused, so families can't book you. Sessions already booked still happen.", "Akun Anda sedang dijeda, jadi keluarga tidak bisa memesan Anda. Sesi yang sudah dipesan tetap berjalan.")}
                </div>
              )}
              {page}
            </main>
          </div>
          <nav aria-label={w("Mentor menu", "Menu mentor")} className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-[var(--mt-line)] bg-[var(--mt-card)] pb-[env(safe-area-inset-bottom)] lg:hidden">
            {PHONE_NAV.map((v) => {
              const item = NAV.find((n) => n[0] === v);
              const label = v === "more" ? w("More", "Lainnya") : v === "today" && gettingReady ? w("Steps", "Langkah") : w(item![2], item![3]);
              const on = v === "more" ? ["live", "pay", "profile", "help", "more", "live-hour"].includes(active) : active === v;
              return (
                <Link key={v} href={hrefFor(v === "today" && gettingReady ? "setup" : v)} aria-current={on ? "page" : undefined}
                  className={cx("flex min-h-[60px] cursor-pointer flex-col items-center justify-center gap-1 border-0 bg-transparent px-1 text-[12px] leading-tight font-semibold no-underline",
                    on ? "text-[var(--mt-ink)]" : "text-[var(--mt-muted)]")}>
                  <span className={cx("flex h-7 w-12 items-center justify-center rounded-full", on && "bg-[var(--mt-sea)]")}><Icon name={item ? item[1] : "more"} /></span>
                  <span className="max-w-full truncate">{label}</span>
                </Link>
              );
            })}
          </nav>
          <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 lg:bottom-8">
            {toastText && <div className="mt-fade pointer-events-auto max-w-[480px] rounded-full bg-[var(--mt-ink)] px-5 py-3 text-center text-[15px] font-semibold text-[var(--mt-page)]">{toastText}</div>}
          </div>
        </div>,
      )}
    </MentorContext.Provider>
  );
}

export function LangSwitch() {
  const { lang, setLang, w } = useMentor();
  return (
    <div role="group" aria-label={w("Language", "Bahasa")} className="inline-flex self-start rounded-full border border-[var(--mt-line-strong)] p-[3px]">
      {(["en", "id"] as const).map((l) => (
        <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)}
          className={cx("min-h-9 cursor-pointer rounded-full border-0 px-3 text-[14px] font-semibold",
            lang === l ? "bg-[var(--mt-ink)] text-[var(--mt-page)]" : "bg-transparent text-[var(--mt-muted)]")}>
          {l === "en" ? "English" : "Bahasa"}
        </button>
      ))}
    </div>
  );
}

/** A page's top: a small label line, the title, and an optional line under it. */
export function PageHead({ over, title, sub, action }: { over?: string; title: string; sub?: ReactNode; action?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div className="flex min-w-0 flex-col gap-1">
        {over && <span className="text-[14px] font-semibold text-[var(--mt-muted)]">{over}</span>}
        <h1 className="mt-title m-0 text-[28px] leading-[1.15] font-semibold sm:text-[34px]">{title}</h1>
        {sub && <div className="text-[15px] leading-[1.5] text-[var(--mt-muted)]">{sub}</div>}
      </div>
      {action}
    </header>
  );
}

/** Load data for a screen, with the loading and error states every screen needs. */
export function useLoad<T>(path: string | null, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!path) return;
    let gone = false;
    api<T>(path).then((x) => { if (!gone) { setData(x); setError(""); } }, (e: unknown) => { if (!gone) setError(e instanceof Error ? e.message : String(e)); });
    return () => { gone = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, n, ...deps]);
  return { data, setData, error, again: () => { setError(""); setN((x) => x + 1); } };
}

export function Loading({ error, again }: { error: string; again: () => void }) {
  const { w } = useMentor();
  if (!error) return <p role="status" className="py-8 text-[15px] text-[var(--mt-muted)]">{w("Loading", "Memuat")}</p>;
  return (
    <div role="alert" className="flex flex-col items-start gap-3 rounded-2xl border border-[var(--mt-coral)] bg-[var(--mt-coral-soft)] p-4">
      <span>{error}</span>
      <Btn onClick={again}>{w("Try again", "Coba lagi")}</Btn>
    </div>
  );
}
