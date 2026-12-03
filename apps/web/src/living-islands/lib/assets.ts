/** Public files used by Living Islands. In the app they live in apps/web/public/living-islands/.
 * The preview build inlines them and fills `globalThis.__LI_ASSETS`, so the same code works in both places. */
export function assetUrl(path: string): string {
  const inlined = (globalThis as { __LI_ASSETS?: Record<string, string> }).__LI_ASSETS;
  return inlined?.[path] ?? path;
}

export const MUSIC_FILES = {
  english: "/living-islands/music/english-harbour-bossa.mp3",
  maths: "/living-islands/music/maths-tropical-marimba.mp3",
  patterns: "/living-islands/music/gat-music-box-puzzle.mp3",
  village: "/living-islands/music/maths-island-village.mp3",
  englishZoom: "/living-islands/music/english-zoom-in-quiet-harbour.mp3",
  patternsZoom: "/living-islands/music/gat-zoom-in-deep-atoll.mp3",
} as const;

/** Exact loop lengths in seconds (each file is one seamless loop, see design/region-music.md). */
export const MUSIC_LOOP: Record<keyof typeof MUSIC_FILES, number> = {
  english: 68.5714, maths: 80, patterns: 101.0526, village: 91.4286, englishZoom: 83.4783, patternsZoom: 116.3636,
};
