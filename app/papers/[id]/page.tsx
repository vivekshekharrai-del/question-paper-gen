"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import dynamic from "next/dynamic";

const PDFDownloadLink = dynamic(
  () => import("@react-pdf/renderer").then((m) => m.PDFDownloadLink),
  { ssr: false, loading: () => <span className="text-slate-500 text-sm">Loading PDF...</span> }
);

import { QuestionPaperPDF } from "@/lib/pdf";

interface Question {
  id: number;
  questionText: string;
  options: Record<string, string>;
  correctAnswer: string;
  explanation: string;
  rating: string | null;
  feedbackNote: string | null;
  visual?: string | null;
}

interface PaperDetail {
  id: number;
  createdAt: string;
  grade: number;
  subject: string;
  complexity: string;
  testType: string;
  questionCount: number;
  questions: Question[];
  readingLevel?: number | null;
  passageTitle?: string | null;
  passageText?: string | null;
}

function RatingButtons({ question, onRate }: { question: Question; onRate: (id: number, rating: string | null, note?: string) => void }) {
  const [showNote, setShowNote] = useState(false);
  const [note, setNote] = useState(question.feedbackNote ?? "");

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <button
        onClick={() => onRate(question.id, question.rating === "good" ? null : "good")}
        className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
          question.rating === "good"
            ? "bg-emerald-500 text-slate-950 border-emerald-500"
            : "border-slate-700 text-slate-400 hover:border-emerald-500 hover:text-emerald-400"
        }`}
      >
        👍 Good
      </button>
      <button
        onClick={() => {
          if (question.rating !== "bad") setShowNote(true);
          onRate(question.id, question.rating === "bad" ? null : "bad");
        }}
        className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
          question.rating === "bad"
            ? "bg-red-500 text-white border-red-500"
            : "border-slate-700 text-slate-400 hover:border-red-500 hover:text-red-400"
        }`}
      >
        👎 Bad
      </button>
      {question.rating === "bad" && (
        <button
          onClick={() => setShowNote((v) => !v)}
          className="text-xs text-slate-600 hover:text-slate-400 underline"
        >
          {showNote ? "hide note" : question.feedbackNote ? "edit note" : "add note"}
        </button>
      )}
      {showNote && question.rating === "bad" && (
        <div className="w-full flex gap-2 mt-1">
          <input
            className="flex-1 text-sm bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-200 placeholder-slate-600 focus:outline-none focus:border-slate-500"
            placeholder="Why is this bad? (optional)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <button
            onClick={() => { onRate(question.id, "bad", note); setShowNote(false); }}
            className="text-sm px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-slate-200 rounded-lg transition-colors"
          >
            Save
          </button>
        </div>
      )}
    </div>
  );
}

export default function PaperDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [paper, setPaper] = useState<PaperDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [showAnswers, setShowAnswers] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [printMsg, setPrintMsg] = useState("");

  async function handleSilentPrint() {
    setPrinting(true);
    setPrintMsg("");
    try {
      const res = await fetch(`/api/print/${id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({}) });
      const data = await res.json();
      setPrintMsg(res.ok ? "Sent to printer!" : `Print failed: ${data.error}`);
    } catch {
      setPrintMsg("Print request failed");
    } finally {
      setPrinting(false);
      setTimeout(() => setPrintMsg(""), 4000);
    }
  }

  useEffect(() => {
    fetch(`/api/papers/${id}`)
      .then((r) => r.json())
      .then(setPaper)
      .finally(() => setLoading(false));
  }, [id]);

  async function handleRate(questionId: number, rating: string | null, feedbackNote?: string) {
    const res = await fetch(`/api/questions/${questionId}/rate`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rating, feedbackNote }),
    });
    if (res.ok) {
      const updated = await res.json();
      setPaper((p) =>
        p ? { ...p, questions: p.questions.map((q) => q.id === questionId ? { ...q, rating: updated.rating, feedbackNote: updated.feedbackNote } : q) } : p
      );
    }
  }

  if (loading) return <div className="p-8 text-slate-500">Loading...</div>;
  if (!paper) return <div className="p-8 text-red-400">Paper not found</div>;

  const rated = paper.questions.filter((q) => q.rating !== null).length;
  const goodCount = paper.questions.filter((q) => q.rating === "good").length;
  const badCount = paper.questions.filter((q) => q.rating === "bad").length;

  const isWorksheet = paper.testType === "division" || paper.testType === "multiplication";
  const isReading = paper.testType === "reading";

  const pdfQuestions = paper.questions.map((q) => ({
    id: q.id,
    question: q.questionText,
    options: q.options as { A: string; B: string; C: string; D: string },
    answer: q.correctAnswer,
    explanation: q.explanation,
  }));

  const subjectLabel = paper.subject === "gk" ? "GK" : paper.subject.charAt(0).toUpperCase() + paper.subject.slice(1);

  return (
    <div className="max-w-3xl mx-auto py-10 px-4">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 mb-6 text-sm text-slate-600">
        <Link href="/papers" className="hover:text-emerald-400 transition-colors">Papers</Link>
        <span>/</span>
        <span className="text-slate-400">Grade {paper.grade} {subjectLabel}</span>
      </div>

      {/* Header */}
      <div className="flex items-start justify-between mb-6 flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Grade {paper.grade} — {subjectLabel}
          </h1>
          <div className="flex gap-3 mt-1.5 text-sm text-slate-500">
            <span className="capitalize">{paper.complexity}</span>
            <span>·</span>
            <span className="capitalize">{paper.testType}</span>
            <span>·</span>
            <span>{paper.questions.length} questions</span>
            <span>·</span>
            <span>{rated}/{paper.questions.length} rated</span>
          </div>
        </div>

        <div className="flex gap-2 flex-wrap items-center">
          {printMsg && (
            <span className={`text-sm font-medium ${printMsg.startsWith("Sent") ? "text-emerald-400" : "text-red-400"}`}>
              {printMsg}
            </span>
          )}
          <button
            onClick={handleSilentPrint}
            disabled={printing}
            className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 disabled:bg-emerald-900 disabled:text-emerald-700 text-slate-950 rounded-lg text-sm font-semibold transition-colors"
          >
            {printing ? "Sending..." : "🖨️ Print"}
          </button>
          <PDFDownloadLink
            document={<QuestionPaperPDF paper={paper as any} qs={pdfQuestions} />}
            fileName={`grade${paper.grade}-${paper.subject}-${paper.id}.pdf`}
          >
            {({ loading: pdfLoading }) => (
              <button className="px-4 py-2 border border-slate-700 hover:border-emerald-500 text-slate-300 hover:text-white rounded-lg text-sm font-medium transition-colors">
                {pdfLoading ? "Building..." : "⬇ PDF"}
              </button>
            )}
          </PDFDownloadLink>
        </div>
      </div>

      {/* Rating summary */}
      {(goodCount > 0 || badCount > 0) && (
        <div className="flex gap-4 p-3 bg-slate-900 border border-slate-800 rounded-xl mb-5 text-sm">
          <span className="text-emerald-400 font-medium">👍 {goodCount} good</span>
          <span className="text-red-400 font-medium">👎 {badCount} bad</span>
          <span className="text-slate-600">{paper.questions.length - rated} unrated</span>
        </div>
      )}

      {/* Reading passage */}
      {isReading && paper.passageText && (
        <div className="p-6 border border-slate-800 bg-slate-900 rounded-2xl mb-6">
          <h2 className="text-xl font-bold text-white mb-3">{paper.passageTitle}</h2>
          {paper.passageText.split("\n\n").map((para, i) => (
            <p key={i} className="text-slate-300 leading-relaxed mb-3">{para}</p>
          ))}
        </div>
      )}

      {/* Toggle answers */}
      <div className="mb-5">
        <button
          onClick={() => setShowAnswers((v) => !v)}
          className="text-sm px-4 py-1.5 border border-slate-700 hover:border-emerald-500 text-slate-400 hover:text-emerald-400 rounded-full transition-colors"
        >
          {showAnswers ? "Hide Answers" : "Show Answers"}
        </button>
      </div>

      {/* Questions */}
      <div className="space-y-4">
        {paper.questions.map((q, i) => (
          <div
            key={q.id}
            className={`p-5 border rounded-2xl transition-colors ${
              q.rating === "good"
                ? "border-emerald-500/40 bg-emerald-500/5"
                : q.rating === "bad"
                ? "border-red-500/40 bg-red-500/5"
                : "border-slate-800 bg-slate-900"
            }`}
          >
            <p className="font-semibold text-slate-100 mb-3 leading-snug">
              {i + 1}. {isWorksheet ? "" : q.questionText}
            </p>

            {q.visual && (
              <div className="mb-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/visuals/${q.id}`}
                  alt="Visual diagram"
                  className="max-w-full rounded-xl border border-slate-700"
                  style={{ maxHeight: isWorksheet ? 320 : 220 }}
                />
              </div>
            )}

            {!isWorksheet && (
              <div className="grid grid-cols-2 gap-2 mb-4">
                {Object.entries(q.options).map(([letter, text]) => (
                  <div
                    key={letter}
                    className={`p-2.5 rounded-lg text-sm transition-colors ${
                      showAnswers && letter === q.correctAnswer
                        ? "bg-emerald-500/20 border border-emerald-500/50 text-emerald-300 font-medium"
                        : "bg-slate-800 border border-slate-700 text-slate-300"
                    }`}
                  >
                    <span className="font-medium text-slate-400">{letter})</span> {text}
                  </div>
                ))}
              </div>
            )}

            {showAnswers && (
              <div className="text-sm text-slate-400 bg-slate-800 border border-slate-700 rounded-lg p-3 mb-4">
                <span className="font-semibold text-emerald-400">Answer: {q.correctAnswer}</span>
                {q.explanation && <span className="ml-2 text-slate-500">— {q.explanation}</span>}
              </div>
            )}

            <RatingButtons question={q} onRate={handleRate} />
          </div>
        ))}
      </div>
    </div>
  );
}
