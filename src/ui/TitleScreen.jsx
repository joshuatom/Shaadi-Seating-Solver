import { useState } from "react";

const SOFT = [
  ["family", "Families together", 10],
  ["warmth", "Warm tables for elderly guests", 6],
  ["sides", "Bride and groom sides together", 4],
  ["veg", "Veg guests at veg tables", 3],
  ["kids", "Children near a family adult", 5],
];

const css = `
.ts-root{position:fixed;inset:0;overflow-y:auto;z-index:50;color:#fff;
  font-family:'Hanken Grotesk',sans-serif;perspective:1400px;
  background:linear-gradient(160deg,#2a0f1a,#4a1b24 55%,#7a3b1c);
  transition:opacity .9s ease .35s}
.ts-root.leaving{opacity:0;pointer-events:none}
.ts-content{max-width:980px;margin:0 auto;padding:48px 20px 80px;
  transition:transform 1.1s cubic-bezier(.65,0,.35,1),opacity .8s ease;
  transform-origin:50% 40%}
.ts-root.leaving .ts-content{transform:translateZ(500px) scale(1.2);opacity:0}
.ts-door{position:fixed;top:0;bottom:0;width:50%;z-index:60;pointer-events:none;
  background:linear-gradient(90deg,#3b1520,#7a3b1c);
  transition:transform 1.1s cubic-bezier(.65,0,.35,1) .1s;border:1px solid #f4b94244}
.ts-door.l{left:0;transform-origin:left center;transform:rotateY(0)}
.ts-door.r{right:0;transform-origin:right center;transform:rotateY(0)}
.ts-root.leaving .ts-door.l{transform:rotateY(-105deg)}
.ts-root.leaving .ts-door.r{transform:rotateY(105deg)}
.ts-door{opacity:0}.ts-root.leaving .ts-door{opacity:1}
.ts-card{background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.16);
  border-radius:14px;padding:20px;flex:1 1 300px;
  transition:transform .25s ease,box-shadow .25s ease}
.ts-card:hover{transform:translateY(-4px);box-shadow:0 10px 30px rgba(0,0,0,.35)}
.ts-btn{padding:14px 30px;font-size:18px;font-weight:700;border:0;border-radius:10px;
  cursor:pointer;background:#f4b942;color:#2a0f1a;transition:transform .2s,box-shadow .2s}
.ts-btn:hover{transform:scale(1.05);box-shadow:0 0 28px #f4b942aa}
.ts-chip{display:inline-flex;gap:8px;align-items:center;background:#ff8a8033;
  border-radius:20px;padding:4px 12px;margin:4px 6px 0 0;font-size:14px}
.ts-in{padding:8px 10px;border-radius:8px;border:1px solid #fff4;background:#0003;color:#fff;flex:1;min-width:0}
input[type=range].ts-r{width:100%;accent-color:#f4b942}
`;

export default function TitleScreen({ onEnter }) {
  const [weights, setWeights] = useState(
    Object.fromEntries(SOFT.map(([k, , v]) => [k, v]))
  );
  const [feuds, setFeuds] = useState([]);
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [leaving, setLeaving] = useState(false);

  const addFeud = () => {
    if (!a.trim() || !b.trim()) return;
    setFeuds([...feuds, [a.trim(), b.trim()]]);
    setA("");
    setB("");
  };

  const enter = () => {
    if (leaving) return;
    setLeaving(true);
    setTimeout(() => onEnter && onEnter({ weights, feuds }), 1300);
  };

  return (
    <div className={"ts-root" + (leaving ? " leaving" : "")}>
      <style>{css}</style>
      <div className="ts-door l" />
      <div className="ts-door r" />
      <div className="ts-content">
        <div style={{ fontSize: 44 }}>🪔</div>
        <h1 style={{ fontFamily: "'Marcellus',serif", fontSize: "clamp(32px,6vw,56px)", margin: "8px 0" }}>
          Shaadi Seating Solver
        </h1>
        <p style={{ fontSize: 20, maxWidth: 640, opacity: 0.9 }}>
          Set your rules, then step into the hall and watch everyone get seated.
          Late RSVPs move only a few guests, and the app tells you who and why.
        </p>

        <h2 style={{ fontFamily: "'Marcellus',serif", marginTop: 36 }}>1. Set your rules</h2>
        <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
          <div className="ts-card">
            <h3 style={{ marginTop: 0, color: "#a5d6a7" }}>Comfort rules: how much each matters</h3>
            {SOFT.map(([k, label]) => (
              <div key={k} style={{ marginBottom: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span>{label}</span>
                  <b style={{ color: "#f4b942" }}>{weights[k]}</b>
                </div>
                <input
                  className="ts-r"
                  type="range"
                  min="0"
                  max="20"
                  value={weights[k]}
                  onChange={(e) => setWeights({ ...weights, [k]: +e.target.value })}
                />
              </div>
            ))}
          </div>

          <div className="ts-card">
            <h3 style={{ marginTop: 0, color: "#ff8a80" }}>Keep these two apart (hard rule)</h3>
            <div style={{ display: "flex", gap: 8 }}>
              <input className="ts-in" placeholder="Guest name" value={a} onChange={(e) => setA(e.target.value)} />
              <input className="ts-in" placeholder="Guest name" value={b} onChange={(e) => setB(e.target.value)} />
              <button className="ts-btn" style={{ padding: "8px 16px", fontSize: 16 }} onClick={addFeud}>
                Add
              </button>
            </div>
            <div style={{ marginTop: 10 }}>
              {feuds.length === 0 && <span style={{ opacity: 0.6 }}>No extra pairs yet.</span>}
              {feuds.map(([x, y], i) => (
                <span className="ts-chip" key={i}>
                  {x} ✕ {y}
                  <button
                    onClick={() => setFeuds(feuds.filter((_, j) => j !== i))}
                    style={{ background: "none", border: 0, color: "#fff", cursor: "pointer" }}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
            <p style={{ opacity: 0.7, fontSize: 14, marginBottom: 0 }}>
              Always on: table capacity, wheelchair seats, must-sit-together pairs, locked guests.
            </p>
          </div>
        </div>

        <h2 style={{ fontFamily: "'Marcellus',serif", marginTop: 36 }}>2. Step into the hall</h2>
        <button className="ts-btn" onClick={enter}>Enter the hall →</button>
        <p style={{ opacity: 0.7, fontSize: 14, marginTop: 24 }}>
          In the hall: WASD walk, mouse look, T top view, R run solver, L late RSVP.
          Built on AWS: Amplify, API Gateway, Lambda, DynamoDB.
        </p>
      </div>
    </div>
  );
}