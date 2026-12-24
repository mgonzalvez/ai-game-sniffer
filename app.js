// AI Game Sniffer — multi-page static site.
// One script serves every page: shared theme handling plus page-aware renderers
// guarded by element presence. Renders from data/*.json using plain DOM
// construction; data strings go through textContent only, never innerHTML.

const THEME_KEY = "sniffer-theme";
const VIEW_KEY = "sniffer-view";

const data = { entries: [], operators: [], telltales: [] };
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

/* ===== Home (index.html) ===== */

function renderHomeCounts() {
  const entriesPill = $("#count-entries");
  if (!entriesPill) return;
  entriesPill.textContent = `${data.entries.length} entries`;
  const operatorsPill = $("#count-operators");
  if (operatorsPill) operatorsPill.textContent = `${data.operators.length} operators`;
  const telltalesPill = $("#count-telltales");
  if (telltalesPill) telltalesPill.textContent = `${data.telltales.length} signs`;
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
    const [entriesDoc, operatorsDoc, telltalesDoc] = await Promise.all([
      loadJson("./data/entries.json"),
      loadJson("./data/operators.json"),
      loadJson("./data/telltales.json"),
    ]);
    data.entries = entriesDoc.entries;
    data.operators = operatorsDoc.operators;
    data.telltales = telltalesDoc.telltales;

    renderHomeCounts();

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
  } catch (error) {
    console.error("AI Game Sniffer: data failed to load", error);
    const pill = $("#entry-count");
    if (pill) pill.textContent = "Data failed to load";
    const count = $("#filter-count");
    if (count) count.textContent = "The JSON files could not be read — check the console.";
  }
}

init();