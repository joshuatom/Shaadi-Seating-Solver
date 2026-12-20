import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Hall from "./hall/Hall.jsx";
import Plan2D from "./ui/Plan2D.jsx";
import TitleScreen from "./ui/TitleScreen.jsx";
import SidePanel from "./ui/SidePanel.jsx";
import FindGuest from "./ui/FindGuest.jsx";
import { HelpBar, GuestCard, Toast } from "./ui/Panels.jsx";
import { sampleSetup } from "./data/sample.js";
import { buildCtx, applyAutoWarmth, DEFAULT_WEIGHTS } from "./solver/setup.js";
import { summarize, explain, report, diagnose } from "./solver/solver.js";
import { solvePlan, addRsvp, loadSavedPlan, loadSetup, saveSetup, forgetSavedPlan, cloudEnabled } from "./api.js";
import { assignSeats, buildPath, crowdPosition, doorwayPosition, livePos, seatPosition } from "./hall/layout.js";

const now = () => performance.now() / 1000;
const slug = (s) => String(s).trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
const small = () => typeof window !== "undefined" && (window.matchMedia?.("(pointer: coarse)").matches || window.innerWidth < 820);
const nextNum = (items) => Math.max(0, ...items.map((x) => parseInt(String(x.id).replace(/\D/g, ""), 10) || 0)) + 1;

const crowdAnims = (list, hall) =>
  Object.fromEntries(
    list.map((g, i) => {
      const p = crowdPosition(i, hall);
      return [g.id, { path: [[p.x, p.z]], start: 0, dur: 0, fromSeated: false }];
    })
  );

const restAnims = (list, seats, tables, hall) => {
  const tById = Object.fromEntries(tables.map((t) => [t.id, t]));
  let waiting = 0;
  return Object.fromEntries(
    list.map((g) => {
      const s = seats[g.id];
      if (s && tById[s.tableId]) {
        const p = seatPosition(tById[s.tableId], s.seat);
        return [g.id, { path: [[p.x, p.z]], start: 0, dur: 0, fromSeated: true }];
      }
      const c = crowdPosition(waiting++, hall);
      return [g.id, { path: [[c.x, c.z]], start: 0, dur: 0, fromSeated: false }];
    })
  );
};

export default function App() {
  const [setup, setSetupRaw] = useState(() => applyAutoWarmth(loadSetup() || sampleSetup));
  const setSetup = useCallback((fn) => setSetupRaw((prev) => applyAutoWarmth(typeof fn === "function" ? fn(prev) : fn)), []);
  useEffect(() => saveSetup(setup), [setup]);

  const [entered, setEntered] = useState(false);
  const [mode, setMode] = useState(() => (small() ? "chart" : "fps"));
  const [locked, setLocked] = useState(false);
  const [viewer, setViewer] = useState(() => cloudEnabled && cloudParam() !== null);
  const [layoutEdit, setLayoutEdit] = useState(false);

  const [plan, setPlan] = useState(null);
  const [seats, setSeats] = useState({});
  const [anims, setAnims] = useState({});
  const [highlight, setHighlight] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [toast, setToast] = useState(null);
  const [score, setScore] = useState(null);
  const [source, setSource] = useState("local");
  const [planId, setPlanId] = useState(null);
  const [moved, setMoved] = useState(null);
  const [waitlistIds, setWaitlistIds] = useState([]);
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState([]);

  const controlsRef = useRef(null);
  const busyRef = useRef(false);
  const timers = useRef([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms));
  const say = useCallback((text, tone) => {
    setToast({ text, tone });
    timers.current.push(setTimeout(() => setToast((t) => (t && t.text === text ? null : t)), 5500));
  }, []);

  const { hall, tables } = setup;
  const ctx = useMemo(() => buildCtx(setup), [setup]);
  const stats = useMemo(() => (plan ? summarize(plan, ctx) : null), [plan, ctx]);
  const issues = useMemo(() => (plan ? report(plan, ctx).issues : []), [plan, ctx]);
  const diagnostics = useMemo(() => diagnose(ctx), [ctx]);

  const diffs = useMemo(() => {
    if (!plan) return { add: 0, remove: 0, total: 0 };
    const ids = new Set(ctx.guests.map((g) => g.id));
    const add = ctx.guests.filter((g) => !plan[g.id] && !waitlistIds.includes(g.id)).length;
    const remove = Object.keys(plan).filter((id) => !ids.has(id)).length;
    return { add, remove, total: add + remove };
  }, [plan, ctx, waitlistIds]);

  const pending = useMemo(() => {
    const fams = {};
    for (const g of setup.guests) if (g.rsvp === "pending") (fams[g.familyId] ||= { id: g.familyId, name: g.familyName || g.familyId, count: 0 }).count++;
    return Object.values(fams);
  }, [setup.guests]);

  const waitlistNames = ctx.guests.filter((g) => plan && !plan[g.id]).map((g) => g.name);

  const currentPos = (id, index = 0) => {
    const p = livePos.get(id);
    return p ? { x: p.x, z: p.z } : crowdPosition(index, hall);
  };

  const snapshot = () => ({ setup, plan, seats, score, source, planId, moved, waitlistIds });
  const pushHistory = () => setHistory((h) => [...h.slice(-9), snapshot()]);

  // ---------- starting from scratch ----------
  const resetPlan = (nextSetup = setup) => {
    const c = buildCtx(nextSetup);
    livePos.clear();
    setPlan(null);
    setSeats({});
    setAnims(crowdAnims(c.guests, nextSetup.hall));
    setHighlight([]);
    setMoved(null);
    setScore(null);
    setPlanId(null);
    setWaitlistIds([]);
    setSelectedId(null);
    setHistory([]);
    forgetSavedPlan();
  };
  useEffect(() => {
    setAnims((a) => (Object.keys(a).length ? a : crowdAnims(ctx.guests, hall)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------- actions ----------
  const runSolver = async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    say("Solving…");
    try {
      pushHistory();
      const res = await solvePlan(setup);
      const c = buildCtx(setup);
      const nextSeats = assignSeats(res.plan, c.guests, tables, {}, c.together, hall);
      const order = [...c.guests]
        .filter((g) => nextSeats[g.id])
        .sort((a, b) => nextSeats[a.id].tableId.localeCompare(nextSeats[b.id].tableId) || nextSeats[a.id].seat - nextSeats[b.id].seat);
      const stagger = Math.min(0.12, 8 / Math.max(order.length, 1));
      const t0 = now() + 0.3;
      const next = {};
      order.forEach((g, i) => {
        const s = nextSeats[g.id];
        const to = seatPosition(tables.find((t) => t.id === s.tableId), s.seat);
        next[g.id] = { path: buildPath(currentPos(g.id, c.guests.indexOf(g)), to, tables, hall), start: t0 + i * stagger, dur: 3.2, fromSeated: false };
      });
      const unseated = c.guests.filter((g) => !nextSeats[g.id]);
      const crowd = crowdAnims(unseated, hall);
      setPlan(res.plan);
      setSeats(nextSeats);
      setAnims({ ...crowd, ...next });
      setScore(res.score);
      setSource(res.source);
      setPlanId(res.planId);
      setMoved(null);
      setHighlight([]);
      setWaitlistIds(unseated.map((g) => g.id));
      setSelectedId(null);
      later(() => say(`All ${order.length} guests are seated.`, "good"), (order.length * stagger + 3.5) * 1000);
      if (res.source === "cloud") say(`Solved in AWS Lambda and saved to DynamoDB as ${res.planId}.`, "good");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const applyUpdate = async (nextSetup, announce) => {
    busyRef.current = true;
    setBusy(true);
    try {
      pushHistory();
      const r = await addRsvp({ planId, plan, setup: nextSetup });
      const c2 = buildCtx(nextSetup);
      const nextSeats = assignSeats(r.newPlan, c2.guests, nextSetup.tables, seats, c2.together, nextSetup.hall);
      const t0 = now() + 0.3;
      const next = {};
      for (const g of c2.guests) if (anims[g.id]) next[g.id] = anims[g.id];

      r.movedGuests.forEach((id, k) => {
        const s = nextSeats[id];
        const from = currentPos(id);
        const to = seatPosition(nextSetup.tables.find((t) => t.id === s.tableId), s.seat);
        next[id] = { path: [[from.x, from.z], [to.x, to.z]], start: t0 + k * 0.5, dur: 2.6, fromSeated: true };
      });
      const arrivals = c2.guests.filter((g) => !plan[g.id] && r.newPlan[g.id]);
      const gap = Math.min(0.6, 8 / Math.max(arrivals.length, 1));
      arrivals.forEach((g, i) => {
        const s = nextSeats[g.id];
        const from = doorwayPosition(i, nextSetup.hall);
        const to = seatPosition(nextSetup.tables.find((t) => t.id === s.tableId), s.seat);
        livePos.set(g.id, { x: from.x, z: from.z, arrived: false });
        next[g.id] = { path: buildPath(from, to, nextSetup.tables, nextSetup.hall), start: t0 + 1.6 + i * gap, dur: 3.2, fromSeated: false };
      });
      const wl = r.waitlist || [];
      wl.forEach((id, i) => {
        const p = crowdPosition(i, nextSetup.hall);
        next[id] = { path: [[p.x, p.z]], start: 0, dur: 0, fromSeated: false };
      });
      for (const id of r.removed || []) livePos.delete(id);

      setSetupRaw(nextSetup);
      setPlan(r.newPlan);
      setSeats(nextSeats);
      setAnims(next);
      setHighlight(r.movedGuests);
      setMoved({ ids: r.movedGuests, reasons: r.reasons });
      setWaitlistIds(wl);
      if (r.source === "cloud") setSource("cloud");
      later(() => setHighlight([]), 14000);
      say(announce(r), r.waitlist?.length ? "warn" : "good");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  // Apply RSVP changes. With nothing waiting, confirm the next pending family (the demo flow).
  const applyRsvp = async () => {
    if (busyRef.current) return;
    if (!plan) return say("Run the solver first (R).", "warn");
    let nextSetup = setup;
    let label = "RSVP changes";
    if (!diffs.total) {
      const fam = pending[0];
      if (!fam) return say("No RSVP changes waiting. Change a guest's RSVP in the Guests tab.", "warn");
      nextSetup = { ...setup, guests: setup.guests.map((g) => (g.familyId === fam.id && g.rsvp === "pending" ? { ...g, rsvp: "yes" } : g)) };
      label = `The ${fam.name} family`;
      say(`${label} just confirmed (${fam.count})…`);
    }
    await applyUpdate(nextSetup, (r) =>
      r.waitlist?.length
        ? `${r.waitlist.length} guest${r.waitlist.length > 1 ? "s" : ""} on the waitlist: no seat is free.`
        : r.movedGuests.length
        ? `${label} seated. ${r.movedGuests.length} guest${r.movedGuests.length > 1 ? "s" : ""} moved.`
        : `${label} handled without moving anyone.`
    );
  };

  const undo = () => {
    if (busyRef.current || !history.length) return;
    const snap = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setSetupRaw(snap.setup);
    setPlan(snap.plan);
    setSeats(snap.seats);
    setScore(snap.score);
    setSource(snap.source);
    setPlanId(snap.planId);
    setMoved(null);
    setHighlight([]);
    setWaitlistIds(snap.waitlistIds);
    const c = buildCtx(snap.setup);
    setAnims(snap.plan ? restAnims(c.guests, snap.seats, snap.setup.tables, snap.setup.hall) : crowdAnims(c.guests, snap.setup.hall));
    say("Undone.");
  };

  const clearPlan = () => {
    if (busyRef.current) return;
    resetPlan();
    say("Everyone is back at the entrance.");
  };

  // ---------- editing ----------
  const ed = useMemo(() => {
    const strip = (s, id) => ({
      ...s,
      guests: s.guests.filter((g) => g.id !== id),
      ...Object.fromEntries(["feuds", "together", "near", "apart"].map((k) => [k, (s[k] || []).filter((p) => !p.includes(id))])),
    });
    return {
      updateGuest: (id, patch) => setSetup((s) => ({ ...s, guests: s.guests.map((g) => (g.id === id ? clean({ ...g, ...patch }) : g)) })),
      setFamily: (id, name) => setSetup((s) => ({ ...s, guests: s.guests.map((g) => (g.id === id ? { ...g, familyName: name, familyId: slug(name) || `solo-${id}` } : g)) })),
      addGuest: (name, family) =>
        setSetup((s) => {
          const id = `g${nextNum(s.guests)}`;
          return { ...s, guests: [...s.guests, { id, name, familyId: slug(family) || `solo-${id}`, familyName: family || name.split(" ").slice(-1)[0], elderly: false, wheelchair: false, rsvp: "yes" }] };
        }),
      deleteGuest: (id) => setSetup((s) => strip(s, id)),
      importGuests: (r, replace) => {
        if (replace) {
          const next = { ...setup, guests: r.guests, feuds: r.feuds, together: r.together, near: [], apart: [] };
          setSetup(next);
          resetPlan(applyAutoWarmth(next));
        } else {
          setSetup((s) => ({ ...s, guests: [...s.guests, ...r.guests], feuds: [...s.feuds, ...r.feuds], together: [...s.together, ...r.together] }));
        }
      },
      restoreSample: () => {
        setSetup(sampleSetup);
        resetPlan(applyAutoWarmth(sampleSetup));
        say("Sample wedding restored.");
      },
      updateTable: (id, patch) => setSetup((s) => ({ ...s, tables: s.tables.map((t) => (t.id === id ? clean({ ...t, ...patch }) : t)) })),
      moveTable: (id, x, z) => setSetup((s) => ({ ...s, tables: s.tables.map((t) => (t.id === id ? { ...t, x, z } : t)) })),
      addTable: () =>
        setSetup((s) => {
          const n = nextNum(s.tables);
          let spot = { x: 0, z: 0 };
          outer: for (let z = -3; z <= s.hall.depth / 2 - 4; z += 7)
            for (let x = -Math.floor((s.hall.width - 6) / 12) * 6; x <= s.hall.width / 2 - 3; x += 6)
              if (s.tables.every((t) => Math.hypot(t.x - x, t.z - z) > 4.5)) {
                spot = { x, z };
                break outer;
              }
          return { ...s, tables: [...s.tables, { id: `t${n}`, name: `Table ${s.tables.length + 1}`, ...spot, capacity: 8, warmth: 3 }] };
        }),
      deleteTable: (id) => {
        setSetup((s) => ({ ...s, tables: s.tables.filter((t) => t.id !== id), guests: s.guests.map((g) => (g.lock === id ? { ...g, lock: undefined } : g)) }));
        if (plan) {
          setPlan(null);
          setSeats({});
          setAnims(crowdAnims(ctx.guests, hall));
          say("A table was deleted, so the plan was cleared. Run the solver again.", "warn");
        }
      },
      updateHall: (patch) => setSetup((s) => ({ ...s, hall: { ...s.hall, ...patch } })),
      addHeater: () => setSetup((s) => ({ ...s, hall: { ...s.hall, heaters: [...(s.hall.heaters || []), { x: 0, z: -s.hall.depth / 2 + 2 }] } })),
      updateHeater: (i, patch) => setSetup((s) => ({ ...s, hall: { ...s.hall, heaters: s.hall.heaters.map((h, k) => (k === i ? { ...h, ...patch } : h)) } })),
      removeHeater: (i) => setSetup((s) => ({ ...s, hall: { ...s.hall, heaters: s.hall.heaters.filter((_, k) => k !== i) } })),
      toggleLayoutEdit: () => {
        setLayoutEdit((v) => !v);
        setMode("chart");
      },
      addPair: (kind, a, b) => setSetup((s) => ((s[kind] || []).some(([x, y]) => (x === a && y === b) || (x === b && y === a)) ? s : { ...s, [kind]: [...(s[kind] || []), [a, b]] })),
      removePair: (kind, i) => setSetup((s) => ({ ...s, [kind]: s[kind].filter((_, k) => k !== i) })),
      setWeight: (k, v) => setSetup((s) => ({ ...s, weights: { ...(s.weights || {}), [k]: v } })),
      resetWeights: () => setSetup((s) => ({ ...s, weights: { ...DEFAULT_WEIGHTS } })),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setup, plan, ctx, hall]);

  // when tables move or change size after a plan exists, re-place everyone
  const layoutKey = JSON.stringify([tables.map((t) => [t.id, t.x, t.z, t.capacity]), hall.width, hall.depth]);
  useEffect(() => {
    if (!plan || busyRef.current) return;
    const ids = new Set(tables.map((t) => t.id));
    const nextPlan = Object.fromEntries(Object.entries(plan).filter(([, t]) => ids.has(t)));
    const nextSeats = assignSeats(nextPlan, ctx.guests, tables, seats, ctx.together, hall);
    setPlan(nextPlan);
    setSeats(nextSeats);
    setAnims(restAnims(ctx.guests, nextSeats, tables, hall));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layoutKey]);

  // keep the waiting crowd in step with the hall when no plan exists
  useEffect(() => {
    if (!plan) setAnims(crowdAnims(ctx.guests, hall));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctx.guests.map((g) => g.id).join(","), hall.width, hall.depth]);

  // ---------- keyboard ----------
  const act = useRef({});
  act.current = { runSolver, applyRsvp, clearPlan, cycle: () => setMode((m) => (m === "fps" ? "top" : "fps")) };
  useEffect(() => {
    const onKey = (e) => {
      if (!entered || viewer || e.ctrlKey || e.metaKey || e.altKey) return;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(e.target?.tagName)) return;
      const k = e.key.toLowerCase();
      if (k === "t") act.current.cycle();
      else if (k === "r") act.current.runSolver();
      else if (k === "l") act.current.applyRsvp();
      else if (k === "q") act.current.clearPlan();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [entered, viewer]);

  useEffect(() => {
    const onChange = () => setLocked(!!document.pointerLockElement);
    const onError = () => {
      setMode("top");
      say("Mouse look is blocked in this browser, so the hall opened in top view.", "warn");
    };
    document.addEventListener("pointerlockchange", onChange);
    document.addEventListener("pointerlockerror", onError);
    return () => {
      document.removeEventListener("pointerlockchange", onChange);
      document.removeEventListener("pointerlockerror", onError);
    };
  }, [say]);
  useEffect(() => {
    if (mode !== "fps") setLocked(false);
  }, [mode]);

  // ---------- load a saved plan (share link, or the last visit) ----------
  useEffect(() => {
    let alive = true;
    const param = cloudEnabled ? cloudParam() : null;
    (async () => {
      const saved = await loadSavedPlan(param ? param.plan : undefined);
      if (!alive) return;
      if (!saved) {
        if (param) {
          setViewer(false);
          say("That shared plan could not be loaded, so the planner opened instead.", "warn");
        }
        return;
      }
      const sSetup = param ? applyAutoWarmth(saved.setup) : setup;
      if (param) setSetupRaw(sSetup);
      const c = buildCtx(sSetup);
      const ids = new Set(c.guests.map((g) => g.id));
      const tIds = new Set(sSetup.tables.map((t) => t.id));
      const p = Object.fromEntries(Object.entries(saved.plan).filter(([id, t]) => ids.has(id) && tIds.has(t)));
      const sSeats = assignSeats(p, c.guests, sSetup.tables, {}, c.together, sSetup.hall);
      setPlan(p);
      setSeats(sSeats);
      setAnims(restAnims(c.guests, sSeats, sSetup.tables, sSetup.hall));
      setScore(saved.score);
      setSource("cloud");
      setPlanId(saved.planId);
      if (param) {
        setEntered(true);
        setMode("chart");
        if (param.guest) setSelectedId(param.guest);
      } else say(`Loaded your saved plan ${saved.planId} from DynamoDB.`, "good");
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const enter = () => {
    setEntered(true);
    setMode("fps");
    controlsRef.current?.lock?.();
  };
  const enterChart = () => {
    setEntered(true);
    setMode("chart");
  };

  const selected = ctx.guests.find((g) => g.id === selectedId) || setup.guests.find((g) => g.id === selectedId) || null;
  const selectedText = selected ? (plan ? explain(selected.id, plan, ctx) : `${selected.name.split(" ")[0]} is waiting at the entrance.`) : "";
  const selectedTable = selected && plan?.[selected.id] ? tables.find((t) => t.id === plan[selected.id])?.name : "";

  const s = { setup, plan, stats, score, source, planId, moved, busy, pending, diffs, diagnostics, issues, waitlistNames, canUndo: history.length > 0, mode, layoutEdit };
  const a = {
    run: runSolver,
    applyRsvp,
    undo,
    clear: clearPlan,
    setMode,
    select: (id) => {
      setSelectedId(id);
      if (mode === "fps" && !small()) setMode("top");
    },
  };

  return (
    <div className="app">
      <Hall
        hall={hall}
        tables={tables}
        guests={ctx.guests}
        anims={anims}
        seats={seats}
        feuds={ctx.feuds}
        plan={plan}
        selectedId={selectedId}
        highlight={highlight}
        mode={mode}
        active={entered && !viewer}
        controlsRef={controlsRef}
        onSelect={setSelectedId}
      />

      {mode === "chart" && (
        <div className={`chart-layer ${viewer ? "viewer" : ""}`}>
          <Plan2D
            hall={hall}
            tables={tables}
            guests={ctx.guests}
            plan={plan || {}}
            seats={seats}
            selectedId={selectedId}
            highlight={highlight}
            onSelect={setSelectedId}
            editable={layoutEdit}
            onMoveTable={ed.moveTable}
          />
        </div>
      )}

      {!entered && !viewer && <TitleScreen onEnter={enter} onChart={enterChart} />}

      {entered && viewer && (
        <aside className="side viewer-panel" aria-label="Find your table">
          <h2>Find your table</h2>
          <FindGuest setup={setup} plan={plan || {}} onSelect={setSelectedId} />
          <p className="muted small">Tap a guest on the chart for details. Tables show how many seats are taken.</p>
        </aside>
      )}

      {entered && !viewer && (
        <>
          <HelpBar mode={mode} />
          <SidePanel s={s} a={a} ed={ed} />
          {mode === "fps" && locked && <div className="crosshair" aria-hidden="true" />}
          {mode === "fps" && !locked && <div className="resume">Click the hall to look around. Your cursor is free for the panel.</div>}
        </>
      )}
      {entered && <GuestCard guest={selected} text={selectedText} tableName={selectedTable} onClose={() => setSelectedId(null)} />}
      <Toast toast={toast} />
    </div>
  );
}

function cloudParam() {
  if (typeof window === "undefined") return null;
  const q = new URLSearchParams(window.location.search);
  return q.get("plan") ? { plan: q.get("plan"), guest: q.get("guest") } : null;
}
