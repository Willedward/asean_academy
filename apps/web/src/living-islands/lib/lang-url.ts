/** Keep the parent's language choice in the address (?lang=id), so a reload or a shared link keeps it. */
export function rememberLang(lang: "en" | "id"): void {
  const url = new URL(window.location.href);
  if (lang === "id") url.searchParams.set("lang", "id");
  else url.searchParams.delete("lang");
  window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
}
