import { checkView, createView, findRecipient, signView, updateView } from "@/lib/notion";

// Link scanners, chat unfurlers and crawlers never count as opens.
const BOTS = /bot|crawl|spider|slack|preview|facebookexternalhit|whatsapp|discord|telegram|linkedin|skype|outlook|safelinks|proofpoint|mimecast|barracuda|headless|lighthouse/i;

function device(ua: string) {
  if (/ipad|tablet/i.test(ua)) return "Tablet";
  if (/mobi|iphone|android/i.test(ua)) return "Mobile";
  return "Desktop";
}

function browser(ua: string) {
  if (/edg\//i.test(ua)) return "Edge";
  if (/firefox|fxios/i.test(ua)) return "Firefox";
  if (/chrome|crios/i.test(ua)) return "Chrome";
  if (/safari/i.test(ua)) return "Safari";
  return "Other";
}

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(await req.text());
  } catch {
    return new Response("bad json", { status: 400 });
  }
  const ua = req.headers.get("user-agent") ?? "";
  if (BOTS.test(ua)) return new Response(null, { status: 204 });

  try {
    if (body.event === "open") {
      const recipient = await findRecipient(String(body.slug ?? ""));
      if (!recipient) return new Response("not found", { status: 404 });
      const viewId = await createView({
        recipient,
        session: String(body.session ?? "").slice(0, 40),
        device: device(ua),
        browser: browser(ua),
        country: req.headers.get("x-vercel-ip-country") ?? "",
        city: decodeURIComponent(req.headers.get("x-vercel-ip-city") ?? ""),
      });
      return Response.json({ viewId, sig: signView(viewId) });
    }

    if (body.event === "update") {
      const viewId = String(body.viewId ?? "");
      if (!checkView(viewId, String(body.sig ?? ""))) return new Response("forbidden", { status: 403 });
      await updateView(viewId, {
        visibleSeconds: Number(body.visibleSeconds) || 0,
        slidesSeen: Number(body.slidesSeen) || 0,
        furthest: Number(body.furthest) || 0,
        lastSlide: String(body.lastSlide ?? ""),
        slideTimes: String(body.slideTimes ?? ""),
        completed: !!body.completed,
      });
      return new Response(null, { status: 204 });
    }
  } catch (e) {
    console.error(e);
    return new Response("tracking error", { status: 502 });
  }
  return new Response("unknown event", { status: 400 });
}
