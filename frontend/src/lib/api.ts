import { useEffect, useState, useCallback } from "react";
export function message(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
}
export async function request(path: string, method = "GET", data?: unknown) {
  const password = sessionStorage.getItem("workspaceKey");
  const response = await fetch("/api" + path, {
    method,
    cache: "no-store",
    headers: {
      ...(password && !path.startsWith("/public/")
        ? { Authorization: "Bearer " + password }
        : {}),
      ...(data ? { "Content-Type": "application/json" } : {}),
    },
    body: data ? JSON.stringify(data) : undefined,
    signal: AbortSignal.timeout(30000),
  }).catch(() => {
    throw Error("Connection failed. Check your network and try again.");
  });
  if (!response.ok) {
    const detail = (await response.json().catch(() => null))?.detail;
    throw Error(
      typeof detail === "string"
        ? detail
        : detail?.[0]?.msg || "Couldn’t reach Formlet. Try again.",
    );
  }
  return response;
}
export async function api<T>(
  path: string,
  method = "GET",
  data?: unknown,
): Promise<T> {
  const r = await request(path, method, data);
  return r.status === 204 ? (undefined as T) : r.json();
}
export function useData<T>(path: string) {
  const [data, set] = useState<T>(),
    [error, fail] = useState(""),
    [attempt, count] = useState(0);
  const reload = useCallback(() => count((n) => n + 1), []);
  useEffect(() => {
    let active = true;
    fail("");
    api<T>(path)
      .then((v) => {
        if (active) set(v);
      })
      .catch((e) => {
        if (active) fail(message(e));
      });
    return () => {
      active = false;
    };
  }, [path, attempt]);
  return { data, error, reload };
}
export function relative(date: string) {
  const m = Math.max(0, Math.floor((Date.now() - Date.parse(date)) / 60000));
  if (m < 1) return "Just now";
  const [n, u] =
    m < 60
      ? [m, "minute"]
      : m < 1440
        ? [Math.floor(m / 60), "hour"]
        : [Math.floor(m / 1440), "day"];
  return n + " " + u + (n === 1 ? "" : "s") + " ago";
}
