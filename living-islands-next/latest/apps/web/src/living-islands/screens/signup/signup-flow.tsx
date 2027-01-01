"use client";

/* ------------------------------------------------------------------------------------------------
 * Sign-up for the invite-only beta, parent first (phase 18, approved by Alvaro on 3 Nov 2026). A calm web page in
 * the brand look (like the parent's view), English with a Bahasa Indonesia switch.
 *   welcome   Sign in with Google, or Use email instead; "I'm a student" goes to ChildAlone
 *   google    the sample account chooser (the invited account, a work account, or a sign-in error)
 *   email     email address -> code: the 6-digit code ("000000" shows the wrong code message in the demo)
 *   invite    the invite code (filled in from the invite link) -> inviteState():
 *             not invited (join the waitlist), expired, revoked, wrong account; sign-in error has its own page
 *   parent    1 of 3: name, verified email, WhatsApp (optional), "I am the parent or legal guardian"
 *   consent   2 of 3: one switch each (learning data required; AI tutor abroad, recordings, monthly report,
 *             marketing off by default) and the privacy notice; nothing is stored yet
 *   child     3 of 3: first name, birth month and year (18+ gets a polite note), track, how the child signs in
 *   done      the child's sign-in details and the consent record (stored now, with the child: familyStore)
 * shortCheck (phase 21): the parent came from the short public maths check. The welcome says the answers are saved,
 * and the last page marks them and shows the rough band first, with "Take the full check inside the app" (onFullCheck).
 * Then "Continue as {child}" hands over to the student's first visit (onChildStart), or the parent dashboard.
 * In the app: Google or email sign-in, then POST /onboarding/accept-invitation with `invitation_code`; the
 * parent account, consent record and child account are // NEW.
 * ---------------------------------------------------------------------------------------------- */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { words, type Lang } from "../parent/parent-data";
import { ChildAlone } from "./child-alone";
import { ParentDashboard } from "./parent-dashboard";
import { RoughBandCard } from "../start/short-check-flow";
import { shortCheckStore, useShortCheck } from "../start/short-check-store";
import { PrivacyNotice } from "./privacy-notice";
import { B, ConsentSwitch, Frame, Head, RecordCard, monthNames, type Dev } from "./signup-parts";
import {
  CONSENTS, ageBand, tooYoung, defaultChoices, inviteState, isEmail, isSixDigits, isWhatsApp, maskEmail, normalizeCode, setChoice,
  type ChildSignIn, type Choices, type ConsentRecord, type InviteState,
} from "./signup-rules";
import {
  SAMPLE_ACCOUNTS, SAMPLE_CHILD, SAMPLE_CODES, SAMPLE_INVITES, SAMPLE_PARENT, childCode, familyStore, type Track,
} from "./signup-store";
import { useInitialDev } from "../misc/stage-layer";
import { now, today as appToday } from "../../lib/dates";
import { MIN_AGE } from "../../billing/pay-rules";
import { planStore } from "../../billing/plan-store";

export type SignupStart =
  | "welcome" | "google" | "email" | "code" | "invite" | "not-invited" | "expired" | "revoked" | "wrong-account" | "error"
  | "parent" | "consent" | "privacy" | "child" | "child-18" | "done" | "child-alone" | "dashboard";

export interface SignupFlowProps {
  start: SignupStart;
  lang?: Lang;
  onClose: () => void;
  /** "Continue as {child}": the student's first visit, with the name and track prefilled and the parent linked. */
  onChildStart: (c: { name: string; track: Track; parent: string }) => void;
  /** "Try a demo" from ChildAlone: the first visit with nothing saved. */
  onDemo: () => void;
  /** Targets: "interest" (Join the waitlist). */
  onAction?: (t: string) => string | void;
  /** Today, for the age check and the consent time (default: now). */
  today?: Date;
  /** Came from the short public check: its answers are in shortCheckStore (phase 21). */
  shortCheck?: boolean;
  /** "Take the full check inside the app" under the rough band. */
  onFullCheck?: () => void;
}

type Step = "welcome" | "google" | "email" | "code" | "invite" | "bad" | "error" | "parent" | "consent" | "privacy" | "child" | "done";
type Bad = Exclude<InviteState, "ok" | "empty">;
interface Acct { name: string; email: string; via: "google" | "email-code" }

const SAMPLE_ACCT: Acct = { name: SAMPLE_PARENT.name, email: SAMPLE_PARENT.email, via: "google" }; // NEW

/** Reviewer notes beside the phone (English only: for the team, not the parent). */
const NOTES: Record<Step, { title: string; items: string[] }> = {
  welcome: { title: "Invite-only, parent first", items: ["The parent signs up first: Indonesian law (UU PDP, PP Tunas) needs a parent's verified consent before a child's data is stored.", "Continue with Google, or email with a 6-digit code.", "\"I'm a student\" shows the ask-a-parent page."] },
  google: { title: "Sample sign-in", items: ["Stand-in for the real Google sign-in.", "The first account is the one the invite went to. The work account shows \"wrong account\". The last line shows the sign-in error."] },
  email: { title: "Email instead of Google", items: ["For parents without a Google account.", "Next screen: a 6-digit code."] },
  code: { title: "The 6-digit code", items: ["Any 6 digits work in the demo.", "000000 shows the wrong-code message."] },
  invite: { title: "The invite code", items: ["Filled in from the invite link; the parent can type it too. Sent to William's onboarding as invitation_code.", `Try ${SAMPLE_CODES.unknown} (not invited), ${SAMPLE_CODES.expired} (expired) or ${SAMPLE_CODES.revoked} (revoked).`] },
  bad: { title: "When the invite doesn't work", items: ["Not invited: join the waitlist.", "Expired or revoked: ask for a new invite.", "Wrong account: shows who you are signed in as, and a masked email of who the invite went to."] },
  error: { title: "Sign-in error", items: ["Google or the email code failed. Nothing was saved; try again."] },
  parent: { title: "1 of 3: the parent", items: ["Email comes verified from the sign-in.", "WhatsApp is optional (for reminders and the monthly report, if turned on).", "The parent or guardian tick is required."] },
  consent: { title: "2 of 3: consent, one switch each", items: ["Learning data is required. Trying to turn it off explains why and offers to leave sign-up.", "Every optional switch starts off, so each yes is the parent's own choice. Marketing is off by default.", "The AI tutor line says plainly that data goes to a company outside Indonesia.", "Nothing is stored until the child is added."] },
  privacy: { title: "The privacy notice", items: ["Draft text for the beta, in English and Bahasa Indonesia (EN / ID switch).", "Needs a check by a lawyer before launch."] },
  child: { title: "3 of 3: the child", items: ["Only birth month and year: a neutral age question.", "Under 13 and 13 to 17 take the same path, because the parent has already agreed.", "18 or older gets a polite note: NextScholar is for school students.", "Sign-in: the child's own Google account, an email (6-digit code each time), or a code the parent makes."] },
  done: { title: "The child's sign-in details", items: ["The consent record (who, when, which switches, notice version) is stored now, together with the child.", "Continue as the child opens the student's first visit with the name filled in and no parent step."] },
};

export function SignupFlow(props: SignupFlowProps) {
  const [view, setView] = useState<"flow" | "alone" | "dash">("flow");
  useLayoutEffect(() => { setView(props.start === "child-alone" ? "alone" : props.start === "dashboard" ? "dash" : "flow"); }, [props.start]);
  if (view === "alone") return <ChildAlone onClose={props.onClose} onDemo={props.onDemo} />;
  if (view === "dash") return <ParentDashboard lang={props.lang} today={props.today} onClose={props.onClose} onOpenChild={props.onChildStart} />;
  return <Flow {...props} onDash={() => setView("dash")} onAlone={() => setView("alone")} />;
}

function Flow({ start, lang: lang0, onClose, onChildStart, onAction, today: today0, onDash, onAlone, shortCheck, onFullCheck }: SignupFlowProps & { onDash: () => void; onAlone: () => void }) {
  const [lang, setLang] = useState<Lang>(lang0 ?? "en");
  const [dev, setDev] = useState<Dev>(useInitialDev<Dev>("phone"));
  const [step, setStep] = useState<Step>("welcome");
  const [back, setBack] = useState<Step>("consent");
  const [toast, setToast] = useState("");
  const [acct, setAcct] = useState<Acct | null>(null);
  const [email, setEmail] = useState(SAMPLE_PARENT.email);
  const [code, setCode] = useState("");
  const [codeErr, setCodeErr] = useState("");
  const [inv, setInv] = useState(SAMPLE_CODES.ok);
  const [bad, setBad] = useState<Bad>("not-invited");
  const [pName, setPName] = useState("");
  const [pWa, setPWa] = useState("");
  const [guardian, setGuardian] = useState(false);
  const [tried, setTried] = useState(false);
  const [choices, setChoices] = useState<Choices>(defaultChoices);
  const [lockMsg, setLockMsg] = useState(false);
  const [cName, setCName] = useState("");
  const [month, setMonth] = useState(0);
  const [year, setYear] = useState(0);
  const [track, setTrack] = useState<Track>("sec1");
  const [signIn, setSignIn] = useState<ChildSignIn>("google");
  const [login, setLogin] = useState("");
  const [rec, setRec] = useState<ConsentRecord | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const today = today0 ?? appToday(); /* audit F-05: the app's one today (lib/dates) */
  const w = words(lang);

  /* Open where the Demo menu asks, with the steps before it filled in with the sample parent. */
  useLayoutEffect(() => {
    setLang(lang0 ?? "en"); setTried(false); setCodeErr(""); setLockMsg(false); setRec(null);
    const s = start;
    const signed = !["welcome", "google", "email", "code", "error"].includes(s);
    setAcct(signed ? (s === "wrong-account" ? { name: SAMPLE_ACCOUNTS[1]!.name, email: SAMPLE_ACCOUNTS[1]!.email, via: "google" } : SAMPLE_ACCT) : null);
    setInv(s === "not-invited" ? SAMPLE_CODES.unknown : s === "expired" ? SAMPLE_CODES.expired : s === "revoked" ? SAMPLE_CODES.revoked : SAMPLE_CODES.ok);
    const past = ["consent", "privacy", "child", "child-18", "done"].includes(s);
    setPName(past || s === "parent" ? SAMPLE_PARENT.name : ""); setPWa(past ? SAMPLE_PARENT.whatsapp : ""); setGuardian(past);
    setChoices(past ? { ...defaultChoices(), aiTutor: true, monthlyReport: true } : defaultChoices());
    setCName(s === "child-18" ? "Rani" : s === "done" ? SAMPLE_CHILD.name : "");
    setMonth(s === "child-18" ? 3 : s === "done" ? SAMPLE_CHILD.month : 0);
    setYear(s === "child-18" ? today.getFullYear() - 19 : s === "done" ? SAMPLE_CHILD.year : 0);
    setTrack("sec1"); setSignIn("google"); setLogin(s === "done" ? SAMPLE_CHILD.login : "");
    if (s === "not-invited" || s === "expired" || s === "revoked" || s === "wrong-account") { setBad(s); setStep("bad"); }
    else if (s === "child-18") setStep("child");
    else if (s === "privacy") { setBack("consent"); setStep("privacy"); }
    else if (s === "done") {
      setRec(familyStore.finishSignup(SAMPLE_PARENT, SAMPLE_CHILD, { ...defaultChoices(), aiTutor: true, monthlyReport: true }, lang0 ?? "en", today));
      setStep("done");
    } else setStep(s as Step);
    closeRef.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start, lang0]);

  useEffect(() => { scrollRef.current?.scrollTo({ top: 0 }); setTried(false); }, [step]);
  /* the account exists now: mark the short check's saved answers (nothing about them showed before this) */
  useEffect(() => { if (step === "done" && shortCheck) shortCheckStore.unlock(); }, [step, shortCheck]);
  const sc = useShortCheck();
  const rough = shortCheck && step === "done" ? sc.result : null;
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(""), 2800); return () => clearTimeout(t); }, [toast]);

  const go = (s: Step) => setStep(s);
  const signInAs = (a: Acct) => { setAcct(a); go("invite"); };
  const checkInvite = () => {
    const st = inviteState(inv, acct?.email ?? "", SAMPLE_INVITES, today);
    if (st === "empty") { setTried(true); return; }
    setInv(normalizeCode(inv));
    if (st === "ok") { setPName((n) => n || acct?.name || ""); go("parent"); return; }
    setBad(st); go("bad");
  };
  const leave = () => { setToast(w.t("You left sign-up. Nothing was saved.", "Anda keluar dari pendaftaran. Tidak ada yang disimpan.")); setAcct(null); setChoices(defaultChoices()); go("welcome"); };

  const parentEmail = acct?.email ?? SAMPLE_PARENT.email;
  const childLogin = signIn === "code" ? childCode(cName || "Student") : login.trim().toLowerCase();
  const band = month && year ? ageBand(month, year, today) : null;

  let page: ReactNode;
  let tag = "";
  if (step === "welcome") {
    page = (
      <main className={B.main}>
        {shortCheck && (
          <section className={B.soft} aria-label={w.t("Your maths check", "Cek matematika Anda")}>
            <p><b>{w.t("Your maths check answers are saved.", "Jawaban cek matematika sudah tersimpan.")}</b> {w.t("Create the account and the rough band shows at the end.", "Buat akun, dan perkiraan hasilnya muncul di akhir.")}</p>
          </section>
        )}
        <section className={B.card}>
          <span className={B.eye}>{w.t("Invite-only beta", "Beta khusus undangan")}</span>
          <h1 className={B.h1}>{w.t("Welcome to NextScholar", "Selamat datang di NextScholar")}</h1>
          <p>{w.t("Practise for the ASEAN Scholarship with the scholars who went first.", "Latihan untuk Beasiswa ASEAN bersama para penerima beasiswa yang lebih dulu berhasil.")}</p>
          <p>{w.t("A parent or guardian sets up the account first, then adds their child. It takes about 3 minutes.", "Orang tua atau wali membuat akun terlebih dahulu, lalu menambahkan anaknya. Hanya sekitar 3 menit.")}</p>
          <button className={B.btnWide} type="button" onClick={() => go("google")}>{w.t("Continue with Google", "Lanjutkan dengan Google")}</button>
          <div className={B.divider}>{w.t("or", "atau")}</div>
          <button className={B.btnGWide} type="button" onClick={() => go("email")}>{w.t("Use email instead", "Pakai email saja")}</button>
          <p className={B.fine}>{w.t("Use the account your invite was sent to.", "Gunakan akun yang menerima undangan Anda.")}</p>
        </section>
        <section className={B.soft}>
          <p>{w.t("Not invited yet?", "Belum diundang?")} <button type="button" className={B.link} onClick={() => onAction?.("interest")}>{w.t("Join the waitlist", "Masuk daftar tunggu")}</button></p>
          <p>{w.t("Are you a student? Ask a parent to sign up first. They add you in about 3 minutes.", "Kamu pelajar? Minta orang tua mendaftar dulu. Mereka bisa menambahkanmu dalam sekitar 3 menit.")} <button type="button" className={B.link} onClick={onAlone}>{w.t("Send this page to my parent", "Kirim halaman ini ke orang tuaku")}</button></p>
        </section>
      </main>
    );
  } else if (step === "google") {
    const row = "flex w-full cursor-pointer items-center gap-3 border-0 border-b border-[#e4e1d8] bg-white px-1 py-3 text-left text-[#0f3d40] last:border-b-0 hover:bg-[#fbfaf7]";
    page = (
      <main className={B.main}>
        <section className={B.card}>
          <span className={B.eye}>{w.t("Sample sign-in", "Contoh masuk")}</span>
          <h1 className={B.h1}>{w.t("Choose an account", "Pilih akun")}</h1>
          <p>{w.t("to continue to NextScholar", "untuk lanjut ke NextScholar")}</p>
          <div className="flex flex-col">
            {SAMPLE_ACCOUNTS.map((a) => (
              <button key={a.email} type="button" className={row} onClick={() => signInAs({ ...a, name: SAMPLE_PARENT.name, via: "google" })}>
                <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-[#e6f0ef] font-bold text-[#0f3d40]">R</span>
                <span className="flex min-w-0 flex-col"><b className="text-[15px] font-bold">{a.name}</b><span className="truncate text-[13px] font-bold text-[#4e6667]">{a.email}</span></span>
              </button>
            ))}
            <button type="button" className={row} onClick={() => go("error")}>
              <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-[#f2f0e9] text-[18px] font-bold text-[#4e6667]">!</span>
              <span className="text-[14px] font-bold text-[#4e6667]">{w.t("Demo: sign-in fails", "Demo: gagal masuk")}</span>
            </button>
          </div>
          <button className={B.link} type="button" onClick={() => go("welcome")}>{w.t("Back", "Kembali")}</button>
        </section>
      </main>
    );
  } else if (step === "email") {
    const ok = isEmail(email);
    page = (
      <main className={B.main}>
        <section className={B.card}>
          <h1 className={B.h1}>{w.t("Sign in with email", "Masuk dengan email")}</h1>
          <p>{w.t("We'll send a 6-digit code to this address.", "Kami akan mengirim kode 6 angka ke alamat ini.")}</p>
          <label className={B.fld}>{w.t("Your email", "Email Anda")}<input className={B.input} type="email" value={email} autoComplete="email" aria-invalid={(tried && !ok) || undefined} aria-describedby={tried && !ok ? "su-email-err" : undefined} onChange={(e) => setEmail(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") (ok ? go("code") : setTried(true)); }} /></label>
          {tried && !ok && <p id="su-email-err" className={B.err} role="alert">{w.t("Please check the email address.", "Mohon periksa alamat email.")}</p>}
          <div className={B.row}>
            <button className={B.btn} type="button" onClick={() => (ok ? (setCode(""), setCodeErr(""), go("code")) : setTried(true))}>{w.t("Send code", "Kirim kode")}</button>
            <button className={B.btnG} type="button" onClick={() => go("welcome")}>{w.t("Back", "Kembali")}</button>
          </div>
        </section>
      </main>
    );
  } else if (step === "code") {
    const submit = () => {
      if (!isSixDigits(code)) { setCodeErr(w.t("The code has 6 numbers.", "Kodenya terdiri dari 6 angka.")); return; }
      if (code.trim() === "000000") { setCodeErr(w.t("That code isn't right. Check the newest email, or send a new code.", "Kode itu salah. Periksa email terbaru, atau kirim kode baru.")); return; }
      signInAs({ name: "", email: email.trim().toLowerCase(), via: "email-code" });
    };
    page = (
      <main className={B.main}>
        <section className={B.card}>
          <h1 className={B.h1}>{w.t("Check your email", "Periksa email Anda")}</h1>
          <p>{w.t("We sent a 6-digit code to ", "Kami mengirim kode 6 angka ke ")}<b>{email.trim()}</b>{w.t(". It works for 10 minutes.", ". Kode berlaku 10 menit.")}</p>
          <label className={B.fld}>{w.t("6-digit code", "Kode 6 angka")}
            <input className={`${B.input} text-center font-mono text-[24px]! tracking-[.4em]`} inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} aria-invalid={!!codeErr || undefined} aria-describedby={codeErr ? "su-code-err" : undefined}
              onChange={(e) => { setCode(e.target.value.replace(/\D/g, "")); setCodeErr(""); }} onKeyDown={(e) => { if (e.key === "Enter") submit(); }} placeholder="______" />
          </label>
          {codeErr && <p id="su-code-err" className={B.err} role="alert">{codeErr}</p>}
          <div className={B.row}>
            <button className={B.btn} type="button" onClick={submit}>{w.t("Continue", "Lanjut")}</button>
            <button className={B.btnG} type="button" onClick={() => { setCode(""); setCodeErr(""); setToast(w.t("A new code is on its way.", "Kode baru sedang dikirim.")); }}>{w.t("Send a new code", "Kirim kode baru")}</button>
          </div>
          <button className={B.link} type="button" onClick={() => go("email")}>{w.t("Use a different email", "Pakai email lain")}</button>
        </section>
      </main>
    );
  } else if (step === "invite") {
    page = (
      <main className={B.main}>
        <section className={B.card}>
          <span className={B.eye}>{w.t("Signed in as ", "Masuk sebagai ")}{acct?.email}</span>
          <h1 className={B.h1}>{w.t("Enter your invite code", "Masukkan kode undangan")}</h1>
          <p>{w.t("It's in your invite email. We filled it in from your invite link.", "Kode ada di email undangan Anda. Kami sudah mengisinya dari tautan undangan.")}</p>
          <label className={B.fld}>{w.t("Invite code", "Kode undangan")}
            <input className={`${B.input} font-mono text-[18px]! uppercase tracking-[.08em]`} id="invitation_code" name="invitation_code" value={inv} aria-invalid={(tried && !normalizeCode(inv)) || undefined} aria-describedby={tried && !normalizeCode(inv) ? "su-inv-err" : undefined} placeholder="NS-XXXX-XXXX" autoCapitalize="characters" spellCheck={false}
              onChange={(e) => setInv(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") checkInvite(); }} />
          </label>
          {tried && !normalizeCode(inv) && <p id="su-inv-err" className={B.err} role="alert">{w.t("Please type the code from your invite.", "Mohon ketik kode dari undangan Anda.")}</p>}
          <div className={B.row}>
            <button className={B.btn} type="button" onClick={checkInvite}>{w.t("Continue", "Lanjut")}</button>
            <button className={B.btnG} type="button" onClick={() => { setAcct(null); go("welcome"); }}>{w.t("Sign out", "Keluar")}</button>
          </div>
        </section>
      </main>
    );
  } else if (step === "bad") {
    const inviteTo = SAMPLE_INVITES.find((i) => i.code === normalizeCode(inv))?.email ?? "";
    const txt = {
      "not-invited": { h: w.t("We couldn't find that invite", "Undangan itu tidak ditemukan"), p: w.t("Check the code in your invite email. No invite yet? Join the waitlist and we'll tell you when a place opens.", "Periksa kode di email undangan Anda. Belum punya undangan? Masuk daftar tunggu, nanti kami kabari saat ada tempat.") },
      expired: { h: w.t("This invite has expired", "Undangan ini sudah kedaluwarsa"), p: w.t("Invites work for a few weeks. Reply to the invite email and we'll send you a new one.", "Undangan berlaku beberapa minggu. Balas email undangan, nanti kami kirim yang baru.") },
      revoked: { h: w.t("This invite is no longer active", "Undangan ini sudah tidak aktif"), p: w.t("The NextScholar team has cancelled it. If you think this is a mistake, reply to the invite email.", "Tim NextScholar telah membatalkannya. Jika menurut Anda ini keliru, balas email undangan.") },
      "wrong-account": { h: w.t("This invite was sent to another account", "Undangan ini dikirim ke akun lain"), p: w.t(`You're signed in as ${acct?.email ?? ""}. This invite was sent to ${maskEmail(inviteTo)}.`, `Anda masuk sebagai ${acct?.email ?? ""}. Undangan ini dikirim ke ${maskEmail(inviteTo)}.`) },
    }[bad];
    page = (
      <main className={B.main}>
        <section className={B.card}>
          <span className={B.eye}>{w.t("Invite code ", "Kode undangan ")}{normalizeCode(inv)}</span>
          <h1 className={B.h1}>{txt.h}</h1>
          <p>{txt.p}</p>
          <div className={B.row}>
            {bad === "wrong-account" ? (
              <>
                <button className={B.btn} type="button" onClick={() => go("google")}>{w.t("Switch account", "Ganti akun")}</button>
                <button className={B.btnG} type="button" onClick={() => go("email")}>{w.t("Use email instead", "Pakai email saja")}</button>
              </>
            ) : (
              <>
                <button className={B.btn} type="button" onClick={() => { setInv(""); go("invite"); }}>{w.t("Try another code", "Coba kode lain")}</button>
                <button className={B.btnG} type="button" onClick={() => onAction?.("interest")}>{w.t("Join the waitlist", "Masuk daftar tunggu")}</button>
              </>
            )}
          </div>
        </section>
      </main>
    );
  } else if (step === "error") {
    page = (
      <main className={B.main}>
        <section className={B.card}>
          <h1 className={B.h1}>{w.t("Sign-in didn't work", "Gagal masuk")}</h1>
          <p>{w.t("Something went wrong while signing in. Nothing was saved. Please try again.", "Ada masalah saat masuk. Tidak ada yang disimpan. Silakan coba lagi.")}</p>
          <div className={B.row}>
            <button className={B.btn} type="button" onClick={() => go("google")}>{w.t("Try again", "Coba lagi")}</button>
            <button className={B.btnG} type="button" onClick={() => go("email")}>{w.t("Use email instead", "Pakai email saja")}</button>
          </div>
        </section>
      </main>
    );
  } else if (step === "parent") {
    tag = w.t("Step 1 of 3", "Langkah 1 dari 3");
    const nameOk = pName.trim().length > 1, waOk = isWhatsApp(pWa);
    const next = () => { if (nameOk && waOk && guardian) go("consent"); else setTried(true); };
    page = (
      <main className={B.main}>
        <section className={B.card}>
          <span className={B.eye}>{w.t("About you", "Tentang Anda")}</span>
          <h1 className={B.h1}>{w.t("Your details", "Data Anda")}</h1>
          <label className={B.fld}>{w.t("Your full name", "Nama lengkap Anda")}<input className={B.input} value={pName} autoComplete="name" aria-invalid={(tried && !nameOk) || undefined} aria-describedby={tried && !nameOk ? "su-pname-err" : undefined} onChange={(e) => setPName(e.target.value)} /></label>
          {tried && !nameOk && <p id="su-pname-err" className={B.err} role="alert">{w.t("Please add your name.", "Mohon isi nama Anda.")}</p>}
          <label className={B.fld}>
            <span className="flex items-center justify-between gap-2">{w.t("Email", "Email")}<span className={B.ok}>✓ {acct?.via === "email-code" ? w.t("Verified with a code", "Terverifikasi lewat kode") : w.t("Verified with Google", "Terverifikasi lewat Google")}</span></span>
            <input className={B.input} value={parentEmail} readOnly />
          </label>
          <label className={B.fld}>
            <span>{w.t("WhatsApp number", "Nomor WhatsApp")} <span className="font-bold text-[#4e6667]">{w.t("(optional)", "(opsional)")}</span></span>
            <input className={B.input} value={pWa} inputMode="tel" aria-invalid={(tried && !waOk) || undefined} aria-describedby={tried && !waOk ? "su-wa-err" : undefined} autoComplete="tel" placeholder="0812 3456 7890" onChange={(e) => setPWa(e.target.value)} />
            <span className="text-[13px] font-bold text-[#4e6667]">{w.t("Only for messages you choose on the next page.", "Hanya untuk pesan yang Anda pilih di halaman berikutnya.")}</span>
          </label>
          {tried && !waOk && <p id="su-wa-err" className={B.err} role="alert">{w.t("That number doesn't look right. Try 0812... or +62...", "Nomor itu sepertinya salah. Coba 0812... atau +62...")}</p>}
          <label className={`flex min-h-11 cursor-pointer items-start gap-[10px] rounded-[12px] px-1 py-1 text-[15px] font-bold leading-[1.4] ${tried && !guardian ? "bg-[#fff1ea] px-[10px]! py-2! text-[#8a3418]" : "text-[#0f3d40]"}`}>
            <input type="checkbox" className="mt-[2px] h-5 w-5 flex-none accent-[#1b7f88] in-[[data-compact]]:h-6 in-[[data-compact]]:w-6" checked={guardian} aria-invalid={(tried && !guardian) || undefined} aria-describedby={tried && !guardian ? "su-guardian-err" : undefined} onChange={(e) => setGuardian(e.target.checked)} />
            {w.t("I am the parent or legal guardian of the child I will add.", "Saya orang tua atau wali sah dari anak yang akan saya tambahkan.")}
          </label>
          {tried && !guardian && <p id="su-guardian-err" className={B.err} role="alert">{w.t("Please tick this box to go on. Only a parent or legal guardian can add a child.", "Mohon centang kotak ini untuk lanjut. Hanya orang tua atau wali sah yang bisa menambahkan anak.")}</p>}
          <div className={B.row}><button className={B.btn} type="button" onClick={next}>{w.t("Next", "Berikutnya")}</button></div>
        </section>
      </main>
    );
  } else if (step === "consent") {
    tag = w.t("Step 2 of 3", "Langkah 2 dari 3");
    const toggle = (k: (typeof CONSENTS)[number]["key"]) => {
      if (CONSENTS.find((c) => c.key === k)?.required) { setLockMsg(true); return; }
      setChoices((c) => setChoice(c, k, !c[k]));
    };
    page = (
      <main className={B.main}>
        <section className={B.card}>
          <span className={B.eye}>{w.t("Your choices", "Pilihan Anda")}</span>
          <h1 className={B.h1}>{w.t("What may NextScholar do with your child's data?", "Apa yang boleh dilakukan NextScholar dengan data anak Anda?")}</h1>
          <p>{w.t("Choose each one. You can change them any time on your parent dashboard.", "Pilih satu per satu. Anda bisa mengubahnya kapan saja di dasbor orang tua.")}</p>
          <div className="flex flex-col">
            {CONSENTS.map((c) => (
              <div key={c.key} className="contents">
                <ConsentSwitch w={w} k={c.key} on={choices[c.key]} child="" onToggle={() => toggle(c.key)} lockedNote={w.t("Can't be turned off. Without it, NextScholar can't work.", "Tidak bisa dimatikan. Tanpa ini, NextScholar tidak bisa berjalan.")} />
                {c.required && lockMsg && (
                <div className={`${B.soft} mb-2 border-[#f2d49b]! bg-[#fff7e6]!`} role="alert">
                  <p>{w.t("NextScholar needs learning data to show lessons, practice and reports. If you don't agree, you can leave sign-up. Nothing has been saved.", "NextScholar memerlukan data belajar untuk menampilkan pelajaran, latihan, dan laporan. Jika Anda tidak setuju, Anda bisa keluar dari pendaftaran. Belum ada yang disimpan.")}</p>
                  <div className={B.row}>
                    <button className={B.btnG} type="button" onClick={() => setLockMsg(false)}>{w.t("Keep it on", "Tetap nyala")}</button>
                    <button className={B.link} type="button" onClick={leave}>{w.t("Leave sign-up", "Keluar dari pendaftaran")}</button>
                  </div>
                </div>
                )}
              </div>
            ))}
          </div>
          <button className={B.link} type="button" onClick={() => { setBack("consent"); go("privacy"); }}>{w.t("Read the privacy notice (Bahasa Indonesia and English)", "Baca pemberitahuan privasi (Bahasa Indonesia dan Inggris)")}</button>
          <div className={B.row}>
            <button className={B.btn} type="button" onClick={() => go("child")}>{w.t("Agree and continue", "Setuju dan lanjut")}</button>
            <button className={B.btnG} type="button" onClick={() => go("parent")}>{w.t("Back", "Kembali")}</button>
          </div>
          <p className={B.fine}>{w.t("We save your choices, with the date and time, when you add your child.", "Pilihan Anda disimpan, dengan tanggal dan jam, saat Anda menambahkan anak.")}</p>
        </section>
      </main>
    );
  } else if (step === "privacy") {
    page = <PrivacyNotice w={w} onBack={() => go(back)} />;
  } else if (step === "child") {
    tag = w.t("Step 3 of 3", "Langkah 3 dari 3");
    const yNow = today.getFullYear();
    const years = Array.from({ length: 16 }, (_, i) => yNow - 5 - i);
    const nameOk = cName.trim().length > 0;
    const loginOk = signIn === "code" || (isEmail(login) && login.trim().toLowerCase() !== parentEmail.toLowerCase());
    const young = band === "under13" && tooYoung(month, year, today);
    const ageOk = (band === "under13" || band === "13to17") && !young;
    const finish = () => {
      if (!nameOk || !ageOk || !loginOk) { setTried(true); return; }
      const parent = { name: pName.trim() || SAMPLE_PARENT.name, email: parentEmail, whatsapp: pWa.trim(), verifiedWith: acct?.via ?? "google" };
      setRec(familyStore.finishSignup(parent, { name: cName.trim(), month, year, track, signIn, login: childLogin }, choices, lang, now()));
      planStore.newFamily();
      go("done");
    };
    const sel = `${B.input} cursor-pointer`;
    const pick = (cur: boolean) => ({ role: "radio" as const, "aria-checked": cur, className: B.pick });
    page = (
      <main className={B.main}>
        <section className={B.card}>
          <span className={B.eye}>{w.t("Your child", "Anak Anda")}</span>
          <h1 className={B.h1}>{w.t("Add your child", "Tambahkan anak Anda")}</h1>
          <label className={B.fld}>{w.t("Child's first name", "Nama depan anak")}<input className={B.input} value={cName} maxLength={20} aria-invalid={(tried && !nameOk) || undefined} aria-describedby={tried && !nameOk ? "su-cname-err" : undefined} onChange={(e) => setCName(e.target.value)} /></label>
          {tried && !nameOk && <p id="su-cname-err" className={B.err} role="alert">{w.t("Please add your child's first name.", "Mohon isi nama depan anak.")}</p>}
          <fieldset className="m-0 flex flex-col gap-1 border-0 p-0">
            <legend className="mb-1 p-0 text-[13px] font-bold text-[#0f3d40]">{w.t("When was your child born?", "Kapan anak Anda lahir?")}</legend>
            <div className="grid grid-cols-[1.4fr_1fr] gap-2">
              <select className={sel} aria-label={w.t("Birth month", "Bulan lahir")} value={month} onChange={(e) => setMonth(Number(e.target.value))}>
                <option value={0}>{w.t("Month", "Bulan")}</option>
                {monthNames(lang).map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
              </select>
              <select className={sel} aria-label={w.t("Birth year", "Tahun lahir")} value={year} onChange={(e) => setYear(Number(e.target.value))}>
                <option value={0}>{w.t("Year", "Tahun")}</option>
                {years.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
            <span className="text-[13px] font-bold text-[#4e6667]">{w.t("Only month and year. We use it to check NextScholar is right for your child.", "Hanya bulan dan tahun. Kami memakainya untuk memastikan NextScholar cocok untuk anak Anda.")}</span>
          </fieldset>
          {band === "18plus" && (
            <div className={`${B.soft} border-[#f2d49b]! bg-[#fff7e6]!`} role="status">
              <p><b>{w.t("NextScholar is for school students", "NextScholar untuk pelajar sekolah")}</b></p>
              <p>{w.t("It looks like your child is 18 or older. NextScholar prepares students in primary and lower secondary school for the Sec 1 and Sec 3 entry, so we can't add this account. If the date is wrong, please change it.", "Sepertinya anak Anda berusia 18 tahun atau lebih. NextScholar menyiapkan pelajar SD dan SMP untuk masuk Sec 1 dan Sec 3, jadi akun ini tidak bisa kami tambahkan. Jika tanggalnya salah, silakan ubah.")}</p>
            </div>
          )}
          {young && <p className={B.err} role="alert">{w.t(`Students must be at least ${MIN_AGE}, so we can't add this child yet. If the date is wrong, please change it.`, `Siswa minimal berusia ${MIN_AGE} tahun, jadi anak ini belum bisa kami tambahkan. Jika tanggalnya salah, silakan ubah.`)}</p>}
          {band === "future" && <p className={B.err} role="alert">{w.t("That date is in the future. Please check the month and year.", "Tanggal itu belum terjadi. Mohon periksa bulan dan tahunnya.")}</p>}
          {tried && !band && <p className={B.err} role="alert">{w.t("Please choose the birth month and year.", "Mohon pilih bulan dan tahun lahir.")}</p>}
          {/* T4-34: an 18+ date leaves nothing else to fill in, so the rest of the form greys out until the date changes */}
          <fieldset disabled={band === "18plus"} className="m-0 flex min-w-0 flex-col gap-3 border-0 p-0 disabled:opacity-45">
          <div className="flex flex-col gap-1">
            <span className="text-[13px] font-bold text-[#0f3d40]">{w.t("Which entry are they preparing for?", "Persiapan masuk yang mana?")}</span>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={w.t("Track", "Jalur")}>
              <button type="button" {...pick(track === "sec1")} onClick={() => setTrack("sec1")}><b>{w.t("Sec 1 entry", "Jalur masuk Sec 1")}</b><small>{w.t("In Grade 6 (SD kelas 6) now", "Sekarang di SD kelas 6")}</small></button>
              <button type="button" {...pick(track === "sec3")} onClick={() => setTrack("sec3")}><b>{w.t("Sec 3 entry", "Jalur masuk Sec 3")}</b><small>{w.t("In Grade 8 (SMP kelas 8) now. Lessons come later in the beta.", "Sekarang di SMP kelas 8. Materinya menyusul di masa beta.")}</small></button>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-bold text-[#0f3d40]">{w.t(`How will ${cName.trim() || "your child"} sign in?`, `Bagaimana ${cName.trim() || "anak Anda"} akan masuk?`)}</span>
            <div className="flex flex-col gap-2" role="radiogroup" aria-label={w.t("Child's sign-in", "Cara masuk anak")}>
              <button type="button" {...pick(signIn === "google")} onClick={() => setSignIn("google")}><b>{w.t("Their own Google account", "Akun Google miliknya sendiri")}</b><small>{w.t("For example a school Google account.", "Misalnya akun Google dari sekolah.")}</small></button>
              <button type="button" {...pick(signIn === "email")} onClick={() => setSignIn("email")}><b>{w.t("An email address", "Alamat email")}</b><small>{w.t("They get a 6-digit code each time they sign in.", "Mereka menerima kode 6 angka setiap kali masuk.")}</small></button>
              <button type="button" {...pick(signIn === "code")} onClick={() => setSignIn("code")}><b>{w.t("A sign-in code I make", "Kode masuk yang saya buat")}</b><small>{w.t("For children without an email. You can make a new one on your dashboard.", "Untuk anak yang belum punya email. Anda bisa membuat kode baru di dasbor.")}</small></button>
            </div>
            {signIn !== "code" ? (
              <label className={B.fld}>{signIn === "google" ? w.t("Their Google email", "Email Google anak") : w.t("Their email", "Email anak")}
                <input className={B.input} type="email" value={login} aria-invalid={(tried && !loginOk) || undefined} aria-describedby={tried && !loginOk ? "su-login-err" : undefined} placeholder={w.t("name@gmail.com", "nama@gmail.com")} onChange={(e) => setLogin(e.target.value)} />
              </label>
            ) : (
              <div className={B.soft}><p>{w.t("Their sign-in code:", "Kode masuknya:")} <b className="font-mono text-[16px] tracking-[.06em]">{childLogin}</b></p></div>
            )}
            {tried && !loginOk && <p id="su-login-err" className={B.err} role="alert">{login.trim().toLowerCase() === parentEmail.toLowerCase() ? w.t("That's your email. Please use your child's own account, or choose a sign-in code.", "Itu email Anda. Mohon pakai akun milik anak, atau pilih kode masuk.") : login.trim() ? w.t("Please check the email address.", "Mohon periksa alamat email.") : w.t("Please add your child's email.", "Mohon isi email anak.")}</p>}
          </div>
          </fieldset>
          {/* T2-26: the button says what is missing right beside it, so a parent on a phone sees why nothing happened */}
          {/* (the email message already sits just above the button; name and birth date are further up) */}
          {tried && band !== "18plus" && (!nameOk || (!ageOk && !young)) && (
            <p className={B.err} role="alert">{!nameOk ? w.t("Please add your child's first name (at the top).", "Mohon isi nama depan anak (di atas).")
              : w.t("Please choose the birth month and year (at the top).", "Mohon pilih bulan dan tahun lahir (di atas).")}</p>
          )}
          <div className={B.row}>
            <button className={B.btn} type="button" disabled={band === "18plus"} onClick={finish}>{w.t("Add my child", "Tambahkan anak")}</button>
            <button className={B.btnG} type="button" onClick={() => go("consent")}>{w.t("Back", "Kembali")}</button>
          </div>
        </section>
      </main>
    );
  } else {
    tag = w.t("Done", "Selesai");
    const c = familyStore.get().child ?? SAMPLE_CHILD;
    const hasWa = !!(familyStore.get().parent?.whatsapp ?? "").trim();
    const how = {
      google: { m: w.t("Sign in with Google", "Masuk dengan Google"), v: c.login },
      email: { m: w.t("Use email instead, then the 6-digit code", "Pakai email saja, lalu kode 6 angka"), v: c.login },
      code: { m: w.t("I have a sign-in code", "Saya punya kode masuk"), v: c.login },
    }[c.signIn];
    page = (
      <main className={B.main}>
        {rough && <RoughBandCard r={rough} w={w} onFullCheck={onFullCheck} />}
        {shortCheck && !rough && !shortCheckStore.saved() && <section className={B.soft}><p>{w.t("The maths check answers were not found on this device (they are kept for 24 hours). Take the full check inside the app instead.", "Jawaban cek matematika tidak ditemukan di perangkat ini (disimpan 24 jam). Silakan kerjakan cek lengkap di dalam aplikasi.")}</p></section>}
        <section className={B.card}>
          <span className={B.eye}>{w.t("All set", "Sudah siap")}</span>
          <h1 className={B.h1}>{w.t(`${c.name}'s account is ready`, `Akun ${c.name} sudah siap`)}</h1>
          <p>{w.t(`Here is how ${c.name} signs in. Send it to them, or sign them in on this device now.`, `Begini cara ${c.name} masuk. Kirimkan kepadanya, atau langsung masuk di perangkat ini.`)}</p>
          <div className="flex flex-col gap-2 rounded-[20px] border border-[#1b7f88] bg-[#e6f0ef] px-5 py-4">
            <dl className={B.dl}>
              <dt>{w.t("Go to", "Buka")}</dt><dd>nextscholar.id</dd>
              <dt>{w.t("Choose", "Pilih")}</dt><dd>{how.m}</dd>
              <dt>{c.signIn === "code" ? w.t("Code", "Kode") : w.t("Account", "Akun")}</dt><dd className={c.signIn === "code" ? "font-mono text-[17px]! tracking-[.06em]" : ""}>{how.v}</dd>
            </dl>
          </div>
          <div className={B.row}>
            {/* T2-26: only offered when the parent gave a WhatsApp number */}
            {hasWa && <button className={B.btnG} type="button" onClick={() => setToast(w.t("In the real app this opens WhatsApp with the details.", "Di aplikasi asli, ini membuka WhatsApp berisi detailnya."))}>{w.t("Send on WhatsApp", "Kirim lewat WhatsApp")}</button>}
            <button className={B.btnG} type="button" onClick={() => setToast(w.t("Copied.", "Disalin."))}>{w.t("Copy", "Salin")}</button>
          </div>
          <div className={B.row}>
            <button className={B.btn} type="button" onClick={() => onChildStart({ name: c.name, track: c.track, parent: familyStore.get().parent?.email ?? "" })}>{w.t(`Continue as ${c.name}`, `Lanjut sebagai ${c.name}`)}</button>
            <button className={B.btnG} type="button" onClick={onDash}>{w.t("Open parent dashboard", "Buka dasbor orang tua")}</button>
          </div>
        </section>
        {rec && (
          <section className={B.card}>
            <h2 className={B.h2}>{w.t("Your consent record", "Catatan persetujuan Anda")}</h2>
            <p>{w.t("We keep this as proof of what you agreed to. You can see and change it on your dashboard.", "Kami menyimpan ini sebagai bukti apa yang Anda setujui. Anda bisa melihat dan mengubahnya di dasbor.")}</p>
            <RecordCard w={w} r={rec} />
          </section>
        )}
      </main>
    );
  }

  return (
    <Frame title="Sign-up (invite-only beta)" sub="Parent first. What a parent sees in the browser." lang={lang} setLang={setLang} dev={dev} setDev={setDev}
      url={step === "google" ? "accounts (sample sign-in)" : step === "privacy" ? "nextscholar.id/privacy" : "nextscholar.id/join"}
      notes={shortCheck && step === "done" ? { title: "After sign-up: the rough band", items: ["The short check's answers are marked only now, once the account exists, and the rough band shows first.", "Rough band only (Getting started, On track, Ahead), no topic bars: 12 questions are too few for topic detail.", "Take the full check inside the app opens the full 38-question readiness check.", ...NOTES.done.items] } : shortCheck && step === "welcome" ? { ...NOTES.welcome, items: ["Came from the short public maths check: its answers are carried through sign-up (in memory in the preview).", ...NOTES.welcome.items] } : NOTES[step]} toast={toast} onClose={onClose} closeRef={closeRef} scrollRef={scrollRef}>
      <Head w={w} setLang={setLang} step={tag} />
      {page}
    </Frame>
  );
}

