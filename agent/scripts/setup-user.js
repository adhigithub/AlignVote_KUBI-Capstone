// Does what the website will do later: the user seals their rules on-chain
// and gives the AI agent permission to vote for them.
//   node scripts/setup-user.js            (permission lasts 30 days)
//   node scripts/setup-user.js --days 7
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { ethers } from "ethers";
import { wallet, alignVote, networkName, networkFile, txLink, ROOT } from "../src/chain.js";
import { rulesHash, newSalt, closeZk } from "../src/zk.js";

if (fs.existsSync(path.join(ROOT, ".env"))) process.loadEnvFile(path.join(ROOT, ".env"));
const { values: args } = parseArgs({ options: { days: { type: "string", default: "30" } } });

const user = wallet("USER_PRIVATE_KEY");
const agent = wallet("AGENT_PRIVATE_KEY");
const contract = alignVote(user); // the USER signs these transactions

console.log(`Network: ${networkName()}`);
console.log(`User:    ${user.address}`);
console.log(`Agent:   ${agent.address}\n`);

// On a real network the user needs a little ETH for 2 transactions. The agent tops them up.
if (networkName() !== "local" && (await user.provider.getBalance(user.address)) < ethers.parseEther("0.0002")) {
  const tx = await agent.sendTransaction({ to: user.address, value: ethers.parseEther("0.0005") });
  await tx.wait();
  console.log(`✔ Agent sent the user 0.0005 test ETH for gas`);
}

const rules = JSON.parse(fs.readFileSync(path.join(ROOT, "rules.json"), "utf8"));
const salt = newSalt();
const hash = await rulesHash(rules, salt);

const t1 = await (await contract.setRulesHash(hash)).wait();
console.log(`✔ Rules sealed on-chain. Fingerprint: ${hash}`);
if (txLink(t1.hash)) console.log(`  ${txLink(t1.hash)}`);

const expiry = Math.floor(Date.now() / 1000) + Number(args.days) * 86400;
const t2 = await (await contract.grantPermission(agent.address, expiry)).wait();
console.log(`✔ Agent can vote for you until ${new Date(expiry * 1000).toLocaleString()}`);
if (txLink(t2.hash)) console.log(`  ${txLink(t2.hash)}`);

// The agent needs the salt to make receipts. It stays on this computer (git-ignored).
const out = networkFile("user");
fs.writeFileSync(out, JSON.stringify({ address: user.address, salt }, null, 2) + "\n");
console.log(`✔ Saved the secret salt to agent/${path.basename(out)}`);

await closeZk();
