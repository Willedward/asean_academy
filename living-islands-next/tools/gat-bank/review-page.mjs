// Makes one HTML file for people to review a draft GAT bank offline. It holds the answers, so never put it on the learner site.
// Usage: node tools/gat-bank/review-page.mjs <bankDir> <out.html>
// Notes stay in the reviewer's browser until they copy them. They are not approvals: those are recorded in Content review.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const [bank, out] = process.argv.slice(2);
if (!bank || !out) { console.error("Usage: node tools/gat-bank/review-page.mjs <bankDir> <out.html>"); process.exit(1); }
const catalogue = JSON.parse(readFileSync(join(bank, "catalogue.json"), "utf8"));
const names = Object.fromEntries(catalogue.types.map((t) => [t.key, t.name]));
const svg = (key, picture) => picture && "data:image/svg+xml;base64," + readFileSync(join(bank, "assets", key, picture.asset_key + ".svg")).toString("base64");
const question = ({ question_key: key }) => {
  const q = JSON.parse(readFileSync(join(bank, "questions", key + ".json"), "utf8"));
  return { key, rev: q.revision, type: names[q.type_key], level: q.difficulty, prompt: q.prompt, alt: q.picture?.alt_text ?? "", picture: svg(key, q.picture), right: q.correct_choice, why: q.explanation, choices: q.choices.map((c) => ({ key: c.key, text: c.text, picture: svg(key, c.picture) })) };
};
const tests = catalogue.sets.filter((s) => s.pool === "test").map((s) => ({ title: s.title, items: s.items.map(question) }));
const practice = catalogue.sets.filter((s) => s.pool === "practice").flatMap((s) => s.items.map(question));
const sets = practice.length ? [...tests, { title: "Practice", items: practice }] : tests;
const data = JSON.stringify(sets).replace(/</g, "\\u003c");
writeFileSync(out, `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>GAT question review</title>
<style>
:root{--ink:#1d2b2a;--soft:#5a6b69;--line:#d5dcda;--go:#17796f;--bad:#a8401f}
*{box-sizing:border-box}body{margin:0;background:#f4f5f2;color:var(--ink);font:16px/1.5 system-ui,Arial,sans-serif}
main{max-width:820px;margin:auto;padding:16px}header{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;justify-content:space-between}
h1{font-size:20px;margin:0}button,select,textarea,input{font:inherit;color:inherit}button,select{min-height:44px;padding:8px 14px;border:1px solid var(--line);border-radius:8px;background:#fff;cursor:pointer}
button:focus-visible,select:focus-visible,textarea:focus-visible{outline:3px solid #e0a43a;outline-offset:2px}
.dots{display:flex;flex-wrap:wrap;gap:4px;margin:12px 0}.dots button{min-height:32px;width:34px;padding:0;font-size:13px}.dots .ok{background:#d9ece8;border-color:var(--go)}.dots .problem{background:#f7ddd3;border-color:var(--bad)}.dots [aria-current]{box-shadow:0 0 0 2px var(--ink)}
article{background:#fff;border:1px solid var(--line);border-radius:12px;padding:16px}.meta{color:var(--soft);font-size:14px;margin:0}.prompt{font-size:19px;font-weight:600;margin:6px 0 12px}
.puzzle{display:block;width:100%;max-width:320px;max-height:320px;margin:0 auto 16px}.choices{display:grid;grid-template-columns:repeat(auto-fit,minmax(104px,1fr));gap:8px}
.choices button{display:flex;flex-direction:column;align-items:center;font-weight:600;padding:6px}.choices img{width:88px;height:88px}.choices b{font-size:28px;line-height:88px}
.choices .right{border:3px solid var(--go);background:#e7f3f0}.choices .wrong{border:3px solid var(--bad);background:#fbeee9}
.after{border-top:1px solid var(--line);margin-top:16px;padding-top:12px}.after p{margin:0 0 10px;white-space:pre-line}textarea{width:100%;min-height:70px;padding:10px;border:1px solid var(--line);border-radius:8px}
.row{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.good{background:var(--go);color:#fff;border-color:var(--go)}.no{border-color:var(--bad);color:var(--bad)}details{margin-top:12px;color:var(--soft);font-size:14px}
</style><main><header><h1>GAT question review</h1><div class="row" style="margin:0"><select id="set" aria-label="Test"></select><button id="copy">Copy my results</button></div></header>
<p class="meta" id="sum" role="status"></p><nav class="dots" id="dots" aria-label="Questions"></nav><article id="q"></article>
<details><summary>What to check</summary><p>Answer first, then compare. Mark a problem if another choice could also be right, the picture is unclear, the difficulty feels wrong, or it doesn't look like the real test. Your marks stay in this browser. Copy them when you finish a test. They are notes, not approvals: approvals are recorded in Content review.</p></details></main>
<script>
const SETS=${data},KEY="gat-review-"+${JSON.stringify(catalogue.sets.map((s) => s.stable_key).join().length + "-" + (tests[0]?.items[0]?.key ?? ""))};
let saved={};try{saved=JSON.parse(localStorage.getItem(KEY))||{}}catch{}
let s=0,i=0,t0=0;const $=id=>document.getElementById(id),el=(tag,props={},...kids)=>{const e=Object.assign(document.createElement(tag),props);e.append(...kids);return e};
const keep=()=>{try{localStorage.setItem(KEY,JSON.stringify(saved))}catch{}};
const id=q=>q.key+" r"+q.rev;
function draw(){const set=SETS[s],q=set.items[i],r=saved[id(q)]||{};t0=Date.now();
 const marked=set.items.filter(x=>saved[id(x)]?.verdict);$("sum").textContent=marked.length+" of "+set.items.length+" reviewed in "+set.title+", "+marked.filter(x=>saved[id(x)].verdict==="problem").length+" with a problem";
 $("dots").replaceChildren(...set.items.map((x,n)=>{const b=el("button",{textContent:n+1,className:saved[id(x)]?.verdict||"",onclick:()=>{i=n;draw()}});b.setAttribute("aria-label","Question "+(n+1)+(saved[id(x)]?.verdict?", "+saved[id(x)].verdict:""));if(n===i)b.setAttribute("aria-current","true");return b}));
 const box=$("q");box.replaceChildren(el("p",{className:"meta",textContent:"Question "+(i+1)+" · "+q.type+" · difficulty "+q.level+" of 5"}),el("p",{className:"prompt",textContent:q.prompt}));
 if(q.picture)box.append(el("img",{className:"puzzle",src:q.picture,alt:q.alt}));
 box.append(el("div",{className:"choices"},...q.choices.map(c=>el("button",{disabled:!!r.answer,className:r.answer?(c.key===q.right?"right":c.key===r.answer?"wrong":""):"",onclick:()=>{saved[id(q)]={...r,answer:c.key,seconds:Math.round((Date.now()-t0)/1000)};keep();draw()}},c.key,c.picture?el("img",{src:c.picture,alt:c.text}):el("b",{textContent:c.text})))));
 if(r.answer){const note=el("textarea",{value:r.note||"",placeholder:"What is wrong? For example: C also fits, because…"});note.setAttribute("aria-label","Note");
  const mark=v=>()=>{if(v==="problem"&&!note.value.trim()){note.focus();return}saved[id(q)]={...saved[id(q)],verdict:v,note:note.value.trim()};keep();if(i<set.items.length-1)i++;draw();scrollTo(0,0)};
  box.append(el("div",{className:"after"},el("p",{textContent:(r.answer===q.right?"You agree: ":"You chose "+r.answer+". Marked right: ")+q.right+" ("+r.seconds+" s)"}),el("p",{textContent:q.why}),note,el("div",{className:"row"},el("button",{className:"good",textContent:"Looks good",onclick:mark("ok")}),el("button",{className:"no",textContent:"Problem (add a note)",onclick:mark("problem")}))))}
}
SETS.forEach((x,n)=>$("set").append(el("option",{value:n,textContent:x.title})));$("set").onchange=e=>{s=+e.target.value;i=0;draw()};
$("copy").onclick=async()=>{const lines=["GAT review notes"];for(const set of SETS){const done=set.items.filter(q=>saved[id(q)]?.verdict);if(!done.length)continue;lines.push("",set.title+": "+done.length+" of "+set.items.length+" reviewed, "+Math.round(done.reduce((n,q)=>n+saved[id(q)].seconds,0)/done.length)+" s average");
 set.items.forEach((q,n)=>{const r=saved[id(q)];if(r?.verdict&&(r.verdict==="problem"||r.answer!==q.right))lines.push("Q"+(n+1)+" "+id(q)+" "+(r.verdict==="problem"?"PROBLEM":"looks good")+", answered "+r.answer+", marked "+q.right+(r.note?": "+r.note:""))})}
 const text=lines.join("\\n");try{await navigator.clipboard.writeText(text);$("copy").textContent="Copied"}catch{prompt("Copy this:",text)}setTimeout(()=>$("copy").textContent="Copy my results",2000)};
draw();
</script></html>`);
console.log(`Wrote ${out}: ${sets.map((s) => `${s.title} ${s.items.length}`).join(", ")}.`);
