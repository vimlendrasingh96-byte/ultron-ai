import "server-only";

export function getServerEnv() {
  return {
    geminiApiKey: process.env.GEMINI_API_KEY?.trim() || "",
    geminiModel: process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash",
    elevenLabsApiKey: process.env.ELEVENLABS_API_KEY?.trim() || "",
    elevenLabsVoiceId:
      process.env.ELEVENLABS_VOICE_ID?.trim() || "pNInz6obpgDQGcFmaJgB",
    elevenLabsModelId:
      process.env.ELEVENLABS_MODEL_ID?.trim() || "eleven_turbo_v2_5",
    tavilyApiKey: process.env.TAVILY_API_KEY?.trim() || "",
    serperApiKey: process.env.SERPER_API_KEY?.trim() || "",
    youtubeApiKey: process.env.YOUTUBE_API_KEY?.trim() || "",
    defaultCity: process.env.DEFAULT_LOCATION_CITY?.trim() || "Bengaluru",
    defaultLatitude: Number(process.env.DEFAULT_LATITUDE || "12.9716"),
    defaultLongitude: Number(process.env.DEFAULT_LONGITUDE || "77.5946"),
  };
}

export function getSafeCapabilities() {
  const env = getServerEnv();
  return {
    geminiConfigured: Boolean(env.geminiApiKey),
    geminiModel: env.geminiModel,
    elevenLabsConfigured: Boolean(env.elevenLabsApiKey),
    tavilyConfigured: Boolean(env.tavilyApiKey),
    serperConfigured: Boolean(env.serperApiKey),
    youtubeApiConfigured: Boolean(env.youtubeApiKey),
    defaultCity: env.defaultCity,
  };
}
