#!/usr/bin/env python3
"""Baixa os currículos de todos os cursos da UFSC no CAGR e gera os .txt do fluxograma.

Três passos, que podem rodar juntos ("tudo") ou um de cada vez:

    python ferramentas/baixar_curriculos.py descobrir [--de 1] [--ate 1999]
        varre os códigos de curso no CAGR e grava files/ufsc/cursos.txt
        (um código por linha). Código que não existe volta vazio.
    python ferramentas/baixar_curriculos.py antigos [CURSO ...] [--desde 20171]
        procura no CAGR o currículo anterior de cada curso cujo vigente é de
        --desde em diante (alunos antigos ainda seguem o anterior) e grava
        files/ufsc/antigos.txt. Volta semestre a semestre até 1991/1; se o
        anterior também for de --desde em diante, procura o anterior dele.
        Retoma do mais antigo já anotado em antigos.txt.
    python ferramentas/baixar_curriculos.py baixar [CURSO ...]
        baixa o PDF do currículo vigente de cada curso de cursos.txt (ou só
        dos códigos dados) e dos currículos antigos de antigos.txt, guarda o
        PDF em files/ufsc/pdf/ (fora do git) e o texto do pdftotext em
        files/ufsc/fontes/<curso>_<currículo>.txt.
    python ferramentas/baixar_curriculos.py gerar
        lê files/ufsc/fontes/ (sem internet) e grava um .txt por
        habilitação em files/ufsc/curriculos/, o catálogo
        files/ufsc/catalogo.txt e os avisos de cada curso.
    python ferramentas/baixar_curriculos.py tudo
        os três, em ordem.

Depois, confira com:  node ferramentas/conferir_gerados.js

O endereço do CAGR é público, sem login:
    https://cagr.sistemas.ufsc.br/relatorios/curriculoCurso?curso=220
Sem "&curriculo=", ele devolve o currículo vigente; com "&curriculo=19911",
aquele currículo. Currículo que não existe volta como um PDF quase vazio, só
com o cabeçalho (sem nenhuma tabela de disciplinas).

Precisa do pdftotext do Xpdf 4 (opção -table): o do Git para Windows serve
(C:\\Program Files\\Git\\mingw64\\bin\\pdftotext.exe). Veja ferramentas/README.md.

Como o texto é lido (o formato do .txt gerado está em web/README.md):
  - cada tabela começa num cabeçalho "Disciplina Tipo H/A Aulas
    Equivalentes Pré-Requisito Conjunto Pré CH"; a linha acima dele é o
    título: "Fase 03", "3ª Fase", "3° Semestre" viram a fase 3; títulos
    com "optativ" são o rol de optativas; outros títulos ficam "sem fase";
  - "Habilitação:" do cabeçalho da página diz de qual habilitação é a
    tabela. Curso com várias: um .txt por habilitação final (veja
    habilitacoes_finais);
  - Tipo Ob e Es vão para a grade; Op vai para o rol; Ex é ignorado;
  - cada palavra à direita das h/a vai para a coluna do cabeçalho mais
    próxima (Equivalentes, Pré-Requisito, Conjunto, Pré CH); "eh" e "ou"
    acompanham a palavra anterior;
  - o pré-requisito é uma expressão ("(A eh B) ou C"). Enquanto o site só
    entende "e", o .txt leva em "pre:" só os códigos exigidos em todas as
    alternativas, e a expressão completa vai num comentário logo acima.
"""
import argparse
import datetime
import os
import re
import shutil
import subprocess
import sys
import time
import unicodedata
import urllib.request

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PASTA = os.path.join(RAIZ, 'files', 'ufsc')
PASTA_PDF = os.path.join(PASTA, 'pdf')
PASTA_FONTES = os.path.join(PASTA, 'fontes')
PASTA_CURRICULOS = os.path.join(PASTA, 'curriculos')
ARQ_CURSOS = os.path.join(PASTA, 'cursos.txt')
ARQ_ANTIGOS = os.path.join(PASTA, 'antigos.txt')
ARQ_CATALOGO = os.path.join(PASTA, 'catalogo.txt')
ARQ_LISTA = os.path.join(PASTA, 'lista.txt')

# currículos que já têm versão revisada à mão em files/curriculos/ (curso, currículo):
# o gerado não entra na lista do site
REVISADOS = {('220', '20241'), ('319', '20101'), ('102', '20221'), ('202', '20051'), ('235', '20092')}
ORDEM_GRUPOS = ['Florianópolis', 'Araranguá', 'Blumenau', 'Curitibanos', 'Joinville', 'EaD', 'Currículos antigos']

URL = 'https://cagr.sistemas.ufsc.br/relatorios/curriculoCurso?curso={}'
URL_CURRICULO = URL + '&curriculo={}'
PAUSA = 0.5  # segundos entre requisições ao CAGR

CODIGO = re.compile(r'^([A-Z]{3}\d{4})\s')
CODIGO_SOLTO = re.compile(r'^[A-Z]{3}\d{4}$')
TIPO = re.compile(r'\s(Ob|Op|Es|Ex|ob|op|es|ex)(?=\s|$)')
RODAPE = re.compile(r'SeTIC|Superintendência|Secretaria de Governança|Tecnologia da Informação|'
                    r'CURRÍCULO DO CURSO|Página:|^\s*(Curso|Currículo|Habilitação):|^\s*Legenda:')
CABECALHO = re.compile(r'^Disciplina\s+Tipo\s')
FASE = re.compile(r'^(?:(?:Fase|Semestre|Período|Etapa)\s*0*(\d{1,2})|0*(\d{1,2})\s*[ªº°o]?\s*'
                  r'(?:Fase|Semestre|Período|Etapa))\b', re.I)
# o que pode aparecer nas colunas de códigos (Equivalentes, Pré-Requisito, Conjunto, Pré CH)
TOKEN_COLUNA = re.compile(r'^\(*(?:[A-Z]{3}\d{4}|eh|ou|\d+|hs|Ob|Op)\)*$')
HAB_PALAVRA = re.compile(r'bacharel|licenciat|psic[oó]log|formação|tecnólog', re.I)


# ---------------------------------------------------------------- baixar

def pdftotext():
    achado = shutil.which('pdftotext')
    git = r'C:\Program Files\Git\mingw64\bin\pdftotext.exe'
    if os.path.exists(git) and (not achado or 'mingw64' not in achado.replace('\\', '/')):
        return git
    if achado:
        return achado
    sys.exit('pdftotext não encontrado. Veja o cabeçalho deste script.')


def buscar(curso, curriculo=None):
    url = URL_CURRICULO.format(curso, curriculo) if curriculo else URL.format(curso)
    req = urllib.request.Request(url, headers={'User-Agent': 'fluxograma-curriculos'})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def tem_disciplinas(dados):
    """O PDF de um currículo que não existe tem só o cabeçalho (uns 23 KB);
    um de verdade tem as tabelas e passa de 30 KB."""
    return dados.startswith(b'%PDF') and len(dados) > 30000


def descobrir(de, ate):
    os.makedirs(PASTA, exist_ok=True)
    achados = []
    for c in range(de, ate + 1):
        try:
            dados = buscar(c)
        except Exception as e:  # noqa: BLE001 - rede: avisa e segue
            print(f'{c}: erro ({e}); pulei', file=sys.stderr)
            dados = b''
        if dados.startswith(b'%PDF'):
            achados.append(c)
            print(f'{c}: existe', file=sys.stderr)
        time.sleep(PAUSA)
    antigos = ler_cursos() if os.path.exists(ARQ_CURSOS) else []
    todos = sorted(set(antigos) | set(achados))
    with open(ARQ_CURSOS, 'w', encoding='utf-8', newline='\n') as f:
        f.write('# Códigos de curso que existem no CAGR (ferramentas/baixar_curriculos.py descobrir).\n')
        f.write(f'# Varredura de {de} a {ate} em {datetime.date.today():%d/%m/%Y}.\n')
        for c in todos:
            f.write(f'{c}\n')
    print(f'{len(achados)} cursos achados de {de} a {ate}; {len(todos)} em {os.path.relpath(ARQ_CURSOS, RAIZ)}',
          file=sys.stderr)


def ler_cursos():
    cursos = []
    with open(ARQ_CURSOS, encoding='utf-8') as f:
        for linha in f:
            t = linha.split('#')[0].strip()
            if t:
                cursos.append(int(t))
    return cursos


def ler_antigos():
    """files/ufsc/antigos.txt -> [(curso, currículo)]. Linha: "202 19911  # nome"."""
    if not os.path.exists(ARQ_ANTIGOS):
        return []
    pares = []
    with open(ARQ_ANTIGOS, encoding='utf-8') as f:
        for linha in f:
            t = linha.split('#')[0].split()
            if len(t) == 2:
                pares.append((int(t[0]), t[1]))
    return pares


def vigentes():
    """{curso: currículo vigente}, pelo maior currículo de cada curso em fontes/."""
    vig = {}
    for n in os.listdir(PASTA_FONTES) if os.path.isdir(PASTA_FONTES) else []:
        m = re.fullmatch(r'(\d+)_(\d{5})\.txt', n)
        if m and m.group(2) > vig.get(int(m.group(1)), ''):
            vig[int(m.group(1))] = m.group(2)
    return vig


def semestres_antes(curriculo):
    """'20271' -> '20262', '20261', '20252', ... até '19911'."""
    a, s = int(curriculo[:4]), int(curriculo[4])
    while (a, s) > (1991, 1):
        a, s = (a, 1) if s == 2 else (a - 1, 2)
        yield f'{a}{s}'


def gravar_antigos(pares):
    with open(ARQ_ANTIGOS, 'w', encoding='utf-8', newline='\n') as f:
        f.write('# Currículos antigos que o passo "baixar" busca além do vigente\n'
                '# (ferramentas/baixar_curriculos.py antigos; pode acrescentar à mão).\n'
                '#   curso currículo\n')
        for c, cur in sorted(set(pares)):
            f.write(f'{c} {cur}\n')


def anotar_antigo(curso, curriculo):
    gravar_antigos(ler_antigos() + [(curso, curriculo)])
    print(f'{curso}: o currículo {curriculo} deixou de ser o vigente; anotado em antigos.txt', file=sys.stderr)


def antigos(cursos, desde):
    """Procura o currículo anterior ao vigente de cada curso e grava antigos.txt."""
    vig = vigentes()
    if not vig:
        sys.exit('Sem files/ufsc/fontes/: rode antes o passo "baixar".')
    pares = dict.fromkeys(ler_antigos())
    for c in (cursos or sorted(vig)):
        if c not in vig:
            continue
        # parte do mais antigo já conhecido e vai voltando enquanto ele for de --desde em diante
        inicio = min([vig[c]] + [cur for cc, cur in pares if cc == c])
        while inicio >= str(desde):
            achado = None
            for cur in semestres_antes(inicio):
                try:
                    dados = buscar(c, cur)
                except Exception as e:  # noqa: BLE001 - rede: avisa e segue
                    print(f'{c} {cur}: erro ({e}); pulei', file=sys.stderr)
                    dados = b''
                time.sleep(PAUSA)
                if tem_disciplinas(dados):
                    achado = cur
                    break
            print(f'{c} ({inicio}): ' + (f'anterior {achado}' if achado else 'nenhum anterior'), file=sys.stderr)
            if not achado:
                break
            pares[(c, achado)] = None
            inicio = achado
    gravar_antigos(pares)
    print(f'{len(pares)} currículos antigos em {os.path.relpath(ARQ_ANTIGOS, RAIZ)}', file=sys.stderr)


def baixar(cursos):
    os.makedirs(PASTA_PDF, exist_ok=True)
    os.makedirs(PASTA_FONTES, exist_ok=True)
    exe = pdftotext()
    lista_antigos = ler_antigos()
    manter = {f'{c}_{cur}.txt' for c, cur in lista_antigos}
    pedidos = [(c, None) for c in cursos] + [(c, cur) for c, cur in lista_antigos if c in cursos]
    for c, curriculo in pedidos:
        rotulo = f'{c} {curriculo}' if curriculo else f'{c}'
        try:
            dados = buscar(c, curriculo)
        except Exception as e:  # noqa: BLE001
            print(f'{rotulo}: erro ao baixar ({e})', file=sys.stderr)
            continue
        if not dados.startswith(b'%PDF'):
            print(f'{rotulo}: o CAGR não devolveu PDF', file=sys.stderr)
            continue
        if curriculo and not tem_disciplinas(dados):
            print(f'{rotulo}: o CAGR não tem mais este currículo', file=sys.stderr)
            continue
        pdf = os.path.join(PASTA_PDF, f'{c}_{curriculo}.pdf' if curriculo else f'{c}.pdf')
        with open(pdf, 'wb') as f:
            f.write(dados)
        r = subprocess.run([exe, '-table', '-enc', 'UTF-8', pdf, '-'], capture_output=True)
        if r.returncode:
            print(f'{c}: pdftotext falhou: {r.stderr.decode("utf-8", "replace").strip()}', file=sys.stderr)
            continue
        texto = r.stdout.decode('utf-8', 'replace').replace('\r\n', '\n')
        cab = ler_cabecalho(texto)
        nome = f"{c}_{cab['curriculo'] or 'sem'}.txt"
        # currículo vigente novo: o que era vigente vira antigo (alunos ainda o seguem)
        for velho in os.listdir(PASTA_FONTES) if not curriculo else []:
            m = re.fullmatch(rf'{c}_(\d{{5}})\.txt', velho)
            if m and velho != nome and velho not in manter and m.group(1) < cab['curriculo']:
                anotar_antigo(c, m.group(1))
                manter.add(velho)
        with open(os.path.join(PASTA_FONTES, nome), 'w', encoding='utf-8', newline='\n') as f:
            f.write(texto)
        print(f"{c}: {cab['nome']} ({cab['curriculo']})", file=sys.stderr)
        time.sleep(PAUSA)


# ---------------------------------------------------------------- ler o texto

def campo(texto, rotulo):
    m = re.search(r'^\s*' + rotulo + r':\s+(.+?)\s*$', texto, re.M)
    return re.sub(r'\s+', ' ', m.group(1)) if m else ''


def ler_cabecalho(texto):
    curso = campo(texto, 'Curso')
    m = re.match(r'(\d+)\s*-\s*(.+)', curso)
    ch = re.search(r'Carga Horária Obrigatória:\s+UFSC:\s+([\d.]+)\s*H/A', texto)
    opt = re.search(r'Optativas Profissionais:\s+([\d.]+)\s*H/A', texto)
    est = re.search(r'Estágio:\s+([\d.]+)\s*H/A', texto)
    num = lambda x: int(x.group(1).replace('.', '')) if x else None  # noqa: E731
    return {'codigo': m.group(1) if m else '', 'nome': m.group(2).strip() if m else curso,
            'curriculo': campo(texto, 'Currículo'), 'ch_obrigatoria': num(ch),
            'ch_optativa': num(opt), 'ch_estagio': num(est)}


ORDINAIS = [('primeir', 1), ('segund', 2), ('terceir', 3), ('quart', 4), ('quint', 5), ('sext', 6),
            ('sétim', 7), ('setim', 7), ('oitav', 8), ('non', 9)]


def fase_do_texto(t):
    """'Fase 03', '3ª Fase', '3° Semestre', 'Terceira Fase', 'Décima Primeira Fase' -> 3/11; senão None."""
    t = re.sub(r'\s+', ' ', t.strip())
    m = FASE.match(t)
    if m:
        return int(m.group(1) or m.group(2))
    m = re.match(r'(d[ée]cim[ao]\s+)?(\w+)\s+(fase|semestre|per[íi]odo|etapa)\b', t, re.I)
    if m:
        base = 10 if m.group(1) else 0
        palavra = m.group(2).lower()
        if base and re.match(r'(fase|semestre)', palavra):
            return 10
        for raiz, n in ORDINAIS:
            if palavra.startswith(raiz):
                return base + n
        if re.match(r'd[ée]cim', palavra):
            return 10
    return None


def secao_do_titulo(t):
    t = re.sub(r'\s+', ' ', t.strip())
    f = fase_do_texto(t)
    if f:
        return ('fase', f)
    if re.search(r'optativ', t, re.I):
        return ('livre' if re.search(r'livre', t, re.I) else 'opt', None)
    return ('outro', None)


def titulo_da_tabela(recentes):
    """Linhas acima do cabeçalho da tabela -> (título, seção). Procura, de
    baixo para cima, uma linha que comece com a fase ("Fase 03", "Terceira
    Fase") e depois uma que cite a fase ("na 8ª fase"); senão, vale a última."""
    ultimas = [re.sub(r'\s+', ' ', x.strip()) for x in recentes[-5:]]
    for t in reversed(ultimas):
        f = fase_do_texto(t)
        if f:
            return t, ('fase', f)
    for t in reversed(ultimas):
        m = re.search(r'\b(\d{1,2})\s*[ªº°]\s*fase', t, re.I)
        if m:
            return t, ('fase', int(m.group(1)))
    return ultimas[-1], secao_do_titulo(ultimas[-1])


def ler_tabelas(texto):
    """-> [{hab, secao, fase, titulo, codigo, nome, tipo, ha, cols: {equiv, pre, conj, prech}}]"""
    regs, cols, atual = [], None, None
    hab, secao, titulo = '', ('outro', None), ''
    recentes = []  # linhas com texto desde o cabeçalho da página ou o último registro
    for linha in texto.splitlines():
        if not linha.strip():
            continue
        m = re.match(r'^\s*Habilitação:\s+(.+?)\s*$', linha)
        if m:
            hab = re.sub(r'\s+', ' ', m.group(1))
        if RODAPE.search(linha):
            recentes = []
            if atual:
                atual['continua'] = False
            continue
        if CABECALHO.match(linha):
            cols = {}
            for chave, rot in (('equiv', 'Equivalentes'), ('pre', 'Pré-Requisito'),
                               ('conj', 'Conjunto'), ('prech', 'Pré CH')):
                i = linha.find(rot)
                if i >= 0:
                    cols[chave] = i
            if recentes:
                titulo, secao = titulo_da_tabela(recentes)
            # sem título (só o cabeçalho da página): a tabela continua a anterior
            atual, recentes = None, []
            continue
        if cols is None:
            recentes.append(linha)
            continue
        m = CODIGO.match(linha)
        if m:
            t = TIPO.search(linha, m.end() - 1)
            if not t:
                atual = None
                recentes.append(linha)
                continue
            col_nome = m.end() + len(linha[m.end():]) - len(linha[m.end():].lstrip())
            depois = list(re.finditer(r'\S+', linha[t.end():]))
            nums = []
            for d in depois:
                if not re.fullmatch(r'\d{1,4}', d.group()) or len(nums) == 2:
                    break
                nums.append(d)
            desde = t.end() + (nums[-1].end() if nums else 0)
            atual = {'hab': hab, 'secao': secao[0], 'fase': secao[1], 'titulo': titulo,
                     'codigo': m.group(1), 'nome': linha[col_nome:t.start()].strip(),
                     'tipo': t.group(1).capitalize(), 'ha': int(nums[0].group()) if nums else None,
                     'tokens': [(p, x, 0) for p, x in tokens_a_direita(linha, desde)],
                     'col_nome': col_nome, 'col_tipo': t.start(), 'continua': True, 'n': 0,
                     'col_min': min(cols.values()) if cols else t.end(),
                     'hcols': dict(cols)}
            regs.append(atual)
            recentes = []
            continue
        if not atual or not atual['continua']:
            recentes.append(linha)
            continue
        inicio = len(linha) - len(linha.lstrip())
        if RODAPE.search(linha) or inicio < atual['col_nome'] - 2:
            atual['continua'] = False
            recentes.append(linha)
            continue
        trecho = re.match(r'\S+(?: {1,2}\S+)*', linha[inicio:]).group()
        fim = inicio + len(trecho)
        desde = 0
        # texto entre o nome e as colunas de códigos, ou palavra que não é
        # código nas colunas: é a ementa ou o título da próxima tabela
        meio = [p for p, _ in tokens_a_direita(linha, fim) if p < atual['col_min'] - 3]
        nome_cont = abs(inicio - atual['col_nome']) <= 2
        resto = tokens_a_direita(linha, fim if nome_cont else inicio)
        if fase_do_texto(linha) or any(not TOKEN_COLUNA.match(x) for _, x in resto):
            atual['continua'] = False
            recentes.append(linha)
            continue
        if abs(inicio - atual['col_nome']) <= 2:
            if fim > atual['col_tipo'] or meio:
                atual['continua'] = False  # ementa: acabou o registro
                recentes.append(linha)
                continue
            atual['nome'] += ' ' + trecho
            desde = fim
        atual['n'] += 1
        atual['tokens'] += [(p, x, atual['n']) for p, x in tokens_a_direita(linha, max(desde, atual['col_tipo']))]
    for r in regs:
        r['nome'] = re.sub(r'\s+', ' ', r['nome']).strip()
        r['cols'] = separar_colunas(r.pop('tokens'), r.pop('hcols'))
        for k in ('col_nome', 'col_tipo', 'continua', 'n'):
            r.pop(k)
    return regs


def tokens_a_direita(linha, desde):
    return [(m.start(), m.group()) for m in re.finditer(r'\S+', linha) if m.start() >= desde]


def separar_colunas(tokens, hcols):
    """Cada palavra vai para a coluna do cabeçalho cujo início está mais perto
    (pela esquerda, com folga). 'eh'/'ou' seguem a palavra anterior da mesma linha."""
    saida = {k: [] for k in ('equiv', 'pre', 'conj', 'prech')}
    if not hcols:
        return {k: '' for k in saida}
    ordem = sorted(hcols.items(), key=lambda kv: kv[1])
    ultimo = None
    for p, t, n in sorted(tokens, key=lambda x: (x[2], x[0])):
        if t in ('eh', 'ou') and ultimo is not None:
            col = ultimo
        else:
            col = ordem[0][0]
            for k, ini in ordem:
                if p >= ini - 3:
                    col = k
        ultimo = col
        saida[col].append(t)
    return {k: ' '.join(v) for k, v in saida.items()}


# ---------------------------------------------------------------- expressões

def tokens_expr(expr):
    """Só códigos, parênteses e operadores. Dois códigos seguidos (o "eh" se
    perde em algumas quebras de linha do PDF) ganham um "eh" entre eles;
    operador sobrando no fim sai."""
    toks = [t for t in re.findall(r'\(|\)|[A-Za-z0-9]+', expr)
            if t in ('(', ')', 'eh', 'ou') or CODIGO_SOLTO.fullmatch(t)]
    out = []
    for t in toks:
        if out and (CODIGO_SOLTO.fullmatch(t) or t == '(') and (CODIGO_SOLTO.fullmatch(out[-1]) or out[-1] == ')'):
            out.append('eh')
        if t in ('eh', 'ou') and (not out or out[-1] in ('eh', 'ou', '(')):
            continue
        if t == ')' and out and out[-1] in ('eh', 'ou'):
            out.pop()
        out.append(t)
    while out and out[-1] in ('eh', 'ou'):
        out.pop()
    return out


def analisar(expr):
    """'(A eh B) ou C' -> árvore ('ou', [('e', ['A', 'B']), 'C']); None se ilegível."""
    toks = tokens_expr(expr)
    pos = [0]

    def ver():
        return toks[pos[0]] if pos[0] < len(toks) else None

    def comer():
        pos[0] += 1
        return toks[pos[0] - 1]

    def ou():
        filhos = [e()]
        while ver() == 'ou':
            comer()
            filhos.append(e())
        return filhos[0] if len(filhos) == 1 else ('ou', filhos)

    def e():
        filhos = [atomo()]
        while ver() in ('eh', 'e'):
            comer()
            filhos.append(atomo())
        return filhos[0] if len(filhos) == 1 else ('e', filhos)

    def atomo():
        t = ver()
        if t == '(':
            comer()
            r = ou()
            if comer() != ')':
                raise ValueError
            return r
        if t and CODIGO_SOLTO.fullmatch(t):
            return comer()
        raise ValueError

    if not toks:
        return None
    try:
        arv = ou()
        if pos[0] != len(toks):
            raise ValueError
        return arv
    except (ValueError, IndexError):
        return 'ILEGIVEL'


def exigidos(arv):
    """Códigos exigidos em qualquer caso: 'e' une, 'ou' intersecta."""
    if arv is None:
        return set()
    if isinstance(arv, str):
        return {arv}
    op, filhos = arv
    conjs = [exigidos(f) for f in filhos]
    return set().union(*conjs) if op == 'e' else set.intersection(*conjs)


def codigos(arv):
    if arv is None:
        return set()
    if isinstance(arv, str):
        return {arv}
    return set().union(*(codigos(f) for f in arv[1]))


def texto_expr(arv, topo=True):
    if isinstance(arv, str):
        return arv
    op, filhos = arv
    s = f' {op} '.join(texto_expr(f, False) for f in filhos)
    return s if topo else f'({s})'


# ---------------------------------------------------------------- montar o .txt

def sem_acento(s):
    return ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c) != 'Mn')


def slug(s):
    return re.sub(r'[^a-z0-9]+', '_', sem_acento(s).lower()).strip('_')


def titulo_nome(s):
    """'ENGENHARIA DE CONTROLE E AUTOMAÇÃO' -> 'Engenharia de Controle e Automação'"""
    pequenas = {'de', 'da', 'do', 'das', 'dos', 'e', 'em', 'a', 'o', 'para', 'com'}
    partes = re.split(r'(\s+|-|\(|\))', s.strip())
    out = []
    for i, p in enumerate(partes):
        b = p.lower()
        out.append(b if (b in pequenas and i) else b.capitalize())
    return ''.join(out)


def habilitacoes_finais(habs):
    """Blocos cujo nome junta outros com " e " (ex.: "Bacharelado e Licenciatura
    em Matemática") são núcleo comum; os outros são habilitações finais.
    Cada final leva os comuns que citam a palavra dela (Bacharelado,
    Licenciatura...). -> [(final, [blocos])]"""
    if len(habs) <= 1:
        return [(h, [h]) for h in habs]
    comuns = [h for h in habs if re.search(r'\se\s', h)]
    finais = [h for h in habs if h not in comuns]
    if not finais:
        return [(h, [h]) for h in habs]
    out = []
    for f in finais:
        m = HAB_PALAVRA.search(f)
        palavra = m.group().lower()[:8] if m else None
        usa = [c for c in comuns if palavra is None or palavra in c.lower()] or comuns
        out.append((f, [b for b in habs if b in usa or b == f]))
    return out


def montar(cab, regs, blocos, hab_nome, varias, fonte, vigente=True):
    """-> (texto do .txt, avisos, resumo)"""
    avisos = []
    meus = [r for r in regs if r['hab'] in blocos]
    grade, rol = {}, {'opt': {}, 'livre': {}}
    sem_fase = []
    for r in meus:
        if r['tipo'] == 'Ex':
            continue
        if r['tipo'] == 'Op':
            alvo = rol['livre' if r['secao'] == 'livre' else 'opt']
            if r['codigo'] not in grade and r['codigo'] not in rol['opt'] and r['codigo'] not in rol['livre']:
                alvo[r['codigo']] = r
            continue
        if r['codigo'] in grade:
            continue
        if r['ha'] is None:
            avisos.append(f"{r['codigo']} ({r['nome']}) sem h/a no PDF; ficou de fora")
            continue
        grade[r['codigo']] = r
        if r['secao'] != 'fase':
            sem_fase.append(r)
    for c in grade:
        for k in ('opt', 'livre'):
            rol[k].pop(c, None)
    if not grade:
        return None, ['nenhuma disciplina obrigatória'], {}

    # equivalências: só as alternativas de um código só ("A ou B ou (C eh D)" -> A, B)
    def simples(expr):
        out = []
        for alt in re.split(r'\bou\b', expr or ''):
            a = alt.replace('(', ' ').replace(')', ' ').strip()
            if CODIGO_SOLTO.fullmatch(a):
                out.append(a)
        return out

    # duas caixas da mesma fase que são equivalentes entre si (ex.: DAS5332 e
    # EAS5332): fica a que vem primeiro no PDF, a outra vira equivalência e
    # os pré-requisitos que citam a outra passam a citar a que ficou
    equivs, troca = {}, {}
    ordem = list(grade)
    for c in ordem:
        if c not in grade:
            continue
        for e in simples(grade[c]['cols']['equiv']):
            if e in grade and e != c and grade[e]['fase'] == grade[c]['fase']:
                fica, sai = (c, e) if ordem.index(c) < ordem.index(e) else (e, c)
                avisos.append(f"{fica} e {sai} são equivalentes na mesma fase; ficou {fica} "
                              f"({sai} vira equivalência)")
                equivs[sai] = fica
                troca[sai] = fica
                del grade[sai]
                if sai == c:
                    break
    atuais = set(grade) | set(rol['opt']) | set(rol['livre'])
    duplas = set()
    for c, r in list(grade.items()) + list(rol['opt'].items()) + list(rol['livre'].items()):
        for e in simples(r['cols']['equiv']):
            if e in atuais or e in duplas or e in troca:
                continue
            if e in equivs and equivs[e] != c:
                duplas.add(e)
                del equivs[e]
                continue
            equivs[e] = c

    fases = sorted({r['fase'] for r in grade.values() if r['secao'] == 'fase'})
    ultima = (fases[-1] if fases else 0) + 1
    if sem_fase:
        sem_fase = [r for r in sem_fase if r['codigo'] in grade]
    if sem_fase:
        titulos = sorted({r['titulo'] or '(sem título)' for r in sem_fase})
        avisos.append(f'{len(sem_fase)} obrigatória(s) fora das fases (títulos: {"; ".join(titulos)}); '
                      f'ficaram na fase {ultima}')
        for r in sem_fase:
            r['fase'] = ultima

    conhecidos = set(grade) | set(rol['opt']) | set(rol['livre']) | set(troca)

    def podar(arv):
        """Tira de um "ou" as alternativas que citam código que não está no
        currículo (código antigo). Se sobrar nenhuma, fica como estava."""
        if isinstance(arv, str) or arv is None:
            return arv
        op, filhos = arv
        filhos = [podar(f) for f in filhos]
        if op == 'ou':
            bons = [f for f in filhos if codigos(f) <= conhecidos]
            if bons and len(bons) < len(filhos):
                filhos = bons
        return filhos[0] if len(filhos) == 1 else (op, filhos)

    def trocar(arv):
        if isinstance(arv, str):
            return troca.get(arv, arv)
        return (arv[0], [trocar(f) for f in arv[1]])

    # pré-requisitos e Pré CH ("2300 hs")
    for r in grade.values():
        todas = ' '.join(r['cols'].values())
        prech = re.search(r'(\d+)\s*hs\b', todas) or re.fullmatch(r'\s*(\d{3,4})\s*', r['cols']['conj'] or '')
        r['preCH'] = int(prech.group(1)) if prech else 0
        arv = analisar(r['cols']['pre'])
        r['expr'], r['pre'] = '', []
        if arv == 'ILEGIVEL':
            avisos.append(f"{r['codigo']}: pré-requisito ilegível: {r['cols']['pre']}")
            r['expr'] = r['cols']['pre']
            continue
        if arv is None:
            continue
        original = arv
        arv = trocar(podar(arv))
        exig = exigidos(arv)
        validos = sorted(c for c in exig if c in grade and grade[c]['fase'] < r['fase'])
        fora = sorted(exig - set(validos))
        r['pre'] = validos
        if (isinstance(arv, tuple) and arv[0] == 'ou') or fora:
            r['expr'] = texto_expr(original)
        for c in fora:
            if c in grade:
                avisos.append(f"{r['codigo']}: pré-requisito {c} está na mesma fase ou depois; ficou de fora")
            else:
                avisos.append(f"{r['codigo']}: pré-requisito {c} não está na grade desta habilitação; ficou de fora")

    # nomes repetidos: o site exige nomes únicos
    vistos = {}
    for r in grade.values():
        vistos.setdefault(r['nome'], []).append(r)
    for nome, rs in vistos.items():
        if len(rs) > 1:
            for r in rs:
                r['nome'] = f"{nome} ({r['codigo']})"

    soma_ob = sum(r['ha'] for r in grade.values())
    hoje = datetime.date.today().strftime('%d/%m/%Y')
    nome = titulo_nome(cab['nome'])
    out = [f"# {nome} (curso {cab['codigo']}), currículo {cab['curriculo']}"
           + (f' — {hab_nome}' if varias else ''),
           f'# Gerado por ferramentas/baixar_curriculos.py em {hoje}, a partir do PDF do CAGR:',
           f'#   {URL.format(cab["codigo"]) if vigente else URL_CURRICULO.format(cab["codigo"], cab["curriculo"])}',
           f'#   (texto em files/ufsc/fontes/{fonte}). Não oficial: confira sempre no CAGR.',
           '#',
           f"# curso: {cab['codigo']}",
           f"# curriculo: {cab['curriculo']}",
           f'# habilitacao: {hab_nome}',
           '# situacao: automatico',
           f"# ch_obrigatoria_pdf: {cab['ch_obrigatoria'] or '?'}",
           f'# ch_obrigatoria_grade: {soma_ob}']
    if varias:
        out.append(f'# blocos do PDF usados: {"; ".join(blocos)}')
    out += ['#',
            '# As linhas "# pre (CAGR): ..." guardam o pré-requisito completo do CAGR,',
            '# com "ou". Em "pre:" ficam só os códigos exigidos em todas as alternativas.']
    if avisos:
        out.append('#')
        out.append('# Avisos (revisar à mão):')
        out += [f'#   - {a}' for a in avisos]
    out.append('')

    porfase = {}
    for r in grade.values():
        porfase.setdefault(r['fase'], []).append(r)
    opt_ha = cab['ch_optativa']
    for f in sorted(porfase):
        out.append(f'[Fase {f}]')
        wn = max(len(r['nome']) for r in porfase[f])
        for r in porfase[f]:
            if r['expr']:
                out.append(f"# pre (CAGR): {r['expr']}")
            if re.search(r'[A-Z]{3}\d{4}', r['cols']['conj'] or ''):
                out.append(f"# conjunto (CAGR): {r['cols']['conj']}")
            campos = [r['codigo'], r['nome'].ljust(wn), f"ha: {r['ha']}"]
            if r['pre']:
                campos.append('pre: ' + ', '.join(r['pre']))
            if r.get('preCH'):
                campos.append(f"preCH: {r['preCH']}")
            out.append(' | '.join(campos))
        if f == max(porfase) and opt_ha:
            out.append(f'OPT        | Optativas | ha: {opt_ha} | optativa')
        out.append('')

    for k, titulo in (('opt', 'Optativas Profissionalizantes'), ('livre', 'Optativas Livres')):
        if not rol[k]:
            continue
        rs = list(rol[k].values())
        wn = max(len(r['nome']) for r in rs)
        out.append(f'[{titulo}]')
        for r in rs:
            campos = [r['codigo'], r['nome'].ljust(wn)]
            if r['ha'] is not None:
                campos.append(f"ha: {r['ha']}")
            out.append(' | '.join(campos).rstrip())
        out.append('')

    if equivs:
        out.append('[Equivalências]')
        out += [f'{antigo} = {equivs[antigo]}' for antigo in sorted(equivs)]
        out.append('')

    resumo = {'fases': len(porfase), 'obrigatorias': len(grade), 'optativas': len(rol['opt']) + len(rol['livre']),
              'soma_ob': soma_ob, 'avisos': len(avisos)}
    return '\n'.join(out), avisos, resumo


def gerar():
    if not os.path.isdir(PASTA_FONTES):
        sys.exit('Sem files/ufsc/fontes/: rode antes o passo "baixar".')
    os.makedirs(PASTA_CURRICULOS, exist_ok=True)
    for velho in os.listdir(PASTA_CURRICULOS):
        if velho.endswith('.txt'):
            os.remove(os.path.join(PASTA_CURRICULOS, velho))
    catalogo = []
    vig = vigentes()
    fontes = sorted(os.listdir(PASTA_FONTES), key=lambda n: (int(n.split('_')[0]), n))
    for fonte in fontes:
        with open(os.path.join(PASTA_FONTES, fonte), encoding='utf-8') as f:
            texto = f.read()
        cab = ler_cabecalho(texto)
        regs = ler_tabelas(texto)
        habs = list(dict.fromkeys(r['hab'] for r in regs))
        finais = habilitacoes_finais(habs)
        varias = len(finais) > 1
        if not regs:
            catalogo.append((cab, '', '', None, ['nenhuma tabela de disciplinas no PDF']))
            continue
        for hab, blocos in finais:
            base = f"{cab['codigo']}_{slug(cab['nome'])}_{cab['curriculo']}"
            arq = base + (f'_{slug(hab)}' if varias else '') + '.txt'
            txt, avisos, resumo = montar(cab, regs, blocos, hab, varias, fonte,
                                         vigente=cab['curriculo'] >= vig.get(int(cab['codigo']), ''))
            if txt is None:
                catalogo.append((cab, hab, '', None, avisos))
                continue
            with open(os.path.join(PASTA_CURRICULOS, arq), 'w', encoding='utf-8', newline='\n') as f:
                f.write(txt)
            catalogo.append((cab, hab, arq, resumo, avisos))
        print(f"{cab['codigo']}: {cab['nome']} — {len(finais)} arquivo(s)", file=sys.stderr)

    with open(ARQ_CATALOGO, 'w', encoding='utf-8', newline='\n') as f:
        f.write('# Catálogo dos currículos gerados por ferramentas/baixar_curriculos.py.\n')
        f.write('# curso | nome | currículo | habilitação | arquivo | fases | obrigatórias | '
                'h/a obrigatórias (grade/PDF) | avisos\n')
        for cab, hab, arq, res, avisos in catalogo:
            if res:
                ch = f"{res['soma_ob']}/{cab['ch_obrigatoria'] or '?'}"
                f.write(f"{cab['codigo']} | {titulo_nome(cab['nome'])} | {cab['curriculo']} | {hab} | {arq} | "
                        f"{res['fases']} | {res['obrigatorias']} | {ch} | {len(avisos)}\n")
            else:
                f.write(f"{cab['codigo']} | {titulo_nome(cab['nome'])} | {cab['curriculo']} | {hab} | - | "
                        f"- | - | - | {'; '.join(avisos)}\n")
    escrever_lista(catalogo)
    n = sum(1 for c in catalogo if c[3])
    print(f'{n} currículos gravados em {os.path.relpath(PASTA_CURRICULOS, RAIZ)}; '
          f'catálogo em {os.path.relpath(ARQ_CATALOGO, RAIZ)}', file=sys.stderr)


def nome_na_lista(cab, hab, varias):
    """-> (nome exibido, grupo). 'ENGENHARIA NAVAL [Campus Joinville]', 20251 ->
    ('Engenharia Naval (2025)', 'Joinville')."""
    bruto = cab['nome']
    m = re.search(r'\[\s*campus\s+(?:de\s+)?([^\]]+)\]', bruto, re.I)
    grupo = titulo_nome(m.group(1)).strip() if m else 'Florianópolis'
    bruto = re.sub(r'\s*\[[^\]]*\]\s*', ' ', bruto).strip()
    if re.match(r'ead', bruto, re.I):
        grupo = 'EaD'
        bruto = re.sub(r'^ead[_\s-]*(uab)?[\s-]*', '', bruto, flags=re.I).strip()
    nome = titulo_nome(bruto)
    nome = re.sub(r'\b(Abi|Ead|Uab|Efc|Ii|Iii|Iv)\b', lambda x: x.group().upper(), nome)
    if varias and hab:
        m = re.search(r'(Bacharelado e Licenciatura|Licenciatura e Bacharelado|Licenciatura|Bacharelado|Bacharel|Psicólogo|Ciclo Básico)', hab, re.I)
        nome += ' – ' + (m.group(1).capitalize() if m else hab)
    if grupo not in ('Florianópolis', 'EaD'):
        nome += f' – {grupo}'
    elif grupo == 'EaD':
        nome += ' – EaD'
    cur = cab['curriculo']
    if re.fullmatch(r'\d{5}', cur):
        nome += f' ({cur[:4]})' if cur[4] == '1' else f' ({cur[:4]}/{cur[4]})'
        if int(cur[:4]) < 2015:
            grupo = 'Currículos antigos'
    return nome, grupo


def escrever_lista(catalogo):
    """files/ufsc/lista.txt: os currículos gerados que o site mostra na lista."""
    itens = []
    for cab, hab, arq, res, _ in catalogo:
        if not res or (cab['codigo'], cab['curriculo']) in REVISADOS:
            continue
        varias = sum(1 for c in catalogo if c[0]['codigo'] == cab['codigo']
                     and c[0]['curriculo'] == cab['curriculo'] and c[3]) > 1
        nome, grupo = nome_na_lista(cab, hab, varias)
        itens.append((ORDEM_GRUPOS.index(grupo) if grupo in ORDEM_GRUPOS else len(ORDEM_GRUPOS),
                      sem_acento(nome).lower(), arq, nome, grupo))
    itens.sort()
    with open(ARQ_LISTA, 'w', encoding='utf-8', newline='\n') as f:
        f.write('# Currículos gerados do CAGR que aparecem na lista do site (depois dos de\n'
                '# files/curriculos/lista.txt). Gerado por ferramentas/baixar_curriculos.py.\n'
                '#   arquivo.txt | Nome exibido | grupo\n')
        for _, _, arq, nome, grupo in itens:
            f.write(f'{arq} | {nome} | {grupo}\n')


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    sub = ap.add_subparsers(dest='passo', required=True)
    d = sub.add_parser('descobrir', help='varre os códigos de curso no CAGR')
    d.add_argument('--de', type=int, default=1)
    d.add_argument('--ate', type=int, default=1999)
    v = sub.add_parser('antigos', help='procura o currículo anterior de cada curso')
    v.add_argument('cursos', nargs='*', type=int, help='códigos (padrão: todos os de files/ufsc/fontes/)')
    v.add_argument('--desde', type=int, default=20171, help='só cursos com vigente deste em diante')
    b = sub.add_parser('baixar', help='baixa os PDFs e extrai o texto')
    b.add_argument('cursos', nargs='*', type=int, help='códigos (padrão: os de files/ufsc/cursos.txt)')
    sub.add_parser('gerar', help='gera os .txt a partir de files/ufsc/fontes/')
    t = sub.add_parser('tudo', help='descobrir, baixar e gerar')
    t.add_argument('--de', type=int, default=1)
    t.add_argument('--ate', type=int, default=1999)
    a = ap.parse_args()

    sys.stdout.reconfigure(encoding='utf-8')
    sys.stderr.reconfigure(encoding='utf-8')
    if a.passo in ('descobrir', 'tudo'):
        descobrir(a.de, a.ate)
    if a.passo == 'antigos':
        antigos(a.cursos, a.desde)
    if a.passo in ('baixar', 'tudo'):
        cursos = getattr(a, 'cursos', None) or ler_cursos()
        baixar(cursos)
    if a.passo in ('gerar', 'tudo'):
        gerar()


if __name__ == '__main__':
    main()
