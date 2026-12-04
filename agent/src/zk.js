// ZK receipts in JavaScript: no Ubuntu needed to prove votes.
// Uses the compiled circuit in agent/circuit/alignvote.json (made by `nargo compile`, see circuits/build.sh).
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { Noir } from "@noir-lang/noir_js";
import { Barretenberg, UltraHonkBackend } from "@aztec/bb.js";
import { TOPICS } from "./topics.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CIRCUIT = JSON.parse(fs.readFileSync(path.join(HERE, "..", "circuit", "alignvote.json"), "utf8"));
const EVM = { verifierTarget: "evm" }; // proofs the Solidity checker can verify

export const CHOICE = { YES: 1, NO: 2 };

let api; // Barretenberg starts helper threads; start it once and reuse it
async function bb() {
  api ??= await Barretenberg.new();
  return api;
}

/** Call when the program is done, so Node can exit. */
export async function closeZk() {
  if (api) await api.destroy();
  api = undefined;
}

/** Rules -5..+5 are stored in the circuit as 0..10 (add 5). */
export function toWeights(rules) {
  return TOPICS.map((t) => {
    const w = rules[t] ?? 0;
    if (!Number.isInteger(w) || w < -5 || w > 5) throw new Error(`Rule for ${t} must be a whole number from -5 to 5`);
    return w + 5;
  });
}

/** A random secret number that keeps the rules hash from being guessed. */
export function newSalt() {
  return "0x" + crypto.randomBytes(31).toString("hex"); // 31 bytes always fits in the circuit's number size
}

function field(value) {
  const out = new Uint8Array(32);
  let x = BigInt(value);
  for (let i = 31; i >= 0; i--) {
    out[i] = Number(x & 0xffn);
    x >>= 8n;
  }
  return out;
}

/** The sealed fingerprint of a user's rules (same pedersen hash as the circuit). */
export async function rulesHash(rules, salt) {
  const res = await (await bb()).pedersenHash({
    inputs: [...toWeights(rules), salt].map(field),
    hashIndex: 0,
  });
  return "0x" + Buffer.from(res.hash).toString("hex");
}

/**
 * Makes a ZK receipt proving `choice` follows the user's rules for these topic scores.
 * Throws if the vote does NOT follow the rules (the circuit refuses to prove it).
 */
export async function makeReceipt({ rules, salt, topicScores, choice }) {
  const hash = await rulesHash(rules, salt);
  const noir = new Noir(CIRCUIT);
  let witness;
  try {
    ({ witness } = await noir.execute({
      weights: toWeights(rules),
      salt: BigInt(salt).toString(),
      rules_hash: hash,
      topic_scores: topicScores,
      choice: CHOICE[choice] ?? choice,
    }));
  } catch {
    throw new Error(`Can't make a receipt: voting ${choice} does not follow these rules`);
  }
  const backend = new UltraHonkBackend(CIRCUIT.bytecode, await bb());
  const { proof, publicInputs } = await backend.generateProof(witness, EVM);
  return { proof: "0x" + Buffer.from(proof).toString("hex"), publicInputs, rulesHash: hash };
}

/** Solidity source of the on-chain checker that matches these receipts. */
export async function solidityVerifier() {
  const backend = new UltraHonkBackend(CIRCUIT.bytecode, await bb());
  const vk = await backend.getVerificationKey(EVM);
  return backend.getSolidityVerifier(vk, EVM);
}
