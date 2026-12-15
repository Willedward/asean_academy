"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import type { WaitlistRequest, WaitlistResult } from "@/living-islands/api-types";
import { DeviceContext, useMeasuredDevice } from "@/living-islands/lib/viewport";
import { InterestPage } from "@/living-islands/screens/misc/interest-page";
import { FinalContext } from "@/living-islands/screens/misc/stage-layer";

/* The desktop layout is drawn for a 1280 x 800 stage. Here it fills the window, as in the landing build. */
const FILL = `.li-landing [class~="w-[1280px]"][class~="h-[800px]"]{width:100%!important;height:100%!important}`;

export async function sendSignUp(req: WaitlistRequest, source?: string): Promise<WaitlistResult> {
  try {
    const response = await fetch("/api/v1/waitlist", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ ...req, ...(source ? { source } : {}) }),
    });
    if (!response.ok) return { status: "error", reason: response.status === 429 ? "rate-limited" : "server" };
    const body = (await response.json()) as { status?: string };
    return body.status === "joined" || body.status === "already" || body.status === "full"
      ? { status: body.status }
      : { status: "error", reason: "server" };
  } catch {
    return { status: "error", reason: "network" };
  }
}

export function JoinPage({ lang, source }: { lang: "en" | "id"; source?: string }) {
  const router = useRouter();
  const [box, device] = useMeasuredDevice<HTMLDivElement>();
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
        <style>{FILL}</style>
        <div ref={box} className="li-final li-landing fixed inset-0 overflow-hidden bg-[#fffaf0]">
          <InterestPage
            lang={lang}
            onJoin={(req) => sendSignUp(req, source)}
            onAction={(target) => {
              if (target === "sign-in") router.push("/login");
              // The public short maths check is not open yet: until it is, its buttons lead to the waitlist form.
              if (target === "short-check") {
                document.getElementById("nx-join")?.scrollIntoView({ block: "start", behavior: "smooth" });
              }
            }}
          />
        </div>
      </FinalContext.Provider>
    </DeviceContext.Provider>
  );
}
