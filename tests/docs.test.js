// Fails when the agent docs no longer match the code or the data. Run: node tests/docs.test.js
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8'), D = 'docs/agents/';
const E = require('../script.js'), problems = [];
const need = (ok, msg) => { if (!ok) problems.push(msg); };
const map = read('AGENTS.md'), sources = read(D + 'DATA_SOURCES.md'), schemas = read(D + 'DATA_SCHEMAS.md'), engine = read(D + 'ENGINE.md'), open = read(D + 'OPEN_ITEMS.md');

// Every data file has a source and a schema, and every file named in the docs exists
const files = fs.readdirSync(path.join(root, 'data'));
files.forEach(f => {
  need(sources.includes('`' + f + '`'), `DATA_SOURCES.md does not list ${f}`);
  need(schemas.includes(f), `DATA_SCHEMAS.md does not describe ${f}`);
});
for (const [n, t] of [['DATA_SOURCES.md', sources], ['DATA_SCHEMAS.md', schemas]])
  (t.match(/\b[a-z][a-z0-9_]*\.json\b/g) || []).forEach(f => need(files.includes(f), `${n} names ${f}, which is not in data/`));

// Every engine export is documented
Object.keys(E).forEach(k => need(engine.includes('`' + k), `ENGINE.md does not describe ${k}`));

// Every function in the page code is in the page map
const page = read(D + 'PAGE.md'), part2 = read('script.js').split('PART 2: PAGE')[1];
[...part2.matchAll(/^  (?:async )?function (\w+)|^  const (\w+) = (?:\([^)]*\)|\w+) =>/gm)].map(m => m[1] || m[2]).forEach(f => need(page.includes('`' + f + '`'), `PAGE.md does not describe ${f}`));

// Every key used in the state rules is documented
const st = JSON.parse(read('data/state_income_tax.json')).states, keys = new Set();
Object.values(st).forEach(s => {
  Object.keys(s).forEach(k => keys.add(k));
  (s.retirement || []).forEach(r => Object.keys(r).forEach(k => keys.add(k)));
  Object.keys(s.social_security || {}).forEach(k => keys.add(k));
});
keys.forEach(k => need(schemas.includes('`' + k + '`'), `DATA_SCHEMAS.md does not describe the state key ${k}`));

// Every state shows a pension rule and an annuity rule, with a source
Object.entries(st).forEach(([k, s]) => need(s.pension_rule && s.annuity_rule && (!s.rates || (s.rule_sources || []).length), `state_income_tax.json: ${k} has no pension rule, annuity rule or source`));

// Tax year, price year and the count of unconfirmed states agree with the docs
const checks = Object.values(st).filter(s => (s.check || []).length).length;
need(open.includes(`${checks} of ${Object.keys(st).length} places`), `OPEN_ITEMS.md: the count of places with unconfirmed rules is now ${checks} of ${Object.keys(st).length}`);
const row = f => sources.split('\n').find(l => l.startsWith('| `' + f + '`')) || '';
for (const [f, k] of [['federal_tax.json', 'tax_year'], ['state_income_tax.json', 'tax_year'], ['price_levels.json', '_year'], ['spending_profile.json', 'year']])
  need(row(f).includes(String(JSON.parse(read('data/' + f))[k])), `DATA_SOURCES.md has the wrong data year for ${f}`);

// Data freshness: every data file has an entry; a passed date is a reminder, not a failure
const fresh = JSON.parse(read(D + 'freshness.json')).sources, today = process.env.TODAY || new Date().toISOString().slice(0, 10);
files.filter(f => f !== 'bordering.json').forEach(f => need(fresh.some(x => x.file === f), `freshness.json has no entry for ${f}`));
const isDate = d => /^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(Date.parse(d));
fresh.forEach(x => need(isDate(x.checked) && isDate(x.check_after), `freshness.json: ${x.file} has a wrong date`));
need((fresh.find(x => x.file === 'price_levels.json') || { have: '' }).have.includes(String(JSON.parse(read('data/price_levels.json'))._year)), 'freshness.json has the wrong year for price_levels.json');
fresh.filter(x => x.check_after < today).forEach(x => console.log(`CHECK DUE    ${x.file}: have ${x.have}. See ${x.look_at}`));

// The map lists every agent doc and every test, and local links work
fs.readdirSync(path.join(root, D)).forEach(f => need(map.includes(D + f), `AGENTS.md does not link ${f}`));
fs.readdirSync(path.join(root, 'tools')).forEach(f => need(map.includes('tools/' + f), `AGENTS.md does not list tools/${f}`));
fs.readdirSync(__dirname).forEach(f => need(map.includes('tests/' + f), `AGENTS.md does not list tests/${f}`));
['AGENTS.md', 'README.md', ...fs.readdirSync(path.join(root, D)).map(f => D + f)].forEach(f =>
  [...read(f).matchAll(/\]\((?!https?:)([^)#]+)/g)].forEach(m => need(fs.existsSync(path.join(root, path.dirname(f), m[1])), `${f} has a broken link: ${m[1]}`)));

problems.forEach(p => console.log('OUT OF DATE  ' + p));
console.log(problems.length ? `${problems.length} problem(s)` : 'docs match');
process.exit(problems.length ? 1 : 0);
