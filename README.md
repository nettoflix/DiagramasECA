# Fluxograma de Currículos

Fluxograma interativo dos currículos dos cursos de graduação da UFSC. A
lista *Currículo*, no topo da página, traz os cursos disponíveis; o padrão
é **Engenharia de Controle e Automação** (currículo 20241). Você marca as
disciplinas que já cursou, e ele mostra o que está liberado para cursar, o
que ainda está bloqueado e por quê, incluindo as exigências de carga
horária.

**Seu curso não está na lista?** Monte o currículo no editor e mande para
a lista: veja [Mandar o currículo do seu curso](#mandar-o-currículo-do-seu-curso).

**Use no navegador (PC ou celular):**
<https://nettoflix.github.io/DiagramasECA/web/>

![Modo Situação: concluídas em verde, disponíveis em azul, bloqueadas em cinza](docs/situacao.png)

> **Aviso:** projeto pessoal e **não oficial**. Os pré-requisitos e as
> cargas horárias foram transcritos dos currículos publicados no CAGR, mas
> confira sempre lá antes da matrícula.

## O que dá para fazer

- **Marcar o que você já cursou.** Um toque ou clique numa disciplina marca
  ou desmarca. Desmarcar uma disciplina também desmarca, em cascata, as que
  dependiam dela.
- **Ver o que está liberado.** No modo *Situação*:
  - **verde ✓**: concluída;
  - **azul**: disponível para cursar agora;
  - **cinza**: bloqueada.
- **Saber o que falta.** Tocar numa disciplina bloqueada mostra quais
  pré-requisitos faltam e quantas horas-aula ainda são necessárias.
- **Quebrar um pré-requisito.** Para marcar como concluída uma disciplina
  bloqueada (por exemplo, cursada com quebra de pré-requisito), use
  **Ctrl+clique** (⌘+clique no Mac), o **botão direito → Quebrar
  pré-requisito**, um toque longo no celular ou Ctrl+Enter no teclado. Ela
  fica verde com borda tracejada laranja e ⚠, e a linha do pré-requisito que
  falta fica tracejada. Desmarcar um pré-requisito não a desmarca; para
  desfazer, clique nela de novo.
- **Importar do histórico** (opcional). *Importar do PDF…* lê o PDF do
  histórico do CAGR e a declaração de disciplina isolada do CAPG no
  próprio navegador (o arquivo não é enviado a lugar nenhum) e propõe o
  que marcar. A leitura pode errar: você confere numa janela antes de
  aplicar, e nada é desmarcado.
- **Listar as optativas cursadas.** Clicar numa caixa de optativa abre o
  painel de horas com a lista das disciplinas (busca no rol do currículo
  e nas ênfases, ou cadastro à mão). A lista soma nas caixas, junto com
  as horas informadas sem detalhar; disciplina da pós soma também.
- **Acompanhar as ênfases** (ECA). O botão *Ênfases* abre uma gaveta à
  direita do fluxograma, com um cartão por ênfase e as disciplinas dela;
  marque à mão as que já cursou e veja os créditos (de 18) e as
  obrigatórias que faltam.
- **Acompanhar a carga horária.** O cabeçalho soma as horas-aula
  obrigatórias concluídas. Três disciplinas exigem um mínimo de horas
  obrigatórias concluídas (o "Pré CH" do currículo):

  | Disciplina | Exige |
  |---|---|
  | Ética e Aspectos de Segurança (DAS5402) | 2.300 h/a |
  | Gestão Econômica e de Investimentos (EPS7076) | 900 h/a |
  | Projeto de Fim de Curso (DAS5512) | 3.000 h/a |

- **Optativas aos poucos.** Clicar num bloco de optativas (Profissionalizantes,
  Livres...) abre um painel para informar quanto já foi cursado, em créditos
  (1 crédito = 18 h/a) ou em horas-aula. A caixa mostra uma barrinha com o
  andamento e só fica verde quando o bloco está completo. O cabeçalho tem
  uma barra para as optativas e o **total do curso** (obrigatórias +
  optativas, em h/a e em %).

- **Ver as áreas do curso.** No modo *Grupo*, as disciplinas são coloridas
  por área: Informática, Controle, Automação, Mecânica, Elétrica e Física e
  Cálculo. Disciplinas de duas áreas aparecem com a caixa dividida na
  diagonal. Clicar num grupo na legenda destaca só as disciplinas dele. Os
  grupos (nomes e cores) são os declarados na seção `[Grupos]` do arquivo de
  disciplinas; um currículo sem essa seção mostra só o modo *Situação*.
- **Seguir as dependências.** No PC, passar o mouse sobre uma disciplina
  destaca de onde ela vem e o que ela libera.
- **Navegar com zoom.**
  - `Ver tudo`, `−` e `+`;
  - os botões `1ª`…`10ª` focam numa fase, e Shift+clique noutra fase foca
    o intervalo entre elas;
  - pinça ou roda do mouse para zoom, e arrastar para mover.

O progresso fica salvo **só no seu navegador**: sem login e sem servidor.
Para guardar uma cópia ou levar para outro navegador/aparelho, use
**Exportar progresso** (baixa um `.json` com as disciplinas concluídas, as
horas de optativas, as quebras de pré-requisito e um resumo das horas) e,
no outro lugar, **Importar progresso…**.

- **Escolher o currículo.** A lista *Currículo* traz os currículos de
  `files/curriculos/lista.txt` (para acrescentar um, coloque o `.txt` na
  pasta e uma linha na lista). O progresso é separado por currículo.
- **Usar um arquivo próprio.** *Carregar currículo…* abre um arquivo no
  formato de `files/disciplinas.txt` e monta o fluxograma, com as linhas, no
  próprio navegador. Ele fica na lista como "Arquivo carregado".
- **Editar o currículo sem mexer no texto.** *Editar currículo* abre um
  editor em formulário (fases, disciplinas, horas, pré-requisitos escolhidos
  numa lista, grupos), que aponta os erros na hora e baixa o `.txt` pronto.

![Modo Grupo: disciplinas coloridas por área](docs/grupo.png)

## Mandar o currículo do seu curso

Não precisa programar nem instalar nada:

1. No fluxograma, abra a lista *Currículo* e escolha **+ Meu curso não está
   na lista…**. Abre o editor, com um currículo vazio.
2. Com o PDF do currículo do curso no CAGR ao lado, cadastre fase por fase:
   código, nome, horas-aula, se é obrigatória ou optativa, e os
   pré-requisitos (escolhidos numa lista). O editor aponta os erros na hora,
   e **Ver no fluxograma** mostra como está ficando. Nas *Observações*,
   anote o curso, o currículo e o que precisou ser interpretado do PDF.
3. Clique em **Enviar para a lista…**, informe o curso e o número do
   currículo e baixe o arquivo. Depois mande o arquivo por um dos dois
   caminhos:
   - **issue no GitHub**: abre o formulário já preenchido; é só arrastar o
     arquivo para o campo *Arquivo*;
   - **e-mail** para otacilionetto.ufsc@gmail.com: o assunto e o texto já
     vêm prontos; é só anexar o arquivo.

Enquanto o currículo não entra na lista, você já pode usá-lo: *Carregar
currículo…* abre o arquivo no seu navegador.

### Para quem mantém a lista

1. Salve o `.txt` recebido em `files/curriculos/` (o editor já sugere o
   nome no padrão `curso_curriculo.txt`).
2. Acrescente uma linha em `files/curriculos/lista.txt`:
   `arquivo.txt | Nome exibido (ano)`.
3. Confira (opcional; o GitHub confere de novo a cada push):

   ```bash
   node .github/verificar_curriculos.js
   ```

4. Faça commit e push e feche a issue. Em poucos minutos o currículo
   aparece na lista para todo mundo.

## Como o projeto está organizado

Este branch (`master`) tem só a versão web e o que ela usa. O aplicativo
desktop original, em Qt 5 (C++), fica no branch
[`app-qt`](https://github.com/nettoflix/DiagramasECA/tree/app-qt).

| Pasta / arquivo | O que é |
|---|---|
| `web/` | **Versão web**, a que os colegas usam. `index.html` com o currículo padrão embutido, a lista *Currículo* (lida de `files/curriculos/lista.txt`) e o botão *Carregar currículo…*, que monta o fluxograma a partir de qualquer `disciplinas.txt` (com `curriculo.js`). Veja [`web/README.md`](web/README.md). |
| `files/curriculos/` | Os currículos da lista da versão web (um `.txt` cada) e `lista.txt`, com os que aparecem e o nome exibido. |
| `.github/` | Formulário de issue para mandar um currículo e a verificação automática (`verificar_curriculos.js` e os testes `testar_curriculo.js`, `testar_enfases.js`, `testar_historico.js`, `testar_classificador.js` e `testar_progresso.js`, com textos anonimizados em `dados_teste/`, rodados pelo GitHub Actions a cada push que mexe nos currículos). |
| `files/enfases/` | As ênfases de cada curso (`eca.txt`, gerado da planilha do curso) e `lista.txt`, que diz para quais currículos a gaveta de ênfases aparece. Formato em [`web/README.md`](web/README.md#ênfases). |
| `ferramentas/` | Scripts para quem mantém os dados: `extrair_curriculo.py` (rol de optativas e equivalências a partir do PDF do currículo no CAGR) e `extrair_enfases.py` (ênfases a partir da planilha do curso). Veja [`ferramentas/README.md`](ferramentas/README.md). |
| `files/disciplinas.txt` | **Currículo padrão** (ECA 2024), embutido em `web/index.html`, organizado por fase: disciplinas, posição na grade, pré-requisitos, horas-aula e grupos. O formato está descrito no cabeçalho do próprio arquivo; `disciplinas.py` o lê para `web/gerar_dados.py`. |
| `web/roteador.js` | **Roteador das linhas** entre as disciplinas (roteamento ortogonal otimizado por simulated annealing). A explicação do método e a versão original em Python estão em `gerador_linhas/`, no branch [`app-qt`](https://github.com/nettoflix/DiagramasECA/tree/app-qt/gerador_linhas). |
| `files/linhas.json` | Linhas do currículo padrão, calculadas por `web/gerar_linhas.js`, junto com a entrada que as gerou (posições e pré-requisitos), para saber quando recalcular. |
| `docs/` | Imagens deste README e o [plano de trabalho](docs/plano_importacao.md) das funções novas (já feitas): lista de optativas, ênfases do curso, importação do histórico (CAGR) e da declaração da pós (CAPG), e de onde vem cada dado. |

### Fluxo de dados

```
files/disciplinas.txt ──► web/gerar_linhas.js (curriculo.js + roteador.js) ──► files/linhas.json
         │                                                                            │
         └─────────────────────────►  web/gerar_dados.py  ◄────────────────────────────┘
                                              │
                                              ▼
                                       web/index.html
```

### Próximos passos

O que vem a seguir, quem faz cada parte e de onde vêm os dados está em
[`docs/plano_importacao.md`](docs/plano_importacao.md). Em resumo:
marcar à mão continua sendo o principal; ler o PDF do histórico é um
atalho discreto, com revisão antes de aplicar.

## Atualizar o currículo

Quando mudar algum pré-requisito, disciplina, carga horária ou grupo:

1. Edite `files/disciplinas.txt`. Quem não quiser mexer no texto pode
   usar *Editar currículo* na versão web e substituir o arquivo pelo
   `.txt` baixado.
2. Recalcule as linhas, se as posições ou os pré-requisitos mudaram
   (uns 10 s; se nada mudou, o script avisa e não faz nada):

   ```bash
   node web/gerar_linhas.js
   ```

3. Regere os dados da versão web:

   ```bash
   python3 web/gerar_dados.py
   ```

4. Faça commit (inclusive de `files/linhas.json`) e push. O GitHub Pages publica o novo `web/index.html`.

Se só mudou carga horária, nome ou grupo, as linhas continuam valendo e
basta o passo 3 (o passo 2 também não estraga nada: ele só recalcula
quando precisa).

Na versão web, o ECA 2024 da lista vem de
`files/curriculos/engenharia_de_controle_e_automacao_20241.txt`: mantenha-o
igual a `files/disciplinas.txt` (as disciplinas; os comentários podem ser
diferentes). Se os dois divergirem, a página continua certa, mas mostra o
arquivo da lista e calcula as linhas no navegador de cada estudante na
primeira visita, em vez de usar as embutidas.

Os outros currículos da lista não precisam de nada disso: basta trocar o
`.txt` em `files/curriculos/` e fazer push.

Os currículos de `files/curriculos/` também podem ter o rol de optativas e
as equivalências de códigos (seções `[Optativas Profissionalizantes]`,
`[Optativas Livres]` e `[Equivalências]`, só da versão web). Para gerá-los
do PDF do CAGR, use `ferramentas/extrair_curriculo.py`: veja
[`ferramentas/README.md`](ferramentas/README.md). Essas seções não vão em
`files/disciplinas.txt`, porque `disciplinas.py` (e o app Qt do branch
`app-qt`) não as lê.

## Aplicativo desktop (Qt)

A versão original do fluxograma, um aplicativo desktop em Qt 5 (C++),
fica no branch [`app-qt`](https://github.com/nettoflix/DiagramasECA/tree/app-qt),
com as instruções de compilação. Ela não recebe as funções novas da versão
web (lista de optativas, ênfases, importação do histórico...).

## Créditos

Feito por **Nettoflix**. Encontrou um pré-requisito errado ou tem uma ideia?
Abra uma *issue* aqui no GitHub ou me chame.

Com contribuições de **Alison Tristão**
([@AlisonTristao](https://github.com/AlisonTristao)): lista de optativas,
ênfases e importação do histórico.
