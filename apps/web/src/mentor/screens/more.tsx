"use client";

/* More (phone only): the pages that don't fit in the bottom bar, plus language, look and sign out. */
import { LangSwitch, PageHead, type Theme, useMentor, type View } from "../mentor-app";
import { cx, Icon, Row } from "../ui";

const ITEMS: [View, string, string, string][] = [
  ["live", "live", "Live hour", "Live hour"],
  ["pay", "pay", "Sessions and pay", "Sesi dan honor"],
  ["profile", "profile", "Profile", "Profil"],
  ["help", "help", "Help and safety", "Bantuan dan keamanan"],
];

export function More() {
  const { w, go, theme, setTheme } = useMentor();
  const looks: [Theme, string][] = [["light", w("Light", "Terang")], ["dark", w("Dark", "Gelap")], ["device", w("Same as device", "Ikuti perangkat")]];
  return (
    <>
      <PageHead title={w("More", "Lainnya")} />
      <nav aria-label={w("More pages", "Halaman lain")} className="flex flex-col gap-2">
        {ITEMS.map(([v, icon, en, id]) => (
          <Row key={v} onClick={() => go(v)}><Icon name={icon} className="text-[var(--mt-teal)]" /><span className="flex-1 text-[16px] font-semibold">{w(en, id)}</span></Row>
        ))}
      </nav>
      <section aria-labelledby="settings" className="flex flex-col gap-3 rounded-2xl border border-[var(--mt-line)] bg-[var(--mt-card)] p-4">
        <h2 id="settings" className="mt-title m-0 text-[20px] font-semibold">{w("Settings", "Pengaturan")}</h2>
        <span className="text-[15px] font-semibold">{w("Language", "Bahasa")}</span>
        <LangSwitch />
        <span className="text-[15px] font-semibold">{w("Look", "Tampilan")}</span>
        <div role="group" aria-label={w("Look", "Tampilan")} className="inline-flex flex-wrap self-start rounded-full border border-[var(--mt-line-strong)] p-[3px]">
          {looks.map(([k, label]) => (
            <button key={k} type="button" aria-pressed={theme === k} onClick={() => setTheme(k)}
              className={cx("min-h-9 cursor-pointer rounded-full border-0 px-3 text-[14px] font-semibold",
                theme === k ? "bg-[var(--mt-ink)] text-[var(--mt-page)]" : "bg-transparent text-[var(--mt-muted)]")}>{label}</button>
          ))}
        </div>
        <form action="/auth/signout" method="post" className="pt-2">
          <button type="submit" className="min-h-11 cursor-pointer border-0 bg-transparent p-0 text-[15px] font-semibold text-[var(--mt-coral)]">{w("Sign out", "Keluar")}</button>
        </form>
      </section>
    </>
  );
}
