"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const POLL_INTERVAL_MS = 5 * 60 * 1000;
const EVENT_THROTTLE_MS = 15 * 1000;
const BUILD_ID = process.env.NEXT_PUBLIC_APP_VERSION ?? "";

function validId(value: unknown): value is string {
  return typeof value === "string" && /^[a-f0-9]{7,64}$/i.test(value);
}

function pollInterval(): number {
  if (typeof window === "undefined") return POLL_INTERVAL_MS;
  const requested = Number(new URLSearchParams(window.location.search).get("version-poll"));
  return Number.isFinite(requested) && requested >= 1 ? requested * 1000 : POLL_INTERVAL_MS;
}

export function UpdateNotice({ hasUnsavedChanges = false }: { hasUnsavedChanges?: boolean }) {
  const [newVersion, setNewVersion] = useState<string | null>(null);
  const inFlight = useRef(false);
  const lastEventPoll = useRef(0);
  const dismissedVersion = useRef<string | null>(null);

  const check = useCallback(async () => {
    if (!BUILD_ID || !navigator.onLine || inFlight.current) return;
    inFlight.current = true;
    try {
      const response = await fetch(`/version.json?t=${Date.now()}`, { cache: "no-store", signal: AbortSignal.timeout(10000) });
      if (!response.ok) return;
      const payload: unknown = await response.json();
      const id = payload && typeof payload === "object" && "id" in payload ? payload.id : undefined;
      if (!validId(id) || id.toLowerCase() === BUILD_ID.toLowerCase()) return;
      if (id !== dismissedVersion.current) setNewVersion(id);
    } catch {
      // A transient network failure should not interrupt play.
    } finally {
      inFlight.current = false;
    }
  }, []);

  useEffect(() => {
    if (!BUILD_ID) return;
    const initial = window.setTimeout(() => void check(), 0);
    const interval = window.setInterval(() => void check(), pollInterval());
    const eventCheck = () => {
      const now = Date.now();
      if (now - lastEventPoll.current < EVENT_THROTTLE_MS) return;
      lastEventPoll.current = now;
      void check();
    };
    const onVisibility = () => { if (document.visibilityState === "visible") eventCheck(); };
    window.addEventListener("focus", eventCheck);
    window.addEventListener("online", eventCheck);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(interval);
      window.removeEventListener("focus", eventCheck);
      window.removeEventListener("online", eventCheck);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [check]);

  if (!newVersion) return null;
  const reload = () => {
    const url = new URL(window.location.href);
    url.searchParams.set('v', newVersion);
    window.location.replace(url);
  };
  return (
    <aside className="launch-update" role="status" aria-live="polite">
      <span>New version available{hasUnsavedChanges ? ". Unsaved editor changes may be lost" : ""}.</span>
      <button className="ui-button primary" type="button" onClick={reload}>{hasUnsavedChanges ? "Reload anyway" : "Reload"}</button>
      <button className="ui-button" type="button" onClick={() => { dismissedVersion.current = newVersion; setNewVersion(null); }}>Later</button>
    </aside>
  );
}
