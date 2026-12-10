# Plano: montar a grade de horários

Página nova, `web/grade.html`, separada do fluxograma, para montar a grade
do semestre como no [MatrUFSC](https://matrufsc.github.io/) e, além disso,
**gerar** as grades possíveis a partir de restrições e sugerir as melhores.
Concept art aprovada na conversa (dez/2026).

## 1. A ideia em uma frase

O aluno escolhe as disciplinas (ou aceita as que o fluxograma sugere), vê as
turmas numa grade semanal como no MatrUFSC e, se quiser, pede ao gerador as
melhores combinações para as restrições dele: horários em que não pode,
dias livres, faixa de créditos, menos janelas.

## 2. Princípios

- **Igual ao MatrUFSC no que ele já faz bem**: busca, lista colorida,
  turmas com vagas e professores, grade semanal, setas entre combinações,
  vários planos. Quem usa o MatrUFSC não precisa aprender nada.
- **Código nosso.** O MatrUFSC ([caravelahc/capim](https://github.com/caravelahc/capim),
  [caravelahc/matrufsc](https://github.com/caravelahc/matrufsc)) não tem
  licença no GitHub: sem licença, o código é "todos os direitos reservados".
  Copiamos as ideias e o jeito de usar (isso não tem dono), não o código.
  O formato do arquivo de turmas é o mesmo, para facilitar a troca.
- **Dados da fonte oficial.** As turmas vêm da página pública
  "Cadastro de Turmas" do CAGR, sem login, lida por um script nosso.
- **Tudo no navegador**, como o resto do site: sem servidor, progresso no
  `localStorage`.
- **O fluxograma sabe o que falta**: a grade usa as disciplinas concluídas,
  os pré-requisitos e o rol de optativas do currículo aberto.

## 3. Telas

### 3.1 Montar à mão (como o MatrUFSC)

- Barra do topo: semestre e campus, abas de planos (Plano 1, 2, …, +),
  setas `‹ 3 de 12 ›` entre as combinações, botão "← Fluxograma".
- Coluna da esquerda:
  - busca por código ou nome;
  - **Sugeridas pelo fluxograma**: disciplinas disponíveis (pré-requisitos
    cumpridos, ainda não feitas) que têm turma no semestre, na ordem das
    fases; um clique adiciona;
  - **Escolhidas**: uma cor por disciplina, créditos somados; cada uma abre
    a lista de turmas (código, vagas, professores, marca de turma reservada
    a outro curso ou cancelada), com caixa para usar ou não a turma;
  - aviso quando uma escolhida não cabe na combinação mostrada.
- Grade semanal: segunda a sábado × 14 horários (07:30 a 21:10), com o
  código e a sala em cada aula.
- Clicar e arrastar em horários vazios risca "não posso" (vale para o
  gerador).
- Rodapé da grade: créditos, janelas, dias livres; copiar os códigos das
  turmas (para a matrícula) e exportar.

### 3.2 Gerar grades

- Restrições:
  - disciplina **obrigatória** nesta grade ou **opcional** (entra se couber);
  - créditos entre X e Y;
  - turnos (manhã, tarde, noite);
  - horários riscados ("não posso");
  - dias livres;
  - máximo de aulas por dia;
  - só turmas com vaga; ignorar turmas reservadas a outro curso.
- Preferências (pesam na nota, em ordem): menos janelas, mais dias livres,
  priorizar as disciplinas que destravam mais (contadas no fluxograma),
  evitar trocar de prédio entre aulas seguidas, evitar professor.
- Resultado: quantas combinações válidas e as melhores (até 20), cada uma
  com uma miniatura da semana e o porquê da posição ("0 janelas · sexta
  livre · destrava 7"). Clicar mostra na grade grande; "Usar no Plano N"
  guarda.

## 4. Dados das turmas

`files/turmas/<semestre>_<campus>.json`, gerado por
`ferramentas/baixar_turmas.py` (página pública do CAGR, 50 turmas por
página, meio segundo de pausa entre as páginas; Florianópolis em 2027/1:
5460 turmas, 110 páginas, cerca de 2 minutos). Formato do MatrUFSC, com um
campo a mais:

```
{"DATA": "09/12/26 - 17:44", "FLO": [disciplina, ...]}
disciplina = [código, NOME EM ASCII, nome, [turma, ...]]
turma = [turma, horas_aula, vagas_ofertadas, vagas_ocupadas,
         alunos_especiais, saldo_vagas, pedidos_sem_vaga,
         [horários], [professores], marcas]
horário = "2.1010-2 / CTC-CTC105"   dia 2 (segunda), 10:10, 2 aulas, sala
marcas  = "[Cancelada] *ENGENHARIA DE CONTROLE E AUTOMAÇÃO"   (pode ser "")
```

- `files/turmas/lista.txt` diz quais arquivos existem (o mais novo primeiro).
- Vagas mudam todo dia durante a matrícula: o arquivo é uma foto, com a data
  em `DATA`. O GitHub Actions `.github/workflows/turmas.yml` roda o script
  todo dia às 3h da manhã de Brasília (06:00 UTC), quando quase ninguém usa o CAGR, e faz commit só quando alguma
  turma muda; dá para disparar à mão na aba Actions.

### 4.1 Carga no CAGR

A página pública responde a qualquer um, sem login. A coleta faz 110
consultas, uma de cada vez, com meio segundo entre elas (uns 2 minutos),
uma vez por dia de madrugada, e se identifica como `fluxograma-eca`. A
página `grade.html` nunca consulta o CAGR: ela lê o `.json` do repositório.
O MatrUFSC faz o mesmo tipo de coleta, todo dia às 01:00 de Brasília.

### 4.2 Turmas da pós

As disciplinas da pós (DAS410xxx) não estão no CAGR. A PósAutomação publica
o horário de cada bimestre em PDF no site do programa;
`ferramentas/baixar_pos.py` lê esses PDFs e grava
`files/turmas/pos/<semestre>.json` (mesmo formato, chave `POS`; horário com
`b1`/`b2` quando a disciplina é de um bimestre só). Roda à mão
(`.github/workflows/turmas-pos.yml`), porque o horário muda pouco. A página
junta essas turmas às do CAGR, com a etiqueta "pós"; bimestrais de
bimestres diferentes podem dividir o mesmo horário. Detalhes no
`web/README.md`.

## 5. Estado salvo

```js
// localStorage, por semestre e campus
'fluxograma-eca:grade:v1:<semestre>_<campus>' -> {
  planos: [{ nome: 'Plano 1',
             disciplinas: [{ codigo, cor, turmas: ['01220A', ...] /* as marcadas */,
                             obrigatoria: true }],
             combinacao: 3 }],
  plano: 0,                       // aberto
  restricoes: { bloqueados: ['2.0730', ...], creditos: [16, 28],
                turnos: ['manha', 'tarde'], diasLivres: [6, 7],
                maxAulasDia: 6, soComVaga: true, outrosCursos: false,
                evitarProfessores: [] },
}
```

O progresso do fluxograma (concluídas, quebras, lista de optativas) é lido
das chaves que já existem, sem mudar nada nelas.

## 6. Regras

- Uma combinação usa uma turma de cada disciplina escolhida (obrigatória) e
  no máximo uma das opcionais; duas turmas não podem dividir um horário.
- Turmas com os mesmos horários formam um grupo (como no MatrUFSC): a
  combinação mostra o grupo, e a lista mostra as turmas dele. Isso corta
  muito a conta.
- Janela = horário vazio entre duas aulas do mesmo dia. O intervalo do
  almoço (11:50 a 13:30) e o do jantar (18:00 a 18:30) não contam, porque
  os horários seguidos da UFSC já pulam esses intervalos.
- Créditos = horas-aula ÷ 18.
- Turma "[Cancelada]" nunca entra. Turma reservada a outro curso (`*CURSO`)
  entra só se o aluno deixar.
- Destrava = quantas disciplinas do fluxograma ficam disponíveis (direta ou
  indiretamente) quando esta for concluída.
- Gerador: busca com retrocesso (backtracking), disciplinas com menos
  turmas primeiro, corte assim que uma restrição falha; guarda as melhores
  N pela nota. Se passar de 200 mil tentativas, para e avisa. Roda num Web
  Worker se travar a página.

## 7. Partes

| Parte | O que | Pronto quando |
|---|---|---|
| G1 | `ferramentas/baixar_turmas.py`, `files/turmas/` e `.github/workflows/turmas.yml` (todo dia às 3h) | baixa FLO 2027/1 completo, sem diferença entre o total do CAGR e o lido; **feito** |
| G5 | `web/grade.js`: ler turmas e horários, conflito, combinar, pontuar | testes no Node (`.github/testar_grade.js`) no GitHub Actions; **feito** |
| G2 | `web/grade.html`: busca, escolhidas, turmas, grade semanal, combinações, planos | dá para montar a grade à mão como no MatrUFSC; **feito** (riscar vale também em cima de uma aula: a turma sai da combinação) |
| G3 | ligação com o fluxograma: sugeridas, botão nas duas páginas | as disponíveis aparecem sozinhas; **feito** (`index.html` grava `fluxograma-eca:para-grade:v1`; botão "Montar grade do semestre →" no painel Progresso) |
| G4 | gerador com restrições e sugestões | as 5 melhores aparecem com o porquê; **feito** (modo Gerar em `grade.html`: 6 cartões e "mostrar mais" até 20; quando as obrigatórias chocam entre si, diz quais tornar opcionais) |
| G6 | copiar códigos, exportar, documentação, Actions para atualizar as turmas | README atualizado |

## 8. Casos que os testes precisam cobrir

- Ler `"2.1010-2 / CTC-CTC105"`. Blocos longos seguem os horários na ordem,
  como no MatrUFSC: `4.1710-2` ocupa 17:10 e 18:30 (51 turmas de 2027/1 têm
  blocos assim).
- Duas turmas no mesmo horário: conflito. Horários que só encostam: sem
  conflito.
- Disciplina sem horário (estágio, TCC): entra sem ocupar a grade.
- Turmas com horários iguais viram um grupo.
- Obrigatória que não cabe: nenhuma combinação, com o motivo.
- Opcional que não cabe: combinação sem ela.
- Janelas, dias livres e máximo de aulas por dia contados certo.
- Restrições: horário riscado, turno, créditos, só com vaga, outro curso.

## 9. Fontes

- Cadastro de Turmas do CAGR (público):
  <https://cagr.sistemas.ufsc.br/modules/comunidade/cadastroTurmas/>
- MatrUFSC: <https://matrufsc.github.io/>, código em
  [caravelahc/capim](https://github.com/caravelahc/capim) e
  [caravelahc/matrufsc](https://github.com/caravelahc/matrufsc); formato dos
  dados em [ramiropolla/matrufsc_dbs](https://github.com/ramiropolla/matrufsc_dbs).
