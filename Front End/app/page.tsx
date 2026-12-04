"use client";
import { useCallback, useEffect, useState } from "react";
import { useAccount } from "wagmi";
import { getDecisions, getProposals, getVotes, runAgent } from "@/lib/api";
import { useSend } from "@/lib/hooks";
import { CHOICE } from "@/lib/chain";
import { TOPICS, TOPIC_LABEL, type CastVote, type Choice, type Decision, type ModelRead, type Proposal } from "@/lib/types";
import Countdown from "@/components/Countdown";
import Receipt from "@/components/Receipt";

const WINDOW_MS = 24 * 60 * 60 * 1000; // the contract's cancel window

export default function Proposals() {
  const { address } = useAccount();
  const tx = useSend();
  const [ps, setPs] = useState<Proposal[] | null>(null);
  const [ds, setDs] = useState<Decision[]>([]);
  const [votes, setVotes] = useState<CastVote[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setPs(await getProposals());
      if (address) {
        const [d, v] = await Promise.all([getDecisions(address), getVotes(address)]);
        setDs(d); setVotes(v);
      } else {
        setDs([]); setVotes([]);
      }
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [address]);
  useEffect(() => { load(); }, [load]);

  return (
    <>
      <h1>Proposals</h1>
      <p className="lede">The AI reads each proposal and your agent votes with a proof. Check its work, and dispute any vote within 24 hours.</p>
      <RunAgent onDone={load} />
      {tx.busy && <div className="notice">{tx.busy} Confirm in your wallet.</div>}
      {tx.error && <div className="notice warn">{tx.error}</div>}
      {error && <div className="notice warn">{error}</div>}
      {ps === null && !error && <p className="muted">Loading proposals…</p>}
      {ps?.length === 0 && <p className="muted">No proposals yet. Ask the agent to read some above.</p>}
      {ps?.map((p) => (
        <ProposalCard key={p.id} p={p} connected={!!address} tx={tx} reload={load}
          d={ds.find((x) => x.proposalId === p.id)} v={votes.find((x) => x.proposalId === p.id)} />
      ))}
    </>
  );
}

type Tx = ReturnType<typeof useSend>;

function ProposalCard({ p, d, v, connected, tx, reload }: {
  p: Proposal; d?: Decision; v?: CastVote; connected: boolean; tx: Tx; reload: () => void;
}) {
  return (
    <article className="panel">
      <div className="row">
        <div>
          <span className="muted">{p.dao} · #{p.id} · ends {new Date(p.endsAt).toLocaleDateString()}</span>
          <h2>{p.title}</h2>
        </div>
        {connected && <span className={`pill ${pillClass(d, v)}`}>{pillText(d, v)}</span>}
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

      {connected && <MyVote p={p} d={d} v={v} tx={tx} reload={reload} />}
    </article>
  );
}

/** Your vote on this proposal: the agent's reasoning, its proof, and disputing / voting yourself. */
function MyVote({ p, d, v, tx, reload }: { p: Proposal; d?: Decision; v?: CastVote; tx: Tx; reload: () => void }) {
  const [disputing, setDisputing] = useState(false);
  const active = v && v.status !== "Cancelled" ? v : undefined;
  const windowOpen = active?.status === "Pending" && Date.now() < active.castAt + WINDOW_MS;
  const votingOpen = p.endsAt > Date.now();

  async function voteMyself(choice: Choice) {
    try {
      if (active) await tx.send("Cancelling the current vote…", "cancelVote", [BigInt(p.id)]);
      await tx.send(`Casting your ${choice} vote…`, "castVote", [BigInt(p.id), CHOICE[choice]]);
      setDisputing(false);
    } catch { /* error shown at the top */ }
    reload();
  }

  async function cancelOnly() {
    try { await tx.send("Cancelling your vote…", "cancelVote", [BigInt(p.id)]); } catch { /* shown at top */ }
    reload();
  }

  return (
    <section style={{ borderTop: "1px solid var(--line)", marginTop: "1rem", paddingTop: ".8rem" }}>
      {d && <p className="muted">{d.reason}{d.note ? ` (${d.note})` : ""}</p>}

      {active && (
        <>
          <div className="row">
            <span>{active.byAgent ? "Your agent voted" : "You voted"} <b>{active.vote}</b></span>
            {windowOpen
              ? <span className="muted"><Countdown until={active.castAt + WINDOW_MS} /></span>
              : <span className="muted">{active.status === "Counted" ? "Counted" : "Cancel window closed"}</span>}
          </div>
          <details>
            <summary>View proof</summary>
            <Receipt v={active} />
          </details>
        </>
      )}
      {v?.status === "Cancelled" && <p className="muted">You cancelled the {v.byAgent ? "agent's" : ""} vote.</p>}

      {/* Dispute / vote yourself */}
      {active && windowOpen && active.byAgent && !disputing && (
        <div className="row start">
          <button className="btn ghost" disabled={!!tx.busy} onClick={() => setDisputing(true)}>Dispute &amp; vote yourself</button>
        </div>
      )}
      {active && windowOpen && !active.byAgent && (
        <div className="row start">
          <button className="btn ghost" disabled={!!tx.busy} onClick={cancelOnly}>Cancel my vote</button>
        </div>
      )}
      {((active && windowOpen && active.byAgent && disputing) || (!active && votingOpen)) && (
        <div className="panel" style={{ margin: ".8rem 0 0" }}>
          <b>{active ? "Dispute the agent's vote" : "Vote yourself"}</b>
          <p className="muted">
            {active
              ? `This cancels the agent's ${active.vote} vote and casts yours instead (2 wallet confirmations).`
              : d?.vote === "ASK" ? "Your agent left this one to you." : "Cast your own vote with your wallet."}
          </p>
          <div className="row start">
            <button className="btn" disabled={!!tx.busy} onClick={() => voteMyself("YES")}>Vote YES</button>
            <button className="btn ghost" disabled={!!tx.busy} onClick={() => voteMyself("NO")}>Vote NO</button>
            {disputing && <button className="link" onClick={() => setDisputing(false)}>Never mind</button>}
          </div>
        </div>
      )}
    </section>
  );
}

function pillClass(d?: Decision, v?: CastVote) {
  if (v && v.status !== "Cancelled") return v.vote;
  return d?.vote === "ASK" || !d ? "ASK" : d.vote;
}

function pillText(d?: Decision, v?: CastVote) {
  if (v && v.status !== "Cancelled") return `${v.byAgent ? "Agent voted" : "You voted"} ${v.vote}`;
  if (!d || d.vote === "ASK") return "Needs you";
  if (d.status === "waiting") return `Agent would vote ${d.vote}`;
  return "Needs you";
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
