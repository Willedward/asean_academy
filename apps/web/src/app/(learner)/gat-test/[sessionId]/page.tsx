import { notFound } from "next/navigation";
import { GatPreview } from "@/components/gat-preview";

export default async function GatTestSessionPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      sessionId,
    )
  )
    notFound();
  return <GatPreview key={sessionId} sessionId={sessionId} />;
}
