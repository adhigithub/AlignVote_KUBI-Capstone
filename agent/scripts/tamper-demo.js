// Demo scene 4: a dishonest agent tries to flip a vote. The contract rejects it.
//   node scripts/tamper-demo.js
import fs from "node:fs";
import path from "node:path";
import { wallet, alignVote, networkFile, ROOT } from "../src/chain.js";
import { makeReceipt, CHOICE, closeZk } from "../src/zk.js";

if (fs.existsSync(path.join(ROOT, ".env"))) process.loadEnvFile(path.join(ROOT, ".env"));

const rules = JSON.parse(fs.readFileSync(path.join(ROOT, "rules.json"), "utf8"));
const user = JSON.parse(fs.readFileSync(networkFile("user"), "utf8"));
const contract = alignVote(wallet("AGENT_PRIVATE_KEY"));

// A marketing-heavy proposal: the user's rules say NO
const scores = [0, 2, 0, 1, 0];
await (await contract.createProposal(scores, Math.floor(Date.now() / 1000) + 86400)).wait();
const id = await contract.proposalCount();
console.log(`Proposal #${id}: mostly marketing → your rules say NO\n`);

// Attempt 1: ask the circuit to prove YES
console.log("Attempt 1: make a receipt for YES...");
try {
  await makeReceipt({ rules, salt: user.salt, topicScores: scores, choice: "YES" });
  console.log("   ❗ unexpected: receipt made");
} catch (e) {
  console.log(`   ❌ ${e.message}`);
}

// Attempt 2: make an honest NO receipt, then submit it as YES
console.log("\nAttempt 2: make an honest NO receipt, but submit the vote as YES...");
const { proof } = await makeReceipt({ rules, salt: user.salt, topicScores: scores, choice: "NO" });
try {
  await (await contract.castVoteFor(user.address, id, CHOICE.YES, proof)).wait();
  console.log("   ❗ unexpected: vote accepted");
} catch (e) {
  console.log(`   ❌ Contract rejected the vote (${e.shortMessage || e.message})`);
}

console.log("\nThe agent can only cast the vote your rules allow.");
await closeZk();
