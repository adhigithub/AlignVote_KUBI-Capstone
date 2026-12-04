"use client";
import { useCallback, useEffect, useState } from "react";
import { useAccount } from "wagmi";
import { getDecisions, getProposals, getVotes } from "@/lib/api";
import { useSend } from "@/lib/hooks";
import { CHOICE } from "@/lib/chain";
import type { CastVote, Choice, Decision, Proposal } from "@/lib/types";
import Countdown from "@/components/Countdown";
import Receipt from "@/components/Receipt";

const WINDOW_MS = 24 * 60 * 60 * 1000; // the contract's cancel window

export default function Queue() {
  const { address } = useAccount();
  const { send, busy, error: txError } = useSend();
  const [ps, setPs] = useState<Proposal[]>([]);
  const [ds, setDs] = useState<Decision[]>([]);
  const [votes, setVotes] = useState<CastVote[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!address) return;
    try {
      const [p, d, v] = await Promise.all([getProposals(), getDecisions(address), getVotes(address)]);
      setPs(p); setDs(d); setVotes(v); setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [address]);
  useEffect(() => { load(); }, [load]);

  if (!address) return <><h1>Votes</h1><p className="lede">Connect your wallet to see your votes.</p></>;
  if (error) return <><h1>Votes</h1><div className="notice warn">{error}</div></>;
  if (!votes) return <p className="muted">Loading votes…</p>;

  // Proposals you still need to decide: the agent asked you, or it couldn't vote, and you have no active vote
  const active = (id: number) => votes.some((v) => v.proposalId === id && v.status !== "Cancelled");
  const asks = ps.filter((p) => p.endsAt > Date.now() && !active(p.id)).filter((p) => {
    const d = ds.find((x) => x.proposalId === p.id);
    return !d || d.status !== "voted" || votes.some((v) => v.proposalId === p.id && v.status === "Cancelled");
  });

  async function vote(id: number, choice: Choice) {
    try { await send(`Voting ${choice}…`, "castVote", [BigInt(id), CHOICE[choice]]); } catch { /* shown below */ }
    load();
  }
  async function cancel(id: number) {
    try { await send("Cancelling…", "cancelVote", [BigInt(id)]); } catch { /* shown below */ }
    load();
  }

  return (
    <>
      <h1>Votes</h1>
      {busy && <div className="notice">{busy} Confirm in your wallet.</div>}
      {txError && <div className="notice warn">{txError}</div>}

      <h2>Waiting on you</h2>
      {asks.length === 0 && <p className="muted">Nothing needs your decision right now.</p>}
      {asks.map((p) => {
        const d = ds.find((x) => x.proposalId === p.id);
        return (
          <div className="panel" key={p.id}>
            <b>{p.title}</b>
            <p className="muted">{d ? `${d.reason}${d.note ? ` (${d.note})` : ""}` : "Your agent hasn't looked at this for you yet."}</p>
            <div className="row start">
              <button className="btn" disabled={!!busy} onClick={() => vote(p.id, "YES")}>Vote YES</button>
              <button className="btn ghost" disabled={!!busy} onClick={() => vote(p.id, "NO")}>Vote NO</button>
            </div>
          </div>
        );
      })}

      <h2>Cast votes</h2>
      {votes.length === 0 && <p className="muted">No votes yet.</p>}
      {votes.map((v) => {
        const open = v.status === "Pending" && Date.now() < v.castAt + WINDOW_MS;
        return (
          <div className="panel" key={v.proposalId}>
            <div className="row">
              <b>{v.title}</b>
              <span className={`pill ${v.status === "Cancelled" ? "ASK" : v.vote}`}>{v.status === "Cancelled" ? "Cancelled" : v.vote}</span>
            </div>
            {open && (
              <div className="row">
                <span className="muted"><Countdown until={v.castAt + WINDOW_MS} /></span>
                <button className="btn ghost" disabled={!!busy} onClick={() => cancel(v.proposalId)}>Cancel vote</button>
              </div>
            )}
            {v.status === "Pending" && !open && <p className="muted">Cancel window closed. This vote will be counted.</p>}
            <Receipt v={v} />
          </div>
        );
      })}
    </>
  );
}
