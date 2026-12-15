import { redirect } from "next/navigation";

// The tracker has no home page of its own: recipients only ever get /v/<slug> links.
// The embed test page lives at /debug.
export default function Home() {
  redirect(process.env.HOME_REDIRECT_URL || "https://view-source.com");
}
