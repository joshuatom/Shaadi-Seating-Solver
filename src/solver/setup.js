// Shared by the browser and Lambda. No React, no DOM.
//
// setup = everything a planner edits:
//   { hall, tables, guests, feuds, together, near, apart, weights }
//   guest  = { id, name, familyId, familyName?, elderly, wheelchair, child?, side?, diet?, rsvp?, lock? }
//   table  = { id, name, x, z, capacity, warmth, accessible?, diet? }
//   hall   = { width, depth, heaters: [{x,z}], autoWarmth? }
//   feuds    hard: pairs that must sit at different tables
//   together hard: pairs that must share a table (couples, carers)
//   near     soft: pairs that should share a table
//   apart    soft: pairs that should not share a table

export const DEFAULT_WEIGHTS = { family: 10, warmth: 3, side: 3, diet: 4, child: 10, near: 15, apart: 15 };

export const WEIGHT_LABELS = {
  family: "Families together",
  warmth: "Warm seats for elderly",
  side: "Bride and groom sides",
  diet: "Veg tables",
  child: "Children with family",
  near: "Keep-near pairs",
  apart: "Keep-apart pairs (soft)",
};

// Only confirmed guests are seated.
export const isConfirmed = (g) => (g.rsvp ?? "yes") === "yes";

export function buildCtx(setup) {
  const guests = setup.guests.filter(isConfirmed);
  const ids = new Set(guests.map((g) => g.id));
  const both = (pairs) => (pairs || []).filter(([a, b]) => ids.has(a) && ids.has(b));
  const tableIds = new Set(setup.tables.map((t) => t.id));
  const locks = {};
  for (const g of guests) if (g.lock && tableIds.has(g.lock)) locks[g.id] = g.lock;
  return {
    guests,
    tables: setup.tables,
    feuds: both(setup.feuds),
    together: both(setup.together),
    near: both(setup.near),
    apart: both(setup.apart),
    locks,
    weights: { ...DEFAULT_WEIGHTS, ...(setup.weights || {}) },
    hall: setup.hall,
  };
}

// Warmth from the hall layout: closer to heaters is warmer, closer to the door is colder.
function rawWarmth(table, hall) {
  const heaters = hall.heaters || [];
  const heat = Math.min(
    1,
    heaters.reduce((s, h) => s + 1 / (1 + (Math.hypot(table.x - h.x, table.z - h.z) / 6) ** 2), 0)
  );
  const cold = Math.exp(-Math.hypot(table.x, table.z - hall.depth / 2) / 9);
  return 0.6 * heat + 0.4 * (1 - cold);
}

// Spreads the tables across 1 (coldest) to 5 (warmest) relative to each other.
export function deriveWarmths(tables, hall) {
  const raws = tables.map((t) => rawWarmth(t, hall));
  const lo = Math.min(...raws);
  const hi = Math.max(...raws);
  return raws.map((r) => (hi - lo < 1e-6 ? 3 : Math.max(1, Math.min(5, Math.round(1 + (4 * (r - lo)) / (hi - lo))))));
}

export function applyAutoWarmth(setup) {
  if (!setup.hall.autoWarmth || !setup.tables.length) return setup;
  const w = deriveWarmths(setup.tables, setup.hall);
  return { ...setup, tables: setup.tables.map((t, i) => ({ ...t, warmth: w[i] })) };
}

export const familyLabel = (members) => {
  const named = members.find((g) => g.familyName);
  if (named) return named.familyName;
  const words = {};
  for (const g of members) for (const w of g.name.split(" ")) words[w] = (words[w] || 0) + 1;
  return Object.entries(words).sort((a, b) => b[1] - a[1])[0][0];
};
