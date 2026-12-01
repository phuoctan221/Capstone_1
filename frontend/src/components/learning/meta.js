import { Briefcase, Cpu, Globe } from "lucide-react";

/**
 * Display metadata for skills, domains, CEFR and FSRS ratings.
 * Labels only — no grading or scheduling logic lives in the client.
 */

/** Always rendered in this order (brief §3.2 SkillStrip). */
export const SKILL_ORDER = ["meaning", "spelling", "context"];

export const SKILL_META = {
  meaning: { id: "meaning", label: "Nghĩa", format: "Trắc nghiệm nghĩa", tone: "meaning", practice: "Luyện nghĩa" },
  spelling: { id: "spelling", label: "Chính tả", format: "Gõ lại từ", tone: "spelling", practice: "Luyện chính tả" },
  context: {
    id: "context",
    label: "Ngữ cảnh",
    format: "Điền vào chỗ trống",
    tone: "context",
    practice: "Luyện ngữ cảnh",
  },
};

export const ERROR_TYPE_LABEL = {
  meaning_error: "Lỗi nghĩa",
  spelling_error: "Lỗi chính tả",
  context_error: "Lỗi ngữ cảnh",
};

export const DOMAIN_ORDER = ["general", "technology", "business"];

export const DOMAIN_META = {
  general: { id: "general", label: "Tiếng Anh tổng quát", short: "Tổng quát", tone: "domain-general", icon: Globe },
  technology: { id: "technology", label: "Công nghệ thông tin", short: "CNTT", tone: "domain-tech", icon: Cpu },
  business: { id: "business", label: "Tiếng Anh thương mại", short: "Thương mại", tone: "domain-biz", icon: Briefcase },
};

const DOMAIN_ALIASES = {
  it: "technology",
  tech: "technology",
  "information-technology": "technology",
  biz: "business",
};

/** Map any stored topic/domain value to one of the three MVP domains (or null). */
export function domainMeta(value) {
  const key = String(value || "")
    .trim()
    .toLowerCase();
  return DOMAIN_META[DOMAIN_ALIASES[key] || key] || null;
}

export const CEFR_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];

export const CEFR_LABEL = {
  A1: "Mới bắt đầu",
  A2: "Sơ cấp",
  B1: "Trung cấp",
  B2: "Trung cấp cao",
  C1: "Nâng cao",
  C2: "Thành thạo",
};

/** FSRS ratings 1–4 (fsrs 6.3.2). */
export const RATINGS = [
  { value: 1, label: "Lại", tone: "again", hint: "Quên hẳn" },
  { value: 2, label: "Khó", tone: "hard", hint: "Nhớ chật vật" },
  { value: 3, label: "Tốt", tone: "good", hint: "Nhớ được" },
  { value: 4, label: "Dễ", tone: "easy", hint: "Nhớ ngay" },
];

/**
 * Fallback mastered threshold for display when the API does not send one
 * (backend `MASTERY_THRESHOLD`, default 80). Prefer `threshold` from the API.
 */
export const DEFAULT_MASTERED_THRESHOLD = 80;

/** Skill with the lowest score (ties keep SKILL_ORDER). Null when no scores. */
export function weakestSkill(mastery) {
  if (!mastery) return null;
  let weakest = null;
  for (const skill of SKILL_ORDER) {
    const value = Number(mastery[skill]);
    if (!Number.isFinite(value)) continue;
    if (weakest === null || value < Number(mastery[weakest])) weakest = skill;
  }
  return weakest;
}

export const WORD_STATUS = {
  new: { label: "Chưa học", tone: "neutral" },
  learning: { label: "Đang học", tone: "info" },
  due: { label: "Đến hạn", tone: "warn" },
  mastered: { label: "Thành thạo", tone: "ok" },
};
