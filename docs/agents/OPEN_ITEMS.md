# Open items

Known gaps, in order of effect. Delete an item when it is fixed, and add new ones as you find them.

## Results can be wrong

- **Unconfirmed state rules.** 36 of 52 places have at least one. They are in the data, not here, so that there is one list. Print them:

  ```
  node -e "const s=require('./data/state_income_tax.json').states;for(const k in s)if((s[k].check||[]).length)console.log(k+': '+s[k].check.join('; '))"
  ```

- **Old data years.** Newer BEA, HUD, sales tax and BLS data exists. See DATA_SOURCES.md.
- **Puerto Rico healthcare price (68.7).** We think that it covers medical visits and medicines, not insurance premiums. With 100 in its place, Puerto Rico falls from 21 to 34 for the test owner couple.
- **Puerto Rico prices** are for metro San Juan and are applied to all municipios. Its insurance is a US average.
- **Renters may pay utilities twice.** HUD rents include basic utilities, and the spending profile also has a Utilities category. This affects the "typical lifestyle" comparison and the price index weights for renters. Not yet examined.
- **State and county property tax files** come from different sources and years.
- **Seven grocery tax rates** were corrected from general knowledge. They affect only the sales tax information line.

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
