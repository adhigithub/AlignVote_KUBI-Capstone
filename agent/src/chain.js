// Talks to the AlignVote contract on the blockchain.
//
// NETWORK in .env picks the chain:
//   local        (default) the Hardhat chain on your computer: `npx hardhat node`
//   baseSepolia  Base's free public testnet
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ethers } from "ethers";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.join(HERE, "..");

const NETWORKS = {
  local: { rpc: "http://127.0.0.1:8545", explorer: null },
  baseSepolia: { rpc: "https://sepolia.base.org", explorer: "https://sepolia.basescan.org" },
};

export function networkName() {
  const n = process.env.NETWORK || "local";
  if (!NETWORKS[n]) throw new Error(`Unknown NETWORK "${n}". Use: ${Object.keys(NETWORKS).join(", ")}`);
  return n;
}

export function rpcUrl() {
  if (networkName() === "baseSepolia" && process.env.BASE_SEPOLIA_RPC_URL) return process.env.BASE_SEPOLIA_RPC_URL;
  return NETWORKS[networkName()].rpc;
}

/** Link to a transaction on the block explorer (null on the local chain). */
export function txLink(hash) {
  const ex = NETWORKS[networkName()].explorer;
  return ex ? `${ex}/tx/${hash}` : null;
}

/** Per-network files, so local and testnet don't overwrite each other. */
export function networkFile(base) {
  return path.join(ROOT, `${base}.${networkName()}.json`);
}

// Only the functions the agent uses
const ABI = [
  "function createProposal(uint8[5] topicScores, uint64 endTime) returns (uint256)",
  "function proposalCount() view returns (uint256)",
  "function setRulesHash(bytes32 hash)",
  "function rulesHash(address user) view returns (bytes32)",
  "function grantPermission(address agent, uint64 expiry)",
  "function permissions(address user) view returns (address agent, uint64 expiry)",
  "function castVoteFor(address user, uint256 id, uint8 choice, bytes proof)",
  "function votes(uint256 id, address voter) view returns (uint8 choice, uint64 castAt, uint8 status)",
  "function publicInputs(address user, uint256 id, uint8 choice) view returns (bytes32[])",
  "event ProposalCreated(uint256 indexed id, uint8[5] topicScores, uint64 endTime)",
];

// Hardhat's built-in test accounts. These keys are PUBLIC: only used on the local chain.
const LOCAL_KEYS = {
  AGENT_PRIVATE_KEY: "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80", // account #0 (deploys)
  USER_PRIVATE_KEY: "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d", // account #1 (demo voter)
};

/** The agent's or user's wallet: Hardhat test accounts locally, your keys from .env on a real network. */
export function wallet(envName) {
  const key = networkName() === "local" ? LOCAL_KEYS[envName] : process.env[envName];
  if (!key) throw new Error(`${envName} is missing. Add it to agent/.env`);
  // cacheTimeout -1: always ask the chain for fresh data (avoids "nonce already used" errors)
  return new ethers.Wallet(key, new ethers.JsonRpcProvider(rpcUrl(), undefined, { cacheTimeout: -1 }));
}

/** The AlignVote contract, using the address saved by contracts/scripts/deploy.js. */
export function alignVote(signer) {
  const file = networkFile("deployment");
  if (!fs.existsSync(file)) {
    const flag = networkName() === "local" ? "localhost" : networkName();
    throw new Error(`Not deployed on ${networkName()} yet. Run: cd contracts && npx hardhat run scripts/deploy.js --network ${flag}`);
  }
  const { alignVote: address } = JSON.parse(fs.readFileSync(file, "utf8"));
  return new ethers.Contract(address, ABI, signer);
}

export const STATUS = ["None", "Pending", "Cancelled", "Counted"];
