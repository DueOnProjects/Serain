import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const areas = sqliteTable("areas", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  icon: text("icon").notNull().default("Compass"),
  color: text("color").notNull().default("#5B82B8"),
  createdAt: text("created_at").notNull(),
});

export const projects = sqliteTable("projects", {
  id: text("id").primaryKey(),
  userId: text("user_id"),
  areaId: text("area_id").references(() => areas.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  description: text("description").default(""),
  status: text("status").notNull().default("active"), // active | paused | completed
  dueDate: text("due_date"),
  createdAt: text("created_at").notNull(),
});

export const tasks = sqliteTable("tasks", {
  id: text("id").primaryKey(),
  userId: text("user_id"),
  projectId: text("project_id").references(() => projects.id, { onDelete: "set null" }),
  areaId: text("area_id").references(() => areas.id, { onDelete: "set null" }),
  parentTaskId: text("parent_task_id"),
  title: text("title").notNull(),
  notes: text("notes").default(""),
  status: text("status").notNull().default("todo"), // todo | done
  priority: text("priority").notNull().default("p3"), // p1 | p2 | p3 | p4
  bucket: text("bucket").notNull().default("inbox"), // inbox | scheduled | general | someday
  isMit: integer("is_mit", { mode: "boolean" }).notNull().default(false),
  estimatedMinutes: integer("estimated_minutes").default(30),
  actualMinutes: integer("actual_minutes").default(0),
  dueAt: text("due_at"), // YYYY-MM-DD or ISO string
  completedAt: text("completed_at"),
  recurrence: text("recurrence").default("none"), // none | daily | weekly | monthly
  createdAt: text("created_at").notNull(),
});

export const checklists = sqliteTable("checklists", {
  id: text("id").primaryKey(),
  userId: text("user_id"),
  title: text("title").notNull(),
  category: text("category").notNull().default("general"),
  createdAt: text("created_at").notNull(),
});

export const checklistItems = sqliteTable("checklist_items", {
  id: text("id").primaryKey(),
  checklistId: text("checklist_id")
    .notNull()
    .references(() => checklists.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  checked: integer("checked", { mode: "boolean" }).notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const events = sqliteTable("events", {
  id: text("id").primaryKey(),
  userId: text("user_id"),
  areaId: text("area_id").references(() => areas.id, { onDelete: "set null" }),
  projectId: text("project_id").references(() => projects.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  category: text("category").notNull().default("event"), // exam | event | deadline | meeting | personal
  startAt: text("start_at").notNull(), // ISO or YYYY-MM-DDTHH:MM
  endAt: text("end_at"),
  allDay: integer("all_day", { mode: "boolean" }).notNull().default(false),
  location: text("location").default(""),
  description: text("description").default(""),
  isPinned: integer("is_pinned", { mode: "boolean" }).notNull().default(false),
  createdAt: text("created_at").notNull(),
});

export const timetableTemplates = sqliteTable("timetable_templates", {
  id: text("id").primaryKey(),
  userId: text("user_id"),
  name: text("name").notNull(),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(false),
  createdAt: text("created_at").notNull(),
});

export const timetableBlocks = sqliteTable("timetable_blocks", {
  id: text("id").primaryKey(),
  templateId: text("template_id")
    .notNull()
    .references(() => timetableTemplates.id, { onDelete: "cascade" }),
  areaId: text("area_id").references(() => areas.id, { onDelete: "set null" }),
  taskId: text("task_id").references(() => tasks.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  category: text("category").notNull().default("deep_work"), // class | work | training | deep_work | routine | rest
  dayOfWeek: integer("day_of_week").notNull(), // 0 (Sun) - 6 (Sat)
  startTime: text("start_time").notNull(), // HH:MM (24h)
  endTime: text("end_time").notNull(), // HH:MM (24h)
  color: text("color").notNull().default("#5B82B8"),
  specificDate: text("specific_date"), // nullable YYYY-MM-DD for one-off daily time-blocks
});

export const habits = sqliteTable("habits", {
  id: text("id").primaryKey(),
  areaId: text("area_id").references(() => areas.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  category: text("category").notNull().default("habit"), // training | habit
  frequency: text("frequency").notNull().default("daily"),
  targetMinutes: integer("target_minutes").default(30),
  createdAt: text("created_at").notNull(),
});

export const habitLogs = sqliteTable("habit_logs", {
  id: text("id").primaryKey(),
  habitId: text("habit_id")
    .notNull()
    .references(() => habits.id, { onDelete: "cascade" }),
  completedDate: text("completed_date").notNull(), // YYYY-MM-DD
  notes: text("notes").default(""),
});

export const notes = sqliteTable("notes", {
  id: text("id").primaryKey(),
  areaId: text("area_id").references(() => areas.id, { onDelete: "set null" }),
  projectId: text("project_id").references(() => projects.id, { onDelete: "set null" }),
  eventId: text("event_id").references(() => events.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  content: text("content").notNull().default(""),
  tags: text("tags").notNull().default(""),
  paraType: text("para_type").notNull().default("resource"), // project | area | resource | archive
  updatedAt: text("updated_at").notNull(),
  createdAt: text("created_at").notNull(),
});

export const dailyLogs = sqliteTable("daily_logs", {
  date: text("date").primaryKey(), // YYYY-MM-DD (or userId:YYYY-MM-DD)
  userId: text("user_id"),
  energy: text("energy").notNull().default("steady"), // low | steady | sharp
  reflection: text("reflection").notNull().default(""),
  scratchpad: text("scratchpad").notNull().default(""),
  updatedAt: text("updated_at").notNull(),
});

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  avatarColor: text("avatar_color").notNull().default("#D99B38"),
  studiedSeconds: integer("studied_seconds").notNull().default(0),
  createdAt: text("created_at").notNull(),
});

export const subjects = sqliteTable("subjects", {
  id: text("id").primaryKey(),
  userId: text("user_id").references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  code: text("code").default(""),
  color: text("color").notNull().default("#5B82B8"),
  examEventId: text("exam_event_id").references(() => events.id, { onDelete: "set null" }),
  createdAt: text("created_at").notNull(),
});

export const syllabusTopics = sqliteTable("syllabus_topics", {
  id: text("id").primaryKey(),
  subjectId: text("subject_id")
    .notNull()
    .references(() => subjects.id, { onDelete: "cascade" }),
  unit: text("unit").default(""),
  title: text("title").notNull(),
  status: text("status").notNull().default("not_started"), // not_started | in_progress | revised | mastered
  notes: text("notes").default(""),
  sortOrder: integer("sort_order").notNull().default(0),
  updatedAt: text("updated_at").notNull(),
});
