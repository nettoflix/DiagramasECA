# Guia de design

Regras de visual e de texto das quatro páginas do site (`web/index.html`,
`grade.html`, `editor.html`, `enfases.html`). Toda mudança de interface
segue este guia; o que ele não cobre se decide aqui primeiro e depois no
código.

Situação: **em uso** (dez/2026). Tokens em `web/tema.css`; troca de tema
em `web/tema.js`.

## 1. Para quem e para quê

**Quem usa:** estudante de graduação da UFSC, quase sempre de ECA, que
conhece o próprio curso mas não conhece o site. Abre poucas vezes por
semestre, com pressa, muitas vezes no celular, perto da matrícula.

**O que vem fazer**, em ordem de frequência:

1. Ver o que já pode cursar (Fluxograma, modo Situação).
2. Marcar o que concluiu, à mão ou importando o histórico.
3. Montar a grade do semestre (Grade horária).
4. Ver quanto falta: horas, optativas, ênfase.

**Quem mantém** (editores de currículo e de ênfases) é um grupo pequeno,
que usa com calma e com o PDF do CAGR ao lado. Lá cabe mais texto de
orientação; nas telas do estudante, não.

## 2. O que está errado hoje

Medido no site publicado, em 1440 × 900 px e em 375 × 812 px (celular).

| Problema | Onde | Exemplo |
|---|---|---|
| Texto de instrução fixo na tela | Fluxograma, editores | "Clique numa disciplina para marcar (optativas: informe horas ou créditos). Ctrl+clique ou botão direito…" na barra lateral; a ajuda da Grade tinha 11 parágrafos longos |
| Mapa abre ilegível | Fluxograma | Abre em "Ver tudo": 41 % no desktop, 13 % no celular; o texto dos cartões fica com uns 5 px |
| Sem hierarquia entre ações | Fluxograma | 6 botões de arquivo iguais ao botão "Montar grade" (hoje "Grade horária") |
| Superfícies sem separação | Todas | Borda contra o fundo com 1,5:1 (claro) e 1,3:1 (escuro); painéis somem no fundo |
| Linhas competem com os cartões | Fluxograma | Linhas coloridas e cartões com o mesmo peso visual |
| Controles soltos e pequenos | Grade | "‹ — ›", "Restrições", "ligadas" e "? Ajuda" no topo, sem grupo nem rótulo claro |
| Sistema visual sem regra | Todas | 11 tamanhos de fonte (10 a 20 px), 11 raios de canto, 3 conjuntos de cores separados (index, grade, editor.css) |
| Texto de bloqueada fraco | Fluxograma | 3,6:1 no tema claro (o mínimo é 4,5:1) |

O contraste do texto comum já passa (5,3:1 claro, 6,9:1 escuro). O que
dá a sensação de "pouco contraste" é a falta de borda, de tamanho e de
hierarquia, não a cor da letra.

## 3. Princípios

1. **O desenho explica, o texto nomeia.** Estado aparece por cor, ícone e
   forma. Texto na tela é rótulo, não instrução.
2. **Uma ação principal por tela.** Ela tem o botão de destaque. O resto é
   secundário ou fica num menu.
3. **Ajuda sob demanda.** Atalhos e explicações ficam no painel "?" ou num
   bloco que abre e fecha. Nada de parágrafo fixo de "como usar".
4. **Legível antes de bonito.** Nenhum texto abaixo de 12 px. O mapa abre
   num zoom em que os cartões se leem.
5. **Um sistema só.** As quatro páginas usam os mesmos tokens e os mesmos
   componentes, de um CSS comum.
6. **Denso sem ser apertado.** É uma ferramenta: cabe muita informação,
   mas alinhada numa grade de espaçamento, com respiro entre grupos.

## 4. Texto da interface

### Regras

- **Rótulo de botão:** verbo no infinitivo, no máximo 3 palavras.
  "Importar histórico", não "Importar do PDF…".
- **Reticências (…)** só quando o botão abre uma janela que pede mais
  informação antes de agir.
- **Título de seção:** substantivo, 1 ou 2 palavras. "Progresso",
  "Arquivo".
- **Sem tom de conversa** na tela do estudante: sem "você", sem "é só",
  sem exclamação, sem explicar o óbvio.
- **Dica de mouse (title/tooltip):** no máximo 4 palavras, ou nenhuma se
  o rótulo já diz tudo. Atalho de teclado vai entre parênteses:
  "Ver tudo (F)".
- **Mensagem de erro:** o que aconteceu e o que fazer, numa frase.
  "Arquivo sem disciplinas. Confira o formato."
- **Números:** com unidade ("72 h/a", "4 créditos"), algarismos em
  IBM Plex Mono.
- **Estado vazio:** uma linha e uma ação. "Nenhuma disciplina escolhida.
  [Sugerir pelo fluxograma]".

### Onde pode haver texto explicativo

| Lugar | Pode? | Como |
|---|---|---|
| Barra lateral, cabeçalho, cartões | Não | Só rótulos e números |
| Painel "?" (atalhos e ajuda) | Sim | Lista curta, uma linha por atalho |
| Primeira visita | Sim | Um aviso único, que se fecha e não volta |
| Janelas de importar e enviar | Sim | Até 2 frases acima do formulário |
| Editores de currículo e ênfases | Sim | Em bloco recolhível "Como enviar"; fechado por padrão depois da primeira vez |
| Aviso "não oficial" | Sim | Uma linha no rodapé, fixa |

### Antes e depois

| Hoje | Proposta |
|---|---|
| Parágrafo de atalhos na barra lateral | Botão "?" no cabeçalho → painel "Atalhos" |
| "Importar do PDF…" | "Importar histórico…" |
| "Exportar progresso" / "Importar progresso…" / "Carregar currículo…" / "Editar currículo" / "Limpar progresso" | Menu "Arquivo" com os 5 itens; "Limpar progresso" por último, em vermelho, com confirmação |
| "Montar grade do semestre →" | "Grade horária" (botão principal) |
| Ajuda da Grade com 11 parágrafos | Uma linha curta por item |
| "Mostrar estas ênfases na gaveta do fluxograma (só neste navegador)" | "Testar no fluxograma" |
| "Mandar as mudanças para entrarem no site, para todo mundo" | "Enviar…" |

## 5. Tokens

Todos os valores visuais vêm de variáveis CSS num arquivo comum,
`web/tema.css`, carregado pelas quatro páginas. Nenhuma cor, tamanho ou
raio solto no CSS de uma página.

### Tipografia

- **Interface:** IBM Plex Sans (largura normal), pesos 400, 500 e 600.
  A versão Condensed, usada hoje, perde leitura em tamanho pequeno.
- **Cartão de disciplina:** IBM Plex Sans Condensed 500, só ali, porque a
  caixa é estreita.
- **Códigos e números:** IBM Plex Mono 500, com algarismos tabulares.

| Token | Tamanho / altura de linha | Uso |
|---|---|---|
| `--fonte-1` | 12 / 16 px | Legenda, metadado, código no cartão |
| `--fonte-2` | 13 / 18 px | Texto de controle, lista, cartão |
| `--fonte-3` | 14 / 20 px | Texto base |
| `--fonte-4` | 16 / 24 px | Título de painel, número em destaque |
| `--fonte-5` | 20 / 28 px | Título da página |
| `--fonte-6` | 28 / 32 px | Número grande (progresso total) |

Seis tamanhos no lugar de onze. Nada abaixo de 12 px.

### Espaçamento

Base de 4 px: `--esp-1` 4, `--esp-2` 8, `--esp-3` 12, `--esp-4` 16,
`--esp-5` 24, `--esp-6` 32. Dentro de um grupo, 8 ou 12; entre grupos,
24.

### Cantos, bordas e sombras

| Token | Valor | Uso |
|---|---|---|
| `--raio-p` | 4 px | Etiqueta, chip, caixa de seleção |
| `--raio-m` | 8 px | Botão, campo, cartão |
| `--raio-g` | 12 px | Painel, janela, menu |
| `--raio-total` | 999 px | Pílula, alternador |
| `--borda` | 1 px | Padrão |
| `--borda-forte` | 2 px | Disponível, foco, selecionado |
| `--sombra-1` | leve | Menu e dica flutuantes |
| `--sombra-2` | média | Janela (modal) |

Três raios no lugar de onze. Sombra só em coisa que flutua; o resto se
separa por borda.

### Cores neutras e de destaque

Os nomes são fixos; os valores dependem da direção visual (seção 6).

| Token | Papel | Exigência |
|---|---|---|
| `--cor-fundo` | Fundo da página e do mapa | — |
| `--cor-superficie` | Painel, barra lateral, cartão | Diferente do fundo a olho nu |
| `--cor-superficie-2` | Item em destaque, hover | — |
| `--cor-borda` | Borda de controle e de painel | ≥ 3:1 contra a superfície |
| `--cor-divisor` | Linha entre grupos | Pode ser sutil |
| `--cor-texto` | Texto principal | ≥ 7:1 |
| `--cor-texto-2` | Texto secundário | ≥ 4,5:1 |
| `--cor-acento` | Botão principal, link, seleção | ≥ 4,5:1 contra o fundo; texto sobre ele ≥ 4,5:1 |
| `--cor-foco` | Anel de foco | ≥ 3:1 contra tudo ao redor |
| `--cor-perigo` | Ação destrutiva, erro | ≥ 4,5:1 |

### Cores de estado (Fluxograma)

O estado é o centro do produto, então tem cor própria, com o mesmo
sentido nos três temas (a tabela mostra Claro e Escuro; os valores do
Papel estão em `web/tema.css`). Nunca só pela cor: cada estado tem também
um sinal de forma.

| Estado | Sinal de forma | Claro: fundo / borda / texto | Escuro: fundo / borda / texto |
|---|---|---|---|
| Concluída | ✓ e preenchimento | `#E6F6EC` / `#1E8A55` / `#0B3D28` | `#12301F` / `#34C27A` / `#DDF7E8` |
| Disponível | Borda de 2 px | `#FFFFFF` / `#2557D6` / `#0F172A` | `#161E27` / `#5B8DEF` / `#E6EBF0` |
| Bloqueada | Fundo apagado | `#F1F3F5` / `#C9D0D7` / `#525C67` | `#12181E` / `#2A343E` / `#8F9BA7` |
| Pré-requisito quebrado | Borda tracejada e ⚠ | Concluída + borda `#C2410C` | Concluída + borda `#FB923C` |
| Optativa | Etiqueta "OPT" | Etiqueta `#6D3FC0` | Etiqueta `#B596F2` |

As cores dos grupos (modo "Colorir por: Grupo") continuam vindo dos
dados (`DADOS.grupos`), com texto escuro sobre elas.

## 6. Temas

Três temas, escolhidos no botão de tema do cabeçalho. O padrão,
**Automático**, segue o sistema operacional entre Claro e Escuro. A
escolha fica em `localStorage` (`fluxograma-eca:tema:v1`) e vale nas
quatro páginas.

| Tema | Fundo / superfície | Acento | Títulos | Base |
|---|---|---|---|---|
| Claro | `#F5F6F8` / `#FFFFFF` | Azul `#1D4ED8` | IBM Plex Sans | Protótipo B |
| Escuro | `#09090B` / `#111113` | Azul claro `#7AA7FF` | IBM Plex Sans | Protótipo A, sem o verde-limão |
| Papel | `#F1EBE0` / `#FBF8F2` | Azul-petróleo `#1F5F6B` | IBM Plex Serif | Protótipo C, sem o vermelho-tijolo |

- O tema vai em `<html data-tema="claro|escuro|papel">`, posto por
  `tema.js` no `<head>`, antes do primeiro desenho.
- O acento é sempre um azul, a mesma família da cor de "disponível".
  Verde fica só para "concluída" e vermelho só para perigo.
- Uma cor nova entra nos três temas de uma vez, com o contraste
  conferido nos três.
- Os nomes antigos de variável (`--chao`, `--tinta`, `--suave`…) apontam
  para os tokens novos no fim de `tema.css`; código novo usa só os
  tokens `--cor-*`, `--est-*`, `--fonte-*`, `--esp-*` e `--raio-*`.

Protótipos de comparação: `docs/prototipos/`.

## 7. Componentes

Cada componente tem os estados: normal, hover, pressionado, foco,
desativado. Foco sempre visível (anel de 2 px em `--cor-foco`, afastado
2 px).

- **Botão principal:** fundo `--cor-acento`, texto 600. Um por tela.
- **Botão secundário:** fundo `--cor-superficie`, borda `--cor-borda`.
- **Botão discreto:** sem fundo nem borda; ganha fundo no hover. Para
  ações de barra (zoom, tema, "?").
- **Botão de ícone:** quadrado de 32 px (44 px no celular), sempre com
  `aria-label`.
- **Menu:** abre abaixo do botão, `--raio-g`, `--sombra-1`; item com
  ícone à esquerda e atalho à direita; ação destrutiva por último,
  separada por divisor.
- **Alternador (segmentado):** para escolhas de 2 a 4 opções visíveis
  (Situação / Grupo).
- **Campo e lista:** altura 32 px (40 px no celular), rótulo acima.
- **Barra de progresso:** 6 px, cantos redondos, número à direita em
  Plex Mono.
- **Cartão de disciplina:** código e h/a em cima (`--fonte-1`, Mono),
  nome embaixo (`--fonte-2`, até 2 linhas, depois reticências). Estado
  pela tabela da seção 5.
- **Linhas do mapa:** cor neutra e fina por padrão; ganham cor e
  espessura quando a disciplina de origem ou de destino está selecionada
  ou sob o mouse.
- **Painel lateral:** seções com título, separadas por `--esp-5`. Ordem
  no Fluxograma: Progresso (com o botão "Grade horária"), Ênfases. O que
  mexe no mapa fica no mapa, não no painel.
- **Janela (modal):** largura máxima de 560 px, título, conteúdo, botões
  à direita (principal por último).
- **Painel "?":** lista de atalhos em duas colunas (ação, tecla).

## 8. Layout das páginas

**Fluxograma**
- Cabeçalho: nome do site, botão "Arquivo", tema, "?".
- Barra lateral: Curso (lista de currículos), Progresso (obrigatórias,
  optativas, total), botão principal "Grade horária", Ênfases.
- Mapa: abre ajustado à largura das primeiras fases, em zoom legível
  (cartão com texto ≥ 12 px na tela); "Ver tudo" continua no controle de
  zoom.
- Canto de baixo do mapa, dois balões de 40 px de altura, alinhados pela
  base, que abrem para cima:
  - à esquerda, a legenda: "Situação | Grupo" sempre à vista e as cores
    num corpo recolhível (recolhido por padrão no celular);
  - à direita, zoom e "Fases": o painel das fases leva o mapa até a fase
    (Shift+clique: várias).

**Grade horária**
- Cabeçalho: semestre e campus, navegação de grades num grupo só
  ("‹ Grade 3 de 12 ›"), botão "Restrições" com contador das ligadas,
  "?", "Fluxograma".
- Coluna da esquerda: busca, abas "Disponíveis" e "Selecionadas".
- Área principal: grade semanal em cima, parada; cartões das combinações
  embaixo, para a lista crescer sem mover a semana.

**Editores (currículo e ênfases)**
- Mesmo cabeçalho e mesmos componentes do resto do site.
- Formulário em uma coluna de até 880 px.
- Orientação de envio no bloco recolhível "Como enviar".

## 9. Celular (até 640 px)

Regras comuns:

- Barra de abas inferior em todas as telas do estudante. Cada aba ocupa
  a tela toda e tem **uma rolagem só** (nada de duas áreas roláveis
  empilhadas).
- O que se escolhe uma vez e quase nunca muda (curso, semestre, planos)
  fica na aba "Mais", não no cabeçalho. O cabeçalho tem uma linha só.
- Alvos de toque de no mínimo 44 × 44 px.
- Nada só no hover: o que no computador aparece na dica (⚠, motivo de
  choque) aparece escrito no celular.
- Janelas, menus e painéis viram folhas que sobem de baixo, com alça.
- Avisos só quando dizem algo novo (cascata, bloqueada, importar,
  erro); marcar e desmarcar simples não avisam. No celular o aviso
  aparece em cima, abaixo da faixa das fases, meio transparente, e
  some com um toque ou ao arrastar a lista.

Fluxograma:

- Abas: Mapa, Progresso, Ênfases, Mais.
- Duas vistas no botão do canto: **Lista** (padrão) e **Mapa**. A lista
  mostra uma fase por tela, com as fases numa faixa no topo; desliza para
  os lados. Bloqueada mostra o que falta escrito no cartão.
- Toque marca ou desmarca; toque longo abre o menu da disciplina (quebrar
  pré-requisito, horas de optativa).
- No mapa, o zoom é pela pinça: ficam só "Fases" e "Ver tudo". Abre na
  1.ª fase em zoom legível, não em "Ver tudo".

Grade horária:

- Abas: Matérias (busca, Disponíveis, Selecionadas), Grade (a semana),
  Opções (restrições e grades geradas), Mais (semestre e planos).
- A semana inteira cabe na largura (6 colunas, só o código). Casa com
  choque mostra só os números dos códigos.
- Tocar numa aula abre os horários da matéria; tocar num horário vazio
  risca ("não posso"). Arrastar rola a página, não risca.
- "‹ grade 1 de 3 ›" fica numa barra acima das abas, nas abas Grade e
  Opções; deslizar na semana também troca de grade.

## 10. Acessibilidade

- Contrastes da seção 5, medidos nos dois temas.
- Estado nunca só pela cor (seção 5).
- Tudo alcançável pelo teclado, na ordem visual.
- Respeitar `prefers-reduced-motion`: sem animação de zoom nem de
  transição.
- Ícones sem texto têm `aria-label`.

## 11. Antes de dar uma mudança por pronta

- [ ] Usa só tokens de `web/tema.css`.
- [ ] Nenhum texto de instrução novo fora dos lugares da seção 4.
- [ ] Conferida em 1440 px e em 375 px, nos temas claro e escuro.
- [ ] Contrastes conferidos.
- [ ] Navegação pelo teclado funcionando, com foco visível.
- [ ] Prints de antes e depois na descrição do PR.

## 12. Decisões em aberto

- **Cor das linhas do mapa:** no modo Situação, neutras, com o acento só
  na disciplina sob o mouse; no modo Grupo, a cor do grupo (commit
  `5d26a96`). Rever depois de uso real.
- **Zoom inicial do mapa:** abre em 90 %, a partir da 1ª fase. No
  celular isso mostra pouco mais de uma fase; rever depois de uso real.
