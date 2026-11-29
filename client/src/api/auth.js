import api from './axios';

/**
 * Register a new account.
 * @param {{ name: string, email: string, password: string }} data
 * @returns {{ token: string, user: object }}
 */
export async function register(data) {
  const res = await api.post('/auth/register', data);
  return res.data.data; // { token, user }
}

/**
 * Login with email + password.
 * @param {{ email: string, password: string }} data
 * @returns {{ token: string, user: object }}
 */
export async function login(data) {
  const res = await api.post('/auth/login', data);
  return res.data.data; // { token, user }
}

/**
 * Request a password reset email.
 * @param {string} email
 */
export async function requestPasswordReset(email) {
  const res = await api.post('/auth/forgot-password', { email });
  return res.data;
}

/**
 * Set a new password using a password reset token.
 * @param {{ token: string, password: string }} data
 */
export async function resetPassword(data) {
  const res = await api.post('/auth/reset-password', data);
  return res.data;
}

/**
 * Update the current user's name and email.
 * @param {{ name: string, email: string }} data
 */
export async function updateProfile(data) {
  const res = await api.patch('/auth/profile', data);
  return res.data.data.user;
}

/**
 * Change the current user's password.
 * @param {{ currentPassword: string, password: string }} data
 */
export async function changePassword(data) {
  const res = await api.post('/auth/change-password', data);
  return res.data;
}

/**
 * Permanently delete the current user's account.
 * @param {{ password: string }} data
 */
export async function deleteAccount(data) {
  const res = await api.delete('/auth/account', { data });
  return res.data;
}

/**
 * Fetch the currently authenticated user.
 * @returns {{ user: object }}
 */
export async function getMe() {
  const res = await api.get('/auth/me');
  return res.data.data; // { user }
}
