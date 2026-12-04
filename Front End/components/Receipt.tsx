import type { CastVote } from "@/lib/types";

const label = { generating: "Generating proof…", verified: "Proof verified", rejected: "Proof rejected" };

export default function Receipt({ v }: { v: CastVote }) {
  return (
    <div className={`receipt ${v.proof}`}>
      <div className="receipt-head">
        <strong>{label[v.proof]}</strong>
        <span>Vote: {v.vote}</span>
      </div>
      <dl>
        <dt>Rules commitment</dt><dd className="hash">{v.rulesHash.slice(0, 18)}…</dd>
        <dt>Proposal features</dt><dd className="hash">{v.featuresHash.slice(0, 18)}…</dd>
        {v.txHash && (<><dt>Transaction</dt><dd className="hash">{v.txHash}</dd></>)}
      </dl>
      <details>
        <summary>What this proves</summary>
        <p><b>Proves:</b> this vote follows the rules you committed to, applied to the proposal details the three AIs agreed on. Your rules are not revealed.</p>
        <p><b>Doesn't prove:</b> that the AIs read the proposal correctly. Check their summaries on the proposal page.</p>
      </details>
    </div>
  );
}
