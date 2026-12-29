import { fraunces } from "../join/fonts";

/* Fraunces for the page title (the calm look). */
export default function EntryLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className={fraunces.variable}>{children}</div>;
}
