# Fluxograma de Currículos

Fluxograma interativo dos currículos de graduação da UFSC. Marque as
disciplinas que já cursou e veja o que está liberado, o que falta e por
quê. O padrão é **Engenharia de Controle e Automação** (currículo 20241).

**Acesse:** <https://nettoflix.github.io/DiagramasECA/web/>

![Modo Situação: concluídas em verde, disponíveis em azul, bloqueadas em cinza](docs/situacao.png)

> **Não oficial.** Os dados foram transcritos dos currículos do CAGR:
> confira sempre lá antes da matrícula.

## O que dá para fazer

- **Marcar o que já cursou** e ver o que está disponível (azul), concluído
  (verde) ou bloqueado (cinza), com os pré-requisitos e as horas que
  faltam. Ctrl+clique (ou toque longo) marca com quebra de pré-requisito.
- **Acompanhar a carga horária:** obrigatórias, optativas (com a lista das
  disciplinas cursadas) e o total do curso.
- **Ênfases** (ECA): créditos e obrigatórias que faltam em cada uma.
- **Importar do histórico:** lê o PDF do CAGR (e a declaração do CAPG) no
  próprio navegador e propõe o que marcar, para você conferir antes.
- **Grade horária**: montar a grade do semestre com as turmas do CAGR e da pós.
- **Trocar de currículo**, carregar um arquivo próprio ou editar um
  currículo num formulário, sem mexer no texto.

O progresso fica salvo só no seu navegador. Para levar a outro aparelho,
use *Exportar progresso* e *Importar progresso…*.

## Seu curso não está na lista?

1. Na lista *Currículo*, escolha **+ Meu curso não está na lista…**.
2. Cadastre as fases e as disciplinas no editor, com o PDF do currículo do
   CAGR ao lado. Os erros aparecem na hora.
3. Clique em **Enviar para a lista…** e mande o arquivo por uma issue no
   GitHub ou por e-mail (otacilionetto.ufsc@gmail.com).

## Para quem mantém

**Novo currículo na lista:** salve o `.txt` em `files/curriculos/` e
acrescente uma linha em `files/curriculos/lista.txt`
(`arquivo.txt | Nome exibido`). O GitHub Actions confere o arquivo a cada
push (`node .github/verificar_curriculos.js` confere localmente).

### Atualizar o currículo

O currículo padrão vem de `files/disciplinas.txt` e fica embutido em
`web/index.html`. Depois de editá-lo:

```bash
node web/gerar_linhas.js     # recalcula as linhas, se mudaram posições ou pré-requisitos
python3 web/gerar_dados.py   # embute os dados em web/index.html
```

Faça commit (inclusive de `files/linhas.json`) e push: o GitHub Pages
publica sozinho. Mantenha `files/curriculos/engenharia_de_controle_e_automacao_20241.txt`
com as mesmas disciplinas.

**Rol de optativas e ênfases:** o rol e as equivalências ficam no fim de
cada currículo e são editados no *Editar currículo*; as ênfases ficam em
`files/enfases/` e são editadas no editor de ênfases (gaveta *Ênfases* →
*Editar*), que também põe no rol as optativas que faltarem. Os dois geram
os arquivos e uma issue pronta para enviar. Os scripts que extraem esses
dados do PDF do CAGR e da planilha do curso estão em
[`ferramentas/`](ferramentas/README.md).

## Organização

| Pasta | Conteúdo |
|---|---|
| `web/` | A página (fluxograma, editores de currículo e de ênfases, grade de horários). Detalhes em [`web/README.md`](web/README.md). |
| `files/` | Currículos, ênfases, turmas e as linhas do currículo padrão. |
| `ferramentas/` | Scripts de quem mantém os dados (PDF do CAGR, planilha das ênfases, turmas). |
| `.github/` | Testes, verificação dos currículos e atualização automática das turmas. |
| `docs/` | Imagens e planos de trabalho. |

## Créditos

Feito por **Nettoflix**, **Alison Tristão**
([@AlisonTristao](https://github.com/AlisonTristao)) e **Claude Opus 5.5**.
Achou um erro ou tem uma ideia? Abra uma *issue*.
