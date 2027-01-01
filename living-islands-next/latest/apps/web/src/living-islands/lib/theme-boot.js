/* Dark mode (21 Dec 2026, design/dark-mode-plan-2026-12.md): the tiny script that runs in <head>, before the first
 * paint, so a dark page never flashes cream. preview/build.mjs inlines this file as it is (both builds), after the theme-color meta; in
 * William's app it goes in the root layout as an inline <script> (or next/script with strategy "beforeInteractive").
 * It must stay plain ES5 with no imports. lib/theme-mode.ts holds the same rules for the running page: keep the key
 * ("ns-theme") and the attribute names in step with it. */
(function () {
  var d = document.documentElement, m = "auto";
  try { m = localStorage.getItem("ns-theme") || "auto"; } catch (e) { /* storage blocked: follow the phone */ }
  if (m !== "light" && m !== "dark") m = "auto";
  var dark = m === "dark" || (m === "auto" && !!window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
  d.setAttribute("data-theme", dark ? "dark" : "light");
  d.setAttribute("data-theme-mode", m);
  var bar = document.querySelector('meta[name="theme-color"]');
  if (bar && dark) bar.setAttribute("content", "#0b2b2d");
})();
