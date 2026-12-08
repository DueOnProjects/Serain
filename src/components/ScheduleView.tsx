"use client";

import React, { useState, useMemo } from "react";
import { motion } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  Clock,
  Layers,
  Sparkles,
  Pin,
  MapPin,
} from "lucide-react";
import type {
  CalendarEvent,
  TimetableBlock,
  WorkspaceData,
} from "@/types/serain";
import {
  DeskSpread,
  ModalSheet,
  StaggerList,
  StaggerItem,
  SPRING_TACTILE,
} from "./MotionPrimitives";

interface ScheduleViewProps {
  data: WorkspaceData;
  onRefresh: () => Promise<void>;
  onOpenAiPlan: () => void;
}

type ScheduleTab = "week" | "month" | "agenda";

const START_HOUR = 6;
const END_HOUR = 22;
const HOUR_HEIGHT = 56; // generous breathing room per hour

const BLOCK_CATEGORIES = [
  { id: "deep_work", label: "Deep Work", color: "#D99B38" },
  { id: "class", label: "Class / Study", color: "#5B82B8" },
  { id: "work", label: "Work / Shift", color: "#C87D55" },
  { id: "routine", label: "Routine", color: "#E05A47" },
  { id: "rest", label: "Rest / Break", color: "#8B857C" },
];

const EVENT_CATEGORIES = [
  { id: "exam", label: "Exam", color: "#E05A47" },
  { id: "deadline", label: "Deadline", color: "#D99B38" },
  { id: "event", label: "Event", color: "#5B82B8" },
  { id: "meeting", label: "Meeting", color: "#9B7EBD" },
  { id: "personal", label: "Personal", color: "#6B9E78" },
];

function getEventColor(cat: string): string {
  return EVENT_CATEGORIES.find((c) => c.id === cat)?.color ?? "#5B82B8";
}

function toDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + (m || 0);
}

interface PositionedItem {
  id: string;
  kind: "block" | "event";
  title: string;
  subtitle: string;
  startMin: number;
  endMin: number;
  color: string;
  col: number;
  totalCols: number;
  rawBlock?: TimetableBlock;
  rawEvent?: CalendarEvent;
}

/**
 * Places items in clean non-overlapping columns.
 * Items only share horizontal space when their time ranges genuinely overlap.
 */
function layoutDayItems(
  blocks: TimetableBlock[],
  dayEvents: CalendarEvent[]
): PositionedItem[] {
  const raw: Omit<PositionedItem, "col" | "totalCols">[] = [];

  for (const b of blocks) {
    const s = Math.max(START_HOUR * 60, timeToMinutes(b.startTime));
    const e = Math.min((END_HOUR + 1) * 60, Math.max(s + 20, timeToMinutes(b.endTime)));
    raw.push({
      id: b.id,
      kind: "block",
      title: b.title,
      subtitle: `${b.startTime}–${b.endTime}`,
      startMin: s,
      endMin: e,
      color: b.color,
      rawBlock: b,
    });
  }

  for (const ev of dayEvents) {
    if (ev.allDay) continue;
    const startPart = ev.startAt.split("T")[1]?.slice(0, 5);
    if (!startPart) continue;
    const s = Math.max(START_HOUR * 60, timeToMinutes(startPart));
    const endPart = ev.endAt?.split("T")[1]?.slice(0, 5);
    const e = endPart
      ? Math.min((END_HOUR + 1) * 60, Math.max(s + 25, timeToMinutes(endPart)))
      : Math.min((END_HOUR + 1) * 60, s + 60);
    raw.push({
      id: ev.id,
      kind: "event",
      title: ev.title,
      subtitle: `${startPart}${endPart ? `–${endPart}` : ""} · ${ev.category}`,
      startMin: s,
      endMin: e,
      color: getEventColor(ev.category),
      rawEvent: ev,
    });
  }

  raw.sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin);

  // Group into connected overlap clusters
  const clusters: Omit<PositionedItem, "col" | "totalCols">[][] = [];
  let currentCluster: Omit<PositionedItem, "col" | "totalCols">[] = [];
  let clusterEnd = -1;

  for (const item of raw) {
    if (currentCluster.length === 0 || item.startMin < clusterEnd) {
      currentCluster.push(item);
      clusterEnd = Math.max(clusterEnd, item.endMin);
    } else {
      clusters.push(currentCluster);
      currentCluster = [item];
      clusterEnd = item.endMin;
    }
  }
  if (currentCluster.length > 0) clusters.push(currentCluster);

  const positioned: PositionedItem[] = [];
  for (const cluster of clusters) {
    const colEnds: number[] = [];
    const assigned: { item: Omit<PositionedItem, "col" | "totalCols">; col: number }[] = [];

    for (const item of cluster) {
      let colIdx = colEnds.findIndex((end) => end <= item.startMin);
      if (colIdx === -1) {
        colIdx = colEnds.length;
        colEnds.push(item.endMin);
      } else {
        colEnds[colIdx] = item.endMin;
      }
      assigned.push({ item, col: colIdx });
    }

    const totalCols = Math.max(1, colEnds.length);
    for (const a of assigned) {
      positioned.push({
        ...a.item,
        col: a.col,
        totalCols,
      });
    }
  }

  return positioned;
}

export function ScheduleView({
  data,
  onRefresh,
  onOpenAiPlan,
}: ScheduleViewProps) {
  const [tab, setTab] = useState<ScheduleTab>("week");
  const [cursor, setCursor] = useState(() => new Date());

  const activeTemplate =
    data.timetableTemplates.find((t) => t.isActive) ?? data.timetableTemplates[0];
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    activeTemplate?.id ?? ""
  );
  const currentTemplateId =
    data.timetableTemplates.find((t) => t.id === selectedTemplateId)?.id ??
    activeTemplate?.id ??
    "";

  // Modals: Timetable Block vs Calendar Event
  const [blockModalOpen, setBlockModalOpen] = useState(false);
  const [editingBlock, setEditingBlock] = useState<TimetableBlock | null>(null);
  const [bTitle, setBTitle] = useState("");
  const [bCategory, setBCategory] = useState("deep_work");
  const [bDay, setBDay] = useState(1);
  const [bStart, setBStart] = useState("09:00");
  const [bEnd, setBEnd] = useState("10:00");
  const [bColor, setBColor] = useState("#D99B38");
  const [bTaskId, setBTaskId] = useState("");
  const [bRepeatAll, setBRepeatAll] = useState(false);

  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [eTitle, setETitle] = useState("");
  const [eCategory, setECategory] = useState("exam");
  const [eStartAt, setEStartAt] = useState("");
  const [eEndAt, setEEndAt] = useState("");
  const [eAllDay, setEAllDay] = useState(false);
  const [eLocation, setELocation] = useState("");
  const [eDesc, setEDesc] = useState("");
  const [ePinned, setEPinned] = useState(true);

  const [newTplOpen, setNewTplOpen] = useState(false);
  const [newTplName, setNewTplName] = useState("");

  const todayStr = toDateStr(new Date());

  // Week days (Mon - Sun) around cursor
  const weekDays = useMemo(() => {
    const d = new Date(cursor);
    const offset = (d.getDay() + 6) % 7;
    const mon = new Date(d);
    mon.setDate(d.getDate() - offset);
    return Array.from({ length: 7 }, (_, i) => {
      const day = new Date(mon);
      day.setDate(mon.getDate() + i);
      return {
        date: day,
        dateStr: toDateStr(day),
        dow: day.getDay(),
        short: day.toLocaleDateString("en-US", { weekday: "short" }),
        full: day.toLocaleDateString("en-US", { weekday: "long" }),
      };
    });
  }, [cursor]);

  // Month cells
  const monthDays = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const first = new Date(year, month, 1);
    const startOffset = (first.getDay() + 6) % 7;
    const startDate = new Date(year, month, 1 - startOffset);
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(startDate);
      d.setDate(startDate.getDate() + i);
      return {
        date: d,
        dateStr: toDateStr(d),
        inMonth: d.getMonth() === month,
      };
    });
  }, [cursor]);

  const agendaItems = useMemo(() => {
    return data.events
      .filter((e) => e.startAt.split("T")[0] >= todayStr)
      .sort((a, b) => a.startAt.localeCompare(b.startAt));
  }, [data.events, todayStr]);

  const templateBlocks = useMemo(() => {
    return data.timetableBlocks.filter((b) => b.templateId === currentTemplateId);
  }, [data.timetableBlocks, currentTemplateId]);

  const unscheduledTasks = useMemo(() => {
    return data.tasks.filter((t) => t.status === "todo" && !t.parentTaskId).slice(0, 8);
  }, [data.tasks]);

  const shiftPeriod = (dir: -1 | 1) => {
    const next = new Date(cursor);
    if (tab === "month") next.setMonth(next.getMonth() + dir);
    else next.setDate(next.getDate() + dir * 7);
    setCursor(next);
  };

  // Block modal handlers
  const openCreateBlock = (dow: number, hour: number, prefillTaskId?: string) => {
    setEditingBlock(null);
    const task = prefillTaskId ? data.tasks.find((t) => t.id === prefillTaskId) : null;
    setBTitle(task ? task.title : "");
    setBTaskId(task ? task.id : "");
    setBCategory("deep_work");
    setBColor("#D99B38");
    setBDay(dow);
    setBRepeatAll(false);
    setBStart(`${String(hour).padStart(2, "0")}:00`);
    setBEnd(`${String(Math.min(hour + 1, 23)).padStart(2, "0")}:00`);
    setBlockModalOpen(true);
  };

  const openEditBlock = (block: TimetableBlock) => {
    setEditingBlock(block);
    setBTitle(block.title);
    setBCategory(block.category);
    setBDay(block.dayOfWeek);
    setBStart(block.startTime);
    setBEnd(block.endTime);
    setBColor(block.color);
    setBTaskId(block.taskId || "");
    setBlockModalOpen(true);
  };

  const handleSaveBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bTitle.trim() || !currentTemplateId) return;

    await fetch("/api/timetable", {
      method: editingBlock ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: editingBlock?.id,
        templateId: currentTemplateId,
        title: bTitle.trim(),
        category: bCategory,
        dayOfWeek: bDay,
        startTime: bStart,
        endTime: bEnd,
        color: bColor,
        taskId: bTaskId || null,
        repeatAllDays: !editingBlock && bRepeatAll,
      }),
    });
    setBlockModalOpen(false);
    await onRefresh();
  };

  const handleDeleteBlock = async () => {
    if (!editingBlock) return;
    await fetch(`/api/timetable?id=${editingBlock.id}`, { method: "DELETE" });
    setBlockModalOpen(false);
    await onRefresh();
  };

  // Event modal handlers
  const openCreateEvent = (dateStr?: string) => {
    const base = dateStr || todayStr;
    setEditingEvent(null);
    setETitle("");
    setECategory("exam");
    setEStartAt(`${base}T09:00`);
    setEEndAt(`${base}T11:00`);
    setEAllDay(false);
    setELocation("");
    setEDesc("");
    setEPinned(true);
    setEventModalOpen(true);
  };

  const openEditEvent = (ev: CalendarEvent) => {
    setEditingEvent(ev);
    setETitle(ev.title);
    setECategory(ev.category);
    setEStartAt(ev.startAt.includes("T") ? ev.startAt.slice(0, 16) : `${ev.startAt}T09:00`);
    setEEndAt(ev.endAt ? ev.endAt.slice(0, 16) : "");
    setEAllDay(ev.allDay);
    setELocation(ev.location || "");
    setEDesc(ev.description || "");
    setEPinned(ev.isPinned);
    setEventModalOpen(true);
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eTitle.trim() || !eStartAt) return;
    await fetch("/api/events", {
      method: editingEvent ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: editingEvent?.id,
        title: eTitle.trim(),
        category: eCategory,
        startAt: eAllDay ? eStartAt.split("T")[0] : eStartAt,
        endAt: eAllDay ? null : eEndAt || null,
        allDay: eAllDay,
        location: eLocation,
        description: eDesc,
        isPinned: ePinned,
      }),
    });
    setEventModalOpen(false);
    await onRefresh();
  };

  const handleDeleteEvent = async () => {
    if (!editingEvent) return;
    await fetch(`/api/events?id=${editingEvent.id}`, { method: "DELETE" });
    setEventModalOpen(false);
    await onRefresh();
  };

  const handleActivateTemplate = async (id: string) => {
    setSelectedTemplateId(id);
    await fetch("/api/timetable", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "activate_template", id }),
    });
    await onRefresh();
  };

  const handleCreateTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTplName.trim()) return;
    const res = await fetch("/api/timetable", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "template",
        name: newTplName.trim(),
        isActive: true,
      }),
    });
    const created = await res.json();
    setSelectedTemplateId(created.id);
    setNewTplName("");
    setNewTplOpen(false);
    await onRefresh();
  };

  const hours = Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, i) => START_HOUR + i);
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const nowTop = ((nowMinutes - START_HOUR * 60) / 60) * HOUR_HEIGHT;

  return (
    <DeskSpread className="max-w-7xl mx-auto px-6 md:px-10 py-6 md:py-9">
      {/* Unified Header */}
      <header className="flex flex-col xl:flex-row xl:items-end justify-between gap-4 pb-6 hairline-b">
        <div className="flex items-end gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#5B82B8] mb-1">
              Timetable, Exams &amp; Calendar
            </p>
            <h1 className="font-serif text-4xl md:text-5xl text-[#F3EFE6] leading-none">
              {cursor.toLocaleDateString("en-US", {
                month: "long",
                year: "numeric",
              })}
            </h1>
          </div>

          <div className="flex items-center gap-1 pb-1">
            <button
              type="button"
              onClick={() => shiftPeriod(-1)}
              className="p-1.5 rounded-lg bg-[#181715] hover:bg-[#24221F] hairline-all text-[#A8A298] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setCursor(new Date())}
              className="px-2.5 py-1 rounded-lg bg-[#181715] hover:bg-[#24221F] hairline-all font-mono text-[11px] text-[#A8A298] cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => shiftPeriod(1)}
              className="p-1.5 rounded-lg bg-[#181715] hover:bg-[#24221F] hairline-all text-[#A8A298] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Right Controls: View Switcher + Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex p-1 rounded-xl bg-[#181715] hairline-all">
            {(
              [
                { id: "week", label: "Week & Timetable" },
                { id: "month", label: "Month" },
                { id: "agenda", label: "Agenda" },
              ] as const
            ).map((v) => {
              const active = tab === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setTab(v.id)}
                  className="relative px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                >
                  {active && (
                    <motion.span
                      layoutId="sched-view-pill"
                      transition={SPRING_TACTILE}
                      className="absolute inset-0 rounded-lg bg-[#262420] hairline-all"
                    />
                  )}
                  <span className={`relative z-10 ${active ? "text-[#F3EFE6]" : "text-[#9E988E]"}`}>
                    {v.label}
                  </span>
                </button>
              );
            })}
          </div>

          <motion.button
            whileTap={{ scale: 0.96 }}
            transition={SPRING_TACTILE}
            onClick={onOpenAiPlan}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#D99B38]/15 hover:bg-[#D99B38]/25 border border-[#D99B38]/30 text-[#D99B38] text-xs font-medium cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" /> Auto-Plan
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.96 }}
            transition={SPRING_TACTILE}
            onClick={() => openCreateBlock(new Date().getDay(), 9)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1C1B18] hover:bg-[#25231F] hairline-all text-[#F3EFE6] text-xs font-medium cursor-pointer"
          >
            <Clock className="w-3.5 h-3.5 text-[#5B82B8]" /> + Time Block
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.96 }}
            transition={SPRING_TACTILE}
            onClick={() => openCreateEvent()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E05A47] text-[#111110] text-xs font-semibold hover:bg-[#EA6A57] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Event / Exam
          </motion.button>
        </div>
      </header>

      {/* WEEK & TIMETABLE COMBINED VIEW */}
      {tab === "week" && (
        <>
          {/* Template Switcher + Task Slot Strip */}
          <div className="py-3.5 hairline-b flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#6E6961]">
                Template:
              </span>
              {data.timetableTemplates.map((tpl) => {
                const active = tpl.id === currentTemplateId;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleActivateTemplate(tpl.id)}
                    className={`px-3 py-1 rounded-lg text-xs transition-colors cursor-pointer ${
                      active
                        ? "bg-[#262420] text-[#F3EFE6] hairline-all"
                        : "text-[#9E988E] hover:text-[#F3EFE6]"
                    }`}
                  >
                    {tpl.name}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setNewTplOpen(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs text-[#5B82B8] hover:bg-[#5B82B8]/10 cursor-pointer"
              >
                <Layers className="w-3 h-3" /> New
              </button>
            </div>

            {unscheduledTasks.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto max-w-full">
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#6E6961] shrink-0">
                  Slot Task:
                </span>
                {unscheduledTasks.slice(0, 4).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => openCreateBlock(new Date().getDay(), 10, t.id)}
                    className="px-2.5 py-1 rounded-lg bg-[#181715] hover:bg-[#24221F] hairline-all text-[11px] text-[#A8A298] hover:text-[#F3EFE6] whitespace-nowrap cursor-pointer"
                  >
                    + {t.title}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 7-Day Unified Hourly Grid */}
          <div className="mt-5 rounded-2xl bg-[#151412] hairline-all overflow-x-auto">
            <div className="min-w-[900px]">
              {/* Day Column Headers */}
              <div className="grid grid-cols-[68px_repeat(7,1fr)] hairline-b bg-[#181715]">
                <div className="py-3 px-2 font-mono text-[10px] text-[#6E6961] text-right">
                  TIME
                </div>
                {weekDays.map((d) => {
                  const isToday = d.dateStr === todayStr;
                  const allDayEvs = data.events.filter(
                    (e) => e.allDay && e.startAt.startsWith(d.dateStr)
                  );
                  const dueTasks = data.tasks.filter(
                    (t) => t.dueAt === d.dateStr && t.status === "todo"
                  );

                  return (
                    <div
                      key={d.dateStr}
                      className={`py-2.5 px-2.5 hairline-l ${
                        isToday ? "border-t-2 border-t-[#D99B38] bg-[#1C1B18]" : ""
                      }`}
                    >
                      <div className="flex items-baseline justify-between">
                        <span
                          className={`font-mono text-[10px] uppercase tracking-[0.12em] ${
                            isToday ? "text-[#D99B38]" : "text-[#9E988E]"
                          }`}
                        >
                          {d.short}
                        </span>
                        <span
                          className={`font-serif text-xl tabular-nums ${
                            isToday ? "text-[#D99B38]" : "text-[#F3EFE6]"
                          }`}
                        >
                          {d.date.getDate()}
                        </span>
                      </div>

                      {(allDayEvs.length > 0 || dueTasks.length > 0) && (
                        <div className="mt-1.5 space-y-1">
                          {allDayEvs.map((ev) => (
                            <button
                              key={ev.id}
                              type="button"
                              onClick={() => openEditEvent(ev)}
                              className="w-full text-left px-1.5 py-0.5 rounded text-[10px] bg-[#E05A47]/15 text-[#E05A47] truncate cursor-pointer"
                            >
                              {ev.title}
                            </button>
                          ))}
                          {dueTasks.slice(0, 2).map((t) => (
                            <div
                              key={t.id}
                              className="px-1.5 py-0.5 rounded text-[10px] bg-[#D99B38]/10 text-[#D99B38] truncate"
                            >
                              Due: {t.title}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Hourly Body */}
              <div className="relative grid grid-cols-[68px_repeat(7,1fr)]">
                {/* Hour Labels */}
                <div>
                  {hours.map((h) => (
                    <div
                      key={h}
                      style={{ height: HOUR_HEIGHT }}
                      className="pr-2.5 pt-1 text-right font-mono text-[10px] text-[#6E6961] tabular-nums hairline-b"
                    >
                      {String(h).padStart(2, "0")}:00
                    </div>
                  ))}
                </div>

                {/* Day Columns */}
                {weekDays.map((d) => {
                  const isToday = d.dateStr === todayStr;
                  const dayBlocks = templateBlocks.filter(
                    (b) =>
                      (b.specificDate && b.specificDate === d.dateStr) ||
                      (!b.specificDate && b.dayOfWeek === d.dow)
                  );
                  const dayEvents = data.events.filter((e) =>
                    e.startAt.startsWith(d.dateStr)
                  );
                  const positioned = layoutDayItems(dayBlocks, dayEvents);

                  return (
                    <div
                      key={d.dateStr}
                      className={`relative hairline-l ${isToday ? "bg-[#171614]" : ""}`}
                      style={{ height: hours.length * HOUR_HEIGHT }}
                    >
                      {/* Hour Slots */}
                      {hours.map((h) => (
                        <div
                          key={h}
                          onClick={() => openCreateBlock(d.dow, h)}
                          style={{ height: HOUR_HEIGHT }}
                          className="hairline-b hover:bg-[#1E1D1A]/60 transition-colors cursor-pointer"
                        />
                      ))}

                      {/* Live Current-Time Line */}
                      {isToday && nowTop >= 0 && nowTop <= hours.length * HOUR_HEIGHT && (
                        <div
                          style={{ top: nowTop }}
                          className="pointer-events-none absolute left-0 right-0 z-20 flex items-center"
                        >
                          <span className="w-2 h-2 -ml-1 rounded-full bg-[#E05A47]" />
                          <div className="flex-1 h-[1.5px] bg-[#E05A47]/75" />
                        </div>
                      )}

                      {/* Collision-Free Positioned Items */}
                      {positioned.map((item) => {
                        const top =
                          ((item.startMin - START_HOUR * 60) / 60) * HOUR_HEIGHT + 1;
                        const height = Math.max(
                          ((item.endMin - item.startMin) / 60) * HOUR_HEIGHT - 3,
                          24
                        );
                        const widthPct = 100 / item.totalCols;
                        const leftPct = item.col * widthPct;

                        return (
                          <motion.button
                            key={item.id}
                            type="button"
                            layout
                            whileHover={{ scale: 1.01, zIndex: 25 }}
                            transition={SPRING_TACTILE}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (item.kind === "block" && item.rawBlock) {
                                openEditBlock(item.rawBlock);
                              } else if (item.kind === "event" && item.rawEvent) {
                                openEditEvent(item.rawEvent);
                              }
                            }}
                            style={{
                              top,
                              height,
                              left: `calc(${leftPct}% + 3px)`,
                              width: `calc(${widthPct}% - 6px)`,
                              backgroundColor: `${item.color}1E`,
                              borderLeft: `3px solid ${item.color}`,
                            }}
                            className="absolute rounded-lg px-2 py-1 text-left overflow-hidden border border-white/5 hover:border-white/20 transition-colors cursor-pointer"
                          >
                            <p className="text-[11px] font-medium text-[#F3EFE6] leading-tight truncate">
                              {item.title}
                            </p>
                            {height >= 38 && (
                              <p className="font-mono text-[9px] text-[#A8A298] tabular-nums mt-0.5 truncate">
                                {item.subtitle}
                              </p>
                            )}
                          </motion.button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </>
      )}

      {/* MONTH VIEW */}
      {tab === "month" && (
        <div className="mt-6 rounded-2xl bg-[#151412] hairline-all overflow-hidden">
          <div className="grid grid-cols-7 hairline-b bg-[#181715]">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <div
                key={d}
                className="py-2.5 px-3 font-mono text-[10px] uppercase tracking-[0.14em] text-[#9E988E]"
              >
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7">
            {monthDays.map((cell) => {
              const dayEvents = data.events.filter((e) =>
                e.startAt.startsWith(cell.dateStr)
              );
              const dayTasks = data.tasks.filter(
                (t) => t.dueAt === cell.dateStr && t.status === "todo"
              );
              const isToday = cell.dateStr === todayStr;

              return (
                <div
                  key={cell.dateStr}
                  onClick={() => openCreateEvent(cell.dateStr)}
                  className={`min-h-[112px] p-2 hairline-b hairline-r hover:bg-[#1C1B18] transition-colors cursor-pointer ${
                    !cell.inMonth ? "opacity-40" : ""
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span
                      className={`font-mono text-xs tabular-nums w-6 h-6 flex items-center justify-center rounded-full ${
                        isToday
                          ? "bg-[#E05A47] text-[#111110] font-bold"
                          : "text-[#A8A298]"
                      }`}
                    >
                      {cell.date.getDate()}
                    </span>
                  </div>

                  <div className="space-y-1">
                    {dayEvents.map((ev) => {
                      const col = getEventColor(ev.category);
                      return (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditEvent(ev);
                          }}
                          style={{
                            backgroundColor: `${col}22`,
                            borderLeft: `2px solid ${col}`,
                          }}
                          className="w-full text-left px-1.5 py-0.5 rounded text-[11px] text-[#F3EFE6] truncate hover:brightness-110 cursor-pointer"
                        >
                          {ev.title}
                        </button>
                      );
                    })}
                    {dayTasks.map((t) => (
                      <div
                        key={t.id}
                        className="px-1.5 py-0.5 rounded text-[10px] text-[#D99B38] bg-[#D99B38]/10 truncate"
                      >
                        • {t.title}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* AGENDA VIEW */}
      {tab === "agenda" && (
        <div className="mt-6 max-w-3xl">
          {agendaItems.length === 0 ? (
            <p className="text-sm text-[#6E6961] py-8">
              No upcoming events or exams scheduled.
            </p>
          ) : (
            <StaggerList className="space-y-3">
              {agendaItems.map((ev) => {
                const col = getEventColor(ev.category);
                return (
                  <StaggerItem key={ev.id}>
                    <div
                      onClick={() => openEditEvent(ev)}
                      className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-[#161513] hover:bg-[#1C1B18] hairline-all transition-colors cursor-pointer"
                      style={{ borderLeft: `3px solid ${col}` }}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-base font-medium text-[#F3EFE6]">
                            {ev.title}
                          </span>
                          {ev.isPinned && <Pin className="w-3.5 h-3.5 text-[#E05A47]" />}
                        </div>
                        <div className="flex items-center gap-3 mt-1 font-mono text-xs text-[#9E988E]">
                          <span>{ev.startAt.replace("T", " · ")}</span>
                          {ev.location && (
                            <span className="flex items-center gap-1">
                              <MapPin className="w-3 h-3" /> {ev.location}
                            </span>
                          )}
                        </div>
                      </div>
                      <span
                        style={{ color: col, backgroundColor: `${col}1F` }}
                        className="font-mono text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-lg shrink-0"
                      >
                        {ev.category}
                      </span>
                    </div>
                  </StaggerItem>
                );
              })}
            </StaggerList>
          )}
        </div>
      )}

      {/* Timetable Block Modal */}
      <ModalSheet open={blockModalOpen} onClose={() => setBlockModalOpen(false)}>
        <form onSubmit={handleSaveBlock} className="p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-3xl text-[#F3EFE6]">
              {editingBlock ? "Edit Time Block" : "New Time Block"}
            </h2>
            {editingBlock && (
              <button
                type="button"
                onClick={handleDeleteBlock}
                className="p-2 rounded-lg text-[#E05A47] hover:bg-[#E05A47]/15 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>

          <input
            autoFocus
            required
            value={bTitle}
            onChange={(e) => setBTitle(e.target.value)}
            placeholder="e.g., Deep Work, Lecture, Study..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#111110] hairline-all text-sm text-[#F3EFE6] focus:outline-none focus:border-[#D99B38]"
          />

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-mono text-[10px] uppercase text-[#9E988E] mb-1.5">
                Day
              </label>
              <select
                disabled={!editingBlock && bRepeatAll}
                value={bDay}
                onChange={(e) => setBDay(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-xl bg-[#111110] hairline-all text-sm text-[#F3EFE6] disabled:opacity-45"
              >
                {weekDays.map((d) => (
                  <option key={d.dow} value={d.dow}>
                    {d.full}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-[#9E988E] mb-1.5">
                Start
              </label>
              <input
                type="time"
                value={bStart}
                onChange={(e) => setBStart(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#111110] hairline-all text-sm text-[#F3EFE6] font-mono"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-[#9E988E] mb-1.5">
                End
              </label>
              <input
                type="time"
                value={bEnd}
                onChange={(e) => setBEnd(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#111110] hairline-all text-sm text-[#F3EFE6] font-mono"
              />
            </div>
          </div>

          {!editingBlock && (
            <label className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#141311] hairline-all cursor-pointer">
              <div>
                <p className="text-xs font-medium text-[#F3EFE6]">
                  Repeat for all 7 days
                </p>
                <p className="font-mono text-[10px] text-[#6E6961]">
                  Adds this block to Monday through Sunday
                </p>
              </div>
              <input
                type="checkbox"
                checked={bRepeatAll}
                onChange={(e) => setBRepeatAll(e.target.checked)}
                className="accent-[#D99B38] w-4 h-4 cursor-pointer"
              />
            </label>
          )}

          <div className="flex flex-wrap gap-2">
            {BLOCK_CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setBCategory(c.id);
                  setBColor(c.color);
                }}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs hairline-all cursor-pointer ${
                  bCategory === c.id
                    ? "bg-[#24221F] text-[#F3EFE6] border-white/25"
                    : "bg-[#141311] text-[#9E988E]"
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: c.color }}
                />
                {c.label}
              </button>
            ))}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setBlockModalOpen(false)}
              className="px-4 py-2 text-xs text-[#9E988E] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#D99B38] text-[#111110] text-xs font-semibold cursor-pointer"
            >
              {editingBlock ? "Save Changes" : "Add to Timetable"}
            </button>
          </div>
        </form>
      </ModalSheet>

      {/* Event / Exam Modal */}
      <ModalSheet open={eventModalOpen} onClose={() => setEventModalOpen(false)}>
        <form onSubmit={handleSaveEvent} className="p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-3xl text-[#F3EFE6]">
              {editingEvent ? "Edit Event" : "New Event / Exam"}
            </h2>
            {editingEvent && (
              <button
                type="button"
                onClick={handleDeleteEvent}
                className="p-2 rounded-lg text-[#E05A47] hover:bg-[#E05A47]/15 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>

          <input
            autoFocus
            required
            value={eTitle}
            onChange={(e) => setETitle(e.target.value)}
            placeholder="e.g., Operating Systems Final Exam..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#111110] hairline-all text-sm text-[#F3EFE6] focus:outline-none focus:border-[#E05A47]"
          />

          <div className="flex flex-wrap gap-2">
            {EVENT_CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setECategory(c.id)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs hairline-all cursor-pointer ${
                  eCategory === c.id
                    ? "bg-[#262420] text-[#F3EFE6] border-white/25"
                    : "bg-[#141311] text-[#9E988E]"
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: c.color }}
                />
                {c.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-mono text-[10px] uppercase text-[#9E988E] mb-1.5">
                Start
              </label>
              <input
                type={eAllDay ? "date" : "datetime-local"}
                required
                value={eAllDay ? eStartAt.split("T")[0] : eStartAt}
                onChange={(e) => setEStartAt(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#111110] hairline-all text-xs font-mono text-[#F3EFE6]"
              />
            </div>
            {!eAllDay && (
              <div>
                <label className="block font-mono text-[10px] uppercase text-[#9E988E] mb-1.5">
                  End (Optional)
                </label>
                <input
                  type="datetime-local"
                  value={eEndAt}
                  onChange={(e) => setEEndAt(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#111110] hairline-all text-xs font-mono text-[#F3EFE6]"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
            <input
              value={eLocation}
              onChange={(e) => setELocation(e.target.value)}
              placeholder="Location or link..."
              className="w-full px-3.5 py-2 rounded-xl bg-[#111110] hairline-all text-sm text-[#F3EFE6]"
            />
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2 text-xs text-[#A8A298] cursor-pointer">
                <input
                  type="checkbox"
                  checked={eAllDay}
                  onChange={(e) => setEAllDay(e.target.checked)}
                />
                All day
              </label>
              <label className="flex items-center gap-2 text-xs text-[#E05A47] cursor-pointer">
                <input
                  type="checkbox"
                  checked={ePinned}
                  onChange={(e) => setEPinned(e.target.checked)}
                />
                Pin countdown
              </label>
            </div>
          </div>

          <textarea
            rows={2}
            value={eDesc}
            onChange={(e) => setEDesc(e.target.value)}
            placeholder="Notes or reminders..."
            className="w-full px-3.5 py-2 rounded-xl bg-[#111110] hairline-all text-sm text-[#F3EFE6]"
          />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEventModalOpen(false)}
              className="px-4 py-2 text-xs text-[#9E988E] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#E05A47] text-[#111110] text-xs font-semibold cursor-pointer"
            >
              {editingEvent ? "Save Event" : "Add Event"}
            </button>
          </div>
        </form>
      </ModalSheet>

      {/* New Template Modal */}
      <ModalSheet
        open={newTplOpen}
        onClose={() => setNewTplOpen(false)}
        maxWidth="max-w-sm"
      >
        <form onSubmit={handleCreateTemplate} className="p-6 space-y-4">
          <h2 className="font-serif text-2xl text-[#F3EFE6]">
            New Timetable Schedule
          </h2>
          <input
            autoFocus
            required
            value={newTplName}
            onChange={(e) => setNewTplName(e.target.value)}
            placeholder="e.g., Semester 6, Exam Week..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#111110] hairline-all text-sm text-[#F3EFE6]"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setNewTplOpen(false)}
              className="px-3 py-2 text-xs text-[#9E988E] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#D99B38] text-[#111110] text-xs font-semibold cursor-pointer"
            >
              Create
            </button>
          </div>
        </form>
      </ModalSheet>
    </DeskSpread>
  );
}
