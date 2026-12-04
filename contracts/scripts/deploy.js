// Deploys the ZK checker + AlignVote and saves the addresses for the agent.
//   npx hardhat run scripts/deploy.js --network localhost
const { ethers, network } = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log(`Deploying from ${deployer.address} on "${network.name}"...`);

  // The checker is split into two helper libraries + the main contract
  const relations = await ethers.deployContract("RelationsLib");
  const transcript = await ethers.deployContract("ZKTranscriptLib");
  const verifier = await ethers.deployContract("HonkVerifier", {
    libraries: {
      RelationsLib: await relations.getAddress(),
      ZKTranscriptLib: await transcript.getAddress(),
    },
  });
  const alignVote = await ethers.deployContract("AlignVote", [await verifier.getAddress()]);
  await alignVote.waitForDeployment();

  const out = {
    network: network.name,
    chainId: Number((await ethers.provider.getNetwork()).chainId),
    alignVote: await alignVote.getAddress(),
    verifier: await verifier.getAddress(),
    owner: deployer.address,
  };
  const name = network.name === "localhost" ? "local" : network.name; // matches NETWORK in agent/.env
  const file = path.join(__dirname, "..", "..", "agent", `deployment.${name}.json`);
  fs.writeFileSync(file, JSON.stringify(out, null, 2) + "\n");

  console.log(`✔ HonkVerifier  ${out.verifier}`);
  console.log(`✔ AlignVote     ${out.alignVote}`);
  console.log(`✔ saved to agent/deployment.${name}.json`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
