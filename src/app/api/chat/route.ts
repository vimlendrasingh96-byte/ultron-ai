import { NextResponse } from "next/server";
import { z } from "zod";
import { generateUltronReply } from "@/lib/gemini";
import { checkRateLimit, getClientKey, sanitizeText } from "@/lib/security";
import { readStore } from "@/lib/store";
import { getServerEnv } from "@/lib/env";

const chatSchema = z.object({
  message: z.string().min(1).max(3000),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant", "system"]),
        content: z.string().max(3000),
      })
    )
    .max(30)
    .optional(),
  userName: z.string().max(60).optional(),
  city: z.string().max(80).optional(),
  memoryConsent: z.boolean().optional(),
  clientMemories: z
    .array(
      z.object({
        id: z.string(),
        content: z.string().max(500),
        category: z.enum(["preference", "fact", "goal", "routine", "contact", "note"]),
        createdAt: z.string(),
        consented: z.boolean(),
      })
    )
    .max(50)
    .optional(),
  clientEvents: z
    .array(
      z.object({
        id: z.string(),
        title: z.string().max(200),
        startTime: z.string(),
        endTime: z.string(),
        location: z.string().optional(),
        notes: z.string().optional(),
        category: z.enum(["focus", "meeting", "personal", "mission"]),
      })
    )
    .max(30)
    .optional(),
  clientReminders: z
    .array(
      z.object({
        id: z.string(),
        title: z.string().max(200),
        dueAt: z.string(),
        priority: z.enum(["low", "normal", "high"]),
        completed: z.boolean(),
        createdAt: z.string(),
      })
    )
    .max(30)
    .optional(),
});

export async function POST(request: Request) {
  const rl = checkRateLimit(`chat:${getClientKey(request)}`, 40, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Stand by briefly and retry." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = chatSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid chat payload." },
      { status: 400 }
    );
  }

  const env = getServerEnv();
  const store = await readStore();
  const message = sanitizeText(parsed.data.message, 2500);
  const memoryConsent = parsed.data.memoryConsent ?? true;
  const memories = parsed.data.clientMemories ?? store.memories;
  const events = parsed.data.clientEvents ?? store.events;
  const reminders = parsed.data.clientReminders ?? store.reminders;

  const result = await generateUltronReply({
    message,
    history: parsed.data.history ?? [],
    userName: sanitizeText(parsed.data.userName || "Operator", 60) || "Operator",
    city: sanitizeText(parsed.data.city || env.defaultCity, 80) || env.defaultCity,
    memories,
    events,
    reminders,
    memoryConsent,
  });

  return NextResponse.json(
    {
      reply: result.reply,
      actions: result.actions,
      engine: result.engine,
      timestamp: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
