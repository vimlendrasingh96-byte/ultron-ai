"use client";

import {
  BellRing,
  Brain,
  Calendar,
  CloudSun,
  Download,
  Globe,
  Mic,
  MicOff,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Volume2,
  TvMinimalPlay,
} from "lucide-react";
import { UltronCore } from "./UltronCore";
import type {
  CalendarEvent,
  CoreState,
  DailyBriefing,
  HealthStatus,
  NavTab,
  ReminderItem,
} from "@/lib/types";

interface DashboardViewProps {
  coreState: CoreState;
  isListening: boolean;
  interimText: string;
  userName: string;
  city: string;
  health: HealthStatus | null;
  memoryCount: number;
  events: CalendarEvent[];
  reminders: ReminderItem[];
  briefing: DailyBriefing | null;
  briefingLoading: boolean;
  canInstall: boolean;
  isOnline: boolean;
  onCorePress: () => void;
  onNavigate: (tab: NavTab) => void;
  onGenerateBriefing: () => void;
  onSpeakBriefing: () => void;
  onQuickPrompt: (prompt: string) => void;
  onInstallPwa: () => void;
}

export function DashboardView({
  coreState,
  isListening,
  interimText,
  userName,
  city,
  health,
  memoryCount,
  events,
  reminders,
  briefing,
  briefingLoading,
  canInstall,
  isOnline,
  onCorePress,
  onNavigate,
  onGenerateBriefing,
  onSpeakBriefing,
  onQuickPrompt,
  onInstallPwa,
}: DashboardViewProps) {
  const openReminders = reminders.filter((r) => !r.completed);
  const nextEvent = events[0];

  return (
    <div className="dashboard-grid">
      {/* Left Hero: Animated AI Core & Voice Trigger */}
      <section className="panel stack-md" aria-label="ULTRON AI Core">
        <div className="row-between">
          <div>
            <h1
              className="font-display"
              style={{
                fontSize: "1.08rem",
                letterSpacing: "0.14em",
                fontWeight: 700,
              }}
            >
              GOOD TO SEE YOU, {userName.toUpperCase()}
            </h1>
            <p className="panel-subtitle" style={{ marginTop: 4 }}>
              {health?.capabilities.geminiConfigured
                ? `Gemini Neural Cortex (${health.capabilities.geminiModel})`
                : "Local ULTRON Engine · Server-Safe Mode"}
            </p>
          </div>
          <span className={`chip ${isOnline ? "green" : "amber"}`}>
            {isOnline ? "LINK UP" : "OFFLINE"}
          </span>
        </div>

        <UltronCore
          state={coreState}
          onPress={onCorePress}
          interimText={interimText}
        />

        <div className="row-between" style={{ gap: 10, flexWrap: "wrap" }}>
          <button
            id="dashboard-talk-btn"
            type="button"
            className="btn-primary"
            style={{ flex: 1, minWidth: 150 }}
            onClick={onCorePress}
          >
            {isListening ? <MicOff size={17} /> : <Mic size={17} />}
            {isListening ? "Stop Listening" : "Push to Talk"}
          </button>
          <button
            id="dashboard-briefing-btn"
            type="button"
            className="btn-ghost"
            onClick={onGenerateBriefing}
            disabled={briefingLoading}
          >
            <RefreshCw size={16} className={briefingLoading ? "ring-spin-fast" : ""} />
            {briefingLoading ? "Compiling…" : "Briefing"}
          </button>
        </div>

        {canInstall && (
          <button
            id="dashboard-install-btn"
            type="button"
            className="btn-ghost"
            style={{ width: "100%", borderColor: "rgba(56, 200, 255, 0.42)" }}
            onClick={onInstallPwa}
          >
            <Download size={16} />
            Install ULTRON on Android Home Screen
          </button>
        )}
      </section>

      {/* Right Command Console */}
      <div className="stack-lg">
        {/* System Metrics */}
        <section className="metrics-grid" aria-label="System telemetry">
          <div className="metric-tile">
            <div className="metric-label">AI Brain</div>
            <div className="metric-value" style={{ color: health?.capabilities.geminiConfigured ? "#38e8ff" : "#ffd085" }}>
              {health?.capabilities.geminiConfigured ? "GEMINI" : "LOCAL"}
            </div>
          </div>
          <div className="metric-tile">
            <div className="metric-label">Voice TTS</div>
            <div className="metric-value" style={{ color: health?.capabilities.elevenLabsConfigured ? "#ff6278" : "#8fd8ff" }}>
              {health?.capabilities.elevenLabsConfigured ? "11LABS" : "WEB"}
            </div>
          </div>
          <div className="metric-tile">
            <div className="metric-label">Memory Vault</div>
            <div className="metric-value">{memoryCount}</div>
          </div>
          <div className="metric-tile">
            <div className="metric-label">Reminders</div>
            <div className="metric-value" style={{ color: openReminders.length > 0 ? "#ff6278" : "#7bf2cb" }}>
              {openReminders.length}
            </div>
          </div>
        </section>

        {/* Daily Briefing Card */}
        <section className="panel stack-md" aria-label="Daily Briefing">
          <div className="panel-header" style={{ marginBottom: 4 }}>
            <h2 className="panel-title">
              <CloudSun size={16} color="#38e8ff" />
              Daily Briefing · {city}
            </h2>
            {briefing && (
              <button
                id="speak-briefing-btn"
                type="button"
                className="btn-ghost"
                style={{ minHeight: 34, padding: "0 12px", fontSize: "0.76rem" }}
                onClick={onSpeakBriefing}
              >
                <Volume2 size={14} />
                Speak
              </button>
            )}
          </div>

          {briefing ? (
            <div className="stack-sm">
              <div className="chip-row">
                {briefing.weather && (
                  <span className="chip blue">
                    {briefing.weather.tempC}°C · {briefing.weather.condition}
                  </span>
                )}
                {briefing.weather && (
                  <span className="chip">
                    Wind {briefing.weather.windKmh} km/h
                  </span>
                )}
                <span className="chip">
                  {new Date(briefing.generatedAt).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
              <p className="panel-subtitle" style={{ color: "#e3eefc", fontSize: "0.9rem" }}>
                {briefing.summary}
              </p>
            </div>
          ) : (
            <div className="stack-sm">
              <p className="panel-subtitle">
                Compile live weather for {city}, breaking tech headlines, today&apos;s agenda, and pending reminders in one tap.
              </p>
              <div>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={onGenerateBriefing}
                  disabled={briefingLoading}
                >
                  <Sparkles size={15} />
                  {briefingLoading ? "Synthesizing…" : "Generate Today's Briefing"}
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Quick Command Matrix */}
        <section className="panel stack-sm" aria-label="Quick Directives">
          <div className="panel-header" style={{ marginBottom: 4 }}>
            <h2 className="panel-title">
              <ShieldCheck size={16} color="#ff4d6d" />
              Quick Directives
            </h2>
          </div>
          <div className="quick-actions-grid">
            <button
              type="button"
              className="quick-action-btn"
              onClick={() => onQuickPrompt("Search latest breakthroughs in AI agents")}
            >
              <Globe size={18} color="#38e8ff" />
              <span>Web Search</span>
            </button>
            <button
              type="button"
              className="quick-action-btn"
              onClick={() => onQuickPrompt("Find YouTube videos about Iron Man Jarvis UI")}
            >
              <TvMinimalPlay size={18} color="#ff3b5c" />
              <span>YouTube Scan</span>
            </button>
            <button
              type="button"
              className="quick-action-btn"
              onClick={() => onNavigate("planner")}
            >
              <Calendar size={18} color="#38e8ff" />
              <span>{nextEvent ? nextEvent.title.slice(0, 18) : "Open Planner"}</span>
            </button>
            <button
              type="button"
              className="quick-action-btn"
              onClick={() => onNavigate("memory")}
            >
              <Brain size={18} color="#ff6278" />
              <span>Memory Vault</span>
            </button>
          </div>
        </section>

        {/* Next Reminder Preview */}
        {openReminders.length > 0 && (
          <section className="panel stack-sm" aria-label="Priority Reminders">
            <div className="row-between">
              <h2 className="panel-title">
                <BellRing size={15} color="#ffb547" />
                Active Priority Target
              </h2>
              <button
                type="button"
                className="btn-ghost"
                style={{ minHeight: 32, padding: "0 11px", fontSize: "0.75rem" }}
                onClick={() => onNavigate("planner")}
              >
                <Play size={12} />
                View All
              </button>
            </div>
            <p style={{ fontSize: "0.92rem", color: "#f2f7ff" }}>
              {openReminders[0].title}
            </p>
            <span className="font-mono" style={{ fontSize: "0.72rem", color: "#9bb0cc" }}>
              Due{" "}
              {new Date(openReminders[0].dueAt).toLocaleString("en-IN", {
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </span>
          </section>
        )}
      </div>
    </div>
  );
}
