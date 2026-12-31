const E=require('../script.js'),fs=require('fs');const j=n=>JSON.parse(fs.readFileSync(__dirname+'/../data/'+n+'.json'));
E.init({federal:j('federal_tax'),stateTax:j('state_income_tax'),prices:j('price_levels'),housing:j('housing_costs'),spending:j('spending_profile'),salesGoods:j('sales_tax_goods'),salesGroc:j('sales_tax_groceries'),propCounty:j('property_tax_by_county'),propState:j('property_tax_statewide'),hud:j('hud_2br_rent')});
let bad=0;const ok=(n,a,b,t=1)=>{const p=Math.abs(a-b)<=t;if(!p)bad++;console.log(p?'ok  ':'FAIL',n,a.toFixed(2),b)};
const I=o=>({ss:0,pension:0,ira:0,ltcg:0,annuity:0,other:0,roth:0,...o});
const f=(o,fl,age,n,y=2026)=>E.federalTax(I(o),fl,age,n,y);
// hand-worked
ok('SS only joint: 0',f({ss:30000},'married',67,2).tax,0);
ok('SS taxable 50% tier: prov 20k+20k=40k -> 4000',f({ss:40000,ira:20000},'married',67,2).taxSS,4000);
ok('SS taxable 85% tier: prov 60k; .85*16k+6k=19600',f({ss:40000,ira:40000},'married',67,2).taxSS,19600);
ok('85% cap',f({ss:40000,ira:150000},'married',67,2).taxSS,34000);
ok('Roth ignored',f({ss:40000,ira:20000,roth:99999},'married',67,2).taxSS,4000);
// joint 60, IRA 80k: 80000-32200=47800; 2480+.12*23000=5240
ok('joint 60 IRA 80k',f({ira:80000},'married',60,2).tax,5240);
// single 67 IRA 60k 2026: 60000-18150-6000=35850; 1240+.12*23450=4054
ok('single 67 senior ded',f({ira:60000},'single',67,1).tax,4054);
ok('single 67 in 2029',f({ira:60000},'single',67,1,2029).tax,1240+.12*29450);
// senior phaseout single AGI 100k: 6000-1500=4500; ti=77350; 1240+4560+.22*26950=11729
ok('senior phaseout',f({ira:100000},'single',67,1).tax,11729);
// gains joint 60: IRA 100k + gain 50k: ord 67800, gains top 117800; 18900*.15=2835; ord 2480+.12*43000=7640
ok('gain stacking',f({ira:100000,ltcg:50000},'married',60,2).tax,7640+2835);
ok('gain all in 0%',f({ira:50000,ltcg:20000},'married',60,2).by.ltcg,0);
const s=(st,o,fl,age,n,h=n)=>{const F=f(o,fl,age,n);return E.stateTax(st,I(o),F,age,n,h).tax};
ok('PA retiree 0',s('PA',{ira:60000,ss:30000},'married',67,2),0); ok('IL 0',s('IL',{ira:60000,pension:20000},'married',67,2),0);
ok('TX 0',s('TX',{ira:60000},'married',67,2),0);
ok('GA 130k excl',s('GA',{ira:100000,ltcg:20000},'married',67,2),0);
ok('NC flat (60000-25500)*.0399',s('NC',{ira:60000},'married',67,2),1376.55);
// UT: joint 67 ss36k ira30k ltcg10k: prov 58k; taxSS=.85*14000+6000=17900; AGI 57900; tax 2576.55; credit .06*35500-.013*(21474)=2130-279.16=1850.84; SS cr 796.55 -> 0
ok('UT',s('UT',{ss:36000,ira:30000,ltcg:10000},'married',67,2),0);
// UT IRA 100k: 4450 - (2130-.013*63574=1303.54)
ok('UT 100k',s('UT',{ira:100000},'married',67,2),4450-1303.54);
ok('NY one holder: 60000-20000-16050=23950',s('NY',{ira:60000},'married',67,2,1),.039*17150+.044*6450+.0515*350);
ok('NM SS exempt',s('NM',{ss:40000},'married',67,2),0);
ok('CA 60k: 48920',s('CA',{ira:60000},'married',67,2),.01*22158+.02*(48920-22158)-306-306);
// Purchased annuities: these places let them share the pension exclusion; everywhere else they are regular income
const SHARE=['CO','CT','GA','KY','LA','MI','NJ','RI','SC'];
for(const st of Object.keys(E.STATE_NAMES)){const t=k=>E.incomeTax(st,I({ss:20000,[k]:30000}),'single',68,1,1,2026).state.tax,a=t('annuity'),b=t('other');
  if(SHARE.includes(st))ok('annuity below other '+st,+(a<b||b===0),1,0);else ok('annuity = other '+st,a,b,.01)}
ok('KY annuity 31,110 all excluded',s('KY',{annuity:31110},'single',60,1),0);
ok('GA annuity 100k joint excluded',s('GA',{annuity:100000},'married',67,2),0);
ok('MI annuity 60k at 67',s('MI',{annuity:60000},'single',67,1),0);
ok('MI annuity at 60 = other',s('MI',{annuity:60000},'single',60,1),s('MI',{other:60000},'single',60,1),.01);
ok('SC annuity at 60 = other',s('SC',{annuity:60000},'single',60,1),s('SC',{other:60000},'single',60,1),.01);
ok('NY pension 20k + annuity 20k = other 20k in ordinary tax',+(s('NY',{annuity:20000},'single',67,1)>s('NY',{pension:20000},'single',67,1)),1,0);
// DE at 67: 20,000 gains - 12,500 exclusion - 3,250 - 2,500 = 1,750, below the 2,000 bracket
ok('DE gains share the exclusion',s('DE',{ltcg:20000},'single',67,1),0);
// LA at 67: 12,324 of the pension is exempt, so 30,000 pension = 17,676 of other income
ok('LA exemption',s('LA',{pension:30000},'single',67,1),s('LA',{other:17676},'single',67,1),1);
let n=0;for(const st of Object.keys(E.STATE_NAMES))for(const fl of['married','single'])for(const age of[58,67])for(const o of[{},{ss:30000},{ira:50000},{ss:40000,ira:40000,ltcg:20000,pension:20000,other:5000,roth:9000},{ltcg:400000,ira:300000}]){
 const F=E.incomeTax(st,I(o),fl,age,fl=='single'?1:2,2,2026),g=Object.values(o).reduce((a,b)=>a+b,0);n++;
 const sum=Object.values(F.state.by).reduce((a,b)=>a+b,0);
 if(!isFinite(F.tax)||F.tax<0||F.tax>.5*g+1||Math.abs(sum-F.state.tax)>1){bad++;console.log('BAD',st,fl,age,JSON.stringify(o),F.tax,sum,F.state.tax)}}
console.log(n,'sanity cases; failures:',bad);
const p={nowYear:2026,age:65,retireYear:2026,endAge:90,status:'married',ssKeep:100,holders:2,tenure:'owner',homeValue:400000,rent:1400,scaleHousing:true};
E.STREAMS.forEach(k=>p[k]={amount:{ss:36000,ira:30000,ltcg:10000}[k]||0,start:2026});
const home=E.find('Cache County, UT'),c={};
for(const x of['Cache County, UT','Washington County, UT','Clark County, NV']){const r=E.evaluate(p,E.find(x),home,c);console.log(x,E.find(x).home,r.gross|0,r.fed|0,r.state|0,r.housing.total|0,r.sales|0,r.left|0,r.real|0,(r.gross-r.fed-r.state-r.housing.total-r.left).toFixed(6))}
const all=E.data.places.filter(x=>x.level=='state').map(x=>E.evaluate(p,x,home,c)).sort((a,b)=>b.real-a.real);console.log(all.map(r=>r.place.st+':'+Math.round(r.real)+'/'+Math.round(r.state)).join(' '));
const cs=E.data.places.filter(x=>x.level=='county');console.log(cs.length,'no rent match',cs.filter(x=>x.flags.some(f=>f.includes('rent'))).map(x=>x.id).slice(0,30),cs.filter(x=>x.flags.some(f=>f.includes('rent'))).length);
let t=Date.now();cs.map(x=>E.evaluate(p,x,home,c));console.log('county ms',Date.now()-t);process.exit(bad?1:0)
