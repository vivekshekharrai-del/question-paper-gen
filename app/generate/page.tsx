"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const SUBJECTS = [
  { value: "math", label: "Math", icon: "➕" },
  { value: "logic", label: "Logic", icon: "🧩" },
  { value: "english", label: "English", icon: "📖" },
  { value: "science", label: "Science", icon: "🔬" },
  { value: "gk", label: "GK", icon: "🌍" },
];

const COMPLEXITIES = [
  { value: "easy", label: "Easy", activeClass: "bg-emerald-500 border-emerald-500 text-slate-950", inactiveClass: "border-slate-700 text-slate-400 hover:border-emerald-500 hover:text-emerald-400" },
  { value: "medium", label: "Medium", activeClass: "bg-amber-500 border-amber-500 text-slate-950", inactiveClass: "border-slate-700 text-slate-400 hover:border-amber-500 hover:text-amber-400" },
  { value: "difficult", label: "Difficult", activeClass: "bg-red-500 border-red-500 text-slate-950", inactiveClass: "border-slate-700 text-slate-400 hover:border-red-500 hover:text-red-400" },
];

const TEST_TYPES = [
  { value: "cognat", label: "Cognat", desc: "Cognitive & reasoning" },
  { value: "olympiad", label: "Olympiad", desc: "Competitive & deep" },
  { value: "division", label: "Division", desc: "Long division worksheet" },
  { value: "multiplication", label: "Multiplication", desc: "Long multiplication worksheet" },
  { value: "reading", label: "Reading", desc: "Passage + comprehension" },
];

const WORKSHEET_TYPES = ["division", "multiplication"];
const DIGIT_OPTIONS = [1, 2, 3, 4, 5];
const READING_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

const GRADES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export default function GeneratePage() {
  const router = useRouter();
  const [form, setForm] = useState({
    grade: 3,
    subject: "math",
    complexity: "medium",
    testType: "cognat",
    count: 10,
    topDigits: 4,
    bottomDigits: 2,
    readingLevel: 5,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const isWorksheet = WORKSHEET_TYPES.includes(form.testType);
  const isReading = form.testType === "reading";

  function handleTestTypeChange(value: string) {
    setForm((f) => {
      if (value === f.testType) return f;
      const nowWorksheet = WORKSHEET_TYPES.includes(value);
      const nowReading = value === "reading";
      const defaults =
        value === "division" ? { topDigits: 4, bottomDigits: 2, count: 9 }
        : value === "multiplication" ? { topDigits: 3, bottomDigits: 3, count: 9 }
        : value === "reading" ? { count: 5 }
        : { count: 10 };
      return {
        ...f,
        ...defaults,
        testType: value,
        subject: nowWorksheet || nowReading ? (nowReading ? "english" : "math") : f.subject,
      };
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Generation failed");
      }
      const data = await res.json();
      router.push(`/papers/${data.paperId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  const card = "bg-slate-900 border border-slate-800 rounded-2xl p-5";
  const label = "block text-xs font-mono font-medium text-emerald-400 tracking-widest uppercase mb-3";

  return (
    <div className="max-w-2xl mx-auto py-10 px-4">
      <div className="mb-8">
        <p className="text-emerald-400 font-mono text-xs tracking-widest uppercase mb-2">New Paper</p>
        <h1 className="text-3xl font-bold text-white">Generate Paper</h1>
        <p className="text-slate-500 mt-1 text-sm">AI learns from your ratings over time.</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">

        {/* Grade */}
        <div className={card}>
          <label className={label}>Grade</label>
          <div className="grid grid-cols-5 gap-2">
            {GRADES.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setForm((f) => ({ ...f, grade: g }))}
                className={`py-2.5 rounded-xl border font-bold text-sm transition-colors ${
                  form.grade === g
                    ? "bg-emerald-500 border-emerald-500 text-slate-950"
                    : "border-slate-700 text-slate-400 hover:border-emerald-500 hover:text-emerald-400"
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        {/* Subject */}
        {!isWorksheet && !isReading && (
          <div className={card}>
            <label className={label}>Subject</label>
            <div className="grid grid-cols-5 gap-2">
              {SUBJECTS.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, subject: s.value }))}
                  className={`flex flex-col items-center py-3 rounded-xl border font-medium text-xs transition-colors gap-1.5 ${
                    form.subject === s.value
                      ? "bg-emerald-500 border-emerald-500 text-slate-950"
                      : "border-slate-700 text-slate-400 hover:border-emerald-500 hover:text-emerald-400"
                  }`}
                >
                  <span className="text-lg">{s.icon}</span>
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Complexity */}
        {!isWorksheet && !isReading && (
          <div className={card}>
            <label className={label}>Difficulty</label>
            <div className="grid grid-cols-3 gap-3">
              {COMPLEXITIES.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, complexity: c.value }))}
                  className={`py-2.5 rounded-xl border font-semibold text-sm transition-colors ${
                    form.complexity === c.value ? c.activeClass : c.inactiveClass
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Test Type */}
        <div className={card}>
          <label className={label}>Test Type</label>
          <div className="grid grid-cols-2 gap-3">
            {TEST_TYPES.map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => handleTestTypeChange(t.value)}
                className={`py-3 px-4 rounded-xl border text-left transition-colors ${
                  form.testType === t.value
                    ? "bg-emerald-500 border-emerald-500"
                    : "border-slate-700 hover:border-emerald-500"
                }`}
              >
                <div className={`font-semibold text-sm ${form.testType === t.value ? "text-slate-950" : "text-slate-200"}`}>{t.label}</div>
                <div className={`text-xs mt-0.5 ${form.testType === t.value ? "text-slate-800" : "text-slate-500"}`}>{t.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Digit counts (division / multiplication only) */}
        {isWorksheet && (
          <div className={card}>
            <label className={label}>
              Format:{" "}
              <span className="text-white normal-case not-italic font-bold tracking-normal">
                {form.topDigits}-digit {form.testType === "division" ? "÷" : "×"} {form.bottomDigits}-digit
              </span>
            </label>
            <div className="space-y-3">
              <div>
                <div className="text-xs text-slate-500 mb-1.5">
                  {form.testType === "division" ? "Dividend digits" : "Multiplicand digits"}
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {DIGIT_OPTIONS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, topDigits: n }))}
                      className={`py-2 rounded-xl border font-bold text-sm transition-colors ${
                        form.topDigits === n
                          ? "bg-emerald-500 border-emerald-500 text-slate-950"
                          : "border-slate-700 text-slate-400 hover:border-emerald-500 hover:text-emerald-400"
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500 mb-1.5">
                  {form.testType === "division" ? "Divisor digits" : "Multiplier digits"}
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {DIGIT_OPTIONS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, bottomDigits: n }))}
                      className={`py-2 rounded-xl border font-bold text-sm transition-colors ${
                        form.bottomDigits === n
                          ? "bg-emerald-500 border-emerald-500 text-slate-950"
                          : "border-slate-700 text-slate-400 hover:border-emerald-500 hover:text-emerald-400"
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Reading level (reading only) */}
        {isReading && (
          <div className={card}>
            <label className={label}>
              Reading Level:{" "}
              <span className="text-white normal-case not-italic font-bold tracking-normal">{form.readingLevel} / 10</span>
            </label>
            <div className="text-xs text-slate-500 mb-2">Independent of grade — 1 = well below grade level, 10 = well above.</div>
            <div className="grid grid-cols-5 gap-2">
              {READING_LEVELS.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, readingLevel: n }))}
                  className={`py-2 rounded-xl border font-bold text-sm transition-colors ${
                    form.readingLevel === n
                      ? "bg-emerald-500 border-emerald-500 text-slate-950"
                      : "border-slate-700 text-slate-400 hover:border-emerald-500 hover:text-emerald-400"
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Count */}
        <div className={card}>
          <label className={label}>
            {isWorksheet ? "Problems" : isReading ? "Comprehension Questions" : "Questions"}: <span className="text-white normal-case not-italic font-bold tracking-normal">{form.count}</span>
          </label>
          <input
            type="range"
            min={isWorksheet ? 9 : isReading ? 3 : 5}
            max={isWorksheet ? 36 : isReading ? 10 : 30}
            step={isWorksheet ? 9 : isReading ? 1 : 5}
            value={form.count}
            onChange={(e) => setForm((f) => ({ ...f, count: parseInt(e.target.value) }))}
            className="w-full accent-emerald-500 mt-1"
          />
          <div className="flex justify-between text-xs text-slate-600 mt-2">
            {(isWorksheet ? [9, 18, 27, 36] : isReading ? [3, 5, 7, 10] : [5, 10, 15, 20, 25, 30]).map((n) => <span key={n}>{n}</span>)}
          </div>
        </div>

        {error && (
          <div className="p-3 bg-red-950 border border-red-800 rounded-xl text-red-400 text-sm">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3.5 bg-emerald-500 hover:bg-emerald-400 disabled:bg-emerald-900 disabled:text-emerald-600 text-slate-950 font-bold rounded-xl transition-colors text-sm"
        >
          {loading ? "Generating…" : "Generate Paper"}
        </button>
      </form>
    </div>
  );
}
