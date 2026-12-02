// Preview-only stand-in for next/image: a plain <img>.
import type { ImgHTMLAttributes } from "react";
export default function Image({ unoptimized: _u, priority: _p, ...rest }: ImgHTMLAttributes<HTMLImageElement> & { unoptimized?: boolean; priority?: boolean }) {
  return <img {...rest} />;
}
