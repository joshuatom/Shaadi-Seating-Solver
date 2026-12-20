import { useMemo, useState } from "react";
import { importText, TEMPLATE_CSV } from "../csv.js";
import { download } from "../export.js";

const RSVPS = ["yes", "pending", "maybe", "no"];

export default function GuestsTab({ s, ed }) {
  const { setup } = s;
  const [filter, setFilter] = useState("");
  const [limit, setLimit] = useState(60);
  const [paste, setPaste] = useState("");
  const [replace, setReplace] = useState(true);
  const [msgs, setMsgs] = useState([]);
  const [nName, setNName] = useState("");
  const [nFam, setNFam] = useState("");

  const rows = useMemo(() => {
    const f = filter.trim().toLowerCase();
    return setup.guests.filter((g) => !f || g.name.toLowerCase().includes(f) || (g.familyName || "").toLowerCase().includes(f));
  }, [setup.guests, filter]);

  const doImport = (text) => {
    const r = importText(text, { tables: setup.tables, startAt: replace ? 1 : nextId(setup.guests) });
    if (!r.guests.length) return setMsgs(r.warnings.length ? r.warnings : ["No guests found."]);
    ed.importGuests(r, replace);
    setMsgs([`Imported ${r.guests.length} guests${r.feuds.length ? `, ${r.feuds.length} keep-apart rules` : ""}${r.together.length ? `, ${r.together.length} sit-with rules` : ""}.`, ...r.warnings]);
    setPaste("");
  };

  const onFile = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    doImport(await f.text());
    e.target.value = "";
  };

  const counts = setup.guests.reduce((c, g) => ((c[g.rsvp ?? "yes"] = (c[g.rsvp ?? "yes"] || 0) + 1), c), {});

  return (
    <div>
      <p className="muted small">
        {setup.guests.length} guests: {RSVPS.map((r) => `${counts[r] || 0} ${r}`).join(", ")}. Only <b>yes</b> guests are seated.
      </p>

      <details className="box">
        <summary>Import a guest list (CSV or pasted from Excel)</summary>
        <p className="muted small">
          Columns: name, family, side, elderly, wheelchair, child, rsvp, plus ones, diet, table, avoid, with. Only name is required. In Excel, select the cells and paste them here, or save as CSV.
        </p>
        <textarea value={paste} onChange={(e) => setPaste(e.target.value)} rows={5} placeholder="Paste rows here, including the header row" aria-label="Pasted guest list" />
        <label className="inline"><input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} /> Replace the current list (and its rules)</label>
        <div className="row">
          <button className="btn" onClick={() => doImport(paste)} disabled={!paste.trim()}>Import pasted</button>
          <label className="btn file">Choose CSV<input type="file" accept=".csv,.tsv,.txt,text/csv" onChange={onFile} hidden /></label>
        </div>
        <button className="link" onClick={() => download("guest-template.csv", TEMPLATE_CSV, "text/csv")}>Download a template</button>
        {msgs.length > 0 && <ul className="issues">{msgs.map((m, i) => <li key={i} className="info">{m}</li>)}</ul>}
      </details>

      <form
        className="add-row"
        onSubmit={(e) => {
          e.preventDefault();
          if (!nName.trim()) return;
          ed.addGuest(nName.trim(), nFam.trim());
          setNName("");
          setNFam("");
        }}
      >
        <input value={nName} onChange={(e) => setNName(e.target.value)} placeholder="New guest name" aria-label="New guest name" />
        <input value={nFam} onChange={(e) => setNFam(e.target.value)} placeholder="Family" aria-label="New guest family" />
        <button className="btn">Add</button>
      </form>

      <input className="filter" type="search" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter guests" aria-label="Filter guests" />

      <div className="scroll-x">
        <table className="grid">
          <thead>
            <tr>
              <th>Name</th><th>Family</th><th>RSVP</th><th>Side</th><th title="Elderly">E</th><th title="Wheelchair">W</th><th title="Child">C</th><th>Diet</th><th>Lock</th><th />
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, limit).map((g) => (
              <tr key={g.id} className={`rsvp-${g.rsvp ?? "yes"}`}>
                <td><input value={g.name} onChange={(e) => ed.updateGuest(g.id, { name: e.target.value })} aria-label={`Name of ${g.name}`} /></td>
                <td><input value={g.familyName ?? g.familyId} onChange={(e) => ed.setFamily(g.id, e.target.value)} aria-label={`Family of ${g.name}`} /></td>
                <td>
                  <select value={g.rsvp ?? "yes"} onChange={(e) => ed.updateGuest(g.id, { rsvp: e.target.value })} aria-label={`RSVP of ${g.name}`}>
                    {RSVPS.map((r) => <option key={r}>{r}</option>)}
                  </select>
                </td>
                <td>
                  <select value={g.side || ""} onChange={(e) => ed.updateGuest(g.id, { side: e.target.value || undefined })} aria-label={`Side of ${g.name}`}>
                    <option value="">-</option><option value="bride">bride</option><option value="groom">groom</option>
                  </select>
                </td>
                <td><input type="checkbox" checked={!!g.elderly} onChange={(e) => ed.updateGuest(g.id, { elderly: e.target.checked })} aria-label={`${g.name} is elderly`} /></td>
                <td><input type="checkbox" checked={!!g.wheelchair} onChange={(e) => ed.updateGuest(g.id, { wheelchair: e.target.checked })} aria-label={`${g.name} uses a wheelchair`} /></td>
                <td><input type="checkbox" checked={!!g.child} onChange={(e) => ed.updateGuest(g.id, { child: e.target.checked || undefined })} aria-label={`${g.name} is a child`} /></td>
                <td>
                  <select value={g.diet || ""} onChange={(e) => ed.updateGuest(g.id, { diet: e.target.value || undefined })} aria-label={`Diet of ${g.name}`}>
                    <option value="">-</option><option value="veg">veg</option><option value="nonveg">non-veg</option>
                  </select>
                </td>
                <td>
                  <select value={g.lock || ""} onChange={(e) => ed.updateGuest(g.id, { lock: e.target.value || undefined })} aria-label={`Lock ${g.name} to a table`}>
                    <option value="">-</option>
                    {setup.tables.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                </td>
                <td><button className="x" onClick={() => ed.deleteGuest(g.id)} aria-label={`Delete ${g.name}`}>×</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > limit && <button className="btn ghost" onClick={() => setLimit(limit + 100)}>Show more ({rows.length - limit} left)</button>}
      <p className="muted small">E elderly, W wheelchair, C child. Lock keeps a guest at a table, for example after cards are printed.</p>
      <button className="link" onClick={ed.restoreSample}>Restore the sample wedding</button>
    </div>
  );
}

function nextId(guests) {
  return Math.max(0, ...guests.map((g) => parseInt(String(g.id).replace(/\D/g, ""), 10) || 0)) + 1;
}
