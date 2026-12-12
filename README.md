# Fluxograma de Currículos

Fluxograma interativo dos currículos de graduação da UFSC: marque o que já
cursou e veja o que está liberado, o que falta e por quê. O padrão é
**Engenharia de Controle e Automação** (currículo 20241).

**Acesse:** <https://nettoflix.github.io/DiagramasECA/web/>

![Fluxograma no modo Situação: concluídas em verde, disponíveis em azul, bloqueadas em cinza](docs/prints/situacao.png)

> **Não oficial.** Os dados foram transcritos dos currículos do CAGR.
> Confira sempre lá antes da matrícula.

## Recursos

- **Situação:** concluídas (verde), disponíveis (azul) e bloqueadas
  (cinza), com os pré-requisitos e as horas que faltam.
  Ctrl+clique (ou toque longo) marca com quebra de pré-requisito.
- **Carga horária:** obrigatórias, optativas e total do curso.
- **Ênfases** (ECA): créditos e obrigatórias que faltam em cada uma.
- **Importar do histórico:** lê o PDF do CAGR (e a declaração do CAPG) no
  próprio navegador e propõe o que marcar. Você confere antes de aplicar.
- **Grade horária:** monta o semestre com as turmas do CAGR e da pós.
- **Outros currículos:** troque na lista, carregue um arquivo ou edite um
  currículo num formulário.
- **Celular:** a página se adapta à tela, com a lista por fase.

O progresso fica salvo só no seu navegador. Para levar a outro aparelho, use
*Exportar progresso* e *Importar progresso…*.

## Telas

| Colorir por grupo | Importar do histórico |
|---|---|
| ![Fluxograma colorido pelo grupo das disciplinas](docs/prints/grupo.png) | ![Janela de revisão da importação do histórico](docs/prints/importar.png) |

| Grade horária | Celular |
|---|---|
| ![Grade horária com as turmas do semestre](docs/prints/grade.png) | <img src="docs/prints/celular.png" alt="Fluxograma no celular" width="260"> |

## Seu curso não está na lista?

1. Na lista *Currículo*, escolha **+ Meu curso não está na lista…**.
2. Cadastre as fases e as disciplinas no editor, com o PDF do currículo do
   CAGR ao lado. Os erros aparecem na hora.
3. Clique em **Enviar para a lista…** e mande o arquivo por uma issue no
   GitHub ou por e-mail (otacilionetto.ufsc@gmail.com).

## Para quem mantém

| Tarefa | Como |
|---|---|
| Novo currículo na lista | Salve o `.txt` em `files/curriculos/` e acrescente `arquivo.txt \| Nome exibido` em `files/curriculos/lista.txt`. |
| Atualizar o currículo padrão | Edite `files/disciplinas.txt` e rode os comandos abaixo. Mantenha `files/curriculos/engenharia_de_controle_e_automacao_20241.txt` igual. |
| Rol de optativas e equivalências | *Editar currículo*, no próprio site. |
| Ênfases | Gaveta *Ênfases* → *Editar* (arquivos em `files/enfases/`). |
| Extrair dados do CAGR e da planilha | Scripts em [`ferramentas/`](ferramentas/README.md). |

```bash
node web/gerar_linhas.js     # recalcula as linhas (posições ou pré-requisitos mudaram)
python3 web/gerar_dados.py   # embute os dados em web/index.html
node .github/verificar_curriculos.js   # confere os currículos da lista
```

Faça commit (inclusive de `files/linhas.json`) e push: o GitHub Pages
publica sozinho, e o GitHub Actions confere os currículos a cada push.

## Organização

| Pasta | Conteúdo |
|---|---|
| `web/` | A página: fluxograma, editores e grade horária. Detalhes em [`web/README.md`](web/README.md). |
| `files/` | Currículos, ênfases, turmas e as linhas do currículo padrão. |
| `ferramentas/` | Scripts de quem mantém os dados. |
| `.github/` | Testes, verificação dos currículos e atualização das turmas. |
| `docs/` | Prints e planos de trabalho. |

## Créditos

Feito por **Nettoflix**, **Alison Tristão**
([@AlisonTristao](https://github.com/AlisonTristao)) e **Claude Opus 5.5**.
Achou um erro ou tem uma ideia? Abra uma *issue*.
