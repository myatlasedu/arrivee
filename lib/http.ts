import axios, { AxiosError } from "axios";

// One axios instance for keyed-backend. Requests go to /backend/... on this app, which next.config.ts
// forwards to the API, so the backend's HttpOnly login cookies are this app's own cookies.
export const http = axios.create({ baseURL: "/backend", withCredentials: true });

/** Every failed call becomes one of these, with a message a person can act on */
export class ApiError extends Error {
  /** body: the server's error body as sent, for forms with nested errors (a step's answers) */
  constructor(message: string, readonly status: number, readonly code?: string, readonly fields: Record<string, string> = {}, readonly body?: unknown) {
    super(message);
  }
}

/** DRF field errors ({"mobile_no": ["Enter a valid phone number."]}), so a form can show each under its input */
function fieldErrors(data: unknown): Record<string, string> {
  if (!data || typeof data !== "object" || Array.isArray(data) || "detail" in data) return {};
  return Object.fromEntries(Object.entries(data as Record<string, unknown>).map(([k, v]) => [k, firstMessage(v) ?? ""]).filter(([, v]) => v));
}

/** The first message in a DRF error body: detail, error, or the first field error however deep */
function firstMessage(data: unknown): string | undefined {
  if (typeof data === "string") return data;
  if (Array.isArray(data)) return data.map(firstMessage).find(Boolean);
  if (data && typeof data === "object") {
    const body = data as Record<string, unknown>;
    return firstMessage(body.detail) ?? firstMessage(body.error) ?? Object.values(body).map(firstMessage).find(Boolean);
  }
}

const MESSAGE_BY_STATUS: Record<number, string> = {
  401: "Your session has ended. Sign in again.",
  403: "You don't have access to this. Sign in with your school admin account.",
  404: "That item no longer exists. Refresh the page.",
  429: "Too many tries. Wait a minute and try again.",
};
const SERVER_PROBLEM = "The server hit a problem. Try again in a minute.";

http.interceptors.response.use(
  (response) => {
    // The login view can answer 200 with {"error": ...}
    const error = (response.data as { error?: unknown } | undefined)?.error;
    if (error) throw new ApiError(firstMessage(error) ?? SERVER_PROBLEM, response.status);
    return response;
  },
  (error: AxiosError<{ code?: unknown }>) => {
    if (!error.response) throw new ApiError("Can't reach the server. Check your connection and try again.", 0);
    const { status, data } = error.response;
    const message = (typeof data === "object" ? firstMessage(data) : undefined)
      ?? MESSAGE_BY_STATUS[status] ?? SERVER_PROBLEM;
    throw new ApiError(message, status, typeof data?.code === "string" ? data.code : undefined, status === 400 ? fieldErrors(data) : {}, data);
  },
);

/** One page of a set-up list (keyed-backend pages only when ?page is sent, and searches ?q) */
export type Paged<T> = { count: number; results: T[] };
export type PageQuery = { page: number; pageSize: number; q: string; filters?: Record<string, string> };

export async function getPage<D, T>(url: string, { page, pageSize, q, filters }: PageQuery, map: (dto: D) => T): Promise<Paged<T>> {
  const params = { page, page_size: pageSize, q: q || undefined, ...filters };
  const { data } = await http.get<Paged<D>>(url, { params });
  return { count: data.count, results: data.results.map(map) };
}
