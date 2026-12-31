# Open items

Known gaps, in order of effect. Delete an item when it is fixed, and add new ones as you find them.

## Results can be wrong

- **Unconfirmed state rules.** 35 of 52 places have at least one. They are in the data, not here, so that there is one list. Print them:

  ```
  node -e "const s=require('./data/state_income_tax.json').states;for(const k in s)if((s[k].check||[]).length)console.log(k+': '+s[k].check.join('; '))"
  ```

- **Old data years.** Newer sales tax and BLS data exists. See DATA_SOURCES.md.
- **Puerto Rico healthcare price (68.7).** We think that it covers medical visits and medicines, not insurance premiums. With 100 in its place, Puerto Rico falls many places in the ranking (from 21 to 34 with the 2024 BEA data).
- **Puerto Rico prices** are for metro San Juan and are applied to all municipios. Its insurance is a US average.
- **Renters may pay utilities twice.** HUD rents include basic utilities, and the spending profile also has a Utilities category. This affects the "typical lifestyle" comparison and the price index weights for renters. Not yet examined.
- **State and county property tax files** come from different sources and years.
- **Two grocery tax rates** are not confirmed: the 2% local rate in North Carolina and the 1% municipal rate in Puerto Rico. The Puerto Rico rate also affects its price index.
- **Purchased annuities in AL, KY, MI, RI and PR.** The state documents do not fully settle the rule. AL and PR are treated as taxed; KY, MI and RI share the pension exclusion. Each has a `check` entry.
- **2026 limits for ME, MI and RI** come from secondary sources, not from the state.
- **Government pensions are not modeled.** Many states exempt them. The app treats every pension as private.
- **The 3.8% federal investment tax** also applies to purchased annuities at high income. The engine applies it only to gains.

## Not modeled

- Medicare premiums and income surcharges (IRMAA)
- Payroll tax on wages, and city income tax, including New York City
- Mortgage payments and HOA fees
- Estate and inheritance tax
- Inflation, and the yearly rise of tax brackets
- Spouses of different ages
- Income sources that end before the plan ends
- Puerto Rico Act 60 benefits
- Insurance that changes with home value

## Ideas that the owner likes

- Foreign places and US territories, one at a time, when good price and tax data exists
- More comparisons and visualizations for what-if scenarios
