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

## Rebuild (in Ubuntu / WSL)

```bash
cd /mnt/c/Users/arvin/OneDrive/Documents/Github/KUBI-Capstone/circuits
nargo test --show-output   # prints the rules hash for the test rules
bash build.sh              # proof + Verifier.sol + test fixtures
```

Tools: nargo 1.0.0, bb 6.0.0.
