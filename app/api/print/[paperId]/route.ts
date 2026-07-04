import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { papers, questions } from "@/db/schema";
import { eq } from "drizzle-orm";
import { buildPaperPDF } from "@/lib/pdf-server";
import { printFile } from "@/lib/print";
import { writeFile, mkdir } from "fs/promises";
import { existsSync } from "fs";
import path from "path";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ paperId: string }> }
) {
  const { paperId } = await params;
  const id = parseInt(paperId);

  if (isNaN(id)) {
    return NextResponse.json({ error: "Invalid paper ID" }, { status: 400 });
  }

  const body = await req.json().catch(() => ({}));
  const printerName: string | undefined = body.printer;

  const [paper] = await db.select().from(papers).where(eq(papers.id, id));
  if (!paper) return NextResponse.json({ error: "Paper not found" }, { status: 404 });

  const qs = await db
    .select()
    .from(questions)
    .where(eq(questions.paperId, id))
    .orderBy(questions.id);

  const pdfQuestions = qs.map((q) => ({
    question: q.questionText,
    options: JSON.parse(q.options) as { A: string; B: string; C: string; D: string },
    answer: q.correctAnswer,
    explanation: q.explanation ?? "",
    visual: q.visual ? (JSON.parse(q.visual) as Record<string, unknown>) : undefined,
  }));

  const paperMeta = {
    id: paper.id,
    grade: paper.grade,
    subject: paper.subject,
    complexity: paper.complexity,
    testType: paper.testType,
    createdAt: paper.createdAt,
    readingLevel: paper.readingLevel,
    passageTitle: paper.passageTitle,
    passageText: paper.passageText,
  };

  const buffer = await buildPaperPDF(paperMeta, pdfQuestions);

  const papersDir = path.join(process.cwd(), "public", "papers");
  if (!existsSync(papersDir)) await mkdir(papersDir, { recursive: true });

  const filename = `paper-${id}-${Date.now()}.pdf`;
  const filePath = path.join(papersDir, filename);
  await writeFile(filePath, buffer);

  await db
    .update(papers)
    .set({ pdfPath: `/papers/${filename}` })
    .where(eq(papers.id, id));

  let printError: string | null = null;
  try {
    await printFile(filePath, printerName);
  } catch (err) {
    printError = err instanceof Error ? err.message : "Print failed";
    console.error("Print error:", printError);
  }

  return NextResponse.json({
    success: !printError,
    pdfPath: `/papers/${filename}`,
    message: printError
      ? `PDF ready but could not print: ${printError}`
      : `Printing grade ${paper.grade} ${paper.subject} paper (${qs.length} questions)`,
  });
}
