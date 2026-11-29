// browser end-to-end: serve docs/, drive the real page, assert the engine runs in-browser
// and the interactive flows work. needs @playwright/test.
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { join, extname } from "node:path";
import { chromium } from "@playwright/test";

const root = new URL("..", import.meta.url).pathname;
const docs = join(root, "docs");
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml" };
const server = createServer((req, res) => {
  const path = join(docs, req.url === "/" ? "index.html" : decodeURIComponent(req.url.split("?")[0]));
  let body;
  try { body = readFileSync(path); } catch { res.writeHead(404); res.end("nope"); return; }
  res.writeHead(200, { "content-type": MIME[extname(path)] || "application/octet-stream" });
  res.end(body);
});
await new Promise((r) => server.listen(0, r));
const base = `http://127.0.0.1:${server.address().port}/`;

let failed = 0;
function ok(cond, name) { if (cond) console.log("ok - " + name); else { failed++; console.error("FAIL " + name); } }

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(base);
  await page.waitForSelector("#snap");
  const SN = () => page.textContent("#snap"), LG = () => page.textContent("#log"), ST = () => page.textContent("#status");
  const send = async (c) => { await page.fill("#cmd", c); await page.click("#b-send"); };
  const numOf = async (name) => { const m = new RegExp("\\[(\\d+)\\] \\w+ \"" + name + "\"").exec(await SN()); return m ? m[1] : null; };
  ok(errors.length === 0, "page loads with no JS errors" + (errors.length ? ": " + errors[0] : ""));
  ok(!/null|undefined|NaN/.test((await SN()) + (await ST()) + (await LG())), "no stray null or undefined on the playground");
  ok((await SN()).includes('textbox "Email"'), "the snapshot lists the Email textbox");
  ok((await page.textContent("#source")).includes("<form"), "the page source is shown as text");

  const n = await numOf("Email");
  await send(`type ${n} a@b.co`);
  ok((await LG()).includes(`type ${n} a@b.co  ->  textbox "Email"`), "typing by number reaches the Email box");
  ok((await SN()).includes('value="a@b.co"'), "the snapshot shows the typed value");
  const id = /\[\d+\] textbox "Password".*~(\S+)/.exec(await SN())[1];
  await send(`type ~${id} pw`);
  ok((await LG()).includes('textbox "Password"') && !(await LG()).includes("(failed)"), "typing by stable id works");
  await send("click 999");
  ok((await LG()).includes("no such element  (failed)") && (await ST()).includes("1 errors"), "a number that does not exist is a logged error");
  await send("frobnicate 1");
  ok((await page.textContent("#msg")).includes("use:"), "an unknown command is refused with a message");
  await page.uncheck("#c-ids");
  ok(!(await SN()).includes("~"), "stable ids can be hidden");
  await page.check("#c-ids");

  // policy and the late banner
  await page.selectOption("#p-select", "login:101n");
  await page.selectOption("#s-select", "positional");
  await page.click("#b-policy");
  ok((await page.textContent("#msg")) === "the policy failed" && /[1-9]\d* wrong-element/.test(await LG()), "positional numbers fail when the banner appears: " + (await LG()));
  await page.selectOption("#s-select", "stable");
  await page.click("#b-policy");
  ok((await page.textContent("#msg")) === "the policy completed the task" && (await ST()).includes("submitted"), "stable ids complete the same task");
  await page.selectOption("#s-select", "resnap");
  await page.click("#b-policy");
  ok((await page.textContent("#msg")) === "the policy completed the task", "re-reading completes the same task");

  // markup typed into the command box stays text
  await send("click <img src=x onerror=window.__pwn=1>");
  ok((await page.evaluate(() => window.__pwn)) === undefined && (await page.$$eval("#tab-play img", (i) => i.length)) === 0, "markup in the command box is inert");

  // generated pages with markup never run: all pages, source panel is text
  ok((await page.$$eval("#source *", (e) => e.length)) === 0, "page source panel has no child elements");

  // results tab
  await page.click('[data-tab="results"]');
  ok((await page.$$eval("#results-grid table", (t) => t.length)) === 5, "results lists five tables");
  const text = await page.textContent("#results-grid");
  ok(!/null|undefined|NaN/.test(text), "results contain no null, undefined or NaN");
  const rows = await page.$$eval("#results-grid table", (t) => t.map((x) => [...x.querySelectorAll("tbody tr")].map((r) => [...r.children].map((c) => c.textContent).join("|"))));
  ok(rows[0][0] === "Dev|indexer|32|296|296|0|0|0", "coverage dev row equals the Node numbers: " + rows[0][0]);
  ok(rows[0][4] === "All four|visibility rules off|144|1300|1300|357|0|0" && rows[0][5] === "All four|native controls only|144|1300|1220|0|80|0", "mutant rows equal the Node numbers: " + rows[0].slice(4).join(" ; "));
  ok(rows[1][0] === "Dev|32|1114|329|3.4x", "cost dev row equals the Node numbers: " + rows[1][0]);
  ok(rows[2][8] === "Dev, noisy|positional|32|0/32|136|0|1|397", "strategy row: positional on noisy dev: " + rows[2][8]);
  ok(rows[2][15] === "Held-out, noisy|stable ids without the repeat counter|40|32/40|8|0|1.2|404", "strategy row: no-counter mutant on noisy held-out: " + rows[2][15]);
  ok(rows[3][0] === "Role, name and repeat counter|144|0" && rows[3][1] === "Without the repeat counter|144|32", "id rows equal the Node numbers: " + rows[3].join(" ; "));
  ok(rows[4][0] === "16|136|136|48|0", "known-limit row equals the Node numbers: " + rows[4][0]);

  // deep links
  const d = await browser.newPage();
  await d.goto(base + "#play/hard:5400/stable");
  await d.waitForSelector("#snap");
  ok((await d.$eval("#p-select", (e) => e.value)) === "hard:5400" && (await d.$eval("#s-select", (e) => e.value)) === "stable", "deep link selects page and strategy");
  await d.goto(base + "#results");
  await d.waitForSelector("#tab-results:not(.hidden) #results-grid table");
  ok(true, "deep link /#results shows the results");
  await d.close();

  // narrow screens: no horizontal overflow on any tab
  const m = await browser.newPage({ viewport: { width: 390, height: 800 } });
  for (const hash of ["#play/hard:5400/stable", "#play/checkout:301/stable", "#results", "#method"]) {
    await m.goto(base + hash); await m.waitForSelector("#snap", { state: "attached" });
    const o = await m.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    ok(o.sw <= o.cw, `no horizontal overflow at 390px on ${hash}: ${o.sw} > ${o.cw}`);
  }
  // after a policy run the status message must not squeeze the command box
  for (const w of [390, 320]) {
    await m.setViewportSize({ width: w, height: 800 });
    await m.goto(base + "#play/login:101/stable"); await m.waitForSelector("#snap", { state: "attached" });
    await m.click("#b-policy");
    ok((await m.textContent("#msg")) === "the policy completed the task", `policy completes at ${w}px`);
    const cw = await m.$eval("#cmd", (e) => e.getBoundingClientRect().width);
    ok(cw >= 140, `command box stays usable after the policy message at ${w}px: ${Math.round(cw)}px`);
    const o = await m.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(o <= 0, `no overflow after the policy run at ${w}px`);
  }
  await m.close();

  await page.click('[data-tab="method"]');
  ok((await page.textContent("#tab-method")).includes("No browser, no language model"), "method tab states there is no browser and no language model");
} finally {
  // cold deep links must land at the top, with the first panel element below the sticky header, at phone widths too
  for (const width of [1100, 390, 320]) for (const hash of ["#results", "#method"]) {
    const cc = await browser.newPage({ viewport: { width, height: 800 } });
    await cc.goto(base + hash);
    await cc.waitForSelector(hash === "#results" ? "#tab-results:not(.hidden) table" : ".panel:not(.hidden)", { timeout: 60000 }); await cc.waitForTimeout(250);
    const rr = await cc.evaluate(() => { const hd = document.querySelector("header").getBoundingClientRect().bottom, el = document.querySelector(".panel:not(.hidden)").firstElementChild.getBoundingClientRect(); return { y: Math.round(scrollY), hd: Math.round(hd), top: Math.round(el.top) }; });
    ok(rr.y === 0 && rr.top >= rr.hd - 1, `cold ${hash} at ${width}px starts at the top, first panel element below the header: ${JSON.stringify(rr)}`);
    await cc.close();
  }

  await browser.close();
  server.close();
}
console.log(failed ? `browser: ${failed} FAILURES` : "browser: all flows pass");
process.exit(failed ? 1 : 0);
