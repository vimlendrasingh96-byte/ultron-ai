import "server-only";
import { promises as fs } from "fs";
import path from "path";
import os from "os";
import type { CalendarEvent, MemoryItem, ReminderItem } from "./types";

interface UltronDataFile {
  memories: MemoryItem[];
  events: CalendarEvent[];
  reminders: ReminderItem[];
}

const DATA_FILE = path.join(os.tmpdir(), "ultron-assistant-store.json");

function createSeedData(): UltronDataFile {
  const now = new Date();
  const inTwoHours = new Date(now.getTime() + 2 * 60 * 60 * 1000);
  const inThreeHours = new Date(now.getTime() + 3 * 60 * 60 * 1000);
  const tomorrowMorning = new Date(now);
  tomorrowMorning.setDate(tomorrowMorning.getDate() + 1);
  tomorrowMorning.setHours(9, 30, 0, 0);
  const tomorrowMorningEnd = new Date(tomorrowMorning.getTime() + 60 * 60 * 1000);
  const inFourHours = new Date(now.getTime() + 4 * 60 * 60 * 1000);

  return {
    memories: [
      {
        id: "mem_seed_1",
        content: "Prefers concise, high-signal responses designed for mobile Android screens.",
        category: "preference",
        createdAt: now.toISOString(),
        consented: true,
      },
      {
        id: "mem_seed_2",
        content: "Explicit user approval is required before any external search, memory change, or system command.",
        category: "fact",
        createdAt: now.toISOString(),
        consented: true,
      },
    ],
    events: [
      {
        id: "evt_seed_1",
        title: "Strategic Systems Review",
        startTime: inTwoHours.toISOString(),
        endTime: inThreeHours.toISOString(),
        location: "Command Console",
        notes: "Review architecture, API telemetry, and deployment checklist.",
        category: "focus",
      },
      {
        id: "evt_seed_2",
        title: "Morning Tactical Briefing",
        startTime: tomorrowMorning.toISOString(),
        endTime: tomorrowMorningEnd.toISOString(),
        location: "Mobile Link",
        notes: "Weather, priority headlines, and schedule synthesis.",
        category: "mission",
      },
    ],
    reminders: [
      {
        id: "rem_seed_1",
        title: "Configure Gemini & ElevenLabs keys in Vercel env",
        dueAt: inFourHours.toISOString(),
        priority: "high",
        completed: false,
        createdAt: now.toISOString(),
      },
      {
        id: "rem_seed_2",
        title: "Install ULTRON PWA to Android home screen",
        dueAt: tomorrowMorning.toISOString(),
        priority: "normal",
        completed: false,
        createdAt: now.toISOString(),
      },
    ],
  };
}

let memoryFallback: UltronDataFile | null = null;

export async function readStore(): Promise<UltronDataFile> {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf-8");
    const parsed = JSON.parse(raw) as Partial<UltronDataFile>;
    const normalized: UltronDataFile = {
      memories: Array.isArray(parsed.memories) ? parsed.memories : [],
      events: Array.isArray(parsed.events) ? parsed.events : [],
      reminders: Array.isArray(parsed.reminders) ? parsed.reminders : [],
    };
    memoryFallback = normalized;
    return normalized;
  } catch {
    if (memoryFallback) return memoryFallback;
    const seeded = createSeedData();
    await writeStore(seeded);
    return seeded;
  }
}

export async function writeStore(data: UltronDataFile): Promise<void> {
  memoryFallback = data;
  try {
    await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2), "utf-8");
  } catch {
    // Serverless environments with read-only FS still retain in-memory copy per warm instance
    // while the PWA mirrors everything in client localStorage.
  }
}
