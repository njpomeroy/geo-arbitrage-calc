# Retirement Geo-Arbitrage Calculator

Shows how much living money a retirement income leaves each month, after taxes and housing, in any US county or state and in Puerto Rico.

Live site: https://www.latebutfire.com/geo-arbitrage-calc/

## Files

| Path | Purpose |
|---|---|
| `index.html` | Page and styles |
| `script.js` | Part 1: tax and cost engine. Part 2: page code |
| `data/` | All tax rules, prices and costs (JSON) |
| `tests/engine.test.js` | Hand-worked tax cases and range checks |

There is no build step and no back end.

## Run locally

The page loads its data over HTTP, so opening `index.html` directly does not work.

1. Run `python3 -m http.server 8000` in this folder.
2. Open http://localhost:8000.

## Test

Run `node tests/engine.test.js`. The last test line must say `failures: 0`.

## Deploy

Upload `index.html`, `script.js` and `data/` to the `geo-arbitrage-calc` folder on the web host.

## Update the data

Edit the files in `data/`. The script does not change. Sources are in the `_source` fields where a file has them.

- `state_income_tax.json`: each `check` list names rules that are not yet confirmed. The app shows them. Delete an item after you confirm it.
- `price_levels.json`: BEA price levels, which already include sales tax. Puerto Rico uses the Cost of Living Index for metro San Juan.
- The expected values in the tests are for tax year 2026. Update them when the tax files change.

Estimates are for planning only.
