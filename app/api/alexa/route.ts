import { NextRequest, NextResponse } from "next/server";
import { generateQuestions } from "@/lib/claude";
import { db } from "@/db";
import { papers, questions, settings } from "@/db/schema";
import { eq } from "drizzle-orm";

async function getDefaults() {
  const rows = await db.select().from(settings);
  const s = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    grade: s.defaultGrade ?? "3",
    subject: s.defaultSubject ?? "math",
    complexity: s.defaultComplexity ?? "medium",
    testType: s.defaultTestType ?? "cognat",
    count: s.defaultCount ?? "10",
    printer: s.defaultPrinter ?? process.env.DEFAULT_PRINTER ?? "",
  };
}
import { buildPaperPDF } from "@/lib/pdf-server";
import { printFile } from "@/lib/print";
import { writeFile, mkdir } from "fs/promises";
import { existsSync } from "fs";
import path from "path";

// ── Types ──────────────────────────────────────────────────────────────────────

interface AlexaSlot {
  name: string;
  value?: string;
  resolutions?: {
    resolutionsPerAuthority?: Array<{
      status: { code: string };
      values?: Array<{ value: { name: string; id: string } }>;
    }>;
  };
}

interface AlexaRequest {
  version: string;
  session?: { application?: { applicationId?: string } };
  request: {
    type: string;
    intent?: {
      name: string;
      slots?: Record<string, AlexaSlot>;
    };
  };
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function alexaResponse(speechText: string, shouldEndSession = true) {
  return NextResponse.json({
    version: "1.0",
    response: {
      outputSpeech: { type: "PlainText", text: speechText },
      shouldEndSession,
      reprompt: shouldEndSession
        ? undefined
        : { outputSpeech: { type: "PlainText", text: "What would you like to do?" } },
    },
  });
}

function resolveSlot(slot?: AlexaSlot): string | undefined {
  if (!slot) return undefined;
  // Prefer resolved canonical value, fall back to raw spoken value
  const resolved =
    slot.resolutions?.resolutionsPerAuthority?.find(
      (r) => r.status.code === "ER_SUCCESS_MATCH"
    )?.values?.[0]?.value?.id;
  return (resolved || undefined) ?? slot.value;
}

const SUBJECT_ALIASES: Record<string, string> = {
  mathematics: "math",
  maths: "math",
  english: "english",
  language: "english",
  logical: "logic",
  reasoning: "logic",
  "general knowledge": "gk",
  "general science": "science",
};

function normaliseSubject(raw?: string): string {
  if (!raw) return "math";
  const lower = raw.toLowerCase();
  return SUBJECT_ALIASES[lower] ?? lower;
}

function normaliseComplexity(raw?: string): string {
  if (!raw) return "medium";
  const lower = raw.toLowerCase();
  if (["hard", "difficult", "tough"].includes(lower)) return "difficult";
  if (["easy", "simple", "basic", "beginner"].includes(lower)) return "easy";
  return "medium";
}

// ── Main handler ───────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  let body: AlexaRequest;
  try {
    body = await req.json();
  } catch {
    return alexaResponse("Sorry, I couldn't understand that request.");
  }

  try {
    return await handleAlexa(body);
  } catch (err) {
    console.error("Alexa handler crashed:", err);
    return alexaResponse("Sorry, something went wrong. Please try again.");
  }
}

async function handleAlexa(body: AlexaRequest): Promise<NextResponse> {
  // Optional: verify your Alexa Skill application ID
  const expectedAppId = process.env.ALEXA_APP_ID;
  if (expectedAppId) {
    const incomingAppId = body.session?.application?.applicationId;
    if (incomingAppId !== expectedAppId) {
      return alexaResponse("Unauthorized skill request.");
    }
  }

  const requestType = body.request.type;
  console.log(`Alexa request: type=${requestType} intent=${body.request.intent?.name ?? "-"} slots=${JSON.stringify(body.request.intent?.slots ?? {})}`);

  // ── Launch ──
  if (requestType === "LaunchRequest") {
    return alexaResponse(
      "Welcome to Exam Wizard. You can say things like: print a grade 3 easy math paper, or print a grade 4 olympiad paper.",
      false
    );
  }

  // ── Session ended ──
  if (requestType === "SessionEndedRequest") {
    return NextResponse.json({ version: "1.0", response: {} });
  }

  // ── Intent ──
  if (requestType === "IntentRequest") {
    const intentName = body.request.intent?.name ?? "";
    const slots = body.request.intent?.slots ?? {};

    if (intentName === "AMAZON.HelpIntent") {
      return alexaResponse(
        "Say: print a grade 3 easy math cognat paper with 10 questions. Grade can be 2, 3, or 4. Subjects include math, logic, English, science, and general knowledge. Complexity can be easy, medium, or difficult.",
        false
      );
    }

    if (intentName === "AMAZON.StopIntent" || intentName === "AMAZON.CancelIntent") {
      return alexaResponse("Goodbye!");
    }

    if (intentName === "PrintPaperIntent" || intentName === "GeneratePaperIntent") {
      const defs = await getDefaults();
      const WORD_NUMS: Record<string, string> = { two:"2", three:"3", four:"4", "2nd":"2", "3rd":"3", "4th":"4" };
      const rawGrade = resolveSlot(slots.grade) ?? defs.grade;
      const grade = parseInt(WORD_NUMS[rawGrade.toLowerCase()] ?? rawGrade);
      const subject = normaliseSubject(resolveSlot(slots.subject) ?? defs.subject);
      const complexity = normaliseComplexity(resolveSlot(slots.complexity) ?? defs.complexity);
      const testType = resolveSlot(slots.testType) ?? defs.testType;
      const count = Math.min(30, Math.max(5, parseInt(resolveSlot(slots.count) ?? defs.count)));

      if (isNaN(grade) || grade < 2 || grade > 4) {
        return alexaResponse("I didn't catch the grade. Please say grade 2, 3, or 4.", false);
      }

      const subjectLabel = subject === "gk" ? "general knowledge" : subject;

      // Respond to Alexa immediately — generation takes ~5-8s which exceeds Alexa's timeout
      // Fire the actual work as a background promise
      Promise.resolve().then(async () => {
        try {
          const generated = await generateQuestions({ grade, subject, complexity, testType, count });

          const [paper] = await db
            .insert(papers)
            .values({ grade, subject, complexity, testType, questionCount: generated.length })
            .returning();

          await db.insert(questions).values(
            generated.map((q) => ({
              paperId: paper.id,
              questionText: q.question,
              options: JSON.stringify(q.options),
              correctAnswer: q.answer,
              explanation: q.explanation,
              visual: q.visual ? JSON.stringify(q.visual) : null,
              grade, subject, complexity, testType,
            }))
          );

          const pdfQuestions = generated.map((q) => ({
            question: q.question,
            options: q.options as { A: string; B: string; C: string; D: string },
            answer: q.answer,
            explanation: q.explanation,
            visual: q.visual,
          }));

          const paperMeta = {
            id: paper.id, grade: paper.grade, subject: paper.subject,
            complexity: paper.complexity, testType: paper.testType, createdAt: paper.createdAt,
          };

          const buffer = await buildPaperPDF(paperMeta, pdfQuestions);
          const papersDir = path.join(process.cwd(), "public", "papers");
          if (!existsSync(papersDir)) await mkdir(papersDir, { recursive: true });
          const filename = `paper-${paper.id}-${Date.now()}.pdf`;
          const filePath = path.join(papersDir, filename);
          await writeFile(filePath, buffer);
          await db.update(papers).set({ pdfPath: `/papers/${filename}` }).where(eq(papers.id, paper.id));
          await printFile(filePath, defs.printer || undefined);

          console.log(`Alexa job done: grade ${grade} ${subject} paper printed (${generated.length} questions)`);
        } catch (err) {
          console.error("Alexa background job failed:", err);
        }
      });

      return alexaResponse(
        `On it! Generating a grade ${grade} ${complexity} ${subjectLabel} paper. It will start printing in about 10 seconds.`
      );
    }

    return alexaResponse(
      "I didn't understand that. Try saying: print a grade 3 easy math paper.",
      false
    );
  }

  return NextResponse.json({ version: "1.0", response: {} });
}
