import slideMap from "@/lib/slide-map.json";

export const DEFAULT_FILE = slideMap.slides_file;

export type SlideInfo = { index: number; key: string; title: string; live: boolean };

const byId = new Map<string, SlideInfo>();
for (const s of slideMap.slides) {
  byId.set(s.sent_slide_id, { index: s.sent_index, key: s.key, title: s.title, live: false });
  if (s.live_slide_id) byId.set(s.live_slide_id, { index: s.sent_index, key: s.key, title: s.title, live: true });
}

export const SLIDE_COUNT = slideMap.slides.length;

// Map a Figma node id ("3:22" or "3-22") to a slide in the capabilities master.
export function lookupSlide(nodeId: string): SlideInfo | null {
  return byId.get(nodeId.replace("-", ":")) ?? null;
}
