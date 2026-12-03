const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

const YES = 1;
const NO = 2;
const DAY = 24 * 60 * 60;
const RULES = ethers.keccak256(ethers.toUtf8Bytes("demo rules")); // placeholder for the real Noir hash

describe("AlignVote", function () {
  let vote, verifier, owner, user, agent, other, proposalId;

  beforeEach(async function () {
    [owner, user, agent, other] = await ethers.getSigners();

    verifier = await ethers.deployContract("MockVerifier");
    vote = await ethers.deployContract("AlignVote", [await verifier.getAddress()]);

    // "Spend $200K on marketing + small security audit"
    const end = (await time.latest()) + 7 * DAY;
    await vote.createProposal([1, 2, 0, 0, 0], end);
    proposalId = 1;

    await vote.connect(user).setRulesHash(RULES);
  });

  async function grant(days = 30) {
    await vote.connect(user).grantPermission(agent.address, (await time.latest()) + days * DAY);
  }

  describe("proposals", function () {
    it("only owner can create", async function () {
      const end = (await time.latest()) + DAY;
      await expect(vote.connect(other).createProposal([0, 0, 0, 0, 0], end)).to.be.revertedWith("only owner");
    });

    it("rejects topic scores above 2", async function () {
      const end = (await time.latest()) + DAY;
      await expect(vote.createProposal([3, 0, 0, 0, 0], end)).to.be.revertedWith("score > 2");
    });
  });

  describe("user votes directly", function () {
    it("records a pending vote", async function () {
      await vote.connect(user).castVote(proposalId, YES);
      const v = await vote.votes(proposalId, user.address);
      expect(v.status).to.equal(1); // Pending
    });

    it("cannot vote twice", async function () {
      await vote.connect(user).castVote(proposalId, YES);
      await expect(vote.connect(user).castVote(proposalId, NO)).to.be.revertedWith("already voted");
    });

    it("cannot vote after proposal ends", async function () {
      await time.increase(8 * DAY);
      await expect(vote.connect(user).castVote(proposalId, YES)).to.be.revertedWith("voting closed");
    });
  });

  describe("agent votes", function () {
    it("works with permission and valid receipt", async function () {
      await grant();
      await expect(vote.connect(agent).castVoteFor(user.address, proposalId, NO, "0x"))
        .to.emit(vote, "VoteCast")
        .withArgs(proposalId, user.address, NO, true);
    });

    it("fails without permission", async function () {
      await expect(vote.connect(agent).castVoteFor(user.address, proposalId, NO, "0x")).to.be.revertedWith(
        "no permission"
      );
    });

    it("fails after permission expires", async function () {
      await grant(1);
      await time.increase(2 * DAY);
      await expect(vote.connect(agent).castVoteFor(user.address, proposalId, NO, "0x")).to.be.revertedWith(
        "permission expired"
      );
    });

    it("fails after user revokes", async function () {
      await grant();
      await vote.connect(user).revokePermission();
      await expect(vote.connect(agent).castVoteFor(user.address, proposalId, NO, "0x")).to.be.revertedWith(
        "no permission"
      );
    });

    it("fails with an invalid receipt (tampered vote)", async function () {
      await grant();
      await verifier.setResult(false);
      await expect(vote.connect(agent).castVoteFor(user.address, proposalId, YES, "0x")).to.be.revertedWith(
        "invalid receipt"
      );
    });

    it("passes the right public inputs to the verifier", async function () {
      const inputs = await vote.publicInputs(user.address, proposalId, NO);
      expect(inputs[0]).to.equal(RULES);
      expect(inputs.slice(1, 6).map((x) => Number(BigInt(x)))).to.deep.equal([1, 2, 0, 0, 0]);
      expect(Number(BigInt(inputs[6]))).to.equal(NO);
    });
  });

  describe("24-hour cancel window", function () {
    beforeEach(async function () {
      await grant();
      await vote.connect(agent).castVoteFor(user.address, proposalId, NO, "0x");
    });

    it("user can cancel the agent's vote and vote themselves", async function () {
      await vote.connect(user).cancelVote(proposalId);
      await vote.connect(user).castVote(proposalId, YES);
      expect((await vote.votes(proposalId, user.address)).choice).to.equal(YES);
    });

    it("cannot cancel after 24 hours", async function () {
      await time.increase(DAY);
      await expect(vote.connect(user).cancelVote(proposalId)).to.be.revertedWith("window closed");
    });

    it("cannot count before 24 hours", async function () {
      await expect(vote.countVote(proposalId, user.address)).to.be.revertedWith("window open");
    });

    it("counts after 24 hours", async function () {
      await time.increase(DAY);
      await vote.connect(other).countVote(proposalId, user.address);
      const p = await vote.getProposal(proposalId);
      expect(p.noVotes).to.equal(1);
      expect(p.yesVotes).to.equal(0);
    });

    it("cancelled votes are never counted", async function () {
      await vote.connect(user).cancelVote(proposalId);
      await time.increase(DAY);
      await expect(vote.countVote(proposalId, user.address)).to.be.revertedWith("not pending");
    });
  });
});
