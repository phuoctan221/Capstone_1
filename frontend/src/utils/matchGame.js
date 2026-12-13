export const PAIR_COUNT = 8;
export const MIN_PAIRS = 4;
export const ROUND_MS = 60000;
export const PENALTY_MS = 3000;

export const SAMPLE_WORDS = [
  ["journey", "chuyến hành trình"], ["ticket", "vé"], ["discover", "khám phá"], ["village", "ngôi làng"],
  ["friendly", "thân thiện"], ["share", "chia sẻ"], ["memory", "kỷ niệm"], ["invite", "mời"],
].map(([word, meaning]) => ({ id: `sample-${word}`, word, meaning }));

export function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

const PRIORITY_QUOTA = 3; // words taken from each priority group (due, weak)
const PRIORITY_SHORTLIST = 10; // random pick among the most urgent, so rounds differ
const WEAK_MASTERY = 80;

/**
 * Picks a round: 3 words due for review (most overdue first), 3 weak words
 * (most mistakes, low mastery) and the rest at random. Words from the previous
 * round are only reused when there are not enough others.
 */
export function pickRound(pool, previousIds = [], now = Date.now()) {
  const previous = new Set(previousIds);
  const fresh = pool.filter((item) => !previous.has(item.id));
  const chosen = new Map();
  const take = (candidates, limit) => {
    shuffle(candidates.filter((item) => !chosen.has(item.id)))
      .slice(0, Math.max(0, Math.min(limit, PAIR_COUNT - chosen.size)))
      .forEach((item) => chosen.set(item.id, item));
  };
  const shortlist = (items, compare) => items.filter((item) => !chosen.has(item.id)).sort(compare).slice(0, PRIORITY_SHORTLIST);

  const due = fresh.filter((item) => item.due_at && Date.parse(item.due_at) <= now);
  take(shortlist(due, (a, b) => Date.parse(a.due_at) - Date.parse(b.due_at)), PRIORITY_QUOTA);
  const weak = fresh.filter((item) => item.wrong > 0 && item.mastery < WEAK_MASTERY);
  take(shortlist(weak, (a, b) => b.wrong - a.wrong || a.mastery - b.mastery), PRIORITY_QUOTA);
  // The other slots go to words outside both groups, so the 3-3-2 mix holds.
  take(fresh.filter((item) => !due.includes(item) && !weak.includes(item)), PAIR_COUNT);
  take(fresh, PAIR_COUNT);
  take(pool, PAIR_COUNT);
  return [...chosen.values()];
}

/** Words usable in a round: both sides present and no duplicate word or meaning (would be ambiguous). */
export function usableWords(words) {
  const seenWords = new Set();
  const seenMeanings = new Set();
  return (words || []).filter((item) => {
    const word = String(item.word || "").trim().toLowerCase();
    const meaning = String(item.meaning || "").trim().toLowerCase();
    if (!word || !meaning || seenWords.has(word) || seenMeanings.has(meaning)) return false;
    seenWords.add(word);
    seenMeanings.add(meaning);
    return true;
  });
}

const bestKey = (userId) => `sv-match-best:${userId || "guest"}`;

export function readBest(userId) {
  try { return JSON.parse(localStorage.getItem(bestKey(userId))); } catch { return null; }
}

/** Keeps the better result: higher matched ratio first, then the shorter time. */
export function saveBest(userId, result) {
  const best = readBest(userId);
  const ratio = result.matched / result.total;
  const bestRatio = best ? best.matched / best.total : -1;
  const better = result.matched > 0 && (ratio > bestRatio || (ratio === bestRatio && result.seconds < best.seconds));
  if (!better) return false;
  try { localStorage.setItem(bestKey(userId), JSON.stringify(result)); } catch { /* storage unavailable */ }
  return true;
}
