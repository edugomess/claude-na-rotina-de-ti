#!/usr/bin/env python3
"""Harness do Assessment de Nuvem. Não acessa a nuvem do cliente: planeja, confere autorizações, roda os builders locais e guarda o estado.
Uso:
  run.py clientes
  run.py status [cliente]
  run.py plan <cliente> <modulo|perfil> [modulo ...] [--com-peerings]
  run.py build <cliente> <modulo> <entrada> [--date AAAA-MM-DD]
  run.py auth <cliente> <downloads|downloads_iam|cloud_shell> [--date]
  run.py record <cliente> <modulo> [--date] [--nota "..."]
  run.py conta <cliente> --conta email --authuser N
  run.py add <slug> --nome "Cliente" --org <ORG_ID|folders/ID|projects/ID> --dominios a.com,b.com [--prefixo X] [--authuser N] [--conta email]
"""
import json, sys, os, subprocess, datetime
H = os.path.dirname(os.path.abspath(__file__)); KIT = os.path.dirname(H)
M = json.load(open(os.path.join(H, 'manifest.json'), encoding='utf-8'))
today = datetime.date.today().isoformat()

def cpath(s): return os.path.join(H, 'clients', s + '.json')
def load(s):
    if not os.path.exists(cpath(s)): sys.exit('cliente desconhecido: %s (disponíveis: %s)' % (s, ', '.join(clientes())))
    return json.load(open(cpath(s), encoding='utf-8'))
def save(c): json.dump(c, open(cpath(c['slug']), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
def clientes(): return sorted(f[:-5] for f in os.listdir(os.path.join(H, 'clients')) if f.endswith('.json'))
def opt(a, k, d=None): return a[a.index(k) + 1] if k in a else d
def age(d):
    if not d: return None
    return (datetime.date.today() - datetime.date.fromisoformat(d)).days

def expand(names, com_peer):
    out = []
    for n in names:
        out += M['perfis'].get(n, [n])
    for n in out:
        if n not in M['modulos']: sys.exit('módulo/perfil desconhecido: %s' % n)
    out = [m for m in M['ordem_padrao'] if m in out]
    if M['perfis'].get('completo') and not com_peer and 'peerings' in out and set(names) == {'completo'}: out.remove('peerings')
    return out

def status(c):
    print('%s (%s) painel %s' % (c['nome'], c['painel']['tipo'], c['painel']['url']))
    print('  conta Google: %s | authuser: %s%s' % (c.get('conta_google') or 'NÃO REGISTRADA', c.get('authuser') if c.get('authuser') not in (None, '') else '-', '' if c.get('conta_google') else '  (registre com: run.py conta %s --conta email --authuser N)' % c['slug']))
    for k, m in M['modulos'].items():
        if m.get('nuvem','gcp') != c.get('nuvem','gcp'): continue
        s = c['modulos'].get(k, {}); u = s.get('ultima'); a = age(u)
        ok = c['painel']['tipo'] in m['paineis']
        est = 'não suportado neste painel' if not ok else ('nunca rodado / sem registro' if not u else 'ok há %dd (%s)' % (a, u))
        aut = c['autorizacoes'].get(m['autorizacao'], 'n/a') if m['autorizacao'] in c['autorizacoes'] else 'n/a'
        print('  %-9s %-30s atualização: %-15s autorização: %s%s' % (k, est, m['atualizacao'], aut or 'PENDENTE', ('  | ' + s['nota']) if s.get('nota') else ''))

def plan(c, mods):
    print('PLANO para %s: %s' % (c['nome'], ' → '.join(mods)))
    if not c['painel'].get('url'): print('ATENÇÃO: este cliente ainda não tem painel; antes dos módulos, crie o painel (skill, passos 7 e 8: cfg.json, make_page.py, publicar) e grave a URL no cliente.')
    print('Conta/sessão: use a conta do Google que enxerga a org%s; se não estiver logado, peça ao usuário para logar (o Claude não digita senha).' % ((' (authuser=%s)' % c['authuser']) if c.get('authuser') else ''))
    print('CONTA: %s%s' % (c.get('conta_google') or 'NÃO REGISTRADA (descubra a conta que enxerga a org e grave com run.py conta)', (' (authuser=%s)' % c['authuser']) if c.get('authuser') not in (None, '') else ''))
    if any(M['modulos'][k]['autorizacao'] == 'cloud_shell' for k in mods if k in M['modulos']):
        print('CLOUD SHELL: abra com a URL certa (authuser) e, antes de colar o script, rode "gcloud config get-value account": tem de ser a conta acima. Gmail pessoal ou "(unset)" = pare. O aviso "Autorizar o Cloud Shell" e o login do Okta são do usuário (confirmar no chat; o Claude não digita código).')
    ped = {}
    for k in mods:
        m = M['modulos'][k]
        if m.get('nuvem','gcp') != c.get('nuvem','gcp'):
            print('- %s: PULAR (módulo existe só para %s; este cliente é %s e esse módulo ainda não foi construído)' % (k, m.get('nuvem','gcp'), c.get('nuvem','gcp'))); continue
        if c['painel']['tipo'] not in m['paineis']:
            print('- %s: PULAR (painel %s não suporta; estender o harness antes)' % (k, c['painel']['tipo'])); continue
        a = m['autorizacao']
        if a in c['autorizacoes'] and not c['autorizacoes'][a]: ped.setdefault(a, []).append(k)
    if ped:
        print('\nAUTORIZAÇÕES A PEDIR (AskUserQuestion, uma só pergunta, valem só para %s):' % c['nome'])
        for a, ks in ped.items(): print('  - %s  (módulos: %s)' % (a, ', '.join(ks)))
    print()
    for i, k in enumerate(mods, 1):
        m = M['modulos'][k]
        if m.get('nuvem','gcp') != c.get('nuvem','gcp') or c['painel']['tipo'] not in m['paineis']: continue
        sub = lambda s: s.replace('{ESCOPO}', str(c.get('escopo') or c.get('org_id'))).replace('{ORG_ID}', str(c['org_id'])).replace('{PREFIXO}', c['prefixo']).replace('{DOMINIOS}', ','.join(c['dominios']))
        print('%d. %s [%s]' % (i, m['titulo'], k))
        print('   coleta : %s -> %s' % (sub(m['coleta'].get('onde') or m['coleta'].get('uso')), m['coleta']['gera']))
        if m.get('revisar_antes'): print('   revisar: %s' % m['revisar_antes'])
        if m.get('obs'): print('   obs    : %s' % m['obs'])
        print('   build  : %s' % (('python3 -I harness/../%s %s' % (m['build']['script'], sub(m['build']['args']))) if m['build'] else 'manual (montar o JSON)'))
        print('   grava  : %s' % ', '.join(m['grava']))
        for r in m.get('recomenda', []):
            if r not in mods: print('   aviso  : rodar também "%s" deixa o resultado mais completo' % r)
        for d in m['depende_de']:
            if d not in mods and not c['modulos'].get(d, {}).get('ultima'): print('   BLOQUEIO: depende de "%s", sem registro de execução' % d)
    print('\nDepois de cada módulo: run.py record %s <modulo>' % c['slug'])
    if not c['painel'].get('url'): print('Painel novo: crie o painel com make_page.py e grave a URL no cliente.')

def main():
    a = sys.argv[1:]
    if not a: print(__doc__); return
    cmd = a[0]
    if cmd == 'clientes': print('\n'.join(clientes()))
    elif cmd == 'status':
        for s in ([a[1]] if len(a) > 1 else clientes()): status(load(s)); print()
    elif cmd == 'plan':
        c = load(a[1]); names = [x for x in a[2:] if not x.startswith('--')]
        if not names: sys.exit('diga módulo(s) ou perfil: %s | %s' % (', '.join(M['modulos']), ', '.join(M['perfis'])))
        plan(c, expand(names, '--com-peerings' in a))
    elif cmd == 'build':
        c, k, inp = load(a[1]), a[2], a[3]; b = M['modulos'][k]['build']
        if not b: sys.exit('módulo sem build automático')
        d = opt(a, '--date', today); base = os.path.join(os.path.expanduser('~'), 'mnt', 'Downloads', c['pasta'] or '')
        cmdl = ['python3', '-I', os.path.join(KIT, b['script']), inp]
        if k == 'apis': cmdl += [os.path.join(base, 'painel/data/inventory/apis.json'), '--date', d]
        elif k == 'patches': cmdl += [os.path.join(base, 'painel/data'), '--date', d]
        elif k in ('recursos', 'iam'):
            cmdl += [os.path.join(base, 'painel/data')]
            if k == 'iam': cmdl += ['--domain', ','.join(c['dominios'])]
        print('+', ' '.join(cmdl)); sys.exit(subprocess.call(cmdl))
    elif cmd == 'auth':
        c = load(a[1]); c['autorizacoes'][a[2]] = opt(a, '--date', today); save(c); print('registrado:', a[2], c['autorizacoes'][a[2]])
    elif cmd == 'conta':
        c = load(a[1])
        if opt(a, '--conta'): c['conta_google'] = opt(a, '--conta')
        if opt(a, '--authuser') is not None: c['authuser'] = opt(a, '--authuser')
        save(c); print('conta:', c.get('conta_google'), '| authuser:', c.get('authuser'))
    elif cmd == 'record':
        c = load(a[1]); s = c['modulos'].setdefault(a[2], {}); s['ultima'] = opt(a, '--date', today)
        if opt(a, '--nota'): s['nota'] = opt(a, '--nota')
        save(c); print('registrado:', a[1], a[2], s['ultima'])
    elif cmd == 'add':
        slug = a[1]
        if os.path.exists(cpath(slug)): sys.exit('cliente já existe: ' + slug)
        org = opt(a, '--org')
        if not org: sys.exit('informe --org (ID da org, ou folders/ID, projects/ID para escopo menor)')
        c = {'slug': slug, 'nome': opt(a, '--nome', slug), 'org_id': org.split('/')[-1], 'escopo': org if '/' in org else 'organizations/' + org,
             'dominios': [d for d in opt(a, '--dominios', '').split(',') if d], 'prefixo': opt(a, '--prefixo', slug.upper()),
             'nuvem': opt(a, '--nuvem', 'gcp'), 'painel': {'tipo': 'template', 'url': None}, 'pasta': 'assessment-%s-%s' % (opt(a, '--nuvem', 'gcp'), slug), 'trigger_id': None,
             'conta_google': opt(a, '--conta'), 'authuser': opt(a, '--authuser'),
             'autorizacoes': {'downloads': None, 'downloads_iam': None, 'cloud_shell': None},
             'modulos': {k: {'ultima': None} for k in M['modulos']}}
        save(c); print('cliente criado:', slug, '| painel ainda não existe: crie com a skill (cfg.json + make_page.py + publicar) e depois grave a URL em clients/%s.json' % slug)
    else: print(__doc__)
main()
