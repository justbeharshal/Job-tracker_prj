const assert = require('node:assert/strict');
const test = require('node:test');

const { pool } = require('../src/config/db');

test('new pooled MySQL connections set their session timezone to UTC', () => {
  let query;
  const connection = {
    query(statement, callback) {
      query = statement;
      callback(null);
    },
    destroy() {
      assert.fail('connection should remain open when timezone setup succeeds');
    },
  };

  pool.emit('connection', connection);

  assert.equal(query, "SET SESSION time_zone = '+00:00'");
});
