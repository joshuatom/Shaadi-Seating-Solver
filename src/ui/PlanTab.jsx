import { cloudEnabled } from "../api.js";
import FindGuest from "./FindGuest.jsx";

function Check({ ok, children }) {
  return (
    <li className={ok ? "ok" : "bad"}>
      <span className="dot" aria-hidden="true" />
      {children}
    </li>
  );
}

export default function PlanTab({ s, a }) {
  const { setup, plan, stats, score, source, planId, moved, busy, pending, diffs, diagnostics, issues, waitlistNames, canUndo, mode } = s;
  const confirmed = setup.guests.filter((g) => (g.rsvp ?? "yes") === "yes").length;
  return (
    <div>
      <FindGuest setup={setup} plan={plan || {}} onSelect={a.select} />

      <div className="row">
        <button className="btn primary" onClick={a.run} disabled={busy}>
          Run solver <kbd>R</kbd>
        </button>
        <button className="btn" onClick={a.applyRsvp} disabled={busy || !plan || (!diffs.total && !pending.length)}>
          {diffs.total ? `Apply ${diffs.total} RSVP change${diffs.total > 1 ? "s" : ""}` : "Next late RSVP"} <kbd>L</kbd>
        </button>
      </div>
      <div className="row">
        <button className="btn ghost" onClick={a.undo} disabled={busy || !canUndo}>Undo</button>
        <button className="btn ghost" onClick={a.clear} disabled={busy}>Clear plan <kbd>Q</kbd></button>
      </div>
      <div className="row views" role="group" aria-label="View">
        {[["fps", "Walk 3D"], ["top", "Top 3D"], ["chart", "2D chart"]].map(([m, label]) => (
          <button key={m} className={`btn ghost ${mode === m ? "on" : ""}`} onClick={() => a.setMode(m)} aria-pressed={mode === m}>
            {label}
          </button>
        ))}
      </div>

      {!plan && <p className="muted">{confirmed} confirmed guests are waiting at the entrance. Run the solver to seat them.</p>}

      {diagnostics.length > 0 && (
        <ul className="issues" aria-label="Warnings before solving">
          {diagnostics.map((d, i) => (
            <li key={i} className={d.level}>{d.text}</li>
          ))}
        </ul>
      )}

      {pending.length > 0 && (
        <p className="muted small">
          Waiting on RSVP: {pending.map((p) => `${p.name} (${p.count})`).join(", ")}. Press L to confirm the next family and watch the solver adapt.
        </p>
      )}
      {diffs.total > 0 && plan && (
        <p className="note">
          RSVP changes not yet applied: {diffs.add} to seat, {diffs.remove} to remove. Apply them to keep everyone else where they are.
        </p>
      )}

      {plan && stats && (
        <>
          <ul className="checks">
            <Check ok={stats.hard === 0}>{stats.hard === 0 ? "All hard rules satisfied" : `${stats.hard} hard rule${stats.hard > 1 ? "s" : ""} broken`}</Check>
            <Check ok={stats.feudsApart === stats.feudTotal}>{stats.feudsApart} of {stats.feudTotal} feuding pairs seated apart</Check>
            <Check ok={stats.familiesTogether >= stats.familyTotal - 1}>{stats.familiesTogether} of {stats.familyTotal} families seated together</Check>
            <Check ok={stats.elderlyWarm === stats.elderlyTotal}>{stats.elderlyWarm} of {stats.elderlyTotal} elderly guests at warm tables</Check>
            <Check ok={stats.wheelchairOk}>Wheelchair users: spare seat and aisle access</Check>
          </ul>
          {issues.length > 0 && (
            <ul className="issues" aria-label="Broken rules">
              {issues.map((i, k) => (
                <li key={k} className="error">{i}</li>
              ))}
            </ul>
          )}
          {waitlistNames.length > 0 && (
            <p className="note">Waitlist (no seat free): {waitlistNames.join(", ")}.</p>
          )}
          <p className="meta">
            Comfort score {score} ·{" "}
            {source === "cloud" ? <>solved in AWS Lambda{planId ? `, saved as ${planId}` : ""}</> : <>solved in your browser{cloudEnabled ? " (cloud was unreachable)" : ""}</>}
          </p>
        </>
      )}

      {moved && (
        <section className="moved" aria-live="polite">
          <h3>
            {moved.ids.length === 0 ? "No existing guest had to move" : `${moved.ids.length} guest${moved.ids.length > 1 ? "s" : ""} moved`}
          </h3>
          <ul>
            {moved.reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </section>
      )}

      <div className="legend">
        <span><i className="sw red" /> feud, still a risk</span>
        <span><i className="sw green" /> feud, seated apart</span>
        <span><i className="sw yellow" /> moved guest</span>
      </div>
    </div>
  );
}
