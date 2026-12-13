import "@/living-islands/index.css";

export default function AskParentLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className="min-h-dvh bg-[#fbfaf6]">{children}</div>;
}
