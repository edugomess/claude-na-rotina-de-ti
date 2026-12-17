#!/usr/bin/env python3
"""Acrescenta o botão 'Baixar HTML' (cópia estática do painel, offline) a uma página de assessment.
Uso: python3 inject.py <entrada.html> <saida.html>  (a página pode ser a do template ou uma página própria já publicada, sem esqueleto)."""
import sys, os, re
K = os.path.dirname(os.path.abspath(__file__))
rec = open(os.path.join(K, 'rec.js'), encoding='utf-8').read()
cap = open(os.path.join(K, 'cap.js'), encoding='utf-8').read()
s = open(sys.argv[1], encoding='utf-8').read()
assert 'id="dlhtml"' not in s, 'já tem o botão'
CSS = '<style>.dlrow{display:flex;justify-content:flex-end;align-items:center;gap:10px;flex-wrap:wrap}.dlrow .tip{color:#fff;opacity:.85;font-size:13px}.dlbtn{display:inline-flex;align-items:center;gap:6px;border:1px solid rgba(255,255,255,.55);background:rgba(255,255,255,.12);color:#fff;padding:7px 14px;border-radius:8px;font:inherit;font-size:13px;font-weight:600;cursor:pointer}.dlbtn:hover:not(:disabled){background:#fff;color:#1a1033}.dlbtn:disabled{opacity:.55;cursor:default}</style>'
h = '<header class="hero">'
assert s.count(h) == 1
s = s.replace(h, CSS + '<script id="__rec">' + rec + '</script>\n' + h, 1)
w = '<header class="hero">\n  <div class="wrap">'
assert w in s
s = s.replace(w, w + '\n    <div class="dlrow"><span class="tip" id="dlmsg" role="status"></span><button type="button" class="dlbtn" id="dlhtml" title="Baixa o assessment inteiro em um único arquivo HTML, para compartilhar" disabled>⤓ Baixar HTML</button></div>', 1)
s = s.rstrip('\n') + '\n<script id="__cap">' + cap + '</script>\n'
open(sys.argv[2], 'w', encoding='utf-8').write(s)
print('ok', sys.argv[2], len(s))
