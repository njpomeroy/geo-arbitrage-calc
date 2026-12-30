# Open items

Known gaps, in order of effect. Delete an item when it is fixed, and add new ones as you find them.

## Results can be wrong

- **Unconfirmed state rules.** 35 of 52 places have at least one. They are in the data, not here, so that there is one list. Print them:

  ```
  node -e "const s=require('./data/state_income_tax.json').states;for(const k in s)if((s[k].check||[]).length)console.log(k+': '+s[k].check.join('; '))"
  ```

- **FY 2027 HUD rents are not installed.** The app uses FY 2026. The county file is ready to convert when the owner supplies it. See UPDATING.md.
- **Other old data years.** Newer sales tax and BLS data exists. See DATA_SOURCES.md.
- **Puerto Rico healthcare price (68.7).** We think that it covers medical visits and medicines, not insurance premiums. With 100 in its place, Puerto Rico falls many places in the ranking (from 21 to 34 with the 2024 BEA data).
- **Puerto Rico prices** are for metro San Juan and are applied to all municipios. Its insurance is a US average.
- **Renters may pay utilities twice.** HUD rents include basic utilities, and the spending profile also has a Utilities category. This affects the "typical lifestyle" comparison and the price index weights for renters. Not yet examined.
- **State and county property tax files** come from different sources and years.
- **Two grocery tax rates** are not confirmed: the 2% local rate in North Carolina and the 1% municipal rate in Puerto Rico. The Puerto Rico rate also affects its price index.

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
