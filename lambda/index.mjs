// AWS Lambda handler for the Shaadi Seating Solver (HTTP API, payload format 2.0).
//
//   POST /solve        body: { setup }                  -> solves and saves a plan
//   POST /rsvp         body: { planId, setup?, plan? }  -> applies RSVP changes, saves
//   GET  /plan/{id}                                      -> loads a saved plan
//
// It imports the very same solver the browser uses, so nothing is copied or can drift.
// `npm run package-lambda` bundles this file and its imports into lambda/dist/lambda.zip.
// The AWS SDK v3 is already included in the Node 20+ Lambda runtime.

import { randomUUID } from "node:crypto";
import { solve, updatePlan, summarize } from "../src/solver/solver.js";
import { buildCtx } from "../src/solver/setup.js";
import { sampleSetup } from "../src/data/sample.js";

const TABLE_NAME = process.env.TABLE_NAME || "SeatingPlans";
const ORIGIN = process.env.ALLOWED_ORIGIN || "*"; // set to your Amplify URL for anything beyond a demo
const MAX_GUESTS = 1000;
const MAX_TABLES = 200;

const HEADERS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": ORIGIN,
  "Access-Control-Allow-Headers": "content-type",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
};

const reply = (statusCode, body) => ({ statusCode, headers: HEADERS, body: JSON.stringify(body) });

function checkSetup(setup) {
  if (!setup || !Array.isArray(setup.guests) || !Array.isArray(setup.tables) || !setup.hall) return "setup needs guests, tables and hall";
  if (setup.guests.length > MAX_GUESTS) return `at most ${MAX_GUESTS} guests`;
  if (setup.tables.length > MAX_TABLES) return `at most ${MAX_TABLES} tables`;
  return null;
}

// DynamoDB store, loaded lazily so tests can inject an in-memory store instead.
async function dynamoStore() {
  const { DynamoDBClient } = await import("@aws-sdk/client-dynamodb");
  const { DynamoDBDocumentClient, PutCommand, GetCommand } = await import("@aws-sdk/lib-dynamodb");
  const doc = DynamoDBDocumentClient.from(new DynamoDBClient({}), { marshallOptions: { removeUndefinedValues: true } });
  return {
    async get(planId) {
      const out = await doc.send(new GetCommand({ TableName: TABLE_NAME, Key: { planId } }));
      return out.Item || null;
    },
    async put(item) {
      await doc.send(new PutCommand({ TableName: TABLE_NAME, Item: item }));
    },
  };
}

let cachedStore;

export function createHandler(injectedStore) {
  return async (event) => {
    const method = event.requestContext?.http?.method || event.httpMethod || "GET";
    const path = event.rawPath || event.path || "/";
    if (method === "OPTIONS") return reply(204, {});

    try {
      const store = injectedStore || (cachedStore ||= await dynamoStore());
      let body = {};
      try {
        body = event.body ? JSON.parse(event.body) : {};
      } catch {
        return reply(400, { error: "body is not valid JSON" });
      }

      // POST /solve
      if (method === "POST" && path.endsWith("/solve")) {
        const setup = body.setup || sampleSetup;
        const bad = checkSetup(setup);
        if (bad) return reply(400, { error: bad });
        const ctx = buildCtx(setup);
        const { plan, score } = solve(ctx);
        const planId = randomUUID().slice(0, 8);
        await store.put({ planId, setup, assignments: plan, score, summary: summarize(plan, ctx), updatedAt: new Date().toISOString() });
        return reply(200, { planId, plan, score });
      }

      // POST /rsvp
      if (method === "POST" && path.endsWith("/rsvp")) {
        if (!body.planId) return reply(400, { error: "planId is required" });
        const saved = await store.get(body.planId);
        if (!saved) return reply(404, { error: "plan not found" });
        const setup = body.setup || saved.setup;
        const bad = checkSetup(setup);
        if (bad) return reply(400, { error: bad });
        const ctx = buildCtx(setup);
        const r = updatePlan(body.plan || saved.assignments, ctx);
        await store.put({
          ...saved,
          setup,
          assignments: r.newPlan,
          summary: summarize(r.newPlan, ctx),
          lastRsvp: { movedGuests: r.movedGuests, reasons: r.reasons },
          updatedAt: new Date().toISOString(),
        });
        return reply(200, { planId: body.planId, ...r });
      }

      // GET /plan/{id}
      if (method === "GET" && path.includes("/plan/")) {
        const planId = event.pathParameters?.id || path.split("/").pop();
        const saved = await store.get(planId);
        if (!saved) return reply(404, { error: "plan not found" });
        return reply(200, {
          planId: saved.planId,
          setup: saved.setup,
          plan: saved.assignments,
          score: saved.score,
          summary: saved.summary,
          lastRsvp: saved.lastRsvp || null,
          updatedAt: saved.updatedAt,
        });
      }

      return reply(404, { error: `no route for ${method} ${path}` });
    } catch (err) {
      console.error(err);
      return reply(500, { error: String(err?.message || err) });
    }
  };
}

export const handler = createHandler();
