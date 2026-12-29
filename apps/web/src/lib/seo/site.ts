/*
 * What search engines and AI answer bots may read. Used by app/robots.ts, app/sitemap.ts and the
 * root layout's Google ownership tag.
 *
 * Everything here is OFF until SEO_ALLOW_INDEXING is "true" and NEXT_PUBLIC_SITE_URL names the
 * real address (for example https://nextscholar.id). Until then robots.txt allows everything, which
 * is what bots did when the site had no robots.txt, and the sitemap is empty. So switching off
 * changes nothing for search engines. These values are read when the site is built: redeploy after
 * changing them.
 */

/** Pages that are public and worth finding. Each one also exists in Bahasa Indonesia at ?lang=id. */
type PublicPage = { path: string; when?: () => boolean; changeFrequency: "weekly" | "monthly"; priority: number };

const landingOn = () => process.env.ASEAN_ACADEMY_WAITLIST_ENABLED?.trim().toLowerCase() === "true";

export const PUBLIC_PAGES: readonly PublicPage[] = [
  { path: "/", when: landingOn, changeFrequency: "weekly", priority: 1 },
  { path: "/plans", when: landingOn, changeFrequency: "monthly", priority: 0.8 },
  { path: "/reading-at-home", changeFrequency: "monthly", priority: 0.7 },
];

/*
 * Parent guides in Bahasa (planned, being written separately). When a guide page is built, add its
 * path here, for example "/panduan/cara-daftar-beasiswa-asean". Only add pages that really exist.
 */
export const GUIDE_PAGES: readonly string[] = [];

/*
 * Pages that need a sign-in, or exist only for staff. Every bot is asked to stay out (robots.txt),
 * and the pages also say "noindex" themselves. Public pages we just don't list (/try, /pay,
 * /beta-kit) are NOT blocked here: they carry "noindex", which Google can only read if it may fetch them.
 */
export const PRIVATE_PATHS: readonly string[] = [
  "/api/", "/auth/", "/admin", "/not-staff",
  "/home", "/learn", "/lessons", "/practice", "/progress", "/courses", "/checkpoints", "/diagnostics",
  "/english", "/gat-test", "/engagement-test", "/ask-parent", "/parent", "/onboarding", "/islands",
];

/* Bots that fetch pages to answer people's questions (search and AI answers). Allowed on public pages. */
export const ANSWER_BOTS: readonly string[] = [
  "Googlebot", "Bingbot", "Applebot",
  "OAI-SearchBot", "ChatGPT-User",
  "Claude-SearchBot", "Claude-User",
  "PerplexityBot",
];

/* Bots and tokens that collect pages to train AI models. Blocked unless SEO_ALLOW_AI_TRAINING is "true". */
export const TRAINING_BOTS: readonly string[] = [
  "GPTBot", "ClaudeBot", "Google-Extended", "Applebot-Extended", "CCBot",
  // The shared "no training" token Bing honours from 1 Feb 2027 and Google plans to support.
  "__usage_ai-training",
];

export function siteUrl(): string | null {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
  return raw && /^https?:\/\/[^\s/]+$/.test(raw) ? raw : null;
}

export function indexingAllowed(): boolean {
  return process.env.SEO_ALLOW_INDEXING?.trim().toLowerCase() === "true" && siteUrl() !== null;
}

export function aiTrainingAllowed(): boolean {
  return process.env.SEO_ALLOW_AI_TRAINING?.trim().toLowerCase() === "true";
}

/** The code Google Search Console gives for the HTML-tag method, or undefined. */
export function googleVerification(): string | undefined {
  const code = process.env.GOOGLE_SITE_VERIFICATION?.trim();
  return code && /^[A-Za-z0-9_-]{10,100}$/.test(code) ? code : undefined;
}

export type ListedPage = { path: string; changeFrequency: "weekly" | "monthly"; priority: number; bilingual: boolean };

export function listedPages(): ListedPage[] {
  return [
    ...PUBLIC_PAGES.filter((page) => !page.when || page.when()).map(({ path, changeFrequency, priority }) => ({
      path, changeFrequency, priority, bilingual: true,
    })),
    ...GUIDE_PAGES.map((path) => ({ path, changeFrequency: "monthly" as const, priority: 0.8, bilingual: false })),
  ];
}
