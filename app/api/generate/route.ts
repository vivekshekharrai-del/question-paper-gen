import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { papers, questions } from "@/db/schema";
import { generateQuestions, generateReadingPassage } from "@/lib/claude";
import { generateWorksheet } from "@/lib/worksheet";
import { hashQuestion } from "@/lib/hash";

const WORKSHEET_TYPES = ["division", "multiplication"];

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { grade, subject, complexity, testType, count, topDigits, bottomDigits, readingLevel } = body;

    if (!grade || !subject || !complexity || !testType || !count) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const isWorksheet = WORKSHEET_TYPES.includes(testType);
    if (isWorksheet && (!topDigits || !bottomDigits)) {
      return NextResponse.json({ error: "Missing digit counts" }, { status: 400 });
    }

    if (testType === "reading") {
      if (!readingLevel) {
        return NextResponse.json({ error: "Missing reading level" }, { status: 400 });
      }

      const gen = await generateReadingPassage({ grade, readingLevel, count });

      const [paper] = await db
        .insert(papers)
        .values({
          grade,
          subject: "english",
          complexity,
          testType,
          questionCount: gen.questions.length,
          readingLevel,
          passageTitle: gen.title,
          passageText: gen.passage,
        })
        .returning();

      const questionRows = gen.questions.map((q) => ({
        paperId: paper.id,
        questionText: q.question,
        options: JSON.stringify(q.options),
        correctAnswer: q.answer,
        explanation: q.explanation,
        grade,
        subject: "english",
        complexity,
        testType,
        questionHash: hashQuestion(q.question),
        visual: null,
      }));

      const insertedQuestions = await db.insert(questions).values(questionRows).returning();

      return NextResponse.json({
        paperId: paper.id,
        questions: insertedQuestions.map((q, i) => ({
          ...q,
          options: JSON.parse(q.options),
          generatedData: gen.questions[i],
        })),
      });
    }

    const generated = isWorksheet
      ? generateWorksheet({ operation: testType, topDigits, bottomDigits, count }).map((p) => ({
          question: p.question,
          options: { A: "", B: "", C: "", D: "" },
          answer: p.answer,
          explanation: "",
          visual: p.visual,
        }))
      : await generateQuestions({ grade, subject, complexity, testType, count });

    const [paper] = await db
      .insert(papers)
      .values({ grade, subject, complexity, testType, questionCount: generated.length })
      .returning();

    const questionRows = generated.map((q) => ({
      paperId: paper.id,
      questionText: q.question,
      options: JSON.stringify(q.options),
      correctAnswer: q.answer,
      explanation: q.explanation,
      grade,
      subject,
      complexity,
      testType,
      questionHash: hashQuestion(q.question),
      visual: q.visual ? JSON.stringify(q.visual) : null,
    }));

    const insertedQuestions = await db.insert(questions).values(questionRows).returning();

    return NextResponse.json({
      paperId: paper.id,
      questions: insertedQuestions.map((q, i) => ({
        ...q,
        options: JSON.parse(q.options),
        generatedData: generated[i],
      })),
    });
  } catch (err) {
    console.error("Generate error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Generation failed" },
      { status: 500 }
    );
  }
}
