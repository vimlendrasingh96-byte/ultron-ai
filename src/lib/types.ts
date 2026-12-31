export type CoreState = "idle" | "listening" | "thinking" | "speaking" | "alert";

export type NavTab = "dashboard" | "chat" | "search" | "planner" | "memory" | "settings";

export type ActionType =
  | "web_search"
  | "youtube_search"
  | "save_memory"
  | "create_reminder"
  | "create_event"
  | "run_command"
  | "open_url";

export type ActionStatus = "pending" | "approved" | "denied" | "executed" | "blocked";

export interface PendingAction {
  id: string;
  type: ActionType;
  label: string;
  description: string;
  payload: Record<string, string>;
  risk: "low" | "medium" | "high";
  status: ActionStatus;
  resultSummary?: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: string;
  engine?: "gemini" | "local-ultron-fallback";
  pendingActions?: PendingAction[];
  searchResults?: SearchResult[];
  youtubeResults?: YouTubeResult[];
  memorySaved?: MemoryItem;
}

export interface MemoryItem {
  id: string;
  content: string;
  category: "preference" | "fact" | "goal" | "routine" | "contact" | "note";
  createdAt: string;
  consented: boolean;
}

export interface CalendarEvent {
  id: string;
  title: string;
  startTime: string; // ISO datetime
  endTime: string;   // ISO datetime
  location?: string;
  notes?: string;
  category: "focus" | "meeting" | "personal" | "mission";
}

export interface ReminderItem {
  id: string;
  title: string;
  dueAt: string; // ISO datetime
  priority: "low" | "normal" | "high";
  completed: boolean;
  createdAt: string;
}

export interface SearchResult {
  title: string;
  url: string;
  snippet: string;
  source: string;
}

export interface YouTubeResult {
  id: string;
  title: string;
  channel: string;
  duration: string;
  views: string;
  thumbnail: string;
  url: string;
}

export interface DailyBriefing {
  generatedAt: string;
  greeting: string;
  location: string;
  weather: {
    tempC: number;
    condition: string;
    humidity: number;
    windKmh: number;
  } | null;
  headlines: SearchResult[];
  summary: string;
  upcomingEvents: CalendarEvent[];
  pendingReminders: ReminderItem[];
  engine: "gemini" | "local-ultron-fallback";
}

export interface HealthStatus {
  status: "online";
  assistant: "ULTRON";
  timestamp: string;
  capabilities: {
    geminiConfigured: boolean;
    geminiModel: string;
    elevenLabsConfigured: boolean;
    tavilyConfigured: boolean;
    serperConfigured: boolean;
    youtubeApiConfigured: boolean;
    defaultCity: string;
  };
}

export interface UltronSettings {
  userName: string;
  city: string;
  latitude: number;
  longitude: number;
  voiceEnabled: boolean;
  autoSpeakReplies: boolean;
  preferElevenLabs: boolean;
  speechRate: number;
  speechPitch: number;
  wakePhraseEnabled: boolean;
  wakePhrase: string;
  memoryConsent: boolean;
  requireApprovalForSearch: boolean;
  requireApprovalForMemory: boolean;
  requireApprovalForPlanner: boolean;
  autoReadBriefing: boolean;
  hudAnimations: "full" | "reduced";
  notificationsEnabled: boolean;
}

export const DEFAULT_SETTINGS: UltronSettings = {
  userName: "Operator",
  city: "Bengaluru",
  latitude: 12.9716,
  longitude: 77.5946,
  voiceEnabled: true,
  autoSpeakReplies: false,
  preferElevenLabs: true,
  speechRate: 0.96,
  speechPitch: 0.85,
  wakePhraseEnabled: false,
  wakePhrase: "hey ultron",
  memoryConsent: true,
  requireApprovalForSearch: true,
  requireApprovalForMemory: true,
  requireApprovalForPlanner: true,
  autoReadBriefing: false,
  hudAnimations: "full",
  notificationsEnabled: false,
};
