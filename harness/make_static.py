#!/usr/bin/env python3
"""Gera uma cópia estática (HTML único, sem login) do painel a partir da página e dos dados.
Uso: python3 make_static.py --page page.html --data <pasta com inventory/ e history/> --out Assessment.html [--peerings peerings.json]
Os botões de atualização somem e o Excel baixa direto pelo navegador."""
import json, glob, os, argparse, datetime
ap = argparse.ArgumentParser()
ap.add_argument('--page', required=True); ap.add_argument('--data', required=True); ap.add_argument('--out', required=True); ap.add_argument('--peerings')
a = ap.parse_args()
docs = {os.path.basename(f)[:-5]: json.load(open(f, encoding='utf-8')) for f in glob.glob(os.path.join(a.data, 'inventory', '*.json'))}
if a.peerings and os.path.exists(a.peerings): docs['peerings'] = json.load(open(a.peerings, encoding='utf-8'))
hist = sorted([json.load(open(f, encoding='utf-8')) for f in glob.glob(os.path.join(a.data, 'history', '*.json'))], key=lambda x: x['date'], reverse=True)
page = open(a.page, encoding='utf-8').read()
today = datetime.date.today().strftime('%d/%m/%Y')
page = page.replace("' · atualiza todo dia útil'", "' · cópia estática'").replace("<b>Base da análise:</b> exportação diária do Cloud Asset Inventory", f"<b>Cópia estática</b> gerada em {today} a partir do painel. <b>Base da análise:</b> exportação do Cloud Asset Inventory")
s = json.dumps(docs, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
h = json.dumps(hist, ensure_ascii=False).replace('</', '<\\/')
shim = """<script>(function(){const SNAP=%s,HIST=%s;
const doc=p=>({get:async()=>({exists:!!SNAP[p.split('/')[1]],data:()=>SNAP[p.split('/')[1]]}),set:async()=>{throw {code:'invalid_argument'}},onSnapshot:(f)=>{setTimeout(()=>{const k=p.split('/')[1];f({exists:!!SNAP[k],data:()=>SNAP[k]})},0);return()=>{}}});
const db={doc,collection:()=>({orderBy:()=>({limit:()=>({onSnapshot:(f)=>{setTimeout(()=>f({docs:HIST.map(x=>({data:()=>x}))}),0);return()=>{}}})})})};
window.claude={use:async n=>n==='db'?db:n==='user'?{isOwner:async()=>false}:null};})();</script>""" % (s, h)
i = page.index('<header class="hero">')
out = '<!doctype html>\n<html lang="pt-BR">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n' + page[:i] + '</head>\n<body style="margin:0">\n' + shim + '\n' + page[i:] + '\n</body>\n</html>\n'
open(a.out, 'w', encoding='utf-8').write(out)
print('ok', a.out, len(out))
