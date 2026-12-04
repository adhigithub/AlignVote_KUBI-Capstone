import * as mock from "./mocks";
import type { Decision, Delegate, Proposal, Rule } from "./types";

const USE_MOCKS = process.env.NEXT_PUBLIC_USE_MOCKS !== "false";
const BASE = process.env.NEXT_PUBLIC_API_URL ?? "";
const wait = (ms = 300) => new Promise((r) => setTimeout(r, ms));

async function get<T>(path: string, fixture: T): Promise<T> {
  if (USE_MOCKS) { await wait(); return fixture; }
  const res = await fetch(`${BASE}${path}`);
  if (!res.ok) throw new Error(`${path} failed: ${res.status}`);
  return res.json();
}

export const getProposals = (): Promise<Proposal[]> => get("/proposals", mock.proposals);
export const getDecisions = (): Promise<Decision[]> => get("/decisions", mock.decisions);
export const getDelegates = (): Promise<Delegate[]> => get("/delegates", mock.delegates);
export const getRules = (): Promise<Rule[]> => get("/rules", mock.defaultRules);
// Hash is computed in the browser: rules never leave the device in plain text.
export async function hashRules(rules: Rule[]): Promise<string> {
  const data = new TextEncoder().encode(JSON.stringify(rules));
  const buf = await crypto.subtle.digest("SHA-256", data);
  return "0x" + Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
