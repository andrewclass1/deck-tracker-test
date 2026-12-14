// Minimal Notion REST client for the tracker. Server-only.
import { createHmac, timingSafeEqual } from "node:crypto";

const VERSION = "2025-09-03";

// Data source ids of the "Deck Tracker (test)" Notion page. Not secret; env vars override.
export const RECIPIENTS_DS = process.env.NOTION_RECIPIENTS_DS || "4363809f-5800-8152-9ce7-000bbae4679e";
export const VIEWS_DS = process.env.NOTION_VIEWS_DS || "4363809f-5800-8197-beb2-000b087d2e51";

export function notionConfigured() {
  return !!process.env.NOTION_TOKEN;
}

async function notion(path: string, method: string, body?: unknown) {
  const res = await fetch(`https://api.notion.com/v1/${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${process.env.NOTION_TOKEN}`,
      "Notion-Version": VERSION,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Notion ${method} ${path}: ${res.status} ${await res.text()}`);
  return res.json();
}

type RichText = { plain_text: string }[];
const text = (v: string) => ({ rich_text: [{ text: { content: v.slice(0, 1900) } }] });

export type Recipient = { id: string; name: string; company: string; file: string | null };

export async function findRecipient(slug: string): Promise<Recipient | null> {
  const r = await notion(`data_sources/${RECIPIENTS_DS}/query`, "POST", {
    filter: {
      and: [
        { property: "Slug", rich_text: { equals: slug } },
        { property: "Active", checkbox: { equals: true } },
      ],
    },
    page_size: 1,
  });
  const page = r.results?.[0];
  if (!page) return null;
  const p = page.properties;
  const plain = (rt: RichText | undefined) => (rt ?? []).map((t) => t.plain_text).join("").trim();
  return {
    id: page.id,
    name: plain(p.Name?.title),
    company: plain(p.Company?.rich_text),
    file: plain(p["Figma file"]?.rich_text) || null,
  };
}

export type ViewOpen = {
  recipient: Recipient;
  session: string;
  device: string;
  browser: string;
  country: string;
  city: string;
};

export async function createView(v: ViewOpen): Promise<string> {
  const now = new Date().toISOString();
  const stamp = now.slice(0, 16).replace("T", " ");
  const page = await notion("pages", "POST", {
    parent: { type: "data_source_id", data_source_id: VIEWS_DS },
    properties: {
      Visit: { title: [{ text: { content: `${v.recipient.name || "Unknown"} · ${stamp} UTC` } }] },
      Recipient: { relation: [{ id: v.recipient.id }] },
      Opened: { date: { start: now } },
      "Last seen": { date: { start: now } },
      "Visible seconds": { number: 0 },
      Device: { select: { name: v.device } },
      Browser: text(v.browser),
      Country: text(v.country),
      City: text(v.city),
      Session: text(v.session),
    },
  });
  return page.id;
}

export type ViewUpdate = {
  visibleSeconds: number;
  slidesSeen: number;
  furthest: number;
  lastSlide: string;
  slideTimes: string;
  completed: boolean;
};

export async function updateView(viewId: string, u: ViewUpdate) {
  await notion(`pages/${viewId}`, "PATCH", {
    properties: {
      "Last seen": { date: { start: new Date().toISOString() } },
      "Visible seconds": { number: Math.round(u.visibleSeconds) },
      "Slides seen": { number: u.slidesSeen },
      "Furthest slide": { number: u.furthest },
      "Last slide": text(u.lastSlide),
      "Slide times": text(u.slideTimes),
      Completed: { checkbox: u.completed },
    },
  });
}

// The browser only gets a view id with a signature, so it can't write to other Notion pages.
export function signView(viewId: string) {
  return createHmac("sha256", process.env.NOTION_TOKEN || "").update(viewId).digest("hex").slice(0, 32);
}

export function checkView(viewId: string, sig: string) {
  const a = Buffer.from(signView(viewId));
  const b = Buffer.from(sig || "");
  return a.length === b.length && timingSafeEqual(a, b);
}
