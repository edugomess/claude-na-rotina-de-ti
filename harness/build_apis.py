#!/usr/bin/env python3
"""Gera o documento inventory/apis (APIs ativas por projeto) a partir da coleta somente leitura do Cloud Shell
(collect_patch.sh: serviceusage.googleapis.com/Service e cloudresourcemanager.googleapis.com/Project).

Uso: python3 -I build_apis.py <pasta <prefixo>p> <pasta_saida> [--date AAAA-MM-DD]
Saída: <pasta_saida>/inventory/apis.json
Formato compacto: {collectedAt, source, apis:[nome...], titles:{api:titulo}, projects:[{p:id, a:[indices em apis]}]}
"""
import json, os, re, sys, datetime, argparse
ap = argparse.ArgumentParser()
ap.add_argument('src'); ap.add_argument('out'); ap.add_argument('--date')
A = ap.parse_args()
TODAY = A.date or datetime.date.today().isoformat()

def L(name):
    try: return json.load(open(os.path.join(A.src, name + '.json')))
    except Exception: return []

TITLES = {
 'aiplatform.googleapis.com': 'Vertex AI', 'generativelanguage.googleapis.com': 'Gemini API (Generative Language)',
 'compute.googleapis.com': 'Compute Engine', 'bigquery.googleapis.com': 'BigQuery', 'storage.googleapis.com': 'Cloud Storage',
 'sqladmin.googleapis.com': 'Cloud SQL Admin', 'secretmanager.googleapis.com': 'Secret Manager', 'run.googleapis.com': 'Cloud Run',
 'cloudfunctions.googleapis.com': 'Cloud Functions', 'container.googleapis.com': 'Google Kubernetes Engine',
 'cloudkms.googleapis.com': 'Cloud KMS', 'dataproc.googleapis.com': 'Dataproc', 'dataflow.googleapis.com': 'Dataflow',
 'pubsub.googleapis.com': 'Pub/Sub', 'logging.googleapis.com': 'Cloud Logging', 'monitoring.googleapis.com': 'Cloud Monitoring',
 'iam.googleapis.com': 'IAM', 'cloudresourcemanager.googleapis.com': 'Resource Manager', 'osconfig.googleapis.com': 'VM Manager (OS Config)',
 'servicenetworking.googleapis.com': 'Service Networking', 'vpcaccess.googleapis.com': 'Serverless VPC Access',
 'dns.googleapis.com': 'Cloud DNS', 'artifactregistry.googleapis.com': 'Artifact Registry', 'cloudbuild.googleapis.com': 'Cloud Build',
 'composer.googleapis.com': 'Cloud Composer', 'redis.googleapis.com': 'Memorystore Redis', 'dataform.googleapis.com': 'Dataform',
 'datacatalog.googleapis.com': 'Data Catalog', 'dlp.googleapis.com': 'Sensitive Data Protection (DLP)',
 'bigquerydatatransfer.googleapis.com': 'BigQuery Data Transfer', 'appengine.googleapis.com': 'App Engine Admin',
 'cloudscheduler.googleapis.com': 'Cloud Scheduler', 'workflows.googleapis.com': 'Workflows', 'firestore.googleapis.com': 'Firestore',
 'documentai.googleapis.com': 'Document AI', 'vision.googleapis.com': 'Cloud Vision', 'speech.googleapis.com': 'Speech-to-Text',
 'translate.googleapis.com': 'Cloud Translation', 'discoveryengine.googleapis.com': 'Vertex AI Search (Discovery Engine)',
 'securitycenter.googleapis.com': 'Security Command Center', 'cloudasset.googleapis.com': 'Cloud Asset Inventory',
 'billingbudgets.googleapis.com': 'Billing Budgets', 'cloudbilling.googleapis.com': 'Cloud Billing', 'serviceusage.googleapis.com': 'Service Usage',
 'iap.googleapis.com': 'Identity-Aware Proxy', 'looker.googleapis.com': 'Looker', 'notebooks.googleapis.com': 'Vertex AI Workbench (Notebooks)',
 'alloydb.googleapis.com': 'AlloyDB', 'spanner.googleapis.com': 'Cloud Spanner', 'bigtableadmin.googleapis.com': 'Bigtable Admin',
}

# número do projeto -> ID. No asset Project, "project" traz projects/<número> e o nome termina no ID do projeto.
num2id = {}
for r in L('cloudresourcemanager.googleapis.com_Project'):
    m = re.search(r'projects/(\d+)$', r.get('project', ''))
    aa = r.get('additionalAttributes') or {}
    tail = re.search(r'/projects/([^/]+)$', r.get('name', ''))
    pid = aa.get('projectId') or (tail.group(1) if tail else '')
    if m and pid: num2id[m.group(1)] = pid

apis, idx, byp = [], {}, {}
skipped = 0
for r in L('serviceusage.googleapis.com_Service'):
    st = (r.get('state') or '').upper()
    if st and st not in ('ENABLED', 'ACTIVE'): continue
    m = re.search(r'/projects/([^/]+)/services/([^/]+)$', r.get('name', ''))
    if not m: continue
    tok, api = m.group(1), m.group(2)
    pid = num2id.get(tok) if tok.isdigit() else tok
    if not pid: skipped += 1; continue
    if api not in idx: idx[api] = len(apis); apis.append(api)
    byp.setdefault(pid, set()).add(idx[api])

doc = {
  'collectedAt': TODAY,
  'source': 'Cloud Asset Inventory (serviceusage.googleapis.com/Service), coleta somente leitura no Cloud Shell',
  'apis': apis,
  'titles': {a: TITLES[a] for a in apis if a in TITLES},
  'projects': [{'p': p, 'a': sorted(v)} for p, v in sorted(byp.items())],
}
os.makedirs(os.path.join(A.out, 'inventory'), exist_ok=True)
out = os.path.join(A.out, 'inventory', 'apis.json')
js = json.dumps(doc, ensure_ascii=False, separators=(',', ':'))
open(out, 'w').write(js)
kb = len(js.encode()) / 1024
print(f'{len(byp)} projetos, {len(apis)} APIs distintas, {sum(len(v) for v in byp.values())} ativações; sem ID de projeto: {skipped}; {kb:.0f} KB')
if kb > 250: print('AVISO: acima de 250 KB; o documento do banco aceita no máximo 256 KiB.', file=sys.stderr); sys.exit(2)
