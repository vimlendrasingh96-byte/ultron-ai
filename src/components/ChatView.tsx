"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  Check,
  ExternalLink,
  Mic,
  MicOff,
  Send,
  ShieldAlert,
  Square,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import type { ChatMessage, PendingAction } from "@/lib/types";

interface ChatViewProps {
  messages: ChatMessage[];
  isThinking: boolean;
  isListening: boolean;
  isSpeaking: boolean;
  interimText: string;
  voiceError: string | null;
  onSend: (text: string) => void;
  onToggleListen: () => void;
  onSpeak: (text: string) => void;
  onStopSpeaking: () => void;
  onApproveAction: (messageId: string, action: PendingAction) => void;
  onDenyAction: (messageId: string, actionId: string) => void;
  onClearChat: () => void;
}

const SUGGESTIONS = [
  "Who are you?",
  "Search web for SpaceX launches",
  "Remind me to review code in 30 minutes",
  "Find YouTube videos on Next.js PWA",
];

export function ChatView({
  messages,
  isThinking,
  isListening,
  isSpeaking,
  interimText,
  voiceError,
  onSend,
  onToggleListen,
  onSpeak,
  onStopSpeaking,
  onApproveAction,
  onDenyAction,
  onClearChat,
}: ChatViewProps) {
  const [draft, setDraft] = useState("");
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isThinking, interimText]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean || isThinking) return;
    setDraft("");
    onSend(clean);
  };

  return (
    <section className="chat-layout" aria-label="ULTRON conversation">
      <div className="row-between">
        <div>
          <h1
            className="font-display"
            style={{ fontSize: "0.94rem", letterSpacing: "0.18em" }}
          >
            NEURAL CHANNEL
          </h1>
          <p className="font-mono" style={{ fontSize: "0.68rem", color: "#647794" }}>
            Approval-gated external actions · Server-sealed keys
          </p>
        </div>
        <div className="chip-row">
          {isSpeaking && (
            <button
              type="button"
              className="btn-danger"
              style={{ minHeight: 34, padding: "0 11px", fontSize: "0.74rem" }}
              onClick={onStopSpeaking}
            >
              <Square size={12} />
              Mute
            </button>
          )}
          <button
            id="clear-chat-btn"
            type="button"
            className="btn-ghost"
            style={{ minHeight: 34, padding: "0 11px", fontSize: "0.74rem" }}
            onClick={onClearChat}
            aria-label="Clear conversation"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      <div className="chat-stream" role="log" aria-live="polite">
        {messages.map((msg) => (
          <article key={msg.id} className={`msg-row ${msg.role}`}>
            <div className="msg-bubble">{msg.content}</div>

            {/* Inline Web Search Results */}
            {msg.searchResults && msg.searchResults.length > 0 && (
              <div className="stack-sm" style={{ width: "100%", maxWidth: 500 }}>
                {msg.searchResults.slice(0, 4).map((r, idx) => (
                  <a
                    key={`${msg.id}-sr-${idx}`}
                    href={r.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="result-card"
                  >
                    <div className="row-between">
                      <span style={{ fontSize: "0.84rem", fontWeight: 600, color: "#8fd8ff" }}>
                        {r.title}
                      </span>
                      <ExternalLink size={13} color="#647794" />
                    </div>
                    <p style={{ fontSize: "0.78rem", color: "#9bb0cc", lineHeight: 1.4 }}>
                      {r.snippet}
                    </p>
                    <span className="font-mono" style={{ fontSize: "0.66rem", color: "#647794" }}>
                      {r.source}
                    </span>
                  </a>
                ))}
              </div>
            )}

            {/* Inline YouTube Results */}
            {msg.youtubeResults && msg.youtubeResults.length > 0 && (
              <div className="stack-sm" style={{ width: "100%", maxWidth: 500 }}>
                {msg.youtubeResults.slice(0, 3).map((yt) => (
                  <a
                    key={yt.id}
                    href={yt.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="result-card"
                    style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
                  >
                    {yt.thumbnail && (
                      <Image
                        src={yt.thumbnail}
                        alt={yt.title}
                        width={96}
                        height={54}
                        style={{ width: 96, height: 54, objectFit: "cover", borderRadius: 8, flexShrink: 0 }}
                      />
                    )}
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontSize: "0.82rem", fontWeight: 600, color: "#f2f7ff" }}>
                        {yt.title}
                      </div>
                      <div className="font-mono" style={{ fontSize: "0.66rem", color: "#ff8598", marginTop: 3 }}>
                        {yt.channel} · {yt.duration}
                      </div>
                    </div>
                  </a>
                ))}
              </div>
            )}

            {/* Action Approval Cards */}
            {msg.pendingActions && msg.pendingActions.length > 0 && (
              <div className="stack-sm" style={{ width: "100%" }}>
                {msg.pendingActions.map((act) => (
                  <div
                    key={act.id}
                    className={`approval-card ${act.risk === "high" ? "high" : ""} ${
                      act.status === "executed"
                        ? "executed"
                        : act.status === "denied"
                        ? "denied"
                        : ""
                    }`}
                  >
                    <div className="row-between">
                      <span
                        className="font-display"
                        style={{
                          fontSize: "0.7rem",
                          letterSpacing: "0.1em",
                          display: "flex",
                          alignItems: "center",
                          gap: 6,
                        }}
                      >
                        <ShieldAlert
                          size={14}
                          color={act.risk === "high" ? "#ff3b5c" : "#ffb547"}
                        />
                        {act.label}
                      </span>
                      <span
                        className={`chip ${
                          act.status === "executed"
                            ? "green"
                            : act.status === "denied"
                            ? ""
                            : act.risk === "high"
                            ? "red"
                            : "amber"
                        }`}
                        style={{ padding: "2px 8px", fontSize: "0.64rem" }}
                      >
                        {act.status.toUpperCase()}
                      </span>
                    </div>
                    <p style={{ fontSize: "0.8rem", color: "#b6c7df", lineHeight: 1.45 }}>
                      {act.description}
                    </p>
                    {act.payload.command && (
                      <code
                        className="font-mono"
                        style={{
                          display: "block",
                          padding: "8px 10px",
                          borderRadius: 8,
                          background: "rgba(0,0,0,0.55)",
                          fontSize: "0.74rem",
                          color: "#ff99ab",
                          overflowX: "auto",
                        }}
                      >
                        {act.payload.command}
                      </code>
                    )}
                    {act.resultSummary && (
                      <p style={{ fontSize: "0.76rem", color: "#7bf2cb" }}>
                        {act.resultSummary}
                      </p>
                    )}
                    {act.status === "pending" && (
                      <div className="approval-actions">
                        <button
                          type="button"
                          className="btn-primary"
                          style={{ minHeight: 34, padding: "0 14px", fontSize: "0.76rem" }}
                          onClick={() => onApproveAction(msg.id, act)}
                        >
                          <Check size={14} />
                          {act.type === "run_command" ? "Copy Only (No Auto-Run)" : "Approve"}
                        </button>
                        <button
                          type="button"
                          className="btn-ghost"
                          style={{ minHeight: 34, padding: "0 14px", fontSize: "0.76rem" }}
                          onClick={() => onDenyAction(msg.id, act.id)}
                        >
                          <X size={14} />
                          Deny
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="msg-meta">
              <span>{msg.role === "assistant" ? "ULTRON" : "YOU"}</span>
              <span>·</span>
              <span>
                {new Date(msg.timestamp).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
              {msg.role === "assistant" && (
                <>
                  <span>·</span>
                  <span>{msg.engine === "gemini" ? "GEMINI" : "LOCAL"}</span>
                  <button
                    type="button"
                    onClick={() => onSpeak(msg.content)}
                    aria-label="Speak response"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 4,
                      color: "#8fd8ff",
                    }}
                  >
                    <Volume2 size={13} />
                    Play
                  </button>
                </>
              )}
            </div>
          </article>
        ))}

        {isThinking && (
          <div className="msg-row assistant">
            <div className="msg-bubble" style={{ color: "#8fd8ff" }}>
              Synthesizing response…
            </div>
          </div>
        )}

        {interimText && (
          <div className="msg-row user">
            <div className="msg-bubble" style={{ opacity: 0.72, fontStyle: "italic" }}>
              {interimText}…
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Suggestion Chips */}
      {messages.length <= 2 && (
        <div className="chip-row" style={{ overflowX: "auto", flexWrap: "nowrap", paddingBottom: 2 }}>
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              className="chip blue"
              style={{ whiteSpace: "nowrap" }}
              onClick={() => onSend(s)}
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {voiceError && (
        <p style={{ fontSize: "0.76rem", color: "#ff8598", paddingLeft: 6 }}>
          {voiceError}
        </p>
      )}

      <form className="chat-composer" onSubmit={handleSubmit}>
        <div className="chat-composer-row">
          <button
            id="chat-mic-btn"
            type="button"
            className={`mic-btn ${isListening ? "active" : ""}`}
            onClick={onToggleListen}
            aria-label={isListening ? "Stop voice input" : "Start voice input"}
          >
            {isListening ? <MicOff size={19} /> : <Mic size={19} />}
          </button>
          <input
            id="chat-input"
            type="text"
            className="field-input"
            style={{ borderRadius: 999 }}
            placeholder={
              isListening ? "Listening…" : "Speak or issue a directive to ULTRON…"
            }
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            autoComplete="off"
          />
          <button
            id="chat-send-btn"
            type="submit"
            className="send-btn"
            disabled={!draft.trim() || isThinking}
            aria-label="Send message"
          >
            <Send size={18} />
          </button>
        </div>
      </form>
    </section>
  );
}
