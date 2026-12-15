import Phase0 from "./debug";

// Embed test page: logs every message the Figma embed sends. Not linked from anywhere.
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[]>> }) {
  const sp = await searchParams;
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) q.set(k, Array.isArray(v) ? v[0] : v);
  return <Phase0 query={q.toString()} />;
}
