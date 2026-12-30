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

// Every key used in the state rules is documented
const st = JSON.parse(read('data/state_income_tax.json')).states, keys = new Set();
Object.values(st).forEach(s => {
  Object.keys(s).forEach(k => keys.add(k));
  (s.retirement || []).forEach(r => Object.keys(r).forEach(k => keys.add(k)));
  Object.keys(s.social_security || {}).forEach(k => keys.add(k));
});
keys.forEach(k => need(schemas.includes('`' + k + '`'), `DATA_SCHEMAS.md does not describe the state key ${k}`));

// Tax year, price year and the count of unconfirmed states agree with the docs
const checks = Object.values(st).filter(s => (s.check || []).length).length;
need(open.includes(`${checks} of ${Object.keys(st).length} places`), `OPEN_ITEMS.md: the count of places with unconfirmed rules is now ${checks} of ${Object.keys(st).length}`);
const row = f => sources.split('\n').find(l => l.startsWith('| `' + f + '`')) || '';
for (const [f, k] of [['federal_tax.json', 'tax_year'], ['state_income_tax.json', 'tax_year'], ['price_levels.json', '_year'], ['spending_profile.json', 'year']])
  need(row(f).includes(String(JSON.parse(read('data/' + f))[k])), `DATA_SOURCES.md has the wrong data year for ${f}`);

// The map lists every agent doc and every test, and local links work
fs.readdirSync(path.join(root, D)).forEach(f => need(map.includes(D + f), `AGENTS.md does not link ${f}`));
fs.readdirSync(__dirname).forEach(f => need(map.includes('tests/' + f), `AGENTS.md does not list tests/${f}`));
['AGENTS.md', 'README.md', ...fs.readdirSync(path.join(root, D)).map(f => D + f)].forEach(f =>
  [...read(f).matchAll(/\]\((?!https?:)([^)#]+)/g)].forEach(m => need(fs.existsSync(path.join(root, path.dirname(f), m[1])), `${f} has a broken link: ${m[1]}`)));

problems.forEach(p => console.log('OUT OF DATE  ' + p));
console.log(problems.length ? `${problems.length} problem(s)` : 'docs match');
process.exit(problems.length ? 1 : 0);
