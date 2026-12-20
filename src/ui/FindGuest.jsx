import { useMemo, useState } from "react";

// "Where is Nani Verma?" Works for the planner and for a guest on a phone.
export default function FindGuest({ setup, plan, onSelect }) {
  const [q, setQ] = useState("");
  const tableName = useMemo(() => Object.fromEntries(setup.tables.map((t) => [t.id, t.name])), [setup.tables]);
  const hits = q.trim().length < 2 ? [] : setup.guests.filter((g) => g.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 6);
  return (
    <div className="find">
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Find a guest, e.g. Nani"
        aria-label="Find a guest"
      />
      {hits.length > 0 && (
        <ul className="find-results">
          {hits.map((g) => (
            <li key={g.id}>
              <button className="link" onClick={() => onSelect(g.id)}>
                {g.name}
              </button>
              <span>{plan[g.id] ? tableName[plan[g.id]] : (g.rsvp ?? "yes") === "yes" ? "not seated yet" : `RSVP ${g.rsvp}`}</span>
            </li>
          ))}
        </ul>
      )}
      {q.trim().length >= 2 && hits.length === 0 && <p className="muted small">No guest matches "{q}".</p>}
    </div>
  );
}
