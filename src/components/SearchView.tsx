"use client";

import { useState } from "react";
import Image from "next/image";
import { ExternalLink, Globe, Search, ShieldCheck, TvMinimalPlay } from "lucide-react";
import type { SearchResult, YouTubeResult } from "@/lib/types";

interface SearchViewProps {
  requireApproval: boolean;
  onSearchComplete?: (summary: string) => void;
}

export function SearchView({ requireApproval, onSearchComplete }: SearchViewProps) {
  const [mode, setMode] = useState<"web" | "youtube">("web");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [provider, setProvider] = useState<string>("");
  const [webResults, setWebResults] = useState<SearchResult[]>([]);
  const [ytResults, setYtResults] = useState<YouTubeResult[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pendingQuery, setPendingQuery] = useState<string | null>(null);

  const executeSearch = async (targetQuery: string, targetMode: "web" | "youtube") => {
    setPendingQuery(null);
    setLoading(true);
    setError(null);
    try {
      const endpoint = targetMode === "web" ? "/api/search" : "/api/youtube";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: targetQuery, limit: 8 }),
      });
      if (!res.ok) throw new Error(`Search failed (${res.status})`);
      const data = await res.json();
      setProvider(data.provider || "live");
      if (targetMode === "web") {
        setWebResults(data.results || []);
      } else {
        setYtResults(data.results || []);
      }
      onSearchComplete?.(`${targetMode === "web" ? "Web" : "YouTube"} scan complete for "${targetQuery}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network search failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = query.trim();
    if (!clean) return;
    if (requireApproval) {
      setPendingQuery(clean);
    } else {
      executeSearch(clean, mode);
    }
  };

  return (
    <div className="stack-lg">
      <section className="panel stack-md">
        <div className="row-between" style={{ flexWrap: "wrap" }}>
          <div>
            <h1 className="panel-title">
              {mode === "web" ? (
                <Globe size={16} color="#38e8ff" />
              ) : (
                <TvMinimalPlay size={16} color="#ff3b5c" />
              )}
              {mode === "web" ? "Global Network Search" : "YouTube Signal Scanner"}
            </h1>
            <p className="panel-subtitle" style={{ marginTop: 4 }}>
              Routed securely through ULTRON&apos;s server endpoints.
            </p>
          </div>
          <div className="segmented" role="tablist" aria-label="Search source">
            <button
              id="search-mode-web"
              type="button"
              role="tab"
              aria-selected={mode === "web"}
              className={mode === "web" ? "active" : ""}
              onClick={() => {
                setMode("web");
                setPendingQuery(null);
              }}
            >
              Web
            </button>
            <button
              id="search-mode-youtube"
              type="button"
              role="tab"
              aria-selected={mode === "youtube"}
              className={mode === "youtube" ? "active" : ""}
              onClick={() => {
                setMode("youtube");
                setPendingQuery(null);
              }}
            >
              YouTube
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="chat-composer-row">
          <input
            id="search-query-input"
            type="search"
            className="field-input"
            placeholder={
              mode === "web"
                ? "Search the internet…"
                : "Search YouTube videos, tutorials, music…"
            }
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button
            id="search-submit-btn"
            type="submit"
            className="btn-primary"
            disabled={!query.trim() || loading}
          >
            <Search size={16} />
            {loading ? "Scanning…" : "Scan"}
          </button>
        </form>

        {pendingQuery && (
          <div className="approval-card">
            <div className="row-between">
              <span className="font-display" style={{ fontSize: "0.72rem", letterSpacing: "0.1em", display: "flex", alignItems: "center", gap: 6 }}>
                <ShieldCheck size={15} color="#ffb547" />
                Authorize External {mode === "web" ? "Web" : "YouTube"} Search
              </span>
              <span className="chip amber">APPROVAL</span>
            </div>
            <p className="panel-subtitle">
              Query: <strong style={{ color: "#fff" }}>&ldquo;{pendingQuery}&rdquo;</strong>
            </p>
            <div className="approval-actions">
              <button
                id="search-approve-btn"
                type="button"
                className="btn-primary"
                style={{ minHeight: 36, fontSize: "0.78rem" }}
                onClick={() => executeSearch(pendingQuery, mode)}
              >
                Approve &amp; Search
              </button>
              <button
                type="button"
                className="btn-ghost"
                style={{ minHeight: 36, fontSize: "0.78rem" }}
                onClick={() => setPendingQuery(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {provider && (
          <div className="chip-row">
            <span className="chip blue">PROVIDER: {provider.toUpperCase()}</span>
            <span className="chip">
              {mode === "web" ? webResults.length : ytResults.length} results
            </span>
          </div>
        )}

        {error && (
          <p style={{ color: "#ff8598", fontSize: "0.84rem" }}>{error}</p>
        )}
      </section>

      {mode === "web" ? (
        webResults.length > 0 ? (
          <div className="stack-sm">
            {webResults.map((r, i) => (
              <a
                key={`${r.url}-${i}`}
                href={r.url}
                target="_blank"
                rel="noopener noreferrer"
                className="result-card"
              >
                <div className="row-between">
                  <span style={{ fontSize: "0.95rem", fontWeight: 600, color: "#8fd8ff" }}>
                    {r.title}
                  </span>
                  <ExternalLink size={15} color="#647794" style={{ flexShrink: 0 }} />
                </div>
                <p style={{ fontSize: "0.84rem", color: "#b6c7df", lineHeight: 1.5 }}>
                  {r.snippet}
                </p>
                <span className="font-mono" style={{ fontSize: "0.7rem", color: "#647794" }}>
                  {r.source}
                </span>
              </a>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            Run a web search above to pull live headlines, documentation, or research links.
          </div>
        )
      ) : ytResults.length > 0 ? (
        <div className="yt-grid">
          {ytResults.map((v) => (
            <a
              key={v.id}
              href={v.url}
              target="_blank"
              rel="noopener noreferrer"
              className="yt-card"
            >
              {v.thumbnail ? (
                <div className="yt-thumb-wrap">
                  <Image
                    src={v.thumbnail}
                    alt={v.title}
                    width={480}
                    height={270}
                    className="yt-thumb"
                  />
                  <span className="yt-duration">{v.duration}</span>
                </div>
              ) : (
                <div
                  className="yt-thumb-wrap"
                  style={{ display: "grid", placeItems: "center" }}
                >
                  <TvMinimalPlay size={36} color="#ff3b5c" />
                </div>
              )}
              <div className="yt-body">
                <div style={{ fontSize: "0.9rem", fontWeight: 600, lineHeight: 1.38 }}>
                  {v.title}
                </div>
                <div className="font-mono" style={{ fontSize: "0.72rem", color: "#9bb0cc" }}>
                  {v.channel}
                </div>
                <div className="font-mono" style={{ fontSize: "0.68rem", color: "#ff8598" }}>
                  {v.views}
                </div>
              </div>
            </a>
          ))}
        </div>
      ) : (
        <div className="empty-state">
          Switch to YouTube and scan to retrieve playable video links with thumbnails and metadata.
        </div>
      )}
    </div>
  );
}
