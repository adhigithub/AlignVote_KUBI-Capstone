"use client";
import { useCallback, useEffect, useState } from "react";
import { useAccount } from "wagmi";
import { getRules, saveRules } from "@/lib/api";
import { useAgentConfig, useSend } from "@/lib/hooks";
import { TOPICS, TOPIC_LABEL, type Rules, type RulesStatus } from "@/lib/types";

const DAYS = 30;

export default function RulesPage() {
  const { address } = useAccount();
  const { data: cfg } = useAgentConfig();
  const { send, busy, error: txError } = useSend();
  const [status, setStatus] = useState<RulesStatus | null>(null);
  const [rules, setRules] = useState<Rules | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!address) return;
    try {
      const s = await getRules(address);
      setStatus(s);
      setRules((r) => r ?? s.rules);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [address]);
  useEffect(() => { load(); }, [load]);

  if (!address) return <><h1>My rules</h1><p className="lede">Connect your wallet to set your rules.</p></>;
  if (error) return <><h1>My rules</h1><div className="notice warn">{error}</div></>;
  if (!status || !rules) return <p className="muted">Loading…</p>;

  const sealed = status.onChainHash !== null && status.onChainHash === status.rulesHash;
  const changed = TOPICS.some((t) => rules[t] !== status.rules[t]) || !status.saved;

  async function save() {
    try {
      const { rulesHash } = await saveRules(address!, rules!);
      await send("Sealing your rules on-chain…", "setRulesHash", [rulesHash]);
    } catch { /* error shown below */ }
    load();
  }

  async function toggleAgent() {
    try {
      if (status!.agentOn) await send("Turning off the agent…", "revokePermission");
      else await send("Turning on the agent…", "grantPermission", [cfg!.agent, BigInt(Math.floor(Date.now() / 1000) + DAYS * 86400)]);
    } catch { /* error shown below */ }
    load();
  }

  return (
    <>
      <h1>My rules</h1>
      <p className="lede">
        Say how much you care about each topic. Only a fingerprint goes on-chain, so nobody can see your rules there.
        Your AlignVote agent keeps a copy so it can make proofs for you.
      </p>

      <section className="panel">
        {TOPICS.map((t) => (
          <div className="rule" key={t}>
            <span className="tag">{TOPIC_LABEL[t]}</span>
            <input type="range" min={-5} max={5} value={rules[t]} aria-label={`Weight for ${TOPIC_LABEL[t]}`}
              onChange={(e) => setRules({ ...rules, [t]: +e.target.value })} />
            <span className="w">{rules[t] > 0 ? `+${rules[t]}` : rules[t]}</span>
            <span className="muted">{rules[t] > 0 ? "support" : rules[t] < 0 ? "oppose" : "don't care"}</span>
          </div>
        ))}
        <button className="btn" disabled={!!busy || (!changed && sealed)} onClick={save}>
          {sealed && !changed ? "Rules saved" : "Save rules"}
        </button>
        {status.rulesHash && <p className="hash">Fingerprint: {status.rulesHash}</p>}
        {status.saved && !sealed && <div className="notice warn">Your rules aren&apos;t sealed on-chain yet. Press Save rules.</div>}
      </section>

      <section className="panel">
        <h2>Voting agent</h2>
        <p>The agent can only cast votes for you, and every vote needs a proof that it followed your rules. It can&apos;t move your funds. You can turn it off any time.</p>
        <p className="muted">
          {status.agentOn ? `On until ${new Date(status.agentExpiry).toLocaleDateString()}.` : "Off."}
          {cfg && <> Agent address: <span className="hash">{cfg.agent}</span></>}
        </p>
        <button className={`btn ${status.agentOn ? "danger" : ""}`} disabled={!!busy || !sealed} onClick={toggleAgent}>
          {status.agentOn ? "Turn off agent" : `Allow agent to vote (${DAYS} days)`}
        </button>
        {!sealed && <p className="muted">Save your rules first.</p>}
      </section>

      {busy && <div className="notice">{busy} Confirm in your wallet.</div>}
      {txError && <div className="notice warn">{txError}</div>}
    </>
  );
}
