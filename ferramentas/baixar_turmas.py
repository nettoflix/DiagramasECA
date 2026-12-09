#!/usr/bin/env python3
"""Baixa as turmas de um semestre da página pública do CAGR.

A página "Cadastro de Turmas" do CAGR
(https://cagr.sistemas.ufsc.br/modules/comunidade/cadastroTurmas/) é aberta,
sem login. Este script faz a mesma busca que um navegador faria (semestre +
campus, sem filtro), percorre as páginas do resultado (50 turmas por página)
e grava um JSON no formato que o MatrUFSC usa, para a página web/grade.html:

    {"DATA": "09/12/26 - 18:40", "FLO": [disciplina, ...]}
    disciplina = [código, NOME EM ASCII E MAIÚSCULAS, nome, [turma, ...]]
    turma = [turma, horas_aula, vagas_ofertadas, vagas_ocupadas,
             alunos_especiais, saldo_vagas, pedidos_sem_vaga,
             [horários], [professores], marcas]
    horário = "2.1010-2 / CTC-CTC105": dia (2 = segunda), hora de início
              (10:10), número de aulas seguidas, prédio e sala.

Diferença do MatrUFSC: as marcas que o CAGR mostra embaixo do nome
("[Cancelada]", "*ENGENHARIA DE CONTROLE E AUTOMAÇÃO" = turma reservada a um
curso) variam de turma para turma, então ficam num 10º campo da turma
(texto, vazio se não houver), e o nome da disciplina fica limpo. Quem lê só
os 9 primeiros campos (o formato do MatrUFSC) continua funcionando.

Uso:
    python ferramentas/baixar_turmas.py                 # semestre mais novo, FLO
    python ferramentas/baixar_turmas.py 20271 FLO JOI   # semestre e campi
Grava em files/turmas/<semestre>_<campus>.json e atualiza
files/turmas/lista.txt. Só regrava o arquivo se alguma turma mudou (a data
da coleta sozinha não conta) e nunca grava uma leitura incompleta (sai com
erro). O GitHub Actions (.github/workflows/turmas.yml) roda isto todo dia às
3h da manhã (Brasília). Espera meio segundo entre as páginas, para não pesar
no servidor da UFSC.
"""
import html
import json
import os
import re
import sys
import time
import unicodedata
import urllib.parse
import urllib.request
import http.cookiejar
from datetime import datetime

BASE = 'https://cagr.sistemas.ufsc.br'
PAGINA = BASE + '/modules/comunidade/cadastroTurmas/'
CAMPI = {'EAD': '0', 'FLO': '1', 'JOI': '2', 'CBS': '3', 'ARA': '4', 'BLN': '5'}
PASTA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'files', 'turmas')
PAUSA = 0.5


class Cagr:
    def __init__(self):
        self.op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
        self.op.addheaders = [('User-Agent', 'fluxograma-eca/1.0 (leitura das turmas publicadas)')]
        self.acao = self.viewstate = None

    def _ler(self, resp):
        bruto = resp.read()
        m = re.search(r'charset=([\w-]+)', resp.headers.get('Content-Type', ''))
        try:
            texto = bruto.decode(m.group(1) if m else 'utf-8')
        except (UnicodeDecodeError, LookupError):
            texto = bruto.decode('latin-1')
        vs = re.search(r'name="javax\.faces\.ViewState"[^>]*value="([^"]+)"', texto)
        if vs:
            self.viewstate = vs.group(1)
        ac = re.search(r'name="formBusca" method="post" action="([^"]+)"', texto)
        if ac:
            self.acao = html.unescape(ac.group(1))
        return texto

    def abrir(self):
        texto = self._ler(self.op.open(PAGINA))
        sel = re.search(r'name="formBusca:selectSemestre".*?</select>', texto, re.S).group(0)
        return [v for v in re.findall(r'<option value="(\d{5})"', sel) if v[:2] == '20']

    def _post(self, extra):
        dados = {
            'AJAXREQUEST': '_viewRoot', 'formBusca': 'formBusca',
            'formBusca:selectDepartamento': '', 'formBusca:selectCursosGraduacao': '0',
            'formBusca:codigoDisciplina': '', 'formBusca:filterDisciplina': '',
            'formBusca:j_id102': '', 'formBusca:filterProfessor': '',
            'formBusca:selectDiaSemana': '0', 'formBusca:selectHorarioSemana': '',
            'javax.faces.ViewState': self.viewstate,
        }
        dados.update(extra)
        return self._ler(self.op.open(BASE + self.acao, urllib.parse.urlencode(dados).encode()))

    def buscar(self, semestre, campus):
        self.base = {'formBusca:selectSemestre': semestre, 'formBusca:selectCampus': CAMPI[campus]}
        return self._post(dict(self.base, **{'formBusca:j_id119': 'formBusca:j_id119'}))

    def pagina(self, n):
        return self._post(dict(self.base, **{'formBusca:dataScroller1': str(n), 'ajaxSingle': 'formBusca:dataScroller1'}))


def limpar(celula):
    partes = re.split(r'<br\s*/?>', celula)
    return [html.unescape(re.sub(r'<[^>]+>', '', p)).strip() for p in partes if re.sub(r'<[^>]+>', '', p).strip()]


def numero(txt):
    return int(txt) if re.fullmatch(r'\d+', txt or '') else 0


def ler_linhas(texto):
    """Linhas da tabela de resultados: (código, nome, turma)."""
    linhas = []
    for tr in re.findall(r'<tr class="rich-table-(?:first)?row[^"]*".*?</tr>', texto, re.S):
        tds = re.findall(r'<td class="rich-table-cell"[^>]*>(.*?)</td>', tr, re.S)
        if len(tds) < 14:
            continue
        cod = limpar(tds[3])
        if not cod or not re.fullmatch(r'[A-Z]{3}\d{4}', cod[0]):
            continue
        nome = limpar(tds[5])
        c = lambda i: (limpar(tds[i]) or [''])[0]
        turma = [c(4), numero(c(6)), numero(c(7)), numero(c(8)), numero(c(9)),
                 numero(c(10)), numero(c(11)), limpar(tds[12]), limpar(tds[13]), ' '.join(nome[1:])]
        linhas.append((cod[0], nome[0] if nome else cod[0], turma))
    return linhas


def total(texto):
    m = re.search(r'(\d+)\s*(?:</span>)?\s*resultados foram encontrados', texto)
    return int(m.group(1)) if m else 0


def ascii_maiusc(t):
    return unicodedata.normalize('NFD', t).encode('ascii', 'ignore').decode().upper()


def baixar(semestre, campus, cagr):
    texto = cagr.buscar(semestre, campus)
    n = total(texto)
    paginas = (n + 49) // 50
    print(f'{semestre} {campus}: {n} turmas em {paginas} páginas', flush=True)
    linhas = ler_linhas(texto)
    for p in range(2, paginas + 1):
        time.sleep(PAUSA)
        linhas += ler_linhas(cagr.pagina(p))
        if p % 10 == 0:
            print(f'  página {p}/{paginas}', flush=True)
    if len(linhas) != n:
        print(f'  aviso: {len(linhas)} turmas lidas de {n}', flush=True)
    disciplinas, ordem = {}, []
    for cod, nome, turma in linhas:
        if cod not in disciplinas:
            disciplinas[cod] = [cod, ascii_maiusc(nome), nome, []]
            ordem.append(cod)
        disciplinas[cod][3].append(turma)
    return {'DATA': datetime.now().strftime('%d/%m/%y - %H:%M'), campus: [disciplinas[c] for c in ordem]}, len(linhas), n


def main():
    args = sys.argv[1:]
    semestre = args.pop(0) if args and re.fullmatch(r'\d{5}', args[0]) else None
    campi = [a.upper() for a in args] or ['FLO']
    for c in campi:
        if c not in CAMPI:
            sys.exit(f'Campus desconhecido: {c} (use {", ".join(CAMPI)})')
    cagr = Cagr()
    semestres = cagr.abrir()
    semestre = semestre or max(semestres)
    os.makedirs(PASTA, exist_ok=True)
    erro = False
    for campus in campi:
        dados, n, esperado = baixar(semestre, campus, cagr)
        if not n or n != esperado:
            # Leitura incompleta (CAGR fora do ar, página mudou): não estraga o arquivo bom.
            print(f'  ERRO: {n} turmas lidas de {esperado}; arquivo não gravado')
            erro = True
            continue
        destino = os.path.join(PASTA, f'{semestre}_{campus}.json')
        try:
            with open(destino, encoding='utf-8') as f:
                antigo = json.load(f)
        except (OSError, ValueError):
            antigo = {}
        if antigo.get(campus) == dados[campus]:
            # Só a data da coleta mudaria: deixa o arquivo como está (sem commit à toa).
            print(f'  sem mudança desde {antigo.get("DATA")}; arquivo mantido')
            continue
        with open(destino, 'w', encoding='utf-8') as f:
            json.dump(dados, f, ensure_ascii=False, separators=(',', ':'))
            f.write('\n')
        print(f'  gravado {os.path.relpath(destino)} ({len(dados[campus])} disciplinas)')
    # lista.txt: um arquivo por linha, o mais novo primeiro
    arqs = sorted((a for a in os.listdir(PASTA) if re.fullmatch(r'\d{5}_[A-Z]{3}\.json', a)), reverse=True)
    with open(os.path.join(PASTA, 'lista.txt'), 'w', encoding='utf-8') as f:
        f.write('# Turmas baixadas por ferramentas/baixar_turmas.py (página pública do CAGR).\n')
        f.write('# <semestre>_<campus>.json, o mais novo primeiro.\n')
        f.write('\n'.join(arqs) + '\n')
    if erro:
        sys.exit(1)


if __name__ == '__main__':
    main()
