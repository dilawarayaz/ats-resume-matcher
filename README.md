# ATS Resume Matcher

Paste a job description and your resume to get an instant ATS-style match report — 100% client-side, nothing uploaded.

## Live demo

https://ats-resume-matcher-dilawars-projects-825d5766.vercel.app/

## What it does

- **Match score (0–100)** — frequency-weighted share of the job post's keywords found in your resume, shown as a circular progress ring with a verdict band:
  - 80+ Strong match — your resume speaks the job's language
  - 60–79 Good match — a few gaps to close
  - 40–59 Needs work — several key terms missing
  - Below 40 Big gaps — tailor your resume first
- **Matched vs. missing keywords** — green chips for terms already in your resume, red chips for the ones you're missing, sorted by how often the job post mentions each one.
- **Resume stats** — word count, estimated pages (~450 words/page), sections detected (Experience / Education / Skills / Projects / Summary), and action-verb count.
- **Quick wins** — concrete, generated tips: which missing skills to add, whether a Skills section is missing, whether your resume is too short or lacks numbers.
- **Copy / download report** — plain-text summary with score, verdict, matched and missing keywords.
- **History** — your last 8 checks are saved in localStorage; click one to load that job + resume back.
- **Live analysis** — the report updates as you type (debounced ~400ms) once both fields are filled.
- **Sample data** — one click loads a realistic Junior Full Stack Developer job post and a matching resume (score ~76, missing Jest, CI/CD, Supabase, Agile).

## How the score works

1. The job description is tokenized (dots kept in `node.js`, `#` in `C#`, `+` in `C++`, `/` in `CI/CD`), and unigrams, bigrams and trigrams are extracted — never across commas or sentence boundaries.
2. Stopwords and generic words (experience, team, strong, build, …) are filtered out, leaving real skills, tools and technologies — capped at the top 40 by frequency.
3. Each keyword is matched against the resume case-insensitively with word-boundary matching and light normalization: `react.js` matches `react`, `reactjs` matches `react`, plurals match singulars (`APIs` → `API`), `node` matches `node.js`.
4. Score = frequency-weighted % of keywords found, so a term repeated five times in the job post counts more than one mentioned once.

## Tech stack

- Next.js 14 (App Router) + TypeScript
- Tailwind CSS
- Zero backend — all analysis runs in the browser (`lib/analyze.ts` is pure TypeScript with no React imports, so it can be unit-tested with plain Node)

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Build

```bash
npm run build
npm start
```
