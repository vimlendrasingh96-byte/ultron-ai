import { NextResponse } from "next/server";
import { z } from "zod";
import { makeId, sanitizeText } from "@/lib/security";
import { readStore, writeStore } from "@/lib/store";
import type { MemoryItem } from "@/lib/types";

const createMemorySchema = z.object({
  content: z.string().min(1).max(600),
  category: z.enum(["preference", "fact", "goal", "routine", "contact", "note"]).optional(),
  consented: z.literal(true),
});

export async function GET() {
  const store = await readStore();
  return NextResponse.json({ memories: store.memories }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  const parsed = createMemorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Memory entries require explicit user consent (consented: true) and non-empty content." },
      { status: 400 }
    );
  }
  const store = await readStore();
  const item: MemoryItem = {
    id: makeId("mem"),
    content: sanitizeText(parsed.data.content, 500),
    category: parsed.data.category ?? "note",
    createdAt: new Date().toISOString(),
    consented: true,
  };
  store.memories = [item, ...store.memories];
  await writeStore(store);
  return NextResponse.json({ memory: item }, { status: 201 });
}

export async function DELETE(request: Request) {
  const url = new URL(request.url);
  const id = url.searchParams.get("id");
  const clearAll = url.searchParams.get("all") === "true";
  const store = await readStore();

  if (clearAll) {
    store.memories = [];
    await writeStore(store);
    return NextResponse.json({ cleared: true });
  }
  if (!id) {
    return NextResponse.json({ error: "Provide id or all=true." }, { status: 400 });
  }
  store.memories = store.memories.filter((m) => m.id !== id);
  await writeStore(store);
  return NextResponse.json({ deleted: id });
}
