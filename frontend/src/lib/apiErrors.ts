/**
 * Shared helpers that turn PHP API failures into accurate, user-friendly messages.
 * Each failure type gets its own message so a validation error is never reported as
 * "server unreachable", and a server error is never reported as success.
 */

export type FailureKind =
  | "unreachable" // the request never got an answer (server down, wrong URL/port, CORS)
  | "invalid-response" // the server answered, but not with JSON
  | "validation" // HTTP 4xx with field errors
  | "server" // HTTP 5xx
  | "client"; // other HTTP 4xx

export class ApiError extends Error {
  readonly kind: FailureKind;
  readonly status?: number;
  readonly fieldErrors: Record<string, string>;

  constructor(
    kind: FailureKind,
    message: string,
    status?: number,
    fieldErrors: Record<string, string> = {}
  ) {
    super(message);
    this.name = "ApiError";
    this.kind = kind;
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

export function unreachableMessage(endpoint: string): string {
  return `Could not reach the server at ${endpoint}. Check that the PHP backend is running and that NEXT_PUBLIC_PHP_API_URL points to it.`;
}

/** Read a JSON body, or throw an ApiError("invalid-response") if the server did not send JSON. */
export async function readApiJson<T>(
  res: Response,
  endpoint: string
): Promise<T> {
  const contentType = res.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    try {
      return (await res.json()) as T;
    } catch {
      /* fall through to the invalid-response error below */
    }
  }
  throw new ApiError(
    "invalid-response",
    `The server answered with an unexpected response (HTTP ${res.status}) from ${endpoint}. Please check the PHP backend configuration.`,
    res.status
  );
}

type FailurePayload = { message?: unknown; errors?: unknown } | null | undefined;

/** Build the right ApiError for a response that was received but was not a success. */
export function apiErrorFromResponse(
  status: number,
  payload: FailurePayload,
  options: { exposeServerMessage?: boolean; fallback?: string } = {}
): ApiError {
  const serverMessage =
    typeof payload?.message === "string" && payload.message.trim() !== ""
      ? payload.message
      : null;

  const fieldErrors: Record<string, string> = {};
  if (payload?.errors && typeof payload.errors === "object") {
    for (const [key, value] of Object.entries(payload.errors)) {
      if (typeof value === "string") fieldErrors[key] = value;
    }
  }

  if (status >= 500) {
    const generic = `The server could not process the request (HTTP ${status}). Nothing was saved. Please try again shortly.`;
    return new ApiError(
      "server",
      options.exposeServerMessage && serverMessage
        ? `${serverMessage} (HTTP ${status})`
        : generic,
      status
    );
  }

  if (Object.keys(fieldErrors).length > 0) {
    return new ApiError(
      "validation",
      serverMessage ?? "Please correct the highlighted fields.",
      status,
      fieldErrors
    );
  }

  return new ApiError(
    "client",
    serverMessage ?? options.fallback ?? `The request was rejected (HTTP ${status}).`,
    status
  );
}

/** Message to show for any thrown value from a fetch() flow. */
export function friendlyErrorMessage(
  err: unknown,
  endpoint: string,
  fallback: string
): string {
  if (err instanceof ApiError) return err.message;
  // fetch() rejects with a TypeError when it gets no HTTP response at all
  if (err instanceof TypeError) return unreachableMessage(endpoint);
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

/** True when a failure means nothing was saved and the visitor may use the email fallback. */
export function allowsEmailFallback(kind: FailureKind): boolean {
  return kind === "unreachable" || kind === "invalid-response" || kind === "server";
}
