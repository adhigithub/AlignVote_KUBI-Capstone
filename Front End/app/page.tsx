"use client";
import { useEffect, useState } from "react";
import { getDecisions, getProposals } from "@/lib/api";
import type { Decision, Proposal } from "@/lib/types";

export default function Proposals() {
  const [ps, setPs] = useState<Proposal[] | null>(null);
  const [ds, setDs] = useState<Decision[]>([]);
  useEffect(() => { getProposals().then(setPs); getDecisions().then(setDs); }, []);
  if (!ps) return <p className="muted">Loading proposals…</p>;

  return (
    <>
      <h1>Open proposals</h1>
      <p className="lede">Three AIs read each one. If they disagree, you decide.</p>
      {ps.map((p) => {
        const d = ds.find((x) => x.proposalId === p.id);
        return (
          <article className="panel" key={p.id}>
            <div className="row">
              <div>
                <span className="muted">{p.dao} · ends {p.endsAt}</span>
                <h2>{p.title}</h2>
                {p.amount && <span className="muted">Requests {p.amount}</span>}
              </div>
              {d && <span className={`pill ${d.vote}`}>{d.vote === "ASK" ? "Needs you" : `Agent: ${d.vote}`}</span>}
            </div>
            {!p.consensus && (
              <div className="notice warn">The AIs disagree about what this proposal does. It could be a trick, so you decide.</div>
            )}
            <ul className="reads">
              {p.reads.map((r) => (
                <li key={r.model}><b>{r.model}</b> <span className="tag">{r.category}</span> {r.summary}</li>
              ))}
            </ul>
            {d && <p className="muted">{d.reason}</p>}
          </article>
        );
      })}
    </>
  );
}
