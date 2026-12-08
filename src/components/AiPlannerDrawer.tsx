"use client";

import React, { useEffect, useState, useCallback } from "react";
import { motion } from "framer-motion";
import { Sparkles, Check, RotateCcw, Trash2, Clock } from "lucide-react";
import { SlideDrawer, StaggerList, StaggerItem, SPRING_TACTILE } from "./MotionPrimitives";

interface PlanSlot {
  taskId: string;
  title: string;
  priority: string;
  startTime: string;
  endTime: string;
  dayOfWeek: number;
  specificDate: string;
  color: string;
  reason: string;
}

interface AiPlannerDrawerProps {
  open: boolean;
  onClose: () => void;
  onApplied: () => Promise<void>;
}

export function AiPlannerDrawer({
  open,
  onClose,
  onApplied,
}: AiPlannerDrawerProps) {
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [mode, setMode] = useState<string>("local-architect");
  const [summary, setSummary] = useState<string>("");
  const [slots, setSlots] = useState<PlanSlot[]>([]);
  const [unscheduledCount, setUnscheduledCount] = useState(0);

  const generatePlan = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/ai-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (res.ok) {
        const json = await res.json();
        setMode(json.mode || "local-architect");
        setSummary(json.summary || "");
        setSlots(json.slots || []);
        setUnscheduledCount(json.unscheduledCount || 0);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      generatePlan();
    }
  }, [open, generatePlan]);

  const handleApply = async () => {
    if (slots.length === 0) return;
    setApplying(true);
    try {
      await fetch("/api/ai-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "apply", slots }),
      });
      await onApplied();
      onClose();
    } finally {
      setApplying(false);
    }
  };

  return (
    <SlideDrawer
      open={open}
      onClose={onClose}
      subtitle={mode === "gemini" ? "Gemini AI · Time Architect" : "Serain · Time Architect"}
      title="Auto-Plan Today"
    >
      <div className="space-y-6">
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center text-center space-y-3">
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ repeat: Infinity, duration: 2.2, ease: "linear" }}
              className="w-10 h-10 rounded-full border border-[#D99B38]/40 border-t-[#D99B38] flex items-center justify-center"
            >
              <Sparkles className="w-4 h-4 text-[#D99B38]" />
            </motion.div>
            <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#D99B38]">
              Analyzing priorities &amp; open slots...
            </p>
            <p className="text-xs text-[#6E6961] max-w-xs">
              Checking your existing timetable blocks, calendar events, and task deadlines.
            </p>
          </div>
        ) : (
          <>
            {/* Strategy Summary */}
            <div className="rounded-xl bg-[#1C1B18] hairline-all p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#D99B38]">
                  <Sparkles className="w-3 h-3" /> Strategy
                </span>
                <button
                  type="button"
                  onClick={generatePlan}
                  className="inline-flex items-center gap-1 font-mono text-[10px] text-[#9E988E] hover:text-[#F3EFE6] cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" /> Re-plan
                </button>
              </div>
              <p className="text-sm text-[#E5E0D5] leading-relaxed">{summary}</p>
              {unscheduledCount > 0 && (
                <p className="font-mono text-[10px] text-[#9E988E]">
                  {unscheduledCount} lower-priority task(s) left in backlog to avoid overbooking.
                </p>
              )}
            </div>

            {/* Proposed Timeline */}
            {slots.length === 0 ? (
              <div className="py-8 text-center text-sm text-[#6E6961] italic">
                No tasks could be slotted into remaining free hours today.
              </div>
            ) : (
              <StaggerList className="space-y-3">
                {slots.map((slot) => (
                  <StaggerItem key={slot.taskId}>
                    <div
                      className="rounded-xl bg-[#191815] hairline-all p-3.5 space-y-1.5"
                      style={{ borderLeft: `3px solid ${slot.color}` }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 font-mono text-[11px] text-[#D99B38] tabular-nums">
                            <Clock className="w-3 h-3" />
                            <span>
                              {slot.startTime} – {slot.endTime}
                            </span>
                            <span className="text-[#6E6961]">·</span>
                            <span className="uppercase text-[#9E988E]">
                              {slot.priority}
                            </span>
                          </div>
                          <p className="text-sm font-medium text-[#F3EFE6] mt-1">
                            {slot.title}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setSlots((prev) =>
                              prev.filter((s) => s.taskId !== slot.taskId)
                            )
                          }
                          title="Remove from plan"
                          className="p-1.5 rounded-lg text-[#6E6961] hover:text-[#E05A47] hover:bg-[#E05A47]/10 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-xs text-[#9E988E] leading-snug">
                        {slot.reason}
                      </p>
                    </div>
                  </StaggerItem>
                ))}
              </StaggerList>
            )}

            {/* Apply Action */}
            {slots.length > 0 && (
              <div className="pt-4 hairline-t flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 text-xs text-[#9E988E] hover:text-[#F3EFE6] cursor-pointer"
                >
                  Cancel
                </button>
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  transition={SPRING_TACTILE}
                  disabled={applying}
                  onClick={handleApply}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#D99B38] text-[#111110] text-xs font-semibold hover:bg-[#E3A846] cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  {applying ? "Applying..." : `Apply ${slots.length} Blocks to Today`}
                </motion.button>
              </div>
            )}
          </>
        )}
      </div>
    </SlideDrawer>
  );
}
