import { Fragment, type ReactNode } from "react";

import type { ContentBlock } from "@/components/math-content";
import {
  readingItems,
  type ReadingLine,
  type ReadingPara,
} from "@/lib/reading-layout";

/**
 * Lesson text drawn for reading (lib/reading-layout.ts): real paragraphs with a gap, a bold label at the start of
 * a line, a gap above each (a)/(b)/(c) part, display maths centred with room around it, and, in a "Common
 * mistakes" section, one small card per mistake ("Wrong working" tinted coral, "How to spot it" tinted mint).
 * The tints are see-through ns colours, so they sit on a light or a dark card.
 * `render` draws a run of text and maths (or one diagram): the Living Islands Blocks pass their lazy KaTeX, the
 * older lesson page passes MathContent.
 */
export type RenderRun = (blocks: ContentBlock[]) => ReactNode;

const TONE = {
  wrong: "-mx-2 rounded-md border-l-[3px] border-ns-coral-strong bg-ns-coral-strong/[0.07] px-2 py-0.5",
  spot: "-mx-2 rounded-md border-l-[3px] border-ns-mint-strong bg-ns-mint-strong/[0.09] px-2 py-0.5",
} as const;

function Line({ line, render }: { line: ReadingLine; render: RenderRun }) {
  const first = line.blocks[0];
  const space = line.label && !(first?.type === "text" && /^\s/.test(first.text)) ? " " : "";
  return (
    <span
      className={`block ${line.tone ? TONE[line.tone] : ""}`}
      data-tone={line.tone ?? undefined}
    >
      {line.label ? <strong className="font-bold">{line.label}</strong> : null}
      {space}
      {line.blocks.length ? render(line.blocks) : null}
    </span>
  );
}

function Para({ para, render }: { para: ReadingPara; render: RenderRun }) {
  if (para.kind === "block") {
    return para.block.type === "display_math" ? (
      <div className="text-center [&_.katex-display]:my-0" data-reading="display">
        {render([para.block])}
      </div>
    ) : (
      <div className="my-3">{render([para.block])}</div>
    );
  }
  return (
    <p className={`m-0 ${para.part ? "[&:not(:first-child)]:mt-[0.4em]" : ""}`} data-reading="para">
      {para.lines.map((line, i) => (
        <Fragment key={i}>
          {i > 0 && /^\([a-h]\)$/.test(line.label ?? "") ? (
            <span aria-hidden className="block h-2" />
          ) : null}
          <Line line={line} render={render} />
        </Fragment>
      ))}
    </p>
  );
}

export function ReadingBlocks({
  blocks,
  mistakes = false,
  render,
}: {
  blocks: ContentBlock[];
  /** a "Common mistakes" section: one card per "Mistake N" */
  mistakes?: boolean;
  render: RenderRun;
}) {
  return (
    <div className="flex flex-col gap-[0.75em]" data-reading="lesson">
      {readingItems(blocks, { mistakes }).map((item, i) =>
        item.kind === "card" ? (
          <div
            className="flex flex-col gap-[0.5em] rounded-xl border border-ns-line bg-ns-ink/[0.02] px-3.5 py-3 dark:border-white/15 dark:bg-white/[0.03]"
            data-reading="mistake"
            key={i}
          >
            {item.paras.map((p, k) => (
              <Para key={k} para={p} render={render} />
            ))}
          </div>
        ) : (
          <Para key={i} para={item} render={render} />
        ),
      )}
    </div>
  );
}
