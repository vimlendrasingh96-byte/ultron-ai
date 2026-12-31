"use client";

import type { CoreState } from "@/lib/types";

interface UltronCoreProps {
  state: CoreState;
  onPress: () => void;
  interimText?: string;
  size?: "hero" | "compact";
}

const STATE_META: Record<
  CoreState,
  { label: string; hint: string; tone: "blue" | "red" }
> = {
  idle: {
    label: "CORE ONLINE · STANDBY",
    hint: "Tap the core to speak to ULTRON",
    tone: "blue",
  },
  listening: {
    label: "ACOUSTIC LINK ACTIVE",
    hint: "Listening… speak your directive",
    tone: "blue",
  },
  thinking: {
    label: "NEURAL SYNTHESIS",
    hint: "Processing context & safety gates…",
    tone: "red",
  },
  speaking: {
    label: "VOCAL TRANSMISSION",
    hint: "Tap core to interrupt output",
    tone: "red",
  },
  alert: {
    label: "APPROVAL REQUIRED",
    hint: "Review pending action before execution",
    tone: "red",
  },
};

export function UltronCore({ state, onPress, interimText, size = "hero" }: UltronCoreProps) {
  const meta = STATE_META[state];

  // Generate calibrated outer dial ticks once
  const ticks = Array.from({ length: 36 }, (_, i) => i * 10);

  return (
    <div className="core-stage">
      <button
        id="ultron-core-trigger"
        type="button"
        className="core-button"
        data-state={state}
        onClick={onPress}
        aria-label={`ULTRON AI Core — ${meta.label}. ${meta.hint}`}
        style={size === "compact" ? { width: 170, height: 170 } : undefined}
      >
        <span className="core-ambient" aria-hidden="true" />
        <svg
          className="core-svg"
          viewBox="0 0 300 300"
          role="img"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="coreRedGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#ff8899" stopOpacity="1" />
              <stop offset="32%" stopColor="#ff2244" stopOpacity="0.95" />
              <stop offset="72%" stopColor="#8c0820" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#030508" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="coreBlueHalo" cx="50%" cy="50%" r="50%">
              <stop offset="55%" stopColor="#1da1ff" stopOpacity="0" />
              <stop offset="82%" stopColor="#1da1ff" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#38e8ff" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="blueArcGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#38e8ff" />
              <stop offset="55%" stopColor="#1da1ff" />
              <stop offset="100%" stopColor="#0d5bd9" />
            </linearGradient>
            <linearGradient id="redArcGrad" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#ff2244" />
              <stop offset="100%" stopColor="#ff6b4a" />
            </linearGradient>
            <filter id="glowBlue" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="3.2" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <filter id="glowRed" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="4.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Outer halo backing */}
          <circle cx="150" cy="150" r="142" fill="url(#coreBlueHalo)" />

          {/* Outer static housing */}
          <circle
            cx="150"
            cy="150"
            r="134"
            fill="rgba(4, 9, 17, 0.72)"
            stroke="rgba(56, 200, 255, 0.22)"
            strokeWidth="1.2"
          />

          {/* Calibrated rotating tick ring (Cyan/Blue) */}
          <g className="ring-spin-slow">
            {ticks.map((deg) => (
              <line
                key={deg}
                x1="150"
                y1={deg % 30 === 0 ? "21" : "25"}
                x2="150"
                y2={deg % 30 === 0 ? "32" : "30"}
                transform={`rotate(${deg} 150 150)`}
                stroke={deg % 90 === 0 ? "#ff3b5c" : "#38e8ff"}
                strokeWidth={deg % 30 === 0 ? "2" : "1"}
                opacity={deg % 30 === 0 ? 0.92 : 0.45}
              />
            ))}
          </g>

          {/* Segmented Arc Reactor outer ring */}
          <g className="ring-spin-slow" filter="url(#glowBlue)">
            <circle
              cx="150"
              cy="150"
              r="110"
              fill="none"
              stroke="url(#blueArcGrad)"
              strokeWidth="6"
              strokeDasharray="62 18 32 18 62 18"
              strokeLinecap="round"
            />
          </g>

          {/* Counter-rotating dual blue/red precision ring */}
          <g className="ring-spin-reverse">
            <circle
              cx="150"
              cy="150"
              r="92"
              fill="none"
              stroke="url(#redArcGrad)"
              strokeWidth="3.2"
              strokeDasharray="48 42 22 30"
              strokeLinecap="round"
              filter="url(#glowRed)"
            />
            <circle
              cx="150"
              cy="150"
              r="84"
              fill="none"
              stroke="rgba(56, 232, 255, 0.55)"
              strokeWidth="1.2"
              strokeDasharray="8 6"
            />
          </g>

          {/* Fast inner harmonic ring */}
          <g className="ring-spin-fast">
            <circle
              cx="150"
              cy="150"
              r="68"
              fill="none"
              stroke="url(#blueArcGrad)"
              strokeWidth="2.5"
              strokeDasharray="24 20 8 18"
              strokeLinecap="round"
              opacity="0.88"
            />
          </g>

          {/* Inner plasma core housing */}
          <circle
            cx="150"
            cy="150"
            r="56"
            fill="#07050a"
            stroke="rgba(255, 52, 82, 0.48)"
            strokeWidth="1.5"
          />

          {/* Pulsing crimson neural core */}
          <g className="core-heart">
            <circle cx="150" cy="150" r="52" fill="url(#coreRedGlow)" />
            <polygon
              points="150,108 186,170 114,170"
              fill="none"
              stroke="#ff6278"
              strokeWidth="2.4"
              filter="url(#glowRed)"
            />
            <polygon
              points="150,121 174,163 126,163"
              fill="rgba(255, 34, 68, 0.25)"
              stroke="#38e8ff"
              strokeWidth="1.2"
              opacity="0.9"
            />
            <circle
              cx="150"
              cy="150"
              r="14"
              fill={state === "listening" ? "#9ef3ff" : "#ffd6de"}
              filter="url(#glowRed)"
            />
            <circle
              cx="150"
              cy="150"
              r="7"
              fill={state === "listening" ? "#1da1ff" : "#ff2244"}
            />
          </g>

          {/* Cardinal reticle accents */}
          <g stroke="rgba(255,255,255,0.45)" strokeWidth="1.2">
            <line x1="150" y1="74" x2="150" y2="86" />
            <line x1="150" y1="214" x2="150" y2="226" />
            <line x1="74" y1="150" x2="86" y2="150" />
            <line x1="214" y1="150" x2="226" y2="150" />
          </g>
        </svg>
      </button>

      {size === "hero" && (
        <div className="core-caption">
          <div className={`core-state-label ${meta.tone === "red" ? "red" : ""}`}>
            {meta.label}
          </div>
          <p className="core-hint">
            {interimText ? `"${interimText}"` : meta.hint}
          </p>
        </div>
      )}
    </div>
  );
}
