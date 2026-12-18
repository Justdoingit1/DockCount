import type { Order, Actor, Action } from "../shared/model";
export type Session = {
  mode: "public" | "demo" | "fiber";
  sample: { order: Order; csrf: string };
  user: null | (Actor & { csrf: string });
};
export class RequestError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
export async function api<T = any>(
  path: string,
  data?: unknown,
  csrf = "",
  method?: string,
): Promise<T> {
  const file = data instanceof File;
  const res = await fetch("/api/" + path, {
    method: method || (data ? "POST" : "GET"),
    headers: {
      "X-DockCount": "1",
      "X-CSRF": csrf,
      ...(data
        ? { "Content-Type": file ? data.type : "application/json" }
        : {}),
    },
    body: file ? data : JSON.stringify(data),
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  const result = await res.json().catch(() => ({
    error: "Connection interrupted. Check your connection and refresh.",
  }));
  if (!res.ok || result.error)
    throw new RequestError(
      res.status,
      result.error || "Refresh and try again.",
    );
  return result;
}
export const route = (o: Order, role?: string) =>
  "/" +
  (role === "receiver"
    ? "receive"
    : role === "supplier"
      ? "supplier"
      : "orders") +
  "/" +
  o.id;
export const base = (o: Order) =>
  (o.sample ? "sample" : "private") + "/orders/" + o.id;
export const errorText = (e: unknown) =>
  e instanceof TypeError || e instanceof DOMException
    ? "Could not reach DockCount. Recheck the order before confirming."
    : e instanceof Error
      ? e.message
      : "Please refresh and try again.";
export type Send = (cmd: Action) => Promise<boolean>;
