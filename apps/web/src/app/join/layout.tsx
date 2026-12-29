
import "katex/dist/katex.min.css";
import "@/living-islands/index.css";

import { landingFontClasses } from "./fonts";

export default function JoinLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return <div className={landingFontClasses}>{children}</div>;
}
