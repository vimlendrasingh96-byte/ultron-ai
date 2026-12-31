"use client";

import { useCallback, useEffect, useState } from "react";
import {
  DEFAULT_SETTINGS,
  type CalendarEvent,
  type ChatMessage,
  type DailyBriefing,
  type HealthStatus,
  type MemoryItem,
  type ReminderItem,
  type UltronSettings,
} from "@/lib/types";

const KEYS = {
  settings: "ultron_settings_v1",
  messages: "ultron_messages_v1",
  memories: "ultron_memories_v1",
  events: "ultron_events_v1",
  reminders: "ultron_reminders_v1",
  briefing: "ultron_briefing_v1",
};

function readLocal<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocal<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage quota full or unavailable
  }
}

const WELCOME_MESSAGE: ChatMessage = {
  id: "msg_welcome",
  role: "assistant",
  content:
    "ULTRON online. Calm, sharp, and entirely at your command. Every key remains sealed on the server, and nothing external runs without your explicit authorization. Speak or enter your first directive.",
  timestamp: new Date().toISOString(),
  engine: "local-ultron-fallback",
};

export function useUltronStore() {
  const [hydrated, setHydrated] = useState(false);
  const [settings, setSettings] = useState<UltronSettings>(DEFAULT_SETTINGS);
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [briefing, setBriefing] = useState<DailyBriefing | null>(null);
  const [health, setHealth] = useState<HealthStatus | null>(null);

  useEffect(() => {
    queueMicrotask(() => {
      const savedSettings = readLocal<Partial<UltronSettings>>(KEYS.settings, {});
      setSettings({ ...DEFAULT_SETTINGS, ...savedSettings });
      const savedMessages = readLocal<ChatMessage[]>(KEYS.messages, []);
      if (savedMessages.length > 0) setMessages(savedMessages);
      setMemories(readLocal<MemoryItem[]>(KEYS.memories, []));
      setEvents(readLocal<CalendarEvent[]>(KEYS.events, []));
      setReminders(readLocal<ReminderItem[]>(KEYS.reminders, []));
      setBriefing(readLocal<DailyBriefing | null>(KEYS.briefing, null));
      setHydrated(true);
    });

    // Hydrate safe server status and persisted server data
    fetch("/api/health")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: HealthStatus | null) => {
        if (data) setHealth(data);
      })
      .catch(() => null);

    Promise.all([
      fetch("/api/memory").then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch("/api/calendar").then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch("/api/reminders").then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]).then(([memRes, calRes, remRes]) => {
      if (memRes?.memories && readLocal<MemoryItem[]>(KEYS.memories, []).length === 0) {
        setMemories(memRes.memories);
      }
      if (calRes?.events && readLocal<CalendarEvent[]>(KEYS.events, []).length === 0) {
        setEvents(calRes.events);
      }
      if (remRes?.reminders && readLocal<ReminderItem[]>(KEYS.reminders, []).length === 0) {
        setReminders(remRes.reminders);
      }
    });
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    writeLocal(KEYS.settings, settings);
  }, [hydrated, settings]);

  useEffect(() => {
    if (!hydrated) return;
    writeLocal(KEYS.messages, messages.slice(-60));
  }, [hydrated, messages]);

  useEffect(() => {
    if (!hydrated) return;
    writeLocal(KEYS.memories, memories);
  }, [hydrated, memories]);

  useEffect(() => {
    if (!hydrated) return;
    writeLocal(KEYS.events, events);
  }, [hydrated, events]);

  useEffect(() => {
    if (!hydrated) return;
    writeLocal(KEYS.reminders, reminders);
  }, [hydrated, reminders]);

  useEffect(() => {
    if (!hydrated || !briefing) return;
    writeLocal(KEYS.briefing, briefing);
  }, [hydrated, briefing]);

  const updateSettings = useCallback((patch: Partial<UltronSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const addMemory = useCallback(
    async (content: string, category: MemoryItem["category"] = "note") => {
      const localItem: MemoryItem = {
        id: `mem_${Date.now().toString(36)}`,
        content: content.trim(),
        category,
        createdAt: new Date().toISOString(),
        consented: true,
      };
      try {
        const res = await fetch("/api/memory", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: localItem.content, category, consented: true }),
        });
        if (res.ok) {
          const data = (await res.json()) as { memory?: MemoryItem };
          const saved = data.memory || localItem;
          setMemories((prev) => [saved, ...prev]);
          return saved;
        }
      } catch {
        // Offline fallback keeps client vault functional
      }
      setMemories((prev) => [localItem, ...prev]);
      return localItem;
    },
    []
  );

  const deleteMemory = useCallback(async (id: string) => {
    setMemories((prev) => prev.filter((m) => m.id !== id));
    fetch(`/api/memory?id=${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => null);
  }, []);

  const clearMemories = useCallback(async () => {
    setMemories([]);
    fetch("/api/memory?all=true", { method: "DELETE" }).catch(() => null);
  }, []);

  const addEvent = useCallback(
    async (payload: {
      title: string;
      startTime: string;
      endTime?: string;
      location?: string;
      notes?: string;
      category?: CalendarEvent["category"];
    }) => {
      const start = new Date(payload.startTime);
      const end = payload.endTime
        ? new Date(payload.endTime)
        : new Date(start.getTime() + 3_600_000);
      const localEvt: CalendarEvent = {
        id: `evt_${Date.now().toString(36)}`,
        title: payload.title.trim(),
        startTime: start.toISOString(),
        endTime: end.toISOString(),
        location: payload.location,
        notes: payload.notes,
        category: payload.category ?? "mission",
      };
      try {
        const res = await fetch("/api/calendar", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(localEvt),
        });
        if (res.ok) {
          const data = (await res.json()) as { event?: CalendarEvent };
          const saved = data.event || localEvt;
          setEvents((prev) =>
            [...prev, saved].sort(
              (a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
            )
          );
          return saved;
        }
      } catch {
        // Offline fallback
      }
      setEvents((prev) =>
        [...prev, localEvt].sort(
          (a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
        )
      );
      return localEvt;
    },
    []
  );

  const deleteEvent = useCallback(async (id: string) => {
    setEvents((prev) => prev.filter((e) => e.id !== id));
    fetch(`/api/calendar?id=${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => null);
  }, []);

  const addReminder = useCallback(
    async (payload: {
      title: string;
      dueAt: string;
      priority?: ReminderItem["priority"];
    }) => {
      const localRem: ReminderItem = {
        id: `rem_${Date.now().toString(36)}`,
        title: payload.title.trim(),
        dueAt: new Date(payload.dueAt).toISOString(),
        priority: payload.priority ?? "normal",
        completed: false,
        createdAt: new Date().toISOString(),
      };
      try {
        const res = await fetch("/api/reminders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: localRem.title,
            dueAt: localRem.dueAt,
            priority: localRem.priority,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as { reminder?: ReminderItem };
          const saved = data.reminder || localRem;
          setReminders((prev) => [saved, ...prev]);
          return saved;
        }
      } catch {
        // Offline fallback
      }
      setReminders((prev) => [localRem, ...prev]);
      return localRem;
    },
    []
  );

  const toggleReminder = useCallback(async (id: string, completed: boolean) => {
    setReminders((prev) =>
      prev.map((r) => (r.id === id ? { ...r, completed } : r))
    );
    fetch("/api/reminders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, completed }),
    }).catch(() => null);
  }, []);

  const deleteReminder = useCallback(async (id: string) => {
    setReminders((prev) => prev.filter((r) => r.id !== id));
    fetch(`/api/reminders?id=${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => null);
  }, []);

  const clearChat = useCallback(() => {
    setMessages([{ ...WELCOME_MESSAGE, timestamp: new Date().toISOString() }]);
  }, []);

  const resetAllLocalData = useCallback(() => {
    Object.values(KEYS).forEach((k) => {
      try {
        window.localStorage.removeItem(k);
      } catch {
        // Ignore
      }
    });
    setSettings(DEFAULT_SETTINGS);
    setMessages([{ ...WELCOME_MESSAGE, timestamp: new Date().toISOString() }]);
    setMemories([]);
    setEvents([]);
    setReminders([]);
    setBriefing(null);
  }, []);

  return {
    hydrated,
    settings,
    messages,
    memories,
    events,
    reminders,
    briefing,
    health,
    setMessages,
    setBriefing,
    updateSettings,
    addMemory,
    deleteMemory,
    clearMemories,
    addEvent,
    deleteEvent,
    addReminder,
    toggleReminder,
    deleteReminder,
    clearChat,
    resetAllLocalData,
  };
}
