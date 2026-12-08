"use client";

import React, { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Compass,
  CalendarDays,
  CheckSquare,
  GraduationCap,
  Search,
  Timer,
  Keyboard,
  User,
} from "lucide-react";
import type { NavSection, Task, WorkspaceData } from "@/types/serain";
import { ModalSheet, SPRING_TACTILE } from "./MotionPrimitives";
import { CommandPalette } from "./CommandPalette";
import { DailyReviewDrawer } from "./DailyReviewDrawer";
import { TodayDesk } from "./TodayDesk";
import { ScheduleView } from "./ScheduleView";
import { ActionHubView } from "./ActionHubView";
import { SyllabusView } from "./SyllabusView";
import { FocusOverlay } from "./FocusOverlay";
import { AiPlannerDrawer } from "./AiPlannerDrawer";
import { AuthModal } from "./AuthModal";

interface SerainAppProps {
  initialData: WorkspaceData;
}

const NAV_ITEMS: {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
}[] = [
  { id: "desk", label: "Desk", icon: Compass, accent: "#D99B38" },
  { id: "schedule", label: "Schedule", icon: CalendarDays, accent: "#5B82B8" },
  { id: "tasks", label: "Tasks", icon: CheckSquare, accent: "#D99B38" },
  { id: "syllabus", label: "Syllabus", icon: GraduationCap, accent: "#5B82B8" },
];

export function SerainApp({ initialData }: SerainAppProps) {
  const [data, setData] = useState<WorkspaceData>(initialData);
  const [section, setSection] = useState<NavSection>("desk");
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [focusTask, setFocusTask] = useState<Task | null>(null);
  const [focusOpen, setFocusOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [aiPlanOpen, setAiPlanOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);

  const refresh = useCallback(async () => {
    const res = await fetch("/api/bootstrap", { cache: "no-store" });
    if (res.ok) {
      const json = await res.json();
      setData(json);
    }
  }, []);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
        return;
      }
      if (e.key === "Escape") {
        setPaletteOpen(false);
        setReviewOpen(false);
        setShortcutsOpen(false);
        return;
      }

      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (e.key === "?") {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
      } else if (e.key === "1") setSection("desk");
      else if (e.key === "2") setSection("schedule");
      else if (e.key === "3") setSection("tasks");
      else if (e.key === "4") setSection("syllabus");
      else if (e.key.toLowerCase() === "f" && !e.ctrlKey && !e.metaKey) {
        setFocusTask(null);
        setFocusOpen(true);
      } else if (e.key.toLowerCase() === "r" && !e.ctrlKey && !e.metaKey) {
        setReviewOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleToggleTask = async (task: Task) => {
    if (!data.currentUser) {
      setAuthOpen(true);
      return;
    }
    const nextStatus = task.status === "done" ? "todo" : "done";
    // Optimistic update
    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === task.id
          ? {
              ...t,
              status: nextStatus,
              completedAt: nextStatus === "done" ? new Date().toISOString() : null,
            }
          : t
      ),
    }));

    await fetch("/api/tasks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: task.id, status: nextStatus }),
    });
    await refresh();
  };

  const handleToggleMit = async (task: Task) => {
    if (!data.currentUser) {
      setAuthOpen(true);
      return;
    }
    await fetch("/api/tasks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: task.id, isMit: !task.isMit }),
    });
    await refresh();
  };

  const handleQuickTask = async (
    title: string,
    bucket: "inbox" | "scheduled",
    dueAt?: string
  ) => {
    if (!data.currentUser) {
      setAuthOpen(true);
      return;
    }
    await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, bucket, dueAt: dueAt || null }),
    });
    await refresh();
  };

  const handleRollover = async (ids: string[], targetDate: string) => {
    if (!data.currentUser) {
      setAuthOpen(true);
      return;
    }
    await fetch("/api/tasks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "rollover", ids, targetDate }),
    });
    await refresh();
  };

  const handleLogStudyTime = async (seconds: number, taskId?: string) => {
    if (!data.currentUser) {
      setAuthOpen(true);
      return;
    }
    await fetch("/api/study-time", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ seconds, taskId }),
    });
    await refresh();
  };

  const handleSaveDailyLog = async (payload: {
    date: string;
    energy?: string;
    reflection?: string;
    scratchpad?: string;
  }) => {
    if (!data.currentUser) {
      setAuthOpen(true);
      return;
    }
    await fetch("/api/daily-log", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    await refresh();
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#111110] text-[#F3EFE6]">
      {/* Slender Left Navigation Rail (Desktop) */}
      <aside className="hidden md:flex flex-col items-center justify-between w-[64px] shrink-0 py-6 hairline-r bg-[#131210] sticky top-0 h-screen z-30">
        {/* Bespoke Brand Mark */}
        <button
          type="button"
          onClick={() => setSection("desk")}
          className="group flex flex-col items-center gap-1 cursor-pointer"
          title="Serain — Second Brain & Time OS"
        >
          <div className="w-9 h-9 rounded-xl bg-[#1D1C19] hairline-all flex items-center justify-center group-hover:border-[#D99B38]/60 transition-colors">
            <span className="font-serif italic text-xl text-[#D99B38]">S</span>
          </div>
        </button>

        {/* Nav Icons */}
        <nav className="flex flex-col items-center gap-2.5 w-full px-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                title={item.label}
                aria-label={item.label}
                onClick={() => setSection(item.id)}
                className="relative w-10 h-10 rounded-xl flex items-center justify-center transition-colors cursor-pointer group"
              >
                {active && (
                  <motion.span
                    layoutId="rail-active-pill"
                    transition={SPRING_TACTILE}
                    className="absolute inset-0 rounded-xl bg-[#1E1D1A] hairline-all"
                  />
                )}
                <Icon
                  className={`relative z-10 w-[18px] h-[18px] transition-colors ${
                    active
                      ? "text-[#D99B38]"
                      : "text-[#6E6961] group-hover:text-[#F3EFE6]"
                  }`}
                />
              </button>
            );
          })}
        </nav>

        {/* Bottom Focus, Account & Shortcuts Triggers */}
        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={() => setAuthOpen(true)}
            title={
              data.currentUser
                ? `Signed in as @${data.currentUser.username}`
                : "Sign In / Register"
            }
            className="w-10 h-10 rounded-xl bg-[#1C1B18] hover:bg-[#262420] hairline-all flex items-center justify-center transition-colors cursor-pointer"
          >
            {data.currentUser ? (
              <span
                className="w-6 h-6 rounded-full flex items-center justify-center font-serif text-sm text-[#111110]"
                style={{ backgroundColor: data.currentUser.avatarColor }}
              >
                {data.currentUser.username[0].toUpperCase()}
              </span>
            ) : (
              <User className="w-4 h-4 text-[#9E988E]" />
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setFocusTask(null);
              setFocusOpen(true);
            }}
            title="Open Focus Timer (F)"
            className="w-10 h-10 rounded-xl bg-[#1C1B18] hover:bg-[#262420] hairline-all flex items-center justify-center text-[#D99B38] transition-colors cursor-pointer"
          >
            <Timer className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setShortcutsOpen(true)}
            title="Keyboard Shortcuts (?)"
            className="w-10 h-8 rounded-lg hover:bg-[#1C1B18] flex items-center justify-center text-[#6E6961] hover:text-[#A8A298] transition-colors cursor-pointer"
          >
            <Keyboard className="w-3.5 h-3.5" />
          </button>
        </div>
      </aside>

      {/* Mobile Bottom Dock */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#141311]/95 backdrop-blur-md hairline-t flex items-center justify-around py-2 px-2">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-lg ${
                active ? "text-[#D99B38]" : "text-[#6E6961]"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="font-mono text-[9px]">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Full-screen slow ambient hero gradient */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            "radial-gradient(110% 75% at 18% 0%, rgba(217, 155, 56, 0.08) 0%, rgba(91, 130, 184, 0.025) 48%, rgba(17, 17, 16, 0) 85%)",
        }}
      />

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 pb-20 md:pb-12 relative z-10">
        {!data.currentUser && (
          <div className="bg-[#181715]/95 backdrop-blur-md hairline-b px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <p className="font-mono text-[11px] text-[#A8A298]">
              <span className="text-[#E05A47] uppercase tracking-wider mr-2">
                Signed Out
              </span>
              Nothing is saved locally or to your account until you sign in.
            </p>
            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              className="px-3.5 py-1.5 rounded-lg bg-[#D99B38] text-[#111110] text-xs font-semibold hover:bg-[#E3A846] cursor-pointer"
            >
              Sign In / Create Account
            </button>
          </div>
        )}
        {/* Floating Command Pill (Top Right) */}
        <div className="fixed bottom-16 right-4 md:bottom-6 md:right-8 z-30">
          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.96 }}
            transition={SPRING_TACTILE}
            onClick={() => setPaletteOpen(true)}
            className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-full bg-[#1C1B18]/90 backdrop-blur-md hairline-all shadow-xl text-xs text-[#A8A298] hover:text-[#F3EFE6] cursor-pointer"
          >
            <Search className="w-3.5 h-3.5 text-[#D99B38]" />
            <span>Quick Capture</span>
            <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#282622] text-[#9E988E]">
              Ctrl K
            </kbd>
          </motion.button>
        </div>

        <AnimatePresence mode="wait">
          {section === "desk" && (
            <TodayDesk
              key="desk"
              data={data}
              onToggleTask={handleToggleTask}
              onQuickTask={handleQuickTask}
              onStartFocus={(t) => {
                setFocusTask(t);
                setFocusOpen(true);
              }}
              onNavigate={setSection}
              onOpenReview={() => setReviewOpen(true)}
              onOpenAiPlan={() => setAiPlanOpen(true)}
            />
          )}

          {section === "schedule" && (
            <ScheduleView
              key="schedule"
              data={data}
              onRefresh={refresh}
              onOpenAiPlan={() => setAiPlanOpen(true)}
            />
          )}

          {section === "tasks" && (
            <ActionHubView
              key="tasks"
              data={data}
              onRefresh={refresh}
              onToggleTask={handleToggleTask}
              onToggleMit={handleToggleMit}
              onStartFocus={(t) => {
                setFocusTask(t);
                setFocusOpen(true);
              }}
              onOpenAiPlan={() => setAiPlanOpen(true)}
            />
          )}

          {section === "syllabus" && (
            <SyllabusView
              key="syllabus"
              data={data}
              onRefresh={refresh}
              onQuickTask={handleQuickTask}
              onOpenAuth={() => setAuthOpen(true)}
            />
          )}
        </AnimatePresence>
      </main>

      {/* Modals & Drawers */}
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        data={data}
        onNavigate={setSection}
        onQuickTask={handleQuickTask}
      />

      <DailyReviewDrawer
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
        data={data}
        onRolloverTasks={handleRollover}
        onToggleMit={handleToggleMit}
        onSaveDailyLog={handleSaveDailyLog}
      />

      <FocusOverlay
        open={focusOpen}
        task={focusTask}
        totalStudiedSeconds={data.currentUser?.studiedSeconds ?? 0}
        onClose={() => setFocusOpen(false)}
        onLogStudyTime={handleLogStudyTime}
      />

      <AiPlannerDrawer
        open={aiPlanOpen}
        onClose={() => setAiPlanOpen(false)}
        onApplied={refresh}
      />

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        currentUser={data.currentUser}
        onAuthChanged={refresh}
      />

      {/* Keyboard Shortcuts Cheat-Sheet */}
      <ModalSheet
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
        maxWidth="max-w-md"
      >
        <div className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-3xl text-[#F3EFE6]">
              Keyboard Shortcuts
            </h2>
            <span className="font-mono text-[10px] text-[#6E6961]">ESC</span>
          </div>
          <div className="space-y-2 text-sm">
            {[
              { keys: "Ctrl + K", desc: "Command Palette & Quick Capture" },
              { keys: "1 – 4", desc: "Switch Desk, Schedule, Tasks, Syllabus" },
              { keys: "F", desc: "Open Deep Focus Timer" },
              { keys: "R", desc: "Open Daily Review & Reflection" },
              { keys: "?", desc: "Toggle this shortcuts sheet" },
            ].map((item) => (
              <div
                key={item.keys}
                className="flex items-center justify-between py-2 hairline-b last:border-b-0"
              >
                <span className="text-[#A8A298]">{item.desc}</span>
                <kbd className="px-2 py-0.5 rounded bg-[#24221F] font-mono text-xs text-[#D99B38]">
                  {item.keys}
                </kbd>
              </div>
            ))}
          </div>
        </div>
      </ModalSheet>
    </div>
  );
}
