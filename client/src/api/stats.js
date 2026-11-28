import api from './axios';

/**
 * Fetch dashboard statistics for the authenticated user.
 * @returns {Promise<object>}
 */
export async function getStats() {
  const res = await api.get('/stats');
  return res.data.data;
}
