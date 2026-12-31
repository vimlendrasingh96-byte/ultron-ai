"use client";

import {
  Bell,
  Download,
  Mic,
  Server,
  Shield,
  Smartphone,
  Trash2,
  Volume2,
} from "lucide-react";
import type { HealthStatus, UltronSettings } from "@/lib/types";

interface SettingsViewProps {
  settings: UltronSettings;
  health: HealthStatus | null;
  sttSupported: boolean;
  ttsSupported: boolean;
  canInstall: boolean;
  isInstalled: boolean;
  swReady: boolean;
  onUpdate: (patch: Partial<UltronSettings>) => void;
  onInstallPwa: () => void;
  onTestVoice: () => void;
  onRequestNotifications: () => void;
  onResetAll: () => void;
}

function ToggleRow(props: {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="toggle-row">
      <div>
        <div style={{ fontSize: "0.9rem", fontWeight: 600 }}>{props.label}</div>
        <div style={{ fontSize: "0.78rem", color: "#9bb0cc", marginTop: 2 }}>
          {props.description}
        </div>
      </div>
      <button
        id={props.id}
        type="button"
        role="switch"
        aria-checked={props.checked}
        className="switch"
        data-on={props.checked}
        onClick={() => props.onChange(!props.checked)}
      >
        <span className="switch-thumb" />
      </button>
    </div>
  );
}

export function SettingsView({
  settings,
  health,
  sttSupported,
  ttsSupported,
  canInstall,
  isInstalled,
  swReady,
  onUpdate,
  onInstallPwa,
  onTestVoice,
  onRequestNotifications,
  onResetAll,
}: SettingsViewProps) {
  const caps = health?.capabilities;

  return (
    <div className="stack-lg">
      {/* Server Integrations Status (Booleans Only — Zero Secrets!) */}
      <section className="panel stack-md">
        <div className="panel-header" style={{ marginBottom: 0 }}>
          <h1 className="panel-title">
            <Server size={16} color="#38e8ff" />
            Server Integrations &amp; Security
          </h1>
          <span className="chip green">KEYS SEALED</span>
        </div>
        <p className="panel-subtitle">
          API secrets stay strictly in server environment variables (<code>.env.local</code> / Vercel) and are never sent to the browser.
        </p>
        <div className="chip-row">
          <span className={`chip ${caps?.geminiConfigured ? "green" : "amber"}`}>
            Gemini API: {caps?.geminiConfigured ? "ACTIVE" : "FALLBACK"}
          </span>
          <span className={`chip ${caps?.elevenLabsConfigured ? "green" : "amber"}`}>
            ElevenLabs TTS: {caps?.elevenLabsConfigured ? "ACTIVE" : "WEB SPEECH"}
          </span>
          <span className={`chip ${caps?.youtubeApiConfigured ? "green" : "blue"}`}>
            YouTube: {caps?.youtubeApiConfigured ? "DATA API V3" : "PUBLIC LIVE"}
          </span>
          <span className={`chip ${caps?.tavilyConfigured || caps?.serperConfigured ? "green" : "blue"}`}>
            Web Search: {caps?.tavilyConfigured ? "TAVILY" : caps?.serperConfigured ? "SERPER" : "AUTO LIVE"}
          </span>
        </div>
      </section>

      <div className="two-col">
        {/* Identity & Location */}
        <section className="panel stack-md">
          <h2 className="panel-title">Operator Profile</h2>
          <div className="stack-sm">
            <label className="metric-label" htmlFor="setting-username">
              Display Name
            </label>
            <input
              id="setting-username"
              type="text"
              className="field-input"
              value={settings.userName}
              onChange={(e) => onUpdate({ userName: e.target.value })}
            />
          </div>
          <div className="stack-sm">
            <label className="metric-label" htmlFor="setting-city">
              Briefing City
            </label>
            <input
              id="setting-city"
              type="text"
              className="field-input"
              value={settings.city}
              onChange={(e) => onUpdate({ city: e.target.value })}
            />
          </div>
          <div className="two-col" style={{ gap: 8 }}>
            <div className="stack-sm">
              <label className="metric-label" htmlFor="setting-lat">
                Latitude
              </label>
              <input
                id="setting-lat"
                type="number"
                step="0.0001"
                className="field-input"
                value={settings.latitude}
                onChange={(e) => onUpdate({ latitude: Number(e.target.value) })}
              />
            </div>
            <div className="stack-sm">
              <label className="metric-label" htmlFor="setting-lon">
                Longitude
              </label>
              <input
                id="setting-lon"
                type="number"
                step="0.0001"
                className="field-input"
                value={settings.longitude}
                onChange={(e) => onUpdate({ longitude: Number(e.target.value) })}
              />
            </div>
          </div>
        </section>

        {/* Voice & Wake Phrase */}
        <section className="panel stack-sm">
          <div className="panel-header" style={{ marginBottom: 4 }}>
            <h2 className="panel-title">
              <Mic size={15} color="#ff4d6d" />
              Voice &amp; Wake Phrase
            </h2>
            <button
              type="button"
              className="btn-ghost"
              style={{ minHeight: 32, padding: "0 12px", fontSize: "0.74rem" }}
              onClick={onTestVoice}
            >
              <Volume2 size={14} />
              Test Voice
            </button>
          </div>
          <div className="chip-row" style={{ marginBottom: 4 }}>
            <span className={`chip ${sttSupported ? "green" : "amber"}`}>
              STT: {sttSupported ? "READY" : "UNAVAILABLE"}
            </span>
            <span className={`chip ${ttsSupported ? "green" : "amber"}`}>
              TTS: {ttsSupported ? "READY" : "UNAVAILABLE"}
            </span>
          </div>
          <ToggleRow
            id="set-voice-enabled"
            label="Voice Output Enabled"
            description="Allow ULTRON to speak replies and briefings."
            checked={settings.voiceEnabled}
            onChange={(v) => onUpdate({ voiceEnabled: v })}
          />
          <ToggleRow
            id="set-auto-speak"
            label="Auto-Speak Replies"
            description="Automatically vocalize every new assistant message."
            checked={settings.autoSpeakReplies}
            onChange={(v) => onUpdate({ autoSpeakReplies: v })}
          />
          <ToggleRow
            id="set-elevenlabs"
            label="Prefer ElevenLabs Neural TTS"
            description="Uses server ElevenLabs API first, falling back to device speech."
            checked={settings.preferElevenLabs}
            onChange={(v) => onUpdate({ preferElevenLabs: v })}
          />
          <ToggleRow
            id="set-wake-phrase"
            label='Wake Phrase ("Hey Ultron")'
            description="Active only while the tab stays open and browser permits mic."
            checked={settings.wakePhraseEnabled}
            onChange={(v) => onUpdate({ wakePhraseEnabled: v })}
          />
        </section>
      </div>

      {/* Security & Permissions */}
      <section className="panel stack-sm">
        <h2 className="panel-title">
          <Shield size={15} color="#ffb547" />
          Permissions &amp; Approval Gates
        </h2>
        <ToggleRow
          id="set-approval-search"
          label="Ask Before Web &amp; YouTube Searches"
          description="Show an explicit authorization card before querying external services."
          checked={settings.requireApprovalForSearch}
          onChange={(v) => onUpdate({ requireApprovalForSearch: v })}
        />
        <ToggleRow
          id="set-approval-memory"
          label="Ask Before Saving Memories"
          description="Require per-item confirmation for long-term storage."
          checked={settings.requireApprovalForMemory}
          onChange={(v) => onUpdate({ requireApprovalForMemory: v })}
        />
        <ToggleRow
          id="set-approval-planner"
          label="Ask Before Creating Events / Reminders"
          description="Confirm AI-proposed schedule entries before adding them."
          checked={settings.requireApprovalForPlanner}
          onChange={(v) => onUpdate({ requireApprovalForPlanner: v })}
        />
        <ToggleRow
          id="set-hud-motion"
          label="Reduced HUD Motion"
          description="Minimize continuous animations for battery saver or accessibility."
          checked={settings.hudAnimations === "reduced"}
          onChange={(v) => onUpdate({ hudAnimations: v ? "reduced" : "full" })}
        />
      </section>

      {/* PWA Installation & Notifications */}
      <section className="panel stack-md">
        <h2 className="panel-title">
          <Smartphone size={15} color="#38e8ff" />
          Android PWA &amp; Device Controls
        </h2>
        <div className="chip-row">
          <span className={`chip ${swReady ? "green" : "amber"}`}>
            Service Worker: {swReady ? "REGISTERED" : "PENDING"}
          </span>
          <span className={`chip ${isInstalled ? "green" : "blue"}`}>
            Install State: {isInstalled ? "STANDALONE APP" : "BROWSER MODE"}
          </span>
        </div>
        <div className="chip-row">
          {canInstall && (
            <button type="button" className="btn-primary" onClick={onInstallPwa}>
              <Download size={16} />
              Install ULTRON App
            </button>
          )}
          <button type="button" className="btn-ghost" onClick={onRequestNotifications}>
            <Bell size={15} />
            Enable Notifications
          </button>
          <button type="button" className="btn-danger" onClick={onResetAll}>
            <Trash2 size={15} />
            Reset Local Data
          </button>
        </div>
      </section>
    </div>
  );
}
