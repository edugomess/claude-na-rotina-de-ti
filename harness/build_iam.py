#!/usr/bin/env python3
"""Gera o documento inventory/access (contas e acessos) a partir do CSV de políticas do IAM
exportado do Cloud Asset Inventory (aba "Política do IAM"). Somente biblioteca padrão.

Uso: python3 build_iam.py <iam.csv> <pasta_saida> [--inventory <csv de recursos>] [--domain exemplo.com.br[,outro.com]]
Saída: <pasta_saida>/inventory/access.json
O CSV de recursos (opcional) dá o nome das pastas e diz quais projetos são de sistema (sys-).
"""
import csv, sys, os, re, json, collections, datetime, argparse
csv.field_size_limit(10**9)
ap = argparse.ArgumentParser()
ap.add_argument('iam'); ap.add_argument('out'); ap.add_argument('--inventory'); ap.add_argument('--domain', default='')
A = ap.parse_args()
rows = list(csv.DictReader(open(A.iam, encoding='utf-8-sig')))

MESES = {'janeiro':1,'fevereiro':2,'março':3,'marco':3,'abril':4,'maio':5,'junho':6,'julho':7,'agosto':8,'setembro':9,'outubro':10,'novembro':11,'dezembro':12}
m = re.search(r'-(\w+) (\d{1,2}),? (\d{4}) (\d{2})_(\d{2})_(\d{2})', os.path.basename(A.iam))
gen = datetime.datetime.now(datetime.timezone.utc)
if m and m.group(1).lower() in MESES:
    gen = datetime.datetime(int(m.group(3)), MESES[m.group(1).lower()], int(m.group(2)), int(m.group(4)), int(m.group(5)), int(m.group(6)), tzinfo=datetime.timezone(datetime.timedelta(hours=-3)))

fname = {}
if A.inventory and os.path.exists(A.inventory):
    for r in csv.DictReader(open(A.inventory, encoding='utf-8-sig')):
        if r['Tipo de recurso'] == 'cloudresourcemanager.Folder':
            fname[r['Nome'].split('/')[-1]] = r['Nome de exibição']

org_dom = A.domain
DOMS = {x.strip().lower() for x in A.domain.split(',') if x.strip()}  # aceita vários domínios próprios separados por vírgula
GOOGLE = re.compile(r'(@gcp-sa-[\w-]+\.iam\.gserviceaccount\.com|@cloudservices\.gserviceaccount\.com|@containerregistry\.iam\.gserviceaccount\.com|@cloudbuild\.gserviceaccount\.com|@system\.gserviceaccount\.com|@compute-system\.iam\.gserviceaccount\.com|@serverless-robot-prod\.iam\.gserviceaccount\.com|@dataflow-service-producer-prod\.iam\.gserviceaccount\.com|@dataproc-accounts\.iam\.gserviceaccount\.com|@cloudcomposer-accounts\.iam\.gserviceaccount\.com|@firebase-rules\.iam\.gserviceaccount\.com|@gae-api-prod\.google\.com\.iam\.gserviceaccount\.com|@cloud-ml\.google\.com\.iam\.gserviceaccount\.com|@container-engine-robot\.iam\.gserviceaccount\.com|@genomics-api\.google\.com\.iam\.gserviceaccount\.com|@cloud-filer\.iam\.gserviceaccount\.com|@service-networking\.iam\.gserviceaccount\.com|@cloud-redis\.iam\.gserviceaccount\.com|@sourcerepo-service-accounts\.iam\.gserviceaccount\.com|@gs-project-accounts\.iam\.gserviceaccount\.com|@bigquery-encryption\.iam\.gserviceaccount\.com|@firebase-sa-management\.iam\.gserviceaccount\.com|@cloud-tpu\.iam\.gserviceaccount\.com|@appspot\.gserviceaccount\.com\.iam)$')
def kind(mem):
    t, _, v = mem.partition(':')
    if mem in ('allUsers', 'allAuthenticatedUsers'): return 'public'
    if t == 'deleted': return 'deleted'
    if t in ('projectOwner', 'projectEditor', 'projectViewer'): return 'legacy'
    if t == 'serviceAccount':
        if GOOGLE.search(v) or v.startswith('service-') : return 'agent'
        if re.match(r'^\d+-compute@developer\.gserviceaccount\.com$', v): return 'sadef'
        if v.endswith('@appspot.gserviceaccount.com'): return 'sadef'
        return 'sa'
    if t in ('user', 'group', 'domain'): return t
    if t.startswith('principal'): return 'federated'
    return 'other'
def domain(mem):
    v = mem.partition(':')[2]
    if mem.startswith('deleted:'): v = v.split('?')[0].partition(':')[2]
    return v.split('@')[-1].lower() if '@' in v else (v if mem.startswith('domain:') else '')

BR = re.compile(r'\{role:([^,]+),members:\[([^\]]*)\],condition:(null|\{[^{}]*\})\}')
scope_rows = []   # bindings no nível da org, pastas e projetos
pfold = {}        # projeto -> pastas (da mais próxima para a raiz)
fparent = {}
res_agg = collections.defaultdict(lambda: {'n': 0, 'ex': '', 'types': set()})  # (projeto, membro, papel) em recursos
public = []
agents = collections.Counter()
for r in rows:
    t, rec, pid = r['Tipo de recurso'], r['Recurso'], r['ID do projeto']
    if t == 'cloudresourcemanager.Organization': sc, sid = 'O', rec.split('/')[-1]
    elif t == 'cloudresourcemanager.Folder': sc, sid = 'F', rec.split('/')[-1]; fparent[sid] = re.findall(r'folders/(\d+)', r['Pastas'])
    elif t == 'cloudresourcemanager.Project': sc, sid = 'P', pid or rec.split('/')[-1]; pfold[sid] = re.findall(r'folders/(\d+)', r['Pastas'])
    else: sc, sid = 'R', pid
    for b in BR.finditer(r['Política']):
        role = b.group(1).replace('roles/', '')
        if role.startswith('organizations/'): role = 'custom:' + role.split('/')[-1]
        elif role.startswith('projects/'): role = 'custom:' + role.split('/')[-1]
        cond = b.group(3) != 'null'
        for mem in [x.strip() for x in b.group(2).split(',') if x.strip()]:
            k = kind(mem)
            if k == 'agent': agents[(sc, sid)] += 1; continue
            if k == 'public':
                rg = re.search(r'/locations/([^/]+)/', rec); public.append(dict(p=pid, t=t, n=rec.split('/')[-1], r=rg.group(1) if rg else '', role=role, m=mem)); continue
            if sc == 'R':
                a = res_agg[(sid, mem, role)]; a['n'] += 1; a['types'].add(t.split('.')[-1]); a['ex'] = a['ex'] or rec.split('/')[-1]
            else:
                scope_rows.append((sc, sid, mem, role, cond))

members = {}
def mi(mem):
    if mem not in members:
        d = domain(mem)
        members[mem] = dict(m=mem, k=kind(mem), d=d, ext=bool(DOMS) and d != '' and d not in DOMS and not d.endswith('gserviceaccount.com'))
    return mem
# por escopo: membro -> papéis
SC = collections.defaultdict(lambda: collections.defaultdict(list))
for sc, sid, mem, role, cond in scope_rows:
    SC[(sc, sid)][mi(mem)].append(role + ('*' if cond else ''))
scopes = []
for (sc, sid), mm in SC.items():
    scopes.append(dict(s=sc, id=sid, n=fname.get(sid, '') if sc == 'F' else '', a=[[mem, sorted(set(rs))] for mem, rs in sorted(mm.items())], ag=agents.get((sc, sid), 0)))
res = collections.defaultdict(list)
for (pid, mem, role), a in res_agg.items():
    res[pid].append([mi(mem), role, a['n'], sorted(a['types'])[:3], a['ex']])
# índice de membros
ML = sorted(members.values(), key=lambda x: x['m'])
idx = {x['m']: i for i, x in enumerate(ML)}
for s in scopes: s['a'] = [[idx[m], r] for m, r in s['a']]
resl = {p: [[idx[x[0]]] + x[1:] for x in sorted(v)] for p, v in res.items()}
doc = dict(generatedAt=gen.isoformat(), source=os.path.basename(A.iam), domain=' / '.join(sorted(DOMS)), members=[[x['m'], x['k'], x['d'], 1 if x['ext'] else 0] for x in ML],
           scopes=sorted(scopes, key=lambda s: ('OFP'.index(s['s']), s['id'])), res=resl, public=public, pfold={k: v for k, v in pfold.items() if not k.startswith('sys-')},
           fnames={k: v for k, v in fname.items() if k in fparent or any(k in x for x in pfold.values())},
           agents=sum(agents.values()))
os.makedirs(os.path.join(A.out, 'inventory'), exist_ok=True)
s = json.dumps(doc, ensure_ascii=False, separators=(',', ':'))
assert len(s.encode()) < 250 * 1024, ('access', len(s.encode()))
open(os.path.join(A.out, 'inventory', 'access.json'), 'w').write(s)
K = collections.Counter(x['k'] for x in ML)
print(json.dumps(dict(generatedAt=doc['generatedAt'], bytes=len(s.encode()), members=len(ML), kinds=K, external=sum(1 for x in ML if x['ext']),
                      scopes=collections.Counter(x['s'] for x in scopes), public=len(public), agents=doc['agents']), ensure_ascii=False))
