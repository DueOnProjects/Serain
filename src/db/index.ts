import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import fs from "fs";
import path from "path";
import * as schema from "./schema";

function resolveDbPath(): string {
  if (process.env.DATABASE_PATH) return process.env.DATABASE_PATH;
  if (process.env.VERCEL) return path.join("/tmp", "serain.db");
  try {
    fs.accessSync(process.cwd(), fs.constants.W_OK);
    return path.join(process.cwd(), "serain.db");
  } catch {
    return path.join("/tmp", "serain.db");
  }
}

const dbPath = resolveDbPath();

const globalForDb = globalThis as unknown as {
  __serainSqlite?: Database.Database;
  __serainInitialized?: boolean;
};

const sqlite = globalForDb.__serainSqlite ?? new Database(dbPath);
globalForDb.__serainSqlite = sqlite;

sqlite.pragma("busy_timeout = 5000");
try {
  sqlite.pragma("journal_mode = WAL");
} catch {
  // Ignore WAL errors on filesystems that don't support it
}
sqlite.pragma("foreign_keys = ON");

export const db = drizzle(sqlite, { schema });

function ensureSchema() {
  if (globalForDb.__serainInitialized) return;

  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS areas (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      icon TEXT NOT NULL DEFAULT 'Compass',
      color TEXT NOT NULL DEFAULT '#5B82B8',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      area_id TEXT REFERENCES areas(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active',
      due_date TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
      area_id TEXT REFERENCES areas(id) ON DELETE SET NULL,
      parent_task_id TEXT,
      title TEXT NOT NULL,
      notes TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'todo',
      priority TEXT NOT NULL DEFAULT 'p3',
      bucket TEXT NOT NULL DEFAULT 'inbox',
      is_mit INTEGER NOT NULL DEFAULT 0,
      estimated_minutes INTEGER DEFAULT 30,
      actual_minutes INTEGER DEFAULT 0,
      due_at TEXT,
      completed_at TEXT,
      recurrence TEXT DEFAULT 'none',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS checklists (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'general',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS checklist_items (
      id TEXT PRIMARY KEY,
      checklist_id TEXT NOT NULL REFERENCES checklists(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      checked INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY,
      area_id TEXT REFERENCES areas(id) ON DELETE SET NULL,
      project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'event',
      start_at TEXT NOT NULL,
      end_at TEXT,
      all_day INTEGER NOT NULL DEFAULT 0,
      location TEXT DEFAULT '',
      description TEXT DEFAULT '',
      is_pinned INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS timetable_templates (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS timetable_blocks (
      id TEXT PRIMARY KEY,
      template_id TEXT NOT NULL REFERENCES timetable_templates(id) ON DELETE CASCADE,
      area_id TEXT REFERENCES areas(id) ON DELETE SET NULL,
      task_id TEXT REFERENCES tasks(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'deep_work',
      day_of_week INTEGER NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      color TEXT NOT NULL DEFAULT '#5B82B8',
      specific_date TEXT
    );

    CREATE TABLE IF NOT EXISTS habits (
      id TEXT PRIMARY KEY,
      area_id TEXT REFERENCES areas(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'habit',
      frequency TEXT NOT NULL DEFAULT 'daily',
      target_minutes INTEGER DEFAULT 30,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS habit_logs (
      id TEXT PRIMARY KEY,
      habit_id TEXT NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
      completed_date TEXT NOT NULL,
      notes TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS notes (
      id TEXT PRIMARY KEY,
      area_id TEXT REFERENCES areas(id) ON DELETE SET NULL,
      project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
      event_id TEXT REFERENCES events(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL DEFAULT '',
      tags TEXT NOT NULL DEFAULT '',
      para_type TEXT NOT NULL DEFAULT 'resource',
      updated_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS daily_logs (
      date TEXT PRIMARY KEY,
      energy TEXT NOT NULL DEFAULT 'steady',
      reflection TEXT NOT NULL DEFAULT '',
      scratchpad TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      avatar_color TEXT NOT NULL DEFAULT '#D99B38',
      studied_seconds INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS subjects (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      code TEXT DEFAULT '',
      color TEXT NOT NULL DEFAULT '#5B82B8',
      exam_event_id TEXT REFERENCES events(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS syllabus_topics (
      id TEXT PRIMARY KEY,
      subject_id TEXT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
      unit TEXT DEFAULT '',
      title TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'not_started',
      notes TEXT DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );
  `);

  // Safe migrations for existing databases
  const tablesWithUserId = [
    "projects",
    "tasks",
    "checklists",
    "events",
    "timetable_templates",
    "daily_logs",
    "subjects",
  ];
  for (const tbl of tablesWithUserId) {
    const cols = sqlite.prepare(`PRAGMA table_info(${tbl})`).all() as { name: string }[];
    if (!cols.some((c) => c.name === "user_id")) {
      sqlite.exec(`ALTER TABLE ${tbl} ADD COLUMN user_id TEXT;`);
    }
  }

  const userCols = sqlite.prepare("PRAGMA table_info(users)").all() as { name: string }[];
  if (!userCols.some((c) => c.name === "studied_seconds")) {
    sqlite.exec("ALTER TABLE users ADD COLUMN studied_seconds INTEGER NOT NULL DEFAULT 0;");
  }

  const initTx = sqlite.transaction(() => {
    const count = sqlite.prepare("SELECT COUNT(*) as c FROM areas").get() as { c: number };
    if (count.c === 0) {
      seedDatabase();
    }
  });
  initTx.immediate();

  globalForDb.__serainInitialized = true;
}

function addDays(date: Date, days: number): string {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d.toISOString().split("T")[0];
}

function seedDatabase() {
  const now = new Date();
  const nowIso = now.toISOString();
  const today = nowIso.split("T")[0];
  const tomorrow = addDays(now, 1);
  const in4Days = addDays(now, 4);
  const in9Days = addDays(now, 9);

  // Areas
  const areaRows = [
    { id: "area-work", name: "Work & Craft", icon: "Briefcase", color: "#D99B38", createdAt: nowIso },
    { id: "area-study", name: "Study & Exams", icon: "BookOpen", color: "#5B82B8", createdAt: nowIso },
    { id: "area-health", name: "Training & Health", icon: "Activity", color: "#6B9E78", createdAt: nowIso },
    { id: "area-life", name: "Life & Admin", icon: "Compass", color: "#E05A47", createdAt: nowIso },
  ];
  for (const a of areaRows) {
    db.insert(schema.areas).values(a).run();
  }

  // Projects
  db.insert(schema.projects)
    .values([
      {
        id: "proj-os",
        areaId: "area-study",
        title: "Operating Systems Final Prep",
        description: "Master virtual memory, scheduling, and concurrency before the final.",
        status: "active",
        dueDate: in4Days,
        createdAt: nowIso,
      },
      {
        id: "proj-serain",
        areaId: "area-work",
        title: "Q4 Portfolio & Studio",
        description: "Finalize case studies and deploy personal site.",
        status: "active",
        dueDate: in9Days,
        createdAt: nowIso,
      },
    ])
    .run();

  // Events
  db.insert(schema.events)
    .values([
      {
        id: "evt-os-exam",
        areaId: "area-study",
        projectId: "proj-os",
        title: "Operating Systems Final Exam",
        category: "exam",
        startAt: `${in4Days}T09:00`,
        endAt: `${in4Days}T12:00`,
        allDay: false,
        location: "Hall B — Engineering Block",
        description: "Covers chapters 4–9. Bring calculator and student ID.",
        isPinned: true,
        createdAt: nowIso,
      },
      {
        id: "evt-demo",
        areaId: "area-work",
        projectId: "proj-serain",
        title: "Design Review & Demo",
        category: "deadline",
        startAt: `${in9Days}T16:00`,
        endAt: `${in9Days}T17:00`,
        allDay: false,
        location: "Studio / Online",
        description: "Present final portfolio architecture.",
        isPinned: true,
        createdAt: nowIso,
      },
      {
        id: "evt-dentist",
        areaId: "area-life",
        title: "Morning Coffee & Weekly Planning",
        category: "personal",
        startAt: `${today}T08:30`,
        endAt: `${today}T09:15`,
        allDay: false,
        location: "Desk",
        description: "Set priorities for the week.",
        isPinned: false,
        createdAt: nowIso,
      },
    ])
    .run();

  // Tasks
  db.insert(schema.tasks)
    .values([
      {
        id: "task-1",
        projectId: "proj-os",
        areaId: "area-study",
        title: "Review page replacement & TLB notes",
        notes: "Focus on FIFO vs LRU anomalies.",
        status: "todo",
        priority: "p1",
        bucket: "scheduled",
        isMit: true,
        estimatedMinutes: 50,
        actualMinutes: 0,
        dueAt: today,
        recurrence: "none",
        createdAt: nowIso,
      },
      {
        id: "task-2",
        projectId: "proj-serain",
        areaId: "area-work",
        title: "Draft architecture case study intro",
        notes: "",
        status: "todo",
        priority: "p2",
        bucket: "scheduled",
        isMit: true,
        estimatedMinutes: 45,
        actualMinutes: 0,
        dueAt: today,
        recurrence: "none",
        createdAt: nowIso,
      },
      {
        id: "task-3",
        areaId: "area-life",
        title: "Order new running shoes & resistance bands",
        notes: "",
        status: "todo",
        priority: "p3",
        bucket: "general",
        isMit: false,
        estimatedMinutes: 15,
        actualMinutes: 0,
        recurrence: "none",
        createdAt: nowIso,
      },
      {
        id: "task-4",
        areaId: "area-study",
        title: "Solve 2024 past paper (timed 90m)",
        notes: "",
        status: "todo",
        priority: "p1",
        bucket: "scheduled",
        isMit: false,
        estimatedMinutes: 90,
        actualMinutes: 0,
        dueAt: tomorrow,
        recurrence: "none",
        createdAt: nowIso,
      },
      {
        id: "task-5",
        areaId: "area-life",
        title: "Clean up desktop & archive old screenshots",
        notes: "",
        status: "todo",
        priority: "p4",
        bucket: "inbox",
        isMit: false,
        estimatedMinutes: 20,
        actualMinutes: 0,
        recurrence: "none",
        createdAt: nowIso,
      },
    ])
    .run();

  // Checklists
  db.insert(schema.checklists)
    .values({ id: "chk-exam", title: "Exam Day Kit", category: "study", createdAt: nowIso })
    .run();
  db.insert(schema.checklistItems)
    .values([
      { id: "ci-1", checklistId: "chk-exam", title: "Student ID Card", checked: true, sortOrder: 0 },
      { id: "ci-2", checklistId: "chk-exam", title: "2 Black Pens + Mechanical Pencil", checked: false, sortOrder: 1 },
      { id: "ci-3", checklistId: "chk-exam", title: "Water Bottle", checked: false, sortOrder: 2 },
    ])
    .run();

  // Timetable Templates & Blocks
  db.insert(schema.timetableTemplates)
    .values([
      { id: "tt-regular", name: "Regular Week", isActive: true, createdAt: nowIso },
      { id: "tt-exam", name: "Exam Sprint", isActive: false, createdAt: nowIso },
    ])
    .run();

  const weekdayBlocks = [1, 2, 3, 4, 5].flatMap((day) => [
    {
      id: `tb-deep-${day}`,
      templateId: "tt-regular",
      areaId: "area-work",
      title: "Deep Work / Craft",
      category: "deep_work",
      dayOfWeek: day,
      startTime: "09:00",
      endTime: "11:30",
      color: "#D99B38",
    },
    {
      id: `tb-study-${day}`,
      templateId: "tt-regular",
      areaId: "area-study",
      title: "Study & Lecture Review",
      category: "class",
      dayOfWeek: day,
      startTime: "14:00",
      endTime: "16:00",
      color: "#5B82B8",
    },
  ]);

  db.insert(schema.timetableBlocks)
    .values([
      ...weekdayBlocks,
      {
        id: "tb-gym-1",
        templateId: "tt-regular",
        areaId: "area-health",
        title: "Strength Training",
        category: "training",
        dayOfWeek: 1,
        startTime: "17:30",
        endTime: "18:45",
        color: "#6B9E78",
      },
      {
        id: "tb-gym-3",
        templateId: "tt-regular",
        areaId: "area-health",
        title: "Strength Training",
        category: "training",
        dayOfWeek: 3,
        startTime: "17:30",
        endTime: "18:45",
        color: "#6B9E78",
      },
      {
        id: "tb-gym-5",
        templateId: "tt-regular",
        areaId: "area-health",
        title: "Conditioning & Run",
        category: "training",
        dayOfWeek: 5,
        startTime: "17:30",
        endTime: "18:30",
        color: "#6B9E78",
      },
      {
        id: "tb-sun-reset",
        templateId: "tt-regular",
        areaId: "area-life",
        title: "Weekly Reset & Planning",
        category: "routine",
        dayOfWeek: 0,
        startTime: "10:00",
        endTime: "11:30",
        color: "#E05A47",
      },
    ])
    .run();

  // Habits & Training
  db.insert(schema.habits)
    .values([
      { id: "hab-train", areaId: "area-health", title: "Strength / Cardio Session", category: "training", frequency: "daily", targetMinutes: 45, createdAt: nowIso },
      { id: "hab-read", areaId: "area-study", title: "Deep Reading (30m)", category: "habit", frequency: "daily", targetMinutes: 30, createdAt: nowIso },
      { id: "hab-water", areaId: "area-health", title: "Morning Mobility & Hydration", category: "habit", frequency: "daily", targetMinutes: 15, createdAt: nowIso },
    ])
    .run();

  // Seed last 3 days of habit logs for visual warmth
  db.insert(schema.habitLogs)
    .values([
      { id: "hl-1", habitId: "hab-train", completedDate: addDays(now, -2), notes: "Upper body" },
      { id: "hl-2", habitId: "hab-train", completedDate: addDays(now, -1), notes: "5km run" },
      { id: "hl-3", habitId: "hab-read", completedDate: addDays(now, -1), notes: "OS textbook ch. 7" },
      { id: "hl-4", habitId: "hab-water", completedDate: today, notes: "" },
    ])
    .run();

  // Second Brain Notes
  db.insert(schema.notes)
    .values([
      {
        id: "note-os-vm",
        areaId: "area-study",
        projectId: "proj-os",
        eventId: "evt-os-exam",
        title: "Virtual Memory & Paging",
        content: `# Virtual Memory & Paging\n\nKey concepts for [[Operating Systems Final Exam]] and [[TLB & Page Replacement]]:\n\n- **Page Table**: Maps virtual page numbers (VPN) to physical frame numbers (PFN).\n- **TLB Hit Ratio**: Effective Access Time = \`h * (TLB + Mem) + (1 - h) * (TLB + 2*Mem)\`.\n- **Thrashing**: Occurs when working set size exceeds available physical frames.`,
        tags: "os,exam,systems",
        paraType: "project",
        updatedAt: nowIso,
        createdAt: nowIso,
      },
      {
        id: "note-tlb",
        areaId: "area-study",
        projectId: "proj-os",
        title: "TLB & Page Replacement",
        content: `# TLB & Page Replacement\n\nRelated to [[Virtual Memory & Paging]].\n\n- **FIFO**: Suffers from Belady's anomaly.\n- **LRU**: Stack algorithm, no Belady's anomaly, higher hardware overhead.\n- **Clock (Second Chance)**: Practical approximation of LRU using a reference bit.`,
        tags: "os,memory",
        paraType: "resource",
        updatedAt: nowIso,
        createdAt: nowIso,
      },
    ])
    .run();

  // Starter Subject & Syllabus Topics
  db.insert(schema.subjects)
    .values({
      id: "subj-os",
      name: "Operating Systems",
      code: "CS-301",
      color: "#5B82B8",
      examEventId: "evt-os-exam",
      createdAt: nowIso,
    })
    .run();

  db.insert(schema.syllabusTopics)
    .values([
      {
        id: "syl-1",
        subjectId: "subj-os",
        unit: "Unit 1",
        title: "Processes, Threads & CPU Scheduling",
        status: "mastered",
        notes: "Reviewed FCFS, SJF, Round Robin, MLFQ.",
        sortOrder: 0,
        updatedAt: nowIso,
      },
      {
        id: "syl-2",
        subjectId: "subj-os",
        unit: "Unit 2",
        title: "Synchronization, Mutexes & Deadlocks",
        status: "revised",
        notes: "Banker's algorithm practice done.",
        sortOrder: 1,
        updatedAt: nowIso,
      },
      {
        id: "syl-3",
        subjectId: "subj-os",
        unit: "Unit 3",
        title: "Virtual Memory, Paging & TLB",
        status: "in_progress",
        notes: "Need to solve 3 more numericals on EAT.",
        sortOrder: 2,
        updatedAt: nowIso,
      },
      {
        id: "syl-4",
        subjectId: "subj-os",
        unit: "Unit 4",
        title: "File Systems & Disk Scheduling",
        status: "not_started",
        notes: "",
        sortOrder: 3,
        updatedAt: nowIso,
      },
    ])
    .run();
}

ensureSchema();
