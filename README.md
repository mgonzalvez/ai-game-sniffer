# AI Game Sniffer

A public tracker for AI-generated print-and-play board game projects: the games,
the operators/brands behind them, the telltale signs of AI-generated content, and
an interactive wizard to help judge a project yourself.

**Live at:** [ai-sniffer.gonzhome.us](https://ai-sniffer.gonzhome.us) (also served at
`mgonzalvez.github.io/ai-game-sniffer/`)

It's a plain static site — no build step, no accounts, no server. Everything runs
in your browser.

## Using the site

The nav bar at the top of every page has seven sections:

### Home (`index.html`)
Start here. A short intro to what the site tracks, a status legend, and links into
every section.

### Tracker (`tracker.html`)
The core list of projects, one entry per card. Each entry shows its status, the
evidence behind it (verbatim quotes from public listings), and links to the
operator behind it.

- **Filter by status** — dropdown: All / Confirmed / Suspected / Cleared.
- **Filter by genre** — click chips to narrow by game genre (single toggle).
- **Search** — free-text box matching game title, brand, or notes.
- **View toggle** — Detailed (full evidence cards) or Compact (scan-friendly list);
  your choice is remembered between visits.

Statuses mean:

| Status | Meaning |
|---|---|
| **Confirmed** | The developer disclosed AI involvement, or the project was removed/access-denied. |
| **Suspected** | Under review; quoted evidence required. Never a verdict — just "worth a look." |
| **Cleared** | The concern was retracted. Cleared entries stay visible; nothing is silently deleted. |

### AI detection (`rubric-wizard.html`)
An interactive guide, not a verdict engine. Answer ~7 grouped yes/no questions
about a project (disclosure, infrastructure, business-model and language markers,
identity signals) and the wizard:

- lights a **live signal meter** that shifts green → yellow → red as AI indicators
  accumulate,
- lists which signs fired, grouped by category,
- ends with an evidence summary and a recommendation.

It's stateless (nothing is stored or sent anywhere) and explicitly a
*decision-support* tool: the human makes the call. Use it to organize your
observations before deciding whether a project deserves review.

### Operators (`operators.html`)
The brands and people behind the tracked entries — which games each operator has
shipped, their recurring patterns, and links to related operators (same creator,
different brand). Click through to see all of an operator's entries in the Tracker.

### Telltale signs (`telltale-signs.html`)
A reference of 26 observable markers of AI-generated PnP projects, grouped into
four families (infrastructure, business model, language + format, identity), with
scope tags for universal vs. puzzle/deduction/mystery games. Each sign links to
real tracker examples. Good reading before you judge anything.

### Submissions (`submissions.html`)
The human-vs-AI split of PnP Finder game submissions, broken down by review batch:
how many submissions were reviewed, how many were approved vs. removed, and the
AI share over time.

### How we decide (`method.html`)
The full criteria, the evidence standard, and the corrections policy. Read this if
you want to know how entries get confirmed, suspected, or cleared — or if you
disagree with one.

## Running it locally

The site uses `fetch()` for its data files, so it needs a local HTTP server
(opening `index.html` via `file://` won't work):

```bash
cd ai-game-sniffer
python3 -m http.server 8087
```

Then open <http://127.0.0.1:8087/index.html>.

## For contributors

- The data lives in `data/*.json` (`entries`, `operators`, `telltales`,
  `submissions`) — one entity per line, stable kebab-case ids (page anchors depend
  on them). Edit the JSON by hand or via the documented workflow.
- Before committing, run:

  ```bash
  node tools/validate.mjs   # schema, enums, referential integrity, PII guard
  node --check app.js && node --check wizard.js
  ```

- **No PII, ever** — the validator fails the build on email-like strings; chatgpt.site
  parent IDs, workspace IDs, and contact info are also banned by editorial rule.
- Evidence quotes are verbatim from public listings — never invented or softened.
- Full rules, update workflow, and design conventions: see [`AGENTS.md`](./AGENTS.md).

## Attribution

Part of the gonzhome.us Print & Play family. Telltale-sign reference mirrors the
internal review rubric; this site contains no confidential material.
