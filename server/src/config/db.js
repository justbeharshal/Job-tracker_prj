const fs = require('fs');
const mysql = require('mysql2/promise');

function buildSslConfig() {
  if (process.env.DB_CA_CERT) {
    return {
      ca: process.env.DB_CA_CERT.replace(/\\n/g, '\n'),
      rejectUnauthorized: true,
    };
  }
  if (process.env.DB_CA_PATH) {
    return {
      ca: fs.readFileSync(process.env.DB_CA_PATH, 'utf8'),
      rejectUnauthorized: true,
    };
  }
  if (process.env.DB_SSL === 'true') {
    return { rejectUnauthorized: false };
  }
  return undefined;
}

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  ssl: buildSslConfig(),
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  timezone: '+00:00',
});

pool.on('connection', (connection) => {
  connection.query("SET SESSION time_zone = '+00:00'", (err) => {
    if (err) {
      console.error('❌ Failed to set MySQL session timezone to UTC:', err.message);
      connection.destroy();
    }
  });
});

/**
 * Test the DB connection on startup and log the result.
 * Does not throw — the app will crash later if queries fail.
 */
async function connectDB() {
  try {
    const conn = await pool.getConnection();
    console.log(`✅ MySQL connected — host: ${process.env.DB_HOST}, db: ${process.env.DB_NAME}`);
    conn.release();
  } catch (err) {
    console.error('❌ MySQL connection failed:', err.message);
    process.exit(1);
  }
}

module.exports = { pool, connectDB };
