# Plano: optativas, ênfases e importação do histórico

Plano de trabalho para Alison e Netto. Diz o que construir, em que ordem,
quem pega cada parte e o que precisa estar pronto para dar a parte por
encerrada. Atualizado depois do commit `31d9bab` (importar/exportar
progresso).

> **Situação (dez/2026): todas as partes (A a F) foram feitas** na branch
> `feat/curriculo-optativas`. O que mudou em relação ao texto abaixo,
> depois de testar com o aluno:
>
> - o painel de ênfases não fica embaixo do fluxograma: virou uma
>   **gaveta à direita**, aberta pelo botão *Ênfases* da barra, com um
>   cartão por ênfase (o fluxograma mantém a altura toda);
> - a disciplina da pós **soma direto** nas caixas de optativa, sem esperar
>   a validação ("Pós · validar" saiu); o campo `validada` é ignorado;
> - `mesclar` ficou em `web/classificador.js`, não em `progresso.js`.
>
> Como usar e como cada parte funciona: [`web/README.md`](../web/README.md).

## 0. O que já existe (dez/2026)

Já está no `master` e o plano parte daqui:

| Recurso | Onde | Estado salvo |
|---|---|---|
| Marcar disciplinas concluídas (clique, cascata ao desmarcar) | `web/index.html` | `fluxograma-eca:concluidas:v1` + sufixo → `['DAS_5334', ...]` |
| Horas parciais das optativas: painel em créditos ou h/a, 1 crédito = 18 h/a (`HA_CREDITO`) | `web/index.html` | `fluxograma-eca:optativas:v1` + sufixo → `{OPT_PROF8: 72, ...}` |
| Quebra de pré-requisito (Ctrl+clique, botão direito, toque longo) | `web/index.html` | `fluxograma-eca:quebras:v1` + sufixo → `['DAS_5105', ...]` |
| Exportar e importar progresso em `.json` (`formato: "fluxograma-progresso"`, `versao: 1`) | `web/index.html` | — |
| Códigos antigos convertidos ao abrir (`MIGRAR`: `DAS_5411 → DAS_5412` etc.) | `web/index.html` | — |

O "sufixo" é `extra.chaveProgresso`: separa o progresso de cada currículo.

## 1. A ideia em uma frase

O aluno marca **à mão** o que já cursou: obrigatórias, optativas e
disciplinas da pós. O fluxograma mostra as horas de optativa e o
progresso em cada ênfase. A leitura do PDF (histórico do CAGR e
declaração do CAPG) é só um **atalho discreto** que preenche a mesma
marcação, sempre com revisão e com o aviso de que pode errar.

## 2. Princípios

- **Marcação manual é o caminho principal.** Tudo o que a importação faz
  também precisa ser possível à mão, e o resultado é o mesmo estado salvo.
- **A importação é discreta.** Fica num botão pequeno ("Importar do PDF"),
  nunca no centro da tela. A janela de revisão mostra sempre o aviso:
  "A leitura do PDF pode cometer erros. Confira antes de aplicar."
- **Nada sai do navegador.** O PDF é lido no próprio navegador. Sem
  servidor, sem login no CAGR.
- **Dados pessoais nunca entram no repositório.** O histórico tem CPF, RG
  e data de nascimento. Os testes usam só texto anonimizado: códigos,
  notas, frequência e semestres.
- **Fonte oficial primeiro.** Rol de optativas e equivalências vêm do PDF
  do currículo no CAGR; ênfases vêm da Portaria 01/2025/ECA e da planilha
  do curso.

## 3. Telas

### 3.1 Fluxograma (já existe)

- Clique numa caixa marca ou desmarca a disciplina (como hoje).
- As caixas de optativa já mostram as horas parciais com uma barrinha, e
  o clique abre o painel de horas (feito pelo Netto).

### 3.2 Painel de horas da optativa → com lista de disciplinas (extensão)

O painel atual guarda só um número de horas por bloco. A extensão
acrescenta, no mesmo painel, a lista das disciplinas que formam essas
horas. O número continua existindo, agora como **"outras horas, sem
detalhar"**.

- Horas do bloco = soma das disciplinas da lista + outras horas.
  Assim, quem já informou só o número não perde nada.
- Lista: código, nome, horas, tipo (profissionalizante ou livre) e
  origem (graduação ou pós).
- **Adicionar disciplina:** busca por código ou nome no rol do currículo
  (profissionalizantes e livres) e na lista das ênfases. Se não achar,
  aceita cadastro livre: código, nome, h/a ou créditos e tipo.
- Disciplina da pós tem a marca **"Pós · validar"** até o aluno dizer que
  ela já foi validada na graduação (caixa de seleção na própria linha).
- As disciplinas de profissionalizante enchem primeiro `OPT_PROF8`
  (144 h/a) e depois `OPT_PROF16` (288 h/a). As livres enchem `OPT_LIVR`
  (36 h/a).
- Só soma nas horas do curso o que é da graduação ou da pós já validada.
  A pós ainda não validada aparece na lista, mas separada ("a validar").
- Se o aluno adicionar disciplinas e já tiver "outras horas", o painel
  avisa: "Você já tinha 72 h/a sem detalhar. Quer descontar delas?".

### 3.3 Painel de ênfases (novo, embaixo do fluxograma)

- Uma aba por ênfase (5 abas). Em cada uma:
  - barra de créditos aprovados na ênfase, de 18;
  - contador de obrigatórias da ênfase, de 3;
  - duas colunas: obrigatórias e optativas da ênfase.
- **Cada disciplina da lista é clicável** e marca ou desmarca à mão,
  como no fluxograma. Marcar aqui adiciona a disciplina na lista do
  painel de horas (3.2), e vice-versa: é um só estado.
- Ao escolher uma aba, as caixas de optativa do fluxograma ganham
  destaque, para mostrar onde a ênfase entra.
- Disciplinas sem créditos na planilha aparecem com "?" e não somam.

### 3.4 Importar do PDF (discreta)

- Botão pequeno "Importar do PDF…", ao lado de "Exportar progresso" e
  "Importar progresso…" (mesmo estilo discreto). Aceita o histórico do
  CAGR e a declaração de disciplina isolada do CAPG (o leitor reconhece
  qual é).
- Não confundir com "Importar progresso…", que lê o `.json` exportado
  pela própria página. Os dois botões ficam juntos, com textos claros.
- Abre a janela de revisão (concept art aprovada na conversa):
  - aviso fixo: "A leitura do PDF pode cometer erros. Confira antes de
    aplicar.";
  - aviso de currículo diferente (o histórico diz `Currículo: 1991/1`) com
    botão para trocar;
  - números: na grade, optativas (h/a), não contam, para decidir;
  - marcadas no fluxograma, com a equivalência visível
    (`DAS5412 ← DAS5411`);
  - optativas encontradas, com tipo e origem;
  - não reconhecidas: o aluno escolhe livre, profissionalizante ou não
    conta (o botão Aplicar só funciona depois disso);
  - não contam: reprovações, FI, ENADE (só para conferir).
- **Aplicar** só soma ao que já está marcado. Substituir tudo é uma opção
  desmarcada por padrão.
- Disciplina aprovada no histórico cujo pré-requisito não está marcado
  entra como **pré-requisito quebrado** (o recurso que já existe), porque
  o histórico prova que ela foi cursada.

## 4. Estado salvo (contrato entre as partes)

Combinar isto antes de qualquer código (Parte 0). As chaves que já
existem (seção 0) **não mudam de formato**: quem já usa o site não perde
o progresso. Entram duas chaves novas.

```js
// localStorage, por currículo (mesmo sufixo das chaves da seção 0)
// já existem, sem mudança:
//   'fluxograma-eca:concluidas:v1' + sufixo -> ['DAS_5334', ...]
//   'fluxograma-eca:optativas:v1'  + sufixo -> {OPT_PROF8: 72, ...}  ("outras horas, sem detalhar")
//   'fluxograma-eca:quebras:v1'    + sufixo -> ['DAS_5105', ...]
// novas:
//   'fluxograma-eca:optativas-lista:v1' + sufixo -> lista abaixo
//   'fluxograma-eca:enfase-aba:v1'               -> número da aba aberta (só visual)
[
  {
    codigo: 'DAS410066',          // como aparece no documento
    nome: 'Controle Preditivo',
    ha: 36,                       // h/a na graduação
    creditos: 2,                  // quando a fonte der créditos (pós, ênfases)
    tipo: 'prof',                 // 'prof' | 'livre'
    origem: 'pos',                // 'grad' | 'pos'
    validada: false,              // só para origem 'pos'
    semestre: '2025/1',           // opcional
    fonte: 'manual'               // 'manual' | 'historico' | 'capg'
  }
]
```

- Funções num módulo novo `web/progresso.js` (ES5, como `curriculo.js`,
  para rodar nos testes do Node):
  - `horasOptativas(lista, outras, curriculo)` → horas por bloco `OPT_*`;
  - `progressoEnfase(lista, feitas, enfase)` → créditos, obrigatórias
    feitas e se a ênfase está completa;
  - `mesclar(estadoAtual, proposta)` → usado pela importação do PDF.
- O `MIGRAR` de `index.html` continua valendo.
- **Exportar progresso** passa para `versao: 2` e ganha o campo
  `optativasLista`. **Importar progresso** continua lendo a `versao: 1`
  (sem lista).

## 5. Dados novos

### 5.1 No `.txt` do currículo (seções opcionais)

```
[Optativas Profissionalizantes]
DAS5131 | Controle Multivariável | ha: 72 | pre: DAS5120
EAS5973 | Controle Preditivo     | ha: 36

[Optativas Livres]
LSB7244 | Língua Brasileira de Sinais - Libras I | ha: 72

[Equivalências]
DAS5411 = DAS_5412
DAS5312 = DAS_5320
EAS5948 = DAS5948
```

- Lidas por `curriculo.js` e editáveis no `editor.html`.
- Um script `ferramentas/extrair_curriculo.py` gera essas seções a partir
  do PDF do currículo do CAGR
  (`https://cagr.sistemas.ufsc.br/relatorios/curriculoCurso?curso=220&curriculo=20241`),
  usando `pdftotext`. O ECA 20241 tem 76 códigos no rol de
  profissionalizantes e poucos no de livres.

### 5.2 Ênfases: `files/enfases/eca.txt`

```
# Portaria 01/2025/ECA, planilha V4 de 16/09/2026.
# Regra (Art. 7º): todas as obrigatórias da ênfase e >= 18 créditos.
[Ênfase 1 | Controle e Otimização de Processos]
DAS5131   | Controle Multivariável | creditos: 4 | obrigatoria
DAS410066 | Controle Preditivo     | creditos: 2 | obrigatoria | grad: EAS5973
DAS410067 | Controle Robusto       | creditos: 2 | grad: EAS5974
```

- `grad:` liga a disciplina da pós à equivalente da graduação, para não
  contar duas vezes depois da validação.
- Gerado da planilha por `ferramentas/extrair_enfases.py` (exporta o
  Google Sheets em xlsx). Revisar à mão: 7 disciplinas estão sem créditos
  na planilha, e a linha `INE410121 / INE5443` é uma alternativa.

## 6. Regras

| Situação | Graduação (histórico) | Pós (CAPG) |
|---|---|---|
| Aprovada | FS e nota ≥ 6,0 | FS e nota ≥ 7,0 |
| Carga | h/a no próprio documento | créditos × 18 h/a (a confirmar) |
| Tipo | coluna Tipo: `Ob`, `Op`, `Ex` | sempre optativa profissionalizante |

- **Ordem de classificação de cada disciplina aprovada:**
  1. está na grade (direto ou por `[Equivalências]`): marca a caixa;
  2. está no rol de profissionalizantes: optativa `prof`;
  3. está no rol de livres: optativa `livre`;
  4. está na lista de alguma ênfase: optativa `prof`, origem `pos`;
  5. nenhum dos anteriores: "não reconhecida", o aluno decide.
- O tipo do histórico (`Op`, `Ex`) ajuda a sugerir, mas não decide
  sozinho: `Op` sem estar no rol vira "não reconhecida" com sugestão.
- Mesma disciplina mais de uma vez: vale a aprovação.
- Ignorar sempre: códigos `ZZ` (ENADE), FI, nota abaixo do mínimo,
  disciplina sem nota (em curso). As em curso ficam guardadas para o
  montador de grade, sem marcar nada.
- Pós com `grad:` que já aparece aprovada no histórico: conta uma vez só,
  como validada.
- Ênfase completa: todas as obrigatórias dela aprovadas e ≥ 18 créditos
  em disciplinas dela (Art. 7º). Disciplina de pós conta para a ênfase
  mesmo sem validação.

## 7. Leitura dos PDFs

- Biblioteca: pdf.js (Mozilla, licença Apache-2.0), copiada para
  `web/vendor/` para funcionar sem rede.
- **Ler os textos na ordem do PDF, não pela posição na página.** O
  histórico tem duas colunas, e pela posição as notas do semestre
  revalidado desalinham das disciplinas. Na ordem do PDF, cada
  disciplina sai como um bloco: nome e h/a; nota, frequência e tipo;
  código (e `Rv` se revalidada).
- Os dois documentos são do JasperReports. O leitor reconhece qual é
  pelo título: "HISTÓRICO SÍNTESE DE GRADUAÇÃO" ou "DECLARAÇÃO ... disciplina
  isolada".
- Histórico: ler `Currículo: AAAA/S`, `Curso: 220`, e cada
  `Semestre AAAA/S`. Código: `[A-Z]{3}\d{4}`.
- CAPG: ler `Período Letivo: AAAA/S`. Código: `[A-Z]{3}\d{6}`. Pular a
  ementa e a bibliografia que vêm depois de cada disciplina.
- O leitor (`web/historico.js`) recebe **texto**, não o PDF. Assim os
  testes rodam no Node, sem pdf.js.

## 8. Partes

| Parte | O que entrega | Quem | Depende de |
|---|---|---|---|
| 0 | Contrato do estado (seção 4) combinado e `web/progresso.js` vazio com as assinaturas | Juntos | — |
| A | Lista de disciplinas no painel de horas (3.2), sobre o painel que já existe | Netto | 0 |
| B | Seções novas do currículo (5.1), leitura no `curriculo.js` e no editor, script de extração, ECA 19911 e 20241 preenchidos | Alison | 0 |
| F | Painel de ênfases (3.3), `files/enfases/eca.txt` e script da planilha | Alison | 0, B |
| C | Leitor de texto do histórico e do CAPG (`web/historico.js`) com testes | Netto ou Alison | 0 |
| D | Classificador (seção 6): registros + currículo + ênfases → proposta de estado | Quem fez C | B, C, F |
| E | Botão discreto e janela de revisão (3.4), com pdf.js | Netto | A, D |

- **Ordem:** 0 → A e B em paralelo → F → C → D → E. O manual (A, B, F)
  fica pronto e útil antes de qualquer PDF.
- Cada parte é um PR pequeno para o `master`, revisado pelo outro.

### Pronto quando

- **A:** dá para adicionar, editar e remover disciplinas no painel de
  horas; as caixas `OPT_*` somam lista + outras horas; um progresso
  antigo (só com o número) abre igual; exportar e importar levam a lista;
  recarregar a página mantém tudo.
- **B:** `curriculo.js` lê as três seções novas; o editor mostra e grava;
  `verificar_curriculos.js` aponta código repetido ou equivalência para
  disciplina que não existe.
- **F:** as 5 abas aparecem; marcar à mão uma disciplina da ênfase muda a
  barra e o contador; a mesma marcação aparece no painel de horas.
- **C:** testes no Node com o texto anonimizado dos dois PDFs de exemplo;
  todos os registros reconhecidos, inclusive o semestre revalidado.
- **D:** testes com os casos da seção 9.
- **E:** o aviso "pode cometer erros" aparece sempre; nada é aplicado sem
  revisão; o PDF não sai do navegador (conferir na aba Rede do navegador).

## 9. Casos que os testes precisam cobrir

- Reprovou (nota 0,0 com FS) e depois passou.
- FI e depois aprovada.
- Código de currículo antigo (`DAS5411`, `DAS5312`).
- Semestre revalidado (`Rv`) e disciplina revalidada sem tipo
  (Pré-Cálculo, `MTM3100`).
- `ZZD0082 ENADE`.
- Disciplina de pós aprovada no CAPG e a mesma já validada no histórico
  (contar uma vez).
- Currículo do histórico diferente do aberto.
- Disciplina em curso (sem nota).
- Aprovada sem o pré-requisito marcado (vira pré-requisito quebrado).
- Progresso antigo com só "outras horas" e importação que traz a lista
  (não somar duas vezes sem avisar).
- Nome de disciplina quebrado em duas linhas.

## 10. Perguntas para a coordenação

- Na pós, 1 crédito vale quantas h/a na graduação? (Supomos 18 h/a.)
- Horas de profissionalizante acima de 432 h/a contam como optativa livre?
- Aluno da graduação pode se matricular como isolado em qualquer
  disciplina da pós das ênfases, ou só nas da lista?

## 11. De onde vêm os dados e como trocar

Regra geral: **o site nunca lê a fonte original direto.** Ele lê um
arquivo nosso, no repositório, ou passa por um adaptador nosso. Assim,
se a UFSC mudar uma planilha ou um site mudar de formato, conserta-se num
lugar só, sem mexer nas telas.

| Dado | Fonte original | O que o site lê | Como trocar ou atualizar |
|---|---|---|---|
| Currículo (fases, pré-requisitos) | PDF do currículo no CAGR | `files/curriculos/*.txt`, listados em `files/curriculos/lista.txt` | Editar o `.txt` (à mão ou no `editor.html`) e abrir um PR |
| Rol de optativas e equivalências | Mesmo PDF do currículo | Seções `[Optativas ...]` e `[Equivalências]` do mesmo `.txt` | Rodar `ferramentas/extrair_curriculo.py` ou editar à mão |
| Ênfases | Planilha do curso + Portaria 01/2025/ECA | `files/enfases/*.txt`, listados em `files/enfases/lista.txt` | Rodar `ferramentas/extrair_enfases.py` ou editar à mão |
| Pós → graduação (para não contar duas vezes) | Portaria (Art. 3º) e currículo | Campo `grad:` em `files/enfases/*.txt` | Editar à mão |
| Turmas da graduação (montador de grade, depois) | JSON do MatrUFSC, que lê o CAGR todo dia | Endereço e adaptador em `web/fontes.js` | Trocar o endereço ou escrever outro adaptador |
| Turmas da pós (montador de grade, depois) | PDF de horários por bimestre do PosAutomação | `files/pos/*.txt` | Transcrever à mão a cada bimestre |

### 11.1 Cabeçalho de origem

Todo arquivo de dados começa com comentários que dizem de onde veio,
qual versão e quando. Exemplo:

```
# Fonte: planilha das ênfases do curso ECA (V4, aprovada em 16/09/2026)
#   https://docs.google.com/spreadsheets/d/14iL22DXqJFoTYjM_VhJO-B-F_flkfd6NkeOVFhQTes4
# Norma: Portaria 01/2025/ECA
# Gerado por ferramentas/extrair_enfases.py em 2026-12-09; revisado à mão.
```

O editor já guarda os comentários do topo (`cabecalho` em `curriculo.js`),
então esse cabeçalho não se perde ao editar pelo formulário.

### 11.2 Listas de arquivos

Mesmo padrão de `files/curriculos/lista.txt`: uma linha por arquivo, o
primeiro é o padrão.

```
# files/enfases/lista.txt
eca.txt | Engenharia de Controle e Automação | curriculos: engenharia_de_controle_e_automacao_19911.txt, engenharia_de_controle_e_automacao_20241.txt
```

O campo `curriculos:` diz para quais currículos o painel de ênfases
aparece. Currículo sem ênfase não mostra o painel.

### 11.3 Adaptador de turmas (`web/fontes.js`)

```js
var Fontes = {
  turmas: {
    // {ano}, {semestre} (ex.: 20271) e {campus} (FLO, JOI, CBS, ARA, BLN)
    endereco: 'https://matrufsc.github.io/data/{ano}/{semestre}-{campus}.json',
    indice: 'https://matrufsc.github.io/data/index.json',
    // converte o JSON da fonte para o formato interno:
    // [{codigo, nome, turma, ha, vagas, ocupadas, professores: [],
    //   horarios: [{dia: 2..7, inicio: '1010', aulas: 2, sala: 'CTC-CTC208'}]}]
    adaptar: function (json) { /* ... */ }
  }
};
```

- Formato de horário do CAGR: `"5.1010-2 / CTC-CTC208"` = dia 5
  (quinta), 10h10, 2 aulas seguidas, sala CTC-CTC208.
- O resto do site só conhece o formato interno. Trocar de fonte é mudar
  `endereco` e `adaptar`.
- Plano B, se o MatrUFSC sair do ar: um robô no GitHub Actions que lê o
  Cadastro de Turmas público do CAGR e grava o JSON em `files/turmas/`;
  aí `endereco` passa a apontar para o nosso arquivo.
- Disciplinas DAS e EAS: o departamento está migrando os códigos
  (`DAS5142` → `EAS5142` em 2027/1). O adaptador não resolve isso; quem
  resolve é a seção `[Equivalências]` do currículo.

### 11.4 Documentação de cada mudança

- Todo PR que mexe em formato de arquivo ou em estado salvo atualiza,
  no mesmo PR:
  - o comentário de formato no topo do arquivo de dados;
  - `web/README.md` (o que a página faz e as chaves do `localStorage`);
  - `README.md`, se mudar algo que o aluno vê;
  - este plano, marcando a parte como feita.
- Chave nova no `localStorage` sempre com `:v1` no nome. Mudou o formato,
  sobe para `:v2` e escreve a migração da `:v1`.

## 12. Fontes

- Currículo do curso (PDF): `https://cagr.sistemas.ufsc.br/relatorios/curriculoCurso?curso=220&curriculo=20241`
- Ênfases: `https://automacao.ufsc.br/optativas-profissionalizantes/`
- Portaria 01/2025/ECA: `https://automacao.ufsc.br/files/2021/06/Portaria_01_2025_ECA_-_Enfases_assinado.pdf`
- Planilha das ênfases: `https://docs.google.com/spreadsheets/d/14iL22DXqJFoTYjM_VhJO-B-F_flkfd6NkeOVFhQTes4`
- Turmas da graduação (para o montador de grade, depois):
  `https://matrufsc.github.io/data/index.json`
