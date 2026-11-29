require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { pool } = require('../config/db');

async function runMigrations(databasePool = pool) {
  const connection = await databasePool.getConnection();

  try {
    await connection.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        name VARCHAR(255) PRIMARY KEY,
        applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    const migrationsDir = path.resolve(__dirname, '../../migrations');
    const migrationFiles = fs
      .readdirSync(migrationsDir)
      .filter((file) => file.endsWith('.sql'))
      .sort();

    for (const file of migrationFiles) {
      await connection.beginTransaction();

      try {
        const [appliedRows] = await connection.query(
          'SELECT name FROM schema_migrations WHERE name = ?',
          [file]
        );

        if (appliedRows.length > 0) {
          await connection.rollback();
          continue;
        }

        if (file === '001_add_password_reset_tokens.sql') {
          const [columns] = await connection.query(
            `SELECT 1
             FROM information_schema.COLUMNS
             WHERE TABLE_SCHEMA = DATABASE()
               AND TABLE_NAME = 'users'
               AND COLUMN_NAME = 'token_version'
             LIMIT 1`
          );

          if (columns.length === 0) {
            await connection.query(
              'ALTER TABLE users ADD COLUMN token_version INT UNSIGNED NOT NULL DEFAULT 0'
            );
          }
        }

        const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
        const statements = sql
          .split(';')
          .map((statement) => statement.trim())
          .filter(Boolean);

        for (const statement of statements) {
          await connection.query(statement);
        }

        await connection.query(
          'INSERT INTO schema_migrations (name) VALUES (?)',
          [file]
        );
        await connection.commit();
        console.log(`Applied migration ${file}`);
      } catch (err) {
        await connection.rollback();
        throw err;
      }
    }
  } finally {
    connection.release();
  }
}

if (require.main === module) {
  runMigrations()
    .then(() => {
      console.log('Database migrations complete.');
      return pool.end();
    })
    .catch((err) => {
      console.error('Database migration failed:', err.message);
      process.exitCode = 1;
      return pool.end();
    });
}

module.exports = { runMigrations };
