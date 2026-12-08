import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, ensureSchema } from "@/db";
import { subjects, syllabusTopics } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export async function POST(req: Request) {
  await ensureSchema();
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required to save." }, { status: 401 });
  }

  const body = await req.json();
  const nowIso = new Date().toISOString();

  if (body.kind === "subject") {
    const row = {
      id: `subj-${crypto.randomUUID().slice(0, 8)}`,
      userId: user.id,
      name: String(body.name || "Untitled Subject").trim(),
      code: body.code || "",
      color: body.color || "#5B82B8",
      examEventId: body.examEventId || null,
      createdAt: nowIso,
    };
    await db.insert(subjects).values(row);
    return NextResponse.json(row, { status: 201 });
  }

  if (Array.isArray(body.titles) && body.subjectId) {
    const existing = await db
      .select()
      .from(syllabusTopics)
      .where(eq(syllabusTopics.subjectId, body.subjectId));
    let order = existing.length;

    const created = [];
    for (const rawTitle of body.titles) {
      const clean = String(rawTitle).trim();
      if (!clean) continue;
      const row = {
        id: `syl-${crypto.randomUUID().slice(0, 8)}`,
        subjectId: body.subjectId,
        unit: body.unit || "",
        title: clean,
        status: "not_started",
        notes: "",
        sortOrder: order++,
        updatedAt: nowIso,
      };
      await db.insert(syllabusTopics).values(row);
      created.push(row);
    }
    return NextResponse.json({ created }, { status: 201 });
  }

  const row = {
    id: `syl-${crypto.randomUUID().slice(0, 8)}`,
    subjectId: body.subjectId,
    unit: body.unit || "",
    title: String(body.title || "Untitled Topic").trim(),
    status: body.status || "not_started",
    notes: body.notes || "",
    sortOrder: Number(body.sortOrder ?? 0),
    updatedAt: nowIso,
  };
  await db.insert(syllabusTopics).values(row);
  return NextResponse.json(row, { status: 201 });
}

export async function PATCH(req: Request) {
  await ensureSchema();
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required to save." }, { status: 401 });
  }

  const body = await req.json();
  const nowIso = new Date().toISOString();

  if (body.kind === "subject" && body.id) {
    const updates: Record<string, unknown> = {};
    for (const k of ["name", "code", "color", "examEventId"]) {
      if (k in body) updates[k] = body[k];
    }
    await db.update(subjects).set(updates).where(eq(subjects.id, body.id));
    return NextResponse.json({ ok: true });
  }

  if (!body.id) {
    return NextResponse.json({ error: "Missing topic id" }, { status: 400 });
  }

  const updates: Record<string, unknown> = { updatedAt: nowIso };
  for (const k of ["title", "unit", "status", "notes", "sortOrder"]) {
    if (k in body) updates[k] = body[k];
  }

  await db.update(syllabusTopics).set(updates).where(eq(syllabusTopics.id, body.id));
  const rows = await db
    .select()
    .from(syllabusTopics)
    .where(eq(syllabusTopics.id, body.id));
  return NextResponse.json(rows[0] ?? null);
}

export async function DELETE(req: Request) {
  await ensureSchema();
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required to save." }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  const kind = searchParams.get("kind");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  if (kind === "subject") {
    await db.delete(subjects).where(eq(subjects.id, id));
  } else {
    await db.delete(syllabusTopics).where(eq(syllabusTopics.id, id));
  }
  return NextResponse.json({ ok: true });
}
