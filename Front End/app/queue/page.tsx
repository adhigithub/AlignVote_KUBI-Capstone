"use client";
import { useEffect, useState } from "react";
import { getDecisions, getProposals } from "@/lib/api";
import type { CastVote, Choice, Decision, Proposal } from "@/lib/types";
import Countdown from "@/components/Countdown";
import Receipt from "@/components/Receipt";

const WINDOW_MS = Number(process.env.NEXT_PUBLIC_WINDOW_SECONDS ?? 86400) * 1000;
const fake = (n: number) => "0x" + Array.from({ length: n }, () => Math.floor(Math.random() * 16).toString(16)).join("");

export default function Queue() {
  const [ps, setPs] = useState<Proposal[]>([]);
  const [ds, setDs] = useState<Decision[]>([]);
  const [votes, setVotes] = useState<CastVote[]>([]);

  useEffect(() => {
    Promise.all([getProposals(), getDecisions()]).then(([p, d]) => {
      setPs(p); setDs(d);
      // Mock: agent has already cast its non-ASK votes.
      setVotes(d.filter((x) => x.vote !== "ASK").map((x) => cast(p, x.proposalId, x.vote as Choice)));
    });
  }, []);

  function cast(list: Proposal[], proposalId: string, vote: Choice): CastVote {
    const title = list.find((p) => p.id === proposalId)?.title ?? proposalId;
    return { id: fake(8), proposalId, title, vote, castAt: Date.now(), proof: "verified", rulesHash: fake(64), featuresHash: fake(64), txHash: fake(64) };
  }
  const decide = (proposalId: string, vote: Choice) => setVotes((v) => [cast(ps, proposalId, vote), ...v]);
  const cancel = (id: string) => setVotes((v) => v.map((x) => (x.id === id ? { ...x, cancelled: true } : x)));

  const asks = ds.filter((d) => d.vote === "ASK" && !votes.some((v) => v.proposalId === d.proposalId));

  return (
    <>
      <h1>Votes</h1>
      <h2>Waiting on you</h2>
      {asks.length === 0 && <p className="muted">Nothing needs your decision right now.</p>}
      {asks.map((d) => (
        <div className="panel" key={d.proposalId}>
          <b>{ps.find((p) => p.id === d.proposalId)?.title}</b>
          <p className="muted">{d.reason}</p>
          <div className="row start">
            <button className="btn" onClick={() => decide(d.proposalId, "YES")}>Vote YES</button>
            <button className="btn ghost" onClick={() => decide(d.proposalId, "NO")}>Vote NO</button>
          </div>
        </div>
      ))}
      <h2>Cast votes</h2>
      {votes.map((v) => (
        <div className="panel" key={v.id}>
          <div className="row">
            <b>{v.title}</b>
            <span className={`pill ${v.cancelled ? "ASK" : v.vote}`}>{v.cancelled ? "Cancelled" : v.vote}</span>
          </div>
          {!v.cancelled && (
            <div className="row">
              <span className="muted"><Countdown until={v.castAt + WINDOW_MS} /></span>
              <button className="btn ghost" onClick={() => cancel(v.id)}>Cancel vote</button>
            </div>
          )}
          <Receipt v={v} />
        </div>
      ))}
    </>
  );
}
