import { NextResponse } from "next/server";
import { z } from "zod";
import { makeId, sanitizeText } from "@/lib/security";
import { readStore, writeStore } from "@/lib/store";
import type { CalendarEvent } from "@/lib/types";

const eventSchema = z.object({
  title: z.string().min(1).max(160),
  startTime: z.string().min(4),
  endTime: z.string().min(4).optional(),
  location: z.string().max(120).optional(),
  notes: z.string().max(500).optional(),
  category: z.enum(["focus", "meeting", "personal", "mission"]).optional(),
});

export async function GET() {
  const store = await readStore();
  const sorted = [...store.events].sort(
    (a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
  );
  return NextResponse.json({ events: sorted }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  const parsed = eventSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid calendar event." }, { status: 400 });
  }

  const start = new Date(parsed.data.startTime);
  if (Number.isNaN(start.getTime())) {
    return NextResponse.json({ error: "Invalid startTime." }, { status: 400 });
  }
  const end = parsed.data.endTime ? new Date(parsed.data.endTime) : new Date(start.getTime() + 3_600_000);
  const store = await readStore();
  const event: CalendarEvent = {
    id: makeId("evt"),
    title: sanitizeText(parsed.data.title, 160),
    startTime: start.toISOString(),
    endTime: Number.isNaN(end.getTime()) ? new Date(start.getTime() + 3_600_000).toISOString() : end.toISOString(),
    location: parsed.data.location ? sanitizeText(parsed.data.location, 120) : undefined,
    notes: parsed.data.notes ? sanitizeText(parsed.data.notes, 500) : undefined,
    category: parsed.data.category ?? "mission",
  };
  store.events = [...store.events, event].sort(
    (a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
  );
  await writeStore(store);
  return NextResponse.json({ event }, { status: 201 });
}

export async function DELETE(request: Request) {
  const url = new URL(request.url);
  const id = url.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing event id." }, { status: 400 });
  }
  const store = await readStore();
  store.events = store.events.filter((e) => e.id !== id);
  await writeStore(store);
  return NextResponse.json({ deleted: id });
}
