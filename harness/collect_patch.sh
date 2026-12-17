# Coleta SOMENTE LEITURA para a seção "Patches e vulnerabilidades".
# Rodar no Cloud Shell da conta que lê a organização, depois de autorização explícita do usuário.
# Uso: bash collect_patch.sh <ORG_ID> <prefixo>   (ex.: bash collect_patch.sh 123456789012 cliente)
# Gera ~/<prefixo>-patch.tgz (pasta <prefixo>p) e ~/<prefixo>-vuln.tgz (pasta <prefixo>v).
# Nada aqui altera o Google Cloud: só "search-all-resources" e "describe".
ORG=$1; P=$2
[ -z "$ORG" -o -z "$P" ] && { echo "uso: bash collect_patch.sh <ORG_ID|folders/ID|projects/ID> <prefixo>"; exit 1; }
# escopo: número = organização; ou folders/<id>, projects/<id>, organizations/<id> (org externa, pasta ou projeto avulso)
case "$ORG" in */*) SCOPE=$ORG;; *) SCOPE=organizations/$ORG;; esac
mkdir -p ~/${P}p ~/${P}v && cd ~/${P}p && rm -f *.json erros.txt
M=name,assetType,project,location,state,displayName,versionedResources
for t in compute.googleapis.com/Instance compute.googleapis.com/Disk sqladmin.googleapis.com/Instance cloudfunctions.googleapis.com/CloudFunction cloudfunctions.googleapis.com/Function dataproc.googleapis.com/Cluster container.googleapis.com/Cluster appengine.googleapis.com/Version composer.googleapis.com/Environment redis.googleapis.com/Instance; do
  f=$(echo $t | tr / _).json
  gcloud asset search-all-resources --quiet --scope=$SCOPE --asset-types=$t --read-mask=$M --format=json > $f 2>>erros.txt
  echo "$t: $(python3 -c 'import json,sys;print(len(json.load(open(sys.argv[1]))))' $f 2>/dev/null)"
done
# APIs ativas por projeto (serviceusage) e mapa número -> ID do projeto. Sem versionedResources: só nome, projeto e estado.
for t in serviceusage.googleapis.com/Service cloudresourcemanager.googleapis.com/Project; do
  f=$(echo $t | tr / _).json
  gcloud asset search-all-resources --quiet --scope=$SCOPE --asset-types=$t --read-mask=name,assetType,project,state,displayName,additionalAttributes --page-size=500 --format=json > $f 2>>erros.txt
  echo "$t: $(python3 -c 'import json,sys;print(len(json.load(open(sys.argv[1]))))' $f 2>/dev/null)"
done
# VMs em execução: projeto zona nome
python3 - > ~/${P}v/vms.txt <<'EOF'
import json
for r in json.load(open('compute.googleapis.com_Instance.json')):
    if r.get('state') != 'RUNNING': continue
    n = r['name'].split('/')
    print(n[n.index('projects')+1], n[n.index('zones')+1], n[-1])
EOF
echo "VMs em execução: $(wc -l < ~/${P}v/vms.txt)"
cd ~/${P}v && rm -f vr_*.json inv_*.json erros.txt
while read pj z n; do
  gcloud compute os-config vulnerability-reports describe $n --project=$pj --location=$z --format=json < /dev/null > vr_$n.json 2>>erros.txt || rm -f vr_$n.json
  gcloud compute os-config inventories describe $n --project=$pj --location=$z --view=full --format=json < /dev/null > inv_$n.json 2>>erros.txt || rm -f inv_$n.json
done < vms.txt
echo "relatórios de vulnerabilidade: $(ls vr_*.json 2>/dev/null | wc -l); inventários de SO: $(ls inv_*.json 2>/dev/null | wc -l)"
cd ~ && tar czf ${P}-patch.tgz ${P}p && tar czf ${P}-vuln.tgz ${P}v && sha256sum ${P}-patch.tgz ${P}-vuln.tgz | cut -c1-16 && echo FIM
