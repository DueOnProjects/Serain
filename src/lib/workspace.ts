import { eq, inArray } from "drizzle-orm";
import { db, ensureSchema } from "@/db";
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
  await ensureSchema();
  const currentUser = await getCurrentUser();
  const allAreas = await db.select().from(areas);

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
  const [
    userProjects,
    userTasks,
    userChecklists,
    userEvents,
    userTemplates,
    rawDailyLogs,
    userSubjects,
  ] = await Promise.all([
    db.select().from(projects).where(eq(projects.userId, uid)),
    db.select().from(tasks).where(eq(tasks.userId, uid)),
    db.select().from(checklists).where(eq(checklists.userId, uid)),
    db.select().from(events).where(eq(events.userId, uid)),
    db.select().from(timetableTemplates).where(eq(timetableTemplates.userId, uid)),
    db.select().from(dailyLogs).where(eq(dailyLogs.userId, uid)),
    db.select().from(subjects).where(eq(subjects.userId, uid)),
  ]);

  const chkIds = userChecklists.map((c) => c.id);
  const tplIds = userTemplates.map((t) => t.id);
  const subjIds = userSubjects.map((s) => s.id);

  const [userChecklistItems, userBlocks, userTopics] = await Promise.all([
    chkIds.length > 0
      ? db.select().from(checklistItems).where(inArray(checklistItems.checklistId, chkIds))
      : Promise.resolve([]),
    tplIds.length > 0
      ? db.select().from(timetableBlocks).where(inArray(timetableBlocks.templateId, tplIds))
      : Promise.resolve([]),
    subjIds.length > 0
      ? db.select().from(syllabusTopics).where(inArray(syllabusTopics.subjectId, subjIds))
      : Promise.resolve([]),
  ]);

  const userDailyLogs = rawDailyLogs.map((l) => ({
    ...l,
    date: l.date.includes(":") ? l.date.split(":")[1] : l.date,
  }));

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
