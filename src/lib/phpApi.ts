import {
  ApiError,
  apiErrorFromResponse,
  readApiJson,
  unreachableMessage,
} from "@/lib/apiErrors";

export function getPhpApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_PHP_API_URL?.trim();
  if (configured && configured.length > 0) {
    return configured.replace(/\/+$/, "");
  }
  return "";
}

export function phpApiEndpoint(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  const [pathname, query] = normalized.split("?", 2);
  // Strip .php suffix so production requests use clean /api/<endpoint> paths
  // (router.php and Vercel Caddyfile serve both extensionless and .php routes).
  const cleanPath = pathname.replace(/\.php$/i, "");
  const fullPath = query !== undefined ? `${cleanPath}?${query}` : cleanPath;
  return `${getPhpApiBaseUrl()}${fullPath}`;
}

export type PortalUser = {
  id: number;
  fullName: string;
  email: string;
  phone?: string;
  role: "franchisor" | "franchisee" | "branch_manager" | string;
};

export const PORTAL_TOKEN_KEY = "sbs_portal_token";
export const PORTAL_USER_KEY = "sbs_portal_user";
export const PORTAL_AUTH_EVENT = "sbs:portal-auth-change";
export const ADMIN_TOKEN_KEY = "sbs_admin_token";

export function getStoredPortalToken(): string | null {
  if (typeof window === "undefined") return null;
  return sessionStorage.getItem(PORTAL_TOKEN_KEY);
}

export function getStoredPortalUser(): PortalUser | null {
  if (typeof window === "undefined") return null;
  const raw = sessionStorage.getItem(PORTAL_USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as PortalUser;
  } catch {
    return null;
  }
}

export function persistPortalSession(token: string | null, user: PortalUser | null) {
  if (typeof window === "undefined") return;
  if (token === null || user === null) {
    sessionStorage.removeItem(PORTAL_TOKEN_KEY);
    sessionStorage.removeItem(PORTAL_USER_KEY);
  } else {
    sessionStorage.setItem(PORTAL_TOKEN_KEY, token);
    sessionStorage.setItem(PORTAL_USER_KEY, JSON.stringify(user));
  }
  window.dispatchEvent(new Event(PORTAL_AUTH_EVENT));
}

export function getAnyAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  return (
    sessionStorage.getItem(PORTAL_TOKEN_KEY) ??
    sessionStorage.getItem(ADMIN_TOKEN_KEY)
  );
}

export async function apiFetchJson<T extends { success?: boolean; message?: string }>(
  path: string,
  options: {
    method?: string;
    token?: string | null;
    body?: unknown;
    formData?: FormData;
    exposeServerMessage?: boolean;
  } = {}
): Promise<T> {
  const endpoint = phpApiEndpoint(path);
  const headers: Record<string, string> = {};
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  if (options.body !== undefined && !options.formData) {
    headers["Content-Type"] = "application/json";
  }

  let res: Response;
  try {
    res = await fetch(endpoint, {
      method: options.method ?? "GET",
      headers,
      body: options.formData
        ? options.formData
        : options.body !== undefined
          ? JSON.stringify(options.body)
          : undefined,
    });
  } catch {
    throw new ApiError("unreachable", unreachableMessage(endpoint));
  }

  const data = await readApiJson<T & { errors?: unknown }>(res, endpoint);
  if (!res.ok || data.success === false) {
    throw apiErrorFromResponse(res.status, data, {
      exposeServerMessage: options.exposeServerMessage ?? true,
      fallback: "Request failed.",
    });
  }
  return data;
}

export async function downloadProtectedFile(
  path: string,
  token: string,
  filename: string
): Promise<void> {
  const endpoint = phpApiEndpoint(path);
  const res = await fetch(endpoint, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new ApiError("client", `Unable to access file (HTTP ${res.status}).`, res.status);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.target = "_blank";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
