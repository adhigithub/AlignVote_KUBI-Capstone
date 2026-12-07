// Puts votes on-chain: post the proposal's AI summary, make a ZK receipt, submit the vote.
import fs from "node:fs";
import { wallet, alignVote, networkFile, txLink, STATUS, fees } from "./chain.js";
import { makeReceipt, rulesHash, CHOICE } from "./zk.js";

const WEEK = 7 * 24 * 60 * 60;

/** Posts a proposal's agreed topic scores on-chain. Returns { id, endTime, txHash }. */
export async function postProposal(topicScores) {
  const contract = alignVote(wallet("AGENT_PRIVATE_KEY"));
  const endTime = Math.floor(Date.now() / 1000) + WEEK;
  const receipt = await (await contract.createProposal(topicScores, endTime, fees())).wait();
  const event = receipt.logs.map((l) => contract.interface.parseLog(l)).find((e) => e?.name === "ProposalCreated");
  return { id: Number(event.args.id), endTime, txHash: receipt.hash };
}

/**
 * Votes for one user with a ZK receipt.
 * user: { address, rules, salt }   choice: "YES" | "NO"
 */
export async function castForUser(user, proposalId, topicScores, choice) {
  const contract = alignVote(wallet("AGENT_PRIVATE_KEY"));
  const { proof, rulesHash: hash } = await makeReceipt({ rules: user.rules, salt: user.salt, topicScores, choice });
  const receipt = await (await contract.castVoteFor(user.address, proposalId, CHOICE[choice], proof, fees())).wait();
  return { txHash: receipt.hash, gasUsed: receipt.gasUsed, rulesHash: hash };
}

/** Can the agent vote for this user right now? (permission not expired + rules match what's on-chain) */
export async function canVoteFor(user) {
  const contract = alignVote(wallet("AGENT_PRIVATE_KEY"));
  const agent = wallet("AGENT_PRIVATE_KEY").address;
  const [perm, onChainHash] = await Promise.all([contract.permissions(user.address), contract.rulesHash(user.address)]);
  if (perm.agent.toLowerCase() !== agent.toLowerCase()) return { ok: false, why: "Agent is not turned on" };
  if (Number(perm.expiry) * 1000 < Date.now()) return { ok: false, why: "Agent permission expired" };
  if (onChainHash !== (await rulesHash(user.rules, user.salt))) return { ok: false, why: "Rules changed: save them again" };
  return { ok: true };
}

// ---------- Command-line version (uses rules.json + user.<network>.json from setup-user.js) ----------

function loadCliUser(rules) {
  const file = networkFile("user");
  if (!fs.existsSync(file)) throw new Error("No user set up yet. Run: node scripts/setup-user.js");
  return { ...JSON.parse(fs.readFileSync(file, "utf8")), rules };
}

export async function voteOnChain({ rules, topicScores, choice, log = console.log }) {
  const user = loadCliUser(rules);
  const check = await canVoteFor(user);
  if (!check.ok) {
    throw new Error(`${check.why}. Run setup again: node scripts/setup-user.js`);
  }

  const { id } = await postProposal(topicScores);
  log(`   ✔ Proposal #${id} posted on-chain with scores [${topicScores.join(", ")}]`);

  const t0 = Date.now();
  const { txHash, gasUsed } = await castForUser(user, id, topicScores, choice);
  log(`   ✔ ZK receipt made and vote accepted by the contract (${((Date.now() - t0) / 1000).toFixed(1)}s, gas ${gasUsed})`);

  const v = await alignVote(wallet("AGENT_PRIVATE_KEY")).votes(id, user.address);
  log(`   ✔ Status: ${STATUS[Number(v.status)]} (you can cancel within 24 hours)`);
  log(`   tx: ${txLink(txHash) || txHash}`);
  return { id, txHash };
}
