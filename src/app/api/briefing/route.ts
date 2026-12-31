import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerEnv } from "@/lib/env";
import { generateBriefingSummary } from "@/lib/gemini";
import { performWebSearch } from "@/lib/search";
import { readStore } from "@/lib/store";
import { sanitizeText } from "@/lib/security";
import type { DailyBriefing } from "@/lib/types";

const briefingSchema = z.object({
  userName: z.string().max(60).optional(),
  city: z.string().max(80).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  events: z
    .array(
      z.object({
        id: z.string(),
        title: z.string(),
        startTime: z.string(),
        endTime: z.string(),
        location: z.string().optional(),
        notes: z.string().optional(),
        category: z.enum(["focus", "meeting", "personal", "mission"]),
      })
    )
    .optional(),
  reminders: z
    .array(
      z.object({
        id: z.string(),
        title: z.string(),
        dueAt: z.string(),
        priority: z.enum(["low", "normal", "high"]),
        completed: z.boolean(),
        createdAt: z.string(),
      })
    )
    .optional(),
});

const WEATHER_LABELS: Record<number, string> = {
  0: "Clear Sky",
  1: "Mostly Clear",
  2: "Partly Cloudy",
  3: "Overcast",
  45: "Foggy",
  48: "Rime Fog",
  51: "Light Drizzle",
  53: "Moderate Drizzle",
  61: "Light Rain",
  63: "Rain",
  65: "Heavy Rain",
  71: "Light Snow",
  80: "Rain Showers",
  95: "Thunderstorm",
};

async function fetchWeather(lat: number, lon: number) {
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m`;
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      current?: {
        temperature_2m?: number;
        relative_humidity_2m?: number;
        weather_code?: number;
        wind_speed_10m?: number;
      };
    };
    const c = data.current;
    if (!c || typeof c.temperature_2m !== "number") return null;
    return {
      tempC: Math.round(c.temperature_2m),
      condition: WEATHER_LABELS[c.weather_code ?? 0] || "Stable Conditions",
      humidity: Math.round(c.relative_humidity_2m ?? 0),
      windKmh: Math.round(c.wind_speed_10m ?? 0),
    };
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  let raw: unknown = {};
  try {
    raw = await request.json();
  } catch {
    raw = {};
  }

  const parsed = briefingSchema.safeParse(raw);
  const env = getServerEnv();
  const store = await readStore();

  const userName = sanitizeText(parsed.data?.userName || "Operator", 60) || "Operator";
  const city = sanitizeText(parsed.data?.city || env.defaultCity, 80) || env.defaultCity;
  const lat = parsed.data?.latitude ?? env.defaultLatitude;
  const lon = parsed.data?.longitude ?? env.defaultLongitude;
  const events = parsed.data?.events ?? store.events;
  const reminders = (parsed.data?.reminders ?? store.reminders).filter((r) => !r.completed);

  const [weather, searchRes] = await Promise.all([
    fetchWeather(lat, lon),
    performWebSearch("top technology and AI news today", 4),
  ]);

  const hour = new Date().getHours();
  const greeting =
    hour < 12
      ? `Good morning, ${userName}.`
      : hour < 17
      ? `Good afternoon, ${userName}.`
      : `Good evening, ${userName}.`;

  const weatherText = weather
    ? `${weather.tempC}°C, ${weather.condition}, humidity ${weather.humidity}%`
    : "telemetry temporarily unavailable";

  const { summary, engine } = await generateBriefingSummary({
    userName,
    city,
    weatherText,
    headlines: searchRes.results.map((r) => r.title),
    events: events.slice(0, 5),
    reminders: reminders.slice(0, 5),
  });

  const payload: DailyBriefing = {
    generatedAt: new Date().toISOString(),
    greeting,
    location: city,
    weather,
    headlines: searchRes.results,
    summary,
    upcomingEvents: events.slice(0, 5),
    pendingReminders: reminders.slice(0, 5),
    engine,
  };

  return NextResponse.json(payload, {
    headers: { "Cache-Control": "no-store" },
  });
}
