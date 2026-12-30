# Retirement Geo-Arbitrage Calculator

Shows how much living money a retirement income leaves each month, after taxes and housing, in any US county or state and in Puerto Rico.

Site: https://njpomeroy.github.io/geo-arbitrage-app/ (GitHub Pages, from the public repo `geo-arbitrage-app`; works only while Pages is on there)

## Files

| Path | Purpose |
|---|---|
| `index.html` | Page and styles |
| `script.js` | Part 1: tax and cost engine. Part 2: page code |
| `data/` | All tax rules, prices and costs (JSON) |
| `tests/` | Tax engine tests, and a test that the docs are up to date |
| `tools/` | Data conversion scripts |
| `AGENTS.md`, `docs/agents/` | Map of the project for AI agents: data sources, schemas, engine, design |

There is no build step and no back end.

## Run locally

The page loads its data over HTTP, so opening `index.html` directly does not work.

1. Run `python3 -m http.server 8000` in this folder.
2. Open http://localhost:8000.

## Test

- `node tests/engine.test.js` must print `failures: 0`.
- `node tests/docs.test.js` must print `docs match`. It also prints `CHECK DUE` when it is time to look for newer data.

## Deploy

This repo is private and holds everything. The site comes from a second repo, [geo-arbitrage-app](https://github.com/njpomeroy/geo-arbitrage-app), which holds only the app files. GitHub Free does not offer Pages for a private repo.

1. Make and test the change here, then commit and push.
2. Run `sh tools/copy_to_app.sh ../geo-arbitrage-app`, with a clone of that repo next to this one.
3. Commit and push in `geo-arbitrage-app`. The site updates in a few minutes.

First-time setup in `geo-arbitrage-app`: make the repo public. Then open Settings, Pages, and choose "Deploy from a branch", `main`, `/ (root)`.

## Update the data

Follow [docs/agents/UPDATING.md](docs/agents/UPDATING.md). Sources are in [docs/agents/DATA_SOURCES.md](docs/agents/DATA_SOURCES.md).

- `state_income_tax.json`: each `check` list names rules that are not yet confirmed. The app shows them. Delete an item after you confirm it.
- `price_levels.json`: BEA price levels, which already include sales tax. Puerto Rico uses the Cost of Living Index for metro San Juan.
- The expected values in the tests are for tax year 2026. Update them when the tax files change.

Estimates are for planning only.
