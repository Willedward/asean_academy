// Proxies append to X-Forwarded-For, so every entry before the ones our own proxies
// added comes from the client. With N trusted hops the client is the N-th from the right.
export function forwardedClientAddress(
  header: string | null,
  trustedHops = 1,
): string | undefined {
  const entries = (header ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  if (entries.length === 0) return undefined;
  const hops = Math.max(1, Math.floor(trustedHops) || 1);
  return entries.length >= hops ? entries[entries.length - hops] : entries[0];
}
