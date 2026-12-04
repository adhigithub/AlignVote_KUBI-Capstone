"use client";
import { useState } from "react";
import { getProof } from "@/lib/api";
import { TOPICS, TOPIC_LABEL, type CastVote } from "@/lib/types";

const INPUT_NAMES = ["Your rules fingerprint", ...TOPICS.map((t) => `${TOPIC_LABEL[t]} score`), "Vote (1 = YES, 2 = NO)"];

export default function Receipt({ v }: { v: CastVote }) {
  if (!v.byAgent) {
    return (
      <div className="receipt generating">
        <div className="receipt-head"><strong>You voted directly</strong><span>Vote: {v.vote}</span></div>
        <p>You signed this vote with your own wallet, so no proof is needed.</p>
      </div>
    );
  }
  return (
    <div className="receipt verified">
      <div className="receipt-head">
        <strong>Proof verified on-chain</strong>
        <span>Vote: {v.vote}</span>
      </div>
      <dl>
        <dt>Rules commitment</dt><dd className="hash">{v.rulesHash.slice(0, 18)}…</dd>
        <dt>Proposal summary</dt>
        <dd>{TOPICS.filter((_, i) => v.scores[i] > 0).map((t) => `${TOPIC_LABEL[t]} ${v.scores[TOPICS.indexOf(t)]}`).join(", ") || "none"}</dd>
        {v.txHash && (
          <>
            <dt>Transaction</dt>
            <dd className="hash">{v.txLink ? <a href={v.txLink} target="_blank" rel="noreferrer" style={{ color: "inherit" }}>{v.txHash}</a> : v.txHash}</dd>
          </>
        )}
      </dl>
      <details>
        <summary>What this proves</summary>
        <p><b>Proves:</b> this vote follows the rules you committed to, applied to the proposal summary posted on-chain. Your rules are not revealed.</p>
        <p><b>Doesn&apos;t prove:</b> that the AI read the proposal correctly. Check its summary above.</p>
      </details>
      {v.txHash && <RawProof txHash={v.txHash} />}
    </div>
  );
}

function RawProof({ txHash }: { txHash: string }) {
  const [data, setData] = useState<Awaited<ReturnType<typeof getProof>> | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function open(e: React.SyntheticEvent<HTMLDetailsElement>) {
    if (!e.currentTarget.open || data) return;
    try { setData(await getProof(txHash)); } catch (err) { setError((err as Error).message); }
  }

  return (
    <details onToggle={open}>
      <summary>Show raw proof</summary>
      {error && <p className="bad">{error}</p>}
      {!data && !error && <p>Loading…</p>}
      {data && (
        <>
          <p>Public inputs the contract checked the proof against:</p>
          <dl>
            {data.publicInputs.map((x, i) => (
              <div key={i} style={{ display: "contents" }}>
                <dt>{INPUT_NAMES[i] ?? `Input ${i}`}</dt>
                <dd className="hash">{i === 0 ? x : BigInt(x).toString()}</dd>
              </div>
            ))}
          </dl>
          <p>The proof ({data.bytes.toLocaleString()} bytes):</p>
          <div className="hash" style={{ maxHeight: "12rem", overflow: "auto" }}>{data.proof}</div>
        </>
      )}
    </details>
  );
}
