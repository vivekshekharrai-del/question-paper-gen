import Link from "next/link";
import { ExamWizardIcon } from "@/components/ExamWizardIcon";

export default function HomePage() {
  return (
    <section className="min-h-[calc(100vh-4rem)] flex flex-col justify-center relative overflow-hidden bg-slate-950">
      {/* Glow blobs — matches vivekrai.me */}
      <div className="absolute top-1/3 -left-60 w-96 h-96 bg-emerald-500/8 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/3 -right-60 w-96 h-96 bg-indigo-500/8 rounded-full blur-3xl pointer-events-none" />

      <div className="relative z-10 max-w-5xl mx-auto px-6 py-20 w-full flex flex-col items-center text-center">
        <ExamWizardIcon className="w-24 h-24 mb-8 drop-shadow-2xl" />

        <p className="text-emerald-400 font-mono text-xs mb-5 tracking-widest uppercase">
          AI-Powered Practice Papers
        </p>

        <h1 className="text-6xl md:text-7xl font-bold text-white mb-4 tracking-tight leading-none">
          Exam{" "}
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-indigo-400">
            Wizard
          </span>
        </h1>

        <p className="text-slate-400 max-w-lg text-lg leading-relaxed mb-10">
          Generate curriculum-aligned question papers for Grade 1–10 across Math, Logic, English, Science and GK. Rate questions to teach the AI what works.
        </p>

        <div className="flex flex-wrap gap-3 justify-center mb-20">
          <Link
            href="/generate"
            className="inline-flex items-center gap-2 px-8 py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-lg text-sm transition-colors"
          >
            Generate Paper
          </Link>
          <Link
            href="/papers"
            className="inline-flex items-center gap-2 px-8 py-3 border border-slate-700 hover:border-emerald-500 text-slate-300 hover:text-white rounded-lg text-sm transition-colors"
          >
            View Papers
          </Link>
        </div>

        <div className="grid grid-cols-3 gap-4 max-w-2xl w-full">
          {[
            { icon: "🎓", label: "Grades 1–10", sub: "Primary & middle school" },
            { icon: "🧠", label: "5 Subjects", sub: "Math · Logic · English · Science · GK" },
            { icon: "🖨️", label: "Voice Print", sub: "Alexa — just ask" },
          ].map(({ icon, label, sub }) => (
            <div key={label} className="bg-slate-900 border border-slate-800 rounded-2xl p-5 text-center hover:border-slate-700 transition-colors">
              <div className="text-3xl mb-2">{icon}</div>
              <div className="font-semibold text-sm text-slate-200">{label}</div>
              <div className="text-xs text-slate-500 mt-1">{sub}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
