import "server-only";
import { getServerEnv } from "./env";
import { isSafeHttpUrl } from "./security";
import type { SearchResult } from "./types";

function decodeHtml(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function unwrapDdgUrl(rawHref: string): string {
  try {
    if (rawHref.startsWith("//")) rawHref = `https:${rawHref}`;
    const u = new URL(rawHref);
    const uddg = u.searchParams.get("uddg");
    if (uddg) return decodeURIComponent(uddg);
    return rawHref;
  } catch {
    return rawHref;
  }
}

export async function performWebSearch(
  query: string,
  limit = 6
): Promise<{ provider: string; results: SearchResult[] }> {
  const env = getServerEnv();
  const q = query.trim();
  if (!q) return { provider: "none", results: [] };

  // 1. Tavily Search (if server key configured)
  if (env.tavilyApiKey) {
    try {
      const res = await fetch("https://api.tavily.com/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          api_key: env.tavilyApiKey,
          query: q,
          max_results: limit,
          search_depth: "basic",
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          results?: Array<{ title?: string; url?: string; content?: string }>;
        };
        const results = (data.results || [])
          .filter((item) => item.url && isSafeHttpUrl(item.url))
          .slice(0, limit)
          .map((item) => ({
            title: item.title || "Untitled",
            url: item.url || "",
            snippet: (item.content || "").slice(0, 260),
            source: new URL(item.url || "https://tavily.com").hostname.replace(/^www\./, ""),
          }));
        if (results.length > 0) return { provider: "tavily", results };
      }
    } catch {
      // Fall through to next provider
    }
  }

  // 2. Serper Search (if server key configured)
  if (env.serperApiKey) {
    try {
      const res = await fetch("https://google.serper.dev/search", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-API-KEY": env.serperApiKey,
        },
        body: JSON.stringify({ q, num: limit }),
        signal: AbortSignal.timeout(8000),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          organic?: Array<{ title?: string; link?: string; snippet?: string }>;
        };
        const results = (data.organic || [])
          .filter((item) => item.link && isSafeHttpUrl(item.link))
          .slice(0, limit)
          .map((item) => ({
            title: item.title || "Untitled",
            url: item.link || "",
            snippet: item.snippet || "",
            source: new URL(item.link || "https://google.com").hostname.replace(/^www\./, ""),
          }));
        if (results.length > 0) return { provider: "serper", results };
      }
    } catch {
      // Fall through to DuckDuckGo
    }
  }

  // 3. DuckDuckGo HTML Search (no key required)
  try {
    const res = await fetch(
      `https://html.duckduckgo.com/html/?q=${encodeURIComponent(q)}`,
      {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36",
          Accept: "text/html",
        },
        signal: AbortSignal.timeout(8000),
      }
    );
    if (res.ok) {
      const html = await res.text();
      const results: SearchResult[] = [];
      const blockRegex =
        /<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?(?:<a[^>]*class="result__snippet"[^>]*>([\s\S]*?)<\/a>|<div[^>]*class="result__snippet"[^>]*>([\s\S]*?)<\/div>)?/g;
      let match: RegExpExecArray | null;
      while ((match = blockRegex.exec(html)) !== null && results.length < limit) {
        const url = unwrapDdgUrl(decodeHtml(match[1]));
        if (!isSafeHttpUrl(url)) continue;
        const title = decodeHtml(match[2]);
        const snippet = decodeHtml(match[3] || match[4] || "");
        let source = "web";
        try {
          source = new URL(url).hostname.replace(/^www\./, "");
        } catch {
          source = "web";
        }
        results.push({ title, url, snippet, source });
      }
      if (results.length > 0) return { provider: "duckduckgo", results };
    }
  } catch {
    // Fall through to Instant Answer API
  }

  // 4. DuckDuckGo Instant Answer JSON API fallback
  try {
    const res = await fetch(
      `https://api.duckduckgo.com/?q=${encodeURIComponent(q)}&format=json&no_redirect=1&no_html=1`,
      { signal: AbortSignal.timeout(6000) }
    );
    if (res.ok) {
      const data = (await res.json()) as {
        AbstractText?: string;
        AbstractURL?: string;
        Heading?: string;
        RelatedTopics?: Array<{ Text?: string; FirstURL?: string }>;
      };
      const results: SearchResult[] = [];
      if (data.AbstractText && data.AbstractURL && isSafeHttpUrl(data.AbstractURL)) {
        results.push({
          title: data.Heading || q,
          url: data.AbstractURL,
          snippet: data.AbstractText,
          source: new URL(data.AbstractURL).hostname.replace(/^www\./, ""),
        });
      }
      for (const topic of data.RelatedTopics || []) {
        if (results.length >= limit) break;
        if (topic.Text && topic.FirstURL && isSafeHttpUrl(topic.FirstURL)) {
          results.push({
            title: topic.Text.split(" - ")[0].slice(0, 90),
            url: topic.FirstURL,
            snippet: topic.Text.slice(0, 220),
            source: new URL(topic.FirstURL).hostname.replace(/^www\./, ""),
          });
        }
      }
      if (results.length > 0) return { provider: "duckduckgo-instant", results };
    }
  } catch {
    // Graceful empty fallback with direct search link
  }

  // 5. Keyless live fallbacks: Wikipedia OpenSearch + Hacker News Algolia
  try {
    const [wikiRes, hnRes] = await Promise.all([
      fetch(
        `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
          q
        )}&utf8=&format=json&srlimit=${Math.max(3, Math.ceil(limit / 2))}`,
        {
          headers: { "User-Agent": "ULTRON-PWA/1.0 (personal assistant)" },
          signal: AbortSignal.timeout(6000),
        }
      ).catch(() => null),
      fetch(
        `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(
          q
        )}&hitsPerPage=${Math.max(3, Math.ceil(limit / 2))}`,
        { signal: AbortSignal.timeout(6000) }
      ).catch(() => null),
    ]);

    const combined: SearchResult[] = [];
    if (wikiRes && wikiRes.ok) {
      const wiki = (await wikiRes.json()) as {
        query?: {
          search?: Array<{ title: string; snippet: string }>;
        };
      };
      for (const item of wiki.query?.search || []) {
        combined.push({
          title: item.title,
          url: `https://en.wikipedia.org/wiki/${encodeURIComponent(
            item.title.replace(/ /g, "_")
          )}`,
          snippet: decodeHtml(item.snippet || ""),
          source: "en.wikipedia.org",
        });
      }
    }
    if (hnRes && hnRes.ok) {
      const hn = (await hnRes.json()) as {
        hits?: Array<{ title?: string; url?: string; story_text?: string; objectID?: string }>;
      };
      for (const hit of hn.hits || []) {
        if (!hit.title) continue;
        const url =
          hit.url && isSafeHttpUrl(hit.url)
            ? hit.url
            : `https://news.ycombinator.com/item?id=${hit.objectID || ""}`;
        let source = "news.ycombinator.com";
        try {
          source = new URL(url).hostname.replace(/^www\./, "");
        } catch {
          source = "news.ycombinator.com";
        }
        combined.push({
          title: hit.title,
          url,
          snippet: decodeHtml(hit.story_text || "Discussion and technical coverage via Hacker News."),
          source,
        });
      }
    }
    if (combined.length > 0) {
      return { provider: "wiki+hn-live", results: combined.slice(0, limit) };
    }
  } catch {
    // Fall through to direct link
  }

  return {
    provider: "direct-link",
    results: [
      {
        title: `Search the web for "${q}"`,
        url: `https://duckduckgo.com/?q=${encodeURIComponent(q)}`,
        snippet:
          "Live scraping was rate-limited in this network. Open this direct DuckDuckGo search link or configure TAVILY_API_KEY / SERPER_API_KEY on the server for dedicated search throughput.",
        source: "duckduckgo.com",
      },
    ],
  };
}
