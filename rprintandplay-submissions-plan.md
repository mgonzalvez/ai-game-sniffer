# r/printandplay submissions tracker — PLAN

Status: PROPOSAL — Decision #1 CONFIRMED: extend ai-game-sniffer (Martin, 2026-12-30). Remaining defaults locked (each vetoable). ALL BUILDING ON HOLD — no Phase 0 logging, no data file, no Phase 1 UI until Martin shares the r/printandplay data ("Dont start building anything yet until I share the data with you," 2026-12-30).

## Goal

Track AI-generated submissions to the r/printandplay weekly self-promotion megathread — parallel to the existing PnPFinder submission tracking — and, once enough data is gathered, show metrics (AI share, volume, repeat operators, where posts link).

## Non-goals

- No Reddit scraping. The sub is CAPTCHA-walled and scraping is unreliable; collection is manual (Martin forwards posts as mod).
- No metrics UI until the data threshold is met (open decision #4).
- Not a replacement for PnPFinder tracking or the entries catalog — an additional source alongside them.
- Not a moderation tool. Verdicts are evidence-based input; remove/approve decisions stay with Martin.

## Pipeline reality check (what exists today)

ai-game-sniffer already tracks PnPFinder submissions:

- `data/submissions.json` — batch aggregates per review batch (`reviewed`/`human`/`ai`/`tier1`/`tier2`/`ai_pct`) + a `cumulative` milestone series of AI games removed. Baseline = ~40% cumulative AI share at the 2026-12-22 catalog export.
- `submissions.html` + `app.js` `renderSubmissions()` — stacked AI-vs-human columns per batch + cumulative chart.
- Catalog side: `entries.json` (138 individual AI games), `operators.json` (113), `telltales.json` (26).
- `tools/validate.mjs` — schema/enums/unique-ids/referential integrity + a PII guard that fails the build on any email-like string in `data/`.

r/printandplay arrives differently: weekly megathread self-promo posts, forwarded by Martin one at a time (first data point: Light the Quay, Dec 28 megathread, evaluated 2026-12-30), judged with the pnpfinder-ai-review rubric. No Google Form, no batch export, no stable submission IDs — so the r/printandplay record is per-post, keyed on the post itself.

## Recommended architecture — extend ai-game-sniffer (not a new repo)

Rationale: it already is the family's AI-game tracker; the validator/PII guard, design system, and family nav are reusable; and operator cross-referencing matters — an operator slopping both PnPFinder and r/printandplay should read as one cluster. A separate repo duplicates all of that for one extra source.

Adds:

- `data/reddit-submissions.json` — per-post records (schema below).
- A r/printandplay section on the Submissions page (or a dedicated page if it outgrows the section — decision #3).
- `app.js` renderer(s) guarded by element presence (family pattern), fed by the new JSON.
- `validate.mjs` extended to check the new file (PII guard applies).

## Data model — `data/reddit-submissions.json`

Per-post record (one entity per line, kebab-case stable `id`, family convention):

```jsonc
{
  "schema": 1,
  "note": "AI-assessment of r/printandplay weekly self-promotion megathread posts, per the pnpfinder-ai-review rubric. 'ai' = Tier 1 (disclosed) or Tier 2 (flagged markers). Posts are public Reddit content; no contact emails ever.",
  "posts": [
    {
      "id": "light-the-quay",
      "megathread": "2026-12-28",
      "title": "Light the Quay",
      "post_url": "https://www.reddit.com/r/printandplay/comments/1yvg14s/",
      "author": "Arken-Alliaj",
      "link_domain": "playrivermere.com",
      "verdict": "human",
      "tier": null,
      "markers": [],
      "operator": null,
      "ai_tooling": "chatgpt.site registration backend; disclosed AI concept footage (board game)",
      "notes": "Human-made one-sheet puzzle (vector art, specific mechanics, named designer, real Kickstarter). Project uses AI tools for plumbing/promo, not the game content.",
      "logged": "2026-12-30"
    }
  ]
}
```

`author` is the public Reddit handle (not contact info); `link_domain` is where the post points. Derived metrics (computed at render, not stored): posts reviewed per megathread week + AI share; cumulative reviewed/AI/share; repeat operators; link-domain distribution (personal site vs itch.io/BGG/etc. — doubles as context for megathread link-policy questions).

## Collection workflow — Phase 0 (data gathering, can start now)

1. Martin forwards a megathread post (as with Light the Quay).
2. Hermes evaluates against the pnpfinder-ai-review rubric: Tier 1 disclosure scan → Tier 2 Groups A–D → "markers that do NOT fire" check → operator clustering vs known-operators.md + operators.json → cheap verification (RDAP domain age, human-footprint web search, artwork inspection).
3. Verdict + evidence logged as a `reddit-submissions.json` record; confirmed AI operators mirrored to known-operators.md + operators.json per repo AGENTS.md (identifiers as pattern descriptions, never addressed).
4. `node tools/validate.mjs` after each log.

No UI, no page changes in Phase 0 — just the data file growing.

## Phase 1 — metrics display (GATED on data)

Build only after the threshold in decision #4:

- Submissions page grows a r/printandplay section (or dedicated page): AI-share stat + per-week chart (reuse the `sub-col`/`sub-bar` family), cumulative counter, repeat-operator list, link-domain breakdown.
- Copy keeps the two sources distinct (PnPFinder = form batches; r/printandplay = megathread posts) so the two AI shares are never conflated.
- Stylesheet version bumped only if tokens/markup change together (repo convention).

## Threat model / PII

- Manual collection over public Reddit content — no public input form, no auth, no rate-limit surface.
- PII: never log contact emails or contact info. Reddit handles, public post URLs, and link domains are public and fine. The validator's email-like-string guard covers `data/` mechanically.
- Operator identifiers follow the catalog convention: describe patterns, never address (no raw emails, no chatgpt.site parent IDs / base44 workspace IDs in committed data).
- Fairness: verdicts are evidence-based input quoted from the post/listing, never a moderation decision. A "human" verdict on a post whose project uses AI tooling (Light the Quay) is recorded with that nuance (`ai_tooling` field), not flattened.

## Phased implementation summary

- Phase 0 (now, on Martin's go): create `reddit-submissions.json`, log forwarded posts, extend validator. Data only.
- Phase 1 (gated): metrics display on the Submissions page.
- Phase 2 (optional/later): cross-source operator clustering view; link-domain context for mod link-policy questions.

## Open decisions — defaults locked (veto any)

1. **Home:** ✅ DECIDED — extend ai-game-sniffer (Martin, 2026-12-30); not a separate repo.
2. **Granularity:** per-post records with derived weekly metrics (recommended) vs storing only weekly batch aggregates like PnPFinder's submissions.json.
3. **Display:** new r/printandplay section on the existing Submissions page (recommended) vs a dedicated page.
4. **Data threshold for Phase 1:** propose ~25–30 logged posts or ~4–6 megathread cycles, whichever comes first (Martin set the gate — his call).
5. **Relationship to entries.json:** r/printandplay posts stay in their own file; an AI game that is also a catalog candidate cross-references by operator, not merged (recommended) vs folding r/printandplay AI games into entries.json.

## First data point (ready to log)

Light the Quay — Dec 28 megathread. Verdict: human-made puzzle (high confidence); project-level AI tooling noted (chatgpt.site registration backend = Group A marker; disclosed "AI-generated concept footage" for the Rivermere board game; domain registered 2026-12-12). Would be post #1 in the schema above.