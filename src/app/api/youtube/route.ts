import { NextResponse } from "next/server";
import { z } from "zod";
import { performYouTubeSearch } from "@/lib/youtube";
import { checkRateLimit, getClientKey, sanitizeText } from "@/lib/security";

const ytSchema = z.object({
  query: z.string().min(1).max(250),
  limit: z.number().int().min(1).max(12).optional(),
});

export async function POST(request: Request) {
  const rl = checkRateLimit(`yt:${getClientKey(request)}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "YouTube search rate limit exceeded." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = ytSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid YouTube query." }, { status: 400 });
  }

  const query = sanitizeText(parsed.data.query, 220);
  const data = await performYouTubeSearch(query, parsed.data.limit ?? 6);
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
