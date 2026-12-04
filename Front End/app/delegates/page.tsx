"use client";
import { useEffect, useState } from "react";
import { getDelegates } from "@/lib/api";
import type { Delegate } from "@/lib/types";

export default function Delegates() {
  const [list, setList] = useState<Delegate[] | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  useEffect(() => { getDelegates().then(setList); }, []);
  if (!list) return <p className="muted">Loading delegates…</p>;

  return (
    <>
      <h1>Delegates</h1>
      <p className="lede">Every delegate vote has to match their posted promises, or it doesn't count.</p>
      <div className="notice warn">Preview with demo data. Delegate promises aren&apos;t built yet.</div>
      {list.map((d) => (
        <article className="panel" key={d.address}>
          <div className="row">
            <div><h2>{d.name}</h2><span className="hash">{d.address}</span></div>
            <div className="record"><b>{d.kept}</b> kept <b className={d.broken ? "bad" : ""}>{d.broken}</b> blocked</div>
          </div>
          <ul>{d.promises.map((p) => <li key={p}>{p}</li>)}</ul>
          <button className={`btn ${chosen === d.address ? "danger" : ""}`} onClick={() => setChosen(chosen === d.address ? null : d.address)}>
            {chosen === d.address ? "Remove delegation" : "Delegate my vote"}
          </button>
        </article>
      ))}
    </>
  );
}
