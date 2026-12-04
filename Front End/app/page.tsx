"use client";
import { useCallback, useEffect, useState } from "react";
import { useAccount } from "wagmi";
import { getDecisions, getProposals, runAgent } from "@/lib/api";
import { TOPICS, TOPIC_LABEL, type Decision, type ModelRead, type Proposal } from "@/lib/types";

export default function Proposals() {
  const { address } = useAccount();
  const [ps, setPs] = useState<Proposal[] | null>(null);
  const [ds, setDs] = useState<Decision[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setPs(await getProposals());
      setDs(address ? await getDecisions(address) : []);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [address]);
  useEffect(() => { load(); }, [load]);

  return (
    <>
      <h1>Proposals</h1>
      <p className="lede">The AI reads each proposal and scores what it really does. If readers disagree, you decide.</p>
      <RunAgent onDone={load} />
      {error && <div className="notice warn">{error}</div>}
      {ps === null && !error && <p className="muted">Loading proposals…</p>}
      {ps?.length === 0 && <p className="muted">No proposals yet. Ask the agent to read some above.</p>}
      {ps?.map((p) => <ProposalCard key={p.id} p={p} d={ds.find((x) => x.proposalId === p.id)} />)}
    </>
  );
}

function ProposalCard({ p, d }: { p: Proposal; d?: Decision }) {
  return (
    <article className="panel">
      <div className="row">
        <div>
          <span className="muted">{p.dao} · #{p.id} · ends {new Date(p.endsAt).toLocaleDateString()}</span>
          <h2>{p.title}</h2>
        </div>
        {d && <span className={`pill ${d.vote}`}>{label(d)}</span>}
      </div>
      {!p.consensus && (
        <div className="notice warn">
          The AIs disagree about what this proposal does. It could be a trick, so the agent won&apos;t vote. You decide.
          <ul>{p.problems.map((x) => <li key={x}>{x}</li>)}</ul>
        </div>
      )}
      <ul className="reads">{p.reads.map((r) => <Read key={r.model} r={r} />)}</ul>
      <p className="muted">
        Summary posted on-chain:{" "}
        {TOPICS.filter((_, i) => p.scores[i] > 0).map((t) => (
          <span className="tag" key={t}>{TOPIC_LABEL[t]} {p.scores[TOPICS.indexOf(t)]}</span>
        ))}{" "}
        {p.txLink && <a href={p.txLink} target="_blank" rel="noreferrer">view</a>}
      </p>
      {d && <p className="muted">{d.reason}{d.note ? ` (${d.note})` : ""}</p>}
    </article>
  );
}

function Read({ r }: { r: ModelRead }) {
  if (!r.scores) return <li><b>{r.model}</b> <span className="bad">couldn&apos;t read it</span> {r.error}</li>;
  const scores = r.scores;
  const main = TOPICS.filter((t) => scores[t] > 0).sort((a, b) => scores[b] - scores[a]);
  return (
    <li>
      <b>{r.model}</b> {main.map((t) => <span className="tag" key={t}>{TOPIC_LABEL[t]} {scores[t]}</span>)} {r.summary}
    </li>
  );
}

function label(d: Decision) {
  if (d.vote === "ASK") return "Needs you";
  if (d.status === "voted") return `Agent voted ${d.vote}`;
  if (d.status === "waiting") return `Agent would vote ${d.vote}`;
  return `Agent: ${d.vote} (failed)`;
}

function RunAgent({ onDone }: { onDone: () => void }) {
  const [space, setSpace] = useState("uniswapgovernance.eth");
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<string[]>([]);

  async function run(opts: { examples?: boolean; space?: string }) {
    setBusy(true);
    setLog(["Working… the AI is reading and the agent is voting. This can take a minute."]);
    try {
      const r = await runAgent(opts);
      setLog(r.log.length ? r.log : ["Nothing new."]);
      onDone();
    } catch (e) {
      setLog([(e as Error).message]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel">
      <h2>Agent</h2>
      <div className="row start">
        <button className="btn" disabled={busy} onClick={() => run({ examples: true })}>Read example proposals</button>
      </div>
      <div className="row start">
        <input className="field" value={space} onChange={(e) => setSpace(e.target.value)} aria-label="Snapshot space" />
        <button className="btn ghost" disabled={busy || !space} onClick={() => run({ space })}>Read latest from Snapshot</button>
      </div>
      {log.length > 0 && <pre className="hash">{log.join("\n")}</pre>}
    </section>
  );
}
