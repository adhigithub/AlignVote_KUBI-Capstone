// The agent's job, for every user who turned it on:
// new proposal → AI reads → post summary on-chain → decide → ZK receipt → vote.
import { readWithAll, activeReaders } from "./readers.js";
import { checkAgreement } from "./agreement.js";
import { decide } from "./decide.js";
import { TOPICS, toArray } from "./topics.js";
import { postProposal, castForUser, canVoteFor } from "./vote.js";
import * as store from "./store.js";

let running = false;

/**
 * proposals: raw proposals ({ id?, title, body, space? }) from Snapshot or example files.
 * Returns a short log of what happened.
 */
export async function runAgent(proposals, log = console.log) {
  if (running) throw new Error("The agent is already running. Try again in a moment.");
  running = true;
  try {
    for (const raw of proposals) await addProposal(raw, log);
    await voteForEveryone(log);
  } finally {
    running = false;
  }
}

function keyOf(raw) {
  if (raw.key) return raw.key; // proposals sent by a DAO site, e.g. "kubi:1-0x..."
  return raw.id ? `snapshot:${raw.id}` : `title:${raw.title}`;
}

async function addProposal(raw, log) {
  const key = keyOf(raw);
  if (store.load().proposals.some((p) => p.key === key)) {
    log(`Already read: ${raw.title}`);
    return;
  }
  log(`Reading: ${raw.title}`);

  const results = await readWithAll(raw, activeReaders());
  const check = checkAgreement(results);
  const ok = results.filter((r) => r.ok);
  if (ok.length === 0) {
    log(`  ✖ No AI could read it: ${check.problems.join("; ")}`);
    return; // nothing to post; try again next run
  }

  // Post the summary on-chain even if the AIs disagree, so users can still vote themselves.
  const scores = check.agreed ? check.scores : medianScores(ok);
  const { id, endTime, txHash } = await postProposal(toArray(scores));
  log(`  ✔ Posted on-chain as proposal #${id}${check.agreed ? "" : " (AIs disagree: no automatic votes)"}`);

  store.update((d) => {
    d.proposals.push({
      id,
      key,
      dao: raw.dao || raw.space?.name || raw.space?.id || "Example",
      title: raw.title,
      body: (raw.body || "").slice(0, 2000),
      endsAt: endTime * 1000,
      reads: results.map((r) => (r.ok ? { model: r.name, scores: r.scores, summary: r.scores.summary } : { model: r.name, error: r.error })),
      consensus: check.agreed,
      problems: check.problems || [],
      scores: toArray(scores),
      txHash,
    });
  });
}

/** Makes a decision for every (user, proposal) pair that doesn't have one yet, and votes if allowed. */
async function voteForEveryone(log) {
  const { users, proposals, decisions } = store.load();

  for (const [address, u] of Object.entries(users)) {
    const user = { address, ...u };
    const eligibility = await canVoteFor(user);

    for (const p of proposals) {
      const prev = decisions.find((d) => d.user === address && d.proposalId === p.id);
      if (prev && !["waiting", "failed"].includes(prev.status)) continue; // already handled
      if (p.endsAt < Date.now()) continue;

      const scores = Object.fromEntries(TOPICS.map((t, i) => [t, p.scores[i]]));
      const d = decide(user.rules, scores);
      const decision = { proposalId: p.id, user: address, vote: d.vote, score: d.score, reason: d.reason, at: Date.now() };

      if (!p.consensus) {
        Object.assign(decision, { vote: "ASK", status: "ask", reason: "The AIs disagree about what this proposal does. It could be a trick, so you decide." });
      } else if (d.vote === "ASK") {
        decision.status = "ask";
      } else if (!eligibility.ok) {
        Object.assign(decision, { status: "waiting", note: eligibility.why });
      } else {
        try {
          const { txHash } = await castForUser(user, p.id, p.scores, d.vote);
          Object.assign(decision, { status: "voted", txHash });
          log(`  ✔ Voted ${d.vote} on #${p.id} for ${short(address)} with a ZK receipt`);
        } catch (e) {
          Object.assign(decision, { status: "failed", note: e.shortMessage || e.message });
          log(`  ✖ Vote on #${p.id} for ${short(address)} failed: ${decision.note}`);
        }
      }

      store.update((data) => {
        data.decisions = data.decisions.filter((x) => !(x.user === address && x.proposalId === p.id));
        data.decisions.push(decision);
      });
    }
  }
}

function medianScores(results) {
  return Object.fromEntries(
    TOPICS.map((t) => {
      const v = results.map((r) => r.scores[t]).sort((a, b) => a - b);
      return [t, v[Math.floor(v.length / 2)]];
    })
  );
}

const short = (a) => `${a.slice(0, 6)}…${a.slice(-4)}`;
