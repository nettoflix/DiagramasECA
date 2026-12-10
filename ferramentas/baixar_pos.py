#!/usr/bin/env python3
"""Lê o horário da PósAutomação (PPGEAS/UFSC) dos PDFs do site e grava as turmas.

As turmas da pós não estão no CAGR (só no CAPG, que pede login). A
PósAutomação publica o horário de cada bimestre em PDF na página
https://posautomacao.ufsc.br/calendarios-e-horarios/ ("1º Bimestre 2027",
"2º Bimestre 2027"...). Este script:

  1. abre essa página e acha os links "Horário-PosAutomação-<ano>-<n>º-Bimestre";
  2. baixa os PDFs do semestre (bimestres 1 e 2 = semestre 1; 3 e 4 = semestre 2);
  3. lê a tabela de cada PDF pela posição das células: a coluna diz o dia e o
     texto "[8h20 às 10h]" diz o horário;
  4. confere tudo (código, horário que existe na grade, número mínimo de
     disciplinas) e só então grava files/turmas/pos/<semestre>.json.

Formato: o mesmo do baixar_turmas.py (o do MatrUFSC), com a chave "POS":

    {"DATA": ..., "FONTE": [url, ...], "POS": [disciplina, ...]}
    disciplina = [código, NOME EM ASCII, nome, [turma]]
    turma = ["PÓS", horas_aula, 0, 0, 0, 0, 0, [horários], [professores], marcas]
    horário = "2.0820-2b1 / PosAuto-PosAuto 1": como no CAGR, mais "b1"/"b2"
              quando a aula é só num bimestre (disciplina bimestral, "*" no
              PDF). Sem "b": a aula vale o semestre todo ("**" no PDF).

O PDF não informa vagas nem créditos: as vagas ficam 0 e as horas-aula são
estimadas pelas aulas por semana (metade, se bimestral).

Uso:
    python ferramentas/baixar_pos.py            # semestre mais novo publicado
    python ferramentas/baixar_pos.py 20271      # um semestre
    python ferramentas/baixar_pos.py --pdf a.pdf b.pdf --semestre 20271
                                                # PDFs já baixados (teste)
Precisa do pdfplumber (pip install pdfplumber). Roda à mão pelo GitHub
Actions (.github/workflows/turmas-pos.yml); o horário da pós muda pouco.
Se a leitura não passar na conferência, sai com erro e não grava nada.
"""
import json
import os
import re
import sys
import unicodedata
import urllib.parse
import urllib.request
from datetime import datetime

PAGINA = 'https://posautomacao.ufsc.br/calendarios-e-horarios/'
PASTA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'files', 'turmas', 'pos')
AGENTE = 'fluxograma-eca/1.0 (leitura do horário publicado)'
# início das aulas na grade da UFSC (o mesmo de web/grade.js)
HORARIOS = ['0730', '0820', '0910', '1010', '1100', '1330', '1420', '1510', '1620', '1710',
            '1830', '1920', '2020', '2110']
DIAS = {'segunda': 2, 'terça': 3, 'terca': 3, 'quarta': 4, 'quinta': 5, 'sexta': 6, 'sábado': 7, 'sabado': 7}
MINIMO = 8   # menos disciplinas que isso num PDF: leitura suspeita
RE_COD = re.compile(r'^([A-Z]{3})\s?(\d{6,7})(\*{1,2})')
# "[8h20 às 10h]"; aceita sem o "às" ("[15h10 16h50]", erro do PDF de 2027) ou com hífen
RE_HORA = re.compile(r'\[\s*(\d{1,2})h(\d{2})?\s*(?:às|as|a|-|–)?\s*(\d{1,2})h(\d{2})?\s*\]')


def baixar(url):
    req = urllib.request.Request(url, headers={'User-Agent': AGENTE})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def achar_pdfs(semestre=None):
    """-> (semestre, [(bimestre, url)]) do semestre pedido ou do mais novo."""
    texto = baixar(PAGINA).decode('utf-8', 'replace')
    achados = {}
    for url in re.findall(r'href="([^"]+\.pdf)"', texto):
        nome = urllib.parse.unquote(url.rsplit('/', 1)[-1])
        m = re.search(r'Hor[aá]rio-PosAutoma[cç][aã]o-(\d{4})-(\d)', nome, re.I)
        if m:
            ano, bim = m.group(1), int(m.group(2))
            sem = ano + ('1' if bim <= 2 else '2')
            achados.setdefault(sem, {})[bim] = urllib.parse.quote(urllib.parse.unquote(url), safe=':/')
    if not achados:
        sys.exit('Nenhum PDF de horário na página ' + PAGINA)
    sem = semestre or max(achados)
    if sem not in achados:
        sys.exit(f'Semestre {sem} sem PDF na página (há: {", ".join(sorted(achados))})')
    return sem, sorted(achados[sem].items())


def minutos(h, m):
    return int(h) * 60 + int(m or 0)


def aulas_de(ini, fim):
    """[8h20 às 10h] -> ('0820', 2). Aceita até 15 min de diferença no início (18h20 -> 18h30)."""
    slots = [minutos(h[:2], h[2:]) for h in HORARIOS]
    perto = min(range(len(slots)), key=lambda i: abs(slots[i] - ini))
    if abs(slots[perto] - ini) > 15:
        return None
    n = sum(1 for s in slots[perto:] if s < fim)
    return HORARIOS[perto], n


def local_de(sala):
    """'Sala PosAuto 1' -> 'PosAuto-PosAuto 1' (prédio-sala, como no CAGR)."""
    sala = re.sub(r'^Sala\s+', '', sala.strip())
    if 'PosAuto' in sala: predio = 'PosAuto'
    elif 'Blumenau' in sala: predio = 'BLN'
    elif re.match(r'[A-Z]{3}\d', sala): predio = sala[:3]
    else: predio = re.sub(r'\W', '', sala.split()[0]) if sala else ''
    return f'{predio}-{sala}' if predio else ''


def ascii_maiusc(t):
    return unicodedata.normalize('NFD', t).encode('ascii', 'ignore').decode().upper()


def ler_celula(txt):
    """Texto de uma célula -> dict, ou None se não for disciplina (intervalo, reunião)."""
    linhas = [l.strip() for l in txt.split('\n') if l.strip()]
    if not linhas:
        return None
    m = RE_COD.match(linhas[0])
    if not m:
        return None
    codigo = m.group(1) + m.group(2)
    if len(m.group(2)) == 7 and m.group(2).startswith('4100'):
        codigo = m.group(1) + '410' + m.group(2)[4:]   # erro de digitação do PDF: DAS4100113 = DAS410113
    hora = RE_HORA.search(txt)
    nome, profs, sala, i = [], [], '', 1
    while i < len(linhas) and not re.match(r'Profs?\.', linhas[i]) and not linhas[i].startswith('['):
        nome.append(linhas[i]); i += 1
    if i < len(linhas) and re.match(r'Profs?\.', linhas[i]):
        p = re.sub(r'^Profs?\.\s*', '', linhas[i])
        profs = [x.strip() for x in re.split(r',| e ', p) if x.strip()]
        i += 1
    for l in linhas[i:]:
        if l.startswith('[') or re.fullmatch(r'\d', l):
            continue
        sala = l
        break
    nome = re.sub(r'(?<=[a-zà-ú])\d$', '', ' '.join(nome)).strip()   # nota de rodapé colada: "Máquina2"
    nome = re.sub(r'\s+', ' ', nome)
    return {'codigo': codigo, 'bimestral': m.group(3) == '*', 'nome': nome, 'professores': profs,
            'sala': local_de(sala), 'hora': hora}


def ler_pdf(caminho, bimestre):
    """-> lista de aulas [{codigo, nome, bimestral, professores, sala, dia, inicio, aulas, bimestre}]"""
    import pdfplumber
    aulas, erros = [], []
    with pdfplumber.open(caminho) as pdf:
        for pag in pdf.pages:
            palavras = pag.extract_words()
            colunas = []   # (x do centro, dia) dos cabeçalhos "Segunda-feira"...
            for w in palavras:
                t = w['text'].lower()
                if (t.endswith('-feira') or t in ('sábado', 'sabado')) and t.split('-')[0] in DIAS:
                    colunas.append(((w['x0'] + w['x1']) / 2, DIAS[t.split('-')[0]]))
            if len(colunas) < 5:
                erros.append(f'{os.path.basename(caminho)}: não achei os dias da semana no cabeçalho')
                continue
            limites = sorted(colunas)
            # todas as células de todas as tabelas; a que está dentro de outra
            # (o pdfplumber às vezes acha uma "tabela" dentro de uma célula) sai
            todas = {tuple(round(v) for v in c) for tab in pag.find_tables() for c in tab.cells}
            dentro = lambda a, b: a != b and a[0] >= b[0] - 2 and a[1] >= b[1] - 2 and a[2] <= b[2] + 2 and a[3] <= b[3] + 2
            celulas = [c for c in todas if not any(dentro(c, o) for o in todas)]
            for cel in sorted(celulas, key=lambda c: (c[1], c[0])):
                    x0, top, x1, bottom = cel
                    txt = pag.crop((x0, top, x1, bottom)).extract_text() or ''
                    d = ler_celula(txt)
                    if not d:
                        if RE_COD.search(txt.replace('\n', ' ')):
                            erros.append(f'célula com código que não li: {txt[:60]!r}')
                        continue
                    if (x1 - x0) > 1.6 * (limites[1][0] - limites[0][0]):
                        erros.append(f'{d["codigo"]}: célula ocupa mais de um dia')
                        continue
                    cx = (x0 + x1) / 2
                    dia = min(limites, key=lambda c: abs(c[0] - cx))[1]
                    if not d['hora']:
                        erros.append(f'{d["codigo"]}: sem horário "[..h.. às ..h..]"')
                        continue
                    h = d['hora']
                    r = aulas_de(minutos(h.group(1), h.group(2)), minutos(h.group(3), h.group(4)))
                    if not r or r[1] < 1:
                        erros.append(f'{d["codigo"]}: horário fora da grade ({h.group(0)})')
                        continue
                    d.update(dia=dia, inicio=r[0], aulas=r[1], bimestre=bimestre)
                    del d['hora']
                    aulas.append(d)
    return aulas, erros


def juntar(aulas):
    """Aulas dos PDFs -> disciplinas no formato do MatrUFSC."""
    por = {}
    for a in aulas:
        d = por.setdefault(a['codigo'], {'nome': a['nome'], 'prof': [], 'h': [], 'bimestral': a['bimestral'], 'bims': set()})
        if len(a['nome']) > len(d['nome']): d['nome'] = a['nome']
        for p in a['professores']:
            # "Profs. Julio e Rodolfo" num PDF e "Julio Normey e Rodolfo Flesch" no outro
            if any(q == p or q.startswith(p + ' ') for q in d['prof']): continue
            d['prof'] = [q for q in d['prof'] if not p.startswith(q + ' ')] + [p]
        d['bims'].add(a['bimestre'])
        d['h'].append(a)
    saida = []
    for cod in sorted(por):
        d = por[cod]
        # semestral nos dois PDFs com o mesmo horário: uma aula só, sem "b"
        # (a sala pode mudar de um bimestre para o outro: fica a do primeiro)
        h_txt, conta, salas = [], {}, {}
        for a in sorted(d['h'], key=lambda a: a['bimestre']):
            base = f"{a['dia']}.{a['inicio']}-{a['aulas']}"
            conta.setdefault(base, set()).add(a['bimestre'])
            salas.setdefault(base, a['sala'])
        for base, bims in sorted(conta.items()):
            sala = salas[base]
            if not d['bimestral'] and (bims == {1, 2} or len(d['bims']) == 1):
                bs = ['']   # semestral: vale o semestre todo
            else:
                bs = [f'b{b}' for b in sorted(bims)]
            for b in bs:
                h_txt.append(f'{base}{b} / {sala}' if sala else f'{base}{b}')
        # horas-aula: aulas por semana; bimestral conta metade
        semana = 0
        for t in h_txt:
            m = re.match(r'\d\.\d{4}-(\d+)(b[12])?', t)
            semana += int(m.group(1)) / (2 if m.group(2) else 1)
        marca = '[Pós-graduação] ' + ('[Bimestral]' if d['bimestral'] else '[Semestral]')
        turma = ['PÓS', round(semana * 18), 0, 0, 0, 0, 0, h_txt, d['prof'], marca]
        saida.append([cod, ascii_maiusc(d['nome']), d['nome'], [turma]])
    return saida


def conferir(disc, por_pdf):
    erros = []
    for nome, n in por_pdf.items():
        if n < MINIMO:
            erros.append(f'{nome}: só {n} disciplinas lidas (mínimo {MINIMO})')
    for d in disc:
        if not re.fullmatch(r'[A-Z]{3}\d{6}', d[0]): erros.append(f'código estranho: {d[0]}')
        if not d[2]: erros.append(f'{d[0]}: sem nome')
        for h in d[3][0][7]:
            if not re.fullmatch(r'[2-7]\.\d{4}-\d+(b[12])? / .+|[2-7]\.\d{4}-\d+(b[12])?', h):
                erros.append(f'{d[0]}: horário estranho {h!r}')
    return erros


def main():
    args = sys.argv[1:]
    if '--pdf' in args:
        i = args.index('--pdf')
        sem = args[args.index('--semestre') + 1] if '--semestre' in args else '00000'
        pdfs = [a for a in args[i + 1:] if not a.startswith('--') and a != sem]
        fontes = [(n + 1, p) for n, p in enumerate(pdfs)]
        locais = fontes
    else:
        sem, fontes = achar_pdfs(args[0] if args else None)
        locais = []
        import tempfile
        tmp = tempfile.mkdtemp()
        for bim, url in fontes:
            caminho = os.path.join(tmp, f'b{bim}.pdf')
            with open(caminho, 'wb') as f: f.write(baixar(url))
            locais.append((bim, caminho))
            print('baixado', urllib.parse.unquote(url))
    aulas, erros, por_pdf = [], [], {}
    for bim, caminho in locais:
        b = 1 if bim in (1, 3) else 2
        a, e = ler_pdf(caminho, b)
        aulas += a; erros += e
        por_pdf[f'{bim}º bimestre'] = len({x['codigo'] for x in a})
    disc = juntar(aulas)
    erros += conferir(disc, por_pdf)
    if erros:
        print('A leitura não passou na conferência; nada foi gravado:', file=sys.stderr)
        for e in erros: print('  - ' + e, file=sys.stderr)
        sys.exit(1)
    os.makedirs(PASTA, exist_ok=True)
    destino = os.path.join(PASTA, sem + '.json')
    dados = {'DATA': datetime.now().strftime('%d/%m/%y - %H:%M'),
             'FONTE': [urllib.parse.unquote(u) for _, u in fontes], 'POS': disc}
    if os.path.exists(destino):
        with open(destino, encoding='utf-8') as f: velho = json.load(f)
        if velho.get('POS') == disc:
            print(f'{destino}: sem mudança ({len(disc)} disciplinas)')
            return
    with open(destino, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(dados, f, ensure_ascii=False, separators=(',', ':'))
    print(f'{destino}: {len(disc)} disciplinas, {sum(len(d[3][0][7]) for d in disc)} aulas')


if __name__ == '__main__':
    main()
