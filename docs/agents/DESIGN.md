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
- **Annuities means purchased annuities.** The owner first asked to treat them as regular income, then asked for each state's rule. So the app uses the state rule, and regular income where no exclusion applies. Annuities inside an IRA or employer plan go in those boxes.
- **Pensions are private.** Rules for government pensions differ by state and employer, so they are not modeled.
- **Unconfirmed rules are visible.** Each place lists them, so the user can judge the result.

## Page layout

The page has two views. `view` in `script.js` is 1 to 5 for a question, and 6 for the results.

**Questions.** One question on the screen at a time, with a default already selected.

| Question | Default | Own values |
|---|---|---|
| 1. Home | Median home value, or HUD 2-bedroom rent, for the place | Home value or rent |
| 2. Household | Retired now, plan to age 90, joint filing the whole time | Retirement year, end age, income owner, loss of a spouse |
| 3. Income | Example: $36,000 Social Security, $30,000 IRA, $10,000 gains | Social Security, IRA, Roth and long-term gains are always visible. Pension, annuities and other income open on request, and so do start years |
| 4. Living costs | Typical household aged 65+ (BLS), at local prices | Monthly amount |
| 5. Places | Three suggestions, see below | Any five counties or states |

- Each question has two options: use the default, or enter your own. `mode` holds the choice per group, and `mine` keeps typed values if the user switches back and forth.
- Own money fields start empty, so that example money does not stay in by mistake.
- The page always says which defaults are in use, in the questions and in the results. The income is called an example because it has no source.
- **Every money box says "per year" or "per month"** inside the box. Income is per year, because tax is. Rent, living costs and all results are per month. The total shows both.
- The user can skip to the results at any time. "Change" in the results opens one question and then returns.
- **Place search:** the list and the typed text stay when the box loses focus. An earlier version erased them, and on a phone the keyboard closes before the tap arrives, so nothing was added. The search accepts words in any order and full state names. It says so when nothing matches. "Continue" adds typed text if it can mean only one place.
- **The month column** shows one month of income with tax and housing taken out. It changes with each answer. On a phone it is a thin bar at the top.
- **Suggestions** are the counties with the most living money in the home state, in a neighboring state and in the country. The limit is 100,000 people, because a lower limit gave very small, very cheap counties. Every state has such a county. Puerto Rico is left out because its prices come from a different source.

**Results.** The answer comes first, and detail opens on request.

1. A sentence with the best alternative and the change per month.
2. The five answers, each with "Change".
3. Place cards, best first. The big number is the change from home, because the rank uses it. Up to six places with home. Select one to open its detail.
4. Four tabs: **Where it goes** (split bar), **Line by line** (taxes, housing, state rules, what changes the result, next $1,000, year table), **Over time** (line chart), **Find more places** (tile map, ranked list with filters).
5. "How the numbers are made", and a table of pension and annuity rules for every state, with sources.

Unconfirmed state rules stay open in "Line by line". Do not fold them away.

## Visual and technical choices

- **Plain files.** GitHub Pages serves them unchanged, so there is no build step. All CSS is in `index.html`. The earlier Tailwind CDN link was removed because it is not for production use.
- **Relative data paths**, so the app works in any folder.
- **Font:** Atkinson Hyperlegible Next, from Google Fonts, with a system fallback. It was designed for easy reading, which suits older users. Text is 17 px or close to it.
- **Color:** white for questions, deep indigo for the month column and the answer. Blue is income tax, orange is housing and green is money to live on. The split bar also shows sales tax in purple.
- **Chart colors** were checked for color blindness. A color stays with its place or cost type and does not change with rank. Every chart also has labels, a legend or a table.
- **Map:** blue is better than home, red is worse, gray is the same.
- **The line chart does not start at zero**, because the differences are small. The page says so.
- **Scenario link:** all inputs are in the part of the address after `#`. `own` lists the groups with the user's own values. `step` is there only during the questions, so a reload keeps the place. Links from the earlier version have no `own`, and they still open. The browser Back button moves between questions. The inputs are not sent to the server, and nothing is stored.
- **`*`** marks a place whose prices come from a different source.
