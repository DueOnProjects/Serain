import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { users, tasks } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required to save study time." }, { status: 401 });
  }

  const body = await req.json();
  const seconds = Math.max(0, Math.floor(Number(body.seconds || 0)));
  if (seconds <= 0) {
    return NextResponse.json({ studiedSeconds: user.studiedSeconds });
  }

  const nextTotal = (user.studiedSeconds || 0) + seconds;
  await db
    .update(users)
    .set({ studiedSeconds: nextTotal })
    .where(eq(users.id, user.id));

  if (body.taskId) {
    const taskRows = await db
      .select()
      .from(tasks)
      .where(and(eq(tasks.id, body.taskId), eq(tasks.userId, user.id)));
    const t = taskRows[0];
    if (t) {
      const addMins = Math.max(1, Math.round(seconds / 60));
      await db
        .update(tasks)
        .set({ actualMinutes: (t.actualMinutes ?? 0) + addMins })
        .where(eq(tasks.id, t.id));
    }
  }

  return NextResponse.json({ studiedSeconds: nextTotal });
}
