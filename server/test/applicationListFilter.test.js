const assert = require('node:assert/strict');
const test = require('node:test');

const { pool } = require('../src/config/db');
const applicationService = require('../src/services/applicationService');
const { getCalendarDate } = require('../src/utils/calendarDate');

test('upcoming list filter combines with search, status, sort, and pagination', async (t) => {
  const originalQuery = pool.query;
  const queries = [];
  pool.query = async (sql, params) => {
    queries.push({ sql: sql.replace(/\s+/g, ' ').trim(), params });
    if (/SELECT COUNT\(\*\)/i.test(sql)) return [[{ total: 21 }], []];
    return [[{ id: 8, role: 'Engineer', follow_up_on: getCalendarDate() }], []];
  };
  t.after(() => {
    pool.query = originalQuery;
  });

  const result = await applicationService.list(17, {
    filter: 'upcoming-followups',
    status: 'APPLIED',
    q: 'Example',
    page: 2,
    limit: 10,
    sort: 'company_asc',
  });

  assert.equal(queries.length, 2);
  for (const { sql } of queries) {
    assert.match(sql, /a\.follow_up_on IS NOT NULL AND a\.follow_up_on >= \?/);
    assert.match(sql, /a\.status = \?/);
    assert.match(sql, /c\.name LIKE \? OR a\.role LIKE \?/);
  }
  assert.deepEqual(queries[0].params, [
    17,
    'APPLIED',
    '%Example%',
    '%Example%',
    getCalendarDate(),
  ]);
  assert.deepEqual(queries[1].params.slice(-2), [10, 10]);
  assert.match(queries[1].sql, /ORDER BY c\.name ASC LIMIT \? OFFSET \?/);
  assert.deepEqual(result.pagination, {
    total: 21,
    page: 2,
    limit: 10,
    totalPages: 3,
  });
});
