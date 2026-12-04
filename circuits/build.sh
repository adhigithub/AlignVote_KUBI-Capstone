#!/bin/bash
# Run this ONLY after changing src/main.nr. Inside Ubuntu (WSL), from the circuits folder:
#   bash build.sh
# Then, back in Windows:  cd agent && node scripts/build-verifier.js
set -e
export PATH="$HOME/.nargo/bin:$PATH"
cd "$(dirname "$0")"

echo "1. Test and compile the circuit"
nargo test
nargo compile

echo "2. Copy the compiled circuit to the agent"
cp ./target/circuits.json ../agent/circuit/alignvote.json

echo "Done. Now run in Windows:  cd agent && node scripts/build-verifier.js"
