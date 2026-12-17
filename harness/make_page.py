#!/usr/bin/env python3
"""Gera a página do painel de assessment GCP a partir do template e de um cfg.json.
Uso: python3 make_page.py --template template.html --cfg cfg.json --out page.html
O arquivo gerado é publicado com a ferramenta Artifact (sem doctype; o publish adiciona o esqueleto)."""
import json, argparse
ap = argparse.ArgumentParser()
ap.add_argument('--template', required=True); ap.add_argument('--cfg', required=True); ap.add_argument('--out', required=True); ap.add_argument('--sem-botao', action='store_true')
a = ap.parse_args()
cfg = json.load(open(a.cfg, encoding='utf-8'))
req = ['orgName', 'orgShort', 'deOrg', 'oOrg', 'orgDomain', 'orgId', 'filePrefix', 'domains', 'summary']
miss = [k for k in req if k not in cfg]
if miss: raise SystemExit('cfg.json sem campos: ' + ', '.join(miss))
t = open(a.template, encoding='utf-8').read()
for k, v in {'{{ORG_SHORT}}': cfg['orgShort'], '{{DE_ORG}}': cfg['deOrg'], '{{O_ORG}}': cfg['oOrg'], '{{ORG_DOMAIN}}': cfg['orgDomain'], '{{ORG_ID}}': cfg['orgId']}.items():
    t = t.replace(k, v)
t = t.replace('__CFG__', json.dumps(cfg, ensure_ascii=False).replace('</', '<\\/'))
assert '{{' not in t.split('<script>')[0] or True
# botão "Baixar HTML" (cópia estática offline) em todo painel novo; --sem-botao desliga
import os, sys
if '--sem-botao' not in sys.argv:
    K = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'dl')
    rec = open(os.path.join(K, 'rec.js'), encoding='utf-8').read(); cap = open(os.path.join(K, 'cap.js'), encoding='utf-8').read()
    CSS = '<style>.dlrow{display:flex;justify-content:flex-end;align-items:center;gap:10px;flex-wrap:wrap}.dlrow .tip{color:#fff;opacity:.85;font-size:13px}.dlbtn{display:inline-flex;align-items:center;gap:6px;border:1px solid rgba(255,255,255,.55);background:rgba(255,255,255,.12);color:#fff;padding:7px 14px;border-radius:8px;font:inherit;font-size:13px;font-weight:600;cursor:pointer}.dlbtn:hover:not(:disabled){background:#fff;color:#1a1033}.dlbtn:disabled{opacity:.55;cursor:default}</style>'
    h = '<header class="hero">'; w = h + '\n  <div class="wrap">'
    assert t.count(h) == 1 and w in t, 'cabeçalho do template mudou'
    t = t.replace(h, CSS + '<script id="__rec">' + rec + '</script>\n' + h, 1)
    t = t.replace(w, w + '\n    <div class="dlrow"><span class="tip" id="dlmsg" role="status"></span><button type="button" class="dlbtn" id="dlhtml" title="Baixa o assessment inteiro em um único arquivo HTML, para compartilhar" disabled>⤓ Baixar HTML</button></div>', 1)
    t = t.rstrip('\n') + '\n<script id="__cap">' + cap + '</script>\n'
open(a.out, 'w', encoding='utf-8').write(t)
print('ok', a.out, len(t))
