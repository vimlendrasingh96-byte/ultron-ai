import "server-only";
import { getServerEnv } from "./env";
import type { YouTubeResult } from "./types";

interface YtRenderer {
  videoId?: string;
  title?: { runs?: Array<{ text?: string }>; simpleText?: string };
  ownerText?: { runs?: Array<{ text?: string }> };
  shortBylineText?: { runs?: Array<{ text?: string }> };
  lengthText?: { simpleText?: string };
  shortViewCountText?: { simpleText?: string };
  viewCountText?: { simpleText?: string };
  thumbnail?: { thumbnails?: Array<{ url?: string }> };
}

function collectVideoRenderers(node: unknown, out: YtRenderer[], limit: number): void {
  if (!node || typeof node !== "object" || out.length >= limit) return;
  if (Array.isArray(node)) {
    for (const item of node) {
      collectVideoRenderers(item, out, limit);
      if (out.length >= limit) return;
    }
    return;
  }
  const obj = node as Record<string, unknown>;
  if (obj.videoRenderer && typeof obj.videoRenderer === "object") {
    out.push(obj.videoRenderer as YtRenderer);
    if (out.length >= limit) return;
  }
  for (const val of Object.values(obj)) {
    collectVideoRenderers(val, out, limit);
    if (out.length >= limit) return;
  }
}

export async function performYouTubeSearch(
  query: string,
  limit = 6
): Promise<{ provider: string; results: YouTubeResult[] }> {
  const env = getServerEnv();
  const q = query.trim();
  if (!q) return { provider: "none", results: [] };

  // 1. Official YouTube Data API v3 (if server key configured)
  if (env.youtubeApiKey) {
    try {
      const apiUrl = new URL("https://www.googleapis.com/youtube/v3/search");
      apiUrl.searchParams.set("part", "snippet");
      apiUrl.searchParams.set("type", "video");
      apiUrl.searchParams.set("maxResults", String(limit));
      apiUrl.searchParams.set("q", q);
      apiUrl.searchParams.set("key", env.youtubeApiKey);

      const res = await fetch(apiUrl.toString(), {
        signal: AbortSignal.timeout(8000),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          items?: Array<{
            id?: { videoId?: string };
            snippet?: {
              title?: string;
              channelTitle?: string;
              thumbnails?: { high?: { url?: string }; medium?: { url?: string } };
            };
          }>;
        };
        const results: YouTubeResult[] = (data.items || [])
          .filter((item) => item.id?.videoId)
          .slice(0, limit)
          .map((item) => {
            const id = item.id!.videoId!;
            return {
              id,
              title: item.snippet?.title || "YouTube Video",
              channel: item.snippet?.channelTitle || "YouTube",
              duration: "HD",
              views: "Live API",
              thumbnail:
                item.snippet?.thumbnails?.high?.url ||
                item.snippet?.thumbnails?.medium?.url ||
                `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
              url: `https://www.youtube.com/watch?v=${id}`,
            };
          });
        if (results.length > 0) return { provider: "youtube-api-v3", results };
      }
    } catch {
      // Fall through to public YouTube search parsing
    }
  }

  // 2. Public YouTube Search ytInitialData parser (no key required)
  try {
    const res = await fetch(
      `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}&hl=en`,
      {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
          "Accept-Language": "en-US,en;q=0.9",
        },
        signal: AbortSignal.timeout(9000),
      }
    );
    if (res.ok) {
      const html = await res.text();
      const match = html.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/);
      if (match) {
        const parsed = JSON.parse(match[1]) as unknown;
        const renderers: YtRenderer[] = [];
        collectVideoRenderers(parsed, renderers, limit * 2);
        const seen = new Set<string>();
        const results: YouTubeResult[] = [];
        for (const r of renderers) {
          if (!r.videoId || seen.has(r.videoId)) continue;
          seen.add(r.videoId);
          const title =
            r.title?.runs?.map((x) => x.text || "").join("") ||
            r.title?.simpleText ||
            "YouTube Video";
          const channel =
            r.ownerText?.runs?.[0]?.text ||
            r.shortBylineText?.runs?.[0]?.text ||
            "YouTube Channel";
          const duration = r.lengthText?.simpleText || "LIVE";
          const views =
            r.shortViewCountText?.simpleText ||
            r.viewCountText?.simpleText ||
            "Watch on YouTube";
          results.push({
            id: r.videoId,
            title,
            channel,
            duration,
            views,
            thumbnail: `https://i.ytimg.com/vi/${r.videoId}/hqdefault.jpg`,
            url: `https://www.youtube.com/watch?v=${r.videoId}`,
          });
          if (results.length >= limit) break;
        }
        if (results.length > 0) return { provider: "youtube-public", results };
      }
    }
  } catch {
    // Graceful direct link fallback
  }

  return {
    provider: "direct-link",
    results: [
      {
        id: `search-${Date.now()}`,
        title: `Open YouTube results for "${q}"`,
        channel: "YouTube Direct",
        duration: "LINK",
        views: "Configure YOUTUBE_API_KEY for guaranteed API quota",
        thumbnail: "",
        url: `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`,
      },
    ],
  };
}
