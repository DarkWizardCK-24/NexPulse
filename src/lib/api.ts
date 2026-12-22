/** Calls to the NexPulse API. Errors arrive as {"error": {code, message, details, request_id}}. */

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
  }
}

type Options = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  query?: Record<string, string | number | boolean | null | undefined>;
};

let tokenSource: () => Promise<string | null> = async () => null;
let onSignedOut: () => void = () => {};

export function connectApi(getToken: () => Promise<string | null>, signedOut: () => void) {
  tokenSource = getToken;
  onSignedOut = signedOut;
}

function describeValidation(details: unknown): string | null {
  // FastAPI 422: [{loc: ["body", "field"], msg: "..."}]
  if (!Array.isArray(details) || details.length === 0) return null;
  const first = details[0] as { loc?: unknown[]; msg?: string };
  const field = first.loc?.filter((part) => part !== "body" && typeof part === "string").join(" ");
  const message = (first.msg ?? "").replace(/^Value error, /, "");
  return field ? `${field.replaceAll("_", " ")}: ${message}` : message;
}

export async function api<T>(path: string, { method = "GET", body, query }: Options = {}): Promise<T> {
  const url = new URL(path, window.location.origin);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, String(value));
  }
  const token = await tokenSource();
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, "network", "Can't reach NexPulse. Check your connection and that the API is running.");
  }

  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const error = data?.error ?? {};
    if (response.status === 401) onSignedOut();
    const message =
      (response.status === 422 && describeValidation(error.details)) ||
      error.message ||
      (response.status >= 500 ? "NexPulse had a problem with that request. Try again." : `Request failed (${response.status}).`);
    throw new ApiError(response.status, error.code ?? "error", message, error.details);
  }
  return data as T;
}

export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong.";
}
