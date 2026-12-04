"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useAccount } from "wagmi";
import { getVotes } from "@/lib/api";
import type { CastVote } from "@/lib/types";
import Countdown from "@/components/Countdown";

const WINDOW_MS = 24 * 60 * 60 * 1000;

/** A simple history of your votes. Proofs, disputes, and voting live on the Proposals page. */
export default function Votes() {
  const { address } = useAccount();
  const [votes, setVotes] = useState<CastVote[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (address) getVotes(address).then(setVotes).catch((e) => setError(e.message));
  }, [address]);

  if (!address) return <><h1>Votes</h1><p className="lede">Connect your wallet to see your votes.</p></>;
  if (error) return <><h1>Votes</h1><div className="notice warn">{error}</div></>;
  if (!votes) return <p className="muted">Loading votes…</p>;

  return (
    <>
      <h1>Votes</h1>
      <p className="lede">Every vote cast for you. To see a proof or dispute a vote, open it on the <Link href="/">Proposals</Link> page.</p>
      {votes.length === 0 && <p className="muted">No votes yet.</p>}
      {votes.map((v) => (
        <div className="panel" key={v.proposalId}>
          <div className="row">
            <b>{v.title}</b>
            <span className={`pill ${v.status === "Cancelled" ? "ASK" : v.vote}`}>{v.status === "Cancelled" ? "Cancelled" : v.vote}</span>
          </div>
          <div className="row">
            <span className="muted">
              {v.byAgent ? "Agent, with a verified proof" : "You, with your wallet"} · {new Date(v.castAt).toLocaleString()}
            </span>
            {v.status === "Pending" && Date.now() < v.castAt + WINDOW_MS && (
              <span className="muted"><Countdown until={v.castAt + WINDOW_MS} /></span>
            )}
          </div>
        </div>
      ))}
    </>
  );
}
