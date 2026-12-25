import createClient from "openapi-fetch";

import { fetchOrOffline } from "./errors";
import type { paths } from "./schema";

export function createApiClient(accessToken?: string) {
  return createClient<paths>({
    baseUrl: "",
    fetch: (request: Request) => fetchOrOffline(request),
    headers: {
      "X-Request-ID": crypto.randomUUID(),
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
  });
}
