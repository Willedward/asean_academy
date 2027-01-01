/* The screens added on 4 Dec 2026 (phase 43) open through one overlay kind, "extra", and these small lists, so a new
 * screen does not need its own lines in the preview shell: family.tsx, learn.tsx, people.tsx. */
import { Suspense, lazy, type ComponentType } from "react";

import type { Stage } from "../../art/hornbill-art";
import { LayerFallback } from "../../components/layer-fallback";

export interface ExtraProps {
  /** The rest of the target: "mock-day:answers:id" gives arg "answers", arg2 "id". */
  arg?: string; arg2?: string;
  stage: Stage; onClose: () => void;
  /** Opens another screen by its target (the preview's router). */
  onAction: (target: string) => string | void;
}
export interface Extra {
  title: string;
  /** Website look (parents, visitors, the team): no student rail beside it. */
  brand: boolean;
  Screen: ComponentType<ExtraProps>;
}
export interface ExtraDemo { title: string; items: readonly (readonly [label: string, target: string])[] }

export function lazyScreen(load: () => Promise<ComponentType<ExtraProps>>): ComponentType<ExtraProps> {
  const Lazy = lazy(async () => ({ default: await load() }));
  return function Layer(p: ExtraProps) { return <Suspense fallback={<LayerFallback />}><Lazy {...p} /></Suspense>; };
}
