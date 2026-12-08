import { NextResponse } from "next/server";
import { db } from "@/db";
import { users, subjects, syllabusTopics } from "@/db/schema";

export const dynamic = "force-dynamic";

export async function GET() {
  const allUsers = db.select().from(users).all();
  const allSubjects = db.select().from(subjects).all();
  const allTopics = db.select().from(syllabusTopics).all();

  const topicsBySubject = new Map<string, typeof allTopics>();
  for (const t of allTopics) {
    const arr = topicsBySubject.get(t.subjectId) || [];
    arr.push(t);
    topicsBySubject.set(t.subjectId, arr);
  }

  // Full Syllabus Leaderboard
  const fullLeaderboard = allUsers
    .map((u) => {
      const userSubjs = allSubjects.filter((s) => s.userId === u.id);
      const userTopics = userSubjs.flatMap((s) => topicsBySubject.get(s.id) || []);
      const totalChapters = userTopics.length;
      const completedChapters = userTopics.filter((t) => t.status === "mastered").length;
      const revisedChapters = userTopics.filter((t) => t.status === "revised").length;
      const studyingChapters = userTopics.filter((t) => t.status === "in_progress").length;
      const completionPct =
        totalChapters > 0 ? Math.round((completedChapters / totalChapters) * 100) : 0;

      return {
        userId: u.id,
        username: u.username,
        avatarColor: u.avatarColor,
        studiedSeconds: u.studiedSeconds ?? 0,
        subjectCount: userSubjs.length,
        completedChapters,
        revisedChapters,
        studyingChapters,
        totalChapters,
        completionPct,
      };
    })
    .sort(
      (a, b) =>
        b.completionPct - a.completionPct ||
        b.completedChapters - a.completedChapters ||
        a.username.localeCompare(b.username)
    );

  // Subject-wise Leaderboard (grouped by normalized subject name)
  const subjectGroups = new Map<
    string,
    {
      displayName: string;
      entries: {
        userId: string;
        username: string;
        avatarColor: string;
        completedChapters: number;
        totalChapters: number;
        completionPct: number;
      }[];
    }
  >();

  for (const subj of allSubjects) {
    if (!subj.userId) continue;
    const owner = allUsers.find((u) => u.id === subj.userId);
    if (!owner) continue;

    const key = subj.name.trim().toLowerCase();
    const topics = topicsBySubject.get(subj.id) || [];
    const totalChapters = topics.length;
    const completedChapters = topics.filter((t) => t.status === "mastered").length;
    const completionPct =
      totalChapters > 0 ? Math.round((completedChapters / totalChapters) * 100) : 0;

    if (!subjectGroups.has(key)) {
      subjectGroups.set(key, {
        displayName: subj.name.trim(),
        entries: [],
      });
    }

    subjectGroups.get(key)!.entries.push({
      userId: owner.id,
      username: owner.username,
      avatarColor: owner.avatarColor,
      completedChapters,
      totalChapters,
      completionPct,
    });
  }

  const subjectLeaderboards = Array.from(subjectGroups.values())
    .map((grp) => ({
      subjectName: grp.displayName,
      entries: grp.entries.sort(
        (a, b) =>
          b.completionPct - a.completionPct ||
          b.completedChapters - a.completedChapters
      ),
    }))
    .sort((a, b) => b.entries.length - a.entries.length || a.subjectName.localeCompare(b.subjectName));

  return NextResponse.json({
    fullLeaderboard,
    subjectLeaderboards,
  });
}
