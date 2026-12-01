import api from './axios';

/**
 * Fetch applications for the authenticated user.
 * @param {{ page?: number, limit?: number, status?: string, q?: string, sort?: string, filter?: string }} params
 * @param {{ signal?: AbortSignal }} [config]
 */
export async function getApplications(params = {}, config = {}) {
  const res = await api.get('/applications', { params, signal: config.signal });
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

/**
 * Fetch one application by ID.
 */
export async function getApplicationById(id) {
  const res = await api.get(`/applications/${id}`);
  return res.data.data;
}

/**
 * Update an application by ID.
 */
export async function updateApplication(id, data) {
  const res = await api.put(`/applications/${id}`, data);
  return res.data.data;
}

/**
 * Update an application's status.
 */
export async function updateApplicationStatus(id, status) {
  const res = await api.patch(`/applications/${id}/status`, { status });
  return res.data.data;
}

/**
 * Delete an application by ID.
 */
export async function deleteApplication(id) {
  const res = await api.delete(`/applications/${id}`);
  return res.data.data;
}

/**
 * Add a note to an application.
 */
export async function addNote(id, content) {
  const res = await api.post(`/applications/${id}/notes`, { content });
  return res.data.data.note;
}

/**
 * Delete a note by ID.
 */
export async function deleteNote(noteId) {
  const res = await api.delete(`/notes/${noteId}`);
  return res.data.data;
}
