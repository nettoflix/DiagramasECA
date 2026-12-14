# Plano: fluxograma para todos os cursos da UFSC

Plano de trabalho para levar o fluxograma, hoje feito à mão para 4
currículos, a todos os cursos de graduação da UFSC. Diz o que muda no site,
como pegar e ler os PDFs do CAGR e em que ordem fazer. Escrito em dez/2026,
depois de ler uma amostra de 61 cursos.

Fica de fora, por enquanto: detectar currículo novo sozinho, outros campi
na grade horária e outras universidades (ver a seção 10).

> **Situação (14/12/2026):** as partes D e E (primeira versão) estão feitas:
> `ferramentas/baixar_curriculos.py` achou **177 cursos** no CAGR (códigos 1
> a 1999) e gerou **198 currículos** (um por habilitação) em
> `files/ufsc/curriculos/`. Todos abrem no leitor do site
> (`ferramentas/conferir_gerados.js`, nota média 77/100). O ECA gerado bate
> com o feito à mão em 46 de 51 caixas. Ainda não estão na lista do site.
> 109 dos 177 têm currículo de 2015 para cá; os outros são cursos antigos
> ou extintos (Magister, Letras 1998, ciclos básicos...).

### O que está fixo no código hoje

| O quê | Onde | Impede outros cursos? |
|---|---|---|
| `pre:` só com "e" (lista) | `curriculo.js`, `index.html`, `grade.js`, `classificador.js`, `corredores.js` | Em parte: o "ou" vira comentário (parte A) |
| Escolha de blocos e habilitação não existem | `curriculo.js`, `index.html` | Em parte: Psicologia e afins (parte C) |
| `linha:` à mão; sem ela, as caixas só empilham | `curriculo.js` (`montarGrade`) | Não, mas fica feio (parte B) |
| Ligações prontas só para o currículo padrão | `gerar_linhas.js` | Não: os outros calculam no navegador (~10 s) |
| Lista sem busca, lida de `files/curriculos/lista.txt` | `index.html` | Não, mas 198 itens num `<select>` não dá |
| Nome padrão "Engenharia de Controle e Automação (2024)" quando a lista falha | `index.html` | Não |
| Título "Fluxograma ECA" na grade horária; regra da Portaria ECA nas ênfases | `grade.html`, `index.html` | Não (só texto) |
| `MIGRAR` com códigos antigos do ECA | `index.html` | Não (só troca código que não existe no currículo aberto) |
| 1 crédito = 18 h/a; código de disciplina `AAA9999` | vários | Não na UFSC; sim para outras universidades |
| Chaves `fluxograma-eca:` no `localStorage` | todos | Não (é só o prefixo; mudar apagaria o progresso) |

## 1. A ideia em uma frase

Um script baixa o currículo vigente de cada curso no CAGR e gera o `.txt`
sem posição nenhuma. O site calcula sozinho onde cada caixa fica e
desenha as ligações. Quem revisar um curso só corrige o que o automático
errou.

## 2. De onde vêm os dados

O CAGR tem um relatório público, sem login, com o currículo em PDF:

```
https://cagr.sistemas.ufsc.br/relatorios/curriculoCurso?curso=220
https://cagr.sistemas.ufsc.br/relatorios/curriculoCurso?curso=220&curriculo=20241
```

- **Sem `curriculo`**, devolve o currículo **vigente** do curso.
  O cabeçalho do PDF diz o curso, o código do currículo e a habilitação.
- **Código de curso que não existe** devolve uma resposta vazia (0 bytes).
  Então dá para varrer os códigos e montar a lista de todos os cursos.
- **Currículo antigo**: com `curriculo=`, como o ECA 19911 que já temos.
- O PDF passa por `pdftotext -table` (Xpdf 4), como no
  `ferramentas/extrair_curriculo.py` de hoje.

Não existe um "fluxograma oficial" em PDF para todos os cursos: alguns
cursos publicam um desenho no site deles, cada um de um jeito. A fonte
igual para todos é o currículo do CAGR, e o desenho sai dele.

## 3. Princípios

- **Dado oficial, sem digitação.** Fases, h/a, pré-requisitos e optativas
  saem do PDF. O que o script não decide sozinho vira aviso, nunca chute
  calado.
- **Posição calculada.** A `linha:` de cada caixa passa a ser opcional:
  sem ela, o site calcula. Com ela (feita à mão), vale a mão.
- **Selo em cada currículo:** `automatico` (ninguém conferiu) ou
  `revisado`. O site mostra o selo. Assim publicamos todos os cursos sem
  esperar a revisão de cada um.
- **Quem já usa não perde nada.** O progresso salvo usa o nome do arquivo
  do currículo (`extra.chaveProgresso`). Os 4 arquivos de hoje mantêm o
  nome, ou ganham uma tabela de migração.
- **Tudo no navegador**, como hoje. O que é pesado (as ligações) é
  calculado antes, no GitHub, e salvo junto.

## 4. O que os PDFs têm de diferente

Amostra: 61 cursos (códigos 100 a 335).

| Caso | Quantos | Exemplo | O formato de hoje aceita? |
|---|---|---|---|
| Nome da fase varia: "Fase 07", "7ª Fase", "7° Semestre" | quase todos | Direito, Psicologia | Só precisa normalizar no extrator |
| Várias habilitações no mesmo PDF | 12 de 61 | Matemática, História, Psicologia, Química (7) | Não |
| Pré-requisito com "ou" e parênteses | 108 disciplinas | Enfermagem: `(INT5204 eh (INT5203 ou ...))` | Não: `pre:` é só "e" |
| Escolher N de M blocos | Psicologia, outras | 2 de 4 ênfases | Não: hoje as 4 contam nas horas |
| Pré-requisito por carga horária ("3200 h/a") | dezenas | Direito | Sim (`preCH:`) |
| Rol de optativas com mínimo de horas | 33 PDFs | "Disciplinas Optativas" | Sim |
| Horas sem disciplina (atividades complementares, extensão) | 7+ | Enfermagem | Sim, como caixa de optativa |
| Texto solto com regra ("o aluno deve cursar na 8ª fase...") | Psicologia | | Não: vira comentário e aviso |

### Como as habilitações aparecem no PDF

O PDF é dividido em blocos, cada um com o cabeçalho "Habilitação: ...".
Em Matemática (218): um bloco "Bacharelado e Licenciatura" (o núcleo
comum, com as fases e as optativas), depois um bloco "Bacharelado" e um
"Licenciatura", cada um com o que é só dele.

Regra proposta: **um `.txt` por habilitação final**
(= núcleo comum + o bloco dela). Na lista do site aparecem
"Matemática – Bacharelado" e "Matemática – Licenciatura". Quando o nome
de um bloco junta outros ("X e Y"), o extrator o trata como núcleo comum
e avisa, para alguém conferir.

## 5. O modelo: três camadas

1. **Currículo (o que o curso exige):** o `.txt`. Sai do PDF, sem posição.
2. **Posição (onde cada caixa fica):** calculada (seção 7). A `linha:`
   escrita à mão tem prioridade.
3. **Desenho:** o `roteador.js` de hoje traça as ligações, sem mudar.

Hoje as camadas 1 e 2 estão misturadas: a `linha:` é obrigatória na
prática, e é por isso que cada curso dá trabalho.

## 6. Mudanças no formato do `.txt`

Tudo o que existe continua valendo. Os acréscimos são opcionais.

### 6.1 Cabeçalho do curso

Hoje esses dados ficam só em comentário. Passam a ser lidos:

```
[Curso]
instituicao: UFSC
curso: 218
curriculo: 19911
habilitacao: Licenciatura em Matemática
fonte: https://cagr.sistemas.ufsc.br/relatorios/curriculoCurso?curso=218&curriculo=19911
situacao: automatico        # ou: revisado
```

### 6.2 Pré-requisito com "ou"

```
pre: DAS5102, MTM3110                       # como hoje: os dois ("e")
pre: (INT5204 e INT5203) ou INT5205         # novo: expressão
```

- A vírgula continua sendo "e". `ou`, `e` e parênteses são novos.
- No desenho, cada código citado vira uma ligação. Ligação que vem de um
  "ou" fica **tracejada**.
- "Disponível" passa a avaliar a expressão.

### 6.3 Escolha de blocos

```
[Escolha | 1ª ênfase | escolher: 1]
A | Processos Clínicos e Atenção em Saúde | PSI7701, PSI7013, PSI7801, PSI7023
B | Processos Psicossociais               | PSI7702, PSI7014, PSI7802, PSI7024
...
```

- As disciplinas continuam nas fases. A seção só diz quais andam juntas.
- O aluno escolhe o bloco num seletor na gaveta. Os blocos não escolhidos
  ficam esmaecidos e **não contam** nas horas obrigatórias. Isso corrige
  o total da Psicologia, que hoje soma as 4 ênfases.
- Regra entre escolhas ("a 2ª ênfase não pode repetir a 1ª") fica como
  aviso, não como bloqueio, na primeira versão.

### 6.4 Disciplina sem fase

`[Fase 0]` ou `[Sem fase]`: coluna à parte, à direita. Hoje casos assim
(Ações de Extensão no ECA) são postos numa fase qualquer à mão.

## 7. Posição automática

Cada fase é uma coluna; falta escolher a **linha** de cada caixa.

1. Ordem inicial: fase 1 na ordem do PDF.
2. Fase a fase, cada caixa vai para perto da média das linhas dos seus
   pré-requisitos (método das baricentros, o usado em desenho de grafos
   por camadas).
3. Cadeias de uma ligação só (A → B → C, como Cálculo 1 → 2 → 3) ficam
   na **mesma linha**, para a ligação sair reta.
4. Blocos de escolha ocupam faixas fixas, iguais em todas as fases (como
   a Psicologia já faz à mão).
5. Algumas passadas de ida e volta trocando caixas vizinhas para cruzar
   menos ligações.
6. `linha:` escrita à mão fixa a caixa; o resto se arranja em volta.

**Como saber se ficou bom:** a ECA e a Psicologia já têm posição feita à
mão. O automático é medido contra elas pelo número de cruzamentos e de
dobras das ligações. Não precisa ser igual; não pode ser muito pior.

## 8. O que muda no site

| Arquivo | Mudança |
|---|---|
| `web/curriculo.js` | Lê `[Curso]`, `[Escolha]`, `[Sem fase]` e `pre:` com expressão; calcula a posição quando falta `linha:` |
| `web/roteador.js` | Ligação de "ou" marcada (para o tracejado); de resto, igual |
| `web/index.html` | "Disponível" avalia a expressão; horas contam só os blocos escolhidos; seletor de bloco; selo `automatico`/`revisado`; ligação tracejada |
| `web/index.html` (lista) | Lista com **busca** (nome, código ou centro), agrupada por centro; link direto `?curso=218&hab=licenciatura` |
| `web/progresso.js` | Guarda os blocos escolhidos; migração dos nomes de arquivo, se algum mudar |
| `web/grade.js`, `web/classificador.js`, `web/corredores.js` | Leem `pre` como expressão (hoje leem lista) |
| `web/editor.html` | Campos novos: cabeçalho, escolhas, `pre:` com "ou" |
| `web/gerar_linhas.js` | Calcula as ligações de **todos** os currículos, um `.json` por currículo; só recalcula o que mudou |
| `.github/` | Testes novos (seção 9.4); o CI confere as ligações de todos |

Hoje só o currículo padrão tem as ligações prontas. Os outros calculam no
navegador (uns 10 s) e guardam no `localStorage`. Com ~150 currículos,
todos passam a vir prontos.

## 9. Pegar todos os PDFs, ler e salvar

### 9.1 Baixar: `ferramentas/baixar_curriculos.py`

- Varre os códigos de curso (1 a 1999), devagar (uma requisição por vez,
  pausa entre elas).
- Guarda cada PDF e o texto do `pdftotext -table` numa pasta local.
- Gera `files/curriculos/catalogo.txt`: código, nome, currículo,
  habilitações e o nome do `.txt` gerado.
- Os PDFs **não** vão para o repositório (~85 kB cada, ~13 MB no total).
  Vai o texto extraído, em `files/fontes/cagr/<curso>_<curriculo>.txt`:
  é menor, dá para ver a diferença num PR e permite refazer a extração
  sem baixar de novo.

### 9.2 Ler: `ferramentas/extrair_curriculo.py` ampliado

Hoje ele só gera optativas e equivalências. Passa a gerar o `.txt`
inteiro:

- `[Curso]` do cabeçalho;
- fases normalizadas ("7ª Fase", "Fase 07", "7° Semestre" → `[Fase 7]`);
- um arquivo por habilitação (seção 4);
- `ha:`, `optativa` (tipo "Op"), `pre:` com expressão, `preCH:`;
- rol de optativas e equivalências, como já faz;
- `[Escolha]` quando reconhecer o padrão; senão, aviso;
- texto solto do PDF vira comentário no topo, com `# aviso:`.

Os 4 currículos feitos à mão são o **gabarito**: o extrator precisa
reproduzir as mesmas disciplinas, h/a e pré-requisitos (a posição pode
mudar).

### 9.3 Salvar

- `.txt` gerados em `files/curriculos/`, com `situacao: automatico`.
- Os 4 de hoje ficam com o nome atual e `situacao: revisado`. Quando o
  extrator gerar um deles, o resultado é comparado, não gravado por cima.
- `lista.txt` passa a ser gerado do catálogo. Os revisados vêm primeiro.

### 9.4 Conferir: `.github/verificar_curriculos.js` ampliado

Para cada currículo, uma nota e a lista de problemas:

- soma das h/a obrigatórias contra o total que o PDF declara;
- pré-requisito que aponta para código que não existe no currículo;
- ciclo (A exige B, que exige A);
- disciplina sem fase, sem h/a ou com nome cortado (termina em "de", "e");
- cruzamentos de ligação acima de um limite.

Erro de formato quebra o CI; nota baixa só entra num relatório
(`files/curriculos/relatorio.txt`) que diz quais revisar primeiro.

## 10. Ordem de trabalho

Cada parte termina quando passa nos testes e no gabarito.

| Parte | O que | Pronto quando |
|---|---|---|
| A | `pre:` com expressão, no leitor e em todo o site | ECA igual a antes; Enfermagem marca "disponível" certo com "ou" |
| B | Posição automática | ECA e Psicologia sem `linha:` ficam perto do feito à mão |
| C | `[Curso]`, `[Escolha]`, `[Sem fase]`, selo | Psicologia conta só as ênfases escolhidas |
| D | `baixar_curriculos.py` e catálogo | Lista de todos os cursos com currículo vigente |
| E | Extrator completo | Os 4 gabaritos batem; os pilotos (ECA, Psicologia, Enfermagem, Matemática) abrem sem erro |
| F | Rodar em todos, ligações prontas, lista com busca | Todos os cursos abrem; relatório de nota publicado |
| G | Revisão dos piores da nota | Contínuo, um PR por curso |

A, B e C mexem no site e podem andar em paralelo com D (só script).
E depende de A e C. F depende de tudo.

**Fica para depois:**

- detectar currículo novo e abrir PR sozinho;
- turmas dos outros campi na grade horária (hoje só Florianópolis);
- outras universidades (pasta por instituição, módulos opcionais:
  ênfases, grade, leitura do histórico);
- ênfases dos outros cursos (hoje só ECA tem planilha).

## 11. Riscos

- **Habilitações:** a regra "o bloco com 'e' no nome é o núcleo comum"
  vale para Matemática; Química tem 7 habilitações e pode não seguir.
  Conferir à mão os 12+ cursos assim.
- **Pré-requisito quebrado em várias linhas no PDF** (expressões longas
  com parênteses): o extrator junta as linhas e confere se os parênteses
  fecham; se não fecham, aviso.
- **Posição feia em curso grande** (Medicina, Direito): por isso o selo e
  a `linha:` à mão como saída.
- **Tempo das ligações:** ~10 s por currículo, ~25 min para todos no CI,
  só quando um arquivo muda.
- **Carga no CAGR:** a varredura é feita uma vez, devagar, por quem mantém;
  o site nunca acessa o CAGR.

## 12. Fontes

- Relatório de currículo do CAGR:
  `https://cagr.sistemas.ufsc.br/relatorios/curriculoCurso?curso=<código>`
- Formato atual do `.txt`: cabeçalho de `files/disciplinas.txt` e
  [`web/README.md`](../web/README.md).
- Extrator atual: [`ferramentas/README.md`](../ferramentas/README.md).
