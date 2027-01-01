"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import type { WaitlistRequest, WaitlistResult } from "@/living-islands/api-types";
import { turnstileToken } from "@/lib/turnstile";
import { browserStorage, campaignTagsEnabled, readFirstTouch, sourceSlug } from "@/lib/analytics/first-touch";
import { trackEvent } from "@/lib/analytics/umami";
import { DeviceContext, useMeasuredDevice, type Device } from "@/living-islands/lib/viewport";
import { InterestPage } from "@/living-islands/screens/misc/interest-page";
import { FreeLessonContext } from "@/living-islands/screens/misc/interest/free-lesson";
import { FinalContext } from "@/living-islands/screens/misc/stage-layer";

/* The desktop layout is drawn for a 1280 x 800 stage. Here it fills the window, as in the landing build. */
const FILL = `.li-landing [class~="w-[1280px]"][class~="h-[800px]"]{width:100%!important;height:100%!important}`;

export async function sendSignUp(req: WaitlistRequest, source?: string): Promise<WaitlistResult> {
  let botCheck: string | null = null;
  try {
    // Off (null) unless the site key is set; then the form waits for Cloudflare's token.
    botCheck = await turnstileToken(req.lang);
  } catch {
    return { status: "error", reason: "invalid" };
  }
  try {
    const response = await fetch("/api/v1/waitlist", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ ...req, ...(source ? { source } : {}), ...(botCheck ? { turnstileToken: botCheck } : {}) }),
    });
    if (!response.ok) {
      if (response.status === 429) return { status: "error", reason: "rate-limited" };
      return { status: "error", reason: response.status === 403 ? "invalid" : "server" };
    }
    const body = (await response.json()) as { status?: string };
    return body.status === "joined" || body.status === "already" || body.status === "full"
      ? { status: body.status }
      : { status: "error", reason: "server" };
  } catch {
    return { status: "error", reason: "network" };
  }
}

/** The first campaign link this family came from, if campaign tags are on. */
function firstTouch() {
  return campaignTagsEnabled() ? readFirstTouch(browserStorage(), Date.now()) : null;
}

/** Form field names that may be reported as a form error. Only the name of the field, never its value. */
const REPORTED_FIELDS = new Set(["name", "whatsapp", "grade", "consent"]);

export function JoinPage({ lang, source, tryLesson = false, initialDevice = "desktop" }: {
  lang: "en" | "id";
  source?: string;
  tryLesson?: boolean;
  /** The server's guess from the browser's headers, so a phone's first paint already has the phone layout. */
  initialDevice?: Device;
}) {
  const router = useRouter();
  const [box, device] = useMeasuredDevice<HTMLDivElement>(initialDevice);
  /* Funnel events for the parent stats: form started (once) and which field had an error. */
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let started = false;
    const reported = new Set<string>();
    const onFocus = (event: FocusEvent) => {
      if (started || !(event.target instanceof Element) || !event.target.closest("#inForm")) return;
      started = true;
      trackEvent("join_started", { lang }, firstTouch());
    };
    const mo = new MutationObserver((records) => {
      for (const record of records) {
        const target = record.target as Element;
        const field = target.getAttribute("name") ?? "";
        if (target.getAttribute("aria-invalid") !== "true" || !REPORTED_FIELDS.has(field) || reported.has(field)) continue;
        if (!target.closest("#inForm")) continue;
        reported.add(field);
        trackEvent("join_error", { lang, field }, firstTouch());
      }
    });
    el.addEventListener("focusin", onFocus);
    mo.observe(el, { subtree: true, attributes: true, attributeFilter: ["aria-invalid"] });
    return () => {
      el.removeEventListener("focusin", onFocus);
      mo.disconnect();
    };
  }, [box, lang]);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const sync = () => {
      const l = el.querySelector("[lang]")?.getAttribute("lang");
      if (l) document.documentElement.lang = l;
    };
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ["lang"] });
    return () => mo.disconnect();
  }, [box]);
  return (
    <DeviceContext.Provider value={device}>
      <FinalContext.Provider value>
      <FreeLessonContext.Provider value={tryLesson}>
        <style>{FILL}</style>
        <div ref={box} className="li-final li-landing fixed inset-0 overflow-hidden bg-[#fffaf0]">
          <InterestPage
            lang={lang}
            onJoin={async (req) => {
              const touch = firstTouch();
              const result = await sendSignUp(req, source ?? sourceSlug(touch));
              if (result.status !== "error") {
                trackEvent("join_completed", { lang, status: result.status, grade: req.grade, who: req.who }, touch);
              }
              return result;
            }}
            onAction={(target) => {
              if (target === "sign-in") router.push("/login");
              // With the free lesson on, the maths-check buttons open it, in the language the page is showing now.
              if (target === "short-check" && tryLesson) {
                router.push(document.documentElement.lang === "id" ? "/try?lang=id" : "/try");
                return;
              }
              // Otherwise the public short maths check is not open yet, so its buttons lead to the waitlist form.
              if (target === "short-check") {
                document.getElementById("nx-join")?.scrollIntoView({ block: "start", behavior: "smooth" });
              }
            }}
          />
        </div>
      </FreeLessonContext.Provider>
      </FinalContext.Provider>
    </DeviceContext.Provider>
  );
}
