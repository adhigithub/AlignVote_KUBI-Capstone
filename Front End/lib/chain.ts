import { createConfig, http, injected } from "wagmi";
import { defineChain, parseAbi } from "viem";

export const baseSepolia = defineChain({
  id: 84532,
  name: "Base Sepolia",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: ["https://sepolia.base.org"] } },
  blockExplorers: { default: { name: "Basescan", url: "https://sepolia.basescan.org" } },
  testnet: true,
});

// The Hardhat chain on your own computer (`npx hardhat node`)
export const localChain = defineChain({
  id: 31337,
  name: "Local (Hardhat)",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: ["http://127.0.0.1:8545"] } },
  testnet: true,
});

/** Which chain the site uses. Set NEXT_PUBLIC_NETWORK=local in .env.local for the local chain. */
export const targetChain = process.env.NEXT_PUBLIC_NETWORK === "local" ? localChain : baseSepolia;

export const config = createConfig({
  chains: targetChain.id === localChain.id ? [localChain, baseSepolia] : [baseSepolia, localChain],
  connectors: [injected()],
  transports: { [baseSepolia.id]: http(), [localChain.id]: http() },
  ssr: true,
});

// The AlignVote functions the user signs with their own wallet
export const alignVoteAbi = parseAbi([
  "function setRulesHash(bytes32 hash)",
  "function grantPermission(address agent, uint64 expiry)",
  "function revokePermission()",
  "function castVote(uint256 id, uint8 choice)",
  "function cancelVote(uint256 id)",
]);

export const CHOICE = { YES: 1, NO: 2 } as const;
