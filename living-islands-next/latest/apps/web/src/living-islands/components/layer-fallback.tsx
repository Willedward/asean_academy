"use client";

/* What a full-screen layer shows while its code loads (perf P-03): the layer's space, empty, with a small calm
 * spinner in the middle (the learn screens' spinner colours; still when the student asks for less motion). */
export function LayerFallback({ label = "Loading" }: { label?: string }) {
  return (
    <div className="absolute inset-0 grid place-items-center" role="status">
      <span className="sr-only">{label}</span>
      <span aria-hidden className="h-10 w-10 animate-spin rounded-full border-[5px] border-[#f1e4c6] border-t-[#1b7f88] motion-reduce:animate-none" />
    </div>
  );
}
