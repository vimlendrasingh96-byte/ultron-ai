"use client";

import {
  Brain,
  CalendarClock,
  Globe,
  MessageSquare,
  Radar,
  Settings,
} from "lucide-react";
import type { NavTab } from "@/lib/types";

interface NavigationProps {
  activeTab: NavTab;
  onSelect: (tab: NavTab) => void;
  pendingCount: number;
}

const ITEMS: Array<{
  id: NavTab;
  label: string;
  icon: typeof Radar;
  desktopOnly?: boolean;
}> = [
  { id: "dashboard", label: "Core", icon: Radar },
  { id: "chat", label: "Chat", icon: MessageSquare },
  { id: "search", label: "Search", icon: Globe },
  { id: "planner", label: "Plan", icon: CalendarClock },
  { id: "memory", label: "Memory", icon: Brain },
  { id: "settings", label: "Config", icon: Settings, desktopOnly: true },
];

export function Navigation({ activeTab, onSelect, pendingCount }: NavigationProps) {
  return (
    <nav className="ultron-dock" aria-label="Primary navigation">
      {ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive = activeTab === item.id;
        return (
          <button
            key={item.id}
            id={`nav-${item.id}`}
            type="button"
            onClick={() => onSelect(item.id)}
            className={`dock-item ${isActive ? "active" : ""} ${
              item.desktopOnly ? "desktop-only" : ""
            }`}
            aria-current={isActive ? "page" : undefined}
          >
            <Icon size={20} strokeWidth={isActive ? 2.2 : 1.75} />
            <span>{item.label}</span>
            {item.id === "planner" && pendingCount > 0 && (
              <span
                style={{
                  position: "absolute",
                  top: 6,
                  right: "20%",
                  minWidth: 16,
                  height: 16,
                  padding: "0 4px",
                  borderRadius: 999,
                  background: "#ff2244",
                  color: "#fff",
                  fontSize: "0.62rem",
                  fontWeight: 700,
                  display: "grid",
                  placeItems: "center",
                }}
              >
                {pendingCount > 9 ? "9+" : pendingCount}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
