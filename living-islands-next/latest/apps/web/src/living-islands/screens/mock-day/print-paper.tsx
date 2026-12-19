"use client";

/* The paper versions of the mock day. Drawn straight into the page body, hidden on screen, and the only thing that prints
 * (window.print). The questions are the same objects the answer sheet marks. */
import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { AssetContext, Blocks } from "../../components/blocks";
import { sampleAsset } from "../../content/sample-course";
import { passageOf, type EnglishQuestion } from "../../lib/english-course";
import { DeviceContext } from "../../lib/viewport";
import { splitGaps, isCloze } from "../english/english-marking";
import { OptionPic, Puzzle } from "../gat/puzzle";
import { partMarks, questionMarks } from "../mocks/maths-mock-rules";
import type { MockSubject } from "../after-mock/after-mock-rules";
import { BLOCKS, length } from "./mock-day-rules";
import type { Papers } from "./mock-day-store";

export type PrintWhat = MockSubject | "answers";
const CSS = `@media screen{[data-li-print]{display:none}}
@media print{@page{size:A4;margin:16mm 14mm}html,body{height:auto!important;overflow:visible!important;background:#fff!important}body>*:not([data-li-print]){display:none!important}[data-li-print]{display:block!important;color:#000;font:400 11pt/1.45 Figtree,Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}[data-li-print] .q{break-inside:avoid}[data-li-print] .keep,[data-li-print] h2{break-after:avoid}[data-li-print] .pz .grid{gap:5px!important;border:5px solid #666!important;background:#666!important}[data-li-print] .new{break-before:page}[data-li-print] figure{border:0!important;max-width:105mm}[data-li-print] h1{font-size:20pt;margin:0 0 2mm;font-weight:700}[data-li-print] h2{font-size:13pt;margin:6mm 0 2mm;font-weight:700}}`;
const minutesOf = (s: MockSubject) => length(BLOCKS.find((b) => b.id === s)!.minutes);

function Cover({ title, time, marks, rules }: { title: string; time: string; marks: string; rules: string[] }) {
  return (
    <header style={{ borderBottom: "1.5pt solid #000", paddingBottom: "4mm", marginBottom: "5mm" }}>
      <h1>{title}</h1>
      <p style={{ margin: 0 }}>{time} · {marks}</p>
      <p style={{ margin: "5mm 0 3mm" }}>Name ______________________________ &nbsp; Date ________________</p>
      <ul style={{ margin: 0, paddingLeft: "5mm", listStyle: "disc" }}>{rules.map((r) => <li key={r}>{r}</li>)}</ul>
      <p style={{ margin: "3mm 0 0", fontSize: "9pt" }}>A NextScholar practice paper. Not an MOE paper.</p>
    </header>
  );
}

function MathsPaper({ p }: { p: Papers }) {
  return (
    <AssetContext.Provider value={sampleAsset}>
      <Cover title="Maths" time={minutesOf("maths")} marks={`${p.maths.length} questions · ${p.maths.reduce((a, q) => a + questionMarks(q), 0)} marks`} rules={["No calculator.", "Write your working under each question, and your answer on the line.", "Stuck for 3 minutes? Go on and come back."]} />
      {p.maths.map((q, i) => (
        <div key={q.key} className="q" style={{ display: "grid", gridTemplateColumns: "9mm 1fr", padding: "2mm 0 4mm" }}>
          <b>{i + 1}</b>
          <div>
            {q.stem.length > 0 && <Blocks blocks={q.stem} />}
            {q.parts.map((x, j) => (
              <div key={j} style={{ marginTop: "1mm" }}>
                <div style={{ display: "flex", gap: "2mm" }}>{x.label && <b>({x.label})</b>}<div style={{ flex: 1 }}><Blocks blocks={x.prompt} /></div></div>
                <div style={{ height: `${Math.min(48, 14 + partMarks(q, j) * 8)}mm` }} />
                <p style={{ margin: 0, textAlign: "right" }}>Answer ______________________ [{partMarks(q, j)}]</p>
              </div>
            ))}
          </div>
        </div>
      ))}
    </AssetContext.Provider>
  );
}

function EnglishQ({ q, n }: { q: EnglishQuestion; n: number }) {
  const pass = passageOf(q), cloze = isCloze(q), first = q.parts[0]!.response, bank = q.question_type === "banked_cloze" && first.type === "single_choice" ? first.options : null;
  return (
    <div style={{ paddingBottom: "5mm" }}>
      <p className="keep" style={{ margin: "3mm 0 2mm" }}><b>{n}.</b> {q.instructions}</p>
      {bank && <p className="q" style={{ border: "0.75pt solid #000", padding: "2mm 3mm", margin: "0 0 3mm" }}>{bank.map((o) => <span key={o.key} style={{ display: "inline-block", marginRight: "6mm" }}><b>{o.key}</b> {o.text}</span>)}</p>}
      {pass && pass.paragraphs.map((t, i) => (
        <p key={i} style={{ margin: "0 0 2.5mm", display: "grid", gridTemplateColumns: cloze ? "1fr" : "7mm 1fr" }}>{!cloze && <span>[{i + 1}]</span>}
          <span>{splitGaps(t).map((x, k) => ("gap" in x ? <b key={k}> ({x.gap}) ___________ </b> : <span key={k}>{x.text}</span>))}</span></p>
      ))}
      {!cloze && q.parts.map((x) => (
        <div key={x.position} className="q" style={{ margin: "3mm 0" }}>
          <p style={{ margin: 0 }}>{q.parts.length > 1 && <b>({x.position}) </b>}{x.prompt}</p>
          {x.response.type === "short_text" ? <p style={{ margin: "5mm 0 0" }}>________________________________________</p>
            : <ul style={{ margin: "1mm 0 0", padding: 0, listStyle: "none" }}>{x.response.options.map((o) => <li key={o.key}><b>{o.key}</b>&nbsp; {o.text}</li>)}</ul>}
        </div>
      ))}
    </div>
  );
}

function EnglishPaper({ p }: { p: Papers }) {
  let n = 0;
  return <>
    <Cover title="English" time={minutesOf("english")} marks={`${p.english.reduce((a, s) => a + s.got, 0)} marks`} rules={["One mark for each answer.", "Circle the letter, or write the word.", "Keep about 25 minutes for the reading section."]} />
    {p.english.map((s, i) => <section key={s.key} className={i ? "new" : undefined}><h2>Section {s.letter}: {s.title} ({s.got} marks)</h2>{s.questions.map((q) => <EnglishQ key={q.stable_key} q={q} n={++n} />)}</section>)}
  </>;
}

function GatPaper({ p }: { p: Papers }) {
  return (
    <DeviceContext.Provider value="desktop">
      <Cover title="General Ability Test" time={minutesOf("gat")} marks={`${p.gat.length} puzzles`} rules={["Find the picture that goes in the gap. Circle A, B, C or D.", "That is about 36 seconds each. Skip a hard one and come back."]} />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "6mm 5mm" }}>
        {p.gat.map((q, i) => (
          <div key={i} className="q">
            <b>{i + 1}</b>
            <div className="pz" style={{ zoom: 0.36, margin: "2mm 0" }}><div style={{ width: "max-content" }}><Puzzle q={q} /></div></div>
            <div style={{ display: "grid", gridTemplateColumns: `repeat(${q.options.length}, 1fr)` }}>
              {q.options.map((o, k) => <span key={k} style={{ textAlign: "center", fontSize: "9pt" }}><span style={{ display: "flex", justifyContent: "center" }}><OptionPic q={q} o={o} size={34} /></span>{"ABCDEFGH"[k]}</span>)}
            </div>
          </div>
        ))}
      </div>
    </DeviceContext.Provider>
  );
}

function AnswerSheet({ p }: { p: Papers }) {
  const line = (k: string, label: string, wide = false) => <span key={k} className="q" style={{ display: "flex", gap: "2mm", alignItems: "flex-end", height: "8.5mm" }}><b style={{ minWidth: wide ? "17mm" : "13mm" }}>{label}</b><span style={{ flex: 1, borderBottom: "0.75pt solid #000" }} /></span>;
  let n = 0;
  return <>
    <h1>Answer sheet</h1>
    <p style={{ margin: 0 }}>Copy your answers here if you like, then type them in.</p>
    <h2>Maths</h2>
    <div style={{ columns: 3, columnGap: "8mm" }}>{p.maths.flatMap((q, i) => q.parts.map((x, j) => line(`${i}-${j}`, `${i + 1}${x.label ? ` (${x.label})` : ""}`)))}</div>
    <h2 className="new">English</h2>
    <div style={{ columns: 3, columnGap: "8mm" }}>{p.english.flatMap((s) => s.questions).flatMap((q) => { n++; const m = n; return q.parts.map((x) => line(`${m}-${x.position}`, q.parts.length > 1 ? `${m} (${x.position})` : `${m}`, true)); })}</div>
    <h2 className="new">General Ability Test</h2>
    <div style={{ columns: 4, columnGap: "8mm" }}>{p.gat.map((q, i) => <span key={i} className="q" style={{ display: "flex", gap: "3mm", height: "8mm", alignItems: "center" }}><b style={{ width: "8mm" }}>{i + 1}</b>{q.options.map((_, k) => <span key={k}>{"ABCDEFGH"[k]}</span>)}</span>)}</div>
  </>;
}

/** Draws one paper, opens the print window once the maths and fonts are there, then goes away. */
export function PrintPaper({ what, papers, onDone }: { what: PrintWhat; papers: Papers; onDone: () => void }) {
  useEffect(() => {
    let stop = false;
    const after = () => onDone();
    window.addEventListener("afterprint", after);
    const t = window.setTimeout(() => { void document.fonts.ready.then(() => { if (!stop) window.print(); }); }, 900);
    return () => { stop = true; window.clearTimeout(t); window.removeEventListener("afterprint", after); };
  }, [what, onDone]);
  const body: Record<PrintWhat, ReactNode> = { maths: <MathsPaper p={papers} />, english: <EnglishPaper p={papers} />, gat: <GatPaper p={papers} />, answers: <AnswerSheet p={papers} /> };
  return createPortal(<div data-li-print aria-hidden><style>{CSS}</style>{body[what]}</div>, document.body);
}
