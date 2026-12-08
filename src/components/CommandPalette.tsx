"use client";

import React, { useEffect, useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  CheckSquare,
  Calendar,
  GraduationCap,
  Clock,
  ArrowRight,
  Plus,
} from "lucide-react";
import type { NavSection, WorkspaceData } from "@/types/serain";
import { SPRING_TACTILE } from "./MotionPrimitives";

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  data: WorkspaceData;
  onNavigate: (section: NavSection) => void;
  onQuickTask: (title: string, bucket: "inbox" | "scheduled", dueAt?: string) => Promise<void>;
}

export function CommandPalette({
  open,
  onClose,
  data,
  onNavigate,
  onQuickTask,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<"search" | "capture">("search");

  useEffect(() => {
    if (!open) {
      setQuery("");
      setMode("search");
    }
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return {
        tasks: data.tasks.filter((t) => t.status === "todo").slice(0, 4),
        events: data.events.slice(0, 3),
        topics: data.syllabusTopics.slice(0, 3),
      };
    }
    return {
      tasks: data.tasks
        .filter((t) => t.title.toLowerCase().includes(q))
        .slice(0, 5),
      events: data.events
        .filter((e) => e.title.toLowerCase().includes(q))
        .slice(0, 4),
      topics: data.syllabusTopics
        .filter((s) => s.title.toLowerCase().includes(q))
        .slice(0, 4),
    };
  }, [query, data]);

  const handleCreate = async (bucket: "inbox" | "scheduled") => {
    if (!query.trim()) return;
    const today = new Date().toISOString().split("T")[0];
    await onQuickTask(query.trim(), bucket, bucket === "scheduled" ? today : undefined);
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh] px-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/65 backdrop-blur-[3px]"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -6 }}
            transition={SPRING_TACTILE}
            className="relative z-10 w-full max-w-xl rounded-2xl bg-[#181715] hairline-all shadow-2xl overflow-hidden"
          >
            <div className="flex items-center gap-3 px-4 py-3.5 hairline-b">
              <Search className="w-4 h-4 text-[#9E988E] shrink-0" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") onClose();
                  if (e.key === "Enter" && mode === "capture" && query.trim()) {
                    handleCreate("inbox");
                  }
                }}
                placeholder={
                  mode === "capture"
                    ? "Type a task or thought and press Enter..."
                    : "Search tasks, exams, notes, or type to capture..."
                }
                className="flex-1 bg-transparent text-sm text-[#F3EFE6] placeholder:text-[#6E6961] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setMode(mode === "search" ? "capture" : "search")}
                className="px-2 py-1 rounded-md font-mono text-[11px] bg-[#24221F] text-[#D99B38] hover:bg-[#2E2B27] transition-colors cursor-pointer"
              >
                {mode === "capture" ? "CAPTURE" : "SEARCH"}
              </button>
            </div>

            {query.trim().length > 0 && (
              <div className="px-3 py-2 hairline-b bg-[#141311] flex items-center justify-between gap-2">
                <span className="text-xs text-[#9E988E] truncate">
                  Capture <span className="text-[#F3EFE6]">“{query.trim()}”</span>
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCreate("inbox")}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs bg-[#24221F] hover:bg-[#2E2B27] text-[#F3EFE6] transition-colors cursor-pointer"
                  >
                    <Plus className="w-3 h-3 text-[#D99B38]" /> Inbox
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCreate("scheduled")}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs bg-[#D99B38]/15 hover:bg-[#D99B38]/25 text-[#D99B38] transition-colors cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> Due Today
                  </button>
                </div>
              </div>
            )}

            <div className="max-h-[52vh] overflow-y-auto p-2 space-y-3">
              {/* Quick Navigation */}
              <div>
                <p className="px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[#6E6961]">
                  Jump To
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1">
                  {(
                    [
                      { id: "desk", label: "Today Desk" },
                      { id: "schedule", label: "Schedule" },
                      { id: "tasks", label: "Action Hub" },
                      { id: "syllabus", label: "Syllabus" },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onNavigate(item.id);
                        onClose();
                      }}
                      className="flex items-center justify-between px-2.5 py-2 rounded-lg text-xs text-[#A8A298] hover:text-[#F3EFE6] hover:bg-[#24221F] transition-colors cursor-pointer"
                    >
                      <span>{item.label}</span>
                      <ArrowRight className="w-3 h-3 opacity-50" />
                    </button>
                  ))}
                </div>
              </div>

              {results.tasks.length > 0 && (
                <div>
                  <p className="px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[#6E6961]">
                    Tasks
                  </p>
                  {results.tasks.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        onNavigate("tasks");
                        onClose();
                      }}
                      className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-left hover:bg-[#24221F] transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 text-sm text-[#F3EFE6] truncate">
                        <CheckSquare className="w-3.5 h-3.5 text-[#D99B38] shrink-0" />
                        <span className="truncate">{t.title}</span>
                      </span>
                      {t.dueAt && (
                        <span className="font-mono text-[11px] text-[#9E988E] shrink-0 ml-2">
                          {t.dueAt}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}

              {results.events.length > 0 && (
                <div>
                  <p className="px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[#6E6961]">
                    Events & Exams
                  </p>
                  {results.events.map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => {
                        onNavigate("schedule");
                        onClose();
                      }}
                      className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-left hover:bg-[#24221F] transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 text-sm text-[#F3EFE6] truncate">
                        <Calendar className="w-3.5 h-3.5 text-[#E05A47] shrink-0" />
                        <span className="truncate">{ev.title}</span>
                      </span>
                      <span className="font-mono text-[11px] text-[#9E988E] shrink-0 ml-2">
                        {ev.startAt.split("T")[0]}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {results.topics.length > 0 && (
                <div>
                  <p className="px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[#6E6961]">
                    Syllabus Topics
                  </p>
                  {results.topics.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        onNavigate("syllabus");
                        onClose();
                      }}
                      className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-left hover:bg-[#24221F] transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 text-sm text-[#F3EFE6] truncate">
                        <GraduationCap className="w-3.5 h-3.5 text-[#5B82B8] shrink-0" />
                        <span className="truncate">{t.title}</span>
                      </span>
                      <span className="font-mono text-[10px] uppercase text-[#6E6961] shrink-0 ml-2">
                        {t.status.replace("_", " ")}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="px-4 py-2.5 hairline-t bg-[#141311] flex items-center justify-between font-mono text-[10px] text-[#6E6961]">
              <span className="flex items-center gap-1.5">
                <Clock className="w-3 h-3" /> Local SQLite · Instant Sync
              </span>
              <span>ESC to close</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
