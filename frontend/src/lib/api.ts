import { useCallback, useEffect, useState } from "react";

export const IS_DEMO = import.meta.env.VITE_API_MODE === "demo";
const BASE = `${(import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") ?? ""}/api`;
const TOKEN_KEY = "mediconnect.token";

export type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export class ApiError extends Error {
  constructor(public status: number, message: string, public fields: Record<string, string> = {}) {
    super(message);
  }
}

// sessionStorage: signing in ends with the tab, and the token expires after an hour anyway
export const token = {
  get: () => sessionStorage.getItem(TOKEN_KEY),
  set: (value: string | null) => (value ? sessionStorage.setItem(TOKEN_KEY, value) : sessionStorage.removeItem(TOKEN_KEY)),
};

interface FastApiIssue { loc: (string | number)[]; msg: string }

async function overHttp(method: Method, path: string, body?: unknown): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(BASE + path, {
      method,
      headers: { ...(body !== undefined && { "Content-Type": "application/json" }), ...(token.get() && { Authorization: `Bearer ${token.get()}` }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Could not reach the server. Check your connection and try again");
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (res.ok) return data;
  if (res.status === 422 && Array.isArray(data?.detail)) {
    const fields = Object.fromEntries((data.detail as FastApiIssue[]).map((i) => [String(i.loc.at(-1)), i.msg.replace(/^Value error, /, "")]));
    throw new ApiError(422, "Check the highlighted fields", fields);
  }
  throw new ApiError(res.status, typeof data?.detail === "string" ? data.detail : "Something went wrong on the server. Try again");
}

export async function api<T>(method: Method, path: string, body?: unknown): Promise<T> {
  try {
    const result = IS_DEMO
      ? await (await import("./demoApi")).handle(method, path, body, token.get())
      : await overHttp(method, path, body);
    if (method !== "GET") window.dispatchEvent(new Event("mc:changed"));
    return result as T;
  } catch (e) {
    if (e instanceof ApiError && e.status === 401 && token.get() && path !== "/auth/login") window.dispatchEvent(new Event("mc:signed-out"));
    throw e;
  }
}

/** Loads a path, and quietly loads it again after any change made through api(). */
export function useApi<T>(path: string) {
  const [state, setState] = useState<{ path: string; data?: T; error?: ApiError }>({ path });
  const [turn, setTurn] = useState(0);
  const reload = useCallback(() => setTurn((n) => n + 1), []);
  useEffect(() => {
    window.addEventListener("mc:changed", reload);
    return () => window.removeEventListener("mc:changed", reload);
  }, [reload]);
  useEffect(() => {
    let live = true;
    api<T>("GET", path).then(
      (data) => live && setState({ path, data }),
      (error: ApiError) => live && setState((s) => (s.path === path && s.data ? s : { path, error })),
    );
    return () => { live = false; };
  }, [path, turn]);
  const current = state.path === path ? state : { path };
  return { data: current.data as T | undefined, error: current.error as ApiError | undefined, reload };
}
