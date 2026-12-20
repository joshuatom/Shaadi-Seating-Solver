// Runs the Lambda handler locally with an in-memory store. No AWS needed.
// Run: npm run test:lambda
import { createHandler } from "./index.mjs";
import { sampleSetup } from "../src/data/sample.js";

const mem = new Map();
const handler = createHandler({
  get: async (id) => mem.get(id) || null,
  put: async (item) => void mem.set(item.planId, JSON.parse(JSON.stringify(item))),
});

const call = async (method, path, body) => {
  const res = await handler({ requestContext: { http: { method } }, rawPath: path, body: body ? JSON.stringify(body) : undefined });
  return { status: res.statusCode, data: JSON.parse(res.body || "{}") };
};

let fails = 0;
const check = (name, ok) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
  if (!ok) fails++;
};

const solved = await call("POST", "/solve", { setup: sampleSetup });
check("POST /solve returns 200 and a planId", solved.status === 200 && !!solved.data.planId);
check("plan seats all 40 confirmed guests", Object.keys(solved.data.plan).length === 40);
const id = solved.data.planId;

// confirm the Tripathi family, then send the new setup with the RSVP
const withTripathi = { ...sampleSetup, guests: sampleSetup.guests.map((g) => (g.familyId === "f10" ? { ...g, rsvp: "yes" } : g)) };
const rsvp = await call("POST", "/rsvp", { planId: id, setup: withTripathi });
check("POST /rsvp returns 200", rsvp.status === 200);
check("late RSVP moves 3 or fewer guests", rsvp.data.movedGuests.length <= 3);
check("44 guests seated after RSVP", Object.keys(rsvp.data.newPlan).length === 44);

const loaded = await call("GET", `/plan/${id}`);
check("GET /plan/{id} returns the saved setup and plan", loaded.status === 200 && Object.keys(loaded.data.plan).length === 44 && loaded.data.setup.guests.length === 46);

// cancellation through the same route
const cancelled = { ...withTripathi, guests: withTripathi.guests.map((g) => (g.id === "g1" ? { ...g, rsvp: "no" } : g)) };
const c = await call("POST", "/rsvp", { planId: id, setup: cancelled });
check("cancellation frees a seat and moves nobody", c.status === 200 && c.data.movedGuests.length === 0 && Object.keys(c.data.newPlan).length === 43);

check("missing plan gives 404", (await call("GET", "/plan/nope")).status === 404);
check("rsvp without planId gives 400", (await call("POST", "/rsvp", {})).status === 400);
check("bad setup gives 400", (await call("POST", "/solve", { setup: { guests: [] } })).status === 400);
check("OPTIONS gives 204", (await call("OPTIONS", "/solve")).status === 204);

console.log(fails ? `${fails} failed` : "All Lambda checks passed");
process.exit(fails ? 1 : 0);
