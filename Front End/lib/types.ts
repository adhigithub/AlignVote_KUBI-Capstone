export type Choice = "YES" | "NO";
export type Decision = { proposalId: string; vote: Choice | "ASK"; reason: string };
export type ModelRead = { model: "OpenAI" | "Claude" | "Mistral"; category: string; summary: string };
export type Proposal = {
  id: string; dao: string; title: string; amount?: string; endsAt: string;
  reads: ModelRead[]; consensus: boolean;
};
export type ProofStatus = "generating" | "verified" | "rejected";
export type CastVote = {
  id: string; proposalId: string; title: string; vote: Choice; castAt: number;
  proof: ProofStatus; cancelled?: boolean; txHash?: string; rulesHash: string; featuresHash: string;
};
export type Rule = { id: string; topic: string; weight: number }; // weight -3..+3
export type Delegate = { address: string; name: string; promises: string[]; kept: number; broken: number };
