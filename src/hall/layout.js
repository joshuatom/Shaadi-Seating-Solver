// Geometry helpers for the hall. No React here. Everything depends on the editable hall + tables.

export const TABLE_RADIUS = 1.1;
export const SEAT_RADIUS = 1.7;
export const AVOID_RADIUS = 1.5; // walkers keep this far from a table centre

// live position of every guest, updated each frame by the guest figures
export const livePos = new Map();

export function seatPosition(table, seatIndex) {
  const a = ((seatIndex % table.capacity) / table.capacity) * Math.PI * 2;
  return { x: table.x + Math.cos(a) * SEAT_RADIUS, z: table.z + Math.sin(a) * SEAT_RADIUS, angle: a };
}

// Where guests wait before they are seated: rows just inside the entrance.
export function crowdPosition(index, hall) {
  const cols = Math.max(4, Math.floor((hall.width - 2) / 0.85));
  const row = Math.floor(index / cols);
  const col = index % cols;
  return { x: -((cols - 1) * 0.85) / 2 + col * 0.85, z: hall.depth / 2 - 1.6 - row * 0.75 };
}

// Where newly confirmed guests appear: in the doorway.
export function doorwayPosition(index, hall) {
  return { x: -1.5 + (index % 4) * 1.0, z: hall.depth / 2 - 0.8 - Math.floor(index / 4) * 0.7 };
}

// Walkways: halfway between table columns, and just outside the outer columns.
export function computeAisles(tables, hall) {
  const xs = [...new Set(tables.map((t) => Math.round(t.x * 2) / 2))].sort((a, b) => a - b);
  const lim = hall.width / 2 - 1;
  if (!xs.length) return [0];
  const out = [Math.max(-lim, xs[0] - 3)];
  for (let i = 1; i < xs.length; i++) out.push((xs[i - 1] + xs[i]) / 2);
  out.push(Math.min(lim, xs[xs.length - 1] + 3));
  return out;
}

// Guests coming from the door walk in, follow an aisle, then turn to their seat.
export function buildPath(from, seat, tables, hall) {
  if (from.z > hall.depth / 2 - 3.6) {
    const aisles = computeAisles(tables, hall);
    const ax = aisles.reduce((b, a) => (Math.abs(a - seat.x) < Math.abs(b - seat.x) ? a : b));
    const frontZ = Math.min(hall.depth / 2 - 2.8, Math.max(0, ...tables.map((t) => t.z)) + 3.4);
    return [
      [from.x, from.z],
      [ax, frontZ],
      [ax, seat.z],
      [seat.x, seat.z],
    ];
  }
  return [
    [from.x, from.z],
    [seat.x, seat.z],
  ];
}

export function pathPoint(path, p) {
  if (path.length === 1) return path[0];
  const lens = [];
  let total = 0;
  for (let i = 1; i < path.length; i++) {
    const l = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
    lens.push(l);
    total += l;
  }
  if (total === 0) return path[path.length - 1];
  let d = p * total;
  for (let i = 0; i < lens.length; i++) {
    if (d <= lens[i] || i === lens.length - 1) {
      const t = lens[i] === 0 ? 1 : Math.min(1, d / lens[i]);
      return [
        path[i][0] + (path[i + 1][0] - path[i][0]) * t,
        path[i][1] + (path[i + 1][1] - path[i][1]) * t,
      ];
    }
    d -= lens[i];
  }
  return path[path.length - 1];
}

// Push a point out of table circles so walkers go around tables, not through them.
export function avoidTables(p, tables, r = AVOID_RADIUS) {
  for (const t of tables) {
    let dx = p.x - t.x;
    let dz = p.z - t.z;
    let d = Math.hypot(dx, dz);
    if (d < r) {
      if (d < 1e-4) {
        dx = 1;
        dz = 0;
        d = 1;
      }
      p.x = t.x + (dx / d) * r;
      p.z = t.z + (dz / d) * r;
    }
  }
  return p;
}

// Seat numbers: guests who stay at a table keep their chair. Wheelchair users get the seat that
// faces the nearest aisle, and a must-sit-together partner (carer) is placed right beside them.
export function assignSeats(plan, guests, tables, prev = {}, together = [], hall = { width: 20, depth: 24 }) {
  const seats = {};
  const aisles = computeAisles(tables, hall);
  for (const t of tables) {
    const here = guests.filter((g) => plan[g.id] === t.id);
    const used = new Set();
    const cap = t.capacity;
    const take = (g, want) => {
      for (let k = 0; k < cap; k++) {
        const s = (want + k) % cap;
        if (!used.has(s)) {
          seats[g.id] = { tableId: t.id, seat: s };
          used.add(s);
          return s;
        }
      }
      // over capacity: share a seat number rather than crash
      seats[g.id] = { tableId: t.id, seat: cap - 1 };
      return cap - 1;
    };
    for (const g of here) {
      const p = prev[g.id];
      if (p && p.tableId === t.id && p.seat < cap && !used.has(p.seat)) {
        seats[g.id] = { tableId: t.id, seat: p.seat };
        used.add(p.seat);
      }
    }
    // wheelchair users: aisle side
    for (const g of here.filter((x) => !seats[x.id] && x.wheelchair)) {
      const ax = aisles.reduce((b, a) => (Math.abs(a - t.x) < Math.abs(b - t.x) ? a : b));
      const facing = ax >= t.x ? 0 : Math.round(cap / 2);
      take(g, facing);
    }
    // carers: next to the wheelchair user they sit with
    for (const g of here.filter((x) => !seats[x.id])) {
      const mate = together
        .map(([a, b]) => (a === g.id ? b : b === g.id ? a : null))
        .map((id) => here.find((x) => x.id === id))
        .find((x) => x && x.wheelchair && seats[x.id]);
      if (mate) take(g, seats[mate.id].seat + 1);
    }
    let next = 0;
    for (const g of here) {
      if (seats[g.id]) continue;
      while (used.has(next) && next < cap) next++;
      take(g, next);
    }
  }
  return seats;
}

export const FAMILY_COLORS = [
  "#e8794a", "#4aa3e8", "#7bc96f", "#c77de0", "#f0c94a",
  "#e86a92", "#4fd0c4", "#a0a0f0", "#d98b5f", "#8bc34a",
  "#ff9e7a", "#5cc8ff",
];

export function familyColor(familyId) {
  let h = 0;
  for (const ch of String(familyId)) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return FAMILY_COLORS[Math.abs(h) % FAMILY_COLORS.length];
}

export function warmthColor(w) {
  // 1 = cool and dull, 5 = glowing orange
  const cool = [0.42, 0.5, 0.66];
  const hot = [1.0, 0.54, 0.12];
  const t = (Math.max(1, Math.min(5, w)) - 1) / 4;
  return `rgb(${Math.round((cool[0] + (hot[0] - cool[0]) * t) * 255)},${Math.round(
    (cool[1] + (hot[1] - cool[1]) * t) * 255
  )},${Math.round((cool[2] + (hot[2] - cool[2]) * t) * 255)})`;
}

export function initials(name) {
  const parts = name.replace(/\+\d+/, "").trim().split(/\s+/);
  return ((parts[0]?.[0] || "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}
