# Map of the project for agents

Read this file first. It tells you what the app is, where things are, and which rules you must follow. It also applies to humans.

Last full review: 2026-12-30.

## What the app is

A static web page that answers one question: **after taxes and housing, how much money does a retiree have left each month to live on, at home and in other places?** It covers US counties, the 50 states, DC and Puerto Rico.

- Site: https://njpomeroy.github.io/geo-arbitrage-calc/ (GitHub Pages, from the `main` branch, root folder; on since 2026-12-30). The earlier host, latebutfire.com on DreamHost, was cancelled in December 2026
- Stack: HTML, CSS and plain JavaScript. No framework, build step, package manager, back end or API key.
- A push to `main` **updates the public site** in a few minutes. Run both tests first. This repo is public, and so is its history. Never add personal data or keys. The repo `geo-arbitrage-app` is an unused copy; do not edit it.

## Where things are

| Path | What it holds |
|---|---|
| `index.html` | Page structure, all CSS, the "How the numbers are made" text |
| `script.js`, Part 1 | `Engine`: tax, price and housing math. No page code. Runs in Node |
| `script.js`, Part 2 | Page code: guided questions, defaults, results, charts, search, scenario link |
| `data/*.json` | All tax rules, prices, rents and costs |
| `tests/engine.test.js` | Hand-worked tax cases and range checks |
| `tests/docs.test.js` | Fails when these docs no longer match the code or data |
| `tools/convert_bea.py` | Converts the BEA download into `data/price_levels.json` |
| `tools/convert_hud.py` | Converts the HUD Excel file into `data/hud_2br_rent.json` |
| `.nojekyll` | Tells GitHub Pages to publish the files unchanged |
| `docs/agents/` | The detail behind this map |
| `docs/agents/freshness.json` | What data we have and when to look for newer data |

## Which document to read

| Your task | Read |
|---|---|
| Find where a number came from, or get newer data | [DATA_SOURCES.md](docs/agents/DATA_SOURCES.md) |
| Edit a data file or add a state rule | [DATA_SCHEMAS.md](docs/agents/DATA_SCHEMAS.md) |
| Change the math | [ENGINE.md](docs/agents/ENGINE.md) |
| Change the page code, or add an income source | [PAGE.md](docs/agents/PAGE.md) |
| Ask "why is it like this?" | [DESIGN.md](docs/agents/DESIGN.md) |
| Check for newer data, or do the yearly update | [UPDATING.md](docs/agents/UPDATING.md) |
| See known gaps and unconfirmed rules | [OPEN_ITEMS.md](docs/agents/OPEN_ITEMS.md) |

## Commands

```
node tests/engine.test.js        # must print "failures: 0" and exit 0
node tests/docs.test.js          # must print "docs match" and exit 0; also prints CHECK DUE reminders
python3 -m http.server 8000      # then open http://localhost:8000
```

## Rules

1. **Never invent a number.** Each value needs a source. If you do not know, say so and add an entry to the state's `check` list or to OPEN_ITEMS.md. Early versions of this app used unsourced estimates, and they gave wrong rankings.
2. **Keep data in `data/`, not in the script.** The owner updates the JSON files each year without a code change.
3. **Do not subtract sales tax from living money.** The BEA prices already include it. See DESIGN.md.
4. **Do not count housing twice.** Use the BEA goods, utilities and services prices. Do not use the BEA all-items or rents index.
5. **Show uncertainty to the user.** Do not remove a `check` or `note` entry until a source confirms the rule.
6. **Test the behavior, not only the syntax.** After a page change, load the page in a browser, change an input, and look at the console.
7. **Escape data before you put it into HTML.** Use `esc()` in `script.js`.
8. **Say "per year" or "per month"** next to every amount that the user enters or sees.

## Check for newer data every year

At the start of a work session, run `node tests/docs.test.js`. If it prints `CHECK DUE`, tell the owner which sources are due. If the owner agrees, follow "Yearly check" in [UPDATING.md](docs/agents/UPDATING.md). The dates are in [freshness.json](docs/agents/freshness.json).

## Keep this map up to date

A change is not complete until the docs match it. Update them **in the same commit**.

| If you change | Update |
|---|---|
| A value or source in `data/` | DATA_SOURCES.md (year, link, how we got it), freshness.json, and the file's `_source` field, if it has one |
| A field, a file or a state-rule key in `data/` | DATA_SCHEMAS.md |
| An `Engine` function, or the order of the calculation | ENGINE.md |
| A function or state variable in Part 2 | PAGE.md |
| A state's pension or annuity rule | `retirement`, `pension_rule`, `annuity_rule` and `rule_sources` in `state_income_tax.json`, DATA_SOURCES.md, and the list in ENGINE.md if annuities change |
| A layout, chart, metric or default | DESIGN.md, and the "How the numbers are made" text in `index.html` |
| A gap that you find or close | OPEN_ITEMS.md |
| A file or folder | The table in this file |

Then run both tests. After a full review, change the "Last full review" date above.
