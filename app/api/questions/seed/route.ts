import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { questions } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { hashQuestion } from "@/lib/hash";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { grade, subject, complexity, testType, items } = body;

  if (!grade || !subject || !complexity || !testType || !Array.isArray(items) || items.length === 0) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  const rows = items.map((q: { question: string; options: Record<string, string>; answer: string; explanation?: string }) => ({
    paperId: undefined,
    questionText: q.question,
    options: JSON.stringify(q.options),
    correctAnswer: q.answer,
    explanation: q.explanation ?? "",
    grade: Number(grade),
    subject,
    complexity,
    testType,
    rating: "good" as const,
    questionHash: hashQuestion(q.question),
    source: "reference",
    isReference: 1,
  }));

  const inserted = await db.insert(questions).values(rows).returning();
  return NextResponse.json({ inserted: inserted.length });
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const grade = searchParams.get("grade");
  const subject = searchParams.get("subject");

  const conditions = [eq(questions.isReference, 1)];
  if (grade) conditions.push(eq(questions.grade, parseInt(grade)));
  if (subject) conditions.push(eq(questions.subject, subject));

  const all = await db.select().from(questions).where(and(...conditions));
  return NextResponse.json(all.map((q) => ({ ...q, options: JSON.parse(q.options) })));
}
