// Offline tests: no API keys needed. Fake AIs stand in for the real ones.
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkAgreement } from "../src/agreement.js";
import { decide } from "../src/decide.js";
import { readWithAll } from "../src/readers.js";
import { ScoresSchema, toArray } from "../src/topics.js";

const RULES = { Security: 5, Marketing: -3, DevGrants: 4, Treasury: 0, Governance: 0 };
const s = (Security, Marketing, DevGrants, Treasury, Governance) => ({
  Security, Marketing, DevGrants, Treasury, Governance, summary: "test",
});
const ok = (name, scores) => ({ name, ok: true, scores });

// ---------- Decision (your rules × proposal scores) ----------

test("example from AlignVote.md: $200K marketing + small audit → score -1 → ASK", () => {
  const d = decide(RULES, s(1, 2, 0, 0, 0));
  assert.equal(d.score, -1);
  assert.equal(d.vote, "ASK");
  assert.match(d.reason, /Leaning NO/);
});

test("security audit → YES", () => {
  const d = decide(RULES, s(2, 0, 0, 1, 0));
  assert.equal(d.score, 10);
  assert.equal(d.vote, "YES");
  assert.match(d.reason, /Security/);
});

test("big marketing campaign → NO (same inputs as the ZK circuit test)", () => {
  const d = decide(RULES, s(0, 2, 0, 1, 0));
  assert.equal(d.score, -6);
  assert.equal(d.vote, "NO");
});

test("close-call edges match the circuit: +2 and -2 ask, +3 and -3 vote", () => {
  const rules = { Security: 1, Marketing: -1, DevGrants: 3, Treasury: 0, Governance: 0 };
  assert.equal(decide(rules, s(2, 0, 0, 0, 0)).vote, "ASK"); // +2
  assert.equal(decide(rules, s(0, 2, 0, 0, 0)).vote, "ASK"); // -2
  assert.equal(decide(rules, s(0, 0, 1, 0, 0)).vote, "YES"); // +3
  assert.equal(decide(rules, s(0, 0, 1, 0, 0)).score, 3);
  assert.equal(decide({ ...rules, Marketing: -3 }, s(0, 1, 0, 0, 0)).vote, "NO"); // -3
});

test("proposal touching nothing you care about → ASK", () => {
  assert.equal(decide(RULES, s(0, 0, 0, 2, 2)).vote, "ASK");
});

// ---------- Agreement check ----------

test("3 AIs within 1 point → agreed, uses the middle value", () => {
  const r = checkAgreement([ok("A", s(1, 2, 0, 0, 0)), ok("B", s(2, 2, 0, 0, 0)), ok("C", s(1, 1, 0, 0, 0))]);
  assert.equal(r.agreed, true);
  assert.deepEqual(toArray(r.scores), [1, 2, 0, 0, 0]);
});

test("trick proposal: one AI says Security=2, another says 0 → flagged", () => {
  const r = checkAgreement([ok("A", s(2, 0, 0, 0, 0)), ok("B", s(0, 2, 0, 2, 0)), ok("C", s(0, 2, 0, 2, 0))]);
  assert.equal(r.agreed, false);
  assert.ok(r.problems.some((p) => p.includes("Security")));
  assert.ok(r.problems.some((p) => p.includes("Marketing")));
});

test("if any AI fails, don't vote automatically", () => {
  const r = checkAgreement([ok("A", s(1, 0, 0, 0, 0)), ok("B", s(1, 0, 0, 0, 0)), { name: "C", ok: false, error: "timeout" }]);
  assert.equal(r.agreed, false);
  assert.match(r.problems[0], /C could not read/);
});

// ---------- Running the readers ----------

test("readWithAll runs every AI and reports failures instead of crashing", async () => {
  const results = await readWithAll({ title: "x", body: "y" }, {
    Good: async () => s(1, 0, 0, 0, 0),
    Broken: async () => { throw new Error("bad key"); },
  });
  assert.deepEqual(results.map((r) => r.ok), [true, false]);
  assert.equal(results[1].error, "bad key");
});

test("score schema rejects out-of-range answers from an AI", () => {
  assert.throws(() => ScoresSchema.parse(s(3, 0, 0, 0, 0)));
  assert.throws(() => ScoresSchema.parse({ Security: 1 }));
});
