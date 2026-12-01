const assert = require('node:assert/strict');
const test = require('node:test');

const validate = require('../src/middleware/validate');
const {
  applicationCreateSchema,
  applicationUpdateSchema,
  listQuerySchema,
} = require('../src/validators/applicationValidator');
const { getCalendarDate } = require('../src/utils/calendarDate');

function shiftCalendarDate(date, days) {
  const shifted = new Date(`${date}T00:00:00.000Z`);
  shifted.setUTCDate(shifted.getUTCDate() + days);
  return shifted.toISOString().slice(0, 10);
}

function baseApplication(overrides = {}) {
  return {
    company: 'Example Co',
    role: 'Engineer',
    ...overrides,
  };
}

function runBodyValidation(schema, body) {
  const req = { body };
  const res = {
    statusCode: 200,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.payload = payload;
      return this;
    },
  };
  let nextCalled = false;
  validate(schema)(req, res, () => {
    nextCalled = true;
  });
  return { req, res, nextCalled };
}

test('POST and PUT accept yesterday/today applied dates and reject tomorrow', () => {
  const today = getCalendarDate();
  const yesterday = shiftCalendarDate(today, -1);
  const tomorrow = shiftCalendarDate(today, 1);

  for (const schema of [applicationCreateSchema, applicationUpdateSchema]) {
    for (const appliedOn of [yesterday, today]) {
      assert.equal(schema.validate(baseApplication({ appliedOn })).error, undefined);
    }

    const result = runBodyValidation(
      schema,
      baseApplication({ appliedOn: tomorrow })
    );
    assert.equal(result.nextCalled, false);
    assert.equal(result.res.statusCode, 400);
    assert.match(result.res.payload.message, /Applied date cannot be in the future/);
  }
});

test('POST and PUT reject follow-up dates that are equal to or before applied date', () => {
  const today = getCalendarDate();
  const appliedOn = shiftCalendarDate(today, -1);
  const validFollowUp = today;

  for (const schema of [applicationCreateSchema, applicationUpdateSchema]) {
    assert.equal(
      schema.validate(baseApplication({ appliedOn, followUpOn: validFollowUp })).error,
      undefined
    );

    for (const followUpOn of [appliedOn, shiftCalendarDate(appliedOn, -1)]) {
      const result = runBodyValidation(
        schema,
        baseApplication({ appliedOn, followUpOn })
      );
      assert.equal(result.nextCalled, false);
      assert.equal(result.res.statusCode, 400);
      assert.match(
        result.res.payload.message,
        /Follow-up date must be after the applied date/
      );
    }
  }
});

test('follow-up requires a valid applied date and remains optional when empty', () => {
  assert.equal(
    applicationCreateSchema.validate(
      baseApplication({ appliedOn: getCalendarDate() })
    ).error,
    undefined
  );
  assert.match(
    applicationCreateSchema.validate(
      baseApplication({ followUpOn: shiftCalendarDate(getCalendarDate(), 1) })
    ).error.message,
    /Follow-up date must be after the applied date/
  );
});

test('applications list accepts the upcoming follow-up filter', () => {
  const result = listQuerySchema.validate({ filter: 'upcoming-followups' });
  assert.ifError(result.error);
  assert.equal(result.value.filter, 'upcoming-followups');
});
