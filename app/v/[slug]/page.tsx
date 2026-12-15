import { notFound } from "next/navigation";
import { findRecipient, notionConfigured } from "@/lib/notion";
import { DEFAULT_DECK_FILE, fileKey } from "@/lib/decks";
import Viewer from "./viewer";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!/^[a-z0-9-]{3,40}$/i.test(slug)) notFound();
  if (!notionConfigured()) {
    return <p style={{ padding: 24 }}>Tracker not configured: NOTION_TOKEN is missing in Vercel.</p>;
  }
  let recipient;
  try {
    recipient = await findRecipient(slug);
  } catch (e) {
    // Show why instead of a bare server error, so a setup fault is easy to spot.
    const msg = e instanceof Error ? e.message : String(e);
    const hint = /\b401\b/.test(msg)
      ? "NOTION_TOKEN is wrong or revoked. Copy the integration's secret into Vercel again and redeploy."
      : /\b404\b|object_not_found/.test(msg)
        ? "The Notion integration can't see the Recipients table. In Notion open \"Deck Tracker\", ••• menu, Connections, and add the integration."
        : "Notion returned an error.";
    console.error("[track] recipient lookup failed", msg);
    return (
      <div style={{ padding: 24, fontFamily: "system-ui", maxWidth: 720 }}>
        <p><b>Tracker can&apos;t reach Notion.</b> {hint}</p>
        <pre style={{ whiteSpace: "pre-wrap", fontSize: 12, opacity: 0.7 }}>{msg.slice(0, 600)}</pre>
      </div>
    );
  }
  if (!recipient) notFound();
  // A row with no Figma file gets the evergreen sent deck (lib/decks.ts).
  return <Viewer slug={slug} file={fileKey(recipient.file) || DEFAULT_DECK_FILE} />;
}
