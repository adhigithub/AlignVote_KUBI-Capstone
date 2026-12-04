// Puts a vote on-chain: post the proposal's AI summary, make a ZK receipt, submit the vote.
import fs from "node:fs";
import { wallet, alignVote, networkFile, txLink, STATUS } from "./chain.js";
import { makeReceipt, rulesHash, CHOICE } from "./zk.js";

const WEEK = 7 * 24 * 60 * 60;

function loadUser() {
  const file = networkFile("user");
  if (!fs.existsSync(file)) throw new Error("No user set up yet. Run: node scripts/setup-user.js");
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

/**
 * topicScores: [Security, Marketing, DevGrants, Treasury, Governance], each 0..2
 * choice: "YES" or "NO"
 */
export async function voteOnChain({ rules, topicScores, choice, log = console.log }) {
  const user = loadUser();
  const agent = wallet("AGENT_PRIVATE_KEY");
  const contract = alignVote(agent); // the AGENT signs these transactions

  // Make sure the rules on this computer still match what the user sealed on-chain
  const onChain = await contract.rulesHash(user.address);
  if (onChain !== (await rulesHash(rules, user.salt))) {
    throw new Error("rules.json changed since setup. Run setup again: node scripts/setup-user.js");
  }

  // 1. Post the proposal + its AI summary publicly, before voting
  const end = Math.floor(Date.now() / 1000) + WEEK;
  const created = await (await contract.createProposal(topicScores, end)).wait();
  const id = contract.interface.parseLog(created.logs.find((l) => contract.interface.parseLog(l))).args.id;
  log(`   ✔ Proposal #${id} posted on-chain with scores [${topicScores.join(", ")}]`);

  // 2. Make the ZK receipt (the user's rules stay secret)
  const t0 = Date.now();
  const { proof } = await makeReceipt({ rules, salt: user.salt, topicScores, choice });
  log(`   ✔ ZK receipt made (${((Date.now() - t0) / 1000).toFixed(1)}s)`);

  // 3. Submit the vote; the contract checks permission + receipt
  const tx = await contract.castVoteFor(user.address, id, CHOICE[choice], proof);
  const receipt = await tx.wait();
  const v = await contract.votes(id, user.address);
  log(`   ✔ Vote accepted by the contract. Gas used: ${receipt.gasUsed}`);
  log(`   ✔ Status: ${STATUS[Number(v.status)]} (you can cancel within 24 hours)`);
  log(`   tx: ${txLink(receipt.hash) || receipt.hash}`);
  return { id, txHash: receipt.hash };
}
