"use client";
import { useEffect, useState } from "react";
import { getRules, hashRules } from "@/lib/api";
import type { Rule } from "@/lib/types";

export default function Rules() {
  const [rules, setRules] = useState<Rule[]>([]);
  const [topic, setTopic] = useState("");
  const [hash, setHash] = useState<string | null>(null);
  const [agentOn, setAgentOn] = useState(false);
  useEffect(() => { getRules().then(setRules); }, []);

  const setWeight = (id: string, weight: number) => setRules(rules.map((r) => (r.id === id ? { ...r, weight } : r)));
  const add = () => {
    if (!topic.trim()) return;
    setRules([...rules, { id: crypto.randomUUID(), topic: topic.trim().toLowerCase().replace(/\s+/g, "_"), weight: 0 }]);
    setTopic("");
  };
  const save = async () => setHash(await hashRules(rules));

  return (
    <>
      <h1>My rules</h1>
      <p className="lede">Say what you care about. Your rules stay on this device. Only a fingerprint goes onchain.</p>
      <section className="panel">
        {rules.map((r) => (
          <div className="rule" key={r.id}>
            <span className="tag">{r.topic}</span>
            <input type="range" min={-3} max={3} value={r.weight} onChange={(e) => setWeight(r.id, +e.target.value)} aria-label={`Weight for ${r.topic}`} />
            <span className="w">{r.weight > 0 ? `+${r.weight}` : r.weight}</span>
            <button className="link" onClick={() => setRules(rules.filter((x) => x.id !== r.id))}>Remove</button>
          </div>
        ))}
        <div className="row start">
          <input className="field" placeholder="Add a topic, like treasury transfers" value={topic} onChange={(e) => setTopic(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} />
          <button className="btn ghost" onClick={add}>Add rule</button>
        </div>
        <button className="btn" onClick={save}>Save rules</button>
        {hash && <p className="hash">Fingerprint: {hash.slice(0, 26)}…</p>}
      </section>

      <section className="panel">
        <h2>Voting agent</h2>
        <p>The agent can only cast votes for you. It can't move your funds. You can turn it off any time.</p>
        <button className={`btn ${agentOn ? "danger" : ""}`} onClick={() => setAgentOn(!agentOn)}>
          {agentOn ? "Turn off agent" : "Allow agent to vote"}
        </button>
      </section>
    </>
  );
}
