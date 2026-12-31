import { NextResponse } from "next/server";
import { z } from "zod";
import { makeId, sanitizeText } from "@/lib/security";
import { readStore, writeStore } from "@/lib/store";
import type { ReminderItem } from "@/lib/types";

const createSchema = z.object({
  title: z.string().min(1).max(200),
  dueAt: z.string().min(4),
  priority: z.enum(["low", "normal", "high"]).optional(),
});

const patchSchema = z.object({
  id: z.string().min(1),
  completed: z.boolean(),
});

export async function GET() {
  const store = await readStore();
  const sorted = [...store.reminders].sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    return new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime();
  });
  return NextResponse.json({ reminders: sorted }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid reminder payload." }, { status: 400 });
  }
  const due = new Date(parsed.data.dueAt);
  if (Number.isNaN(due.getTime())) {
    return NextResponse.json({ error: "Invalid dueAt timestamp." }, { status: 400 });
  }
  const store = await readStore();
  const reminder: ReminderItem = {
    id: makeId("rem"),
    title: sanitizeText(parsed.data.title, 200),
    dueAt: due.toISOString(),
    priority: parsed.data.priority ?? "normal",
    completed: false,
    createdAt: new Date().toISOString(),
  };
  store.reminders = [reminder, ...store.reminders];
  await writeStore(store);
  return NextResponse.json({ reminder }, { status: 201 });
}

export async function PATCH(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update payload." }, { status: 400 });
  }
  const store = await readStore();
  const target = store.reminders.find((r) => r.id === parsed.data.id);
  if (!target) {
    return NextResponse.json({ error: "Reminder not found." }, { status: 404 });
  }
  target.completed = parsed.data.completed;
  await writeStore(store);
  return NextResponse.json({ reminder: target });
}

export async function DELETE(request: Request) {
  const url = new URL(request.url);
  const id = url.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing reminder id." }, { status: 400 });
  }
  const store = await readStore();
  store.reminders = store.reminders.filter((r) => r.id !== id);
  await writeStore(store);
  return NextResponse.json({ deleted: id });
}
