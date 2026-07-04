import Groq from "groq-sdk";
import { db } from "@/db";
import { questions } from "@/db/schema";
import { eq, and, desc } from "drizzle-orm";
import { hashQuestion } from "./hash";

const client = new Groq({ apiKey: process.env.GROQ_API_KEY });

export interface GeneratedQuestion {
  question: string;
  options: { A: string; B: string; C: string; D: string };
  answer: string;
  explanation: string;
  visual?: Record<string, unknown>;
}

export interface GenerateParams {
  grade: number;
  subject: string;
  complexity: string;
  testType: string;
  count: number;
}

async function getContext(params: GenerateParams): Promise<{
  referenceExamples: GeneratedQuestion[];
  goodExamples: GeneratedQuestion[];
  badSummaries: string[];
  recentTexts: string[];
  existingHashes: Set<string>;
}> {
  const all = await db
    .select()
    .from(questions)
    .where(
      and(
        eq(questions.grade, params.grade),
        eq(questions.subject, params.subject),
        eq(questions.complexity, params.complexity)
      )
    )
    .orderBy(desc(questions.createdAt))
    .limit(200);

  const refs = all.filter((q) => q.isReference === 1).slice(0, 8);
  const goodRated = all.filter((q) => q.rating === "good" && q.isReference === 0).slice(0, 5);
  const badRated = all.filter((q) => q.rating === "bad").slice(0, 5);
  const recent = all.filter((q) => q.isReference === 0).slice(0, 40);

  const toQuestion = (q: typeof all[0]): GeneratedQuestion => ({
    question: q.questionText,
    options: JSON.parse(q.options),
    answer: q.correctAnswer,
    explanation: q.explanation ?? "",
  });

  return {
    referenceExamples: refs.map(toQuestion),
    goodExamples: goodRated.map(toQuestion),
    badSummaries: badRated.map((q) =>
      q.feedbackNote
        ? `"${q.questionText.slice(0, 60)}..." (reason: ${q.feedbackNote})`
        : `"${q.questionText.slice(0, 60)}..."`
    ),
    recentTexts: recent.map((q) => q.questionText),
    existingHashes: new Set(all.map((q) => q.questionHash).filter(Boolean) as string[]),
  };
}

function mockQuestions(params: GenerateParams): GeneratedQuestion[] {
  return Array.from({ length: params.count }, (_, i) => ({
    question: `[MOCK] Grade ${params.grade} ${params.subject} question ${i + 1}: What is ${i + 1} + ${i + 2}?`,
    options: { A: `${i + 3}`, B: `${i + 4}`, C: `${i + 2}`, D: `${i + 5}` },
    answer: "A",
    explanation: `${i + 1} + ${i + 2} = ${i + 3}`,
  }));
}

export async function generateQuestions(
  params: GenerateParams
): Promise<GeneratedQuestion[]> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey || apiKey === "your_api_key_here") {
    console.warn("No API key — returning mock questions");
    return mockQuestions(params);
  }

  const { referenceExamples, goodExamples, badSummaries, recentTexts, existingHashes } =
    await getContext(params);

  const subjectInstructions: Record<string, string> = {
    math: "arithmetic, word problems, geometry, patterns, fractions (age-appropriate)",
    logic: "sequences, analogies, odd-one-out, visual patterns, spatial reasoning",
    english: "grammar, vocabulary, reading comprehension, sentence correction, fill-in-the-blank",
    science: "basic biology, physics concepts, environment, simple experiments",
    gk: "general knowledge, current affairs appropriate for children, world facts",
  };

  const testTypeInstructions =
    params.testType === "olympiad"
      ? "This is for an Olympiad exam — questions should be challenging, require multi-step thinking, and test deeper conceptual understanding beyond the standard curriculum."
      : "This is a Cognat-style test — questions should test cognitive ability, pattern recognition, and reasoning across subjects.";

  // Reference questions take priority over good-rated ones
  const exampleQuestions = referenceExamples.length > 0 ? referenceExamples : goodExamples;

  const examplesSection =
    exampleQuestions.length > 0
      ? `\n\nMatch the style and difficulty of these example questions:\n${JSON.stringify(exampleQuestions, null, 2)}`
      : "";

  const avoidSection =
    badSummaries.length > 0
      ? `\n\nAvoid questions similar to these (previously rated bad):\n${badSummaries.map((s, i) => `${i + 1}. ${s}`).join("\n")}`
      : "";

  const recentSection =
    recentTexts.length > 0
      ? `\n\nThese topics/questions have already been used — generate completely different ones:\n${recentTexts.slice(0, 20).map((t, i) => `${i + 1}. ${t.slice(0, 80)}`).join("\n")}`
      : "";

  const prompt = `Generate ${params.count} unique ${params.subject} questions for Grade ${params.grade} students at ${params.complexity} difficulty level.

${testTypeInstructions}

Subject focus: ${subjectInstructions[params.subject] ?? params.subject}
${examplesSection}
${avoidSection}
${recentSection}

Return ONLY a JSON array with exactly ${params.count} items. Each item must have:
- "question": the question text
- "options": object with keys A, B, C, D (four answer choices)
- "answer": the correct option letter (A, B, C, or D)
- "explanation": brief explanation of why the answer is correct
- "visual": (optional) a visual object for questions that need a diagram — see formats below

Visual formats to use where appropriate (especially for logic/cognat questions):

PIZZA (fractions): {"type":"pizza","total":8,"shaded":3}
→ question asks about fractions/shaded portions, options are fractions like "3/8"

MATRIX (pattern grid): {"type":"matrix","grid":[["circle","square","triangle"],["square","triangle","circle"],["triangle","circle","?"]]}
→ shapes can be: circle, square, triangle, diamond, star, pentagon, hexagon, cross, arrow
→ append :empty for outline, :shaded for orange, e.g. "circle:empty"
→ question asks what replaces "?", options are shape names

SERIES (sequence): {"type":"series","shapes":["circle","square","circle","square","circle","?"]}
→ question asks what comes next, options are shape names

MIRROR (reflection/rotation): {"type":"mirror","shape":"arrow","option_transforms":["horizontal_mirror","vertical_mirror","rotation90","rotation180"]}
→ transforms: horizontal_mirror, vertical_mirror, rotation90, rotation180, rotation270, original
→ answer A/B/C/D maps to first/second/third/fourth option_transform

COUNT_TRIANGLES (figure counting): {"type":"count_triangles","subdivisions":2}
→ subdivisions 1=4 triangles, 2=13 triangles, 3=40 triangles
→ options are numbers

BLOCKS (3D counting): {"type":"blocks","layout":[[3,2,1],[2,1,0],[1,0,0]]}
→ layout is rows×cols of stack heights, options are total cube counts

CUBE_NET (which net folds): {"type":"cube_net","nets":[{"top":"black","front":"shaded","right":"empty","left":"empty","back":"empty","bottom":"empty"},{"top":"empty","front":"shaded","right":"black","left":"empty","back":"empty","bottom":"empty"},{"top":"black","front":"empty","right":"empty","left":"shaded","back":"empty","bottom":"empty"},{"top":"empty","front":"empty","right":"black","left":"empty","back":"shaded","bottom":"empty"}]}
→ face styles: empty, black, shaded, striped, dotted
→ answer is which net (A/B/C/D) correctly folds to the described cube

BAR_CHART (data reading): {"type":"bar_chart","title":"Books Read","labels":["Mon","Tue","Wed","Thu","Fri"],"values":[3,5,2,6,4]}
→ options are labels or numbers based on the question

CLOCK (telling time — math): {"type":"clock","hours":3,"minutes":30}
→ question asks what time is shown, or what time it will be after X minutes
→ options are times like "3:30", "4:15"

NUMBER_LINE (fractions/missing numbers — math): {"type":"number_line","start":0,"end":10,"interval":2,"missing_at":6}
→ missing_at is the value shown as "?" with an arrow; options are numbers
→ can also use: {"type":"number_line","start":0,"end":1,"interval":0.25,"missing_at":0.75}

SHAPE_DIMS (perimeter/area — math): {"type":"shape_dims","shape":"rectangle","width":8,"height":5,"unit":"cm"}
→ shapes: "rectangle", "l_shape" (needs outer_w, outer_h, cut_w, cut_h), "triangle" (needs base, height)
→ options are numbers with units, e.g. "26 cm" for perimeter

Use visuals generously for math questions involving:
- Fractions → pizza or number_line
- Telling time → clock
- Perimeter/area → shape_dims
- Data/graphs → bar_chart
- Patterns → series or matrix

Only skip "visual" for purely arithmetic/word problems with no diagram benefit.
Text-only subjects (english, GK) generally do not need visuals.

No markdown fences, no other text — just the JSON array.`;

  const response = await client.chat.completions.create({
    model: "llama-3.3-70b-versatile",
    max_tokens: 4096,
    temperature: 0.8,
    messages: [
      {
        role: "system",
        content: "You are an expert educational content creator specialising in competitive exams for school children. Always respond with valid JSON only.",
      },
      { role: "user", content: prompt },
    ],
  });

  const text = response.choices[0]?.message?.content ?? "";
  const jsonMatch = text.match(/\[[\s\S]*\]/);
  if (!jsonMatch) throw new Error("Model did not return a valid JSON array");

  const generated = JSON.parse(jsonMatch[0]) as GeneratedQuestion[];

  // Filter out exact duplicates by hash
  const unique = generated.filter((q) => {
    const h = hashQuestion(q.question);
    if (existingHashes.has(h)) return false;
    existingHashes.add(h); // prevent dupes within this batch too
    return true;
  });

  return unique;
}

export interface ReadingParams {
  grade: number;
  readingLevel: number;
  count: number;
}

export interface GeneratedPassage {
  title: string;
  passage: string;
  questions: GeneratedQuestion[];
}

function mockPassage(params: ReadingParams): GeneratedPassage {
  return {
    title: "[MOCK] A Reading Passage",
    passage: `This is a mock passage for Grade ${params.grade} at reading level ${params.readingLevel}.\n\nIt has two paragraphs since no GROQ_API_KEY is configured.`,
    questions: Array.from({ length: params.count }, (_, i) => ({
      question: `[MOCK] Comprehension question ${i + 1}?`,
      options: { A: "Option A", B: "Option B", C: "Option C", D: "Option D" },
      answer: "A",
      explanation: "Mock explanation.",
    })),
  };
}

async function generatePassageText(params: ReadingParams): Promise<{ title: string; passage: string }> {
  const levelGuidance =
    params.readingLevel <= 3
      ? "Simple vocabulary and short sentences (5-9 words), but tell a full, multi-scene story — do not just repeat simple sentences, give it a real beginning, middle, and end across several short chapters or sections. Aim for at least 1,200-1,800 words total."
      : params.readingLevel <= 6
      ? "Grade-appropriate vocabulary, moderate sentence length (8-15 words), a multi-chapter story with real plot development, some dialogue, and descriptive detail. Aim for at least 1,800-2,600 words total."
      : "Advanced vocabulary, longer and more complex sentences, figurative language, a fuller multi-chapter narrative with subplots, dialogue, and rich description. Aim for at least 2,600-3,600 words total.";

  const prompt = `Write a long, engaging, age-appropriate short story for a Grade ${params.grade} student reading at level ${params.readingLevel} out of 10 (1 = well below grade level, 10 = well above grade level).

Reading level guidance: ${levelGuidance}

This should be substantial enough for a focused 15-20 minute reading session (or longer) — do not stop early or summarize. Write the complete story across multiple scenes/sections with real narrative development, not a short vignette.

Format your response EXACTLY as:
TITLE: <a short title>

<the full story text, with a blank line between paragraphs>

No markdown formatting, no headings other than the TITLE line, no other commentary.`;

  const response = await client.chat.completions.create({
    model: "llama-3.3-70b-versatile",
    max_tokens: 6000,
    temperature: 0.85,
    messages: [
      {
        role: "system",
        content: "You are an expert children's author who writes long, complete stories exactly to the requested length.",
      },
      { role: "user", content: prompt },
    ],
  });

  const text = response.choices[0]?.message?.content ?? "";
  const titleMatch = text.match(/^TITLE:\s*(.+)$/m);
  const title = titleMatch?.[1]?.trim() ?? "Reading Passage";
  const passage = text.replace(/^TITLE:.*$/m, "").trim();

  if (!passage) throw new Error("Model did not return passage text");
  return { title, passage };
}

async function generateComprehensionQuestions(
  params: ReadingParams,
  passage: string
): Promise<GeneratedQuestion[]> {
  const prompt = `Based on the following story, write ${params.count} multiple-choice comprehension questions appropriate for a Grade ${params.grade} student reading at level ${params.readingLevel} out of 10.

Story:
"""
${passage}
"""

Return ONLY a JSON array with exactly ${params.count} items. Each item must have:
- "question": the question text
- "options": object with keys A, B, C, D
- "answer": the correct option letter
- "explanation": brief explanation of why the answer is correct

No markdown fences, no other text — just the JSON array.`;

  const response = await client.chat.completions.create({
    model: "llama-3.3-70b-versatile",
    max_tokens: 2048,
    temperature: 0.7,
    messages: [
      {
        role: "system",
        content: "You are an expert reading-comprehension test writer. Always respond with valid JSON only.",
      },
      { role: "user", content: prompt },
    ],
  });

  const text = response.choices[0]?.message?.content ?? "";
  const jsonMatch = text.match(/\[[\s\S]*\]/);
  if (!jsonMatch) throw new Error("Model did not return a valid JSON array");

  return JSON.parse(jsonMatch[0]) as GeneratedQuestion[];
}

export async function generateReadingPassage(params: ReadingParams): Promise<GeneratedPassage> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey || apiKey === "your_api_key_here") {
    console.warn("No API key — returning mock passage");
    return mockPassage(params);
  }

  const { title, passage } = await generatePassageText(params);
  const questions = await generateComprehensionQuestions(params, passage);

  return { title, passage, questions };
}
