const jwt = require('jsonwebtoken');
const { sendError } = require('../utils/response');
const { pool } = require('../config/db');

/**
 * Verifies the JWT from the Authorization header.
 * On success: attaches req.user = { id, email, name } and calls next().
 * On failure: responds with 401.
 */
async function authMiddleware(req, res, next) {
  const authHeader = req.headers['authorization'];

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return sendError(res, 'No token provided', 401);
  }

  const token = authHeader.split(' ')[1];

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return sendError(res, 'Token expired, please log in again', 401);
    }
    return sendError(res, 'Invalid token', 401);
  }

  if (
    !Object.prototype.hasOwnProperty.call(decoded, 'tokenVersion') ||
    !Number.isInteger(decoded.tokenVersion)
  ) {
    return sendError(res, 'Invalid token', 401);
  }

  try {
    const [rows] = await pool.query(
      'SELECT id, name, email, token_version FROM users WHERE id = ?',
      [decoded.id]
    );

    if (
      rows.length === 0 ||
      Number(decoded.tokenVersion) !== Number(rows[0].token_version)
    ) {
      return sendError(res, 'Invalid token', 401);
    }

    req.user = {
      id: rows[0].id,
      email: rows[0].email,
      name: rows[0].name,
    };
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = authMiddleware;
