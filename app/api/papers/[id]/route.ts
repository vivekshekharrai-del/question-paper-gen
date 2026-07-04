import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { papers, questions } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const paperId = parseInt(id);

  if (isNaN(paperId)) {
    return NextResponse.json({ error: "Invalid paper ID" }, { status: 400 });
  }

  const [paper] = await db.select().from(papers).where(eq(papers.id, paperId));
  if (!paper) return NextResponse.json({ error: "Paper not found" }, { status: 404 });

  const qs = await db
    .select()
    .from(questions)
    .where(eq(questions.paperId, paperId))
    .orderBy(questions.id);

  return NextResponse.json({
    ...paper,
    questions: qs.map((q) => ({ ...q, options: JSON.parse(q.options) })),
  });
}
