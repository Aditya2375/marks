// behaviour locks: the numbers the README and the Results tab quote, and each switched-off variant that must be caught.
import * as E from "../docs/eval.js";

let failed = 0;
function ok(c, name) { if (!c) { failed++; console.error("FAIL " + name); } }
const eq = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), `${name}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`);
const S = E.sets();
const all = [...S.dev, ...S.held, ...S.devNoisy, ...S.heldNoisy];

eq([S.dev.length, S.held.length, S.devNoisy.length, S.heldNoisy.length], [32,40,32,40], "page counts");
eq(E.coverage(S.dev), {"pages":32,"truth":296,"indexed":296,"tp":296,"fp":0,"fn":0,"nameBad":0}, "coverage dev");
eq(E.cost(S.dev), {"pages":32,"html":1114,"text":329}, "cost dev");
eq(E.coverage(S.held), {"pages":40,"truth":368,"indexed":368,"tp":368,"fp":0,"fn":0,"nameBad":0}, "coverage held");
eq(E.cost(S.held), {"pages":40,"html":1075,"text":272}, "cost held");
eq(E.coverage(S.devNoisy), {"pages":32,"truth":280,"indexed":280,"tp":280,"fp":0,"fn":0,"nameBad":0}, "coverage devNoisy");
eq(E.cost(S.devNoisy), {"pages":32,"html":1170,"text":310}, "cost devNoisy");
eq(E.coverage(S.heldNoisy), {"pages":40,"truth":356,"indexed":356,"tp":356,"fp":0,"fn":0,"nameBad":0}, "coverage heldNoisy");
eq(E.cost(S.heldNoisy), {"pages":40,"html":1167,"text":261}, "cost heldNoisy");
eq(E.coverage(all, { noVisibility: true }), {"pages":144,"truth":1300,"indexed":1657,"tp":1300,"fp":357,"fn":0,"nameBad":0}, "visibility off mutant is caught");
eq(E.coverage(all, { nativeOnly: true }), {"pages":144,"truth":1300,"indexed":1220,"tp":1220,"fp":0,"fn":80,"nameBad":0}, "native-only mutant is caught");
eq(E.strategies(S.dev, ...E.STRATEGIES.find((s) => s[0] === "positional").slice(1)), {"n":32,"ok":32,"wrong":0,"unresolved":0,"chars":421,"snapshots":1}, "strategy dev / positional");
eq(E.strategies(S.dev, ...E.STRATEGIES.find((s) => s[0] === "stable ids").slice(1)), {"n":32,"ok":32,"wrong":0,"unresolved":0,"chars":421,"snapshots":1}, "strategy dev / stable ids");
eq(E.strategies(S.dev, ...E.STRATEGIES.find((s) => s[0] === "re-read before every step").slice(1)), {"n":32,"ok":32,"wrong":0,"unresolved":0,"chars":2474,"snapshots":5.3}, "strategy dev / re-read before every step");
eq(E.strategies(S.dev, ...E.STRATEGIES.find((s) => s[0] === "stable ids without the repeat counter").slice(1)), {"n":32,"ok":27,"wrong":5,"unresolved":0,"chars":403,"snapshots":1}, "strategy dev / stable ids without the repeat counter");
eq(E.strategies(S.held, ...E.STRATEGIES.find((s) => s[0] === "positional").slice(1)), {"n":40,"ok":40,"wrong":0,"unresolved":0,"chars":430,"snapshots":1.2}, "strategy held / positional");
eq(E.strategies(S.held, ...E.STRATEGIES.find((s) => s[0] === "stable ids").slice(1)), {"n":40,"ok":40,"wrong":0,"unresolved":0,"chars":430,"snapshots":1.2}, "strategy held / stable ids");
eq(E.strategies(S.held, ...E.STRATEGIES.find((s) => s[0] === "re-read before every step").slice(1)), {"n":40,"ok":40,"wrong":0,"unresolved":0,"chars":1710,"snapshots":4.2}, "strategy held / re-read before every step");
eq(E.strategies(S.held, ...E.STRATEGIES.find((s) => s[0] === "stable ids without the repeat counter").slice(1)), {"n":40,"ok":32,"wrong":8,"unresolved":0,"chars":408,"snapshots":1.2}, "strategy held / stable ids without the repeat counter");
eq(E.strategies(S.devNoisy, ...E.STRATEGIES.find((s) => s[0] === "positional").slice(1)), {"n":32,"ok":0,"wrong":136,"unresolved":0,"chars":397,"snapshots":1}, "strategy devNoisy / positional");
eq(E.strategies(S.devNoisy, ...E.STRATEGIES.find((s) => s[0] === "stable ids").slice(1)), {"n":32,"ok":32,"wrong":0,"unresolved":0,"chars":397,"snapshots":1}, "strategy devNoisy / stable ids");
eq(E.strategies(S.devNoisy, ...E.STRATEGIES.find((s) => s[0] === "re-read before every step").slice(1)), {"n":32,"ok":32,"wrong":0,"unresolved":0,"chars":2549,"snapshots":5.3}, "strategy devNoisy / re-read before every step");
eq(E.strategies(S.devNoisy, ...E.STRATEGIES.find((s) => s[0] === "stable ids without the repeat counter").slice(1)), {"n":32,"ok":27,"wrong":5,"unresolved":0,"chars":380,"snapshots":1}, "strategy devNoisy / stable ids without the repeat counter");
eq(E.strategies(S.heldNoisy, ...E.STRATEGIES.find((s) => s[0] === "positional").slice(1)), {"n":40,"ok":8,"wrong":104,"unresolved":0,"chars":425,"snapshots":1.2}, "strategy heldNoisy / positional");
eq(E.strategies(S.heldNoisy, ...E.STRATEGIES.find((s) => s[0] === "stable ids").slice(1)), {"n":40,"ok":40,"wrong":0,"unresolved":0,"chars":425,"snapshots":1.2}, "strategy heldNoisy / stable ids");
eq(E.strategies(S.heldNoisy, ...E.STRATEGIES.find((s) => s[0] === "re-read before every step").slice(1)), {"n":40,"ok":40,"wrong":0,"unresolved":0,"chars":1800,"snapshots":4.2}, "strategy heldNoisy / re-read before every step");
eq(E.strategies(S.heldNoisy, ...E.STRATEGIES.find((s) => s[0] === "stable ids without the repeat counter").slice(1)), {"n":40,"ok":32,"wrong":8,"unresolved":0,"chars":404,"snapshots":1.2}, "strategy heldNoisy / stable ids without the repeat counter");
eq(E.idUniqueness(all), {"pages":144,"withDuplicates":0}, "ids unique");
eq(E.idUniqueness(all, { noNth: true }), {"pages":144,"withDuplicates":32}, "ids without counter collide");
eq(E.limits(), {"pages":16,"truth":136,"indexed":184,"tp":136,"fp":48,"fn":0,"nameBad":0}, "known limit: layout traps are listed");
ok(E.limits().fp > 0, "the documented limit is still a failure");

// headline claims
const sr = (k, n) => E.strategies(S[k], ...E.STRATEGIES.find((s) => s[0] === n).slice(1));
ok(sr("devNoisy", "positional").ok < sr("devNoisy", "stable ids").ok, "banner breaks positional numbers but not stable ids");
ok(sr("heldNoisy", "re-read before every step").chars > 3 * sr("heldNoisy", "stable ids").chars, "re-reading costs several times the characters");
console.log(failed ? `parity: ${failed} FAILURES` : "parity: all locks hold");
process.exit(failed ? 1 : 0);
