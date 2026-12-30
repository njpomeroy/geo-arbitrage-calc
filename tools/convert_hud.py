"""Update data/hud_2br_rent.json from HUD's county-level Fair Market Rent file.

Usage (from the repo root):  python3 tools/convert_hud.py FY27_FMRs.xlsx
Needs: pip install openpyxl. Get the "County Level Data" file from
https://www.huduser.gov/portal/datasets/fmr.html
"""
import json, re, sys, warnings
from pathlib import Path
import openpyxl

warnings.filterwarnings('ignore')
root = Path(__file__).resolve().parent.parent
sheet = openpyxl.load_workbook(sys.argv[1], read_only=True).worksheets[0]
rows = [r for r in sheet.iter_rows(values_only=True) if r[0]]
head = [str(h).strip().lower() for h in rows[0]]
pop = next(h for h in head if re.fullmatch(r'pop20\d\d', h))      # HUD changes the year in this name
out = []
for r in rows[1:]:
    x = dict(zip(head, r))
    out.append({'state_code': x['stusps'], 'county': x['countyname'].strip(), 'town_name': x['county_town_name'] or None,
                'hud_area_code': x['hud_area_code'], 'hud_area_name': x['hud_area_name'], 'metro': int(x['metro']),
                'fips': str(x['fips']).zfill(10), 'pop': int(x['pop' + pop[3:]] or 0), 'fmr_2br': int(x['fmr_2'])})
states = {x['state_code'] for x in out}
assert len(out) > 4500, f'only {len(out)} rows'
assert len(states) >= 52 and {'DC', 'PR'} <= states, 'a state is missing'
assert all(300 < x['fmr_2br'] < 8000 for x in out), 'a rent is outside the expected range'
assert len({x['fips'] for x in out}) == len(out), 'a FIPS code occurs twice'
text = '[\n' + ',\n'.join(json.dumps(x, ensure_ascii=False) for x in out) + '\n]\n'
(root / 'data/hud_2br_rent.json').write_text(text, encoding='utf-8')
print(f'hud_2br_rent.json: {len(out)} rows, population from {pop[3:]}')
