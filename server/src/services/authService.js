const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');
const crypto = require('crypto');
const { pool } = require('../config/db');
const mailer = require('../utils/mailer');

const SALT_ROUNDS = 12;

/**
 * Register a new user.
 * @param {{ name: string, email: string, password: string }} data
 * @returns {{ token: string, user: object }}
 */
async function register({ name, email, password }) {
  // Check for duplicate email
  const [existing] = await pool.query(
    'SELECT id FROM users WHERE email = ?',
    [email]
  );
  if (existing.length > 0) {
    const err = new Error('An account with this email already exists');
    err.statusCode = 409;
    throw err;
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  const [result] = await pool.query(
    'INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)',
    [name, email, passwordHash]
  );

  const user = { id: result.insertId, name, email, tokenVersion: 0 };
  const token = signToken(user);
  return { token, user };
}

/**
 * Login with email + password.
 * @param {{ email: string, password: string }} data
 * @returns {{ token: string, user: object }}
 */
async function login({ email, password }) {
  const [rows] = await pool.query(
    'SELECT id, name, email, password_hash, token_version FROM users WHERE email = ?',
    [email]
  );

  if (rows.length === 0) {
    // Use a generic message to avoid email enumeration
    const err = new Error('Invalid email or password');
    err.statusCode = 401;
    throw err;
  }

  const dbUser = rows[0];
  const passwordMatch = await bcrypt.compare(password, dbUser.password_hash);

  if (!passwordMatch) {
    const err = new Error('Invalid email or password');
    err.statusCode = 401;
    throw err;
  }

  const user = {
    id: dbUser.id,
    name: dbUser.name,
    email: dbUser.email,
    tokenVersion: dbUser.token_version,
  };
  const token = signToken(user);
  return { token, user };
}

async function requestPasswordReset(email) {
  mailer.assertConfigured();

  const [rows] = await pool.query(
    'SELECT id, name, email FROM users WHERE email = ?',
    [email]
  );
  if (rows.length === 0) return;

  const user = rows[0];
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashResetToken(token);
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();
    await connection.query(
      'DELETE FROM password_reset_tokens WHERE user_id = ?',
      [user.id]
    );
    await connection.query(
      `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
       VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 15 MINUTE))`,
      [user.id, tokenHash]
    );
    await connection.commit();
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }

  try {
    await mailer.sendPasswordResetEmail(user, token);
  } catch (err) {
    console.error('Password reset email delivery failed:', err.message);
    try {
      await invalidateResetToken(tokenHash);
    } catch (cleanupErr) {
      console.error(
        'Unable to invalidate password reset token after email delivery failure:',
        cleanupErr.message
      );
    }
    const deliveryError = new Error(
      'Unable to send a password reset email right now. Please try again later.'
    );
    deliveryError.statusCode = 503;
    throw deliveryError;
  }
}

async function resetPassword({ token, password }) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();
    const [rows] = await connection.query(
      `SELECT id, user_id
       FROM password_reset_tokens
       WHERE token_hash = ?
         AND used_at IS NULL
         AND expires_at > UTC_TIMESTAMP()
       FOR UPDATE`,
      [hashResetToken(token)]
    );

    if (rows.length === 0) {
      const err = new Error('This password reset link is invalid or has expired.');
      err.statusCode = 400;
      throw err;
    }

    const resetToken = rows[0];
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    await connection.query(
      `UPDATE users
       SET password_hash = ?, token_version = token_version + 1
       WHERE id = ?`,
      [passwordHash, resetToken.user_id]
    );
    await connection.query(
      'UPDATE password_reset_tokens SET used_at = UTC_TIMESTAMP() WHERE id = ?',
      [resetToken.id]
    );
    await connection.query(
      'DELETE FROM password_reset_tokens WHERE user_id = ? AND id != ?',
      [resetToken.user_id, resetToken.id]
    );
    await connection.commit();
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

/**
 * Return current authenticated user by id.
 * @param {number} userId
 * @returns {object} user
 */
async function getMe(userId) {
  const [rows] = await pool.query(
    'SELECT id, name, email, created_at FROM users WHERE id = ?',
    [userId]
  );

  if (rows.length === 0) {
    const err = new Error('User not found');
    err.statusCode = 404;
    throw err;
  }

  return rows[0];
}

async function updateProfile(userId, { name, email }) {
  try {
    await pool.query(
      'UPDATE users SET name = ?, email = ? WHERE id = ?',
      [name, email, userId]
    );
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      const conflict = new Error('An account with this email already exists');
      conflict.statusCode = 409;
      throw conflict;
    }
    throw err;
  }

  return getMe(userId);
}

async function changePassword(userId, { currentPassword, password }) {
  const [rows] = await pool.query(
    'SELECT password_hash FROM users WHERE id = ?',
    [userId]
  );
  if (rows.length === 0) {
    const err = new Error('User not found');
    err.statusCode = 404;
    throw err;
  }

  const matches = await bcrypt.compare(currentPassword, rows[0].password_hash);
  if (!matches) {
    const err = new Error('Current password is incorrect');
    err.statusCode = 400;
    throw err;
  }

  if (password === currentPassword) {
    const err = new Error("New password can't be the same as your current password.");
    err.statusCode = 400;
    throw err;
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await connection.query(
      `UPDATE users
       SET password_hash = ?, token_version = token_version + 1
       WHERE id = ?`,
      [passwordHash, userId]
    );
    await connection.query(
      'DELETE FROM password_reset_tokens WHERE user_id = ?',
      [userId]
    );
    await connection.commit();
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

async function deleteAccount(userId, password) {
  const [rows] = await pool.query(
    'SELECT password_hash FROM users WHERE id = ?',
    [userId]
  );
  if (rows.length === 0) {
    const err = new Error('User not found');
    err.statusCode = 404;
    throw err;
  }

  const matches = await bcrypt.compare(password, rows[0].password_hash);
  if (!matches) {
    const err = new Error('Password is incorrect');
    err.statusCode = 400;
    throw err;
  }

  await pool.query('DELETE FROM users WHERE id = ?', [userId]);
}

// ── Private helper ────────────────────────────────────────────────────────────

function signToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      name: user.name,
      tokenVersion: user.tokenVersion,
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

function hashResetToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

async function invalidateResetToken(tokenHash) {
  await pool.query(
    'DELETE FROM password_reset_tokens WHERE token_hash = ? AND used_at IS NULL',
    [tokenHash]
  );
}

module.exports = {
  register,
  login,
  requestPasswordReset,
  resetPassword,
  getMe,
  updateProfile,
  changePassword,
  deleteAccount,
};
