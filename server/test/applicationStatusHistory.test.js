const assert = require('node:assert/strict');
const test = require('node:test');

const { pool } = require('../src/config/db');
const applicationService = require('../src/services/applicationService');
const {
  applicationCreateSchema,
  applicationUpdateSchema,
  statusPatchSchema,
} = require('../src/validators/applicationValidator');

function installFakePool(t, { failHistoryInsert = false } = {}) {
  const originalQuery = pool.query;
  const originalGetConnection = pool.getConnection;
  const state = {
    applications: [],
    companies: [],
    history: [],
    nextApplicationId: 1,
    nextCompanyId: 1,
    nextHistoryId: 1,
    timestamp: 0,
    failHistoryInsert,
    transactionEvents: [],
  };

  function snapshot() {
    return JSON.parse(
      JSON.stringify({
        applications: state.applications,
        companies: state.companies,
        history: state.history,
        nextApplicationId: state.nextApplicationId,
        nextCompanyId: state.nextCompanyId,
        nextHistoryId: state.nextHistoryId,
      })
    );
  }

  function restore(value) {
    Object.assign(state, value);
  }

  function execute(sql, params) {
    const query = sql.replace(/\s+/g, ' ').trim().toUpperCase();

    if (query.startsWith('SELECT ID FROM COMPANIES')) {
      const company = state.companies.find(
        (item) => item.user_id === params[0] && item.name === params[1]
      );
      return [[...(company ? [{ id: company.id }] : [])], {}];
    }

    if (query.startsWith('INSERT INTO COMPANIES')) {
      const company = {
        id: state.nextCompanyId++,
        user_id: params[0],
        name: params[1],
      };
      state.companies.push(company);
      return [{ insertId: company.id }, {}];
    }

    if (query.startsWith('INSERT INTO APPLICATIONS')) {
      const application = {
        id: state.nextApplicationId++,
        user_id: params[0],
        company_id: params[1],
        role: params[2],
        location: params[3],
        status: params[4],
        salary: params[5],
        job_url: params[6],
        applied_on: params[7],
        follow_up_on: params[8],
      };
      state.applications.push(application);
      return [{ insertId: application.id }, {}];
    }

    if (query.startsWith('SELECT USER_ID, STATUS FROM APPLICATIONS')) {
      const application = state.applications.find((item) => item.id === params[0]);
      return [
        application
          ? [{ user_id: application.user_id, status: application.status }]
          : [],
        {},
      ];
    }

    if (query.startsWith('UPDATE APPLICATIONS SET STATUS = ?')) {
      const application = state.applications.find(
        (item) => item.id === params[1] && item.user_id === params[2]
      );
      if (application) application.status = params[0];
      return [{ affectedRows: application ? 1 : 0 }, {}];
    }

    if (query.startsWith('UPDATE APPLICATIONS SET COMPANY_ID = ?')) {
      const application = state.applications.find(
        (item) => item.id === params[8] && item.user_id === params[9]
      );
      if (application) {
        [
          application.company_id,
          application.role,
          application.location,
          application.status,
          application.salary,
          application.job_url,
          application.applied_on,
          application.follow_up_on,
        ] = params.slice(0, 8);
      }
      return [{ affectedRows: application ? 1 : 0 }, {}];
    }

    if (query.startsWith('INSERT INTO STATUS_HISTORY')) {
      if (state.failHistoryInsert) {
        throw new Error('Simulated status history insert failure');
      }
      const initialHistoryEvent = query.includes('VALUES (?, NULL, ?)');
      const historyItem = {
        id: state.nextHistoryId++,
        application_id: params[0],
        from_status: initialHistoryEvent ? null : params[1],
        to_status: initialHistoryEvent ? params[1] : params[2],
        changed_at: new Date(Date.UTC(2026, 0, 1, 0, 0, state.timestamp++)).toISOString(),
      };
      state.history.push(historyItem);
      return [{ insertId: historyItem.id }, {}];
    }

    if (query.startsWith('SELECT A.ID, A.ROLE')) {
      const application = state.applications.find(
        (item) => item.id === params[0] && item.user_id === params[1]
      );
      if (!application) return [[], {}];
      const company = state.companies.find((item) => item.id === application.company_id);
      return [[{ ...application, company: company?.name, company_id: application.company_id }], {}];
    }

    if (query.startsWith('SELECT ID, CONTENT, CREATED_AT FROM NOTES')) {
      return [[], {}];
    }

    if (query.startsWith('SELECT ID, FROM_STATUS, TO_STATUS, CHANGED_AT FROM STATUS_HISTORY')) {
      assert.equal(query.includes('LIMIT'), false);
      const history = state.history
        .filter((item) => item.application_id === params[0])
        .sort((left, right) => left.changed_at.localeCompare(right.changed_at))
        .map(({ id, from_status, to_status, changed_at }) => ({
          id,
          from_status,
          to_status,
          changed_at,
        }));
      return [history, {}];
    }

    throw new Error(`Unexpected SQL in test fake: ${query}`);
  }

  pool.query = async (sql, params = []) => execute(sql, params);
  pool.getConnection = async () => {
    let beforeTransaction;
    return {
      beginTransaction: async () => {
        beforeTransaction = snapshot();
        state.transactionEvents.push('begin');
      },
      commit: async () => {
        beforeTransaction = undefined;
        state.transactionEvents.push('commit');
      },
      rollback: async () => {
        if (beforeTransaction) restore(beforeTransaction);
        state.transactionEvents.push('rollback');
      },
      release: () => {},
      query: async (sql, params = []) => execute(sql, params),
    };
  };

  t.after(() => {
    pool.query = originalQuery;
    pool.getConnection = originalGetConnection;
  });

  return state;
}

function seedApplication(state, { id = 11, userId = 7, status = 'WISHLIST' } = {}) {
  state.companies.push({ id: 1, user_id: userId, name: 'Example Co' });
  state.applications.push({
    id,
    user_id: userId,
    company_id: 1,
    company: 'Example Co',
    role: 'Engineer',
    location: null,
    status,
    salary: null,
    job_url: null,
    applied_on: null,
    follow_up_on: null,
  });
  state.nextApplicationId = Math.max(state.nextApplicationId, id + 1);
  state.nextCompanyId = 2;
}

test('creation defaults to WISHLIST and records a selected initial status atomically', async (t) => {
  const state = installFakePool(t);
  const createInput = { company: 'Example Co', role: 'Engineer' };
  const defaulted = applicationCreateSchema.validate(createInput);
  assert.ifError(defaulted.error);
  assert.equal(defaulted.value.status, 'WISHLIST');
  for (const status of ['WISHLIST', 'APPLIED', 'INTERVIEW', 'OFFER', 'REJECTED']) {
    assert.ifError(applicationCreateSchema.validate({ ...createInput, status }).error);
  }
  assert.ok(
    applicationCreateSchema.validate({ ...createInput, status: 'INVALID' }).error
  );

  const wishlistApplication = await applicationService.create(7, createInput);
  const appliedApplication = await applicationService.create(7, {
    ...createInput,
    role: 'Senior Engineer',
    status: 'APPLIED',
  });

  assert.equal(wishlistApplication.status, 'WISHLIST');
  assert.equal(appliedApplication.status, 'APPLIED');
  assert.deepEqual(
    state.history.map(({ application_id, from_status, to_status }) => ({
      application_id,
      from_status,
      to_status,
    })),
    [
      {
        application_id: wishlistApplication.id,
        from_status: null,
        to_status: 'WISHLIST',
      },
      {
        application_id: appliedApplication.id,
        from_status: null,
        to_status: 'APPLIED',
      },
    ]
  );
  assert.deepEqual(state.transactionEvents, [
    'begin',
    'commit',
    'begin',
    'commit',
  ]);
});

test('application creation rolls back if its initial history event cannot be inserted', async (t) => {
  const state = installFakePool(t, { failHistoryInsert: true });

  await assert.rejects(
    applicationService.create(7, {
      company: 'Example Co',
      role: 'Engineer',
      status: 'INTERVIEW',
    }),
    /Simulated status history insert failure/
  );

  assert.equal(state.applications.length, 0);
  assert.equal(state.history.length, 0);
  assert.deepEqual(state.transactionEvents, ['begin', 'rollback']);
});

test('status changes allow reversals and skip history when status is unchanged', async (t) => {
  const state = installFakePool(t);
  seedApplication(state);

  for (const status of ['OFFER', 'WISHLIST', 'REJECTED', 'APPLIED', 'INTERVIEW']) {
    assert.equal(statusPatchSchema.validate({ status }).error, undefined);
    await applicationService.updateStatus(11, 7, status);
  }
  await applicationService.updateStatus(11, 7, 'INTERVIEW');

  assert.deepEqual(
    state.history.map(({ from_status, to_status }) => [from_status, to_status]),
    [
      ['WISHLIST', 'OFFER'],
      ['OFFER', 'WISHLIST'],
      ['WISHLIST', 'REJECTED'],
      ['REJECTED', 'APPLIED'],
      ['APPLIED', 'INTERVIEW'],
    ]
  );
  assert.equal(state.transactionEvents.filter((event) => event === 'commit').length, 6);
});

test('PUT preserves an omitted status and records only an explicit genuine status change', async (t) => {
  const state = installFakePool(t);
  seedApplication(state, { status: 'APPLIED' });

  const fieldsOnly = { company: 'Example Co', role: 'Senior Engineer' };
  const updateValidation = applicationUpdateSchema.validate(fieldsOnly);
  assert.ifError(updateValidation.error);
  assert.equal(updateValidation.value.status, undefined);

  const unchanged = await applicationService.update(11, 7, fieldsOnly);
  assert.equal(unchanged.status, 'APPLIED');
  assert.equal(state.history.length, 0);

  const changed = await applicationService.update(11, 7, {
    ...fieldsOnly,
    status: 'REJECTED',
  });
  assert.equal(changed.status, 'REJECTED');
  assert.deepEqual(
    state.history.map(({ from_status, to_status }) => [from_status, to_status]),
    [['APPLIED', 'REJECTED']]
  );

  await applicationService.update(11, 7, {
    ...fieldsOnly,
    status: 'REJECTED',
  });
  assert.equal(state.history.length, 1);
});

test('status and history roll back together when history insertion fails', async (t) => {
  const state = installFakePool(t, { failHistoryInsert: true });
  seedApplication(state, { status: 'APPLIED' });

  await assert.rejects(
    applicationService.updateStatus(11, 7, 'OFFER'),
    /Simulated status history insert failure/
  );

  assert.equal(state.applications[0].status, 'APPLIED');
  assert.equal(state.history.length, 0);
  assert.deepEqual(state.transactionEvents, ['begin', 'rollback']);
});

test('application detail returns every history record for only the selected application', async (t) => {
  const state = installFakePool(t);
  seedApplication(state);
  state.applications.push({
    ...state.applications[0],
    id: 12,
    role: 'Other application',
  });

  const selectedHistory = Array.from({ length: 8 }, (_, index) => ({
    id: index + 1,
    application_id: 11,
    from_status: index ? 'APPLIED' : null,
    to_status: index ? 'INTERVIEW' : 'WISHLIST',
    changed_at: new Date(Date.UTC(2026, 0, 1, 0, 0, index)).toISOString(),
  }));
  const otherApplicationHistory = {
    id: 99,
    application_id: 12,
    from_status: 'APPLIED',
    to_status: 'OFFER',
    changed_at: new Date(Date.UTC(2026, 0, 2)).toISOString(),
  };

  for (const count of [0, 1, 5, 8]) {
    state.history = [...selectedHistory.slice(0, count), otherApplicationHistory];
    const result = await applicationService.getById(11, 7);
    const expectedIds = selectedHistory
      .slice(0, count)
      .map((entry) => entry.id);

    assert.equal(result.statusHistory.length, count);
    assert.deepEqual(result.statusHistory.map((entry) => entry.id), expectedIds);
    assert.equal(new Set(result.statusHistory.map((entry) => entry.id)).size, count);
  }
});
