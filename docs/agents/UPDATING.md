# How to update the data

Links and current data years are in [DATA_SOURCES.md](DATA_SOURCES.md).

## When

| Time of year | Update |
|---|---|
| October to November | `federal_tax.json` (new IRS revenue procedure) |
| August to October | HUD rents for the new fiscal year |
| December | BEA price levels |
| January to March | State income tax, sales tax, county property tax |
| Three times a year | Puerto Rico COLI values |
| When released | BLS spending, NAIC insurance |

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

Export table SARPP for all states with lines 2, 4 and 5. The columns are GeoFIPS, GeoName, LineCode, Description, and the year. Header rows come first.

```python
# pip install openpyxl. Run from the repo root: python3 convert.py SARPP.xlsx
import json, sys, openpyxl
path = 'data/price_levels.json'
out = json.load(open(path))
names = {}   # fill with {'Alabama': 'AL', ...}; copy STATE_NAMES from script.js
key = {'2': 'goods', '4': 'utilities', '5': 'services'}
new = {}
for r in openpyxl.load_workbook(sys.argv[1]).active.iter_rows(values_only=True):
    if r[1] in names and str(r[2]) in key:
        new.setdefault(names[r[1]], {})[key[str(r[2])]] = r[4]
assert len(new) == 51 and all(len(v) == 3 for v in new.values())
out['states'].update(new)            # Puerto Rico stays as it is
json.dump(out, open(path, 'w'), indent=1, ensure_ascii=False)
```

Then change `_source` and `_year`.

### HUD rents

Use the county-level Excel file. Keep one JSON object per row with `state_code`, `state`, `hud_area_code`, `county`, `town_name`, `metro`, `hud_area_name`, `fips`, `pop2023`, `fmr_2br`. Check the column names in the new file; HUD can change them. If you rename the JSON file, change `FILES` in `script.js`, both tests and the docs.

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
