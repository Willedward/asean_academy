"use client";
/* The free plan's lock sheet over a live screen (17 Dec 2026). A locked button, or a plan error from the API
 * (planStore.lockFromApiError), opens planStore.lock; this draws it above everything until it is closed. The preview
 * draws its own (preview/living-islands-preview.tsx). */
import { usePlanLock, planStore } from "../billing/plan-store";
import { useCompact } from "./compact";
import { LockSheet } from "./plan-lock";

export function PlanLockLayer() {
  const lock = usePlanLock();
  const compact = useCompact();
  if (!lock) return null;
  return (
    <div className="fixed inset-0 z-[400]">
      <LockSheet key={lock.n} reason={lock.reason} compact={compact} onClose={() => planStore.closeLock()} />
    </div>
  );
}
