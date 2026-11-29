// Every number on the Results tab comes from these functions, run in the browser and in Node.
import { devPages, heldPages, limitPages } from "./gen.js";
import { parseHTML, walk } from "./html.js";
import { snapshot } from "./index.js";
import { runTask } from "./policy.js";

export const sets = () => ({ dev: devPages(false), held: heldPages(false), devNoisy: devPages(true), heldNoisy: heldPages(true) });

// 1 + 2: coverage and names against the generator's truth
export function coverage(pages, opts = {}) {
  const a = { pages: pages.length, truth: 0, indexed: 0, tp: 0, fp: 0, fn: 0, nameBad: 0 };
  for (const p of pages) {
    const root = parseHTML(p.html), snap = snapshot(root, opts);
    // truth: tagged controls that the generator did not put in a hidden panel
    const truth = new Set([...walk(root)].filter((n) => n.attrs && n.attrs["data-t"] && !hiddenByGenerator(n)));
    const got = new Set(snap.items.map((i) => i.node));
    a.truth += truth.size; a.indexed += got.size;
    for (const n of got) truth.has(n) ? a.tp++ : a.fp++;
    for (const n of truth) if (!got.has(n)) a.fn++;
    for (const i of snap.items) if (truth.has(i.node) && i.name !== i.node.attrs["data-n"]) a.nameBad++;
  }
  return a;
}
function hiddenByGenerator(n) { for (let p = n; p; p = p.parent) if (p.attrs && "hidden" in p.attrs) return true; return false; }

// 3: size of the snapshot against the raw HTML
export function cost(pages) {
  let html = 0, text = 0;
  for (const p of pages) { html += p.html.length; text += snapshot(parseHTML(p.html)).text.length; }
  return { pages: pages.length, html: Math.round(html / pages.length), text: Math.round(text / pages.length) };
}

// 4: the scripted policy under three strategies
export function strategies(pages, strategy, opts = {}) {
  const a = { n: pages.length, ok: 0, wrong: 0, unresolved: 0, chars: 0, snapshots: 0 };
  for (const p of pages) { const r = runTask(p, strategy, opts); a.ok += r.ok; a.wrong += r.wrong; a.unresolved += r.unresolved; a.chars += r.chars; a.snapshots += r.snapshots; }
  return { n: a.n, ok: a.ok, wrong: a.wrong, unresolved: a.unresolved, chars: Math.round(a.chars / a.n), snapshots: Math.round((a.snapshots / a.n) * 10) / 10 };
}
export const STRATEGIES = [["positional", "positional", {}], ["stable ids", "stable", {}], ["re-read before every step", "resnap", {}], ["stable ids without the repeat counter", "stable", { noNth: true }]];

// 5: stable ids are unique within a snapshot
export function idUniqueness(pages, opts = {}) {
  let dup = 0;
  for (const p of pages) { const ids = snapshot(parseHTML(p.html), opts).items.map((i) => i.id); if (new Set(ids).size !== ids.length) dup++; }
  return { pages: pages.length, withDuplicates: dup };
}

// known limit: traps that only a layout engine can see
export const limits = () => coverage(limitPages());
