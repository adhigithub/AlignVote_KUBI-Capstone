// ZK receipt tests (offline, ~5 seconds).
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { rulesHash, makeReceipt, toWeights, closeZk } from "../src/zk.js";

const RULES = { Security: 5, Marketing: -3, DevGrants: 4, Treasury: 0, Governance: 0 };
after(closeZk);

test("rules hash matches the Noir circuit (same value as `nargo test --show-output`)", async () => {
  assert.equal(
    await rulesHash(RULES, "12345"),
    "0x1dc3894e77afd1051c23156c0a4c06055e6a75ae429de913ae1bce95653d9c03"
  );
});

test("rules -5..+5 are stored as 0..10", () => {
  assert.deepEqual(toWeights(RULES), [10, 2, 9, 5, 5]);
  assert.throws(() => toWeights({ ...RULES, Security: 6 }));
});

test("makes a receipt for the honest vote", async () => {
  const r = await makeReceipt({ rules: RULES, salt: "12345", topicScores: [0, 2, 0, 1, 0], choice: "NO" });
  assert.match(r.proof, /^0x[0-9a-f]+$/);
  assert.equal(r.publicInputs.length, 7); // rulesHash, 5 topic scores, choice
});

test("refuses to make a receipt for a flipped vote", async () => {
  await assert.rejects(
    makeReceipt({ rules: RULES, salt: "12345", topicScores: [0, 2, 0, 1, 0], choice: "YES" }),
    /does not follow these rules/
  );
});

test("refuses to make a receipt on a close call", async () => {
  // score -1: the agent must ask the user, so no receipt is possible
  await assert.rejects(makeReceipt({ rules: RULES, salt: "12345", topicScores: [1, 2, 0, 0, 0], choice: "NO" }));
});
