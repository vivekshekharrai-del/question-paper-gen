"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface PaperRow {
  id: number;
  createdAt: string;
  grade: number;
  subject: string;
  complexity: string;
  testType: string;
  questionCount: number;
  goodCount: number;
  badCount: number;
  unratedCount: number;
}

function Badge({ label, color }: { label: string; color: string }) {
  return (
    <span className={`px-2 py-0.5 rounded-md text-xs font-medium ${color}`}>{label}</span>
  );
}

export default function PapersPage() {
  const [papers, setPapers] = useState<PaperRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/papers")
      .then((r) => r.json())
      .then(setPapers)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-8 text-slate-500">Loading...</div>;

  return (
    <div className="max-w-4xl mx-auto py-10 px-4">
      <div className="flex items-center justify-between mb-8">
        <div>
          <p className="text-emerald-400 font-mono text-xs tracking-widest uppercase mb-1">History</p>
          <h1 className="text-3xl font-bold text-white">Papers</h1>
          <p className="text-slate-500 mt-1 text-sm">{papers.length} paper{papers.length !== 1 ? "s" : ""} generated</p>
        </div>
        <Link
          href="/generate"
          className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-lg font-semibold text-sm transition-colors"
        >
          + New Paper
        </Link>
      </div>

      {papers.length === 0 ? (
        <div className="text-center py-24 text-slate-600">
          <div className="text-5xl mb-4">📄</div>
          <p className="text-lg font-medium text-slate-400">No papers yet.</p>
          <Link href="/generate" className="text-emerald-400 hover:text-emerald-300 underline mt-2 block text-sm">
            Generate your first paper →
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {papers.map((p) => {
            const isWorksheet = p.testType === "division" || p.testType === "multiplication";
            const isReading = p.testType === "reading";
            const typeLabel =
              p.testType === "olympiad" ? "Olympiad"
              : p.testType === "division" ? "Division"
              : p.testType === "multiplication" ? "Multiplication"
              : p.testType === "reading" ? "Reading"
              : "Cognat";
            const unitLabel = isWorksheet ? "problems" : isReading ? "questions" : "questions";

            return (
              <Link key={p.id} href={`/papers/${p.id}`}>
                <div className="p-4 bg-slate-900 border border-slate-800 rounded-2xl hover:border-emerald-500/50 hover:bg-slate-800/60 transition-all cursor-pointer">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="text-base font-bold text-white">Grade {p.grade}</span>
                      <Badge
                        label={p.subject === "gk" ? "GK" : p.subject.charAt(0).toUpperCase() + p.subject.slice(1)}
                        color="bg-indigo-500/20 text-indigo-300"
                      />
                      {!isWorksheet && !isReading && (
                        <Badge
                          label={p.complexity.charAt(0).toUpperCase() + p.complexity.slice(1)}
                          color={
                            p.complexity === "easy"
                              ? "bg-emerald-500/20 text-emerald-400"
                              : p.complexity === "medium"
                              ? "bg-amber-500/20 text-amber-400"
                              : "bg-red-500/20 text-red-400"
                          }
                        />
                      )}
                      <Badge label={typeLabel} color="bg-slate-700 text-slate-300" />
                    </div>
                    <span className="text-xs text-slate-600 shrink-0 ml-2">
                      {new Date(p.createdAt).toLocaleDateString()}
                    </span>
                  </div>

                  <div className="flex items-center gap-4 mt-2.5 text-sm">
                    <span className="text-slate-500">{p.questionCount} {unitLabel}</span>
                    {p.goodCount > 0 && <span className="text-emerald-400 font-medium">👍 {p.goodCount}</span>}
                    {p.badCount > 0 && <span className="text-red-400 font-medium">👎 {p.badCount}</span>}
                    {p.unratedCount > 0 && <span className="text-slate-600">{p.unratedCount} unrated</span>}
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
