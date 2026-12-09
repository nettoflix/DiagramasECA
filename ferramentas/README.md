# Ferramentas

Scripts para quem mantém os dados. Não fazem parte da página: rodam na
máquina de quem atualiza os arquivos, e o resultado vai para o
repositório por um PR.

## `extrair_curriculo.py`

Lê o PDF público do currículo no CAGR e gera, no `.txt` do currículo, as
seções `[Optativas Profissionalizantes]`, `[Optativas Livres]` e
`[Equivalências]` (formato em
[`../web/README.md`](../web/README.md#rol-de-optativas-e-equivalências)).

### Passo a passo

1. Baixe o PDF do currículo. O endereço é público, sem login:

   ```
   https://cagr.sistemas.ufsc.br/relatorios/curriculoCurso?curso=220&curriculo=20241
   ```

   Troque `curso` (220 = Engenharia de Controle e Automação) e
   `curriculo` (ano e semestre, como `20241` ou `19911`).

2. Veja o que sai, sem gravar nada:

   ```
   python ferramentas/extrair_curriculo.py CURRICULO.pdf --curriculo files/curriculos/engenharia_de_controle_e_automacao_20241.txt
   ```

   As seções vão para a tela. Os avisos (`# aviso: ...`) dizem o que o
   script não conseguiu decidir sozinho.

3. Se estiver certo, grave:

   ```
   python ferramentas/extrair_curriculo.py CURRICULO.pdf --curriculo files/curriculos/engenharia_de_controle_e_automacao_20241.txt --gravar
   ```

   Ele troca só as três seções; o resto do arquivo não muda.

4. Revise o resultado e rode as conferências:

   ```
   node .github/verificar_curriculos.js
   node .github/testar_curriculo.js
   ```

5. Abra um PR. Diga no topo do `.txt` (comentários) de qual PDF veio e
   quando, e o que foi corrigido à mão.

### O que revisar à mão

- **Nomes cortados.** Quando a disciplina cai na quebra de página, o fim do
  nome pode sumir. Procure nomes terminados em "e", "de", "a"...
- **Equivalências que já estavam no `.txt` têm prioridade** e nunca são
  apagadas: o script só acrescenta. Para tirar uma equivalência errada,
  apague a linha à mão.
- **Equivalência que vale por duas caixas** (ex.: MTM5163 vale por
  MTM3103 ou por MTM3131) fica de fora, com aviso. Decida à mão se entra.
- **Equivalência composta** ("A eh B": precisa das duas juntas) fica de
  fora. O formato ainda não tem como dizer isso.
- **Optativa que aparece em dois róis** fica no primeiro
  (profissionalizantes).

### Requisito: pdftotext do Xpdf 4

O script usa `pdftotext -table`, que só o Xpdf 4 tem.

- **Windows:** o Git para Windows já traz esse pdftotext
  (`C:\Program Files\Git\mingw64\bin\pdftotext.exe`); rode o script pelo
  Git Bash. Ou baixe as "Xpdf command line tools" em xpdfreader.com.
- **Linux:** o pdftotext do Poppler não tem `-table`. Instale as
  ferramentas do Xpdf, ou gere o texto noutra máquina
  (`pdftotext -table -enc UTF-8 CURRICULO.pdf CURRICULO.txt`) e passe o
  `.txt` no lugar do PDF.

### Como ele lê o PDF

- Cada tabela do PDF começa num cabeçalho "Disciplina ... Tipo H/A Aulas
  Equivalentes Pré-Requisito". O título acima diz a seção: "Fase NN"
  (grade), "Optativas Profissionalizantes", "Optativas Livres".
- Uma linha que começa com um código é uma disciplina. Linhas curtas logo
  abaixo, na coluna do nome, continuam o nome; a ementa (linhas longas) é
  ignorada.
- As colunas Equivalentes e Pré-Requisito não ficam sempre na mesma
  posição. O script agrupa as posições onde começam os códigos de cada
  disciplina: o grupo da esquerda é Equivalentes.
- Equivalências na grade viram `ANTIGO = ID_DA_CAIXA`. Um código novo que
  aparece na grade do PDF valendo por uma caixa (ex.: `EAS5332`, que vale
  por `DAS5332`) vira `EAS5332 = DAS_5332`. No rol, viram
  `ANTIGO = CÓDIGO_DO_ROL`.
