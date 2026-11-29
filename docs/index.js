// The indexer: a page becomes a numbered list of visible, interactive elements with a role, a name and a state.
import { walk, byId, textOf } from "./html.js";

const ROLE_INTERACTIVE = new Set(["button", "link", "checkbox", "radio", "tab", "menuitem", "switch", "textbox", "combobox"]);
const INPUT_ROLE = { checkbox: "checkbox", radio: "radio", submit: "button", button: "button", reset: "button", image: "button" };
const SECTIONS = new Set(["nav", "form", "dialog", "header", "footer", "main", "aside"]);

function hiddenSelf(n) {
  const a = n.attrs; if (!a) return false;
  if ("hidden" in a) return true;
  if (a["aria-hidden"] === "true") return true;
  if (n.tag === "input" && (a.type || "text").toLowerCase() === "hidden") return true;
  const st = a.style || "";
  return /display\s*:\s*none/i.test(st) || /visibility\s*:\s*hidden/i.test(st);
}
export function isVisible(n) { for (let p = n; p && p.tag !== "#root"; p = p.parent) if (hiddenSelf(p)) return false; return true; }

export function roleOf(n) {
  const a = n.attrs, t = n.tag;
  if (a.role) return a.role.toLowerCase();
  if (t === "a") return "link"; if (t === "button") return "button"; if (t === "select") return "combobox"; if (t === "textarea") return "textbox";
  if (t === "input") { const ty = (a.type || "text").toLowerCase(); return INPUT_ROLE[ty] || "textbox"; }
  return "";
}
export function isInteractive(n, o = {}) {
  const a = n.attrs, t = n.tag; if (!a) return false;
  if (t === "a") return "href" in a;
  if (["button", "select", "textarea"].includes(t)) return true;
  if (t === "input") return (a.type || "text").toLowerCase() !== "hidden";
  if (o.nativeOnly) return false;
  if (a.role && ROLE_INTERACTIVE.has(a.role.toLowerCase())) return true;
  if ("tabindex" in a && Number(a.tabindex) >= 0) return true;
  if ("onclick" in a || "data-onclick" in a) return true;
  return a.contenteditable === "" || a.contenteditable === "true";
}

// text of a wrapping label without the text of the controls inside it (a select would add all its options)
function labelText(n) {
  if (n.tag === "#text") return n.text;
  if (["select", "textarea", "input", "button", "option"].includes(n.tag)) return "";
  return (n.kids || []).map(labelText).join(" ");
}
const norm = (s) => s.replace(/\s+/g, " ").trim();
export function nameOf(n, root) {
  const a = n.attrs;
  if (a["aria-label"]) return norm(a["aria-label"]);
  if (a["aria-labelledby"]) { const s = a["aria-labelledby"].split(/\s+/).map((id) => { const e = byId(root, id); return e ? textOf(e) : ""; }).join(" "); if (norm(s)) return norm(s); }
  if (a.id) for (const l of walk(root)) if (l.tag === "label" && l.attrs.for === a.id) { const s = textOf(l); if (s) return norm(s); }
  if (["input", "select", "textarea"].includes(n.tag)) {
    for (let p = n.parent; p; p = p.parent) if (p.tag === "label") { const own = labelText(p); if (own) return norm(own); }
    const ty = (a.type || "text").toLowerCase();
    if (n.tag === "input" && ["submit", "button", "reset"].includes(ty) && a.value) return norm(a.value);
    if (n.tag === "input" && ty === "image" && a.alt) return norm(a.alt);
    if (a.placeholder) return norm(a.placeholder);
    return a.title ? norm(a.title) : "";
  }
  let s = textOf(n);
  if (!s) for (const k of walk(n)) if (k.tag === "img" && k.attrs.alt) { s = k.attrs.alt; break; }
  return norm(s || a.title || "");
}

function stateOf(n) {
  const a = n.attrs, st = [];
  if ("checked" in a || a["aria-checked"] === "true") st.push("checked");
  if ("disabled" in a) st.push("disabled");
  if ("required" in a) st.push("required");
  if (a["aria-expanded"]) st.push(a["aria-expanded"] === "true" ? "expanded" : "collapsed");
  return st;
}
function optionsOf(n) { return n.tag === "select" ? [...walk(n)].filter((k) => k.tag === "option").map((k) => textOf(k)) : null; }
function sectionOf(n) {
  for (let p = n.parent; p; p = p.parent) if (SECTIONS.has(p.tag)) return p.attrs["aria-label"] ? `${p.tag} ${p.attrs["aria-label"]}` : p.tag;
  if (n.parent) for (let p = n.parent; p; p = p.parent) if (p.attrs && p.attrs.role === "region") return "region";
  return "page";
}
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h.toString(36).slice(-5); };

// opts: noVisibility (mutant), nativeOnly (mutant: only native controls), noNth (mutant: stable id without the repeat counter)
export function snapshot(root, opts = {}) {
  const items = []; const seen = new Map();
  for (const n of walk(root)) {
    if (!n.attrs || n.tag === "#root") continue;
    if (!isInteractive(n, opts)) continue;
    if (!opts.noVisibility && !isVisible(n)) continue;
    const role = roleOf(n) || n.tag, name = nameOf(n, root);
    const fp = hash(`${role}|${name.toLowerCase()}`);
    const k = seen.get(fp) || 0; seen.set(fp, k + 1);
    items.push({ n: items.length + 1, node: n, role, name, state: stateOf(n), options: optionsOf(n), section: sectionOf(n), id: `${fp}${opts.noNth ? "" : "." + k}` });
  }
  return { items, text: serialise(items, opts) };
}

export function serialise(items, opts = {}) {
  const out = []; let sec = null;
  for (const it of items) {
    if (it.section !== sec) { sec = it.section; out.push(`# ${sec}`); }
    const a = it.node.attrs; let line = `[${it.n}] ${it.role} "${it.name.length > 60 ? it.name.slice(0, 57) + "..." : it.name}"`;
    if (it.state.length) line += ` (${it.state.join(", ")})`;
    if (it.role === "textbox" && a.value) line += ` value="${a.value.slice(0, 30)}"`;
    if (it.options) { const sel = it.options.find((o, i) => it.node.kids.some((k) => k.tag === "option" && "selected" in k.attrs && k.kids.length && textOf(k) === o)); line += ` options: ${it.options.slice(0, 6).join(" | ")}${it.options.length > 6 ? ` | +${it.options.length - 6} more` : ""}${sel ? ` selected: ${sel}` : ""}`; }
    if (it.role === "link" && a.href) line += ` -> ${a.href.slice(0, 40)}`;
    if (opts.ids) line += `  ~${it.id}`;
    out.push(line);
  }
  return out.join("\n");
}

// find the item with this stable id in a (possibly newer) snapshot
export const resolve = (snap, id) => snap.items.find((it) => it.id === id) || null;
