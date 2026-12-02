/**
 * Recommendations feature tests.
 * Uses Node's built-in test runner (node --test).
 * Does NOT require a live HTTP server.
 */

'use strict';

const assert = require('node:assert/strict');
const test   = require('node:test');

const { normalizeRoleKeyword, getRecommendations } = require('../src/services/recommendationService');
const { extractKeywordsFromText }                  = require('../src/services/cvParserService');
const validate = require('../src/middleware/validate');
const { recommendationsQuerySchema, cvTextBodySchema, keywordsBodySchema } = require('../src/validators/recommendationValidator');
const { pool } = require('../src/config/db');

function mockRes() {
  const res = { statusCode: null, body: null };
  res.status = (code) => { res.statusCode = code; return res; };
  res.json   = (body)  => { res.body = body;       return res; };
  return res;
}
function mockReq(overrides = {}) {
  return { headers: { authorization: 'Bearer fake-token' }, user: { id: 1, email: 'test@example.com', name: 'Test' }, body: {}, query: {}, params: {}, ...overrides };
}

// 1. 401 without token
test('GET /api/recommendations returns 401 when no token is provided', async () => {
  const authMiddleware = require('../src/middleware/auth');
  const req = mockReq({ headers: {} });
  const res = mockRes();
  let nextCalled = false;
  await authMiddleware(req, res, () => { nextCalled = true; });
  assert.strictEqual(nextCalled, false);
  assert.strictEqual(res.statusCode, 401);
  assert.strictEqual(res.body.success, false);
});

// 2. 400 on limit=999
test('validate() returns 400 when limit is out of range (999)', () => {
  const req = mockReq({ query: { limit: 999 } });
  const res = mockRes();
  let nextCalled = false;
  validate(recommendationsQuerySchema, 'query')(req, res, () => { nextCalled = true; });
  assert.strictEqual(nextCalled, false);
  assert.strictEqual(res.statusCode, 400);
  assert.strictEqual(res.body.success, false);
  assert.ok(res.body.message);
});

test('validate() sets defaults for empty recommendations query', () => {
  const req = mockReq({ query: {} });
  const res = mockRes();
  let nextCalled = false;
  validate(recommendationsQuerySchema, 'query')(req, res, () => { nextCalled = true; });
  assert.strictEqual(nextCalled, true);
  assert.strictEqual(req.query.limit, 12);
  assert.strictEqual(req.query.otherCompaniesOnly, true);
});

// 3. cvTextBodySchema
test('cvTextBodySchema rejects cvText shorter than 20 chars', () => {
  const req = mockReq({ body: { cvText: 'Too short' } });
  const res = mockRes();
  let nextCalled = false;
  validate(cvTextBodySchema)(req, res, () => { nextCalled = true; });
  assert.strictEqual(nextCalled, false);
  assert.strictEqual(res.statusCode, 400);
});

test('cvTextBodySchema accepts a valid long cvText', () => {
  const req = mockReq({ body: { cvText: 'x'.repeat(100) } });
  const res = mockRes();
  let nextCalled = false;
  validate(cvTextBodySchema)(req, res, () => { nextCalled = true; });
  assert.strictEqual(nextCalled, true);
});

// 4. keywordsBodySchema
test('keywordsBodySchema rejects an empty keywords array', () => {
  const req = mockReq({ body: { keywords: [] } });
  const res = mockRes();
  let nextCalled = false;
  validate(keywordsBodySchema)(req, res, () => { nextCalled = true; });
  assert.strictEqual(nextCalled, false);
  assert.strictEqual(res.statusCode, 400);
});

test('keywordsBodySchema accepts a valid keywords array', () => {
  const req = mockReq({ body: { keywords: ['React', 'TypeScript'] } });
  const res = mockRes();
  let nextCalled = false;
  validate(keywordsBodySchema)(req, res, () => { nextCalled = true; });
  assert.strictEqual(nextCalled, true);
  assert.deepStrictEqual(req.body.keywords, ['React', 'TypeScript']);
});

// 5. extractKeywordsFromText
const SAMPLE_CV = `
  John Smith - Software Engineer
  Skills: React, TypeScript, Node.js, PostgreSQL, Docker, AWS
  Experience: 3 years building full-stack applications with Next.js and Python.
  Also comfortable with CI/CD pipelines, REST API design, and Git workflows.
  Previously worked as a Frontend Developer on a React Native mobile app.
`;

test('extractKeywordsFromText extracts expected role titles from sample CV', () => {
  const kws = extractKeywordsFromText(SAMPLE_CV);
  assert.ok(Array.isArray(kws));
  assert.ok(kws.length > 0);
  assert.ok(kws.some((k) => k === 'Software Engineer' || k === 'Frontend Developer'));
});

test('extractKeywordsFromText extracts skill keywords from sample CV', () => {
  const kws = extractKeywordsFromText(SAMPLE_CV);
  for (const skill of ['React', 'TypeScript', 'Node.js', 'PostgreSQL', 'Docker', 'AWS']) {
    assert.ok(kws.includes(skill), `should include skill: ${skill}`);
  }
});

test('extractKeywordsFromText returns at most 12 keywords', () => {
  const kws = extractKeywordsFromText(SAMPLE_CV);
  assert.ok(kws.length <= 12, `should return at most 12 keywords, got ${kws.length}`);
});

test('extractKeywordsFromText returns empty array for empty input', () => {
  assert.deepStrictEqual(extractKeywordsFromText(''), []);
  assert.deepStrictEqual(extractKeywordsFromText(null), []);
});

test('extractKeywordsFromText handles C++ correctly without regex errors', () => {
  const kws = extractKeywordsFromText('Expert in C++ and Java with Docker experience.');
  assert.ok(kws.includes('C++'), 'should detect C++');
});

// 6. normalizeRoleKeyword
test('normalizeRoleKeyword strips seniority prefixes', () => {
  assert.strictEqual(normalizeRoleKeyword('Sr. Frontend Developer'), 'Frontend Developer');
  assert.strictEqual(normalizeRoleKeyword('Jr. Backend Engineer'), 'Backend Engineer');
  assert.strictEqual(normalizeRoleKeyword('Lead Product Manager'), 'Product Manager');
  assert.strictEqual(normalizeRoleKeyword('Principal Software Engineer'), 'Software Engineer');
});

test('normalizeRoleKeyword strips remote and intern suffixes', () => {
  assert.strictEqual(normalizeRoleKeyword('Frontend Developer - Remote'), 'Frontend Developer');
  assert.strictEqual(normalizeRoleKeyword('Software Engineer (Intern)'), 'Software Engineer');
  assert.strictEqual(normalizeRoleKeyword('Data Analyst (Contract)'), 'Data Analyst');
});

test('normalizeRoleKeyword strips level suffixes I II III', () => {
  assert.strictEqual(normalizeRoleKeyword('Software Engineer I'), 'Software Engineer');
  assert.strictEqual(normalizeRoleKeyword('Software Engineer III'), 'Software Engineer');
});

test('normalizeRoleKeyword leaves clean titles unchanged', () => {
  assert.strictEqual(normalizeRoleKeyword('Frontend Developer'), 'Frontend Developer');
});

// 7. otherCompaniesOnly filtering — both tests mock fetch to avoid cache pollution
test('getRecommendations excludes already-tracked companies when otherCompaniesOnly=true', async (t) => {
  const origQuery = pool.query;
  const origFetch = globalThis.fetch;
  t.after(() => { pool.query = origQuery; globalThis.fetch = origFetch; });

  globalThis.fetch = async () => { throw new Error('mocked: no network'); };
  pool.query = async (sql) => {
    if (sql.includes('user_cv_profiles')) return [[]];
    if (sql.includes('GROUP BY a.role')) return [[{ role: 'Frontend Developer', location: 'Remote', freq: 1, last_used: new Date() }]];
    if (sql.includes('JOIN companies')) return [[{ company_name: 'vercel', role_name: 'frontend developer', job_url: null }]];
    return [[]];
  };

  const result = await getRecommendations(1, { keywords: 'Frontend Developer', otherCompaniesOnly: true, limit: 20 });
  const vercelFound = result.recommendations.some((r) => r.company.toLowerCase() === 'vercel');
  assert.strictEqual(vercelFound, false, 'Vercel should be excluded because it is already tracked');
});

test('getRecommendations includes tracked companies when otherCompaniesOnly=false', async (t) => {
  const origQuery = pool.query;
  const origFetch = globalThis.fetch;
  t.after(() => { pool.query = origQuery; globalThis.fetch = origFetch; });

  // Force fallback so Netlify (curated) appears; use unique keyword to bypass cache
  globalThis.fetch = async () => { throw new Error('mocked: no network'); };
  pool.query = async (sql) => {
    if (sql.includes('user_cv_profiles')) return [[]];
    if (sql.includes('GROUP BY a.role')) return [[{ role: 'Frontend Engineer', location: null, freq: 1, last_used: new Date() }]];
    if (sql.includes('JOIN companies')) return [[{ company_name: 'netlify', role_name: 'product manager', job_url: null }]];
    return [[]];
  };

  // Use keyword 'Frontend Engineer' (not 'Frontend Developer') to avoid cache collision
  const result = await getRecommendations(1, { keywords: 'Frontend Engineer', otherCompaniesOnly: false, limit: 20 });
  const netlifyFound = result.recommendations.some((r) => r.company.toLowerCase() === 'netlify');
  assert.strictEqual(netlifyFound, true, 'Netlify should be included when otherCompaniesOnly is false');
});

// 8. Empty when no context
test('getRecommendations returns empty when no CV and no tracked apps', async (t) => {
  const origQuery = pool.query;
  t.after(() => { pool.query = origQuery; });
  pool.query = async () => [[]];
  const result = await getRecommendations(1, { keywords: undefined, otherCompaniesOnly: true, limit: 12 });
  assert.deepStrictEqual(result.keywords, []);
  assert.deepStrictEqual(result.recommendations, []);
});

// 9. Fallback to curated when live fetches fail
test('getRecommendations falls back to curated jobs when live fetches fail', async (t) => {
  const origQuery = pool.query;
  const origFetch = globalThis.fetch;
  t.after(() => { pool.query = origQuery; globalThis.fetch = origFetch; });

  globalThis.fetch = async () => { throw new Error('mocked: no network'); };
  pool.query = async (sql) => {
    if (sql.includes('user_cv_profiles')) return [[]];
    if (sql.includes('GROUP BY a.role')) return [[{ role: 'Software Engineer', location: null, freq: 2, last_used: new Date() }]];
    return [[]];
  };

  const result = await getRecommendations(1, { keywords: undefined, otherCompaniesOnly: true, limit: 10 });
  assert.ok(result.recommendations.length > 0, 'Should have fallback recommendations');
  assert.ok(result.sourcesUsed.includes('curated'), 'sourcesUsed should include curated');
});

// 10. Respects limit
test('getRecommendations respects the limit parameter', async (t) => {
  const origQuery = pool.query;
  const origFetch = globalThis.fetch;
  t.after(() => { pool.query = origQuery; globalThis.fetch = origFetch; });

  globalThis.fetch = async () => { throw new Error('mocked: no network'); };
  pool.query = async (sql) => {
    if (sql.includes('user_cv_profiles')) return [[]];
    if (sql.includes('GROUP BY a.role')) return [[{ role: 'Software Engineer', location: null, freq: 1, last_used: new Date() }]];
    return [[]];
  };

  const limit = 3;
  const result = await getRecommendations(1, { keywords: undefined, otherCompaniesOnly: true, limit });
  assert.ok(result.recommendations.length <= limit, `Should return at most ${limit} recommendations`);
});

// 11. Uses saved CV keywords
test('getRecommendations uses CV keywords when a profile exists', async (t) => {
  const origQuery = pool.query;
  const origFetch = globalThis.fetch;
  t.after(() => { pool.query = origQuery; globalThis.fetch = origFetch; });

  globalThis.fetch = async () => { throw new Error('mocked: no network'); };
  pool.query = async (sql) => {
    if (sql.includes('user_cv_profiles')) return [[{ file_name: 'my_cv.pdf', keywords_json: JSON.stringify(['React', 'TypeScript', 'Node.js']) }]];
    if (sql.includes('GROUP BY a.role')) return [[]];
    if (sql.includes('JOIN companies')) return [[]];
    return [[]];
  };

  const result = await getRecommendations(1, { keywords: undefined, otherCompaniesOnly: true, limit: 12 });
  assert.ok(result.keywords.length > 0, 'Should have keywords from CV profile');
  assert.strictEqual(result.fileName, 'my_cv.pdf');
  assert.deepStrictEqual(result.keywords, ['React', 'TypeScript', 'Node.js']);
});
