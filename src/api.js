// Talks to the AWS backend (API Gateway + Lambda + DynamoDB).
// If VITE_API_URL is not set, or a call fails, the same solver runs in the browser instead.
import { solve, updatePlan } from "./solver/solver.js";
import { buildCtx } from "./solver/setup.js";

const API_URL = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
const KEY = "shaadi.planId";
const SETUP_KEY = "shaadi.setup.v2";

export const cloudEnabled = !!API_URL;

async function call(path, options = {}, timeoutMs = 12000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: { "Content-Type": "application/json" },
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

const store = {
  get: (k) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k, v) => {
    try {
      v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v);
    } catch {
      /* storage can be blocked; ignore */
    }
  },
};

// The planner's guest list and hall survive a page reload.
export const loadSetup = () => {
  try {
    const raw = store.get(SETUP_KEY);
    const s = raw && JSON.parse(raw);
    return s && s.tables && s.guests && s.hall ? s : null;
  } catch {
    return null;
  }
};
export const saveSetup = (setup) => store.set(SETUP_KEY, JSON.stringify(setup));
export const forgetSavedPlan = () => store.set(KEY, null);

export async function solvePlan(setup) {
  if (cloudEnabled) {
    try {
      const r = await call("/solve", { method: "POST", body: JSON.stringify({ setup }) });
      store.set(KEY, r.planId);
      return { plan: r.plan, score: r.score, planId: r.planId, source: "cloud" };
    } catch (err) {
      console.warn("Cloud solve failed, using the local solver:", err);
    }
  }
  const { plan, score } = solve(buildCtx(setup));
  return { plan, score, planId: null, source: "local" };
}

export async function addRsvp({ planId, plan, setup }) {
  if (cloudEnabled && planId) {
    try {
      const r = await call("/rsvp", { method: "POST", body: JSON.stringify({ planId, setup, plan }) });
      return { ...r, source: "cloud" };
    } catch (err) {
      console.warn("Cloud RSVP failed, using the local solver:", err);
    }
  }
  return { ...updatePlan(plan, buildCtx(setup)), source: "local" };
}

// Load a plan from DynamoDB: by id (share link) or the one saved on the last visit.
export async function loadSavedPlan(id) {
  const planId = id || store.get(KEY);
  if (!cloudEnabled || !planId) return null;
  try {
    const r = await call(`/plan/${planId}`, { method: "GET" });
    return { ...r, source: "cloud" };
  } catch (err) {
    console.warn("Could not load the saved plan:", err);
    if (!id) store.set(KEY, null);
    return null;
  }
}
