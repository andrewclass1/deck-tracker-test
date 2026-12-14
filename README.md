# Deck tracker · Phase 0

A bare test page for the deck tracker idea. It embeds one Figma Slides deck and logs every
`postMessage` the embed sends, so we can see whether Figma reports slide changes, and whether it
still does for a viewer who is not logged in to Figma.

Default deck: **VS Master — Capabilities (Slides)** (`KxgPhboj7wHBScQCRxNeJt`). Node ids that come back
are matched to slide keys (`CAP-IV-03`) through `lib/slide-map.json`.

## Run it

```
npm install
npm run dev        # http://localhost:3000
```

On Vercel: import the repo, no settings needed. Add `NEXT_PUBLIC_FIGMA_CLIENT_ID` once a Figma
OAuth app exists (see below), then redeploy.

## Query params

| Param | Meaning |
| --- | --- |
| `file=<key>` | Another Figma file. Default is the capabilities master. |
| `type=deck\|slides\|proto` | Embed path. Default `deck`. |
| `node=<id>` | Start node (needed for `proto`). |
| `cid=<client id>` | Use this client id instead of the env var. |
| `nocid=1` | Leave the client id off, to compare. |
| `label=<text>` | Tag a run in the server log, e.g. `iphone-private`. |

## What to try

1. Signed in to Figma, normal window: page through the deck. Do messages appear on the right?
2. Same in a private window (not signed in). Does the deck load at all, and do messages appear?
3. On a phone.
4. With and without a client id.

Each run's Figma messages are also POSTed to `/api/log` and printed, so runs on other devices show up
in Vercel's runtime logs. "Copy log" puts the whole run on the clipboard.

Pass: a slide-change message arrives in the logged-out window with an id that maps to a slide.
Fail: we build our own image-based slide viewer from the stills (spec, Phase 4).

## Figma Embed API setup (needs a Figma admin)

The documented events (`PRESENTED_NODE_CHANGED`, `INITIAL_LOAD`, `LOGIN_SCREEN_SHOWN`, …) only reach
origins registered on an OAuth app: figma.com/developers/apps → create app → Embed API → add the
Vercel URL (and `http://localhost:3000`) as allowed origins → copy the client id.
The deck also needs link sharing set so outside viewers can open it.

## Tracked links (Notion back end)

`/v/<slug>` is the recipient page: the deck full-bleed and a one-line footer. It looks the slug up in the
Notion **Recipients** table (row must be ticked Active), then writes one row per visit to **Views**:
opened, last seen, visible seconds, slides seen, furthest slide, last slide, time per slide, device,
browser, country and city.

- An open counts after 3 seconds of the tab being visible. Known bots and link unfurlers are ignored.
- The row updates every 15 seconds and when the tab is hidden or closed.
- `?internal=1` once marks your browser as internal, so it is never tracked (`?internal=0` undoes it).

Setup (once):
1. notion.so/profile/integrations → New integration (internal) → copy its secret.
2. On the "Deck Tracker (test)" Notion page: ••• → Connections → add that integration.
3. Vercel → Settings → Environment Variables: `NOTION_TOKEN` = the secret. Redeploy.

`NOTION_RECIPIENTS_DS` and `NOTION_VIEWS_DS` override the data source ids if the tables move.
