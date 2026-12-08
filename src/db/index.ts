import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "./schema";

const connectionString =
  process.env.DATABASE_URL ||
  process.env.POSTGRES_URL ||
  process.env.POSTGRES_PRISMA_URL ||
  "";

const globalForDb = globalThis as unknown as {
  __serainPool?: Pool;
  __serainSchemaPromise?: Promise<void>;
};

const pool =
  globalForDb.__serainPool ??
  new Pool({
    connectionString,
    ssl: connectionString.includes("localhost") ? false : { rejectUnauthorized: false },
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.__serainPool = pool;
}

export const db = drizzle(pool, { schema });

export async function ensureSchema(): Promise<void> {
  if (!connectionString) {
    throw new Error(
      "Missing DATABASE_URL or POSTGRES_URL environment variable for Postgres."
    );
  }
  if (globalForDb.__serainSchemaPromise) {
    return globalForDb.__serainSchemaPromise;
  }

  globalForDb.__serainSchemaPromise = (async () => {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS areas (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        icon TEXT NOT NULL DEFAULT 'Compass',
        color TEXT NOT NULL DEFAULT '#5B82B8',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        username TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        avatar_color TEXT NOT NULL DEFAULT '#D99B38',
        studied_seconds INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS projects (
        id TEXT PRIMARY KEY,
        user_id TEXT,
        area_id TEXT REFERENCES areas(id) ON DELETE SET NULL,
        title TEXT NOT NULL,
        description TEXT DEFAULT '',
        status TEXT NOT NULL DEFAULT 'active',
        due_date TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS tasks (
        id TEXT PRIMARY KEY,
        user_id TEXT,
        project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
        area_id TEXT REFERENCES areas(id) ON DELETE SET NULL,
        parent_task_id TEXT,
        title TEXT NOT NULL,
        notes TEXT DEFAULT '',
        status TEXT NOT NULL DEFAULT 'todo',
        priority TEXT NOT NULL DEFAULT 'p3',
        bucket TEXT NOT NULL DEFAULT 'inbox',
        is_mit BOOLEAN NOT NULL DEFAULT FALSE,
        estimated_minutes INTEGER DEFAULT 30,
        actual_minutes INTEGER DEFAULT 0,
        due_at TEXT,
        completed_at TEXT,
        recurrence TEXT DEFAULT 'none',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS checklists (
        id TEXT PRIMARY KEY,
        user_id TEXT,
        title TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'general',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS checklist_items (
        id TEXT PRIMARY KEY,
        checklist_id TEXT NOT NULL REFERENCES checklists(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        checked BOOLEAN NOT NULL DEFAULT FALSE,
        sort_order INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS events (
        id TEXT PRIMARY KEY,
        user_id TEXT,
        area_id TEXT REFERENCES areas(id) ON DELETE SET NULL,
        project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
        title TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'event',
        start_at TEXT NOT NULL,
        end_at TEXT,
        all_day BOOLEAN NOT NULL DEFAULT FALSE,
        location TEXT DEFAULT '',
        description TEXT DEFAULT '',
        is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS timetable_templates (
        id TEXT PRIMARY KEY,
        user_id TEXT,
        name TEXT NOT NULL,
        is_active BOOLEAN NOT NULL DEFAULT FALSE,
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
        user_id TEXT,
        energy TEXT NOT NULL DEFAULT 'steady',
        reflection TEXT NOT NULL DEFAULT '',
        scratchpad TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL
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

    const res = await pool.query("SELECT COUNT(*)::int as c FROM areas");
    if ((res.rows[0]?.c ?? 0) === 0) {
      const nowIso = new Date().toISOString();
      await db
        .insert(schema.areas)
        .values([
          { id: "area-work", name: "Work & Craft", icon: "Briefcase", color: "#D99B38", createdAt: nowIso },
          { id: "area-study", name: "Study & Exams", icon: "BookOpen", color: "#5B82B8", createdAt: nowIso },
          { id: "area-health", name: "Training & Health", icon: "Activity", color: "#6B9E78", createdAt: nowIso },
          { id: "area-life", name: "Life & Admin", icon: "Compass", color: "#E05A47", createdAt: nowIso },
        ])
        .onConflictDoNothing();
    }
  })();

  return globalForDb.__serainSchemaPromise;
}
