"use client";

import { useState } from "react";
import { Brain, Download, Plus, ShieldCheck, Trash2 } from "lucide-react";
import type { MemoryItem } from "@/lib/types";

interface MemoryViewProps {
  memories: MemoryItem[];
  memoryConsent: boolean;
  onToggleConsent: (enabled: boolean) => void;
  onAddMemory: (content: string, category: MemoryItem["category"]) => void;
  onDeleteMemory: (id: string) => void;
  onClearAll: () => void;
}

export function MemoryView({
  memories,
  memoryConsent,
  onToggleConsent,
  onAddMemory,
  onDeleteMemory,
  onClearAll,
}: MemoryViewProps) {
  const [content, setContent] = useState("");
  const [category, setCategory] = useState<MemoryItem["category"]>("preference");
  const [filter, setFilter] = useState("");

  const visible = memories.filter((m) =>
    `${m.content} ${m.category}`.toLowerCase().includes(filter.toLowerCase())
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || !memoryConsent) return;
    onAddMemory(content.trim(), category);
    setContent("");
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(memories, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ultron-memory-vault.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="stack-lg">
      <section className="panel stack-md">
        <div className="row-between" style={{ flexWrap: "wrap" }}>
          <div>
            <h1 className="panel-title">
              <Brain size={16} color="#ff6278" />
              Personal Memory Vault ({memories.length})
            </h1>
            <p className="panel-subtitle" style={{ marginTop: 4 }}>
              Explicit consent required before ULTRON retains or recalls long-term context.
            </p>
          </div>
          <div className="chip-row">
            {memories.length > 0 && (
              <>
                <button type="button" className="btn-ghost" onClick={handleExport}>
                  <Download size={14} />
                  Export
                </button>
                <button type="button" className="btn-danger" onClick={onClearAll}>
                  <Trash2 size={14} />
                  Wipe
                </button>
              </>
            )}
          </div>
        </div>

        <div className="toggle-row" style={{ paddingTop: 4 }}>
          <div>
            <div style={{ fontWeight: 600, fontSize: "0.9rem", display: "flex", alignItems: "center", gap: 6 }}>
              <ShieldCheck size={15} color={memoryConsent ? "#2ce5a7" : "#ffb547"} />
              Long-Term Memory Consent
            </div>
            <p className="panel-subtitle" style={{ fontSize: "0.8rem" }}>
              {memoryConsent
                ? "Active — ULTRON may recall approved entries in conversations."
                : "Paused — ULTRON will ignore and refuse to store personal memories."}
            </p>
          </div>
          <button
            id="memory-consent-switch"
            type="button"
            role="switch"
            aria-checked={memoryConsent}
            className="switch"
            data-on={memoryConsent}
            onClick={() => onToggleConsent(!memoryConsent)}
          >
            <span className="switch-thumb" />
          </button>
        </div>

        <form onSubmit={handleAdd} className="stack-sm">
          <textarea
            id="memory-content-input"
            className="field-textarea"
            placeholder={
              memoryConsent
                ? "Add a fact, preference, goal, or routine ULTRON should remember…"
                : "Enable memory consent above to store new entries."
            }
            value={content}
            onChange={(e) => setContent(e.target.value)}
            disabled={!memoryConsent}
          />
          <div className="chat-composer-row">
            <select
              className="field-select"
              value={category}
              onChange={(e) => setCategory(e.target.value as MemoryItem["category"])}
              disabled={!memoryConsent}
            >
              <option value="preference">Preference</option>
              <option value="fact">Fact</option>
              <option value="goal">Goal</option>
              <option value="routine">Routine</option>
              <option value="contact">Contact</option>
              <option value="note">Note</option>
            </select>
            <button
              id="memory-add-btn"
              type="submit"
              className="btn-primary"
              disabled={!memoryConsent || !content.trim()}
            >
              <Plus size={16} />
              Authorize
            </button>
          </div>
        </form>
      </section>

      <section className="panel stack-md">
        <input
          type="search"
          className="field-input"
          placeholder="Filter stored memories…"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
        {visible.length === 0 ? (
          <div className="empty-state">
            No matching memories in your vault.
          </div>
        ) : (
          <div className="stack-sm">
            {visible.map((m) => (
              <div key={m.id} className="result-card">
                <div className="row-between">
                  <span className="chip blue">{m.category.toUpperCase()}</span>
                  <button
                    type="button"
                    onClick={() => onDeleteMemory(m.id)}
                    aria-label="Forget memory"
                    style={{ color: "#9bb0cc" }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
                <p style={{ fontSize: "0.9rem", lineHeight: 1.5 }}>{m.content}</p>
                <span className="font-mono" style={{ fontSize: "0.66rem", color: "#647794" }}>
                  Authorized{" "}
                  {new Date(m.createdAt).toLocaleString("en-IN", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
