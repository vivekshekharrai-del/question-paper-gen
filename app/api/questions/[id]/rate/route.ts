import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { questions } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const questionId = parseInt(id);

  if (isNaN(questionId)) {
    return NextResponse.json({ error: "Invalid question ID" }, { status: 400 });
  }

  const { rating, feedbackNote } = await req.json();

  if (rating && !["good", "bad", null].includes(rating)) {
    return NextResponse.json({ error: "Rating must be good, bad, or null" }, { status: 400 });
  }

  const [updated] = await db
    .update(questions)
    .set({ rating, feedbackNote: feedbackNote ?? null })
    .where(eq(questions.id, questionId))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Question not found" }, { status: 404 });
  }

  return NextResponse.json(updated);
}
