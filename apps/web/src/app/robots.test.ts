import { readdirSync } from "node:fs";
import { join } from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import { PRIVATE_PATHS } from "@/lib/seo/site";

import robots from "./robots";
import sitemap from "./sitemap";

afterEach(() => vi.unstubAllEnvs());

function on(extra: Record<string, string> = {}) {
  vi.stubEnv("SEO_ALLOW_INDEXING", "true");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://example.test/");
  vi.stubEnv("ASEAN_ACADEMY_WAITLIST_ENABLED", "true");
  for (const [key, value] of Object.entries(extra)) vi.stubEnv(key, value);
}

const groups = () => robots().rules as { userAgent: string[] | string; allow?: string; disallow?: string | string[] }[];
const group = (bot: string) => groups().find((rule) => [rule.userAgent].flat().includes(bot))!;

describe("robots.txt and sitemap", () => {
  it("behave like no robots.txt (allow everything, no sitemap) until indexing is switched on", () => {
    vi.stubEnv("SEO_ALLOW_INDEXING", "");
    expect(robots()).toEqual({ rules: { userAgent: "*", allow: "/" } });
    expect(sitemap()).toEqual([]);
  });

  it("stay off when the site address is missing, even with the switch on", () => {
    vi.stubEnv("SEO_ALLOW_INDEXING", "true");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    expect(robots().rules).toEqual({ userAgent: "*", allow: "/" });
  });

  it("let search and AI answer bots read public pages, never signed-in ones", () => {
    on();
    for (const bot of ["Googlebot", "OAI-SearchBot", "Claude-SearchBot", "Claude-User", "PerplexityBot"]) {
      expect(group(bot).allow).toBe("/");
      expect(group(bot).disallow).toContain("/admin");
      expect(group(bot).disallow).toContain("/home");
    }
    expect(robots().sitemap).toBe("https://example.test/sitemap.xml");
  });

  it("refuse AI training bots unless that separate switch is on", () => {
    on();
    expect(group("GPTBot").disallow).toBe("/");
    expect(group("ClaudeBot").disallow).toBe("/");
    expect(group("Google-Extended").disallow).toBe("/");
    vi.stubEnv("SEO_ALLOW_AI_TRAINING", "true");
    expect(group("GPTBot").allow).toBe("/");
    expect(group("GPTBot").disallow).toContain("/admin");
  });

  it("do not block unlisted public pages, so their noindex can be read", () => {
    on();
    for (const path of ["/try", "/pay", "/beta-kit", "/join"]) {
      expect(PRIVATE_PATHS.some((blocked) => path.startsWith(blocked))).toBe(false);
    }
  });

  it("block every signed-in folder except the public payment page", () => {
    const folders = readdirSync(join(__dirname, "(learner)"), { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && entry.name !== "pay")
      .map((entry) => `/${entry.name}`);
    for (const folder of folders) expect(PRIVATE_PATHS).toContain(folder);
  });

  it("list the public pages with their Bahasa versions, and drop the landing pages when they are off", () => {
    on();
    const urls = sitemap().map((entry) => entry.url);
    expect(urls).toEqual(["https://example.test/", "https://example.test/plans", "https://example.test/reading-at-home"]);
    expect(sitemap()[0]?.alternates?.languages).toMatchObject({ id: "https://example.test/?lang=id" });
    vi.stubEnv("ASEAN_ACADEMY_WAITLIST_ENABLED", "false");
    expect(sitemap().map((entry) => entry.url)).toEqual(["https://example.test/reading-at-home"]);
  });
});
