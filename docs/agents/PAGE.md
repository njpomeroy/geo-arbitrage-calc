# Page code

Part 2 of `script.js`, plus `index.html`. It reads the inputs, calls `Engine`, and draws the results. The reasons behind the layout are in [DESIGN.md](DESIGN.md). `tests/docs.test.js` fails if a function in Part 2 is missing from this file.

## Flow

1. `start()` loads the data, then calls `fromHash()`. With no scenario in the address, it uses the defaults.
2. An input event changes the state and calls `render()`.
3. `render()` calls `applyDefaults()`, then `renderStep()` for a question or `renderResults()` for the results. Then it writes the scenario to the address.
4. `go(to)` is the only way to change the view. It stops at the first question that has a problem.

## State

| Name | Meaning |
|---|---|
| `view` | 1 to 5: a question. 6: the results |
| `reached`, `done` | Last question that the user opened; whether the results were shown |
| `mode` | Per group (`home`, `plan`, `income`, `spend`, `places`): `d` = default, `m` = own values |
| `mine` | Typed values per group, kept when the user switches to the default and back |
| `GROUPS` | Which input ids belong to each group |
| `places` | Place ids. The first is home. At most six |
| `focus` | Index of the place shown in "Line by line". `null` = pick the best |
| `last` | The latest results, used by all `render...` functions |

The input fields hold the values. There is no other copy, except `mine`.

## Functions

| Function | Purpose |
|---|---|
| `defaults`, `applyDefaults`, `fill` | Default values of a group, and writing them to the fields |
| `setMode`, `keep` | Switch a group between default and own values; remember typed values |
| `radio`, `setRadio`, `val` | Read and set inputs |
| `params` | Builds the scenario object `p` for `Engine` |
| `suggest` | The three suggested places |
| `fieldIds`, `toHash`, `fromHash` | Scenario link |
| `problem`, `showProblem` | The first problem in a question, and its message |
| `go`, `render`, `renderStep`, `renderResults` | Views, see Flow |
| `renderAnswers`, `renderHero`, `renderCards`, `renderChips` | Answers row, headline, place cards, chosen places |
| `tab` | Opens one results tab |
| `renderSplit`, `renderDetail`, `renderTimeline`, `renderExplore` | The four tabs |
| `shade` | Map color |
| `tip`, `hideTip` | Tooltip |
| `words`, `matches`, `search`, `useTyped` | Place search: matching, the list, and typed text that was not selected |
| `addPlace` | Adds a place and returns a message for the user |
| `start` | Loads data, adds the event handlers, fills the state rules table |
| `esc`, `money`, `signed`, `pct`, `short` | Text helpers. Use `esc()` for all data in HTML |

## Add an income source

1. Add the key to `STREAMS` in `Engine`. The order there is the order in the tables.
2. Add it to the sums in `federalTax` and `stateTax`. Search for `annuity` to find every place.
3. Add a label to `STREAM_LABEL`, and a row with the inputs `<key>` and `<key>Start` in `index.html`.
4. If the row is inside "More sources", add the key to the `moreIncome` line in `fromHash()`.
5. Add the key to `I()` in `tests/engine.test.js`, and a test case.

Old scenario links keep working, because a missing key means an empty field.

## Check after a page change

Serve the folder and use a browser at 1360 px and at 360 px wide. Check that:

- the console has no errors, and the page does not scroll sideways
- all defaults lead to the results, and "Skip" does too
- an empty "own" field stops "Continue" with a message
- a place can be added after the search box loses focus (phone keyboard)
- a reload in a question, and a copied scenario link, both restore the values
- the browser Back button goes to the previous view
