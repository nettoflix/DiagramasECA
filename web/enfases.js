/*
 * Ênfases: lê files/enfases/<curso>.txt e files/enfases/lista.txt e calcula
 * o progresso de cada ênfase. Usado pelo painel de ênfases de index.html e
 * pelos testes (.github/testar_enfases.js).
 *
 * Formato de <curso>.txt (gerado por ferramentas/extrair_enfases.py):
 *
 *   # comentários
 *   [Ênfase 1 | Controle e Otimização de Processos]
 *   DAS5131   | Controle Multivariável | creditos: 4 | obrigatoria
 *   DAS410066 | Controle Preditivo     | creditos: 2 | obrigatoria | grad: EAS5973
 *   EAS410002 | Controle para Sistemas Eletrônicos de Potência
 *
 *   creditos:    créditos da disciplina (1 crédito = 18 h/a). Sem ele, a
 *                disciplina aparece com "?" e não soma.
 *   obrigatoria: obrigatória da ênfase (sem ele, optativa da ênfase).
 *   grad:        a disciplina da graduação que vale por esta (a mesma
 *                disciplina da pós, validada, ou a outra opção da linha).
 *                Cursar qualquer uma das duas conta, e uma vez só.
 *
 * Regra (Portaria 01/2025/ECA, Art. 7º): a ênfase está completa com todas
 * as obrigatórias dela e pelo menos 18 créditos em disciplinas dela.
 *
 * ES5, como curriculo.js, para rodar também no Node.
 */
var Enfases = (function () {
    'use strict';

    var CREDITOS_MINIMOS = 18;
    var HA_CREDITO = 18;
    var CODIGO = /^[A-Z]{3}\d{4}(\d{2,3})?$/;

    /*
     * texto -> {enfases: [{numero, nome, disciplinas: [{codigo, nome,
     * creditos (ou null), obrigatoria, grad (ou null)}]}], erros: [...],
     * cabecalho: os comentários do topo do arquivo, sem o "#"}.
     */
    function ler(texto) {
        var enfases = [], erros = [], atual = null, vistos = {};
        var linhas = texto.split(/\r?\n/);
        var cabecalho = [], noCabecalho = true;
        function erro(n, msg) { erros.push('linha ' + n + ': ' + msg); }
        for (var i = 0; i < linhas.length; i++) {
            var bruta = linhas[i].trim();
            if (noCabecalho && bruta.charAt(0) === '#') cabecalho.push(bruta.replace(/^# ?/, ''));
            var n = i + 1, l = linhas[i].replace(/#.*$/, '').trim();
            if (!l) continue;
            noCabecalho = false;
            var cab = /^\[\s*[ÊEêe]nfase\s+(\d+)\s*\|\s*([^\]]+?)\s*\]$/.exec(l);
            if (cab) {
                atual = {numero: +cab[1], nome: cab[2], disciplinas: []};
                vistos = {};
                enfases.push(atual);
                continue;
            }
            if (l.charAt(0) === '[') { erro(n, 'título de ênfase inválido (esperado "[Ênfase N | Nome]"): ' + l); continue; }
            if (!atual) { erro(n, 'disciplina antes do primeiro "[Ênfase N | Nome]"'); continue; }
            var partes = l.split('|').map(function (p) { return p.trim(); });
            var d = {codigo: partes[0], nome: partes[1] || '', creditos: null, obrigatoria: false, grad: null};
            if (!CODIGO.test(d.codigo)) { erro(n, 'código inválido: ' + d.codigo); continue; }
            if (!d.nome) erro(n, 'disciplina sem nome: ' + d.codigo);
            if (vistos[d.codigo]) erro(n, 'disciplina repetida na ênfase ' + atual.numero + ': ' + d.codigo);
            vistos[d.codigo] = true;
            for (var k = 2; k < partes.length; k++) {
                var p = partes[k], m;
                if (p === 'obrigatoria' || p === 'obrigatória') d.obrigatoria = true;
                else if ((m = /^creditos?:\s*(\d+(?:[.,]\d+)?)$/.exec(p))) d.creditos = +m[1].replace(',', '.');
                else if ((m = /^grad:\s*(\S+)$/.exec(p))) {
                    d.grad = m[1];
                    if (!CODIGO.test(d.grad)) erro(n, 'código inválido em grad: ' + d.grad);
                }
                else if (p) erro(n, 'campo desconhecido: ' + p);
            }
            atual.disciplinas.push(d);
        }
        enfases.forEach(function (e) {
            if (!e.disciplinas.length) erros.push('ênfase ' + e.numero + ' sem disciplinas');
        });
        return {enfases: enfases, erros: erros, cabecalho: cabecalho.join('\n')};
    }

    function preencher(texto, largura) {
        while (texto.length < largura) texto += ' ';
        return texto;
    }

    /*
     * O inverso de ler(): {cabecalho, enfases} -> texto, com as colunas de
     * código e nome alinhadas em cada ênfase. As ênfases são numeradas na
     * ordem (1, 2, 3...). Os comentários fora do cabeçalho se perdem.
     */
    function escrever(lido) {
        var out = [];
        var cabecalho = (lido.cabecalho || '').replace(/\s+$/, '');
        if (cabecalho) {
            cabecalho.split('\n').forEach(function (l) { out.push(l ? '# ' + l : '#'); });
            out.push('');
        }
        (lido.enfases || []).forEach(function (e, i) {
            out.push('[Ênfase ' + (i + 1) + ' | ' + e.nome + ']');
            var wc = 0, wn = 0;
            e.disciplinas.forEach(function (d) {
                wc = Math.max(wc, d.codigo.length);
                wn = Math.max(wn, d.nome.length);
            });
            e.disciplinas.forEach(function (d) {
                var cs = [preencher(d.codigo, wc), preencher(d.nome, wn)];
                if (d.creditos !== null && d.creditos !== undefined) cs.push('creditos: ' + d.creditos);
                if (d.obrigatoria) cs.push('obrigatoria');
                if (d.grad) cs.push('grad: ' + d.grad);
                out.push(cs.join(' | ').replace(/\s+$/, ''));
            });
            out.push('');
        });
        return out.join('\n');
    }

    // files/enfases/lista.txt: "arquivo.txt | Nome | curriculos: a.txt, b.txt"
    function lerLista(texto) {
        var out = [];
        texto.split(/\r?\n/).forEach(function (linha) {
            var l = linha.replace(/#.*$/, '').trim();
            if (!l) return;
            var partes = l.split('|').map(function (p) { return p.trim(); });
            var item = {arquivo: partes[0], nome: partes[1] || partes[0], curriculos: []};
            for (var k = 2; k < partes.length; k++) {
                var m = /^curriculos:\s*(.*)$/.exec(partes[k]);
                if (m) item.curriculos = m[1].split(',').map(function (c) { return c.trim(); }).filter(Boolean);
            }
            if (/^[^\/\\]+\.txt$/i.test(item.arquivo)) out.push(item);
        });
        return out;
    }

    // qual arquivo de ênfases vale para este currículo (ou null)
    function paraCurriculo(lista, arquivoCurriculo) {
        for (var i = 0; i < lista.length; i++)
            if (lista[i].curriculos.indexOf(arquivoCurriculo) >= 0) return lista[i];
        return null;
    }

    // Progresso de uma ênfase. "cursou" diz se um código foi cursado
    // (vem da lista de optativas e das caixas marcadas do fluxograma).
    function progresso(enfase, cursou) {
        var r = {creditos: 0, creditosDisponiveis: 0, obrigatorias: 0, obrigatoriasFeitas: 0,
                 semCreditos: 0, feitas: [], minimo: CREDITOS_MINIMOS, completa: false};
        enfase.disciplinas.forEach(function (d) {
            var feita = cursou(d.codigo) || (d.grad ? cursou(d.grad) : false);
            if (d.creditos === null) r.semCreditos++;
            else r.creditosDisponiveis += d.creditos;
            if (d.obrigatoria) r.obrigatorias++;
            if (!feita) return;
            r.feitas.push(d.codigo);
            if (d.creditos !== null) r.creditos += d.creditos;
            if (d.obrigatoria) r.obrigatoriasFeitas++;
        });
        r.completa = r.obrigatoriasFeitas === r.obrigatorias && r.creditos >= CREDITOS_MINIMOS;
        return r;
    }

    return {ler: ler, escrever: escrever, lerLista: lerLista, paraCurriculo: paraCurriculo, progresso: progresso,
            CREDITOS_MINIMOS: CREDITOS_MINIMOS, HA_CREDITO: HA_CREDITO, CODIGO: CODIGO};
})();

if (typeof module !== 'undefined' && module.exports)
    module.exports = Enfases;
