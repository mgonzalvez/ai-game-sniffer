# AGENTS.md — AI Game Sniffer

Public tracker for AI-generated print-and-play projects: game entries, the operators behind them, and telltale signs. Static site, vanilla HTML/CSS/JS, no build step. Part of the gonzhome.us family; built to the Gonzhome PnP Design Standard (tokens verbatim from `card_extractor/`, the reference implementation).

## Status

- **Live**: GitHub Pages at `mgonzalvez.github.io/ai-game-sniffer/` **and** the custom domain `ai-sniffer.gonzhome.us` (CNAME restored 2026-12-31; DNS resolves to GitHub Pages, HTTPS serving). The old `sniff.gonzhome.us` name was dropped — use `ai-sniffer.` everywhere.
- **AI Game Detection Wizard** (`rubric-wizard.html`) is implemented and linked as the "AI detection" nav pill on every page. `rubric-wizard-plan.md` still says "PROPOSAL" — that status line is stale; the wizard shipped 2026-12-30.
- `rprintandplay-submissions-plan.md` (r/printandplay megathread tracking) is a real proposal: **on hold until Martin shares the data** — do not build against it.
- Data scale (as of 2027-01-02): 152 entries (all confirmed), 121 operators, 26 telltale signs, 7 submission batches.
- Plan: `ai-game-sniffer-plan.md` (decisions locked 2026-12-24, all defaults approved).

## Architecture

- Pages: `index.html` (home: intro + section index + status legend), `tracker.html` (filterable entry list with Detailed/Compact view toggle, persisted under `sniffer-view`), `operators.html`, `telltale-signs.html`, `submissions.html` (human-vs-AI submission trend by review batch), `rubric-wizard.html` (interactive yes/no rubric guide with green→yellow→red signal meter; stateless, no verdict language), `method.html` (static). Shared family header (brand, Related Sites dropdown, theme toggle), page-nav pills with `aria-current`, and footer on every page.
- `app.js` — ES module, one file for all data-driven pages; `wizard.js` + `wizard.css` are the wizard's own module (wizard.css is versioned like styles.css). Fetches `data/*.json`, builds DOM with `createElement`/`textContent` only (never `innerHTML` with data strings); renderers guarded by element presence. Tracker filters: status select, genre chips (single-toggle), text search. Theme toggle persists under `sniffer-theme`; pre-render bootstrap in `<head>` prevents flash. Cross-page anchors: entries link to `operators.html#o-…`; operators and telltale examples link to `tracker.html#e-…`.
- `styles.css` — DESIGN-STANDARD token block verbatim + site components. Link is versioned (`?v=YYYYMMDD`) — bump whenever tokens/markup change together.
- `favicon.svg` — magnifier with "AI" letterforms in the lens (2026-12-31, Martin's final pick after the sniffing-dog and nose-profile drafts; the earlier magnifier idea was set aside because PnP Finder already uses one — the AI letters differentiate it. Per-site identity, not tokenized, family convention).
- `data/entries.json` — tracker entries. Schema: `id`, `title`, `brand`, `operator`, `status` (confirmed|suspected|cleared), `basis` (disclosed|removed), `genres[]`, `price` (optional), `platform`, `evidence[{q, g}]`, `notes` (optional), `updated` (YYYY-MM-DD). Evidence groups: `T1` = disclosure, `A`–`D` = marker groups (infrastructure / business model / language+format / identity), `note` = Martin's verbatim removal note, `obs` = observation (e.g. RDAP age).
- `data/operators.json` — `id`, `brand`, `entries[]`, `patterns` (optional), `related[]` (same-creator links).
- `data/telltales.json` — `id`, `name`, `scope` (universal|puzzle-deduction-mystery), `group` (A–D), `body`, `examples[]` (entry ids), `added`.
- `data/submissions.json` — human-vs-AI split of PnPFinder submissions by review batch. `baseline` (optional cumulative context point), `batches[]`: `id`, `date`, `label`, `catalog`, `reviewed`, `human`, `ai`, optional `tier1`/`tier2`, `ai_pct`. The validator enforces `reviewed = human + ai` and ai_pct consistency.
- `tools/validate.mjs` — `node tools/validate.mjs`: schema, enums, unique ids, referential integrity, and a PII guard that FAILS the build on any email-like string in `data/`.

## Content rules (non-negotiable)

1. **No PII in any file**: no email addresses (mailbox patterns are described, never addressed), no chatgpt.site parent IDs, no base44 workspace IDs, no contact info. The validator enforces the email rule; the rest is editorial discipline.
2. Evidence quotes are verbatim from public listings or the removal catalog. Never invent or soften a quote. Marker labels must match the rubric groups.
3. Status semantics: **confirmed** = developer disclosed or Martin removed/access-denied; **suspected** = under review, quoted evidence required, never "guilty"; **cleared** = retracted and stays visible (no silent deletes).
4. Entries originate from decisions (removals, disclosures), not rumors. Human-led disclosures are recorded as notes, not verdicts.
5. Seed provenance: the pnpfinder-ai-review skill's references (`known-operators.md` catalogs A/B/C, `rubric.md`). When Martin confirms new removals: add the entry here AND update `known-operators.md` (that skill owns the internal catalog; this site mirrors it).

## Update workflow

Martin forwards a row/URL/screenshot in chat → Hermes checks it against the pnpfinder-ai-review rubric → drafts the entry/operator/telltale edit → Martin approves → edit `data/*.json` → `node tools/validate.mjs` → bump the stylesheet version only if markup/tokens changed → commit locally; **push only on explicit go-ahead**.

Hand-editing: the JSON is the source of truth; one entity per line; ids are kebab-case and stable (page anchors depend on them).

## Testing

- `node tools/validate.mjs` — data integrity + PII guard (last run 2027-01-02: 152 entries, clean).
- `node --check app.js && node --check wizard.js` — syntax.
- Anti-pattern greps per DESIGN-STANDARD §11: `gradient`, `violet`, `translateY(-`, `backdrop-filter` outside header/dropdown, `transition: all`, fractional `font-weight`, `...` in display strings (use `…`).
- Local preview: `python3 -m http.server 8087` from the repo root (fetch() needs http://, not file://) → open `http://127.0.0.1:8087/index.html`.
- No CI workflow yet.

## Go-live checklist

1. ~~Create GitHub repo; add remote; push.~~ Done.
2. ~~Enable GitHub Pages from `main` (repo root).~~ Done.
3. ~~DNS for the family domain.~~ Done — as `ai-sniffer.gonzhome.us` (CNAME file + GitHub Pages DNS, verified 2026-12-31).
4. **Open:** add AI Game Sniffer to the family Related Sites dropdowns on sibling sites (verified 2026-12-31: no sibling links here yet). This site's dropdown already lists the family.
5. Cloudflare beacon: only if the site ever moves behind Cloudflare (family rule: beacons on Cloudflare-fronted domains only). Not needed on GitHub Pages.

## Known issues / phase 2

- No per-entry standalone pages or OG tags (anchor links only) — add if sharing demands it.
- No tip form (v1 read-only; footer mailto is the intake).
- Telltale signs beyond puzzle/deduction/mystery get added as the catalog grows.
- Related Sites dropdowns on sibling sites don't link here yet (go-live step 4).
- r/printandplay megathread tracking is planned but on hold pending data (`rprintandplay-submissions-plan.md`).
- The portfolio-root `websites/AGENTS.md` still says "CNAME stripped / sniff.gonzhome.us DNS pending" — stale; the domain is now `ai-sniffer.gonzhome.us` and live.