import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { users, subjects, syllabusTopics, timetableTemplates, events } from "@/db/schema";
import {
  getCurrentUser,
  hashPassword,
  verifyPassword,
  signSessionToken,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";

const AVATAR_COLORS = ["#D99B38", "#5B82B8", "#6B9E78", "#E05A47", "#9B7EBD", "#4EA8A1"];

const CORE_SUBJECTS = [
  { name: "Physics", code: "", color: "#5B82B8", examAt: "2027-02-16T10:30" },
  { name: "Chemistry", code: "", color: "#6B9E78", examAt: "2027-02-27T10:30" },
  { name: "English", code: "", color: "#9B7EBD", examAt: null },
  { name: "Artificial Intelligence", code: "843", color: "#C87D55", examAt: "2027-03-20T10:30" },
];

const STREAM_ELECTIVES: Record<
  string,
  { name: string; code: string; color: string; examAt: string | null }[]
> = {
  bio_ip: [
    { name: "Biology", code: "", color: "#E05A47", examAt: "2027-03-25T10:30" },
    { name: "Informatics Practices", code: "065", color: "#4EA8A1", examAt: "2027-03-31T10:30" },
  ],
  math_ip: [
    { name: "Mathematics", code: "", color: "#D99B38", examAt: "2027-03-09T10:30" },
    { name: "Informatics Practices", code: "065", color: "#4EA8A1", examAt: "2027-03-31T10:30" },
  ],
  math_bio: [
    { name: "Mathematics", code: "", color: "#D99B38", examAt: "2027-03-09T10:30" },
    { name: "Biology", code: "", color: "#E05A47", examAt: "2027-03-25T10:30" },
  ],
};

const SUBJECT_CHAPTERS: Record<
  string,
  { unitPrefix: string; items: (string | { unit: string; title: string })[] }
> = {
  Physics: {
    unitPrefix: "Ch.",
    items: [
      "Electric Charges and Fields",
      "Electrostatic Potential and Capacitance",
      "Current Electricity",
      "Moving Charges and Magnetism",
      "Magnetism and Matter",
      "Electromagnetic Induction",
      "Alternating Current",
      "Electromagnetic Waves",
      "Ray Optics and Optical Instruments",
      "Wave Optics",
      "Dual Nature of Radiation and Matter",
      "Atoms",
      "Nuclei",
      "Semiconductor Electronics",
    ],
  },
  Chemistry: {
    unitPrefix: "Ch.",
    items: [
      "Solutions",
      "Electrochemistry",
      "Chemical Kinetics",
      "d- and f-Block Elements",
      "Coordination Compounds",
      "Haloalkanes and Haloarenes",
      "Alcohols, Phenols and Ethers",
      "Aldehydes, Ketones and Carboxylic Acids",
      "Amines",
      "Biomolecules",
    ],
  },
  Mathematics: {
    unitPrefix: "Ch.",
    items: [
      "Relations and Functions",
      "Inverse Trigonometric Functions",
      "Matrices",
      "Determinants",
      "Continuity and Differentiability",
      "Applications of Derivatives",
      "Integrals",
      "Applications of Integrals",
      "Differential Equations",
      "Vector Algebra",
      "Three-Dimensional Geometry",
      "Linear Programming",
      "Probability",
    ],
  },
  Biology: {
    unitPrefix: "Ch.",
    items: [
      "Reproduction in Organisms",
      "Sexual Reproduction in Flowering Plants",
      "Human Reproduction",
      "Reproductive Health",
      "Principles of Inheritance and Variation",
      "Molecular Basis of Inheritance",
      "Evolution",
      "Human Health and Disease",
      "Microbes in Human Welfare",
      "Biotechnology: Principles and Processes",
      "Biotechnology and its Applications",
      "Organisms and Populations",
      "Ecosystem",
    ],
  },
  "Informatics Practices": {
    unitPrefix: "Ch.",
    items: [
      "Querying and SQL Functions",
      "Data Handling using Pandas – I",
      "Data Handling using Pandas – II",
      "Plotting Data using Matplotlib",
      "Internet and Web",
      "Societal Impacts",
      "Project Based Learning",
    ],
  },
  "Artificial Intelligence": {
    unitPrefix: "Unit",
    items: [
      "AI Concepts and Ecosystem",
      "Data Analysis and Storytelling",
      "Predictive Modelling (Regression, Classification, Clustering)",
      "AI Model Lifecycle (Build, Deploy, Retrain)",
      "AI Values and Ethics + Capstone Project",
    ],
  },
  English: {
    unitPrefix: "Ch.",
    items: [
      { unit: "Flamingo · Prose", title: "The Last Lesson" },
      { unit: "Flamingo · Prose", title: "Lost Spring" },
      { unit: "Flamingo · Prose", title: "Deep Water" },
      { unit: "Flamingo · Prose", title: "The Rattrap" },
      { unit: "Flamingo · Prose", title: "Indigo" },
      { unit: "Flamingo · Prose", title: "Poets and Pancakes" },
      { unit: "Flamingo · Prose", title: "The Interview" },
      { unit: "Flamingo · Prose", title: "Going Places" },
      { unit: "Flamingo · Poetry", title: "My Mother at Sixty-Six" },
      { unit: "Flamingo · Poetry", title: "Keeping Quiet" },
      { unit: "Flamingo · Poetry", title: "A Thing of Beauty" },
      { unit: "Flamingo · Poetry", title: "A Roadside Stand" },
      { unit: "Flamingo · Poetry", title: "Aunt Jennifer's Tigers" },
      { unit: "Vistas", title: "The Third Level" },
      { unit: "Vistas", title: "The Tiger King" },
      { unit: "Vistas", title: "Journey to the End of the Earth" },
      { unit: "Vistas", title: "The Enemy" },
      { unit: "Vistas", title: "On the Face of It" },
      { unit: "Vistas", title: "Memories of Childhood — Part I: The Cutting of My Long Hair" },
      { unit: "Vistas", title: "Memories of Childhood — Part II: We Too Are Human Beings" },
    ],
  },
};

function seedSubjectWithChapters(
  userId: string,
  subj: { name: string; code: string; color: string; examAt: string | null },
  nowIso: string
) {
  let examEventId: string | null = null;
  if (subj.examAt) {
    examEventId = `evt-${crypto.randomUUID().slice(0, 8)}`;
    db.insert(events)
      .values({
        id: examEventId,
        userId,
        areaId: null,
        projectId: null,
        title: `${subj.name}${subj.code ? ` (${subj.code})` : ""} Board Exam`,
        category: "exam",
        startAt: subj.examAt,
        endAt: null,
        allDay: false,
        location: "",
        description: "Class 12 Board Examination",
        isPinned: true,
        createdAt: nowIso,
      })
      .run();
  }

  const subjectId = `subj-${crypto.randomUUID().slice(0, 8)}`;
  db.insert(subjects)
    .values({
      id: subjectId,
      userId,
      name: subj.name,
      code: subj.code,
      color: subj.color,
      examEventId,
      createdAt: nowIso,
    })
    .run();

  const chapterDef = SUBJECT_CHAPTERS[subj.name];
  if (chapterDef) {
    chapterDef.items.forEach((item, idx) => {
      const title = typeof item === "string" ? item : item.title;
      const unit = typeof item === "string" ? `${chapterDef.unitPrefix} ${idx + 1}` : item.unit;
      db.insert(syllabusTopics)
        .values({
          id: `syl-${crypto.randomUUID().slice(0, 8)}`,
          subjectId,
          unit,
          title,
          status: "not_started",
          notes: "",
          sortOrder: idx,
          updatedAt: nowIso,
        })
        .run();
    });
  }
}

export async function GET() {
  const user = await getCurrentUser();
  return NextResponse.json({ user });
}

export async function POST(req: Request) {
  const body = await req.json();
  const action = body.action as string;

  if (action === "logout") {
    const res = NextResponse.json({ ok: true });
    res.cookies.delete(SESSION_COOKIE_NAME);
    return res;
  }

  if (action === "change_stream") {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: "Not signed in." }, { status: 401 });
    }
    const stream = String(body.stream || "math_ip");
    const electives = STREAM_ELECTIVES[stream] ?? STREAM_ELECTIVES.math_ip;
    const desiredElectiveNames = new Set(electives.map((e) => e.name));
    const allElectiveNames = new Set(["Mathematics", "Biology", "Informatics Practices"]);

    const userSubjects = db
      .select()
      .from(subjects)
      .where(eq(subjects.userId, currentUser.id))
      .all();

    // Remove electives that don't belong to the new stream
    for (const s of userSubjects) {
      if (allElectiveNames.has(s.name) && !desiredElectiveNames.has(s.name)) {
        db.delete(subjects).where(eq(subjects.id, s.id)).run();
      }
    }

    // Add missing core + new stream subjects
    const existingNames = new Set(userSubjects.map((s) => s.name));
    const nowIso = new Date().toISOString();
    for (const subj of [...CORE_SUBJECTS, ...electives]) {
      if (!existingNames.has(subj.name)) {
        seedSubjectWithChapters(currentUser.id, subj, nowIso);
      }
    }

    return NextResponse.json({ ok: true });
  }

  const rawUsername = String(body.username || "").trim();
  const password = String(body.password || "");

  if (rawUsername.length < 2 || password.length < 3) {
    return NextResponse.json(
      { error: "Username (2+ chars) and password (3+ chars) required." },
      { status: 400 }
    );
  }

  const existing = db
    .select()
    .from(users)
    .where(sql`lower(${users.username}) = ${rawUsername.toLowerCase()}`)
    .get();

  if (action === "register") {
    if (existing) {
      return NextResponse.json(
        { error: "Username is already taken." },
        { status: 409 }
      );
    }

    const id = `usr-${crypto.randomUUID().slice(0, 8)}`;
    const color = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
    const nowIso = new Date().toISOString();
    const userRow = {
      id,
      username: rawUsername,
      passwordHash: hashPassword(password),
      avatarColor: color,
      createdAt: nowIso,
    };
    db.insert(users).values(userRow).run();

    // Seed default subjects based on chosen stream (bio_ip | math_ip | math_bio)
    const stream = String(body.stream || "math_ip");
    const electives = STREAM_ELECTIVES[stream] ?? STREAM_ELECTIVES.math_ip;
    const defaultSubjects = [...CORE_SUBJECTS, ...electives];

    for (const subj of defaultSubjects) {
      seedSubjectWithChapters(id, subj, nowIso);
    }

    // Create default Timetable template for the new user
    db.insert(timetableTemplates)
      .values({
        id: `tt-${crypto.randomUUID().slice(0, 8)}`,
        userId: id,
        name: "Regular Week",
        isActive: true,
        createdAt: nowIso,
      })
      .run();

    const res = NextResponse.json(
      { user: { id, username: rawUsername, avatarColor: color } },
      { status: 201 }
    );
    res.cookies.set(SESSION_COOKIE_NAME, signSessionToken(id), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    return res;
  }

  // Login
  if (!existing || !verifyPassword(password, existing.passwordHash)) {
    return NextResponse.json(
      { error: "Invalid username or password." },
      { status: 401 }
    );
  }

  const res = NextResponse.json({
    user: {
      id: existing.id,
      username: existing.username,
      avatarColor: existing.avatarColor,
    },
  });
  res.cookies.set(SESSION_COOKIE_NAME, signSessionToken(existing.id), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}

export async function DELETE() {
  const currentUser = await getCurrentUser();
  if (!currentUser) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  db.delete(users).where(eq(users.id, currentUser.id)).run();
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE_NAME);
  return res;
}
