import type { MetadataRoute } from "next";

import { indexingAllowed, listedPages, siteUrl } from "@/lib/seo/site";

/* sitemap.xml: the public pages (with their Bahasa version) and the parent guides. Empty until indexing is on. */
export default function sitemap(): MetadataRoute.Sitemap {
  if (!indexingAllowed()) return [];
  const site = siteUrl()!;
  return listedPages().map(({ path, changeFrequency, priority, bilingual }) => {
    const url = `${site}${path}`;
    return {
      url,
      changeFrequency,
      priority,
      ...(bilingual ? { alternates: { languages: { en: url, id: `${url}?lang=id`, "x-default": url } } } : {}),
    };
  });
}
