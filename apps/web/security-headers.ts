/*
 * Security headers for every page (security review L3, 29 Dec 2026).
 *
 * Enforced: nosniff, referrer policy, framing by this site only (the beta-kit compare pages frame
 * our own screens), no camera/microphone/geolocation, and HSTS.
 *
 * The Content-Security-Policy is sent as Report-Only for now: it lets Cloudflare Turnstile,
 * Supabase (sign-in and storage) and Google sign-in through, and allows the inline scripts and
 * styles Next.js and the inline SVG/KaTeX markup need. Browsers log what it would block in the
 * console; once a beta week shows nothing important blocked, rename the header to enforce it.
 */

const TURNSTILE = "https://challenges.cloudflare.com";

export function contentSecurityPolicy(dev = process.env.NODE_ENV !== "production"): string {
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": ["'self'", "'unsafe-inline'", TURNSTILE, ...(dev ? ["'unsafe-eval'"] : [])],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", "https:"],
    "font-src": ["'self'", "data:"],
    "connect-src": [
      "'self'",
      "https://*.supabase.co",
      "wss://*.supabase.co",
      TURNSTILE,
      ...(dev ? ["ws:", "http://localhost:*", "http://127.0.0.1:*"] : []),
    ],
    "media-src": ["'self'", "data:", "blob:"],
    "frame-src": ["'self'", TURNSTILE],
    "worker-src": ["'self'", "blob:"],
    "manifest-src": ["'self'"],
    "form-action": ["'self'", "https://*.supabase.co", "https://accounts.google.com"],
    "frame-ancestors": ["'self'"],
    "base-uri": ["'self'"],
    "object-src": ["'none'"],
  };
  return Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(" ")}`)
    .join("; ");
}

export function securityHeaders(): { key: string; value: string }[] {
  return [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "X-Frame-Options", value: "SAMEORIGIN" },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
    },
    { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
    { key: "Content-Security-Policy-Report-Only", value: contentSecurityPolicy() },
  ];
}
