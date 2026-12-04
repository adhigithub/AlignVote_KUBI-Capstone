# ZK Receipt Circuit

Proves that a vote follows a user's secret rules, without revealing the rules.

**Checks:**
1. The secret rules match the fingerprint (hash) stored on-chain
2. score = Σ (rule weight × proposal topic score)
3. Vote is YES only if score > 2, NO only if score < -2 (close calls can't be proven, so the user must vote)

**Inputs** (`Prover.toml`):

| Input | Private? | Meaning |
|---|---|---|
| `weights` | private | 5 topic scores, stored as 0..10 (means -5..+5) |
| `salt` | private | random number so the hash can't be guessed |
| `rules_hash` | public | fingerprint stored on-chain |
| `topic_scores` | public | AI summary of the proposal (0/1/2 each) |
| `choice` | public | 1 = YES, 2 = NO |

## Rebuild after changing the circuit

Receipts, the rules hash, and the Solidity checker are all made in JavaScript by
`@aztec/bb.js` (see `agent/src/zk.js`), so they always match each other.
`nargo` (Ubuntu / WSL) is only needed to compile the circuit.

```bash
# In Ubuntu (WSL)
cd /mnt/c/Users/arvin/OneDrive/Documents/Github/KUBI-Capstone/circuits
bash build.sh                       # test + compile, copies to agent/circuit/alignvote.json
```
```
# In Windows
cd agent
node scripts/build-verifier.js      # regenerates Verifier.sol + the contract test receipt
```

Tools: nargo 1.0.0, @noir-lang/noir_js 1.0.0, @aztec/bb.js 5.3.0.
Don't use the `bb` command-line tool for receipts: its version (6.0.0) makes receipts
the bb.js checker rejects.
