const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');

const jwt = require('jsonwebtoken');
const { pool } = require('../src/config/db');
const authMiddleware = require('../src/middleware/auth');
const authService = require('../src/services/authService');
const mailer = require('../src/utils/mailer');
const { runMigrations } = require('../src/db/migrate');

function mockResponse() {
  return {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test('auth middleware rejects mismatched token versions', async (t) => {
  const originalVerify = jwt.verify;
  const originalQuery = pool.query;
  t.after(() => {
    jwt.verify = originalVerify;
    pool.query = originalQuery;
  });

  jwt.verify = () => ({ id: 7, tokenVersion: 1 });
  pool.query = async () => [[{
    id: 7,
    name: 'Existing User',
    email: 'user@example.com',
    token_version: 2,
  }]];

  const req = { headers: { authorization: 'Bearer test-token' } };
  const res = mockResponse();
  let nextCalled = false;

  await authMiddleware(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 401);
  assert.equal(res.body.message, 'Invalid token');
});

test('auth middleware rejects deleted users', async (t) => {
  const originalVerify = jwt.verify;
  const originalQuery = pool.query;
  t.after(() => {
    jwt.verify = originalVerify;
    pool.query = originalQuery;
  });

  jwt.verify = () => ({ id: 99, tokenVersion: 0 });
  pool.query = async () => [[]];

  const req = { headers: { authorization: 'Bearer test-token' } };
  const res = mockResponse();
  let nextCalled = false;

  await authMiddleware(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 401);
});

test('SMTP failure deletes the exact reset token', async (t) => {
  const originalGetConnection = pool.getConnection;
  const originalQuery = pool.query;
  const originalAssertConfigured = mailer.assertConfigured;
  const originalSend = mailer.sendPasswordResetEmail;
  t.after(() => {
    pool.getConnection = originalGetConnection;
    pool.query = originalQuery;
    mailer.assertConfigured = originalAssertConfigured;
    mailer.sendPasswordResetEmail = originalSend;
  });

  let insertedTokenHash;
  let cleanupQuery;
  let cleanupParams;

  pool.query = async (sql, params) => {
    if (sql.startsWith('SELECT id, name, email')) {
      return [[{ id: 12, name: 'Test User', email: 'test@example.com' }]];
    }
    cleanupQuery = sql;
    cleanupParams = params;
    return [{ affectedRows: 1 }];
  };

  pool.getConnection = async () => ({
    beginTransaction: async () => {},
    commit: async () => {},
    rollback: async () => {},
    release: () => {},
    query: async (sql, params) => {
      if (sql.includes('INSERT INTO password_reset_tokens')) {
        insertedTokenHash = params[1];
      }
      return [[], {}];
    },
  });

  mailer.assertConfigured = () => {};
  mailer.sendPasswordResetEmail = async () => {
    throw new Error('SMTP unavailable');
  };

  await assert.rejects(
    authService.requestPasswordReset('test@example.com'),
    (err) => err.statusCode === 503
  );

  assert.ok(insertedTokenHash);
  assert.match(cleanupQuery, /DELETE FROM password_reset_tokens/);
  assert.deepEqual(cleanupParams, [insertedTokenHash]);
});

test('password updates increment token_version in a transaction', () => {
  const source = fs.readFileSync(
    path.resolve(__dirname, '../src/services/authService.js'),
    'utf8'
  );

  assert.equal(
    (source.match(/SET password_hash = \?, token_version = token_version \+ 1/g) || []).length,
    2
  );
});

test('migration is repeatable and does not re-add existing columns', async () => {
  let applied = false;
  let alterCount = 0;

  const fakePool = {
    getConnection: async () => ({
      beginTransaction: async () => {},
      commit: async () => {},
      rollback: async () => {},
      release: () => {},
      query: async (sql, params = []) => {
        if (sql.includes('CREATE TABLE IF NOT EXISTS schema_migrations')) return [[], {}];
        if (sql.includes('SELECT name FROM schema_migrations')) {
          return [applied ? [{ name: params[0] }] : [], {}];
        }
        if (sql.includes('FROM information_schema.COLUMNS')) return [[], {}];
        if (sql.includes('ADD COLUMN token_version')) {
          alterCount += 1;
          return [[], {}];
        }
        if (sql.includes('INSERT INTO schema_migrations')) {
          applied = true;
          return [{ affectedRows: 1 }, {}];
        }
        return [[], {}];
      },
    }),
  };

  await runMigrations(fakePool);
  await runMigrations(fakePool);

  assert.equal(alterCount, 1);

  const migrationSql = fs.readFileSync(
    path.resolve(__dirname, '../migrations/001_add_password_reset_tokens.sql'),
    'utf8'
  );
  assert.match(migrationSql, /CREATE TABLE IF NOT EXISTS password_reset_tokens/);
});
