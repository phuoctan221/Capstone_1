/** Helpers for showing answers — display only, grading always happens on the server. */

export function normalize(value) {
  return String(value ?? "")
    .trim()
    .toLocaleLowerCase("vi")
    .replace(/\s+/g, " ");
}

/**
 * Split typed vs correct text into same/changed segments using the common prefix
 * and suffix (enough to point at the wrong letters in a single word).
 * @returns {{ typed: Array<{text: string, changed: boolean}>, correct: Array<{text: string, changed: boolean}> }}
 */
export function diffText(typed, correct) {
  const a = String(typed ?? "");
  const b = String(correct ?? "");
  let start = 0;
  while (start < a.length && start < b.length && a[start].toLowerCase() === b[start].toLowerCase()) start += 1;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1].toLowerCase() === b[endB - 1].toLowerCase()) {
    endA -= 1;
    endB -= 1;
  }
  const parts = (text, from, to) =>
    [
      { text: text.slice(0, from), changed: false },
      { text: text.slice(from, to), changed: true },
      { text: text.slice(to), changed: false },
    ].filter((part) => part.text);
  return { typed: parts(a, start, endA), correct: parts(b, start, endB) };
}

/** Levenshtein distance (small strings only). */
export function editDistance(a, b) {
  const s = normalize(a);
  const t = normalize(b);
  const row = Array.from({ length: t.length + 1 }, (_, i) => i);
  for (let i = 1; i <= s.length; i += 1) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= t.length; j += 1) {
      const temp = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (s[i - 1] === t[j - 1] ? 0 : 1));
      previous = temp;
    }
  }
  return row[t.length];
}

/** Split a cloze sentence ("… ____ …") into before/after parts. */
export function splitCloze(cloze) {
  const text = String(cloze || "");
  const match = /_{3,}/.exec(text);
  if (!match) return { before: text, after: "" };
  return { before: text.slice(0, match.index), after: text.slice(match.index + match[0].length) };
}

/** Headword for a meaning item: explicit field, else the quoted word in the prompt. */
export function promptWord(exercise) {
  if (exercise?.word) return exercise.word;
  const match = /"([^"]+)"/.exec(exercise?.prompt || "");
  return match ? match[1] : "";
}
