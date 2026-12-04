// AlignVote agent: proposal in → AI scores it → YES / NO / ASK → (optional) verified vote on-chain.
//
//   node src/index.js --file examples/normal.json       a saved example proposal
//   node src/index.js --space uniswapgovernance.eth     latest real proposal from a DAO on Snapshot
//   node src/index.js --id 0xabc...                     one Snapshot proposal by id
//   add --vote to put the vote on-chain with a ZK receipt (see README for setup)
//   add --scores 0,2,0,1,0 to skip the AI and use these topic scores
//   add --no-ai to just fetch and print the proposal (no API keys needed)
import fs from "node:fs";
import { parseArgs } from "node:util";
import { getProposal, getProposals } from "./snapshot.js";
import { readWithAll, activeReaders } from "./readers.js";
import { checkAgreement } from "./agreement.js";
import { decide } from "./decide.js";
import { TOPICS, toArray } from "./topics.js";
import { voteOnChain } from "./vote.js";
import { closeZk } from "./zk.js";

if (fs.existsSync(".env")) process.loadEnvFile(".env");

const { values: args } = parseArgs({
  options: {
    file: { type: "string" },
    space: { type: "string" },
    id: { type: "string" },
    rules: { type: "string", default: "rules.json" },
    "no-ai": { type: "boolean", default: false },
    vote: { type: "boolean", default: false },
    scores: { type: "string" },
  },
});

async function loadProposal() {
  if (args.file) return JSON.parse(fs.readFileSync(args.file, "utf8"));
  if (args.id) return getProposal(args.id);
  if (args.space) return (await getProposals(args.space, 1))[0];
  throw new Error("Give --file, --space, or --id");
}

async function main() {
  const proposal = await loadProposal();
  if (!proposal) throw new Error("No proposal found");
  console.log(`\n📄 ${proposal.title}`);
  if (proposal.space) console.log(`   from ${proposal.space.name || proposal.space.id}`);
  if (args["no-ai"]) {
    console.log(`\n${(proposal.body || "").slice(0, 600)}...\n`);
    return;
  }

  const rules = JSON.parse(fs.readFileSync(args.rules, "utf8"));

  const check = args.scores ? givenScores(args.scores) : await askAIs(proposal);
  if (!check) return;

  const d = decide(rules, check.scores);
  const icon = { YES: "👍", NO: "👎", ASK: "🙋" }[d.vote];
  console.log(`\n${icon} ${d.vote === "ASK" ? "ASK YOU" : d.vote}: ${d.reason}`);

  if (!args.vote) {
    console.log("\n   (add --vote to put this vote on-chain)\n");
  } else if (d.vote === "ASK") {
    console.log("\n   Close call, so the agent will NOT vote. You decide.\n");
  } else {
    console.log("\n⛓️  Voting on-chain...");
    await voteOnChain({ rules, topicScores: toArray(check.scores), choice: d.vote });
    console.log();
  }
}

/** --scores 0,2,0,1,0 → same shape as an AI answer */
function givenScores(text) {
  const nums = text.split(",").map(Number);
  if (nums.length !== TOPICS.length || nums.some((n) => ![0, 1, 2].includes(n))) {
    throw new Error(`--scores needs ${TOPICS.length} numbers, each 0, 1, or 2 (order: ${TOPICS.join(", ")})`);
  }
  console.log(`\n✏️  Using given scores: [${nums.join(", ")}]`);
  return { scores: Object.fromEntries(TOPICS.map((t, i) => [t, nums[i]])) };
}

/** Asks the AIs. Returns the agreed scores, or null if the agent shouldn't vote. */
async function askAIs(proposal) {
  const readers = activeReaders();
  const names = Object.keys(readers);
  console.log(`\n🤖 Asking ${names.join(", ")}...`);
  if (names.length === 1) console.log("   (only 1 AI, so trick detection is off. Set AI_READERS in .env to add more)");
  const results = await readWithAll(proposal, readers);
  for (const r of results) {
    if (r.ok) console.log(`   ${r.name.padEnd(7)} ${TOPICS.map((t) => `${t}=${r.scores[t]}`).join(" ")}\n           "${r.scores.summary}"`);
    else console.log(`   ${r.name.padEnd(7)} ❌ ${r.error}`);
  }

  const check = checkAgreement(results);
  if (!check.agreed) {
    console.log(
      check.why === "disagree"
        ? "\n⚠️  WARNING: the AIs disagree on what this proposal does. It may be a trick. Automatic voting is stopped. Please vote yourself."
        : "\n⚠️  Couldn't get every AI reading, so automatic voting is stopped. Please vote yourself."
    );
    for (const p of check.problems) console.log(`   - ${p}`);
    return null;
  }

  const label = results.length > 1 ? "AIs agree. Topic scores" : "Topic scores";
  console.log(`\n✅ ${label}: [${toArray(check.scores).join(", ")}]`);
  return check;
}

main()
  .catch((e) => {
    console.error(`\nError: ${e.shortMessage || e.message}`);
    process.exitCode = 1;
  })
  .finally(closeZk);
