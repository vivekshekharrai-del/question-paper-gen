import { NextResponse } from "next/server";
import { db } from "@/db";
import { papers, questions } from "@/db/schema";
import { eq, sql } from "drizzle-orm";

export async function GET() {
  const rows = await db
    .select({
      id: papers.id,
      createdAt: papers.createdAt,
      grade: papers.grade,
      subject: papers.subject,
      complexity: papers.complexity,
      testType: papers.testType,
      questionCount: papers.questionCount,
      pdfPath: papers.pdfPath,
      goodCount: sql<number>`COUNT(CASE WHEN ${questions.rating} = 'good' THEN 1 END)`,
      badCount: sql<number>`COUNT(CASE WHEN ${questions.rating} = 'bad' THEN 1 END)`,
      unratedCount: sql<number>`COUNT(CASE WHEN ${questions.rating} IS NULL THEN 1 END)`,
    })
    .from(papers)
    .leftJoin(questions, eq(questions.paperId, papers.id))
    .groupBy(papers.id)
    .orderBy(sql`${papers.createdAt} DESC`);

  return NextResponse.json(rows);
}
