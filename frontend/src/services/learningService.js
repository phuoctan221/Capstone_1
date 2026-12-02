import api from "./api";

const tzOffset = () => -new Date().getTimezoneOffset();

export async function fetchDueCards() {
  const { data } = await api.get("/learning/due");
  return data;
}

export async function reviewCard(vocabularyId, rating, reviewId) {
  const { data } = await api.post("/learning/review", {
    vocabulary_id: vocabularyId,
    rating,
    review_id: reviewId,
  });
  return data;
}

export async function fetchStats() {
  const { data } = await api.get("/learning/stats");
  return data;
}

export async function fetchDailyPlan() {
  const { data } = await api.get("/learning/daily", { params: { tz_offset: tzOffset() } });
  return data;
}

export async function fetchDashboard() {
  const { data } = await api.get("/learning/dashboard", { params: { tz_offset: tzOffset() } });
  return data;
}

/** Started words due on each of the next `days` local days. */
export async function fetchForecast(days = 7) {
  const { data } = await api.get("/learning/forecast", { params: { days, tz_offset: tzOffset() } });
  return data;
}

/** Started words with a skill under `threshold` (weakest first). */
export async function fetchAttention(limit = 8, threshold = 40) {
  const { data } = await api.get("/learning/attention", { params: { limit, threshold } });
  return data;
}

/** One word + this learner's Mastery/FSRS state. */
export async function fetchWordState(vocabularyId) {
  const { data } = await api.get(`/learning/words/${encodeURIComponent(vocabularyId)}`);
  return data;
}

// --- Learning sessions (server-generated exercises) ---------------------------

/**
 * @param {{lessonId?: string, unit?: number, skills?: string[], count?: number,
 *   vocabularyIds?: string[], exerciseItemIds?: string[]}} options
 */
export async function createSession({ lessonId, unit, skills, count, vocabularyIds, exerciseItemIds }) {
  const payload = {};
  if (lessonId) payload.lesson_id = lessonId;
  if (unit) payload.unit = unit;
  if (skills?.length) payload.skills = skills;
  if (count) payload.count = count;
  if (vocabularyIds?.length) payload.vocabulary_ids = vocabularyIds;
  if (exerciseItemIds?.length) payload.exercise_item_ids = exerciseItemIds;
  const { data } = await api.post("/learning/sessions", payload);
  return data;
}

export async function fetchSessionExercises(sessionId) {
  const { data } = await api.get(`/learning/sessions/${encodeURIComponent(sessionId)}/exercises`);
  return data;
}

export async function fetchSession(sessionId) {
  const { data } = await api.get(`/learning/sessions/${encodeURIComponent(sessionId)}`);
  return data;
}

/**
 * Submit one answer. Reuse the same `attemptId` when retrying after a network
 * error — the server returns the stored result instead of counting it twice.
 */
export async function submitSessionAnswer(sessionId, { exerciseItemId, answer, attemptId, responseTimeMs, hintUsed }) {
  const { data } = await api.post(`/learning/sessions/${encodeURIComponent(sessionId)}/answers`, {
    exercise_item_id: exerciseItemId,
    answer,
    attempt_id: attemptId,
    response_time_ms: Math.min(600000, Math.max(0, Math.round(responseTimeMs || 0))),
    hint_used: Boolean(hintUsed),
  });
  return data;
}

export async function requestHint(sessionId, exerciseItemId) {
  const { data } = await api.post(`/learning/sessions/${encodeURIComponent(sessionId)}/hint`, {
    exercise_item_id: exerciseItemId,
  });
  return data;
}

export async function finishSession(sessionId) {
  const { data } = await api.post(`/learning/sessions/${encodeURIComponent(sessionId)}/finish`);
  return data;
}
