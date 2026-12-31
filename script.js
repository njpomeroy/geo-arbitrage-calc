/* =====================================================================
   script.js - Retirement Geo-Arbitrage Calculator (2026 refresh)

   All tax rules, prices, and costs come from the JSON files in data/.
   To update for a new year, edit those files. This script does not change.

   PART 1  Engine: tax and cost math. No page code. Runs in tests too.
   PART 2  Page: guided questions, results, charts, tables.
   ===================================================================== */

/* =========================== PART 1: ENGINE =========================== */
const Engine = (() => {
  const STATE_NAMES = {
    AL:'Alabama',AK:'Alaska',AZ:'Arizona',AR:'Arkansas',CA:'California',CO:'Colorado',CT:'Connecticut',
    DE:'Delaware',DC:'District of Columbia',FL:'Florida',GA:'Georgia',HI:'Hawaii',ID:'Idaho',IL:'Illinois',
    IN:'Indiana',IA:'Iowa',KS:'Kansas',KY:'Kentucky',LA:'Louisiana',ME:'Maine',MD:'Maryland',MA:'Massachusetts',
    MI:'Michigan',MN:'Minnesota',MS:'Mississippi',MO:'Missouri',MT:'Montana',NE:'Nebraska',NV:'Nevada',
    NH:'New Hampshire',NJ:'New Jersey',NM:'New Mexico',NY:'New York',NC:'North Carolina',ND:'North Dakota',
    OH:'Ohio',OK:'Oklahoma',OR:'Oregon',PA:'Pennsylvania',RI:'Rhode Island',SC:'South Carolina',
    SD:'South Dakota',TN:'Tennessee',TX:'Texas',UT:'Utah',VT:'Vermont',VA:'Virginia',WA:'Washington',
    WV:'West Virginia',WI:'Wisconsin',WY:'Wyoming',PR:'Puerto Rico'
  };
  const ABBR = Object.fromEntries(Object.entries(STATE_NAMES).map(([a, n]) => [n, a]));
  const STREAMS = ['ss', 'ira', 'roth', 'ltcg', 'pension', 'annuity', 'other'];
  const D = {};                       // parsed data
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const pctNum = s => (parseFloat(String(s).replace(/[^0-9.]/g, '')) || 0) / 100;

  /* rows = [[threshold, rate], ...]; each rate applies above its threshold */
  function bracketTax(income, rows) {
    let tax = 0;
    for (let i = 0; i < rows.length; i++) {
      const [from, rate] = rows[i];
      if (income <= from) break;
      const to = i + 1 < rows.length ? rows[i + 1][0] : Infinity;
      tax += (Math.min(income, to) - from) * rate;
    }
    return tax;
  }
  /* Tax on "amount" that sits on top of "base" in the bracket table */
  const stackedTax = (base, amount, rows) => bracketTax(base + amount, rows) - bracketTax(base, rows);

  /* ---------- Load raw JSON into lookup tables ---------- */
  function init(raw) {
    D.fed = raw.federal; D.st = raw.stateTax.states; D.price = raw.prices.states;
    D.housing = raw.housing; D.profile = raw.spending.categories;
    D.goods = {}; D.groc = {};
    raw.salesGoods.forEach(r => { D.goods[ABBR[r.State]] = pctNum(r['Statewide Average Combined Rate']); });
    raw.salesGroc.forEach(r => { D.groc[ABBR[r.State]] = pctNum(r['Groceries / Unprepared Food Rate']); });

    const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/[.\s]/g, '');
    // Rent: population-weighted average, because New England towns have separate rows
    const rent = {}, rentSt = {}, pop = {};
    const add = (o, k, v, w) => { (o[k] = o[k] || [0, 0]); o[k][0] += v * w; o[k][1] += w; };
    raw.hud.forEach(r => {
      if (!r.fmr_2br) return;
      const w = r.pop || 1, pk = r.state_code + '|' + norm(r.county);
      pop[pk] = (pop[pk] || 0) + (r.pop || 0);
      add(rent, r.state_code + '|' + norm(r.county), r.fmr_2br, w); add(rentSt, r.state_code, r.fmr_2br, w);
    });
    const avg = a => a ? Math.round(a[0] / a[1]) : null;

    // US average sales tax, weighted by population. Used only to convert price data that excludes sales tax.
    const usAvg = t => { let a = 0, b = 0; for (const s in rentSt) if (t[s] != null && s !== 'PR') { a += t[s] * rentSt[s][1]; b += rentSt[s][1]; } return a / b; };
    D.usGoods = usAvg(D.goods); D.usGroc = usAvg(D.groc);

    D.places = []; D.byId = {};
    const put = p => { D.places.push(p); D.byId[p.id.toLowerCase()] = p; };
    const SK = 'Property Taxes by State and County, 2025 | Tax Foundation Maps';
    const stProp = {};
    raw.propState.filter(r => r.Location_Type === 'Statewide').forEach(r => {
      stProp[ABBR[r.State]] = { rate: pctNum(r['Effective Rate (%)']), home: parseFloat(r['Median Home Value ($)']) };
    });
    const counties = raw.propCounty.filter(r => ABBR[r[SK]]);
    if (!stProp.DC) {
      const dc = counties.find(r => ABBR[r[SK]] === 'DC');
      if (dc) stProp.DC = { rate: dc['Unnamed: 4'], home: dc['Unnamed: 2'] };
    }
    Object.keys(STATE_NAMES).forEach(s => {
      if (!stProp[s]) return;
      put({ id: STATE_NAMES[s] + ' (statewide)', name: STATE_NAMES[s], st: s, level: 'state',
        propRate: stProp[s].rate, home: stProp[s].home, rent: avg(rentSt[s]), flags: [] });
    });
    counties.forEach(r => {
      const s = ABBR[r[SK]], name = String(r['Unnamed: 1']).trim(), flags = [];
      const home = parseFloat(r['Unnamed: 2']);
      if (!home) return;                       // no home value: cannot be compared
      let rate = r['Unnamed: 4'];
      if (rate == null) { rate = stProp[s].rate; flags.push('No county property tax rate; the state average is used.'); }
      let rt = avg(rent[s + '|' + norm(name)]);
      if (!rt) { rt = avg(rentSt[s]); flags.push('No county rent; the state average is used.'); }
      put({ id: name + ', ' + s, name: name + ', ' + s, st: s, level: 'county', pop: pop[s + '|' + norm(name)] || 0, propRate: +rate, home, rent: rt, flags });
    });
    return D;
  }
  const find = id => D.byId[String(id || '').trim().toLowerCase()] || null;

  /* ---------- Federal tax for one year ---------- */
  function federalTax(inc, filing, age, persons, year) {
    const F = D.fed, S = F.social_security;
    const nonSS = inc.pension + inc.ira + inc.ltcg + inc.annuity + inc.other;      // Roth is never counted
    // Taxable part of Social Security (IRS Pub. 915 worksheet)
    const prov = nonSS + inc.ss / 2, b1 = S.base[filing], b2 = S.second[filing];
    let taxSS = 0;
    if (prov > b2) taxSS = Math.min(.85 * inc.ss, .85 * (prov - b2) + Math.min(.5 * inc.ss, .5 * (b2 - b1)));
    else if (prov > b1) taxSS = Math.min(.5 * inc.ss, .5 * (prov - b1));
    const agi = nonSS + taxSS;

    const old = age >= 65 ? persons : 0;
    let ded = F.standard_deduction[filing] + old * F.extra_deduction_65_per_person[filing];
    const sd = F.senior_deduction;
    let senior = 0;
    if (old && year >= sd.first_year && year <= sd.last_year)
      senior = old * Math.max(0, sd.per_person - sd.phaseout_rate * Math.max(0, agi - sd.phaseout_start[filing]));
    const taxable = Math.max(0, agi - ded - senior);
    const gains = Math.min(inc.ltcg, taxable);          // the deduction uses up ordinary income first
    const ordinary = taxable - gains;
    const ordTax = bracketTax(ordinary, F.brackets[filing]);
    const gainTax = stackedTax(ordinary, gains, F.capital_gains[filing]);
    const niit = F.niit.rate * Math.min(inc.ltcg, Math.max(0, agi - F.niit.threshold[filing]));

    // Share the ordinary tax among the streams in proportion to their taxable amounts
    const base = { ss: taxSS, pension: inc.pension, ira: inc.ira, annuity: inc.annuity, other: inc.other };
    const sum = base.ss + base.pension + base.ira + base.annuity + base.other, by = { roth: 0, ltcg: gainTax + niit };
    for (const k in base) by[k] = sum ? ordTax * base[k] / sum : 0;
    return { tax: ordTax + gainTax + niit, by, agi, taxSS, ded, filing };
  }

  /* ---------- State (and average local) income tax for one year ---------- */
  function stateSS(rule, inc, fed, f, age) {
    if (!rule) return 0;
    const t = fed.taxSS, agi = fed.agi;
    if (rule.taxed || rule.credit) return t;
    if (rule.exempt_age && age >= rule.exempt_age) return 0;
    if (rule.agi_fade) { const [a, b] = rule.agi_fade[f]; return t * clamp((agi - a) / (b - a), 0, 1); }
    if (rule.min_age && age < rule.min_age) return t;
    if (agi <= rule.agi_max[f]) return 0;
    if (rule.max_share_above) return Math.min(t, rule.max_share_above * inc.ss);
    if (rule.step_fade) return t * clamp(Math.ceil((agi - rule.agi_max[f]) / rule.step_fade.per) * rule.step_fade.share, 0, 1);
    if (rule.exempt_age) return Math.max(0, t - 20000);              // Colorado, age 55-64
    return t;
  }

  function stateTax(st, inc, fed, age, persons, holders) {
    const R = D.st[st], f = fed.filing, by = { ss: 0, pension: 0, ira: 0, ltcg: 0, annuity: 0, other: 0, roth: 0 };
    if (!R || !R.rates) {
      const g = R && R.capital_gains_only;
      if (g) by.ltcg = Math.max(0, inc.ltcg - g.exempt) * g.rate;
      return { tax: by.ltcg, by };
    }
    const old = age >= 65 ? persons : 0, who = Math.min(persons, holders);
    const amt = { ss: stateSS(R.social_security, inc, fed, f, age), pension: inc.pension, ira: inc.ira, ltcg: inc.ltcg, annuity: inc.annuity, other: inc.other };
    if (R.gain_exclusion) amt.ltcg *= 1 - R.gain_exclusion;
    if (R.gain_flat_exclusion) amt.ltcg = Math.max(0, amt.ltcg - R.gain_flat_exclusion);

    // Pension / IRA exclusions
    (R.retirement || []).forEach(x => {
      const c = x.caps.filter(c => age >= c[0]).pop();
      if (!c) return;
      let room = c[1] == null ? Infinity : c[1] * who;
      if (x.household_cap) room = Math.min(room, x.household_cap[f]);
      if (x.reduce_by === 'ss') room -= inc.ss;
      if (x.reduce_by === 'taxable_ss') room -= fed.taxSS;
      let k = 1;
      if (x.agi_max && fed.agi > x.agi_max[f]) k = 0;
      if (x.agi_fade) { const [a, b] = x.agi_fade[f]; k = clamp(1 - (fed.agi - a) / (b - a), 0, 1); }
      if (x.tiers) { const t = x.tiers[f].find(t => fed.agi - fed.taxSS <= t[0]); k = t ? t[1] : 0; }
      if (x.dollar_fade) room -= Math.max(0, fed.agi - fed.taxSS - x.dollar_fade[f]);
      room = Math.max(0, room);
      // A tier percentage limits the share of income that is excluded; the cap limits the dollars
      x.streams.filter(s => age >= ((x.min_age_for || {})[s] || 0)).forEach(s => { const cut = Math.min(amt[s] * k, room); amt[s] -= cut; room -= cut; });
    });

    // Deductions and exemptions
    let ded = R.deduction[f];
    if (R.deduction_fade) {
      const z = R.deduction_fade;
      ded = Math.max(z.floor[f], ded - z.rate[f] * Math.max(0, fed.agi - z.start[f]));
    }
    let ex = R.exemption[f];
    if (R.exemption_fade) ex = Math.max(0, ex - Math.max(0, fed.agi - R.exemption_fade.start[f]));
    ded += ex;
    if (R.federal_aged) ded += old * D.fed.extra_deduction_65_per_person[f];
    if (R.aged) {
      let k = 1;
      if (R.aged_fade) { const [a, b] = R.aged_fade[f]; k = clamp(1 - (fed.agi - a) / (b - a), 0, 1); }
      ded += old * R.aged * k;
    }
    if (R.age_deduction && age >= R.age_deduction.min_age)
      ded += Math.max(0, R.age_deduction.per_person * persons - Math.max(0, fed.agi - fed.taxSS - R.age_deduction.dollar_fade[f]));
    if (R.federal_tax_deduction) ded += Math.min(fed.tax, R.federal_tax_deduction.cap ?? Infinity);

    // Tax
    const ord = amt.ss + amt.pension + amt.ira + amt.annuity + amt.other;
    let ordTax, gainTax;
    if (R.gain_rates) {
      const ordTaxable = Math.max(0, ord - ded), g = Math.max(0, amt.ltcg - Math.max(0, ded - ord));
      ordTax = bracketTax(ordTaxable, R.rates[f]);
      gainTax = stackedTax(R.puerto_rico ? 0 : ordTaxable, g, R.gain_rates[f]);
    } else {
      const taxable = Math.max(0, ord + amt.ltcg - ded), g = Math.min(amt.ltcg, taxable);
      ordTax = bracketTax(taxable - g, R.rates[f]);
      gainTax = stackedTax(taxable - g, g, R.rates[f]);
      if (R.gain_max_rate) gainTax = Math.min(gainTax, g * R.gain_max_rate);
    }
    let credit = R.credit[f] + old * (R.aged_credit || 0);
    if (R.utah_credit) {
      const u = R.utah_credit;
      credit += Math.max(0, u.rate * fed.ded - u.fade_rate * Math.max(0, fed.agi - u.fade_start[f]));
    }
    const sr = R.social_security;
    if (sr && sr.credit) credit += Math.max(0, fed.taxSS * R.rates[f][0][1] - sr.fade_rate * Math.max(0, fed.agi - sr.fade_start[f]));
    // Puerto Rico: local credit for federal tax on the same income
    if (R.puerto_rico && fed.agi > 0) credit += Math.min(ordTax, fed.tax * (inc.pension + inc.ira + inc.annuity + inc.other) / fed.agi);

    const before = ordTax + gainTax, keep = before > 0 ? Math.max(0, before - credit) / before : 0;
    const local = (R.local_rate || 0) * Math.max(0, ord + amt.ltcg - ded);
    for (const k of ['ss', 'pension', 'ira', 'annuity', 'other'])
      by[k] = ord ? (ordTax * keep) * amt[k] / ord : 0;
    by.ltcg = gainTax * keep;
    const tot = ord + amt.ltcg;
    if (local) for (const k of ['ss', 'pension', 'ira', 'annuity', 'other', 'ltcg']) by[k] += local * amt[k] / tot;
    return { tax: before * keep + local, by };
  }

  function incomeTax(st, inc, filing, age, persons, holders, year) {
    // Gains of a Puerto Rico resident are local income, not federal income
    const pr = D.st[st] && D.st[st].puerto_rico;
    const fed = federalTax(pr ? { ...inc, ltcg: 0 } : inc, filing, age, persons, year);
    const state = stateTax(st, inc, fed, age, persons, holders);
    return { fed, state, tax: fed.tax + state.tax };
  }

  /* ---------- All retirement years for one state ---------- */
  function yearList(p) {
    const out = [], first = Math.max(p.retireYear, p.nowYear), last = p.nowYear + (p.endAge - p.age);
    for (let y = first; y <= last; y++) {
      const single = p.status === 'single' || (p.singleYear && y >= p.singleYear);
      const inc = {};
      STREAMS.forEach(s => { inc[s] = y >= p[s].start ? p[s].amount : 0; });
      if (single && p.status !== 'single') inc.ss *= p.ssKeep / 100;
      out.push({ year: y, age: p.age + y - p.nowYear, filing: single ? 'single' : 'married', persons: single ? 1 : 2, inc });
    }
    return out;
  }
  function stateYears(p, st) {
    return yearList(p).map(y => {
      const t = incomeTax(st, y.inc, y.filing, y.age, y.persons, p.holders, y.year);
      const gross = STREAMS.reduce((a, s) => a + y.inc[s], 0);
      return { ...y, gross, fed: t.fed.tax, state: t.state.tax, taxSS: t.fed.taxSS, fedBy: t.fed.by, stBy: t.state.by };
    });
  }

  /* ---------- Prices and sales tax ----------
     BEA price levels use CPI prices, which already include sales tax. So sales tax is
     never subtracted a second time. salesShare only shows how much of the spending is tax. */
  function living(st) {
    const P = D.price[st], sum = D.profile.reduce((a, c) => a + c.annual, 0);
    let local = 0, tax = 0;
    D.profile.forEach(c => {
      const rate = c.tax === 'goods' ? D.goods[st] : c.tax === 'grocery' ? D.groc[st] : 0;
      let level = P.by_category ? P.by_category[c.name] : P[c.price];
      if (P.add_sales_tax && c.tax !== 'none')
        level *= (1 + rate * c.taxable_share) / (1 + (c.tax === 'goods' ? D.usGoods : D.usGroc) * c.taxable_share);
      const cost = c.annual * level / 100;
      local += cost; tax += cost * c.taxable_share * (rate || 0) / (1 + (rate || 0));
    });
    return { index: local / sum, salesShare: tax / local, typical: local / 12 };
  }

  /* ---------- Housing: only money that leaves each month. No equity. ---------- */
  function housing(p, place, home) {
    const H = D.housing, ins = H.insurance[place.st], same = place.id === home.id || !p.scaleHousing;
    if (p.tenure === 'renter') {
      const rent = Math.round(same ? p.rent : p.rent * place.rent / home.rent);
      const memo = rent * 12 / H.rental_yield * H.property_tax_share_in_rent * place.propRate / 12;
      return { value: rent, total: rent + ins.renter / 12, items: [['Rent', rent], ["Renter's insurance", ins.renter / 12]], memo };
    }
    const v = Math.round(same ? p.homeValue : p.homeValue * place.home / home.home);
    const items = [['Property tax', v * place.propRate / 12], ['Homeowner insurance', ins.homeowner / 12], ['Maintenance', v * H.maintenance_rate / 12]];
    return { value: v, total: items.reduce((a, i) => a + i[1], 0), items, memo: null };
  }

  /* ---------- Result for one place. All values are dollars per month. ---------- */
  function evaluate(p, place, home, cache = {}) {
    const ys = cache[place.st] || (cache[place.st] = stateYears(p, place.st));
    const n = ys.length || 1, mean = f => ys.reduce((a, y) => a + f(y), 0) / n / 12;
    const h = housing(p, place, home), L = living(place.st), LH = living(home.st);
    const finish = afterTax => {
      const left = afterTax - h.total;
      return { left, sales: Math.max(0, left) * L.salesShare, real: left * LH.index / L.index };
    };
    const gross = mean(y => y.gross), fed = mean(y => y.fed), state = mean(y => y.state);
    const m = finish(gross - fed - state);
    return { place, gross, fed, state, housing: h, ...m, index: L.index, salesShare: L.salesShare, typical: L.typical,
      taxRate: gross ? (fed + state + m.sales + (h.memo == null ? h.items[0][1] : 0)) / gross : 0,
      years: () => ys.map(y => ({ ...y, ...finish((y.gross - y.fed - y.state) / 12), housing: h.total })) };
  }

  return { init, find, data: D, STATE_NAMES, STREAMS, bracketTax, federalTax, stateTax, incomeTax, yearList, stateYears, living, housing, evaluate };
})();
if (typeof module !== 'undefined') module.exports = Engine;

/* ============================ PART 2: PAGE ============================ */
if (typeof document !== 'undefined') (() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = n => (n < -0.5 ? '−$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
  const signed = n => Math.abs(n) < 0.5 ? '$0' : (n > 0 ? '+$' : '−$') + Math.abs(Math.round(n)).toLocaleString('en-US');
  const pct = (n, d = 1) => (n * 100).toFixed(d) + '%';
  const short = p => p.level === 'state' ? p.name : p.name.replace(/ (County|Parish|Municipio|Borough|Census Area),/, ',');

  const FILES = { federal: 'federal_tax', stateTax: 'state_income_tax', prices: 'price_levels', housing: 'housing_costs',
    spending: 'spending_profile', salesGoods: 'sales_tax_goods', salesGroc: 'sales_tax_groceries',
    propCounty: 'property_tax_by_county', propState: 'property_tax_statewide', hud: 'hud_2br_rent' };
  const STREAM_LABEL = { ss: 'Social Security', pension: 'Pension', ira: 'IRA / 401(k)', ltcg: 'Long-term gains', annuity: 'Annuities', other: 'Other taxable', roth: 'Roth' };
  const NUM = ['age', 'retireYear', 'endAge', 'singleYear', 'ssKeep', 'homeValue', 'rent', 'spend'];
  const SEL = ['holders'], RADIO = ['status', 'tenure'];
  const LINE = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17'];
  const REGIONS = {
    West: 'AK AZ CA CO HI ID MT NV NM OR UT WA WY', Midwest: 'IL IN IA KS MI MN MO NE ND OH SD WI',
    South: 'AL AR DE DC FL GA KY LA MD MS NC OK SC TN TX VA WV', Northeast: 'CT ME MA NH NJ NY PA RI VT', Territory: 'PR' };
  // Tile map positions: [column, row]
  const GRID = { AK:[0,0],ME:[10,0],VT:[9,1],NH:[10,1],WA:[0,2],ID:[1,2],MT:[2,2],ND:[3,2],MN:[4,2],IL:[5,2],WI:[6,2],MI:[7,2],NY:[8,2],RI:[9,2],MA:[10,2],
    OR:[0,3],NV:[1,3],WY:[2,3],SD:[3,3],IA:[4,3],IN:[5,3],OH:[6,3],PA:[7,3],NJ:[8,3],CT:[9,3],CA:[0,4],UT:[1,4],CO:[2,4],NE:[3,4],MO:[4,4],KY:[5,4],WV:[6,4],VA:[7,4],MD:[8,4],DE:[9,4],
    AZ:[1,5],NM:[2,5],KS:[3,5],AR:[4,5],TN:[5,5],NC:[6,5],SC:[7,5],DC:[8,5],OK:[3,6],LA:[4,6],MS:[5,6],AL:[6,6],GA:[7,6],HI:[0,7],TX:[3,7],FL:[8,7],PR:[10,7] };

  let places = ['Cache County, UT'];   // the first is home
  let focus = null, shown = 50, last = null;
  let view = 1, reached = 1, done = false;   // view: question 1 to 5, or 6 for the results

  /* ---------- Defaults or own values ----------
     Each group is 'd' (use the default) or 'm' (use my own). mine keeps what the user typed when they switch back and forth. */
  const now = new Date().getFullYear();
  const STARTS = Engine.STREAMS.map(s => s + 'Start');
  const GROUPS = { home: ['homeValue', 'rent'], plan: ['retireYear', 'endAge', 'singleYear', 'ssKeep', 'holders'], income: [...Engine.STREAMS, ...STARTS], spend: ['spend'], places: [] };
  const EXAMPLE = { ss: 36000, ira: 30000, ltcg: 10000 };
  const mode = { home: 'd', plan: 'd', income: 'd', spend: 'd', places: 'd' }, mine = {};
  const radio = name => document.querySelector(`input[name="${name}"]:checked`).value;
  const setRadio = (name, v) => { const el = [...document.getElementsByName(name)].find(x => x.value === v); if (el) el.checked = true; };
  const val = id => { const v = parseFloat($(id).value); return isFinite(v) ? v : 0; };

  function defaults(g) {
    const h = Engine.find(places[0]), set = {};
    if (g === 'home') Object.assign(set, { homeValue: h.home, rent: h.rent });
    if (g === 'plan') Object.assign(set, { retireYear: now, endAge: Math.max(90, (val('age') || 65) + 5), singleYear: '', ssKeep: 100, holders: 2 });
    if (g === 'income') { Engine.STREAMS.forEach(s => { set[s] = EXAMPLE[s] || ''; }); STARTS.forEach(s => { set[s] = now; }); }
    if (g === 'spend') set.spend = '';
    return set;
  }
  const fill = o => Object.entries(o).forEach(([k, v]) => { $(k).value = v; });
  const applyDefaults = () => Object.keys(GROUPS).forEach(g => { if (mode[g] === 'd') fill(defaults(g)); });
  const keep = g => { mine[g] = Object.fromEntries(GROUPS[g].map(i => [i, $(i).value])); };
  function setMode(g, m) {
    mode[g] = m; setRadio('m-' + g, m);
    if (m === 'd' || g === 'places') return;
    const blank = defaults(g);                      // money starts empty; years and shares start at the default
    if (g === 'home') blank.homeValue = blank.rent = '';
    if (g === 'income') Engine.STREAMS.forEach(s => { blank[s] = ''; });
    fill(mine[g] || blank);
  }

  function params() {
    const p = { nowYear: now, age: val('age') || 65, retireYear: val('retireYear'), endAge: val('endAge') || 90,
      status: radio('status'), singleYear: val('singleYear'), ssKeep: $('ssKeep').value === '' ? 100 : Math.min(100, Math.max(0, val('ssKeep'))),
      holders: +$('holders').value, tenure: radio('tenure'), scaleHousing: $('scaleHousing').checked,
      homeValue: Math.max(0, val('homeValue')), rent: Math.max(0, val('rent')) };
    Engine.STREAMS.forEach(s => { p[s] = { amount: Math.max(0, val(s)), start: val(s + 'Start') }; });
    return p;
  }

  /* Suggested places: the county (100,000+ people) with the most living money, in the home state, in a neighboring state and in the country */
  function suggest(p, home) {
    const cache = {}, near = BORDER[home.st] || [], out = [];
    const all = Engine.data.places.filter(x => x.level === 'county' && x.pop >= 100000 && x.id !== home.id && x.st !== 'PR')
      .map(x => [x, Engine.evaluate(p, x, home, cache).real]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
    for (const ok of [x => x.st === home.st, x => near.includes(x.st), () => true]) {
      const x = all.find(x => ok(x) && !out.includes(x)); if (x) out.push(x);
    }
    return out.map(x => x.id);
  }

  /* ---------- Scenario link ---------- */
  function fieldIds() { return [...NUM, ...SEL, ...Engine.STREAMS, ...STARTS]; }
  function toHash() {
    const q = new URLSearchParams();
    fieldIds().forEach(i => q.set(i, $(i).value));
    RADIO.forEach(i => q.set(i, radio(i)));
    q.set('scale', $('scaleHousing').checked ? 1 : 0);
    q.set('own', Object.keys(mode).filter(g => mode[g] === 'm').join('.'));     // groups with the user's own values
    if (view < 6) { q.set('step', view); q.set('reached', reached); if (done) q.set('done', 1); }
    places.forEach(x => q.append('at', x));
    return q.toString();
  }
  function fromHash() {
    if (location.hash.length < 5) return false;
    const q = new URLSearchParams(location.hash.slice(1)), has = q.has('own');
    if (!q.has('ss')) return false;
    const at = q.getAll('at').map(Engine.find).filter(Boolean).map(x => x.id);
    if (at.length) places = [...new Set(at)].slice(0, 6);
    // A link from the earlier version has no 'own': every value in it was visible to the user, so keep them all
    const own = has ? q.get('own').split('.') : ['home', 'plan', 'income', 'places', ...(q.get('spend') ? ['spend'] : [])];
    Object.keys(mode).forEach(g => setMode(g, own.includes(g) ? 'm' : 'd'));
    fieldIds().forEach(i => { if (q.has(i)) $(i).value = q.get(i); });
    RADIO.forEach(i => { if (q.has(i)) setRadio(i, q.get(i)); });
    if (q.has('scale')) $('scaleHousing').checked = q.get('scale') === '1';
    Object.keys(GROUPS).forEach(g => { if (mode[g] === 'm') keep(g); });
    $('useYears').checked = STARTS.some(s => val(s) !== now);
    $('moreIncome').open = ['pension', 'annuity', 'other'].some(s => val(s)); $('widowBox').open = !!val('singleYear');
    const step = Math.min(5, Math.max(0, parseInt(q.get('step'), 10) || 0));
    view = step || 6; done = !step || q.get('done') === '1'; reached = done ? 5 : Math.max(view, Math.min(5, +q.get('reached') || 1));
    return true;
  }

  /* ---------- Questions ---------- */
  const STEPS = ['Home', 'Household', 'Income', 'Living costs', 'Places'];

  // The first problem in a question: [message, field to correct]
  function problem(step) {
    const p = params(), blank = id => !(val(id) > 0);
    if (step === 1 && mode.home === 'm') {
      if (p.tenure === 'owner' && blank('homeValue')) return ['Enter your home value, or use the typical amount.', 'homeValue'];
      if (p.tenure === 'renter' && blank('rent')) return ['Enter your rent, or use the typical amount.', 'rent'];
    }
    if (step === 2) {
      if (val('age') < 40 || val('age') > 105) return ['Enter an age from 40 to 105.', 'age'];
      if (p.endAge <= p.age) return ['"Plan to age" must be higher than your age now.', 'endAge'];
      if (!Engine.yearList(p).length) return ['The retirement year is after the end of the plan.', 'retireYear'];
    }
    if (step === 3 && !Engine.STREAMS.some(s => p[s].amount)) return ['Enter at least one income amount, or use the example.', 'ss'];
    if (step === 4 && mode.spend === 'm' && blank('spend')) return ['Enter your living costs, or use a typical household.', 'spend'];
    if (step === 5 && places.length < 2 && mode.places === 'm') return ['Add at least one place, or let the app suggest places.', 'addPlace'];
    return null;
  }
  const showProblem = bad => { $('error').textContent = bad ? bad[0] : ''; if (bad) $(bad[1]).focus(); };

  // Move to a question (1 to 5) or to the results (6). A question with a problem stops the move.
  function go(to, record = true) {
    if (to > view || to === 6) for (let s = to === 6 ? 1 : view; s < to; s++) {
      const bad = problem(s);
      if (bad) { if (s !== view) { view = s; render(); } showProblem(bad); return; }
    }
    showProblem(null); $('home').value = places[0]; $('addPlace').value = '';
    view = to; reached = Math.max(reached, Math.min(5, to)); if (to === 6) { done = true; reached = 5; focus = null; tab('split'); }
    if (record) try { history.pushState({ view }, ''); } catch { /* some frames block history */ }
    render(); scrollTo(0, 0);
    (view === 6 ? $('heroTitle') : document.querySelector(`[data-step="${view}"] h2`)).focus({ preventScroll: true });
  }

  /* ---------- Main update ---------- */
  function render() {
    applyDefaults();
    $('wizard').hidden = view === 6; $('results').hidden = view !== 6;
    if (view === 6) renderResults(); else renderStep();
    try { history.replaceState({ view }, '', '#' + toHash()); } catch { /* some frames block history */ }
  }

  function renderStep() {
    const p = params(), home = Engine.find(places[0]), own = p.tenure === 'owner', r = Engine.evaluate(p, home, home);
    document.querySelectorAll('[data-step]').forEach(x => { x.hidden = +x.dataset.step !== view; });
    document.querySelectorAll('[data-mine]').forEach(x => { x.hidden = mode[x.dataset.mine] !== 'm'; });
    $('nav').innerHTML = STEPS.map((x, i) => `<li class="${i < reached ? 'done' : ''}"><button type="button" data-go="${i + 1}" ${i + 1 === view ? 'aria-current="step"' : ''} ${i + 1 > reached ? 'disabled' : ''}>${x}</button></li>`).join('');
    $('navText').textContent = `Question ${view} of 5: ${STEPS[view - 1]}`;
    $('back').hidden = view === 1; $('skip').hidden = done || view === 5;
    $('go').textContent = done || view === 5 ? 'See my results' : 'Continue';
    $('skip').textContent = view === 1 ? 'Skip to results with defaults' : 'Use defaults for the rest';

    $('ownerBox').hidden = !own; $('renterBox').hidden = own;
    $('homeQ').textContent = own ? 'What is your home worth?' : 'What is your rent?';
    $('homeD').textContent = own ? `${money(home.home)}, the median home value in ${home.name}` : `${money(home.rent)} per month, the HUD fair market rent for two bedrooms in ${home.name}`;
    $('marriedBox').hidden = p.status !== 'married';
    const d = defaults('plan');
    $('planD').textContent = `Retired from ${d.retireYear}, planned to age ${d.endAge}` + (p.status === 'married' ? ', filing jointly the whole time.' : '.');
    $('incomeD').textContent = `${money(EXAMPLE.ss + EXAMPLE.ira + EXAMPLE.ltcg)} a year: ${money(EXAMPLE.ss)} Social Security, ${money(EXAMPLE.ira)} from an IRA and ${money(EXAMPLE.ltcg)} in long-term gains. This is only an example.`;
    document.querySelector('[data-mine=income]').classList.toggle('years', $('useYears').checked);
    const total = Engine.STREAMS.reduce((a, s) => a + p[s].amount, 0);
    $('incomeSum').textContent = `Total: ${money(total)} a year, or ${money(total / 12)} a month`;
    $('spendD').textContent = `${money(r.typical)} per month in ${home.name}. National survey of households aged 65+ (BLS, 2022), adjusted to local prices.`;
    if (view === 5) {
      if (mode.places === 'd') places = [places[0], ...suggest(p, home)];
      $('placesD').textContent = mode.places === 'd' ? places.slice(1).map(x => short(Engine.find(x))).join('; ') + '. The most living money in your state, in a neighboring state and nationwide, among counties with 100,000 people or more.' : 'The most living money in your state, in a neighboring state and nationwide, among counties with 100,000 people or more.';
    }
    renderChips();

    // The month so far
    const tax = r.fed + r.state, h = r.housing.total, sum = Math.max(1, tax + h + Math.max(0, r.left)), col = document.querySelectorAll('.col i');
    [tax, h, Math.max(0, r.left)].forEach((x, i) => { col[i].style.flexGrow = x / sum; });
    $('mIn').textContent = money(r.gross); $('mTax').textContent = '−' + money(tax); $('mHouse').textContent = '−' + money(h); $('mLeft').textContent = r.gross ? money(r.left) : '–';
    if (!r.gross) { col.forEach(c => { c.style.flexGrow = 0; }); $('mNote').textContent = 'Enter an income to see what is left.'; return; }
    $('mNote').classList.toggle('short', !!r.gross && r.left < 0);
    if (r.left < 0) { $('mNote').textContent = 'Taxes and housing cost more than this income. Check that each amount is per year, not per month.'; return; }
    const used = [['income', 'example income'], ['home', own ? 'typical home value' : 'typical rent'], ['plan', 'simple timeline']].filter(x => mode[x[0]] === 'd').map(x => x[1]);
    $('mNote').textContent = `In ${home.name}.` + (used.length ? ` Uses the ${used.join(', ').replace(/, ([^,]*)$/, ' and $1')}.` : ' Uses your own numbers.');
  }

  function renderResults() {
    const p = params(), cache = {}, home = Engine.find(places[0]);
    if (mode.places === 'd') places = [places[0], ...suggest(p, home)];
    const res = places.map(x => Engine.evaluate(p, Engine.find(x), home, cache));
    if (focus === null || focus >= res.length) focus = res.reduce((b, r, i) => r.real > res[b].real ? i : b, 0);
    last = { p, home, res, cache };
    last.life = val('spend') ? 'your current lifestyle' : 'a typical 65+ lifestyle';
    last.spend = val('spend') || res[0].typical;
    renderHero(); renderAnswers(); renderCards(); renderSplit(); renderDetail(); renderTimeline(); renderExplore();
  }

  function renderAnswers() {
    const { p, home, spend } = last, gross = Engine.STREAMS.reduce((a, s) => a + p[s].amount, 0);
    const how = g => mode[g] === 'd' ? ' (default)' : '';
    $('answers').innerHTML = [
      `${home.name}, ${p.tenure === 'owner' ? `own, ${money(p.homeValue)}` : `rent, ${money(p.rent)}/mo`}${how('home')}`,
      `Age ${p.age}, ${p.status}, ${p.retireYear > now ? `retire ${p.retireYear}, ` : ''}plan to ${p.endAge}`,
      `${money(gross)} a year${mode.income === 'd' ? ' (example)' : ''}`, `${money(spend)} a month${how('spend')}`,
      `${places.length - 1} compared${mode.places === 'd' ? ' (suggested)' : ''}`
    ].map((x, i) => `<li><span>${STEPS[i]}</span><b>${esc(x)}</b><button type="button" class="link" data-go="${i + 1}" aria-label="Change ${STEPS[i].toLowerCase()}">Change</button></li>`).join('');
  }

  function tab(name) {
    document.querySelectorAll('#tabs button').forEach(b => {
      const on = b.id === 't-' + name; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; $('p-' + b.id.slice(2)).hidden = !on;
    });
  }

  function renderChips() {
    $('chips').innerHTML = places.slice(1).map((x, i) => `<li>${esc(Engine.find(x).name)}<button type="button" data-rm="${i + 1}" aria-label="Remove ${esc(x)}">×</button></li>`).join('');
    $('addPlace').disabled = places.length >= 6;
    $('addPlace').placeholder = places.length >= 6 ? 'Five places is the limit' : 'Type a county or state';
  }

  function renderHero() {
    const { res } = last, h = res[0], best = res.slice(1).sort((a, b) => b.real - a.real)[0], d = best ? best.real - h.real : 0;
    $('heroTitle').textContent = !best ? `You have ${money(h.left)} a month to live on` : d >= 1 ? `${best.place.name} would give you ${money(d)} more to live on each month` : 'Home beats every place on your list';
    $('heroSay').textContent = `At home in ${h.place.name}, taxes and housing leave you ${money(h.left)} a month for food, healthcare, transport, goods and services.` +
      (!best ? '' : d >= 1 ? ` In ${best.place.name}, you would have what ${money(best.real)} buys at home.` : ` The closest is ${best.place.name}, at ${money(-d)} less a month.`);
  }

  function renderCards() {
    const { res, spend, life } = last, h = res[0];
    const order = res.map((r, i) => i).sort((a, b) => res[b].real - res[a].real);
    $('cards').innerHTML = order.map((i, rank) => {
      const r = res[i], d = r.real - h.real, cost = spend * r.index / h.index;
      const spare = r.left - cost, price = r.index / h.index - 1;
      return `<button type="button" class="card ${i === focus ? 'on' : ''}" data-focus="${i}" aria-pressed="${i === focus}">
        <span class="card-top"><span class="rank">${rank + 1}</span><b>${esc(short(r.place))}</b>${i === 0 ? '<span class="tag">Home</span>' : ''}</span>
        ${i === 0 ? `<span class="num">${money(r.left)}<small>a month to live on</small></span>`
          : `<span class="num ${d >= 0 ? 'up' : 'down'}">${signed(d)}<small>a month vs. home</small></span><span><b>${money(r.left)}</b> left to live on</span>`}
        <span class="fine">${i === 0 ? 'The other places are compared with this.' : `Prices ${Math.abs(price) < .005 ? 'match' : pct(Math.abs(price)) + (price < 0 ? ' below' : ' above')} home. Buys what ${money(r.real)} buys at home.`}</span>
        <span class="fine">${spare >= 0 ? `Covers ${life} with ${money(spare)} to spare` : `${money(-spare)} short of ${life}`}</span>
      </button>`;
    }).join('');
  }

  /* ---------- Chart: where each month's income goes ---------- */
  const PARTS = [['Income tax', '#257de0', r => r.fed + r.state], ['Housing', '#f47230', r => r.housing.total], ['Sales tax in what you buy', '#6a4ce2', r => r.sales], ['Everything else you buy', '#00b894', r => r.left - r.sales]];
  function renderSplit() {
    const { res } = last;
    $('split').innerHTML = `<div class="legend">${PARTS.map(p => `<span><i style="background:${p[1]}"></i>${p[0]}</span>`).join('')}</div>` + res.map(r => {
      const v = PARTS.map(p => Math.max(0, p[2](r))), sum = v.reduce((a, b) => a + b, 0) || 1;
      return `<div class="bar-row"><span class="bar-name">${esc(short(r.place))}</span><div class="bar" role="img" aria-label="${esc(PARTS.map((p, i) => p[0] + ' ' + money(p[2](r))).join(', '))}">${v.map((x, i) =>
        `<span style="flex:${x / sum} 0 0;background:${PARTS[i][1]}" data-tip="${PARTS[i][0]}: ${money(PARTS[i][2](r))}/mo (${pct(x / (r.gross || 1), 0)} of income)">${x / sum > .1 ? money(x) : ''}</span>`).join('')}</div></div>`;
    }).join('') + `<p class="note">Every bar is the same income: ${money(res[0].gross)} per month, averaged over your retirement years.</p>`;
  }

  /* ---------- Detail for the selected place ---------- */
  function renderDetail() {
    const { p, res, home } = last, r = res[focus], st = r.place.st, ys = r.years(), n = ys.length;
    const avg = f => ys.reduce((a, y) => a + f(y), 0) / n / 12;
    $('detailTitle').textContent = `${short(r.place)}, line by line`;
    const rows = Engine.STREAMS.map(s => [s, avg(y => y.inc[s]), avg(y => y.fedBy[s]), avg(y => y.stBy[s])]).filter(x => x[1] > 0);
    const taxed = avg(y => y.taxSS), ss = avg(y => y.inc.ss);
    $('streams').innerHTML = `<table><caption class="sr">Tax by income source, per month</caption><thead><tr><th>Income source</th><th>Amount</th><th>Federal tax</th><th>State tax</th><th>You keep</th></tr></thead><tbody>${rows.map(x =>
      `<tr><th>${STREAM_LABEL[x[0]]}</th><td>${money(x[1])}</td><td>${money(x[2])}</td><td>${money(x[3])}</td><td>${money(x[1] - x[2] - x[3])}</td></tr>`).join('')}
      <tr class="total"><th>Total</th><td>${money(r.gross)}</td><td>${money(r.fed)}</td><td>${money(r.state)}</td><td>${money(r.gross - r.fed - r.state)}</td></tr></tbody></table>
      ${ss ? `<p class="note">${pct(taxed / ss, 0)} of your Social Security is taxable on the federal return. The limit is 85%.</p>` : ''}`;
    const h = r.housing;
    $('ledger').innerHTML = `<table><caption class="sr">Housing and sales tax, per month</caption><tbody>
      <tr><th>Income after income tax</th><td>${money(r.gross - r.fed - r.state)}</td></tr>
      ${h.items.map(i => `<tr><th>${esc(i[0])}</th><td>−${money(i[1])}</td></tr>`).join('')}
      <tr class="total"><th>Left to live on</th><td>${money(r.left)}</td></tr>
      <tr><th>Sales tax inside that amount</th><td>${money(r.sales)}</td></tr></tbody></table>
      <p class="note">${p.tenure === 'owner' ? `Home value used: ${money(h.value)}. Property tax rate: ${pct(r.place.propRate, 2)}.` : `Rent used: ${money(h.value)}. About ${money(h.memo)} of it covers the landlord's property tax.`} ${r.place.flags.map(esc).join(' ')}</p>`;

    // Next $1,000: shows how income sources interact. Uses the first year in which all chosen streams have started.
    const y = ys.find(y => Engine.STREAMS.every(s => !p[s].amount || y.year >= p[s].start)) || ys[ys.length - 1];
    const taxAt = inc => Engine.incomeTax(st, inc, y.filing, y.age, y.persons, p.holders, y.year);
    const base = taxAt(y.inc);
    $('nextYear').textContent = y.year;
    $('next').innerHTML = ['ira', 'pension', 'ltcg', 'roth'].map(s => {
      const t = taxAt({ ...y.inc, [s]: y.inc[s] + 1000 }), cost = t.tax - base.tax, ssUp = t.fed.taxSS - base.fed.taxSS;
      return `<tr><th>${STREAM_LABEL[s]}</th><td>${money(cost)}</td><td>${money(1000 - cost)}</td><td>${s === 'roth' ? 'Not counted' : ssUp > 1 ? `Makes ${money(ssUp)} more Social Security taxable` : 'No effect on Social Security'}</td></tr>`;
    }).join('');

    const R = Engine.data.st[st], notes = R.notes || [], check = R.check || [], priceNote = Engine.data.price[st].note;
    $('rules').innerHTML = `<p><b>Private pension:</b> ${esc(R.pension_rule)}</p><p><b>Purchased annuity:</b> ${esc(R.annuity_rule)}</p>${R.rates ? `<p>${notes.map(esc).join(' ')}</p>` : ''}${priceNote ? `<p class="warn"><b>Different price source.</b> ${esc(priceNote)}</p>` : ''}${check.length ? `<p class="warn"><b>Not yet confirmed against a state source:</b> ${check.map(esc).join('; ')}.</p>` : ''}`;

    // What changes the number most
    const tests = [
      ['Take $10,000 more a year from the IRA', q => { q.ira.amount += 10000; }], ['Take $10,000 more a year from Roth', q => { q.roth.amount += 10000; }],
      ['Realize $10,000 more a year in gains', q => { q.ltcg.amount += 10000; }],
      p.tenure === 'owner' ? ['Buy a home that costs 25% less', q => { q.homeValue *= .75; }] : ['Find rent that is 25% lower', q => { q.rent *= .75; }],
      [p.tenure === 'owner' ? 'Rent instead of own' : 'Own instead of rent', q => { q.tenure = p.tenure === 'owner' ? 'renter' : 'owner'; }]];
    if (p.status === 'married') tests.push(['File as single from the start', q => { q.status = 'single'; }]);
    const t = tests.map(([name, f]) => { const q = JSON.parse(JSON.stringify(p)); f(q); return [name, Engine.evaluate(q, r.place, home).left - r.left]; }).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
    const max = Math.max(1, ...t.map(x => Math.abs(x[1])));
    $('levers').innerHTML = t.map(([name, d]) => `<div class="lever"><span>${name}</span><div class="axis"><i class="${d < 0 ? 'neg' : 'pos'}" style="width:${Math.abs(d) / max * 50}%"></i></div><b>${signed(d)}</b></div>`).join('');

    $('yearBody').innerHTML = ys.map(y => `<tr><th>${y.year}</th><td>${y.age}</td><td>${y.filing === 'single' ? 'Single' : 'Joint'}</td><td>${money(y.gross)}</td><td>${money(y.fed)}</td><td>${money(y.state)}</td><td>${money(y.housing * 12)}</td><td>${money(y.left * 12)}</td><td>${money(y.sales * 12)}</td></tr>`).join('');
  }

  /* ---------- Chart: year by year ---------- */
  function renderTimeline() {
    const { res, p } = last, W = 760, H = 270, L = 58, R = 16, T = 24, B = 30;
    const S = res.map(r => r.years()), n = S[0].length, all = S.flat().map(y => y.real);
    let lo = Math.min(...all), hi = Math.max(...all);
    if (hi - lo < 200) { const c = (hi + lo) / 2; lo = c - 100; hi = c + 100; }
    const raw = (hi - lo) / 4, mag = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].find(s => s * mag >= raw) * mag;
    lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step;
    const x = i => L + (n > 1 ? i / (n - 1) : .5) * (W - L - R), yy = v => T + (hi - v) / (hi - lo) * (H - T - B);
    let g = '';
    for (let v = lo; v <= hi + 1; v += step) g += `<line x1="${L}" x2="${W - R}" y1="${yy(v)}" y2="${yy(v)}" class="grid"/><text x="${L - 8}" y="${yy(v) + 4}" text-anchor="end">${money(v)}</text>`;
    const every = Math.max(1, Math.ceil(n / 8));
    S[0].forEach((y, i) => { if (i % every === 0) g += `<text x="${x(i)}" y="${H - 8}" text-anchor="middle">${y.year}</text>`; });
    const si = S[0].findIndex((y, i) => i && y.filing !== S[0][i - 1].filing);
    if (si > 0) g += `<line x1="${x(si)}" x2="${x(si)}" y1="${T}" y2="${H - B}" class="mark"/><text x="${x(si) + (si > n * .7 ? -5 : 5)}" y="${T - 8}" text-anchor="${si > n * .7 ? 'end' : 'start'}">Files as single</text>`;
    const lines = S.map((s, k) => `<path d="${s.map((y, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + yy(y.real).toFixed(1)).join('')}" fill="none" stroke="${LINE[k]}" stroke-width="2" ${k === 0 ? 'stroke-dasharray="6 4"' : ''}/>${n === 1 ? `<circle cx="${x(0)}" cy="${yy(s[0].real)}" r="4" fill="${LINE[k]}"/>` : ''}`).join('');
    $('timeline').innerHTML = `<div class="legend">${res.map((r, k) => `<span><i style="background:${LINE[k]}"></i>${esc(short(r.place))}${k === 0 ? ' (home, dashed)' : ''}</span>`).join('')}</div>
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Monthly living money by year, in home prices">${g}${lines}<line id="cross" class="mark" y1="${T}" y2="${H - B}" x1="-9" x2="-9"/></svg>`;
    const svg = $('timeline').querySelector('svg'), cross = $('cross');
    svg.onpointermove = e => {
      const b = svg.getBoundingClientRect(), i = Math.min(n - 1, Math.max(0, Math.round(((e.clientX - b.left) / b.width * W - L) / (W - L - R) * (n - 1))));
      cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i));
      tip(e, `<b>${S[0][i].year}, age ${S[0][i].age}</b>` + res.map((r, k) => `<br>${esc(short(r.place))}: ${money(S[k][i].real)}/mo`).join(''));
    };
    svg.onpointerleave = () => { cross.setAttribute('x1', -9); cross.setAttribute('x2', -9); hideTip(); };
  }

  /* ---------- Explore: map and ranking ---------- */
  function shade(d, max) {                       // blue = more than home, red = less, gray = same
    const k = Math.min(1, Math.abs(d) / max), a = [240, 239, 236], b = d >= 0 ? [42, 120, 214] : [208, 59, 59];
    return { bg: `rgb(${a.map((c, i) => Math.round(c + (b[i] - c) * k)).join(',')})`, fg: k > .62 ? '#fff' : '#1f1d2b' };
  }
  function renderExplore() {
    const { p, home, cache, res } = last, base = res[0].real, D = Engine.data;
    const states = D.places.filter(x => x.level === 'state').map(x => Engine.evaluate(p, x, home, cache));
    const max = Math.max(100, ...states.map(r => Math.abs(r.real - base)));
    $('map').innerHTML = states.map(r => {
      const [c, w] = GRID[r.place.st], d = r.real - base, s = shade(d, max), nd = D.price[r.place.st].note;
      return `<button type="button" style="grid-area:${w + 1}/${c + 1};background:${s.bg};color:${s.fg}" data-add="${esc(r.place.id)}" data-tip="<b>${r.place.name}</b><br>${signed(d)}/mo vs. home${nd ? '<br>Different price source' : ''}" aria-label="${r.place.name}, ${signed(d)} per month versus home">${r.place.st}${nd ? '*' : ''}</button>`;
    }).join('');
    $('mapMin').textContent = '−$' + Math.round(max).toLocaleString('en-US'); $('mapMax').textContent = '+$' + Math.round(max).toLocaleString('en-US');

    const level = $('fLevel').value, reg = $('fRegion').value, noTax = $('fNoTax').checked, cap = val('fPrice'), minPop = +$('fPop').value, q = $('fSearch').value.trim().toLowerCase();
    let list = level === 'state' ? states : D.places.filter(x => x.level === 'county').map(x => Engine.evaluate(p, x, home, cache));
    if (level === 'county') list = list.filter(r => r.place.pop >= minPop);
    list.sort((a, b) => b.real - a.real);
    list = list.map((r, i) => ({ r, rank: i + 1 }));
    const total = list.length;
    list = list.filter(({ r }) => {
      const x = r.place, R = D.st[x.st];
      if (reg === 'border') { if (!BORDER[home.st] || !(BORDER[home.st].includes(x.st) || x.st === home.st)) return false; }
      else if (reg && !REGIONS[reg].split(' ').includes(x.st)) return false;
      return !(noTax && R.rates) && !(cap && (p.tenure === 'owner' ? x.home : x.rent) > cap) && !(q && !x.name.toLowerCase().includes(q) && !Engine.STATE_NAMES[x.st].toLowerCase().includes(q));
    });
    $('rankInfo').textContent = `${list.length.toLocaleString('en-US')} of ${total.toLocaleString('en-US')} places match.`;
    $('hCost').textContent = p.tenure === 'owner' ? 'Median home' : '2-BR rent';
    $('rankBody').innerHTML = list.slice(0, shown).map(({ r, rank }) => {
      const d = r.real - base, on = places.includes(r.place.id);
      return `<tr class="${r.place.id === home.id ? 'home' : ''}"><td>${rank}</td><th>${esc(r.place.name)}${D.price[r.place.st].note ? '*' : ''}</th><td class="${d >= 0 ? 'up' : 'down'}">${signed(d)}</td><td>${money(r.left)}</td><td>${money(p.tenure === 'owner' ? r.place.home : r.place.rent)}</td><td>${money(r.state)}</td><td>${pct(r.place.propRate, 2)}</td><td><button type="button" class="mini" data-add="${esc(r.place.id)}" ${on || places.length >= 6 ? 'disabled' : ''}>${on ? 'Added' : places.length >= 6 ? 'List full' : 'Compare'}</button></td></tr>`;
    }).join('') || '<tr><td colspan="8">No places match these filters.</td></tr>';
    $('more').hidden = list.length <= shown;
  }
  let BORDER = {};

  /* ---------- Tooltip ---------- */
  const tipEl = $('tip');
  function tip(e, html) {
    tipEl.innerHTML = html; tipEl.hidden = false;
    const w = tipEl.offsetWidth, h = tipEl.offsetHeight;
    tipEl.style.left = Math.max(8, Math.min(innerWidth - w - 8, e.clientX + 14)) + 'px';
    tipEl.style.top = (e.clientY + h + 24 > innerHeight ? e.clientY - h - 12 : e.clientY + 16) + 'px';
  }
  const hideTip = () => { tipEl.hidden = true; };
  document.addEventListener('pointermove', e => {
    const t = e.target.closest && e.target.closest('[data-tip]');
    if (t) tip(e, t.dataset.tip); else if (!(e.target.closest && e.target.closest('#timeline svg'))) hideTip();
  });

  /* ---------- Place search ---------- */
  const words = t => t.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').split(' ').filter(Boolean);
  function matches(text) {                         // every word must be in the place name or the state name
    const q = words(text), first = q.join(' ');
    if (first.length < 2) return [];
    return Engine.data.places.map(x => [x, words(x.id + ' ' + Engine.STATE_NAMES[x.st]).join(' ')])
      .filter(([, t]) => q.every(w => (' ' + t).includes(' ' + w))).sort((a, b) => b[1].startsWith(first) - a[1].startsWith(first)).map(x => x[0]);
  }
  const NO_MATCH = 'No match. Type the county name, not the city.';
  /* The list stays open and the text stays in the box when the box loses focus. A phone removes the focus when
     its keyboard closes, often before the tap on the list arrives. A tap elsewhere or Tab closes the list. */
  function search(input, list, pick) {
    let items = [], at = -1;
    const close = () => { list.hidden = true; items = []; at = -1; input.setAttribute('aria-expanded', 'false'); };
    const draw = () => {
      list.innerHTML = items.map((x, i) => `<li role="option" data-i="${i}" aria-selected="${i === at}">${esc(x.id)}</li>`).join('') || `<li class="none">${NO_MATCH}</li>`;
      list.hidden = false; input.setAttribute('aria-expanded', 'true');
    };
    input.addEventListener('input', () => {
      $('error').textContent = '';
      if (input.value.trim().length < 2) return close();
      items = matches(input.value).slice(0, 40); at = -1; draw();
      if (matchMedia('(pointer: coarse)').matches) input.scrollIntoView({ block: 'start' });      // room for the list above the phone keyboard
    });
    const choose = i => { const x = items[i]; if (x) { close(); pick(x.id); } };
    input.addEventListener('keydown', e => {
      if (e.key === 'Escape' || e.key === 'Tab') return close();
      if (e.key === 'Enter' && input.value.trim() && input.value !== places[0]) { e.preventDefault(); return choose(Math.max(0, at)); }
      if (!items.length) return;
      if (e.key === 'ArrowDown') { at = Math.min(at + 1, items.length - 1); draw(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { at = Math.max(at - 1, 0); draw(); e.preventDefault(); }
      const el = list.children[at]; if (el) el.scrollIntoView({ block: 'nearest' });
    });
    list.addEventListener('mousedown', e => e.preventDefault());
    list.addEventListener('click', e => { const li = e.target.closest('[data-i]'); if (li) choose(+li.dataset.i); });
    document.addEventListener('pointerdown', e => { if (!input.parentElement.contains(e.target)) close(); });
  }
  // Text that is typed but not selected: use it when it can mean one place only. Returns a problem, or null.
  function useTyped(id, pick) {
    const text = $(id).value.trim();
    if (!text || (id === 'home' && text === places[0])) return null;
    const m = matches(text), exact = m.filter(x => words(x.id).join() === words(text).join()), one = exact[0] || (m.length === 1 && m[0]);
    if (!one) return [m.length ? `Select a place from the list for "${text}".` : NO_MATCH, id];
    return pick(one.id) || null;
  }
  // Returns a message for the user
  function addPlace(id) {
    const name = Engine.find(id).name;
    if (id === places[0]) return `${name} is your home.`;
    if (places.includes(id)) return `${name} is already on your list.`;
    if (places.length >= 6) return 'Your list is full. Use "Change" next to Places to remove one.';
    setMode('places', 'm'); places.push(id); focus = places.length - 1; render();
    return `${name} is now on your list.`;
  }

  /* ---------- Start ---------- */
  async function start() {
    const load = async n => {
      const r = await fetch(`data/${n}.json?t=${Date.now()}`);
      if (!r.ok) throw new Error(`data/${n}.json is missing (error ${r.status}). Upload it to the data folder.`);
      try { return await r.json(); } catch { throw new Error(`data/${n}.json is not valid JSON.`); }
    };
    try {
      const keys = Object.keys(FILES), got = await Promise.all(keys.map(k => load(FILES[k])));
      Engine.init(Object.fromEntries(keys.map((k, i) => [k, got[i]])));
      const b = await load('bordering').catch(() => ({})); if (!Array.isArray(b)) BORDER = b;
    } catch (e) { $('loading').textContent = e.message; $('loading').className = 'warn'; console.error(e); return; }
    $('loading').hidden = true;
    const link = (u, i) => `<a href="${esc(u)}" target="_blank" rel="noopener">${i + 1}</a>`;
    $('ruleTable').innerHTML = Object.entries(Engine.data.st).sort((a, b) => Engine.STATE_NAMES[a[0]].localeCompare(Engine.STATE_NAMES[b[0]])).map(([k, s]) =>
      `<tr><th>${Engine.STATE_NAMES[k]}</th><td>${esc(s.pension_rule)}</td><td>${esc(s.annuity_rule)}</td><td>${(s.rule_sources || []).map(link).join(' ')}</td></tr>`).join('');
    if (!fromHash()) applyDefaults();
    if (view === 6) for (let s = 1; s < 6; s++) if (problem(s)) { view = s; done = false; break; }
    $('home').value = places[0];

    let timer;
    const form = $('form');
    form.addEventListener('input', e => {
      const t = e.target;
      if (['home', 'addPlace'].includes(t.id)) return;
      if (t.name && t.name.startsWith('m-')) {
        const g = t.name.slice(2); setMode(g, t.value); showProblem(null); render();
        if (t.value === 'm' && t.matches(':active, :focus')) document.querySelector(`[data-mine="${g}"]`).scrollIntoView({ block: 'nearest' });
        return;
      }
      if (t.id === 'useYears' && !t.checked) STARTS.forEach(s => { $(s).value = now; });
      const g = Object.keys(GROUPS).find(g => GROUPS[g].includes(t.id) || (g === 'income' && t.id === 'useYears')); if (g) keep(g);
      $('error').textContent = '';
      clearTimeout(timer); timer = setTimeout(render, 120);
    });
    const pickHome = id => { places = [id, ...places.slice(1).filter(x => x !== id)]; $('home').value = id; render(); };
    const pickPlace = id => { $('addPlace').value = ''; const m = addPlace(id); if (m.includes('now on')) return null; $('error').textContent = m; return [m, 'addPlace']; };
    form.addEventListener('submit', e => {
      e.preventDefault(); clearTimeout(timer);
      const bad = view === 1 ? useTyped('home', pickHome) : view === 5 && mode.places === 'm' ? useTyped('addPlace', pickPlace) : null;
      if (bad) showProblem(bad); else go(done ? 6 : view + 1);
    });
    $('back').addEventListener('click', () => go(view - 1));
    $('skip').addEventListener('click', () => go(6));
    search($('home'), $('homeList'), pickHome);
    search($('addPlace'), $('addList'), pickPlace);
    ['fLevel', 'fRegion', 'fPop', 'fNoTax', 'fPrice', 'fSearch'].forEach(i => $(i).addEventListener('input', () => { shown = 50; if (last) renderExplore(); }));
    $('more').addEventListener('click', () => { shown += 100; renderExplore(); });
    $('share').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(location.href); $('share').textContent = 'Link copied'; }
      catch { $('share').textContent = 'Copy the address bar'; }
      setTimeout(() => { $('share').textContent = 'Copy scenario link'; }, 2000);
    });
    $('tabs').addEventListener('click', e => { if (e.target.id.startsWith('t-')) tab(e.target.id.slice(2)); });
    $('tabs').addEventListener('keydown', e => {
      const b = [...$('tabs').querySelectorAll('button')], i = b.indexOf(e.target), to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: b.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault(); const n = b[(to + b.length) % b.length]; tab(n.id.slice(2)); n.focus();
    });
    document.addEventListener('click', e => {
      const at = k => e.target.closest(`[data-${k}]`), rm = at('rm'), f = at('focus'), add = at('add'), to = at('go');
      if (to) go(+to.dataset.go);
      else if (rm) { places.splice(+rm.dataset.rm, 1); render(); $('addPlace').focus(); }
      else if (f) { focus = +f.dataset.focus; renderCards(); renderDetail(); tab('detail'); $('tabs').scrollIntoView({ block: 'start' }); $('t-detail').focus({ preventScroll: true }); }
      else if (add) { hideTip(); $('mapMsg').textContent = addPlace(add.dataset.add); }
    });
    addEventListener('popstate', e => {
      if (e.state && e.state.view) { showProblem(null); go(e.state.view, false); }
      else location.reload();                        // the user pasted another scenario link
    });
    render();
  }
  start();
})();
