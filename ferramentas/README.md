# Ferramentas

Scripts para quem mantém os dados. Não fazem parte da página: rodam na
máquina de quem atualiza os arquivos, e o resultado vai para o
repositório por um PR.

## `baixar_curriculos.py` e `conferir_gerados.js`

Baixam o currículo vigente de **todos** os cursos da UFSC no CAGR (e o
anterior, dos cursos que trocaram de currículo há pouco) e geram
um `.txt` por habilitação em `files/ufsc/curriculos/`, com catálogo e
relatório de conferência. Como usar e o que cada arquivo é:
[`../files/ufsc/README.md`](../files/ufsc/README.md). Plano:
[`../docs/plano_cursos.md`](../docs/plano_cursos.md).

```
python ferramentas/baixar_curriculos.py tudo       # descobrir + baixar + gerar
python ferramentas/baixar_curriculos.py antigos    # acha o currículo anterior (antigos.txt)
node ferramentas/conferir_gerados.js               # relatório com nota de cada currículo
```

Usa o mesmo `pdftotext -table` do `extrair_curriculo.py` (requisito abaixo).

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
- **Equivalência composta** ("A eh B": precisa das duas juntas) vira
  `A + B = ATUAL`. Fica de fora, com aviso, quando uma das partes é um
  código atual do currículo ou quando sobra texto da ementa na expressão.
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

## `extrair_enfases.py`

Lê a planilha das ênfases do curso ECA e gera `files/enfases/eca.txt`
(formato em
[`../web/README.md`](../web/README.md#ênfases)). Serve para uma versão
nova da planilha: `--gravar` reescreve o arquivo inteiro, e as correções
feitas à mão se perdem (refaça-as e anote no topo do arquivo). Para
mudanças pontuais, use o editor de ênfases (`web/enfases.html`, ou
gaveta *Ênfases* → *Editar* no fluxograma).

### Passo a passo

1. Baixe a planilha em `.xlsx`. Ela é pública (link na página do curso);
   o endereço de exportação é:

   ```
   https://docs.google.com/spreadsheets/d/14iL22DXqJFoTYjM_VhJO-B-F_flkfd6NkeOVFhQTes4/export?format=xlsx
   ```

2. Instale o openpyxl, se não tiver: `pip install openpyxl`.

3. Veja o que sai (o relatório vai para a tela, com `# aviso:`):

   ```
   python ferramentas/extrair_enfases.py PLANILHA.xlsx --curriculo files/curriculos/engenharia_de_controle_e_automacao_20241.txt
   ```

4. Grave e revise:

   ```
   python ferramentas/extrair_enfases.py PLANILHA.xlsx --curriculo files/curriculos/engenharia_de_controle_e_automacao_20241.txt --gravar files/enfases/eca.txt
   node .github/testar_enfases.js
   ```

5. O script reescreve o arquivo inteiro: **refaça à mão o bloco
   "Revisão à mão"** do topo (o que veio dos avisos e o que foi
   decidido), e abra um PR.

### O que ele decide sozinho (e avisa)

- Tipo `BE` na planilha = obrigatória da ênfase; `PE` = optativa da
  ênfase. As outras linhas (grade-sugestão, totais) são ignoradas.
- `grad:` de uma disciplina da pós: a optativa do rol do currículo com o
  **mesmo nome** (sem acento e sem pontuação). Nome parecido não basta:
  vira aviso, para decidir à mão.
- Créditos em branco: os da mesma disciplina noutra ênfase, ou as h/a da
  graduação ÷ 18. Sem nenhum dos dois, fica sem créditos ("?").
- Linha com duas opções (`INE410121 / INE5443`): a primeira é o código, a
  segunda vira `grad:`.

