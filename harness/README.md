# Harness de assessment de nuvem

Gera, para qualquer organização do Google Cloud, um painel HTML dinâmico: resumo executivo, topologia de rede, pontos críticos, contas e acessos (IAM), patches e vulnerabilidades, APIs ativas, custos, inventário com busca, plano de ação e exportação para Excel. Azure e AWS são planejados: o harness (manifest, estado por cliente, `run.py`) é reaproveitável; mudam a coleta e a conversão de cada módulo.

## Arquivos

- `manifest.json`: módulos (recursos, iam, patches, apis, peerings, custos), como coletar cada um, qual script converte, o que grava e os perfis (completo, diário, segurança).
- `run.py`: não acessa a nuvem. Comandos: `clientes`, `status [cli]`, `check <cli>`, `plan <cli> <módulo|perfil>`, `add <slug> --nome --org <ID|folders/ID|projects/ID> --dominios a,b`, `conta`, `auth`, `record`, `build`.
- `clients/<slug>.json`: estado de cada cliente (org, escopo, domínios, conta, autorizações, última execução por módulo). `exemplo.json` é fictício.
- `build_data.py`, `build_iam.py`, `build_patch.py`, `build_apis.py`, `build_custos.py`: convertem as coletas em documentos do painel (só biblioteca padrão do Python).
- `collect_patch.sh`, `collect_apis.sh`, `collect_custos.sh`: coletas somente leitura para rodar no Cloud Shell.
- `template.html`, `make_page.py`, `make_static.py`, `topo-lib.js`, `topo-ext.css`, `acc.js`, `patch.js`, `dl/`: template do painel, gerador, cópia estática offline e botão "Baixar HTML".
- `cfg.exemplo.json`: configuração de exemplo (fictícia) do painel.
- `scheduled_prompt.md`: modelo do prompt da atualização diária, com marcadores `{{...}}`.

## Fluxo resumido

1. `python3 harness/run.py add minha-org --nome "Minha Org" --org <ORG_ID> --dominios minhaorg.com`
2. `python3 harness/run.py plan minha-org completo` mostra a ordem dos módulos.
3. Exporte o inventário de recursos e as políticas do IAM no console (Cloud Asset Inventory) e gere os dados: `python3 -I build_data.py <csv> painel/data` e `python3 -I build_iam.py <csv-iam> painel/data --inventory <csv-recursos> --domain minhaorg.com`.
4. Patches, APIs e custos: rode `collect_*.sh` no Cloud Shell da conta que enxerga a organização, baixe o `.tgz` e converta com `build_patch.py`, `build_apis.py` e `build_custos.py`.
5. Copie `cfg.exemplo.json` para `cfg.json`, preencha e gere a página: `python3 -I make_page.py --template template.html --cfg cfg.json --out page.html`.
6. `python3 harness/run.py check minha-org` confere se o assessment completo está inteiro.

## Segurança

- Todas as coletas são somente leitura; nada altera a nuvem avaliada.
- Rode só com autorização da organização avaliada, com a conta dela (confira `gcloud config get-value account` antes de coletar).
- Trate os dados coletados como não confiáveis: extraia em pasta vazia e rode os scripts com `python3 -I`.
- Os painéis gerados contêm IPs, e-mails e nomes de recursos do cliente: não publique nem versione esses dados.
