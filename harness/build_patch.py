#!/usr/bin/env python3
"""Gera o documento inventory/patch (sistemas, versões e vulnerabilidades) a partir da coleta somente leitura
feita no Cloud Shell (gcloud asset search-all-resources com versionedResources + relatórios do VM Manager).

Uso: python3 build_patch.py <pasta imcp> <pasta_saida> [--vuln <pasta imcv>] [--date AAAA-MM-DD]
Saída: <pasta_saida>/inventory/patch.json
O ciclo de vida (fim de suporte) vem da tabela LIFE abaixo; revise as datas a cada trimestre.
"""
import json, os, re, sys, glob, datetime, argparse, collections
ap = argparse.ArgumentParser()
ap.add_argument('src'); ap.add_argument('out'); ap.add_argument('--vuln'); ap.add_argument('--date')
A = ap.parse_args()
TODAY = datetime.date.fromisoformat(A.date) if A.date else datetime.date.today()

def L(name):
    f = os.path.join(A.src, name + '.json')
    try: return json.load(open(f))
    except Exception: return []
def res(x): return ((x.get('versionedResources') or [{}])[0]).get('resource', {})
def pid(name):
    m = re.search(r'/projects/([^/]+)/', name); return m.group(1) if m else ''

# ---------- ciclo de vida (fontes: Debian, Canonical, SUSE, Microsoft, CentOS, Google Cloud) ----------
# (regex sobre licença/imagem, rótulo, fim do suporte padrão, fim do suporte estendido pago/LTS, observação)
LIFE = [
 (r'centos-linux-8|^centos-8|el8.*centos', 'CentOS Linux 8', '2021-12-31', None, 'Sem correções desde 2021.'),
 (r'centos-stream-9', 'CentOS Stream 9', '2027-05-31', None, ''),
 (r'centos-stream-8|^centos-stream$', 'CentOS Stream 8', '2024-05-31', None, 'Sem correções desde 05/2024.'),
 (r'centos-7', 'CentOS 7', '2024-06-30', None, ''),
 (r'debian-13', 'Debian 13', '2028-08-09', '2030-06-30', ''),
 (r'debian-12', 'Debian 12', '2026-06-10', '2028-06-30', 'Desde meados de 2026 só recebe correções do Debian LTS (gratuito, escopo menor).'),
 (r'debian-11', 'Debian 11', '2024-08-14', '2026-08-31', 'O Debian LTS terminou em 31/08/2026.'),
 (r'debian-10', 'Debian 10', '2022-09-10', '2024-06-30', ''),
 (r'ubuntu-pro-2004', 'Ubuntu Pro 20.04', '2030-04-30', None, 'Ubuntu Pro inclui ESM até 2030.'),
 (r'ubuntu-(minimal-)?2604', 'Ubuntu 26.04 LTS', '2031-04-30', None, ''),
 (r'rhel-9', 'Red Hat Enterprise Linux 9', '2032-05-31', None, 'Suporte completo até 05/2027; manutenção até 05/2032.'),
 (r'rhel-6', 'Red Hat Enterprise Linux 6', '2020-11-30', '2024-06-30', 'Manutenção encerrada em 11/2020; o suporte estendido (ELS) terminou em 06/2024.'),
 (r'almalinux-10', 'AlmaLinux 10', '2035-05-31', None, ''),
 (r'rocky-linux-10', 'Rocky Linux 10', '2035-05-31', None, ''),
 (r'sles-12', 'SLES 12 SP5', '2024-10-31', '2027-10-31', 'Suporte geral terminou em 31/10/2024; LTSS até 31/10/2027.'),
 (r'ubuntu-pro-2204', 'Ubuntu Pro 22.04', '2032-04-30', None, 'Ubuntu Pro inclui ESM até 2032.'),
 (r'ubuntu-2510', 'Ubuntu 25.10', '2026-07-09', None, 'Versão intermediária de 9 meses; terminou em 09/07/2026.'),
 (r'ubuntu-2404', 'Ubuntu 24.04 LTS', '2029-05-31', None, ''),
 (r'ubuntu-2204', 'Ubuntu 22.04 LTS', '2027-04-30', None, 'Suporte padrão até 04/2027; depois só com Ubuntu Pro.'),
 (r'ubuntu-2004', 'Ubuntu 20.04 LTS', '2025-05-31', None, 'Suporte padrão terminou em 31/05/2025; só com Ubuntu Pro (ESM).'),
 (r'ubuntu-1804', 'Ubuntu 18.04 LTS', '2023-05-31', None, ''),
 (r'windows-server-2025', 'Windows Server 2025', '2034-11-14', None, ''),
 (r'windows-server-2022', 'Windows Server 2022', '2031-10-14', None, ''),
 (r'windows-server-2019', 'Windows Server 2019', '2029-01-09', None, ''),
 (r'windows-server-2016', 'Windows Server 2016', '2027-01-12', None, 'Suporte estendido da Microsoft termina em 12/01/2027.'),
 (r'windows-server-2012', 'Windows Server 2012', '2023-10-10', None, ''),
 (r'rocky-linux-9', 'Rocky Linux 9', '2032-05-31', None, ''),
 (r'rocky-linux-8', 'Rocky Linux 8', '2029-05-31', None, ''),
 (r'cos-121|cos-stable-121', 'Container-Optimized OS 121', '2027-03-31', None, ''),
 (r'sles-15-sp5|sles-sap-15-sp5', 'SLES 15 SP5', '2024-12-31', '2027-12-31', 'Suporte geral terminou em 31/12/2024; LTSS/ESPOS até 31/12/2027.'),
 (r'sles-15-sp6|sles-sap-15-sp6', 'SLES 15 SP6', '2026-12-31', '2029-12-31', 'Datas do SP6 dependem do lançamento do SP7; confirme no SUSE Lifecycle.'),
 (r'sles-15-sp7|sles-sap-15-sp7', 'SLES 15 SP7', '2031-07-31', '2034-07-31', ''),
]
def life(key):
    k = (key or '').lower()
    for rx, lab, std, ext, note in LIFE:
        if re.search(rx, k):
            return dict(label=lab, std=std, ext=ext, note=note)
    return None
def status(lf):
    if not lf: return 'unk'
    std = datetime.date.fromisoformat(lf['std']); ext = datetime.date.fromisoformat(lf['ext']) if lf['ext'] else None
    if std >= TODAY: return 'soon' if (std - TODAY).days <= 183 else 'ok'
    if ext and ext >= TODAY: return 'ext'
    return 'eol'

# ---------- relatórios do VM Manager ----------
VR, INV = {}, {}
if A.vuln and os.path.isdir(A.vuln):
    for f in glob.glob(os.path.join(A.vuln, 'vr_*.json')):
        try: VR[os.path.basename(f)[3:-5]] = json.load(open(f))
        except Exception: pass
    for f in glob.glob(os.path.join(A.vuln, 'inv_*.json')):
        try: INV[os.path.basename(f)[4:-5]] = json.load(open(f))
        except Exception: pass


# ---------- detalhes da VM (tipo, CPU, memória, discos, rede, segurança) ----------
MEMPER = {'standard': {'e2': 4, 'n1': 3.75, 'n2': 4, 'n2d': 4, 'n4': 4, 'c2': 4, 'c2d': 4, 'c3': 4, 'c3d': 4, 'c4': 3.75, 't2d': 4, 't2a': 4},
          'highmem': {'e2': 8, 'n1': 6.5, 'n2': 8, 'n2d': 8, 'n4': 8, 'c2d': 8, 'c3': 8, 'c3d': 8, 'c4': 7.75},
          'highcpu': {'e2': 1, 'n1': 0.9, 'n2': 1, 'n2d': 1, 'n4': 2, 'c2d': 2, 'c3': 2, 'c3d': 2, 'c4': 2}}
FIXED = {'e2-micro': (2, 1), 'e2-small': (2, 2), 'e2-medium': (2, 4), 'f1-micro': (1, 0.6), 'g1-small': (1, 1.7),
         'm1-ultramem-40': (40, 961), 'm1-ultramem-80': (80, 1922), 'm1-ultramem-160': (160, 3844), 'm1-megamem-96': (96, 1433.6),
         'm2-ultramem-208': (208, 5888), 'm2-ultramem-416': (416, 11776), 'm2-megamem-416': (416, 5888), 'm2-hypermem-416': (416, 8832),
         'm3-ultramem-32': (32, 976), 'm3-ultramem-64': (64, 1952), 'm3-ultramem-128': (128, 3904), 'm3-megamem-64': (64, 976), 'm3-megamem-128': (128, 1952)}  # série M (SAP HANA)
def cpumem(mt):
    if mt in FIXED: return FIXED[mt]
    m = re.match(r'^e2-custom-(micro|small|medium)-(\d+)$', mt)  # núcleo compartilhado
    if m: return 2, round(int(m.group(2)) / 1024, 1)
    m = re.match(r'^(?:([a-z0-9]+)-)?custom-(\d+)-(\d+)(-ext)?$', mt)
    if m: return int(m.group(2)), round(int(m.group(3)) / 1024, 1)
    m = re.match(r'^([a-z0-9]+)-(standard|highmem|highcpu)-(\d+)', mt)
    if m and m.group(1) in MEMPER[m.group(2)]:
        n = int(m.group(3)); return n, round(n * MEMPER[m.group(2)][m.group(1)], 1)
    m = re.match(r'^[a-z0-9]+-[a-z]+-(\d+)', mt)
    return (int(m.group(1)), None) if m else (None, None)
def details(r, n, inv):
    mt = r.get('machineType', '').split('/')[-1]; cpu, mem = cpumem(mt)
    dl = []
    for d in r.get('disks', []):
        src = d.get('source', '').split('/')[-1]
        dl.append([src or d.get('deviceName', ''), int(d.get('diskSizeGb') or 0), '', 1 if d.get('boot') else 0])
    ni = r.get('networkInterfaces', [])
    sa = (r.get('serviceAccounts') or [{}])[0]
    sh = r.get('shieldedInstanceConfig') or {}
    lab = r.get('labels') or {}
    si = (inv or {}).get('osInfo') or (inv or {}).get('system_information') or {}
    out = dict(mt=mt, cpu=cpu, mem=mem, plat=r.get('cpuPlatform', ''), dk=dl, ip=','.join(x.get('networkIP', '') for x in ni),
               pub=','.join(ac.get('natIP', '') for x in ni for ac in x.get('accessConfigs', []) if ac.get('natIP')),
               net=','.join(x.get('network', '').split('/')[-1] for x in ni), sub=','.join(x.get('subnetwork', '').split('/')[-1] for x in ni),
               sa=sa.get('email', ''), full=1 if any(sc.endswith('/cloud-platform') for sc in sa.get('scopes', [])) else 0,
               cr=r.get('creationTimestamp', '')[:10], ls=r.get('lastStartTimestamp', '')[:10],
               sb=1 if sh.get('enableSecureBoot') else 0, vtpm=1 if sh.get('enableVtpm') else 0, dp=1 if r.get('deletionProtection') else 0,
               prov=(r.get('scheduling') or {}).get('provisioningModel', 'STANDARD'), fwd=1 if r.get('canIpForward') else 0,
               ops=1 if any(k.startswith('goog-ops-agent') for k in lab) else 0,
               lab=';'.join(f'{k}={v}' for k, v in sorted(lab.items()) if not k.startswith('goog-'))[:160],
               host=si.get('hostname', ''), osv=si.get('version', '') or si.get('osVersion', ''), arch=si.get('architecture', '') or si.get('osArchitecture', ''),
               desc=(r.get('description') or '')[:120])
    return out
disks = {}
for x in L('compute.googleapis.com_Disk'):
    r = res(x); disks[(pid(x['name']), x['name'].split('/')[-1])] = r
VMS, CVES, CVV = [], [], {}
for x in L('compute.googleapis.com_Instance'):
    r = res(x); p = pid(x['name']); n = x['displayName']
    boot = [d for d in r.get('disks', []) if d.get('boot')]
    lic = [l.split('/')[-1] for d in boot for l in d.get('licenses', [])]
    dk = disks.get((p, boot[0]['source'].split('/')[-1]), {}) if boot else {}
    img = dk.get('sourceImage', '').split('/')[-1]
    md = {i['key']: i.get('value', '') for i in r.get('metadata', {}).get('items', [])}
    im = re.search(r'v?(20\d{6})', img); imgDate = f'{im.group(1)[:4]}-{im.group(1)[4:6]}-{im.group(1)[6:]}' if im else ''
    inv = INV.get(n) or {}; si = inv.get('system_information') or inv.get('osInfo') or {}
    key = ' '.join(lic + [img])
    if si.get('longName') and re.search(r'CentOS Linux 8', si.get('longName', '')): key = 'centos-linux-8 ' + key
    if si.get('longName') and re.search(r'Red Hat Enterprise Linux.* 6\.', si.get('longName', '')): key = 'rhel-6 ' + key
    lf = life(key) if not re.search(r'^dataproc', key) else dict(label='Imagem do Dataproc', std='2026-08-25', ext=None, note='Imagem 2.0 (Debian 10) sem suporte desde 25/08/2026.')
    v = dict(p=p, n=n, z=x.get('location', ''), s=x.get('state', ''), lic=','.join(lic), img=img, imgDate=imgDate,
             os=(lf or {}).get('label') or (si.get('longName') or ','.join(lic) or 'não identificado'),
             st=status(lf), std=(lf or {}).get('std', ''), ext=(lf or {}).get('ext') or '', note=(lf or {}).get('note', ''),
             agent=md.get('enable-osconfig', '').lower() == 'true', vmm=n in VR,
             ext_ip=any(ac.get('natIP') for ni in r.get('networkInterfaces', []) for ac in ni.get('accessConfigs', [])))
    if si: v.update(kernel=si.get('kernelRelease', ''), longName=si.get('longName', ''))
    if n in VR:
        vs = VR[n].get('vulnerabilities', []); sev = collections.Counter(z.get('details', {}).get('severity', 'NA') for z in vs)
        v['cv'] = dict(c=sev.get('CRITICAL', 0), h=sev.get('HIGH', 0), m=sev.get('MEDIUM', 0), l=sev.get('LOW', 0), t=len(vs))
        pk = collections.Counter(); fix = {}
        for z in vs:
            for it in z.get('items', []):
                nm = it.get('installedInventoryItemId', '').split('-', 1)[-1].split(':')[0]; pk[nm] += 1
                if it.get('upstreamFix'): fix[nm] = it['upstreamFix'].split(' ')[-1][:40]
        v['pk'] = [[k, c, fix.get(k, '')] for k, c in pk.most_common(25)]
        top = sorted(vs, key=lambda z: (['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].index(z.get('details', {}).get('severity', 'LOW')) if z.get('details', {}).get('severity') in ('CRITICAL', 'HIGH', 'MEDIUM', 'LOW') else 9, -(z.get('details', {}).get('cvssV3', {}).get('baseScore') or z.get('details', {}).get('cvssV2Score') or 0)))
        CVV[n] = []
        for z in top[:60]:
            dt = z.get('details', {})
            CVV[n].append(dict(vm=n, p=p, cve=dt.get('cve', ''), sev=dt.get('severity', ''), score=dt.get('cvssV3', {}).get('baseScore') or dt.get('cvssV2Score') or '',
                             pkg=', '.join(sorted({it.get('installedInventoryItemId', '').split('-', 1)[-1].split(':')[0] for it in z.get('items', [])}))[:80],
                             fix=', '.join(sorted({(it.get('upstreamFix') or '').split(' ')[-1] for it in z.get('items', []) if it.get('upstreamFix')}))[:60],
                             desc=re.sub(r'\s+', ' ', dt.get('description', ''))[:220]))
    d = details(r, n, inv)
    for x2 in d['dk']:
        dr = disks.get((p, x2[0]), {})
        x2[2] = (dr.get('type', '') or '').split('/')[-1].replace('pd-', '')
        if not x2[1] and dr.get('sizeGb'): x2[1] = int(dr['sizeGb'])
    d['dgb'] = sum(x2[1] for x2 in d['dk'])
    if not d['osv'] and si: d['osv'] = si.get('version', '')
    v['d'] = d
    VMS.append(v)
VMS.sort(key=lambda v: (['eol', 'ext', 'soon', 'unk', 'ok'].index(v['st']), v['s'] != 'RUNNING', v['p'], v['n']))

# ---------- Cloud SQL ----------
SQLLIFE = {'MYSQL_5_7': ('2025-02-01', '2028-02-01', 'Em suporte estendido pago desde 05/2025.'), 'MYSQL_8_0': ('2027-01-01', '2029-07-01', 'Entra em suporte estendido pago em 01/01/2027.'),
           'POSTGRES_15': ('2028-02-01', '2031-02-01', ''), 'POSTGRES_16': ('2029-02-01', '2032-02-01', ''), 'POSTGRES_17': ('2030-02-01', '2033-02-01', ''),
           'POSTGRES_14': ('2027-02-01', '2030-02-01', ''), 'POSTGRES_13': ('2026-02-01', '2029-02-01', ''), 'POSTGRES_12': ('2025-02-01', '2028-02-01', '')}
SQL = []
for x in L('sqladmin.googleapis.com_Instance'):
    r = res(x); s = r.get('settings', {}); dv = r.get('databaseVersion', '')
    sl = SQLLIFE.get(dv); es = datetime.date.fromisoformat(sl[0]) if sl else None
    st = 'ok' if not sl else ('ext' if es <= TODAY else ('soon' if (es - TODAY).days <= 183 else 'ok'))
    mv = r.get('maintenanceVersion', ''); av = r.get('availableMaintenanceVersions') or []
    mm = re.search(r'\.R(\d{8})', mv); md = f'{mm.group(1)[:4]}-{mm.group(1)[4:6]}-{mm.group(1)[6:]}' if mm else ''
    mw = s.get('maintenanceWindow', {})
    SQL.append(dict(p=pid(x['name']) or x.get('project', ''), n=x['displayName'], v=dv, st=st, ext=(sl or ['', ''])[0], dep=(sl or ['', ''])[1], note=(sl or ['', '', ''])[2],
                    mv=mv, mdate=md, avail=av[0] if av else '', pend=bool(av), win=(f"dia {mw.get('day')} às {mw.get('hour')}h" if mw.get('day') else 'qualquer horário'), track=mw.get('updateTrack', ''), state=r.get('state', '')))
SQL.sort(key=lambda z: (['ext', 'soon', 'ok'].index(z['st']), z['mdate']))

# ---------- Functions / Dataproc / App Engine ----------
RT = {'nodejs18': ('2025-04-30', '2025-10-30'), 'nodejs20': ('2026-04-30', '2026-10-30'), 'nodejs22': ('2027-04-30', '2027-10-31'), 'nodejs24': ('2028-04-30', '2028-10-31'),
      'python39': ('2025-10-05', '2026-04-05'), 'python310': ('2026-10-04', '2027-04-04'), 'python311': ('2027-10-24', '2028-04-24'), 'python312': ('2028-10-02', '2029-04-02'),
      'python313': ('2029-10-07', '2030-04-07')}
def rstat(rt):
    d = RT.get(rt)
    if not d: return 'unk', '', ''
    dep, dec = map(datetime.date.fromisoformat, d)
    return ('dec' if dec <= TODAY else 'dep' if dep <= TODAY else 'soon' if (dep - TODAY).days <= 183 else 'ok'), d[0], d[1]
FN = []
for x in L('cloudfunctions.googleapis.com_Function') + L('cloudfunctions.googleapis.com_CloudFunction'):
    r = res(x); rt = r.get('buildConfig', {}).get('runtime') or r.get('runtime', '')
    st, dep, dec = rstat(rt)
    FN.append(dict(p=pid(x['name']), n=x['displayName'] or x['name'].split('/')[-1], r=x.get('location', ''), rt=rt, gen=r.get('environment', ''), st=st, dep=dep, dec=dec, state=r.get('state', '')))
FN.sort(key=lambda z: (['dec', 'dep', 'soon', 'unk', 'ok'].index(z['st']), z['rt'], z['p']))
DPR = []
for x in L('dataproc.googleapis.com_Cluster'):
    r = res(x); iv = r.get('config', {}).get('softwareConfig', {}).get('imageVersion', '')
    old = bool(re.match(r'^(1\.|2\.0)', iv))
    DPR.append(dict(p=pid(x['name']) or r.get('projectId', ''), n=x['displayName'], r=x.get('location', ''), v=iv, st='eol' if old else 'ok', state=(r.get('status') or {}).get('state', '')))
GAE = []
for x in L('appengine.googleapis.com_Version'):
    r = res(x); rt = r.get('runtime', ''); st, dep, dec = rstat(rt)
    k = (pid(x['name']) or (re.search(r'apps/([^/]+)/', x['name']) or [0, ''])[1], x['name'].split('/')[-1])
    if any(g['n'] == k[1] for g in GAE): continue
    GAE.append(dict(p=k[0], n=k[1], svc=x['name'].split('/services/')[-1].split('/')[0], rt=rt, st=st, dep=dep, dec=dec, state=r.get('servingStatus', '')))

doc = dict(generatedAt=datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=-3))).replace(microsecond=0).isoformat() if not A.date else A.date + 'T00:00:00-03:00',
           collectedAt=TODAY.isoformat(), vms=VMS, cves=CVES, sql=SQL, fn=FN, dpr=DPR, gae=GAE,
           vmmProjects=sorted({v['p'] for v in VMS if v['vmm']}), lifeSources='Debian, Canonical, SUSE, Microsoft, CentOS e Google Cloud (ciclos de vida publicados); revisar a cada trimestre.')
os.makedirs(os.path.join(A.out, 'inventory'), exist_ok=True)
CAPCV = 60
for CAPCV in (60, 40, 25, 15, 10, 6, 4, 3, 2, 1, 0):
    doc['cves'] = [c for k in CVV for c in CVV[k][:CAPCV]]
    for c in doc['cves']: c['desc'] = c['desc'][:220 if CAPCV >= 25 else 110]
    s = json.dumps(doc, ensure_ascii=False, separators=(',', ':'))
    if len(s.encode()) < 245 * 1024: break
doc['cvesPorVm'] = CAPCV  # a lista mostra só os CVEs mais graves por VM; os totais por VM (cv) são completos
s = json.dumps(doc, ensure_ascii=False, separators=(',', ':'))
assert len(s.encode()) < 250 * 1024, len(s.encode())
open(os.path.join(A.out, 'inventory', 'patch.json'), 'w').write(s)
C = collections.Counter(v['st'] for v in VMS if v['s'] == 'RUNNING')
print(json.dumps(dict(bytes=len(s.encode()), vms=len(VMS), running=sum(1 for v in VMS if v['s'] == 'RUNNING'), runningByStatus=C, vmm=sum(1 for v in VMS if v['vmm']),
                      cves=sum((v.get('cv') or {}).get('t', 0) for v in VMS), sqlExt=sum(1 for z in SQL if z['st'] == 'ext'), sqlPend=sum(1 for z in SQL if z['pend']),
                      fnBad=sum(1 for f in FN if f['st'] in ('dec', 'dep')), dprOld=sum(1 for d in DPR if d['st'] == 'eol')), ensure_ascii=False))
