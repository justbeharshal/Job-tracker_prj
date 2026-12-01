import assert from 'node:assert/strict';
import test from 'node:test';

import { formatStatusHistoryTimestamp } from '../src/utils/dateTime.js';

test('formats UTC timestamps in IST regardless of the runtime timezone', () => {
  const originalTimezone = process.env.TZ;
  process.env.TZ = 'America/Los_Angeles';

  try {
    assert.equal(
      formatStatusHistoryTimestamp('2026-11-30T17:08:45.000Z'),
      '30 Nov 2026, 10:38 pm'
    );
    assert.equal(
      formatStatusHistoryTimestamp('2026-11-30 17:08:45'),
      '30 Nov 2026, 10:38 pm'
    );
  } finally {
    if (originalTimezone === undefined) delete process.env.TZ;
    else process.env.TZ = originalTimezone;
  }
});

test('respects explicit timestamp offsets without applying them twice', () => {
  assert.equal(
    formatStatusHistoryTimestamp('2026-11-30T19:08:45+02:00'),
    '30 Nov 2026, 10:38 pm'
  );
});

test('formats supplied UTC history timestamps correctly in IST', () => {
  assert.equal(
    formatStatusHistoryTimestamp('2026-11-27 16:21:42'),
    '27 Nov 2026, 09:51 pm'
  );
  assert.equal(
    formatStatusHistoryTimestamp('2026-11-30 18:15:12Z'),
    '30 Nov 2026, 11:45 pm'
  );
  assert.equal(
    formatStatusHistoryTimestamp('2026-12-01T13:12:04.000Z'),
    '01 Dec 2026, 06:42 pm'
  );
});
