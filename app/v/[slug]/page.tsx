import { notFound } from "next/navigation";
import { findRecipient, notionConfigured } from "@/lib/notion";
import { DEFAULT_FILE } from "@/lib/slides";
import Viewer from "./viewer";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!/^[a-z0-9-]{3,40}$/i.test(slug)) notFound();
  if (!notionConfigured()) {
    return <p style={{ padding: 24 }}>Tracker not configured: NOTION_TOKEN is missing in Vercel.</p>;
  }
  const recipient = await findRecipient(slug);
  if (!recipient) notFound();
  return <Viewer slug={slug} file={recipient.file || DEFAULT_FILE} />;
}
