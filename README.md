# Deck tracker

Tracked links for View Source sales decks. Each recipient gets their own link, `/v/<slug>`. The page
shows a Figma Slides deck full-bleed, and every visit writes a row to Notion with the visible time,
slides seen and time per slide.

- **Recipients** and **Views** live on the Notion page "Deck Tracker" (Marketing area).
- The deck is embedded with `embed.figma.com/deck/<file key>`. Figma reports each slide change
  (`PRESENTED_NODE_CHANGED`), also for viewers who are not logged in to Figma.
- Slide ids are turned into numbered titles through the deck's slide map in `lib/decks/`.

## Sending a deck

1. Make sure the deck's Figma file is set to "Anyone with the link can view".
2. In Notion → Deck Tracker → Recipients, add a row: Name, Company, a random Slug (e.g. `k3x9pq`, no
   names), tick **Active**.
3. Leave **Figma file** blank to send the evergreen sent deck. For a pitch copy, paste its file key
   or its Figma link.
4. Send the URL in the **Link** column. Untick Active to switch the link off.

Open your own link once with `?internal=1` so your browser is never counted (`?internal=0` undoes it).

## Which deck a blank row gets

`lib/decks.ts` holds the default: the evergreen sent deck **VS Capabilities · Evergreen (sent)**
(`g0YvTbSCLuYCCGqkIBbBOV`, in the Figma project Sales · Sent). Its map is `lib/decks/evergreen-sent.json`;
the master `VS Master · Capabilities` (`rajAx7BG2EMOOzR0K5DiEp`) is `lib/decks/master.json`. The
`archive-*` maps keep earlier files labelled. To switch it:

- quickest: set `DEFAULT_DECK_FILE` in Vercel to the new file key and redeploy, and
- add the new deck's slide map to `lib/decks/` and to `MAPS` in `lib/decks.ts`, so visits show slide
  titles instead of node ids.

A slide map is the JSON from `/mnt/project-files/slides-master/` (`slides_file`, and per slide `key`,
`sent_index`, `title`, and `slide_id` or `sent_slide_id`/`live_slide_id`). A deck with no map still
plays and is still tracked; its slide times read `node 2:3` instead of `1 Cover`.

## What counts

- An open counts after 3 seconds of the tab being visible. Known bots and link unfurlers are ignored.
- The Views row updates every 15 seconds and when the tab is hidden or closed.
- "Completed" is ticked when the last slide of a mapped deck is reached.

## Setup

Environment variables (Vercel → Settings → Environment Variables):

| Variable | Needed | What |
| --- | --- | --- |
| `NOTION_TOKEN` | yes | Secret of the Notion integration "Deck Tracker Test". The integration must be connected to the Deck Tracker page. |
| `DEFAULT_DECK_FILE` | no | File key of the deck for rows with no Figma file. Default in `lib/decks.ts`. |
| `NOTION_RECIPIENTS_DS`, `NOTION_VIEWS_DS` | no | Data source ids, if the tables are ever rebuilt. |
| `NEXT_PUBLIC_FIGMA_CLIENT_ID` | no | Figma app client id. Default `B5YdpNMUm13RgL5zBbLyHX`. |
| `HOME_REDIRECT_URL` | no | Where `/` sends people. Default `https://view-source.com`. |

Figma app (figma.com/developers/apps → the VS app → Embed API): every address the tracker is served
from must be an allowed origin, or Figma sends no slide events and every visit shows 0 slides.
Add `https://decks.view-source.com` when the custom domain goes live, and keep the vercel.app address.

### Custom domain (decks.view-source.com)

1. Vercel → project → Settings → Domains → Add `decks.view-source.com`.
2. At the DNS host for view-source.com add the record Vercel shows, normally:
   `CNAME  decks  →  cname.vercel-dns.com` (Vercel may show a project-specific target such as
   `xxxx.vercel-dns-017.com`; use the one it shows).
3. Wait for Vercel to show "Valid Configuration". The SSL certificate is issued automatically.
4. Add `https://decks.view-source.com` to the Figma app's allowed origins (above).
5. In Notion, change the Recipients **Link** formula to
   `"https://decks.view-source.com/v/" + prop("Slug")`.
Old vercel.app links keep working.

## Routes

| Route | What |
| --- | --- |
| `/v/<slug>` | Recipient page. |
| `/api/track` | Open and update events from the recipient page. |
| `/debug` | Embed test page: logs every message the embed sends. `?file=`, `type=deck\|slides\|proto`, `node=`, `cid=`, `nocid=1`, `label=`. |
| `/api/log` | Receives `/debug` runs and prints them to the Vercel runtime log. |
| `/` | Redirects to view-source.com. |

## Develop

```
npm install
npm run dev        # http://localhost:3000
npm run lint
npm run typecheck
npm run build
```

Production deploys from `main`. Work on a branch and open a pull request; Vercel builds a preview for it.
