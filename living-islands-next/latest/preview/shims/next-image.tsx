// Preview-only stand-in for next/image: a plain <img>. A public file ("/founders/william.webp") goes through the
// preview's asset map, so it loads next to the page instead of from file:///founders (glitch check 25 Dec).
import type { ImgHTMLAttributes } from "react";
import { assetUrl } from "../../apps/web/src/living-islands/lib/assets";
export default function Image({ unoptimized: _u, priority: _p, src, ...rest }: ImgHTMLAttributes<HTMLImageElement> & { unoptimized?: boolean; priority?: boolean }) {
  return <img {...rest} src={typeof src === "string" ? assetUrl(src) : src} />;
}
