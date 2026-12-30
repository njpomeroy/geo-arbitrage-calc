# How to update the data

Links and current data years are in [DATA_SOURCES.md](DATA_SOURCES.md).

## Yearly check

Do this at least once a year, and each time `node tests/docs.test.js` prints `CHECK DUE`.

1. Read [freshness.json](freshness.json). Start with the entries where `check_after` is in the past.
2. Open `look_at`. Compare the newest year there with `have`. Look at the official page, not at a search summary.
3. If there is newer data, tell the owner and do the update steps below.
4. If there is nothing newer, change nothing in `data/`.
5. In both cases, set `checked` to today and `check_after` to the next expected release. Use the date that the source announces. If it announces none, add one year.
6. Commit `freshness.json`, also when no data changed. The next agent then knows that the check was done.

If you cannot open a source from your session, do not take the numbers from a secondary site only. Ask the owner to download the file, and leave `check_after` as it is.

| Source | Usual release |
|---|---|
| HUD rents | About September 1, in effect October 1 |
| Federal tax | October to November, for the next tax year |
| BEA price levels | December (next: December 15, 2027) |
| State income tax, sales tax | January to February |
| County property tax | First quarter |
| Puerto Rico COLI | Three times a year |
| BLS spending, NAIC insurance | Varies |

Also check for state rate cuts during the year. In 2026, several states made them with effect from January 1.

## Steps for every update

1. Get the file from the official source. Keep the original; do not commit it.
2. Convert it to the shape in [DATA_SCHEMAS.md](DATA_SCHEMAS.md).
3. Update the `_source` and year fields.
4. Run `node tests/engine.test.js`. If tax rules changed, work the expected values again **by hand**. Do not copy the engine's output into the test.
5. Compare the state ranking before and after. The test prints it. Find the reason for each large move.
6. Open the page in a browser and check the console.
7. Update the docs and `index.html` where they name a year, then run `node tests/docs.test.js`.
8. Commit. The owner then uploads the changed files.

## Recipes

### BEA price levels

1. Download https://apps.bea.gov/regional/zip/SARPP.zip and extract `SARPP_STATE_2008_<year>.csv`.
2. Read the "Last updated" line at the end of the file. It gives the release date.
3. Run `python3 tools/convert_bea.py <file> <release date>`. It takes the newest year, checks that there are 51 places, and leaves Puerto Rico as it is.
4. Change the year in DATA_SOURCES.md, `freshness.json` and the "How the numbers are made" text in `index.html`.

### HUD rents

Use the county-level Excel file. HUD changes the column names, so check them first:

| JSON field | FY 2027 column |
|---|---|
| `state_code` | `stusps` |
| `state` | `state` |
| `hud_area_code`, `hud_area_name` | same names |
| `county` | `countyname` |
| `town_name` | `county_town_name` (blank = `null`) |
| `metro`, `fips` | same names |
| `pop2023` | `pop2024` |
| `fmr_2br` | `fmr_2` |

The FY 2027 file has 4,764 rows, the same number as FY 2026. States and counties are in the same order. Cache County, UT must show $1,265 and Clark County, NV $1,686.

If you rename the JSON file or the population field, change `FILES` and `Engine.init` in `script.js`, both tests and the docs.

### Puerto Rico prices

In `price_levels.json`, edit `states.PR.by_category`:

| COLI category | Categories to change |
|---|---|
| Grocery items | Groceries |
| Utilities | Utilities |
| Transportation | Transport |
| Health care | Healthcare |
| Miscellaneous | Dining out and alcohol; Household goods and clothing; Services, leisure and other |

Leave `add_sales_tax` as `true`. Update the quarter in `note`, in `_puerto_rico` and in `index.html`.

### State income tax

1. Update the brackets, deductions and exemptions from the Tax Foundation table.
2. For each state, confirm the retirement rules with the state revenue department.
3. Delete the `check` items that you confirmed. Add new ones for what you could not confirm.
