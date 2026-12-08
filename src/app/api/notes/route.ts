import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, ensureSchema } from "@/db";
import { notes } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export async function POST(req: Request) {
  await ensureSchema();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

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
  await db.insert(notes).values(row);
  return NextResponse.json(row, { status: 201 });
}

export async function PATCH(req: Request) {
  await ensureSchema();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  const body = await req.json();
  if (!body.id) return NextResponse.json({ error: "Missing note id" }, { status: 400 });

  const updates: Record<string, unknown> = { updatedAt: new Date().toISOString() };
  const allowed = ["title", "content", "tags", "paraType", "areaId", "projectId", "eventId"];
  for (const key of allowed) {
    if (key in body) updates[key] = body[key];
  }

  await db.update(notes).set(updates).where(eq(notes.id, body.id));
  const rows = await db.select().from(notes).where(eq(notes.id, body.id));
  return NextResponse.json(rows[0] ?? null);
}

export async function DELETE(req: Request) {
  await ensureSchema();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  await db.delete(notes).where(eq(notes.id, id));
  return NextResponse.json({ ok: true });
}
