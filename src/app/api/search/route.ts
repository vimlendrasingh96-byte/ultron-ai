import { NextResponse } from "next/server";
import { z } from "zod";
import { performWebSearch } from "@/lib/search";
import { checkRateLimit, getClientKey, sanitizeText } from "@/lib/security";

const searchSchema = z.object({
  query: z.string().min(1).max(300),
  limit: z.number().int().min(1).max(12).optional(),
});

export async function POST(request: Request) {
  const rl = checkRateLimit(`search:${getClientKey(request)}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Search rate limit exceeded." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = searchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid search query." }, { status: 400 });
  }

  const query = sanitizeText(parsed.data.query, 280);
  const data = await performWebSearch(query, parsed.data.limit ?? 6);
  return NextResponse.json(
    {
      query,
      provider: data.provider,
      results: data.results,
      timestamp: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
