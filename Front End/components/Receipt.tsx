import { TOPICS, TOPIC_LABEL, type CastVote } from "@/lib/types";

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
        <p><b>Doesn&apos;t prove:</b> that the AI read the proposal correctly. Check its summary on the proposal page.</p>
      </details>
    </div>
  );
}
