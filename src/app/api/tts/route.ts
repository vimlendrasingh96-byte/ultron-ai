import { NextResponse } from "next/server";
import { z } from "zod";
import { synthesizeElevenLabsSpeech } from "@/lib/elevenlabs";
import { checkRateLimit, getClientKey, sanitizeText } from "@/lib/security";

const ttsSchema = z.object({
  text: z.string().min(1).max(1200),
  voiceId: z.string().max(80).optional(),
});

export async function POST(request: Request) {
  const rl = checkRateLimit(`tts:${getClientKey(request)}`, 25, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { fallback: true, reason: "TTS rate limit reached." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = ttsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid TTS payload." }, { status: 400 });
  }

  const text = sanitizeText(parsed.data.text, 1200);
  const result = await synthesizeElevenLabsSpeech(text, parsed.data.voiceId);

  if (!result.ok) {
    return NextResponse.json(
      { fallback: true, reason: result.reason },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  }

  return new NextResponse(result.audioBuffer, {
    status: 200,
    headers: {
      "Content-Type": result.contentType,
      "Cache-Control": "no-store",
    },
  });
}
