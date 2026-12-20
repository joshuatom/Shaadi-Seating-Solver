// Seating solver. Pure functions: no graphics, no DOM, no AWS.
// The same file runs in the browser (fallback) and inside Lambda.
//
//   ctx  = output of buildCtx(setup): { guests, tables, feuds, together, near, apart, locks, weights }
//   plan = { [guestId]: tableId }
//
// HARD rules (a plan that breaks one is invalid, and is never traded for comfort):
//   capacity, feuds apart, must-sit-together pairs, wheelchair spare seat + accessible table, locked seats.
// SOFT rules (comfort, scored): families together, warm seats for elderly, bride/groom side,
//   veg tables, children with family, keep-near / keep-apart pairs. Weights are tunable.
//
// Search: pack whole units (family + must-sit-together links), then simulated annealing with
// swaps, single moves and whole-unit moves. Hard violations are ranked above any soft score.

import { DEFAULT_WEIGHTS, familyLabel } from "./setup.js";

const HARD_W = 10000; // one hard violation outweighs any realistic soft gain

// ---------- random ----------

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- model ----------

function makeModel(ctx) {
  const w = { ...DEFAULT_WEIGHTS, ...(ctx.weights || {}) };
  const tById = Object.fromEntries(ctx.tables.map((t) => [t.id, t]));
  const pairsOf = {};
  const add = (kind, list) => {
    for (const [a, b] of list || []) {
      (pairsOf[a] ||= []).push({ o: b, kind });
      (pairsOf[b] ||= []).push({ o: a, kind });
    }
  };
  add("feud", ctx.feuds);
  add("together", ctx.together);
  add("near", ctx.near);
  add("apart", ctx.apart);

  // units: families plus must-sit-together links
  const parent = {};
  const find = (x) => (parent[x] === x ? x : (parent[x] = find(parent[x])));
  const union = (a, b) => (parent[find(a)] = find(b));
  for (const g of ctx.guests) parent[g.id] = g.id;
  const firstOfFamily = {};
  for (const g of ctx.guests) {
    if (firstOfFamily[g.familyId]) union(g.id, firstOfFamily[g.familyId]);
    else firstOfFamily[g.familyId] = g.id;
  }
  for (const [a, b] of ctx.together || []) if (parent[a] && parent[b]) union(a, b);
  const unitOf = {};
  const units = {};
  for (const g of ctx.guests) {
    const u = find(g.id);
    unitOf[g.id] = u;
    (units[u] ||= []).push(g);
  }
  return { w, tables: ctx.tables, tById, guests: ctx.guests, pairsOf, locks: ctx.locks || {}, unitOf, units };
}

function makeState(model, plan) {
  const members = {};
  for (const t of model.tables) members[t.id] = [];
  const tOf = {};
  for (const g of model.guests) {
    const tid = plan[g.id];
    if (tid && members[tid]) {
      members[tid].push(g);
      tOf[g.id] = tid;
    }
  }
  return { members, tOf };
}

const C2 = (n) => (n * (n - 1)) / 2;

// adds the hard count and soft score of one table into out
function tableCost(t, mem, w, out) {
  const n = mem.length;
  if (n > t.capacity) out.h += n - t.capacity;
  const fam = {};
  const adults = {};
  let bride = 0;
  let groom = 0;
  for (const g of mem) {
    fam[g.familyId] = (fam[g.familyId] || 0) + 1;
    if (!g.child) adults[g.familyId] = (adults[g.familyId] || 0) + 1;
    if (g.elderly) out.s += w.warmth * t.warmth;
    if (g.wheelchair) {
      if (n >= t.capacity) out.h++; // needs a spare seat
      if (t.accessible === false) out.h++; // needs a table with an aisle path
    }
    if (g.side === "bride") bride++;
    else if (g.side === "groom") groom++;
    if (g.diet) {
      const veg = g.diet === "veg";
      const tv = t.diet === "veg";
      if (veg && tv) out.s += w.diet;
      else if (veg !== tv) out.s -= w.diet;
    }
  }
  for (const f in fam) out.s += w.family * C2(fam[f]);
  out.s += w.side * (C2(bride) + C2(groom));
  for (const g of mem) if (g.child && !adults[g.familyId]) out.s -= w.child;
}

function pairCost(model, tOf, a, b, kind, out) {
  const ta = tOf[a];
  const tb = tOf[b];
  if (!ta || !tb) return;
  if (kind === "feud") {
    if (ta === tb) out.h++;
  } else if (kind === "together") {
    if (ta !== tb) out.h++;
  } else if (kind === "near") {
    if (ta === tb) out.s += model.w.near;
  } else if (kind === "apart") {
    if (ta === tb) out.s -= model.w.apart;
  }
}

// cost of the given tables plus every rule that touches the given guests
function parts(model, st, tids, movedGuests) {
  const out = { h: 0, s: 0 };
  for (const tid of tids) tableCost(model.tById[tid], st.members[tid], model.w, out);
  const seen = new Set();
  for (const g of movedGuests) {
    const lock = model.locks[g.id];
    if (lock && st.tOf[g.id] && st.tOf[g.id] !== lock) out.h++;
    for (const p of model.pairsOf[g.id] || []) {
      const key = g.id < p.o ? `${g.id}|${p.o}|${p.kind}` : `${p.o}|${g.id}|${p.kind}`;
      if (seen.has(key)) continue;
      seen.add(key);
      pairCost(model, st.tOf, g.id, p.o, p.kind, out);
    }
  }
  return out;
}

function totals(model, st) {
  return parts(model, st, model.tables.map((t) => t.id), model.guests);
}

function applyChanges(st, changes) {
  const undo = [];
  for (const [g, nt] of changes) {
    const ot = st.tOf[g.id];
    if (ot === nt) continue;
    undo.push([g, ot]);
    if (ot) {
      const arr = st.members[ot];
      arr.splice(arr.indexOf(g), 1);
    }
    if (nt) {
      st.members[nt].push(g);
      st.tOf[g.id] = nt;
    } else delete st.tOf[g.id];
  }
  return undo;
}

// ---------- public scoring ----------

export function evaluate(plan, ctx) {
  const model = makeModel(ctx);
  const st = makeState(model, plan);
  const { h, s } = totals(model, st);
  return { hard: h, soft: s, score: s - 1000 * h };
}

export const score = (plan, ctx) => evaluate(plan, ctx).score;

const energyOf = (plan, model) => {
  const { h, s } = totals(model, makeState(model, plan));
  return h * HARD_W - s;
};

// ---------- starting plan ----------

function initialPlan(model, rng) {
  const { tables, guests, locks, tById } = model;
  const free = Object.fromEntries(tables.map((t) => [t.id, t.capacity]));
  const plan = {};
  for (const g of guests) {
    if (locks[g.id] && tById[locks[g.id]]) {
      plan[g.id] = locks[g.id];
      free[locks[g.id]]--;
    }
  }
  const units = Object.values(model.units).sort((a, b) => b.length - a.length || rng() - 0.5);
  for (const unit of units) {
    const todo = unit.filter((g) => !plan[g.id]);
    if (!todo.length) continue;
    const placed = unit.find((g) => plan[g.id]);
    const elderly = unit.some((g) => g.elderly);
    const wheel = unit.some((g) => g.wheelchair);
    const need = todo.length + (wheel ? 1 : 0);
    const ok = tables.filter((t) => free[t.id] >= need && (!wheel || t.accessible !== false));
    let target = null;
    if (placed && ok.some((t) => t.id === plan[placed.id])) target = tById[plan[placed.id]];
    else if (ok.length) {
      ok.sort((a, b) => (elderly ? b.warmth - a.warmth : a.warmth - b.warmth) || rng() - 0.5);
      target = ok[0];
    }
    if (target) {
      for (const g of todo) {
        plan[g.id] = target.id;
        free[target.id]--;
      }
    } else {
      for (const g of todo) {
        const pool = g.wheelchair ? tables.filter((t) => t.accessible !== false) : tables;
        const t = (pool.length ? pool : tables).reduce((m, x) => (free[x.id] > free[m.id] ? x : m));
        plan[g.id] = t.id;
        free[t.id]--;
      }
    }
  }
  return plan;
}

// ---------- simulated annealing ----------

function anneal(model, plan, iterations, rng) {
  const st = makeState(model, plan);
  const all = totals(model, st);
  let H = all.h;
  let S = all.s;
  let bestH = H;
  let bestS = S;
  let best = { ...st.tOf };

  const free = model.guests.filter((g) => !model.locks[g.id]);
  const tids = model.tables.map((t) => t.id);
  if (free.length < 2 || tids.length < 2) return { plan: best, hard: H, soft: S };

  const T0 = 12;
  const T1 = 0.05;
  for (let i = 0; i < iterations; i++) {
    const T = T0 * Math.pow(T1 / T0, i / iterations);
    const a = free[Math.floor(rng() * free.length)];
    const r = rng();
    let changes;
    if (r < 0.4) {
      const b = free[Math.floor(rng() * free.length)];
      if (st.tOf[b.id] === st.tOf[a.id]) continue;
      changes = [[a, st.tOf[b.id]], [b, st.tOf[a.id]]];
    } else if (r < 0.75) {
      const d = tids[Math.floor(rng() * tids.length)];
      if (d === st.tOf[a.id]) continue;
      changes = [[a, d]];
    } else {
      const d = tids[Math.floor(rng() * tids.length)];
      const unit = model.units[model.unitOf[a.id]].filter((g) => !model.locks[g.id] && st.tOf[g.id] !== d);
      if (!unit.length || st.members[d].length + unit.length > model.tById[d].capacity) continue;
      changes = unit.map((g) => [g, d]);
    }
    const touched = new Set();
    for (const [g, nt] of changes) {
      if (st.tOf[g.id]) touched.add(st.tOf[g.id]);
      touched.add(nt);
    }
    const moved = changes.map((c) => c[0]);
    const before = parts(model, st, touched, moved);
    const undo = applyChanges(st, changes);
    const after = parts(model, st, touched, moved);
    const dH = after.h - before.h;
    const dS = after.s - before.s;
    const dE = dH * HARD_W - dS;
    if (dE <= 0 || rng() < Math.exp(-dE / T)) {
      H += dH;
      S += dS;
      if (H < bestH || (H === bestH && S > bestS)) {
        bestH = H;
        bestS = S;
        best = { ...st.tOf };
      }
    } else {
      applyChanges(st, undo.reverse());
    }
  }
  return { plan: best, hard: bestH, soft: bestS };
}

export function solve(ctx, { restarts, iterations, seed = Date.now() } = {}) {
  const model = makeModel(ctx);
  const n = ctx.guests.length;
  const rng = mulberry32(seed);
  const iters = iterations ?? 3000 + 50 * n;
  const starts = restarts ?? (n > 150 ? 3 : 5);
  let best = null;
  for (let r = 0; r < starts; r++) {
    const res = anneal(model, initialPlan(model, rng), iters, rng);
    if (!best || res.hard < best.hard || (res.hard === best.hard && res.soft > best.soft)) best = res;
  }
  return { plan: best.plan, hard: best.hard, soft: best.soft, score: best.soft - 1000 * best.hard };
}

// ---------- checks ----------

// Plain-language list of every hard rule currently broken, and anyone not seated.
export function report(plan, ctx) {
  const model = makeModel(ctx);
  const st = makeState(model, plan);
  const name = (id) => ctx.guests.find((g) => g.id === id)?.name || id;
  const issues = [];
  for (const t of ctx.tables) {
    const mem = st.members[t.id];
    if (mem.length > t.capacity) issues.push(`${t.name} is over capacity (${mem.length} of ${t.capacity}).`);
    for (const g of mem.filter((x) => x.wheelchair)) {
      if (mem.length >= t.capacity) issues.push(`${g.name} needs a spare seat at ${t.name}, but it is full.`);
      if (t.accessible === false) issues.push(`${g.name} is at ${t.name}, which has no wheelchair access.`);
    }
  }
  for (const [a, b] of ctx.feuds || []) if (st.tOf[a] && st.tOf[a] === st.tOf[b]) issues.push(`${name(a)} and ${name(b)} are feuding but share a table.`);
  for (const [a, b] of ctx.together || []) if (st.tOf[a] && st.tOf[b] && st.tOf[a] !== st.tOf[b]) issues.push(`${name(a)} and ${name(b)} must sit together but do not.`);
  for (const [id, tid] of Object.entries(ctx.locks || {})) if (st.tOf[id] && st.tOf[id] !== tid) issues.push(`${name(id)} is locked to ${model.tById[tid].name} but sits elsewhere.`);
  return { issues, waitlist: ctx.guests.filter((g) => !plan[g.id]).map((g) => g.id) };
}

// Before solving: explain why a plan may be impossible or compromised.
export function diagnose(ctx) {
  const out = [];
  const { guests, tables } = ctx;
  if (!guests.length) return out;
  if (!tables.length) return [{ level: "error", text: "There are no tables." }];
  const seats = tables.reduce((s, t) => s + t.capacity, 0);
  const maxCap = Math.max(...tables.map((t) => t.capacity));
  if (guests.length > seats) out.push({ level: "error", text: `${guests.length} guests but only ${seats} seats. Add tables or seats.` });

  const model = makeModel(ctx);
  for (const unit of Object.values(model.units)) {
    if (unit.length > maxCap) {
      out.push({ level: "warn", text: `The ${familyLabel(unit)} group has ${unit.length} people but the biggest table seats ${maxCap}, so it will be split.` });
    }
  }
  const together = ctx.together || [];
  for (const [a, b] of ctx.feuds || []) {
    const ga = guests.find((g) => g.id === a);
    const gb = guests.find((g) => g.id === b);
    if (ga && gb && ga.familyId === gb.familyId) out.push({ level: "warn", text: `${ga.name} and ${gb.name} are in one family but feuding, so that family will be split.` });
    if (together.some(([x, y]) => (x === a && y === b) || (x === b && y === a))) out.push({ level: "error", text: `${ga?.name} and ${gb?.name} are both "must sit together" and "keep apart".` });
  }
  const wheel = guests.filter((g) => g.wheelchair);
  if (wheel.length) {
    if (!tables.some((t) => t.accessible !== false)) out.push({ level: "error", text: "Wheelchair users are coming but no table is marked accessible." });
    if (seats - guests.length < 1) out.push({ level: "error", text: "Wheelchair users need a spare seat at their table, but every seat is taken." });
  }
  const elderly = guests.filter((g) => g.elderly);
  const warmSeats = tables.filter((t) => t.warmth >= 4).reduce((s, t) => s + t.capacity, 0);
  if (elderly.length > warmSeats) out.push({ level: "warn", text: `${elderly.length} elderly guests but only ${warmSeats} seats at warm tables (warmth 4 or more).` });
  const lockCount = {};
  for (const tid of Object.values(ctx.locks || {})) lockCount[tid] = (lockCount[tid] || 0) + 1;
  for (const [tid, n] of Object.entries(lockCount)) {
    const t = model.tById[tid];
    if (n > t.capacity) out.push({ level: "error", text: `${n} guests are locked to ${t.name}, which seats ${t.capacity}.` });
  }
  return out;
}

export function validate(plan, ctx) {
  const r = report(plan, ctx);
  const { hard } = evaluate(plan, ctx);
  return { ok: hard === 0 && r.waitlist.length === 0, hard, issues: r.issues, waitlist: r.waitlist };
}

// Numbers for the UI.
export function summarize(plan, ctx) {
  const { guests, tables, feuds } = ctx;
  const ev = evaluate(plan, ctx);
  const r = report(plan, ctx);
  const tById = Object.fromEntries(tables.map((t) => [t.id, t]));
  const fams = {};
  for (const g of guests) (fams[g.familyId] ||= []).push(g);
  const seated = (m) => m.filter((g) => plan[g.id]);
  const familiesTogether = Object.values(fams).filter((m) => new Set(seated(m).map((g) => plan[g.id])).size <= 1).length;
  const elderly = guests.filter((g) => g.elderly && plan[g.id]);
  const wheel = guests.filter((g) => g.wheelchair && plan[g.id]);
  const wheelBad = r.issues.filter((i) => i.includes("spare seat") || i.includes("no wheelchair")).length;
  return {
    hard: ev.hard,
    soft: ev.soft,
    feudTotal: (feuds || []).length,
    feudsApart: (feuds || []).filter(([a, b]) => !(plan[a] && plan[a] === plan[b])).length,
    overCapacity: r.issues.filter((i) => i.includes("over capacity")).length,
    wheelchairTotal: wheel.length,
    wheelchairOk: wheelBad === 0,
    familyTotal: Object.keys(fams).length,
    familiesTogether,
    elderlyTotal: elderly.length,
    elderlyWarm: elderly.filter((g) => tById[plan[g.id]]?.warmth >= 4).length,
    waitlist: r.waitlist.length,
    ok: ev.hard === 0 && r.waitlist.length === 0,
  };
}

// ---------- RSVP changes ----------

// Bring an existing plan in line with the new confirmed guest list (ctx):
//   - guests who left the list (declined or deleted) free their seats, nobody else moves
//   - new guests are seated unit by unit; if a table is short of seats, up to maxMoves existing
//     guests (never elderly, never wheelchair users, never locked or linked) move out
//   - anyone who still cannot fit goes on the waitlist
export function updatePlan(plan, ctx, { maxMoves = 3 } = {}) {
  const model = makeModel(ctx);
  const byId = Object.fromEntries(ctx.guests.map((g) => [g.id, g]));
  const tName = (id) => model.tById[id]?.name || id;
  const base = {};
  const reasons = [];
  const removed = [];
  for (const [id, tid] of Object.entries(plan)) {
    if (byId[id] && model.tById[tid]) base[id] = tid;
    else removed.push(id);
  }
  const count = (p, tid) => Object.values(p).filter((x) => x === tid).length;
  const energy = (p) => energyOf(p, model);

  const arrivals = ctx.guests.filter((g) => !base[g.id]);
  const arrivalUnits = {};
  for (const g of arrivals) (arrivalUnits[model.unitOf[g.id]] ||= []).push(g);
  const queue = Object.values(arrivalUnits).sort((a, b) => b.length - a.length);

  let cur = { ...base };
  const movedGuests = [];
  const waitlist = [];

  for (const unit of queue) {
    const label = `${familyLabel(unit)} family`;
    const wheel = unit.some((g) => g.wheelchair);
    const need = unit.length + (wheel ? 1 : 0);
    const options = [];

    const candidates = model.tables
      .filter((t) => !wheel || t.accessible !== false)
      .map((t) => ({ t, short: Math.max(0, need - (t.capacity - count(cur, t.id))) }))
      .filter((c) => c.short <= maxMoves)
      .sort((a, b) => a.short - b.short)
      .slice(0, 10);

    for (const { t, short } of candidates) {
      const a = { ...cur };
      const moved = [];
      let feasible = true;
      for (let k = 0; k < short && feasible; k++) {
        let pick = null;
        const movable = ctx.guests.filter(
          (g) => a[g.id] === t.id && !g.elderly && !g.wheelchair && !model.locks[g.id] &&
            !(model.pairsOf[g.id] || []).some((p) => p.kind === "together")
        );
        const dests = model.tables
          .filter((d) => d.id !== t.id && count(a, d.id) < d.capacity)
          .sort((x, y) => count(a, x.id) - count(a, y.id))
          .slice(0, 10);
        for (const g of movable) {
          for (const d of dests) {
            const e = energy({ ...a, [g.id]: d.id });
            if (!pick || e < pick.e) pick = { g, d, e };
          }
        }
        if (!pick) feasible = false;
        else {
          moved.push({ g: pick.g, from: t.id, to: pick.d.id });
          a[pick.g.id] = pick.d.id;
        }
      }
      if (!feasible) continue;
      for (const g of unit) a[g.id] = t.id;
      options.push({ a, moved, e: energy(a) + moved.length * 0.1 });
    }

    if (options.length) {
      options.sort((x, y) => x.e - y.e);
      const best = options[0];
      cur = best.a;
      for (const m of best.moved) {
        movedGuests.push(m.g.id);
        reasons.push(
          `${m.g.name} moved from ${tName(m.from)} to ${tName(m.to)} because the ${label} needed ${unit.length} seat${unit.length > 1 ? "s" : ""} together and ${m.g.name.split(" ")[0]} was the cheapest non-elderly, non-wheelchair guest to move.`
        );
      }
      continue;
    }

    // no table works for the whole unit: split across free seats, then waitlist the rest
    for (const g of unit) {
      let bt = null;
      let be = Infinity;
      for (const t of model.tables) {
        if (count(cur, t.id) >= t.capacity) continue;
        if (g.wheelchair && t.accessible === false) continue;
        const e = energy({ ...cur, [g.id]: t.id });
        if (e < be) {
          be = e;
          bt = t.id;
        }
      }
      if (bt) cur[g.id] = bt;
      else waitlist.push(g.id);
    }
    if (unit.some((g) => cur[g.id]) && unit.length > 1) reasons.push(`The ${label} could not sit at one table, so they were split across free seats.`);
  }

  for (const id of removed) {
    const t = model.tById[plan[id]];
    if (t) reasons.push(`A guest left the list, freeing a seat at ${t.name}.`);
  }
  for (const id of waitlist) reasons.push(`${byId[id].name} is on the waitlist: no seat is free.`);

  return { newPlan: cur, movedGuests, reasons, allGuests: ctx.guests, waitlist, removed };
}

// Convenience used by tests: seat one extra family.
export function addLateRSVP(plan, newFamily, ctx, maxMoves = 3) {
  return updatePlan(plan, { ...ctx, guests: [...ctx.guests, ...newFamily] }, { maxMoves });
}

// ---------- explanations ----------

export function explain(guestId, plan, ctx) {
  const g = ctx.guests.find((x) => x.id === guestId);
  const t = ctx.tables.find((x) => x.id === plan[guestId]);
  if (!g) return "This guest is not on the confirmed list.";
  if (!t) return `${g.name.split(" ")[0]} is waiting for a seat.`;
  const mates = ctx.guests.filter((x) => x.id !== guestId && plan[x.id] === t.id);
  const kin = mates.filter((x) => x.familyId === g.familyId).length;
  const parts = [];
  if (ctx.locks?.[g.id] === t.id) parts.push("locked to this table");
  if (g.elderly) parts.push(t.warmth >= 4 ? "a warm table" : "the warmest table that fits");
  if (kin) parts.push(`with ${kin} family member${kin > 1 ? "s" : ""}`);
  for (const [a, b] of ctx.together || []) {
    const other = a === g.id ? b : b === g.id ? a : null;
    const o = other && mates.find((m) => m.id === other);
    if (o && (g.wheelchair || o.wheelchair)) parts.push(`next to ${o.name.split(" ")[0]}, who helps`);
  }
  if (g.wheelchair) parts.push(t.accessible === false ? "needs access" : "spare space and an aisle path");
  if (g.side && mates.filter((m) => m.side === g.side).length >= mates.length / 2 && mates.length) parts.push(`with the ${g.side}'s side`);
  if (g.diet === "veg" && t.diet === "veg") parts.push("at a veg table");
  const partner = (ctx.feuds || [])
    .map(([a, b]) => (a === guestId ? b : b === guestId ? a : null))
    .filter(Boolean)
    .map((id) => ctx.guests.find((x) => x.id === id))
    .filter((x) => x && plan[x.id] !== t.id);
  if (partner.length) parts.push(`away from ${partner[0].name.split(" ")[0]}`);
  if (!parts.length) parts.push("a comfortable seat");
  return `${g.name.split(" ")[0]} is at ${t.name}: ${parts.join(", ")}.`;
}
