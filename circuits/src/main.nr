// Proves: "this vote follows the user's secret rules" without revealing the rules.
//
// Weights are stored as 0..10 and mean -5..+5 (subtract 5).
// Votes: 1 = YES (score > 2), 2 = NO (score < -2). Close calls (-2..2) can't be proven,
// so the AI can never auto-vote on them. The user has to vote themselves.

fn main(
    weights: [u8; 5],          // PRIVATE: the user's topic scores (+5 offset)
    salt: Field,               // PRIVATE: random number so the hash can't be guessed
    rules_hash: pub Field,     // PUBLIC: fingerprint stored on-chain
    topic_scores: pub [u8; 5], // PUBLIC: the AI summary of the proposal (0, 1 or 2)
    choice: pub u8             // PUBLIC: the vote
) {
    // 1. The secret rules match the fingerprint on-chain
    assert(hash_rules(weights, salt) == rules_hash);

    // 2. Calculate the score
    let mut score: i32 = 0;
    for i in 0..5 {
        assert(weights[i] <= 10);
        assert(topic_scores[i] <= 2);
        score += (weights[i] as i32 - 5) * (topic_scores[i] as i32);
    }

    // 3. The vote matches the score
    if choice == 1 {
        assert(score > 2);
    } else {
        assert(choice == 2);
        assert(score < -2);
    }
}

fn hash_rules(weights: [u8; 5], salt: Field) -> Field {
    let mut inputs: [Field; 6] = [0; 6];
    for i in 0..5 { inputs[i] = weights[i] as Field; }
    inputs[5] = salt;
    std::hash::pedersen_hash(inputs)
}

// Helper: prints the hash for test rules. Run with: nargo test --show-output
#[test]
fn print_hash() {
    // Security +5, Marketing -3, Dev Grants +4, Treasury 0, Governance 0  → stored as +5
    let h = hash_rules([10, 2, 9, 5, 5], 12345);
    println(h);
}