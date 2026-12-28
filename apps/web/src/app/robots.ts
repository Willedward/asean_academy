import type { MetadataRoute } from "next";

import {
  aiTrainingAllowed,
  ANSWER_BOTS,
  indexingAllowed,
  PRIVATE_PATHS,
  siteUrl,
  TRAINING_BOTS,
} from "@/lib/seo/site";

/* robots.txt. See src/lib/seo/site.ts for what each list means and how to switch it on. */
export default function robots(): MetadataRoute.Robots {
  if (!indexingAllowed()) return { rules: { userAgent: "*", disallow: "/" } };
  const site = siteUrl()!;
  const rules: Extract<MetadataRoute.Robots["rules"], unknown[]> = [
    { userAgent: [...ANSWER_BOTS], allow: "/", disallow: [...PRIVATE_PATHS] },
    aiTrainingAllowed()
      ? { userAgent: [...TRAINING_BOTS], allow: "/", disallow: [...PRIVATE_PATHS] }
      : { userAgent: [...TRAINING_BOTS], disallow: "/" },
    { userAgent: "*", allow: "/", disallow: [...PRIVATE_PATHS] },
  ];
  return { rules, sitemap: `${site}/sitemap.xml` };
}
