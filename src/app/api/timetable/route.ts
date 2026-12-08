import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { timetableTemplates, timetableBlocks } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required to save." }, { status: 401 });
  }

  const body = await req.json();

  if (body.kind === "template") {
    const id = `tt-${crypto.randomUUID().slice(0, 8)}`;
    const row = {
      id,
      userId: user.id,
      name: String(body.name || "New Schedule").trim(),
      isActive: Boolean(body.isActive),
      createdAt: new Date().toISOString(),
    };
    if (row.isActive) {
      db.update(timetableTemplates)
        .set({ isActive: false })
        .where(eq(timetableTemplates.userId, user.id))
        .run();
    }
    db.insert(timetableTemplates).values(row).run();
    return NextResponse.json(row, { status: 201 });
  }

  if (body.repeatAllDays) {
    const days = [0, 1, 2, 3, 4, 5, 6];
    const rows = days.map((dow) => ({
      id: `tb-${crypto.randomUUID().slice(0, 8)}`,
      templateId: body.templateId,
      areaId: body.areaId || null,
      taskId: body.taskId || null,
      title: String(body.title || "Time Block").trim(),
      category: body.category || "deep_work",
      dayOfWeek: dow,
      startTime: body.startTime || "09:00",
      endTime: body.endTime || "10:00",
      color: body.color || "#5B82B8",
      specificDate: body.specificDate || null,
    }));
    for (const r of rows) {
      db.insert(timetableBlocks).values(r).run();
    }
    return NextResponse.json({ created: rows }, { status: 201 });
  }

  const id = `tb-${crypto.randomUUID().slice(0, 8)}`;
  const row = {
    id,
    templateId: body.templateId,
    areaId: body.areaId || null,
    taskId: body.taskId || null,
    title: String(body.title || "Time Block").trim(),
    category: body.category || "deep_work",
    dayOfWeek: Number(body.dayOfWeek ?? 1),
    startTime: body.startTime || "09:00",
    endTime: body.endTime || "10:00",
    color: body.color || "#5B82B8",
    specificDate: body.specificDate || null,
  };

  db.insert(timetableBlocks).values(row).run();
  return NextResponse.json(row, { status: 201 });
}

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required to save." }, { status: 401 });
  }

  const body = await req.json();

  if (body.kind === "activate_template" && body.id) {
    db.update(timetableTemplates)
      .set({ isActive: false })
      .where(eq(timetableTemplates.userId, user.id))
      .run();
    db.update(timetableTemplates)
      .set({ isActive: true })
      .where(and(eq(timetableTemplates.id, body.id), eq(timetableTemplates.userId, user.id)))
      .run();
    return NextResponse.json({ ok: true });
  }

  if (!body.id) {
    return NextResponse.json({ error: "Missing block id" }, { status: 400 });
  }

  const updates: Record<string, unknown> = {};
  const allowed = [
    "title",
    "category",
    "dayOfWeek",
    "startTime",
    "endTime",
    "color",
    "areaId",
    "taskId",
    "specificDate",
  ];
  for (const key of allowed) {
    if (key in body) updates[key] = body[key];
  }

  db.update(timetableBlocks).set(updates).where(eq(timetableBlocks.id, body.id)).run();
  const updated = db.select().from(timetableBlocks).where(eq(timetableBlocks.id, body.id)).get();
  return NextResponse.json(updated);
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required to save." }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  const kind = searchParams.get("kind");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  if (kind === "template") {
    db.delete(timetableTemplates)
      .where(and(eq(timetableTemplates.id, id), eq(timetableTemplates.userId, user.id)))
      .run();
  } else {
    db.delete(timetableBlocks).where(eq(timetableBlocks.id, id)).run();
  }
  return NextResponse.json({ ok: true });
}
