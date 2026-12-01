import assert from 'node:assert/strict';
import test from 'node:test';

import {
  getNextCalendarDate,
  validateApplicationDates,
} from '../src/utils/applicationDateValidation.js';

test('allows applied dates in the past and today but rejects future dates', () => {
  assert.deepEqual(
    validateApplicationDates(
      { appliedOn: '2026-11-30', followUpOn: '' },
      '2026-12-01'
    ),
    {}
  );
  assert.deepEqual(
    validateApplicationDates(
      { appliedOn: '2026-12-01', followUpOn: '' },
      '2026-12-01'
    ),
    {}
  );
  assert.equal(
    validateApplicationDates(
      { appliedOn: '2026-12-02', followUpOn: '' },
      '2026-12-01'
    ).appliedOn,
    'Applied date cannot be in the future.'
  );
});

test('requires a provided follow-up date to be after the applied date', () => {
  assert.deepEqual(
    validateApplicationDates(
      { appliedOn: '2026-12-01', followUpOn: '2026-12-02' },
      '2026-12-01'
    ),
    {}
  );
  for (const followUpOn of ['2026-12-01', '2026-11-30']) {
    assert.equal(
      validateApplicationDates(
        { appliedOn: '2026-12-01', followUpOn },
        '2026-12-01'
      ).followUpOn,
      'Follow-up date must be after the applied date.'
    );
  }
});

test('revalidates follow-up when applied date changes and computes the picker minimum', () => {
  assert.equal(
    validateApplicationDates(
      { appliedOn: '2026-12-03', followUpOn: '2026-12-02' },
      '2026-12-01'
    ).followUpOn,
    'Follow-up date must be after the applied date.'
  );
  assert.equal(getNextCalendarDate('2026-12-01'), '2026-12-02');
  assert.equal(getNextCalendarDate('2024-02-28'), '2024-02-29');
  assert.equal(getNextCalendarDate('invalid'), undefined);
});

test('keeps follow-up optional when it is empty', () => {
  assert.deepEqual(
    validateApplicationDates({ appliedOn: '2026-12-01', followUpOn: '' }, '2026-12-01'),
    {}
  );
});
