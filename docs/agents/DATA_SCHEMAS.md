# Data schemas

What each file looks like and how the app uses it. Sources are in [DATA_SOURCES.md](DATA_SOURCES.md).

General rules:

- The page loads every file with `fetch('data/<name>.json')`. The `FILES` table in `script.js` maps names to engine inputs. `bordering.json` loads separately and is optional.
- States use two-letter codes, except in the files that came from spreadsheets, which use full names.
- Filing keys are `single` and `married`. Rates are decimals (`0.05` = 5%) unless a text value has a `%` sign.
- A **bracket table** is a list of `[threshold, rate]`. Each rate applies to income above its threshold. If the first threshold is above 0, income below it is not taxed.
- Keys that start with `_` are notes. The app does not read them.

## federal_tax.json

| Key | Use |
|---|---|
| `tax_year` | Information only |
| `brackets`, `capital_gains` | Bracket tables by filing status |
| `standard_deduction`, `extra_deduction_65_per_person` | Deductions; the second is per person aged 65+ |
| `senior_deduction` | $6,000 deduction: years, minimum age, phase-out. The engine uses a fixed age of 65, not `min_age` |
| `social_security.base`, `.second` | Income thresholds for the 50% and 85% steps |
| `niit` | 3.8% tax on investment income |

## state_income_tax.json

`states.<code>` holds one rule set. `rates: null` means no income tax. Income types are `ss`, `ira`, `roth`, `ltcg`, `pension`, `annuity`, `other`. `annuity` is a contract bought with the person's own after-tax money. It is taxed like `other`, except where `retirement` lists it.

| Key | Meaning |
|---|---|
| `rates` | Bracket tables by filing status, or `null` |
| `deduction`, `exemption`, `credit` | Dollar amounts by filing status |
| `deduction_fade` | Lowers `deduction` by `rate` per dollar of income above `start`, down to `floor` |
| `exemption_fade` | Lowers `exemption` dollar for dollar above `start` |
| `federal_aged` | `true`: also give the federal age 65+ deduction |
| `aged` | Extra deduction per person aged 65+ |
| `aged_fade` | Income range `[start, end]` where `aged` falls to zero |
| `aged_credit` | Extra credit per person aged 65+ |
| `age_deduction` | Virginia type: `per_person`, `min_age`, `dollar_fade` |
| `federal_tax_deduction` | Federal tax is deductible, up to `cap` (`null` = no limit) |
| `retirement` | List of pension, IRA and annuity exclusions; see below |
| `pension_rule`, `annuity_rule` | Text for the page: the rule for a private pension and for a purchased annuity. Every place has both. Keep them in step with `retirement` |
| `rule_sources` | Links for those two rules |
| `social_security` | How the state taxes Social Security; see below. No key = exempt |
| `gain_exclusion` | Share of long-term gains that is not taxed (0 to 1) |
| `gain_flat_exclusion` | Dollar amount of gains that is not taxed |
| `gain_rates` | Separate bracket tables for gains |
| `gain_max_rate` | Highest rate on gains |
| `capital_gains_only` | Washington type: `exempt` amount and `rate`, with `rates: null` |
| `local_rate` | Average county income tax, on taxable income |
| `utah_credit` | Utah taxpayer credit: `rate`, `fade_rate`, `fade_start` |
| `puerto_rico` | `true`: gains are not federal income; local credit for federal tax |
| `notes` | Plain text that the page shows to the user |
| `check` | Rules that are **not confirmed**. The page shows them. Delete an item only after you confirm it |

**`retirement` items**

| Key | Meaning |
|---|---|
| `streams` | Income types that qualify, in the order they use the cap |
| `caps` | List of `[minimum age, dollars per person]`. `null` = no limit. The highest age that applies wins |
| `min_age_for` | Minimum age for one income type, for example `{"annuity": 65}`. Below it, that type does not share the cap |
| `household_cap` | Limit for the household, by filing status |
| `reduce_by` | `ss` or `taxable_ss`: subtract that amount from the cap |
| `agi_max` | No exclusion above this income |
| `agi_fade` | Income range where the exclusion falls to zero |
| `tiers` | List of `[income limit, share allowed]` |
| `dollar_fade` | Lowers the cap dollar for dollar above this income |

**`social_security` keys:** `taxed` (same as federal), `credit` with `fade_start` and `fade_rate` (Utah), `exempt_age`, `min_age`, `agi_max`, `agi_fade`, `max_share_above` (Connecticut), `step_fade` (Minnesota).

Example (Colorado): `"retirement": [{"streams": ["pension","ira","annuity"], "caps": [[55,20000],[65,24000]], "reduce_by": "taxable_ss"}]`

## price_levels.json

- `states.<code>`: `goods`, `utilities`, `services`. US is about 100. Prices include sales tax.
- Puerto Rico uses `by_category` in place of these. Its names must match `spending_profile.json` exactly.
- `add_sales_tax: true` means that the source leaves sales tax out, so the engine adds it.
- `note` is shown to the user and adds a `*` to the place name.

## spending_profile.json

`categories` is a list. Each item has:

| Key | Use |
|---|---|
| `group`, `name` | Labels. `name` links to `by_category` |
| `annual` | Dollars per household per year. It is the weight in the price index and the "typical lifestyle" amount |
| `price` | Which BEA index applies: `goods`, `utilities` or `services` |
| `tax` | `goods`, `grocery` or `none` |
| `taxable_share` | Part of the category that sales tax applies to (assumption) |

## housing_costs.json

- `insurance.<code>`: `homeowner` and `renter`, dollars per year.
- `maintenance_rate`: share of home value per year.
- `rental_yield`, `property_tax_share_in_rent`: only for the memo line that estimates the landlord's property tax in the rent.

## property_tax_by_county.json

The file is a raw spreadsheet export. Row 1 is a second header row. The engine depends on these exact names:

| Column | Meaning |
|---|---|
| `Property Taxes by State and County, 2025 \| Tax Foundation Maps` | State name |
| `Unnamed: 1` | County name |
| `Unnamed: 2` | Median home value |
| `Unnamed: 3` | Median tax paid (not used) |
| `Unnamed: 4` | Effective rate, decimal |

If a new export has a different title, change `SK` in `Engine.init`. A county without a home value is left out (6 today). A county without a rate uses the state rate and gets a flag (8 today).

## property_tax_statewide.json

The engine reads only the rows with `Location_Type: "Statewide"`: `State`, `Effective Rate (%)`, `Median Home Value ($)`. It takes DC from the county file.

## hud_2br_rent.json

One row per county, or per town in New England. The engine reads `state_code`, `county`, `fmr_2br` and `pop`. It combines towns into a county average, weighted by population. It matches county names after it removes accents, spaces and periods. It ignores AS, GU, MP and VI.

## sales_tax_goods.json and sales_tax_groceries.json

- Goods: `State`, `Statewide Average Combined Rate`.
- Groceries: `State`, `Groceries / Unprepared Food Rate`, `Notes`, and `Unconfirmed` where a rate still needs a source.

## bordering.json

`{ "UT": ["AZ", ...] }`. It drives the "Home state and neighbors" filter and the suggested place in a neighboring state. Without it, both skip the neighbors.
