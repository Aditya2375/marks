# Marks

A tiny HTML parser, indexer and simulator that turns a web page into compact text with numbered interactive elements and stable ids, so a program can act on "element 4" or on `~k3v2a.0`. A scripted policy fills forms through it. Each claim is checked against a variant with a rule switched off. **No browser, no language model, zero runtime dependencies, runs in the browser.**

**Live:** https://aditya2375.github.io/marks/

![status](https://github.com/Aditya2375/marks/actions/workflows/ci.yml/badge.svg)

## What this is

[browser-use](https://github.com/browser-use/browser-use) (MIT) lets a language model drive a real browser; its README shows the model acting on numbered elements (`bu.click(41)`). Marks is an original, much smaller version of the step that turns a page into something an agent can read and address. It does not use browser-use's code, it has no browser or CDP, and it says nothing about how a model would do with it.

- **Parser.** A tolerant HTML parser for generated pages. Script and style contents are dropped and never run.
- **Indexer.** Keeps native controls and elements with an interactive role, `tabindex` of 0 or more, `onclick` or `contenteditable`. Drops anything hidden by `hidden`, inline `display:none` or `visibility:hidden`, `aria-hidden`, or `type=hidden`. Names come from aria-label, aria-labelledby, label for, a wrapping label, button text, value, alt, placeholder, title.
- **Stable ids.** A short hash of role and name plus a counter for repeats of the same role and name. A number is a position and shifts when the page changes; an id is looked up in the live page.
- **Simulator.** `type`, `check`, `select`, `click` and form submit on the parsed page, driven by data attributes. A "late banner" option inserts a cookie banner at the top of the page after the first action.
- **Policy.** Reads only the snapshot text, finds controls by name, and acts by number or id. Three strategies: numbers from one snapshot, ids from one snapshot, re-read before every step.

## Run it

Needs Node 20 or newer.

```bash
git clone https://github.com/Aditya2375/marks && cd marks
make test            # unit, parity locks, static checks
make serve           # http://localhost:8000
npm ci --ignore-scripts && npx playwright install chromium && make browser-test   # optional browser E2E
```

```js
import { parseHTML } from "./docs/html.js";
import { snapshot, resolve } from "./docs/index.js";
const s = snapshot(parseHTML('<label>Email <input></label><button>Go</button>'), { ids: true });
console.log(s.text);   // [1] textbox "Email"  ~...   [2] button "Go"  ~...
console.log(resolve(s, s.items[1].id).name);   // Go
```

## Results

Computed by `docs/eval.js`, locked in `tests/parity.mjs`, and recomputed live on the Results tab (a browser test checks that the page equals the Node numbers).

| Set | Pages | Intended controls | Indexed correctly | Traps indexed | Missed | Wrong names |
|---|---|---|---|---|---|---|
| Dev | 32 | 296 | 296 | 0 | 0 | 0 |
| Held-out | 40 | 368 | 368 | 0 | 0 | 0 |
| Dev, noisy | 32 | 280 | 280 | 0 | 0 | 0 |
| Held-out, noisy | 40 | 356 | 356 | 0 | 0 | 0 |
| All four, visibility rules off | 144 | 1300 | 1300 | 357 | 0 | 0 |
| All four, native controls only | 144 | 1300 | 1220 | 0 | 80 | 0 |

A scripted policy fills and submits each form using only the snapshot text:

| Set | Strategy | Task done | Wrong-element actions | Mean characters read |
|---|---|---|---|---|
| Dev, noisy | numbers from one snapshot | 0/32 | 136 | 397 |
| Dev, noisy | stable ids | 32/32 | 0 | 397 |
| Dev, noisy | re-read before every step | 32/32 | 0 | 2549 |
| Dev, noisy | stable ids without the repeat counter | 27/32 | 5 | 380 |
| Held-out, noisy | numbers from one snapshot | 8/40 | 104 | 425 |
| Held-out, noisy | stable ids | 40/40 | 0 | 425 |
| Held-out, noisy | re-read before every step | 40/40 | 0 | 1800 |
| Held-out, noisy | stable ids without the repeat counter | 32/40 | 8 | 404 |

On the clean sets all three real strategies succeed (dev 32/32, held-out 40/40). Stable ids are unique inside a snapshot on all 144 pages; without the repeat counter 32 pages collide. The text a model reads is about a quarter of the HTML (dev 329 characters against 1114, held-out 272 against 1075, not counting the id suffixes).

What this says, no more:

- **Perfect clean scores are by construction.** The generators carry the truth and one person wrote both sides. The switched-off variants show the checks can fail; they do not show the indexer works on real pages.
- The size saving is arithmetic: a list of named controls is shorter than the markup around them.
- The meaningful comparison is on the noisy sets. Positional numbers break when the page changes under them. Stable ids and re-reading both fix it, and re-reading costs about six times the characters on the noisy dev pages.

## Known limits

- **No layout engine.** Opacity, off-screen and zero-size traps are listed as if visible. Locked as a documented failure: on 16 pages with three such traps each, 48 traps are indexed (and all 136 intended controls).
- No iframes, shadow DOM, real CSS cascade, scripts, events or real browser. Pages are tiny and generated.
- Ids shift if an element with the same role and name appears earlier on the page.
- The policy knows its labels in advance. It tests addressing, not understanding.

## Process notes

- Four dev families (login, signup, checkout, search) were used while building the indexer. Five held-out families (table, custom widgets, tabs, list, hard) were written after the dev results.
- **The first held-out run found a real bug.** A select inside a wrapping label took all its option texts into the label name: 8 wrong names and 8 failed tasks on the held-out set. I fixed the name rule (select, option, input and button text no longer count toward a wrapping label) and added a unit test. The numbers above are after the fix. This is the only change made because of held-out results.
- The first stable-id hash gave every page a duplicate id (a collision test, written afterwards, caught it); I replaced it with an FNV-1a hash and the id-uniqueness check is now locked.
- The known-limits pages were added after the main results, to document what the indexer cannot do. They changed nothing in it.

## Layout

```
docs/     site: index.html, app.js, html.js (parser), index.js (indexer and ids), sim.js (simulator), gen.js (pages), policy.js, eval.js, style.css
tests/    unit.mjs, parity.mjs, web.mjs, browser.mjs
```

## License

MIT, see `LICENSE`. Inspired by browser-use (MIT, Copyright (c) 2024 Gregor Zunic). Marks uses none of its code.
