import { useState } from "react";
import { DEFAULT_WEIGHTS, WEIGHT_LABELS } from "../solver/setup.js";

const KINDS = [
  { key: "feuds", title: "Keep apart (hard)", help: "Never at the same table. The plan is invalid if broken." },
  { key: "together", title: "Must sit together (hard)", help: "Couples, carers. Always at the same table." },
  { key: "near", title: "Prefer together (soft)", help: "Cousins and friends. Rewarded, not required." },
  { key: "apart", title: "Prefer apart (soft)", help: "Awkward pairs. Penalised, not forbidden." },
];

function PairEditor({ kind, setup, ed }) {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const name = (id) => setup.guests.find((g) => g.id === id)?.name || id;
  const list = setup[kind.key] || [];
  return (
    <div className="box">
      <h3>{kind.title}</h3>
      <p className="muted small">{kind.help}</p>
      <ul className="pairs">
        {list.map(([x, y], i) => (
          <li key={`${x}-${y}`}>
            {name(x)} and {name(y)}
            <button className="x" onClick={() => ed.removePair(kind.key, i)} aria-label="Remove rule">×</button>
          </li>
        ))}
      </ul>
      <div className="add-row">
        <select value={a} onChange={(e) => setA(e.target.value)} aria-label="First guest">
          <option value="">First guest</option>
          {setup.guests.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
        <select value={b} onChange={(e) => setB(e.target.value)} aria-label="Second guest">
          <option value="">Second guest</option>
          {setup.guests.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
        <button className="btn" disabled={!a || !b || a === b} onClick={() => { ed.addPair(kind.key, a, b); setA(""); setB(""); }}>Add</button>
      </div>
    </div>
  );
}

export default function RulesTab({ s, ed }) {
  const { setup } = s;
  const w = { ...DEFAULT_WEIGHTS, ...(setup.weights || {}) };
  return (
    <div>
      <p className="muted small">
        Hard rules (capacity, keep apart, must sit together, wheelchair space and access, locked seats) are never traded for comfort. Soft rules below are scored, and you choose how much each one matters.
      </p>
      <div className="box">
        <h3>How much does each comfort rule matter?</h3>
        {Object.keys(DEFAULT_WEIGHTS).map((k) => (
          <label className="slider" key={k}>
            <span>{WEIGHT_LABELS[k]} <b>{w[k]}</b></span>
            <input type="range" min="0" max={k === "near" || k === "apart" || k === "child" ? 40 : 20} value={w[k]} onChange={(e) => ed.setWeight(k, parseInt(e.target.value, 10))} />
          </label>
        ))}
        <button className="link" onClick={ed.resetWeights}>Reset to defaults</button>
        <p className="muted small">Run the solver again after changing weights.</p>
      </div>
      {KINDS.map((k) => <PairEditor key={k.key} kind={k} setup={setup} ed={ed} />)}
    </div>
  );
}
