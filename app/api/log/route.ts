// Receives batches of embed messages from the test page and prints them,
// so a test run on a phone or a private window shows up in the Vercel runtime logs.
export async function POST(req: Request) {
  let body: unknown = null;
  try {
    body = JSON.parse(await req.text());
  } catch {
    return new Response("bad json", { status: 400 });
  }
  const ua = req.headers.get("user-agent") ?? "";
  const country = req.headers.get("x-vercel-ip-country") ?? "";
  console.log(JSON.stringify({ at: new Date().toISOString(), ua, country, ...(body as object) }));
  return new Response(null, { status: 204 });
}
