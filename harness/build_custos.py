#!/usr/bin/env python3
"""Gera inventory/custos.json a partir da coleta de collect_custos.sh (pasta extraída: months.json, sku.json, source.txt).
Uso: python3 -I build_custos.py <pasta> <pasta_saida> [--date AAAA-MM-DD]
Sem exportação (arquivo semexport.txt) grava um documento com "semExportacao": true para o painel explicar o que falta."""
import sys, os, json, datetime
a = sys.argv[1:]
if len(a) < 2: sys.exit(__doc__)
src, out = a[0], a[1]
date = a[a.index('--date') + 1] if '--date' in a else datetime.date.today().isoformat()
def load(n):
    p = os.path.join(src, n)
    return json.load(open(p, encoding='utf-8')) if os.path.exists(p) and os.path.getsize(p) else []
if os.path.exists(os.path.join(src, 'semexport.txt')):
    doc = {'collectedAt': date, 'semExportacao': True, 'months': [], 'rows': {}, 'sku': [], 'note': open(os.path.join(src, 'semexport.txt'), encoding='utf-8').read()}
else:
    rows, months, cur = {}, set(), 'BRL'
    for r in load('months.json'):
        v = float(r.get('v') or 0); m = r['m']; p = r['p']
        months.add(m); rows.setdefault(p, {})[m] = v; cur = r.get('cur') or cur
    ms = sorted(months)
    today_m = date[:7]
    closed = [m for m in ms if m < today_m]
    sku = [{'m': r['m'], 'p': r['p'], 's': r['s'], 'k': (r.get('k') or '')[:90], 'u': float(r.get('u') or 0), 'un': r.get('un') or '', 'v': float(r['v'])} for r in load('sku.json')]
    src_t = open(os.path.join(src, 'source.txt'), encoding='utf-8').read().strip() if os.path.exists(os.path.join(src, 'source.txt')) else ''
    doc = {'collectedAt': date, 'currency': cur, 'table': src_t, 'months': ms, 'rows': rows,
           'lastMonth': closed[-1] if closed else (ms[-1] if ms else ''), 'cur': today_m if today_m in ms else '', 'sku': sku}
js = json.dumps(doc, ensure_ascii=False, separators=(',', ':'))
if len(js.encode()) > 250000:
    doc['sku'] = doc['sku'][:150]; js = json.dumps(doc, ensure_ascii=False, separators=(',', ':'))
os.makedirs(os.path.join(out, 'inventory'), exist_ok=True)
open(os.path.join(out, 'inventory', 'custos.json'), 'w', encoding='utf-8').write(js)
print('ok custos.json', len(js), 'bytes;', len(doc['months']), 'meses;', len(doc['rows']), 'projetos')
