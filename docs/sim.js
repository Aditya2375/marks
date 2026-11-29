// A tiny page simulator: typing, checking, selecting and clicking on a parsed page. Behaviour comes from data attributes
// that the page generators write; there is no JavaScript and no real browser.
import { parseHTML, walk, byId, remove } from "./html.js";
import { snapshot, isVisible, roleOf } from "./index.js";

const BANNER = '<div role="region" data-banner="1"><span>We use cookies</span><button data-dismiss="1" data-t="x:Accept cookies" data-n="Accept cookies">Accept cookies</button></div>';

export class Page {
  constructor(html, { lateBanner = false } = {}) {
    this.root = parseHTML(html); this.late = lateBanner; this.acted = false;
    this.submitted = []; this.errors = []; this.visited = []; this.clicks = [];
  }
  snap(opts) { return snapshot(this.root, opts); }
  find(sel) { for (const n of walk(this.root)) if (n.attrs && n.attrs["data-t"] === sel) return n; return null; }
  afterAction() { if (this.late && !this.acted) { this.acted = true; this.insertBanner(); } this.acted = true; }
  insertBanner() {
    const body = [...walk(this.root)].find((n) => n.tag === "body") || this.root;
    const frag = parseHTML(BANNER).kids[0]; frag.parent = body; body.kids.unshift(frag);
  }
  // each action takes a snapshot item's node and returns false when the element cannot take it
  type(node, text) {
    const ok = node && node.tag !== "#root" && roleOf(node) === "textbox" && !("disabled" in node.attrs);
    this.clicks.push(node && node.attrs["data-t"] || "?");
    if (ok) node.attrs.value = text; else this.errors.push("type on a non-textbox");
    this.afterAction(); return ok;
  }
  check(node, on = true) {
    const ok = node && ["checkbox", "radio", "switch"].includes(roleOf(node)) && !("disabled" in node.attrs);
    this.clicks.push(node && node.attrs["data-t"] || "?");
    if (ok) { if (on) node.attrs.checked = ""; else delete node.attrs.checked; } else this.errors.push("check on a non-checkbox");
    this.afterAction(); return ok;
  }
  select(node, option) {
    const ok = node && node.tag === "select" && !("disabled" in node.attrs);
    this.clicks.push(node && node.attrs["data-t"] || "?");
    if (!ok) { this.errors.push("select on a non-select"); this.afterAction(); return false; }
    const opts = [...walk(node)].filter((k) => k.tag === "option"); let hit = false;
    for (const o of opts) { const t = o.kids.map((k) => k.text || "").join("").trim(); if (t === option) { o.attrs.selected = ""; hit = true; } else delete o.attrs.selected; }
    if (!hit) this.errors.push("no such option");
    this.afterAction(); return hit;
  }
  click(node) {
    this.clicks.push(node && node.attrs["data-t"] || "?");
    if (!node) { this.errors.push("click on nothing"); this.afterAction(); return false; }
    const a = node.attrs;
    if ("disabled" in a) { this.errors.push("click on a disabled element"); this.afterAction(); return false; }
    if ("data-dismiss" in a) { for (let p = node.parent; p; p = p.parent) if (p.attrs && p.attrs["data-banner"]) { remove(p); break; } }
    if (a["data-reveal"]) { const t = byId(this.root, a["data-reveal"]); if (t) { if ("hidden" in t.attrs) delete t.attrs.hidden; else t.attrs.hidden = ""; } }
    if (["checkbox", "radio"].includes(roleOf(node)) && node.tag !== "input") { if ("checked" in a) delete a.checked; else a.checked = ""; }
    if (node.tag === "a" && a.href) this.visited.push(a.href);
    if ((node.tag === "button" && (a.type || "submit") === "submit") || (node.tag === "input" && (a.type || "") === "submit") || "data-submit" in a) this.submit(node);
    this.afterAction(); return true;
  }
  submit(node) {
    let form = null; for (let p = node.parent; p; p = p.parent) if (p.tag === "form") { form = p; break; }
    if (!form) return;
    for (const c of walk(form)) {
      if (!c.attrs || !("required" in c.attrs) || !isVisible(c)) continue;
      const r = roleOf(c);
      const empty = r === "checkbox" ? !("checked" in c.attrs) : r === "combobox" ? ![...walk(c)].some((o) => o.tag === "option" && "selected" in o.attrs) : !(c.attrs.value || "").trim();
      if (empty) { this.errors.push("validation: a required field is empty"); return; }
    }
    this.submitted.push(form.attrs.id || "form");
  }
  value(node) { return node.attrs.value || ""; }
  checked(node) { return "checked" in node.attrs; }
  selected(node) { const o = [...walk(node)].find((k) => k.tag === "option" && "selected" in k.attrs); return o ? o.kids.map((k) => k.text || "").join("").trim() : ""; }
}
