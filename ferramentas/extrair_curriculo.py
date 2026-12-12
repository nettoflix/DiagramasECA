#!/usr/bin/env python3
"""Extrai o rol de optativas e as equivalências do PDF de um currículo do CAGR.

O PDF é o relatório público "Currículo do Curso" do CAGR:

    https://cagr.sistemas.ufsc.br/relatorios/curriculoCurso?curso=220&curriculo=20241

O script gera as seções que web/curriculo.js entende:

    [Optativas Profissionalizantes]   CÓDIGO | Nome | ha: N
    [Optativas Livres]                CÓDIGO | Nome | ha: N
    [Equivalências]                   CÓDIGO_ANTIGO = CÓDIGO_ATUAL
                                      ANTIGO_A + ANTIGO_B = CÓDIGO_ATUAL

Uso:

    python ferramentas/extrair_curriculo.py CURRICULO.pdf --curriculo files/curriculos/x.txt
        mostra as seções na tela, sem gravar nada;
    ... --gravar
        troca as seções [Optativas ...] e [Equivalências] do .txt pelas novas
        (o resto do arquivo não muda).

Precisa do pdftotext do Xpdf 4 (opção -table). O do Git para Windows já é
esse (C:\\Program Files\\Git\\mingw64\\bin\\pdftotext.exe). O pdftotext do
Poppler (Linux) não tem -table: nesse caso, gere o texto noutra máquina com
"pdftotext -table -enc UTF-8 CURRICULO.pdf CURRICULO.txt" e passe o .txt
no lugar do PDF.

Como o texto é lido:
  - cada tabela começa num cabeçalho "Disciplina ... Tipo H/A Aulas
    Equivalentes Pré-Requisito"; as posições dessas palavras dizem onde
    começa cada coluna nas linhas seguintes;
  - a seção vem do título acima da tabela: "Fase NN" (grade), "Optativas
    Profissionalizantes", "Optativas Livres", "Optativas" (tratada como
    profissionalizante), "Atividades Complementares", "Ações de Extensão";
  - uma linha que começa com um código (ex.: DAS5131) é uma disciplina; as
    linhas logo abaixo, curtas e só na coluna do nome, continuam o nome; as
    longas são a ementa e são ignoradas;
  - "Equivalentes" é uma expressão como "(DAS5101 eh DAS5102) ou DAS5103";
    cada alternativa de um código só vira "DAS5103 = ATUAL"; as com "eh"
    (exigem as disciplinas juntas) viram "DAS5101 + DAS5102 = ATUAL". Fica
    de fora, com aviso, a composta com um código atual do currículo ou com
    texto que não é código (sobra de ementa).
"""
import argparse
import os
import re
import subprocess
import sys

CODIGO = re.compile(r'^([A-Z]{3}\d{4})\s')
CODIGO_SOLTO = re.compile(r'^[A-Z]{3}\d{4}$')
TIPO = re.compile(r'\s(Ob|Op|ob|op)(?=\s|$)')
RODAPE = re.compile(r'SeTIC|Superintendência|Secretaria de Governança|Tecnologia da Informação|'
                    r'CURRÍCULO DO CURSO|Página:|^\s*(Curso|Currículo|Habilitação):')


def texto_do_pdf(caminho):
    if caminho.lower().endswith('.txt'):
        with open(caminho, encoding='utf-8') as f:
            return f.read()
    try:
        r = subprocess.run(['pdftotext', '-table', '-enc', 'UTF-8', caminho, '-'],
                           capture_output=True, check=True)
    except FileNotFoundError:
        sys.exit('pdftotext não encontrado. Veja o cabeçalho deste script.')
    except subprocess.CalledProcessError as e:
        sys.exit('pdftotext falhou (precisa ser o do Xpdf 4, com -table): '
                 + e.stderr.decode('utf-8', 'replace').strip())
    return r.stdout.decode('utf-8', 'replace')


def secao_do_titulo(linha):
    t = re.sub(r'\s+', ' ', linha.strip())
    if re.fullmatch(r'Fase \d+', t):
        return 'grade'
    if re.fullmatch(r'(Rol de )?(Disciplinas )?Optativas Profissionalizantes', t):
        return 'prof'
    if re.fullmatch(r'(Rol de )?(Disciplinas )?Optativas Livres', t):
        return 'livre'
    if t == 'Optativas':
        return 'prof'
    if re.match(r'(Rol de )?(Atividades Complementares|Ações de Extensão)', t) or t == 'Observações':
        return 'outro'
    return None


def alternativas(expr):
    """'(A eh B) ou C ou (D) ou (E eh xyz)' -> (['C', 'D'], [('A', 'B')], ['E eh xyz'])"""
    expr = re.sub(r'\s+', ' ', expr).strip()
    simples, compostas, ilegiveis = [], [], []
    if not expr:
        return simples, compostas, ilegiveis
    for alt in re.split(r'\bou\b', expr):
        a = re.sub(r'\s+', ' ', alt.replace('(', ' ').replace(')', ' ')).strip()
        if not a:
            continue
        if CODIGO_SOLTO.fullmatch(a):
            simples.append(a)
            continue
        partes = [x.strip() for x in re.split(r'\beh\b', a)]
        if len(partes) > 1 and all(CODIGO_SOLTO.fullmatch(x) for x in partes):
            compostas.append(tuple(partes))
        else:
            ilegiveis.append(a)
    return simples, compostas, ilegiveis


def tokens_a_direita(linha, desde):
    return [(m.start(), m.group()) for m in re.finditer(r'\S+', linha) if m.start() >= desde]


def separar_equivalentes(tokens, cols):
    """Tokens (posição, texto, nº da linha) à direita do tipo/h/a de um registro, de
    todas as suas linhas -> texto da coluna Equivalentes.

    As posições do cabeçalho variam de página para página, então a divisão
    sai dos próprios tokens: as posições onde começam códigos (ou
    parênteses) formam grupos; com dois grupos ou mais, o da esquerda é
    Equivalentes e o resto Pré-Requisito; com um grupo só, vale a coluna
    do cabeçalho mais próxima. "eh" e "ou" acompanham o token anterior."""
    inicios = sorted({p for p, t, _ in tokens if t not in ('eh', 'ou')})
    grupos = []
    for p in inicios:
        if grupos and p - grupos[-1][-1] <= 3:
            grupos[-1].append(p)
        else:
            grupos.append([p])
    if not grupos:
        return ''
    if len(grupos) >= 2:
        limite = grupos[1][0]
    else:
        g = grupos[0][0]
        limite = g + 1 if abs(g - cols['equiv']) <= abs(g - cols['pre']) else g
    eq, ultimo = [], None
    for p, t, _ in sorted(tokens, key=lambda x: (x[2], x[0])):
        if t in ('eh', 'ou') and ultimo is not None:
            col = ultimo
        else:
            col = 'equiv' if p < limite else 'pre'
        ultimo = col
        if col == 'equiv':
            eq.append(t)
    return ' '.join(eq)


def ler_tabelas(texto):
    """Devolve [{secao, codigo, nome, tipo, ha, equiv}] na ordem do PDF."""
    cols = None          # posições das colunas do último cabeçalho
    secao = None
    atual = None
    regs = []
    for linha in texto.splitlines():
        if not linha.strip():
            continue
        s = secao_do_titulo(linha)
        if s:
            secao, atual = s, None
            continue
        if linha.startswith('Disciplina') and 'Tipo' in linha and 'Equivalentes' in linha:
            cols = {'equiv': linha.index('Equivalentes'), 'pre': linha.index('Pré-Requisito')}
            atual = None
            continue
        if cols is None or secao in (None, 'outro'):
            continue
        m = CODIGO.match(linha)
        if m:
            t = TIPO.search(linha, m.end() - 1)
            if not t:
                atual = None
                continue
            col_nome = m.end() + len(linha[m.end():]) - len(linha[m.end():].lstrip())
            # depois do tipo: h/a e aulas (números), depois equivalentes e pré-requisitos
            depois = list(re.finditer(r'\S+', linha[t.end():]))
            nums = []
            for d in depois:
                if not re.fullmatch(r'\d{1,3}', d.group()):
                    break
                nums.append(d)
            desde = t.end() + (nums[-1].end() if nums else 0)
            atual = {'secao': secao, 'codigo': m.group(1), 'nome': linha[col_nome:t.start()].strip(),
                     'tipo': t.group(1).capitalize(), 'ha': int(nums[0].group()) if nums else None,
                     'tokens': [(p, t, 0) for p, t in tokens_a_direita(linha, desde)],
                     'col_nome': col_nome, 'col_tipo': t.start(), 'continua': True,
                     'cols': dict(cols)}
            regs.append(atual)
            continue
        if not atual or not atual['continua']:
            continue
        inicio = len(linha) - len(linha.lstrip())
        if RODAPE.search(linha) or inicio < atual['col_nome'] - 2:
            # rodapé/cabeçalho da página ou linha que começa à esquerda do
            # nome (ex.: "- Disciplinas Optativas ..."): acabou o registro
            atual['continua'] = False
            continue
        # primeiro trecho da linha: até um vão de 3 espaços ou mais
        trecho = re.match(r'\S+(?: {1,2}\S+)*', linha[inicio:]).group()
        fim_trecho = inicio + len(trecho)
        desde = 0
        if abs(inicio - atual['col_nome']) <= 2:
            if fim_trecho > atual['col_tipo']:
                atual['continua'] = False      # ementa: acabou o registro
                continue
            atual['nome'] += ' ' + trecho      # continuação do nome
            desde = fim_trecho
        atual['nlinha'] = atual.get('nlinha', 0) + 1
        atual['tokens'] += [(p, t, atual['nlinha'])
                            for p, t in tokens_a_direita(linha, max(desde, atual['col_tipo']))]
    for r in regs:
        r['nome'] = re.sub(r'\s+', ' ', r['nome']).strip()
        r['equiv'] = separar_equivalentes(r.pop('tokens'), r.pop('cols'))
    return regs


def ids_da_grade(caminho):
    """código (DAS5334) -> id da grade (DAS_5334), lendo as fases do .txt."""
    ids, secao = {}, ''
    with open(caminho, encoding='utf-8') as f:
        for linha in f:
            t = linha.strip()
            if not t or t.startswith('#'):
                continue
            if t.startswith('['):
                secao = 'fase' if re.fullmatch(r'\[\s*fase\s+\d+\s*\]', t, re.I) else 'outra'
                continue
            if secao == 'fase':
                ident = t.split('|')[0].strip()
                cod = ident.replace('_', '')
                if re.fullmatch(r'[A-Z]{3}\d{4}', cod):
                    ids[cod] = ident
    return ids


def montar(regs, grade, manuais=None, compostas_manuais=None):
    """manuais: equivalências que já estão no .txt (antigo -> atual);
    compostas_manuais: as compostas do .txt ((A, B) -> atual). Elas têm
    prioridade e nunca são apagadas: o script só acrescenta.
    Devolve (rol, equivs, compostas, relatorio)."""
    rol = {'prof': [], 'livre': []}
    no_rol = {}
    equivs = dict(manuais or {})       # antigo -> atual
    compostas = dict(compostas_manuais or {})   # (A, B) -> atual
    fixas = set(equivs)
    ambiguas = set()
    relatorio = []
    ids_grade = set(grade.values())

    for r in regs:
        if r['secao'] in ('prof', 'livre'):
            if r['codigo'] in no_rol or r['codigo'] in grade:
                relatorio.append(f"{r['codigo']} repetida no rol (ficou a primeira)")
                continue
            no_rol[r['codigo']] = r['secao']
            rol[r['secao']].append(r)

    def anotar(antigo, atual, origem):
        if antigo in grade or antigo in no_rol or antigo == atual or antigo in ambiguas:
            return
        if antigo in equivs and equivs[antigo] != atual:
            if antigo in fixas:
                return
            if equivs[antigo] in ids_grade and atual in ids_grade:
                # vale por duas caixas da grade: não dá para escolher sozinho
                relatorio.append(f'{antigo}: equivalente a {equivs[antigo]} e a {atual} ({origem}); '
                                 'ficou de fora (decida à mão)')
                del equivs[antigo]
                ambiguas.add(antigo)
            else:
                relatorio.append(f'{antigo}: equivalente a {equivs[antigo]} e a {atual} ({origem}); ficou a primeira')
            return
        equivs[antigo] = atual

    def anotar_composta(partes, atual, origem):
        atuais = [x for x in partes if x in grade or x in no_rol]
        if atuais:
            relatorio.append(f"{origem}: equivalência composta com código atual ignorada: {' eh '.join(partes)}")
            return
        if any(tuple(sorted(k)) == tuple(sorted(partes)) and v == atual for k, v in compostas.items()):
            return
        compostas[partes] = atual

    for r in regs:
        simples, comps, ilegiveis = alternativas(r['equiv'])
        for c in ilegiveis:
            relatorio.append(f"{r['codigo']}: equivalência composta ignorada: {c}")
        if r['secao'] == 'grade' and r['codigo'] in grade:
            for c in comps:
                anotar_composta(c, grade[r['codigo']], r['codigo'])
        elif r['secao'] in ('prof', 'livre') and no_rol.get(r['codigo']) == r['secao']:
            for c in comps:
                anotar_composta(c, r['codigo'], r['codigo'])
        elif comps:
            relatorio.append(f"{r['codigo']}: equivalência composta sem caixa no .txt ignorada")
        if r['secao'] == 'grade':
            if r['codigo'] in grade:
                for e in simples:
                    anotar(e, grade[r['codigo']], r['codigo'])
            else:
                # código novo que vale pela caixa de outro (ex.: EAS5332 -> DAS_5332)
                alvo = next((grade[e] for e in simples if e in grade), None)
                if alvo:
                    anotar(r['codigo'], alvo, r['codigo'])
                else:
                    relatorio.append(f"{r['codigo']} ({r['nome']}) está na grade do PDF, mas não no .txt")
        elif r['secao'] in ('prof', 'livre') and no_rol.get(r['codigo']) == r['secao']:
            for e in simples:
                anotar(e, r['codigo'], r['codigo'])
    return rol, equivs, compostas, relatorio


def equivalencias_do_txt(caminho):
    """-> (simples {antigo: atual}, compostas {(A, B): atual})"""
    eqs, comps, dentro = {}, {}, False
    with open(caminho, encoding='utf-8') as f:
        for linha in f:
            t = linha.strip()
            if t.startswith('['):
                dentro = t.strip('[]').strip().lower() in ('equivalências', 'equivalencias')
                continue
            m = re.fullmatch(r'([A-Z]{3}_?\d{4}(?:\d{2})?)\s*=\s*([A-Za-z0-9_]+)', t) if dentro else None
            if m:
                eqs[m.group(1).replace('_', '')] = m.group(2)
                continue
            m = re.fullmatch(r'([A-Z]{3}_?\d{4}(?:\d{2})?(?:\s*\+\s*[A-Z]{3}_?\d{4}(?:\d{2})?)+)\s*=\s*([A-Za-z0-9_]+)',
                             t) if dentro else None
            if m:
                comps[tuple(x.strip().replace('_', '') for x in m.group(1).split('+'))] = m.group(2)
    return eqs, comps


def escrever_secoes(rol, equivs, compostas=None):
    out = []
    titulos = {'prof': 'Optativas Profissionalizantes', 'livre': 'Optativas Livres'}
    for tipo in ('prof', 'livre'):
        regs = rol[tipo]
        if not regs:
            continue
        wn = max(len(r['nome']) for r in regs)
        out.append(f'[{titulos[tipo]}]')
        for r in regs:
            campos = [r['codigo'], r['nome'].ljust(wn)]
            if r['ha'] is not None:
                campos.append(f"ha: {r['ha']}")
            out.append(' | '.join(campos).rstrip())
        out.append('')
    compostas = compostas or {}
    if equivs or compostas:
        out.append('[Equivalências]')
        for antigo in sorted(equivs):
            out.append(f'{antigo} = {equivs[antigo]}')
        for partes in sorted(compostas, key=lambda k: (compostas[k], k)):
            out.append(f"{' + '.join(partes)} = {compostas[partes]}")
        out.append('')
    return '\n'.join(out)


def trocar_secoes(texto, novas):
    """Tira as seções [Optativas ...] e [Equivalências] do texto e põe as novas no fim."""
    saida, pulando = [], False
    for linha in texto.splitlines():
        t = linha.strip()
        if t.startswith('['):
            nome = t.strip('[]').strip().lower()
            pulando = nome.startswith('optativas') or nome in ('equivalências', 'equivalencias')
        if not pulando:
            saida.append(linha)
    while saida and not saida[-1].strip():
        saida.pop()
    return '\n'.join(saida) + '\n\n' + novas


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('pdf', help='PDF do currículo do CAGR (ou o .txt de pdftotext -table)')
    ap.add_argument('--curriculo', required=True, help='o .txt do currículo (files/curriculos/...)')
    ap.add_argument('--gravar', action='store_true', help='grava as seções no .txt do currículo')
    a = ap.parse_args()

    sys.stdout.reconfigure(encoding='utf-8')
    sys.stderr.reconfigure(encoding='utf-8')
    regs = ler_tabelas(texto_do_pdf(a.pdf))
    grade = ids_da_grade(a.curriculo)
    manuais, compostas_manuais = equivalencias_do_txt(a.curriculo)
    rol, equivs, compostas, relatorio = montar(regs, grade, manuais, compostas_manuais)
    if manuais or compostas_manuais:
        relatorio.insert(0, f'{len(manuais) + len(compostas_manuais)} equivalência(s) que já estavam no .txt foram mantidas')
    novas = escrever_secoes(rol, equivs, compostas)

    print(f"# {len(rol['prof'])} profissionalizantes, {len(rol['livre'])} livres, "
          f'{len(equivs)} equivalências, {len(compostas)} compostas', file=sys.stderr)
    for r in relatorio:
        print('# aviso: ' + r, file=sys.stderr)
    if a.gravar:
        with open(a.curriculo, encoding='utf-8') as f:
            texto = f.read()
        with open(a.curriculo, 'w', encoding='utf-8', newline='\n') as f:
            f.write(trocar_secoes(texto, novas))
        print(f'gravado em {os.path.normpath(a.curriculo)}', file=sys.stderr)
    else:
        print(novas)


if __name__ == '__main__':
    main()
