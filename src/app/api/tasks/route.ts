import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { tasks } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required to save." }, { status: 401 });
  }

  const body = await req.json();
  const id = body.id || `task-${crypto.randomUUID().slice(0, 8)}`;
  const nowIso = new Date().toISOString();

  const row = {
    id,
    userId: user.id,
    projectId: body.projectId || null,
    areaId: body.areaId || null,
    parentTaskId: body.parentTaskId || null,
    title: String(body.title || "Untitled Task").trim(),
    notes: body.notes ?? "",
    status: body.status || "todo",
    priority: body.priority || "p3",
    bucket: body.bucket || (body.dueAt ? "scheduled" : "inbox"),
    isMit: Boolean(body.isMit),
    estimatedMinutes: Number(body.estimatedMinutes ?? 30),
    actualMinutes: Number(body.actualMinutes ?? 0),
    dueAt: body.dueAt || null,
    completedAt: body.status === "done" ? nowIso : null,
    recurrence: body.recurrence || "none",
    createdAt: nowIso,
  };

  db.insert(tasks).values(row).run();
  return NextResponse.json(row, { status: 201 });
}

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required to save." }, { status: 401 });
  }

  const body = await req.json();

  if (body.action === "rollover" && Array.isArray(body.ids) && body.targetDate) {
    for (const id of body.ids) {
      db.update(tasks)
        .set({ dueAt: body.targetDate, bucket: "scheduled" })
        .where(and(eq(tasks.id, id), eq(tasks.userId, user.id)))
        .run();
    }
    return NextResponse.json({ ok: true });
  }

  if (!body.id) {
    return NextResponse.json({ error: "Missing task id" }, { status: 400 });
  }

  const updates: Record<string, unknown> = {};
  const allowed = [
    "title",
    "notes",
    "status",
    "priority",
    "bucket",
    "isMit",
    "estimatedMinutes",
    "actualMinutes",
    "dueAt",
    "projectId",
    "areaId",
    "recurrence",
  ];

  for (const key of allowed) {
    if (key in body) {
      updates[key] = body[key];
    }
  }

  if ("status" in body) {
    updates.completedAt = body.status === "done" ? new Date().toISOString() : null;
  }

  db.update(tasks)
    .set(updates)
    .where(and(eq(tasks.id, body.id), eq(tasks.userId, user.id)))
    .run();
  const updated = db
    .select()
    .from(tasks)
    .where(and(eq(tasks.id, body.id), eq(tasks.userId, user.id)))
    .get();
  return NextResponse.json(updated);
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required to save." }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }
  db.delete(tasks).where(and(eq(tasks.id, id), eq(tasks.userId, user.id))).run();
  return NextResponse.json({ ok: true });
}
