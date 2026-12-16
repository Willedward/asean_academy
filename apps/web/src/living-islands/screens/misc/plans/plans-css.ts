/* ------------------------------------------------------------------------------------------------
 * // NEW (16 Dec 2026): styles of the public plans page (./plans-page.tsx). Ported from the approved artboard
 * (plans/project/Main.dc.html), with the landing page's colours and fonts (../interest/landing-css.ts).
 * Everything is scoped under .np. Phone first; wider screens from 760px.
 * ---------------------------------------------------------------------------------------------- */
export const PLANS_CSS = `
.np { --ink:#0f3d40;--teal:#176f77;--cream:#fffaf0;--line:#e4e1d8;--mute:#4e6667;--amber:#f2a93b;--sand:#f1ebdd;--tint:#fdf3dc;
  font-family:var(--font-figtree, Figtree),system-ui,sans-serif;color:var(--ink);background:var(--cream);min-height:100dvh;-webkit-font-smoothing:antialiased }
.np *, .np *::before, .np *::after { box-sizing:border-box }
.np a { color:var(--teal) } .np a:hover { color:var(--ink) }
.np .serif { font-family:var(--font-display, Fraunces),Georgia,serif }
.np .w { max-width:1180px;margin:0 auto }
.np .pad { padding:48px 18px }
.np .bar { display:flex;align-items:center;justify-content:space-between;gap:12px;max-width:1180px;margin:0 auto;padding:16px 18px }
.np .logo { font-weight:800;font-size:20px;color:var(--ink);text-decoration:none } .np .logo b { color:var(--teal) }
.np .lang { display:inline-flex;gap:2px;padding:4px;border:1px solid #7f9292;border-radius:999px;background:#fff }
.np .lang button { min-width:40px;height:36px;border:0;border-radius:999px;background:transparent;color:var(--ink);font:700 13px var(--font-figtree, Figtree),sans-serif;cursor:pointer }
.np .lang button[aria-pressed=true] { background:var(--ink);color:#fff }
.np .hero { display:flex;flex-direction:column;align-items:center;text-align:center;gap:18px;padding:40px 18px 32px }
.np .eyebrow { font:800 12px/1.4 var(--font-figtree, Figtree),sans-serif;letter-spacing:.14em;text-transform:uppercase;color:var(--teal) }
.np h1 { margin:0;font-weight:500;font-size:38px;line-height:1.05;letter-spacing:-.02em;max-width:16ch }
.np .sub { margin:0;font-size:19px;line-height:1.55;color:var(--mute);max-width:46ch }
.np .seg { margin-top:18px;display:flex;gap:4px;padding:5px;background:var(--sand);border-radius:999px;width:100% }
.np .seg button { flex:1;display:inline-flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:8px;min-height:44px;padding:10px 12px;border:0;border-radius:999px;background:transparent;color:var(--ink);font:700 14px/1.2 var(--font-figtree, Figtree),sans-serif;cursor:pointer }
.np .seg button[aria-checked=true] { background:var(--ink);color:#fff }
.np .save { font-size:12px;font-weight:800;padding:4px 8px;border-radius:999px;background:var(--amber);color:var(--ink) }
.np .cards { display:grid;grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr));gap:24px;align-items:stretch }
.np .plan { position:relative;background:#fff;border:1px solid var(--line);border-radius:20px;padding:32px 28px;display:flex;flex-direction:column;gap:24px }
.np .plan.dark { background:var(--ink);color:#fff;border-color:var(--ink);box-shadow:0 24px 48px rgba(15,61,64,.22) }
.np .plan h2 { margin:0;font-weight:600;font-size:28px }
.np .plan .lead { margin:0;color:var(--mute);font-size:16px;line-height:1.5 }
.np .plan.dark .lead, .np .plan.dark .unit, .np .plan.dark .note, .np .plan.dark .plus { color:#c9dcd9 }
.np .flag { position:absolute;top:-14px;left:28px;background:var(--amber);color:var(--ink);font:800 12px/1 var(--font-figtree, Figtree),sans-serif;letter-spacing:.06em;text-transform:uppercase;padding:8px 12px;border-radius:999px }
.np .price { display:flex;flex-direction:column;gap:4px;min-height:96px }
.np .amt { display:flex;align-items:baseline;gap:8px;flex-wrap:nowrap;white-space:nowrap }
.np .amt .n { font-weight:600;font-size:clamp(34px,3.2vw,46px);letter-spacing:-.02em }
.np .unit { color:var(--mute);font-size:16px } .np .note { color:var(--mute);font-size:15px }
.np .cta { display:flex;justify-content:center;align-items:center;text-align:center;min-height:50px;padding:0 16px;border-radius:999px;font-weight:700;font-size:16px;text-decoration:none }
.np .cta:focus-visible, .np .seg button:focus-visible, .np .lang button:focus-visible, .np summary:focus-visible { outline:3px solid var(--amber);outline-offset:3px }
.np .cta.line { border:1.5px solid var(--ink);color:var(--ink) }
.np .cta.teal { background:var(--teal);color:#fff } .np .cta.teal:hover { color:#fff;background:var(--ink) }
.np .cta.gold { background:var(--amber);color:var(--ink);font-weight:800 } .np .cta.gold:hover { color:var(--ink);background:#f6c066 }
.np .list { border-top:1px solid var(--line);padding-top:22px;display:flex;flex-direction:column;gap:14px }
.np .plan.dark .list { border-top-color:rgba(255,255,255,.16) }
.np .plus { font-size:14px;font-weight:700;color:var(--mute) }
.np .list ul { list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:12px;font-size:16px;line-height:1.45 }
.np .list li { display:flex;gap:10px;align-items:flex-start } .np .plan.dark .list li { color:#e8f1ef }
.np .list svg { flex:none;margin-top:3px }
.np .later { font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#8a5a00 }
.np .plan.dark .later { color:#f2c97a }
.np .band { background:#fff;border-top:1px solid var(--line);border-bottom:1px solid var(--line) }
.np h2.sec { margin:0;font-weight:500;font-size:32px;letter-spacing:-.01em }
.np .stack { display:flex;flex-direction:column;gap:28px }
.np .scroll { overflow-x:auto;border:1px solid var(--line);border-radius:16px }
.np table { width:100%;min-width:720px;border-collapse:separate;border-spacing:0 }
.np th, .np td { border-bottom:1px solid var(--line);font-size:15px }
.np tbody tr:last-child th, .np tbody tr:last-child td { border-bottom:0 }
.np thead th { padding:18px 12px;font-size:19px;font-weight:600 }
.np tbody th { text-align:left;padding:16px 20px;font-weight:500 }
.np tbody td { text-align:center;padding:16px 12px }
.np .hot { background:var(--tint) }
.np .no { color:#9aa9a9 }
.np .steps { list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:28px }
.np .steps li { display:flex;flex-direction:column;gap:10px;border-top:2px solid var(--ink);padding-top:18px }
.np .steps .k { font-size:30px;color:var(--teal) } .np .steps strong { font-size:18px } .np .steps span { color:var(--mute);line-height:1.5 }
.np .faq { max-width:820px;margin:0 auto;display:flex;flex-direction:column;gap:8px }
.np details { border-bottom:1px solid var(--line);padding:18px 0 }
.np summary { cursor:pointer;list-style:none;font-weight:700;font-size:18px } .np summary::-webkit-details-marker { display:none }
.np details p { margin:12px 0 0;color:var(--mute);line-height:1.6 }
@media (min-width:760px) {
  .np .pad { padding:72px 40px } .np .bar { padding:20px 40px }
  .np .hero { padding:72px 40px 40px } .np h1 { font-size:56px }
  .np .seg { width:auto } .np .seg button { flex:none;padding:10px 22px;font-size:16px }
  .np h2.sec { font-size:38px }
}
`;
