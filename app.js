// site/app.js

// -------------------- Utilities: cleaning & splitting --------------------
function normalizeText(s) {
  if (!s) return "";
  // common replacements
  s = s.replace(/\u00A0/g, " ");
  s = s.replace(/[“”]/g, '"').replace(/[‘’]/g, "'");
  s = s.replace(/[—–]/g, "-");
  // remove weird bullets and symbols often present in extracted PDFs
  s = s.replace(/[\u2022\u25CF\u25AA\u25C6\u2023\u2043]/g, " ");
  // remove multiple dots/dashes
  s = s.replace(/\.{2,}/g, ". ").replace(/-{2,}/g, "-");
  // Remove "Page N" and common footer/header words
  s = s.replace(/\bPage\s*\d+\b/ig, " ");
  s = s.replace(/\bAnswer[s]?\b[:]?/ig, " ");
  s = s.replace(/\bMarks?\b[:]?/ig, " ");
  // remove control chars
  s = s.replace(/[\x00-\x1F\x7F]/g, " ");
  // collapse whitespace
  s = s.replace(/\s+/g, " ").trim();
  return s;
}

function splitPossibleQuestions(s) {
  // make sure single-line
  s = s.replace(/\n/g, " ").trim();

  // insert split markers after question marks
  s = s.replace(/\?\s*/g, "?|||");

  // insert markers before common numbering patterns like "1." or "2)"
  s = s.replace(/(^|\s)(\d{1,2}[\)\.])\s+/g, "|||$2 ");

  // insert markers before Q numbering like "Q1)" or "Q 1."
  s = s.replace(/(^|\s)(Q\s*\d+[\)\.])\s+/ig, "|||$2 ");

  // now split
  let parts = s.split("|||").map(p => p.trim()).filter(Boolean);

  // further split any extremely long part containing multiple '?' that the earlier step missed
  parts = parts.flatMap(p => {
    if ((p.match(/\?/g) || []).length > 1) {
      // break on question marks keeping '?'
      return p.split(/(?<=\?)\s*/).map(x => x.trim()).filter(Boolean);
    }
    return p;
  });

  return parts;
}

function cleanAndExtractAll(rawArray) {
  const out = [];
  const seen = new Set();
  for (let raw of rawArray || []) {
    let text = normalizeText(raw);
    if (!text) continue;
    const parts = splitPossibleQuestions(text);

    for (let part of parts) {
      // remove leading numbering like "1.", "Q1)", "12)" etc.
      part = part.replace(/^(?:Q\.?|Q)?\s*\d+[\)\.:]\s*/i, "").trim();
      // drop tiny fragments
      if (part.length < 8) continue;
      // remove stray leading punctuation
      part = part.replace(/^[\-\:\.\)\(\,]+/, "").trim();
      // drop common noise phrases alone
      if (/^(answer|option|marks|total)$/i.test(part)) continue;
      // final cleanup spaces
      part = part.replace(/\s+/g, " ").trim();
      // dedupe case-insensitive
      const key = part.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(part);
    }
  }
  return out;
}

// -------------------- UI & rendering --------------------
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function pickN(arr, n) { return shuffle(arr).slice(0, Math.min(n, arr.length)); }

function renderGrid(questions) {
  const grid = document.getElementById("grid");
  grid.innerHTML = "";
  questions.forEach((q, idx) => {
    const card = document.createElement("div");
    card.className = "card";
    card.setAttribute("data-idx", idx + 1);
    card.setAttribute("role", "listitem");
    const p = document.createElement("p");
    p.className = "q";
    p.textContent = q;
    card.appendChild(p);

    // click to expand / collapse (centered)
    card.addEventListener("click", (ev) => {
      ev.stopPropagation();
      toggleExpand(card);
    });

    grid.appendChild(card);
  });
  updateCount(questions.length);
}

function updateCount(totalShowing) {
  const el = document.getElementById("count");
  el.textContent = `Showing ${totalShowing} questions (shuffle picks 15)`;
}

// -------------------- Expand / overlay helpers --------------------
const overlay = document.getElementById("overlay");
function toggleExpand(card) {
  const isExpanded = card.classList.contains("expanded");
  collapseAll();
  if (!isExpanded) {
    card.classList.add("expanded");
    overlay.classList.add("show");
    overlay.setAttribute("aria-hidden", "false");
    document.body.classList.add("no-scroll");
  }
}
function collapseAll() {
  document.querySelectorAll(".card.expanded").forEach(c => c.classList.remove("expanded"));
  overlay.classList.remove("show");
  overlay.setAttribute("aria-hidden", "true");
  document.body.classList.remove("no-scroll");
}

// click outside to collapse
overlay.addEventListener("click", collapseAll);
window.addEventListener("click", (e) => {
  // clicking anywhere else collapses
  if (!e.target.closest(".card")) collapseAll();
});
// ESC closes
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape") collapseAll();
});

// -------------------- Main generate --------------------
function generate() {
  const raw = Array.isArray(window.QUESTIONS) ? window.QUESTIONS : [];
  const cleanedAll = cleanAndExtractAll(raw);

  // If cleaning produced nothing, fallback to raw simple trim items
  const pool = cleanedAll.length ? cleanedAll : raw.map(r => (r||"").toString().trim()).filter(Boolean);

  const selected = pickN(pool, 15);
  renderGrid(selected);
}

window.addEventListener("DOMContentLoaded", () => {
  document.getElementById("btn-generate").addEventListener("click", generate);
  document.getElementById("btn-print").addEventListener("click", () => window.print());
  generate(); // initial render
});
