// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// Stand-in for the Noir verifier until the circuit exists (Step 3).
/// Tests flip `result` to simulate valid or invalid receipts.
contract MockVerifier {
    bool public result = true;

    function setResult(bool r) external {
        result = r;
    }

    function verify(bytes calldata, bytes32[] calldata) external view returns (bool) {
        return result;
    }
}
