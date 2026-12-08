"use client";

import React, { useState, useMemo, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Play,
  Plus,
  Pin,
  MapPin,
  ArrowUpRight,
  CalendarClock,
  Sparkles,
} from "lucide-react";
import type {
  WorkspaceData,
  Task,
  NavSection,
} from "@/types/serain";
import {
  DeskSpread,
  StaggerList,
  StaggerItem,
  TactileCheckbox,
  SPRING_TACTILE,
} from "./MotionPrimitives";
import { formatStudyDuration } from "./FocusOverlay";

interface TodayDeskProps {
  data: WorkspaceData;
  onToggleTask: (task: Task) => Promise<void>;
  onQuickTask: (title: string, bucket: "inbox" | "scheduled", dueAt?: string) => Promise<void>;
  onStartFocus: (task: Task) => void;
  onNavigate: (section: NavSection) => void;
  onOpenReview: () => void;
  onOpenAiPlan: () => void;
}

function getCountdownLabel(isoOrDate: string): string {
  const target = new Date(isoOrDate);
  const now = new Date();
  const diffMs = target.getTime() - now.getTime();
  if (diffMs <= 0) return "TODAY";
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  return `${String(days).padStart(2, "0")}d ${String(hours).padStart(2, "0")}h`;
}

export function TodayDesk({
  data,
  onToggleTask,
  onQuickTask,
  onStartFocus,
  onNavigate,
  onOpenReview,
  onOpenAiPlan,
}: TodayDeskProps) {
  const [captureTitle, setCaptureTitle] = useState("");
  const [captureDueToday, setCaptureDueToday] = useState(true);

  const now = new Date();
  const [clock, setClock] = useState<string>("");
  const [dayProgress, setDayProgress] = useState<number>(0);
  const todayStr = now.toISOString().split("T")[0];
  const todayLog = data.dailyLogs.find((l) => l.date === todayStr);

  useEffect(() => {
    const updateClock = () => {
      const d = new Date();
      setClock(
        d.toLocaleTimeString("en-GB", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
      const mins = d.getHours() * 60 + d.getMinutes();
      const start = 6 * 60;
      const end = 23 * 60;
      const pct = Math.max(0, Math.min(100, Math.round(((mins - start) / (end - start)) * 100)));
      setDayProgress(pct);
    };
    updateClock();
    const id = setInterval(updateClock, 1000);
    return () => clearInterval(id);
  }, []);
  const dayOfWeek = now.getDay();
  const dayNum = String(now.getDate()).padStart(2, "0");
  const monthName = now.toLocaleDateString("en-US", { month: "long" });
  const weekdayName = now.toLocaleDateString("en-US", { weekday: "long" });

  // Active timetable template & today's blocks
  const activeTemplate =
    data.timetableTemplates.find((t) => t.isActive) ?? data.timetableTemplates[0];

  const todayBlocks = useMemo(() => {
    if (!activeTemplate) return [];
    return data.timetableBlocks
      .filter(
        (b) =>
          b.templateId === activeTemplate.id &&
          ((b.specificDate && b.specificDate === todayStr) ||
            (!b.specificDate && b.dayOfWeek === dayOfWeek))
      )
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [data.timetableBlocks, activeTemplate, dayOfWeek, todayStr]);

  // Today's events
  const todayEvents = useMemo(() => {
    return data.events
      .filter((e) => e.startAt.startsWith(todayStr))
      .sort((a, b) => a.startAt.localeCompare(b.startAt));
  }, [data.events, todayStr]);

  // Pinned countdowns (future or today)
  const pinnedEvents = useMemo(() => {
    return data.events
      .filter((e) => e.isPinned && e.startAt.split("T")[0] >= todayStr)
      .sort((a, b) => a.startAt.localeCompare(b.startAt))
      .slice(0, 4);
  }, [data.events, todayStr]);

  // Top 3 Priorities (MITs)
  const mitTasks = useMemo(() => {
    return data.tasks
      .filter((t) => t.isMit && (t.status === "todo" || t.completedAt?.startsWith(todayStr)))
      .slice(0, 3);
  }, [data.tasks, todayStr]);

  // Due today or overdue
  const dueTasks = useMemo(() => {
    return data.tasks
      .filter(
        (t) =>
          t.dueAt &&
          t.dueAt <= todayStr &&
          (t.status === "todo" || t.completedAt?.startsWith(todayStr))
      )
      .sort((a, b) => (a.status === b.status ? 0 : a.status === "todo" ? -1 : 1));
  }, [data.tasks, todayStr]);

  const handleCapture = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!captureTitle.trim()) return;
    await onQuickTask(
      captureTitle.trim(),
      captureDueToday ? "scheduled" : "inbox",
      captureDueToday ? todayStr : undefined
    );
    setCaptureTitle("");
  };

  const currentTimeHHMM = `${String(now.getHours()).padStart(2, "0")}:${String(
    now.getMinutes()
  ).padStart(2, "0")}`;

  const currentOrNextBlock = useMemo(() => {
    const active = todayBlocks.find(
      (b) => b.startTime <= currentTimeHHMM && b.endTime > currentTimeHHMM
    );
    if (active) return { mode: "NOW" as const, item: active };
    const upcoming = todayBlocks.find((b) => b.startTime > currentTimeHHMM);
    if (upcoming) return { mode: "NEXT" as const, item: upcoming };
    return null;
  }, [todayBlocks, currentTimeHHMM]);

  const greeting =
    now.getHours() < 12
      ? "Good Morning"
      : now.getHours() < 17
      ? "Good Afternoon"
      : "Good Evening";

  return (
    <DeskSpread className="relative max-w-7xl mx-auto px-6 md:px-10 py-6 md:py-9">
      {/* Broadsheet Masthead Strip */}
      <div className="relative flex flex-wrap items-center justify-between gap-3 pb-4 mb-7 hairline-b">
        <div className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.2em] text-[#9E988E]">
          <span className="text-[#D99B38]">SERAIN</span>
          <span className="text-[#6E6961]">/</span>
          <span>{greeting}</span>
          {todayLog?.energy && (
            <>
              <span className="text-[#6E6961]">/</span>
              <span className="text-[#5B82B8]">Energy: {todayLog.energy}</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden sm:flex items-center gap-2">
            <span className="font-mono text-[10px] text-[#6E6961] tabular-nums">
              DAY {dayProgress}%
            </span>
            <div className="w-20 h-[2px] bg-[#24221F] overflow-hidden rounded-full">
              <div
                className="h-full bg-[#D99B38]/80 transition-all duration-700"
                style={{ width: `${dayProgress}%` }}
              />
            </div>
          </div>
          <span className="font-mono text-xs text-[#F3EFE6] tabular-nums tracking-wider">
            {clock || "--:--:--"}
          </span>
        </div>
      </div>

      {/* Editorial Asymmetric Hero Header */}
      <header className="relative flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 hairline-b">
        <div className="space-y-3">
          <div className="flex items-end gap-5">
            <span className="font-serif text-7xl md:text-[7.25rem] leading-[0.76] translate-y-[2px] tracking-tight text-[#F3EFE6] tabular-nums">
              {dayNum}
            </span>
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#D99B38] mb-1.5">
                {weekdayName} · Command Desk
              </p>
              <h1 className="font-serif italic text-3xl md:text-5xl text-[#A8A298] leading-none">
                {monthName} {now.getFullYear()}
              </h1>
            </div>
          </div>

          {/* Live Current / Next Up Spotlight */}
          {currentOrNextBlock && (
            <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-[#161513] hairline-all">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  currentOrNextBlock.mode === "NOW"
                    ? "bg-[#6B9E78] animate-pulse"
                    : "bg-[#D99B38]"
                }`}
              />
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#9E988E]">
                {currentOrNextBlock.mode}
              </span>
              <span className="text-xs text-[#F3EFE6] font-medium">
                {currentOrNextBlock.item.title}
              </span>
              <span className="font-mono text-[10px] text-[#6E6961] tabular-nums">
                {currentOrNextBlock.item.startTime}–{currentOrNextBlock.item.endTime}
              </span>
            </div>
          )}
        </div>

        {/* Recessed Archival Quick Capture + Daily Review Trigger */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto">
          <form
            onSubmit={handleCapture}
            className="flex items-center gap-2 bg-[#141311] hairline-all rounded-xl px-3.5 py-2.5 flex-1 sm:w-80 shadow-inner focus-within:border-[#D99B38]/60 transition-colors"
          >
            <Plus className="w-4 h-4 text-[#D99B38] shrink-0" />
            <input
              value={captureTitle}
              onChange={(e) => setCaptureTitle(e.target.value)}
              placeholder="Capture task or thought..."
              className="flex-1 bg-transparent text-sm text-[#F3EFE6] placeholder:text-[#6E6961] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setCaptureDueToday(!captureDueToday)}
              className={`px-2 py-0.5 rounded font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer ${
                captureDueToday
                  ? "bg-[#D99B38]/20 text-[#D99B38]"
                  : "bg-[#24221F] text-[#9E988E]"
              }`}
            >
              {captureDueToday ? "Today" : "Inbox"}
            </button>
          </form>

          <motion.button
            whileTap={{ scale: 0.96 }}
            transition={SPRING_TACTILE}
            onClick={onOpenAiPlan}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#D99B38]/15 hover:bg-[#D99B38]/25 border border-[#D99B38]/30 text-xs font-mono uppercase tracking-[0.12em] text-[#D99B38] transition-colors cursor-pointer shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" /> Auto-Plan
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.96 }}
            transition={SPRING_TACTILE}
            onClick={onOpenReview}
            className="px-4 py-2.5 rounded-xl bg-[#1C1B18] hover:bg-[#25231F] hairline-all text-xs font-mono uppercase tracking-[0.12em] text-[#F3EFE6] transition-colors cursor-pointer shrink-0"
          >
            Daily Review
          </motion.button>
        </div>
      </header>

      {/* Asymmetric Two-Column Desk Spread */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pt-8">
        {/* LEFT COLUMN (7/12): Margin-Timeline & Due Tasks */}
        <div className="lg:col-span-7 space-y-10">
          {/* Today's Stream (Timetable + Events) */}
          <section>
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#9E988E]">
                Today&apos;s Stream {activeTemplate ? `· ${activeTemplate.name}` : ""}
              </h2>
              <button
                type="button"
                onClick={() => onNavigate("schedule")}
                className="inline-flex items-center gap-1 font-mono text-[11px] text-[#5B82B8] hover:underline cursor-pointer"
              >
                Edit Schedule <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>

            {todayBlocks.length === 0 && todayEvents.length === 0 ? (
              <div className="py-8 px-5 rounded-2xl bg-[#161513] hairline-all text-sm text-[#6E6961]">
                No timetable blocks or events scheduled for today. Add blocks in{" "}
                <button
                  type="button"
                  onClick={() => onNavigate("schedule")}
                  className="text-[#D99B38] underline cursor-pointer"
                >
                  Schedule
                </button>
                .
              </div>
            ) : (
              <div className="relative pl-2">
                <div className="absolute left-[66px] top-2 bottom-2 w-px bg-[rgba(243,239,230,0.08)]" />
                <StaggerList className="space-y-3">
                  {todayEvents.map((ev) => {
                    const timeStr = ev.allDay
                      ? "ALL DAY"
                      : ev.startAt.split("T")[1]?.slice(0, 5) || "09:00";
                    return (
                      <StaggerItem key={ev.id}>
                        <div className="flex items-start gap-5 group">
                          <span className="w-12 text-right font-mono text-xs text-[#E05A47] tabular-nums pt-2.5 shrink-0">
                            {timeStr}
                          </span>
                          <div className="relative flex-1 rounded-xl bg-[#191715] border border-[#E05A47]/25 px-4 py-3 hover:border-[#E05A47]/50 transition-colors">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-medium text-[#F3EFE6]">
                                {ev.title}
                              </span>
                              <span className="font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-[#E05A47]/15 text-[#E05A47]">
                                {ev.category}
                              </span>
                            </div>
                            {ev.location && (
                              <p className="mt-1 flex items-center gap-1 text-xs text-[#9E988E]">
                                <MapPin className="w-3 h-3" /> {ev.location}
                              </p>
                            )}
                          </div>
                        </div>
                      </StaggerItem>
                    );
                  })}

                  {todayBlocks.map((block) => (
                    <StaggerItem key={block.id}>
                      <div className="flex items-start gap-5">
                        <span className="w-12 text-right font-mono text-xs text-[#9E988E] tabular-nums pt-2.5 shrink-0">
                          {block.startTime}
                        </span>
                        <div
                          className="relative flex-1 rounded-xl bg-[#181715] hairline-all px-4 py-3 hover:bg-[#1E1D1A] transition-colors"
                          style={{
                            borderLeftWidth: "3px",
                            borderLeftColor: block.color,
                          }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm text-[#F3EFE6]">
                              {block.title}
                            </span>
                            <span className="font-mono text-[11px] text-[#6E6961] tabular-nums">
                              {block.startTime} – {block.endTime}
                            </span>
                          </div>
                        </div>
                      </div>
                    </StaggerItem>
                  ))}
                </StaggerList>
              </div>
            )}
          </section>

          {/* Due Today & Overdue Tasks */}
          <section className="pt-6 hairline-t">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#9E988E]">
                Due Today &amp; Overdue ({dueTasks.filter((t) => t.status === "todo").length})
              </h2>
              <button
                type="button"
                onClick={() => onNavigate("tasks")}
                className="inline-flex items-center gap-1 font-mono text-[11px] text-[#D99B38] hover:underline cursor-pointer"
              >
                Action Hub <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>

            {dueTasks.length === 0 ? (
              <p className="text-sm text-[#6E6961] italic py-4">
                Nothing due today. Check your General backlog or Inbox.
              </p>
            ) : (
              <div className="divide-y divide-[rgba(243,239,230,0.06)]">
                <AnimatePresence initial={false}>
                  {dueTasks.map((task) => {
                    const isOverdue = task.dueAt && task.dueAt < todayStr && task.status === "todo";
                    return (
                      <motion.div
                        key={task.id}
                        layout
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2 }}
                        className="group flex items-center justify-between gap-3 py-3"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <TactileCheckbox
                            checked={task.status === "done"}
                            onChange={() => onToggleTask(task)}
                            accentColor={isOverdue ? "#E05A47" : "#D99B38"}
                          />
                          <span
                            className={`text-sm truncate transition-all duration-200 ${
                              task.status === "done"
                                ? "line-through text-[#6E6961]"
                                : "text-[#F3EFE6]"
                            }`}
                          >
                            {task.title}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {isOverdue && (
                            <span className="font-mono text-[10px] uppercase px-1.5 py-0.5 rounded bg-[#E05A47]/15 text-[#E05A47]">
                              Overdue
                            </span>
                          )}
                          {task.estimatedMinutes && (
                            <span className="font-mono text-[11px] text-[#6E6961] tabular-nums">
                              {task.estimatedMinutes}m
                            </span>
                          )}
                          {task.status === "todo" && (
                            <button
                              type="button"
                              onClick={() => onStartFocus(task)}
                              title="Start Focus Timer"
                              className="opacity-0 group-hover:opacity-100 p-1.5 rounded-md bg-[#24221F] hover:bg-[#D99B38]/20 text-[#D99B38] transition-all cursor-pointer"
                            >
                              <Play className="w-3 h-3 fill-current" />
                            </button>
                          )}
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            )}
          </section>
        </div>

        {/* RIGHT COLUMN (5/12): Pulse Strip, MIT Folio, Exam Radar */}
        <div className="lg:col-span-5 space-y-8">
          {/* Workspace Pulse Telemetry Strip */}
          <section className="rounded-2xl bg-[#161513] hairline-all overflow-hidden">
            <div className="grid grid-cols-3 divide-x divide-[rgba(243,239,230,0.08)] text-center">
              <div className="py-3.5 px-2">
                <p className="font-serif text-2xl text-[#D99B38] tabular-nums leading-none">
                  {formatStudyDuration(data.currentUser?.studiedSeconds ?? 0)}
                </p>
                <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#6E6961] mt-1.5">
                  Studied Time
                </p>
              </div>
              <div className="py-3.5 px-2">
                <p className="font-serif text-2xl text-[#6B9E78] tabular-nums leading-none">
                  {data.tasks.filter((t) => t.status === "done").length}
                </p>
                <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#6E6961] mt-1.5">
                  Tasks Done
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("syllabus")}
                className="py-3.5 px-2 hover:bg-[#1C1B18] transition-colors cursor-pointer"
              >
                <p className="font-serif text-2xl text-[#5B82B8] tabular-nums leading-none">
                  {data.syllabusTopics.length > 0
                    ? `${Math.round(
                        (data.syllabusTopics.filter((t) => t.status === "mastered").length /
                          data.syllabusTopics.length) *
                          100
                      )}%`
                    : "0%"}
                </p>
                <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#6E6961] mt-1.5">
                  Syllabus
                </p>
              </button>
            </div>
          </section>

          {/* Top 3 Priorities Folio */}
          <section className="rounded-2xl bg-[#161513] hairline-all p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-serif text-2xl text-[#F3EFE6]">
                Top Priorities
              </h2>
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#D99B38]">
                MIT · Max 3
              </span>
            </div>

            {mitTasks.length === 0 ? (
              <p className="text-xs text-[#6E6961] py-3">
                Star up to 3 tasks in Action Hub to pin your non-negotiables here.
              </p>
            ) : (
              <div className="space-y-3">
                {mitTasks.map((task, idx) => (
                  <motion.div
                    key={task.id}
                    layout
                    className="group flex items-start justify-between gap-3 p-3 rounded-xl bg-[#1D1C19] hairline-all"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="font-mono text-[11px] text-[#D99B38] pt-0.5 tabular-nums">
                        0{idx + 1}
                      </span>
                      <div className="pt-0.5">
                        <TactileCheckbox
                          checked={task.status === "done"}
                          onChange={() => onToggleTask(task)}
                        />
                      </div>
                      <div className="min-w-0">
                        <p
                          className={`text-sm leading-snug ${
                            task.status === "done"
                              ? "line-through text-[#6E6961]"
                              : "text-[#F3EFE6]"
                          }`}
                        >
                          {task.title}
                        </p>
                        {task.estimatedMinutes && (
                          <span className="font-mono text-[10px] text-[#6E6961]">
                            Est. {task.estimatedMinutes}m
                          </span>
                        )}
                      </div>
                    </div>

                    {task.status === "todo" && (
                      <button
                        type="button"
                        onClick={() => onStartFocus(task)}
                        className="p-1.5 rounded-lg bg-[#262420] hover:bg-[#D99B38]/20 text-[#D99B38] transition-colors cursor-pointer shrink-0"
                        title="Focus on this priority"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                      </button>
                    )}
                  </motion.div>
                ))}
              </div>
            )}
          </section>

          {/* Pinned Exam & Deadline Radar */}
          <section className="rounded-2xl bg-[#161513] hairline-all p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-serif text-2xl text-[#F3EFE6] flex items-center gap-2">
                Upcoming Radar
              </h2>
              <button
                type="button"
                onClick={() => onNavigate("schedule")}
                className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#E05A47] hover:underline cursor-pointer"
              >
                Schedule →
              </button>
            </div>

            {pinnedEvents.length === 0 ? (
              <p className="text-xs text-[#6E6961] py-2">
                Pin an exam or major deadline in the Calendar to track its countdown here.
              </p>
            ) : (
              <div className="space-y-2.5">
                {pinnedEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#1C1A18] hairline-all"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <Pin className="w-3 h-3 text-[#E05A47] shrink-0" />
                        <p className="text-sm text-[#F3EFE6] truncate">
                          {ev.title}
                        </p>
                      </div>
                      <p className="font-mono text-[10px] text-[#9E988E] mt-0.5 flex items-center gap-1.5">
                        <CalendarClock className="w-3 h-3" />
                        {ev.startAt.replace("T", " · ")}
                      </p>
                    </div>
                    <span className="font-mono text-xs font-medium text-[#E05A47] bg-[#E05A47]/12 px-2.5 py-1 rounded-lg tabular-nums shrink-0">
                      {getCountdownLabel(ev.startAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

        </div>
      </div>
    </DeskSpread>
  );
}
