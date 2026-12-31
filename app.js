// AI Game Sniffer — multi-page static site.
// One script serves every page: shared theme handling plus page-aware renderers
// guarded by element presence. Renders from data/*.json using plain DOM
// construction; data strings go through textContent only, never innerHTML.

const THEME_KEY = "sniffer-theme";
const VIEW_KEY = "sniffer-view";

const data = { entries: [], operators: [], telltales: [], batches: [], baseline: null, cumulative: null };
const state = { status: "all", query: "", genre: null, view: "detailed" };

const SCOPES = [
  {
    id: "universal",
    title: "Universal signs",
    note: "Apply to any PnP genre. Groups: A infrastructure · B business model · C language and format · D identity.",
  },
  {
    id: "puzzle-deduction-mystery",
    title: "Puzzle, deduction & mystery",
    note: "Signs that concentrate in printable PDF puzzle products — where most catalog entries live.",
  },
];

const $ = (selector, root = document) => root.querySelector(selector);

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text != null) element.textContent = text;
  return element;
}

function readStored(key) {
  try {
    return localStorage.getItem(key);
  } catch (error) {
    return null;
  }
}

function writeStored(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch (error) {
    // Storage blocked; the choice still applies for this page load.
  }
}

function applyTheme(theme) {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  const meta = $("#theme-color-meta");
  if (meta) meta.setAttribute("content", theme === "dark" ? "#090b10" : "#f4f7fb");
  const button = $("#theme-toggle-btn");
  if (button) {
    button.setAttribute(
      "aria-label",
      theme === "dark" ? "Switch to light appearance" : "Switch to dark appearance"
    );
  }
  writeStored(THEME_KEY, theme);
}

async function loadJson(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path} responded ${response.status}`);
  return response.json();
}

function entryById(id) {
  return data.entries.find((entry) => entry.id === id);
}

function operatorById(id) {
  return data.operators.find((op) => op.id === id);
}

/* ===== Tracker (tracker.html) ===== */

function buildEvidence(entry) {
  const evidence = node("ul", "evidence");
  for (const ev of entry.evidence) {
    const li = node("li");
    li.append(node("span", null, ev.q));
    li.append(node("span", "ev-group", ev.g));
    evidence.append(li);
  }
  return evidence;
}

function visibleEntries() {
  const query = state.query.trim().toLowerCase();
  return data.entries
    .filter((entry) => {
      if (state.status !== "all" && entry.status !== state.status) return false;
      if (state.genre && !entry.genres.includes(state.genre)) return false;
      if (query) {
        const haystack = [
          entry.title,
          entry.brand,
          entry.platform,
          entry.notes || "",
          ...entry.evidence.map((ev) => ev.q),
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => b.updated.localeCompare(a.updated) || a.title.localeCompare(b.title));
}

function renderDetailedEntry(entry) {
  const item = node("li", "entry");
  item.id = `e-${entry.id}`;

  const head = node("div", "entry-head");
  head.append(node("h3", "entry-title", entry.title));
  head.append(node("span", `status-pill pill-${entry.status}`, entry.status));
  item.append(head);

  const brandLine = node("p", "entry-brand");
  const brandLink = node("a", null, entry.brand);
  brandLink.href = `./operators.html#o-${entry.operator}`;
  brandLine.append(brandLink);
  item.append(brandLine);

  const facts = [entry.platform, entry.price].filter(Boolean).join(" · ");
  if (facts) item.append(node("p", "entry-facts", facts));

  if (entry.genres.length) {
    const tags = node("div", "entry-tags");
    for (const genre of entry.genres) tags.append(node("span", "tag-chip", genre));
    item.append(tags);
  }

  item.append(buildEvidence(entry));
  if (entry.notes) item.append(node("p", "entry-notes", entry.notes));
  item.append(node("p", "entry-updated", `updated ${entry.updated}`));
  return item;
}

function renderCompactEntry(entry) {
  const item = node("li", "entry entry-compact");
  item.id = `e-${entry.id}`;

  const row = node("button", "compact-row");
  row.type = "button";
  row.setAttribute("aria-expanded", "false");
  row.append(node("span", `status-pill pill-${entry.status}`, entry.status));
  row.append(node("span", "compact-title", entry.title));
  row.append(
    node(
      "span",
      "compact-meta",
      [entry.brand, entry.platform, ...entry.genres].filter(Boolean).join(" · ")
    )
  );
  const caret = node("span", "compact-caret", "▸");
  caret.setAttribute("aria-hidden", "true");
  row.append(caret);

  const details = node("div", "entry-details");
  details.hidden = true;
  details.append(buildEvidence(entry));
  if (entry.notes) details.append(node("p", "entry-notes", entry.notes));
  details.append(node("p", "entry-updated", `updated ${entry.updated}`));

  row.addEventListener("click", () => {
    const open = !details.hidden;
    details.hidden = open;
    row.setAttribute("aria-expanded", String(!open));
  });

  item.append(row, details);
  return item;
}

function renderEntries() {
  const list = $("#entry-list");
  list.textContent = "";
  const visible = visibleEntries();
  const render = state.view === "compact" ? renderCompactEntry : renderDetailedEntry;
  for (const entry of visible) list.append(render(entry));

  if (!visible.length) {
    list.append(node("li", "entry", "Nothing matches those filters."));
  }

  const distinctDates = new Set(data.entries.map((entry) => entry.updated)).size > 1;
  $("#filter-count").textContent =
    visible.length === data.entries.length
      ? `${visible.length} entries, ${distinctDates ? "newest first" : "A–Z"}`
      : `Showing ${visible.length} of ${data.entries.length} entries`;
}

function renderGenreChips() {
  const container = $("#genre-chips");
  container.textContent = "";
  const counts = new Map();
  for (const entry of data.entries) {
    for (const genre of entry.genres) counts.set(genre, (counts.get(genre) || 0) + 1);
  }
  const genres = [...counts.keys()].sort(
    (a, b) => counts.get(b) - counts.get(a) || a.localeCompare(b)
  );

  for (const genre of genres) {
    const chip = node("button", "chip", `${genre} (${counts.get(genre)})`);
    chip.type = "button";
    chip.dataset.genre = genre;
    chip.setAttribute("aria-pressed", String(state.genre === genre));
    chip.addEventListener("click", () => {
      state.genre = state.genre === genre ? null : genre;
      for (const other of container.querySelectorAll(".chip")) {
        other.setAttribute("aria-pressed", String(other.dataset.genre === state.genre));
      }
      renderEntries();
    });
    container.append(chip);
  }
}

function syncViewToggle() {
  const detailed = $("#view-detailed");
  const compact = $("#view-compact");
  if (!detailed || !compact) return;
  detailed.setAttribute("aria-pressed", String(state.view === "detailed"));
  compact.setAttribute("aria-pressed", String(state.view === "compact"));
}

function setView(view) {
  state.view = view;
  writeStored(VIEW_KEY, view);
  syncViewToggle();
  renderEntries();
}

function wireFilters() {
  $("#filter-status").addEventListener("change", (event) => {
    state.status = event.target.value;
    renderEntries();
  });
  $("#filter-search").addEventListener("input", (event) => {
    state.query = event.target.value;
    renderEntries();
  });
  const detailed = $("#view-detailed");
  const compact = $("#view-compact");
  if (detailed) detailed.addEventListener("click", () => setView("detailed"));
  if (compact) compact.addEventListener("click", () => setView("compact"));
}

/* ===== Operators (operators.html) ===== */

function renderOperators() {
  const list = $("#operator-list");
  list.textContent = "";
  const sorted = [...data.operators].sort((a, b) => a.brand.localeCompare(b.brand));

  for (const op of sorted) {
    const item = node("li", "operator");
    item.id = `o-${op.id}`;
    item.append(node("span", "operator-brand", op.brand));
    item.append(
      node(
        "span",
        "operator-count",
        `${op.entries.length} ${op.entries.length === 1 ? "entry" : "entries"}`
      )
    );

    if (op.patterns) item.append(node("p", "operator-patterns", op.patterns));

    const links = node("p", "operator-links");
    links.append(node("span", null, "Games: "));
    op.entries.forEach((entryId, index) => {
      const entry = entryById(entryId);
      if (!entry) return;
      if (index > 0) links.append(node("span", "sep", "·"));
      const link = node("a", null, entry.title);
      link.href = `./tracker.html#e-${entryId}`;
      links.append(link);
    });
    for (const relatedId of op.related || []) {
      const related = operatorById(relatedId);
      if (!related) continue;
      links.append(node("span", "sep", "·"));
      links.append(node("span", null, "same creator: "));
      const link = node("a", null, related.brand);
      link.href = `#o-${relatedId}`;
      links.append(link);
    }
    item.append(links);
    list.append(item);
  }

  const pill = $("#operator-count");
  if (pill) pill.textContent = `${data.operators.length} operators`;
}

/* ===== Telltale signs (telltale-signs.html) ===== */

function renderTelltales() {
  const container = $("#telltale-groups");
  container.textContent = "";

  for (const scope of SCOPES) {
    const signs = data.telltales.filter((t) => t.scope === scope.id);
    if (!signs.length) continue;

    const group = node("div", "telltale-scope");
    group.append(node("h3", null, scope.title));
    group.append(node("p", "scope-note", scope.note));

    for (const sign of signs) {
      const card = node("article", "telltale");
      const head = node("div", "telltale-head");
      head.append(node("span", "telltale-name", sign.name));
      head.append(node("span", "group-chip", `Group ${sign.group}`));
      card.append(head);
      card.append(node("p", "telltale-body", sign.body));

      const examples = (sign.examples || []).map(entryById).filter(Boolean);
      if (examples.length) {
        const line = node("p", "telltale-examples");
        line.append(node("span", null, "Seen in: "));
        examples.forEach((entry, index) => {
          if (index > 0) line.append(node("span", "sep", "·"));
          const link = node("a", null, entry.title);
          link.href = `./tracker.html#e-${entry.id}`;
          line.append(link);
        });
        card.append(line);
      }
      group.append(card);
    }
    container.append(group);
  }

  const pill = $("#telltale-count");
  if (pill) pill.textContent = `${data.telltales.length} signs`;
}

/* ===== Submissions (submissions.html) ===== */

function fmtPct(n) {
  return `${Math.round(n)}%`;
}

function renderSubmissions() {
  const batches = data.batches;
  const chart = $("#sub-chart");
  if (!chart || !batches.length) return;

  const totalReviewed = batches.reduce((s, b) => s + b.reviewed, 0);
  const totalAi = batches.reduce((s, b) => s + b.ai, 0);

  const pill = $("#submission-count");
  if (pill) pill.textContent = `${batches.length} batches`;

  const statPct = $("#sub-stat-pct");
  if (statPct && totalReviewed > 0) statPct.textContent = fmtPct((totalAi / totalReviewed) * 100);
  const statLabel = $("#sub-stat-label");
  if (statLabel && totalReviewed > 0)
    statLabel.textContent = `AI-generated share of all reviewed submissions (${totalReviewed} reviewed across ${batches.length} batches)`;

  const baselineNote = $("#sub-baseline-note");
  if (baselineNote && data.baseline)
    baselineNote.textContent = `For context, AI submissions were about ${data.baseline.ai_pct}% of all PnPFinder submissions as of ${data.baseline.date} — a running total across the catalog up to that point, not one batch.`;

  // One stacked column per batch; the AI share rises from the base.
  chart.textContent = "";
  for (const b of batches) {
    const col = node("div", "sub-col");
    col.append(node("div", "sub-col-pct", fmtPct(b.ai_pct)));
    const bar = node("div", "sub-bar");
    const human = node("div", "sub-seg sub-seg-human");
    human.style.height = `${100 - b.ai_pct}%`;
    const ai = node("div", "sub-seg sub-seg-ai");
    ai.style.height = `${b.ai_pct}%`;
    bar.append(human, ai);
    col.append(bar);
    col.append(node("div", "sub-col-date", b.label));
    chart.append(col);
  }
  chart.setAttribute("role", "img");
  chart.setAttribute(
    "aria-label",
    "AI-generated share of reviewed submissions by batch: " +
      batches.map((b) => `${b.label} ${fmtPct(b.ai_pct)}`).join(", ")
  );

  const wrap = $("#sub-table-wrap");
  if (!wrap) return;
  wrap.textContent = "";
  const table = node("table", "sub-table");
  const thead = node("thead");
  const headRow = node("tr");
  const heads = [
    ["Batch", null],
    ["Reviewed", "num"],
    ["Human", "num"],
["AI", "num"],
    ["AI share", "num"],
    ["Tier split", null],
  ];
  for (const [text, cls] of heads) {
    const th = node("th", cls, text);
    th.setAttribute("scope", "col");
    headRow.append(th);
  }
  thead.append(headRow);
  table.append(thead);
  const tbody = node("tbody");
  for (const b of batches) {
    const tr = node("tr");
    tr.append(node("td", null, `${b.label} · catalog ${b.catalog}`));
    tr.append(node("td", "num", String(b.reviewed)));
    tr.append(node("td", "num", String(b.human)));
    tr.append(node("td", "num", String(b.ai)));
    tr.append(node("td", "num", fmtPct(b.ai_pct)));
    tr.append(node("td", null, b.tier1 != null ? `${b.tier1} Tier 1 · ${b.tier2} Tier 2` : "—"));
    tbody.append(tr);
  }
  table.append(tbody);
  wrap.append(table);
}

/* ===== Submissions: cumulative growth (submissions.html) ===== */

const SVGNS = "http://www.w3.org/2000/svg";

function svgEl(tag, attrs) {
  const el = document.createElementNS(SVGNS, tag);
  if (attrs) for (const k in attrs) el.setAttribute(k, attrs[k]);
  return el;
}

function renderCumulative() {
  const cum = data.cumulative;
  const chartHost = $("#cum-chart");
  if (!cum || !cum.milestones || !cum.milestones.length || !chartHost) return;
  const ms = cum.milestones;
  const first = ms[0];
  const last = ms[ms.length - 1];

  const pill = $("#cum-pill");
  if (pill) pill.textContent = "Aug\u2013Dec 2026";

  const stat = $("#cum-stat");
  if (stat) stat.textContent = String(last.cumulative);
  const statLabel = $("#cum-stat-label");
  if (statLabel) statLabel.textContent = `AI-generated games found and removed from PnPFinder since ${first.label}`;

  const ratesHost = $("#cum-rates");
  if (ratesHost) {
    ratesHost.textContent = "";
    for (let i = 1; i < ms.length; i++) {
      const a = ms[i - 1];
      const b = ms[i];
      const days = (new Date(b.date) - new Date(a.date)) / 86400000;
      const perDay = days > 0 ? (b.cumulative - a.cumulative) / days : 0;
      const row = node("div", "cum-rate");
      row.append(node("span", "cum-rate-window", `${a.label} \u2192 ${b.label}`));
      row.append(node("span", "cum-rate-value", `${perDay.toFixed(1)} / day`));
      row.append(node("span", "cum-rate-count", `+${b.cumulative - a.cumulative}`));
      ratesHost.append(row);
    }
  }

  const msHost = $("#cum-milestones");
  if (msHost) {
    msHost.textContent = "";
    for (const m of ms) {
      const li = node("li", "cum-milestone");
      li.append(node("span", "cum-ms-label", m.label));
      li.append(node("span", "cum-ms-count", String(m.cumulative)));
      msHost.append(li);
    }
  }

  // Time-proportional area/line: the slope IS the daily rate, so the
  // slow-then-explosive curve shows the rate rising without extra annotation.
  const W = 640, H = 240, padL = 44, padR = 16, padT = 16, padB = 36;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const baseY = padT + plotH;
  const t0 = new Date(first.date).getTime();
  const tN = new Date(last.date).getTime();
  const spanDays = Math.max(1, (tN - t0) / 86400000);
  const dayOf = (d) => (new Date(d).getTime() - t0) / 86400000;
  const xOf = (d) => padL + (dayOf(d) / spanDays) * plotW;
  const yMax = Math.max(10, Math.ceil((last.cumulative * 1.1) / 20) * 20);
  const yOf = (v) => baseY - (v / yMax) * plotH;

  const svg = svgEl("svg", {
    viewBox: `0 0 ${W} ${H}`,
    class: "cum-svg",
    role: "img",
    "aria-label": `Cumulative AI-generated games identified and removed, from ${first.label} (${first.cumulative}) to ${last.label} (${last.cumulative})`,
  });

  const steps = 3;
  for (let i = 0; i <= steps; i++) {
    const v = (yMax / steps) * i;
    const y = yOf(v);
    svg.append(svgEl("line", { x1: padL, y1: y, x2: W - padR, y2: y, class: "cum-grid" }));
    const lbl = svgEl("text", { x: padL - 8, y: y + 4, class: "cum-axis-label", "text-anchor": "end" });
    lbl.textContent = String(Math.round(v));
    svg.append(lbl);
  }

  const monthStarts = [
    ["2026-08-01", "Aug"], ["2026-09-01", "Sep"], ["2026-10-01", "Oct"],
    ["2026-11-01", "Nov"], ["2026-12-01", "Dec"],
  ];
  for (const [d, name] of monthStarts) {
    const x = xOf(d);
    if (x < padL - 1 || x > W - padR + 1) continue;
    const lbl = svgEl("text", { x: x, y: H - padB + 20, class: "cum-axis-label", "text-anchor": "middle" });
    lbl.textContent = name;
    svg.append(lbl);
  }

  const pts = ms.map((m) => [xOf(m.date), yOf(m.cumulative)]);
  const lineD = pts.map((pt, i) => `${i === 0 ? "M" : "L"}${pt[0].toFixed(1)},${pt[1].toFixed(1)}`).join(" ");
  const areaD = `${lineD} L${pts[pts.length - 1][0].toFixed(1)},${baseY} L${pts[0][0].toFixed(1)},${baseY} Z`;
  svg.append(svgEl("path", { d: areaD, class: "cum-area" }));
  svg.append(svgEl("path", { d: lineD, class: "cum-line" }));
  for (const m of ms) {
    svg.append(svgEl("circle", { cx: xOf(m.date).toFixed(1), cy: yOf(m.cumulative).toFixed(1), r: 4, class: "cum-dot" }));
  }

  chartHost.textContent = "";
  chartHost.append(svg);
}

/* ===== Home (index.html) ===== */

function renderHomeTiles() {
  const pctEl = $("#home-ai-pct");
  if (!pctEl) return;

  const reviewed = data.batches.reduce((sum, batch) => sum + batch.human + batch.ai, 0);
  const ai = data.batches.reduce((sum, batch) => sum + batch.ai, 0);
  if (reviewed > 0) {
    pctEl.textContent = `${Math.round((100 * ai) / reviewed)}%`;
  }
  const contextEl = $("#home-ai-context");
  if (contextEl && reviewed > 0) {
    const baseline = data.baseline ? ` \u00b7 baseline ${data.baseline.ai_pct}%` : "";
    contextEl.textContent = `${reviewed} reviewed across ${data.batches.length} batches${baseline}`;
  }

  const entriesEl = $("#home-entries-count");
  if (entriesEl) entriesEl.textContent = String(data.entries.length);
  const entriesCallout = $("#home-entries-callout");
  if (entriesCallout) {
    const disclosed = data.entries.filter((entry) => entry.basis === "disclosed").length;
    entriesCallout.textContent = `${disclosed} disclosed \u00b7 ${data.entries.length - disclosed} caught without disclosure`;
  }

  const operatorsEl = $("#home-operators-count");
  if (operatorsEl) operatorsEl.textContent = String(data.operators.length);
  const telltalesEl = $("#home-telltales-count");
  if (telltalesEl) telltalesEl.textContent = String(data.telltales.length);
}

/* ===== Shared ===== */

function wireTheme() {
  const button = $("#theme-toggle-btn");
  if (button) {
    button.addEventListener("click", () => {
      applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
    });
  }
  // Sync meta, aria-label, and storage with whatever the bootstrap chose.
  applyTheme(document.documentElement.dataset.theme || "light");
}

async function init() {
  wireTheme();
  state.view = readStored(VIEW_KEY) === "compact" ? "compact" : "detailed";
  try {
    const [entriesDoc, operatorsDoc, telltalesDoc, submissionsDoc] = await Promise.all([
      loadJson("./data/entries.json"),
      loadJson("./data/operators.json"),
      loadJson("./data/telltales.json"),
      loadJson("./data/submissions.json"),
    ]);
    data.entries = entriesDoc.entries;
    data.operators = operatorsDoc.operators;
    data.telltales = telltalesDoc.telltales;
    data.batches = submissionsDoc.batches || [];
    data.baseline = submissionsDoc.baseline || null;
    data.cumulative = submissionsDoc.cumulative || null;

    renderHomeTiles();

    if ($("#entry-list")) {
      const pill = $("#entry-count");
      if (pill) pill.textContent = `${data.entries.length} entries`;
      renderGenreChips();
      renderEntries();
      wireFilters();
      syncViewToggle();
    }
    if ($("#operator-list")) renderOperators();
    if ($("#telltale-groups")) renderTelltales();
    if ($("#sub-chart")) renderSubmissions();
    if ($("#cum-chart")) renderCumulative();
  } catch (error) {
    console.error("AI Game Sniffer: data failed to load", error);
    const pill = $("#entry-count");
    if (pill) pill.textContent = "Data failed to load";
    const count = $("#filter-count");
    if (count) count.textContent = "The JSON files could not be read. Check the console.";
  }
}

init();