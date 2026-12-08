"use client";

import { useEffect, useSyncExternalStore } from "react";

const preferenceKey = "filekit-optional-ads";
const preferenceEvent = "filekit-ad-preference";

function subscribe(listener: () => void) {
  addEventListener(preferenceEvent, listener);
  addEventListener("storage", listener);
  return () => {
    removeEventListener(preferenceEvent, listener);
    removeEventListener("storage", listener);
  };
}

function consent() {
  try { return localStorage.getItem(preferenceKey) === "allowed"; }
  catch { return false; }
}

export function AdSlot({ frameUrl }: { frameUrl: string }) {
  const allowed = useSyncExternalStore(subscribe, consent, () => false);
  useEffect(() => { dispatchEvent(new Event(preferenceEvent)); }, []);
  function update(enable: boolean) {
    try {
      localStorage.setItem(preferenceKey, enable ? "allowed" : "denied");
      dispatchEvent(new Event(preferenceEvent));
    } catch { /* Without a stored choice, the frame stays disabled. */ }
  }

  return <aside className="ad-slot" aria-label="Optional advertisement">
    {allowed ? <>
      <p className="muted">Advertisement</p>
      <iframe title="Advertisement" src={frameUrl} loading="lazy" sandbox="allow-scripts" referrerPolicy="no-referrer" />
      <button className="search-chip" type="button" onClick={() => update(false)}>Hide optional ads</button>
    </> : <>
      <p className="muted">Optional ads load content from an external provider.</p>
      <button className="search-chip" type="button" onClick={() => update(true)}>Allow optional ads</button>
    </>}
  </aside>;
}
