import api from './axios';

/**
 * Fetch applications for the authenticated user.
 * @param {{ page?: number, limit?: number, status?: string, q?: string, sort?: string }} params
 */
export async function getApplications(params = {}) {
  const res = await api.get('/applications', { params });
  return res.data.data;
}

/**
 * Create an application for the authenticated user.
 * @param {{ company: string, role: string, location?: string | null, jobUrl?: string | null, salary?: string | null, status?: string, appliedOn?: string | null, followUpOn?: string | null }} data
 * @returns {Promise<object>}
 */
export async function createApplication(data) {
  const res = await api.post('/applications', data);
  return res.data.data;
}
