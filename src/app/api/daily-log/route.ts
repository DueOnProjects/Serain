import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { dailyLogs } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required to save." }, { status: 401 });
  }

  const body = await req.json();
  const rawDate = body.date || new Date().toISOString().split("T")[0];
  const key = `${user.id}:${rawDate}`;
  const nowIso = new Date().toISOString();

  const existing = db
    .select()
    .from(dailyLogs)
    .where(eq(dailyLogs.date, key))
    .get();

  if (existing) {
    const updates: Record<string, unknown> = { updatedAt: nowIso };
    if ("energy" in body) updates.energy = body.energy;
    if ("reflection" in body) updates.reflection = body.reflection;
    if ("scratchpad" in body) updates.scratchpad = body.scratchpad;
    db.update(dailyLogs).set(updates).where(eq(dailyLogs.date, key)).run();
    const updated = db
      .select()
      .from(dailyLogs)
      .where(eq(dailyLogs.date, key))
      .get();
    return NextResponse.json({ ...updated, date: rawDate });
  }

  const row = {
    date: key,
    userId: user.id,
    energy: body.energy || "steady",
    reflection: body.reflection || "",
    scratchpad: body.scratchpad || "",
    updatedAt: nowIso,
  };
  db.insert(dailyLogs).values(row).run();
  return NextResponse.json({ ...row, date: rawDate }, { status: 201 });
}
