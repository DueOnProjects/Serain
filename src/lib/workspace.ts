import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  areas,
  projects,
  tasks,
  checklists,
  checklistItems,
  events,
  timetableTemplates,
  timetableBlocks,
  dailyLogs,
  subjects,
  syllabusTopics,
} from "@/db/schema";
import { getCurrentUser } from "./auth";

export async function getWorkspaceData() {
  const currentUser = await getCurrentUser();
  const allAreas = db.select().from(areas).all();

  if (!currentUser) {
    return {
      currentUser: null,
      areas: allAreas,
      projects: [],
      tasks: [],
      checklists: [],
      checklistItems: [],
      events: [],
      timetableTemplates: [],
      timetableBlocks: [],
      notes: [],
      dailyLogs: [],
      subjects: [],
      syllabusTopics: [],
    };
  }

  const uid = currentUser.id;
  const userProjects = db.select().from(projects).where(eq(projects.userId, uid)).all();
  const userTasks = db.select().from(tasks).where(eq(tasks.userId, uid)).all();
  const userChecklists = db.select().from(checklists).where(eq(checklists.userId, uid)).all();
  const chkIds = userChecklists.map((c) => c.id);
  const userChecklistItems =
    chkIds.length > 0
      ? db.select().from(checklistItems).where(inArray(checklistItems.checklistId, chkIds)).all()
      : [];

  const userEvents = db.select().from(events).where(eq(events.userId, uid)).all();
  const userTemplates = db
    .select()
    .from(timetableTemplates)
    .where(eq(timetableTemplates.userId, uid))
    .all();
  const tplIds = userTemplates.map((t) => t.id);
  const userBlocks =
    tplIds.length > 0
      ? db.select().from(timetableBlocks).where(inArray(timetableBlocks.templateId, tplIds)).all()
      : [];

  const userDailyLogs = db
    .select()
    .from(dailyLogs)
    .where(eq(dailyLogs.userId, uid))
    .all()
    .map((l) => ({
      ...l,
      date: l.date.includes(":") ? l.date.split(":")[1] : l.date,
    }));

  const userSubjects = db.select().from(subjects).where(eq(subjects.userId, uid)).all();
  const subjIds = userSubjects.map((s) => s.id);
  const userTopics =
    subjIds.length > 0
      ? db.select().from(syllabusTopics).where(inArray(syllabusTopics.subjectId, subjIds)).all()
      : [];

  return {
    currentUser,
    areas: allAreas,
    projects: userProjects,
    tasks: userTasks,
    checklists: userChecklists,
    checklistItems: userChecklistItems,
    events: userEvents,
    timetableTemplates: userTemplates,
    timetableBlocks: userBlocks,
    notes: [],
    dailyLogs: userDailyLogs,
    subjects: userSubjects,
    syllabusTopics: userTopics,
  };
}
