# AlignVote

**An AI that reads every proposal and votes like you would, with proof it listened to you.**

---

## The Problem

Most people don't vote in online groups called DAOs (Decentralized Autonomous Organizations). Proposals are long and confusing, and people are busy. As a result, a small group ends up making all the decisions.

- Uniswap, one of the largest DAOs, has had an average voter turnout of about **0.33%**.
- Low turnout is also a security risk: Indexed Finance nearly lost treasury funds because so few people were paying attention to votes.

Today, people who don't vote themselves have two options:

1. **Let an AI vote for them** and hope it does the right thing.
2. **Give their vote to another person (a delegate)** and hope that person keeps their promises.

Either way, they have to **trust** someone without being able to check.

---

## The Idea

**AlignVote is an AI assistant that reads every proposal for you and votes the way you would, and it can prove it.**

It also works for people you trust to vote for you (delegates), so they have to keep their promises too.

---

## How It Works

### Your AI Voting Assistant

1. **Tell it what you care about.**
   Write simple rules by scoring topics, for example:

   | Topic | Your Score |
   |---|---|
   | Security | +5 |
   | Marketing | -3 |
   | Developer Grants | +4 |

   Your rules stay **secret**. Only a sealed fingerprint (hash) of them is stored on the blockchain, so nobody can see them and nobody can secretly change them.

2. **Let it vote for you.**
   Connect your wallet once and tell the voting contract: *"This AI can vote for me until a set date."*
   - The AI **never gets your wallet key**.
   - It can **only vote**. It can't touch your money.
   - You can **turn it off** anytime.

3. **It reads every proposal.**
   Three different AIs (OpenAI, Claude, Llama) each read the proposal and score how much it involves each topic (0 = not at all, 1 = a little, 2 = a lot).
   - If they **agree**, the summary is used.
   - If they **disagree**, the proposal might be a trick, so the user is asked to vote themselves.

4. **It votes like you would.**
   Your rules decide the vote with simple math:

   $$\text{score} = \sum_i (\text{your score}_i \times \text{proposal topic}_i)$$

   - Positive score: **YES**
   - Negative score: **NO**
   - Close to zero: **asks you first**

5. **It proves it listened to you.**
   Every vote comes with a receipt (a zero-knowledge proof) showing the vote followed your rules, **without revealing your rules**.

### Works for People Too (Promise Receipts)

6. **Delegates post their promises publicly**, for example: *"I'll vote NO on wasting money."*
7. **Every vote they make needs a receipt.** If a vote breaks one of their promises, **it doesn't count**, and everyone can see they tried.

### The Blockchain Keeps Everyone Honest

8. The voting contract **only counts a vote if**:
   - the voter has permission,
   - the permission hasn't expired, and
   - the vote comes with a valid receipt.

   Users also get a **24-hour window to cancel** any vote.

---

## Example

**Proposal:** *"Spend $200K on a marketing campaign and a small security audit."*

The three AIs agree on this summary:

| Topic | Proposal Score |
|---|---|
| Security | 1 |
| Marketing | 2 |
| Developer Grants | 0 |

Applying the user's rules:

$$(+5 \times 1) + (-3 \times 2) + (+4 \times 0) = -1$$

The result is negative but close to zero, so the assistant asks the user:
*"Leaning NO: this is mostly marketing with a little security. Approve?"*

---

## What Counts as a "Trick" Proposal

The three-AI check is designed to catch proposals that try to look like something they aren't:

- **Misleading title:** titled "Security Upgrade" but actually sends money to a marketing firm.
- **Hidden cost:** a large payment buried deep in the details.
- **Talking to the AI (prompt injection):** hidden text telling the AI how to summarize the proposal.
- **Bundling:** a good change and a bad change packed together.

When the AIs disagree about what a proposal is really about, AlignVote stops automatic voting and asks humans to decide.

---

## Safety and Control Features

- **Approve mode (default):** the AI recommends a vote, and you approve it with one tap.
- **Auto mode (optional):** clear-cut votes go through automatically, with a 24-hour cancel window.
- **Close calls go to you:** the AI never guesses on borderline decisions.
- **Limited permission:** the AI can only vote, only for a set time, and can be turned off anytime.
- **Plain-English reasons:** every vote explains why it was made.

---

## Why Zero-Knowledge Proofs?

Most people won't run an AI on their own computer. They'll use a service that runs AI agents for many users. Without proofs, that service could quietly make thousands of agents vote however it wants, and nobody could tell.

With AlignVote, every vote must prove it followed **that specific user's** rules. If the service tries to swap in its own opinion, the proof fails and the contract rejects the vote. The ZK proof also keeps the rules private, which protects users' views and makes buying votes pointless.

## Why Blockchain?

With a normal website, whoever owns the server is in control and could change rules, skip checks, or edit vote counts. On a blockchain, the code is the referee: nobody owns it, nobody can change the rules mid-vote, and anyone can check the results.

---

## The Website

| Page | What It Does |
|---|---|
| **Home** | Explains AlignVote and lets you connect your wallet (MetaMask) |
| **My Rules** | Set your topic scores with sliders, or start from a template ("Security-first," "Builder-friendly") |
| **Permission** | Turn your AI on, choose which DAO and for how long, and turn it off anytime |
| **Proposals** | See live proposals, what the three AIs said, any warnings, and how your AI plans to vote; approve, change, or vote yourself |
| **My Votes** | History of every vote, plain-English reasons, a "Verified" badge for valid receipts, and a cancel button during the 24-hour window |
| **Delegates** | Browse delegates, see their public promises, and check their track record |
| **Alerts** | Notifications for close calls, AI disagreements, and expiring permissions |

---

## What Makes It Different

| Others | AlignVote |
|---|---|
| AI voting agents ask you to **trust** them | Your AI **proves** it followed your rules |
| Delegates can **break promises** freely | Delegates **must prove** they kept them |
| Your preferences are public or unchecked | Your rules stay **private** but are **enforced** |

Existing AI voting projects (such as Synthetic Senators, Minerva, Delegaitor, and Regent) let AI agents vote in DAOs, but none of them prove the AI followed a user's private rules.

---

## Tech Stack

| Part | Tool | What It Does |
|---|---|---|
| Website | **Next.js** | The app where users set rules, manage permissions, and review votes |
| AI readers | **OpenAI, Claude, Llama APIs** | Three AIs that read and summarize each proposal |
| ZK receipts | **Noir** | Creates the proofs that votes followed the rules |
| Smart contracts | **Solidity** | Voting rules: permissions, receipt checks, cancel window, vote counting |
| Wallet | **MetaMask** | User login and permission approval |
| Proposal data | **Snapshot** | Real DAO proposals for testing and demos |
| Blockchain | **Base Sepolia** | Free test network where the contracts run |
| Connection | **ethers.js** | Connects the website to the blockchain |

---

## Build Order

1. **Voting contract** (Solidity): basic proposals and votes
2. **Permissions and cancel window** (Solidity)
3. **Proposal reader** (Snapshot + three AIs + agreement check)
4. **Vote decision and plain-English reasons**
5. **ZK receipt** (Noir): prove a vote matches the sealed rules
6. **Delegate promise receipts**
7. **Website** connecting everything
8. **Testing and demo**

---

## Demo Plan

1. A user sets their rules and turns on their AI.
2. A normal proposal comes in: the three AIs agree, the AI votes, and the vote shows as **Verified**.
3. A **trick proposal** ("Security Upgrade" that actually funds marketing) comes in: the AIs disagree, a warning appears, and automatic voting stops.
4. A tampered vote without a valid receipt is submitted and **rejected** by the contract.
5. A delegate tries to vote against their public promise, and **the vote doesn't count**.

---

## Known Limitations

- **The AI service sees your rules.** ZK proofs hide your rules from the public, not from whoever runs the AI. Running the AI on your own device or inside secure hardware (a TEE) would fix this.
- **Summaries depend on the AIs.** Three AIs make tricks harder, but not impossible.
- **Small fees on real networks.** Checking a proof on-chain costs a small gas fee. This is free on the testnet and can be sponsored by the app on a real network.
- **Rules are simplified.** Topic scores are easier to prove than complex opinions, so some nuance is lost.

---

## One-Line Pitch

> *"An AI that reads every proposal and votes like you would, with proof it listened to you."*
