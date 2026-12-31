import "server-only";
import { getServerEnv } from "./env";

export async function synthesizeElevenLabsSpeech(
  text: string,
  voiceIdOverride?: string
): Promise<
  | { ok: true; audioBuffer: ArrayBuffer; contentType: string }
  | { ok: false; fallback: true; reason: string }
> {
  const env = getServerEnv();
  if (!env.elevenLabsApiKey) {
    return {
      ok: false,
      fallback: true,
      reason: "ELEVENLABS_API_KEY is not configured on the server.",
    };
  }

  const voiceId = (voiceIdOverride || env.elevenLabsVoiceId).replace(
    /[^a-zA-Z0-9_-]/g,
    ""
  );
  const endpoint = `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`;

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "xi-api-key": env.elevenLabsApiKey,
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
      },
      body: JSON.stringify({
        text: text.slice(0, 1200),
        model_id: env.elevenLabsModelId,
        voice_settings: {
          stability: 0.62,
          similarity_boost: 0.82,
          style: 0.25,
          use_speaker_boost: true,
        },
      }),
      signal: AbortSignal.timeout(15000),
    });

    if (!res.ok) {
      return {
        ok: false,
        fallback: true,
        reason: `ElevenLabs returned HTTP ${res.status}.`,
      };
    }

    const audioBuffer = await res.arrayBuffer();
    return {
      ok: true,
      audioBuffer,
      contentType: res.headers.get("content-type") || "audio/mpeg",
    };
  } catch (err) {
    return {
      ok: false,
      fallback: true,
      reason:
        err instanceof Error ? err.message : "ElevenLabs request timed out.",
    };
  }
}
