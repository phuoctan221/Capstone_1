import api from "./api";

// Used only if the server cannot be reached; the server values (backend/app/core/config.py) win.
export const DEFAULT_ASSESSMENT_RULES = Object.freeze({
  question_count: 20,
  pass_percent: 85,
  time_limit_minutes: 20,
  retry_cooldown_minutes: 15,
});

let cached = null;
let pending = null;

function normalize(data) {
  const rules = { ...DEFAULT_ASSESSMENT_RULES };
  for (const key of Object.keys(rules)) {
    const value = Number(data?.[key]);
    if (Number.isFinite(value) && value >= 0) rules[key] = value;
  }
  rules.pass_percent = Math.min(100, rules.pass_percent);
  return Object.freeze(rules);
}

/** Level-up test rules from GET /assessments/rules, fetched once and kept in memory. */
export function fetchAssessmentRules() {
  if (cached) return Promise.resolve(cached);
  if (!pending) {
    pending = api.get("/assessments/rules")
      .then(({ data }) => { cached = normalize(data); return cached; })
      .catch(() => DEFAULT_ASSESSMENT_RULES)
      .finally(() => { pending = null; });
  }
  return pending;
}

export function cachedAssessmentRules() {
  return cached || DEFAULT_ASSESSMENT_RULES;
}

/** How many correct answers reach the pass mark, e.g. 20 questions at 85% -> 17. */
export function requiredCorrect(total, passPercent) {
  return Math.ceil((Number(total) || 0) * (Number(passPercent) || 0) / 100);
}
