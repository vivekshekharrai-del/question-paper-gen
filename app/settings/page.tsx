"use client";

import { useEffect, useState } from "react";

const SUBJECTS = ["math", "logic", "english", "science", "gk"];
const COMPLEXITIES = ["easy", "medium", "difficult"];
const TEST_TYPES = ["cognat", "olympiad"];
const GRADES = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"];
const COUNTS = ["5", "10", "15", "20", "25", "30"];

interface Settings {
  defaultGrade: string;
  defaultSubject: string;
  defaultComplexity: string;
  defaultTestType: string;
  defaultCount: string;
  defaultPrinter: string;
}

interface SeedForm {
  grade: string;
  subject: string;
  complexity: string;
  testType: string;
  rawText: string;
}

const EMPTY_SEED: SeedForm = { grade: "3", subject: "math", complexity: "medium", testType: "cognat", rawText: "" };

const SEED_PLACEHOLDER = `Q: If a train travels 60 km in 1 hour, how far will it travel in 2.5 hours?
A: 150 km
B: 120 km
C: 100 km
D: 180 km
Answer: A
Explanation: 60 × 2.5 = 150 km

Q: Which number comes next in the sequence: 2, 4, 8, 16, ?
A: 18
B: 24
C: 32
D: 20
Answer: C
Explanation: Each number is doubled.`;

function parseReferenceQuestions(raw: string) {
  const blocks = raw.trim().split(/\n\s*\n/).filter(Boolean);
  const results = [];
  for (const block of blocks) {
    const lines = block.trim().split("\n").map((l) => l.trim()).filter(Boolean);
    const qLine = lines.find((l) => l.match(/^Q:/i));
    const aLine = lines.find((l) => l.match(/^A:/i));
    const bLine = lines.find((l) => l.match(/^B:/i));
    const cLine = lines.find((l) => l.match(/^C:/i));
    const dLine = lines.find((l) => l.match(/^D:/i));
    const ansLine = lines.find((l) => l.match(/^Answer:/i));
    const expLine = lines.find((l) => l.match(/^Explanation:/i));
    if (!qLine || !aLine || !bLine || !cLine || !dLine || !ansLine) continue;
    results.push({
      question: qLine.replace(/^Q:\s*/i, ""),
      options: { A: aLine.replace(/^A:\s*/i, ""), B: bLine.replace(/^B:\s*/i, ""), C: cLine.replace(/^C:\s*/i, ""), D: dLine.replace(/^D:\s*/i, "") },
      answer: ansLine.replace(/^Answer:\s*/i, "").trim().charAt(0).toUpperCase(),
      explanation: expLine ? expLine.replace(/^Explanation:\s*/i, "") : "",
    });
  }
  return results;
}

function Chip({ val, current, onClick }: { val: string; current: string; onClick: () => void }) {
  const active = current === val;
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-3 py-1.5 rounded-lg border text-sm font-medium capitalize transition-colors ${
        active
          ? "bg-emerald-500 border-emerald-500 text-slate-950"
          : "border-slate-700 text-slate-400 hover:border-emerald-500 hover:text-emerald-400"
      }`}
    >
      {val === "gk" ? "GK" : val}
    </button>
  );
}

export default function SettingsPage() {
  const [settings, setSettings] = useState<Settings>({
    defaultGrade: "3", defaultSubject: "math", defaultComplexity: "medium",
    defaultTestType: "cognat", defaultCount: "10", defaultPrinter: "",
  });
  const [printers, setPrinters] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");
  const [seed, setSeed] = useState<SeedForm>(EMPTY_SEED);
  const [seedSaving, setSeedSaving] = useState(false);
  const [seedMsg, setSeedMsg] = useState("");
  const [seedPreview, setSeedPreview] = useState<ReturnType<typeof parseReferenceQuestions>>([]);

  useEffect(() => {
    fetch("/api/settings").then((r) => r.json()).then(setSettings);
    fetch("/api/printers").then((r) => r.json()).then((d) => setPrinters(d.printers ?? []));
  }, []);

  useEffect(() => { setSeedPreview(parseReferenceQuestions(seed.rawText)); }, [seed.rawText]);

  async function saveSettings() {
    setSaving(true);
    await fetch("/api/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(settings) });
    setSavedMsg("Saved!");
    setSaving(false);
    setTimeout(() => setSavedMsg(""), 2000);
  }

  async function saveSeed() {
    const parsed = parseReferenceQuestions(seed.rawText);
    if (parsed.length === 0) { setSeedMsg("No valid questions found — check the format"); return; }
    setSeedSaving(true);
    const res = await fetch("/api/questions/seed", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...seed, grade: parseInt(seed.grade), items: parsed }),
    });
    const data = await res.json();
    setSeedMsg(res.ok ? `${data.inserted} questions added as reference` : `Error: ${data.error}`);
    setSeedSaving(false);
    if (res.ok) { setSeed(EMPTY_SEED); setTimeout(() => setSeedMsg(""), 3000); }
  }

  const card = "bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5";
  const sectionLabel = "text-xs font-mono font-medium text-emerald-400 tracking-widest uppercase";
  const fieldLabel = "block text-sm font-medium text-slate-300 mb-2";

  return (
    <div className="max-w-2xl mx-auto py-10 px-4 space-y-6">
      <div>
        <p className={sectionLabel}>Configuration</p>
        <h1 className="text-3xl font-bold text-white mt-1">Settings</h1>
      </div>

      {/* Alexa Defaults */}
      <section className={card}>
        <div>
          <h2 className="font-semibold text-lg text-white">Alexa Defaults</h2>
          <p className="text-sm text-slate-500 mt-1">Used when you say &quot;ask exam wizard to print a paper&quot; without details.</p>
        </div>

        <div>
          <label className={fieldLabel}>Default grade</label>
          <div className="flex flex-wrap gap-2">
            {GRADES.map((g) => <Chip key={g} val={g} current={settings.defaultGrade} onClick={() => setSettings((s) => ({ ...s, defaultGrade: g }))} />)}
          </div>
        </div>

        <div>
          <label className={fieldLabel}>Default subject</label>
          <div className="flex flex-wrap gap-2">
            {SUBJECTS.map((s) => <Chip key={s} val={s} current={settings.defaultSubject} onClick={() => setSettings((st) => ({ ...st, defaultSubject: s }))} />)}
          </div>
        </div>

        <div>
          <label className={fieldLabel}>Default complexity</label>
          <div className="flex gap-2">
            {COMPLEXITIES.map((c) => <Chip key={c} val={c} current={settings.defaultComplexity} onClick={() => setSettings((s) => ({ ...s, defaultComplexity: c }))} />)}
          </div>
        </div>

        <div>
          <label className={fieldLabel}>Default test type</label>
          <div className="flex gap-2">
            {TEST_TYPES.map((t) => <Chip key={t} val={t} current={settings.defaultTestType} onClick={() => setSettings((s) => ({ ...s, defaultTestType: t }))} />)}
          </div>
        </div>

        <div>
          <label className={fieldLabel}>Default question count</label>
          <div className="flex flex-wrap gap-2">
            {COUNTS.map((c) => <Chip key={c} val={c} current={settings.defaultCount} onClick={() => setSettings((s) => ({ ...s, defaultCount: c }))} />)}
          </div>
        </div>

        <div>
          <label className={fieldLabel}>Default printer</label>
          {printers.length > 0 ? (
            <select
              value={settings.defaultPrinter}
              onChange={(e) => setSettings((s) => ({ ...s, defaultPrinter: e.target.value }))}
              className="w-full bg-slate-800 border border-slate-700 text-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-500"
            >
              <option value="">— system default —</option>
              {printers.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          ) : (
            <input
              type="text"
              value={settings.defaultPrinter}
              onChange={(e) => setSettings((s) => ({ ...s, defaultPrinter: e.target.value }))}
              className="w-full bg-slate-800 border border-slate-700 text-slate-200 rounded-lg px-3 py-2 text-sm placeholder-slate-600 focus:outline-none focus:border-emerald-500"
              placeholder="Printer name (leave blank for system default)"
            />
          )}
        </div>

        <div className="flex items-center gap-3 pt-1">
          <button
            onClick={saveSettings}
            disabled={saving}
            className="px-5 py-2 bg-emerald-500 hover:bg-emerald-400 disabled:bg-emerald-900 disabled:text-emerald-700 text-slate-950 rounded-lg text-sm font-semibold transition-colors"
          >
            {saving ? "Saving..." : "Save Settings"}
          </button>
          {savedMsg && <span className="text-emerald-400 text-sm font-medium">{savedMsg}</span>}
        </div>
      </section>

      {/* Reference Questions */}
      <section className={card}>
        <div>
          <h2 className="font-semibold text-lg text-white">Add Reference Questions</h2>
          <p className="text-sm text-slate-500 mt-1">
            These are used as style examples when generating new papers. They influence the AI output but are never printed.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={fieldLabel}>Grade</label>
            <div className="flex flex-wrap gap-2">{GRADES.map((g) => <Chip key={g} val={g} current={seed.grade} onClick={() => setSeed((s) => ({ ...s, grade: g }))} />)}</div>
          </div>
          <div>
            <label className={fieldLabel}>Test type</label>
            <div className="flex gap-2">{TEST_TYPES.map((t) => <Chip key={t} val={t} current={seed.testType} onClick={() => setSeed((s) => ({ ...s, testType: t }))} />)}</div>
          </div>
          <div>
            <label className={fieldLabel}>Subject</label>
            <div className="flex flex-wrap gap-2">{SUBJECTS.map((s) => <Chip key={s} val={s} current={seed.subject} onClick={() => setSeed((f) => ({ ...f, subject: s }))} />)}</div>
          </div>
          <div>
            <label className={fieldLabel}>Complexity</label>
            <div className="flex gap-2">{COMPLEXITIES.map((c) => <Chip key={c} val={c} current={seed.complexity} onClick={() => setSeed((s) => ({ ...s, complexity: c }))} />)}</div>
          </div>
        </div>

        <div>
          <label className={fieldLabel}>
            Paste questions <span className="text-slate-600 font-normal">(one blank line between each)</span>
          </label>
          <textarea
            value={seed.rawText}
            onChange={(e) => setSeed((s) => ({ ...s, rawText: e.target.value }))}
            rows={12}
            placeholder={SEED_PLACEHOLDER}
            className="w-full bg-slate-800 border border-slate-700 text-slate-200 rounded-xl px-3 py-2.5 text-sm font-mono resize-y placeholder-slate-700 focus:outline-none focus:border-emerald-500"
          />
          {seedPreview.length > 0 && (
            <p className="text-sm text-emerald-400 mt-1.5 font-medium">
              ✓ {seedPreview.length} question{seedPreview.length > 1 ? "s" : ""} parsed and ready to save
            </p>
          )}
          {seed.rawText.length > 10 && seedPreview.length === 0 && (
            <p className="text-sm text-red-400 mt-1.5">Could not parse — check the format matches the placeholder above</p>
          )}
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={saveSeed}
            disabled={seedSaving || seedPreview.length === 0}
            className="px-5 py-2 bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-600 disabled:border disabled:border-slate-700 text-slate-950 rounded-lg text-sm font-semibold transition-colors"
          >
            {seedSaving ? "Saving..." : `Save ${seedPreview.length > 0 ? seedPreview.length : ""} Reference Questions`}
          </button>
          {seedMsg && (
            <span className={`text-sm font-medium ${seedMsg.startsWith("Error") ? "text-red-400" : "text-emerald-400"}`}>
              {seedMsg}
            </span>
          )}
        </div>
      </section>
    </div>
  );
}
