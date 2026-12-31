"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { UltronSettings } from "@/lib/types";

interface SpeechRecognitionResultEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [index: number]: { transcript: string };
    };
  };
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: SpeechRecognitionResultEventLike) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function useVoice(params: {
  settings: UltronSettings;
  onTranscript: (text: string) => void;
  onWakeCommand?: (command: string) => void;
}) {
  const { settings, onTranscript, onWakeCommand } = params;
  const [sttSupported, setSttSupported] = useState(false);
  const [ttsSupported, setTtsSupported] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [interimText, setInterimText] = useState("");
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [ttsEngine, setTtsEngine] = useState<"elevenlabs" | "browser" | null>(null);

  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const wakeRecRef = useRef<SpeechRecognitionLike | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const speakingRef = useRef(false);
  const listeningRef = useRef(false);

  useEffect(() => {
    queueMicrotask(() => {
      setSttSupported(Boolean(getSpeechRecognitionCtor()));
      setTtsSupported(typeof window !== "undefined" && "speechSynthesis" in window);
    });
  }, []);

  const stopSpeaking = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    speakingRef.current = false;
    setIsSpeaking(false);
  }, []);

  const speakWithBrowser = useCallback(
    (text: string) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(
        text.replace(/[*#`]/g, "").slice(0, 900)
      );
      utterance.rate = settings.speechRate;
      utterance.pitch = settings.speechPitch;
      const voices = window.speechSynthesis.getVoices();
      const preferred =
        voices.find((v) => /en[-_]GB|Daniel|George|Arthur/i.test(`${v.lang} ${v.name}`)) ||
        voices.find((v) => /en/i.test(v.lang));
      if (preferred) utterance.voice = preferred;
      utterance.onstart = () => {
        speakingRef.current = true;
        setIsSpeaking(true);
        setTtsEngine("browser");
      };
      utterance.onend = () => {
        speakingRef.current = false;
        setIsSpeaking(false);
      };
      utterance.onerror = () => {
        speakingRef.current = false;
        setIsSpeaking(false);
      };
      window.speechSynthesis.speak(utterance);
    },
    [settings.speechPitch, settings.speechRate]
  );

  const speak = useCallback(
    async (text: string) => {
      if (!settings.voiceEnabled || !text.trim()) return;
      stopSpeaking();
      setVoiceError(null);

      if (settings.preferElevenLabs) {
        try {
          const res = await fetch("/api/tts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text: text.replace(/[*#`]/g, "").slice(0, 1000) }),
          });
          const ct = res.headers.get("content-type") || "";
          if (res.ok && ct.includes("audio")) {
            const blob = await res.blob();
            const url = URL.createObjectURL(blob);
            const audio = new Audio(url);
            audioRef.current = audio;
            setTtsEngine("elevenlabs");
            speakingRef.current = true;
            setIsSpeaking(true);
            audio.onended = () => {
              URL.revokeObjectURL(url);
              speakingRef.current = false;
              setIsSpeaking(false);
              audioRef.current = null;
            };
            audio.onerror = () => {
              URL.revokeObjectURL(url);
              speakingRef.current = false;
              setIsSpeaking(false);
              speakWithBrowser(text);
            };
            await audio.play();
            return;
          }
        } catch {
          // Graceful fallback to browser speech synthesis
        }
      }

      speakWithBrowser(text);
    },
    [settings.preferElevenLabs, settings.voiceEnabled, speakWithBrowser, stopSpeaking]
  );

  const stopListening = useCallback(() => {
    try {
      recRef.current?.stop();
    } catch {
      // Ignore already stopped
    }
    listeningRef.current = false;
    setIsListening(false);
    setInterimText("");
  }, []);

  const startListening = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setVoiceError("Speech recognition is unavailable in this browser. Use Chrome on Android or type directly.");
      return;
    }
    stopSpeaking();
    setVoiceError(null);

    try {
      wakeRecRef.current?.abort();
    } catch {
      // Ignore
    }

    const rec = new Ctor();
    rec.continuous = false;
    rec.interimResults = true;
    rec.lang = "en-IN";
    recRef.current = rec;

    let finalTranscript = "";
    rec.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const chunk = event.results[i][0]?.transcript || "";
        if (event.results[i].isFinal) {
          finalTranscript += chunk + " ";
        } else {
          interim += chunk;
        }
      }
      setInterimText((finalTranscript + interim).trim());
    };

    rec.onerror = (e) => {
      if (e.error !== "no-speech" && e.error !== "aborted") {
        setVoiceError(`Microphone error: ${e.error}`);
      }
      listeningRef.current = false;
      setIsListening(false);
    };

    rec.onend = () => {
      listeningRef.current = false;
      setIsListening(false);
      const clean = finalTranscript.trim();
      setInterimText("");
      if (clean) onTranscript(clean);
    };

    try {
      rec.start();
      listeningRef.current = true;
      setIsListening(true);
    } catch {
      setVoiceError("Microphone permission was denied or already active.");
      listeningRef.current = false;
      setIsListening(false);
    }
  }, [onTranscript, stopSpeaking]);

  // Optional hands-free wake phrase listener (active only while tab is open & permitted)
  useEffect(() => {
    if (!settings.wakePhraseEnabled || !sttSupported) {
      try {
        wakeRecRef.current?.abort();
      } catch {
        // Ignore
      }
      wakeRecRef.current = null;
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;
    let active = true;
    const phrase = (settings.wakePhrase || "hey ultron").toLowerCase().trim();

    const startWakeLoop = () => {
      if (!active || listeningRef.current || speakingRef.current) return;
      const rec = new Ctor();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = "en-IN";
      wakeRecRef.current = rec;

      rec.onresult = (event) => {
        if (speakingRef.current || listeningRef.current) return;
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const text = (event.results[i][0]?.transcript || "").toLowerCase();
          const idx = text.indexOf(phrase);
          if (idx !== -1 && event.results[i].isFinal) {
            const remainder = text.slice(idx + phrase.length).trim();
            try {
              rec.stop();
            } catch {
              // Ignore
            }
            if (remainder && onWakeCommand) {
              onWakeCommand(remainder);
            } else {
              startListening();
            }
            return;
          }
        }
      };
      rec.onerror = () => {
        // Keep silent in background wake loop
      };
      rec.onend = () => {
        if (active && !listeningRef.current && !speakingRef.current) {
          setTimeout(startWakeLoop, 1200);
        }
      };
      try {
        rec.start();
      } catch {
        // Browser may require fresh user gesture before restarting
      }
    };

    startWakeLoop();
    return () => {
      active = false;
      try {
        wakeRecRef.current?.abort();
      } catch {
        // Ignore
      }
    };
  }, [
    onWakeCommand,
    settings.wakePhrase,
    settings.wakePhraseEnabled,
    startListening,
    sttSupported,
  ]);

  return {
    sttSupported,
    ttsSupported,
    isListening,
    isSpeaking,
    interimText,
    voiceError,
    ttsEngine,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
    clearVoiceError: () => setVoiceError(null),
  };
}
