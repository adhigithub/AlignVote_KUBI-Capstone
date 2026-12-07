# AlignVote: presentation notes

AlignVote is a voting helper built into the KU Blockchain Institute DAO website. An AI reads each proposal, your agent votes the way your private rules say, and a zero-knowledge (ZK) proof makes the blockchain refuse any vote your rules didn't produce. You can cancel any agent vote for 24 hours.

## How it all connects

![AlignVote tech stack flowchart](<Screenshot 2026-12-07 154323.png>)

You set your voting rules on the KU DAO site. Only a locked fingerprint of them goes on the blockchain, so the rules stay private. When a new proposal comes in, an AI reads it and says which topics it's about. The agent matches that against your rules to pick YES or NO, then makes a ZK proof that the vote really follows your rules. The smart contract checks that proof and refuses any vote that doesn't match, even if the agent gets hacked. You see the vote on the site and have 24 hours to cancel it.

**In one line:** the AI reads, your rules decide, the proof keeps it honest, and you get the final say.

### Who does what

The AI does **not** make the proof. There are three separate jobs:

1. **The AI (Groq)** reads the proposal and scores its topics, for example "Marketing: 2". That's all it does. It never sees your rules.
2. **The agent** is ordinary code, not AI. It does the math (your rules × the topic scores = YES or NO), then runs Noir to make the ZK proof. The same input always gives the same result.
3. **The smart contract** checks the proof and only records the vote if the proof is valid.

We don't trust the AI to vote. It only describes the proposal. The proof can't show that the AI read the proposal correctly, which is why you can check its summary and press "I disagree" within 24 hours.

### Tech stack

| Part | What it does |
|---|---|
| **KU DAO site** (Next.js, RainbowKit, wagmi) | Where you set rules, see suggestions, and vote |
| **MetaMask** | Your wallet. It signs your rules fingerprint, turning the agent on (30 days), and cancelling a vote |
| **Groq** (gpt-oss-120b) | The AI that reads proposals. Claude and OpenAI are built in as optional cross-checkers but turned off |
| **Agent server** (Node.js, ethers.js) | Decides the vote, makes the proof, and sends it from its own wallet |
| **Noir + bb.js** | Writes and generates the ZK proof |
| **Solidity contracts** (AlignVote.sol + HonkVerifier) | Check the proof and record the vote, with a 24-hour dispute window |
| **Base Sepolia** | Free test blockchain, so no real money is used. Each vote costs about 0.00002 test ETH |
| **Hardhat** | Compiles, deploys, and tests the contracts |
| **Snapshot** | Supplies live proposals from other DAOs (Uniswap, Aave, ENS) |

**Demo mode:** the KUBI proposals are made up, and votes on the KU DAO page stay in the browser. Nothing touches the real DAO.

## Screenshots, in order

### 1. Setting your rules
![My rules in the Profile Hub](<Screenshot 2026-12-07 151020.png>)

The AlignVote section in the Profile Hub. You rate five topics from −5 (oppose) to +5 (support). Here: Security +5, Marketing −3, Developer grants +4. Only a fingerprint of these rules goes on-chain.

### 2. Saving the rules on-chain
![MetaMask asking to confirm Save rules](<Screenshot 2026-12-07 151821.png>)

Pressing **Save rules** opens MetaMask on Base Sepolia. You sign a transaction that stores your rules fingerprint in the AlignVote contract.

> Fix before presenting: Marketing is +3 here but −3 in screenshot 1. Retake this one with Marketing at −3 so both match.

### 3. AlignVote on the Voting page
![KU DAO Voting page with AlignVote](<Screenshot 2026-12-07 152016.png>)

The club's normal Voting page with AlignVote added. The yellow banner shows demo mode is on. The auto-vote switch sits at the top. Each proposal card shows the topics the AI found and what your agent did, for example "Agent voted Yes ✓" or "Agent voted No ✓". Career Night got a No because it involves Marketing, which these rules oppose.

### 4. The proof window
![Proof window for one vote](<Screenshot 2026-12-07 152100.png>)

Clicking a card opens its proof. It shows the AI's summary, why the score came out as it did ("Score 4, mostly because of Developer grants"), the vote, "Proof verified on-chain", and the transaction hash. You can vote the same way on KUBI or press **I disagree**.

### 5. The raw proof
![Raw proof and public inputs](<Screenshot 2026-12-07 152124.png>)

What the contract actually checked: your rules fingerprint, the proposal's topic scores, the vote (1 = YES), and the 8,384-byte proof itself. Your actual rules are never shown. The long runs of zeros are normal padding.

### 6. What if the agent got hacked?
![Attack blocked: three attempts rejected](<Screenshot 2026-12-07 153433.png>)

We pretend an attacker controls the agent and tries to flip the vote to NO. All three tries fail:
1. Making a NO proof is impossible, because your rules lead to YES.
2. Reusing the real YES proof with a NO vote: the contract rejects it.
3. Forging a fake proof: the contract rejects it.

The agent can only vote the way your rules say.

> Fix before presenting: crop out the "tEST" card in the background.

### 7. Disputing a vote
![Vote cancelled after I disagree](<Screenshot 2026-12-07 152354.png>)

After pressing **I disagree**, the agent's vote is cancelled: "You disputed it, so AlignVote's vote was cancelled. Vote however you like." You always have the final say.

### 8. Other DAOs (Uniswap)
![Other DAOs section with a Uniswap proposal](<Screenshot 2026-12-07 152955.png>)

At the bottom of the Voting page, AlignVote fetches live proposals from another DAO (Uniswap here). The AI reads each one, and your agent records a proven vote in AlignVote's own contract. Here it voted YES because the proposal involves Security, which you support. Nothing is voted in Uniswap itself.

## Still worth capturing

- The trick proposal (the snack budget one), showing the "AIs disagree" warning
- The vote's transaction on sepolia.basescan.org, proving it's really on-chain
- Create Vote → the "Reading…" notification → the "Voted ✓ proof" notification, showing auto-vote end to end
- The "Agent on" pill in the Profile Hub
