# Coleta SOMENTE LEITURA das APIs ativas por projeto (módulo "apis"). Cloud Shell, após autorização da org.
# Uso: bash collect_apis.sh <ORG_ID|folders/ID|projects/ID> <prefixo>   -> ~/<prefixo>-apis.tgz (pasta <prefixo>p)
# Funciona em qualquer org (interna ou de cliente), com a conta em que você estiver logado no Cloud Shell.
# 1) tenta o Cloud Asset Inventory no escopo (org/pasta/projeto); 2) se faltar permissão no nível da org, cai para
#    o modo por projeto: lista os projetos que a conta enxerga e roda `gcloud services list --enabled` em cada um.
ORG=$1; P=$2
[ -z "$ORG" -o -z "$P" ] && { echo "uso: bash collect_apis.sh <ORG_ID|folders/ID|projects/ID> <prefixo>"; exit 1; }
case "$ORG" in */*) SCOPE=$ORG;; *) SCOPE=organizations/$ORG;; esac
mkdir -p ~/${P}p && cd ~/${P}p && rm -f *.json erros.txt modo.txt
echo "conta: $(gcloud auth list --filter=status:ACTIVE --format='value(account)' 2>&1 | head -1)"
n() { python3 -c 'import json,sys;print(len(json.load(open(sys.argv[1]))))' "$1" 2>/dev/null || echo 0; }
for t in serviceusage.googleapis.com/Service cloudresourcemanager.googleapis.com/Project; do
  f=$(echo $t | tr / _).json
  gcloud asset search-all-resources --quiet --scope=$SCOPE --asset-types=$t --read-mask=name,assetType,project,state,displayName,additionalAttributes --page-size=500 --format=json > $f 2>>erros.txt
  echo "$t: $(n $f)"
done
if [ "$(n serviceusage.googleapis.com_Service.json)" = "0" ]; then
  echo "Sem leitura no escopo $SCOPE (ver erros.txt). Modo por projeto: usando os projetos que esta conta enxerga."
  echo "projeto" > modo.txt
  case "$SCOPE" in
    projects/*) echo "[{\"projectId\":\"${SCOPE#projects/}\",\"projectNumber\":\"\"}]" > projs.json;;
    *) gcloud projects list --quiet --format=json > projs.json 2>>erros.txt;;
  esac
  python3 - <<'PY'
import json
L=json.load(open('projs.json'))
open('ids.txt','w').write('\n'.join(p['projectId'] for p in L if p.get('lifecycleState','ACTIVE')=='ACTIVE')+'\n')
json.dump([{'name':'//cloudresourcemanager.googleapis.com/projects/'+p['projectId'],'assetType':'cloudresourcemanager.googleapis.com/Project','project':'projects/'+str(p.get('projectNumber','')),'state':'ACTIVE','additionalAttributes':{'projectId':p['projectId']}} for p in L],open('cloudresourcemanager.googleapis.com_Project.json','w'))
PY
  echo "projetos visíveis: $(wc -l < ids.txt)"
  mkdir -p raw; rm -f raw/*
  xargs -P 8 -I{} sh -c 'gcloud services list --enabled --quiet --project={} --format=json < /dev/null > raw/{}.json 2>/dev/null || rm -f raw/{}.json' < ids.txt
  python3 - <<'PY'
import json,os,glob
num={p['projectId']:str(p.get('projectNumber','')) for p in json.load(open('projs.json'))}
rows=[]
for f in glob.glob('raw/*.json'):
    pid=os.path.basename(f)[:-5]
    try: L=json.load(open(f))
    except Exception: continue
    for s in L:
        api=(s.get('config') or {}).get('name') or s.get('name','').split('/')[-1]
        rows.append({'name':'//serviceusage.googleapis.com/projects/%s/services/%s'%(num.get(pid) or pid,api),'assetType':'serviceusage.googleapis.com/Service','project':'projects/'+(num.get(pid) or pid),'state':'ENABLED','displayName':(s.get('config') or {}).get('title','')})
json.dump(rows,open('serviceusage.googleapis.com_Service.json','w'))
print('ativações lidas:',len(rows),'em',len(glob.glob('raw/*.json')),'projetos')
PY
  rm -rf raw
fi
head -c 300 erros.txt
cd ~ && tar czf ${P}-apis.tgz ${P}p && sha256sum ${P}-apis.tgz | cut -c1-16 && echo FIM
