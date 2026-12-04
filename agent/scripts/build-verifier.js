// Regenerates the on-chain checker and the contract-test receipt from agent/circuit/alignvote.json.
// Run after changing the circuit:   node scripts/build-verifier.js
import fs from "node:fs";
import { solidityVerifier, makeReceipt, rulesHash, closeZk } from "../src/zk.js";

const CONTRACTS = "../contracts";

// 1. The checker contract
fs.writeFileSync(`${CONTRACTS}/contracts/Verifier.sol`, await solidityVerifier());
console.log("✔ wrote contracts/contracts/Verifier.sol");

// 2. A test receipt for contracts/test/RealVerifier.test.js
//    rules = Security +5, Marketing -3, Dev Grants +4 (salt 12345); proposal = [0,2,0,1,0] → NO
const rules = { Security: 5, Marketing: -3, DevGrants: 4, Treasury: 0, Governance: 0 };
const r = await makeReceipt({ rules, salt: "12345", topicScores: [0, 2, 0, 1, 0], choice: "NO" });
fs.mkdirSync(`${CONTRACTS}/test/fixtures`, { recursive: true });
fs.writeFileSync(`${CONTRACTS}/test/fixtures/proof`, Buffer.from(r.proof.slice(2), "hex"));
console.log(`✔ wrote contracts/test/fixtures/proof (rules hash ${await rulesHash(rules, "12345")})`);

await closeZk();
