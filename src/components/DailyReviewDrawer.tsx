"use client";

import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2, Sparkles, Star } from "lucide-react";
import type { Task, WorkspaceData } from "@/types/serain";
import { SlideDrawer, SPRING_TACTILE } from "./MotionPrimitives";

interface DailyReviewDrawerProps {
  open: boolean;
  onClose: () => void;
  data: WorkspaceData;
  onRolloverTasks: (ids: string[], targetDate: string) => Promise<void>;
  onToggleMit: (task: Task) => Promise<void>;
  onSaveDailyLog: (payload: {
    date: string;
    energy?: string;
    reflection?: string;
    scratchpad?: string;
  }) => Promise<void>;
}

export function DailyReviewDrawer({
  open,
  onClose,
  data,
  onRolloverTasks,
  onToggleMit,
  onSaveDailyLog,
}: DailyReviewDrawerProps) {
  const [rollingOver, setRollingOver] = useState(false);
  const [savingLog, setSavingLog] = useState(false);

  const todayStr = new Date().toISOString().split("T")[0];
  const tomorrowDate = new Date();
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrowStr = tomorrowDate.toISOString().split("T")[0];

  const todayLog = data.dailyLogs.find((l) => l.date === todayStr);
  const [energy, setEnergy] = useState(todayLog?.energy || "steady");
  const [reflection, setReflection] = useState(todayLog?.reflection || "");

  useEffect(() => {
    if (open) {
      setEnergy(todayLog?.energy || "steady");
      setReflection(todayLog?.reflection || "");
    }
  }, [open, todayLog?.energy, todayLog?.reflection]);

  const completedToday = data.tasks.filter(
    (t) => t.status === "done" && t.completedAt?.startsWith(todayStr)
  );

  const unfinishedDue = data.tasks.filter(
    (t) => t.status === "todo" && t.dueAt && t.dueAt <= todayStr
  );

  const tomorrowCandidates = data.tasks.filter(
    (t) => t.status === "todo" && (t.dueAt === tomorrowStr || t.isMit)
  );

  const handleRollover = async () => {
    if (unfinishedDue.length === 0) return;
    setRollingOver(true);
    await onRolloverTasks(
      unfinishedDue.map((t) => t.id),
      tomorrowStr
    );
    setRollingOver(false);
  };

  const handleSaveReflection = async () => {
    setSavingLog(true);
    await onSaveDailyLog({ date: todayStr, energy, reflection });
    setSavingLog(false);
  };

  return (
    <SlideDrawer
      open={open}
      onClose={onClose}
      subtitle="End-of-Day Shutdown"
      title="Daily Review"
    >
      <div className="space-y-8">
        {/* Energy & Reflection */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-mono text-xs uppercase tracking-[0.14em] text-[#5B82B8]">
              Energy &amp; Reflection
            </h3>
            <div className="flex items-center gap-1">
              {(["low", "steady", "sharp"] as const).map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => {
                    setEnergy(level);
                    onSaveDailyLog({ date: todayStr, energy: level });
                  }}
                  className={`px-2.5 py-1 rounded-lg font-mono text-[10px] uppercase cursor-pointer transition-colors ${
                    energy === level
                      ? "bg-[#5B82B8]/25 text-[#7EA6DE]"
                      : "bg-[#1D1C19] text-[#6E6961] hover:text-[#A8A298]"
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>
          <textarea
            rows={3}
            value={reflection}
            onChange={(e) => setReflection(e.target.value)}
            placeholder="What went well today? What distracted you? Any note for tomorrow..."
            className="w-full rounded-xl bg-[#111110] hairline-all p-3 text-sm text-[#F3EFE6] placeholder:text-[#6E6961] focus:outline-none focus:border-[#5B82B8]/50"
          />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleSaveReflection}
              disabled={savingLog}
              className="px-3 py-1.5 rounded-lg bg-[#22201D] hover:bg-[#2C2925] text-xs font-mono text-[#7EA6DE] cursor-pointer"
            >
              {savingLog ? "Saving..." : "Save Log"}
            </button>
          </div>
        </section>

        {/* Completed Today */}
        <section className="pt-6 hairline-t">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-mono text-xs uppercase tracking-[0.14em] text-[#6B9E78]">
              Completed Today ({completedToday.length})
            </h3>
          </div>
          {completedToday.length === 0 ? (
            <p className="text-sm text-[#6E6961] italic">
              No tasks checked off yet today.
            </p>
          ) : (
            <div className="space-y-2">
              {completedToday.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-[#1D1C19] hairline-all text-sm text-[#A8A298]"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#6B9E78] shrink-0" />
                  <span className="line-through">{t.title}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Unfinished Rollover */}
        <section className="pt-6 hairline-t">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-mono text-xs uppercase tracking-[0.14em] text-[#E05A47]">
              Unfinished Due ({unfinishedDue.length})
            </h3>
            {unfinishedDue.length > 0 && (
              <motion.button
                whileTap={{ scale: 0.96 }}
                transition={SPRING_TACTILE}
                disabled={rollingOver}
                onClick={handleRollover}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D99B38]/15 text-[#D99B38] hover:bg-[#D99B38]/25 text-xs font-medium transition-colors cursor-pointer"
              >
                {rollingOver ? "Moving..." : "Move All to Tomorrow"}
                <ArrowRight className="w-3.5 h-3.5" />
              </motion.button>
            )}
          </div>
          {unfinishedDue.length === 0 ? (
            <div className="px-4 py-3 rounded-xl bg-[#6B9E78]/10 border border-[#6B9E78]/20 text-sm text-[#6B9E78] flex items-center gap-2">
              <Sparkles className="w-4 h-4" /> Clean slate for today!
            </div>
          ) : (
            <div className="space-y-2">
              {unfinishedDue.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-[#1D1C19] hairline-all text-sm text-[#F3EFE6]"
                >
                  <span className="truncate">{t.title}</span>
                  <span className="font-mono text-[11px] text-[#E05A47] shrink-0 ml-2">
                    {t.dueAt}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Tomorrow's MITs */}
        <section className="pt-6 hairline-t">
          <h3 className="font-mono text-xs uppercase tracking-[0.14em] text-[#D99B38] mb-1">
            Tomorrow&apos;s Top 3 Priorities
          </h3>
          <p className="text-xs text-[#9E988E] mb-3">
            Star up to 3 non-negotiable tasks for tomorrow ({tomorrowStr}).
          </p>
          <div className="space-y-2">
            {tomorrowCandidates.length === 0 ? (
              <p className="text-sm text-[#6E6961] italic">
                Schedule tasks for tomorrow or roll over unfinished items above.
              </p>
            ) : (
              tomorrowCandidates.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onToggleMit(t)}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg bg-[#1D1C19] hover:bg-[#24221F] hairline-all text-left transition-colors cursor-pointer"
                >
                  <span className="text-sm text-[#F3EFE6] truncate">{t.title}</span>
                  <Star
                    className={`w-4 h-4 shrink-0 ml-2 transition-colors ${
                      t.isMit ? "fill-[#D99B38] text-[#D99B38]" : "text-[#6E6961]"
                    }`}
                  />
                </button>
              ))
            )}
          </div>
        </section>
      </div>
    </SlideDrawer>
  );
}
