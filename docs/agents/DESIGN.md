# Design decisions

What the web app is meant to do, and why it is built this way.

## Product decisions

| Decision | Reason |
|---|---|
| The main number is **money left per month** for food, healthcare, transport, goods and services | The owner wants users to get a feel for daily life. A lifetime total did not do that |
| Taxes and housing come out first | They are not optional expenses |
| Everything is compared with **home** | A number has meaning only next to the life that the user knows |
| One number for living money, not a detailed budget | The owner asked for a feel, not a budget tool |
| Not a "how long will my savings last" tool | The owner excluded this. The app takes yearly income as given |
| Home equity is ignored | Equity is a future promise of funds, not monthly income |
| Insurance and maintenance are part of housing | Owners pay them each month. The renter and owner insurance difference must show |
| By default, the home or rent changes with local prices | It compares a similar home, not the same price. The user can turn this off |
| Mortgage payments are not included | They depend on the person, not the place |
| Foreign places and other US territories are left out | Good price and tax data is missing. The plan is to add one at a time |

## Data decisions

- **Sales tax is not subtracted.** BEA prices already include it. An earlier version counted it twice, which moved Montana and Delaware up seven places by mistake.
- **BEA rents are not used.** The app has its own housing costs, so using them would count housing twice.
- **The ranking of counties replaced a list of 18 "high-cost" counties.** That list had invented price levels.
- **Counties use state prices** for goods and services, because BEA publishes no county prices. Home value, rent and property tax are by county.
- **The county ranking starts at 50,000 people.** Without this filter, the top places are very small rural counties.
- **Unconfirmed rules are visible.** Each place lists them, so the user can judge the result.

## Page layout

1. Input form (left on a wide screen, first on a phone). It recalculates as you type. There is no Calculate button.
2. Two headline numbers: money left now, and the change in the best alternative.
3. Place cards, best first. Up to six places. Select one to see its detail.
4. Split bar: the same income, divided differently in each place.
5. Detail: tax by source, housing, the next $1,000, what changes the result most, state rules, year table.
6. Line chart by year, in home prices.
7. State tile map and ranking table with filters.
8. "How the numbers are made".

## Visual and technical choices

- **Plain files.** The owner uploads them to shared hosting, so there is no build step. All CSS is in `index.html`. The earlier Tailwind CDN link was removed because it is not for production use.
- **Relative data paths**, so the app works in any folder.
- **Fonts:** Playfair Display for headings and Source Sans 3 for text, from Google Fonts, with system fallbacks. They continue the look of the first version.
- **Chart colors** were checked for color blindness. A color stays with its place or cost type and does not change with rank. Every chart also has labels, a legend or a table.
- **Map:** blue is better than home, red is worse, gray is the same.
- **The line chart does not start at zero**, because the differences are small. The page says so.
- **Scenario link:** all inputs are in the part of the address after `#`. They are not sent to the server. Nothing is stored.
- **`*`** marks a place whose prices come from a different source.
