import { z } from "zod";

// The 5 topics, in the same order as the smart contract and the ZK circuit.
export const TOPICS = ["Security", "Marketing", "DevGrants", "Treasury", "Governance"];

export const TOPIC_HELP = {
  Security: "audits, bug bounties, protecting funds or contracts",
  Marketing: "ads, campaigns, events, sponsorships, growth, branding",
  DevGrants: "paying developers or teams to build things",
  Treasury: "moving, investing, or spending large amounts of the DAO's money",
  Governance: "changing voting rules, councils, delegates, or how decisions are made",
};

// What every AI must return: 0, 1, or 2 per topic, plus a one-line summary.
const score = z.number().int().min(0).max(2);
export const ScoresSchema = z.object({
  Security: score,
  Marketing: score,
  DevGrants: score,
  Treasury: score,
  Governance: score,
  summary: z.string(),
});

// Turns { Security: 1, Marketing: 2, ... } into [1, 2, ...] for the contract and circuit.
export function toArray(scores) {
  return TOPICS.map((t) => scores[t]);
}
