# Data sources

Where each data file came from, how sure we are, and where to get newer data. Field definitions are in [DATA_SCHEMAS.md](DATA_SCHEMAS.md). Update steps are in [UPDATING.md](UPDATING.md).

**Origin** column:

- **Recorded:** the source was read when the file was made.
- **Matched:** the owner supplied the file without a source link. The values agree with the source named here, so it is the likely origin.

| File | Content | Data year | Source | Origin |
|---|---|---|---|---|
| `federal_tax.json` | Brackets, deductions, gains, Social Security thresholds | Tax year 2026 | IRS Rev. Proc. 2025-32 | Recorded |
| `state_income_tax.json` | State brackets and retirement rules | Tax year 2026 | Tax Foundation, Kiplinger, others | Recorded, with unconfirmed items |
| `price_levels.json` | Price level by state | 2024; Puerto Rico Q3 2026 | BEA table SARPP; COLI for Puerto Rico | Recorded |
| `spending_profile.json` | Typical spending, age 65+ | 2022 | BLS Consumer Expenditure Survey | Recorded |
| `housing_costs.json` | Insurance, maintenance | Insurance 2023 | NAIC, through a secondary site | Recorded |
| `property_tax_by_county.json` | County tax rate and home value | 2023 | Tax Foundation | Named in the file |
| `property_tax_statewide.json` | State tax rate and home value | Probably 2024 | PropertyShark 2026 report | Matched |
| `hud_2br_rent_2026.json` | County 2-bedroom rent | FY 2026, original release | HUD Fair Market Rents | Matched |
| `sales_tax_goods.json` | Combined sales tax rate | January 2026 | Tax Foundation | Matched |
| `sales_tax_groceries.json` | Grocery tax rate | Unknown | Unknown; 7 rows corrected by hand | Weak |
| `bordering.json` | Neighbor states | Not applicable | Written by hand | Not applicable |

## Newer data already available (checked 2026-12-30)

- **BEA:** 2025 price levels were released on December 10, 2026. The app uses 2024. Next release: December 15, 2027.
- **HUD:** FY 2027 rents and a revised FY 2026 file exist. The app uses the original FY 2026 file.
- **Tax Foundation:** sales tax rates for July 2026 exist. The app uses January 2026.
- **BLS:** 2024 spending data exists. We could not open the 2024 table, so the app uses 2022.

## Details and links

### Federal tax

- [IRS Rev. Proc. 2025-32 (PDF)](https://www.irs.gov/pub/irs-drop/rp-25-32.pdf): brackets, standard deduction, age 65+ amount, capital gains thresholds. The IRS publishes a new one each autumn.
- The Social Security thresholds ($25,000/$34,000 single, $32,000/$44,000 joint) and the 3.8% investment tax thresholds are set by law and are not indexed.
- The $6,000 senior deduction applies to 2025 through 2028.

### State income tax

- [Tax Foundation, 2026 state income tax rates](https://taxfoundation.org/data/all/state/state-income-tax-rates-2026/): brackets, standard deductions, exemptions.
- [Kiplinger, state taxes on retirees](https://www.kiplinger.com/retirement/600892/state-by-state-guide-to-taxes-on-retirees) and [fedratecalc](https://fedratecalc.com/states-that-tax-retirement-income/): pension and IRA rules.
- [Connecticut OLR report 2026-R-0106 (PDF)](https://www.cga.ct.gov/2026/rpt/pdf/2026-R-0106.pdf): Social Security rules in the states that tax it.
- Rate cuts during 2026: [Tax Foundation on triggers](https://taxfoundation.org/blog/state-tax-revenue-budget-income-tax-triggers/) and [Paylocity on Georgia](https://www.paylocity.com/resources/tax-compliance/alerts/georgia-reduces-individual-income-tax-rates-for-2026/).
- **Best source to confirm a rule:** the state revenue department. The sources above are secondary.
- Rules added from general knowledge, or that use a 2025 value, are in each state's `check` list.
- The owner's original pension, IRA and gains files held only state names, so they were not used.

### Price levels

- [BEA regional price parities](https://www.bea.gov/data/prices-inflation/regional-price-parities-state-and-metro-area). In the [BEA interactive tables](https://apps.bea.gov/itable/iTable.cfm?ReqID=70&step=1), open table **SARPP**. The owner exported it as an Excel file.
- We use three lines: **2** Goods, **4** Services: Utilities, **5** Services: Other. We leave out all items and rents on purpose.
- Prices include sales tax. BLS states that the CPI, which BEA uses, [includes sales and excise taxes](https://www.bls.gov/cpi/questions-and-answers.htm).
- **Puerto Rico is not in the BEA data.** We use the Cost of Living Index (COLI) for San Juan-Bayamón-Caguas, Q3 2026. The [Puerto Rico Institute of Statistics](https://www.estadisticas.pr.gov/en-us/encuestas/indice-de-costo-de-vida) publishes it three times a year. We read the values in [NotiCel, 2026-11-18](https://noticel.com/en/ultima-hora/20261118/articulos-de-supermercado-en-la-zona-metro-son-7-9-mas-caros-que-en-otras-areas-comparables/).
- COLI [leaves out most taxes](https://www.leecountybusiness.com/wp-content/uploads/2025/06/COLI-2025-Q1.pdf), so the engine adds sales tax. Do not mix COLI into other states.
- We tested the COLI method on six states that also have BEA data. Five agreed within 1.5 points. Hawaii was 22 points too high.

### Spending profile

- [BLS table 1300, 2022 (PDF)](https://www.bls.gov/cex/tables/calendar-year/mean-item-share-average-standard-error/reference-person-age-ranges-2022.pdf), column "65 years and older". All tables: https://www.bls.gov/cex/
- `taxable_share` is **our assumption**, not BLS data. It affects the sales tax information line and the Puerto Rico price conversion.

### Housing costs

- Insurance: NAIC homeowners report, 2023 data, forms HO-3 (owner) and HO-4 (renter). We read the values on [americandefault.org](https://americandefault.org/statistics/average-homeowners-insurance-cost-by-state/), not in the NAIC report. The reports are announced at https://content.naic.org.
- Puerto Rico is not in the report. The app uses the US average and says so.
- `maintenance_rate` (1% of home value per year) is a common rule of thumb. `rental_yield` and `property_tax_share_in_rent` are assumptions for a memo line only.

### Property tax

- **County file:** the title row names "Property Taxes by State and County, 2025 | Tax Foundation Maps". Look on https://taxfoundation.org/data/. We did not record the exact page.
- **State file:** rates and home values agree with the [PropertyShark report](https://www.propertyshark.com/mason/info/Property-Taxes/FL/) for the states we checked (New Jersey, Illinois, Alabama).
- The two files have different sources and years. A state row and its counties are therefore not fully comparable.

### Rent

- [HUD Fair Market Rents](https://www.huduser.gov/portal/datasets/fmr.html), county-level file. Direct links: [FY 2026 original](https://www.huduser.gov/portal/datasets/fmr/fmr2026/FY26_FMRs.xlsx), [FY 2026 revised](https://www.huduser.gov/portal/datasets/fmr/fmr2026/FY26_FMRs_revised.xlsx), [FY 2027](https://www.huduser.gov/portal/datasets/fmr/fmr2027/FY27_FMRs.xlsx).
- These are 40th-percentile rents that include basic utilities, not median rents. See OPEN_ITEMS.md.
- The file also supplies county population (`pop2023`), which the ranking filter uses.

### Sales tax

- [Tax Foundation, state and local sales tax rates](https://taxfoundation.org/data/all/state/sales-tax-rates/) (January 2026) and [midyear 2026](https://taxfoundation.org/data/all/state/2026-sales-tax-rates-midyear/).
- DC and Puerto Rico were added by hand.
- **Groceries:** the supplied file showed 0% for seven states that tax groceries (MS, MO, NC, SD, TN, UT, VA). We corrected them from general knowledge. Each has a `Corrected` field. Confirm them with the state revenue department.
- These rates do **not** affect the ranking, except the Puerto Rico price conversion.
