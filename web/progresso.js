/*
 * Contas do progresso das optativas (Parte A do plano,
 * docs/plano_importacao.md, seções 3.2 e 4).
 *
 * A lista de optativas cursadas (uma entrada por disciplina) enche as
 * caixas de optativa do fluxograma (blocos OPT_*). O número que o aluno
 * digita no painel da caixa continua existindo como "outras horas, sem
 * detalhar", e as duas coisas somam:
 *
 *   horas do bloco = outras horas + horas da lista que couberam nele
 *                    (nunca mais que o tamanho do bloco)
 *
 * Regras da distribuição (horasOptativas):
 *   - só conta disciplina da graduação ou da pós já validada; a pós ainda
 *     não validada fica em aValidar;
 *   - h/a da entrada: o campo ha; sem ele, créditos x 18; sem os dois,
 *     fica em semHoras e não soma;
 *   - bloco "profissionalizante" é o que tem "prof" no id ou no nome; os
 *     outros (Livres, Optativa Geral) aceitam qualquer optativa;
 *   - as profissionalizantes enchem os blocos profissionalizantes na ordem
 *     das fases (OPT_PROF8 antes de OPT_PROF16); as livres enchem os blocos
 *     livres; o que sobrar das profissionalizantes vai para os blocos livres;
 *   - uma disciplina pode se dividir entre dois blocos; o que não couber em
 *     nenhum é excedente (aparece, mas não conta).
 *
 * ES5, como curriculo.js, para rodar também no Node
 * (testes em .github/testar_progresso.js). A mesclagem da importação do
 * PDF (mesclar, na seção 4 do plano) ficou em classificador.js.
 */
var Progresso = (function () {
    'use strict';

    var HA_CREDITO = 18;

    function horasDe(o) {
        if (o.ha > 0) return Math.round(o.ha);
        if (o.creditos > 0) return Math.round(o.creditos * HA_CREDITO);
        return 0;
    }
    function conta(o) { return o.origem !== 'pos' || o.validada === true; }
    function tipoBloco(d) { return /prof/i.test(d.id + ' ' + d.nome) ? 'prof' : 'livre'; }

    // lista: entradas da lista de optativas; outras: {OPT_id: h/a};
    // curriculo: {disciplinas} (DADOS ou Curriculo.ler)
    function horasOptativas(lista, outras, curriculo) {
        outras = outras || {};
        var blocos = (curriculo.disciplinas || []).filter(function (d) { return !d.ob; })
            .map(function (d, i) { return {d: d, i: i, tipo: tipoBloco(d)}; })
            .sort(function (a, b) { return a.d.fase - b.d.fase || a.i - b.i; });
        var livre = {}, porBloco = {};
        blocos.forEach(function (b) {
            livre[b.d.id] = Math.max(0, b.d.ha - Math.max(0, +outras[b.d.id] || 0));
            porBloco[b.d.id] = 0;
        });
        var r = {porBloco: porBloco, distribuicao: [], excedente: 0, aValidar: [], semHoras: []};

        function encher(item, tipos) {
            blocos.forEach(function (b) {
                if (tipos.indexOf(b.tipo) < 0 || !item.falta || !livre[b.d.id]) return;
                var h = Math.min(item.falta, livre[b.d.id]);
                livre[b.d.id] -= h;
                porBloco[b.d.id] += h;
                item.falta -= h;
                item.blocos[b.d.id] = (item.blocos[b.d.id] || 0) + h;
            });
        }

        var itens = [];
        (lista || []).forEach(function (o) {
            if (!conta(o)) { r.aValidar.push(o); return; }
            var h = horasDe(o);
            if (!h) { r.semHoras.push(o); return; }
            itens.push({o: o, horas: h, falta: h, blocos: {}});
        });
        // 1. profissionalizantes nos blocos profissionalizantes; 2. livres nos
        // livres; 3. o que sobrou das profissionalizantes nos livres
        itens.forEach(function (it) { if (it.o.tipo === 'prof') encher(it, ['prof']); });
        itens.forEach(function (it) { if (it.o.tipo !== 'prof') encher(it, ['livre']); });
        itens.forEach(function (it) { if (it.o.tipo === 'prof') encher(it, ['livre']); });
        itens.forEach(function (it) {
            r.excedente += it.falta;
            r.distribuicao.push({codigo: it.o.codigo, horas: it.horas, blocos: it.blocos, excedente: it.falta});
        });
        return r;
    }

    // créditos e obrigatórias de uma ênfase com o que foi cursado: as caixas
    // marcadas (códigos) e a lista de optativas (inclusive a pós a validar,
    // que já vale para a ênfase)
    function progressoEnfase(lista, feitas, enfase) {
        var E = typeof Enfases !== 'undefined' ? Enfases : require('./enfases.js');
        var cursou = {};
        (feitas || []).forEach(function (c) { cursou[c] = true; });
        (lista || []).forEach(function (o) { cursou[o.codigo] = true; });
        return E.progresso(enfase, function (c) { return !!cursou[c]; });
    }

    return {horasOptativas: horasOptativas, progressoEnfase: progressoEnfase,
            horasDe: horasDe, tipoBloco: tipoBloco, conta: conta, HA_CREDITO: HA_CREDITO};
})();

if (typeof module !== 'undefined' && module.exports)
    module.exports = Progresso;
