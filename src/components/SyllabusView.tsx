"use client";

import React, { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus,
  Trash2,
  GraduationCap,
  CalendarClock,
  FilePlus2,
  ListPlus,
  Pencil,
  Trophy,
  User,
} from "lucide-react";
import type { Subject, SyllabusTopic, WorkspaceData } from "@/types/serain";
import {
  DeskSpread,
  ModalSheet,
  StaggerList,
  StaggerItem,
  TactileCheckbox,
  SPRING_TACTILE,
} from "./MotionPrimitives";
import { LeaderboardPanel } from "./LeaderboardPanel";

interface SyllabusViewProps {
  data: WorkspaceData;
  onRefresh: () => Promise<void>;
  onQuickTask: (title: string, bucket: "inbox" | "scheduled", dueAt?: string) => Promise<void>;
  onOpenAuth: () => void;
}

const STATUS_META: Record<
  string,
  { label: string; color: string; bg: string; next: string }
> = {
  not_started: {
    label: "Not Started",
    color: "#9E988E",
    bg: "rgba(158,152,142,0.12)",
    next: "in_progress",
  },
  in_progress: {
    label: "Studying",
    color: "#D99B38",
    bg: "rgba(217,155,56,0.16)",
    next: "revised",
  },
  revised: {
    label: "Revised",
    color: "#5B82B8",
    bg: "rgba(91,130,184,0.18)",
    next: "mastered",
  },
  mastered: {
    label: "Done / Mastered",
    color: "#6B9E78",
    bg: "rgba(107,158,120,0.18)",
    next: "not_started",
  },
};

const SUBJECT_COLORS = [
  "#5B82B8", // Cobalt
  "#D99B38", // Ochre
  "#6B9E78", // Sage
  "#E05A47", // Terracotta
  "#9B7EBD", // Plum
  "#4EA8A1", // Teal
  "#C97A9E", // Dusty Rose
  "#C87D55", // Copper
  "#7B9E4E", // Olive
  "#5E8CE0", // Periwinkle
  "#D46A7E", // Crimson
  "#A8A298", // Warm Slate
];

function computeTopicStats(topics: SyllabusTopic[]) {
  const total = topics.length;
  const completed = topics.filter((t) => t.status === "mastered").length;
  const revised = topics.filter((t) => t.status === "revised").length;
  const studying = topics.filter((t) => t.status === "in_progress").length;
  const notStarted = Math.max(0, total - completed - revised - studying);
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
  return { total, completed, revised, studying, notStarted, pct };
}

export function SyllabusView({
  data,
  onRefresh,
  onQuickTask,
  onOpenAuth,
}: SyllabusViewProps) {
  const [subView, setSubView] = useState<"syllabus" | "leaderboard">("syllabus");
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    data.subjects[0]?.id || ""
  );
  const activeSubject =
    data.subjects.find((s) => s.id === selectedSubjectId) ?? data.subjects[0];

  // Subject create / edit modal
  const [subjModalOpen, setSubjModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [sName, setSName] = useState("");
  const [sCode, setSCode] = useState("");
  const [sColor, setSColor] = useState("#5B82B8");
  const [sExamId, setSExamId] = useState("");
  const [createNewExam, setCreateNewExam] = useState(false);
  const [newExamDate, setNewExamDate] = useState("");
  const [newExamTime, setNewExamTime] = useState("09:00");

  // Topic creation
  const [newTopicTitle, setNewTopicTitle] = useState("");
  const [newTopicUnit, setNewTopicUnit] = useState("");
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState("");

  // Notes editing
  const [expandedTopicId, setExpandedTopicId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [addedTaskTopicId, setAddedTaskTopicId] = useState<string | null>(null);

  const subjectTopics = useMemo(() => {
    if (!activeSubject) return [];
    return data.syllabusTopics
      .filter((t) => t.subjectId === activeSubject.id)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [data.syllabusTopics, activeSubject]);

  const stats = useMemo(() => computeTopicStats(subjectTopics), [subjectTopics]);

  const overallStats = useMemo(
    () => computeTopicStats(data.syllabusTopics),
    [data.syllabusTopics]
  );

  const linkedExam = activeSubject?.examEventId
    ? data.events.find((e) => e.id === activeSubject.examEventId)
    : null;

  const openCreateSubject = () => {
    setEditingSubject(null);
    setSName("");
    setSCode("");
    setSColor("#5B82B8");
    setSExamId("");
    setCreateNewExam(false);
    setNewExamDate("");
    setNewExamTime("09:00");
    setSubjModalOpen(true);
  };

  const openEditSubject = (subj: Subject) => {
    setEditingSubject(subj);
    setSName(subj.name);
    setSCode(subj.code || "");
    setSColor(subj.color);
    setSExamId(subj.examEventId || "");
    setCreateNewExam(false);
    setNewExamDate("");
    setNewExamTime("09:00");
    setSubjModalOpen(true);
  };

  const handleSaveSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sName.trim()) return;

    let finalExamId = sExamId || null;

    if (createNewExam && newExamDate) {
      const evRes = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: `${sName.trim()} Exam`,
          category: "exam",
          startAt: `${newExamDate}T${newExamTime || "09:00"}`,
          allDay: false,
          isPinned: true,
        }),
      });
      if (evRes.ok) {
        const createdEv = await evRes.json();
        finalExamId = createdEv.id;
      }
    }

    if (editingSubject) {
      await fetch("/api/syllabus", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "subject",
          id: editingSubject.id,
          name: sName.trim(),
          code: sCode.trim(),
          color: sColor,
          examEventId: finalExamId,
        }),
      });
      setSubjModalOpen(false);
      await onRefresh();
    } else {
      const res = await fetch("/api/syllabus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "subject",
          name: sName.trim(),
          code: sCode.trim(),
          color: sColor,
          examEventId: finalExamId,
        }),
      });
      const created = await res.json();
      setSubjModalOpen(false);
      await onRefresh();
      setSelectedSubjectId(created.id);
    }
  };

  const handleDeleteSubject = async (id: string) => {
    await fetch(`/api/syllabus?kind=subject&id=${id}`, { method: "DELETE" });
    setSelectedSubjectId("");
    await onRefresh();
  };

  const handleAddTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSubject || !newTopicTitle.trim()) return;
    await fetch("/api/syllabus", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subjectId: activeSubject.id,
        unit: newTopicUnit.trim(),
        title: newTopicTitle.trim(),
        sortOrder: subjectTopics.length,
      }),
    });
    setNewTopicTitle("");
    setNewTopicUnit("");
    await onRefresh();
  };

  const handleBulkAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSubject || !bulkText.trim()) return;
    const titles = bulkText
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    if (titles.length === 0) return;

    await fetch("/api/syllabus", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subjectId: activeSubject.id,
        titles,
      }),
    });
    setBulkText("");
    setBulkOpen(false);
    await onRefresh();
  };

  const handleCycleStatus = async (topic: SyllabusTopic) => {
    const next = STATUS_META[topic.status]?.next ?? "in_progress";
    await fetch("/api/syllabus", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: topic.id, status: next }),
    });
    await onRefresh();
  };

  const handleSetStatus = async (topicId: string, status: string) => {
    await fetch("/api/syllabus", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: topicId, status }),
    });
    await onRefresh();
  };

  const handleSaveNotes = async (topicId: string) => {
    await fetch("/api/syllabus", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: topicId, notes: noteDraft }),
    });
    setExpandedTopicId(null);
    await onRefresh();
  };

  const handleDeleteTopic = async (topicId: string) => {
    await fetch(`/api/syllabus?id=${topicId}`, { method: "DELETE" });
    await onRefresh();
  };

  const handleSendToToday = async (topic: SyllabusTopic) => {
    const todayStr = new Date().toISOString().split("T")[0];
    await onQuickTask(
      `Study: ${topic.title}${activeSubject ? ` (${activeSubject.name})` : ""}`,
      "scheduled",
      todayStr
    );
    setAddedTaskTopicId(topic.id);
    setTimeout(() => setAddedTaskTopicId(null), 1800);
  };

  return (
    <DeskSpread className="max-w-7xl mx-auto px-6 md:px-10 py-6 md:py-9">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 hairline-b">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#5B82B8] mb-1">
            Course &amp; Exam Mastery
          </p>
          <h1 className="font-serif text-4xl md:text-5xl text-[#F3EFE6] leading-none">
            Syllabus Tracker
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* My Syllabus / Leaderboard Switcher */}
          <div className="inline-flex p-1 rounded-xl bg-[#181715] hairline-all">
            <button
              type="button"
              onClick={() => setSubView("syllabus")}
              className="relative px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
            >
              {subView === "syllabus" && (
                <motion.span
                  layoutId="syl-subview-pill"
                  transition={SPRING_TACTILE}
                  className="absolute inset-0 rounded-lg bg-[#262420] hairline-all"
                />
              )}
              <span
                className={`relative z-10 ${
                  subView === "syllabus" ? "text-[#F3EFE6]" : "text-[#9E988E]"
                }`}
              >
                My Syllabus
              </span>
            </button>
            <button
              type="button"
              onClick={() => setSubView("leaderboard")}
              className="relative px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              {subView === "leaderboard" && (
                <motion.span
                  layoutId="syl-subview-pill"
                  transition={SPRING_TACTILE}
                  className="absolute inset-0 rounded-lg bg-[#262420] hairline-all"
                />
              )}
              <Trophy
                className={`relative z-10 w-3.5 h-3.5 ${
                  subView === "leaderboard" ? "text-[#D99B38]" : "text-[#9E988E]"
                }`}
              />
              <span
                className={`relative z-10 ${
                  subView === "leaderboard" ? "text-[#F3EFE6]" : "text-[#9E988E]"
                }`}
              >
                Leaderboard
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenAuth}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#181715] hover:bg-[#24221F] hairline-all text-xs text-[#A8A298] hover:text-[#F3EFE6] cursor-pointer"
          >
            {data.currentUser ? (
              <>
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: data.currentUser.avatarColor }}
                />
                <span className="font-mono">@{data.currentUser.username}</span>
              </>
            ) : (
              <>
                <User className="w-3.5 h-3.5 text-[#D99B38]" />
                <span>Sign In</span>
              </>
            )}
          </button>

          {subView === "syllabus" && (
            <motion.button
              whileTap={{ scale: 0.96 }}
              transition={SPRING_TACTILE}
              onClick={openCreateSubject}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#5B82B8] text-[#111110] text-xs font-semibold hover:bg-[#6E95CA] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> New Subject
            </motion.button>
          )}
        </div>
      </header>

      {subView === "leaderboard" ? (
        <LeaderboardPanel
          currentUser={data.currentUser}
          onOpenAuth={onOpenAuth}
        />
      ) : (
        <>

      {/* Overall Syllabus Pie Chart & Progress Summary */}
      {overallStats.total > 0 && (
        <div className="mt-6 rounded-2xl bg-[#151412] hairline-all p-5 flex flex-col md:flex-row items-center gap-6">
          {/* Animated SVG Pie / Donut Chart */}
          <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
              <circle
                cx="50"
                cy="50"
                r="38"
                fill="none"
                stroke="#22201D"
                strokeWidth="12"
              />
              {(() => {
                const r = 38;
                const circ = 2 * Math.PI * r;
                const segments = [
                  { count: overallStats.completed, color: "#6B9E78" },
                  { count: overallStats.revised, color: "#5B82B8" },
                  { count: overallStats.studying, color: "#D99B38" },
                ];
                let offsetAcc = 0;
                return segments.map((seg, i) => {
                  const len = (seg.count / overallStats.total) * circ;
                  const dashOffset = -offsetAcc;
                  offsetAcc += len;
                  if (seg.count === 0) return null;
                  return (
                    <motion.circle
                      key={i}
                      cx="50"
                      cy="50"
                      r={r}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth="12"
                      strokeDasharray={`${len} ${circ - len}`}
                      initial={{ strokeDashoffset: dashOffset }}
                      animate={{ strokeDashoffset: dashOffset, strokeDasharray: `${len} ${circ - len}` }}
                      transition={{ duration: 0.45, ease: "easeOut" }}
                    />
                  );
                });
              })()}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-serif text-2xl text-[#F3EFE6] tabular-nums leading-none">
                {overallStats.pct}%
              </span>
              <span className="font-mono text-[8px] uppercase tracking-wider text-[#6E6961] mt-0.5">
                Done
              </span>
            </div>
          </div>

          {/* Overall Progress Bar + Legend */}
          <div className="flex-1 w-full space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#9E988E]">
                  Total Syllabus Completion (All Subjects)
                </p>
                <p className="font-serif text-2xl text-[#F3EFE6] mt-0.5">
                  {overallStats.completed} of {overallStats.total} chapters completed
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 font-mono text-[10px]">
                <span className="flex items-center gap-1.5 text-[#6B9E78]">
                  <span className="w-2 h-2 rounded-full bg-[#6B9E78]" />
                  Done ({overallStats.completed})
                </span>
                <span className="flex items-center gap-1.5 text-[#5B82B8]">
                  <span className="w-2 h-2 rounded-full bg-[#5B82B8]" />
                  Revised ({overallStats.revised})
                </span>
                <span className="flex items-center gap-1.5 text-[#D99B38]">
                  <span className="w-2 h-2 rounded-full bg-[#D99B38]" />
                  Studying ({overallStats.studying})
                </span>
                <span className="flex items-center gap-1.5 text-[#9E988E]">
                  <span className="w-2 h-2 rounded-full bg-[#3A3732]" />
                  Left ({overallStats.notStarted})
                </span>
              </div>
            </div>

            <div className="h-2.5 rounded-full bg-[#22201D] overflow-hidden flex">
              <motion.div
                className="h-full bg-[#6B9E78]"
                animate={{ width: `${(overallStats.completed / overallStats.total) * 100}%` }}
                transition={{ duration: 0.4 }}
              />
              <motion.div
                className="h-full bg-[#5B82B8]"
                animate={{ width: `${(overallStats.revised / overallStats.total) * 100}%` }}
                transition={{ duration: 0.4 }}
              />
              <motion.div
                className="h-full bg-[#D99B38]"
                animate={{ width: `${(overallStats.studying / overallStats.total) * 100}%` }}
                transition={{ duration: 0.4 }}
              />
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-6">
        {/* LEFT: Subject Roster */}
        <aside className="lg:col-span-4 space-y-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#6E6961]">
            Subjects ({data.subjects.length})
          </p>

          {data.subjects.length === 0 ? (
            <div className="rounded-2xl bg-[#161513] hairline-all p-6 text-sm text-[#6E6961]">
              Add your first subject or course to start logging your syllabus.
            </div>
          ) : (
            <div className="space-y-2.5">
              {data.subjects.map((subj) => {
                const topics = data.syllabusTopics.filter(
                  (t) => t.subjectId === subj.id
                );
                const sStats = computeTopicStats(topics);
                const isSelected = activeSubject?.id === subj.id;

                return (
                  <button
                    key={subj.id}
                    type="button"
                    onClick={() => setSelectedSubjectId(subj.id)}
                    className={`w-full text-left p-4 rounded-2xl hairline-all transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-[#1D1C19] border-[#5B82B8]/50"
                        : "bg-[#151412] hover:bg-[#191815]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: subj.color }}
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#F3EFE6] truncate">
                            {subj.name}
                          </p>
                          {subj.code && (
                            <p className="font-mono text-[10px] text-[#6E6961]">
                              {subj.code}
                            </p>
                          )}
                        </div>
                      </div>
                      <span className="font-mono text-xs text-[#A8A298] tabular-nums shrink-0">
                        {sStats.pct}%
                      </span>
                    </div>

                    <div className="mt-3 h-1.5 rounded-full bg-[#24221F] overflow-hidden">
                      <motion.div
                        className="h-full rounded-full"
                        animate={{ width: `${sStats.pct}%` }}
                        transition={{ duration: 0.35 }}
                        style={{ backgroundColor: subj.color }}
                      />
                    </div>
                    <p className="font-mono text-[10px] text-[#6E6961] mt-1.5">
                      {sStats.completed}/{sStats.total} chapters completed
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* RIGHT: Active Subject Syllabus Ledger */}
        <section className="lg:col-span-8">
          {!activeSubject ? (
            <div className="rounded-2xl bg-[#151412] hairline-all p-12 text-center text-sm text-[#6E6961]">
              Select or create a subject on the left.
            </div>
          ) : (
            <div className="rounded-2xl bg-[#151412] hairline-all p-6 space-y-6">
              {/* Subject Header */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 hairline-b">
                <div>
                  <div className="flex items-center gap-2.5">
                    <GraduationCap
                      className="w-5 h-5"
                      style={{ color: activeSubject.color }}
                    />
                    <h2 className="font-serif text-3xl text-[#F3EFE6]">
                      {activeSubject.name}
                    </h2>
                    {activeSubject.code && (
                      <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#22201D] text-[#9E988E]">
                        {activeSubject.code}
                      </span>
                    )}
                  </div>
                  {linkedExam ? (
                    <button
                      type="button"
                      onClick={() => openEditSubject(activeSubject)}
                      className="mt-1.5 flex items-center gap-1.5 font-mono text-xs text-[#E05A47] hover:underline cursor-pointer"
                    >
                      <CalendarClock className="w-3.5 h-3.5" />
                      Exam: {linkedExam.title} · {linkedExam.startAt.replace("T", " ")}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openEditSubject(activeSubject)}
                      className="mt-1.5 flex items-center gap-1.5 font-mono text-[11px] text-[#6E6961] hover:text-[#E05A47] transition-colors cursor-pointer"
                    >
                      <CalendarClock className="w-3.5 h-3.5" /> + Add / link exam date
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEditSubject(activeSubject)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E1D1A] hover:bg-[#262420] hairline-all text-xs text-[#A8A298] hover:text-[#F3EFE6] cursor-pointer"
                    title="Edit Subject & Exam Date"
                  >
                    <Pencil className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setBulkOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E1D1A] hover:bg-[#262420] hairline-all text-xs text-[#A8A298] cursor-pointer"
                  >
                    <ListPlus className="w-3.5 h-3.5" /> Bulk Paste
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSubject(activeSubject.id)}
                    className="p-2 rounded-lg text-[#6E6961] hover:text-[#E05A47] hover:bg-[#E05A47]/10 cursor-pointer"
                    title="Delete Subject"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Subject Progress Bar */}
              <div className="space-y-2">
                <div className="flex items-center justify-between font-mono text-[11px]">
                  <span className="text-[#9E988E]">
                    Subject Progress: <strong className="text-[#F3EFE6]">{stats.pct}%</strong> ({stats.completed}/{stats.total} completed)
                  </span>
                  <div className="flex items-center gap-3 text-[10px]">
                    <span className="text-[#6B9E78]">{stats.completed} Done</span>
                    <span className="text-[#5B82B8]">{stats.revised} Revised</span>
                    <span className="text-[#D99B38]">{stats.studying} Studying</span>
                  </div>
                </div>
                <div className="h-2.5 rounded-full bg-[#22201D] overflow-hidden flex">
                  {stats.total > 0 && (
                    <>
                      <motion.div
                        className="h-full bg-[#6B9E78]"
                        animate={{ width: `${(stats.completed / stats.total) * 100}%` }}
                        transition={{ duration: 0.35 }}
                      />
                      <motion.div
                        className="h-full bg-[#5B82B8]"
                        animate={{ width: `${(stats.revised / stats.total) * 100}%` }}
                        transition={{ duration: 0.35 }}
                      />
                      <motion.div
                        className="h-full bg-[#D99B38]"
                        animate={{ width: `${(stats.studying / stats.total) * 100}%` }}
                        transition={{ duration: 0.35 }}
                      />
                    </>
                  )}
                </div>
              </div>

              {/* Quick Add Single Topic */}
              <form
                onSubmit={handleAddTopic}
                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 bg-[#111110] hairline-all rounded-xl p-2"
              >
                <input
                  value={newTopicUnit}
                  onChange={(e) => setNewTopicUnit(e.target.value)}
                  placeholder="Unit (opt)"
                  className="sm:w-28 px-2.5 py-1.5 rounded-lg bg-[#1A1917] text-xs font-mono text-[#A8A298] placeholder:text-[#6E6961] focus:outline-none"
                />
                <input
                  value={newTopicTitle}
                  onChange={(e) => setNewTopicTitle(e.target.value)}
                  placeholder="Add chapter or syllabus topic..."
                  className="flex-1 px-2.5 py-1.5 bg-transparent text-sm text-[#F3EFE6] placeholder:text-[#6E6961] focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-[#5B82B8] text-[#111110] text-xs font-semibold hover:bg-[#6E95CA] cursor-pointer"
                >
                  Add Topic
                </button>
              </form>

              {/* Topics List */}
              {subjectTopics.length === 0 ? (
                <p className="text-sm text-[#6E6961] italic py-6 text-center">
                  No topics added yet. Add a topic above or use Bulk Paste.
                </p>
              ) : (
                <StaggerList className="divide-y divide-[rgba(243,239,230,0.06)]">
                  <AnimatePresence initial={false}>
                    {subjectTopics.map((topic) => {
                      const meta =
                        STATUS_META[topic.status] ?? STATUS_META.not_started;
                      const isExpanded = expandedTopicId === topic.id;

                      return (
                        <StaggerItem key={topic.id}>
                          <div className="py-3.5 space-y-2.5 group">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                              <div className="flex items-start gap-3 min-w-0 flex-1">
                                <div className="pt-0.5">
                                  <TactileCheckbox
                                    checked={topic.status === "mastered"}
                                    onChange={() =>
                                      handleSetStatus(
                                        topic.id,
                                        topic.status === "mastered"
                                          ? "not_started"
                                          : "mastered"
                                      )
                                    }
                                    accentColor="#6B9E78"
                                  />
                                </div>
                                <div
                                  onClick={() => {
                                    if (isExpanded) {
                                      setExpandedTopicId(null);
                                    } else {
                                      setExpandedTopicId(topic.id);
                                      setNoteDraft(topic.notes || "");
                                    }
                                  }}
                                  className="min-w-0 flex-1 cursor-pointer"
                                >
                                  <div className="flex items-center gap-2 flex-wrap">
                                    {topic.unit && (
                                      <span className="font-mono text-[10px] uppercase px-1.5 py-0.5 rounded bg-[#22201D] text-[#9E988E]">
                                        {topic.unit}
                                      </span>
                                    )}
                                    <p
                                      className={`text-sm ${
                                        topic.status === "mastered"
                                          ? "text-[#A8A298]"
                                          : "text-[#F3EFE6]"
                                      }`}
                                    >
                                      {topic.title}
                                    </p>
                                  </div>
                                  {topic.notes && !isExpanded && (
                                    <p className="text-xs text-[#6E6961] mt-0.5 truncate">
                                      {topic.notes}
                                    </p>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                {/* Status Cycler Pill */}
                                <motion.button
                                  type="button"
                                  whileTap={{ scale: 0.94 }}
                                  transition={SPRING_TACTILE}
                                  onClick={() => handleCycleStatus(topic)}
                                  style={{
                                    color: meta.color,
                                    backgroundColor: meta.bg,
                                  }}
                                  className="px-3 py-1 rounded-lg font-mono text-[11px] font-medium cursor-pointer"
                                  title="Click to cycle study progress"
                                >
                                  {meta.label}
                                </motion.button>

                                <button
                                  type="button"
                                  onClick={() => handleSendToToday(topic)}
                                  title="Add to Today's Tasks"
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#1E1D1A] hover:bg-[#262420] text-[10px] font-mono text-[#D99B38] cursor-pointer"
                                >
                                  <FilePlus2 className="w-3 h-3" />
                                  {addedTaskTopicId === topic.id ? "Added ✓" : "+ Today"}
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleDeleteTopic(topic.id)}
                                  className="p-1.5 rounded-lg text-[#6E6961] hover:text-[#E05A47] opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            {/* Expanded Notes & Direct Status Picker */}
                            {isExpanded && (
                              <div className="pl-7 space-y-2.5 pt-1">
                                <div className="flex flex-wrap gap-1.5">
                                  {Object.entries(STATUS_META).map(([key, m]) => (
                                    <button
                                      key={key}
                                      type="button"
                                      onClick={() => handleSetStatus(topic.id, key)}
                                      style={{
                                        color: m.color,
                                        backgroundColor:
                                          topic.status === key ? m.bg : "#1A1917",
                                      }}
                                      className="px-2.5 py-1 rounded-md font-mono text-[10px] uppercase cursor-pointer hairline-all"
                                    >
                                      {m.label}
                                    </button>
                                  ))}
                                </div>
                                <textarea
                                  rows={2}
                                  value={noteDraft}
                                  onChange={(e) => setNoteDraft(e.target.value)}
                                  placeholder="Log study notes, weak areas, or page numbers..."
                                  className="w-full rounded-xl bg-[#111110] hairline-all p-2.5 text-xs text-[#F3EFE6] focus:outline-none"
                                />
                                <div className="flex justify-end gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setExpandedTopicId(null)}
                                    className="px-2.5 py-1 text-xs text-[#9E988E] cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleSaveNotes(topic.id)}
                                    className="px-3 py-1 rounded-lg bg-[#5B82B8] text-[#111110] text-xs font-semibold cursor-pointer"
                                  >
                                    Save Notes
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        </StaggerItem>
                      );
                    })}
                  </AnimatePresence>
                </StaggerList>
              )}
            </div>
          )}
        </section>
      </div>
        </>
      )}

      {/* Create / Edit Subject Modal */}
      <ModalSheet open={subjModalOpen} onClose={() => setSubjModalOpen(false)}>
        <form onSubmit={handleSaveSubject} className="p-6 space-y-4">
          <h2 className="font-serif text-3xl text-[#F3EFE6]">
            {editingSubject ? "Edit Subject" : "New Subject"}
          </h2>
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block font-mono text-[10px] uppercase text-[#9E988E] mb-1">
                Subject Name
              </label>
              <input
                autoFocus
                required
                value={sName}
                onChange={(e) => setSName(e.target.value)}
                placeholder="e.g., Computer Networks, Linear Algebra"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#111110] hairline-all text-sm text-[#F3EFE6]"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-[#9E988E] mb-1">
                Code
              </label>
              <input
                value={sCode}
                onChange={(e) => setSCode(e.target.value)}
                placeholder="CS-302"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#111110] hairline-all text-sm font-mono text-[#F3EFE6]"
              />
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="block font-mono text-[10px] uppercase text-[#9E988E]">
                Exam Date
              </label>
              <button
                type="button"
                onClick={() => setCreateNewExam(!createNewExam)}
                className="font-mono text-[10px] text-[#E05A47] hover:underline cursor-pointer"
              >
                {createNewExam ? "Link existing event instead" : "+ Create new exam date"}
              </button>
            </div>

            {createNewExam ? (
              <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-[#141311] hairline-all">
                <div>
                  <label className="block font-mono text-[9px] uppercase text-[#6E6961] mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    required={createNewExam}
                    value={newExamDate}
                    onChange={(e) => setNewExamDate(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#111110] hairline-all text-xs font-mono text-[#F3EFE6]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[9px] uppercase text-[#6E6961] mb-1">
                    Time
                  </label>
                  <input
                    type="time"
                    value={newExamTime}
                    onChange={(e) => setNewExamTime(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#111110] hairline-all text-xs font-mono text-[#F3EFE6]"
                  />
                </div>
              </div>
            ) : (
              <select
                value={sExamId}
                onChange={(e) => setSExamId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#111110] hairline-all text-sm text-[#F3EFE6]"
              >
                <option value="">None</option>
                {data.events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title} ({ev.startAt.split("T")[0]})
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label className="block font-mono text-[10px] uppercase text-[#9E988E] mb-2">
              Color
            </label>
            <div className="flex flex-wrap items-center gap-2.5">
              {SUBJECT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setSColor(c)}
                  style={{ backgroundColor: c }}
                  className={`w-7 h-7 rounded-full cursor-pointer transition-transform ${
                    sColor === c ? "scale-110 ring-2 ring-[#F3EFE6]" : "opacity-75 hover:opacity-100"
                  }`}
                />
              ))}
              <label
                title="Custom color"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#111110] hairline-all text-[10px] font-mono text-[#9E988E] hover:text-[#F3EFE6] cursor-pointer"
              >
                <span>Custom</span>
                <input
                  type="color"
                  value={sColor}
                  onChange={(e) => setSColor(e.target.value)}
                  className="w-4 h-4 bg-transparent border-0 p-0 cursor-pointer"
                />
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setSubjModalOpen(false)}
              className="px-4 py-2 text-xs text-[#9E988E] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#5B82B8] text-[#111110] text-xs font-semibold cursor-pointer"
            >
              {editingSubject ? "Save Changes" : "Create Subject"}
            </button>
          </div>
        </form>
      </ModalSheet>

      {/* Bulk Paste Modal */}
      <ModalSheet open={bulkOpen} onClose={() => setBulkOpen(false)}>
        <form onSubmit={handleBulkAdd} className="p-6 space-y-4">
          <h2 className="font-serif text-3xl text-[#F3EFE6]">
            Bulk Paste Syllabus
          </h2>
          <p className="text-xs text-[#9E988E]">
            Paste one topic or chapter per line.
          </p>
          <textarea
            autoFocus
            rows={8}
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            placeholder={"TCP Congestion Control\nRouting Algorithms (OSPF, BGP)\nDNS & HTTP/3"}
            className="w-full rounded-xl bg-[#111110] hairline-all p-3.5 text-sm text-[#F3EFE6] font-mono focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setBulkOpen(false)}
              className="px-4 py-2 text-xs text-[#9E988E] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#5B82B8] text-[#111110] text-xs font-semibold cursor-pointer"
            >
              Add All Topics
            </button>
          </div>
        </form>
      </ModalSheet>
    </DeskSpread>
  );
}
