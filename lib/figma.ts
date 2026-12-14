// Public client id of the VS Figma developer app (it appears in the embed URL, so it is not a secret).
export const FIGMA_CLIENT_ID = process.env.NEXT_PUBLIC_FIGMA_CLIENT_ID || "B5YdpNMUm13RgL5zBbLyHX";
export const EMBED_HOST = "vs-deck-tracker";

export function deckEmbedUrl(file: string, clientId = FIGMA_CLIENT_ID, type = "deck", node?: string | null) {
  const q = new URLSearchParams({ "embed-host": EMBED_HOST });
  if (node) q.set("node-id", node.replace(":", "-"));
  if (clientId) q.set("client-id", clientId);
  q.set("footer", "false");
  return `https://embed.figma.com/${type}/${file}?${q.toString()}`;
}

export function isFigmaOrigin(origin: string) {
  try {
    const h = new URL(origin).hostname;
    return h === "figma.com" || h.endsWith(".figma.com");
  } catch {
    return false;
  }
}
