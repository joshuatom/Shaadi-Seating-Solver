import { importText, parseDelimited, TEMPLATE_CSV } from "./csv.js";
import { sampleSetup } from "./data/sample.js";
let fails = 0;
const check = (n, ok) => { console.log(`${ok ? "PASS" : "FAIL"}  ${n}`); if (!ok) fails++; };

const r = importText(TEMPLATE_CSV, { tables: sampleSetup.tables });
check("template parses 6 rows + 1 plus-one + 2 for Tripathi", r.guests.length === 6 + 1 + 2);
check("plus one joins the same family", r.guests.find((g) => g.name === "Sunita Sharma +1").familyId === "sharma");
check("rsvp values map", r.guests.find((g) => g.name === "Priya Verma").rsvp === "maybe" && r.guests.find((g) => g.name === "Tripathi Uncle").rsvp === "pending");
check("table lock resolves by name", r.guests.find((g) => g.name === "Nani Verma").lock === "t1");
check("avoid and with columns become rules", r.feuds.length === 1 && r.together.length === 1);
check("wheelchair + elderly flags", r.guests.find((g) => g.name === "Nani Verma").wheelchair && r.guests[0].elderly);

const tsv = "Name\tFamily\tElderly\nAsha Rao\tRao\tyes\nVikram Rao\tRao\t";
const t = importText(tsv);
check("tab separated (pasted from Excel) works", t.guests.length === 2 && t.guests[0].elderly && t.guests[0].rsvp === "yes");
check("quoted commas", parseDelimited('name,family\n"Rao, Asha",Rao')[1][0] === "Rao, Asha");
check("unknown names produce warnings", importText("name,avoid\nA B,Zed").warnings.length === 1);
console.log(fails ? "failed" : "All CSV checks passed");
process.exit(fails ? 1 : 0);
