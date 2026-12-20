# Shaadi Seating Solver

Paste your guest list, set up your hall, and a solver seats everyone. Walk the hall in 3D or open a phone-friendly 2D chart, then print table cards for the day. When a late RSVP or a cancellation arrives, only a few people move, and the app tells you who and why.

**Who it is for:** wedding planners and families who seat hundreds of guests by hand and redo the chart with every late RSVP.

## What you can do

- **Import** a guest list from CSV or by pasting cells from Excel / Google Sheets (name, family, side, elderly, wheelchair, child, rsvp, plus ones, diet, table, avoid, with). Download a template from the Guests tab.
- **Edit** guests, tables, heaters and the hall size in the app. Drag tables on the 2D chart. Warmth can be worked out from heater and door positions.
- **RSVP as a workflow:** each guest is yes, pending, maybe or no. Change an RSVP and press **Apply**. New families are seated, declines free seats, and a full hall puts people on a waitlist. **Undo** brings the last plan back.
- **Lock** a guest to a table after cards are printed.
- **Tune the rules:** sliders for how much each comfort rule matters, plus hard and soft guest pairs.
- **Print and share:** printable chart with a card per table and an A to Z index (Save as PDF from the print dialog), CSV and JSON export, a share link that opens a mobile chart, and a QR code per guest.
- **Find a guest:** "where is Nani Verma?" in the Plan and Share tabs.

## Hard rules and comfort rules

| Hard (a plan that breaks one is invalid) | Soft (scored, weights are tunable) |
|---|---|
| Table capacity | Families together |
| Feuding pairs at different tables | Warm tables for elderly guests |
| "Must sit together" pairs (couples, carers) | Bride and groom sides together |
| Wheelchair users: a spare seat and an accessible table | Veg guests at veg tables |
| Locked guests stay at their table | Children with a family adult |
| | Keep-near and keep-apart (soft) pairs |

Hard violations always outrank comfort: the solver never gives up a feud or a wheelchair seat to gain family points. In 3D and 2D, wheelchair users sit on the aisle side with no chair in that slot, and a carer is placed right beside them.

Before solving, the app reports problems it can see coming: more guests than seats, a family bigger than any table, a feud inside a family, too few warm seats for elderly guests, and so on.

## How the solver works

`src/solver/solver.js` is plain JavaScript with no graphics code.

1. **Units:** families and must-sit-together links are packed as one unit onto tables with enough free seats (elderly units take the warmest table that fits).
2. **Simulated annealing:** thousands of swaps, single moves and whole-unit moves. It accepts some worse moves early so it can escape local maxima, and becomes strict as it cools. Each move is scored incrementally (only the touched tables and pairs), so 400 guests solve in under a second.
3. **Restarts:** 3 to 5 runs from different starts; the best valid plan wins.
4. **RSVP changes (`updatePlan`):** declined guests free their seats and nobody else moves. New units go to the table with the best score, moving out at most 3 existing guests (never elderly, wheelchair users, locked or linked guests). Each move is explained: "Gurpreet moved because the Tripathi family needed 4 seats together and he was the cheapest non-elderly, non-wheelchair guest to move." If nothing fits, the family is split or waitlisted.
5. **`explain(guestId)`** writes the "why am I here" sentence.

## Architecture

```
Browser (React + react-three-fiber)  --fetch-->  API Gateway (HTTP API)
   hosted on AWS Amplify                              |
                                                      v
                                              Lambda (same solver)  <-->  DynamoDB (SeatingPlans)
```

| Piece | What it does |
|---|---|
| **Amplify** | Builds and hosts the React app from GitHub on every push (`amplify.yml`). |
| **API Gateway** | HTTP API: `POST /solve`, `POST /rsvp`, `GET /plan/{id}`, CORS on. |
| **Lambda** | Imports the browser's solver files directly and is bundled by `npm run package-lambda`. Nothing is copied. |
| **DynamoDB** | Table `SeatingPlans`, partition key `planId`. One item holds the setup and the plan. |

If `VITE_API_URL` is not set or a call fails, the same solver runs in the browser, so the demo never breaks. Share links and QR codes need the API.

## Run it locally

```bash
npm install
npm run dev
npm run test:all   # solver, CSV, Lambda handler, app flows, 3D scene
```

Keys: **WASD** walk, **mouse** look, **Esc** frees the cursor, **T** 3D top view, **R** run solver, **L** next RSVP, **Q** clear plan. On a phone the app opens the 2D chart.

## Deploy

See `lambda/DEPLOY_AWS.md`. Short version: `npm run package-lambda`, upload `lambda/dist/lambda.zip`, create the API, set `VITE_API_URL` in Amplify.

## Project layout

```
src/solver/   solver, shared setup helpers, tests (no graphics)
src/hall/     3D scene: room, heaters, tables, guests, feud lines, camera rig
src/ui/       2D chart, side panel tabs (plan, guests, tables, rules, share)
src/data/     sample wedding
src/csv.js    guest list import      src/export.js  print, CSV, JSON
src/api.js    cloud calls with local fallback
lambda/       handler + local test    scripts/  Lambda packaging
tests/        app-flow and 3D scene tests
```

## Known limits

- Guest names are personal data. Share links work for anyone who has the link, and there is no login. Add authentication (for example Amazon Cognito) before using real guest lists.
- CORS is `*` by default. Set the Lambda environment variable `ALLOWED_ORIGIN` to your Amplify URL.
- Import accepts CSV or pasted Excel cells, not `.xlsx` files directly.
- The solver is a heuristic (annealing), not an exact optimiser. It reports problems it can detect but does not prove a plan optimal.
- Seating is per table. Exact chair positions only follow the wheelchair and carer rules.
- Walking guests avoid tables but not each other, and routes are simple aisle paths.
- Plain JavaScript with JSDoc-style data shapes, not TypeScript.

## AI tools used

Claude (Anthropic) was used to plan the project, write and review code and tests, and draft this README.

## Demo video outline (under 3 minutes)

- 0:00-0:20 The problem: seating hundreds of guests by hand breaks with every late RSVP.
- 0:20-0:50 Paste a guest list (Guests tab), show the hard rules and warnings.
- 0:50-1:30 Walk the hall, press Run solver, watch guests sit; show feud lines, warm tables, heaters.
- 1:30-2:10 Late RSVP (press L twice): the families walk in, a few guests shift in yellow, the panel says who and why. Then Undo.
- 2:10-2:30 Print the chart, then show the share link on a phone.
- 2:30-3:00 AWS on screen: Amplify URL, Lambda function, DynamoDB item with the saved plan.
