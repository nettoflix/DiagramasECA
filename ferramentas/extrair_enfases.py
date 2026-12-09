#!/usr/bin/env python3
"""Gera files/enfases/eca.txt a partir da planilha das ênfases do curso ECA.

Uso:
    python ferramentas/extrair_enfases.py PLANILHA.xlsx --curriculo files/curriculos/engenharia_de_controle_e_automacao_20241.txt
    python ferramentas/extrair_enfases.py PLANILHA.xlsx --curriculo ... --gravar files/enfases/eca.txt

A planilha é pública (Google Sheets); baixe em xlsx pelo endereço que está
em ferramentas/README.md. Requer openpyxl (pip install openpyxl).

O que o script faz:
  - lê as abas "1 - ...", "2 - ...": cada linha da tabela "DISCIPLINAS"
    vira uma disciplina da ênfase. Tipo BE = obrigatória da ênfase,
    PE = optativa da ênfase;
  - liga cada disciplina da pós (código com 6 dígitos) à optativa da
    graduação com o MESMO NOME no rol do currículo (campo grad:). Nome
    parecido não basta: esses casos vão para o relatório, para decidir à mão;
  - créditos em branco: usa os da mesma disciplina noutra ênfase ou as h/a
    da graduação (h/a / 18). Se nada disso existir, fica sem créditos e a
    página mostra "?";
  - "INE410121 / INE5443" (duas opções na mesma linha) vira
    INE410121 com grad: INE5443.
Revise o resultado antes de gravar: o relatório (stderr) lista o que foi
decidido sem certeza.
"""
import argparse
import re
import sys
import unicodedata
from datetime import date

HA_CREDITO = 18
URL = 'https://docs.google.com/spreadsheets/d/14iL22DXqJFoTYjM_VhJO-B-F_flkfd6NkeOVFhQTes4'
CODIGO = re.compile(r'^[A-Z]{3}\d{4}(\d{2,3})?$')


def normal(s):
    s = unicodedata.normalize('NFD', s or '')
    s = ''.join(c for c in s if not unicodedata.combining(c))
    return re.sub(r'[^a-z0-9]+', ' ', s.lower()).strip()


def rol_do_curriculo(caminho):
    """{codigo: (nome, ha)} das seções de optativas do .txt do currículo."""
    rol, dentro = {}, False
    with open(caminho, encoding='utf-8') as f:
        for linha in f:
            t = linha.strip()
            if t.startswith('['):
                dentro = normal(t).startswith('optativas')
                continue
            if not dentro or not t or t.startswith('#'):
                continue
            partes = [p.strip() for p in t.split('|')]
            ha = next((int(p[3:]) for p in partes[2:] if re.fullmatch(r'ha:\s*\d+', p)), None)
            rol[partes[0]] = (partes[1], ha)
    return rol


def ler_planilha(caminho):
    import openpyxl
    wb = openpyxl.load_workbook(caminho, data_only=True)
    enfases, versao = [], None
    for ws in wb.worksheets:
        m = re.match(r'\s*(\d+)\s*-', ws.title)
        if not m:
            continue
        titulo = None
        discs, dentro = [], False
        for row in ws.iter_rows(values_only=True):
            cel = ['' if c is None else str(c).strip() for c in row] + [''] * 6
            texto = ' '.join(c for c in cel if c)
            if titulo is None and texto.lower().startswith('ênfase'):
                titulo = re.sub(r'^Ênfase\s*\d+\s*', '', texto, flags=re.I).strip()
            v = re.search(r'V\d+ aprovada em: [\d/]+', texto)
            if v:
                versao = v.group()
            if cel[1] == 'Tipo' and cel[2] == 'Código':
                dentro = True
                continue
            if not dentro:
                continue
            if 'Total de créditos' in texto:
                break
            if cel[1] not in ('BE', 'PE'):
                continue
            cred = cel[4]
            discs.append({
                'tipo': cel[1],
                'codigos': [c.strip() for c in cel[2].split('/')],
                'nome': re.sub(r'\s+', ' ', cel[3]),
                'creditos': float(cred) if re.fullmatch(r'\d+(\.\d+)?', cred) else None,
            })
        enfases.append({'numero': int(m.group(1)), 'titulo': titulo or ws.title, 'disciplinas': discs})
    enfases.sort(key=lambda e: e['numero'])
    return enfases, versao


def titulo_bonito(t):
    pequenas = {'e', 'de', 'da', 'do', 'das', 'dos', 'a', 'em'}
    palavras = t.lower().split()
    return ' '.join(p if (i and p in pequenas) else p[:1].upper() + p[1:] for i, p in enumerate(palavras))


def montar(enfases, rol):
    relatorio = []
    por_nome = {}
    for cod, (nome, ha) in rol.items():
        por_nome.setdefault(normal(nome), []).append(cod)
    # créditos conhecidos de cada código (a mesma disciplina em outra ênfase)
    cred_conhecido = {}
    for e in enfases:
        for d in e['disciplinas']:
            if d['creditos'] is not None:
                cred_conhecido[d['codigos'][0]] = d['creditos']

    for e in enfases:
        for d in e['disciplinas']:
            cod = d['codigos'][0]
            if not CODIGO.match(cod):
                relatorio.append(f'ênfase {e["numero"]}: código fora do padrão: {cod}')
            d['codigo'] = cod
            d['grad'] = None
            if len(d['codigos']) > 1:
                d['grad'] = d['codigos'][1]
                relatorio.append(f'{cod}: duas opções na mesma linha ({" / ".join(d["codigos"])}); '
                                 f'ficou grad: {d["grad"]}')
            elif len(cod) > 7:
                iguais = por_nome.get(normal(d['nome']), [])
                if len(iguais) == 1:
                    d['grad'] = iguais[0]
                elif not iguais:
                    relatorio.append(f'{cod} ({d["nome"]}): nenhuma optativa da graduação com o mesmo nome; sem grad:')
                else:
                    relatorio.append(f'{cod} ({d["nome"]}): mais de uma optativa com o mesmo nome {iguais}; sem grad:')
            if d['creditos'] is None:
                outro = cred_conhecido.get(cod)
                ha = rol.get(d['grad'] or cod, (None, None))[1]
                if outro is not None:
                    d['creditos'] = outro
                    relatorio.append(f'{cod}: sem créditos nesta ênfase; usei {outro:g} (de outra ênfase)')
                elif ha:
                    d['creditos'] = ha / HA_CREDITO
                    relatorio.append(f'{cod}: sem créditos na planilha; usei {ha} h/a da graduação = {ha / HA_CREDITO:g}')
                else:
                    relatorio.append(f'{cod} ({d["nome"]}): sem créditos (a página mostra "?")')
    return relatorio


def escrever(enfases, versao, curriculo):
    linhas = [
        f'# Ênfases do curso de Engenharia de Controle e Automação (UFSC).',
        f'# Fonte: planilha das ênfases ({versao or "versão não encontrada"})',
        f'#   {URL}',
        '# Norma: Portaria 01/2025/ECA. Regra (Art. 7º): para ter a ênfase,',
        '#   todas as obrigatórias dela e pelo menos 18 créditos em disciplinas dela.',
        f'# Gerado por ferramentas/extrair_enfases.py em {date.today().isoformat()},',
        f'#   com os nomes da graduação de {curriculo}.',
        '#',
        '# Formato: um bloco por ênfase, "[Ênfase N | Nome]", e uma linha por',
        '# disciplina: CÓDIGO | Nome | creditos: N | obrigatoria | grad: CÓDIGO',
        '#   creditos:    créditos (1 crédito = 18 h/a); sem ele, a página mostra "?"',
        '#   obrigatoria: obrigatória da ênfase (sem ele, optativa da ênfase)',
        '#   grad:        disciplina da graduação equivalente (a mesma disciplina',
        '#                da pós validada, ou a outra opção da linha); conta uma vez só',
        '# Detalhes: web/README.md, seção "Ênfases".',
    ]
    for e in enfases:
        linhas.append('')
        linhas.append(f'[Ênfase {e["numero"]} | {titulo_bonito(e["titulo"])}]')
        larg_c = max(len(d['codigo']) for d in e['disciplinas'])
        larg_n = max(len(d['nome']) for d in e['disciplinas'])
        for d in e['disciplinas']:
            campos = [d['codigo'].ljust(larg_c), d['nome'].ljust(larg_n)]
            if d['creditos'] is not None:
                campos.append(f'creditos: {d["creditos"]:g}')
            if d['tipo'] == 'BE':
                campos.append('obrigatoria')
            if d['grad']:
                campos.append(f'grad: {d["grad"]}')
            linhas.append(' | '.join(campos).rstrip())
    return '\n'.join(linhas) + '\n'


def main():
    for s in (sys.stdout, sys.stderr):
        s.reconfigure(encoding='utf-8')
    p = argparse.ArgumentParser(description='Gera files/enfases/eca.txt a partir da planilha das ênfases.')
    p.add_argument('planilha', help='planilha baixada em .xlsx')
    p.add_argument('--curriculo', required=True, help='.txt do currículo, para os nomes e h/a da graduação')
    p.add_argument('--gravar', metavar='ARQUIVO', help='grava neste arquivo em vez de mostrar na tela')
    a = p.parse_args()
    enfases, versao = ler_planilha(a.planilha)
    rol = rol_do_curriculo(a.curriculo)
    relatorio = montar(enfases, rol)
    texto = escrever(enfases, versao, a.curriculo.replace('\\', '/').split('/')[-1])
    for e in enfases:
        n = sum(1 for d in e['disciplinas'] if d['tipo'] == 'BE')
        c = sum(d['creditos'] or 0 for d in e['disciplinas'])
        print(f'# ênfase {e["numero"]}: {len(e["disciplinas"])} disciplinas, {n} obrigatórias, {c:g} créditos', file=sys.stderr)
    for r in relatorio:
        print('# aviso: ' + r, file=sys.stderr)
    if a.gravar:
        with open(a.gravar, 'w', encoding='utf-8', newline='\n') as f:
            f.write(texto)
        print('gravado em ' + a.gravar, file=sys.stderr)
    else:
        sys.stdout.write(texto)


if __name__ == '__main__':
    main()
