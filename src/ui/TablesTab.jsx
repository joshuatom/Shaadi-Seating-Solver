const num = (v, d = 0) => (Number.isFinite(parseFloat(v)) ? parseFloat(v) : d);

export default function TablesTab({ s, ed }) {
  const { setup, layoutEdit } = s;
  const { hall, tables } = setup;
  const seats = tables.reduce((n, t) => n + t.capacity, 0);
  return (
    <div>
      <p className="muted small">{tables.length} tables, {seats} seats.</p>

      <div className="box">
        <h3>Hall</h3>
        <div className="fields">
          <label>Width (m)<input type="number" min="10" max="80" value={hall.width} onChange={(e) => ed.updateHall({ width: num(e.target.value, 20) })} /></label>
          <label>Depth (m)<input type="number" min="14" max="80" value={hall.depth} onChange={(e) => ed.updateHall({ depth: num(e.target.value, 24) })} /></label>
        </div>
        <label className="inline">
          <input type="checkbox" checked={!!hall.autoWarmth} onChange={(e) => ed.updateHall({ autoWarmth: e.target.checked })} />
          Work out warmth from heaters and the door
        </label>
        <p className="muted small">Heaters (the stage is at the top, the cold door at the bottom):</p>
        {(hall.heaters || []).map((h, i) => (
          <div className="fields" key={i}>
            <label>x<input type="number" step="0.5" value={h.x} onChange={(e) => ed.updateHeater(i, { x: num(e.target.value) })} /></label>
            <label>z<input type="number" step="0.5" value={h.z} onChange={(e) => ed.updateHeater(i, { z: num(e.target.value) })} /></label>
            <button className="x" onClick={() => ed.removeHeater(i)} aria-label="Remove heater">×</button>
          </div>
        ))}
        <button className="btn ghost" onClick={ed.addHeater}>Add heater</button>
      </div>

      <div className="row">
        <button className={`btn ${layoutEdit ? "primary" : ""}`} onClick={ed.toggleLayoutEdit} aria-pressed={layoutEdit}>
          {layoutEdit ? "Done dragging" : "Drag tables on the 2D chart"}
        </button>
        <button className="btn" onClick={ed.addTable}>Add table</button>
      </div>

      <div className="scroll-x">
        <table className="grid">
          <thead>
            <tr><th>Name</th><th>Seats</th><th>Warmth</th><th>x</th><th>z</th><th title="Wheelchair access">Access</th><th>Veg</th><th /></tr>
          </thead>
          <tbody>
            {tables.map((t) => (
              <tr key={t.id}>
                <td><input value={t.name} onChange={(e) => ed.updateTable(t.id, { name: e.target.value })} aria-label="Table name" /></td>
                <td><input type="number" min="2" max="20" value={t.capacity} onChange={(e) => ed.updateTable(t.id, { capacity: Math.max(2, Math.min(20, num(e.target.value, 8))) })} aria-label={`Seats at ${t.name}`} /></td>
                <td><input type="number" min="1" max="5" value={t.warmth} disabled={!!hall.autoWarmth} onChange={(e) => ed.updateTable(t.id, { warmth: Math.max(1, Math.min(5, num(e.target.value, 3))) })} aria-label={`Warmth of ${t.name}`} /></td>
                <td><input type="number" step="0.5" value={t.x} onChange={(e) => ed.updateTable(t.id, { x: num(e.target.value) })} aria-label={`x of ${t.name}`} /></td>
                <td><input type="number" step="0.5" value={t.z} onChange={(e) => ed.updateTable(t.id, { z: num(e.target.value) })} aria-label={`z of ${t.name}`} /></td>
                <td><input type="checkbox" checked={t.accessible !== false} onChange={(e) => ed.updateTable(t.id, { accessible: e.target.checked ? undefined : false })} aria-label={`${t.name} has wheelchair access`} /></td>
                <td><input type="checkbox" checked={t.diet === "veg"} onChange={(e) => ed.updateTable(t.id, { diet: e.target.checked ? "veg" : undefined })} aria-label={`${t.name} is a veg table`} /></td>
                <td><button className="x" onClick={() => ed.deleteTable(t.id)} aria-label={`Delete ${t.name}`}>×</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted small">Access: a clear path to the aisle for wheelchair users. Tables are about 2.2 m wide, so keep them at least 4 m apart.</p>
    </div>
  );
}
