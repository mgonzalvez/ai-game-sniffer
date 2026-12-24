// AI Game Sniffer — renders the tracker, operator index, and telltale signs
// from data/*.json. Plain DOM construction; data strings go through textContent
// only, never innerHTML.

const THEME_KEY = "sniffer-theme";

const data = { entries: [], operators: [], telltales: [] };
const state = { status: "all", query: "", genre: null };

const SCOPES = [
  {
    id: "universal",
    title: "Universal signs",
    note: "Apply to any PnP genre. Groups: A infrastructure · B business model · C language and format · D identity.",
  },
  {
    id: "puzzle-deduction-mystery",
    title: "Puzzle, deduction & mystery",
    note: "The signs that concentrate in printable PDF puzzle products — where this catalog is overwhelmingly made.",
  },
];

const $ = (selector, root = document) => root.querySelector(selector);

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text != null) element.textContent = text;
  return element;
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
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch (error) {
    // Storage blocked; the theme still applies for this page load.
  }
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

function renderEntries() {
  const list = $("#entry-list");
  list.textContent = "";
  const query = state.query.trim().toLowerCase();

  const visible = data.entries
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

  for (const entry of visible) {
    const item = node("li", "entry");
    item.id = `e-${entry.id}`;

    const head = node("div", "entry-head");
    head.append(node("h3", "entry-title", entry.title));
    head.append(node("span", `status-pill pill-${entry.status}`, entry.status));
    item.append(head);

    const brandLine = node("p", "entry-brand");
    const brandLink = node("a", null, entry.brand);
    brandLink.href = `#o-${entry.operator}`;
    brandLine.append(brandLink);
    item.append(brandLine);

    const facts = [entry.platform, entry.price].filter(Boolean).join(" · ");
    if (facts) item.append(node("p", "entry-facts", facts));

    if (entry.genres.length) {
      const tags = node("div", "entry-tags");
      for (const genre of entry.genres) tags.append(node("span", "tag-chip", genre));
      item.append(tags);
    }

    const evidence = node("ul", "evidence");
    for (const ev of entry.evidence) {
      const li = node("li");
      li.append(node("span", null, ev.q));
      li.append(node("span", "ev-group", ev.g));
      evidence.append(li);
    }
    item.append(evidence);

    if (entry.notes) item.append(node("p", "entry-notes", entry.notes));
    item.append(node("p", "entry-updated", `updated ${entry.updated}`));

    list.append(item);
  }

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
      link.href = `#e-${entryId}`;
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

  $("#operator-count").textContent = `${data.operators.length} operators`;
}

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
          link.href = `#e-${entry.id}`;
          line.append(link);
        });
        card.append(line);
      }
      group.append(card);
    }
    container.append(group);
  }

  $("#telltale-count").textContent = `${data.telltales.length} signs`;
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
}

function wireTheme() {
  $("#theme-toggle-btn").addEventListener("click", () => {
    applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
  });
  // Sync meta, aria-label, and storage with whatever the bootstrap chose.
  applyTheme(document.documentElement.dataset.theme || "light");
}

async function init() {
  wireTheme();
  try {
    const [entriesDoc, operatorsDoc, telltalesDoc] = await Promise.all([
      loadJson("./data/entries.json"),
      loadJson("./data/operators.json"),
      loadJson("./data/telltales.json"),
    ]);
    data.entries = entriesDoc.entries;
    data.operators = operatorsDoc.operators;
    data.telltales = telltalesDoc.telltales;

    $("#entry-count").textContent = `${data.entries.length} entries`;
    renderGenreChips();
    renderEntries();
    renderOperators();
    renderTelltales();
    wireFilters();
  } catch (error) {
    console.error("AI Game Sniffer: data failed to load", error);
    $("#entry-count").textContent = "Data failed to load";
    $("#filter-count").textContent = "The JSON files could not be read — check the console.";
  }
}

init();