import { TOPICS } from "./topics.js";

// Same rule as the ZK circuit: YES only above +2, NO only below -2, otherwise ask the user.
export const CLOSE_CALL = 2;

/**
 * rules:  your topic scores, -5..+5   e.g. { Security: 5, Marketing: -3, ... }
 * scores: proposal topic scores, 0..2 e.g. { Security: 1, Marketing: 2, ... }
 */
export function decide(rules, scores) {
  let total = 0;
  const parts = [];
  for (const t of TOPICS) {
    const points = (rules[t] ?? 0) * scores[t];
    total += points;
    if (points !== 0) parts.push({ topic: t, points });
  }

  const vote = total > CLOSE_CALL ? "YES" : total < -CLOSE_CALL ? "NO" : "ASK";
  return { vote, score: total, reason: explain(vote, total, parts) };
}

function explain(vote, total, parts) {
  if (parts.length === 0) return "This proposal doesn't touch any topic you care about, so you should decide.";

  parts.sort((a, b) => Math.abs(b.points) - Math.abs(a.points));
  const why = parts
    .map((p) => `${p.topic} ${p.points > 0 ? "+" : ""}${p.points}`)
    .join(", ");

  if (vote === "ASK") {
    const lean = total > 0 ? "Leaning YES" : total < 0 ? "Leaning NO" : "No lean";
    return `${lean} (score ${total}: ${why}). This is a close call, so you decide.`;
  }
  const main = parts[0];
  const verb = main.points > 0 ? "you support" : "you oppose";
  return `Score ${total} (${why}). Mostly because it involves ${main.topic}, which ${verb}.`;
}
