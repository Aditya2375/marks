// A scripted policy that reads only the snapshot text (never the page), finds controls by their names, and acts by number or id.
import { Page } from "./sim.js";
import { resolve } from "./index.js";

const LINE = /^\[(\d+)\] (\S+) "(.*?)"(?= \(| value=| options:| ->|  ~|$)(.*)$/;
export function parseSnapshot(text) {
  const out = [];
  for (const l of text.split("\n")) { const m = LINE.exec(l); if (m) { const id = /  ~(\S+)$/.exec(m[4]); out.push({ n: Number(m[1]), role: m[2], name: m[3], id: id ? id[1] : null }); } }
  return out;
}
const ROLES = { type: ["textbox"], check: ["checkbox", "radio", "switch"], select: ["combobox"], click: ["button", "link", "tab", "menuitem"] };
export function plan(text, step) {
  const hits = parseSnapshot(text).filter((x) => x.name.toLowerCase() === step.label.toLowerCase() && ROLES[step.k].includes(x.role));
  return hits[step.nth || 0] || null;
}

function act(pg, node, s) {
  if (s.k === "type") return pg.type(node, s.value);
  if (s.k === "check") return pg.check(node, true);
  if (s.k === "select") return pg.select(node, s.option);
  return pg.click(node);
}

// strategies: positional (numbers from one snapshot, reused after the page changed), stable (ids from one snapshot, resolved on the live page),
// resnap (a fresh snapshot is read before every step)
export function runTask(t, strategy, opts = {}) {
  const pg = new Page(t.html, { lateBanner: t.lateBanner }); const st = { chars: 0, wrong: 0, unresolved: 0, snapshots: 0 };
  const so = { ids: true, ...opts };
  const read = () => { const s = pg.snap(so); st.chars += s.text.length; st.snapshots++; return s; };
  for (const phase of t.phases) {
    const first = read();
    const planned = phase.map((s) => plan(first.text, s));
    phase.forEach((s, i) => {
      let ref = planned[i];
      if (strategy === "resnap" && i > 0) ref = plan(read().text, s);
      const live = pg.snap(so);
      const item = !ref ? null : strategy === "stable" ? resolve(live, ref.id) : live.items[ref.n - 1];
      if (!item) st.unresolved++;
      else if (item.node.attrs["data-t"] !== s.tid) st.wrong++;
      act(pg, item ? item.node : null, s);
    });
  }
  return { ...st, ok: succeeded(pg, t), htmlChars: t.html.length, page: pg };
}

export function succeeded(pg, t) {
  let needsSubmit = false;
  for (const s of t.phases.flat()) {
    const n = pg.find(s.tid); if (!n) return false;
    if (s.k === "type" && pg.value(n) !== s.value) return false;
    if (s.k === "check" && !pg.checked(n)) return false;
    if (s.k === "select" && pg.selected(n) !== s.option) return false;
    if (s.k === "click") { if (s.tid === "submit") needsSubmit = true; else if (!pg.clicks.includes(s.tid)) return false; }
  }
  return !needsSubmit || pg.submitted.length > 0;
}
