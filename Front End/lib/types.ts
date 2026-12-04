export type Choice = "YES" | "NO";
export type Topic = "Security" | "Marketing" | "DevGrants" | "Treasury" | "Governance";
export const TOPICS: Topic[] = ["Security", "Marketing", "DevGrants", "Treasury", "Governance"];
export const TOPIC_LABEL: Record<Topic, string> = {
  Security: "Security",
  Marketing: "Marketing",
  DevGrants: "Developer grants",
  Treasury: "Treasury spending",
  Governance: "Governance changes",
};

export type Config = {
  network: "local" | "baseSepolia";
  chainId: number;
  explorer: string | null;
  alignVote: `0x${string}`;
  agent: `0x${string}`;
};

/** One AI's reading of a proposal (0 = not at all, 1 = a little, 2 = a lot). */
export type ModelRead =
  | { model: string; scores: Record<Topic, number>; summary: string; error?: undefined }
  | { model: string; error: string; scores?: undefined; summary?: undefined };

export type Proposal = {
  id: number; // on-chain proposal id
  dao: string;
  title: string;
  body: string;
  endsAt: number; // ms
  reads: ModelRead[];
  consensus: boolean;
  problems: string[];
  scores: number[]; // the summary posted on-chain, in TOPICS order
  txLink: string | null;
};

export type Decision = {
  proposalId: number;
  vote: Choice | "ASK";
  score: number;
  reason: string;
  status: "voted" | "ask" | "waiting" | "failed";
  note?: string;
  txLink: string | null;
};

export type CastVote = {
  proposalId: number;
  title: string;
  vote: Choice;
  castAt: number; // ms
  status: "Pending" | "Cancelled" | "Counted";
  byAgent: boolean;
  rulesHash: string;
  scores: number[];
  txHash: string | null;
  txLink: string | null;
};

export type Rules = Record<Topic, number>; // each -5..+5

export type RulesStatus = {
  rules: Rules;
  saved: boolean;
  rulesHash: string | null;
  onChainHash: string | null;
  agentOn: boolean;
  agentExpiry: number;
};

export type Delegate = { address: string; name: string; promises: string[]; kept: number; broken: number };
