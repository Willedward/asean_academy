/*
 * Cheap "is the website up" check for uptime monitors. It answers without calling the
 * learning API, Supabase or the database, so a monitor can tell "website down" apart
 * from "API down" (check the API at /api/v1/health and /api/v1/ready).
 */
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json(
    { status: "ok", service: "web", release: process.env.RENDER_GIT_COMMIT?.slice(0, 12) ?? null },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export function HEAD() {
  return new Response(null, { status: 200, headers: { "Cache-Control": "no-store" } });
}
