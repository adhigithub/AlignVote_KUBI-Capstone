require("@nomicfoundation/hardhat-toolbox");

module.exports = {
  solidity: {
    version: "0.8.28", // the generated Verifier.sol needs 0.8.27 or newer
    settings: { optimizer: { enabled: true, runs: 1 } },
  },
  networks: {
    // The ZK verifier is larger than Ethereum's normal contract size limit
    hardhat: { allowUnlimitedContractSize: true },
  },
};
