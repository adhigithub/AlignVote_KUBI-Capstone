#!/bin/bash
# Rebuilds the ZK receipt pieces. Run inside Ubuntu (WSL) from the circuits folder:
#   bash build.sh
set -e
export PATH="$HOME/.nargo/bin:$HOME/.bb:$PATH"
cd "$(dirname "$0")"

echo "1. Run the circuit with Prover.toml inputs"
nargo execute

echo "2. Make the verification key and a proof"
bb write_vk -b ./target/circuits.json -o ./target -t evm
bb prove -b ./target/circuits.json -w ./target/circuits.gz -k ./target/vk -o ./target -t evm

echo "3. Generate the Solidity checker contract"
bb write_solidity_verifier -k ./target/vk -o ../contracts/contracts/Verifier.sol -t evm

echo "4. Copy the proof into the contract tests"
mkdir -p ../contracts/test/fixtures
cp ./target/proof ./target/public_inputs ../contracts/test/fixtures/

echo "Done. Now run 'npx hardhat test' in the contracts folder."
