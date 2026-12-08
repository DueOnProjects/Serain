import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { projects, checklists, checklistItems } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required to save." }, { status: 401 });
  }

  const body = await req.json();
  const nowIso = new Date().toISOString();

  if (body.kind === "checklist") {
    const row = {
      id: `chk-${crypto.randomUUID().slice(0, 8)}`,
      userId: user.id,
      title: String(body.title || "New Checklist").trim(),
      category: body.category || "general",
      createdAt: nowIso,
    };
    await db.insert(checklists).values(row);
    return NextResponse.json(row, { status: 201 });
  }

  if (body.kind === "checklist_item") {
    const row = {
      id: `ci-${crypto.randomUUID().slice(0, 8)}`,
      checklistId: body.checklistId,
      title: String(body.title || "Item").trim(),
      checked: false,
      sortOrder: Number(body.sortOrder ?? 0),
    };
    await db.insert(checklistItems).values(row);
    return NextResponse.json(row, { status: 201 });
  }

  const row = {
    id: `proj-${crypto.randomUUID().slice(0, 8)}`,
    userId: user.id,
    areaId: body.areaId || null,
    title: String(body.title || "New Project").trim(),
    description: body.description || "",
    status: body.status || "active",
    dueDate: body.dueDate || null,
    createdAt: nowIso,
  };
  await db.insert(projects).values(row);
  return NextResponse.json(row, { status: 201 });
}

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required to save." }, { status: 401 });
  }

  const body = await req.json();
  if (body.kind === "checklist_item" && body.id) {
    const updates: Record<string, unknown> = {};
    if ("checked" in body) updates.checked = Boolean(body.checked);
    if ("title" in body) updates.title = body.title;
    await db.update(checklistItems).set(updates).where(eq(checklistItems.id, body.id));
    return NextResponse.json({ ok: true });
  }

  if (!body.id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  const updates: Record<string, unknown> = {};
  for (const k of ["title", "description", "status", "dueDate", "areaId"]) {
    if (k in body) updates[k] = body[k];
  }
  await db
    .update(projects)
    .set(updates)
    .where(and(eq(projects.id, body.id), eq(projects.userId, user.id)));
  return NextResponse.json({ ok: true });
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

  if (kind === "checklist") {
    await db
      .delete(checklists)
      .where(and(eq(checklists.id, id), eq(checklists.userId, user.id)));
  } else if (kind === "checklist_item") {
    await db.delete(checklistItems).where(eq(checklistItems.id, id));
  } else {
    await db
      .delete(projects)
      .where(and(eq(projects.id, id), eq(projects.userId, user.id)));
  }
  return NextResponse.json({ ok: true });
}
