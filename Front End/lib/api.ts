// Talks to the AlignVote agent (agent/src/server.js).
import * as mock from "./mocks";
import type { CastVote, Config, Decision, Delegate, Proposal, Rules, RulesStatus } from "./types";

const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4001/api";

async function call<T>(path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, body === undefined ? {} : {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Can't reach the AlignVote agent. Is it running? (cd agent && npm run server)");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `${path} failed: ${res.status}`);
  return data as T;
}

export const getConfig = () => call<Config>("/config");
export const getProposals = () => call<Proposal[]>("/proposals");
export const getDecisions = (user: string) => call<Decision[]>(`/decisions?user=${user}`);
export const getVotes = (user: string) => call<CastVote[]>(`/votes?user=${user}`);
export const getRules = (user: string) => call<RulesStatus>(`/rules?user=${user}`);

/** The raw ZK receipt from an agent vote transaction. */
export const getProof = (txHash: string) =>
  call<{ proof: string; bytes: number; publicInputs: string[]; vote: string }>(`/proof?tx=${txHash}`);

/** Saves rules with the agent; returns the fingerprint to seal on-chain with your wallet. */
export const saveRules = (user: string, rules: Rules) => call<{ rulesHash: `0x${string}` }>("/rules", { user, rules });

/** Asks the agent to read proposals and vote for everyone who turned it on. */
export const runAgent = (opts: { examples?: boolean; space?: string; count?: number }) =>
  call<{ log: string[] }>("/run", opts);

// Delegate promises aren't built yet: demo data for now.
export const getDelegates = async (): Promise<Delegate[]> => mock.delegates;
