/* "How to use NextScholar" (/islands/help): what the welcome says, in full, and what to ask the AI tutor. Opened from
 * Help in the rail and the phone's top bar. Plain text only, so it can be a server component. */
import Link from "next/link";

import { RS } from "../../components/route-shell-styles";

/** The first three are the tutor panel's own starter buttons. */
export const TUTOR_EXAMPLES = [
  "What is the question asking?",
  "Give me a hint",
  "Why is my answer wrong?",
  "What should I do first?",
  "Can you explain that in simpler words?",
  "Is this step right? 3x = 12, so x = 4",
] as const;

const list = `${RS.text} flex list-disc flex-col gap-1.5 pl-5`;

export function HowToPage() {
  return (
    <div className={RS.page}>
      <div className="flex flex-col gap-2">
        <h1 className={RS.title}>How to use NextScholar</h1>
        <p className={RS.lead}>A short guide to your map, your practice and getting help.</p>
      </div>

      <section className={RS.sea} aria-labelledby="help-tutor">
        <h2 id="help-tutor" className={RS.h2}>Ask the AI tutor</h2>
        <ol className={`${list} list-decimal!`}>
          <li>Open a Maths lesson and start its practice. The tutor is in Maths practice and Maths review only.</li>
          <li>Try the question first. After a wrong try, the <b>AI tutor</b> button appears at the top.</li>
          <li>Type your question, or tap one of the ready-made ones.</li>
        </ol>
        <p className={RS.text}>The tutor helps you find the next step. It won&apos;t give you the final answer while you are still working on the question.</p>
        <h3 className="m-0 text-[16px] font-bold">Things you can ask</h3>
        <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
          {TUTOR_EXAMPLES.map((text) => <li key={text} className="rounded-[16px] bg-white px-3.5 py-2 text-[15px] font-bold">{text}</li>)}
        </ul>
        <p className={RS.text}>It can make mistakes, and there is a limit on messages each day. Don&apos;t type your full name, phone number, address or school.</p>
      </section>

      <section className={RS.card} aria-labelledby="help-map">
        <h2 id="help-map" className={RS.h2}>Your map</h2>
        <ul className={list}>
          <li>Each island is a topic with a few lessons.</li>
          <li>In Maths, get a lesson to Learned to open the next one.</li>
          <li>Finish the lessons on an island to open its checkpoint.</li>
        </ul>
      </section>

      <section className={RS.card} aria-labelledby="help-practice">
        <h2 id="help-practice" className={RS.h2}>Maths practice</h2>
        <ul className={list}>
          <li><b>Check</b> marks your answer. If it&apos;s wrong, you can try again.</li>
          <li><b>Hint</b> gives you a small push. Hints never cost marks.</li>
          <li><b>Show me how</b> opens after two wrong tries. It shows the working one line at a time.</li>
          <li><b>Report a problem</b> tells us when a question looks wrong.</li>
        </ul>
      </section>

      <section className={RS.card} aria-labelledby="help-checkpoints">
        <h2 id="help-checkpoints" className={RS.h2}>Checkpoints and tests</h2>
        <p className={RS.text}>These show what you can do on your own, so there are no hints and no AI tutor.</p>
      </section>

      <section className={RS.card} aria-labelledby="help-progress">
        <h2 id="help-progress" className={RS.h2}>Review and progress</h2>
        <ul className={list}>
          <li>Maths questions you found hard come back in <b>Review</b>. Open <b>Practise</b> to see what is due.</li>
          <li>Open <b>Me</b> to see your progress and the days you practised.</li>
        </ul>
      </section>

      <Link href="/islands" className={RS.primary}>Go to your map</Link>
    </div>
  );
}
