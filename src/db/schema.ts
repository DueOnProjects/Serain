import { pgTable, text, integer, boolean } from "drizzle-orm/pg-core";

export const areas = pgTable("areas", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  icon: text("icon").notNull().default("Compass"),
  color: text("color").notNull().default("#5B82B8"),
  createdAt: text("created_at").notNull(),
});

export const projects = pgTable("projects", {
  id: text("id").primaryKey(),
  userId: text("user_id"),
  areaId: text("area_id").references(() => areas.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  description: text("description").default(""),
  status: text("status").notNull().default("active"),
  dueDate: text("due_date"),
  createdAt: text("created_at").notNull(),
});

export const tasks = pgTable("tasks", {
  id: text("id").primaryKey(),
  userId: text("user_id"),
  projectId: text("project_id").references(() => projects.id, { onDelete: "set null" }),
  areaId: text("area_id").references(() => areas.id, { onDelete: "set null" }),
  parentTaskId: text("parent_task_id"),
  title: text("title").notNull(),
  notes: text("notes").default(""),
  status: text("status").notNull().default("todo"),
  priority: text("priority").notNull().default("p3"),
  bucket: text("bucket").notNull().default("inbox"),
  isMit: boolean("is_mit").notNull().default(false),
  estimatedMinutes: integer("estimated_minutes").default(30),
  actualMinutes: integer("actual_minutes").default(0),
  dueAt: text("due_at"),
  completedAt: text("completed_at"),
  recurrence: text("recurrence").default("none"),
  createdAt: text("created_at").notNull(),
});

export const checklists = pgTable("checklists", {
  id: text("id").primaryKey(),
  userId: text("user_id"),
  title: text("title").notNull(),
  category: text("category").notNull().default("general"),
  createdAt: text("created_at").notNull(),
});

export const checklistItems = pgTable("checklist_items", {
  id: text("id").primaryKey(),
  checklistId: text("checklist_id")
    .notNull()
    .references(() => checklists.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  checked: boolean("checked").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const events = pgTable("events", {
  id: text("id").primaryKey(),
  userId: text("user_id"),
  areaId: text("area_id").references(() => areas.id, { onDelete: "set null" }),
  projectId: text("project_id").references(() => projects.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  category: text("category").notNull().default("event"),
  startAt: text("start_at").notNull(),
  endAt: text("end_at"),
  allDay: boolean("all_day").notNull().default(false),
  location: text("location").default(""),
  description: text("description").default(""),
  isPinned: boolean("is_pinned").notNull().default(false),
  createdAt: text("created_at").notNull(),
});

export const timetableTemplates = pgTable("timetable_templates", {
  id: text("id").primaryKey(),
  userId: text("user_id"),
  name: text("name").notNull(),
  isActive: boolean("is_active").notNull().default(false),
  createdAt: text("created_at").notNull(),
});

export const timetableBlocks = pgTable("timetable_blocks", {
  id: text("id").primaryKey(),
  templateId: text("template_id")
    .notNull()
    .references(() => timetableTemplates.id, { onDelete: "cascade" }),
  areaId: text("area_id").references(() => areas.id, { onDelete: "set null" }),
  taskId: text("task_id").references(() => tasks.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  category: text("category").notNull().default("deep_work"),
  dayOfWeek: integer("day_of_week").notNull(),
  startTime: text("start_time").notNull(),
  endTime: text("end_time").notNull(),
  color: text("color").notNull().default("#5B82B8"),
  specificDate: text("specific_date"),
});

export const notes = pgTable("notes", {
  id: text("id").primaryKey(),
  areaId: text("area_id").references(() => areas.id, { onDelete: "set null" }),
  projectId: text("project_id").references(() => projects.id, { onDelete: "set null" }),
  eventId: text("event_id").references(() => events.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  content: text("content").notNull().default(""),
  tags: text("tags").notNull().default(""),
  paraType: text("para_type").notNull().default("resource"),
  updatedAt: text("updated_at").notNull(),
  createdAt: text("created_at").notNull(),
});

export const dailyLogs = pgTable("daily_logs", {
  date: text("date").primaryKey(),
  userId: text("user_id"),
  energy: text("energy").notNull().default("steady"),
  reflection: text("reflection").notNull().default(""),
  scratchpad: text("scratchpad").notNull().default(""),
  updatedAt: text("updated_at").notNull(),
});

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  avatarColor: text("avatar_color").notNull().default("#D99B38"),
  studiedSeconds: integer("studied_seconds").notNull().default(0),
  createdAt: text("created_at").notNull(),
});

export const subjects = pgTable("subjects", {
  id: text("id").primaryKey(),
  userId: text("user_id").references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  code: text("code").default(""),
  color: text("color").notNull().default("#5B82B8"),
  examEventId: text("exam_event_id").references(() => events.id, { onDelete: "set null" }),
  createdAt: text("created_at").notNull(),
});

export const syllabusTopics = pgTable("syllabus_topics", {
  id: text("id").primaryKey(),
  subjectId: text("subject_id")
    .notNull()
    .references(() => subjects.id, { onDelete: "cascade" }),
  unit: text("unit").default(""),
  title: text("title").notNull(),
  status: text("status").notNull().default("not_started"),
  notes: text("notes").default(""),
  sortOrder: integer("sort_order").notNull().default(0),
  updatedAt: text("updated_at").notNull(),
});
