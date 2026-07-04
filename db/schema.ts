import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";

export const papers = sqliteTable("papers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  createdAt: text("created_at").default(sql`(datetime('now'))`).notNull(),
  grade: integer("grade").notNull(),
  subject: text("subject").notNull(),
  complexity: text("complexity").notNull(),
  testType: text("test_type").notNull(),
  questionCount: integer("question_count").notNull(),
  pdfPath: text("pdf_path"),
  readingLevel: integer("reading_level"),
  passageTitle: text("passage_title"),
  passageText: text("passage_text"),
});

export const questions = sqliteTable("questions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  paperId: integer("paper_id").references(() => papers.id, { onDelete: "cascade" }),
  questionText: text("question_text").notNull(),
  options: text("options").notNull(),
  correctAnswer: text("correct_answer").notNull(),
  explanation: text("explanation"),
  grade: integer("grade").notNull(),
  subject: text("subject").notNull(),
  complexity: text("complexity").notNull(),
  testType: text("test_type").notNull(),
  rating: text("rating"),
  feedbackNote: text("feedback_note"),
  questionHash: text("question_hash"),
  source: text("source").default("generated").notNull(),
  isReference: integer("is_reference").default(0).notNull(),
  visual: text("visual"),
  createdAt: text("created_at").default(sql`(datetime('now'))`).notNull(),
});

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export const books = sqliteTable("books", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  createdAt: text("created_at").default(sql`(datetime('now'))`).notNull(),
  title: text("title").notNull(),
  author: text("author"),
  totalChapters: integer("total_chapters").notNull(),
  currentChapter: integer("current_chapter").notNull().default(1),
});

export const bookChapters = sqliteTable("book_chapters", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  bookId: integer("book_id").references(() => books.id, { onDelete: "cascade" }),
  chapterNumber: integer("chapter_number").notNull(),
  title: text("title"),
  text: text("text").notNull(),
  wordCount: integer("word_count").notNull(),
  printedAt: text("printed_at"),
});

export type Paper = typeof papers.$inferSelect;
export type Question = typeof questions.$inferSelect;
export type NewPaper = typeof papers.$inferInsert;
export type NewQuestion = typeof questions.$inferInsert;
export type Setting = typeof settings.$inferSelect;
export type Book = typeof books.$inferSelect;
export type BookChapter = typeof bookChapters.$inferSelect;
