import api from "./axios";

/**
 * Upload a CV file (PDF or TXT) via multipart/form-data.
 * Returns { fileName, keywords }.
 * @param {File} file
 */
export async function uploadCvFile(file) {
  const form = new FormData();
  form.append("cv", file);
  const res = await api.post("/recommendations/cv", form, {
    headers: { "Content-Type": undefined }, // let Axios set multipart boundary
  });
  return res.data.data;
}

/**
 * Submit raw CV text for keyword extraction.
 * Returns { fileName, keywords }.
 * @param {string} cvText
 */
export async function submitCvText(cvText) {
  const res = await api.post("/recommendations/cv", { cvText });
  return res.data.data;
}

/**
 * Persist an edited keyword list.
 * Returns { fileName, keywords }.
 * @param {string[]} keywords
 */
export async function updateKeywords(keywords) {
  const res = await api.put("/recommendations/keywords", { keywords });
  return res.data.data;
}

/**
 * Fetch job recommendations for the authenticated user.
 * @param {{ keywords?: string, otherCompaniesOnly?: boolean, limit?: number }} params
 * @param {{ signal?: AbortSignal }} config
 */
export async function getRecommendations(params = {}, config = {}) {
  const res = await api.get("/recommendations", {
    params,
    signal: config.signal,
  });
  return res.data.data;
}
