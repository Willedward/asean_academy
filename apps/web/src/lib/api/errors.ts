type ErrorEnvelope = {
  error?: {
    code?: string;
    message?: string;
    request_id?: string;
    details?: Record<string, unknown> | null;
  };
};

function envelope(error: unknown): ErrorEnvelope | null {
  return typeof error === "object" && error !== null ? error as ErrorEnvelope : null;
}

export class ApiRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly requestId?: string,
    /** The error's details, for example { feature } on plan_upgrade_required. */
    readonly details?: Record<string, unknown> | null,
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

export function apiErrorMessage(error: unknown, status: number): string {
  return envelope(error)?.error?.message ?? `Learning API returned ${status}.`;
}

export function apiRequestError(error: unknown, status: number): ApiRequestError {
  const detail = envelope(error)?.error;
  return new ApiRequestError(
    detail?.message ?? `Learning API returned ${status}.`,
    status,
    detail?.code ?? "learning_api_error",
    detail?.request_id,
    detail?.details ?? null,
  );
}

export const OFFLINE_MESSAGE =
  "No internet connection. Check your connection and try again.";

/** The browser could not reach the app at all (offline, or the connection dropped). */
export class OfflineError extends Error {
  constructor() {
    super(OFFLINE_MESSAGE);
    this.name = "OfflineError";
  }
}

/**
 * fetch, but a dropped connection throws OfflineError with a plain message
 * instead of the browser's own "Failed to fetch" / "Load failed".
 */
export async function fetchOrOffline(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  try {
    return await fetch(input, init);
  } catch (caught) {
    // Network failures are TypeErrors in every browser; aborts are DOMExceptions and pass through.
    if (caught instanceof TypeError) throw new OfflineError();
    throw caught;
  }
}
