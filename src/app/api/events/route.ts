import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { events } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required to save." }, { status: 401 });
  }

  const body = await req.json();
  const id = body.id || `evt-${crypto.randomUUID().slice(0, 8)}`;
  const nowIso = new Date().toISOString();

  const row = {
    id,
    userId: user.id,
    areaId: body.areaId || null,
    projectId: body.projectId || null,
    title: String(body.title || "Untitled Event").trim(),
    category: body.category || "event",
    startAt: body.startAt,
    endAt: body.endAt || null,
    allDay: Boolean(body.allDay),
    location: body.location || "",
    description: body.description || "",
    isPinned: Boolean(body.isPinned),
    createdAt: nowIso,
  };

  await db.insert(events).values(row);
  return NextResponse.json(row, { status: 201 });
}

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required to save." }, { status: 401 });
  }

  const body = await req.json();
  if (!body.id) {
    return NextResponse.json({ error: "Missing event id" }, { status: 400 });
  }

  const updates: Record<string, unknown> = {};
  const allowed = [
    "title",
    "category",
    "startAt",
    "endAt",
    "allDay",
    "location",
    "description",
    "isPinned",
    "areaId",
    "projectId",
  ];
  for (const key of allowed) {
    if (key in body) updates[key] = body[key];
  }

  await db
    .update(events)
    .set(updates)
    .where(and(eq(events.id, body.id), eq(events.userId, user.id)));
  const rows = await db
    .select()
    .from(events)
    .where(and(eq(events.id, body.id), eq(events.userId, user.id)));
  return NextResponse.json(rows[0] ?? null);
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required to save." }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  await db.delete(events).where(and(eq(events.id, id), eq(events.userId, user.id)));
  return NextResponse.json({ ok: true });
}
