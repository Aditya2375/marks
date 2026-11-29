// unit tests: parser, visibility, roles, names, ids, simulator, generator invariants.
import { parseHTML, walk, byId, decode } from "../docs/html.js";
import { snapshot, isVisible, roleOf, nameOf, resolve } from "../docs/index.js";
import { Page } from "../docs/sim.js";
import { parseSnapshot, plan, runTask } from "../docs/policy.js";
import * as G from "../docs/gen.js";

let failed = 0;
function ok(c, name) { if (!c) { failed++; console.error("FAIL " + name); } }
const eq = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), `${name}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`);
const names = (html, o) => snapshot(parseHTML(html), o).items.map((i) => `${i.role}:${i.name}`);

// parser
eq(decode("a &amp; b &lt;c&gt; &quot;d&quot;"), 'a & b <c> "d"', "entities decode");
{ const r = parseHTML('<div id=a><script>alert(1)</script><style>p{}</style><p>hi<br>there</p></div>'); ok(![...walk(r)].some((n) => n.tag === "#text" && /alert|p\{/.test(n.text)), "script and style contents are dropped"); ok(byId(r, "a") !== null, "unquoted attribute parsed"); }
eq(names("<div><input><button>Go</button>"), ["textbox:", "button:Go"], "unclosed tags and void elements do not swallow siblings");
ok(parseHTML("<<<>>><div").kids.length >= 0, "garbage does not throw");

// visibility
eq(names('<button hidden>a</button><button style="display:none">b</button><button style="visibility: hidden">c</button><div aria-hidden="true"><button>d</button></div><input type="hidden" name="x"><button>ok</button>'), ["button:ok"], "hidden traps are dropped");
eq(names('<div hidden><div><button>deep</button></div></div>'), [], "hidden ancestors hide descendants");
eq(names('<button hidden>a</button>', { noVisibility: true }), ["button:a"], "visibility mutant lists hidden");

// roles
eq(names('<a href="/x">L</a><a>nohref</a><span role="button">S</span><div tabindex="0">T</div><div tabindex="-1">U</div><div onclick="x()">C</div><textarea aria-label="t"></textarea>'),
  ["link:L", "button:S", "div:T", "div:C", "textbox:t"], "roles and interactive rules");
eq(names('<span role="button">S</span><a href="/x">L</a>', { nativeOnly: true }), ["link:L"], "native-only mutant drops role elements");

// names
eq(names('<label for="e">Email</label><input id="e">'), ["textbox:Email"], "label for");
eq(names('<label>Email <input></label>'), ["textbox:Email"], "wrapping label");
eq(names('<label>Country <select><option>India</option><option>Peru</option></select></label>'), ["combobox:Country"], "select in a label does not absorb its options");
eq(names('<label>Agree <input type="checkbox"> <button>Terms</button></label>').slice(0, 1), ["checkbox:Agree"], "button text is not part of the wrapping label");
eq(names('<span id="n">Full name</span><input aria-labelledby="n">'), ["textbox:Full name"], "aria-labelledby");
eq(names('<input aria-label="A" placeholder="B" title="C">'), ["textbox:A"], "aria-label wins");
eq(names('<input placeholder="Search">'), ["textbox:Search"], "placeholder fallback");
eq(names('<input type="submit" value="Send">'), ["button:Send"], "submit value");
eq(names('<button><img alt="Close"></button>'), ["button:Close"], "image alt inside a button");

// stable ids
{ const a = snapshot(parseHTML('<button>Add</button><button>Add</button><button>Del</button>')).items.map((i) => i.id);
  eq(new Set(a).size, 3, "ids unique with repeats"); ok(a[0].endsWith(".0") && a[1].endsWith(".1"), "repeat counter");
  const s2 = snapshot(parseHTML('<div><button>Cookie</button></div><button>Add</button><button>Add</button><button>Del</button>'));
  eq(resolve(s2, a[2]).name, "Del", "id survives an element inserted above"); eq(resolve(s2, "zzz.0"), null, "unknown id is null");
  ok(snapshot(parseHTML('<button>Add</button><button>Add</button>'), { noNth: true }).items[0].id === snapshot(parseHTML('<button>Add</button><button>Add</button>'), { noNth: true }).items[1].id, "no-counter mutant collides"); }

// simulator
{ const p = new Page('<form><input data-t="a" aria-label="N" required><select data-t="b" aria-label="S"><option>x</option><option>y</option></select><input type="checkbox" data-t="c" aria-label="C"><button data-t="d" disabled>No</button><button data-t="e">Go</button></form>');
  const f = (t) => p.find(t);
  ok(p.type(f("a"), "hi") && p.value(f("a")) === "hi", "type sets value");
  ok(!p.type(f("b"), "z") && p.errors.length === 1, "type on a select is an error");
  ok(p.select(f("b"), "y") && p.selected(f("b")) === "y", "select picks");
  ok(!p.select(f("b"), "nope"), "unknown option fails");
  ok(p.check(f("c"), true) && p.checked(f("c")), "check");
  ok(!p.click(f("d")), "disabled button refuses a click");
  ok(!p.click(null) && p.errors.includes("click on nothing"), "click on nothing is an error");
  p.click(f("e")); eq(p.submitted.length, 1, "submit when required fields are filled"); }
{ const p = new Page('<form><input data-t="a" aria-label="N" required><button data-t="e">Go</button></form>'); p.click(p.find("e")); eq(p.submitted.length, 0, "submit blocked by an empty required field"); }
{ const p = new Page('<main><button data-t="a">A</button></main>', { lateBanner: true }); const before = p.snap().items.length; p.click(p.find("a")); eq(p.snap().items.length, before + 1, "late banner appears after the first action"); eq(p.snap().items[0].name, "Accept cookies", "and sits at the top"); }

// policy
{ const s = snapshot(parseHTML('<input aria-label="N"><button>Go</button>'), { ids: true }); const ps = parseSnapshot(s.text); eq(ps.map((x) => x.name), ["N", "Go"], "snapshot text parses back");
  eq(plan(s.text, { k: "click", label: "go" }).n, 2, "plan matches names case-insensitively"); eq(plan(s.text, { k: "type", label: "Go" }), null, "plan respects roles"); }

// generator invariants
for (const [label, pages] of [["dev", G.devPages(false)], ["held", G.heldPages(false)], ["devNoisy", G.devPages(true)], ["heldNoisy", G.heldPages(true)]]) {
  ok(pages.every((p) => p.phases.length >= 1 && p.html.length > 50), label + " pages have phases and html");
  ok(new Set(pages.map((p) => p.html)).size === pages.length, label + " pages are all distinct");
  ok(pages.every((p) => p.lateBanner === label.endsWith("Noisy")), label + " banner flag");
}
eq(G.devPage(101, "login").html, G.devPage(101, "login").html, "generation is deterministic");
ok(G.devPages(false).every((p) => runTask(p, "resnap").ok), "re-reading solves every dev page");
// the indexer never reads truth attributes: stripping them changes nothing
{ const strip = (h) => h.replace(/ data-(t|n)="[^"]*"/g, ""); const p = G.heldPage(5400, "hard"); eq(names(strip(p.html)), names(p.html), "indexer ignores truth attributes"); }

console.log(failed ? `unit: ${failed} FAILURES` : "unit: all tests pass");
process.exit(failed ? 1 : 0);
