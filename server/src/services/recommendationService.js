"use strict";

const { pool } = require("../config/db");
const fallbackJobs = require("../data/fallbackJobs.json");

// ── In-memory TTL cache (15 min) keyed by normalised keyword ─────────────────
const cache = new Map(); // key → { data, expiresAt }
const CACHE_TTL_MS = 15 * 60 * 1000;

function cacheGet(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.data;
}
function cacheSet(key, data) {
  cache.set(key, { data, expiresAt: Date.now() + CACHE_TTL_MS });
}

// ── Role normalisation ────────────────────────────────────────────────────────
const STRIP_PATTERNS = [
  /\s*[-–]\s*remote\b/gi,
  /\s*\(\s*intern\s*\)\s*/gi,
  /\s*\(\s*internship\s*\)\s*/gi,
  /\s*\(\s*contract\s*\)\s*/gi,
  /\b(sr|jr|lead|principal|staff|associate|mid|mid-level|entry.?level)\b\.?\s*/gi,
  /\b(i{1,3}|iv|v)\b\.?\s*$/gi,
  /\s+/g,
];

function normalizeRoleKeyword(role) {
  let r = role;
  for (const pattern of STRIP_PATTERNS) {
    r = r.replace(
      pattern,
      pattern === STRIP_PATTERNS[STRIP_PATTERNS.length - 1] ? " " : "",
    );
  }
  return r.trim();
}

/** Lowercase + remove punctuation for comparison. */
function normalize(str) {
  return (str || "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, "")
    .trim();
}

// ── CV Profile persistence ────────────────────────────────────────────────────

/**
 * Upsert a user's CV-extracted keywords into user_cv_profiles.
 * @param {number} userId
 * @param {{ fileName: string|null, keywords: string[] }} param1
 */
async function saveCvProfile(userId, { fileName, keywords }) {
  await pool.query(
    `INSERT INTO user_cv_profiles (user_id, file_name, keywords_json)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE
       file_name     = VALUES(file_name),
       keywords_json = VALUES(keywords_json)`,
    [userId, fileName || null, JSON.stringify(keywords)],
  );
}

/**
 * Fetch a user's saved CV profile.
 * @param {number} userId
 * @returns {{ fileName: string|null, keywords: string[], updatedAt: Date }|null}
 */
async function getCvProfile(userId) {
  const [rows] = await pool.query(
    "SELECT file_name, keywords_json, updated_at FROM user_cv_profiles WHERE user_id = ?",
    [userId],
  );
  if (rows.length === 0) return null;
  const row = rows[0];
  return {
    fileName: row.file_name,
    keywords:
      typeof row.keywords_json === "string"
        ? JSON.parse(row.keywords_json)
        : row.keywords_json,
    updatedAt: row.updated_at,
  };
}

// ── External job fetchers ─────────────────────────────────────────────────────

async function fetchRemotive(keyword) {
  const url = `https://remotive.com/api/remote-jobs?search=${encodeURIComponent(keyword)}&limit=15`;
  const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
  if (!res.ok) throw new Error(`Remotive ${res.status}`);
  const json = await res.json();
  return (json.jobs || []).map((j) => ({
    externalId: `remotive-${j.id}`,
    company: (j.company_name || "").slice(0, 150),
    role: (j.title || "").slice(0, 150),
    location: (j.candidate_required_location || "Remote").slice(0, 150),
    salary: j.salary ? String(j.salary).slice(0, 50) : null,
    jobUrl: (j.url || "").slice(0, 500),
    source: "remotive",
    postedAt: j.publication_date ? j.publication_date.slice(0, 10) : null,
    tags: Array.isArray(j.tags)
      ? j.tags.map((tg) => tg.name || tg).join(" ")
      : "",
    description: (j.description || "").slice(0, 1000),
  }));
}

async function fetchArbeitnow(keyword) {
  const url = "https://www.arbeitnow.com/api/job-board-api";
  const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
  if (!res.ok) throw new Error(`Arbeitnow ${res.status}`);
  const json = await res.json();
  const tokens = normalize(keyword).split(" ").filter(Boolean);
  return (json.data || [])
    .filter((j) => {
      const title = normalize(j.title);
      return tokens.some((t) => title.includes(t));
    })
    .slice(0, 15)
    .map((j) => ({
      externalId: `arbeitnow-${j.slug}`,
      company: (j.company_name || "").slice(0, 150),
      role: (j.title || "").slice(0, 150),
      location: (j.location || "Remote").slice(0, 150),
      salary: null,
      jobUrl: (j.url || "").slice(0, 500),
      source: "arbeitnow",
      postedAt: j.created_at
        ? new Date(j.created_at * 1000).toISOString().slice(0, 10)
        : null,
      tags: Array.isArray(j.tags) ? j.tags.join(" ") : "",
      description: (j.description || "").slice(0, 1000),
    }));
}

async function fetchAdzuna(keyword) {
  const appId = process.env.ADZUNA_APP_ID;
  const appKey = process.env.ADZUNA_APP_KEY;
  if (!appId || !appKey) return [];

  const url = `https://api.adzuna.com/v1/api/jobs/gb/search/1?app_id=${appId}&app_key=${appKey}&what=${encodeURIComponent(keyword)}&results_per_page=15`;
  const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
  if (!res.ok) return [];
  const json = await res.json();
  return (json.results || []).map((j) => ({
    externalId: `adzuna-${j.id}`,
    company: (j.company?.display_name || "").slice(0, 150),
    role: (j.title || "").slice(0, 150),
    location: (j.location?.display_name || "").slice(0, 150),
    salary: j.salary_min
      ? `${Math.round(j.salary_min / 1000)}k–${Math.round((j.salary_max || j.salary_min) / 1000)}k`
      : null,
    jobUrl: (j.redirect_url || "").slice(0, 500),
    source: "adzuna",
    postedAt: j.created ? j.created.slice(0, 10) : null,
    tags: "",
    description: (j.description || "").slice(0, 1000),
  }));
}

// ── Scoring ───────────────────────────────────────────────────────────────────

function scoreJob(job, activeKeywords) {
  let score = 0;
  const jobRole = normalize(job.role);
  const haystack = `${normalize(job.role)} ${normalize(job.tags || "")} ${normalize(job.description || "")}`;

  for (const kw of activeKeywords) {
    const normKw = normalize(kw);
    if (!normKw) continue;
    // Title match — higher weight
    if (jobRole.includes(normKw)) {
      score += 30;
    } else if (haystack.includes(normKw)) {
      score += 10;
    }
  }

  // Recency bonus
  if (job.postedAt) {
    const days = (Date.now() - new Date(job.postedAt).getTime()) / 86400000;
    if (days <= 14) score += 10;
  }

  // Prefer live sources over curated
  if (job.source !== "curated") score += 8;

  return score;
}

// ── Main service function ─────────────────────────────────────────────────────

/**
 * @param {number} userId
 * @param {{ keywords?: string, otherCompaniesOnly: boolean, limit: number }} options
 */
async function getRecommendations(
  userId,
  { keywords, otherCompaniesOnly, limit },
) {
  // 1. Load CV profile and tracked roles in parallel
  const [[cvRows], [roleRows]] = await Promise.all([
    pool.query(
      "SELECT file_name, keywords_json FROM user_cv_profiles WHERE user_id = ?",
      [userId],
    ),
    pool.query(
      `SELECT a.role, a.location, COUNT(*) AS freq
       FROM applications a
       WHERE a.user_id = ?
       GROUP BY a.role, a.location
       ORDER BY freq DESC, MAX(a.updated_at) DESC
       LIMIT 5`,
      [userId],
    ),
  ]);

  // 2. Determine active keywords
  let activeKeywords = [];
  let fileName = null;

  if (cvRows.length > 0) {
    fileName = cvRows[0].file_name;
    const cvKeywords =
      typeof cvRows[0].keywords_json === "string"
        ? JSON.parse(cvRows[0].keywords_json)
        : cvRows[0].keywords_json;

    if (keywords && keywords.trim()) {
      // Query param overrides CV keywords (comma-separated)
      activeKeywords = keywords
        .split(",")
        .map((k) => k.trim())
        .filter(Boolean);
    } else {
      activeKeywords = Array.isArray(cvKeywords) ? cvKeywords : [];
    }
  }

  // Build basedOnRoles from tracked applications
  const basedOnRoles = roleRows.map((r) => r.role);

  // If no CV keywords, merge tracked roles (normalized, deduped, capped at 6)
  if (activeKeywords.length === 0) {
    if (keywords && keywords.trim()) {
      activeKeywords = keywords
        .split(",")
        .map((k) => k.trim())
        .filter(Boolean);
    } else {
      const seen = new Set();
      for (const row of roleRows) {
        const norm = normalizeRoleKeyword(row.role);
        if (norm && !seen.has(norm.toLowerCase())) {
          seen.add(norm.toLowerCase());
          activeKeywords.push(norm);
        }
        if (activeKeywords.length >= 6) break;
      }
    }
  }

  // Nothing to work with
  if (activeKeywords.length === 0) {
    return {
      fileName,
      keywords: [],
      basedOnRoles,
      otherCompaniesOnly,
      sourcesUsed: [],
      recommendations: [],
    };
  }

  // 3. Fetch tracked exclusions
  const [trackedRows] = await pool.query(
    `SELECT LOWER(c.name) AS company_name, LOWER(a.role) AS role_name, a.job_url
     FROM applications a
     JOIN companies c ON a.company_id = c.id
     WHERE a.user_id = ?`,
    [userId],
  );

  const trackedCompanies = new Set(
    trackedRows.map((r) => normalize(r.company_name)),
  );
  const trackedJobUrls = new Set(
    trackedRows.map((r) => r.job_url).filter(Boolean),
  );
  const trackedPairs = new Set(
    trackedRows.map(
      (r) => `${normalize(r.company_name)}|${normalize(r.role_name)}`,
    ),
  );

  // 4. Fetch live openings using top 2–3 keywords
  const searchKeywords = activeKeywords.slice(0, 3);
  const liveJobs = [];
  const sourcesUsed = new Set();

  for (const kw of searchKeywords) {
    const cacheKey = kw.toLowerCase();
    const cached = cacheGet(cacheKey);

    if (cached) {
      liveJobs.push(...cached);
      cached.forEach((j) => sourcesUsed.add(j.source));
      continue;
    }

    const results = await Promise.allSettled([
      fetchRemotive(kw),
      fetchArbeitnow(kw),
      fetchAdzuna(kw),
    ]);

    const fetched = results
      .filter((r) => r.status === "fulfilled")
      .flatMap((r) => r.value);

    if (fetched.length > 0) {
      cacheSet(cacheKey, fetched);
      liveJobs.push(...fetched);
      fetched.forEach((j) => sourcesUsed.add(j.source));
    }
  }

  // 5. Normalise and deduplicate by (company, role)
  const seen = new Set();
  const dedupedJobs = [];
  const allJobs = liveJobs.length > 0 ? liveJobs : fallbackJobs;

  if (liveJobs.length === 0) {
    sourcesUsed.add("curated");
  }

  for (const job of allJobs) {
    if (!job.jobUrl) continue;
    const pairKey = `${normalize(job.company)}|${normalize(job.role)}`;
    if (seen.has(pairKey)) continue;
    seen.add(pairKey);
    dedupedJobs.push(job);
  }

  // 6. Filter: exclude tracked + optionally tracked companies
  const filtered = dedupedJobs.filter((job) => {
    const normCompany = normalize(job.company);
    const pairKey = `${normCompany}|${normalize(job.role)}`;

    if (trackedJobUrls.has(job.jobUrl)) return false;
    if (trackedPairs.has(pairKey)) return false;
    if (otherCompaniesOnly && trackedCompanies.has(normCompany)) return false;
    return true;
  });

  // 7. Score and compute matchedKeywords per job
  const scored = filtered.map((job) => {
    const matchedKeywords = activeKeywords.filter((kw) => {
      const normKw = normalize(kw);
      const haystack = `${normalize(job.role)} ${normalize(job.tags || "")} ${normalize(job.description || "")}`;
      return haystack.includes(normKw);
    });

    return {
      externalId: job.externalId,
      company: job.company,
      role: job.role,
      location: job.location || null,
      salary: job.salary || null,
      jobUrl: job.jobUrl,
      source: job.source,
      postedAt: job.postedAt || null,
      matchedKeywords,
      matchScore: scoreJob(job, activeKeywords),
    };
  });

  // Sort: matchScore DESC, prefer live over curated on ties
  scored.sort((a, b) => {
    if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
    const aLive = a.source !== "curated" ? 1 : 0;
    const bLive = b.source !== "curated" ? 1 : 0;
    return bLive - aLive;
  });

  return {
    fileName,
    keywords: activeKeywords,
    basedOnRoles,
    otherCompaniesOnly,
    sourcesUsed: [...sourcesUsed],
    recommendations: scored.slice(0, limit),
  };
}

module.exports = {
  getRecommendations,
  getCvProfile,
  saveCvProfile,
  normalizeRoleKeyword,
};
