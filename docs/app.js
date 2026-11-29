import * as G from "./gen.js";
import * as E from "./eval.js";
import { Page } from "./sim.js";
import { runTask } from "./policy.js";
import { resolve } from "./index.js";

const $ = (sel) => document.querySelector(sel);
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (k === "text") el.textContent = v; else el.setAttribute(k, v); }
  for (const kid of kids.flat(9)) if (kid !== null && kid !== undefined) el.append(kid);
  return el;
}
function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); }
function into(sel, ...kids) { const el = $(sel); clear(el); el.append(...kids.flat(9).filter((k) => k !== null && k !== undefined)); return el; }

// ---------- Playground ----------
const PAGES = {
  "login:101": ["Login", () => G.devPage(101, "login")],
  "signup:201": ["Signup", () => G.devPage(201, "signup")],
  "checkout:301": ["Checkout", () => G.devPage(301, "checkout")],
  "search:401": ["Search with three identical Add buttons", () => G.devPage(401, "search")],
  "tabs:5200": ["Held-out: tabs that reveal a form", () => G.heldPage(5200, "tabs")],
  "hard:5400": ["Held-out: select in a label, radios, disabled button", () => G.heldPage(5400, "hard")],
  "login:101n": ["Login, noisy: a cookie banner appears after your first action", () => G.devPage(101, "login", true)],
  "signup:201n": ["Signup, noisy: a cookie banner appears after your first action", () => G.devPage(201, "signup", true)],
};
const STRATS = { positional: "Policy: numbers from one snapshot", stable: "Policy: stable ids from one snapshot", resnap: "Policy: re-read before every step" };
const P = { key: "login:101", strat: "positional", task: null, page: null, log: [] };

function pretty(html) { return html.replace(/></g, ">\n<"); }
function reset() {
  P.task = PAGES[P.key][1](); P.page = new Page(P.task.html, { lateBanner: P.task.lateBanner }); P.log = [];
  $("#p-select").value = P.key; $("#s-select").value = P.strat; msg("");
  into("#source", document.createTextNode(pretty(P.task.html)));
  draw();
}
function msg(t) { $("#msg").textContent = t; }
function draw() {
  const s = P.page.snap({ ids: $("#c-ids").checked });
  into("#snap", document.createTextNode(s.text));
  into("#log", document.createTextNode(P.log.join("\n")));
  const pg = P.page;
  into("#status", h("span", { class: "chip", text: `${s.items.length} elements` }), h("span", { class: "chip", text: `${pg.clicks.length} actions` }),
    h("span", { class: "chip", text: `${pg.errors.length} errors` }), h("span", { class: "chip", text: pg.submitted.length ? `submitted ${pg.submitted.join(", ")}` : "not submitted" }));
}
function target(tok) {
  const live = P.page.snap({ ids: true });
  if (tok.startsWith("~")) return resolve(live, tok.slice(1));
  return /^\d+$/.test(tok) ? live.items[Number(tok) - 1] || null : null;
}
function send() {
  const raw = $("#cmd").value.trim(); if (!raw) return;
  const [c, tok, ...rest] = raw.split(/\s+/); const pg = P.page;
  if (!["type", "check", "select", "click"].includes(c) || !tok) return msg("use: type N text | check N | select N option | click N (N is a number or ~id)");
  const item = target(tok); let ok;
  if (c === "type") ok = pg.type(item && item.node, rest.join(" "));
  else if (c === "check") ok = pg.check(item && item.node, true);
  else if (c === "select") ok = pg.select(item && item.node, rest.join(" "));
  else ok = pg.click(item && item.node);
  P.log.push(`${raw}  ->  ${item ? `${item.role} "${item.name}"` : "no such element"}${ok ? "" : "  (failed)"}`);
  msg(""); $("#cmd").value = ""; draw();
}
function runPolicy() {
  reset();
  const r = runTask(P.task, P.strat);
  P.page = r.page; P.log = [`policy ${P.strat}: ${r.ok ? "succeeded" : "failed"}, ${r.wrong} wrong-element actions, ${r.unresolved} unresolved, ${r.snapshots} snapshots read, ${r.chars} characters read`];
  msg(r.ok ? "the policy completed the task" : "the policy failed"); draw();
}
function initPlay() {
  const p = $("#p-select"); for (const [k, [label]] of Object.entries(PAGES)) p.append(h("option", { value: k, text: label }));
  const s = $("#s-select"); for (const [k, label] of Object.entries(STRATS)) s.append(h("option", { value: k, text: label }));
  p.addEventListener("change", () => { P.key = p.value; reset(); setHash(); });
  s.addEventListener("change", () => { P.strat = s.value; setHash(); });
  $("#b-reset").addEventListener("click", reset); $("#b-policy").addEventListener("click", runPolicy); $("#b-send").addEventListener("click", send);
  $("#c-ids").addEventListener("change", draw);
  $("#cmd").addEventListener("keydown", (e) => { if (e.key === "Enter") send(); });
}

// ---------- Results ----------
function results() {
  const sets = E.sets(), all = [...sets.dev, ...sets.held, ...sets.devNoisy, ...sets.heldNoisy];
  const row = (cells, cls) => h("tr", {}, cells.map((c, i) => h("td", { class: i === cells.length - 1 && cls ? cls : "", text: String(c) })));
  const table = (title, head, rows, note) => [h("h2", { text: title }), h("div", { class: "table-scroll" }, h("table", {}, h("thead", {}, h("tr", {}, head.map((t) => h("th", { text: t })))), h("tbody", {}, rows))), note ? h("p", { class: "fine", text: note }) : null];
  const out = [];
  const LABELS = [["Dev", "dev"], ["Held-out", "held"], ["Dev, noisy", "devNoisy"], ["Held-out, noisy", "heldNoisy"]];
  // 1 coverage
  const cov = []; 
  for (const [label, k] of LABELS) { const c = E.coverage(sets[k]); cov.push(row([label, "indexer", c.pages, c.truth, c.tp, c.fp, c.fn, c.nameBad], c.fp || c.fn || c.nameBad ? "fail" : "pass")); }
  const v1 = E.coverage(all, { noVisibility: true }), v2 = E.coverage(all, { nativeOnly: true });
  cov.push(row(["All four", "visibility rules off", v1.pages, v1.truth, v1.tp, v1.fp, v1.fn, v1.nameBad]), row(["All four", "native controls only", v2.pages, v2.truth, v2.tp, v2.fp, v2.fn, v2.nameBad]));
  out.push(...table("1. Coverage and names against the generator's truth", ["Set", "Variant", "Pages", "Intended controls", "Indexed correctly", "Indexed but not intended", "Missed", "Wrong names"], cov,
    "Indexed but not intended means a trap got a number. Missed means an intended visible control got none. The clean sets agree perfectly because the generators and the indexer were written by the same person; the two switched-off variants show the check can fail."));
  // 2 cost
  const cs = LABELS.map(([label, k]) => { const c = E.cost(sets[k]); return row([label, c.pages, c.html, c.text, (c.html / c.text).toFixed(1) + "x"]); });
  out.push(...table("2. Size of what the model reads", ["Set", "Pages", "Mean characters of HTML", "Mean characters of snapshot", "Ratio"], cs, "Mostly by construction: a list of named controls is shorter than the markup around them."));
  // 3 strategies
  const srows = [];
  for (const [label, k] of LABELS) for (const [name, s, o] of E.STRATEGIES) { const r = E.strategies(sets[k], s, o); srows.push(row([label, name, r.n, `${r.ok}/${r.n}`, r.wrong, r.unresolved, r.snapshots, r.chars])); }
  out.push(...table("3. A scripted policy fills and submits forms using only the snapshot text", ["Set", "Strategy", "Pages", "Task done", "Wrong-element actions", "Unresolved", "Snapshots read", "Mean characters read"], srows,
    "On the noisy pages a cookie banner appears after the first action and every position shifts by one. Positional numbers then hit the wrong element. Stable ids and re-reading both succeed, and re-reading costs about six times the characters. The variant without the repeat counter fails on pages with identical names (three Add buttons, several Remove buttons)."));
  // 4 ids
  const u1 = E.idUniqueness(all), u2 = E.idUniqueness(all, { noNth: true });
  out.push(...table("4. Stable ids are unique inside a snapshot", ["Variant", "Pages", "Pages with a duplicate id"], [row(["Role, name and repeat counter", u1.pages, u1.withDuplicates], u1.withDuplicates ? "fail" : "pass"), row(["Without the repeat counter", u2.pages, u2.withDuplicates])]));
  // 5 limit
  const l = E.limits();
  out.push(...table("5. Known limit: traps that need a layout engine", ["Pages", "Intended controls", "Indexed correctly", "Indexed but not intended", "Missed"], [row([l.pages, l.truth, l.tp, l.fp, l.fn])],
    "Each page has an opacity:0 input, an off-screen link and a zero-size button. The indexer has no layout, so it lists all three. This is locked as a documented failure."));
  into("#results-grid", out);
}

// ---------- routing: #play/<page>/<strategy>, #results, #method ----------
function setHash() { if (!location.hash || location.hash.startsWith("#play")) history.replaceState(null, "", `#play/${P.key}/${P.strat}`); }
function route() {
  const [tab, arg, st] = (location.hash.slice(1) || "play").split("/");
  const name = ["play", "results", "method"].includes(tab) ? tab : "play";
  if (name === "play" && ((arg && PAGES[arg] && arg !== P.key) || (st && STRATS[st] && st !== P.strat))) { if (arg && PAGES[arg]) P.key = arg; if (st && STRATS[st]) P.strat = st; reset(); }
  for (const a of document.querySelectorAll("nav .tab")) a.classList.toggle("on", a.dataset.tab === name);
  for (const s of document.querySelectorAll(".panel")) s.classList.toggle("hidden", s.id !== `tab-${name}`);
}
{ const [t, k, s] = location.hash.slice(1).split("/"); if (t === "play") { if (PAGES[k]) P.key = k; if (STRATS[s]) P.strat = s; } }
initPlay();
results();
reset();
addEventListener("hashchange", route);
route();
