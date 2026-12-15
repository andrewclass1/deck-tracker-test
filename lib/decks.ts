// Decks the tracker knows how to label. Each deck is a Figma Slides file plus its slide map,
// which turns the node ids the embed reports ("2:3") into slide numbers and titles.
//
// To change the deck that recipients get when their Notion row has no "Figma file":
//   - set DEFAULT_DECK_FILE in Vercel to the deck's file key and redeploy, or
//   - change FALLBACK_DEFAULT below.
// To add a deck: drop its slide map into lib/decks/ and add it to MAPS.
// The file key must match the map's "slides_file", or the deck shows node ids instead of titles.
import evergreen from "@/lib/decks/evergreen-sent.json";
import master from "@/lib/decks/master.json";
// Earlier files, kept so old links and Views rows keep slide titles.
import oldMaster from "@/lib/decks/archive-capabilities-master.json";
import oldSent from "@/lib/decks/archive-capabilities-sent.json";

// Slide maps come in two shapes: the master (sent + LIVE twin ids) and a plain deck (slide_id).
type MapSlide = {
  key: string;
  sent_index: number;
  title: string;
  slide_id?: string;
  sent_slide_id?: string;
  live_slide_id?: string | null;
};
type SlideMapFile = { deck: string; slides_file: string; slides: MapSlide[] };

const MAPS: SlideMapFile[] = [evergreen, master, oldSent, oldMaster];

// The evergreen sent deck: static, no LIVE twins, link-viewable. "VS Capabilities · Evergreen (sent)".
const FALLBACK_DEFAULT = "g0YvTbSCLuYCCGqkIBbBOV";

export const DEFAULT_DECK_FILE = (process.env.DEFAULT_DECK_FILE || FALLBACK_DEFAULT).trim();

export type SlideInfo = { index: number; key: string; title: string; live: boolean };
export type Deck = { file: string; name: string; count: number; byId: Map<string, SlideInfo> };

const decks = new Map<string, Deck>();
for (const m of MAPS) {
  const byId = new Map<string, SlideInfo>();
  for (const s of m.slides) {
    const id = s.slide_id ?? s.sent_slide_id;
    if (id) byId.set(id, { index: s.sent_index, key: s.key, title: s.title, live: false });
    if (s.live_slide_id) byId.set(s.live_slide_id, { index: s.sent_index, key: s.key, title: s.title, live: true });
  }
  decks.set(m.slides_file, { file: m.slides_file, name: m.deck, count: m.slides.length, byId });
}

// Accepts a bare file key or a pasted Figma link (figma.com/slides/<key>/... or /deck/<key>).
export function fileKey(value: string | null | undefined): string | null {
  const v = (value ?? "").trim();
  if (!v) return null;
  const m = v.match(/figma\.com\/(?:slides|deck|design|file|proto)\/([A-Za-z0-9]+)/);
  if (m) return m[1];
  return /^[A-Za-z0-9]{10,40}$/.test(v) ? v : null;
}

export function getDeck(file: string): Deck | null {
  return decks.get(file) ?? null;
}

// Map a Figma node id ("3:22" or "3-22") to a slide of the given deck.
export function lookupSlide(file: string, nodeId: string): SlideInfo | null {
  return decks.get(file)?.byId.get(nodeId.replace("-", ":")) ?? null;
}
