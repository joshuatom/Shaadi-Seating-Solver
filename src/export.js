// Outputs for day-of staff: printable chart, CSV, JSON.

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const csvCell = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));

export function download(filename, text, mime = "text/plain") {
  const url = URL.createObjectURL(new Blob([text], { type: `${mime};charset=utf-8` }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function seatedBy(setup, plan) {
  const out = {};
  for (const t of setup.tables) out[t.id] = [];
  for (const g of setup.guests) if (plan[g.id] && out[plan[g.id]]) out[plan[g.id]].push(g);
  for (const k in out) out[k].sort((a, b) => a.familyId.localeCompare(b.familyId) || a.name.localeCompare(b.name));
  return out;
}

export function planToCsv(setup, plan) {
  const by = seatedBy(setup, plan);
  const rows = [["table", "name", "family", "side", "elderly", "wheelchair", "child", "diet"]];
  for (const t of setup.tables)
    for (const g of by[t.id])
      rows.push([t.name, g.name, g.familyName || g.familyId, g.side || "", g.elderly ? "yes" : "", g.wheelchair ? "yes" : "", g.child ? "yes" : "", g.diet || ""]);
  for (const g of setup.guests) if ((g.rsvp ?? "yes") === "yes" && !plan[g.id]) rows.push(["WAITLIST", g.name, g.familyName || g.familyId, g.side || "", "", "", "", ""]);
  return rows.map((r) => r.map(csvCell).join(",")).join("\n");
}

export function planToJson(setup, plan, planId) {
  return JSON.stringify({ planId: planId || null, exportedAt: new Date().toISOString(), setup, plan }, null, 2);
}

// A print-ready page: top-down chart, a card per table, and an A-Z "find your table" index.
export function buildPrintHtml(setup, plan, title = "Seating chart") {
  const by = seatedBy(setup, plan);
  const { width: W, depth: D } = setup.hall;
  const tableSvg = setup.tables
    .map((t) => `<g><circle cx="${t.x}" cy="${t.z}" r="1.3" fill="#fff" stroke="#333" stroke-width="0.08"/><text x="${t.x}" y="${t.z + 0.25}" text-anchor="middle" font-size="0.75" font-family="sans-serif">${esc(t.name.replace("Table ", ""))}</text></g>`)
    .join("");
  const cards = setup.tables
    .map((t) => `<section class="card"><h2>${esc(t.name)}</h2><ol>${by[t.id].map((g) => `<li>${esc(g.name)}${g.wheelchair ? " ♿" : ""}${g.elderly ? " (elder)" : ""}${g.diet === "veg" ? " 🌱" : ""}</li>`).join("")}</ol></section>`)
    .join("");
  const tableName = Object.fromEntries(setup.tables.map((t) => [t.id, t.name]));
  const index = setup.guests
    .filter((g) => plan[g.id])
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((g) => `<tr><td>${esc(g.name)}</td><td>${esc(tableName[plan[g.id]])}</td></tr>`)
    .join("");
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title>
<style>
body{font-family:Georgia,serif;margin:24px;color:#111}
h1{font-size:26px;margin:0 0 4px}.sub{color:#555;margin:0 0 18px}
svg{width:100%;max-height:420px;border:1px solid #bbb}
.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:18px}
.card{border:1px solid #444;border-radius:6px;padding:10px 12px;break-inside:avoid}
.card h2{font-size:17px;margin:0 0 6px}.card ol{margin:0;padding-left:18px;font-size:14px;line-height:1.5}
table{border-collapse:collapse;width:100%;font-size:13px;columns:2}td{border-bottom:1px solid #ddd;padding:3px 6px}
h3{margin:26px 0 6px;page-break-before:always}
@media print{body{margin:10mm}}
</style></head><body>
<h1>${esc(title)}</h1><p class="sub">${setup.guests.filter((g) => plan[g.id]).length} guests at ${setup.tables.length} tables · stage at the top, entrance at the bottom</p>
<svg viewBox="${-W / 2} ${-D / 2} ${W} ${D}"><rect x="${-W / 2}" y="${-D / 2}" width="${W}" height="${D}" fill="#fafafa" stroke="#999" stroke-width="0.1"/>
<rect x="-5" y="${-D / 2}" width="10" height="2.6" fill="#ddd"/><text x="0" y="${-D / 2 + 1.6}" text-anchor="middle" font-size="0.9" font-family="sans-serif">STAGE</text>
<text x="0" y="${D / 2 - 0.4}" text-anchor="middle" font-size="0.9" font-family="sans-serif">ENTRANCE</text>${tableSvg}</svg>
<div class="cards">${cards}</div>
<h3>Find your table</h3><table>${index}</table>
<script>window.onload=()=>setTimeout(()=>window.print(),300)</script>
</body></html>`;
}

export function openPrint(setup, plan, title) {
  const w = window.open("", "_blank");
  if (!w) return false;
  w.document.open();
  w.document.write(buildPrintHtml(setup, plan, title));
  w.document.close();
  return true;
}
