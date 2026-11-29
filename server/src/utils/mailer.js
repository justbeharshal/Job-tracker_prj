const nodemailer = require('nodemailer');

function getSmtpConfig() {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM } = process.env;
  const port = Number(SMTP_PORT);

  if (!SMTP_HOST || !Number.isInteger(port) || port < 1 || port > 65535 || !SMTP_FROM) {
    const err = new Error('Password reset email is not configured on this server.');
    err.statusCode = 503;
    throw err;
  }

  if ((SMTP_USER && !SMTP_PASS) || (!SMTP_USER && SMTP_PASS)) {
    const err = new Error('Password reset email is not configured on this server.');
    err.statusCode = 503;
    throw err;
  }

  return {
    host: SMTP_HOST,
    port,
    secure: process.env.SMTP_SECURE === 'true',
    auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
    from: SMTP_FROM,
  };
}

function assertConfigured() {
  getSmtpConfig();
}

async function sendPasswordResetEmail(user, token) {
  const config = getSmtpConfig();
  const transport = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: config.auth,
  });
  const clientUrl = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, '');
  const resetUrl = `${clientUrl}/reset-password?token=${encodeURIComponent(token)}`;
  const safeName = escapeHtml(user.name);

  await transport.sendMail({
    from: config.from,
    to: user.email,
    subject: 'Reset your Job Tracker password',
    text: `Hi ${user.name},\n\nUse this link to reset your password. It expires in 15 minutes and can only be used once:\n\n${resetUrl}\n\nIf you did not request this, you can ignore this email.`,
    html: `<p>Hi ${safeName},</p><p>Use the link below to reset your Job Tracker password. It expires in 15 minutes and can only be used once.</p><p><a href="${resetUrl}">Reset your password</a></p><p>If you did not request this, you can ignore this email.</p>`,
  });
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

module.exports = { assertConfigured, sendPasswordResetEmail };
