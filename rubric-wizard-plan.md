# AI Rubric Wizard — PLAN

Status: PROPOSAL — not implemented; awaiting Martin's go-ahead. Encodes the pnpfinder-ai-review rubric as an interactive yes/no guide for humans, with a live green→yellow→red signal meter and built-in "guide, not verdict" caveats. Streamlined to ~7 grouped questions per Martin (2026-12-30).

## Goal

A new ai-game-sniffer page that walks a human through the AI-detection rubric as yes/no questions and returns an evidence-based recommendation — plus a live signal meter that shifts green→yellow→red as AI indicators accumulate — to help Martin and the PnP community judge whether a project looks AI-generated. Decision-support and education, not an automated verdict.

## Non-goals

- Not an autonomous verdict engine. The wizard organizes evidence; the human makes the call (removal/flagging stays with Martin/mods).
- No genAI backend, no server. Pure client-side (static site).
- No submission storage, no PII persistence (stateless).
- Not a replacement for rubric.md (the source of truth) or for human judgment on art/writing/voice.
- No Reddit/store scraping — a human reads the submission and answers.

## Pipeline reality check (what exists)

- ai-game-sniffer is a static, no-build site (vanilla HTML/CSS/JS; ES-module `app.js` with renderers guarded by element presence; family nav header).
- It already publishes rubric-adjacent education: `telltale-signs.html` (26 tells) and `method.html` ("How we decide"). The wizard is the interactive extension of these.
- The rubric lives in the pnpfinder-ai-review skill (`references/rubric.md`): Tier 1 disclosure → Tier 2 marker Groups A–D → "markers that do NOT fire" → operator clustering → "Cleared — do not flag" (human tells) → calibration.
- `tools/validate.mjs` enforces schema + PII guard on `data/` (relevant only if the question tree is stored as a data file).

## Recommended architecture

- New page `rubric-wizard.html`, matching the `method.html`/`telltale-signs.html` shell + family nav; linked from index, method, and telltale-signs.
- Question tree + result logic in a new `wizard.js` (ES module, family pattern). Keep `rubric.md` the source of truth; the question set is its interactive rendering (see Sync).
- State is in-memory only (no storage). The meter + breakdown update live as answers accumulate.
- No backend, no PII surface.

## Wizard flow (streamlined — ~7 core questions)

Streamlined per Martin (2026-12-30): one grouped yes/no question per rubric group instead of one per marker. ~7 core questions + one conditional follow-up. "Not sure" allowed everywhere.

1. **Intro** — purpose, "guide, not verdict" framing, what it cannot judge.
2. **Q1 — Disclosure (Tier 1):** "Does the project explicitly state AI involvement (AI-assisted / made with AI / ChatGPT / AI persona)?" If yes → **Q1b:** "Named human who directed/reviewed it, vs brand-as-designer / agent mailbox / builder hosting?" → human-led vs agent-run. Result path: AI-GENERATED (Tier 1).
3. **Signs (Tier 2 — one question per group):**
   - **Q2 — A Infrastructure:** "AI-style hosting or contact? (chatgpt.site / pages.dev / base44, agent-mail address, instant-download storefront, domain-name gmail)"
   - **Q3 — B Business:** "Content-mill funnel? (free→paid upsell, SEO-slug page, holiday mass releases, download-is-the-product)"
   - **Q4 — C Copy/format:** "Automated-marketing language/format? ('no sign-up / works offline,' 'logic-checked not playtested,' automated-verification claims, PDF-only puzzle as product, 'no cutting' selling point, 8+ languages, numbers don't add up)"
   - **Q5 — D Identity:** "Brand not person? (storefront 'designer,' brand-new shop with no history, throwaway/persona mailbox)"
4. **Human tells (clearing — keeps it fair):**
   - **Q6 — Human trail:** "Named human with a real trail? (devlog, jam, Kickstarter, social, BGG/itch history)"
   - **Q7 — Human craft:** "Human craft/voice? (oddly specific personal mechanics, casual/imperfect voice, handmade-art component PnP, personal contact email)"
5. **Result** — density/agent-run auto-computed (3+ sign groups yes + no human name → agent-run profile); net score → signal meter + group-level evidence + recommendation + caveats.

**Optional drill-down (Martin confirmed 2026-12-30):** each question carries a "show more detail" toggle for granular follow-ups — the sign groups (Q2–Q5) open their marker checklists, and the disclosure/clearing questions open their sub-checks. Granularity is opt-in; the default flow stays at ~7 questions. Tradeoff: "the single marker the verdict rests on" works at group level by default (drill down for marker-level).

## Signal meter (the green→yellow→red visual)

- A horizontal gradient meter (green→yellow→red) with a live indicator and a plain-language label — **Low / Mixed / High AI evidence** (evidence framing, never "guilty").
- Driven by a **net evidence score**: fired AI indicators push toward red (weighted — Tier 1 strongest, Group A strong, B/D moderate, C light; density bonus for 5+ markers with no human name), and clearing signals pull back toward green. This is faithful to the rubric, where human tells genuinely mitigate fired markers — the Light the Quay case (markers fire, human tells clear it). A markers-only meter would cry wolf on human projects; netting clearing signals avoids that.
- Shown alongside the meter, never alone: a live breakdown — "AI indicators fired: [group-labeled list] · Clearing signals: [list]" — so the color is always explainable.
- Optional per-group mini heat cells (Tier 1 / A / B / C / D / Clearing) for transparency (open decision #1).
- Thresholds are tunable; the meter is labeled a guide, not a conclusion (see Caveats).

## Caveats (baked in, not bolted on)

Prominent on both the intro and the result card:

- "This is a guide to help your judgment, not a verdict. The color is a starting point, not a conclusion."
- "A red result is not proof — fired markers can be cleared by human tells. A green result is not a guarantee."
- "The wizard cannot judge artwork, writing voice, or nuanced 'real dev history' — use your eyes and ears."
- "The decision (remove / flag / accept) is yours. The wizard organizes evidence; it does not decide."
- Link to `method.html` / rubric for the full nuance.
- Tone throughout: educational and neutral, never accusatory (the community will use it on each other's work).

## Data model (question tree)

```jsonc
// question: { id, tier|group, text, yes_effect: {push|pull, label}, follow_up?: [...], allow "not sure" }
// clearing: { type: "clearing", text, yes_effect: { pull, label } }
// result logic: net score → { level: low|mixed|high, recommendation: clear|review|ai-profile|inconclusive }
// sign groups (A-D) = one question each; yes_effect.push weighted by group (A strongest, C lightest)
// optional drill_down: per-group marker checklist (opt-in granularity)
// density rule: 3+ sign groups fired && no human name → agent-run profile (or 5+ markers via drill-down)
// borderline rule: surface "the group/marker this rests on" (group-level default, marker-level via drill-down)
```

## Threat model / fairness

- Stateless, client-side, no backend → no input/auth/rate-limit/PII-persistence surface.
- Primary risk is **misuse / over-reliance** (an accusation engine, or a red meter treated as proof). Mitigations: the caveats above, the clearing layer (human tells move the meter), human-in-the-loop verdicts, educational framing, "decision is yours."
- If example operators are referenced in questions, identifiers stay pattern descriptions (catalog convention) — never raw emails or chatgpt.site parent IDs.

## Phased implementation

- Phase 1: question tree + flow + result card (no meter yet) — proves the rubric encodes cleanly.
- Phase 2: signal meter + live breakdown + caveats polish.
- Phase 3: nav integration + copy pass + cross-links from telltale-signs/method.
- Each phase committed locally; push only on Martin's explicit go (repo convention).

## Open decisions (recommendations — veto any)

1. **Meter style:** single green→yellow→red gauge (recommended) vs per-group heatmap grid vs both.
2. **Calibration:** neutral evidence-based thresholds for community use (recommended) vs encoding Martin's personal removal bar (possible later toggle).
3. **Result framing:** rubric taxonomy (CLEAR / FLAGGED Tier 2 / AI-GENERATED Tier 1) presented as evidence-based guidance (recommended) vs softer plain-language recommendation.
4. **Question storage:** embedded in `wizard.js` (recommended, simplest) vs `data/wizard-questions.json` validated by validate.mjs.
5. **Granularity:** ✅ RESOLVED — streamlined to ~7 grouped questions (Martin, 2026-12-30: "25–30 is too much"). One question per Tier 2 group + 2 clearing questions + optional per-group marker drill-down for precision.

## Sync with rubric.md

rubric.md (pnpfinder-ai-review skill) stays the source of truth. The wizard's question set + weights are a derived, interactive rendering. When the rubric changes, update the wizard in the same effort; note the rubric version in the page footer.

## First validation target

Run the logic against the Light the Quay case: it should fire Tier 2 markers (Group A chatgpt.site backend, Group C printable-PDF/no-cutting, new domain) BUT the clearing signals (named designer + real Reddit/Kickstarter, the Ivo mechanic, human vector art) should pull the meter back toward green/yellow with a "worth a closer look, likely human-made" recommendation — proving the clearing layer works and the tool does not over-flag.

## Relationship to other sniffer features

Separate from (and complementary to) the r/printandplay submissions tracker plan: the tracker logs/evaluates megathread posts; the wizard is a general rubric tool anyone can use. A future link could let a wizard assessment feed a logged submission.