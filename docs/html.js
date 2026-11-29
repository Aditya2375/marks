// A small tolerant HTML parser: enough for generated pages. Scripts and styles are dropped, never executed.
const VOID = new Set(["input", "br", "img", "hr", "meta", "link", "area", "base", "col", "source", "wbr"]);
const RAW = new Set(["script", "style"]);
const ENT = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&nbsp;": " " };
export const decode = (s) => s.replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (m) => ENT[m]);

export function parseHTML(src) {
  const root = { tag: "#root", attrs: {}, kids: [], parent: null };
  const stack = [root]; let i = 0;
  const top = () => stack[stack.length - 1];
  while (i < src.length) {
    if (src[i] !== "<") {
      let j = src.indexOf("<", i); if (j < 0) j = src.length;
      const t = decode(src.slice(i, j)); if (t.trim()) top().kids.push({ tag: "#text", text: t, parent: top() });
      i = j; continue;
    }
    if (src.startsWith("<!--", i)) { const j = src.indexOf("-->", i + 4); i = j < 0 ? src.length : j + 3; continue; }
    if (src.startsWith("<!", i)) { const j = src.indexOf(">", i); i = j < 0 ? src.length : j + 1; continue; }
    if (src[i + 1] === "/") {
      const j = src.indexOf(">", i); const name = src.slice(i + 2, j < 0 ? src.length : j).trim().toLowerCase();
      i = j < 0 ? src.length : j + 1;
      const k = stack.map((n) => n.tag).lastIndexOf(name);
      if (k > 0) stack.length = k;
      continue;
    }
    // start tag
    const m = /^<([A-Za-z][A-Za-z0-9-]*)/.exec(src.slice(i, i + 40));
    if (!m) { top().kids.push({ tag: "#text", text: "<", parent: top() }); i++; continue; }
    const tag = m[1].toLowerCase(); i += m[0].length;
    const attrs = {};
    for (;;) {
      while (/\s/.test(src[i] || "")) i++;
      if (i >= src.length) break;
      if (src[i] === ">") { i++; break; }
      if (src[i] === "/" && src[i + 1] === ">") { i += 2; break; }
      const a = /^[^\s=>\/]+/.exec(src.slice(i, i + 80)); if (!a) { i++; continue; }
      const name = a[0].toLowerCase(); i += a[0].length; let val = "";
      while (/\s/.test(src[i] || "")) i++;
      if (src[i] === "=") {
        i++; while (/\s/.test(src[i] || "")) i++;
        if (src[i] === '"' || src[i] === "'") { const q = src[i]; const j = src.indexOf(q, i + 1); val = src.slice(i + 1, j < 0 ? src.length : j); i = j < 0 ? src.length : j + 1; }
        else { const v = /^[^\s>]+/.exec(src.slice(i, i + 200)); val = v ? v[0] : ""; i += val.length; }
      }
      attrs[name] = decode(val);
    }
    const node = { tag, attrs, kids: [], parent: top() };
    top().kids.push(node);
    if (RAW.has(tag)) { const j = src.toLowerCase().indexOf(`</${tag}`, i); const e = j < 0 ? src.length : src.indexOf(">", j) + 1 || src.length; i = e; node.kids = []; continue; }
    if (!VOID.has(tag)) stack.push(node);
  }
  return root;
}

export function* walk(n) { yield n; for (const k of n.kids || []) yield* walk(k); }
export const byId = (root, id) => { for (const n of walk(root)) if (n.attrs && n.attrs.id === id) return n; return null; };
export const textOf = (n) => (n.tag === "#text" ? n.text : (n.kids || []).map(textOf).join(" ")).replace(/\s+/g, " ").trim();
export function remove(n) { const p = n.parent; if (p) p.kids.splice(p.kids.indexOf(n), 1); n.parent = null; }
