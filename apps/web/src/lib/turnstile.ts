/*
 * Cloudflare Turnstile, the bot check on the public forms (waiting list, payment, upgrade).
 *
 * Off unless NEXT_PUBLIC_TURNSTILE_SITE_KEY is set: then turnstileToken() returns null and the
 * forms send exactly what they sent before. When on, it runs invisibly when the form is sent. Only
 * if Cloudflare is unsure does a small box appear at the bottom of the screen asking the person to
 * tick it. The server checks the token too (learning_api/turnstile.py); this side alone proves nothing.
 *
 * Local work: Cloudflare's test keys, e.g. site key 1x00000000000000000000AA (always passes, visible),
 * 2x00000000000000000000AB (always fails), 3x00000000000000000000FF (always asks).
 */

type TurnstileApi = {
  render: (el: HTMLElement, options: Record<string, unknown>) => string;
  execute: (id: string) => void;
  reset: (id: string) => void;
  remove: (id: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const BOX_ID = "ns-turnstile";
// Long enough for a person to tick the box if Cloudflare asks.
const WAIT_MS = 90_000;

export function turnstileSiteKey(): string | null {
  const key = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim();
  return key ? key : null;
}

let loading: Promise<TurnstileApi> | null = null;

function loadScript(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  loading ??= new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("turnstile missing")));
    script.onerror = () => {
      loading = null;
      reject(new Error("turnstile script failed"));
    };
    document.head.appendChild(script);
  });
  return loading;
}

function box(): HTMLElement {
  let el = document.getElementById(BOX_ID);
  if (!el) {
    el = document.createElement("div");
    el.id = BOX_ID;
    // Bottom centre, above everything. It has no height (so nothing shows) unless Cloudflare needs a tick;
    // then the white card keeps the box readable over any page.
    el.setAttribute(
      "style",
      "position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:2147483647;width:300px;line-height:normal;font-size:16px;background:#fff;border-radius:10px;filter:drop-shadow(0 4px 14px rgba(15,61,64,.25))",
    );
    document.body.appendChild(el);
  }
  return el;
}

/** A fresh one-use token, or null when the check is off. Throws when the check fails or times out. */
export async function turnstileToken(lang: "en" | "id" = "en"): Promise<string | null> {
  const sitekey = turnstileSiteKey();
  if (!sitekey) return null;
  const api = await loadScript();
  return new Promise<string>((resolve, reject) => {
    let id = "";
    const done = (finish: () => void) => {
      window.clearTimeout(timer);
      finish();
      if (id) api.remove(id);
    };
    const timer = window.setTimeout(() => done(() => reject(new Error("turnstile timeout"))), WAIT_MS);
    id = api.render(box(), {
      sitekey,
      language: lang,
      appearance: "interaction-only",
      execution: "render",
      size: "normal",
      theme: "light",
      "refresh-expired": "never",
      callback: (token: string) => done(() => resolve(token)),
      "error-callback": () => {
        done(() => reject(new Error("turnstile error")));
        return true;
      },
      "timeout-callback": () => done(() => reject(new Error("turnstile timeout"))),
    });
  });
}

/** The words a person sees when the check fails. */
export function turnstileFailedText(lang: "en" | "id"): string {
  return lang === "id"
    ? "Kami belum bisa memastikan Anda bukan robot. Muat ulang halaman, lalu coba lagi."
    : "We couldn't check that you're not a robot. Reload the page and try again.";
}
