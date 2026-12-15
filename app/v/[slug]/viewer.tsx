"use client";

import { useEffect, useRef } from "react";
import { deckEmbedUrl, isFigmaOrigin } from "@/lib/figma";
import { getDeck, lookupSlide } from "@/lib/decks";

const OPEN_AFTER_MS = 3000; // filters out link scanners and quick previews
const UPDATE_EVERY_MS = 15000;
const TICK_MS = 500;

type Track = {
  viewId: string | null;
  sig: string | null;
  visibleMs: number;
  current: string | null; // label of the slide on screen
  times: Map<string, { index: number; label: string; ms: number }>;
  furthest: number;
  completed: boolean;
  dirty: boolean;
};

function slideTimesText(t: Track) {
  return [...t.times.values()]
    .sort((a, b) => a.index - b.index)
    .map((s) => `${s.label} ${Math.round(s.ms / 1000)}s`)
    .join(" · ");
}

export default function Viewer({ slug, file }: { slug: string; file: string }) {
  const t = useRef<Track>({
    viewId: null,
    sig: null,
    visibleMs: 0,
    current: null,
    times: new Map(),
    furthest: 0,
    completed: false,
    dirty: false,
  });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    // Our own team: open once with ?internal=1 and that browser is never tracked.
    if (params.get("internal") === "1") localStorage.setItem("vs-internal", "1");
    if (params.get("internal") === "0") localStorage.removeItem("vs-internal");
    const internal = localStorage.getItem("vs-internal") === "1";
    const session = Math.random().toString(36).slice(2, 12);
    const s = t.current;
    let opening = false;

    const payload = () =>
      JSON.stringify({
        event: "update",
        viewId: s.viewId,
        sig: s.sig,
        visibleSeconds: s.visibleMs / 1000,
        slidesSeen: s.times.size,
        furthest: s.furthest,
        lastSlide: s.current ?? "",
        slideTimes: slideTimesText(s),
        completed: s.completed,
      });

    const flush = (beacon = false) => {
      if (internal || !s.viewId || !s.dirty) return;
      s.dirty = false;
      const body = payload();
      if (beacon && navigator.sendBeacon?.("/api/track", new Blob([body], { type: "text/plain" }))) return;
      fetch("/api/track", { method: "POST", body, keepalive: true }).catch(() => {});
    };

    const open = async () => {
      if (internal || opening || s.viewId) return;
      opening = true;
      try {
        const r = await fetch("/api/track", { method: "POST", body: JSON.stringify({ event: "open", slug, session }) });
        if (r.ok) {
          const j = await r.json();
          s.viewId = j.viewId;
          s.sig = j.sig;
          s.dirty = true;
        }
      } catch {
        /* try again on next tick */
      }
      opening = false;
    };

    const tick = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      s.visibleMs += TICK_MS;
      s.dirty = true;
      if (s.current) {
        const entry = s.times.get(s.current);
        if (entry) entry.ms += TICK_MS;
      }
      if (!s.viewId && s.visibleMs >= OPEN_AFTER_MS) open();
    }, TICK_MS);

    const updater = setInterval(() => flush(), UPDATE_EVERY_MS);

    const onMessage = (e: MessageEvent) => {
      if (!isFigmaOrigin(e.origin)) return;
      const msg = e.data;
      if (!msg || msg.type !== "PRESENTED_NODE_CHANGED") return;
      const nodeId = String(msg.data?.presentedNodeId ?? "");
      const info = lookupSlide(file, nodeId);
      const index = info?.index ?? 0;
      const label = info ? `${info.index} ${info.title}` : `node ${nodeId}`;
      if (!s.times.has(label)) s.times.set(label, { index, label, ms: 0 });
      s.current = label;
      s.furthest = Math.max(s.furthest, index);
      const count = getDeck(file)?.count ?? 0;
      if (count && index >= count) s.completed = true;
      s.dirty = true;
    };

    const onHide = () => flush(true);
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush(true);
    };

    window.addEventListener("message", onMessage);
    window.addEventListener("pagehide", onHide);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearInterval(tick);
      clearInterval(updater);
      window.removeEventListener("message", onMessage);
      window.removeEventListener("pagehide", onHide);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [slug, file]);

  return (
    <main className="viewer">
      <iframe src={deckEmbedUrl(file)} allowFullScreen title="View Source deck" />
      <footer>This link is unique to you. We record when it is opened.</footer>
    </main>
  );
}
