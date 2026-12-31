"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { Settings } from "lucide-react";
import { useUltronStore } from "@/hooks/useUltronStore";
import { useVoice } from "@/hooks/useVoice";
import { usePwaInstall } from "@/hooks/usePwaInstall";
import { Navigation } from "./Navigation";
import { DashboardView } from "./DashboardView";
import { ChatView } from "./ChatView";
import { SearchView } from "./SearchView";
import { PlannerView } from "./PlannerView";
import { MemoryView } from "./MemoryView";
import { SettingsView } from "./SettingsView";
import type {
  CalendarEvent,
  ChatMessage,
  CoreState,
  DailyBriefing,
  MemoryItem,
  NavTab,
  PendingAction,
  ReminderItem,
} from "@/lib/types";

const VALID_TABS = new Set<NavTab>(["dashboard", "chat", "search", "planner", "memory", "settings"]);

export function UltronApp() {
  const store = useUltronStore();
  const pwa = usePwaInstall();

  const [activeTab, setActiveTab] = useState<NavTab>("dashboard");
  const [isThinking, setIsThinking] = useState(false);
  const [briefingLoading, setBriefingLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const speakRef = useRef<(text: string) => void>(() => undefined);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const param = new URLSearchParams(window.location.search).get("tab") as NavTab | null;
    if (param && VALID_TABS.has(param)) {
      queueMicrotask(() => setActiveTab(param));
    }
  }, []);

  const showToast = useCallback((text: string) => {
    setToast(text);
    setTimeout(() => {
      setToast((curr) => (curr === text ? null : curr));
    }, 3400);
  }, []);

  const sendMessage = useCallback(
    async (rawText: string) => {
      const content = rawText.trim();
      if (!content) return;

      const userMsg: ChatMessage = {
        id: `msg_u_${Date.now().toString(36)}`,
        role: "user",
        content,
        timestamp: new Date().toISOString(),
      };

      const history = [...store.messages, userMsg]
        .slice(-14)
        .map((m) => ({ role: m.role, content: m.content }));

      store.setMessages((prev) => [...prev, userMsg]);
      setActiveTab("chat");
      setIsThinking(true);

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: content,
            history,
            userName: store.settings.userName,
            city: store.settings.city,
            memoryConsent: store.settings.memoryConsent,
            clientMemories: store.settings.memoryConsent ? store.memories : [],
            clientEvents: store.events,
            clientReminders: store.reminders,
          }),
        });
        if (!res.ok) throw new Error(`Server responded ${res.status}`);
        const data = (await res.json()) as {
          reply: string;
          actions?: PendingAction[];
          engine?: "gemini" | "local-ultron-fallback";
          timestamp?: string;
        };

        const aiMsg: ChatMessage = {
          id: `msg_a_${Date.now().toString(36)}`,
          role: "assistant",
          content: data.reply,
          timestamp: data.timestamp || new Date().toISOString(),
          engine: data.engine,
          pendingActions: data.actions || [],
        };
        store.setMessages((prev) => [...prev, aiMsg]);
        if (store.settings.autoSpeakReplies) {
          speakRef.current(data.reply);
        }
      } catch {
        const errMsg: ChatMessage = {
          id: `msg_e_${Date.now().toString(36)}`,
          role: "assistant",
          content:
            "Signal interrupted. Verify network connectivity—your offline shell and local planner remain active.",
          timestamp: new Date().toISOString(),
          engine: "local-ultron-fallback",
        };
        store.setMessages((prev) => [...prev, errMsg]);
      } finally {
        setIsThinking(false);
      }
    },
    [store]
  );

  const voice = useVoice({
    settings: store.settings,
    onTranscript: (text) => {
      sendMessage(text);
    },
    onWakeCommand: (cmd) => {
      showToast(`Wake phrase detected: "${cmd}"`);
      sendMessage(cmd);
    },
  });

  useEffect(() => {
    speakRef.current = voice.speak;
  }, [voice.speak]);

  const handleCorePress = useCallback(() => {
    if (voice.isSpeaking) {
      voice.stopSpeaking();
      return;
    }
    if (voice.isListening) {
      voice.stopListening();
      return;
    }
    voice.startListening();
  }, [voice]);

  const updateActionStatus = useCallback(
    (
      messageId: string,
      actionId: string,
      patch: Partial<PendingAction>,
      msgExtras?: Partial<ChatMessage>
    ) => {
      store.setMessages((prev) =>
        prev.map((m) => {
          if (m.id !== messageId) return m;
          return {
            ...m,
            ...msgExtras,
            pendingActions: (m.pendingActions || []).map((a) =>
              a.id === actionId ? { ...a, ...patch } : a
            ),
          };
        })
      );
    },
    [store]
  );

  const handleApproveAction = useCallback(
    async (messageId: string, action: PendingAction) => {
      try {
        if (action.type === "run_command") {
          await navigator.clipboard?.writeText(action.payload.command || "");
          updateActionStatus(messageId, action.id, {
            status: "executed",
            resultSummary:
              "Copied to clipboard only. ULTRON never executes shell commands automatically.",
          });
          showToast("Command copied for manual execution");
          return;
        }

        if (action.type === "web_search") {
          const res = await fetch("/api/search", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ query: action.payload.query || "", limit: 5 }),
          });
          const data = await res.json();
          updateActionStatus(
            messageId,
            action.id,
            {
              status: "executed",
              resultSummary: `Retrieved ${(data.results || []).length} live result(s) via ${data.provider || "search"}.`,
            },
            { searchResults: data.results || [] }
          );
          return;
        }

        if (action.type === "youtube_search") {
          const res = await fetch("/api/youtube", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ query: action.payload.query || "", limit: 4 }),
          });
          const data = await res.json();
          updateActionStatus(
            messageId,
            action.id,
            {
              status: "executed",
              resultSummary: `Found ${(data.results || []).length} YouTube result(s) via ${data.provider || "youtube"}.`,
            },
            { youtubeResults: data.results || [] }
          );
          return;
        }

        if (action.type === "save_memory") {
          const cat = (action.payload.category || "note") as MemoryItem["category"];
          await store.addMemory(action.payload.content || "", cat);
          updateActionStatus(messageId, action.id, {
            status: "executed",
            resultSummary: "Saved to your consented long-term memory vault.",
          });
          showToast("Memory authorized & stored");
          return;
        }

        if (action.type === "create_reminder") {
          await store.addReminder({
            title: action.payload.title || "Reminder",
            dueAt: action.payload.dueAt || new Date(Date.now() + 3_600_000).toISOString(),
            priority: (action.payload.priority || "normal") as ReminderItem["priority"],
          });
          updateActionStatus(messageId, action.id, {
            status: "executed",
            resultSummary: "Reminder scheduled in Planner.",
          });
          showToast("Reminder added");
          return;
        }

        if (action.type === "create_event") {
          await store.addEvent({
            title: action.payload.title || "Scheduled Event",
            startTime: action.payload.startTime || new Date(Date.now() + 3_600_000).toISOString(),
            endTime: action.payload.endTime,
            location: action.payload.location,
            category: (action.payload.category || "mission") as CalendarEvent["category"],
          });
          updateActionStatus(messageId, action.id, {
            status: "executed",
            resultSummary: "Event committed to your calendar.",
          });
          showToast("Calendar event created");
        }
      } catch {
        updateActionStatus(messageId, action.id, {
          status: "blocked",
          resultSummary: "Action could not complete. Check network connection.",
        });
      }
    },
    [showToast, store, updateActionStatus]
  );

  const handleDenyAction = useCallback(
    (messageId: string, actionId: string) => {
      updateActionStatus(messageId, actionId, {
        status: "denied",
        resultSummary: "Denied by operator. Zero external action taken.",
      });
    },
    [updateActionStatus]
  );

  const handleGenerateBriefing = useCallback(async () => {
    setBriefingLoading(true);
    try {
      const res = await fetch("/api/briefing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userName: store.settings.userName,
          city: store.settings.city,
          latitude: store.settings.latitude,
          longitude: store.settings.longitude,
          events: store.events,
          reminders: store.reminders,
        }),
      });
      if (!res.ok) throw new Error("Briefing failed");
      const data = (await res.json()) as DailyBriefing;
      store.setBriefing(data);
      showToast("Daily briefing synchronized");
      if (store.settings.autoReadBriefing) {
        voice.speak(data.summary);
      }
    } catch {
      showToast("Briefing offline — retry when connected");
    } finally {
      setBriefingLoading(false);
    }
  }, [showToast, store, voice]);

  const handleRequestNotifications = useCallback(async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      showToast("Notifications are not supported in this browser");
      return;
    }
    const perm = await Notification.requestPermission();
    store.updateSettings({ notificationsEnabled: perm === "granted" });
    showToast(
      perm === "granted"
        ? "Notifications enabled for reminders"
        : "Notification permission declined"
    );
  }, [showToast, store]);

  const pendingApprovals = useMemo(
    () =>
      store.messages.reduce(
        (acc, m) =>
          acc + (m.pendingActions?.filter((a) => a.status === "pending").length || 0),
        0
      ),
    [store.messages]
  );

  const coreState: CoreState = useMemo(() => {
    if (voice.isListening) return "listening";
    if (isThinking) return "thinking";
    if (voice.isSpeaking) return "speaking";
    if (pendingApprovals > 0 && activeTab === "dashboard") return "alert";
    return "idle";
  }, [activeTab, isThinking, pendingApprovals, voice.isListening, voice.isSpeaking]);

  const openReminderCount = useMemo(
    () => store.reminders.filter((r) => !r.completed).length,
    [store.reminders]
  );

  return (
    <div
      className={`ultron-shell ${
        store.settings.hudAnimations === "reduced" ? "reduced-motion" : ""
      }`}
    >
      {/* Top HUD Header */}
      <header className="ultron-header">
        <button
          type="button"
          className="brand-lockup"
          onClick={() => setActiveTab("dashboard")}
          aria-label="Return to ULTRON dashboard"
        >
          <Image
            src="/icons/icon-192.png"
            alt="ULTRON Core"
            width={30}
            height={30}
            className="brand-mark"
            priority
          />
          <span className="brand-title">ULTRON</span>
        </button>

        <div className="header-status-group">
          <div className="status-chip">
            <span
              className={`status-dot ${
                !pwa.isOnline
                  ? "amber"
                  : coreState === "thinking" || coreState === "speaking" || coreState === "alert"
                  ? "red"
                  : ""
              }`}
            />
            <span>
              {!pwa.isOnline
                ? "OFFLINE"
                : coreState === "listening"
                ? "LISTENING"
                : coreState === "thinking"
                ? "THINKING"
                : coreState === "speaking"
                ? "SPEAKING"
                : store.settings.wakePhraseEnabled
                ? "WAKE ARMED"
                : "ONLINE"}
            </span>
          </div>

          <button
            id="header-settings-btn"
            type="button"
            className={`header-icon-btn mobile-settings-btn ${
              activeTab === "settings" ? "active" : ""
            }`}
            onClick={() => setActiveTab("settings")}
            aria-label="Open settings and permissions"
          >
            <Settings size={18} />
          </button>
        </div>
      </header>

      <div className="ultron-body">
        <Navigation
          activeTab={activeTab}
          onSelect={setActiveTab}
          pendingCount={openReminderCount}
        />

        <main className="ultron-main">
          {activeTab === "dashboard" && (
            <DashboardView
              coreState={coreState}
              isListening={voice.isListening}
              interimText={voice.interimText}
              userName={store.settings.userName}
              city={store.settings.city}
              health={store.health}
              memoryCount={store.memories.length}
              events={store.events}
              reminders={store.reminders}
              briefing={store.briefing}
              briefingLoading={briefingLoading}
              canInstall={pwa.canInstall}
              isOnline={pwa.isOnline}
              onCorePress={handleCorePress}
              onNavigate={setActiveTab}
              onGenerateBriefing={handleGenerateBriefing}
              onSpeakBriefing={() => {
                if (store.briefing) voice.speak(store.briefing.summary);
              }}
              onQuickPrompt={sendMessage}
              onInstallPwa={pwa.promptInstall}
            />
          )}

          {activeTab === "chat" && (
            <ChatView
              messages={store.messages}
              isThinking={isThinking}
              isListening={voice.isListening}
              isSpeaking={voice.isSpeaking}
              interimText={voice.interimText}
              voiceError={voice.voiceError}
              onSend={sendMessage}
              onToggleListen={handleCorePress}
              onSpeak={voice.speak}
              onStopSpeaking={voice.stopSpeaking}
              onApproveAction={handleApproveAction}
              onDenyAction={handleDenyAction}
              onClearChat={store.clearChat}
            />
          )}

          {activeTab === "search" && (
            <SearchView
              requireApproval={store.settings.requireApprovalForSearch}
              onSearchComplete={showToast}
            />
          )}

          {activeTab === "planner" && (
            <PlannerView
              city={store.settings.city}
              events={store.events}
              reminders={store.reminders}
              briefing={store.briefing}
              briefingLoading={briefingLoading}
              onGenerateBriefing={handleGenerateBriefing}
              onSpeakBriefing={() => {
                if (store.briefing) voice.speak(store.briefing.summary);
              }}
              onAddEvent={(payload) => {
                store.addEvent(payload);
                showToast("Calendar event added");
              }}
              onDeleteEvent={store.deleteEvent}
              onAddReminder={(payload) => {
                store.addReminder(payload);
                showToast("Reminder added");
              }}
              onToggleReminder={store.toggleReminder}
              onDeleteReminder={store.deleteReminder}
            />
          )}

          {activeTab === "memory" && (
            <MemoryView
              memories={store.memories}
              memoryConsent={store.settings.memoryConsent}
              onToggleConsent={(enabled) =>
                store.updateSettings({ memoryConsent: enabled })
              }
              onAddMemory={(content, category) => {
                store.addMemory(content, category);
                showToast("Memory entry saved");
              }}
              onDeleteMemory={store.deleteMemory}
              onClearAll={() => {
                store.clearMemories();
                showToast("Memory vault cleared");
              }}
            />
          )}

          {activeTab === "settings" && (
            <SettingsView
              settings={store.settings}
              health={store.health}
              sttSupported={voice.sttSupported}
              ttsSupported={voice.ttsSupported}
              canInstall={pwa.canInstall}
              isInstalled={pwa.isInstalled}
              swReady={pwa.swReady}
              onUpdate={store.updateSettings}
              onInstallPwa={pwa.promptInstall}
              onTestVoice={() =>
                voice.speak(
                  `ULTRON vocal systems nominal, ${store.settings.userName}. Ready for your directive.`
                )
              }
              onRequestNotifications={handleRequestNotifications}
              onResetAll={() => {
                store.resetAllLocalData();
                showToast("Local data cleared");
              }}
            />
          )}
        </main>
      </div>

      {/* Live Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: "fixed",
            left: "50%",
            bottom: "calc(var(--dock-height) + var(--safe-bottom) + 14px)",
            transform: "translateX(-50%)",
            zIndex: 60,
            padding: "10px 18px",
            borderRadius: 999,
            background: "rgba(10, 17, 30, 0.96)",
            border: "1px solid rgba(56, 200, 255, 0.42)",
            boxShadow: "0 12px 30px rgba(0, 0, 0, 0.55)",
            fontSize: "0.82rem",
            color: "#f2f7ff",
            whiteSpace: "nowrap",
            maxWidth: "90vw",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {toast}
        </div>
      )}
    </div>
  );
}
