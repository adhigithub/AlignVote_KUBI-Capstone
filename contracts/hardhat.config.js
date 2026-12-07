require("@nomicfoundation/hardhat-toolbox");
const fs = require("fs");
const path = require("path");

// Secrets live in one place: agent/.env (never committed)
const envFile = path.join(__dirname, "..", "agent", ".env");
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);

module.exports = {
  solidity: {
    version: "0.8.28", // the generated Verifier.sol needs 0.8.27 or newer
    settings: { optimizer: { enabled: true, runs: 1 } },
  },
  networks: {
    // The ZK verifier is larger than Ethereum's normal contract size limit on the test chain
    hardhat: { allowUnlimitedContractSize: true },

    // Base Sepolia: free public testnet. The agent's wallet deploys (so it owns the contract).
    baseSepolia: {
      url: process.env.BASE_SEPOLIA_RPC_URL || "https://sepolia.base.org",
      chainId: 84532,
      accounts: process.env.AGENT_PRIVATE_KEY ? [process.env.AGENT_PRIVATE_KEY] : [],
    },

    // Polygon Amoy: the public testnet the KU DAO uses. AlignVote is its own separate contract there.
    amoy: {
      url: process.env.AMOY_RPC_URL || "https://polygon-amoy-bor-rpc.publicnode.com",
      chainId: 80002,
      accounts: process.env.AGENT_PRIVATE_KEY ? [process.env.AGENT_PRIVATE_KEY] : [],
    },
  },
};
