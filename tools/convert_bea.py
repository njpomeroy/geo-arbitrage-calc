"""Update data/price_levels.json from BEA table SARPP.

Usage (from the repo root):  python3 tools/convert_bea.py <file> <release date YYYY-MM-DD>
<file> is SARPP_STATE_2008_<year>.csv from https://apps.bea.gov/regional/zip/SARPP.zip,
or an Excel export of table SARPP (needs: pip install openpyxl).
Uses the newest year in the file. Puerto Rico is not in the BEA table and stays as it is.
"""
import csv, json, re, sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
src, released = sys.argv[1], sys.argv[2]
if src.endswith('.xlsx'):
    import openpyxl
    rows = [list(r) for r in openpyxl.load_workbook(src).active.iter_rows(values_only=True)]
else:
    rows = list(csv.reader(open(src, encoding='latin-1')))
at = next(i for i, r in enumerate(rows) if 'GeoName' in r)
head = [str(h or '').strip() for h in rows[at]]
year = max(h for h in head if re.fullmatch(r'20\d\d', h))
name, line, col = head.index('GeoName'), head.index('LineCode'), head.index(year)
block = re.search(r'STATE_NAMES = \{(.*?)\};', (root / 'script.js').read_text(encoding='utf-8'), re.S).group(1)
codes = {n: c for c, n in re.findall(r"(\w\w):'([^']+)'", block)}
key = {'2': 'goods', '4': 'utilities', '5': 'services'}   # never lines 1 (all items) or 3 (rents)
new = {}
for r in rows[at + 1:]:
    if len(r) <= col or r[name] is None: continue
    state = codes.get(str(r[name]).replace('*', '').strip())
    if state and str(r[line]).strip() in key:
        new.setdefault(state, {})[key[str(r[line]).strip()]] = float(r[col])
assert len(new) == 51 and all(len(v) == 3 for v in new.values()), f'expected 51 places with 3 values, got {len(new)}'
assert all(40 < x < 250 for v in new.values() for x in v.values()), 'a value is outside the expected range'
path = root / 'data/price_levels.json'
out = json.loads(path.read_text(encoding='utf-8'))
out['states'].update(new)
out['_year'] = int(year)
out['_source'] = re.sub(r'^BEA SARPP, \d{4} \(released [\d-]+\)', f'BEA SARPP, {year} (released {released})', out['_source'])
assert released in out['_source']
path.write_text(json.dumps(out, indent=1, ensure_ascii=False), encoding='utf-8')
print(f'price_levels.json now has BEA data for {year}: {len(new)} places')
