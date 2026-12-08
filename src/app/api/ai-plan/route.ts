import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { tasks, events, timetableTemplates, timetableBlocks } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

interface PlanSlot {
  taskId: string;
  title: string;
  priority: string;
  startTime: string;
  endTime: string;
  dayOfWeek: number;
  specificDate: string;
  color: string;
  reason: string;
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + (m || 0);
}

function fromMinutes(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

const PRIORITY_SCORE: Record<string, number> = {
  p1: 40,
  p2: 28,
  p3: 16,
  p4: 8,
};

const PRIORITY_COLOR: Record<string, string> = {
  p1: "#E05A47",
  p2: "#D99B38",
  p3: "#5B82B8",
  p4: "#6B9E78",
};

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required to auto-plan." }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));

  // Apply an approved plan directly to timetable_blocks
  if (body.action === "apply" && Array.isArray(body.slots)) {
    const activeTpl =
      db
        .select()
        .from(timetableTemplates)
        .where(and(eq(timetableTemplates.userId, user.id), eq(timetableTemplates.isActive, true)))
        .get() ??
      db.select().from(timetableTemplates).where(eq(timetableTemplates.userId, user.id)).all()[0];

    if (!activeTpl) {
      return NextResponse.json({ error: "No timetable template found" }, { status: 400 });
    }

    for (const slot of body.slots as PlanSlot[]) {
      db.insert(timetableBlocks)
        .values({
          id: `tb-ai-${crypto.randomUUID().slice(0, 8)}`,
          templateId: activeTpl.id,
          taskId: slot.taskId,
          title: slot.title,
          category: "deep_work",
          dayOfWeek: slot.dayOfWeek,
          startTime: slot.startTime,
          endTime: slot.endTime,
          color: slot.color || "#D99B38",
          specificDate: slot.specificDate,
        })
        .run();

      // Mark task as scheduled for that date if it had no due date
      db.update(tasks)
        .set({ bucket: "scheduled", dueAt: slot.specificDate })
        .where(eq(tasks.id, slot.taskId))
        .run();
    }

    return NextResponse.json({ ok: true, applied: body.slots.length });
  }

  // Generate a smart time-managed plan for today
  const now = new Date();
  const todayStr = body.date || now.toISOString().split("T")[0];
  const dayOfWeek = new Date(`${todayStr}T12:00:00`).getDay();

  const allTasks = db.select().from(tasks).where(eq(tasks.userId, user.id)).all();
  const pendingTasks = allTasks.filter((t) => t.status === "todo" && !t.parentTaskId);

  const activeTpl =
    db
      .select()
      .from(timetableTemplates)
      .where(and(eq(timetableTemplates.userId, user.id), eq(timetableTemplates.isActive, true)))
      .get() ??
    db.select().from(timetableTemplates).where(eq(timetableTemplates.userId, user.id)).all()[0];

  const existingBlocks = activeTpl
    ? db
        .select()
        .from(timetableBlocks)
        .all()
        .filter(
          (b) =>
            b.templateId === activeTpl.id &&
            ((b.specificDate && b.specificDate === todayStr) ||
              (!b.specificDate && b.dayOfWeek === dayOfWeek))
        )
    : [];

  const todayEvents = db
    .select()
    .from(events)
    .where(eq(events.userId, user.id))
    .all()
    .filter((e) => e.startAt.startsWith(todayStr) && !e.allDay);

  // Build busy intervals in minutes [start, end]
  const busy: [number, number][] = [];
  for (const b of existingBlocks) {
    busy.push([toMinutes(b.startTime), toMinutes(b.endTime)]);
  }
  for (const ev of todayEvents) {
    const startPart = ev.startAt.split("T")[1]?.slice(0, 5);
    if (startPart) {
      const s = toMinutes(startPart);
      const endPart = ev.endAt?.split("T")[1]?.slice(0, 5);
      const e = endPart ? toMinutes(endPart) : s + 60;
      busy.push([s, e]);
    }
  }

  // Respect current time if planning today
  const currentMins = now.getHours() * 60 + now.getMinutes();
  const dayStart = Math.max(8 * 60, Math.ceil(currentMins / 15) * 15);
  const dayEnd = 22 * 60;

  busy.sort((a, b) => a[0] - b[0]);

  // Compute free intervals
  const free: [number, number][] = [];
  let cursor = dayStart;
  for (const [bs, be] of busy) {
    if (bs > cursor) {
      free.push([cursor, Math.min(bs, dayEnd)]);
    }
    cursor = Math.max(cursor, be + 10); // 10m transition buffer
  }
  if (cursor < dayEnd) {
    free.push([cursor, dayEnd]);
  }

  // Score and sort tasks thoughtfully
  const scoredTasks = [...pendingTasks].sort((a, b) => {
    const score = (t: typeof a) => {
      let s = PRIORITY_SCORE[t.priority] ?? 10;
      if (t.isMit) s += 35;
      if (t.dueAt && t.dueAt < todayStr) s += 45; // Overdue
      else if (t.dueAt === todayStr) s += 25; // Due today
      else if (t.bucket === "general") s += 5;
      return s;
    };
    return score(b) - score(a);
  });

  // Optional Gemini enhancement if GEMINI_API_KEY is configured
  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey && scoredTasks.length > 0) {
    try {
      const prompt = `You are Serain's AI Time Architect. Schedule the user's pending tasks into the available free time slots for ${todayStr}.
Available free slots (HH:MM): ${free.map(([s, e]) => `${fromMinutes(s)}-${fromMinutes(e)}`).join(", ")}.
Tasks: ${JSON.stringify(
        scoredTasks.slice(0, 10).map((t) => ({
          id: t.id,
          title: t.title,
          priority: t.priority,
          isMit: t.isMit,
          dueAt: t.dueAt,
          estimatedMinutes: t.estimatedMinutes ?? 30,
        }))
      )}
Return ONLY valid JSON: {"summary": "2-sentence strategy", "slots": [{"taskId": "...", "startTime": "HH:MM", "endTime": "HH:MM", "reason": "short why"}]}`;

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: "application/json" },
          }),
        }
      );

      if (res.ok) {
        const json = await res.json();
        const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          const parsed = JSON.parse(text);
          const aiSlots: PlanSlot[] = (parsed.slots || [])
            .map((s: { taskId: string; startTime: string; endTime: string; reason: string }) => {
              const t = scoredTasks.find((x) => x.id === s.taskId);
              if (!t) return null;
              return {
                taskId: t.id,
                title: t.title,
                priority: t.priority,
                startTime: s.startTime,
                endTime: s.endTime,
                dayOfWeek,
                specificDate: todayStr,
                color: PRIORITY_COLOR[t.priority] ?? "#D99B38",
                reason: s.reason,
              };
            })
            .filter(Boolean);

          if (aiSlots.length > 0) {
            return NextResponse.json({
              mode: "gemini",
              summary: parsed.summary || "Scheduled by Gemini Time Architect.",
              slots: aiSlots,
              unscheduledCount: Math.max(0, pendingTasks.length - aiSlots.length),
            });
          }
        }
      }
    } catch {
      // Fall back gracefully to local architect
    }
  }

  // Deterministic Local Time-Architect Engine
  const plan: PlanSlot[] = [];
  const remainingFree = free.map(([s, e]) => [s, e] as [number, number]);

  for (const task of scoredTasks) {
    const dur = Math.max(15, Math.min(task.estimatedMinutes ?? 30, 120));
    const slotIdx = remainingFree.findIndex(([s, e]) => e - s >= dur);
    if (slotIdx === -1) continue;

    const [fs, fe] = remainingFree[slotIdx];
    const start = fs;
    const end = fs + dur;

    let reason = "Balanced into an open focus window.";
    if (task.dueAt && task.dueAt < todayStr) {
      reason = "Overdue item — placed in the earliest available slot to clear backlog.";
    } else if (task.isMit) {
      reason = "Top Priority (MIT) — anchored into high-focus time before lower-priority work.";
    } else if (task.priority === "p1") {
      reason = "P1 Urgent — scheduled ahead of standard tasks with a 10m buffer.";
    } else if (task.dueAt === todayStr) {
      reason = "Due today — slotted to guarantee same-day completion.";
    } else if (dur <= 20) {
      reason = "Quick win — tucked into a compact gap between larger blocks.";
    }

    plan.push({
      taskId: task.id,
      title: task.title,
      priority: task.priority,
      startTime: fromMinutes(start),
      endTime: fromMinutes(end),
      dayOfWeek,
      specificDate: todayStr,
      color: PRIORITY_COLOR[task.priority] ?? "#D99B38",
      reason,
    });

    // Advance free interval with 10m breathing room
    const nextStart = end + 10;
    if (nextStart >= fe) {
      remainingFree.splice(slotIdx, 1);
    } else {
      remainingFree[slotIdx][0] = nextStart;
    }
  }

  const totalPlannedMins = plan.reduce(
    (acc, s) => acc + (toMinutes(s.endTime) - toMinutes(s.startTime)),
    0
  );

  const summary =
    plan.length > 0
      ? `Mapped ${plan.length} tasks (${totalPlannedMins}m total) around your existing timetable & events, prioritizing MITs and deadlines with 10-minute buffers.`
      : "Your schedule is already full for today, or you have no pending tasks to place.";

  return NextResponse.json({
    mode: "local-architect",
    summary,
    slots: plan,
    unscheduledCount: Math.max(0, pendingTasks.length - plan.length),
  });
}
