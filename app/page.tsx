"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  analyze,
  buildReportText,
  type AnalysisResult,
} from "../lib/analyze";
import { SAMPLE_JD, SAMPLE_RESUME } from "../lib/sample";

interface HistoryEntry {
  id: string;
  role: string;
  score: number;
  verdict: string;
  date: string;
  jd: string;
  resume: string;
}

const HISTORY_KEY = "ats-resume-matcher-history-v1";
const MAX_HISTORY = 8;

function roleFromJd(jd: string): string {
  const first = jd.split("\n").map((l) => l.trim()).find((l) => l.length > 0) || "Job post";
  return first.length > 40 ? first.slice(0, 40) + "…" : first;
}

function ScoreRing({ score, band }: { score: number; band: AnalysisResult["verdictBand"] }) {
  const r = 54;
  const c = 2 * Math.PI * r;
  const color =
    band === "strong"
      ? "#059669"
      : band === "good"
        ? "#0d9488"
        : band === "needs-work"
          ? "#d97706"
          : "#dc2626";
  return (
    <div className="relative h-32 w-32 shrink-0">
      <svg viewBox="0 0 128 128" className="h-32 w-32 -rotate-90">
        <circle cx="64" cy="64" r={r} fill="none" stroke="#e2e8f0" strokeWidth="11" />
        <circle
          cx="64"
          cy="64"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="11"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (c * score) / 100}
          className="transition-all duration-700"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-extrabold text-slate-900">{score}</span>
        <span className="text-xs font-medium text-slate-500">/ 100</span>
      </div>
    </div>
  );
}

export default function Home() {
  const [jd, setJd] = useState("");
  const [resume, setResume] = useState("");
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedRef = useRef<string>("");

  // Load history once on mount.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      if (raw) setHistory(JSON.parse(raw) as HistoryEntry[]);
    } catch {
      // storage unavailable — history just stays empty
    }
  }, []);

  const runAnalysis = useCallback((jdText: string, resumeText: string) => {
    setResult(analyze(jdText, resumeText));
  }, []);

  // Debounced live analysis while typing.
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!jd.trim() || !resume.trim()) {
      setResult(null);
      return;
    }
    debounceRef.current = setTimeout(() => runAnalysis(jd, resume), 400);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [jd, resume, runAnalysis]);

  // Save a history entry whenever a fresh analysis completes.
  useEffect(() => {
    if (!result || !jd.trim() || !resume.trim()) return;
    const key = `${result.score}|${jd.length}|${resume.length}`;
    if (lastSavedRef.current === key) return;
    lastSavedRef.current = key;
    const entry: HistoryEntry = {
      id: `${Date.now()}`,
      role: roleFromJd(jd),
      score: result.score,
      verdict: result.verdict,
      date: new Date().toLocaleString(),
      jd,
      resume,
    };
    setHistory((prev) => {
      const next = [entry, ...prev].slice(0, MAX_HISTORY);
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, [result, jd, resume]);

  const loadSample = () => {
    setJd(SAMPLE_JD);
    setResume(SAMPLE_RESUME);
  };

  const clearAll = () => {
    setJd("");
    setResume("");
    setResult(null);
    lastSavedRef.current = "";
  };

  const loadHistoryEntry = (entry: HistoryEntry) => {
    setJd(entry.jd);
    setResume(entry.resume);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const copyReport = async () => {
    if (!result) return;
    const text = buildReportText(jd, resume, result);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadReport = () => {
    if (!result) return;
    const text = buildReportText(jd, resume, result);
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ats-resume-report-${result.score}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const verdictColor =
    result?.verdictBand === "strong"
      ? "text-emerald-700 bg-emerald-50 border-emerald-200"
      : result?.verdictBand === "good"
        ? "text-teal-700 bg-teal-50 border-teal-200"
        : result?.verdictBand === "needs-work"
          ? "text-amber-700 bg-amber-50 border-amber-200"
          : "text-red-700 bg-red-50 border-red-200";

  const stats = useMemo(() => result?.stats ?? null, [result]);

  return (
    <main className="min-h-screen">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                ATS Resume Matcher
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Paste a job description and your resume — see instantly how well
                they match, and which keywords you are missing.
              </p>
            </div>
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              Free · No sign-up · 100% private — your text never leaves your browser
            </span>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {/* Input section */}
        <section className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="mb-2 flex items-center justify-between">
              <label htmlFor="jd" className="text-sm font-semibold text-slate-800">
                Job Description
              </label>
              <span className="text-xs text-slate-400">
                {jd.trim() ? jd.trim().split(/\s+/).length + " words" : "paste the full job post"}
              </span>
            </div>
            <textarea
              id="jd"
              value={jd}
              onChange={(e) => setJd(e.target.value)}
              placeholder="Paste the job description here…"
              rows={12}
              className="w-full resize-y rounded-lg border border-slate-300 bg-slate-50 p-3 text-sm leading-relaxed text-slate-800 outline-none focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-100"
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="mb-2 flex items-center justify-between">
              <label htmlFor="resume" className="text-sm font-semibold text-slate-800">
                Your Resume
              </label>
              <span className="text-xs text-slate-400">
                {resume.trim() ? resume.trim().split(/\s+/).length + " words" : "paste your resume text"}
              </span>
            </div>
            <textarea
              id="resume"
              value={resume}
              onChange={(e) => setResume(e.target.value)}
              placeholder="Paste your resume text here…"
              rows={12}
              className="w-full resize-y rounded-lg border border-slate-300 bg-slate-50 p-3 text-sm leading-relaxed text-slate-800 outline-none focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-100"
            />
          </div>
        </section>

        {/* Actions */}
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            onClick={() => runAnalysis(jd, resume)}
            className="rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
          >
            Analyze match
          </button>
          <button
            onClick={loadSample}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            Load sample job + resume
          </button>
          <button
            onClick={clearAll}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            Clear all
          </button>
          {result && (
            <>
              <button
                onClick={copyReport}
                className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-100"
              >
                {copied ? "Copied!" : "Copy report"}
              </button>
              <button
                onClick={downloadReport}
                className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-100"
              >
                Download report (.txt)
              </button>
            </>
          )}
        </div>

        {!result && (
          <div className="mt-8 rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <p className="text-sm font-medium text-slate-700">
              Paste a job description and your resume above to see your match score.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Or try the demo — click “Load sample job + resume” and watch the report appear instantly.
              Nothing is uploaded: all analysis runs in your browser.
            </p>
          </div>
        )}

        {result && stats && (
          <>
            {/* Score + verdict */}
            <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex flex-col items-center gap-5 sm:flex-row sm:gap-8">
                <ScoreRing score={result.score} band={result.verdictBand} />
                <div className="text-center sm:text-left">
                  <span className={`inline-block rounded-full border px-3 py-1 text-sm font-semibold ${verdictColor}`}>
                    {result.verdict}
                  </span>
                  <p className="mt-3 text-sm leading-relaxed text-slate-600">
                    Your resume matches{" "}
                    <strong className="text-slate-900">
                      {result.matched.length} of {result.totalKeywords} keywords
                    </strong>{" "}
                    from the job post ({result.matchedWeight} of {result.totalWeight}{" "}
                    weighted mentions).{" "}
                    {result.missing.length > 0 ? (
                      <>
                        You are missing{" "}
                        <strong className="text-red-600">
                          {result.missing.length} keyword{result.missing.length > 1 ? "s" : ""}
                        </strong>{" "}
                        the employer asked for — add the important ones honestly and your
                        score will climb.
                      </>
                    ) : (
                      "Every keyword in the job post appears in your resume."
                    )}
                  </p>
                </div>
              </div>

              {/* Stats row */}
              <div className="mt-6 grid grid-cols-2 gap-3 border-t border-slate-100 pt-5 sm:grid-cols-4">
                <div className="rounded-lg bg-slate-50 p-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Words</p>
                  <p className="mt-1 text-lg font-bold text-slate-900">{stats.wordCount}</p>
                  <p className="text-xs text-slate-500">about {stats.estimatedPages} page{stats.estimatedPages === 1 ? "" : "s"}</p>
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Sections found</p>
                  <p className="mt-1 text-lg font-bold text-slate-900">
                    {stats.sections.length} / {5}
                  </p>
                  <p className="text-xs text-slate-500">
                    {stats.sections.length > 0 ? stats.sections.join(", ") : "none detected"}
                  </p>
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Action verbs</p>
                  <p className="mt-1 text-lg font-bold text-slate-900">{stats.actionVerbCount}</p>
                  <p className="text-xs text-slate-500">
                    {stats.actionVerbsFound.length > 0 ? stats.actionVerbsFound.slice(0, 4).join(", ") : "none found"}
                    {stats.actionVerbsFound.length > 4 ? "…" : ""}
                  </p>
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Impact numbers</p>
                  <p className="mt-1 text-lg font-bold text-slate-900">{stats.hasNumbers ? "Yes" : "No"}</p>
                  <p className="text-xs text-slate-500">
                    {stats.hasNumbers ? "%, $ or counts found" : "add %, $ or user counts"}
                  </p>
                </div>
              </div>
            </section>

            {/* Keywords */}
            <section className="mt-6 grid gap-4 lg:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-base font-bold text-slate-900">
                  Matched keywords{" "}
                  <span className="text-sm font-semibold text-emerald-600">({result.matched.length})</span>
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  These terms from the job post already appear in your resume.
                </p>
                {result.matched.length === 0 ? (
                  <p className="mt-4 text-sm text-slate-500">No keywords matched yet.</p>
                ) : (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {result.matched.map((m) => (
                      <span
                        key={m.key}
                        title={`Appears ${m.count}× in the job post`}
                        className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800"
                      >
                        {m.term} <span className="text-emerald-500">×{m.count}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-base font-bold text-slate-900">
                  Missing keywords{" "}
                  <span className="text-sm font-semibold text-red-600">({result.missing.length})</span>
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Sorted by how often the job post mentions them — add the top ones first.
                </p>
                {result.missing.length === 0 ? (
                  <p className="mt-4 text-sm text-emerald-700">
                    Nothing missing — your resume covers every keyword in this job post.
                  </p>
                ) : (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {result.missing.map((m) => (
                      <span
                        key={m.key}
                        title={`Appears ${m.count}× in the job post`}
                        className="rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-medium text-red-800"
                      >
                        {m.term}{" "}
                        <span className="font-normal text-red-500">
                          appears {m.count}× in the job post
                        </span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* Quick wins */}
            <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-bold text-slate-900">Quick wins</h2>
              <p className="mt-1 text-xs text-slate-500">
                Small, honest changes that raise your score the fastest.
              </p>
              <ul className="mt-3 space-y-2">
                {result.quickWins.map((tip, i) => (
                  <li key={i} className="flex gap-2 text-sm leading-relaxed text-slate-700">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-700">
                      {i + 1}
                    </span>
                    {tip}
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}

        {/* History */}
        {history.length > 0 && (
          <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">Recent checks</h2>
            <p className="mt-1 text-xs text-slate-500">
              Your last {Math.min(history.length, MAX_HISTORY)} checks, saved only in this browser. Click one to load it back.
            </p>
            <ul className="mt-3 divide-y divide-slate-100">
              {history.map((h) => (
                <li key={h.id}>
                  <button
                    onClick={() => loadHistoryEntry(h)}
                    className="flex w-full flex-wrap items-center justify-between gap-2 py-2 text-left transition hover:bg-slate-50"
                  >
                    <span className="text-sm font-medium text-slate-800">{h.role}</span>
                    <span className="flex items-center gap-3 text-xs text-slate-500">
                      <span>
                        Score <strong className="text-slate-900">{h.score}</strong>
                      </span>
                      <span>{h.date}</span>
                      <span className="font-semibold text-emerald-600">Load</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* How it works */}
        <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">How the score works</h2>
          <div className="mt-2 space-y-2 text-sm leading-relaxed text-slate-600">
            <p>
              The tool reads the job description, pulls out its important keywords
              (skills, tools and technologies — up to the top 40 by frequency) and
              checks which ones appear in your resume. The score is the
              frequency-weighted share of those keywords found, so a term the
              employer repeats five times counts more than one mentioned once.
            </p>
            <p>
              Matching is forgiving on purpose: “React.js” matches “React”,
              “REST APIs” matches “REST API”, and plurals match their singular form.
              A high score means your resume speaks the job’s language — it does
              not guarantee an interview.
            </p>
          </div>
        </section>

        {/* Footer */}
        <footer className="mt-8 border-t border-slate-200 pt-4 pb-2 text-center">
          <p className="text-xs leading-relaxed text-slate-500">
            ATS keyword matching is one signal among many — recruiters also weigh
            real experience, projects and how clearly your resume tells your story.
            Use this tool to tailor honestly: only add keywords for skills you
            actually have. Your text is processed entirely in your browser and is
            never uploaded anywhere.
          </p>
          <p className="mt-2 text-xs text-slate-400">
            ATS Resume Matcher · Built with Next.js, TypeScript &amp; Tailwind CSS
          </p>
        </footer>
      </div>
    </main>
  );
}
