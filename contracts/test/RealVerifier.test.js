// Uses the REAL ZK checker generated from circuits/ (not the mock).
// The proof in test/fixtures was made by the circuit with:
//   rules  = Security +5, Marketing -3, Dev Grants +4, Treasury 0, Governance 0 (salt 12345)
//   topics = [0, 2, 0, 1, 0]  → score -6 → NO
// To regenerate after changing the circuit, see circuits/README.md.
const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");
const fs = require("fs");
const path = require("path");

const YES = 1;
const NO = 2;
const DAY = 24 * 60 * 60;
const RULES_HASH = "0x1dc3894e77afd1051c23156c0a4c06055e6a75ae429de913ae1bce95653d9c03";
const PROOF = ethers.hexlify(fs.readFileSync(path.join(__dirname, "fixtures", "proof")));

describe("AlignVote with real ZK receipts", function () {
  let vote, user, agent, verifierAddress;

  // The generated verifier is split into two helper libraries + the main contract.
  // Deploy it once and reuse it (it never changes).
  before(async function () {
    const relations = await ethers.deployContract("RelationsLib");
    const transcript = await ethers.deployContract("ZKTranscriptLib");
    const verifier = await ethers.deployContract("HonkVerifier", {
      libraries: {
        RelationsLib: await relations.getAddress(),
        ZKTranscriptLib: await transcript.getAddress(),
      },
    });
    verifierAddress = await verifier.getAddress();
  });

  beforeEach(async function () {
    [, user, agent] = await ethers.getSigners();

    vote = await ethers.deployContract("AlignVote", [verifierAddress]);

    await vote.createProposal([0, 2, 0, 1, 0], (await time.latest()) + 7 * DAY);
    await vote.connect(user).setRulesHash(RULES_HASH);
    await vote.connect(user).grantPermission(agent.address, (await time.latest()) + 30 * DAY);
  });

  it("accepts a vote with a valid receipt", async function () {
    await expect(vote.connect(agent).castVoteFor(user.address, 1, NO, PROOF))
      .to.emit(vote, "VoteCast")
      .withArgs(1, user.address, NO, true);
  });

  it("rejects the same receipt if the vote is flipped (tampered vote)", async function () {
    await expect(vote.connect(agent).castVoteFor(user.address, 1, YES, PROOF)).to.be.reverted;
  });

  it("rejects the receipt if the user's rules are different", async function () {
    await vote.connect(user).setRulesHash(ethers.keccak256(ethers.toUtf8Bytes("other rules")));
    await expect(vote.connect(agent).castVoteFor(user.address, 1, NO, PROOF)).to.be.reverted;
  });

  it("rejects the receipt on a proposal with a different summary", async function () {
    await vote.createProposal([2, 0, 0, 0, 0], (await time.latest()) + 7 * DAY); // proposal 2
    await expect(vote.connect(agent).castVoteFor(user.address, 2, NO, PROOF)).to.be.reverted;
  });

  it("rejects a garbage receipt", async function () {
    const junk = ethers.hexlify(ethers.randomBytes(PROOF.length / 2 - 1));
    await expect(vote.connect(agent).castVoteFor(user.address, 1, NO, junk)).to.be.reverted;
  });
});
