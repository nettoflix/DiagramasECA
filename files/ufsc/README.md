# Currículos da UFSC gerados do CAGR

Tudo nesta pasta sai de `ferramentas/baixar_curriculos.py` e de
`ferramentas/conferir_gerados.js`. Não edite à mão: rode os scripts de novo.
Um currículo revisado à mão vai para `files/curriculos/` (o que o site lista),
com `situacao: revisado` no cabeçalho.

| Arquivo ou pasta | O que é |
|---|---|
| `cursos.txt` | Códigos de curso que existem no CAGR (passo `descobrir`) |
| `antigos.txt` | Currículos antigos (curso e currículo) que o passo `baixar` busca além do vigente (passo `antigos`) |
| `fontes/<curso>_<currículo>.txt` | Texto do PDF do CAGR (`pdftotext -table`), a matéria-prima do passo `gerar` |
| `pdf/` | Os PDFs baixados. Fica fora do git (`.gitignore`) |
| `curriculos/<curso>_<nome>_<currículo>[_<habilitação>].txt` | Um currículo por habilitação, no formato do site (`web/README.md`) |
| `catalogo.txt` | Um currículo por linha: curso, nome, currículo, habilitação, arquivo, fases, disciplinas, h/a e avisos |
| `relatorio.md` | Nota de 0 a 100 de cada currículo: os de nota baixa são os primeiros a revisar |
| `revisao.md` | Lista do que arrumar em cada currículo, com caixas de marcar, dos problemas mais graves para os mais leves |

## Como atualizar

```
python ferramentas/baixar_curriculos.py baixar     # baixa de novo os cursos de cursos.txt
python ferramentas/baixar_curriculos.py gerar      # refaz curriculos/ e catalogo.txt (sem internet)
node ferramentas/conferir_gerados.js               # refaz relatorio.md e revisao.md
```

Para procurar currículos antigos que alunos ainda seguem:
`python ferramentas/baixar_curriculos.py antigos` (para cada curso com
currículo vigente de 2017 em diante, volta semestre a semestre no CAGR até
achar o anterior; grava `antigos.txt`). Depois rode `baixar` e `gerar`.

Para procurar cursos novos: `python ferramentas/baixar_curriculos.py descobrir`
(varre os códigos de 1 a 1999, uma requisição por vez; leva uns 20 min).

## O que o arquivo gerado tem, e o que ainda não tem

- **Tem:** fases, disciplinas obrigatórias com h/a, pré-requisitos, Pré CH,
  rol de optativas, equivalências simples e uma caixa "Optativas" com as h/a
  do cabeçalho do PDF.
- **Pré-requisito com "ou":** o site só entende "e". Em `pre:` ficam só os
  códigos exigidos em todas as alternativas; a expressão completa fica no
  comentário `# pre (CAGR): ...` logo acima da disciplina. Alternativas
  que citam código antigo (fora do currículo) são descartadas antes.
- **Sem `linha:`:** as caixas de cada fase ficam uma embaixo da outra, na
  ordem do PDF. A posição automática é a parte B do plano
  (`docs/plano_cursos.md`).
- **Várias habilitações:** um arquivo por habilitação final (núcleo comum +
  o bloco dela). A regra erra em cursos como Psicologia: confira no
  relatório.
- **Avisos** de cada currículo ficam no topo do arquivo, em `# Avisos`.
