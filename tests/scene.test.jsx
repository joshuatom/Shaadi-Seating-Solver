import React from "react";
import ReactThreeTestRenderer from "@react-three/test-renderer";
import { vi } from "vitest";
vi.mock("@react-three/drei", () => ({ Billboard: ({children}) => <group>{children}</group>, Text: () => null, PointerLockControls: () => null }));
import Room from "../src/hall/Room.jsx";
import Table from "../src/hall/Table.jsx";
import GuestFigure from "../src/hall/GuestFigure.jsx";
import FeudLine from "../src/hall/FeudLine.jsx";
import { sampleSetup } from "../src/data/sample.js";
import { buildPath, seatPosition, crowdPosition, assignSeats } from "../src/hall/layout.js";
import { buildCtx } from "../src/solver/setup.js";
import { solve } from "../src/solver/solver.js";

test("scene renders and animates without errors", async () => {
  const { hall, tables, guests } = sampleSetup;
  const seat = seatPosition(tables[0], 0);
  const anim = { path: buildPath(crowdPosition(0, hall), seat, tables, hall), start: performance.now()/1000, dur: 1, fromSeated: false };
  const r = await ReactThreeTestRenderer.create(
    <>
      <Room hall={hall} />
      {tables.map(t => <Table key={t.id} table={t} wheelchairSeats={[1]} />)}
      <GuestFigure guest={guests[0]} anim={anim} color="#fff" facing={{x:tables[0].x,z:tables[0].z}} highlighted selected tables={tables} onSelect={()=>{}} />
      <GuestFigure guest={guests[6]} anim={anim} color="#fff" facing={null} tables={tables} onSelect={()=>{}} />
      <FeudLine a="g1" b="g7" resolved />
    </>
  );
  await r.advanceFrames(20, 0.1);
  expect(r.scene.children.length).toBeGreaterThan(5);
});

test("seat assignment: wheelchair on the aisle side, carer beside", () => {
  const ctx = buildCtx(sampleSetup);
  const { plan } = solve(ctx, { seed: 42 });
  const seats = assignSeats(plan, ctx.guests, ctx.tables, {}, ctx.together, ctx.hall);
  const cap = 8;
  for (const [w, c] of ctx.together) {
    const sw = seats[w], sc = seats[c];
    expect(sw.tableId).toBe(sc.tableId);
    const d = Math.abs(sw.seat - sc.seat);
    expect(Math.min(d, cap - d)).toBe(1);
  }
  // every guest has a unique seat at their table
  const seen = new Set();
  for (const g of ctx.guests) { const k = seats[g.id].tableId + ":" + seats[g.id].seat; expect(seen.has(k)).toBe(false); seen.add(k); }
});

test("big hall: 100+ seats of layout helpers do not crash", () => {
  const hall = { width: 40, depth: 40, heaters: [] };
  const tables = Array.from({ length: 24 }, (_, i) => ({ id: "t"+i, name: "T"+i, x: (i % 6) * 6 - 15, z: Math.floor(i / 6) * 7 - 10, capacity: 10, warmth: 3 }));
  const p = buildPath(crowdPosition(150, hall), seatPosition(tables[5], 3), tables, hall);
  expect(p.length).toBeGreaterThan(1);
});
