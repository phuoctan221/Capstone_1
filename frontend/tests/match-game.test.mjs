// Run with: node --test tests/match-game.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { pickRound } from "../src/utils/matchGame.js";

const NOW = Date.parse("2026-06-01T00:00:00Z");
const word = (id, extra = {}) => ({ id, word: id, meaning: `nghĩa ${id}`, due_at: "2027-01-01T00:00:00Z", wrong: 0, mastery: 90, ...extra });
const many = (prefix, count, extra) => Array.from({ length: count }, (_, i) => word(`${prefix}${i}`, extra));
const due = many("due", 5, { due_at: "2026-01-01T00:00:00Z" });
const weak = many("weak", 5, { wrong: 4, mastery: 20 });
const rest = many("rest", 20);
const count = (round, prefix) => round.filter((item) => item.id.startsWith(prefix)).length;

test("a round has 3 due, 3 weak and 2 other words", () => {
  for (let i = 0; i < 50; i += 1) {
    const round = pickRound([...due, ...weak, ...rest], [], NOW);
    assert.equal(round.length, 8);
    assert.equal(new Set(round.map((item) => item.id)).size, 8);
    assert.equal(count(round, "due"), 3);
    assert.equal(count(round, "weak"), 3);
    assert.equal(count(round, "rest"), 2);
  }
});

test("words from the previous round are left out when enough others exist", () => {
  const pool = [...due, ...weak, ...rest];
  const first = pickRound(pool, [], NOW).map((item) => item.id);
  const second = pickRound(pool, first, NOW);
  assert.ok(second.every((item) => !first.includes(item.id)));
});

test("missing groups and small pools are filled from what is left", () => {
  assert.equal(pickRound(rest, [], NOW).length, 8);
  const five = many("x", 5);
  assert.equal(pickRound(five, five.map((item) => item.id), NOW).length, 5);
  assert.equal(pickRound(many("y", 9), ["y0", "y1", "y2"], NOW).length, 8);
});
