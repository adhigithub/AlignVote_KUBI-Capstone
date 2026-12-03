// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// Interface matching the verifier contract Noir generates (added in Step 3).
interface IVerifier {
    function verify(bytes calldata proof, bytes32[] calldata publicInputs) external view returns (bool);
}

/// AlignVote: an AI agent can vote for a user only with permission and a valid ZK receipt.
/// Every vote sits as "pending" for 24 hours so the user can cancel it.
contract AlignVote {
    uint256 public constant NUM_TOPICS = 5; // Security, Marketing, Dev Grants, Treasury, Governance
    uint256 public constant CANCEL_WINDOW = 24 hours;

    uint8 public constant YES = 1;
    uint8 public constant NO = 2;

    enum Status { None, Pending, Cancelled, Counted }

    struct Proposal {
        uint8[5] topicScores; // shared AI summary, 0/1/2 per topic, public before voting
        uint64 endTime;
        uint256 yesVotes;
        uint256 noVotes;
    }

    struct Vote {
        uint8 choice;
        uint64 castAt;
        Status status;
    }

    struct Permission {
        address agent;
        uint64 expiry;
    }

    address public owner;
    IVerifier public verifier;

    uint256 public proposalCount;
    mapping(uint256 => Proposal) private proposals;
    mapping(uint256 => mapping(address => Vote)) public votes; // proposalId => voter => vote

    mapping(address => bytes32) public rulesHash;     // user's sealed rules
    mapping(address => Permission) public permissions; // user's chosen AI agent

    event ProposalCreated(uint256 indexed id, uint8[5] topicScores, uint64 endTime);
    event RulesSet(address indexed user, bytes32 hash);
    event PermissionGranted(address indexed user, address indexed agent, uint64 expiry);
    event PermissionRevoked(address indexed user);
    event VoteCast(uint256 indexed id, address indexed voter, uint8 choice, bool byAgent);
    event VoteCancelled(uint256 indexed id, address indexed voter);
    event VoteCounted(uint256 indexed id, address indexed voter, uint8 choice);

    constructor(address _verifier) {
        owner = msg.sender;
        verifier = IVerifier(_verifier);
    }

    // ---------- Proposals ----------

    /// Posts a proposal with its agreed AI summary. Must happen before anyone votes on it.
    function createProposal(uint8[5] calldata topicScores, uint64 endTime) external returns (uint256 id) {
        require(msg.sender == owner, "only owner");
        require(endTime > block.timestamp, "end in past");
        for (uint256 i = 0; i < NUM_TOPICS; i++) require(topicScores[i] <= 2, "score > 2");

        id = ++proposalCount;
        proposals[id].topicScores = topicScores;
        proposals[id].endTime = endTime;
        emit ProposalCreated(id, topicScores, endTime);
    }

    function getProposal(uint256 id)
        external view
        returns (uint8[5] memory topicScores, uint64 endTime, uint256 yesVotes, uint256 noVotes)
    {
        Proposal storage p = proposals[id];
        return (p.topicScores, p.endTime, p.yesVotes, p.noVotes);
    }

    // ---------- User setup ----------

    function setRulesHash(bytes32 hash) external {
        rulesHash[msg.sender] = hash;
        emit RulesSet(msg.sender, hash);
    }

    function grantPermission(address agent, uint64 expiry) external {
        require(agent != address(0), "no agent");
        require(expiry > block.timestamp, "expiry in past");
        permissions[msg.sender] = Permission(agent, expiry);
        emit PermissionGranted(msg.sender, agent, expiry);
    }

    function revokePermission() external {
        delete permissions[msg.sender];
        emit PermissionRevoked(msg.sender);
    }

    // ---------- Voting ----------

    /// User votes themselves: no proof needed, they signed it with their own wallet.
    function castVote(uint256 id, uint8 choice) external {
        _recordVote(id, msg.sender, choice, false);
    }

    /// Agent votes for a user: needs permission, not expired, and a valid ZK receipt.
    function castVoteFor(address user, uint256 id, uint8 choice, bytes calldata proof) external {
        Permission memory perm = permissions[user];
        require(perm.agent == msg.sender, "no permission");
        require(block.timestamp < perm.expiry, "permission expired");
        require(rulesHash[user] != bytes32(0), "no rules set");
        require(verifier.verify(proof, publicInputs(user, id, choice)), "invalid receipt");

        _recordVote(id, user, choice, true);
    }

    /// Public inputs the ZK proof is checked against: [rulesHash, topicScores x5, choice].
    function publicInputs(address user, uint256 id, uint8 choice) public view returns (bytes32[] memory inputs) {
        inputs = new bytes32[](NUM_TOPICS + 2);
        inputs[0] = rulesHash[user];
        for (uint256 i = 0; i < NUM_TOPICS; i++) {
            inputs[i + 1] = bytes32(uint256(proposals[id].topicScores[i]));
        }
        inputs[NUM_TOPICS + 1] = bytes32(uint256(choice));
    }

    /// User cancels any pending vote (theirs or their agent's) within 24 hours.
    function cancelVote(uint256 id) external {
        Vote storage v = votes[id][msg.sender];
        require(v.status == Status.Pending, "not pending");
        require(block.timestamp < v.castAt + CANCEL_WINDOW, "window closed");
        v.status = Status.Cancelled;
        emit VoteCancelled(id, msg.sender);
    }

    /// Anyone can count a vote once its 24-hour window has passed.
    function countVote(uint256 id, address voter) external {
        Vote storage v = votes[id][voter];
        require(v.status == Status.Pending, "not pending");
        require(block.timestamp >= v.castAt + CANCEL_WINDOW, "window open");
        v.status = Status.Counted;
        if (v.choice == YES) proposals[id].yesVotes++;
        else proposals[id].noVotes++;
        emit VoteCounted(id, voter, v.choice);
    }

    function _recordVote(uint256 id, address voter, uint8 choice, bool byAgent) private {
        require(id > 0 && id <= proposalCount, "no proposal");
        require(block.timestamp < proposals[id].endTime, "voting closed");
        require(choice == YES || choice == NO, "bad choice");
        Status s = votes[id][voter].status;
        require(s == Status.None || s == Status.Cancelled, "already voted");

        votes[id][voter] = Vote(choice, uint64(block.timestamp), Status.Pending);
        emit VoteCast(id, voter, choice, byAgent);
    }
}
