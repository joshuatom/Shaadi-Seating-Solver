// Guest list import. Accepts CSV, or cells pasted straight from Excel / Google Sheets (tab separated).

export function parseDelimited(text) {
  const clean = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").trim();
  if (!clean) return [];
  const first = clean.split("\n")[0];
  const delim = [",", "\t", ";"].map((d) => [d, first.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i];
    if (quoted) {
      if (c === '"' && clean[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === delim) {
      row.push(cell);
      cell = "";
    } else if (c === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  row.push(cell);
  rows.push(row);
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9+]/g, "");
const ALIASES = {
  name: ["name", "guest", "guestname", "fullname"],
  family: ["family", "household", "group", "familyname"],
  side: ["side", "brideorgroom", "party"],
  elderly: ["elderly", "senior", "oldage"],
  wheelchair: ["wheelchair", "wheelchairuser", "accessible", "mobility"],
  child: ["child", "kid", "children", "minor"],
  rsvp: ["rsvp", "status", "response", "attending"],
  plus: ["plusones", "plusone", "plus", "+1", "+1s", "guests", "extra"],
  diet: ["diet", "veg", "food", "dietary", "meal"],
  table: ["table", "lock", "fixedtable", "locked"],
  avoid: ["avoid", "feud", "keepapart", "notwith"],
  with: ["with", "sitwith", "together", "carer", "carerfor"],
};
const colOf = (header, key) => header.findIndex((h) => ALIASES[key].includes(norm(h)));

const yes = (v) => ["y", "yes", "true", "1", "x", "✓", "t"].includes(String(v ?? "").trim().toLowerCase());
const slug = (s) => String(s).trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function rsvpOf(v, hasCol) {
  if (!hasCol) return "yes";
  const s = String(v ?? "").trim().toLowerCase();
  if (!s) return "pending";
  if (["yes", "y", "confirmed", "confirm", "attending", "accepted", "true"].includes(s)) return "yes";
  if (["no", "n", "declined", "decline", "not attending", "false"].includes(s)) return "no";
  if (["maybe", "tentative", "unsure"].includes(s)) return "maybe";
  return "pending";
}

export const TEMPLATE_CSV = `name,family,side,elderly,wheelchair,child,rsvp,plus ones,diet,table,avoid,with
Dadaji Sharma,Sharma,groom,yes,no,no,yes,0,,,,
Sunita Sharma,Sharma,groom,no,no,no,yes,1,veg,,Lakshmi Iyer,
Lakshmi Iyer,Iyer,bride,no,no,no,yes,0,veg,,,
Nani Verma,Verma,bride,yes,yes,no,yes,0,,Table 1,,Priya Verma
Priya Verma,Verma,bride,no,no,no,maybe,0,,,,
Tripathi Uncle,Tripathi,groom,no,no,no,pending,2,,,,
`;

// rows -> { guests, feuds, together, warnings }
export function guestsFromRows(rows, { tables = [], startAt = 1 } = {}) {
  const warnings = [];
  if (rows.length < 2) return { guests: [], feuds: [], together: [], warnings: ["Nothing to import: the list needs a header row and at least one guest."] };
  const header = rows[0];
  const c = Object.fromEntries(Object.keys(ALIASES).map((k) => [k, colOf(header, k)]));
  if (c.name < 0) {
    warnings.push('No "name" column found, so the first column is used as the name.');
    c.name = 0;
  }
  const guests = [];
  const wantAvoid = [];
  const wantWith = [];
  let n = startAt;
  const tableByKey = {};
  for (const t of tables) {
    tableByKey[norm(t.name)] = t.id;
    tableByKey[norm(t.id)] = t.id;
  }
  const get = (r, k) => (c[k] >= 0 ? (r[c[k]] ?? "").trim() : "");

  rows.slice(1).forEach((r, i) => {
    const name = get(r, "name");
    if (!name) return;
    const famName = get(r, "family") || name.split(" ").slice(-1)[0];
    const familyId = slug(famName) || `solo-${i}`;
    const side = get(r, "side").toLowerCase();
    const diet = get(r, "diet").toLowerCase();
    const lockKey = norm(get(r, "table"));
    const base = {
      familyId,
      familyName: famName,
      elderly: yes(get(r, "elderly")),
      wheelchair: yes(get(r, "wheelchair")),
      rsvp: rsvpOf(get(r, "rsvp"), c.rsvp >= 0),
    };
    if (yes(get(r, "child"))) base.child = true;
    if (side.startsWith("b")) base.side = "bride";
    else if (side.startsWith("g") || side.startsWith("d")) base.side = "groom";
    if (diet === "veg" || diet === "vegetarian" || diet === "v") base.diet = "veg";
    else if (diet === "nonveg" || diet === "non-veg" || diet === "non veg") base.diet = "nonveg";
    const guest = { id: `g${n++}`, name, ...base };
    if (lockKey) {
      if (tableByKey[lockKey]) guest.lock = tableByKey[lockKey];
      else warnings.push(`Row ${i + 2}: table "${get(r, "table")}" was not found, so ${name} is not locked.`);
    }
    guests.push(guest);
    const extra = parseInt(get(r, "plus"), 10);
    for (let k = 1; k <= (Number.isFinite(extra) ? Math.min(extra, 10) : 0); k++) {
      guests.push({ id: `g${n++}`, name: `${name} +${k}`, ...base, wheelchair: false, elderly: false, child: undefined, lock: undefined });
    }
    for (const nm of get(r, "avoid").split(/[;|]/).map((s) => s.trim()).filter(Boolean)) wantAvoid.push([name, nm, i + 2]);
    for (const nm of get(r, "with").split(/[;|]/).map((s) => s.trim()).filter(Boolean)) wantWith.push([name, nm, i + 2]);
  });

  const byName = Object.fromEntries(guests.map((g) => [g.name.toLowerCase(), g.id]));
  const resolve = (list, label) => {
    const out = [];
    for (const [a, b, row] of list) {
      const ia = byName[a.toLowerCase()];
      const ib = byName[b.toLowerCase()];
      if (!ia || !ib) warnings.push(`Row ${row}: could not find "${ib ? a : b}" for the ${label} rule.`);
      else if (!out.some(([x, y]) => (x === ia && y === ib) || (x === ib && y === ia))) out.push([ia, ib]);
    }
    return out;
  };
  const dupes = guests.length - new Set(guests.map((g) => g.name.toLowerCase())).size;
  if (dupes) warnings.push(`${dupes} duplicate name${dupes > 1 ? "s" : ""} found. Rules that mention those names use the last match.`);
  return { guests: guests.map((g) => JSON.parse(JSON.stringify(g))), feuds: resolve(wantAvoid, "keep apart"), together: resolve(wantWith, "sit with"), warnings };
}

export function importText(text, opts) {
  return guestsFromRows(parseDelimited(text), opts);
}
