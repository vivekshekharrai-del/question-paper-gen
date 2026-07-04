import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { books, bookChapters } from "@/db/schema";
import { sql } from "drizzle-orm";
import { parseBookText, extractPdfText } from "@/lib/book-parser";

export async function GET() {
  const rows = await db
    .select()
    .from(books)
    .orderBy(sql`${books.createdAt} DESC`);

  return NextResponse.json(rows);
}

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const file = form.get("file") as File | null;
    const title = (form.get("title") as string | null)?.trim();
    const author = (form.get("author") as string | null)?.trim() || null;

    if (!file || !title) {
      return NextResponse.json({ error: "Missing file or title" }, { status: 400 });
    }

    const isPdf = file.name.toLowerCase().endsWith(".pdf") || file.type === "application/pdf";
    const buffer = Buffer.from(await file.arrayBuffer());

    const rawText = isPdf ? await extractPdfText(buffer) : buffer.toString("utf-8");
    if (!rawText.trim()) {
      return NextResponse.json({ error: "Could not extract any text from the file" }, { status: 400 });
    }

    const chapters = parseBookText(rawText);
    if (chapters.length === 0) {
      return NextResponse.json({ error: "Could not split the book into chapters" }, { status: 400 });
    }

    const [book] = await db
      .insert(books)
      .values({ title, author, totalChapters: chapters.length, currentChapter: 1 })
      .returning();

    await db.insert(bookChapters).values(
      chapters.map((c) => ({
        bookId: book.id,
        chapterNumber: c.number,
        title: c.title,
        text: c.text,
        wordCount: c.wordCount,
      }))
    );

    return NextResponse.json({ bookId: book.id, totalChapters: chapters.length });
  } catch (err) {
    console.error("Book upload error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Upload failed" },
      { status: 500 }
    );
  }
}
