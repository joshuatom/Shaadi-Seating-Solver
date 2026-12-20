// Run with: npm test
import { sampleSetup, secondLateFamily } from "../data/sample.js";
import { buildCtx } from "./setup.js";
import { solve, evaluate, validate, summarize, updatePlan, addLateRSVP, explain, diagnose, report } from "./solver.js";

let failures = 0;
const check = (name, ok, extra = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? "  " + extra : ""}`);
  if (!ok) failures++;
};
const G = (id, name, fam, o = {}) => ({ id, name, familyId: fam, familyName: fam, elderly: false, wheelchair: false, rsvp: "yes", ...o });
const T = (id, x, cap = 8, o = {}) => ({ id, name: id.toUpperCase(), x, z: 0, capacity: cap, warmth: 3, ...o });
const mk = (guests, tables, extra = {}) =>
  buildCtx({ hall: { width: 20, depth: 24, heaters: [] }, tables, guests, feuds: [], together: [], near: [], apart: [], weights: {}, ...extra });
const count = (plan, tid) => Object.values(plan).filter((x) => x === tid).length;

// ---------- 1. the sample wedding ----------
{
  const ctx = buildCtx(sampleSetup);
  const { plan, score } = solve(ctx, { seed: 42 });
  console.log("\nsample score:", score, summarize(plan, ctx));
  check("sample: 40 guests, no hard violation", ctx.guests.length === 40 && evaluate(plan, ctx).hard === 0);
  check("sample: carers sit with wheelchair users", ctx.together.every(([a, b]) => plan[a] === plan[b]));
  check("sample: feuds apart", ctx.feuds.every(([a, b]) => plan[a] !== plan[b]));

  // first late family (Tripathi) then a second (Menon, includes an elderly guest)
  const setup2 = { ...sampleSetup, guests: sampleSetup.guests.map((g) => (g.familyId === "f10" ? { ...g, rsvp: "yes" } : g)) };
  const ctx2 = buildCtx(setup2);
  const r1 = updatePlan(plan, ctx2);
  check("RSVP 1: valid, 3 or fewer moved", validate(r1.newPlan, ctx2).ok && r1.movedGuests.length <= 3, `moved ${r1.movedGuests.length}`);
  const setup3 = { ...setup2, guests: setup2.guests.map((g) => (g.familyId === "f11" ? { ...g, rsvp: "yes" } : g)) };
  const ctx3 = buildCtx(setup3);
  const r2 = updatePlan(r1.newPlan, ctx3);
  check("RSVP 2 (elderly guest): valid, 3 or fewer moved", validate(r2.newPlan, ctx3).ok && r2.movedGuests.length <= 3, `moved ${r2.movedGuests.length}`);
  check("RSVP 2: everyone seated", ctx3.guests.every((g) => r2.newPlan[g.id]));

  // cancellation: Tripathis decline -> seats free, nobody else moves
  const ctxBack = buildCtx({ ...setup3, guests: setup3.guests.map((g) => (g.familyId === "f10" ? { ...g, rsvp: "no" } : g)) });
  const r3 = updatePlan(r2.newPlan, ctxBack);
  const stayed = ctxBack.guests.every((g) => r3.newPlan[g.id] === r2.newPlan[g.id]);
  check("cancellation: seats freed, nobody else moves", stayed && r3.movedGuests.length === 0 && Object.keys(r3.newPlan).length === 42);

  console.log("\n" + explain("g7", plan, ctx));
  console.log(explain("g4", plan, ctx));
}

// ---------- 2. two wheelchair users ----------
{
  const guests = [G("a", "Aa", "f1", { wheelchair: true }), G("b", "Bb", "f2", { wheelchair: true }), ...Array.from({ length: 12 }, (_, i) => G("x" + i, "X" + i, "f" + (3 + (i % 3))))];
  const ctx = mk(guests, [T("t1", -3), T("t2", 3), T("t3", 9)]);
  const { plan } = solve(ctx, { seed: 1 });
  check("two wheelchair users: both get a spare seat", validate(plan, ctx).ok);
  const inacc = mk(guests, [T("t1", -3, 8, { accessible: false }), T("t2", 3), T("t3", 9)]);
  const p2 = solve(inacc, { seed: 1 }).plan;
  check("wheelchair users avoid inaccessible tables", p2.a !== "t1" && p2.b !== "t1" && validate(p2, inacc).ok);
}

// ---------- 3. family bigger than any table ----------
{
  const guests = Array.from({ length: 11 }, (_, i) => G("b" + i, "Big" + i, "big"));
  const ctx = mk(guests, [T("t1", -3), T("t2", 3)]);
  const { plan } = solve(ctx, { seed: 1 });
  check("family of 11, tables of 8: split, valid", validate(plan, ctx).ok);
  check("diagnose warns the family will be split", diagnose(ctx).some((d) => d.text.includes("will be split")));
}

// ---------- 4. feud inside a family, hard beats soft ----------
{
  const guests = Array.from({ length: 8 }, (_, i) => G("f" + i, "Fam" + i, "fam"));
  const ctx = { ...mk(guests, [T("t1", -3), T("t2", 3)], { feuds: [["f0", "f1"]] }), weights: { family: 500 } };
  const { plan } = solve(ctx, { seed: 3 });
  check("feud inside a family stays apart even with huge family weight", plan.f0 !== plan.f1 && evaluate(plan, ctx).hard === 0);
  check("diagnose flags the feud inside a family", diagnose(ctx).some((d) => d.text.includes("one family but feuding")));
}

// ---------- 5. locks and together pairs ----------
{
  const guests = [G("d", "Dadaji", "f1", { elderly: true, lock: "t3" }), ...Array.from({ length: 10 }, (_, i) => G("p" + i, "P" + i, "f" + (2 + (i % 2))))];
  const ctx = mk(guests, [T("t1", -3, 8, { warmth: 5 }), T("t2", 3), T("t3", 9, 8, { warmth: 1 })], { together: [["p0", "p3"]] });
  const { plan } = solve(ctx, { seed: 5 });
  check("locked guest stays at the locked table (even a cold one)", plan.d === "t3");
  check("must-sit-together pair shares a table", plan.p0 === plan.p3);
}

// ---------- 6. infeasible reporting ----------
{
  const guests = Array.from({ length: 20 }, (_, i) => G("z" + i, "Z" + i, "f" + (i % 5)));
  const ctx = mk(guests, [T("t1", -3), T("t2", 3)]);
  check("diagnose: more guests than seats", diagnose(ctx).some((d) => d.level === "error" && d.text.includes("only 16 seats")));
  const { plan } = solve(ctx, { seed: 1 });
  check("report lists over-capacity tables", report(plan, ctx).issues.some((i) => i.includes("over capacity")));
}

// ---------- 7. waitlist when every seat is taken ----------
{
  const guests = Array.from({ length: 16 }, (_, i) => G("w" + i, "W" + i, "f" + (i % 4)));
  const tables = [T("t1", -3), T("t2", 3)];
  const ctx = mk(guests, tables);
  const { plan } = solve(ctx, { seed: 1 });
  const ctx2 = mk([...guests, G("n1", "New One", "fn"), G("n2", "New Two", "fn")], tables);
  const r = updatePlan(plan, ctx2);
  check("full hall: late guests go on the waitlist", r.waitlist.length === 2 && count(r.newPlan, "t1") <= 8 && count(r.newPlan, "t2") <= 8);
}

// ---------- 8. 200 seeds on the sample, per-seed contexts ----------
{
  let bad = 0;
  let worst = 0;
  const base = buildCtx(sampleSetup);
  const withLate = buildCtx({ ...sampleSetup, guests: sampleSetup.guests.map((g) => (g.familyId === "f10" ? { ...g, rsvp: "yes" } : g)) });
  for (let seed = 1; seed <= 200; seed++) {
    const s = solve(base, { seed });
    const r = updatePlan(s.plan, withLate);
    worst = Math.max(worst, r.movedGuests.length);
    if (evaluate(s.plan, base).hard || evaluate(r.newPlan, withLate).hard || r.movedGuests.length > 3 || r.waitlist.length) bad++;
  }
  check("200 seeds: every plan and every late RSVP valid", bad === 0, `worst case ${worst} moved`);
}

// ---------- 9. scale: about 400 guests ----------
{
  const guests = [];
  let id = 0;
  for (let f = 0; f < 80; f++) {
    const size = 3 + (f % 5);
    for (let k = 0; k < size; k++) guests.push(G("g" + id++, `Name${id}`, "fam" + f, { elderly: k === 0 && f % 4 === 0, wheelchair: k === 1 && f % 25 === 0, side: f % 2 ? "bride" : "groom" }));
  }
  const tables = Array.from({ length: 56 }, (_, i) => T("t" + i, (i % 8) * 3 - 10, 8, { warmth: 1 + (i % 5) }));
  const ctx = mk(guests, tables, { feuds: [["g1", "g7"], ["g20", "g40"]] });
  const t0 = Date.now();
  const { plan } = solve(ctx, { seed: 7 });
  const ms = Date.now() - t0;
  const s = summarize(plan, ctx);
  console.log(`\n${guests.length} guests on ${tables.length} tables: ${ms} ms, families together ${s.familiesTogether}/${s.familyTotal}`);
  check(`${guests.length} guests: valid`, s.hard === 0);
  check("400 guests solve in under 20 s", ms < 20000);
}

console.log(failures ? `\n${failures} check(s) failed` : "\nAll checks passed");
process.exit(failures ? 1 : 0);
