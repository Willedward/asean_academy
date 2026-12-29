import "@/living-islands/index.css";

import { fraunces } from "../../join/fonts";

export default function AskParentLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className={`${fraunces.variable} min-h-dvh bg-[#fbfaf6]`}>{children}</div>;
}
