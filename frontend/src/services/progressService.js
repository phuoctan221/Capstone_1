import api from "./api";

export async function fetchMasterySummary() {
  const { data } = await api.get("/progress/mastery");
  return data;
}

export async function fetchProgressHistory() {
  const { data } = await api.get("/progress/history");
  return data;
}

export async function fetchProgressSummary() {
  const { data } = await api.get("/progress/summary");
  return data;
}

/**
 * Filtered, paged answer history.
 * @param {{limit?: number, skip?: number, skill?: string, result?: 'correct'|'wrong',
 *   domain?: string, dateFrom?: string, dateTo?: string, sessionId?: string}} params
 */
export async function fetchAnswerHistory({ limit = 20, skip = 0, skill, result, domain, dateFrom, dateTo, sessionId } = {}) {
  const params = { type: "answer", limit, skip };
  if (skill) params.skill = skill;
  if (result) params.result = result;
  if (domain) params.domain = domain;
  if (dateFrom) params.date_from = dateFrom;
  if (dateTo) params.date_to = dateTo;
  if (sessionId) params.session_id = sessionId;
  const { data } = await api.get("/progress/history", { params });
  return data;
}

/** Per-day answers/reviews and per-skill averages. */
export async function fetchTimeline(days = 30) {
  const { data } = await api.get("/progress/timeline", {
    params: { days, tz_offset: -new Date().getTimezoneOffset() },
  });
  return data;
}
