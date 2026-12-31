"use client";

import { useState } from "react";
import {
  BellRing,
  Calendar,
  CheckCircle2,
  Circle,
  CloudSun,
  Download,
  ExternalLink,
  Plus,
  RefreshCw,
  Trash2,
  Volume2,
} from "lucide-react";
import type { CalendarEvent, DailyBriefing, ReminderItem } from "@/lib/types";

interface PlannerViewProps {
  city: string;
  events: CalendarEvent[];
  reminders: ReminderItem[];
  briefing: DailyBriefing | null;
  briefingLoading: boolean;
  onGenerateBriefing: () => void;
  onSpeakBriefing: () => void;
  onAddEvent: (payload: {
    title: string;
    startTime: string;
    location?: string;
    category: CalendarEvent["category"];
  }) => void;
  onDeleteEvent: (id: string) => void;
  onAddReminder: (payload: {
    title: string;
    dueAt: string;
    priority: ReminderItem["priority"];
  }) => void;
  onToggleReminder: (id: string, completed: boolean) => void;
  onDeleteReminder: (id: string) => void;
}

function toIcsDate(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function exportCalendarIcs(events: CalendarEvent[]) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ULTRON AI Assistant//EN",
    ...events.flatMap((e) => [
      "BEGIN:VEVENT",
      `UID:${e.id}@ultron.local`,
      `DTSTART:${toIcsDate(e.startTime)}`,
      `DTEND:${toIcsDate(e.endTime)}`,
      `SUMMARY:${e.title.replace(/,/g, "\\,")}`,
      ...(e.location ? [`LOCATION:${e.location.replace(/,/g, "\\,")}`] : []),
      "END:VEVENT",
    ]),
    "END:VCALENDAR",
  ];
  const blob = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "ultron-calendar.ics";
  a.click();
  URL.revokeObjectURL(url);
}

export function PlannerView({
  city,
  events,
  reminders,
  briefing,
  briefingLoading,
  onGenerateBriefing,
  onSpeakBriefing,
  onAddEvent,
  onDeleteEvent,
  onAddReminder,
  onToggleReminder,
  onDeleteReminder,
}: PlannerViewProps) {
  const defaultLocalTime = () => {
    const d = new Date(Date.now() + 2 * 60 * 60 * 1000);
    d.setMinutes(0, 0, 0);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60_000)
      .toISOString()
      .slice(0, 16);
  };

  const [evtTitle, setEvtTitle] = useState("");
  const [evtTime, setEvtTime] = useState(defaultLocalTime);
  const [evtLocation, setEvtLocation] = useState("");
  const [evtCat, setEvtCat] = useState<CalendarEvent["category"]>("mission");

  const [remTitle, setRemTitle] = useState("");
  const [remTime, setRemTime] = useState(defaultLocalTime);
  const [remPriority, setRemPriority] = useState<ReminderItem["priority"]>("normal");

  const submitEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!evtTitle.trim()) return;
    onAddEvent({
      title: evtTitle.trim(),
      startTime: new Date(evtTime).toISOString(),
      location: evtLocation.trim() || undefined,
      category: evtCat,
    });
    setEvtTitle("");
    setEvtLocation("");
  };

  const submitReminder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!remTitle.trim()) return;
    onAddReminder({
      title: remTitle.trim(),
      dueAt: new Date(remTime).toISOString(),
      priority: remPriority,
    });
    setRemTitle("");
  };

  return (
    <div className="stack-lg">
      {/* Daily Briefing Full Panel */}
      <section className="panel stack-md">
        <div className="row-between" style={{ flexWrap: "wrap" }}>
          <div>
            <h1 className="panel-title">
              <CloudSun size={16} color="#38e8ff" />
              Daily Briefing · {city}
            </h1>
            <p className="panel-subtitle" style={{ marginTop: 4 }}>
              Live weather, top headlines, schedule, and active reminders.
            </p>
          </div>
          <div className="chip-row">
            {briefing && (
              <button
                type="button"
                className="btn-ghost"
                onClick={onSpeakBriefing}
              >
                <Volume2 size={15} />
                Read Aloud
              </button>
            )}
            <button
              id="planner-briefing-btn"
              type="button"
              className="btn-primary"
              onClick={onGenerateBriefing}
              disabled={briefingLoading}
            >
              <RefreshCw size={15} className={briefingLoading ? "ring-spin-fast" : ""} />
              {briefingLoading ? "Compiling…" : "Generate Briefing"}
            </button>
          </div>
        </div>

        {briefing && (
          <div className="stack-md">
            <div className="chip-row">
              {briefing.weather && (
                <span className="chip blue">
                  {briefing.weather.tempC}°C · {briefing.weather.condition}
                </span>
              )}
              {briefing.weather && (
                <span className="chip">Humidity {briefing.weather.humidity}%</span>
              )}
              <span className="chip">
                Engine: {briefing.engine === "gemini" ? "GEMINI" : "LOCAL"}
              </span>
            </div>
            <p style={{ fontSize: "0.94rem", lineHeight: 1.58, color: "#eaf2ff" }}>
              {briefing.summary}
            </p>
            {briefing.headlines.length > 0 && (
              <div className="stack-sm">
                <span className="metric-label">Top Headlines</span>
                {briefing.headlines.slice(0, 3).map((h, i) => (
                  <a
                    key={i}
                    href={h.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="result-card"
                    style={{ padding: "10px 12px" }}
                  >
                    <div className="row-between">
                      <span style={{ fontSize: "0.84rem", color: "#8fd8ff" }}>
                        {h.title}
                      </span>
                      <ExternalLink size={13} color="#647794" />
                    </div>
                  </a>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      <div className="two-col">
        {/* Calendar Integration */}
        <section className="panel stack-md">
          <div className="row-between">
            <h2 className="panel-title">
              <Calendar size={16} color="#38e8ff" />
              Calendar ({events.length})
            </h2>
            {events.length > 0 && (
              <button
                type="button"
                className="btn-ghost"
                style={{ minHeight: 34, padding: "0 11px", fontSize: "0.75rem" }}
                onClick={() => exportCalendarIcs(events)}
              >
                <Download size={14} />
                .ICS
              </button>
            )}
          </div>

          <form onSubmit={submitEvent} className="stack-sm">
            <input
              id="event-title-input"
              type="text"
              className="field-input"
              placeholder="Event title…"
              value={evtTitle}
              onChange={(e) => setEvtTitle(e.target.value)}
            />
            <div className="two-col" style={{ gap: 8 }}>
              <input
                type="datetime-local"
                className="field-input"
                value={evtTime}
                onChange={(e) => setEvtTime(e.target.value)}
              />
              <select
                className="field-select"
                value={evtCat}
                onChange={(e) => setEvtCat(e.target.value as CalendarEvent["category"])}
              >
                <option value="mission">Mission</option>
                <option value="meeting">Meeting</option>
                <option value="focus">Focus</option>
                <option value="personal">Personal</option>
              </select>
            </div>
            <div className="chat-composer-row">
              <input
                type="text"
                className="field-input"
                placeholder="Location (optional)"
                value={evtLocation}
                onChange={(e) => setEvtLocation(e.target.value)}
              />
              <button
                id="event-add-btn"
                type="submit"
                className="btn-primary"
                disabled={!evtTitle.trim()}
              >
                <Plus size={16} />
                Add
              </button>
            </div>
          </form>

          {events.length === 0 ? (
            <div className="empty-state">No calendar events scheduled.</div>
          ) : (
            <div className="stack-sm">
              {events.map((evt) => (
                <div key={evt.id} className="result-card">
                  <div className="row-between">
                    <span style={{ fontWeight: 600, fontSize: "0.9rem" }}>
                      {evt.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteEvent(evt.id)}
                      aria-label={`Delete event ${evt.title}`}
                      style={{ color: "#647794" }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                  <div className="chip-row">
                    <span className="chip blue">{evt.category.toUpperCase()}</span>
                    <span className="font-mono" style={{ fontSize: "0.7rem", color: "#9bb0cc" }}>
                      {new Date(evt.startTime).toLocaleString("en-IN", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </span>
                  </div>
                  {evt.location && (
                    <span style={{ fontSize: "0.76rem", color: "#647794" }}>
                      @ {evt.location}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Reminders */}
        <section className="panel stack-md">
          <div className="row-between">
            <h2 className="panel-title">
              <BellRing size={16} color="#ff4d6d" />
              Reminders ({reminders.filter((r) => !r.completed).length} open)
            </h2>
          </div>

          <form onSubmit={submitReminder} className="stack-sm">
            <input
              id="reminder-title-input"
              type="text"
              className="field-input"
              placeholder="Remind me to…"
              value={remTitle}
              onChange={(e) => setRemTitle(e.target.value)}
            />
            <div className="two-col" style={{ gap: 8 }}>
              <input
                type="datetime-local"
                className="field-input"
                value={remTime}
                onChange={(e) => setRemTime(e.target.value)}
              />
              <select
                className="field-select"
                value={remPriority}
                onChange={(e) => setRemPriority(e.target.value as ReminderItem["priority"])}
              >
                <option value="low">Low Priority</option>
                <option value="normal">Normal Priority</option>
                <option value="high">High Priority</option>
              </select>
            </div>
            <button
              id="reminder-add-btn"
              type="submit"
              className="btn-primary"
              disabled={!remTitle.trim()}
            >
              <Plus size={16} />
              Add Reminder
            </button>
          </form>

          {reminders.length === 0 ? (
            <div className="empty-state">No reminders stored.</div>
          ) : (
            <div className="stack-sm">
              {reminders.map((rem) => (
                <div
                  key={rem.id}
                  className="result-card"
                  style={{ opacity: rem.completed ? 0.56 : 1 }}
                >
                  <div className="row-between">
                    <button
                      type="button"
                      onClick={() => onToggleReminder(rem.id, !rem.completed)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        textAlign: "left",
                        flex: 1,
                      }}
                    >
                      {rem.completed ? (
                        <CheckCircle2 size={18} color="#2ce5a7" />
                      ) : (
                        <Circle size={18} color={rem.priority === "high" ? "#ff3b5c" : "#38e8ff"} />
                      )}
                      <span
                        style={{
                          fontSize: "0.9rem",
                          textDecoration: rem.completed ? "line-through" : "none",
                        }}
                      >
                        {rem.title}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteReminder(rem.id)}
                      aria-label={`Delete reminder ${rem.title}`}
                      style={{ color: "#647794" }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                  <div className="chip-row" style={{ paddingLeft: 28 }}>
                    <span
                      className={`chip ${
                        rem.priority === "high"
                          ? "red"
                          : rem.priority === "normal"
                          ? "blue"
                          : ""
                      }`}
                    >
                      {rem.priority.toUpperCase()}
                    </span>
                    <span className="font-mono" style={{ fontSize: "0.7rem", color: "#9bb0cc" }}>
                      {new Date(rem.dueAt).toLocaleString("en-IN", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
