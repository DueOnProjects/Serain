"use client";

import React, { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus,
  Star,
  Play,
  Trash2,
  FolderKanban,
  ListChecks,
  Check,
  Sparkles,
} from "lucide-react";
import type { Task, WorkspaceData } from "@/types/serain";
import {
  DeskSpread,
  ModalSheet,
  TactileCheckbox,
  SPRING_TACTILE,
} from "./MotionPrimitives";

interface ActionHubViewProps {
  data: WorkspaceData;
  onRefresh: () => Promise<void>;
  onToggleTask: (task: Task) => Promise<void>;
  onToggleMit: (task: Task) => Promise<void>;
  onStartFocus: (task: Task) => void;
  onOpenAiPlan: () => void;
}

type HubTab = "today" | "inbox" | "upcoming" | "general" | "projects" | "checklists";

const PRIORITY_COLORS: Record<string, string> = {
  p1: "#E05A47",
  p2: "#D99B38",
  p3: "#5B82B8",
  p4: "#6E6961",
};

export function ActionHubView({
  data,
  onRefresh,
  onToggleTask,
  onToggleMit,
  onStartFocus,
  onOpenAiPlan,
}: ActionHubViewProps) {
  const [tab, setTab] = useState<HubTab>("today");
  const [quickTitle, setQuickTitle] = useState("");
  const [showCompleted, setShowCompleted] = useState(false);

  // Task modal
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [tTitle, setTTitle] = useState("");
  const [tNotes, setTNotes] = useState("");
  const [tPriority, setTPriority] = useState("p3");
  const [tBucket, setTBucket] = useState("general");
  const [tDueAt, setTDueAt] = useState("");
  const [tEstMin, setTEstMin] = useState(30);
  const [tProjectId, setTProjectId] = useState("");
  const [tRecurrence, setTRecurrence] = useState("none");

  // Project / Checklist creation
  const [newProjName, setNewProjName] = useState("");
  const [newChkName, setNewChkName] = useState("");
  const [newItemText, setNewItemText] = useState<Record<string, string>>({});
  const [newSubtaskTitle, setNewSubtaskTitle] = useState("");

  const todayStr = new Date().toISOString().split("T")[0];

  const filteredTasks = useMemo(() => {
    const base = data.tasks.filter(
      (t) => !t.parentTaskId && (showCompleted ? true : t.status === "todo")
    );

    if (tab === "today") {
      return base.filter((t) => t.dueAt && t.dueAt <= todayStr);
    }
    if (tab === "inbox") {
      return base.filter((t) => t.bucket === "inbox" && !t.dueAt);
    }
    if (tab === "upcoming") {
      return base
        .filter((t) => t.dueAt && t.dueAt > todayStr)
        .sort((a, b) => (a.dueAt || "").localeCompare(b.dueAt || ""));
    }
    if (tab === "general") {
      return base.filter((t) => t.bucket === "general" || t.bucket === "someday");
    }
    return [];
  }, [data.tasks, tab, todayStr, showCompleted]);

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    const bucket =
      tab === "inbox"
        ? "inbox"
        : tab === "general"
        ? "general"
        : "scheduled";
    const dueAt = tab === "today" ? todayStr : null;

    await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: quickTitle.trim(),
        bucket,
        dueAt,
        priority: "p3",
      }),
    });
    setQuickTitle("");
    await onRefresh();
  };

  const openEditTask = (t: Task) => {
    setEditingTask(t);
    setTTitle(t.title);
    setTNotes(t.notes || "");
    setTPriority(t.priority);
    setTBucket(t.bucket);
    setTDueAt(t.dueAt || "");
    setTEstMin(t.estimatedMinutes ?? 30);
    setTProjectId(t.projectId || "");
    setTRecurrence(t.recurrence || "none");
    setTaskModalOpen(true);
  };

  const openNewTask = () => {
    setEditingTask(null);
    setTTitle("");
    setTNotes("");
    setTPriority("p3");
    setTBucket(tab === "general" ? "general" : tab === "inbox" ? "inbox" : "scheduled");
    setTDueAt(tab === "today" ? todayStr : "");
    setTEstMin(30);
    setTProjectId("");
    setTRecurrence("none");
    setTaskModalOpen(true);
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tTitle.trim()) return;
    await fetch("/api/tasks", {
      method: editingTask ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: editingTask?.id,
        title: tTitle.trim(),
        notes: tNotes,
        priority: tPriority,
        bucket: tDueAt ? "scheduled" : tBucket,
        dueAt: tDueAt || null,
        estimatedMinutes: Number(tEstMin),
        projectId: tProjectId || null,
        recurrence: tRecurrence,
      }),
    });
    setTaskModalOpen(false);
    await onRefresh();
  };

  const handleDeleteTask = async (id: string) => {
    await fetch(`/api/tasks?id=${id}`, { method: "DELETE" });
    setTaskModalOpen(false);
    await onRefresh();
  };

  const handleAddSubtask = async () => {
    if (!editingTask || !newSubtaskTitle.trim()) return;
    await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: newSubtaskTitle.trim(),
        parentTaskId: editingTask.id,
        bucket: editingTask.bucket,
        priority: "p3",
      }),
    });
    setNewSubtaskTitle("");
    await onRefresh();
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjName.trim()) return;
    await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: newProjName.trim() }),
    });
    setNewProjName("");
    await onRefresh();
  };

  const handleCreateChecklist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChkName.trim()) return;
    await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "checklist", title: newChkName.trim() }),
    });
    setNewChkName("");
    await onRefresh();
  };

  const handleAddChecklistItem = async (checklistId: string) => {
    const val = (newItemText[checklistId] || "").trim();
    if (!val) return;
    await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "checklist_item",
        checklistId,
        title: val,
      }),
    });
    setNewItemText((prev) => ({ ...prev, [checklistId]: "" }));
    await onRefresh();
  };

  const handleToggleChecklistItem = async (id: string, checked: boolean) => {
    await fetch("/api/projects", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "checklist_item", id, checked: !checked }),
    });
    await onRefresh();
  };

  const tabs: { id: HubTab; label: string }[] = [
    { id: "today", label: "Today" },
    { id: "inbox", label: "Inbox" },
    { id: "upcoming", label: "Upcoming" },
    { id: "general", label: "General & Someday" },
    { id: "projects", label: "Projects" },
    { id: "checklists", label: "Checklists" },
  ];

  return (
    <DeskSpread className="max-w-7xl mx-auto px-6 md:px-10 py-6 md:py-9">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 hairline-b">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#D99B38] mb-1">
            Work, Life Admin &amp; Goals
          </p>
          <h1 className="font-serif text-4xl md:text-5xl text-[#F3EFE6] leading-none">
            Action Hub
          </h1>
        </div>

        <div className="flex items-center gap-3">
          {tab !== "projects" && tab !== "checklists" && (
            <button
              type="button"
              onClick={() => setShowCompleted(!showCompleted)}
              className="px-3 py-2 rounded-xl bg-[#181715] hairline-all font-mono text-[11px] text-[#9E988E] hover:text-[#F3EFE6] cursor-pointer"
            >
              {showCompleted ? "Hide Done" : "Show Done"}
            </button>
          )}
          <motion.button
            whileTap={{ scale: 0.96 }}
            transition={SPRING_TACTILE}
            onClick={onOpenAiPlan}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#D99B38]/15 hover:bg-[#D99B38]/25 border border-[#D99B38]/30 text-[#D99B38] text-xs font-medium cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" /> Auto-Plan Day
          </motion.button>
          <motion.button
            whileTap={{ scale: 0.96 }}
            transition={SPRING_TACTILE}
            onClick={openNewTask}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D99B38] text-[#111110] text-xs font-semibold hover:bg-[#E3A846] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> New Task
          </motion.button>
        </div>
      </header>

      {/* Tabs */}
      <div className="py-4 hairline-b flex items-center gap-1 overflow-x-auto">
        {tabs.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className="relative px-4 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap cursor-pointer"
            >
              {active && (
                <motion.span
                  layoutId="hub-tab-pill"
                  transition={SPRING_TACTILE}
                  className="absolute inset-0 rounded-xl bg-[#22201D] hairline-all"
                />
              )}
              <span
                className={`relative z-10 ${
                  active ? "text-[#F3EFE6]" : "text-[#9E988E]"
                }`}
              >
                {t.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* TASK LIST TABS */}
      {tab !== "projects" && tab !== "checklists" && (
        <div className="mt-6 max-w-4xl">
          <form
            onSubmit={handleQuickAdd}
            className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-[#181715] hairline-all mb-6 focus-within:border-[#D99B38]/60 transition-colors"
          >
            <Plus className="w-4 h-4 text-[#D99B38] shrink-0" />
            <input
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder={`Add to ${tabs.find((x) => x.id === tab)?.label}...`}
              className="flex-1 bg-transparent text-sm text-[#F3EFE6] placeholder:text-[#6E6961] focus:outline-none"
            />
            <span className="font-mono text-[10px] text-[#6E6961]">ENTER</span>
          </form>

          {filteredTasks.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#6E6961] italic">
              Nothing here right now. Enjoy the clarity.
            </div>
          ) : (
            <div className="divide-y divide-[rgba(243,239,230,0.06)]">
              <AnimatePresence initial={false}>
                {filteredTasks.map((task) => {
                  const pColor = PRIORITY_COLORS[task.priority] ?? "#6E6961";
                  const proj = data.projects.find((p) => p.id === task.projectId);
                  const subtasks = data.tasks.filter((s) => s.parentTaskId === task.id);
                  const doneSubtasks = subtasks.filter((s) => s.status === "done").length;

                  return (
                    <motion.div
                      key={task.id}
                      layout
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2 }}
                      className="group flex items-center justify-between gap-4 py-3.5 px-2 rounded-lg hover:bg-[#161513] transition-colors"
                    >
                      <div
                        onClick={() => openEditTask(task)}
                        className="flex items-center gap-3.5 min-w-0 flex-1 cursor-pointer"
                      >
                        <TactileCheckbox
                          checked={task.status === "done"}
                          onChange={() => onToggleTask(task)}
                          accentColor={pColor}
                        />
                        <div className="min-w-0">
                          <p
                            className={`text-sm truncate ${
                              task.status === "done"
                                ? "line-through text-[#6E6961]"
                                : "text-[#F3EFE6]"
                            }`}
                          >
                            {task.title}
                          </p>
                          <div className="flex items-center gap-2.5 mt-0.5 font-mono text-[10px] text-[#9E988E]">
                            <span style={{ color: pColor }}>
                              {task.priority.toUpperCase()}
                            </span>
                            {task.dueAt && <span>Due {task.dueAt}</span>}
                            {proj && (
                              <span className="text-[#5B82B8]">#{proj.title}</span>
                            )}
                            {task.estimatedMinutes && (
                              <span>{task.estimatedMinutes}m</span>
                            )}
                            {subtasks.length > 0 && (
                              <span className="text-[#6B9E78]">
                                {doneSubtasks}/{subtasks.length} steps
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onToggleMit(task)}
                          title="Pin as Top 3 Priority (MIT)"
                          className="p-1.5 rounded-lg hover:bg-[#24221F] transition-colors cursor-pointer"
                        >
                          <Star
                            className={`w-3.5 h-3.5 ${
                              task.isMit
                                ? "fill-[#D99B38] text-[#D99B38]"
                                : "text-[#6E6961] opacity-0 group-hover:opacity-100"
                            }`}
                          />
                        </button>
                        {task.status === "todo" && (
                          <button
                            type="button"
                            onClick={() => onStartFocus(task)}
                            title="Start Focus Timer"
                            className="p-1.5 rounded-lg hover:bg-[#D99B38]/20 text-[#D99B38] opacity-0 group-hover:opacity-100 transition-all cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                          </button>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          )}
        </div>
      )}

      {/* PROJECTS TAB */}
      {tab === "projects" && (
        <div className="mt-6 space-y-6">
          <form
            onSubmit={handleCreateProject}
            className="flex items-center gap-3 max-w-md px-4 py-2.5 rounded-xl bg-[#181715] hairline-all"
          >
            <FolderKanban className="w-4 h-4 text-[#5B82B8]" />
            <input
              value={newProjName}
              onChange={(e) => setNewProjName(e.target.value)}
              placeholder="New project title..."
              className="flex-1 bg-transparent text-sm text-[#F3EFE6] focus:outline-none"
            />
            <button
              type="submit"
              className="text-xs font-mono text-[#D99B38] cursor-pointer"
            >
              ADD
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {data.projects.map((proj) => {
              const projTasks = data.tasks.filter((t) => t.projectId === proj.id);
              const doneCount = projTasks.filter((t) => t.status === "done").length;
              const pct =
                projTasks.length > 0
                  ? Math.round((doneCount / projTasks.length) * 100)
                  : 0;

              return (
                <div
                  key={proj.id}
                  className="rounded-2xl bg-[#161513] hairline-all p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-serif text-2xl text-[#F3EFE6]">
                        {proj.title}
                      </h3>
                      {proj.description && (
                        <p className="text-xs text-[#9E988E] mt-1">
                          {proj.description}
                        </p>
                      )}
                    </div>
                    {proj.dueDate && (
                      <span className="font-mono text-[10px] text-[#E05A47] bg-[#E05A47]/12 px-2 py-1 rounded-lg shrink-0">
                        Due {proj.dueDate}
                      </span>
                    )}
                  </div>

                  <div>
                    <div className="flex justify-between font-mono text-[10px] text-[#9E988E] mb-1.5">
                      <span>
                        {doneCount}/{projTasks.length} tasks
                      </span>
                      <span>{pct}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#24221F] overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${pct}%` }}
                        transition={{ duration: 0.4 }}
                        className="h-full bg-[#5B82B8] rounded-full"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* CHECKLISTS TAB */}
      {tab === "checklists" && (
        <div className="mt-6 space-y-6">
          <form
            onSubmit={handleCreateChecklist}
            className="flex items-center gap-3 max-w-md px-4 py-2.5 rounded-xl bg-[#181715] hairline-all"
          >
            <ListChecks className="w-4 h-4 text-[#6B9E78]" />
            <input
              value={newChkName}
              onChange={(e) => setNewChkName(e.target.value)}
              placeholder="New checklist (Groceries, Packing, Exam Kit)..."
              className="flex-1 bg-transparent text-sm text-[#F3EFE6] focus:outline-none"
            />
            <button
              type="submit"
              className="text-xs font-mono text-[#6B9E78] cursor-pointer"
            >
              ADD
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {data.checklists.map((chk) => {
              const items = data.checklistItems.filter(
                (i) => i.checklistId === chk.id
              );
              return (
                <div
                  key={chk.id}
                  className="rounded-2xl bg-[#161513] hairline-all p-5 space-y-4"
                >
                  <h3 className="font-serif text-2xl text-[#F3EFE6]">
                    {chk.title}
                  </h3>
                  <div className="space-y-2">
                    {items.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          handleToggleChecklistItem(item.id, item.checked)
                        }
                        className="w-full flex items-center gap-2.5 text-left text-sm py-1 cursor-pointer"
                      >
                        <span
                          className={`w-4 h-4 rounded flex items-center justify-center border transition-colors ${
                            item.checked
                              ? "bg-[#6B9E78] border-[#6B9E78] text-[#111110]"
                              : "border-white/25"
                          }`}
                        >
                          {item.checked && <Check className="w-3 h-3 stroke-[3]" />}
                        </span>
                        <span
                          className={
                            item.checked
                              ? "line-through text-[#6E6961]"
                              : "text-[#F3EFE6]"
                          }
                        >
                          {item.title}
                        </span>
                      </button>
                    ))}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleAddChecklistItem(chk.id);
                    }}
                    className="flex items-center gap-2 pt-2 hairline-t"
                  >
                    <input
                      value={newItemText[chk.id] || ""}
                      onChange={(e) =>
                        setNewItemText((prev) => ({
                          ...prev,
                          [chk.id]: e.target.value,
                        }))
                      }
                      placeholder="+ Add item..."
                      className="flex-1 bg-transparent text-xs text-[#F3EFE6] placeholder:text-[#6E6961] focus:outline-none"
                    />
                  </form>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Task Edit/Create Modal */}
      <ModalSheet open={taskModalOpen} onClose={() => setTaskModalOpen(false)}>
        <form onSubmit={handleSaveTask} className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-3xl text-[#F3EFE6]">
              {editingTask ? "Edit Task" : "New Task"}
            </h2>
            {editingTask && (
              <button
                type="button"
                onClick={() => handleDeleteTask(editingTask.id)}
                className="p-2 rounded-lg text-[#E05A47] hover:bg-[#E05A47]/15 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>

          <input
            autoFocus
            required
            value={tTitle}
            onChange={(e) => setTTitle(e.target.value)}
            placeholder="Task title..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#111110] hairline-all text-sm text-[#F3EFE6] focus:outline-none focus:border-[#D99B38]"
          />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block font-mono text-[10px] uppercase text-[#9E988E] mb-1">
                Priority
              </label>
              <select
                value={tPriority}
                onChange={(e) => setTPriority(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl bg-[#111110] hairline-all text-xs text-[#F3EFE6]"
              >
                <option value="p1">P1 · Urgent</option>
                <option value="p2">P2 · High</option>
                <option value="p3">P3 · Normal</option>
                <option value="p4">P4 · Low</option>
              </select>
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-[#9E988E] mb-1">
                Bucket
              </label>
              <select
                value={tBucket}
                onChange={(e) => setTBucket(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl bg-[#111110] hairline-all text-xs text-[#F3EFE6]"
              >
                <option value="inbox">Inbox</option>
                <option value="scheduled">Scheduled</option>
                <option value="general">General</option>
                <option value="someday">Someday</option>
              </select>
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-[#9E988E] mb-1">
                Due Date
              </label>
              <input
                type="date"
                value={tDueAt}
                onChange={(e) => setTDueAt(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl bg-[#111110] hairline-all text-xs font-mono text-[#F3EFE6]"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-[#9E988E] mb-1">
                Est. Mins
              </label>
              <input
                type="number"
                min={5}
                step={5}
                value={tEstMin}
                onChange={(e) => setTEstMin(Number(e.target.value))}
                className="w-full px-2.5 py-2 rounded-xl bg-[#111110] hairline-all text-xs font-mono text-[#F3EFE6]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-mono text-[10px] uppercase text-[#9E988E] mb-1">
                Project
              </label>
              <select
                value={tProjectId}
                onChange={(e) => setTProjectId(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl bg-[#111110] hairline-all text-xs text-[#F3EFE6]"
              >
                <option value="">None</option>
                {data.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-[#9E988E] mb-1">
                Recurrence
              </label>
              <select
                value={tRecurrence}
                onChange={(e) => setTRecurrence(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl bg-[#111110] hairline-all text-xs text-[#F3EFE6]"
              >
                <option value="none">None</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>
          </div>

          <textarea
            rows={2}
            value={tNotes}
            onChange={(e) => setTNotes(e.target.value)}
            placeholder="Notes..."
            className="w-full px-3.5 py-2 rounded-xl bg-[#111110] hairline-all text-sm text-[#F3EFE6] focus:outline-none"
          />

          {editingTask && (
            <div className="pt-2 space-y-2">
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#9E988E]">
                Subtasks
              </p>
              <div className="space-y-1.5 max-h-32 overflow-y-auto">
                {data.tasks
                  .filter((s) => s.parentTaskId === editingTask.id)
                  .map((sub) => (
                    <div
                      key={sub.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#141311] hairline-all"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <TactileCheckbox
                          checked={sub.status === "done"}
                          onChange={() => onToggleTask(sub)}
                          size={15}
                        />
                        <span
                          className={`text-xs truncate ${
                            sub.status === "done"
                              ? "line-through text-[#6E6961]"
                              : "text-[#F3EFE6]"
                          }`}
                        >
                          {sub.title}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await fetch(`/api/tasks?id=${sub.id}`, { method: "DELETE" });
                          await onRefresh();
                        }}
                        className="text-[#6E6961] hover:text-[#E05A47] cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
              </div>
              <div className="flex items-center gap-2">
                <input
                  value={newSubtaskTitle}
                  onChange={(e) => setNewSubtaskTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddSubtask();
                    }
                  }}
                  placeholder="+ Add subtask..."
                  className="flex-1 px-3 py-1.5 rounded-lg bg-[#111110] hairline-all text-xs text-[#F3EFE6] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddSubtask}
                  className="px-3 py-1.5 rounded-lg bg-[#24221F] text-xs text-[#D99B38] hover:bg-[#2E2B27] cursor-pointer"
                >
                  Add
                </button>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setTaskModalOpen(false)}
              className="px-4 py-2 text-xs text-[#9E988E] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#D99B38] text-[#111110] text-xs font-semibold cursor-pointer"
            >
              {editingTask ? "Save Changes" : "Create Task"}
            </button>
          </div>
        </form>
      </ModalSheet>
    </DeskSpread>
  );
}
