/* Shown at once while an island page loads on the server, so a tap never looks ignored. */
export default function IslandsLoading() {
  return (
    <main
      aria-busy="true"
      className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-[linear-gradient(#d9f2ec,#fffaf0_62%)] font-ns text-[#0f3d40]"
    >
      <svg viewBox="0 0 40 40" width={44} height={44} aria-hidden className="motion-safe:animate-pulse">
        <path d="M8 30 L30 8" stroke="#0f3d40" strokeWidth={6} strokeLinecap="round" />
        <path d="M16 34 L34 16" stroke="#c87a1e" strokeWidth={6} strokeLinecap="round" />
      </svg>
      <p role="status" className="m-0 text-[17px] font-bold">
        Opening…
      </p>
    </main>
  );
}
