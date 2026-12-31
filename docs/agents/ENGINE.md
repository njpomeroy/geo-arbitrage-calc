# Engine

Part 1 of `script.js`. It has no page code. In Node, use `require('./script.js')`. See `tests/engine.test.js` for a full setup.

## Order of the calculation

For each retirement year:

1. **Income.** Each source counts from its start year. After the widow/er year, the filing status is single and Social Security is multiplied by `ssKeep`.
2. **Taxable Social Security.** From the IRS worksheet: other income plus half of Social Security, compared with the thresholds. The result is 0% to 85%. Roth income does not count.
3. **Federal tax.** Subtract the deductions. They use up ordinary income first. Tax ordinary income by bracket, then put long-term gains on top. Add the 3.8% tax if it applies.
4. **State tax.** Start from the federal result, apply the state's rule set, then add the average local rate.

Then, for each place:

5. **Average.** Take the monthly average of all years.
6. **Housing.** Owner: property tax, insurance, maintenance. Renter: rent, insurance.
7. **`left`** = income − income tax − housing. This is the main number, in local dollars.
8. **`real`** = `left` × home price index ÷ local price index. All ranks and "vs. home" values use it.
9. **`sales`** = the part of `left` that goes to sales tax. Information only. It is never subtracted.

## Why the income sources interact

An extra IRA dollar can make up to 85 cents of Social Security taxable, and can push gains out of the 0% bracket. Calculate the whole return again for each scenario. Do not add up separate rates per source.

## Annuities

`annuity` is a contract bought with after-tax money. The federal return taxes it like `other`. Nine places let it share the pension exclusion: CO, CT, GA, KY, LA, MI, NJ, RI and SC. In MI and SC this starts at 65 (`min_age_for`). Everywhere else it is regular income. An annuity inside an IRA or an employer plan belongs in `ira` or `pension`.

## Exported functions

| Name | Purpose |
|---|---|
| `init(raw)` | Turns the JSON files into lookup tables. Call it first |
| `find(id)` | Gets a place, for example `Cache County, UT` or `Utah (statewide)` |
| `data` | The loaded tables; `data.places` lists all places |
| `STATE_NAMES`, `STREAMS` | State codes and income source keys |
| `bracketTax(income, rows)` | Tax from a bracket table |
| `federalTax(inc, filing, age, persons, year)` | Federal tax, taxable Social Security, tax by source |
| `stateTax(st, inc, fed, age, persons, holders)` | State and average local tax; needs the federal result |
| `incomeTax(st, inc, filing, age, persons, holders, year)` | Both together, with the Puerto Rico exception |
| `yearList(p)` | The years, ages, filing status and income of a scenario |
| `stateYears(p, st)` | `yearList` with tax for one state |
| `living(st)` | Price index, sales tax share and typical monthly spending |
| `housing(p, place, home)` | Monthly housing cost |
| `evaluate(p, place, home, cache)` | The full result for one place, in dollars per month |

`persons` is the number of spouses alive. `holders` is how many spouses own the pension and IRA income; it multiplies the per-person exclusions.

Pass one `cache` object to `evaluate` for all places in a scenario. Income tax depends only on the state, so the cache makes a ranking of 3,216 counties fast. Use a new cache when the scenario changes.

## Assumptions in the code

These are not in the JSON files:

- Both spouses have the same age, and "aged 65+" is fixed at 65.
- Results are in today's dollars. Tax brackets do not rise in later years.
- Half-year age rules (59½) are modeled at 60.
- Colorado's $20,000 Social Security limit for ages 55 to 64 is written in `stateSS`.
- The 50% and 85% Social Security shares are written in `federalTax`.
- Federal tax is divided among the sources in proportion to their taxable amounts. This is for display.

## Add or change a state rule

1. Use existing keys in `state_income_tax.json` if they fit. Most rules need no code.
2. If you need a new key, add it to `stateTax` and to DATA_SCHEMAS.md.
3. Work one case by hand and add it to `tests/engine.test.js`.
4. Add anything unconfirmed to the state's `check` list.
5. Change `pension_rule` and `annuity_rule` too, because the page shows them.

To add an income source, see [PAGE.md](PAGE.md).
