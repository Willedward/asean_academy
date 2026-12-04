"use client";
/* The full-window frame a Living Islands study screen needs outside the app shell (port slice 2): the device the
 * screen lays itself out for, the study look, and the 1280 x 800 stage the desktop layout is drawn in. The shell
 * provides the same contexts for its own layers (preview/living-islands-preview.tsx). */
import type { ReactNode } from "react";

import { LookContext, STUDY_LOOK, WORLD_LOOK } from "../lib/look";
import { DeviceContext, useMeasuredDevice } from "../lib/viewport";
import { ScaledStage } from "./page-frame";

export function LiveFrame({ children }: { children: ReactNode }) {
  const [ref, device] = useMeasuredDevice<HTMLDivElement>();
  return (
    <DeviceContext.Provider value={device}>
      <LookContext.Provider value={STUDY_LOOK}>
        <div ref={ref} data-look={WORLD_LOOK} className="li-final fixed inset-0 flex bg-white font-ns">
          <main data-li-app className="relative min-h-0 min-w-0 flex-1 overflow-hidden" data-ui="study">
            <ScaledStage fit="contain" align="top">{children}</ScaledStage>
          </main>
        </div>
      </LookContext.Provider>
    </DeviceContext.Provider>
  );
}
