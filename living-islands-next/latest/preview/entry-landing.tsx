// Landing-only entry (decision 5, 2 Dec 2026): the interest page as the real public page, full screen.
// No reviewer bar, notes, fake address bar or window frame (InterestPage has none since audit F-067), no Demo menu, no app.
// Built by `node build-landing.mjs` (or LI_ENTRY=landing node build.mjs) into dist-landing-page/nextscholar-landing.html.
// ?lang=id opens it in Bahasa Indonesia (for links sent to Indonesian parents); English is the default.
import { useEffect } from "react";
import { createRoot } from "react-dom/client";

import { DeviceContext, useMeasuredDevice } from "@/living-islands/lib/viewport";
import { InterestPage } from "@/living-islands/screens/misc/interest-page";
import { FinalContext } from "@/living-islands/screens/misc/stage-layer";

const startLang = (() => {
  try { return new URLSearchParams(location.search).get("lang") === "id" ? "id" : "en"; } catch { return "en"; }
})();

/* The desktop layout is drawn for the preview's 1280 x 800 stage (StageLayer's APP box). Here it fills the window. */
const FILL = `.li-landing [class~="w-[1280px]"][class~="h-[800px]"]{width:100%!important;height:100%!important}`;

function Landing() {
  const [box, device] = useMeasuredDevice<HTMLDivElement>();
  /* F-003: keep <html lang> in step with the page's EN/ID switch (the page sets lang on its own section) */
  useEffect(() => {
    const el = box.current; if (!el) return;
    const sync = () => { const l = el.querySelector("[lang]")?.getAttribute("lang"); if (l) document.documentElement.lang = l; };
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
          {/* "sign-in" and "short-check" need the app's real routes (William): until then they do nothing here.
              No onJoin yet: the page pretends to send (audit F-023; William adds the waitlist route). */}
          <InterestPage lang={startLang} onAction={() => {}} />
        </div>
      </FinalContext.Provider>
    </DeviceContext.Provider>
  );
}

const el = document.getElementById("li-root");
if (el) createRoot(el).render(<Landing />);
