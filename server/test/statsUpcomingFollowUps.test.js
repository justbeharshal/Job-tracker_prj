const assert = require('node:assert/strict');
const test = require('node:test');

const { pool } = require('../src/config/db');
const statsService = require('../src/services/statsService');
const applicationService = require('../src/services/applicationService');
const { getCalendarDate } = require('../src/utils/calendarDate');

test('dashboard follow-ups match the full upcoming filter and activity uses a 24-hour window', async (t) => {
  const originalQuery = pool.query;
  const queries = [];
  const futureDate = new Date(`${getCalendarDate()}T00:00:00.000Z`);
  futureDate.setUTCDate(futureDate.getUTCDate() + 30);
  const futureFollowUp = {
    id: 8,
    role: 'Engineer',
    follow_up_on: futureDate.toISOString().slice(0, 10),
  };

  pool.query = async (sql, params) => {
    queries.push({ sql: sql.replace(/\s+/g, ' ').trim(), params });
    if (/SELECT STATUS, COUNT/i.test(sql)) return [[], []];
    if (/SELECT SH\.ID/i.test(sql)) return [[], []];
    if (/SELECT COUNT\(\*\)/i.test(sql)) return [[{ total: 1 }], []];
    if (/SELECT\s+A\.ID,\s+A\.ROLE,\s+A\.LOCATION/i.test(sql)) {
      return [[futureFollowUp], []];
    }
    if (/SELECT\s+A\.ID,\s+A\.ROLE,\s+A\.FOLLOW_UP_ON/i.test(sql)) {
      return [[futureFollowUp], []];
    }
    return [[], []];
  };
  t.after(() => {
    pool.query = originalQuery;
  });

  const stats = await statsService.getStats(17);
  const list = await applicationService.list(17, {
    filter: 'upcoming-followups',
    page: 1,
    limit: 10,
    sort: 'updated_at_desc',
  });

  const followUpQueries = queries.filter(({ sql }) =>
    /a\.follow_up_on IS NOT NULL/i.test(sql)
  );
  assert.equal(followUpQueries.length, 3);
  for (const { sql } of followUpQueries) {
    assert.match(sql, /a\.follow_up_on IS NOT NULL AND a\.follow_up_on >= \?/i);
    assert.doesNotMatch(sql, /BETWEEN|DATE_ADD/i);
  }
  assert.deepEqual(followUpQueries[0].params, [17, getCalendarDate()]);
  assert.deepEqual(followUpQueries[1].params, [17, getCalendarDate()]);
  assert.deepEqual(followUpQueries[2].params, [17, getCalendarDate(), 10, 0]);
  assert.deepEqual(stats.upcomingFollowUps, [futureFollowUp]);
  assert.deepEqual(list.applications, [futureFollowUp]);

  const recentActivityQuery = queries.find(({ sql }) => /SELECT SH\.ID/i.test(sql));
  assert.ok(recentActivityQuery);
  assert.match(
    recentActivityQuery.sql,
    /sh\.changed_at >= UTC_TIMESTAMP\(\) - INTERVAL 24 HOUR/
  );
  assert.doesNotMatch(recentActivityQuery.sql, /LIMIT/i);
});
