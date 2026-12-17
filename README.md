# Claude na rotina de TI

**Download rápido:** [pasta no Google Drive](https://drive.google.com/drive/folders/10X4b0k5RnRYZbxgwECZDN3j5DWR3fz2V) com a cartilha, a skill e o kit do harness.

Material do treinamento prático "Claude na rotina de TI" e o harness de assessment de nuvem usado no bônus do dia.

## Conteúdo

- [`cartilha/`](cartilha/index.html): cartilha do participante, uma página HTML autônoma com os prompts prontos para copiar (nivelamento, CTFR, Projects, painel de resumo do dia, Skill e governança). Todos os exemplos usam dados fictícios. Abra `cartilha/index.html` no navegador.
- [`harness/`](harness/README.md): harness de assessment de nuvem (Google Cloud hoje; Azure e AWS planejados). Gera um painel HTML com inventário, topologia de rede, IAM, patches, APIs e custos a partir de coletas somente leitura. Nesta versão não há nenhum dado de cliente: `clients/exemplo.json` e `cfg.exemplo.json` são fictícios.
- [`skill/assessment-nuvem-harness/`](skill/assessment-nuvem-harness/SKILL.md): skill do Claude que conduz o harness (fluxo em 12 passos, autorização por organização, regras somente leitura). Sem dados de cliente.

## Aviso

O harness só lê (Cloud Asset Inventory, Cloud Shell em modo leitura, exportação de faturamento). Use apenas em organizações que você tem autorização para avaliar, nunca coloque senhas, chaves ou tokens em arquivos do repositório e não publique painéis gerados com dados reais de clientes.
