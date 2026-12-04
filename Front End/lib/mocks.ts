import type { Delegate, Decision, Proposal, Rule } from "./types";

export const proposals: Proposal[] = [
  { id: "p1", dao: "Aave", title: "Fund an external security audit of v4 contracts", amount: "$180,000", endsAt: "Dec 8",
    consensus: true, reads: [
      { model: "OpenAI", category: "security", summary: "Pays an outside firm to audit the v4 contracts." },
      { model: "Claude", category: "security", summary: "One-time audit spend from the treasury, no recurring cost." },
      { model: "Mistral", category: "security", summary: "Audit funding for v4 smart contracts." } ] },
  { id: "p2", dao: "Uniswap", title: "Q1 brand campaign and influencer partnerships", amount: "$1,200,000", endsAt: "Dec 10",
    consensus: true, reads: [
      { model: "OpenAI", category: "marketing_spend", summary: "Large marketing budget for influencers." },
      { model: "Claude", category: "marketing_spend", summary: "Treasury spend on brand campaigns, no measurable targets." },
      { model: "Mistral", category: "marketing_spend", summary: "Quarterly marketing and partnerships." } ] },
  { id: "p3", dao: "Compound", title: "Update oracle config (see attached parameters)", endsAt: "Dec 6",
    consensus: false, reads: [
      { model: "OpenAI", category: "infrastructure", summary: "Routine oracle parameter update." },
      { model: "Claude", category: "treasury_transfer", summary: "Parameter text also moves funds to a new address." },
      { model: "Mistral", category: "infrastructure", summary: "Oracle configuration change." } ] },
  { id: "p4", dao: "Lido", title: "Grant program for new validator tooling", amount: "$75,000", endsAt: "Dec 12",
    consensus: true, reads: [
      { model: "OpenAI", category: "grants", summary: "Grants for validator tooling." },
      { model: "Claude", category: "grants", summary: "Small grant pool for developer tools." },
      { model: "Mistral", category: "grants", summary: "Funding for validator tooling projects." } ] },
];

export const decisions: Decision[] = [
  { proposalId: "p1", vote: "YES", reason: "Security rule +3 outweighs the spend." },
  { proposalId: "p2", vote: "NO", reason: "Marketing spend rule -2, amount is large." },
  { proposalId: "p3", vote: "ASK", reason: "The three AIs disagree. This may be hiding a treasury transfer." },
  { proposalId: "p4", vote: "ASK", reason: "Close call: grants score 0, so your rules don't decide it." },
];

export const defaultRules: Rule[] = [
  { id: "r1", topic: "security", weight: 3 },
  { id: "r2", topic: "marketing_spend", weight: -2 },
  { id: "r3", topic: "grants", weight: 0 },
];

export const delegates: Delegate[] = [
  { address: "0x9A1c…41e7", name: "mara.eth", kept: 41, broken: 0,
    promises: ["Vote NO on marketing spend over $500k", "Vote YES on security audits"] },
  { address: "0x3Fd2…b08a", name: "kestrel", kept: 17, broken: 3,
    promises: ["Vote NO on any treasury transfer without a milestone plan"] },
];
