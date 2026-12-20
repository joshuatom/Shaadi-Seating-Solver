import { useState } from "react";
import PlanTab from "./PlanTab.jsx";
import GuestsTab from "./GuestsTab.jsx";
import TablesTab from "./TablesTab.jsx";
import RulesTab from "./RulesTab.jsx";
import ExportTab from "./ExportTab.jsx";

const TABS = [
  ["plan", "Plan"],
  ["guests", "Guests"],
  ["tables", "Tables"],
  ["rules", "Rules"],
  ["export", "Share"],
];

export default function SidePanel({ s, a, ed }) {
  const [tab, setTab] = useState("plan");
  const [open, setOpen] = useState(true);
  return (
    <aside className={`side ${open ? "" : "collapsed"}`} aria-label="Seating planner">
      <div className="side-head">
        <h2>Seating</h2>
        <button className="btn ghost small" onClick={() => setOpen(!open)} aria-expanded={open}>{open ? "Hide" : "Show"}</button>
      </div>
      {open && (
        <>
          <div className="tabs" role="tablist">
            {TABS.map(([k, label]) => (
              <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>
                {label}
              </button>
            ))}
          </div>
          <div className="tab-body">
            {tab === "plan" && <PlanTab s={s} a={a} />}
            {tab === "guests" && <GuestsTab s={s} ed={ed} />}
            {tab === "tables" && <TablesTab s={s} ed={ed} />}
            {tab === "rules" && <RulesTab s={s} ed={ed} />}
            {tab === "export" && <ExportTab s={s} a={a} />}
          </div>
        </>
      )}
    </aside>
  );
}
