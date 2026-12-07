export type ApiErrorKind =
  | "validation"
  | "session_expired"
  | "forbidden"
  | "not_found"
  | "network"
  | "other";

export class ApiError extends Error {
  constructor(
    readonly kind: ApiErrorKind,
    readonly status: number,
    readonly messages: string[] = [],
  ) {
    super(messages.join("; ") || `${kind} (${status})`);
  }
}

declare global {
  interface Window {
    CARE_API_URL?: string;
  }
}

const TOKEN_KEY = "care_access_token";

const kindForStatus = (status: number): ApiErrorKind => {
  if (status === 400) return "validation";
  if (status === 401) return "session_expired";
  if (status === 403) return "forbidden";
  if (status === 404) return "not_found";
  return "other";
};

/** Pull readable messages out of CARE's error bodies. */
function errorMessages(body: unknown): string[] {
  if (!body || typeof body !== "object") return [];
  const b = body as { errors?: { msg?: string }[]; detail?: string };
  if (Array.isArray(b.errors)) {
    return b.errors.map((e) => e.msg).filter((m): m is string => !!m);
  }
  if (typeof b.detail === "string") return [b.detail];
  return [];
}

export async function request<T>(method: "GET" | "PUT", path: string, body?: unknown): Promise<T> {
  // Read the token on every call: the host refreshes it in the background.
  const token = localStorage.getItem(TOKEN_KEY);
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Content-Type": "application/json",
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(`${window.CARE_API_URL ?? ""}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("network", 0);
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(kindForStatus(res.status), res.status, errorMessages(data));
  return data as T;
}
