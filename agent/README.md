# AlignVote Agent

Reads a DAO proposal → AI scores it → decides YES / NO / ASK → votes on-chain with a ZK receipt.

## One-time setup

```
cd agent
npm install
```
Copy `.env.example` to `.env` and add your `GROQ_API_KEY`.

## Run the full demo (local blockchain)

**Terminal 1**: start a local blockchain and leave it running:
```
cd contracts
npx hardhat node
```

**Terminal 2**:
```
cd agent
npm run deploy                      # put the contracts on the local chain
npm run setup                       # user seals their rules + gives the agent permission

node src/index.js --file examples/normal.json --vote     # security audit → YES, verified on-chain
node src/index.js --file examples/trick.json --vote      # fake "security" proposal → NO
node src/index.js --space uniswapgovernance.eth --vote   # a real Uniswap proposal
node src/index.js --file examples/normal.json --scores 1,2,0,0,0 --vote   # close call → agent won't vote
npm run tamper                      # agent tries to flip a vote → rejected
```

If you restart `npx hardhat node`, run `npm run deploy` and `npm run setup` again (the chain starts empty).
If you change `rules.json`, run `npm run setup` again (the sealed fingerprint must match).

## Tests (no keys or blockchain needed)
```
npm test
```

## Files
| File | Job |
|---|---|
| `src/index.js` | The main program |
| `src/snapshot.js` | Gets real proposals from Snapshot |
| `src/readers.js` | Asks the AI(s) to score the proposal |
| `src/agreement.js` | Flags proposals the AIs disagree on |
| `src/decide.js` | Your rules × scores → YES / NO / ASK |
| `src/zk.js` | Makes ZK receipts and the rules fingerprint |
| `src/chain.js` | Talks to the AlignVote contract |
| `src/vote.js` | Posts the proposal, makes the receipt, submits the vote |
| `circuit/alignvote.json` | The compiled ZK circuit |
| `rules.json` | The demo user's rules |

`user.json` (the secret salt) and `deployment.json` (contract addresses) are created by the scripts and are not committed.
