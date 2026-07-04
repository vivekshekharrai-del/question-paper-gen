"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

interface ChapterRow {
  id: number;
  chapterNumber: number;
  title: string | null;
  wordCount: number;
  printedAt: string | null;
}

interface BookDetail {
  id: number;
  title: string;
  author: string | null;
  totalChapters: number;
  currentChapter: number;
  chapters: ChapterRow[];
}

export default function BookDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [book, setBook] = useState<BookDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [printing, setPrinting] = useState<number | null>(null);
  const [printMsg, setPrintMsg] = useState("");

  function load() {
    fetch(`/api/books/${id}`)
      .then((r) => r.json())
      .then(setBook)
      .finally(() => setLoading(false));
  }

  useEffect(load, [id]);

  async function handlePrint(chapterNumber?: number) {
    setPrinting(chapterNumber ?? -1);
    setPrintMsg("");
    try {
      const res = await fetch(`/api/books/${id}/print`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(chapterNumber ? { chapterNumber } : {}),
      });
      const data = await res.json();
      setPrintMsg(res.ok ? "Sent to printer!" : `Print failed: ${data.error}`);
      load();
    } catch {
      setPrintMsg("Print request failed");
    } finally {
      setPrinting(null);
      setTimeout(() => setPrintMsg(""), 4000);
    }
  }

  if (loading) return <div className="p-8 text-slate-500">Loading...</div>;
  if (!book) return <div className="p-8 text-red-400">Book not found</div>;

  const nextChapter = book.chapters.find((c) => c.chapterNumber === book.currentChapter);

  return (
    <div className="max-w-3xl mx-auto py-10 px-4">
      <div className="flex items-center gap-2 mb-6 text-sm text-slate-600">
        <Link href="/books" className="hover:text-emerald-400 transition-colors">Books</Link>
        <span>/</span>
        <span className="text-slate-400">{book.title}</span>
      </div>

      <div className="flex items-start justify-between mb-6 flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">{book.title}</h1>
          {book.author && <p className="text-slate-500 mt-1">{book.author}</p>}
          <p className="text-sm text-slate-600 mt-1">{book.totalChapters} chapters</p>
        </div>

        <div className="flex flex-col items-end gap-2">
          {printMsg && (
            <span className={`text-sm font-medium ${printMsg.startsWith("Sent") ? "text-emerald-400" : "text-red-400"}`}>
              {printMsg}
            </span>
          )}
          {nextChapter ? (
            <button
              onClick={() => handlePrint()}
              disabled={printing !== null}
              className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 disabled:bg-emerald-900 disabled:text-emerald-700 text-slate-950 rounded-lg text-sm font-semibold transition-colors"
            >
              {printing === -1 ? "Sending..." : `🖨️ Print Next Chapter (${nextChapter.chapterNumber})`}
            </button>
          ) : (
            <span className="px-4 py-2 bg-slate-800 text-slate-500 rounded-lg text-sm font-medium">
              All chapters printed
            </span>
          )}
        </div>
      </div>

      <div className="space-y-2">
        {book.chapters.map((c) => (
          <div
            key={c.id}
            className={`p-4 border rounded-xl flex items-center justify-between ${
              c.chapterNumber === book.currentChapter
                ? "border-emerald-500/40 bg-emerald-500/5"
                : c.printedAt
                ? "border-slate-800 bg-slate-900/60"
                : "border-slate-800 bg-slate-900"
            }`}
          >
            <div>
              <span className="font-medium text-slate-200">Chapter {c.chapterNumber}</span>
              {c.title && <span className="text-slate-500"> — {c.title}</span>}
              <div className="text-xs text-slate-600 mt-0.5">
                {c.wordCount} words
                {c.printedAt && <span className="ml-2 text-emerald-500">Printed {new Date(c.printedAt).toLocaleDateString()}</span>}
              </div>
            </div>
            <button
              onClick={() => handlePrint(c.chapterNumber)}
              disabled={printing !== null}
              className="text-xs px-3 py-1.5 border border-slate-700 hover:border-emerald-500 text-slate-400 hover:text-emerald-400 rounded-lg transition-colors disabled:opacity-50"
            >
              {printing === c.chapterNumber ? "Sending..." : c.printedAt ? "Re-print" : "Print"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
