#!/bin/bash
# Coleta SOMENTE LEITURA dos custos: consultas SELECT na exportação de faturamento do Cloud Billing para o BigQuery.
# Uso (Cloud Shell): bash collect_custos.sh <prefixo> [projeto.dataset]
#   Sem o 2º argumento, procura a tabela gcp_billing_export_* nos projetos visíveis (bq ls, somente leitura).
# Gera ~/<prefixo>-custos.tgz com months.json, sku.json e source.txt. As consultas leem poucos MB e são cobradas como consultas comuns do BigQuery.
set -u
PFX=${1:?uso: bash collect_custos.sh <prefixo> [projeto.dataset]}
DS=${2:-}
W=$HOME/$PFX-custos; rm -rf "$W"; mkdir -p "$W"; cd "$W" || exit 1
TBL=""
if [ -n "$DS" ]; then
  TBL=$(bq ls --format=json --max_results=200 "$DS" < /dev/null 2>/dev/null | python3 -c "import sys,json
try:
  t=[x['tableReference']['tableId'] for x in json.load(sys.stdin)]
except Exception: t=[]
t=[x for x in t if x.startswith('gcp_billing_export_')]
t.sort(key=lambda x:('resource' in x,x))
print(t[0] if t else '')")
  [ -n "$TBL" ] && TBL="${DS/:/.}.$TBL"
else
  for P in $(gcloud projects list --format='value(projectId)' < /dev/null 2>/dev/null); do
    for D in $(bq ls --project_id="$P" --format=json --max_results=100 < /dev/null 2>/dev/null | python3 -c "import sys,json
try:
  [print(x['datasetReference']['datasetId']) for x in json.load(sys.stdin)]
except Exception: pass"); do
      T=$(bq ls --format=json --max_results=200 "$P:$D" < /dev/null 2>/dev/null | python3 -c "import sys,json
try:
  t=[x['tableReference']['tableId'] for x in json.load(sys.stdin)]
except Exception: t=[]
t=[x for x in t if x.startswith('gcp_billing_export_')]
t.sort(key=lambda x:('resource' in x,x))
print(t[0] if t else '')")
      if [ -n "$T" ]; then TBL="$P.$D.$T"; break 2; fi
    done
  done
fi
if [ -z "$TBL" ]; then
  echo "SEM_EXPORTACAO" | tee semexport.txt
  echo "Nenhuma tabela gcp_billing_export_* visível. Habilite a exportação de faturamento para o BigQuery (Billing > Exportação de faturamento) e dê à conta Leitor de dados do BigQuery (bigquery.dataViewer) e Usuário de jobs (bigquery.jobUser)." | tee -a semexport.txt
  tar czf ~/$PFX-custos.tgz -C "$W" . ; echo FIM; exit 0
fi
echo "$TBL" > source.txt
Q1="SELECT FORMAT_DATE('%Y-%m', DATE(usage_start_time)) AS m, IFNULL(project.id,'(sem projeto)') AS p, ANY_VALUE(currency) AS cur, ROUND(SUM(cost)+SUM(IFNULL((SELECT SUM(c.amount) FROM UNNEST(credits) c),0)),2) AS v FROM \`$TBL\` WHERE DATE(usage_start_time) >= DATE_SUB(DATE_TRUNC(CURRENT_DATE(), MONTH), INTERVAL 7 MONTH) GROUP BY m, p HAVING v != 0 ORDER BY m, v DESC"
Q2="SELECT FORMAT_DATE('%Y-%m', DATE(usage_start_time)) AS m, IFNULL(project.id,'(sem projeto)') AS p, service.description AS s, sku.description AS k, ROUND(SUM(usage.amount),2) AS u, ANY_VALUE(usage.unit) AS un, ROUND(SUM(cost)+SUM(IFNULL((SELECT SUM(c.amount) FROM UNNEST(credits) c),0)),2) AS v FROM \`$TBL\` WHERE DATE(usage_start_time) >= DATE_SUB(DATE_TRUNC(CURRENT_DATE(), MONTH), INTERVAL 2 MONTH) GROUP BY m, p, s, k HAVING v > 1 ORDER BY m DESC, v DESC LIMIT 400"
bq query --use_legacy_sql=false --format=json --max_rows=5000 "$Q1" < /dev/null > months.json 2> err1.txt || { echo "consulta 1 falhou:"; head -3 err1.txt; }
bq query --use_legacy_sql=false --format=json --max_rows=1000 "$Q2" < /dev/null > sku.json 2> err2.txt || { echo "consulta 2 falhou:"; head -3 err2.txt; }
echo "tabela: $TBL  linhas meses: $(python3 -c "import json;print(len(json.load(open('months.json'))))" 2>/dev/null)  itens: $(python3 -c "import json;print(len(json.load(open('sku.json'))))" 2>/dev/null)"
tar czf ~/$PFX-custos.tgz -C "$W" . ; sha256sum ~/$PFX-custos.tgz | cut -c1-16; echo FIM
