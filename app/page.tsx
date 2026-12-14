"use client";

// Phase 0 of the deck tracker spec: embed one Figma Slides deck and log every
// postMessage that reaches this page, to learn whether slide changes are reported,
// and whether they still are for a viewer who is not logged in to Figma.
//
// Query params (all optional):
//   file=<file key>        default: the VS capabilities Slides master
//   type=deck|slides|proto default: deck
//   node=<node id>         start node (needed for type=proto)
//   cid=<client id>        override NEXT_PUBLIC_FIGMA_CLIENT_ID
//   nocid=1                leave the client-id off the embed URL
//   label=<text>           a tag for this run in the server log, e.g. "iphone-private"

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import slideMap from "@/lib/slide-map.json";

const DEFAULT_FILE = "KxgPhboj7wHBScQCRxNeJt";
const EMBED_HOST = "vs-deck-tracker";
// Public client id of the VS Figma developer app (it appears in the embed URL, so it is not a secret).
// NEXT_PUBLIC_FIGMA_CLIENT_ID overrides it.
const DEFAULT_CLIENT_ID = "B5YdpNMUm13RgL5zBbLyHX";

type LogEntry = {
  n: number;
  t: number; // ms since page load
  origin: string;
  type: string;
  slide: string | null;
  data: unknown;
};

type Slide = (typeof slideMap.slides)[number];

// Map any node id we might get back (sent still or LIVE twin) to a slide key.
const byId = new Map<string, { slide: Slide; live: boolean }>();
for (const s of slideMap.slides) {
  byId.set(s.sent_slide_id, { slide: s, live: false });
  if (s.live_slide_id) byId.set(s.live_slide_id, { slide: s, live: true });
}

function normaliseId(id: string) {
  return id.replace("-", ":");
}

// Look through a message for anything that looks like a node id and map it.
function findSlide(data: unknown): string | null {
  const ids: string[] = [];
  const walk = (v: unknown, depth: number) => {
    if (depth > 4 || v == null) return;
    if (typeof v === "string") {
      if (/^\d+[:-]\d+$/.test(v)) ids.push(normaliseId(v));
      return;
    }
    if (typeof v === "object") for (const x of Object.values(v as object)) walk(x, depth + 1);
  };
  walk(data, 0);
  for (const id of ids) {
    const hit = byId.get(id);
    if (hit) return `${hit.slide.sent_index}. ${hit.slide.key}${hit.live ? " (LIVE)" : ""} · ${hit.slide.title}`;
  }
  return ids.length ? `node ${ids[0]} (not in slide map)` : null;
}

function isFigma(origin: string) {
  try {
    const h = new URL(origin).hostname;
    return h === "figma.com" || h.endsWith(".figma.com");
  } catch {
    return false;
  }
}

function fmt(ms: number) {
  return `${(ms / 1000).toFixed(1)}s`;
}

export default function Phase0() {
  const [params, setParams] = useState<URLSearchParams | null>(null);
  const [log, setLog] = useState<LogEntry[]>([]);
  const [showAll, setShowAll] = useState(false);
  const [visibleMs, setVisibleMs] = useState(0);
  const [slideTimes, setSlideTimes] = useState<Record<string, number>>({});
  const [current, setCurrent] = useState<string | null>(null);
  const [loginShown, setLoginShown] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const t0 = useRef(0);
  const counter = useRef(0);
  const outbox = useRef<LogEntry[]>([]);
  const runId = useRef("");
  const currentRef = useRef<string | null>(null);

  useEffect(() => {
    setParams(new URLSearchParams(window.location.search));
    t0.current = performance.now();
    runId.current = Math.random().toString(36).slice(2, 8);
  }, []);

  const cfg = useMemo(() => {
    if (!params) return null;
    const file = params.get("file") || DEFAULT_FILE;
    const type = params.get("type") || "deck";
    const node = params.get("node");
    const cid = params.get("nocid") ? "" : params.get("cid") || process.env.NEXT_PUBLIC_FIGMA_CLIENT_ID || DEFAULT_CLIENT_ID;
    const q = new URLSearchParams({ "embed-host": EMBED_HOST });
    if (node) q.set("node-id", node.replace(":", "-"));
    if (cid) q.set("client-id", cid);
    q.set("footer", "false");
    const src = `https://embed.figma.com/${type}/${file}?${q.toString()}`;
    return { file, type, cid, src, label: params.get("label") || "" };
  }, [params]);

  // Visible time and per-slide time (counts only while the tab is visible).
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      setVisibleMs((v) => v + 250);
      const cur = currentRef.current;
      if (cur) setSlideTimes((s) => ({ ...s, [cur]: (s[cur] || 0) + 250 }));
    }, 250);
    return () => clearInterval(id);
  }, []);

  // Send logged messages to /api/log in small batches, so runs on other devices show in Vercel logs.
  useEffect(() => {
    const flush = () => {
      if (!outbox.current.length || !cfg) return;
      const events = outbox.current.splice(0);
      const body = JSON.stringify({ run: runId.current, label: cfg.label, type: cfg.type, cid: !!cfg.cid, events });
      if (!navigator.sendBeacon?.("/api/log", body)) {
        fetch("/api/log", { method: "POST", body, keepalive: true }).catch(() => {});
      }
    };
    const id = setInterval(flush, 3000);
    window.addEventListener("pagehide", flush);
    return () => {
      clearInterval(id);
      window.removeEventListener("pagehide", flush);
    };
  }, [cfg]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      let data: unknown = e.data;
      if (typeof data === "string") {
        try {
          data = JSON.parse(data);
        } catch {
          /* keep as string */
        }
      }
      const type =
        data && typeof data === "object" && "type" in data ? String((data as { type: unknown }).type) : typeof data;
      const slide = findSlide(data);
      const entry: LogEntry = {
        n: ++counter.current,
        t: Math.round(performance.now() - t0.current),
        origin: e.origin,
        type,
        slide,
        data,
      };
      console.log("[embed message]", entry);
      setLog((l) => [entry, ...l].slice(0, 500));
      if (isFigma(e.origin)) outbox.current.push(entry);
      if (type === "LOGIN_SCREEN_SHOWN") setLoginShown(true);
      if (slide && isFigma(e.origin)) {
        currentRef.current = slide;
        setCurrent(slide);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  // Control messages from the Embed API docs. The docs say to target www.figma.com;
  // the deck lives on embed.figma.com, so send to both and see which one moves it.
  const send = useCallback((type: string) => {
    const w = iframeRef.current?.contentWindow;
    if (!w) return;
    for (const origin of ["https://www.figma.com", "https://embed.figma.com"]) {
      w.postMessage({ type }, origin);
    }
  }, []);

  const shown = showAll ? log : log.filter((l) => isFigma(l.origin));
  const figmaCount = log.filter((l) => isFigma(l.origin)).length;

  const copy = () => {
    const text = JSON.stringify({ config: cfg, userAgent: navigator.userAgent, slideTimes, log }, null, 2);
    navigator.clipboard.writeText(text).catch(() => {});
  };

  if (!cfg) return null;

  return (
    <main className="wrap">
      <section className="stage">
        <iframe
          ref={iframeRef}
          src={cfg.src}
          allowFullScreen
          title="Figma deck"
        />
      </section>

      <aside className="panel">
        <header>
          <h1>Phase 0 · embed events</h1>
          <p className="muted">
            {cfg.type} · {cfg.file} · client-id {cfg.cid ? "on" : <b className="warn">off</b>}
          </p>
          <p className="muted small break">{cfg.src}</p>
        </header>

        <div className="stats">
          <div>
            <span className="k">Visible time</span>
            <span className="v">{fmt(visibleMs)}</span>
          </div>
          <div>
            <span className="k">Figma messages</span>
            <span className="v">{figmaCount}</span>
          </div>
          <div className="wide">
            <span className="k">Current slide (from events)</span>
            <span className="v small">{current ?? "none reported yet"}</span>
          </div>
        </div>

        {loginShown && <p className="banner">Figma showed a login screen (LOGIN_SCREEN_SHOWN).</p>}

        <div className="row">
          <button onClick={() => send("NAVIGATE_BACKWARD")}>◀ Back</button>
          <button onClick={() => send("NAVIGATE_FORWARD")}>Next ▶</button>
          <button onClick={() => send("RESTART")}>Restart</button>
          <button onClick={copy}>Copy log</button>
        </div>

        {Object.keys(slideTimes).length > 0 && (
          <div className="times">
            <h2>Time per slide</h2>
            {Object.entries(slideTimes).map(([k, ms]) => (
              <div key={k} className="trow">
                <span>{k}</span>
                <span>{fmt(ms)}</span>
              </div>
            ))}
          </div>
        )}

        <div className="loghead">
          <h2>Messages</h2>
          <label className="small">
            <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} /> show non-Figma
          </label>
        </div>
        <ol className="log">
          {shown.length === 0 && <li className="muted">Nothing yet. Page through the deck.</li>}
          {shown.map((l) => (
            <li key={l.n}>
              <div className="lhead">
                <b>{l.type}</b>
                <span className="muted small">
                  {fmt(l.t)} · {l.origin}
                </span>
              </div>
              {l.slide && <div className="slide">{l.slide}</div>}
              <pre>{JSON.stringify(l.data, null, 1)}</pre>
            </li>
          ))}
        </ol>
      </aside>
    </main>
  );
}
