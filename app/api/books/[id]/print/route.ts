import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { books, bookChapters } from "@/db/schema";
import { eq, and, sql } from "drizzle-orm";
import { buildChapterPDF } from "@/lib/pdf-server";
import { printFile } from "@/lib/print";
import { writeFile, mkdir } from "fs/promises";
import { existsSync } from "fs";
import path from "path";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const bookId = parseInt(id);

  if (isNaN(bookId)) {
    return NextResponse.json({ error: "Invalid book ID" }, { status: 400 });
  }

  const body = await req.json().catch(() => ({}));
  const printerName: string | undefined = body.printer;
  const requestedChapter: number | undefined = body.chapterNumber;

  const [book] = await db.select().from(books).where(eq(books.id, bookId));
  if (!book) return NextResponse.json({ error: "Book not found" }, { status: 404 });

  const chapterNumber = requestedChapter ?? book.currentChapter;

  const [chapter] = await db
    .select()
    .from(bookChapters)
    .where(and(eq(bookChapters.bookId, bookId), eq(bookChapters.chapterNumber, chapterNumber)));

  if (!chapter) {
    return NextResponse.json(
      { error: chapterNumber > book.totalChapters ? "All chapters have already been printed" : "Chapter not found" },
      { status: 404 }
    );
  }

  const buffer = await buildChapterPDF(book.title, chapter.chapterNumber, chapter.title ?? `Chapter ${chapter.chapterNumber}`, chapter.text);

  const booksDir = path.join(process.cwd(), "public", "books");
  if (!existsSync(booksDir)) await mkdir(booksDir, { recursive: true });

  const filename = `book-${bookId}-ch${chapter.chapterNumber}-${Date.now()}.pdf`;
  const filePath = path.join(booksDir, filename);
  await writeFile(filePath, buffer);

  let printError: string | null = null;
  try {
    await printFile(filePath, printerName);
  } catch (err) {
    printError = err instanceof Error ? err.message : "Print failed";
    console.error("Print error:", printError);
  }

  await db
    .update(bookChapters)
    .set({ printedAt: sql`(datetime('now'))` })
    .where(eq(bookChapters.id, chapter.id));

  // Only advance currentChapter when printing the book's next chapter in sequence
  // (a manual re-print of an earlier chapter shouldn't skip anything forward).
  if (chapterNumber === book.currentChapter) {
    await db
      .update(books)
      .set({ currentChapter: book.currentChapter + 1 })
      .where(eq(books.id, bookId));
  }

  return NextResponse.json({
    success: !printError,
    chapterNumber: chapter.chapterNumber,
    chapterTitle: chapter.title,
    message: printError
      ? `PDF ready but could not print: ${printError}`
      : `Printing "${book.title}" — Chapter ${chapter.chapterNumber}`,
  });
}
