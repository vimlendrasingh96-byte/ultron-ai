# ULTRON — Personal AI Assistant (Android PWA)

A futuristic, mobile-first **Android Progressive Web App** powered by **Next.js App Router**, **TypeScript**, **Gemini API**, and **ElevenLabs Text-to-Speech** — architected for **Vercel** deployment.

## Key Capabilities
1. **AI Conversations**: Hybrid JARVIS + ULTRON persona with multi-turn context, structured action proposals, and **Gemini API** (with graceful local fallback mode when `GEMINI_API_KEY` is unset).
2. **Animated AI Core**: Dual-spectrum red-and-blue glowing SVG Arc Reactor core responding dynamically to `idle`, `listening`, `thinking`, `speaking`, and `alert` states.
3. **Voice Assistant**: Server-proxied **ElevenLabs TTS** (with automatic Web Speech synthesis fallback), Web Speech API recognition, push-to-talk, and optional browser-permitted wake phrase (`"Hey Ultron"`).
4. **Internet Search**: Live server-routed search supporting Tavily, Serper, DuckDuckGo, and live Wikipedia + Hacker News fallbacks.
5. **YouTube Search**: YouTube Data API v3 with keyless live public YouTube search fallback returning real video IDs, channels, durations, and thumbnails.
6. **Personal Memory Vault**: Explicit consent toggle, per-entry authorization, search/filter, JSON export, and instant wipe.
7. **Daily Briefing**: Live Open-Meteo weather (no key needed) + live headlines + calendar events + active reminders + read-aloud TTS.
8. **Calendar Integration**: Event scheduling, deletion, and `.ics` calendar file export.
9. **Reminders**: Priority reminders with completion toggles, live badge counter, and permission-gated Browser Notifications.
10. **Security & Permissions**: All API secrets remain strictly server-only (`src/lib/env.ts` guarded by `server-only`). `/api/health` exposes boolean status flags only. External actions require user approval, and system/shell commands are quarantined and never executed automatically.

## Local Development

```bash
cp .env.example .env.local
# Add your server-only GEMINI_API_KEY and ELEVENLABS_API_KEY (optional)
npm install
npm run dev
```

Build and run production locally:
```bash
npm run build
npm run start
```

## Deploying to Vercel
1. Push this directory (`/home/antigravity/ultron`) to a GitHub repository.
2. Import the repository into **Vercel**.
3. In **Settings → Environment Variables**, add:
   - `GEMINI_API_KEY`
   - `GEMINI_MODEL` (defaults to `gemini-2.5-flash`)
   - `ELEVENLABS_API_KEY`
   - `ELEVENLABS_VOICE_ID` (defaults to `pNInz6obpgDQGcFmaJgB`)
   - Optional: `TAVILY_API_KEY`, `SERPER_API_KEY`, `YOUTUBE_API_KEY`
4. Deploy. On Android Chrome, open your HTTPS Vercel URL and tap **Install app** (or **Add to Home screen**) to install ULTRON as a standalone app.
