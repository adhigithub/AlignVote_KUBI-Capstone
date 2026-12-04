import { TOPICS } from "./topics.js";

// Two AIs "disagree" on a topic if their scores differ by 2 (one says 0, another says 2).
// A difference of 1 ("a little" vs "a lot") is normal and allowed.
const MAX_SPREAD = 1;

/**
 * Checks whether the AIs agree on what a proposal is about.
 * Returns the agreed scores (the middle value of the 3) or the reasons it can't agree.
 */
export function checkAgreement(results) {
  const failed = results.filter((r) => !r.ok);
  if (failed.length > 0) {
    return {
      agreed: false,
      why: "failed",
      problems: failed.map((r) => `${r.name} could not read the proposal (${r.error})`),
    };
  }

  const problems = [];
  const scores = {};
  for (const topic of TOPICS) {
    const values = results.map((r) => r.scores[topic]);
    if (Math.max(...values) - Math.min(...values) > MAX_SPREAD) {
      const detail = results.map((r) => `${r.name}=${r.scores[topic]}`).join(", ");
      problems.push(`AIs disagree on ${topic}: ${detail}`);
    }
    scores[topic] = median(values);
  }

  return problems.length === 0 ? { agreed: true, scores } : { agreed: false, why: "disagree", problems };
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}
