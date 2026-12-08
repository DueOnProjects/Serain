import { NextResponse } from "next/server";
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
  notes,
  dailyLogs,
  subjects,
  syllabusTopics,
} from "@/db/schema";

export const dynamic = "force-dynamic";

export async function GET() {
  const payload = {
    exportedAt: new Date().toISOString(),
    app: "Serain",
    data: {
      areas: db.select().from(areas).all(),
      projects: db.select().from(projects).all(),
      tasks: db.select().from(tasks).all(),
      checklists: db.select().from(checklists).all(),
      checklistItems: db.select().from(checklistItems).all(),
      events: db.select().from(events).all(),
      timetableTemplates: db.select().from(timetableTemplates).all(),
      timetableBlocks: db.select().from(timetableBlocks).all(),
      notes: db.select().from(notes).all(),
      dailyLogs: db.select().from(dailyLogs).all(),
      subjects: db.select().from(subjects).all(),
      syllabusTopics: db.select().from(syllabusTopics).all(),
    },
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="serain-backup-${new Date().toISOString().split("T")[0]}.json"`,
    },
  });
}
