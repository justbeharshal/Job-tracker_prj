"use strict";

// pdf-parse v1 — required at top level so the module-load side-effect
// (reading its own test file) happens once at startup, not per request.
const pdfParse = require("pdf-parse");

// ── Curated skill / role dictionary ──────────────────────────────────────────
// Order matters: more specific entries first so they win the boundary check.
const DICTIONARY = [
  // Role titles (kept first so they receive higher priority weight)
  "Frontend Developer",
  "Backend Developer",
  "Full Stack Developer",
  "Full Stack Engineer",
  "Software Engineer",
  "Data Analyst",
  "Data Scientist",
  "DevOps Engineer",
  "Site Reliability Engineer",
  "Machine Learning Engineer",
  "UI/UX Designer",
  "Product Designer",
  "Product Manager",
  "QA Engineer",
  "Mobile Developer",
  "iOS Developer",
  "Android Developer",
  "Cloud Architect",
  "Solutions Architect",
  "Security Engineer",
  // Frameworks & libraries
  "React",
  "Next.js",
  "Vue",
  "Angular",
  "Svelte",
  "Tailwind",
  "Bootstrap",
  "React Native",
  "Flutter",
  "Electron",
  "Redux",
  // Languages
  "TypeScript",
  "JavaScript",
  "Python",
  "Java",
  "Go",
  "Rust",
  "Ruby",
  "PHP",
  "Swift",
  "Kotlin",
  "Scala",
  "Elixir",
  "C++",
  "C#",
  // Backend frameworks
  "Node.js",
  "Express",
  "Django",
  "FastAPI",
  "Flask",
  "Spring Boot",
  "Rails",
  "Laravel",
  "NestJS",
  // Databases
  "SQL",
  "MySQL",
  "PostgreSQL",
  "MongoDB",
  "Redis",
  "SQLite",
  "DynamoDB",
  "Cassandra",
  "Elasticsearch",
  "Prisma",
  // Cloud & infra
  "AWS",
  "GCP",
  "Azure",
  "Docker",
  "Kubernetes",
  "Terraform",
  "Ansible",
  "Nginx",
  "CI/CD",
  "GitHub Actions",
  "Jenkins",
  // APIs & tools
  "GraphQL",
  "REST API",
  "gRPC",
  "Webpack",
  "Vite",
  "Git",
  "Linux",
  "Figma",
  "Jira",
  // Data / ML
  "Machine Learning",
  "Deep Learning",
  "TensorFlow",
  "PyTorch",
  "Pandas",
  "NumPy",
  "Scikit-learn",
  "Apache Spark",
  "Tableau",
  "Power BI",
];

// Role titles are the first N entries — used for priority weighting.
const ROLE_TITLE_COUNT = 20;

/**
 * Build a regex for a dictionary entry that handles special characters
 * such as C++, Node.js, Next.js, UI/UX, CI/CD, REST API.
 * Uses \b where the boundary is alphanumeric and falls back to
 * look-ahead/behind for special terminal characters.
 */
function buildPattern(term) {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // Replace escaped spaces with \s+
  const inner = escaped.replace(/\\ /g, "\\s+");

  // Determine if first / last char is word-char
  const startsWord = /^\w/.test(term);
  const endsWord = /\w$/.test(term);

  const before = startsWord ? "(?<![\\w])" : "(?<![\\w./+-])";
  const after = endsWord ? "(?![\\w])" : "(?![\\w./+-])";

  return new RegExp(`${before}${inner}${after}`, "gi");
}

const PATTERNS = DICTIONARY.map((term, idx) => ({
  term,
  pattern: buildPattern(term),
  isRole: idx < ROLE_TITLE_COUNT,
}));

/**
 * Extract text from a multer in-memory file buffer.
 *
 * @param {{ buffer: Buffer, mimetype: string, originalname: string }} file
 * @returns {Promise<string>}
 */
async function extractTextFromFile(file) {
  const { buffer, mimetype, originalname } = file;

  if (!buffer || buffer.length === 0) {
    const err = new Error("Uploaded file is empty");
    err.statusCode = 400;
    throw err;
  }

  if (
    mimetype === "application/pdf" ||
    originalname.toLowerCase().endsWith(".pdf")
  ) {
    try {
      const data = await pdfParse(buffer);
      const text = (data.text || "").trim();
      if (!text) {
        const err = new Error(
          "PDF appears to contain no extractable text. Try a text-based PDF or paste your CV as plain text.",
        );
        err.statusCode = 400;
        throw err;
      }
      return text;
    } catch (err) {
      if (err.statusCode) throw err;
      const wrapped = new Error(
        "Could not parse PDF. The file may be corrupted or image-only.",
      );
      wrapped.statusCode = 400;
      throw wrapped;
    }
  }

  if (
    mimetype === "text/plain" ||
    originalname.toLowerCase().endsWith(".txt")
  ) {
    const text = buffer.toString("utf8").trim();
    if (!text) {
      const err = new Error("Uploaded text file is empty");
      err.statusCode = 400;
      throw err;
    }
    return text;
  }

  const err = new Error(
    "Unsupported file type. Please upload a PDF or plain-text (.txt) file.",
  );
  err.statusCode = 400;
  throw err;
}

/**
 * Extract up to 12 ranked keywords from raw CV text using the curated dictionary.
 *
 * @param {string} rawText
 * @returns {string[]} Ordered array of up to 12 keyword strings
 */
function extractKeywordsFromText(rawText) {
  if (!rawText || typeof rawText !== "string") return [];

  const counts = new Map(); // canonical term → { count, isRole }

  for (const { term, pattern, isRole } of PATTERNS) {
    // Reset lastIndex for global flags
    pattern.lastIndex = 0;
    const matches = rawText.match(pattern);
    if (matches && matches.length > 0) {
      const existing = counts.get(term);
      if (existing) {
        existing.count += matches.length;
      } else {
        counts.set(term, { count: matches.length, isRole });
      }
    }
  }

  if (counts.size === 0) return [];

  // Sort: role titles first (by frequency desc), then skills (by frequency desc)
  const entries = [...counts.entries()].map(([term, { count, isRole }]) => ({
    term,
    count,
    isRole,
  }));

  entries.sort((a, b) => {
    if (a.isRole !== b.isRole) return a.isRole ? -1 : 1;
    return b.count - a.count;
  });

  // Deduplicate case-insensitively (the dictionary is already unique, but guard anyway)
  const seen = new Set();
  const result = [];
  for (const { term } of entries) {
    const key = term.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(term);
    }
    if (result.length >= 12) break;
  }

  return result;
}

module.exports = { extractTextFromFile, extractKeywordsFromText };
