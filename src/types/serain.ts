export interface Area {
  id: string;
  name: string;
  icon: string;
  color: string;
  createdAt: string;
}

export interface Project {
  id: string;
  areaId: string | null;
  title: string;
  description: string | null;
  status: string; // active | paused | completed
  dueDate: string | null;
  createdAt: string;
}

export interface Task {
  id: string;
  projectId: string | null;
  areaId: string | null;
  parentTaskId: string | null;
  title: string;
  notes: string | null;
  status: string; // todo | done
  priority: string; // p1 | p2 | p3 | p4
  bucket: string; // inbox | scheduled | general | someday
  isMit: boolean;
  estimatedMinutes: number | null;
  actualMinutes: number | null;
  dueAt: string | null;
  completedAt: string | null;
  recurrence: string | null;
  createdAt: string;
}

export interface Checklist {
  id: string;
  title: string;
  category: string;
  createdAt: string;
}

export interface ChecklistItem {
  id: string;
  checklistId: string;
  title: string;
  checked: boolean;
  sortOrder: number;
}

export interface CalendarEvent {
  id: string;
  areaId: string | null;
  projectId: string | null;
  title: string;
  category: string; // exam | event | deadline | meeting | personal
  startAt: string;
  endAt: string | null;
  allDay: boolean;
  location: string | null;
  description: string | null;
  isPinned: boolean;
  createdAt: string;
}

export interface TimetableTemplate {
  id: string;
  name: string;
  isActive: boolean;
  createdAt: string;
}

export interface TimetableBlock {
  id: string;
  templateId: string;
  areaId: string | null;
  taskId: string | null;
  title: string;
  category: string; // class | work | training | deep_work | routine | rest
  dayOfWeek: number; // 0-6
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  color: string;
  specificDate: string | null;
}

export interface Note {
  id: string;
  areaId: string | null;
  projectId: string | null;
  eventId: string | null;
  title: string;
  content: string;
  tags: string;
  paraType: string; // project | area | resource | archive
  updatedAt: string;
  createdAt: string;
}

export interface DailyLog {
  date: string;
  energy: string; // low | steady | sharp
  reflection: string;
  scratchpad: string;
  updatedAt: string;
}

export interface UserProfile {
  id: string;
  username: string;
  avatarColor: string;
  studiedSeconds: number;
}

export interface Subject {
  id: string;
  userId?: string | null;
  name: string;
  code: string | null;
  color: string;
  examEventId: string | null;
  createdAt: string;
}

export interface SyllabusTopic {
  id: string;
  subjectId: string;
  unit: string | null;
  title: string;
  status: string; // not_started | in_progress | revised | mastered
  notes: string | null;
  sortOrder: number;
  updatedAt: string;
}

export interface WorkspaceData {
  currentUser: UserProfile | null;
  areas: Area[];
  projects: Project[];
  tasks: Task[];
  checklists: Checklist[];
  checklistItems: ChecklistItem[];
  events: CalendarEvent[];
  timetableTemplates: TimetableTemplate[];
  timetableBlocks: TimetableBlock[];
  notes: Note[];
  dailyLogs: DailyLog[];
  subjects: Subject[];
  syllabusTopics: SyllabusTopic[];
}

export type NavSection =
  | "desk"
  | "schedule"
  | "tasks"
  | "syllabus";
