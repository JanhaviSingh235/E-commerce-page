"use client";

import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";

export async function api<T = Record<string, unknown>>(url: string, method = "POST", payload?: unknown): Promise<T> {
  const isForm = payload instanceof FormData;
  const res = await fetch(url, {
    method,
    headers: payload === undefined || isForm ? undefined : { "Content-Type": "application/json" },
    body: payload === undefined ? undefined : isForm ? payload : JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Request failed");
  return data as T;
}

/** Runs a mutation, then re-renders the server components with fresh data. */
export function useAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [refreshing, startTransition] = useTransition();

  async function run(task: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      await task();
      startTransition(() => router.refresh());
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed");
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { run, busy: busy || refreshing, error, router };
}

export function ErrorText({ children }: { children: ReactNode }) {
  return children ? (
    <p role="alert" className="text-sm text-red-700">
      {children}
    </p>
  ) : null;
}

export function ActionButton(props: {
  url: string;
  method?: string;
  payload?: unknown;
  confirm?: string;
  redirectTo?: string;
  className?: string;
  children: ReactNode;
}) {
  const { run, busy, error } = useAction();
  async function click() {
    if (props.confirm && !window.confirm(props.confirm)) return;
    const ok = await run(() => api(props.url, props.method, props.payload));
    // A full load, so that the shared header (account, cart count) cannot stay stale.
    if (ok && props.redirectTo) window.location.assign(props.redirectTo);
  }
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button type="button" onClick={click} disabled={busy} className={props.className ?? "btn-secondary"}>
        {props.children}
      </button>
      <ErrorText>{error}</ErrorText>
    </span>
  );
}

/** A form that posts its fields as JSON. */
export function JsonForm(props: {
  url: string;
  redirectTo?: string;
  submit: string;
  children: ReactNode;
  className?: string;
}) {
  const { run, busy, error } = useAction();
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    let target = props.redirectTo;
    const ok = await run(async () => {
      const result = await api<{ url?: string }>(props.url, "POST", fields);
      target = result.url ?? target;
    });
    // A full load: the target may be Stripe, and signing in changes the shared header.
    if (ok && target) window.location.assign(target);
  }
  return (
    <form onSubmit={onSubmit} className={props.className ?? "flex flex-col gap-3"}>
      {props.children}
      <ErrorText>{error}</ErrorText>
      <button className="btn" disabled={busy}>
        {busy ? "Please wait…" : props.submit}
      </button>
    </form>
  );
}
