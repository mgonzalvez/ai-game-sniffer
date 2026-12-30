// AI Game Sniffer: AI Game Detection Wizard (rubric-wizard.html).
// Self-contained interactive page: walks a human through ~7 grouped yes/no
// questions from the AI-detection rubric, with a live green->red evidence meter.
// Stateless (no storage, no backend, no catalog data). A guide, not a verdict:
// the output is evidence + a recommendation; the human makes the call.
// DOM is built with textContent only, never innerHTML (family convention).

const $ = (id) => document.getElementById(id);

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text != null) element.textContent = text;
  return element;
}

/* ===== Theme (compact; mirrors app.js so the toggle works without it) ===== */

const THEME_KEY = "…eme";

function applyTheme(theme) {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  const meta = $("theme-color-meta");
  if (meta) meta.setAttribute("content", theme === "dark" ? "#090b10" : "#f4f7fb");
  const button = $("theme-toggle-btn");
  if (button) {
    button.setAttribute(
      "aria-label",
      theme === "dark" ? "Switch to light appearance" : "Switch to dark appearance"
    );
  }
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch (error) {
    // Storage blocked; the choice still applies for this page load.
  }
}

function wireTheme() {
  const button = $("theme-toggle-btn");
  if (button) {
    button.addEventListener("click", () => {
      applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
    });
  }
  applyTheme(document.documentElement.dataset.theme || "light");
}

/* ===== Question tree (encodes rubric.md: Tier 1 + Groups A-D + clearing) ===== */

const QUESTIONS = [
  {
    id: "q1",
    group: "Tier 1",
    kind: "sign",
    label: "Disclosure",
    weight: 3,
    prompt: "Does the project openly state AI involvement?",
    help: "Look for “AI-assisted,” “made with AI,” “developed with ChatGPT,” or an AI-persona credit in the description, designer field, or page.",
    detail: [
      "Listing says “AI-assisted” or “made with AI”",
      "Designer or publisher credits an AI tool / AI persona",
      "“Developed with ChatGPT / Claude” or similar wording",
      "An AI persona is credited as the creator",
    ],
    followUp: {
      id: "q1b",
      prompt: "Is a named human directing or reviewing the work?",
      options: [
        { value: "human", label: "Yes, a named human is directing it" },
        { value: "agent", label: "No, it is agent-run" },
      ],
    },
  },
  {
    id: "q2",
    group: "Group A",
    kind: "sign",
    label: "Infrastructure",
    weight: 2,
    prompt: "AI-style hosting or contact details?",
    help: "chatgpt.site / pages.dev / workers.dev / base44 hosting, an agent-mail address, an instant-download storefront, or a domain-name gmail.",
    detail: [
      "Hosted on chatgpt.site, pages.dev, workers.dev, or base44",
      "Agent-mail address (agentmail.to, grokbot, publicfacade, etc.)",
      "Instant-download storefront (Payhip, Gumroad, itch.io, Ko-fi, Whop)",
      "Domain-name gmail (something.com@gmail.com)",
      "Cover art served from a CDN like i.pinimg.com",
    ],
  },
  {
    id: "q3",
    group: "Group B",
    kind: "sign",
    label: "Business model",
    weight: 1.5,
    prompt: "Does it look like a content-mill funnel?",
    help: "Free-to-paid upsell, an SEO-slug landing page, holiday-themed mass releases, utm tracking, or a printable whose real product is the download.",
    detail: [
      "Free preview then a paid pack / “$0 minimum” upsell",
      "SEO-slug landing page (e.g. /cold-case-game)",
      "Holiday-themed mass releases (one per calendar slot)",
      "utm_source tracking on the link",
      "A printable whose real feature is the download",
    ],
  },
  {
    id: "q4",
    group: "Group C",
    kind: "sign",
    label: "Copy & format",
    weight: 1,
    prompt: "Automated-marketing language or format?",
    help: "Conversion copy, “logic-checked, not playtested” hedging, automated-verification claims, a PDF-only puzzle sold as the product, “no cutting” as the selling point, 8+ languages, or numbers that don't add up.",
    detail: [
      "Conversion copy: “no sign-up,” “works offline,” “no printer needed”",
      "Hedging: “logic-checked, not playtested,” “verified by a solver script”",
      "Automated-verification claims used as marketing",
      "Printable PDF-only puzzle / mystery sold as the product",
      "“No cutting or assembly” as the selling point",
      "Page-count / “low-ink edition” copy",
      "Eight or more languages on a short PDF",
      "Numbers that don't add up between sections",
    ],
  },
  {
    id: "q5",
    group: "Group D",
    kind: "sign",
    label: "Identity",
    weight: 1.5,
    prompt: "A brand, not a person?",
    help: "The “designer” is a brand phrase, the storefront is brand-new with no history, or the contact mailbox is throwaway or a persona.",
    detail: [
      "Designer field is a brand phrase, not a person",
      "Brand-new storefront with no BGG / itch history",
      "Throwaway mailbox (random string)",
      "Persona mailbox (first name on a custom domain, no last name)",
    ],
  },
  {
    id: "q6",
    group: "Clearing",
    kind: "clearing",
    label: "Human trail",
    weight: 2,
    prompt: "Is there a named human with a real trail?",
    help: "A designer name tied to a devlog, game jam, Kickstarter, social media, or a BGG / itch history.",
    detail: [
      "Named designer with a devlog or jam participation",
      "Kickstarter / crowdfunding with real updates",
      "Active social media or community history",
      "BGG or itch.io profile with history",
    ],
  },
  {
    id: "q7",
    group: "Clearing",
    kind: "clearing",
    label: "Human craft",
    weight: 2,
    prompt: "Human craft or voice?",
    help: "Oddly specific personal mechanics, a casual or imperfect voice, a print-and-play with handmade art, or a personal contact email.",
    detail: [
      "Oddly specific personal mechanics (a named dog, a personal route)",
      "Casual or imperfect human voice",
      "Print-and-play with handmade art (claimed or visible)",
      "Personal contact email matching the store",
    ],
  },
];

const SIGN_GROUPS = ["Group A", "Group B", "Group C", "Group D"];

/* ===== State ===== */

const state = {
  answers: {}, // q.id -> "yes" | "no" | "unsure"
  followUp: {}, // q1b -> "human" | "agent"
  checked: {}, // "qX:i" -> true for ticked drill-down markers
};

/* ===== Scoring: net evidence -> heat (0-100) -> level ===== */

function computeResult() {
  const fired = [];
  const clearing = [];
  const checkedMarkers = [];
  let net = 0;
  let maxSignWeight = 0;

  for (const q of QUESTIONS) {
    if (state.answers[q.id] === "yes") {
      if (q.kind === "sign") {
        fired.push(q);
        net += q.weight;
        maxSignWeight = Math.max(maxSignWeight, q.weight);
      } else {
        clearing.push(q);
        net -= q.weight;
      }
    }
  }
  for (const q of QUESTIONS) {
    (q.detail || []).forEach((label, i) => {
      if (state.checked[`${q.id}:${i}`]) checkedMarkers.push(label);
    });
  }

  const answeredCount = QUESTIONS.filter((q) => state.answers[q.id]).length;
  const signGroups = fired.filter((q) => SIGN_GROUPS.includes(q.group)).length;
  const humanTrail = state.answers.q6 === "yes";
  const disclosure = state.answers.q1 === "yes";
  const followUp = state.followUp.q1b;

  // Base heat: map net (range -4 .. +9) onto 0..100.
  let heat = ((net + 4) / 13) * 100;
  heat = Math.max(0, Math.min(100, heat));

  // Overrides: density (agent-run profile) and disclosure-without-a-human push red;
  // a single strong sign (disclosure or infrastructure) is at least "mixed".
  const agentRunProfile = signGroups >= 3 && !humanTrail;
  if (agentRunProfile || (disclosure && followUp === "agent")) {
    heat = Math.max(heat, 80);
  } else if (maxSignWeight >= 2) {
    heat = Math.max(heat, 45);
  }

  let level = "low";
  if (heat >= 70) level = "high";
  else if (heat >= 35) level = "mixed";

  let recommendation;
  if (answeredCount === 0) {
    recommendation = "Answer the questions to get a summary of the evidence.";
  } else if (agentRunProfile) {
    recommendation =
      "There are a lot of signs here, and no human trail behind them. That is what an agent-run project looks like, so read it carefully before you accept it.";
  } else if (disclosure && followUp === "agent") {
    recommendation =
      "The project says it uses AI, and no named human is directing it. That is an agent-run profile. The disclosure is right there, but there is no human review behind it.";
  } else if (disclosure && followUp === "human") {
    recommendation =
      "The project says it uses AI, but a named human is directing it. That is a human-led disclosure, and it is worth noting. Still, look at the rest of the evidence too.";
  } else if (disclosure) {
    recommendation =
      "The project says it uses AI. Answer the follow-up above about whether a named human is directing it, and you will get a clearer picture.";
  } else if (maxSignWeight >= 2 && clearing.length > 0) {
    recommendation =
      "There is a strong sign here, but there are human tells too. This is probably a human-made project that used some AI tooling. Still, take a second look at that sign.";
  } else if (maxSignWeight >= 2) {
    recommendation = "There is a strong sign here. Take a closer look before you decide.";
  } else if (level === "high") {
    recommendation = "Several signs add up here, so this leans toward AI-generated. Give it a close look.";
  } else if (level === "mixed") {
    recommendation = "The evidence is mixed. There are some signs and some human signals, so it helps to look closer.";
  } else {
    recommendation = "There is little AI evidence here, and there are human signals. This looks human-made.";
  }

  return {
    level,
    recommendation,
    fired,
    clearing,
    checkedMarkers,
    net,
    heat,
    answeredCount,
  };
}

/* ===== Rendering ===== */

const questionsHost = $("wizard-questions");
const resultCard = $("wizard-result");
const meterLevel = $("meter-level");
const meterCount = $("meter-count");
const meterDim = $("meter-dim");
const meterMarker = $("meter-marker");
const progressPill = $("wizard-progress");

function setAnswer(qId, value) {
  state.answers[qId] = value;
  const card = $(`qcard-${qId}`);
  if (card) {
    card.classList.add("answered");
    card.querySelectorAll(".answer-row[data-primary] .answer-btn").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.value === value));
    });
  }
  const q = QUESTIONS.find((x) => x.id === qId);
  if (q && q.followUp) {
    const fu = $(`followup-${q.followUp.id}`);
    if (fu) fu.hidden = value !== "yes";
    if (value !== "yes") delete state.followUp[q.followUp.id];
  }
  updateMeter();
}

function setFollowUp(fuId, value) {
  state.followUp[fuId] = value;
  const fu = $(`followup-${fuId}`);
  if (fu) {
    fu.querySelectorAll(".answer-btn").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.value === value));
    });
  }
  updateMeter();
}

function renderQuestions() {
  questionsHost.textContent = "";
  for (const q of QUESTIONS) {
    const card = node("div", "question-card");
    card.id = `qcard-${q.id}`;

    const head = node("div", "question-head");
    head.append(node("span", "question-group", q.group));
    card.append(head);
    card.append(node("p", "question-prompt", q.prompt));
    card.append(node("p", "question-help", q.help));

    const row = node("div", "answer-row");
    row.dataset.primary = "true";
    for (const [value, label] of [["yes", "Yes"], ["no", "No"], ["unsure", "Not sure"]]) {
      const btn = node("button", "answer-btn", label);
      btn.type = "button";
      btn.dataset.value = value;
      btn.setAttribute("aria-pressed", String(state.answers[q.id] === value));
      btn.addEventListener("click", () => setAnswer(q.id, value));
      row.append(btn);
    }
    card.append(row);

    if (q.followUp) {
      const fu = node("div", "followup");
      fu.id = `followup-${q.followUp.id}`;
      fu.hidden = state.answers[q.id] !== "yes";
      fu.append(node("p", "question-prompt", q.followUp.prompt));
      const fuRow = node("div", "answer-row");
      for (const opt of q.followUp.options) {
        const btn = node("button", "answer-btn", opt.label);
        btn.type = "button";
        btn.dataset.value = opt.value;
        btn.setAttribute("aria-pressed", String(state.followUp[q.followUp.id] === opt.value));
        btn.addEventListener("click", () => setFollowUp(q.followUp.id, opt.value));
        fuRow.append(btn);
      }
      fu.append(fuRow);
      card.append(fu);
    }

    if (q.detail && q.detail.length) {
      const panel = node("div", "drill-panel");
      panel.id = `drill-${q.id}`;
      panel.hidden = true;
      panel.append(
        node(
          "p",
          "drill-note",
          "This is optional. Tick anything you can confirm and it will show up in the summary. The meter still runs on the yes/no answers above."
        )
      );
      q.detail.forEach((label, i) => {
        const lab = node("label", "drill-marker");
        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.checked = Boolean(state.checked[`${q.id}:${i}`]);
        cb.addEventListener("change", () => {
          if (cb.checked) state.checked[`${q.id}:${i}`] = true;
          else delete state.checked[`${q.id}:${i}`];
          updateMeter();
        });
        lab.append(cb);
        lab.append(node("span", null, label));
        panel.append(lab);
      });

      const toggle = node("button", "drill-toggle", "More detail");
      toggle.type = "button";
      toggle.setAttribute("aria-expanded", "false");
      toggle.addEventListener("click", () => {
        const open = panel.hidden;
        panel.hidden = !open;
        toggle.setAttribute("aria-expanded", String(open));
        toggle.textContent = open ? "Less detail" : "More detail";
      });
      card.append(toggle);
      card.append(panel);
    }

    questionsHost.append(card);
  }
}

function updateMeter() {
  const result = computeResult();
  meterDim.style.width = `${100 - result.heat}%`;
  meterMarker.style.left = `${result.heat}%`;

  const levelText =
    result.level === "low"
      ? "Low AI evidence"
      : result.level === "mixed"
        ? "Mixed AI evidence"
        : "High AI evidence";
  meterLevel.textContent = levelText;
  meterLevel.className = `meter-level ${result.level}`;

  if (result.answeredCount === 0) {
    meterCount.textContent = "No evidence gathered yet";
  } else if (!result.fired.length && !result.clearing.length) {
    meterCount.textContent = "No signs or human signals selected";
  } else {
    const s = result.fired.length;
    const c = result.clearing.length;
    meterCount.textContent = `${s} sign${s === 1 ? "" : "s"} · ${c} human signal${c === 1 ? "" : "s"}`;
  }
  progressPill.textContent = `${result.answeredCount} of 7 answered`;

  renderResult(result);
}

function addEvidenceLine(list, title, items) {
  if (!items.length) return;
  const li = node("li");
  li.append(node("strong", null, `${title}: `));
  li.append(document.createTextNode(items.join(", ")));
  list.append(li);
}

function renderResult(result) {
  if (result.answeredCount < QUESTIONS.length) {
    resultCard.hidden = true;
    resultCard.textContent = "";
    return;
  }
  resultCard.hidden = false;
  resultCard.textContent = "";

  const levelText =
    result.level === "low"
      ? "Low AI evidence"
      : result.level === "mixed"
        ? "Mixed AI evidence"
        : "High AI evidence";
  resultCard.append(node("div", `result-level ${result.level}`, levelText));
  resultCard.append(node("p", "result-recommendation", result.recommendation));

  const bd = node("div", "evidence-breakdown");
  bd.append(node("h3", null, "What your answers show"));
  const ul = node("ul");
  addEvidenceLine(ul, "Signs present", result.fired.map((q) => `${q.label} (${q.group})`));
  addEvidenceLine(ul, "Human signals", result.clearing.map((q) => q.label));
  addEvidenceLine(ul, "Markers you noted", result.checkedMarkers);
  if (ul.children.length) bd.append(ul);
  else bd.append(node("p", "evidence-none", "No signs or human signals selected."));
  resultCard.append(bd);

  const caveats = node("div", "result-caveats");
  caveats.append(
    node(
      "p",
      null,
      "Use the result to guide your own thinking. A red result does not prove a project is AI-generated, and a green result does not prove it is human-made."
    )
  );
  caveats.append(
    node(
      "p",
      null,
      "It cannot judge the artwork or the writing, and it cannot tell whether a developer's history is real. Those need your own eyes."
    )
  );
  const decisionLine = node("p");
  decisionLine.append(
    document.createTextNode("What you do next is up to you. The full rubric is on the ")
  );
  const link = node("a", null, "“How we decide” page");
  link.href = "./method.html";
  decisionLine.append(link);
  decisionLine.append(document.createTextNode("."));
  caveats.append(decisionLine);
  resultCard.append(caveats);

  const actions = node("div", "result-actions");
  const resetBtn = node("button", "wizard-btn", "Start over");
  resetBtn.type = "button";
  resetBtn.addEventListener("click", resetWizard);
  actions.append(resetBtn);
  resultCard.append(actions);
}

function resetWizard() {
  state.answers = {};
  state.followUp = {};
  state.checked = {};
  renderQuestions();
  updateMeter();
  questionsHost.scrollIntoView({ behavior: "smooth", block: "start" });
}

/* ===== Init ===== */

wireTheme();
renderQuestions();
updateMeter();