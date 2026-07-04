import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { questions } from "@/db/schema";
import { eq } from "drizzle-orm";
import { renderVisual } from "@/lib/visuals";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const questionId = parseInt(id);

  if (isNaN(questionId)) {
    return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
  }

  const [q] = await db.select().from(questions).where(eq(questions.id, questionId));
  if (!q?.visual) {
    return NextResponse.json({ error: "No visual" }, { status: 404 });
  }

  const data = JSON.parse(q.visual) as Record<string, unknown>;
  const png = renderVisual(data);

  return new NextResponse(png as unknown as BodyInit, {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
