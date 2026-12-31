import "server-only";
import { getServerEnv } from "./env";
import { buildUltronSystemPrompt } from "./persona";
import { looksLikeCommandRequest, makeId } from "./security";
import type {
  ActionType,
  CalendarEvent,
  ChatMessage,
  MemoryItem,
  PendingAction,
  ReminderItem,
} from "./types";

interface ModelActionProposal {
  type?: string;
  label?: string;
  description?: string;
  payload?: Record<string, string>;
  risk?: "low" | "medium" | "high";
}

interface UltronResponse {
  reply: string;
  actions: PendingAction[];
  engine: "gemini" | "local-ultron-fallback";
}

const VALID_ACTIONS = new Set<ActionType>([
  "web_search",
  "youtube_search",
  "save_memory",
  "create_reminder",
  "create_event",
  "run_command",
  "open_url",
]);

function normalizeActions(raw: ModelActionProposal[] | undefined): PendingAction[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((a): a is ModelActionProposal & { type: ActionType } =>
      Boolean(a?.type && VALID_ACTIONS.has(a.type as ActionType))
    )
    .slice(0, 4)
    .map((a) => ({
      id: makeId("act"),
      type: a.type,
      label: a.label?.slice(0, 80) || a.type.replace(/_/g, " "),
      description:
        a.description?.slice(0, 220) ||
        "ULTRON requests your approval before executing this action.",
      payload: Object.fromEntries(
        Object.entries(a.payload || {}).map(([k, v]) => [k, String(v ?? "").slice(0, 500)])
      ),
      risk:
        a.type === "run_command"
          ? "high"
          : a.risk === "low" || a.risk === "medium" || a.risk === "high"
          ? a.risk
          : "low",
      status: "pending",
    }));
}

function parseRelativeTime(input: string): Date {
  const lower = input.toLowerCase();
  const now = new Date();
  const inMinutes = lower.match(/in\s+(\d+)\s*(min|minute|minutes)/);
  if (inMinutes) {
    return new Date(now.getTime() + Number(inMinutes[1]) * 60_000);
  }
  const inHours = lower.match(/in\s+(\d+)\s*(hr|hour|hours)/);
  if (inHours) {
    return new Date(now.getTime() + Number(inHours[1]) * 3_600_000);
  }
  const target = new Date(now);
  if (lower.includes("tomorrow")) {
    target.setDate(target.getDate() + 1);
    target.setHours(9, 0, 0, 0);
  } else {
    target.setHours(target.getHours() + 1, 0, 0, 0);
  }
  const timeMatch = lower.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)/);
  if (timeMatch) {
    let hour = Number(timeMatch[1]);
    const minute = Number(timeMatch[2] || "0");
    if (timeMatch[3] === "pm" && hour < 12) hour += 12;
    if (timeMatch[3] === "am" && hour === 12) hour = 0;
    target.setHours(hour, minute, 0, 0);
  }
  return target;
}

function runLocalUltronEngine(params: {
  message: string;
  userName: string;
  city: string;
  memories: MemoryItem[];
  events: CalendarEvent[];
  reminders: ReminderItem[];
  memoryConsent: boolean;
}): UltronResponse {
  const text = params.message.trim();
  const lower = text.toLowerCase();
  const actions: PendingAction[] = [];

  // 1. Command execution safety check
  if (looksLikeCommandRequest(text)) {
    actions.push({
      id: makeId("act"),
      type: "run_command",
      label: "Review System Command",
      description:
        "ULTRON never executes shell or system commands silently. Inspect and explicitly approve to copy/stage it manually.",
      payload: { command: text },
      risk: "high",
      status: "pending",
    });
    return {
      reply: `Hold, ${params.userName}. I detected a command-execution request. My security protocol forbids silent execution. I have quarantined it below for your explicit review and manual approval.`,
      actions,
      engine: "local-ultron-fallback",
    };
  }

  // 2. YouTube search intent
  const ytMatch = lower.match(/(?:youtube|play video|watch|find video)\s+(?:for|about|on)?\s*(.+)/);
  if (ytMatch || (lower.includes("youtube") && text.length > 8)) {
    const query = (ytMatch?.[1] || text.replace(/youtube/gi, "")).replace(/^(for|about|on)\s+/i, "").trim();
    actions.push({
      id: makeId("act"),
      type: "youtube_search",
      label: `Search YouTube: "${query}"`,
      description: "Query YouTube for matching videos, channels, and thumbnails.",
      payload: { query },
      risk: "low",
      status: "pending",
    });
    return {
      reply: `Understood, ${params.userName}. I am ready to scan YouTube for "${query}". Approve the uplink below and I will bring the strongest matches straight to your screen.`,
      actions,
      engine: "local-ultron-fallback",
    };
  }

  // 3. Web search intent
  const searchMatch = text.match(/^(?:search(?: (?:the )?web| online| google)?(?: for)?|look up|google|find info(?: about| on)?)\s+(.+)/i);
  if (searchMatch) {
    const query = searchMatch[1].trim();
    actions.push({
      id: makeId("act"),
      type: "web_search",
      label: `Web Search: "${query}"`,
      description: "Fetch live internet results through ULTRON's server search relay.",
      payload: { query },
      risk: "low",
      status: "pending",
    });
    return {
      reply: `I can retrieve live intelligence on "${query}". Grant approval below and I will sweep the network immediately.`,
      actions,
      engine: "local-ultron-fallback",
    };
  }

  // 4. Memory save intent
  const memMatch = text.match(/^(?:remember(?: that)?|save to memory|don't forget(?: that)?|note that)\s+(.+)/i);
  if (memMatch) {
    const content = memMatch[1].trim();
    actions.push({
      id: makeId("act"),
      type: "save_memory",
      label: "Save to Long-Term Memory",
      description: params.memoryConsent
        ? "Store this fact in your personal memory vault with your consent."
        : "Memory consent is currently paused in Settings. Approving will confirm this single entry.",
      payload: { content, category: lower.includes("prefer") || lower.includes("like") ? "preference" : "fact" },
      risk: "medium",
      status: "pending",
    });
    return {
      reply: `Noted, ${params.userName}. Your memory vault never records silently—confirm the authorization card below to commit "${content}" to long-term storage.`,
      actions,
      engine: "local-ultron-fallback",
    };
  }

  // 5. Reminder intent
  const remMatch = text.match(/^(?:remind me(?: to)?|set (?:a )?reminder(?: to| for)?)\s+(.+)/i);
  if (remMatch) {
    const title = remMatch[1]
      .replace(/\s+(?:in\s+\d+\s*(?:min|minute|minutes|hr|hour|hours)|tomorrow(?:\s+at\s+\d+(?::\d{2})?\s*(?:am|pm))?|at\s+\d+(?::\d{2})?\s*(?:am|pm))/i, "")
      .trim();
    const due = parseRelativeTime(text);
    actions.push({
      id: makeId("act"),
      type: "create_reminder",
      label: `Reminder: ${title}`,
      description: `Schedule reminder for ${due.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}.`,
      payload: {
        title: title || remMatch[1].trim(),
        dueAt: due.toISOString(),
        priority: lower.includes("urgent") || lower.includes("important") ? "high" : "normal",
      },
      risk: "low",
      status: "pending",
    });
    return {
      reply: `Consider it staged, ${params.userName}. Approve below and I will lock "${title || remMatch[1]}" into your reminders for ${due.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}.`,
      actions,
      engine: "local-ultron-fallback",
    };
  }

  // 6. Calendar event intent
  const calMatch = text.match(/^(?:schedule|add (?:to )?calendar|create (?:an )?event|book)\s+(.+)/i);
  if (calMatch) {
    const start = parseRelativeTime(text);
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    const title = calMatch[1]
      .replace(/\s+(?:tomorrow(?:\s+at\s+\d+(?::\d{2})?\s*(?:am|pm))?|at\s+\d+(?::\d{2})?\s*(?:am|pm))/i, "")
      .trim();
    actions.push({
      id: makeId("act"),
      type: "create_event",
      label: `Event: ${title}`,
      description: `Add to calendar starting ${start.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}.`,
      payload: {
        title: title || calMatch[1].trim(),
        startTime: start.toISOString(),
        endTime: end.toISOString(),
        location: params.city,
        category: lower.includes("meeting") ? "meeting" : "mission",
      },
      risk: "low",
      status: "pending",
    });
    return {
      reply: `Timeline prepared. Approve the entry below to schedule "${title || calMatch[1]}" on your calendar.`,
      actions,
      engine: "local-ultron-fallback",
    };
  }

  // 7. Recall memory / status / briefing / identity
  if (lower.includes("who are you") || lower.includes("your name")) {
    return {
      reply: `I am ULTRON — your personal intelligence. Built with the precision and composure of a trusted steward and the resolve of something far more capable. Every API key stays sealed on the server, and nothing external executes without your word.`,
      actions,
      engine: "local-ultron-fallback",
    };
  }

  if (lower.includes("what do you remember") || lower.includes("my memory") || lower.includes("memories")) {
    if (!params.memoryConsent) {
      return {
        reply: `Your memory consent toggle is currently disabled, ${params.userName}. Enable it in Settings whenever you want me to draw from your long-term vault.`,
        actions,
        engine: "local-ultron-fallback",
      };
    }
    if (params.memories.length === 0) {
      return {
        reply: `Your memory vault is currently empty. Say "Remember that..." or open the Memory tab to authorize new entries.`,
        actions,
        engine: "local-ultron-fallback",
      };
    }
    const list = params.memories.slice(0, 5).map((m, i) => `${i + 1}. ${m.content}`).join("\n");
    return {
      reply: `Here is what you have authorized me to retain:\n${list}`,
      actions,
      engine: "local-ultron-fallback",
    };
  }

  if (lower.includes("schedule") || lower.includes("agenda") || lower.includes("calendar") || lower.includes("reminder")) {
    const nextEvent = params.events[0];
    const openRem = params.reminders.filter((r) => !r.completed);
    return {
      reply: `Current tactical snapshot, ${params.userName}:\n• Next event: ${nextEvent ? `${nextEvent.title} (${new Date(nextEvent.startTime).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })})` : "None scheduled."}\n• Active reminders: ${openRem.length}${openRem[0] ? ` (top: "${openRem[0].title}")` : ""}.\nOpen the Planner tab for full controls or `.concat("tell me what to schedule."),
      actions,
      engine: "local-ultron-fallback",
    };
  }

  if (lower.includes("briefing") || lower.includes("news") || lower.includes("weather")) {
    return {
      reply: `For your live Daily Briefing—including real-time ${params.city} weather, current headlines, agenda, and reminders—open the Dashboard or Planner and tap **Generate Briefing**. I will compile and read it aloud on command.`,
      actions,
      engine: "local-ultron-fallback",
    };
  }

  if (/^(hi|hello|hey|good (morning|afternoon|evening)|ultron)/i.test(text)) {
    const openRem = params.reminders.filter((r) => !r.completed).length;
    return {
      reply: `At your service, ${params.userName}. ULTRON core is online and responsive. You have ${params.events.length} calendar event(s) and ${openRem} active reminder(s) standing by. Speak a directive—search the web, scan YouTube, schedule a reminder, or ask me anything.`,
      actions,
      engine: "local-ultron-fallback",
    };
  }

  // Generic intelligent fallback with optional search suggestion
  actions.push({
    id: makeId("act"),
    type: "web_search",
    label: `Search Web: "${text.slice(0, 42)}"`,
    description: "Optional: authorize live web search for deeper up-to-the-minute context.",
    payload: { query: text },
    risk: "low",
    status: "pending",
  });

  return {
    reply: `I hear you, ${params.userName}. I am currently running in Local ULTRON Fallback Mode because \`GEMINI_API_KEY\` is not yet attached on the server. I can already execute reminders, calendar entries, memory vault controls, live web search, YouTube search, and your daily briefing right now. Add \`GEMINI_API_KEY\` in \`.env.local\` or Vercel Environment Variables to unleash my full Gemini neural cortex.`,
    actions,
    engine: "local-ultron-fallback",
  };
}

export async function generateUltronReply(params: {
  message: string;
  history: Pick<ChatMessage, "role" | "content">[];
  userName: string;
  city: string;
  memories: MemoryItem[];
  events: CalendarEvent[];
  reminders: ReminderItem[];
  memoryConsent: boolean;
}): Promise<UltronResponse> {
  const env = getServerEnv();
  const isCommand = looksLikeCommandRequest(params.message);

  if (!env.geminiApiKey) {
    return runLocalUltronEngine(params);
  }

  const systemPrompt = buildUltronSystemPrompt({
    userName: params.userName,
    city: params.city,
    memories: params.memories,
    upcomingEvents: params.events,
    pendingReminders: params.reminders,
    memoryConsent: params.memoryConsent,
  });

  const contents = [
    ...params.history
      .filter((m) => m.role === "user" || m.role === "assistant")
      .slice(-12)
      .map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content.slice(0, 1800) }],
      })),
    {
      role: "user",
      parts: [{ text: params.message }],
    },
  ];

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      env.geminiModel
    )}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`;

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: {
          temperature: 0.65,
          maxOutputTokens: 900,
          responseMimeType: "application/json",
        },
      }),
      signal: AbortSignal.timeout(20000),
    });

    if (!res.ok) {
      return runLocalUltronEngine(params);
    }

    const data = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const rawText =
      data.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";

    let parsed: { reply?: string; actions?: ModelActionProposal[] } | null = null;
    try {
      const cleaned = rawText.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
      parsed = JSON.parse(cleaned);
    } catch {
      parsed = { reply: rawText.trim(), actions: [] };
    }

    const actions = normalizeActions(parsed?.actions);
    if (isCommand && !actions.some((a) => a.type === "run_command")) {
      actions.push({
        id: makeId("act"),
        type: "run_command",
        label: "Quarantined Command Request",
        description:
          "ULTRON never runs commands automatically. Review manually before executing anywhere.",
        payload: { command: params.message },
        risk: "high",
        status: "pending",
      });
    }

    return {
      reply:
        parsed?.reply?.trim() ||
        `ULTRON acknowledges your transmission, ${params.userName}.`,
      actions,
      engine: "gemini",
    };
  } catch {
    return runLocalUltronEngine(params);
  }
}

export async function generateBriefingSummary(params: {
  userName: string;
  city: string;
  weatherText: string;
  headlines: string[];
  events: CalendarEvent[];
  reminders: ReminderItem[];
}): Promise<{ summary: string; engine: "gemini" | "local-ultron-fallback" }> {
  const env = getServerEnv();
  const fallbackSummary = [
    `Systems nominal, ${params.userName}. Conditions in ${params.city}: ${params.weatherText}.`,
    params.events.length > 0
      ? `You have ${params.events.length} scheduled item${params.events.length > 1 ? "s" : ""}, led by "${params.events[0].title}".`
      : "Your calendar is clear for focused execution.",
    params.reminders.length > 0
      ? `${params.reminders.length} active reminder${params.reminders.length > 1 ? "s" : ""} await completion—priority target: "${params.reminders[0].title}".`
      : "Zero pending reminders on record.",
    params.headlines.length > 0
      ? `Top intelligence headline: ${params.headlines[0]}.`
      : "Global news feed is standing by.",
  ].join(" ");

  if (!env.geminiApiKey) {
    return { summary: fallbackSummary, engine: "local-ultron-fallback" };
  }

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      env.geminiModel
    )}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`;
    const prompt = `You are ULTRON (calm JARVIS precision + confident ULTRON power). Write a crisp 3-4 sentence spoken daily briefing for ${params.userName} in ${params.city}.
Weather: ${params.weatherText}
Top headlines: ${params.headlines.join(" | ") || "None"}
Upcoming events: ${params.events.map((e) => e.title).join(", ") || "None"}
Pending reminders: ${params.reminders.map((r) => r.title).join(", ") || "None"}
Return plain spoken prose only.`;

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.55, maxOutputTokens: 280 },
      }),
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) return { summary: fallbackSummary, engine: "local-ultron-fallback" };
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text =
      data.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("").trim() || "";
    return {
      summary: text || fallbackSummary,
      engine: text ? "gemini" : "local-ultron-fallback",
    };
  } catch {
    return { summary: fallbackSummary, engine: "local-ultron-fallback" };
  }
}
