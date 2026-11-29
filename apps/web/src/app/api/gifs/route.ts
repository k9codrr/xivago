import { NextRequest, NextResponse } from "next/server";

export interface GifItem {
  id: string;
  title: string;
  url: string;
  previewUrl: string;
}

const FALLBACK_GIFS: GifItem[] = [
  { id: "thumbs-up", title: "Thumbs up", url: "https://media.giphy.com/media/111ebonMs90YLu/giphy.gif", previewUrl: "https://media.giphy.com/media/111ebonMs90YLu/200w.gif" },
  { id: "clap", title: "Applause clap", url: "https://media.giphy.com/media/nbvFVPiEiJH6JOGIok/giphy.gif", previewUrl: "https://media.giphy.com/media/nbvFVPiEiJH6JOGIok/200w.gif" },
  { id: "fire", title: "Fire lit", url: "https://media.giphy.com/media/l3JDnePt8MlFnFPla/giphy.gif", previewUrl: "https://media.giphy.com/media/l3JDnePt8MlFnFPla/200w.gif" },
  { id: "celebrate", title: "Celebrate party", url: "https://media.giphy.com/media/g9582DNuQppxC/giphy.gif", previewUrl: "https://media.giphy.com/media/g9582DNuQppxC/200w.gif" },
  { id: "laugh", title: "Laughing haha", url: "https://media.giphy.com/media/3o6Zt481isNVuQI1l6/giphy.gif", previewUrl: "https://media.giphy.com/media/3o6Zt481isNVuQI1l6/200w.gif" },
  { id: "mind-blown", title: "Mind blown wow", url: "https://media.giphy.com/media/xT0xeJpnrWC4XWblEk/giphy.gif", previewUrl: "https://media.giphy.com/media/xT0xeJpnrWC4XWblEk/200w.gif" },
  { id: "heart", title: "Love heart", url: "https://media.giphy.com/media/26BRv0ThflsHCqDrG/giphy.gif", previewUrl: "https://media.giphy.com/media/26BRv0ThflsHCqDrG/200w.gif" },
  { id: "deal", title: "Handshake deal yes", url: "https://media.giphy.com/media/26u4lOMA8JKSnL9Uk/giphy.gif", previewUrl: "https://media.giphy.com/media/26u4lOMA8JKSnL9Uk/200w.gif" },
  { id: "thinking", title: "Thinking hmm", url: "https://media.giphy.com/media/a5viI92PAF89q/giphy.gif", previewUrl: "https://media.giphy.com/media/a5viI92PAF89q/200w.gif" },
  { id: "ok", title: "Okay nice", url: "https://media.giphy.com/media/3o7abKhOpu0NwenH3O/giphy.gif", previewUrl: "https://media.giphy.com/media/3o7abKhOpu0NwenH3O/200w.gif" },
  { id: "excited", title: "Excited hype", url: "https://media.giphy.com/media/5GoVLqeAOo6PK/giphy.gif", previewUrl: "https://media.giphy.com/media/5GoVLqeAOo6PK/200w.gif" },
  { id: "rocket", title: "Rocket launch", url: "https://media.giphy.com/media/tXLpxypfSXvUc/giphy.gif", previewUrl: "https://media.giphy.com/media/tXLpxypfSXvUc/200w.gif" },
];

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim() ?? "";

  const giphyKey = process.env.GIPHY_API_KEY;
  if (giphyKey) {
    try {
      const endpoint = q
        ? `https://api.giphy.com/v1/gifs/search?api_key=${encodeURIComponent(giphyKey)}&q=${encodeURIComponent(q)}&limit=24&rating=pg-13`
        : `https://api.giphy.com/v1/gifs/trending?api_key=${encodeURIComponent(giphyKey)}&limit=24&rating=pg-13`;
      const res = await fetch(endpoint, { next: { revalidate: 300 } });
      if (res.ok) {
        const json = (await res.json()) as {
          data?: Array<{
            id: string;
            title?: string;
            images?: {
              original?: { url?: string };
              fixed_width?: { url?: string };
            };
          }>;
        };
        const gifs: GifItem[] = (json.data ?? [])
          .map((g) => ({
            id: g.id,
            title: g.title ?? "GIF",
            url: g.images?.original?.url ?? g.images?.fixed_width?.url ?? "",
            previewUrl: g.images?.fixed_width?.url ?? g.images?.original?.url ?? "",
          }))
          .filter((g) => g.url);
        if (gifs.length > 0) return NextResponse.json({ gifs });
      }
    } catch {
      // Fall back to curated reaction GIFs below.
    }
  }

  const tenorKey = process.env.TENOR_API_KEY;
  if (tenorKey) {
    try {
      const endpoint = q
        ? `https://tenor.googleapis.com/v2/search?key=${encodeURIComponent(tenorKey)}&q=${encodeURIComponent(q)}&limit=24&media_filter=gif,tinygif`
        : `https://tenor.googleapis.com/v2/featured?key=${encodeURIComponent(tenorKey)}&limit=24&media_filter=gif,tinygif`;
      const res = await fetch(endpoint, { next: { revalidate: 300 } });
      if (res.ok) {
        const json = (await res.json()) as {
          results?: Array<{
            id: string;
            content_description?: string;
            media_formats?: {
              gif?: { url?: string };
              tinygif?: { url?: string };
            };
          }>;
        };
        const gifs: GifItem[] = (json.results ?? [])
          .map((g) => ({
            id: g.id,
            title: g.content_description ?? "GIF",
            url: g.media_formats?.gif?.url ?? g.media_formats?.tinygif?.url ?? "",
            previewUrl: g.media_formats?.tinygif?.url ?? g.media_formats?.gif?.url ?? "",
          }))
          .filter((g) => g.url);
        if (gifs.length > 0) return NextResponse.json({ gifs });
      }
    } catch {
      // Fall back to curated reaction GIFs below.
    }
  }

  const lower = q.toLowerCase();
  const filtered = lower
    ? FALLBACK_GIFS.filter((g) => g.title.toLowerCase().includes(lower))
    : FALLBACK_GIFS;

  return NextResponse.json({ gifs: filtered.length > 0 ? filtered : FALLBACK_GIFS });
}
