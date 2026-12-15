"use client";

/* ------------------------------------------------------------------------------------------------
 * The founders block of the landing page (16 Dec 2026), placed right after the 2027 dates. It replaces Version 4's
 * "From the founders" letter card. Approved design: the founders mockup (Main.dc.html, 16 Dec 2026), drawn with the
 * landing's own classes in ./landing-css.ts (the `fd-` rules).
 * Order: heading, the letter (salutation and the first two sentences, then "Read the full letter" opens the rest, the
 * sign-off and the signatures), the two founder cards, the photo journal, "Before you apply", the free maths check band.
 * ALL the words and photos are in ./founders-content.ts. Text still in [brackets] and journal entries without a photo
 * never show; see the rules at the bottom of that file.
 * ---------------------------------------------------------------------------------------------- */
import { useState } from "react";

import { FOUNDERS, readyJournal, ready, shown, type Founder, type FoundersContent, type Lang } from "./founders-content";

const LinkIcon = ({ kind }: { kind: "linkedin" | "instagram" }) => (
  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    {kind === "linkedin"
      ? <><rect x="3" y="3" width="18" height="18" rx="3" /><path d="M8 10v7M8 7v.01M12 17v-4a2 2 0 0 1 4 0v4M12 10v7" /></>
      : <><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><path d="M17.5 6.5v.01" /></>}
  </svg>
);

function FounderCard({ f, lang }: { f: Founder; lang: Lang }) {
  const badge = shown(f.badge, lang), role = shown(f.role, lang), quote = shown(f.quote, lang);
  const rows = f.timeline.map((r) => [shown(r.when, lang), shown(r.what, lang)] as const).filter((r): r is readonly [string, string] => !!r[0] && !!r[1]);
  const links = f.links.filter((l) => ready(l.href) && ready(l.label));
  return (
    <article className="fd-card">
      <div className="fd-id">
        {ready(f.photo)
          ? <span className="fd-pic"><img src={f.photo} alt={f.name} width={112} height={112} loading="lazy" /></span>
          : <span className="fd-pic fd-initial" aria-hidden="true">{f.name.trim()[0]}</span>}
        <div>
          {badge && <span className="fd-kicker">{badge}</span>}
          <h3>{f.name}</h3>
          {role && <span className="fd-role">{role}</span>}
        </div>
      </div>
      {rows.length > 0 && (
        <dl className="fd-rows">
          {rows.map(([when, what]) => <div key={when} className="fd-trow"><dt className="fd-kicker">{when}</dt><dd>{what}</dd></div>)}
        </dl>
      )}
      {quote && <blockquote className="fd-quote">“{quote}”</blockquote>}
      {links.length > 0 && (
        <div className="fd-links">
          {links.map((l) => (
            <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer" aria-label={`${f.name}, ${l.kind === "linkedin" ? "LinkedIn" : "Instagram"}`}>
              <LinkIcon kind={l.kind} />{l.label}
            </a>
          ))}
        </div>
      )}
    </article>
  );
}

/** The whole founders block. `content` is only for tests; the page uses FOUNDERS. */
export function FoundersSection({ lang, onCheck, content = FOUNDERS }: { lang: Lang; onCheck: () => void; content?: FoundersContent }) {
  const [full, setFull] = useState(false);
  const c = content, L = c.letter;
  const s = (x: Parameters<typeof shown>[0]) => shown(x, lang);
  const paras = L.paragraphs.map((p) => s(p)).filter((p): p is string => !!p);
  const first = paras.slice(0, L.shownBeforeMore), rest = paras.slice(L.shownBeforeMore);
  const signers = c.founders.filter((f) => ready(f.signature));
  const journal = readyJournal(c.journal.entries);
  const points = c.beforeYouApply.points.filter((p) => s(p.lead));
  const more = lang === "id" ? "Baca surat lengkapnya" : "Read the full letter";
  const less = lang === "id" ? "Tutup" : "Show less";
  const sigBlock = (
    <>
      {s(L.signOff) && <p className="fd-signoff">{s(L.signOff)}</p>}
      <div className="fd-sigs">
        {signers.map((f) => <div key={f.name}><span className="fd-sig">{f.signature}</span>{s(f.signedAs) && <span className="fd-signed">{s(f.signedAs)}</span>}</div>)}
      </div>
      {L.ps && s(L.ps) && <p className="fd-ps">{s(L.ps)}</p>}
    </>
  );
  return (
    <>
      <section className="ink fd-top" aria-labelledby="nx-team">
        <div className="w fd-stack">
          <div className="fd-head">
            {s(c.eyebrow) && <span className="fd-eyebrow">{s(c.eyebrow)}</span>}
            <h2 id="nx-team">{s(c.title) ?? s(c.eyebrow)}</h2>
            {s(c.lede) && <p className="fd-lede">{s(c.lede)}</p>}
          </div>
          <div className="fd-sheet-wrap">
            <div className="fd-sheet">
              <div className="fd-letterhead"><span className="fd-brand">{L.letterhead}</span></div>
              {s(L.place) && <p className="fd-date">{s(L.place)}</p>}
              {s(L.greeting) && <p className="fd-greet">{s(L.greeting)}</p>}
              <div className={`fd-body${!full && rest.length ? " fd-cut" : ""}`}>
                {first.map((p) => <p key={p}>{p}</p>)}
              </div>
              {rest.length > 0 ? (
                <>
                  <div id="nx-letter-more" className="fd-more" hidden={!full}>
                    <div className="fd-body">{rest.map((p) => <p key={p}>{p}</p>)}</div>
                    {sigBlock}
                  </div>
                  <button type="button" className="fd-toggle" aria-expanded={full} aria-controls="nx-letter-more" onClick={() => setFull(!full)}>
                    {full ? less : more}
                    <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true" className={full ? "up" : undefined}><path d="M5 8l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                  </button>
                </>
              ) : sigBlock}
            </div>
          </div>
          <div className="fd-two">
            {c.founders.map((f) => <FounderCard key={f.name} f={f} lang={lang} />)}
          </div>
        </div>
      </section>

      {journal.length > 0 && (
        <section className="cream fd-journal" aria-labelledby="nx-journal">
          <div className="w fd-stack">
            <div className="fd-jhead">
              <h2 id="nx-journal">{s(c.journal.title)}{s(c.journal.years) && <> <em>{s(c.journal.years)}</em></>}</h2>
              {journal.length > 2 && s(c.journal.scrollHint) && <span className="soft">{s(c.journal.scrollHint)}</span>}
            </div>
            <div className="fd-strip" role="group" tabIndex={0} aria-label={s(c.journal.title) ?? undefined}>
              {journal.map((e) => (
                <figure key={e.photo} className={`fd-fig ${e.shape}`}>
                  <img src={e.photo} alt={s(e.alt) ?? ""} loading="lazy" />
                  <figcaption><span className="fd-when">{s(e.when)}</span><span className="fd-cap">{s(e.caption)}</span></figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      {points.length > 0 && (
        <section className={`cream fd-before${journal.length ? "" : " alone"}`} aria-labelledby="nx-before">
          <div className="w">
            <div className="fd-before-grid">
              <div className="fd-before-head">
                <h2 id="nx-before">{s(c.beforeYouApply.title)}</h2>
                {s(c.beforeYouApply.lede) && <p className="soft">{s(c.beforeYouApply.lede)}</p>}
              </div>
              <div className="fd-points">
                {points.map((p) => <p key={p.lead.en}><b>{s(p.lead)}</b>{s(p.detail) && <> {s(p.detail)}</>}</p>)}
              </div>
            </div>
          </div>
        </section>
      )}

      <section className="fd-band" aria-labelledby="nx-check">
        <div className="w fd-band-row">
          <div>
            <h2 id="nx-check">{s(c.check.title)}</h2>
            {s(c.check.line) && <p>{s(c.check.line)}</p>}
          </div>
          <button type="button" className="fd-cta" onClick={onCheck}>{s(c.check.button)}</button>
        </div>
      </section>
    </>
  );
}
