# AI Game Sniffer — site plan (working title)

Status: DECISIONS LOCKED — all defaults approved by Martin 2026-12-24 ("go ahead with the plan and defaults"). Phases 0–3 built and verified locally; go-live (repo, DNS, family nav) pending — see AGENTS.md checklist.

Feedback applied 2026-12-24 (same day): split into five pages (home / tracker / operators / telltale-signs / method), added Detailed/Compact list views on the tracker, and rewrote all site copy to be direct and informative — smarmy lines ("we read the listings so you don't have to", "with the receipts", "it does not prosecute") removed. Standing rule for this site: prefer direct, informative copy over flowery copy.

## What this is

A public, community-facing site that tracks print-and-play projects that are confirmed or suspected AI-generated: the games, the brands/operators behind them, and a living list of telltale signs organized by genre (puzzle / deduction / mystery first). Published under the gonzhome.us family. Hand-coded look per DESIGN-STANDARD.md. Zero AI-SaaS hallmarks in layout, code, or copy.

## Goals

1. Tracker of confirmed + suspected AI-generated PnP projects (paid-first; free and name-your-price entries included when they're part of a funnel pattern — the funnel is evidence, not a disqualifier). [DECIDE — default: yes]
2. Operator/brand profiles: one profile per brand listing its games, same-creator cross-links from the removal notes, and observed patterns (agentmail + base44 combos, holiday cadence, chatgpt.site parent clusters).
3. Living telltale-signs reference, organized by genre, starting with puzzle/deduction/mystery. Seeded from the pnpfinder-ai-review rubric (Tier 1 disclosure, Tier 2 marker Groups A–D, do-NOT-fire rules) plus catalog batch patterns.
4. A "how we decide" methodology page: what counts as confirmed, what evidence looks like, the correction/retraction policy. Credibility is the product.
5. Easy to update: plain JSON data files, documented schema, no build step.

## Non-goals (v1)

- No community tip form / submission channel. [DECIDE — default: read-only; tips keep arriving via existing pnpfinder channels; optional mailto link, no infrastructure]
- No automated scraping or detection pipeline — human-in-the-loop curation only.
- No PII on the site, ever: no contact emails, no plus-address roots, no private submissions-tab data. Infrastructure observations limited to what's visible on public store pages (hosting domains, URL patterns).
- No per-entry standalone pages in v1 (anchor-linked entries; phase-2 candidate with OG-tag generation).
- No build step, no framework — family vanilla stack.

## Seed material (pipeline reality check)

There is no live pipeline to wire into. The seed is the pnpfinder-ai-review skill's references:

- `rubric.md` — Tier 1 (explicit disclosure, human-led vs agent-run), Tier 2 marker Groups A (infrastructure) / B (business model) / C (language and format) / D (identity), do-NOT-fire rules, operator clustering rules, calibration notes.
- `known-operators.md` — Catalog A (~33 disclosed entries), Catalog B (~26 removed-without-disclosure), Catalog C (4 entries, 2026-12-23 batch), Martin's five verbatim removal notes, batch patterns (duplicate resubmissions, holiday cadence, utm_source=pnpfinder funnels, base44+agentmail combos, free→paid funnels).

That's ~60 seed entries and a dozen operator clusters. Status source-of-truth stays Martin's pnpfinder removal list; this site mirrors it publicly. [DECIDE — posture default: full brand + game names with quoted public evidence; suspected entries labeled "suspected, under review"]

## Status model

- **confirmed** — the developer disclosed AI use, or Martin removed / access-denied the listing.
- **suspected** — signals observed, pending review. Always shows quoted evidence and the "under review" label. Never "guilty."
- **cleared** — retracted. Entry stays visible with a note. No silent deletes; silent deletes read as cover-ups.

Every entry carries: status, status basis, evidence quotes (public store-page text, marker group labels), genre tags, price model, store platform, first_seen, last_updated, notes (Martin's verbatim removal notes where recorded).

## Data model (repo files)

- `data/entries.json` — id, title, brand, operator_id, status, status_basis, genres[], price_model, platform, evidence[] {quote, source, marker_group}, first_seen, updated, notes
- `data/operators.json` — id, brand, aliases[], entry_ids[], pattern_notes, related_operator_ids[] (same-creator links)
- `data/telltales.json` — id, name, body, genre_scope (universal | puzzle-deduction-mystery | ...), group (A–D | custom), example_entry_ids[], added
- `app.js` renders all three from JSON (family client-render pattern); `index.html` skeleton with four anchored sections; `styles.css` on DESIGN-STANDARD.md tokens.

## Update workflow [DECIDE — default]

Martin forwards a row, URL, or screenshot in chat → Hermes checks it against the rubric, drafts the entry with evidence quotes and marker groups → Martin approves → commit + push. JSON stays hand-editable; the repo AGENTS.md documents the schema and the manual procedure for adding an entry, operator, or telltale sign.

## Design

- Adopt DESIGN-STANDARD.md in full (read in full before building; `card_extractor/` is the reference implementation): flat opaque panels, hairline borders, no gradients/glow/violet, intro band instead of marketing hero, radii 12/9/8/7, weights 500/600/700, mono + tabular-nums for data, chip family for tags, skip-link a11y baseline, versioned stylesheet (`?v=YYYYMMDD`), per-site favicon identity (stroke-based SVG per family convention; proposal: a sniffing dog nose or magnifier, hand-drawn feel).
- Family integration: sticky header, Related Sites dropdown, light/dark theme toggle (`sniffer-theme` key), pre-render theme bootstrap before CSS.
- Anti-AI-slop rules, explicit: no gradient hero, no glassmorphism, no emoji-as-icons, no "trusted by" / testimonial / pricing furniture, no symmetric three-card rows, no placeholder Lorem-style copy. Dense, useful layout; real examples over decoration.
- Copy voice: evidence-first, dry, slightly wry. Humanizer pass on every user-facing string — a site about AI slop that reads like slop is a self-own. No hedging boilerplate, no "we're excited to announce," no em-dash confetti.

## Threat model

Read-only v1 means no user input, no CAPTCHA, no PII surface. The real risk is editorial: naming real operators publicly. Mitigations:

- Quotes only from public store pages; no emails or contact data in any form.
- Exact status labels; suspected entries always "under review."
- Methodology page + visible retraction policy (cleared status stays public).
- No adjectives beyond the evidence; the quotes do the accusing.
- Martin has final say on every published entry. The site mirrors his removal decisions; it does not originate them.

## Phases

0. **Repo setup** — rename folder "ai-generated games" → `ai-game-sniffer` [DECIDE — default: yes]; git init; domain decision (see naming); read DESIGN-STANDARD.md + card_extractor in full; write repo AGENTS.md.
1. **Data** — schema + seed entries/operators/telltales from the catalogs, PII stripped; small validation script (family pattern: `node --check`-style smoke).
2. **Site** — landing skeleton in family standard; tracker list with filters (status / genre / operator); operator profiles; telltale signs by genre; methodology page.
3. **Polish + verify** — dark mode, a11y pass, responsive audit (family recipe), anti-pattern greps (gradient / violet / translateY(- / backdrop-filter outside header / fractional font-weight / transition: all), screenshots at 390px + wide, smoke test.
4. **Go-live (Martin's steps)** — GitHub repo, CNAME + DNS, Related Sites dropdown integration across family sites; push on explicit go-ahead; live marker check.

Phase-2 candidates: per-entry static pages with OG tags (zero-dep generator, per family social-preview pattern), tip channel if demand shows, sheet sync if entry volume outgrows chat curation.

## Naming [DECIDE]

- **AI Game Sniffer** (Martin's pick) — no existing collision found (checked 2026-12-24). Playful, memorable, watchdog energy, zero SaaS smell. URL candidates: `sniff.gonzhome.us` (short, ownable) or `aigamesniffer.gonzhome.us`.
- **The Tell** — a "tell" is a giveaway in poker/deduction games, and short for telltale. Dry, grown-up. `tell.gonzhome.us`. Downside: vague standalone, hard to search.
- **Print & False** — print-and-play wordplay that states the mission. Downside: cutesy, awkward spoken.

## Open decisions summary (defaults marked)

1. Posture: full names + quoted evidence for suspected, labeled under review; cleared status stays public. [default: yes]
2. v1 read-only, no tip form; optional mailto. [default: yes]
3. Updates via Hermes curation; JSON hand-editable + documented. [default: yes]
4. Name: AI Game Sniffer; URL sniff.gonzhome.us. [default: yes]
5. Folder rename to ai-game-sniffer. [default: yes]
6. Seed scope: full removal catalog including free/name-your-price entries. [default: yes]
7. "Confirmed" = developer disclosure OR Martin removal/access-denial. [default: yes]