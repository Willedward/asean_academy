"use client";

/* ------------------------------------------------------------------------------------------------
 * // NEW (19 Dec 2026): the public "Reading at home" guide for parents at /reading-at-home. Same look as /plans
 * (../plans/plans-css.ts): phone first, English and Bahasa Indonesia (?lang=id), no external fonts or calls.
 * All the words are in ./reading-content.ts. Outside links open in a new tab that cannot reach this page.
 * We recommend what and where to read; nothing here sets quotas, streaks or rewards (founders' decision).
 * ---------------------------------------------------------------------------------------------- */
import { useState } from "react";

import { rememberLang } from "../../../lib/lang-url";
import { ready, shown, type Lang, type Text } from "../interest/founders-content";
import { PLANS_CSS } from "../plans/plans-css";
import { READING, type Pick, type ReadingContent } from "./reading-content";

const READING_CSS = `
.np .rd { max-width:760px;margin:0 auto;display:flex;flex-direction:column;gap:18px }
.np .rd p { margin:0;font-size:17px;line-height:1.65 }
.np .rd .mute { color:var(--mute) }
.np .tips { list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr));gap:14px }
.np .tips li, .np .card { background:#fff;border:1px solid var(--line);border-radius:16px;padding:18px 20px;display:flex;flex-direction:column;gap:6px }
.np .tips strong { font-size:17px } .np .tips span { color:var(--mute);line-height:1.55 }
.np .tip { background:var(--tint);border-radius:16px;padding:16px 20px }
.np .genre { display:flex;flex-direction:column;gap:10px }
.np .genre h3 { margin:0;font-size:22px;font-weight:600 }
.np .books { list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px }
.np .books li { border-left:3px solid var(--teal);padding:2px 0 2px 14px;display:flex;flex-direction:column;gap:2px }
.np .books .by { color:var(--mute);font-size:15px } .np .books .why { line-height:1.5 }
.np .older { font-size:12px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:#8a5a00;margin-left:6px }
.np .card h3 { margin:0;font-size:19px } .np .card span { line-height:1.55 } .np .card .catch { color:var(--mute);font-size:15px }
.np .rd a:focus-visible { outline:3px solid var(--amber);outline-offset:3px }
.np .closing { font-family:var(--font-display, Fraunces),Georgia,serif;font-size:22px !important;line-height:1.45 !important }
`;

/** The pick entries a visitor sees: every text ready in both languages. Empty means the card is hidden. */
export const readyPicks = (items: Pick[]) => items.filter((p) => ready(p.title) && ready(p.author) && ready(p.by) && shown(p.why, "en") !== null);

const Out = ({ href, children, newTab }: { href: string; children: string; newTab: string }) => (
  <a href={href} target="_blank" rel="noopener noreferrer">{children}<span className="sr-only"> ({newTab})</span></a>
);

export function ReadingAtHomePage({ lang: lang0 = "en", content = READING }: { lang?: Lang; content?: ReadingContent }) {
  const [lang, setLang] = useState<Lang>(lang0);
  const t = (x: Text) => x[lang];
  const tt = (en: string, id: string) => (lang === "id" ? id : en);
  const newTab = tt("opens in a new tab", "terbuka di tab baru");
  const picks = readyPicks(content.picks.items);
  const c = content;
  return (
    <div className="np" lang={lang}>
      <style>{PLANS_CSS + READING_CSS}</style>
      <header className="bar">
        <a className="logo" href={`/join${lang === "id" ? "?lang=id" : ""}`}><b>Next</b>Scholar</a>
        <span className="lang" role="group" aria-label={tt("Language", "Bahasa")}>
          <button type="button" aria-pressed={lang === "en"} onClick={() => { setLang("en"); rememberLang("en"); }}>EN</button>
          <button type="button" aria-pressed={lang === "id"} onClick={() => { setLang("id"); rememberLang("id"); }}>ID</button>
        </span>
      </header>
      <main>
        <section className="hero" aria-labelledby="rd-title">
          <span className="eyebrow">{t(c.eyebrow)}</span>
          <h1 id="rd-title" className="serif">{t(c.title)}</h1>
          <p className="sub">{t(c.lede)}</p>
        </section>

        <section className="pad" style={{ paddingTop: 16 }} aria-labelledby="rd-why">
          <div className="rd">
            <h2 id="rd-why" className="sec serif">{t(c.why.title)}</h2>
            {c.why.paragraphs.map((p) => <p key={p.en}>{t(p)}</p>)}
          </div>
        </section>

        <section className="pad band" aria-labelledby="rd-how">
          <div className="rd">
            <h2 id="rd-how" className="sec serif">{t(c.encourage.title)}</h2>
            <p className="mute">{t(c.encourage.intro)}</p>
            <ul className="tips">
              {c.encourage.tips.map((tip) => <li key={tip.head.en}><strong>{t(tip.head)}</strong><span>{t(tip.body)}</span></li>)}
            </ul>
          </div>
        </section>

        <section className="pad" aria-labelledby="rd-what">
          <div className="rd">
            <h2 id="rd-what" className="sec serif">{t(c.what.title)}</h2>
            <p>{t(c.what.intro)}</p>
            <p className="tip">{t(c.what.levelTip)}</p>
            {c.what.groups.map((g) => (
              <div className="genre" key={g.name.en}>
                <h3 className="serif">{t(g.name)}</h3>
                <ul className="books">
                  {g.books.map((b) => (
                    <li key={b.title}>
                      <span><i>{b.title}</i>{b.older && <span className="older">{t(c.what.older)}</span>}</span>
                      <span className="by">{b.author}</span>
                      <span className="why">{t(b.why)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {picks.length > 0 && (
          <section className="pad band" aria-labelledby="rd-picks" data-picks="">
            <div className="rd">
              <h2 id="rd-picks" className="sec serif">{t(c.picks.title)}</h2>
              <p className="mute">{t(c.picks.intro)}</p>
              <ul className="books">
                {picks.map((p) => (
                  <li key={`${p.by}-${p.title}`}>
                    <span><i>{p.title}</i></span>
                    <span className="by">{p.author} · {tt("picked by", "dipilih oleh")} {p.by}</span>
                    <span className="why">{t(p.why)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        <section className={`pad ${picks.length > 0 ? "" : "band"}`} aria-labelledby="rd-where">
          <div className="rd">
            <h2 id="rd-where" className="sec serif">{t(c.where.title)}</h2>
            <p className="mute">{t(c.where.intro)}</p>
            {c.where.places.map((pl) => {
              const name = typeof pl.name === "string" ? pl.name : t(pl.name);
              return (
                <div className="card" key={name}>
                  <h3>{pl.url ? <Out href={pl.url} newTab={newTab}>{name}</Out> : name}</h3>
                  <span>{t(pl.what)}</span>
                  {pl.caveat && <span className="catch">{t(pl.caveat)}</span>}
                </div>
              );
            })}
          </div>
        </section>

        <section className="pad" aria-labelledby="rd-news">
          <div className="rd">
            <h2 id="rd-news" className="sec serif">{t(c.news.title)}</h2>
            {c.news.paragraphs.map((p) => <p key={p.en}>{t(p)}</p>)}
            <p className="closing">{t(c.closing)}</p>
          </div>
        </section>
      </main>
    </div>
  );
}
