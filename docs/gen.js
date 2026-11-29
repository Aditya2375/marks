// Page generators. Every intended control carries data-t (truth id) and data-n (intended accessible name); the indexer never reads them.
export function rng(seed) { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
const pick = (r, xs) => xs[Math.floor(r() * xs.length)];
const esc = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

let uid = 0;
const T = (t, n) => `data-t="${esc(t)}" data-n="${esc(n)}"`;

// ----- controls -----
function textField(r, label, style, o = {}) {
  const id = `f${++uid}`, req = o.required ? " required" : "", ty = o.type || "text", t = T("f:" + label, label);
  switch (style) {
    case "for": return `<div><label for="${id}">${esc(label)}</label><input id="${id}" type="${ty}"${req} ${t}></div>`;
    case "wrap": return `<div><label>${esc(label)} <input type="${ty}"${req} ${t}></label></div>`;
    case "aria": return `<div><input type="${ty}" aria-label="${esc(label)}"${req} ${t}></div>`;
    case "ph": return `<div><input type="${ty}" placeholder="${esc(label)}"${req} ${t}></div>`;
    case "lby": return `<div><span id="l${id}">${esc(label)}</span><input type="${ty}" aria-labelledby="l${id}"${req} ${t}></div>`;
    case "span": return `<div><label><span>${esc(label)}</span><input type="${ty}"${req} ${t}></label></div>`;
    case "row": return `<tr><td><label for="${id}">${esc(label)}</label></td><td><input id="${id}" type="${ty}"${req} ${t}></td></tr>`;
    default: throw new Error("style " + style);
  }
}
function checkField(r, label, style, o = {}) {
  const id = `c${++uid}`, req = o.required ? " required" : "", t = T("f:" + label, label);
  switch (style) {
    case "for": return `<div><input id="${id}" type="checkbox"${req} ${t}><label for="${id}">${esc(label)}</label></div>`;
    case "wrap": return `<div><label><input type="checkbox"${req} ${t}> ${esc(label)}</label></div>`;
    case "aria": return `<div><input type="checkbox" aria-label="${esc(label)}"${req} ${t}></div>`;
    case "custom": return `<div><div role="checkbox" tabindex="0" aria-checked="false"${req} ${t}>${esc(label)}</div></div>`;
    case "row": return `<tr><td></td><td><label><input type="checkbox"${req} ${t}> ${esc(label)}</label></td></tr>`;
    default: return checkField(r, label, "for", o);
  }
}
function selectField(r, label, options, style, o = {}) {
  const id = `s${++uid}`, req = o.required ? " required" : "", t = T("f:" + label, label);
  const opts = `<option>Choose...</option>` + options.map((x) => `<option>${esc(x)}</option>`).join("");
  if (style === "aria") return `<div><select aria-label="${esc(label)}"${req} ${t}>${opts}</select></div>`;
  if (style === "row") return `<tr><td><label for="${id}">${esc(label)}</label></td><td><select id="${id}"${req} ${t}>${opts}</select></td></tr>`;
  return `<div><label for="${id}">${esc(label)}</label><select id="${id}"${req} ${t}>${opts}</select></div>`;
}
const submitBtn = (r, label, style) => style === "input" ? `<input type="submit" value="${esc(label)}" ${T("submit", label)}>` : style === "custom" ? `<div role="button" tabindex="0" data-submit="1" ${T("submit", label)}>${esc(label)}</div>` : `<button type="submit" ${T("submit", label)}>${esc(label)}</button>`;

// ----- traps and noise -----
const TRAPS = [
  () => `<button hidden>Ghost action</button>`,
  () => `<a href="/old" style="display: none">Old link</a>`,
  () => `<div aria-hidden="true"><button>Close dialog</button></div>`,
  () => `<input type="hidden" name="csrf" value="x">`,
  () => `<input style="visibility:hidden" aria-label="Leave empty">`,
  () => `<div hidden><input aria-label="Promo code"><button>Apply</button></div>`,
  () => `<span class="btn">Click me</span>`,
  () => `<a>Anchor without a link</a>`,
  () => `<div tabindex="-1">Skip target</div>`,
  () => `<div style="display:none"><a href="/legal">Legal</a></div>`,
];
const traps = (r, k) => Array.from({ length: k }, () => pick(r, TRAPS)()).join("\n");
const nav = () => `<nav><a href="/home" ${T("x:Home", "Home")}>Home</a><a href="/help" ${T("x:Help", "Help")}>Help</a></nav>`;
const footer = () => `<footer><a href="/privacy" ${T("x:Privacy", "Privacy")}>Privacy</a></footer>`;
const bannerHtml = () => `<div role="region" data-banner="1"><span>We use cookies</span><button data-dismiss="1" ${T("x:Accept cookies", "Accept cookies")}>Accept cookies</button></div>`;

function shell(r, body, { noisy, banner }) {
  return `<html><body>${banner ? bannerHtml() : ""}<header>${nav()}</header><main>${traps(r, noisy ? 5 : 2)}${body}</main>${footer()}</body></html>`;
}

// ----- tasks -----
const word = (r) => pick(r, ["alpha", "mango", "river", "ember", "cobalt", "plume", "quartz", "tundra"]);
const step = {
  type: (label, value) => ({ k: "type", label, value, tid: "f:" + label }),
  check: (label) => ({ k: "check", label, tid: "f:" + label }),
  select: (label, option) => ({ k: "select", label, option, tid: "f:" + label }),
  click: (label, tid, nth = 0) => ({ k: "click", label, nth, tid }),
};

const DEV_STYLES = ["for", "wrap", "aria", "ph", "lby"];
const DEV = {
  login: (r, o) => {
    const st = () => pick(r, DEV_STYLES), f = ["Email", "Password"];
    const body = `<form id="login">${textField(r, "Email", st(), { required: true })}${textField(r, "Password", st(), { required: true, type: "password" })}${checkField(r, "Remember me", pick(r, ["for", "wrap", "aria"]))}${submitBtn(r, "Sign in", pick(r, ["button", "input"]))}</form>`;
    return { body, phases: [[step.type("Email", `${word(r)}@example.test`), step.type("Password", word(r) + "123"), step.check("Remember me"), step.click("Sign in", "submit")]] };
  },
  signup: (r) => {
    const st = () => pick(r, DEV_STYLES);
    const body = `<form id="signup">${textField(r, "Full name", st(), { required: true })}${textField(r, "Email", st(), { required: true })}${textField(r, "Password", st(), { required: true, type: "password" })}${selectField(r, "Country", ["India", "Norway", "Chile", "Japan"], pick(r, ["for", "aria"]), { required: true })}${checkField(r, "I accept the terms", pick(r, ["for", "wrap"]), { required: true })}${submitBtn(r, "Create account", "button")}</form>`;
    return { body, phases: [[step.type("Full name", "Ada " + word(r)), step.type("Email", `${word(r)}@example.test`), step.type("Password", word(r) + "456"), step.select("Country", pick(r, ["India", "Norway", "Chile", "Japan"])), step.check("I accept the terms"), step.click("Create account", "submit")]] };
  },
  checkout: (r) => {
    const st = () => pick(r, DEV_STYLES);
    const body = `<form id="checkout">${textField(r, "Name on order", st(), { required: true })}${textField(r, "Delivery address", st(), { required: true })}${textField(r, "Postal code", st(), { required: true })}${selectField(r, "Shipping speed", ["Standard", "Express", "Overnight"], "for", { required: true })}${checkField(r, "Gift wrap", pick(r, ["for", "wrap", "aria"]))}${submitBtn(r, "Pay now", pick(r, ["button", "input"]))}</form>`;
    return { body, phases: [[step.type("Name on order", "Ada " + word(r)), step.type("Delivery address", "12 " + word(r) + " Lane"), step.type("Postal code", String(10000 + Math.floor(r() * 80000))), step.select("Shipping speed", pick(r, ["Standard", "Express", "Overnight"])), step.check("Gift wrap"), step.click("Pay now", "submit")]] };
  },
  search: (r) => {
    const st = () => pick(r, DEV_STYLES);
    const adds = [1, 2, 3].map((i) => `<li>Item ${i} <button ${T("r" + i, "Add")}>Add</button></li>`).join("");
    const body = `<form id="search">${textField(r, "Search query", st(), {})}${selectField(r, "Category", ["Books", "Games", "Tools"], "for", {})}${checkField(r, "In stock only", "wrap")}${submitBtn(r, "Search", "button")}</form><ul>${adds}</ul>`;
    const nth = Math.floor(r() * 3);
    return { body, phases: [[step.type("Search query", word(r)), step.select("Category", pick(r, ["Books", "Games", "Tools"])), step.check("In stock only"), step.click("Search", "submit"), step.click("Add", "r" + (nth + 1), nth)]] };
  },
};
const HELD = {
  table: (r) => {
    const ty = ["row", "row"];
    const body = `<form id="tbl"><table>${textField(r, "Company", "row", { required: true })}${textField(r, "Work email", "row", { required: true })}${selectField(r, "Team size", ["1-10", "11-50", "51+"], "row", { required: true })}${checkField(r, "Send me updates", "row")}</table>${submitBtn(r, "Request access", "button")}</form>`;
    return { body, phases: [[step.type("Company", "Acme " + word(r)), step.type("Work email", `${word(r)}@example.test`), step.select("Team size", pick(r, ["1-10", "11-50", "51+"])), step.check("Send me updates"), step.click("Request access", "submit")]] };
  },
  custom: (r) => {
    const body = `<form id="cust">${textField(r, "Nickname", "span", { required: true })}${checkField(r, "Notify me", "custom")}${checkField(r, "Share usage data", "custom")}${submitBtn(r, "Save settings", "custom")}</form>`;
    return { body, phases: [[step.type("Nickname", word(r)), step.check("Notify me"), step.check("Share usage data"), step.click("Save settings", "submit")]] };
  },
  tabs: (r) => {
    const body = `<div role="tablist"><div role="tab" tabindex="0" data-reveal="p1" ${T("tab:Account", "Account")}>Account</div><div role="tab" tabindex="0" data-reveal="p2" ${T("tab:Billing", "Billing")}>Billing</div></div><div id="p1" hidden></div><form id="bill"><div id="p2" hidden>${textField(r, "Billing name", "span", { required: true })}${textField(r, "Billing email", "for", { required: true })}${submitBtn(r, "Save billing", "button")}</div></form>`;
    return { body, phases: [[step.click("Billing", "tab:Billing")], [step.type("Billing name", "Ada " + word(r)), step.type("Billing email", `${word(r)}@example.test`), step.click("Save billing", "submit")]] };
  },
  list: (r) => {
    const n = 4 + Math.floor(r() * 3), rows = Array.from({ length: n }, (_, i) => `<li><span>Row ${i + 1}</span> <button ${T("r" + (i + 1), "Remove")}>Remove</button> <button ${T("k" + (i + 1), "Keep")}>Keep</button></li>`).join("");
    const nth = 1 + Math.floor(r() * (n - 1));
    const body = `<form id="list"><ul>${rows}</ul>${textField(r, "Reason", "ph", { required: true })}${submitBtn(r, "Confirm", "button")}</form>`;
    return { body, phases: [[step.click("Remove", "r" + (nth + 1), nth), step.click("Keep", "k1", 0), step.type("Reason", word(r)), step.click("Confirm", "submit")]] };
  },
  hard: (r) => {
    const sel = `<div><label>Plan <select required ${T("f:Plan", "Plan")}><option>Choose...</option><option>Free</option><option>Pro</option></select></label></div>`;
    const radios = ["Small", "Large"].map((x) => `<label><input type="radio" name="size" ${T("f:" + x, x)}> ${x}</label>`).join("");
    const body = `<form id="hard"><a href="/cart" ${T("x:Cart", "Cart")}><img src="c.png" alt="Cart"></a>${sel}<div>${radios}</div>${textField(r, "Notes", "span", {})}<button type="button" disabled ${T("x:Archive", "Archive")}>Archive</button>${submitBtn(r, "Confirm", "button")}</form>`;
    return { body, phases: [[step.select("Plan", pick(r, ["Free", "Pro"])), step.check("Small"), step.type("Notes", word(r)), step.click("Confirm", "submit")]] };
  },
};

function build(seed, family, fam, { noisy }) {
  uid = 0;
  const r = rng(seed * 2654435761 + 17);
  const { body, phases } = fam[family](r);
  const banner = noisy ? false : r() < 0.5;
  return { id: `${family}:${seed}`, family, noisy, html: shell(r, body, { noisy, banner }), phases, lateBanner: noisy };
}
export const DEV_FAMILIES = Object.keys(DEV), HELD_FAMILIES = Object.keys(HELD);
export const devPage = (seed, family, noisy = false) => build(seed, family, DEV, { noisy });
export const heldPage = (seed, family, noisy = false) => build(seed, family, HELD, { noisy });
export const devPages = (noisy = false) => DEV_FAMILIES.flatMap((f, fi) => Array.from({ length: 8 }, (_, i) => devPage(100 * (fi + 1) + i, f, noisy)));
export const heldPages = (noisy = false) => HELD_FAMILIES.flatMap((f, fi) => Array.from({ length: 8 }, (_, i) => heldPage(5000 + 100 * fi + i, f, noisy)));

// pages with traps that need a layout engine to see (opacity, off-screen, zero size): a documented limit of the indexer
export const limitPages = () => devPages(false).slice(0, 16).map((p) => ({ ...p, id: "limit:" + p.id, html: p.html.replace("</main>", `<input aria-label="Website" style="opacity:0;position:absolute"><a href="/skip" style="position:absolute;left:-9999px">Skip</a><button style="width:0;height:0;overflow:hidden">Tiny</button></main>`) }));
