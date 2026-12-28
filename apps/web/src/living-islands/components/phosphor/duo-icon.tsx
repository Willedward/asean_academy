import type { CSSProperties } from "react";

import { duotoneSvg, type PhosphorName } from "./duotone";

/** One Phosphor duotone icon (MIT, see PHOSPHOR-LICENSE.txt). `back` tints the soft layer; it stays at opacity 0.2. */
export function DuoIcon({ name, size = 22, back }: { name: PhosphorName; size?: number; back?: string }) {
  return (
    <span aria-hidden className="inline-flex flex-none [&_svg]:size-full" style={{ width: size, height: size, ...(back ? { "--duo-back": back } : {}) } as CSSProperties}
      dangerouslySetInnerHTML={{ __html: duotoneSvg(name) }} />
  );
}

/** Brand teal for the soft layer of the main navigation icons (light and dark). */
export const NAV_DUO_BACK = "color-mix(in srgb, #7fd0c6 var(--dk, 0%), #1b7f88)";
