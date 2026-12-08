import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { notes } from "@/db/schema";

export async function POST(req: Request) {
  const body = await req.json();
  const nowIso = new Date().toISOString();
  const row = {
    id: `note-${crypto.randomUUID().slice(0, 8)}`,
    areaId: body.areaId || null,
    projectId: body.projectId || null,
    eventId: body.eventId || null,
    title: String(body.title || "Untitled Note").trim(),
    content: body.content ?? "",
    tags: body.tags ?? "",
    paraType: body.paraType || "resource",
    updatedAt: nowIso,
    createdAt: nowIso,
  };
  db.insert(notes).values(row).run();
  return NextResponse.json(row, { status: 201 });
}

export async function PATCH(req: Request) {
  const body = await req.json();
  if (!body.id) return NextResponse.json({ error: "Missing note id" }, { status: 400 });

  const updates: Record<string, unknown> = { updatedAt: new Date().toISOString() };
  const allowed = ["title", "content", "tags", "paraType", "areaId", "projectId", "eventId"];
  for (const key of allowed) {
    if (key in body) updates[key] = body[key];
  }

  db.update(notes).set(updates).where(eq(notes.id, body.id)).run();
  const updated = db.select().from(notes).where(eq(notes.id, body.id)).get();
  return NextResponse.json(updated);
}

export async function DELETE(req: Request) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  db.delete(notes).where(eq(notes.id, id)).run();
  return NextResponse.json({ ok: true });
}
