// ATS Resume Matcher — keyword extraction + matching engine.
// Pure TypeScript, no React imports, so it can be unit-tested with plain node.

export interface KeywordResult {
  term: string; // display form, e.g. "Next.js", "REST APIs"
  key: string; // normalized key used for matching, e.g. "next", "rest api"
  count: number; // mentions in the job description
  matched: boolean;
}

export interface ResumeStats {
  wordCount: number;
  estimatedPages: number;
  sections: string[]; // detected among Experience / Education / Skills / Projects / Summary
  missingSections: string[];
  actionVerbCount: number;
  actionVerbsFound: string[];
  hasNumbers: boolean;
  hasEmail: boolean;
  hasLink: boolean;
}

export interface AnalysisResult {
  score: number; // 0-100, frequency-weighted % of JD keywords found
  verdict: string;
  verdictBand: "strong" | "good" | "needs-work" | "big-gaps";
  matched: KeywordResult[];
  missing: KeywordResult[];
  totalKeywords: number;
  totalWeight: number;
  matchedWeight: number;
  stats: ResumeStats;
  quickWins: string[];
}

// ---------------------------------------------------------------------------
// Word lists
// ---------------------------------------------------------------------------

const STOPWORDS = new Set([
  "a", "an", "the", "and", "or", "but", "if", "then", "else", "when", "while",
  "of", "to", "in", "on", "at", "by", "for", "with", "without", "from", "as",
  "is", "are", "was", "were", "be", "been", "being", "am",
  "have", "has", "had", "do", "does", "did", "will", "would", "shall", "should",
  "can", "could", "may", "might", "must",
  "you", "your", "yours", "we", "our", "ours", "us", "they", "their", "theirs",
  "them", "he", "she", "it", "its", "i", "me", "my", "mine",
  "this", "that", "these", "those", "there", "here",
  "what", "which", "who", "whom", "whose", "how", "why",
  "all", "any", "both", "each", "few", "more", "most", "other", "some", "such",
  "no", "nor", "not", "only", "own", "same", "so", "than", "too", "very", "just",
  "also", "about", "above", "after", "again", "against", "below", "between",
  "into", "through", "during", "before", "over", "under", "up", "down", "out",
  "off", "once", "per", "via", "etc", "eg", "ie", "etc.",
  "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "first", "second", "third", "new", "latest",
]);

// Generic words that carry no skill signal on their own (unigram filter).
const GENERIC = new Set([
  "experience", "experienced", "year", "years", "month", "months",
  "work", "works", "worked", "working", "job", "role", "roles", "company",
  "companies", "candidate", "candidates", "position", "positions",
  "required", "requirement", "requirements", "responsibility", "responsibilities",
  "qualification", "qualifications", "skill", "skills", "ability", "abilities",
  "strong", "excellent", "good", "great", "proven", "track", "record",
  "looking", "join", "joining", "team", "teams", "member", "members",
  "opportunity", "opportunities", "environment", "culture", "fast", "paced",
  "dynamic", "world", "class", "cutting", "edge",
  "build", "building", "built", "create", "creating", "created",
  "develop", "developing", "developed", "write", "writing", "written",
  "know", "knows", "known", "learn", "learning", "love", "loves",
  "apply", "applying", "grow", "growing", "help", "helping",
  "use", "using", "used", "make", "making", "take", "taking",
  "get", "getting", "collaborate", "collaborating", "collaboration",
  "ship", "shipping", "deliver", "delivering", "delivery",
  "support", "supporting", "maintain", "maintaining",
  "ensure", "ensuring", "drive", "driving", "lead", "leading",
  "manage", "managing", "management", "design", "designing",
  "designer", "designers", "implement", "implementing", "implementation",
  "test", "testing", "tested", "understand", "understanding",
  "solve", "solving", "solution", "solutions", "problem", "problems",
  "passion", "passionate", "dedicated", "motivated", "detail", "oriented",
  "plus", "bonus", "points", "essential", "modern", "clean", "responsive",
  "interface", "interfaces", "backend", "frontend", "full", "stack",
  "performance", "accessibility", "practice", "practices", "best",
  "sprint", "sprints", "review", "reviews", "workflow", "workflows",
  "pipeline", "pipelines", "unit", "database", "databases", "control",
  "version", "feature", "features", "application", "applications",
  "product", "products", "developer", "developers", "development",
  "engineer", "engineers", "engineering", "senior", "junior",
  "communication", "communications", "communicate", "interpersonal",
  "organizational", "time", "code", "technologies", "technology",
  "including", "include", "includes", "well", "able", "within", "across",
  "along", "side", "part", "around", "every", "day", "daily", "end",
  "need", "needs", "needed", "familiarity", "knowledge", "like", "now",
  "points", "remote", "web", "etc", "want", "wants", "wanted", "looking",
  "point",
]);


// Structural/generic words that disqualify a multi-word phrase.
const HARD_GENERIC = new Set([
  "experience", "skill", "skills", "year", "years", "team", "work", "job",
  "role", "company", "candidate", "position", "required", "requirement",
  "requirements", "responsibility", "responsibilities", "qualification",
  "qualifications", "ability", "strong", "excellent", "good", "great",
  "proven", "track", "record", "looking", "join", "plus", "bonus", "essential",
  "sprint", "pipeline", "test", "unit", "review", "designer", "developer",
  "development", "engineer", "engineering", "senior", "junior", "feature",
  "application", "product", "interface", "database", "version", "control",
  "practice", "performance", "accessibility", "backend", "frontend", "full",
  "stack", "modern", "clean", "responsive", "problem", "solution", "passion",
  "communication", "environment", "culture", "opportunity", "detail", "time",
  "management", "build", "create", "develop", "write", "know", "use", "make",
  "take", "get", "collaborate", "ship", "deliver", "support", "maintain",
  "ensure", "drive", "lead", "manage", "design", "implement", "understand",
  "solve", "help", "apply", "grow", "love", "learn", "working", "building",
  "creating", "developing", "writing", "using", "making", "taking", "getting",
  "collaborating", "shipping", "delivering", "supporting", "maintaining",
  "ensuring", "driving", "leading", "managing", "designing", "implementing",
  "understanding", "solving", "helping", "applying", "growing", "testing",
  "tested", "need", "needs", "needed", "familiarity", "knowledge", "like",
  "now", "points", "remote", "web", "daily", "day", "every", "code",
  "workflow", "point",
]);

// Known tech terms — short ones (c, r, go, sql...) only survive because of this set.
const KNOWN_TECH = new Set([
  "react", "next", "node", "typescript", "javascript", "python", "java", "go",
  "rust", "c", "cpp", "c++", "c#", "csharp", "r", "sql", "nosql", "mongodb",
  "mongo", "postgres", "postgresql", "mysql", "sqlite", "supabase", "firebase",
  "aws", "azure", "gcp", "docker", "kubernetes", "k8s", "git", "github",
  "gitlab", "bitbucket", "tailwind", "css", "html", "api", "apis", "rest",
  "restful", "graphql", "jest", "cypress", "playwright", "vitest", "mocha",
  "vite", "webpack", "babel", "redux", "zustand", "prisma", "express",
  "fastapi", "django", "flask", "laravel", "php", "ruby", "rails", "ci/cd",
  "cicd", "agile", "scrum", "kanban", "figma", "linux", "bash", "shell",
  "npm", "yarn", "pnpm", "vercel", "netlify", "heroku", "redis", "kafka",
  "terraform", "ansible", "jenkins", "selenium", "pandas", "numpy",
  "tensorflow", "pytorch", "openai", "langchain", "stripe", "oauth", "jwt",
  "websocket", "grpc", "microservices", "serverless", "lambda", "ec2", "s3",
  "dynamodb", "elasticsearch", "nginx", "apache", "wordpress", "shopify",
  "nextjs", "nodejs", "reactjs", "vue", "vuejs", "angular", "svelte", "nuxt",
  "astro", "sass", "scss", "less", "bootstrap", "jquery", "mui", "chakra",
  "d3", "three", "ml", "ai", "ui", "ux", "seo", "tdd", "bdd", "oop", "orm",
  "crud", "json", "xml", "yaml", "http", "https", "tcp", "dns", "ssl", "tls",
  "cms", "crm", "erp", "saas", "sdk", "cli", "ide", "vscode", "postman",
  "swagger", "openapi", "sso", "mfa", "ci", "cd", "devops", "sre", "qa",
  "etl", "spark", "airflow", "snowflake", "bigquery", "tableau", "excel",
  "dotnet", ".net", "aspnet", "spring", "springboot", "kotlin", "swift",
  "flutter", "dart", "electron", "capacitor", "nx", "turborepo", "storybook",
  "eslint", "prettier", "rollup", "esbuild", "deno", "bun", "trpc", "auth",
]);

const ACTION_VERBS = [
  "built", "led", "improved", "delivered", "designed", "implemented",
  "created", "developed", "launched", "optimized", "reduced", "increased",
  "managed", "mentored", "automated", "shipped", "architected", "refactored",
  "collaborated", "drove", "owned", "scaled", "migrated", "integrated",
  "tested", "deployed", "maintained", "streamlined", "boosted", "grew",
  "achieved", "established", "introduced", "fixed", "debugged", "wrote",
  "spearheaded", "revamped", "cut", "saved", "grew", "doubled", "tripled",
];

const SECTION_NAMES = ["Experience", "Education", "Skills", "Projects", "Summary"];

// ---------------------------------------------------------------------------
// Normalization
// ---------------------------------------------------------------------------

export function normalizeToken(raw: string): string {
  let t = raw.toLowerCase().trim();
  if (t === ".net") return "dotnet";
  if (t.endsWith(".js")) t = t.slice(0, -3);
  if (t === "reactjs") return "react";
  if (t === "nodejs") return "node";
  if (t === "nextjs") return "next";
  if (t === "vuejs") return "vue";
  if (t === "ci-cd") return "ci/cd";
  // plurals: libraries -> library, apis -> api, frameworks -> framework
  if (t.length > 4 && t.endsWith("ies")) t = t.slice(0, -3) + "y";
  else if (t.length > 3 && t.endsWith("s") && !t.endsWith("ss") && !t.endsWith("us")) {
    t = t.slice(0, -1);
  }
  return t;
}

/** Split text into raw tokens, keeping dots in node.js, # in c#, + in c++, / in ci/cd. */
function tokenize(text: string): string[] {
  let t = text.toLowerCase();
  t = t.replace(/\.net\b/g, " dotnet ");
  t = t.replace(/ci-cd/g, " ci/cd ");
  t = t.replace(/-/g, " "); // full-stack -> full stack
  const matches = t.match(/[a-z0-9][a-z0-9.+#\/]*/g);
  return (matches || []).map((tok) => tok.replace(/\.+$/, ""));
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// ---------------------------------------------------------------------------
// Keyword extraction
// ---------------------------------------------------------------------------

interface RawKeyword {
  key: string;
  display: string;
  count: number;
}

/** Split text into punctuation-bounded segments and tokenize each one.
 *  Dotted tech terms (node.js, .net) are protected so the dot inside them
 *  is not treated as a segment boundary. */
function tokenizeSegments(text: string): string[][] {
  const guarded = text
    .replace(/\b(node|react|vue|next|nuxt|three)\.js\b/gi, "$1@@js")
    .replace(/\.net\b/gi, "@@dotnet");
  const segments = guarded.split(/[.,;:!?()\n\r\t—–]+/);
  return segments
    .map((seg) => tokenize(seg.replace(/@@js/g, ".js").replace(/@@dotnet/g, ".net")))
    .filter((t) => t.length > 0);
}

function extractKeywords(jd: string): RawKeyword[] {
  const segments = tokenizeSegments(jd);
  const map = new Map<string, RawKeyword>();

  const add = (key: string, display: string) => {
    const existing = map.get(key);
    if (existing) existing.count += 1;
    else map.set(key, { key, display, count: 1 });
  };

  for (const rawTokens of segments) {
    const normTokens = rawTokens.map(normalizeToken);

    // Unigrams
    for (let i = 0; i < rawTokens.length; i++) {
      const key = normTokens[i];
      if (!key || STOPWORDS.has(key) || GENERIC.has(key)) continue;
      if (key.length < 3 && !KNOWN_TECH.has(key)) continue;
      if (/^\d+$/.test(key)) continue; // bare numbers are not keywords
      add(key, rawTokens[i]);
    }

    // Bigrams + trigrams (within one segment only): no stopwords,
    // no hard-generic word, at least one known-tech token
    // (or a long distinctive word).
    for (let n = 2; n <= 3; n++) {
      for (let i = 0; i + n <= rawTokens.length; i++) {
        const keys = normTokens.slice(i, i + n);
        const raws = rawTokens.slice(i, i + n);
        if (keys.some((k) => !k || STOPWORDS.has(k) || HARD_GENERIC.has(k))) continue;
        const hasTech = keys.some((k) => KNOWN_TECH.has(k) || k.length >= 7);
        if (!hasTech) continue;
        add(keys.join(" "), raws.join(" "));
      }
    }
  }

  const all = [...map.values()];
  all.sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
  return all.slice(0, 40);
}

// ---------------------------------------------------------------------------
// Resume analysis
// ---------------------------------------------------------------------------

function analyzeResumeStats(resume: string): ResumeStats {
  const words = resume.trim().split(/\s+/).filter(Boolean);
  const wordCount = resume.trim() ? words.length : 0;

  const lower = resume.toLowerCase();
  const sections = SECTION_NAMES.filter((s) => {
    const re = new RegExp(`(^|\\n)\\s*${s.toLowerCase()}\\b`, "i");
    return re.test(lower) || lower.includes(s.toLowerCase());
  });
  const missingSections = SECTION_NAMES.filter((s) => !sections.includes(s));

  const resumeNorm = tokenize(resume).map(normalizeToken);
  const foundVerbs: string[] = [];
  let actionVerbCount = 0;
  for (const verb of ACTION_VERBS) {
    const n = resumeNorm.filter((t) => t === verb).length;
    if (n > 0) {
      foundVerbs.push(verb);
      actionVerbCount += n;
    }
  }

  const hasNumbers = /(\d+\s*%|\$\s?\d|\d+\s*(users|customers|clients|\+|k\b))/.test(resume) || /\d/.test(resume);
  const hasEmail = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(resume);
  const hasLink = /(https?:\/\/|www\.|github\.com|linkedin\.com)/i.test(resume);

  return {
    wordCount,
    estimatedPages: Math.round((wordCount / 450) * 10) / 10,
    sections,
    missingSections,
    actionVerbCount,
    actionVerbsFound: foundVerbs,
    hasNumbers,
    hasEmail,
    hasLink,
  };
}

function verdictFor(score: number): { verdict: string; band: AnalysisResult["verdictBand"] } {
  if (score >= 80) return { verdict: "Strong match — your resume speaks the job's language", band: "strong" };
  if (score >= 60) return { verdict: "Good match — a few gaps to close", band: "good" };
  if (score >= 40) return { verdict: "Needs work — several key terms missing", band: "needs-work" };
  return { verdict: "Big gaps — tailor your resume first", band: "big-gaps" };
}

function buildQuickWins(
  missing: KeywordResult[],
  stats: ResumeStats,
  score: number,
): string[] {
  const wins: string[] = [];
  const topMissing = missing.slice(0, 5).map((m) => m.term);
  if (missing.length > 0) {
    wins.push(
      `Add these ${missing.length} missing keyword${missing.length > 1 ? "s" : ""} to your Skills or Experience section: ${topMissing.join(", ")}${missing.length > 5 ? ` (+${missing.length - 5} more)` : ""}.`,
    );
  }
  if (!stats.sections.includes("Skills")) {
    wins.push("Add a dedicated Skills section so the ATS can find your tools and technologies in one place.");
  }
  if (stats.wordCount > 0 && stats.wordCount < 150) {
    wins.push("Your resume looks very short — add quantified achievements (numbers, %, users) to show impact.");
  }
  if (!stats.hasNumbers) {
    wins.push("Add numbers (%, $, users, load time) to prove impact — recruiters and ATS both reward measurable results.");
  }
  if (stats.actionVerbCount < 3) {
    wins.push("Start bullet points with strong action verbs — built, led, improved, delivered, shipped.");
  }
  if (!stats.sections.includes("Projects") && score < 80) {
    wins.push("Add a Projects section with 1–2 real projects using the job's stack — it is the fastest way to add missing keywords honestly.");
  }
  if (stats.wordCount > 900) {
    wins.push("Your resume is long — trim it toward one page (about 450 words) so the strongest keywords stand out.");
  }
  if (!stats.hasEmail) {
    wins.push("Add your email address at the top so recruiters can reach you.");
  }
  if (wins.length === 0) {
    wins.push("Your resume already covers the job's language — proofread once and send it.");
  }
  return wins;
}

// ---------------------------------------------------------------------------
// Main entry
// ---------------------------------------------------------------------------

export function analyze(jd: string, resume: string): AnalysisResult | null {
  if (!jd.trim() || !resume.trim()) return null;

  const keywords = extractKeywords(jd);
  if (keywords.length === 0) return null;

  const resumeTokens = tokenize(resume).map(normalizeToken);
  const resumeTokenSet = new Set(resumeTokens);
  const resumeNormText = " " + resumeTokens.join(" ") + " ";

  let totalWeight = 0;
  let matchedWeight = 0;
  const matched: KeywordResult[] = [];
  const missing: KeywordResult[] = [];

  for (const kw of keywords) {
    totalWeight += kw.count;
    let found: boolean;
    if (kw.key.includes(" ")) {
      found = resumeNormText.includes(" " + kw.key + " ");
    } else {
      found = resumeTokenSet.has(kw.key);
    }
    const result: KeywordResult = { term: kw.display, key: kw.key, count: kw.count, matched: found };
    if (found) {
      matched.push(result);
      matchedWeight += kw.count;
    } else {
      missing.push(result);
    }
  }

  missing.sort((a, b) => b.count - a.count || a.term.localeCompare(b.term));
  matched.sort((a, b) => b.count - a.count || a.term.localeCompare(b.term));

  const score = totalWeight === 0 ? 0 : Math.round((matchedWeight / totalWeight) * 100);
  const { verdict, band } = verdictFor(score);
  const stats = analyzeResumeStats(resume);
  const quickWins = buildQuickWins(missing, stats, score);

  return {
    score,
    verdict,
    verdictBand: band,
    matched,
    missing,
    totalKeywords: keywords.length,
    totalWeight,
    matchedWeight,
    stats,
    quickWins,
  };
}

/** Plain-text report for copy / download. */
export function buildReportText(jd: string, resume: string, result: AnalysisResult): string {
  const lines: string[] = [];
  lines.push("ATS RESUME MATCHER — REPORT");
  lines.push("===========================");
  lines.push(`Score: ${result.score}/100`);
  lines.push(`Verdict: ${result.verdict}`);
  lines.push(
    `Keywords: ${result.matched.length} matched / ${result.totalKeywords} total (${result.matchedWeight}/${result.totalWeight} weighted mentions)`,
  );
  lines.push("");
  lines.push(`Matched keywords (${result.matched.length}):`);
  lines.push(result.matched.map((m) => `  - ${m.term} (x${m.count})`).join("\n") || "  (none)");
  lines.push("");
  lines.push(`Missing keywords (${result.missing.length}):`);
  lines.push(result.missing.map((m) => `  - ${m.term} (appears x${m.count} in the job post)`).join("\n") || "  (none)");
  lines.push("");
  lines.push("Resume stats:");
  lines.push(`  - Words: ${result.stats.wordCount} (about ${result.stats.estimatedPages} page${result.stats.estimatedPages === 1 ? "" : "s"})`);
  lines.push(`  - Sections found: ${result.stats.sections.join(", ") || "none"}`);
  lines.push(`  - Action verbs: ${result.stats.actionVerbCount}`);
  lines.push(`  - Numbers/impact metrics: ${result.stats.hasNumbers ? "yes" : "no"}`);
  lines.push("");
  lines.push("Quick wins:");
  result.quickWins.forEach((w, i) => lines.push(`  ${i + 1}. ${w}`));
  lines.push("");
  lines.push("Generated with ATS Resume Matcher — 100% client-side, your text never leaves your browser.");
  return lines.join("\n");
}
