#!/usr/bin/env python3
"""Gera os documentos de dados do painel de assessment GCP a partir do CSV
exportado do Cloud Asset Inventory (aba Recurso). Somente biblioteca padrão.

Uso: python3 build_data.py <arquivo.csv> <pasta_saida>
Saída: <pasta_saida>/inventory/{meta,projects,compute,network,data,apps,identity}.json
       <pasta_saida>/history/<AAAA-MM-DD>.json
"""
import csv, sys, os, re, json, collections, datetime

csv.field_size_limit(10**9)
src, out = sys.argv[1], sys.argv[2]
rows = list(csv.DictReader(open(src, encoding='utf-8-sig')))
C = collections.Counter
NOW = datetime.datetime.now(datetime.timezone.utc)
m = re.search(r'(\w+) (\d{2}), (\d{4}) (\d{2})_(\d{2})_(\d{2})', os.path.basename(src))
MESES = {'janeiro':1,'fevereiro':2,'março':3,'marco':3,'abril':4,'maio':5,'junho':6,'julho':7,'agosto':8,'setembro':9,'outubro':10,'novembro':11,'dezembro':12}
gen = NOW
if m and m.group(1).lower() in MESES:
    gen = datetime.datetime(int(m.group(3)), MESES[m.group(1).lower()], int(m.group(2)), int(m.group(4)), int(m.group(5)), int(m.group(6)), tzinfo=datetime.timezone(datetime.timedelta(hours=-3)))
TODAY = gen.date()

by_type = collections.defaultdict(list)
for r in rows:
    by_type[r['Tipo de recurso']].append(r)
of = lambda t: by_type.get(t, [])
d10 = lambda s: (s or '')[:10] if (s or '')[:4].isdigit() else ''
def age(s):
    try: return (TODAY - datetime.date.fromisoformat(d10(s))).days
    except Exception: return None
def attr(a, k):
    mm = re.search(k + r':\[?([^,\]}]+)', a or '')
    return mm.group(1) if mm else ''
def nolabel(r): return r['Rótulos'] in ('', '{}')

folders = {r['Nome'].split('/')[-1]: r for r in of('cloudresourcemanager.Folder')}
fname = lambda i: folders[i]['Nome de exibição'] if i in folders else i
def path(r):
    ids = re.findall(r'folders/(\d+)', r['Pastas'])
    return ' / '.join(fname(i) for i in reversed(ids))

projs = of('cloudresourcemanager.Project')
byp = collections.defaultdict(C)
for r in rows: byp[r['ID do projeto']][r['Tipo de recurso']] += 1
billing = {r['ID do projeto'] for r in of('cloudbilling.ProjectBillingInfo')}
real = lambda p: not p.startswith('sys-')

# ---------- projetos
P = []
for r in projs:
    pid = r['ID do projeto']
    if not real(pid): continue
    c = byp.get(pid, C())
    P.append(dict(id=pid, name=r['Nome de exibição'], path=path(r), created=d10(r['Horário de criação']),
                  billing=pid in billing, labels=not nolabel(r), res=sum(c.values()), vms=c['compute.Instance'],
                  buckets=c['storage.Bucket'], bq=c['bigquery.Dataset'], vpcs=c['compute.Network'], fw=c['compute.Firewall'],
                  sql=c['sqladmin.Instance'], run=c['run.Service'], sas=c['iam.ServiceAccount'], keys=c['iam.ServiceAccountKey']))
P.sort(key=lambda x: -x['res'])
NOISE = re.compile(r'^(serviceusage|iam|logging|cloudresourcemanager|monitoring|cloudbilling|osconfig|networkmanagement|cloudsecuritycompliance|securitycenter)\.|^compute\.(Route|Subnetwork|Firewall|Network|Project|InstanceSettings|Disk|Snapshot|ResourcePolicy|Address|Router|ForwardingRule|Image|MachineImage|UrlMap|SslCertificate|TargetHttpsProxy|TargetHttpProxy|BackendService|HealthCheck|VpnTunnel|TargetVpnGateway|ExternalVpnGateway|VpnGateway|NetworkEndpointGroup|InstanceGroup|InstanceGroupManager|Commitment|TargetPool|TargetInstance|TargetTcpProxy|TargetSslProxy|SslPolicy|InstanceTemplate|GlobalAddress|Reservation)$|^(servicedirectory|servicenetworking)\.|^dataplex\.EntryGroup$|^(secretmanager\.SecretVersion|cloudkms\.CryptoKeyVersion|artifactregistry\.DockerImage|run\.Revision|run\.Execution|sqladmin\.Backup|sqladmin\.BackupRun|bigquery\.Table|datalineage\.Process|dataproc\.Job|logging\.RecentQuery)$')
LBL = {'bigquery.Dataset':'datasets BQ','storage.Bucket':'buckets','run.Service':'Cloud Run','cloudfunctions.Function':'Functions','pubsub.Topic':'tópicos Pub/Sub','pubsub.Subscription':'assinaturas Pub/Sub','dataproc.Batch':'Dataproc batches','secretmanager.Secret':'segredos','sqladmin.Instance':'Cloud SQL','compute.Instance':'VMs','dataform.Repository':'Dataform','dataform.Workspace':'workspaces Dataform','bigquerydatatransfer.TransferConfig':'transferências BQ','cloudscheduler.Job':'Scheduler','artifactregistry.Repository':'Artifact Registry','cloudbuild.BuildTrigger':'Cloud Build','cloudbuild.Repository':'repos Cloud Build','cloudbuild.Connection':'conexões Cloud Build','eventarc.Trigger':'Eventarc','cloudtasks.Queue':'Cloud Tasks','dataplex.EntryGroup':'Dataplex','dataplex.DataScan':'Dataplex scans','cloudkms.CryptoKey':'chaves KMS','cloudkms.KeyRing':'key rings','dns.ResourceRecordSet':'registros DNS','dns.ManagedZone':'zonas DNS','file.Instance':'Filestore','vpcaccess.Connector':'conectores VPC','bigquery.Routine':'rotinas BQ','appengine.Application':'App Engine','apikeys.Key':'API keys'}
for p in P:
    c = byp.get(p['id'], C())
    p['svc'] = [[LBL.get(t, t), n] for t, n in c.most_common() if not NOISE.search(t)][:5]

folder_paths = sorted(path(r) for r in folders.values())

# ---------- compute
V = []
for r in of('compute.Instance'):
    a = r['Mais atributos']; f = set()
    ext = attr(a, 'externalIPs'); full = 'hasFullApiAccess:true' in a
    if ext or full: f.add('C3')
    if r['Status'] == 'TERMINATED': f.add('M4')
    if nolabel(r): f.add('M2')
    net = re.search(r'networks/([^,\]]+)', a or '')
    V.append(dict(p=r['ID do projeto'], n=r['Nome de exibição'], t=attr(a, 'machineType'), s=r['Status'], z=r['Local'],
                  ip=attr(a, 'internalIPs'), ext=ext, net=net.group(1) if net else '', full=full, c=d10(r['Horário de criação']), f=sorted(f)))

# ---------- rede
NW = [dict(p=r['ID do projeto'], n=r['Nome de exibição'], c=d10(r['Horário de criação']), f=['M1'] if r['Nome de exibição'] == 'default' else []) for r in of('compute.Network')]
FW = []
for r in of('compute.Firewall'):
    n = r['Nome de exibição']; tg = r['Tags de rede']; notag = tg in ('', '[]')
    f = []
    if r['Status'] == 'ENABLED' and notag and 'iap' not in n and (n == 'allow-all' or {'ssh', 'rdp'} & set(n.split('-'))): f.append('C1')
    if n == 'allow-all' and r['Status'] == 'ENABLED' and 'C1' not in f: f.append('C1')
    FW.append(dict(p=r['ID do projeto'], n=n, s=r['Status'], t='' if notag else tg, c=d10(r['Horário de criação']), f=f))
VPN = [dict(p=r['ID do projeto'], n=r['Nome de exibição'], s=r['Status'], r=r['Local'],
            peer=(re.search(r'peerIp:([\d.]+)', r['Mais atributos'] or '') or [0, ''])[1],
            f=['C4'] if r['Status'] != 'ESTABLISHED' else []) for r in of('compute.VpnTunnel')]

# ---------- topologia
PEER = dict(C(r['ID do projeto'] for r in of('compute.Route') if r['Nome de exibição'].startswith('peering-route')))
XPN = {}
for r in of('compute.Project'):
    mm = re.search(r'xpnProjectStatus:(\w+)', r['Mais atributos'] or '')
    if mm and 'UNSPECIFIED' not in mm.group(1): XPN[r['ID do projeto']] = mm.group(1)
PSA = [dict(p=r['ID do projeto'], net=r['Nome de exibição'].split('/')[-1]) for r in of('servicenetworking.Connection')]
SUBREG = {}
for r in of('compute.Subnetwork'):
    if r['Nome de exibição'] == 'default': continue
    SUBREG.setdefault(r['ID do projeto'], set()).add(r['Local'])
SUBREG = {k: sorted(v) for k, v in SUBREG.items()}
RTR = dict(C(r['ID do projeto'] for r in of('compute.Router')))
VPCONN = dict(C(r['ID do projeto'] for r in of('vpcaccess.Connector')))
LB = dict(C(r['ID do projeto'] for r in of('compute.ForwardingRule')))
TOPO = dict(peer=PEER, xpn=XPN, psa=PSA, subnetRegions=SUBREG, routers=RTR, vpcConnectors=VPCONN, lb=LB)

# ---------- topologia detalhada (seção "Topologia de rede")
def ips(a, k):
    mm = re.search(k + r':\[([^\]]*)\]', a or '')
    return [x for x in (mm.group(1).split(',') if mm else []) if x]
VPCS_BY_P = collections.defaultdict(list)
for n in NW: VPCS_BY_P[n['p']].append(n['n'])
def guess_vpc(p, sn):
    """O inventário não liga a sub-rede à VPC; deduz pelo projeto e pelo nome."""
    cands = [v for v in VPCS_BY_P.get(p, []) if v != 'default']
    if sn == 'default' and 'default' in VPCS_BY_P.get(p, []): return 'default'
    if len(cands) == 1: return cands[0]
    tok = lambda s: set(re.split(r'[-_]', s)) - {'', 'vpc', 'subnet', 'subn', 'sn', 'net', 'p', 'd', 'h', 'prd', 'dev'}
    best = max(cands, key=lambda v: (len(tok(v) & tok(sn)), -len(v)), default='')
    return best if best and tok(best) & tok(sn) else (cands[0] if cands else '')
SUBN, DEFSUB = [], C()
for r in of('compute.Subnetwork'):
    p, n = r['ID do projeto'], r['Nome de exibição']
    if n == 'default': DEFSUB[p] += 1; continue
    SUBN.append(dict(p=p, n=n, r=r['Local'], v=guess_vpc(p, n), gw=attr(r['Mais atributos'], 'gatewayAddress'), c=d10(r['Horário de criação'])))
SUBN.sort(key=lambda x: (x['p'], x['v'], x['r'], x['n']))
NAT_IPS = C(r['ID do projeto'] for r in of('compute.Address') if r['Nome de exibição'].startswith('nat-auto-ip'))
NET = dict(
    subnets=SUBN,
    defaults=dict(DEFSUB),
    routers=[dict(p=r['ID do projeto'], n=r['Nome de exibição'], r=r['Local'],
                  nat=bool(re.search(r'nat', r['Nome de exibição'], re.I)) or NAT_IPS[r['ID do projeto']] > 0) for r in of('compute.Router')],
    gws=[dict(p=r['ID do projeto'], n=r['Nome de exibição'], r=r['Local'], k='HA' if t == 'compute.VpnGateway' else 'Clássica',
              ips=ips(r['Mais atributos'], 'vpnInterfaceIpAddresses'), d=r['Descrição'][:80])
         for t in ('compute.VpnGateway', 'compute.TargetVpnGateway') for r in of(t)],
    ext=[dict(p=r['ID do projeto'], n=r['Nome de exibição'], ips=ips(r['Mais atributos'], 'interfaceIpAddresses')) for r in of('compute.ExternalVpnGateway')],
    addrs=[dict(p=r['ID do projeto'], n=r['Nome de exibição'], r=r['Local'], ip=attr(r['Mais atributos'], 'address'), s=r['Status'],
                nat=r['Nome de exibição'].startswith('nat-auto-ip')) for r in of('compute.Address') + of('compute.GlobalAddress')],
    fr=[dict(p=r['ID do projeto'], n=r['Nome de exibição'], r=r['Local'], ip=attr(r['Mais atributos'], 'IPAddress')) for r in of('compute.ForwardingRule') + of('compute.GlobalForwardingRule')],
    conns=[dict(p=r['ID do projeto'], n=r['Nome de exibição'], r=r['Local'], s=r['Status']) for r in of('vpcaccess.Connector')],
    zones=[dict(p=r['ID do projeto'], n=r['Nome de exibição'], dns=attr(r['Mais atributos'], 'dnsName'),
                vis='privada' if 'visibility:private' in (r['Mais atributos'] or '').lower() else '') for r in of('dns.ManagedZone')],
    ic=[dict(p=r['ID do projeto'], n=r['Nome de exibição'], r=r['Local'], s=r['Status'], k=t.split('.')[-1])
        for t in ('compute.Interconnect', 'compute.InterconnectAttachment', 'networkconnectivity.Hub', 'networkconnectivity.Spoke') for r in of(t)],
)
# projeto de rede de cada número (conectores aparecem com o número do projeto)
PNUM = {}
for r in rows:
    mm = re.match(r'//[^/]+/projects/(\d+)/', r['Nome'])
    if mm and r['ID do projeto'] and not r['ID do projeto'].isdigit(): PNUM.setdefault(mm.group(1), r['ID do projeto'])
for c_ in NET['conns']:
    if c_['p'].isdigit(): c_['p'] = PNUM.get(c_['p'], c_['p'])

# ---------- dados
SQL = [dict(p=r['ID do projeto'], n=r['Nome de exibição'], s=r['Status'], l=r['Local'], c=d10(r['Horário de criação']), kind='Cloud SQL',
            f=['C6'] if r['Local'].startswith('us-central1') else []) for r in of('sqladmin.Instance')]
SQL += [dict(p=r['ID do projeto'], n=r['Nome de exibição'], s=r['Status'], l=r['Local'], c=d10(r['Horário de criação']), kind='Filestore', f=[]) for r in of('file.Instance')]
BK = [dict(p=r['ID do projeto'], n=r['Nome de exibição'], l=r['Local'], c=d10(r['Horário de criação']),
           f=['C6'] if r['Local'] in ('us', 'US', 'us-central1') else []) for r in of('storage.Bucket')]
bt = C((r['ID do projeto'], r['Nome completo do recurso pai'].split('/')[-1]) for r in of('bigquery.Table'))
BQ = [dict(p=r['ID do projeto'], n=r['Nome de exibição'], l=r['Local'], t=bt.get((r['ID do projeto'], r['Nome de exibição']), 0)) for r in of('bigquery.Dataset')]
SV = [dict(k='Cloud Run' if t == 'run.Service' else 'Function', p=r['ID do projeto'], n=r['Nome de exibição'], r=r['Local'], c=d10(r['Horário de criação']))
      for t in ('run.Service', 'cloudfunctions.Function') for r in of(t)]

# ---------- identidade
K = []
for r in of('iam.ServiceAccountKey'):
    mm = re.search(r'serviceAccounts/([^/]+)/keys', r['Nome']); a_ = age(r['Horário de criação'])
    K.append(dict(p=r['ID do projeto'], sa=mm.group(1) if mm else '', c=d10(r['Horário de criação']), age=a_, f=['C2'] if (a_ or 0) > 365 else []))
K.sort(key=lambda x: -(x['age'] or 0))
SA = [dict(p=r['ID do projeto'], n=r['Nome de exibição'], s=r['Status']) for r in of('iam.ServiceAccount')]

# ---------- métricas
def topp(t, n=6): return C(r['ID do projeto'] for r in of(t)).most_common(n)
wl = [p for p in P]
M = dict(
    total=len(rows), types=len(by_type), folders=len(folders), projects=len(projs), sys=len(projs) - len(wl), workload=len(wl),
    billing=sum(1 for p in wl if p['billing']), workloadLabeled=sum(1 for p in wl if p['labels']),
    vms=len(V), vmsRunning=sum(1 for v in V if v['s'] == 'RUNNING'), vmsLabeled=sum(1 for v in V if 'M2' not in v['f']),
    vpcs=len(NW), subnets=len(of('compute.Subnetwork')), defaultSubnets=sum(1 for r in of('compute.Subnetwork') if r['Nome de exibição'] == 'default'),
    fw=len(FW), vpn=len(VPN), routers=len(of('compute.Router')), addresses=len(of('compute.Address')), lbRules=len(of('compute.ForwardingRule')),
    urlMaps=len(of('compute.UrlMap')), dns=len(of('dns.ResourceRecordSet')), vpcConnectors=len(of('vpcaccess.Connector')),
    sql=len(of('sqladmin.Instance')), buckets=len(BK), bqDatasets=len(BQ), bqTables=len(of('bigquery.Table')),
    dataprocJobs=len(of('dataproc.Job')) + len(of('dataproc.Batch')), lineage=len(of('datalineage.Process')),
    run=len(of('run.Service')), functions=len(of('cloudfunctions.Function')), runRevisions=len(of('run.Revision')),
    dockerImages=len(of('artifactregistry.DockerImage')), sas=len(SA), sasDisabled=sum(1 for s in SA if s['s'] == 'DISABLED'),
    keys=len(K), secrets=len(of('secretmanager.Secret')), kmsKeys=len(of('cloudkms.CryptoKey')),
    snapshots=len(of('compute.Snapshot')), snapshotsOld=sum(1 for r in of('compute.Snapshot') if (age(r['Horário de criação']) or 0) > 365),
    alertPolicies=len(of('monitoring.AlertPolicy')), notifChannels=len(of('monitoring.NotificationChannel')),
    topSnapshots=topp('compute.Snapshot', 4), topImages=topp('artifactregistry.DockerImage', 4), topRevisions=topp('run.Revision', 4),
    topSecrets=topp('secretmanager.Secret', 6), topAlerts=topp('monitoring.AlertPolicy', 4),
    regions=C((r['Local'].rsplit('-', 1)[0] if re.search(r'-[a-f]$', r['Local']) else r['Local']) for r in rows).most_common(6),
)
meta = dict(generatedAt=gen.isoformat(), source=os.path.basename(src), m=M,
            types=[dict(t=t, n=len(v)) for t, v in sorted(by_type.items(), key=lambda x: -len(x[1]))[:25]])

docs = {
    'meta': meta,
    'projects': dict(projects=P, folders=folder_paths),
    'compute': dict(vms=V),
    'network': dict(vpcs=NW, fws=FW, vpn=VPN, topo=TOPO, net=NET),
    'data': dict(sql=SQL, buckets=BK, bq=BQ),
    'apps': dict(serverless=SV),
    'identity': dict(keys=K, sas=SA),
}
os.makedirs(os.path.join(out, 'inventory'), exist_ok=True)
os.makedirs(os.path.join(out, 'history'), exist_ok=True)
for k, v in docs.items():
    v['generatedAt'] = gen.isoformat()
    s = json.dumps(v, ensure_ascii=False, separators=(',', ':'), default=str)
    assert len(s.encode()) < 250 * 1024, (k, len(s))
    open(os.path.join(out, 'inventory', k + '.json'), 'w').write(s)

fl = lambda arr, tag: sum(1 for x in arr if tag in x['f'])
hist = dict(date=TODAY.isoformat(), generatedAt=gen.isoformat(), total=M['total'], workload=M['workload'], vms=M['vms'], sql=M['sql'],
            fwOpen=fl(FW, 'C1'), keysOld=fl(K, 'C2'), vmsExposed=fl(V, 'C3'), vpnDown=fl(VPN, 'C4'), dataUS=fl(SQL, 'C6') + fl(BK, 'C6'),
            defaultVpc=len({n['p'] for n in NW if n['f']}), snapshots=M['snapshots'])
open(os.path.join(out, 'history', TODAY.isoformat() + '.json'), 'w').write(json.dumps(hist))
print(json.dumps(hist, ensure_ascii=False))
