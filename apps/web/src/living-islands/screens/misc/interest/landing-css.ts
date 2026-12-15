/* ------------------------------------------------------------------------------------------------
 * // NEW (16 Dec 2026): the styles of the landing page's Version 4 sections (./sections-v4.tsx).
 * Design: design/landing-below-hero-2026-12-13/. One card style everywhere: 2px dark outline, 24px corners, a hard
 * offset shadow, a tilted amber sticker. Everything is scoped under .nx. `.in-desk` is the laptop layout, like the rest
 * of the page; phone is the default. Element rules skip anything inside .nk (the real form and the app screens), so
 * Tailwind keeps styling those.
 * ---------------------------------------------------------------------------------------------- */
export const LANDING_CSS = `
.nx { --ink:#0f3d40;--ink2:#0a2a2c;--teal:#1b7f88;--teal-d:#176f77;--cream:#fffaf0;--sea:#e6f0ef;--line:#e4e1d8;--mute:#4e6667;--amber:#f2a93b;--amber-l:#f6e3b4; --mint:#cfeae5;--peach:#fad5c7;--butter:#f8e7b8;--on-ink:#f4f1ea;--on-ink-2:#cfe6e2; font-family:Figtree,system-ui,sans-serif;color:var(--ink);-webkit-font-smoothing:antialiased }
.nx *:where(:not(.nk *)) { box-sizing:border-box;min-width:0 }
.nx .w { max-width:1120px;margin:0 auto;padding:0 20px }
.in-desk .nx .w { padding:0 40px }
.nx section:where(:not(.nk *)) { padding:72px 0 }
.in-desk .nx section:where(:not(.nk *)) { padding:120px 0 }
.nx .ink { background:var(--ink);color:var(--on-ink) }
.nx .sea { background:var(--sea) }
.nx .cream { background:var(--cream) }
.nx h2:where(:not(.nk *)) { font-family:Fraunces,Georgia,serif;font-weight:600;font-size:36px;line-height:1.05;letter-spacing:-.02em;margin:0;text-wrap:balance }
.in-desk .nx h2:where(:not(.nk *)) { font-size:54px }
.nx h3:where(:not(.nk *)) { font-weight:800;font-size:19px;line-height:1.25;margin:0 }
.nx p:where(:not(.nk *)) { margin:0;font-size:16px;line-height:1.55;max-width:62ch }
.in-desk .nx p:where(:not(.nk *)) { font-size:17px }
.nx .lede { color:var(--mute);margin-top:18px;max-width:48ch }
.nx .ink .lede, .nx .ink .soft { color:var(--on-ink-2) }
.nx .soft { color:var(--mute) }
.nx .chip { display:inline-block;font:700 11px/1.5 Figtree,sans-serif;color:#7a4f22;background:#fff4dc;border:1px dashed #b88a42;border-radius:4px;padding:0 5px;white-space:nowrap;vertical-align:1px }
.nx a:where(:not(.nk *)) { color:inherit }
.nx .tlink { display:inline-block;font-weight:700;color:var(--teal-d);text-decoration:underline;text-underline-offset:5px;text-decoration-thickness:1.5px;margin-top:20px }
.nx .btn { display:inline-flex;align-items:center;justify-content:center;gap:12px;height:52px;padding:0 10px 0 28px;border-radius:999px;background:var(--teal);color:#fff;font:700 16px Figtree,sans-serif;border:0;cursor:pointer;text-decoration:none;box-shadow:0 4px 0 var(--ink2);transition:transform .12s,box-shadow .12s }
.nx .btn:hover { transform:translateY(2px);box-shadow:0 2px 0 var(--ink2) }
.nx .btn i:where(:not(.nk *)) { width:32px;height:32px;border-radius:50%;background:rgba(255,255,255,.22);display:grid;place-items:center }
.nx .btn:focus-visible, .nx summary:focus-visible:where(:not(.nk *)), .nx a:focus-visible:where(:not(.nk *)), .nx button:focus-visible:where(:not(.nk *)) { outline:3px solid var(--amber);outline-offset:3px }
.nx .card { background:#fff;border:2px solid var(--ink);border-radius:24px;box-shadow:7px 7px 0 var(--ink);position:relative;color:var(--ink) }
.nx .card.on-ink { box-shadow:7px 7px 0 var(--amber) }
.nx .sticker { position:absolute;top:-15px;right:22px;background:var(--amber);color:var(--ink2);font:800 12px/1 Figtree,sans-serif;letter-spacing:.05em;text-transform:uppercase;padding:8px 12px;border-radius:8px;transform:rotate(3deg);z-index:2;white-space:nowrap }
.nx .sticker.l { right:auto;left:22px;transform:rotate(-3deg) }
.nx .mas { display:block;pointer-events:none }
.nx .mas svg:where(:not(.nk *)) { width:100%;height:auto;overflow:visible;display:block }
.nx .tilt-a { transform:rotate(-1.2deg) }
.nx .tilt-b { transform:rotate(.9deg) }
.nx .tilt-c { transform:rotate(-.6deg) }
.nx .phone { --s:.58;position:relative;width:calc(360px*var(--s));height:calc(780px*var(--s));border:2px solid var(--ink);border-radius:30px;overflow:hidden;background:#fbfaf7;box-shadow:6px 6px 0 var(--ink);flex:none }
.nx:where(:not(.in-desk *)) .phone { --s:.5 }
.nx .phone>div:where(:not(.nk *)) { position:absolute;left:0;top:0;transform-origin:top left;width:360px;height:780px }
.nx .tl { padding:56px 0 64px!important;background:var(--cream) }
.in-desk .nx .tl { padding:72px 0 96px!important }
.nx .tl .card { padding:28px 24px 8px }
.in-desk .nx .tl .card { padding:40px 44px 24px }
.nx .tl h2:where(:not(.nk *)) { font-size:26px;letter-spacing:-.01em }
.in-desk .nx .tl h2:where(:not(.nk *)) { font-size:34px }
.nx .tl .src { font-size:13px;color:var(--mute);margin-top:6px }
.nx .stops { list-style:none;margin:28px 0 0;padding:0;display:grid }
.nx .stop { position:relative;padding:0 0 22px 30px }
.nx .stop::before { content:"";position:absolute;left:6px;top:8px;bottom:-8px;width:2px;background:#9cc9c4 }
.nx .stop:last-child::before { display:none }
.nx .stop::after { content:"";position:absolute;left:0;top:4px;width:14px;height:14px;border-radius:50%;background:var(--cream);border:2px solid var(--ink) }
.nx .stop.key::after { background:var(--amber);border-color:var(--ink);box-shadow:0 0 0 5px var(--amber-l) }
.nx .stop .when { font-family:Fraunces,Georgia,serif;font-weight:600;font-size:22px;line-height:1.1;display:block }
.nx .stop .what { font-size:15px;color:var(--mute);display:block;margin-top:2px }
.in-desk .nx .stops { grid-template-columns:1.3fr 1fr 1fr 1fr 1fr;margin-top:36px }
.in-desk .nx .stop { padding:30px 20px 12px 0 }
.in-desk .nx .stop::before { left:0;right:0;top:6px;bottom:auto;width:auto;height:2px }
.in-desk .nx .stop:last-child::before { display:block;right:40% }
.in-desk .nx .stop::after { top:0 }
.in-desk .nx .stop .when { font-size:27px }
.nx .why { display:grid;gap:44px }
.in-desk .nx .why { grid-template-columns:5fr 7fr;gap:80px;align-items:center }
.nx .stack3 { display:grid;gap:22px }
.nx .stat { padding:20px 22px;display:grid;grid-template-columns:96px 1fr;gap:14px;align-items:center }
.nx .stat>div:where(:not(.nk *)) { align-self:center }
.in-desk .nx .stat { grid-template-columns:176px 1fr;gap:24px;padding:24px 30px }
.nx .stat .n { font-family:Figtree,system-ui,sans-serif;font-weight:800;font-size:50px;line-height:1;letter-spacing:-.04em;font-variant-numeric:lining-nums tabular-nums;text-align:center;justify-self:stretch;align-self:center }
.in-desk .nx .stat .n { font-size:84px }
.nx .stat p:where(:not(.nk *)) { font-size:15.5px;color:var(--mute);margin-top:4px }
.nx .stat:nth-child(1) { background:var(--butter) }
.nx .stat:nth-child(2) { background:var(--mint) }
.nx .stat:nth-child(3) { background:var(--peach) }
.nx .parts-head { max-width:640px;margin-bottom:44px }
.in-desk .nx .parts-head { margin-bottom:64px }
.nx .bento { display:grid;gap:26px }
.in-desk .nx .bento { grid-template-columns:1.15fr 1fr 1fr;grid-template-rows:auto auto;gap:32px }
.nx .bento .card { padding:26px 24px }
.nx .bento h3:where(:not(.nk *)) { font-family:Fraunces,Georgia,serif;font-weight:600;font-size:30px;letter-spacing:-.01em;margin:0 0 8px }
.nx .bento p:where(:not(.nk *)) { font-size:15.5px;color:var(--mute) }
.nx .b-math { background:var(--butter);display:flex;flex-direction:column;padding-bottom:0!important }
.in-desk .nx .b-math { grid-row:span 2 }
.nx .b-math .ph { margin:20px -24px 0;height:250px;overflow:hidden;border-radius:0 0 22px 22px;display:flex;justify-content:center }
.in-desk .nx .b-math .ph { flex:1;height:auto;min-height:300px }
.nx .b-math .ph .phone { margin-top:12px;transform:rotate(3deg) }
.nx .b-eng { background:#fff }
.nx .b-gat { background:var(--mint) }
.nx .b-int { background:var(--peach) }
.in-desk .nx .b-int { grid-column:2/4 }
.nx .frag { margin-top:16px;background:#fff;border:2px solid var(--ink);border-radius:12px;padding:11px 13px;font-size:14px;line-height:1.5 }
.nx .frag .mk { float:right;font-weight:800;font-size:11px;background:var(--amber-l);border-radius:5px;padding:1px 6px;margin-left:8px }
.nx .frag s:where(:not(.nk *)) { color:#5c6d6d }
.nx .frag .note { display:block;margin-top:6px;color:#9a4a22;font-weight:700 }
.nx .gat { flex:none;display:grid;grid-template-columns:repeat(3,24px);gap:4px }
.nx .gat i:where(:not(.nk *)) { width:24px;height:24px;border:2px solid var(--ink);border-radius:5px;display:grid;place-items:center;font-style:normal;font-weight:800;font-size:12px }
.nx .gat i.f { background:var(--ink) }
.nx .gat i.h { background:linear-gradient(90deg,var(--ink) 50%,transparent 50%) }
.nx .gat i.q { border-style:dashed;color:var(--teal-d) }
.nx .frag.gatw { display:flex;gap:14px;align-items:center }
.nx .week { display:grid;gap:56px }
.in-desk .nx .week { grid-template-columns:5fr 7fr;gap:88px;align-items:center }
.nx .wk-visual { position:relative;height:calc(780px*.5 + 40px);margin-top:36px;max-width:440px }
.in-desk .nx .wk-visual { height:calc(780px*.58 + 40px) }
.nx .wk-visual .phone { position:absolute;left:10px;top:20px;transform:rotate(-4deg) }
.nx .wa { position:absolute;right:0;bottom:30px;width:min(260px,62%);background:#e7f6e9;border:2px solid var(--ink);border-radius:4px 18px 18px 18px;padding:12px 14px 10px;box-shadow:5px 5px 0 var(--ink) }
.nx .wa p:where(:not(.nk *)) { font-size:14.5px;color:#173f2b }
.nx .wa .meta { display:flex;justify-content:space-between;font-size:12px;color:#3f5f4c;margin-top:6px }
.nx .tt { padding:10px 24px }
.in-desk .nx .tt { padding:14px 36px }
.nx .days { list-style:none;margin:0;padding:0 }
.nx .days li:where(:not(.nk *)) { display:grid;grid-template-columns:52px 1fr auto;gap:14px;align-items:baseline;padding:16px 0;border-bottom:1px solid var(--line) }
.nx .days li:last-child:where(:not(.nk *)) { border-bottom:0 }
.nx .days .d { font-weight:700;font-size:14px;color:var(--mute) }
.nx .days b:where(:not(.nk *)) { font-weight:800;font-size:17px;display:block }
.nx .days .s { font-size:14px;color:var(--mute) }
.nx .days .t { font-weight:700;font-size:13px;font-variant-numeric:tabular-nums;background:var(--sea);border-radius:999px;padding:4px 10px }
.nx .days li.you .t { background:var(--amber-l) }
.nx .found { display:grid;gap:56px }
.in-desk .nx .found { grid-template-columns:7fr 5fr;gap:88px;align-items:center }
.nx .letter { background:var(--cream);padding:30px 26px }
.in-desk .nx .letter { padding:48px 48px 44px }
.nx blockquote:where(:not(.nk *)) { margin:0;font-family:Fraunces,Georgia,serif;font-weight:500;font-size:24px;line-height:1.32;letter-spacing:-.01em;text-wrap:pretty;color:var(--ink) }
.in-desk .nx blockquote:where(:not(.nk *)) { font-size:32px }
.nx blockquote p:where(:not(.nk *)) { max-width:none;font-size:inherit;line-height:inherit;margin-bottom:.6em }
.nx .letter .tlink { margin-top:12px }
.nx .sig { display:grid;gap:18px;position:relative }
.nx .who { display:grid;grid-template-columns:60px 1fr;gap:16px;align-items:center;padding:14px 0;border-bottom:1px solid rgba(244,241,234,.22) }
.nx .av { width:60px;height:60px;border-radius:50%;background:var(--butter);border:2px solid var(--amber);display:grid;place-items:center;font-family:Fraunces,Georgia,serif;font-size:26px;color:var(--ink) }
.nx .who b:where(:not(.nk *)) { display:block;font-size:18px }
.nx .who>div>span:where(:not(.nk *)) { font-size:14px;color:var(--on-ink-2) }
.nx .vh { position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap }
.nx .disc { background:var(--cream);border:2px solid var(--ink);border-radius:50%;box-shadow:5px 5px 0 var(--amber);padding:12px 12px 8px }
.nx .found .mas { width:110px;margin:8px 0 0 auto }
.in-desk .nx .found .mas { width:132px }
.nx .early { display:grid;gap:56px }
.in-desk .nx .early { grid-template-columns:1fr 1fr;gap:88px;align-items:center }
.nx .steps { list-style:none;padding:0;margin:32px 0 0;display:grid;gap:14px }
.nx .steps li:where(:not(.nk *)) { display:grid;grid-template-columns:40px 1fr;gap:16px;padding:16px 18px;background:#fff;border:2px solid var(--ink);border-radius:18px;box-shadow:4px 4px 0 var(--ink) }
.nx .steps .k { width:34px;height:34px;border-radius:50%;background:var(--amber);border:2px solid var(--ink);display:grid;place-items:center;font-weight:800;font-size:15px;color:var(--ink2) }
.nx .steps b:where(:not(.nk *)) { display:block;font-size:17px;font-weight:800;margin-bottom:2px }
.nx .steps span:where(:not(.nk *)) { font-size:15px;color:var(--mute) }
.nx .price { padding:30px 26px;box-shadow:8px 8px 0 var(--ink) }
.in-desk .nx .price { padding:40px }
.nx .price .amt { font-family:Fraunces,Georgia,serif;font-size:72px;font-weight:600;line-height:.9;letter-spacing:-.03em }
.nx .price ul:where(:not(.nk *)) { list-style:none;padding:0;margin:24px 0 28px;display:grid;gap:11px }
.nx .price li:where(:not(.nk *)) { display:flex;gap:10px;font-size:15.5px;align-items:flex-start }
.nx .price li svg:where(:not(.nk *)) { flex:none;margin-top:3px;color:var(--teal) }
.nx .price .btn { width:100%;justify-content:center;padding:0 28px }
.nx .price .after { font-size:13px;color:var(--mute);margin-top:16px;text-align:center;max-width:none }
.nx .faq { display:grid;gap:40px }
.in-desk .nx .faq { grid-template-columns:4fr 7fr;gap:80px;align-items:start }
.nx details { background:#fff;border:2px solid var(--ink);border-radius:16px;margin-bottom:12px }
.nx details[open] { box-shadow:5px 5px 0 var(--ink);background:#fff }
.nx summary:where(:not(.nk *)) { list-style:none;cursor:pointer;display:flex;justify-content:space-between;gap:16px;align-items:center;padding:17px 20px;font-weight:800;font-size:17px }
.nx summary:where(:not(.nk *))::-webkit-details-marker { display:none }
.nx summary svg:where(:not(.nk *)) { flex:none;transition:transform .2s }
.nx details[open] summary svg:where(:not(.nk *)) { transform:rotate(45deg) }
.nx details p:where(:not(.nk *)) { padding:0 56px 20px 20px;color:var(--mute);font-size:16px }
.nx .ask { margin-top:32px;padding:24px 22px 22px;background:var(--butter);position:relative }
.nx .ask b:where(:not(.nk *)) { display:block;font-size:19px;margin-bottom:4px;max-width:70% }
.nx .ask p:where(:not(.nk *)) { font-size:15px;color:#3f5a5b;max-width:76% }
.nx .ask .btn { height:46px;margin-top:16px;background:#17796f;font-size:15px;padding:0 22px }
.nx .ask .mas { position:absolute;right:14px;top:-34px;width:78px }
@media (prefers-reduced-motion:reduce) {
  .nx *:where(:not(.nk *)) { transition:none!important }
}
.nx .final { display:grid;gap:64px }
.in-desk .nx .final { grid-template-columns:1fr 1fr;gap:88px;align-items:center }
.nx .ticks { list-style:none;padding:0;margin:28px 0 0;display:grid;gap:12px }
.nx .ticks li:where(:not(.nk *)) { display:flex;gap:12px;align-items:flex-start;font-size:16px }
.nx .ticks li svg:where(:not(.nk *)) { flex:none;margin-top:3px;color:var(--amber) }
.nx .formcard { background:var(--cream);color:var(--ink);padding:26px 22px;display:grid;gap:16px;margin-top:40px }
.in-desk .nx .formcard { padding:38px;margin-top:0 }
.nx .formcard .mas { position:absolute;right:24px;top:-52px;width:92px;z-index:2 }
.nx:where(:not(.in-desk *)) form { padding-top:52px }
.nx footer { background:var(--ink2);color:var(--on-ink-2);padding:56px 0 0;overflow:hidden;position:relative;container-type:inline-size }
.nx footer .w { display:grid;gap:28px }
.in-desk .nx footer .w { grid-template-columns:2fr 1fr 1fr;gap:48px }
.nx footer .logo { color:#fff;font-size:20px;margin-bottom:10px;display:block }
.nx footer h4:where(:not(.nk *)) { margin:0 0 10px;font-weight:700;font-size:14px;color:#fff }
.nx footer ul:where(:not(.nk *)) { list-style:none;margin:0;padding:0;display:grid;gap:8px;font-size:15px }
.nx footer .legal { grid-column:1/-1;border-top:1px solid rgba(255,255,255,.12);padding-top:20px;font-size:13px;display:flex;flex-wrap:wrap;gap:8px 24px;justify-content:space-between }
.nx footer .chip { background:transparent;color:#f6e3b4;border-color:#8a7a55 }
.nx footer .big { font-family:Fraunces,Georgia,serif;font-weight:600;color:rgba(255,255,255,.07);font-size:21cqw;line-height:.8;letter-spacing:-.04em;text-align:center;white-space:nowrap;margin-top:28px;transform:translateY(18%);user-select:none }
.in-desk .nx footer .big { font-size:300px }
.nx .choose { margin-top:44px;padding:26px 22px 24px }
.in-desk .nx .choose { margin-top:64px;padding:36px 44px 40px }
.nx .choose h3:where(:not(.nk *)) { font-family:Fraunces,Georgia,serif;font-weight:600;font-size:26px;letter-spacing:-.01em }
.in-desk .nx .choose h3:where(:not(.nk *)) { font-size:34px }
.nx .tabs { display:flex;gap:8px;margin:18px 0 22px;flex-wrap:wrap }
.nx .tabs button { height:44px;padding:0 20px;border:2px solid var(--ink);border-radius:999px;background:#fff;color:var(--ink);font:700 15px Figtree,sans-serif;cursor:pointer }
.nx .tabs button[aria-selected=true] { background:var(--amber);box-shadow:3px 3px 0 var(--ink) }
.nx .facts3 { display:grid;gap:18px }
.in-desk .nx .facts3 { grid-template-columns:repeat(3,1fr);gap:0 }
.nx .fact3 { padding:14px 0;border-top:1px solid var(--line) }
.in-desk .nx .fact3 { padding:4px 28px;border-top:0;border-left:1px solid var(--line) }
.in-desk .nx .fact3:first-child { padding-left:0;border-left:0 }
.nx .fact3 small:where(:not(.nk *)) { display:block;font-size:14px;font-weight:700;color:var(--mute);margin-bottom:6px }
.nx .fact3 b:where(:not(.nk *)) { font-family:Fraunces,Georgia,serif;font-weight:600;font-size:26px;line-height:1.1;letter-spacing:-.01em;display:block }
.in-desk .nx .fact3 b:where(:not(.nk *)) { font-size:30px }
.nx .choose .note { font-size:13px;color:var(--mute);margin-top:20px }
.nx .cover { margin-top:56px;padding:26px 22px 28px;background:#fff }
.in-desk .nx .cover { margin-top:80px;padding:36px 44px 40px }
.nx .cover h3:where(:not(.nk *)) { font-family:Fraunces,Georgia,serif;font-weight:600;font-size:26px }
.in-desk .nx .cover h3:where(:not(.nk *)) { font-size:34px }
.nx .chips { display:flex;flex-wrap:wrap;gap:10px;min-height:96px }
.nx .chips span:where(:not(.nk *)) { border:2px solid var(--ink);border-radius:999px;padding:7px 14px;font-weight:700;font-size:14.5px;background:var(--cream) }
.nx .chips span:nth-child(3n+1):where(:not(.nk *)) { background:var(--butter) }
.nx .chips span:nth-child(3n+2):where(:not(.nk *)) { background:var(--mint) }
.nx .chips span:nth-child(3n):where(:not(.nk *)) { background:var(--peach) }
.nx .cover .note { font-size:13px;color:var(--mute);margin-top:18px }
.nx .habit { margin-top:72px }
.in-desk .nx .habit { margin-top:104px }
.nx .habit-head { margin-bottom:32px }
.nx .habit-head h2:where(:not(.nk *)) { font-size:30px }
.in-desk .nx .habit-head h2:where(:not(.nk *)) { font-size:44px }
.nx .tiles { display:grid;gap:24px }
.in-desk .nx .tiles { grid-template-columns:repeat(3,1fr);gap:32px }
.nx .tile { padding:24px 22px }
.nx .tile h3:where(:not(.nk *)) { font-family:Fraunces,Georgia,serif;font-weight:600;font-size:28px;letter-spacing:-.01em;margin-bottom:4px }
.nx .tile p:where(:not(.nk *)) { font-size:15px;color:var(--mute) }
.nx .tile.t1 { background:var(--butter) }
.nx .tile.t2 { background:var(--mint) }
.nx .tile.t3 { background:var(--peach) }
.nx .week7 { display:flex;gap:8px;margin-top:18px }
.nx .week7 i:where(:not(.nk *)) { width:30px;height:30px;border-radius:50%;border:2px solid var(--ink);background:#fff;display:grid;place-items:center;font-style:normal;font-weight:800;font-size:12px }
.nx .week7 i.on { background:var(--amber) }
.nx .words { display:flex;flex-wrap:wrap;gap:8px;margin-top:18px }
.nx .words span:where(:not(.nk *)) { background:#fff;border:2px solid var(--ink);border-radius:10px;padding:4px 10px;font-weight:700;font-size:14px }
.nx .words span:nth-child(2n):where(:not(.nk *)) { transform:rotate(-2deg) }
.nx .words span:nth-child(2n+1):where(:not(.nk *)) { transform:rotate(1.5deg) }
.nx .board { margin-top:18px;display:grid;gap:10px }
.nx .board div:where(:not(.nk *)) { display:grid;grid-template-columns:28px 1fr auto;gap:10px;align-items:center;font-weight:700;font-size:14px }
.nx .board em:where(:not(.nk *)) { font-style:normal;width:28px;height:28px;border-radius:50%;background:#fff;border:2px solid var(--ink);display:grid;place-items:center;font-size:12px }
.nx .board .bar { height:12px;border-radius:99px;background:#fff;border:2px solid var(--ink);overflow:hidden }
.nx .board .bar b:where(:not(.nk *)) { display:block;height:100%;background:var(--teal) }
.nx .notsure { margin-top:64px;padding:26px 22px;background:var(--butter);display:grid;gap:20px;align-items:center }
.in-desk .nx .notsure { margin-top:96px;grid-template-columns:auto 1fr auto;gap:36px;padding:30px 44px }
.nx .notsure .mas { width:84px }
.nx .notsure h3:where(:not(.nk *)) { font-family:Fraunces,Georgia,serif;font-weight:600;font-size:26px }
.in-desk .nx .notsure h3:where(:not(.nk *)) { font-size:32px }
.nx .notsure p:where(:not(.nk *)) { color:#3f5a5b;font-size:15.5px;margin-top:4px }
.nx:where(:not(.in-desk *)) .tiles { display:flex;overflow-x:auto;scroll-snap-type:x mandatory;gap:18px;padding:24px 20px 26px;margin:0 -20px;scrollbar-width:none }
.nx:where(:not(.in-desk *)) .tiles::-webkit-scrollbar { display:none }
.nx:where(:not(.in-desk *)) .tile { flex:0 0 80%;scroll-snap-align:center }
.nx:where(:not(.in-desk *)) .habit { margin-top:56px }
.nx:where(:not(.in-desk *)) .habit-head { margin-bottom:4px }
.nx:where(:not(.in-desk *)) .fact3 { display:grid;grid-template-columns:1fr auto;gap:12px;align-items:baseline;padding:11px 0 }
.nx:where(:not(.in-desk *)) .fact3 small:where(:not(.nk *)) { margin:0 }
.nx:where(:not(.in-desk *)) .fact3 b:where(:not(.nk *)) { font-size:20px;text-align:right }
.nx:where(:not(.in-desk *)) .facts3 { gap:0 }
.nx:where(:not(.in-desk *)) .notsure { grid-template-columns:64px 1fr;gap:14px 16px }
.nx:where(:not(.in-desk *)) .notsure .mas { width:64px }
.nx:where(:not(.in-desk *)) .notsure .btn { grid-column:1/-1 }
.nx:where(:not(.in-desk *)) .notsure h3:where(:not(.nk *)) { font-size:24px }
.nx:where(:not(.in-desk *)) .cover, .nx:where(:not(.in-desk *)) .choose { margin-top:40px }
/* added for the app: buttons that look like links, and the footer links */
.nx .linkbtn { background:none;border:0;padding:0;font:700 16px/1.5 Figtree,sans-serif;cursor:pointer;min-height:44px }
.nx .linkbtn.inline { display:inline;margin:0;min-height:0;font-size:inherit }
.nx .linkbtn.on-dark { color:var(--on-ink);justify-self:start;margin-top:0 }
.nx .steps .nk-p .chip { font-size:11px }
.nx .flink { background:none;border:0;padding:0;min-height:36px;font:400 15px/1.4 Figtree,sans-serif;color:inherit;text-align:left;cursor:pointer;text-underline-offset:4px }
.nx .flink:hover { text-decoration:underline }
/* phone: the entry facts stack, so the longer Bahasa dates never run into their labels; the mascot badge stays round */
.nx:where(:not(.in-desk *)) .fact3 { display:block }
.nx:where(:not(.in-desk *)) .fact3 b:where(:not(.nk *)) { text-align:left;margin-top:2px }
.nx .disc { aspect-ratio:1;display:grid;place-items:center }
/* the founders block (./founders.tsx, 16 Dec 2026): the approved founders mockup in the landing's own classes.
   Phone (and tablet) is the default; .in-desk is the laptop layout. The mockup's 1024px rule stacks the timeline rows. */
.nx .fd-top { padding:56px 0 64px }
.in-desk .nx .fd-top { padding:104px 0 112px }
.nx .fd-stack { display:flex;flex-direction:column;gap:40px }
.in-desk .nx .fd-stack { gap:56px }
.nx .fd-head { display:flex;flex-direction:column;gap:16px;max-width:720px }
.nx .fd-eyebrow, .nx .fd-kicker { font:800 12px/1.4 Figtree,sans-serif;letter-spacing:.14em;text-transform:uppercase }
.nx .fd-eyebrow { color:var(--amber) }
.nx .fd-kicker { color:var(--teal-d) }
.nx .fd-top h2:where(:not(.nk *)) { font-weight:500;font-size:32px;line-height:1.12;letter-spacing:-.015em }
.in-desk .nx .fd-top h2:where(:not(.nk *)) { font-size:44px }
.nx .fd-lede { color:var(--on-ink-2);max-width:52ch }
.nx .fd-sheet-wrap { display:flex;justify-content:center }
.nx .fd-sheet { position:relative;width:100%;max-width:680px;color:#2b2a26;padding:40px 26px 34px;border-radius:2px;display:flex;flex-direction:column;gap:0;background:linear-gradient(180deg,rgba(0,0,0,0) 49.7%,rgba(60,50,30,.07) 50%,rgba(255,255,255,.55) 50.25%,rgba(0,0,0,0) 50.8%),radial-gradient(120% 90% at 50% 40%,#fffdf6 0%,#fbf5e6 70%,#f3ead3 100%);box-shadow:0 1px 1px rgba(0,0,0,.08),0 2px 0 -1px #f6efdc,0 3px 2px -1px rgba(0,0,0,.07),0 28px 50px rgba(6,30,32,.45) }
.in-desk .nx .fd-sheet { padding:64px 76px 56px;transform:rotate(-.8deg) }
.nx .fd-letterhead { text-align:center;padding-bottom:14px;border-bottom:3px double rgba(43,42,38,.28) }
.nx .fd-brand { font-family:Fraunces,Georgia,serif;font-weight:500;font-size:15px;letter-spacing:.32em;text-transform:uppercase;color:var(--ink) }
.nx .fd-sheet .fd-date:where(:not(.nk *)) { text-align:right;font-style:italic;font-size:16px;color:#6b665a;margin:22px 0 26px }
.nx .fd-sheet p:where(:not(.nk *)) { font-family:Fraunces,Georgia,serif;font-size:19px;line-height:1.75;max-width:none;margin:0 }
.nx .fd-sheet .fd-greet:where(:not(.nk *)) { font-size:20px;margin-bottom:14px }
.nx .fd-body { display:flex;flex-direction:column;gap:0 }
.nx .fd-body p:where(:not(.nk *)) { text-indent:2em;text-wrap:pretty }
.nx .fd-cut { position:relative }
.nx .fd-cut::after { content:"";position:absolute;left:0;right:0;bottom:0;height:2.6em;background:linear-gradient(rgba(251,245,230,0),#fbf5e6);pointer-events:none }
.nx .fd-more { display:flex;flex-direction:column;gap:0 }
.nx .fd-more[hidden] { display:none }
.nx .fd-sheet .fd-signoff:where(:not(.nk *)) { margin:28px 0 4px auto;min-width:min(260px,100%) }
.nx .fd-sigs { display:flex;gap:8px 40px;flex-wrap:wrap;margin-left:auto;min-width:min(260px,100%) }
.nx .fd-sigs>div { display:flex;flex-direction:column;gap:2px }
.nx .fd-sig { font-family:var(--font-hand),Caveat,cursive;font-weight:600;font-size:40px;color:#1f3f6b;line-height:1;transform:rotate(-3deg);transform-origin:left bottom;display:inline-block }
.nx .fd-sheet .fd-ps:where(:not(.nk *)) { margin-top:30px;font-style:italic;font-size:16px;color:#6b665a }
.nx .fd-signed { color:#6b665a;font-size:13px;letter-spacing:.04em;margin-top:6px }
.nx .fd-toggle { align-self:flex-start;margin-top:18px;display:inline-flex;align-items:center;gap:8px;min-height:44px;background:none;border:0;padding:0;cursor:pointer;font:700 16px/1.5 Figtree,sans-serif;color:var(--teal-d);text-decoration:underline;text-underline-offset:5px;text-decoration-thickness:1.5px }
.nx .fd-toggle svg { transition:transform .2s }
.nx .fd-toggle svg.up { transform:rotate(180deg) }
.nx .fd-two { display:grid;grid-template-columns:minmax(0,1fr);gap:28px;align-items:start }
.in-desk .nx .fd-two { grid-template-columns:repeat(2,minmax(0,1fr));gap:40px }
.nx .fd-card { background:var(--cream);color:var(--ink);border-radius:6px;padding:28px 24px 22px;display:flex;flex-direction:column;gap:22px }
.in-desk .nx .fd-card { padding:32px 36px 28px }
.nx .fd-id { display:flex;gap:20px;align-items:center }
.nx .fd-id>div { display:flex;flex-direction:column;gap:4px }
.nx .fd-pic { width:96px;height:96px;border-radius:50%;overflow:hidden;flex:none;display:block }
.in-desk .nx .fd-pic { width:112px;height:112px }
.nx .fd-pic img { width:100%;height:100%;object-fit:cover;transform:scale(1.06);display:block }
.nx .fd-initial { display:grid;place-items:center;background:var(--sea);border:2px solid var(--teal);font-family:Fraunces,Georgia,serif;font-size:44px;font-weight:500;color:var(--teal-d) }
.nx .fd-card h3:where(:not(.nk *)) { font-family:Fraunces,Georgia,serif;font-weight:500;font-size:26px;line-height:1.15 }
.in-desk .nx .fd-card h3:where(:not(.nk *)) { font-size:28px }
.nx .fd-role { color:var(--mute);font-size:15px }
.nx .fd-rows { margin:0;display:flex;flex-direction:column;border-top:1px solid var(--line) }
.nx .fd-trow { display:grid;grid-template-columns:minmax(0,1fr);gap:2px;padding:12px 0;border-bottom:1px solid var(--line) }
.nx .fd-trow:last-child { border-bottom:0 }
.nx .fd-trow dt { padding-top:3px }
.nx .fd-trow dd { margin:0;font-size:16px;line-height:1.5 }
.in-desk .nx .fd-trow { grid-template-columns:120px minmax(0,1fr);gap:16px }
@media (max-width:1024px) { .in-desk .nx .fd-trow { grid-template-columns:minmax(0,1fr);gap:2px } }
.nx .fd-card blockquote.fd-quote:where(:not(.nk *)) { font-style:italic;font-weight:400;font-size:20px;line-height:1.45;letter-spacing:0 }
.nx .fd-links { display:flex;gap:8px 24px;flex-wrap:wrap }
.nx .fd-links a:where(:not(.nk *)) { display:inline-flex;align-items:center;gap:8px;min-height:44px;font-weight:700;font-size:15px;text-decoration:none;color:var(--teal-d) }
.nx .fd-links a:hover { color:var(--ink);text-decoration:underline }
.nx .fd-journal { padding:56px 0 48px }
.in-desk .nx .fd-journal { padding:96px 0 88px }
.nx .fd-journal .fd-stack { gap:28px }
.nx .fd-jhead { display:flex;justify-content:space-between;align-items:baseline;gap:20px;flex-wrap:wrap;border-bottom:1px solid var(--line);padding-bottom:20px }
.nx .fd-journal h2:where(:not(.nk *)), .nx .fd-before h2:where(:not(.nk *)) { font-weight:500;font-size:32px;line-height:1.15;letter-spacing:-.01em }
.in-desk .nx .fd-journal h2:where(:not(.nk *)) { font-size:42px }
.in-desk .nx .fd-before h2:where(:not(.nk *)) { font-size:38px }
.nx .fd-jhead em { font-style:italic;color:var(--teal-d) }
.nx .fd-jhead .soft { font-size:15px }
.nx .fd-strip { display:flex;gap:28px;overflow-x:auto;padding:0 0 18px;align-items:flex-start;scroll-snap-type:x proximity;scrollbar-width:thin }
.nx .fd-fig { margin:0;flex:0 0 64%;display:flex;flex-direction:column;gap:12px;scroll-snap-align:start }
.in-desk .nx .fd-fig.tall { flex-basis:220px }
.in-desk .nx .fd-fig.wide { flex-basis:300px;margin-top:32px }
.nx .fd-fig img { width:100%;object-fit:cover;display:block;background:#ece7da }
.nx .fd-fig.tall img { aspect-ratio:3/4 }
.nx .fd-fig.wide img { aspect-ratio:4/3 }
.nx .fd-fig figcaption { display:flex;flex-direction:column;gap:2px }
.nx .fd-when { font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:var(--teal-d);font-weight:700 }
.nx .fd-cap { font-family:Fraunces,Georgia,serif;font-size:18px;line-height:1.4 }
.nx .fd-before { padding:0 0 64px }
.in-desk .nx .fd-before { padding:0 0 104px }
.nx .fd-before.alone { padding-top:56px }
.in-desk .nx .fd-before.alone { padding-top:96px }
.nx .fd-before-grid { display:grid;gap:28px;border-top:1px solid var(--line);padding-top:40px }
.nx .fd-before.alone .fd-before-grid { border-top:0;padding-top:0 }
.in-desk .nx .fd-before-grid { grid-template-columns:minmax(0,5fr) minmax(0,7fr);gap:56px;padding-top:56px }
.nx .fd-before-head { display:flex;flex-direction:column;gap:10px }
.nx .fd-points p:where(:not(.nk *)) { padding:20px 0;border-bottom:1px solid var(--line);max-width:none }
.nx .fd-points p:first-child { padding-top:0 }
.nx .fd-points p:last-child { padding-bottom:0;border-bottom:0 }
.nx .fd-band { background:var(--ink2);color:var(--on-ink);padding:48px 0 }
.in-desk .nx .fd-band { padding:64px 0 }
.nx .fd-band-row { display:flex;justify-content:space-between;align-items:center;gap:24px;flex-wrap:wrap }
.nx .fd-band-row>div { display:flex;flex-direction:column;gap:6px }
.nx .fd-band h2:where(:not(.nk *)) { font-weight:500;font-size:28px;line-height:1.2;letter-spacing:-.01em }
.in-desk .nx .fd-band h2:where(:not(.nk *)) { font-size:34px }
.nx .fd-band p:where(:not(.nk *)) { color:var(--on-ink-2) }
.nx .fd-cta { display:inline-flex;align-items:center;min-height:52px;padding:0 28px;border-radius:999px;background:var(--amber);color:var(--ink2);font:800 16px Figtree,sans-serif;border:0;cursor:pointer }
.nx .fd-cta:hover { background:#f6bb5c }
.nx .fd-toggle:focus-visible, .nx .fd-cta:focus-visible, .nx .fd-strip:focus-visible { outline:3px solid var(--amber);outline-offset:3px }
@media (prefers-reduced-motion:reduce) { .nx .fd-toggle svg { transition:none } }
`;
