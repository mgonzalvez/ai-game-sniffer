// Data validator for AI Game Sniffer. Run: node tools/validate.mjs
// Checks schema, enums, unique ids, referential integrity, and a PII guard
// (no email addresses anywhere in data/ — mailboxes are described, never addressed).
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];
const fail = (msg) => errors.push(msg);

function loadJson(rel) {
  try {
    return JSON.parse(readFileSync(join(root, rel), "utf8"));
  } catch (err) {
    fail(`${rel}: ${err.message}`);
    return null;
  }
}

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const ENTRIES_SCHEMA = 1;

const entriesDoc = loadJson("data/entries.json");
const operatorsDoc = loadJson("data/operators.json");
const telltalesDoc = loadJson("data/telltales.json");
const submissionsDoc = loadJson("data/submissions.json");
if (!entriesDoc || !operatorsDoc || !telltalesDoc || !submissionsDoc) {
  console.error("FAIL\n" + errors.join("\n"));
  process.exit(1);
}

const { entries } = entriesDoc;
const { operators } = operatorsDoc;
const { telltales } = telltalesDoc;
if (!Array.isArray(entries) || !Array.isArray(operators) || !Array.isArray(telltales)) {
  fail("top-level arrays missing");
  console.error("FAIL\n" + errors.join("\n"));
  process.exit(1);
}

// PII guard on raw file text (catches what schema checks would miss).
for (const rel of ["data/entries.json", "data/operators.json", "data/telltales.json", "data/submissions.json"]) {
  const raw = readFileSync(join(root, rel), "utf8");
  const m = raw.match(EMAIL);
  if (m) fail(`${rel}: email-like string found: ${m[0]} (PII rule — describe mailboxes, never address them)`);
}

// Entries.
const STATUSES = new Set(["confirmed", "suspected", "cleared"]);
const BASES = new Set(["disclosed", "removed"]);
const GROUPS = new Set(["T1", "A", "B", "C", "D", "note", "obs"]);
const entryIds = new Set();
for (const e of entries) {
  const where = `entry ${e.id || "(no id)"}`;
  for (const f of ["id", "title", "brand", "operator", "status", "basis", "updated"]) {
    if (!e[f]) fail(`${where}: missing field ${f}`);
  }
  if (entryIds.has(e.id)) fail(`${where}: duplicate id`);
  entryIds.add(e.id);
  if (e.status && !STATUSES.has(e.status)) fail(`${where}: bad status "${e.status}"`);
  if (e.basis && !BASES.has(e.basis)) fail(`${where}: bad basis "${e.basis}"`);
  if (!Array.isArray(e.genres)) fail(`${where}: genres must be an array`);
  if (!Array.isArray(e.evidence) || e.evidence.length === 0) fail(`${where}: needs at least one evidence item`);
  for (const ev of e.evidence || []) {
    if (!ev.q) fail(`${where}: evidence item missing quote`);
    if (!GROUPS.has(ev.g)) fail(`${where}: bad evidence group "${ev.g}"`);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.updated || "")) fail(`${where}: updated must be YYYY-MM-DD`);
}

// Operators.
const operatorIds = new Set();
for (const o of operators) {
  const where = `operator ${o.id || "(no id)"}`;
  for (const f of ["id", "brand", "entries"]) {
    if (!o[f]) fail(`${where}: missing field ${f}`);
  }
  if (operatorIds.has(o.id)) fail(`${where}: duplicate id`);
  operatorIds.add(o.id);
  if (!Array.isArray(o.entries) || o.entries.length === 0) fail(`${where}: entries must be a non-empty array`);
  for (const eid of o.entries || []) {
    if (!entryIds.has(eid)) fail(`${where}: references unknown entry "${eid}"`);
  }
  for (const rid of o.related || []) {
    if (!operatorIds.has(rid) && !operators.some((x) => x.id === rid)) fail(`${where}: related operator "${rid}" not defined`);
  }
}

// Every entry must belong to exactly one defined operator; every operator's entries must exist (checked above).
for (const e of entries) {
  if (!operatorIds.has(e.operator)) fail(`entry ${e.id}: unknown operator "${e.operator}"`);
  else {
    const o = operators.find((x) => x.id === e.operator);
    if (!o.entries.includes(e.id)) fail(`entry ${e.id}: operator ${e.operator} does not list it`);
  }
}

// Telltales.
const SCOPES = new Set(["universal", "puzzle-deduction-mystery"]);
const T_GROUPS = new Set(["A", "B", "C", "D"]);
const telltaleIds = new Set();
for (const t of telltales) {
  const where = `telltale ${t.id || "(no id)"}`;
  for (const f of ["id", "name", "scope", "group", "body", "added"]) {
    if (!t[f]) fail(`${where}: missing field ${f}`);
  }
  if (telltaleIds.has(t.id)) fail(`${where}: duplicate id`);
  telltaleIds.add(t.id);
  if (t.scope && !SCOPES.has(t.scope)) fail(`${where}: bad scope "${t.scope}"`);
  if (t.group && !T_GROUPS.has(t.group)) fail(`${where}: bad group "${t.group}"`);
  if (!Array.isArray(t.examples)) fail(`${where}: examples must be an array`);
  for (const eid of t.examples || []) {
    if (!entryIds.has(eid)) fail(`${where}: references unknown entry "${eid}"`);
  }
}

// Submissions (human vs AI review batches).
const { batches, baseline, cumulative } = submissionsDoc;
if (!Array.isArray(batches) || batches.length === 0) fail("submissions: batches must be a non-empty array");
const batchIds = new Set();
for (const b of batches || []) {
  const where = `batch ${b.id || "(no id)"}`;
  for (const f of ["id", "date", "label", "reviewed", "human", "ai", "ai_pct"]) {
    if (b[f] == null) fail(`${where}: missing field ${f}`);
  }
  if (batchIds.has(b.id)) fail(`${where}: duplicate id`);
  batchIds.add(b.id);
  if (b.reviewed != null && b.human != null && b.ai != null && b.reviewed !== b.human + b.ai)
    fail(`${where}: reviewed (${b.reviewed}) != human (${b.human}) + ai (${b.ai})`);
  if (b.ai_pct != null && (b.ai_pct < 0 || b.ai_pct > 100)) fail(`${where}: ai_pct out of range`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.date || "")) fail(`${where}: date must be YYYY-MM-DD`);
  if (b.reviewed && b.ai != null && b.ai_pct != null) {
    const expected = (b.ai / b.reviewed) * 100;
    if (Math.abs(expected - b.ai_pct) > 0.6) fail(`${where}: ai_pct ${b.ai_pct} != ai/reviewed ${expected.toFixed(1)}`);
  }
}
if (baseline != null && typeof baseline.ai_pct !== "number") fail("submissions baseline: ai_pct must be a number");

// Cumulative milestones: chronological, non-decreasing.
if (cumulative != null) {
  if (!Array.isArray(cumulative.milestones) || cumulative.milestones.length === 0)
    fail("submissions cumulative: milestones must be a non-empty array");
  let prevDate = "";
  let prevCount = -1;
  for (const m of cumulative.milestones || []) {
    const where = `cumulative milestone ${m.date || "(no date)"}`;
    for (const f of ["date", "label", "cumulative"]) {
      if (m[f] == null) fail(`${where}: missing field ${f}`);
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(m.date || "")) fail(`${where}: date must be YYYY-MM-DD`);
    if (typeof m.cumulative !== "number" || m.cumulative < 0) fail(`${where}: cumulative must be a non-negative number`);
    if (m.date && m.date < prevDate) fail(`${where}: milestones must be chronological`);
    if (typeof m.cumulative === "number" && m.cumulative < prevCount) fail(`${where}: cumulative must be non-decreasing`);
    if (m.date) prevDate = m.date;
    if (typeof m.cumulative === "number") prevCount = m.cumulative;
  }
}

if (errors.length) {
  console.error(`FAIL — ${errors.length} problem(s):`);
  for (const e of errors) console.error("  - " + e);
  process.exit(1);
}

const suspected = entries.filter((e) => e.status === "suspected").length;
const cleared = entries.filter((e) => e.status === "cleared").length;
console.log(
  `OK — ${entries.length} entries (${entries.length - suspected - cleared} confirmed, ${suspected} suspected, ${cleared} cleared), ` +
    `${operators.length} operators, ${telltales.length} telltale signs, ${batches.length} submission batches. Referential integrity clean, no PII found.`
);