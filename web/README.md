# Fluxograma de Currículos — versão web

Feito por **Nettoflix**, com contribuições de **Alison Tristão** (lista de
optativas, ênfases e importação do histórico) —
<https://nettoflix.github.io/DiagramasECA/web/>

`index.html` é a versão web do app. A lista **Currículo**, no topo, mostra
os currículos de `../files/curriculos/lista.txt`, e o padrão é Engenharia de
Controle e Automação 2024, que também vem embutido na página. Usa também
`roteador.js` e `curriculo.js` (da mesma pasta), e nenhuma outra dependência
além das fontes do Google Fonts. Abre em qualquer navegador, inclusive no
celular. Aberta direto do disco (`file://`), o navegador não deixa a página
ler outros arquivos, então só aparece o currículo embutido (mais o que for
carregado pelo botão).

| Arquivo | O que é |
|---|---|
| `index.html` | A página, com os dados padrão embutidos (gerados por `gerar_dados.py`). |
| `editor.html` | Editor de currículo em formulário: lê e grava um `disciplinas.txt` sem precisar mexer no texto. |
| `enfases.html` | Editor de ênfases em formulário: lê e grava `../files/enfases/<curso>.txt` e, se preciso, acrescenta optativas ao rol dos currículos. Veja *Ênfases* › *Editar as ênfases*. |
| `tema.css` | Cores, fontes, espaçamentos e componentes comuns das quatro páginas, nos temas Claro, Escuro e Papel. Regras em `../docs/design.md`. |
| `tema.js` | Aplica o tema escolhido (padrão: Papel; "Automático" segue o sistema) antes do primeiro desenho e abre e fecha os menus do cabeçalho. |
| `editor.css` | Estilo comum dos dois editores. |
| `enfases.js` | Lê as ênfases (`../files/enfases/`) e calcula o progresso de cada uma. Testado por `../.github/testar_enfases.js`. |
| `historico.js` | Lê o texto do histórico do CAGR e da declaração do CAPG (pós) e devolve as disciplinas com nota, situação e semestre. Usado pelo *Importar do PDF…*. Testado por `../.github/testar_historico.js`. |
| `progresso.js` | Contas das optativas: distribui a lista de optativas cursadas pelas caixas de optativa (`horasOptativas`) e calcula o progresso de uma ênfase (`progressoEnfase`). Testado por `../.github/testar_progresso.js`. |
| `classificador.js` | Transforma o que `historico.js` leu numa proposta de progresso (caixas, optativas, não reconhecidas) e a soma ao progresso atual. Usado pelo *Importar do PDF…*. Testado por `../.github/testar_classificador.js`. |
| `grade.html` | Página de montar a grade de horários, como o MatrUFSC: busca, abas "Posso pegar" e "Minha grade", disciplinas com cor, turmas com vagas e professores, grade semanal, vários planos e horários riscados ("não posso"). Uma tela só: as grades com o maior número de disciplinas que cabe, da melhor para a pior, em cartões com miniatura e o porquê, e nas setas ‹ ›. Janela **Restrições** (créditos, turnos, dias livres, máximo de aulas por dia, só com vaga, só turmas do meu curso, destrava mais, evitar professor e, na aba Professores, os professores aceitos em cada matéria), com uma chave no topo que liga ou desliga todas; disciplina obrigatória ou opcional. Sugere as disciplinas disponíveis no fluxograma (lidas de `fluxograma-eca:para-grade:v1`, que `index.html` grava a cada mudança) e as optativas do rol que têm turma. Salva em `fluxograma-eca:grade:v1:<semestre>_<campus>`. |
| `grade.js` | Montagem da grade de horários (página `grade.html`): lê as turmas de `../files/turmas/`, acha conflitos, combina as turmas e dá nota a cada grade. Testado por `../.github/testar_grade.js`. Plano em `../docs/plano_grade.md`. |
| `curriculo.js` | Lê e escreve um `disciplinas.txt` (inclusive o rol de optativas e as equivalências), monta a grade (a mesma geometria do app Qt original) e chama o roteador. Testado por `../.github/testar_curriculo.js`. |
| `roteador.js` | Calcula as linhas entre as disciplinas (também no Node, por `gerar_linhas.js`). |
| `gerar_linhas.js` | Calcula as linhas do currículo padrão e grava `../files/linhas.json` (Node). |
| `corredores.js` | Layout do mapa: grade uniforme (caixas do mesmo tamanho, vãos e corredores iguais) e linhas em troncos, com a cor do grupo da disciplina de onde saem. Substitui as posições e as linhas do `roteador.js` na página. Testado por `../.github/testar_corredores.js`. |
| `gerar_dados.py` | Embute os dados padrão (e o texto de `disciplinas.txt`, para o editor) em `index.html`. |

## O que faz

- Clicar numa disciplina marca ou desmarca como concluída. Desmarcar uma
  disciplina também desmarca, em cascata, as que dependem dela.
- Clicar numa disciplina bloqueada mostra quais pré-requisitos faltam e,
  quando for o caso, quantas horas-aula obrigatórias ainda faltam.
- Quebra de pré-requisito: Ctrl+clique (⌘+clique no Mac), botão direito →
  *Quebrar pré-requisito*, toque longo (celular) ou Ctrl+Enter marca uma
  disciplina bloqueada mesmo assim (inclusive o "Pré CH"). Ela fica verde com
  borda tracejada laranja e ⚠, as linhas dos pré-requisitos que faltam ficam
  tracejadas e o cabeçalho conta quantas há. A cascata não a desmarca; clicar
  nela de novo desfaz. Em optativas, abre o painel de horas. Fica salvo em
  `fluxograma-eca:quebras:v1` (mais o sufixo do currículo).
- Carga horária: cada disciplina mostra as suas horas-aula (H/A). Três
  disciplinas também exigem um mínimo de horas-aula **obrigatórias**
  concluídas, que é o "Pré CH" do currículo 20241: Ética e Aspectos de
  Segurança (2.300), Gestão Econômica e de Investimentos (900) e Projeto
  de Fim de Curso (3.000). Optativas não entram nessa soma. As horas vêm
  de `ha:`/`preCH:` em `../files/disciplinas.txt`.
- Optativas: clicar num bloco optativo (`optativa` no `disciplinas.txt`)
  abre um painel para informar as horas já cursadas, em créditos (1 crédito
  = 18 h/a) ou em horas-aula, com campo, controle deslizante e os atalhos
  *Zerar* e *Completo*. O bloco só conta como concluído quando completo.
  O cabeçalho mostra três medidas: a barra das horas obrigatórias, a barra
  das horas optativas e o total do curso (soma das duas, em h/a e %). As
  horas parciais ficam em `fluxograma-eca:optativas:v1` (mais o sufixo do
  currículo); o progresso antigo, com o bloco marcado, vira o bloco completo.
- Passar o mouse numa disciplina destaca os pré-requisitos e os
  dependentes dela.
- Zoom:
  - roda do mouse ou pinça;
  - botões `Ver tudo`, `−` e `+`;
  - `1ª`…`10ª` foca uma fase, e Shift+clique noutra fase foca o
    intervalo;
  - atalhos de teclado `0`, `+` e `-`.
- Arrastar move o mapa.
- Marcar e desmarcar não mostram aviso; só aparece um quando desmarcar
  leva outras disciplinas junto (cascata) ou a disciplina está bloqueada.
- No celular (até 640 px): abas embaixo e, no lugar do mapa, uma lista
  com uma fase por tela (o botão do canto troca entre Lista e Mapa). A
  Grade horária também tem abas (Matérias, Grade, Opções, Mais) e a semana
  inteira cabe na tela. Regras em `../docs/design.md`, seção 9.
- O progresso fica salvo no próprio navegador (`localStorage`): cada
  pessoa tem o seu, sem servidor.
- *Exportar progresso* baixa o progresso do currículo aberto num `.json`
  (`formato: "fluxograma-progresso"`): resumo das horas (obrigatórias,
  optativas, total e %), disciplinas concluídas com código, nome, fase e
  h/a, horas parciais das optativas e quebras de pré-requisito. Desde a
  `versao: 2`, leva também `optativasLista` (as disciplinas marcadas no
  painel de ênfases).
  *Importar progresso…* lê esse arquivo e substitui o progresso atual
  (pede confirmação). Se o arquivo for de outro currículo, só entram as
  disciplinas que existem nos dois. Um arquivo da `versao: 1` (sem a
  lista) mantém as disciplinas já marcadas nas ênfases.
- Ênfases: nos currículos que têm ênfases, um painel embaixo do
  fluxograma (veja a seção "Ênfases").

## Reportar problema

- **Botão da bandeira** (barra de cima): abre a janela *Reportar problema*
  (tipo, disciplina, descrição). *Enviar* (principal) manda o relato pelo
  [Web3Forms](https://web3forms.com), sem login: chega por e-mail para a
  equipe (o endereço da conta do formulário; a chave pública fica em
  `WEB3FORMS` no index.html). A janela mostra "Enviado, obrigado 🙂" ou,
  sem internet, um aviso, sem perder o texto. Um campo escondido segura
  robôs (`botcheck`). *Abrir issue* (precisa de conta no GitHub) abre uma issue com o
  modelo `.github/ISSUE_TEMPLATE/problema.yml` já preenchido (currículo,
  disciplina, descrição e detalhes técnicos: arquivo, página, tela e
  navegador).
- **Aviso de currículo não revisado:** ao abrir um currículo com
  `# situacao: automatico` no cabeçalho (os gerados por
  `ferramentas/baixar_curriculos.py`), aparece uma vez por currículo uma
  janela pedindo para reportar o que estiver errado. Fica salvo em
  `fluxograma-eca:aviso-automatico:v1` (lista de arquivos já avisados).
  Para tirar o aviso de um currículo revisado, troque para
  `# situacao: revisado`.
- O tom desses textos é mais próximo que o do resto do site, de propósito
  (pedido da equipe): é um convite para ajudar.

## Publicar para todo mundo (GitHub Pages)

1. Suba a pasta `web/` para um repositório no GitHub.
2. Em *Settings → Pages*, escolha a branch e a pasta onde está o
   `index.html`.
3. O link `https://<usuario>.github.io/<repo>/` passa a funcionar em
   qualquer sistema.

Qualquer hospedagem de arquivos estáticos serve (Netlify, Cloudflare
Pages...), já que é só um arquivo HTML.

## Escolher o currículo

A lista vem de `../files/curriculos/lista.txt`, uma linha por currículo:

```
engenharia_de_controle_e_automacao_20241.txt | Engenharia de Controle e Automação (2024)
ciencias_da_computacao_20071.txt             | Ciências da Computação (2007)
```

O primeiro é o padrão. Para acrescentar um currículo, coloque o `.txt` em
`files/curriculos/` e uma linha na lista; depois do push, ele aparece para
todo mundo.

Junto com esses vêm os currículos gerados do CAGR, de
`../files/ufsc/lista.txt` (`arquivo.txt | Nome | grupo`, feita por
`ferramentas/baixar_curriculos.py`), agrupados por campus, EaD e
"Currículos antigos" (antes de 2015); os de `files/curriculos/` entram em
Florianópolis ou nos antigos, pelo ano do nome. Os arquivos ficam em
`files/ufsc/curriculos/`.

O seletor é um botão que abre a lista com busca (lupa): a busca ignora
acentos e maiúsculas e procura todas as palavras no nome, no grupo e no
nome do arquivo ("eng contr", "medicina ara"). Setas escolhem, `Enter`
abre, `Esc` fecha. Por trás continua o `<select id="curriculo">`
escondido, que o resto da página lê e muda.

**Primeira visita:** sem escolha nem progresso salvos no navegador, abre a
janela *Qual é o seu curso?* com a mesma lista e busca. Escolher grava a
escolha e abre o curso; *Agora não* (ou `Esc`) fica no padrão e a janela
volta na próxima visita. Quem já tem progresso salvo (os usuários antigos
do ECA 2024) não vê a janela.

- A página baixa a lista e o currículo escolhido a cada abertura, então
  uma correção no arquivo aparece na hora.
- As linhas de cada currículo são calculadas na primeira vez (alguns
  segundos, com o aviso "Calculando as linhas…") e ficam guardadas no
  navegador. Nas próximas vezes só são recalculadas se o arquivo ou o
  roteador mudarem. O currículo igual a `../files/disciplinas.txt` usa as
  linhas embutidas por `gerar_dados.py` e nunca precisa de cálculo.
- Sem rede, a página usa a última versão vista de cada currículo.
- A escolha fica guardada no navegador, e o progresso é separado por
  currículo. O ECA 2024 mantém o progresso salvo antes da lista existir.

## Carregar outro currículo

O botão **Carregar currículo…** abre um arquivo no formato de
`../files/disciplinas.txt` (descrito no cabeçalho dele). A página:

1. confere o arquivo e, se houver erro, mostra as primeiras linhas com
   problema e continua no currículo atual;
2. guarda o texto no navegador (`localStorage`) e recarrega;
3. monta a grade e calcula as linhas (uns 3 s, com o aviso "Calculando as
   linhas…"). O resultado também fica guardado, e as próximas aberturas
   são instantâneas.

O arquivo aparece na lista como "Arquivo carregado: nome.txt" (só neste
navegador), e dá para voltar a ele depois de escolher outro currículo.
Carregar outro arquivo substitui o anterior. Um currículo montado no editor
e aberto com **Ver no fluxograma** entra no mesmo lugar.

## Editar um currículo (sem mexer no texto)

**Editar currículo** abre `editor.html` com o currículo que está na tela
(um da lista ou o carregado). O editor também abre qualquer `.txt` pelo botão
**Abrir arquivo…**, ou começa do zero com **Novo**. É pensado para a
coordenação e a secretaria manterem o arquivo oficial, e para o estudante
fazer a própria versão.

- Cada fase é um bloco, com uma linha de formulário por disciplina:
  código, nome, horas-aula, obrigatória ou optativa, Pré CH, fase e linha
  da grade (a posição na coluna; ↑ e ↓ trocam com a vizinha).
- Pré-requisitos: digite o código ou o nome e escolha na lista, que só
  oferece disciplinas de fases anteriores. Mudar o código de uma
  disciplina oferece trocar também nos pré-requisitos das outras; remover
  uma disciplina tira ela dos pré-requisitos.
- Grupos temáticos: nome, identificador e cor; cada disciplina marca os
  seus.
- Os problemas aparecem na hora, na própria disciplina e numa lista no
  topo (código repetido, pré-requisito numa fase igual ou posterior, linha
  ocupada...). O editor confere o resultado também com `Curriculo.ler()`,
  o mesmo leitor do botão *Carregar currículo…*.
- **Enviar para a lista…** pede o curso e o número do currículo, baixa o
  arquivo com o nome no padrão da pasta (`curso_curriculo.txt`) e abre uma
  issue no GitHub já preenchida (formulário em
  `../.github/ISSUE_TEMPLATE/novo-curriculo.yml`) ou um e-mail pronto
  (endereço em `EMAIL_CONTATO`, no início do script do editor).
- **+ Meu curso não está na lista…**, no fim da lista *Currículo* do
  fluxograma, abre o editor com um currículo vazio (`editor.html?novo`).
- **Baixar .txt** salva o arquivo; **Ver no fluxograma** mostra o
  currículo na página (fica guardado só no navegador, como um arquivo
  carregado). Enquanto isso, o trabalho fica num rascunho no navegador.
- As "Observações" são os comentários do topo do arquivo. Comentários no
  meio do arquivo se perdem ao salvar pelo editor, e as colunas são
  realinhadas.
- **Rol de optativas** (veja a seção seguinte): um cartão depois das fases,
  com as profissionalizantes e as livres. Cada optativa tem código, nome,
  h/a (opcional), pré-requisitos (só informativos) e o rol em que está;
  trocar o rol muda a seção dela no arquivo. O campo *Filtrar* procura
  por código ou nome. O código vira maiúsculas ao sair do campo.
- **Equivalências**: código antigo = código atual, com o atual sugerido
  entre as caixas da grade e as optativas do rol; ao lado aparece a
  disciplina a que ele leva.
- Mudar o código de uma caixa ou de uma optativa oferece trocar também nas
  equivalências que apontam para ela. Remover uma delas avisa que essas
  equivalências vão ficar com problema.
- Problemas apontados no rol e nas equivalências: os mesmos de
  `Curriculo.ler()` (código fora do padrão, optativa repetida, H/A
  inválido, equivalência repetida, código antigo que é atual, código atual
  que não está na grade nem no rol).
- No `.txt` baixado, o rol e as equivalências saem em ordem de código,
  como os gerados por `../ferramentas/extrair_curriculo.py`; no formulário
  ficam na ordem em que foram digitados.

Para trocar o currículo oficial, baixe o `.txt`, substitua
`../files/disciplinas.txt` e siga "Atualizar o currículo" no README
principal.

`curriculo.js` reproduz o leitor e a geometria do `QGridLayout` do app Qt
original (branch `app-qt`), para as posições e as linhas saírem iguais às
dele: margens de 9 px,
colunas de 300 px com 10 px entre elas, título de 200 px, linhas de 159 px
com 6 px entre elas, e colunas e linhas vazias sem ocupar espaço. Também
passa ao roteador as mesmas opções que o app (60 mil iterações, sementes 1, 2 e 3).
O roteador usa um gerador aleatório com semente, então o resultado é o
mesmo no navegador, no Node (`gerar_linhas.js`) e no Qt. Ao mudar o método em `roteador.js`, mude
também `versao` no fim dele, para a página descartar as linhas guardadas.

## Rol de optativas e equivalências

Um currículo de `../files/curriculos/` pode ter, depois das fases, três
seções opcionais. Elas não aparecem no fluxograma: são usadas pela
importação do histórico (*Importar do PDF…*) e pela busca da lista de
optativas do painel de horas (o porquê está no
[plano de trabalho](../docs/plano_importacao.md)).

```
[Optativas Profissionalizantes]
DAS5131 | Controle Multivariável | ha: 72 | pre: DAS5120
DAS5931 | Programa de Intercâmbio I

[Optativas Livres]
LSB7244 | Língua Brasileira de Sinais - Libras I | ha: 72

[Equivalências]
DAS5411 = DAS_5412
EAS5332 = DAS_5332
DAS5948 = EAS5948
```

- **Rol de optativas:** `CÓDIGO | Nome`, com `ha:` e `pre:` opcionais. O
  código é o do catálogo da UFSC: 3 letras e 4 dígitos (graduação) ou 6
  dígitos (pós, como `DAS410066`), sem `_`. `pre:` é só informativo: pode
  citar disciplinas que não estão no currículo e não é conferido.
- **Equivalências:** `CÓDIGO_ANTIGO = CÓDIGO_ATUAL`, uma por linha. Quem
  cursou o antigo conta como tendo cursado o atual. O atual é uma caixa da
  grade (pelo id, `DAS_5412`, ou pelo código, `DAS5412`) ou uma optativa do
  rol. O antigo não pode ser um código atual do mesmo currículo.
- **Equivalências compostas:** `ANTIGO_A + ANTIGO_B = CÓDIGO_ATUAL`, na
  mesma seção (é o "eh" do CAGR). Só vale quando o aluno foi aprovado em
  todas as antigas. Um código antigo pode estar numa simples e numa
  composta ao mesmo tempo: no CAGR, MTM3102 sozinho vale EDO (MTM3131) e,
  junto com MTM3111, vale Cálculo 2 (MTM3120).
- Os títulos das seções aceitam letras maiúsculas ou minúsculas e com ou
  sem acento (`[Equivalencias]`).
- `Curriculo.ler()` devolve `optativas: {prof: [...], livre: [...]}` e
  `equivalencias: [{de, para}]` (com `para` já trocado pelo id da caixa,
  quando é uma caixa) e `compostas: [{de: [códigos], para}]`.
  `Curriculo.gerar()` repassa os três em `dados`.
- **Só a versão web lê essas seções.** `disciplinas.py` (usado por
  `gerar_dados.py`) e o app Qt do branch `app-qt` não as conhecem, então
  elas **não podem ir em `../files/disciplinas.txt`**. Ficam só nos arquivos de
  `../files/curriculos/`.
- Erros apontados (pelo editor, pelo *Carregar currículo…* e pela
  verificação do GitHub Actions): código fora do padrão, optativa repetida,
  campo desconhecido, equivalência repetida, equivalência para um código
  que não está na grade nem no rol.

Os ECA 1991 e 2024 já têm as três seções, extraídas do PDF do currículo
no CAGR por `../ferramentas/extrair_curriculo.py` (veja
[`../ferramentas/README.md`](../ferramentas/README.md)). Para acrescentar,
corrigir ou tirar uma optativa ou equivalência sem mexer no texto, use o
**Editar currículo** (seção anterior).

## Importar do PDF

Botão discreto **Importar do PDF…**, ao lado de *Importar progresso…*
(que é outra coisa: lê o `.json` exportado pela própria página).
Preencher à mão continua sendo o caminho principal.

1. Escolha o PDF do histórico (CAGR → Histórico Escolar) e/ou a
   declaração de disciplina isolada do CAPG. Dá para escolher os dois de
   uma vez.
2. O PDF é lido **no próprio navegador**, com o pdf.js 4.10 (baixado da
   CDN jsDelivr só na primeira vez que o botão é usado). O arquivo não é
   enviado a nenhum servidor: dá para conferir na aba Rede do navegador.
   Sem internet na primeira vez, o pdf.js não carrega e a página avisa.
3. Abre a janela de revisão, sempre com o aviso **"A leitura do PDF pode
   cometer erros. Confira antes de aplicar."**:
   - números: quantas na grade, optativas (h/a), para decidir, não contam;
   - avisos, como histórico de outro currículo, com o botão para abrir o
     currículo do histórico (a página recarrega; importe de novo);
   - **Marcar no fluxograma**: uma linha por caixa, com a equivalência
     visível (`DAS5412 ← DAS5411`), "já marcada" e "⚠ pré-requisito
     quebrado" quando for o caso. Desmarque o que não quiser;
   - **Optativas encontradas**: com tipo, h/a, motivo (rol, ênfase, pós) e
     a etiqueta "pós". Vão para a lista de optativas cursadas (a mesma do
     gaveta de ênfases e do painel da caixa) e somam nas caixas de
     optativa (as da pós também);
   - **Não reconhecidas**: o aluno escolhe optativa livre,
     profissionalizante ou "não conta" (a sugestão vem marcada no nome da
     opção). **Aplicar só funciona depois de decidir todas**;
   - **Em curso** e **Não contam** (reprovações, FI, ENADE): só para
     conferir, recolhidas.
4. **Aplicar** soma ao progresso atual (`Classificador.mesclar`): nada é
   desmarcado. *Substituir o progresso atual* (desmarcado por padrão)
   apaga o progresso deste currículo antes. Disciplina aprovada sem o
   pré-requisito marcado entra como pré-requisito quebrado, como no
   Ctrl+clique.

O código fica em `index.html`, no bloco "importar do PDF"; a leitura e as
regras estão em `historico.js` e `classificador.js`, com testes no Node.
A janela usa o currículo do arquivo aberto (`Curriculo.ler(extra.texto)`),
porque o `DADOS` embutido não tem o rol nem as equivalências. Um arquivo
carregado pelo botão *Carregar currículo…* também funciona, mas sem
ênfases.

## Lista de optativas cursadas

Clicar numa caixa de optativa (*Optativas Profissionalizantes*, *Livres*,
*Optativa Geral*) abre o painel de horas, agora com a lista das
disciplinas que formam essas horas (Parte A do plano).

- **Disciplinas cursadas**: código, nome, h/a e × para tirar. Mudanças na
  lista valem na hora; *Salvar* é só para as outras horas.
- **Adicionar**: digite o código ou o nome. A busca procura no rol de
  optativas do currículo aberto e nas ênfases (as sugestões aparecem
  enquanto digita). Se não achar, abre um cadastro à mão: código, nome,
  h/a (créditos × 18), tipo e "da pós".
- **Outras horas, sem detalhar**: o número que já existia. Quem só
  informou horas não perde nada: horas do bloco = outras horas + horas da
  lista que couberam nele.
- Ao adicionar uma disciplina num bloco que já tinha outras horas, o
  painel pergunta: "Você já tinha 72 h/a sem detalhar. Quer descontar
  delas?".
- **Pós**: entra com a etiqueta "pós" e soma como qualquer optativa.
  A mesma disciplina pela pós e pela graduação (`grad:` das ênfases)
  entra uma vez só.

Como a lista enche as caixas (`progresso.js`, `Progresso.horasOptativas`):

- as profissionalizantes enchem os blocos com "prof" no nome ou no id, na
  ordem das fases (`OPT_PROF8` antes de `OPT_PROF16`);
- as livres enchem os outros blocos (`OPT_LIVR`, `OPT_GERAL`);
- o que sobrar das profissionalizantes vai para os blocos livres;
- uma disciplina pode se dividir entre dois blocos ("72 de 108 h/a"); o
  que não couber em nenhum aparece como excedente e não conta;
- bloco cheio fica concluído; bloco que recebe horas da lista sem estar
  disponível ganha ⚠ (pré-requisito quebrado), como na importação.

*Exportar progresso* guarda em `optativas[].horas` só as outras horas e
acrescenta `horasDaLista` e `horasNoBloco`; a lista vai em
`optativasLista`. Um arquivo da versão 1 (sem lista) continua valendo o
bloco inteiro.

## Ênfases

A Portaria 01/2025/ECA criou 5 ênfases no curso de Engenharia de Controle
e Automação. Para ter uma, o estudante precisa de todas as obrigatórias
dela e de pelo menos 18 créditos em disciplinas dela (Art. 7º).

### A gaveta

- O botão **Ênfases** da barra de ferramentas (com os créditos da ênfase
  mais adiantada, `4/18`) abre e fecha uma gaveta à direita do
  fluxograma. O fluxograma continua com a altura toda. Em tela estreita
  (até 760 px) a gaveta fica por cima dele. × ou Esc fecham.
- Cada ênfase é um cartão com o nome, os créditos (de 18), uma barrinha,
  as obrigatórias feitas e o que falta. Clicar no cartão abre ou recolhe
  a lista de disciplinas dele (obrigatórias e optativas da ênfase). A
  ênfase completa ganha ✓ e a barra verde.
- **Cada disciplina é clicável** e marca ou desmarca à mão.
- Disciplinas da pós têm a etiqueta "pós". As que têm `grad:` contam
  também se o estudante cursou a equivalente da graduação, uma vez só.
- "?" no lugar dos créditos: a planilha não informa; a disciplina não
  soma.
- Disciplina que é uma caixa marcada no fluxograma aparece marcada e não
  dá para desmarcar aqui.
- Com a gaveta aberta, as caixas de optativa profissionalizante do
  fluxograma ganham borda tracejada roxa, para mostrar onde a ênfase entra.
- Marcar aqui põe a disciplina na lista de optativas cursadas, que soma
  nas caixas de optativa (veja *Lista de optativas cursadas*), inclusive
  as da pós.

### Onde fica salvo

| Chave do `localStorage` | Conteúdo |
|---|---|
| `fluxograma-eca:optativas-lista:v1` + sufixo do currículo | lista de disciplinas optativas cursadas: `{codigo, nome, ha, creditos, tipo, origem, semestre, fonte}` (o campo `validada` de versões anteriores é ignorado) (contrato na seção 4 do plano) |
| `fluxograma-eca:para-grade:v1` | para `grade.html`: disciplinas disponíveis no currículo aberto (com fase e quanto destravam), as já feitas e as optativas do rol ainda não cursadas. Só o fluxograma escreve |
| `fluxograma-eca:enfase-aba:v1` | ênfase expandida e se a gaveta está aberta (só visual) |
| `fluxograma-eca:enfases:v1` | último arquivo de ênfases baixado, para abrir sem rede |
| `fluxograma-eca:enfases-teste:v1` | `{arquivo, texto}`: prévia do editor de ênfases (*Ver no fluxograma*), usada no lugar do arquivo do site até *Voltar às oficiais* |
| `fluxograma-eca:enfases-rascunho:v1` | rascunho do editor de ênfases |

*Limpar progresso* também apaga a lista.

### De onde vêm os dados

- `../files/enfases/lista.txt` diz qual arquivo vale para cada currículo
  (`eca.txt | Nome | curriculos: a.txt, b.txt`). Currículo fora da lista
  não mostra o painel, nem um arquivo carregado pelo botão.
- `../files/enfases/eca.txt` tem as disciplinas, num bloco por ênfase:

  ```
  [Ênfase 1 | Controle e Otimização de Processos]
  DAS5131   | Controle Multivariável | creditos: 4 | obrigatoria
  DAS410066 | Controle Preditivo     | creditos: 2 | obrigatoria | grad: EAS5973
  EAS410002 | Controle para Sistemas Eletrônicos de Potência
  ```

  `creditos:` é opcional (sem ele, "?"); `obrigatoria` marca a
  obrigatória da ênfase; `grad:` é a disciplina da graduação que vale pela
  mesma (a da pós validada, ou a outra opção da linha da planilha).
- O arquivo foi gerado da planilha das ênfases do curso por
  `../ferramentas/extrair_enfases.py` (veja
  [`../ferramentas/README.md`](../ferramentas/README.md)). O topo do
  arquivo diz a versão da planilha e o que foi revisado à mão. Para
  mudanças pontuais, use o editor (seção seguinte): rodar o script de
  novo reescreve o arquivo inteiro e perde o que foi corrigido à mão.
- Para outro curso com ênfases: crie `files/enfases/<curso>.txt` no mesmo
  formato e uma linha em `lista.txt`.
- `../.github/testar_enfases.js` confere os arquivos (formato, currículos
  que existem, `grad:` que está no rol de optativas) no GitHub Actions.

### Editar as ênfases

**Editar**, no topo da gaveta, abre `enfases.html` com o arquivo de
ênfases do currículo aberto. O editor também abre outro arquivo do site
(*Arquivo do site*), um `.txt` do computador (*Abrir arquivo…*) ou começa
do zero (*Novo*). O trabalho fica num rascunho no navegador.

- Um cartão por ênfase: nome, ↑ ↓ para mudar a ordem (as ênfases são
  numeradas na ordem) e um resumo (disciplinas, obrigatórias, créditos
  possíveis contra os 18 exigidos).
- Cada disciplina: código, nome, créditos (vazio = "?"), *Obrigatória* e
  *Vale pela graduação* (o `grad:`), com a disciplina a que ele leva logo
  abaixo. A etiqueta "pós" aparece nos códigos de 6 ou 7 dígitos.
- *adicionar: código ou nome* copia uma disciplina de outra ênfase (com
  créditos e graduação) ou do rol de optativas dos currículos (créditos =
  h/a ÷ 18). Um código novo entra só com o código.
- Mudar o código de uma disciplina que está em outras ênfases oferece
  trocar lá também.
- **Problemas** (impedem a conferência do site de aceitar o arquivo):
  código fora do padrão ou repetido na ênfase, nome vazio, créditos
  inválidos, ênfase sem nome ou sem disciplinas, e `grad:` que não está no
  rol nem na grade dos currículos ligados em `lista.txt` (os mesmos que
  `testar_enfases.js` usa).
- **Avisos** (não impedem): disciplina sem créditos, ênfase sem
  obrigatórias ou que não soma 18 créditos, a mesma disciplina em duas
  ênfases com dados diferentes (*Usar estes dados lá também*), e
  disciplina da pós sem `grad:` quando o rol tem uma optativa de mesmo
  nome (*Usar EAS…*).
- **`grad:` fora do rol**: *Pôr no rol* acrescenta a optativa ao rol de
  optativas profissionalizantes dos currículos que não a têm (cartão
  *Entram no rol dos currículos*, com nome e h/a para conferir). Ao
  baixar, o editor gera também o `.txt` de cada currículo que mudou, com
  `Curriculo.acrescentarAoRol()`: uma linha nova por optativa, na ordem de
  código e na largura de colunas da seção; o resto do arquivo fica igual.
- **Ver no fluxograma** guarda as ênfases editadas no navegador e abre o
  fluxograma num currículo que as usa, com a gaveta aberta e o aviso
  "Prévia do editor de ênfases"; *Voltar às oficiais* desfaz.
- **Enviar…** baixa os arquivos e abre uma issue já preenchida (formulário
  em `../.github/ISSUE_TEMPLATE/atualizar-enfases.yml`) ou um e-mail.
  **Baixar** só baixa. Quem mantém o site troca os arquivos em
  `../files/` e faz push; o GitHub Actions confere tudo de novo.
- O arquivo sai pelo `Enfases.escrever()`: colunas de código e nome
  alinhadas em cada ênfase. Para os arquivos atuais,
  `escrever(ler(x))` é igual a `x` (conferido em `testar_enfases.js`).
  Comentários fora do topo do arquivo se perdem.

## Leitura do histórico e da declaração do CAPG

`historico.js` é a primeira peça da importação do PDF (Parte C do plano):
lê o texto. O classificador (Parte D) decide o que fazer com cada
disciplina, e o botão *Importar do PDF…* (Parte E, seção seguinte) junta
tudo na página.

- Recebe o **texto** do PDF, não o arquivo. Quem abrir o PDF (pdf.js, no
  navegador) passa os itens de cada página por
  `Historico.linhasDoPdfJs(itens)` e o resultado para `Historico.ler()`.
  O PDF não sai do navegador.
- Reconhece sozinho o documento: o "Histórico Síntese de Graduação" do
  CAGR ou a "Declaração" de disciplina isolada do CAPG.
- Devolve `{documento, curriculo, curso, registros, avisos}`. Cada
  registro tem `codigo, nome, semestre, nota, ha, creditos, frequencia,
  tipo, revalidada, situacao, origem` (o formato completo está no topo
  de `historico.js`).
- `situacao`: `aprovada` (graduação: FS e nota ≥ 6,0; pós: FS e nota ≥ 7),
  `reprovada`, `em curso` (sem nota no último semestre) ou `ignorada`
  (ENADE e outros códigos `ZZ`).
- **Não lê dados pessoais**: nome, CPF, RG, matrícula e nascimento ficam
  de fora do resultado (um teste confere).
- **Ordem do texto:** a ordem de leitura do PDF (a do pdf.js e a do
  `pdftotext -raw`). As quebras de linha não importam: o leitor vai
  palavra por palavra, e o código de cada disciplina fecha o registro. A
  ordem de layout (`pdftotext -layout`) não serve, porque o histórico tem
  duas colunas de semestres; nesse caso aparecem avisos.
- Conferido com os PDFs reais no navegador, com o pdf.js 4.10: as 38
  disciplinas do histórico e as 2 da declaração saem iguais ao
  `pdftotext -raw`.

### Classificador (`classificador.js`)

Parte D do plano. Recebe o que `historico.js` leu, o currículo aberto e
as ênfases, e devolve uma **proposta**; nada é gravado nem marcado.

```js
const p = Classificador.classificar([leituraHistorico, leituraCapg], curriculo, enfases, { curriculoAberto: '20241' });
const { estado, relatorio } = Classificador.mesclar(estadoAtual, p, curriculo, escolhas);
```

- `curriculo` precisa de `disciplinas`, `optativas` e `equivalencias`:
  use `Curriculo.ler(texto)` do arquivo aberto. **O `DADOS` embutido em
  `index.html` não tem o rol nem as equivalências** (vem de
  `gerar_dados.py`).
- Ordem de cada disciplina aprovada (seção 6 do plano): caixa da grade
  (pelo código ou por `[Equivalências]`) → rol de profissionalizantes →
  rol de livres → ênfase → pós (CAPG) → "não reconhecida".
- A proposta tem `caixas`, `optativas` (já no formato da lista de
  optativas do estado), `naoReconhecidas` (com `sugestao` e `porque`),
  `emCurso`, `ignoradas` (reprovadas e ENADE), `avisos` e `resumo`.
- Mesma disciplina mais de uma vez: vale a aprovação mais recente. Pós com
  `grad:` já aprovada no histórico: conta uma vez só.
- Histórico de outro currículo: liga pelas equivalências do aberto e
  avisa.
- `mesclar` **soma** ao estado (`{feitas, cursadas, quebradas, lista}`):
  não apaga nada, não repete, e aplicar duas vezes dá o mesmo resultado.
  Caixa marcada sem os pré-requisitos ou sem o "Pré CH" vira pré-requisito
  quebrado. Se já havia horas nas caixas de optativa e vieram optativas
  com nome, avisa para não contar duas vezes.
- `escolhas` vem da janela de revisão do *Importar do PDF…*:
  `{ignorar: [códigos], naoReconhecidas: {código: 'prof' | 'livre'}}`.
  Não reconhecida sem escolha não entra.

### Testes e dados de teste

- `../.github/testar_historico.js` usa os textos de
  `../.github/dados_teste/`: um histórico e uma declaração **anonimizados**
  (sem nome, documentos, matrícula, professores e códigos de
  autenticidade; notas trocadas por valores fictícios que mantêm aprovado
  ou reprovado). Nunca coloque um PDF ou texto com dados pessoais no
  repositório.
- Os casos cobertos: reprovou e depois passou, FI e depois aprovada,
  semestre revalidado, Pré-Cálculo sem tipo, ENADE, código antigo,
  optativa e extracurso, disciplina em curso, nome em duas linhas no
  CAPG, professor grudado no nome, duas disciplinas no mesmo período, as
  quebras de linha do pdf.js e documento desconhecido.
- Se a UFSC mudar o layout do documento: gere o texto com
  `pdftotext -raw -enc UTF-8 documento.pdf saida.txt`, anonimize como os
  arquivos de `dados_teste/` e acrescente um teste.

## Turmas do semestre (para a grade de horários)

`../files/turmas/<semestre>_<campus>.json` tem as turmas de um semestre
(vagas, horários, salas, professores), no formato do
[MatrUFSC](https://matrufsc.github.io/) com um campo a mais (as marcas do
CAGR, como `[Cancelada]` ou `*CURSO` de turma reservada). Vem da página
pública "Cadastro de Turmas" do CAGR, sem login:

```
python ferramentas/baixar_turmas.py                # semestre mais novo, Florianópolis
python ferramentas/baixar_turmas.py 20271 FLO JOI  # semestre e campi
```

Florianópolis leva uns 2 minutos (110 páginas, meio segundo entre elas).
O GitHub Actions (`../.github/workflows/turmas.yml`) roda isso sozinho todo
dia às 3h da manhã de Brasília (como o MatrUFSC, que roda de madrugada) e só faz commit se alguma
turma ou vaga mudou; uma leitura incompleta nunca substitui o arquivo bom.
Para rodar na hora: aba Actions > turmas > Run workflow. `../files/turmas/lista.txt` diz quais arquivos existem.

### Turmas da pós (PósAutomação)

As turmas da pós não estão no CAGR (só no CAPG, que pede login). A
PósAutomação publica o horário de cada bimestre em PDF em
<https://posautomacao.ufsc.br/calendarios-e-horarios/>.
`../ferramentas/baixar_pos.py` acha os PDFs do semestre nessa página, lê a
tabela (a coluna diz o dia; "[8h20 às 10h]" diz o horário) e grava
`../files/turmas/pos/<semestre>.json`, no mesmo formato, com a chave `POS`:

```
pip install pdfplumber
python ferramentas/baixar_pos.py          # semestre mais novo publicado
python ferramentas/baixar_pos.py 20271
```

- Disciplina bimestral (`*` no PDF): o horário leva `b1` ou `b2`
  (`2.0820-2b1 / PosAuto-PosAuto 1`). Duas de bimestres diferentes não chocam.
- Semestral (`**`): horário normal, choca com tudo.
- O PDF não traz vagas nem créditos: vagas ficam 0 (a grade mostra "vagas:
  CAPG" e não as tira com "só turmas com vaga") e as horas-aula são estimadas
  pelas aulas por semana (metade, se bimestral).
- Antes de gravar, o script confere códigos, horários e um mínimo de 8
  disciplinas por PDF. Se algo não bater (o PDF mudou de formato), sai com
  erro e não grava nada. Corrige erros de digitação já vistos
  (`DAS4100113` = DAS410113, `DAS 410074`, `[15h10 16h50]` sem o "às").

Não roda sozinho: aba Actions > turmas-pos > Run workflow
(`../.github/workflows/turmas-pos.yml`), quando sair o horário de um
semestre novo. A página de grade junta essas turmas às do CAGR (só
Florianópolis), com a etiqueta "pós".

## Atualizar os dados padrão

Os dados embutidos vêm de:

| Fonte | Conteúdo |
|---|---|
| `../files/disciplinas.txt` | disciplinas, pré-requisitos, horas-aula e grupos |
| `../files/linhas.json` | posição de cada caixa e linhas (calculadas por `gerar_linhas.js`, com `roteador.js`) |

Depois de mudar o currículo (da raiz do repositório):

```bash
node web/gerar_linhas.js    # só recalcula se as posições, os pré-requisitos ou o roteador mudaram
python3 web/gerar_dados.py
```

O script reescreve o bloco entre `/*DADOS-INICIO*/` e `/*DADOS-FIM*/` em
`index.html` e confere que existe exatamente uma linha por pré-requisito.
Se `../files/linhas.json` estiver desatualizado (posições ou
pré-requisitos mudaram e `gerar_linhas.js` não rodou), o script avisa e
para. `gerar_linhas.js --forcar` recalcula mesmo sem mudança; o resultado
é sempre o mesmo, byte a byte, ao que o app Qt gravava.

As coordenadas da página são as mesmas da grade de `curriculo.js` (as do
container do app Qt original), sem conversão: o `<svg>` usa esse sistema,
e o zoom só muda o `viewBox`, a "câmera".
