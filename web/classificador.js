/*
 * Classificador da importação do PDF (Parte D do plano,
 * docs/plano_importacao.md, seção 6).
 *
 * Entra: o que historico.js leu (histórico do CAGR e/ou declaração do
 * CAPG), o currículo aberto e as ênfases. Sai: uma PROPOSTA de progresso,
 * que a tela de revisão (Parte E) mostra antes de aplicar. Nada aqui grava
 * no navegador nem mexe no fluxograma.
 *
 *   var p = Classificador.classificar(leituras, curriculo, enfases, {curriculoAberto: '20241'});
 *   var novo = Classificador.mesclar(estadoAtual, p, curriculo);
 *
 * leituras:  um resultado de Historico.ler() ou uma lista deles.
 * curriculo: {disciplinas, optativas, equivalencias}, como Curriculo.ler()
 *            ou Curriculo.gerar().dados devolvem.
 * enfases:   Enfases.ler(texto).enfases (ou null).
 *
 * Ordem de classificação de cada disciplina aprovada (seção 6 do plano):
 *   1. está na grade (pelo código da caixa) ou em [Equivalências] para uma
 *      caixa: marca a caixa;
 *   2. está no rol de profissionalizantes (direto ou por equivalência):
 *      optativa 'prof';
 *   3. está no rol de livres: optativa 'livre';
 *   4. está numa ênfase (o código ou o grad:): optativa 'prof';
 *   5. da pós (CAPG): optativa 'prof', origem 'pos';
 *   6. nenhum dos anteriores: "não reconhecida", com uma sugestão tirada
 *      do tipo do histórico (Op -> prof; Ex, Ob de outro currículo ou sem
 *      tipo -> livre). Não entra no progresso até o aluno escolher.
 * Equivalência composta ("A + B = C", o "eh" do CAGR): vale quando todas
 * as antigas foram aprovadas; entra como uma linha só, com codigo "A + B",
 * via 'composta'. As antigas não somem das outras regras (o CAGR avalia
 * cada equivalência por si: MTM3102 sozinha vale EDO, e com MTM3111 vale
 * Cálculo 2); só saem de "não reconhecidas", porque já foram usadas.
 * Mesma disciplina mais de uma vez: vale a aprovação (a mais recente).
 * Sem aprovação e com registro "em curso": vai para emCurso (montador de
 * grade). Reprovadas e ENADE: ignoradas (só para conferir).
 * Disciplina da pós com grad: já aprovada no histórico: conta uma vez só,
 * como a da graduação (validada).
 *
 * ES5, como curriculo.js, para rodar também no Node
 * (testes em .github/testar_classificador.js).
 */
var Classificador = (function () {
    'use strict';

    var HA_CREDITO = 18;

    function codigoDaCaixa(d) {
        if (d.codigo) return d.codigo;
        return /^[A-Z]{3}_?\d{4}$/.test(d.id) ? d.id.replace('_', '') : '';
    }

    function comoLista(x) { return !x ? [] : Array.isArray(x) ? x : [x]; }

    // a aprovação mais recente de cada código; senão o registro em curso;
    // senão o último registro (reprovada/ignorada)
    function porCodigo(registros) {
        var grupos = {}, ordem = [];
        registros.forEach(function (r) {
            if (!grupos[r.codigo]) { grupos[r.codigo] = []; ordem.push(r.codigo); }
            grupos[r.codigo].push(r);
        });
        return ordem.map(function (c) {
            var rs = grupos[c].slice().sort(function (a, b) { return a.semestre < b.semestre ? -1 : a.semestre > b.semestre ? 1 : 0; });
            var aprov = rs.filter(function (r) { return r.situacao === 'aprovada'; });
            if (aprov.length) return {r: aprov[aprov.length - 1], todos: rs};
            var cursando = rs.filter(function (r) { return r.situacao === 'em curso'; });
            if (cursando.length) return {r: cursando[cursando.length - 1], todos: rs};
            return {r: rs[rs.length - 1], todos: rs};
        });
    }

    function classificar(leituras, curriculo, enfases, opcoes) {
        leituras = comoLista(leituras);
        enfases = enfases || [];
        opcoes = opcoes || {};
        var avisos = [];
        var p = {curriculoDoHistorico: null, caixas: [], optativas: [], naoReconhecidas: [],
                 emCurso: [], ignoradas: [], avisos: avisos};

        // índices do currículo
        var caixaPorCodigo = {}, caixaPorId = {};
        (curriculo.disciplinas || []).forEach(function (d) {
            caixaPorId[d.id] = d;
            var c = codigoDaCaixa(d);
            if (c) caixaPorCodigo[c] = d;
        });
        var rol = {};
        var opt = curriculo.optativas || {prof: [], livre: []};
        (opt.prof || []).forEach(function (o) { rol[o.codigo] = {tipo: 'prof', o: o}; });
        (opt.livre || []).forEach(function (o) { if (!rol[o.codigo]) rol[o.codigo] = {tipo: 'livre', o: o}; });
        var equiv = {};
        (curriculo.equivalencias || []).forEach(function (e) { equiv[e.de] = e.para; });
        var compostas = curriculo.compostas || [];
        // ênfases: código -> {ênfases, disciplina}; grad -> código da pós
        var naEnfase = {}, posDoGrad = {};
        enfases.forEach(function (e) {
            e.disciplinas.forEach(function (d) {
                [d.codigo].concat(d.grad ? [d.grad] : []).forEach(function (c) {
                    if (!naEnfase[c]) naEnfase[c] = {numeros: [], d: d};
                    if (naEnfase[c].numeros.indexOf(e.numero) < 0) naEnfase[c].numeros.push(e.numero);
                });
                if (d.grad) posDoGrad[d.grad] = d.codigo;
            });
        });

        var registros = [];
        leituras.forEach(function (l) {
            if (!l || !l.registros) return;
            if (l.documento === 'historico' && l.curriculo) p.curriculoDoHistorico = l.curriculo;
            var fonte = l.documento === 'capg' ? 'capg' : 'historico';
            l.registros.forEach(function (r) { registros.push(Object.assign({fonte: fonte}, r)); });
            (l.avisos || []).forEach(function (a) { avisos.push((fonte === 'capg' ? 'CAPG: ' : 'Histórico: ') + a); });
        });
        if (p.curriculoDoHistorico && opcoes.curriculoAberto && p.curriculoDoHistorico !== opcoes.curriculoAberto)
            avisos.push('O histórico é do currículo ' + p.curriculoDoHistorico + ', e o aberto é o '
                        + opcoes.curriculoAberto + '. As disciplinas foram ligadas pelas equivalências do currículo aberto; confira.');

        var unicos = porCodigo(registros);
        var aprovadosGrad = {};
        unicos.forEach(function (u) { if (u.r.situacao === 'aprovada' && u.r.origem !== 'pos') aprovadosGrad[u.r.codigo] = u.r; });
        var caixasVistas = {}, optVistas = {};

        function base(r) {
            return {codigo: r.codigo, nome: r.nome, semestre: r.semestre, nota: r.nota, fonte: r.fonte};
        }
        function addCaixa(r, d, via) {
            if (caixasVistas[d.id]) return;
            caixasVistas[d.id] = true;
            p.caixas.push(Object.assign(base(r), {id: d.id, via: via}));
        }
        function addOptativa(r, tipo, motivo, extra) {
            var chave = (extra && extra.equivalente) || r.codigo;
            if (optVistas[chave]) return;
            optVistas[chave] = true;
            var pos = r.origem === 'pos';
            var ha = r.ha !== null && r.ha !== undefined ? r.ha : (r.creditos ? r.creditos * HA_CREDITO : null);
            p.optativas.push(Object.assign({
                codigo: r.codigo, nome: r.nome, ha: ha,
                creditos: r.creditos ? r.creditos : (ha ? ha / HA_CREDITO : null),
                tipo: tipo, origem: pos ? 'pos' : 'grad'
            }, {semestre: r.semestre, fonte: r.fonte, motivo: motivo}, extra || {}));
        }

        unicos.forEach(function (u) {
            var r = u.r;
            if (r.situacao === 'em curso') {
                p.emCurso.push(Object.assign(base(r), {origem: r.origem}));
                return;
            }
            if (r.situacao !== 'aprovada') {
                p.ignoradas.push(Object.assign(base(r), {
                    motivo: r.situacao === 'ignorada' ? (/^ZZ/.test(r.codigo) ? 'ENADE' : 'sem nota') : 'reprovada'}));
                return;
            }
            var c = r.codigo;
            // 1. caixa da grade
            if (caixaPorCodigo[c]) return addCaixa(r, caixaPorCodigo[c], 'direto');
            var para = equiv[c];
            if (para && caixaPorId[para]) return addCaixa(r, caixaPorId[para], 'equivalencia');
            // 2-3. rol de optativas (direto ou por equivalência)
            var alvo = rol[c] ? c : (para && rol[para] ? para : null);
            if (alvo) {
                var extra = alvo !== c ? {equivalente: alvo} : null;
                if (posDoGrad[alvo] || naEnfase[alvo]) extra = Object.assign(extra || {}, {enfases: naEnfase[alvo] ? naEnfase[alvo].numeros : []});
                return addOptativa(r, rol[alvo].tipo, rol[alvo].tipo === 'prof' ? 'rol de profissionalizantes' : 'rol de livres', extra);
            }
            // 4-5. ênfase / pós
            if (r.origem === 'pos') {
                var ne = naEnfase[c];
                if (ne && ne.d.grad && aprovadosGrad[ne.d.grad]) {
                    avisos.push(c + ' (' + r.nome + ') já aparece validada no histórico como ' + ne.d.grad + '; contada uma vez só.');
                    return;
                }
                return addOptativa(r, 'prof', ne ? 'ênfase ' + ne.numeros.join(', ') : 'pós-graduação',
                                   ne ? {enfases: ne.numeros} : null);
            }
            if (naEnfase[c]) return addOptativa(r, 'prof', 'ênfase ' + naEnfase[c].numeros.join(', '), {enfases: naEnfase[c].numeros});
            // 6. não reconhecida
            // Op sem estar no rol: talvez profissionalizante (a coordenação
            // decide); o resto (Ex, obrigatória de outro currículo ou curso,
            // revalidada sem tipo): optativa livre
            p.naoReconhecidas.push(Object.assign(base(r), {
                ha: r.ha, tipoHistorico: r.tipo,
                sugestao: r.tipo === 'Op' ? 'prof' : 'livre',
                porque: r.tipo === 'Op' ? 'optativa no histórico, mas fora do rol deste currículo'
                      : r.tipo === 'Ex' ? 'extracurso no histórico'
                      : r.tipo === 'Ob' ? 'obrigatória de outro currículo ou curso'
                      : 'sem tipo no histórico' + (r.revalidada ? ' (revalidada)' : '')
            }));
        });

        // equivalências compostas: depois das diretas, que têm prioridade
        // (caixa já marcada pelo código atual não muda)
        var usadas = {};
        compostas.forEach(function (e) {
            var rs = e.de.map(function (c) { return aprovadosGrad[c]; });
            if (rs.some(function (r) { return !r; })) return;
            var r = rs.slice().sort(function (a, b) { return a.semestre < b.semestre ? -1 : a.semestre > b.semestre ? 1 : 0; })[rs.length - 1];
            var junto = Object.assign({}, r, {
                codigo: e.de.join(' + '),
                nome: rs.map(function (x) { return x.nome; }).join(' + '),
                ha: rs.reduce(function (t, x) { return t + (x.ha || 0); }, 0) || null,
                creditos: null
            });
            var antes = p.caixas.length + p.optativas.length;
            if (caixaPorId[e.para]) addCaixa(junto, caixaPorId[e.para], 'composta');
            else if (rol[e.para]) addOptativa(junto, rol[e.para].tipo, 'equivalência composta', {equivalente: e.para});
            if (p.caixas.length + p.optativas.length > antes) e.de.forEach(function (c) { usadas[c] = true; });
        });
        p.naoReconhecidas = p.naoReconhecidas.filter(function (n) { return !usadas[n.codigo]; });

        p.resumo = {
            caixas: p.caixas.length, optativas: p.optativas.length,
            horasProf: soma(p.optativas, 'prof'), horasLivre: soma(p.optativas, 'livre'),
            naoReconhecidas: p.naoReconhecidas.length, emCurso: p.emCurso.length, ignoradas: p.ignoradas.length
        };
        return p;
    }

    function soma(lista, tipo) {
        return lista.reduce(function (t, o) { return t + (o.tipo === tipo && o.ha ? o.ha : 0); }, 0);
    }

    /*
     * Aplica a proposta SOMANDO ao estado atual (nunca apaga o que o aluno
     * já marcou). estado: {feitas: [ids], cursadas: {OPT_id: h/a},
     * quebradas: [ids], lista: [optativas]}, o mesmo que a página guarda.
     * escolhas (opcional): {ignorar: [códigos], naoReconhecidas: {código: 'prof'|'livre'}}
     * vindas da tela de revisão.
     * Devolve {estado, relatorio}. Caixa marcada sem os pré-requisitos (ou
     * sem o "Pré CH") vira pré-requisito quebrado, como no Ctrl+clique.
     */
    function mesclar(estado, proposta, curriculo, escolhas) {
        estado = estado || {};
        escolhas = escolhas || {};
        var ignorar = {};
        (escolhas.ignorar || []).forEach(function (c) { ignorar[c] = true; });
        var feitas = (estado.feitas || []).slice();
        var quebradas = (estado.quebradas || []).slice();
        var lista = (estado.lista || []).slice();
        var cursadas = Object.assign({}, estado.cursadas || {});
        var rel = {novasCaixas: [], jaMarcadas: [], novasOptativas: [], jaNaLista: [], quebras: [], avisos: []};
        var porId = {};
        (curriculo.disciplinas || []).forEach(function (d) { porId[d.id] = d; });
        var tem = {};
        feitas.forEach(function (id) { tem[id] = true; });

        proposta.caixas.forEach(function (c) {
            if (ignorar[c.codigo]) return;
            if (tem[c.id]) { rel.jaMarcadas.push(c.id); return; }
            tem[c.id] = true;
            feitas.push(c.id);
            rel.novasCaixas.push(c.id);
        });

        var naLista = {};
        lista.forEach(function (o) { naLista[o.codigo] = true; if (o.equivalente) naLista[o.equivalente] = true; });
        var novas = proposta.optativas.slice();
        proposta.naoReconhecidas.forEach(function (n) {
            var tipo = (escolhas.naoReconhecidas || {})[n.codigo];
            if (tipo === 'prof' || tipo === 'livre')
                novas.push({codigo: n.codigo, nome: n.nome, ha: n.ha, creditos: n.ha ? n.ha / HA_CREDITO : null,
                            tipo: tipo, origem: 'grad', semestre: n.semestre, fonte: n.fonte, motivo: 'escolha do aluno'});
        });
        novas.forEach(function (o) {
            if (ignorar[o.codigo]) return;
            if (naLista[o.codigo] || (o.equivalente && naLista[o.equivalente])) { rel.jaNaLista.push(o.codigo); return; }
            naLista[o.codigo] = true;
            var item = {};
            Object.keys(o).forEach(function (k) { if (k !== 'motivo' && k !== 'nota') item[k] = o[k]; });
            lista.push(item);
            rel.novasOptativas.push(o.codigo);
        });

        // pré-requisito quebrado: só nas caixas que esta importação marcou
        var horasOb = 0;
        feitas.forEach(function (id) { var d = porId[id]; if (d && d.ob) horasOb += d.ha || 0; });
        rel.novasCaixas.forEach(function (id) {
            var d = porId[id];
            if (!d) return;
            var faltaPre = (d.pre || []).some(function (p) { return !tem[p]; });
            var faltaCH = d.preCH && horasOb - (d.ob ? d.ha || 0 : 0) < d.preCH;
            if ((faltaPre || faltaCH) && quebradas.indexOf(id) < 0) {
                quebradas.push(id);
                rel.quebras.push(id);
            }
        });

        // horas já informadas nas caixas de optativa + lista nova: avisar
        var horasCaixa = Object.keys(cursadas).reduce(function (t, k) { return t + (+cursadas[k] || 0); }, 0);
        if (horasCaixa && rel.novasOptativas.length)
            rel.avisos.push('Você já tinha ' + horasCaixa + ' h/a informadas nas caixas de optativa, sem detalhar. '
                            + 'A importação trouxe ' + rel.novasOptativas.length + ' optativa(s) com nome: confira para não contar duas vezes.');

        return {estado: {feitas: feitas, cursadas: cursadas, quebradas: quebradas, lista: lista}, relatorio: rel};
    }

    return {classificar: classificar, mesclar: mesclar, HA_CREDITO: HA_CREDITO};
})();

if (typeof module !== 'undefined' && module.exports)
    module.exports = Classificador;
