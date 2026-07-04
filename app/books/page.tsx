"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface BookRow {
  id: number;
  createdAt: string;
  title: string;
  author: string | null;
  totalChapters: number;
  currentChapter: number;
}

export default function BooksPage() {
  const [books, setBooks] = useState<BookRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  function loadBooks() {
    fetch("/api/books")
      .then((r) => r.json())
      .then(setBooks)
      .finally(() => setLoading(false));
  }

  useEffect(loadBooks, []);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file || !title.trim()) {
      setError("Title and file are required");
      return;
    }
    setUploading(true);
    setError("");
    try {
      const form = new FormData();
      form.append("title", title.trim());
      if (author.trim()) form.append("author", author.trim());
      form.append("file", file);

      const res = await fetch("/api/books", { method: "POST", body: form });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Upload failed");
      }
      setTitle("");
      setAuthor("");
      setFile(null);
      const fileInput = document.getElementById("book-file-input") as HTMLInputElement | null;
      if (fileInput) fileInput.value = "";
      loadBooks();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setUploading(false);
    }
  }

  const card = "bg-slate-900 border border-slate-800 rounded-2xl p-5";

  return (
    <div className="max-w-3xl mx-auto py-10 px-4">
      <div className="mb-8">
        <p className="text-emerald-400 font-mono text-xs tracking-widest uppercase mb-2">Reading</p>
        <h1 className="text-3xl font-bold text-white">Books</h1>
        <p className="text-slate-500 mt-1 text-sm">Upload a chapter book, print one chapter at a time — no AI, no questions.</p>
      </div>

      <form onSubmit={handleUpload} className={`${card} mb-8 space-y-4`}>
        <div>
          <label className="block text-xs font-mono font-medium text-emerald-400 tracking-widest uppercase mb-2">Title</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="The Wonderful Wizard of Oz"
            className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2.5 text-slate-200 placeholder-slate-600 focus:outline-none focus:border-emerald-500"
          />
        </div>
        <div>
          <label className="block text-xs font-mono font-medium text-emerald-400 tracking-widest uppercase mb-2">Author (optional)</label>
          <input
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            placeholder="L. Frank Baum"
            className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2.5 text-slate-200 placeholder-slate-600 focus:outline-none focus:border-emerald-500"
          />
        </div>
        <div>
          <label className="block text-xs font-mono font-medium text-emerald-400 tracking-widest uppercase mb-2">File (.txt or .pdf)</label>
          <input
            id="book-file-input"
            type="file"
            accept=".txt,.pdf,text/plain,application/pdf"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="w-full text-sm text-slate-400 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-slate-700 file:text-slate-200 file:text-sm hover:file:bg-slate-600"
          />
        </div>

        {error && (
          <div className="p-3 bg-red-950 border border-red-800 rounded-xl text-red-400 text-sm">{error}</div>
        )}

        <button
          type="submit"
          disabled={uploading}
          className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 disabled:bg-emerald-900 disabled:text-emerald-600 text-slate-950 font-bold rounded-xl transition-colors text-sm"
        >
          {uploading ? "Uploading…" : "Upload Book"}
        </button>
      </form>

      {loading ? (
        <div className="text-slate-500">Loading...</div>
      ) : books.length === 0 ? (
        <div className="text-center py-16 text-slate-600">
          <div className="text-5xl mb-4">📚</div>
          <p className="text-lg font-medium text-slate-400">No books yet.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {books.map((b) => {
            const done = b.currentChapter > b.totalChapters;
            return (
              <Link key={b.id} href={`/books/${b.id}`}>
                <div className="p-4 bg-slate-900 border border-slate-800 rounded-2xl hover:border-emerald-500/50 hover:bg-slate-800/60 transition-all cursor-pointer flex items-center justify-between">
                  <div>
                    <div className="font-bold text-white">{b.title}</div>
                    {b.author && <div className="text-sm text-slate-500">{b.author}</div>}
                  </div>
                  <div className="text-sm text-slate-400">
                    {done ? (
                      <span className="text-emerald-400 font-medium">All {b.totalChapters} chapters printed</span>
                    ) : (
                      <span>Chapter {b.currentChapter} of {b.totalChapters} next</span>
                    )}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
