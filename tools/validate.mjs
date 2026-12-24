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
if (!entriesDoc || !operatorsDoc || !telltalesDoc) {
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
for (const rel of ["data/entries.json", "data/operators.json", "data/telltales.json"]) {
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

if (errors.length) {
  console.error(`FAIL — ${errors.length} problem(s):`);
  for (const e of errors) console.error("  - " + e);
  process.exit(1);
}

const suspected = entries.filter((e) => e.status === "suspected").length;
const cleared = entries.filter((e) => e.status === "cleared").length;
console.log(
  `OK — ${entries.length} entries (${entries.length - suspected - cleared} confirmed, ${suspected} suspected, ${cleared} cleared), ` +
    `${operators.length} operators, ${telltales.length} telltale signs. Referential integrity clean, no PII found.`
);