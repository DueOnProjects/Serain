"use client";

import React, { useEffect, useState, useCallback } from "react";
import { motion } from "framer-motion";
import { Trophy, RefreshCw, BookOpen, UserPlus, Clock } from "lucide-react";
import type { UserProfile } from "@/types/serain";
import { StaggerList, StaggerItem, SPRING_TACTILE } from "./MotionPrimitives";
import { formatStudyDuration } from "./FocusOverlay";

interface FullEntry {
  userId: string;
  username: string;
  avatarColor: string;
  studiedSeconds: number;
  subjectCount: number;
  completedChapters: number;
  revisedChapters: number;
  studyingChapters: number;
  totalChapters: number;
  completionPct: number;
}

interface SubjectBoard {
  subjectName: string;
  entries: {
    userId: string;
    username: string;
    avatarColor: string;
    completedChapters: number;
    totalChapters: number;
    completionPct: number;
  }[];
}

interface LeaderboardPanelProps {
  currentUser: UserProfile | null;
  onOpenAuth: () => void;
}

export function LeaderboardPanel({
  currentUser,
  onOpenAuth,
}: LeaderboardPanelProps) {
  const [full, setFull] = useState<FullEntry[]>([]);
  const [subjects, setSubjects] = useState<SubjectBoard[]>([]);
  const [selectedSubject, setSelectedSubject] = useState<string>("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/leaderboard", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setFull(json.fullLeaderboard || []);
        const subjs: SubjectBoard[] = json.subjectLeaderboards || [];
        setSubjects(subjs);
        if (subjs.length > 0 && !selectedSubject) {
          setSelectedSubject(subjs[0].subjectName);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [selectedSubject]);

  useEffect(() => {
    load();
  }, [load]);

  const activeSubjectBoard =
    subjects.find((s) => s.subjectName === selectedSubject) ?? subjects[0];

  return (
    <div className="mt-6 space-y-8">
      {/* Banner if not signed in */}
      {!currentUser && (
        <div className="rounded-2xl bg-[#181715] border border-[#D99B38]/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-[#F3EFE6]">
              Sign in or create an account to appear on the leaderboard
            </p>
            <p className="text-xs text-[#9E988E]">
              Only your syllabus &amp; chapter progress is shared—tasks and schedule stay private.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAuth}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D99B38] text-[#111110] text-xs font-semibold cursor-pointer shrink-0"
          >
            <UserPlus className="w-3.5 h-3.5" /> Sign In / Register
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* LEFT: Full Syllabus Leaderboard */}
        <section className="lg:col-span-6 rounded-2xl bg-[#151412] hairline-all p-6 space-y-5">
          <div className="flex items-center justify-between pb-4 hairline-b">
            <div className="flex items-center gap-2.5">
              <Trophy className="w-5 h-5 text-[#D99B38]" />
              <div>
                <h2 className="font-serif text-2xl text-[#F3EFE6]">
                  Full Syllabus Standings
                </h2>
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#6E6961]">
                  Overall Chapters Completed
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={load}
              className="p-2 rounded-lg bg-[#1C1B18] hover:bg-[#24221F] hairline-all text-[#9E988E] cursor-pointer"
              title="Refresh"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>

          {full.length === 0 ? (
            <p className="text-sm text-[#6E6961] py-6 text-center italic">
              No accounts registered yet. Create an account to start!
            </p>
          ) : (
            <StaggerList className="space-y-3">
              {full.map((entry, idx) => {
                const isMe = currentUser?.id === entry.userId;
                return (
                  <StaggerItem key={entry.userId}>
                    <div
                      className={`p-3.5 rounded-xl hairline-all space-y-2 ${
                        isMe
                          ? "bg-[#1E1C17] border-[#D99B38]/45"
                          : "bg-[#181715]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`font-mono text-xs w-5 text-center tabular-nums ${
                              idx === 0
                                ? "text-[#D99B38] font-bold"
                                : "text-[#6E6961]"
                            }`}
                          >
                            #{idx + 1}
                          </span>
                          <div
                            className="w-7 h-7 rounded-full flex items-center justify-center font-serif text-sm text-[#111110] shrink-0"
                            style={{ backgroundColor: entry.avatarColor }}
                          >
                            {entry.username[0].toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#F3EFE6] truncate">
                              @{entry.username}
                              {isMe && (
                                <span className="ml-2 font-mono text-[9px] uppercase text-[#D99B38]">
                                  You
                                </span>
                              )}
                            </p>
                            <p className="font-mono text-[10px] text-[#6E6961] flex items-center gap-2 flex-wrap">
                              <span>
                                {entry.completedChapters}/{entry.totalChapters} chapters ·{" "}
                                {entry.subjectCount} subjects
                              </span>
                              <span className="inline-flex items-center gap-1 text-[#D99B38]">
                                <Clock className="w-3 h-3" />
                                {formatStudyDuration(entry.studiedSeconds ?? 0)}
                              </span>
                            </p>
                          </div>
                        </div>

                        <span className="font-serif text-2xl text-[#F3EFE6] tabular-nums shrink-0">
                          {entry.completionPct}%
                        </span>
                      </div>

                      <div className="h-1.5 rounded-full bg-[#24221F] overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${entry.completionPct}%` }}
                          transition={{ duration: 0.45 }}
                          className="h-full rounded-full"
                          style={{
                            backgroundColor: isMe ? "#D99B38" : "#6B9E78",
                          }}
                        />
                      </div>
                    </div>
                  </StaggerItem>
                );
              })}
            </StaggerList>
          )}
        </section>

        {/* RIGHT: Subject-Wise Leaderboard */}
        <section className="lg:col-span-6 rounded-2xl bg-[#151412] hairline-all p-6 space-y-5">
          <div className="flex items-center gap-2.5 pb-4 hairline-b">
            <BookOpen className="w-5 h-5 text-[#5B82B8]" />
            <div>
              <h2 className="font-serif text-2xl text-[#F3EFE6]">
                Subject-Wise Standings
              </h2>
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#6E6961]">
                Head-to-Head by Subject Name
              </p>
            </div>
          </div>

          {subjects.length === 0 ? (
            <p className="text-sm text-[#6E6961] py-6 text-center italic">
              No subjects logged by registered accounts yet.
            </p>
          ) : (
            <>
              <div className="flex flex-wrap gap-1.5">
                {subjects.map((s) => {
                  const active = activeSubjectBoard?.subjectName === s.subjectName;
                  return (
                    <button
                      key={s.subjectName}
                      type="button"
                      onClick={() => setSelectedSubject(s.subjectName)}
                      className="relative px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                    >
                      {active && (
                        <motion.span
                          layoutId="subj-lb-pill"
                          transition={SPRING_TACTILE}
                          className="absolute inset-0 rounded-lg bg-[#24221F] hairline-all"
                        />
                      )}
                      <span
                        className={`relative z-10 ${
                          active ? "text-[#F3EFE6]" : "text-[#9E988E]"
                        }`}
                      >
                        {s.subjectName}
                      </span>
                    </button>
                  );
                })}
              </div>

              {activeSubjectBoard && (
                <div className="space-y-3">
                  {activeSubjectBoard.entries.map((entry, idx) => {
                    const isMe = currentUser?.id === entry.userId;
                    return (
                      <div
                        key={entry.userId}
                        className={`p-3.5 rounded-xl hairline-all space-y-2 ${
                          isMe
                            ? "bg-[#1E1C17] border-[#5B82B8]/45"
                            : "bg-[#181715]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="font-mono text-xs w-5 text-center text-[#5B82B8] tabular-nums">
                              #{idx + 1}
                            </span>
                            <div
                              className="w-7 h-7 rounded-full flex items-center justify-center font-serif text-sm text-[#111110] shrink-0"
                              style={{ backgroundColor: entry.avatarColor }}
                            >
                              {entry.username[0].toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-[#F3EFE6] truncate">
                                @{entry.username}
                              </p>
                              <p className="font-mono text-[10px] text-[#6E6961]">
                                {entry.completedChapters}/{entry.totalChapters} chapters
                              </p>
                            </div>
                          </div>

                          <span className="font-serif text-2xl text-[#F3EFE6] tabular-nums">
                            {entry.completionPct}%
                          </span>
                        </div>

                        <div className="h-1.5 rounded-full bg-[#24221F] overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${entry.completionPct}%` }}
                            transition={{ duration: 0.4 }}
                            className="h-full rounded-full bg-[#5B82B8]"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
