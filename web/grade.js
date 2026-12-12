/* Montar a grade de horários: lê as turmas (formato do MatrUFSC, gerado por
 * ferramentas/baixar_turmas.py), acha conflitos, combina as turmas das
 * disciplinas escolhidas e dá uma nota a cada grade.
 * Roda no navegador (var Grade) e no Node (module.exports), como os outros
 * módulos da pasta web/. Código nosso: o MatrUFSC não tem licença.
 */
var Grade = (function () {
  'use strict';

  // Os 14 horários de aula da UFSC, na ordem.
  var HORARIOS = ['0730', '0820', '0910', '1010', '1100', '1330', '1420', '1510',
                  '1620', '1710', '1830', '1920', '2020', '2110'];
  var N = HORARIOS.length;
  var DIAS = { 2: 'Seg', 3: 'Ter', 4: 'Qua', 5: 'Qui', 6: 'Sex', 7: 'Sáb' };
  var TURNOS = { manha: [0, 4], tarde: [5, 9], noite: [10, 13] };
  var HA_CREDITO = 18;
  var LIMITE = 200000;

  // "2.1010-2 / CTC-CTC105" -> {dia: 2, inicio: 3, aulas: 2, predio: 'CTC', sala: 'CTC-CTC105', casas: [..]}
  // Uma casa é dia*N + índice do horário: duas turmas conflitam se dividem uma casa.
  /* "2.1010-2 / CTC-CTC105": dia, início, aulas seguidas, prédio-sala.
   * Disciplinas da pós (ferramentas/baixar_pos.py) podem ter "b1"/"b2" depois
   * das aulas ("2.0820-2b1 / ..."): a aula é só no 1º ou no 2º bimestre.
   * chaves: as casas por bimestre (casa*4 + 1 ou 2), para achar choque: uma
   * aula sem bimestre ocupa os dois; aulas de bimestres diferentes não chocam. */
  function lerHorario(txt) {
    var m = /^\s*([2-7])\.(\d{4})-(\d+)(?:b([12]))?\s*(?:\/\s*(.+?))?\s*$/.exec(txt || '');
    if (!m) return null;
    var ini = HORARIOS.indexOf(m[2]);
    if (ini < 0) return null;
    var dia = +m[1], aulas = +m[3], bimestre = m[4] ? +m[4] : 0, sala = m[5] || '';
    var casas = [], chaves = [];
    for (var i = ini; i < ini + aulas && i < N; i++) {
      var c = dia * N + i;
      casas.push(c);
      if (bimestre) chaves.push(c * 4 + bimestre); else chaves.push(c * 4 + 1, c * 4 + 2);
    }
    var predio = sala.split('-')[0];
    if (predio === 'AUX') predio = '';  // AUX-ALOCAR: sala ainda não definida
    return { dia: dia, inicio: ini, aulas: aulas, bimestre: bimestre, predio: predio, sala: sala,
             casas: casas, chaves: chaves, texto: txt };
  }

  function casa(dia, hora) { return dia * N + (typeof hora === 'number' ? hora : HORARIOS.indexOf(hora)); }
  function diaDe(c) { return Math.floor(c / N); }
  function horaDe(c) { return c % N; }

  // Marcas que o CAGR põe embaixo do nome: "[Cancelada] *ENGENHARIA ..." .
  function lerMarcas(txt) {
    txt = txt || '';
    var cursos = [], m, re = /\*([^*\[]+)/g;
    while ((m = re.exec(txt))) cursos.push(m[1].trim());
    return { cancelada: /\[Cancelada\]/i.test(txt), cursos: cursos, texto: txt,
             pos: /\[P[óo]s-gradua/i.test(txt), bimestral: /\[Bimestral\]/i.test(txt) };
  }

  function lerTurma(t) {
    var horarios = (t[7] || []).map(lerHorario).filter(Boolean);
    var marcas = lerMarcas(t[9]);
    var casas = [], chaves = [];
    horarios.forEach(function (h) {
      h.casas.forEach(function (c) { if (casas.indexOf(c) < 0) casas.push(c); });
      chaves = chaves.concat(h.chaves);
    });
    return {
      codigo: t[0], ha: t[1], creditos: t[1] / HA_CREDITO,
      vagas: t[2], ocupadas: t[3], especiais: t[4], saldo: t[5], pedidos: t[6],
      horarios: horarios, casas: casas.sort(function (a, b) { return a - b; }),
      chaves: chaves.sort(function (a, b) { return a - b; }),
      pos: marcas.pos, bimestral: marcas.bimestral,
      professores: t[8] || [], marcas: marcas.texto,
      cancelada: marcas.cancelada, cursos: marcas.cursos,
    };
  }

  // JSON do baixar_turmas.py (ou do MatrUFSC) -> {data, campus, disciplinas: {codigo: {...}}, lista: [...]}
  function lerTurmas(json, campus) {
    var dados = typeof json === 'string' ? JSON.parse(json) : json;
    campus = campus || Object.keys(dados).filter(function (k) { return k !== 'DATA'; })[0];
    var porCodigo = {}, lista = [];
    (dados[campus] || []).forEach(function (d) {
      var disc = { codigo: d[0], busca: d[1], nome: d[2], turmas: d[3].map(lerTurma) };
      disc.creditos = disc.turmas.length ? disc.turmas[0].creditos : 0;
      disc.pos = disc.turmas.some(function (t) { return t.pos; });
      disc.bimestral = disc.turmas.some(function (t) { return t.bimestral; });
      porCodigo[disc.codigo] = disc;
      lista.push(disc);
    });
    return { data: dados.DATA || '', campus: campus, disciplinas: porCodigo, lista: lista };
  }

  function semAcento(t) {
    return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
  }

  // Busca por código ou por pedaço do nome, sem acento; códigos primeiro.
  function buscar(turmas, texto, max) {
    var q = semAcento(texto).trim();
    if (!q) return [];
    var cod = [], nome = [];
    turmas.lista.forEach(function (d) {
      if (d.codigo.indexOf(q) === 0) cod.push(d);
      else if (semAcento(d.nome).indexOf(q) >= 0) nome.push(d);
    });
    return cod.concat(nome).slice(0, max || 30);
  }

  // Choque entre duas turmas (ou grupos): alguma casa em comum no mesmo bimestre.
  function conflito(a, b) {
    var x = a.chaves, y = b.chaves, i = 0, j = 0;
    while (i < x.length && j < y.length) {
      if (x[i] === y[j]) return true;
      if (x[i] < y[j]) i++; else j++;
    }
    return false;
  }

  // Turmas com os mesmos horários viram um grupo (como no MatrUFSC).
  function grupos(turmas) {
    var porChave = {}, ordem = [];
    turmas.forEach(function (t) {
      var k = t.chaves.join(',');
      if (!porChave[k]) { porChave[k] = { casas: t.casas, chaves: t.chaves, horarios: t.horarios, turmas: [] }; ordem.push(k); }
      porChave[k].turmas.push(t);
    });
    return ordem.map(function (k) { return porChave[k]; });
  }

  // Quais turmas de uma disciplina podem entrar, pelas restrições que olham a turma sozinha.
  // r: {soComVaga, outrosCursos, curso, bloqueados: [casa], turnos: ['manha', ...], diasLivres: [dia]}
  function turmaServe(t, r) {
    r = r || {};
    if (t.cancelada) return 'cancelada';
    if (t.propria) return '';   // matéria própria: horário que a pessoa pôs de propósito, nenhuma restrição a tira
    if (r.soComVaga && !t.pos && t.saldo <= 0) return 'sem vaga';   // a pós não publica vagas
    if (!r.outrosCursos && t.cursos.length && !(r.curso && t.cursos.some(function (c) { return semAcento(c) === semAcento(r.curso); })))
      return 'reservada a ' + t.cursos.join(', ');
    var bloq = r.bloqueados || [], dias = r.diasLivres || [];
    for (var i = 0; i < t.casas.length; i++) {
      var c = t.casas[i];
      if (bloq.indexOf(c) >= 0) return 'horário riscado';
      if (dias.indexOf(diaDe(c)) >= 0) return DIAS[diaDe(c)] + ' livre';
      if (r.turnos && r.turnos.length && !r.turnos.some(function (n) { var f = TURNOS[n]; return horaDe(c) >= f[0] && horaDe(c) <= f[1]; }))
        return 'fora do turno';
    }
    return '';
  }

  // Números de uma grade: casas ocupadas -> créditos, janelas, dias livres...
  function medir(escolha) {
    var porDia = {}, creditos = 0, predioDe = {};
    escolha.forEach(function (e) {
      creditos += e.creditos;
      e.grupo.horarios.forEach(function (h) {
        h.casas.forEach(function (c) { predioDe[c] = h.predio; });
      });
      e.grupo.casas.forEach(function (c) { (porDia[diaDe(c)] = porDia[diaDe(c)] || []).push(horaDe(c)); });
    });
    var janelas = 0, maxDia = 0, trocas = 0, diasComAula = 0;
    Object.keys(porDia).forEach(function (d) {
      // sem repetir: duas bimestrais no mesmo horário ocupam a casa uma vez
      var hs = porDia[d].filter(function (h, i, l) { return l.indexOf(h) === i; }).sort(function (a, b) { return a - b; });
      diasComAula++;
      maxDia = Math.max(maxDia, hs.length);
      janelas += hs[hs.length - 1] - hs[0] + 1 - hs.length;
      for (var i = 1; i < hs.length; i++) {
        if (hs[i] !== hs[i - 1] + 1) continue;
        var a = predioDe[d * N + hs[i - 1]], b = predioDe[d * N + hs[i]];
        if (a && b && a !== b) trocas++;
      }
    });
    var livres = [];
    [2, 3, 4, 5, 6].forEach(function (d) { if (!porDia[d]) livres.push(d); });
    return { creditos: creditos, janelas: janelas, aulasMaxDia: maxDia, trocasPredio: trocas,
             diasComAula: diasComAula, diasLivres: livres };
  }

  // Nota (maior = melhor) e o porquê. p: pesos das preferências.
  var PESOS = { janela: 10, diaLivre: 6, destrava: 1, troca: 3, opcional: 8, professor: 15 };
  function pontuar(escolha, m, op) {
    op = op || {};
    var p = Object.assign({}, PESOS, op.pesos || {});
    var destrava = 0, opcionais = 0, evitados = 0, evitar = (op.evitarProfessores || []).map(semAcento);
    escolha.forEach(function (e) {
      destrava += (op.destrava && op.destrava[e.codigo]) || 0;
      if (!e.obrigatoria) opcionais++;
      if (evitar.length && e.grupo.turmas.every(function (t) {
        return t.professores.some(function (n) { return evitar.indexOf(semAcento(n)) >= 0; });
      })) evitados++;
    });
    var nota = -p.janela * m.janelas + p.diaLivre * m.diasLivres.length + p.destrava * destrava
               - p.troca * m.trocasPredio + p.opcional * opcionais - p.professor * evitados;
    var motivos = [m.janelas === 0 ? '0 janelas' : m.janelas + (m.janelas === 1 ? ' janela' : ' janelas')];
    if (m.diasLivres.length) motivos.push(m.diasLivres.map(function (d) { return DIAS[d]; }).join(', ') + (m.diasLivres.length === 1 ? ' livre' : ' livres'));
    if (destrava) motivos.push('destrava ' + destrava);
    if (m.trocasPredio) motivos.push(m.trocasPredio + (m.trocasPredio === 1 ? ' troca de prédio' : ' trocas de prédio'));
    if (evitados) motivos.push(evitados + ' com professor a evitar');
    return { nota: nota, motivos: motivos, destrava: destrava };
  }

  /* Combina as disciplinas escolhidas.
   * escolhidas: [{codigo, creditos, turmas: [turma], obrigatoria}]
   *   (turmas = as que o aluno deixou marcadas; obrigatoria false = entra se couber)
   * op: restrições de turmaServe + {creditos: [min, max], maxAulasDia, destrava: {codigo: n},
   *      evitarProfessores, pesos, melhores: 20, limite: 200000,
   *      maximo: true = só as combinações com o maior número de disciplinas (modo MatrUFSC)}
   * -> {combinacoes: [{escolha: [{codigo, grupo, obrigatoria, creditos}], fora: [codigo], medidas, nota, motivos}],
   *     total, cortado, semTurma: [{codigo, porque: {motivo: n}}], motivo}
   */
  function combinar(escolhidas, op) {
    op = op || {};
    var melhores = op.melhores || 20, limite = op.limite || LIMITE;
    var semTurma = [], itens = [];
    escolhidas.forEach(function (d) {
      var porque = {}, boas = d.turmas.filter(function (t) {
        var x = turmaServe(t, op);
        if (x) porque[x] = (porque[x] || 0) + 1;
        return !x;
      });
      var gs = grupos(boas);
      if (!gs.length) semTurma.push({ codigo: d.codigo, obrigatoria: !!d.obrigatoria, porque: porque });
      itens.push({ codigo: d.codigo, creditos: d.creditos, obrigatoria: !!d.obrigatoria, grupos: gs });
    });
    var res = { combinacoes: [], total: 0, cortado: false, semTurma: semTurma, motivo: '' };
    var faltaOb = semTurma.filter(function (s) { return s.obrigatoria; });
    if (faltaOb.length) {
      res.motivo = faltaOb.map(function (s) { return s.codigo; }).join(', ') + ': nenhuma turma passa nas restrições';
      return res;
    }
    // Obrigatórias primeiro, e as com menos grupos antes: corta a busca mais cedo.
    itens.sort(function (a, b) { return (b.obrigatoria - a.obrigatoria) || (a.grupos.length - b.grupos.length); });
    var cmin = op.creditos ? op.creditos[0] : 0, cmax = op.creditos ? op.creditos[1] : Infinity;
    var maxDia = op.maxAulasDia || Infinity;
    var ocupado = {}, porDia = {}, escolha = [], passos = 0, maiorN = 0;
    var resto = [];  // créditos que ainda dá para somar a partir do item i
    for (var k = itens.length - 1, s = 0; k >= 0; k--) { s += itens[k].grupos.length ? itens[k].creditos : 0; resto[k] = s; }

    function guardar() {
      var cred = 0;
      escolha.forEach(function (e) { cred += e.creditos; });
      if (cred < cmin) return;
      if (op.maximo) {
        if (escolha.length < maiorN) return;
        if (escolha.length > maiorN) { maiorN = escolha.length; res.combinacoes = []; res.total = 0; }
      }
      res.total++;
      var m = medir(escolha), pt = pontuar(escolha, m, op);
      var c = { escolha: escolha.slice(), medidas: m, nota: pt.nota, motivos: pt.motivos,
                fora: itens.filter(function (it) { return !escolha.some(function (e) { return e.codigo === it.codigo; }); })
                           .map(function (it) { return it.codigo; }) };
      var L = res.combinacoes, i = L.length;
      while (i > 0 && L[i - 1].nota < c.nota) i--;
      if (i < melhores) { L.splice(i, 0, c); if (L.length > melhores) L.pop(); }
    }

    // ocupado e porDia contam por bimestre (chaves; veja lerHorario)
    function diaChave(k) { return diaDe(Math.floor(k / 4)) * 4 + k % 4; }
    function cabe(g) {
      for (var i = 0; i < g.chaves.length; i++) if (ocupado[g.chaves[i]]) return false;
      if (maxDia < Infinity) {
        var soma = {};
        for (i = 0; i < g.chaves.length; i++) { var d = diaChave(g.chaves[i]); soma[d] = (soma[d] || porDia[d] || 0) + 1; }
        for (d in soma) if (soma[d] > maxDia) return false;
      }
      return true;
    }
    function marcar(g, v) {
      g.chaves.forEach(function (k) { ocupado[k] = v; var d = diaChave(k); porDia[d] = (porDia[d] || 0) + (v ? 1 : -1); });
    }

    function andar(i, cred) {
      if (++passos > limite) { res.cortado = true; return; }
      if (cred + (resto[i] || 0) < cmin) return;
      if (i === itens.length) { guardar(); return; }
      var it = itens[i];
      if (cred + it.creditos <= cmax) {
        for (var g = 0; g < it.grupos.length && !res.cortado; g++) {
          var gr = it.grupos[g];
          if (!cabe(gr)) continue;
          marcar(gr, true);
          escolha.push({ codigo: it.codigo, grupo: gr, obrigatoria: it.obrigatoria, creditos: it.creditos });
          andar(i + 1, cred + it.creditos);
          escolha.pop();
          marcar(gr, false);
        }
      }
      if (!it.obrigatoria && !res.cortado) andar(i + 1, cred);
    }
    andar(0, 0);
    if (!res.total && !res.motivo) res.motivo = 'nenhuma combinação cabe nas restrições';
    // Mesma nota: a ordem fica a da busca (estável). Para o modo MatrUFSC, a
    // ordem natural (sem nota) é a da busca; quem quiser usa op.semNota.
    return res;
  }

  // "Qua 10:10" de uma casa.
  function rotuloCasa(c) {
    var h = HORARIOS[horaDe(c)];
    return DIAS[diaDe(c)] + ' ' + h.slice(0, 2) + ':' + h.slice(2);
  }

  /* Pares de disciplinas que nunca cabem juntas: toda turma de uma (das que
   * passam nas restrições) choca com toda turma da outra.
   * -> [{a, b, casa}] (casa = um horário em comum, para dizer onde chocam) */
  function choquesFixos(escolhidas, op) {
    var its = escolhidas.map(function (d) {
      return { codigo: d.codigo, grupos: grupos(d.turmas.filter(function (t) { return !turmaServe(t, op); })) };
    }).filter(function (x) { return x.grupos.length; });
    var out = [];
    for (var i = 0; i < its.length; i++) for (var j = i + 1; j < its.length; j++) {
      var sempre = its[i].grupos.every(function (ga) { return its[j].grupos.every(function (gb) { return conflito(ga, gb); }); });
      if (!sempre) continue;
      var a = its[i].grupos[0].casas, b = its[j].grupos[0].casas;
      out.push({ a: its[i].codigo, b: its[j].codigo, casa: a.filter(function (c) { return b.indexOf(c) >= 0; })[0] });
    }
    return out;
  }

  /* Destrava: para cada disciplina, quantas outras do currículo dependem dela
   * (direta ou indiretamente) e ainda não foram feitas.
   * curriculo: {disciplinas: [{id, codigo, pre: [id]}]} (formato de web/curriculo.js) */
  function destrava(curriculo, feitas) {
    feitas = feitas || {};
    var filhos = {}, porId = {};
    curriculo.disciplinas.forEach(function (d) { porId[d.id] = d; });
    curriculo.disciplinas.forEach(function (d) {
      (d.pre || []).forEach(function (p) { (filhos[p] = filhos[p] || []).push(d.id); });
    });
    var out = {};
    curriculo.disciplinas.forEach(function (d) {
      var visto = {}, pilha = (filhos[d.id] || []).slice(), n = 0;
      while (pilha.length) {
        var x = pilha.pop();
        if (visto[x]) continue;
        visto[x] = true;
        if (!feitas[x]) n++;
        pilha.push.apply(pilha, filhos[x] || []);
      }
      var cod = d.codigo || d.id;
      out[cod] = Math.max(out[cod] || 0, n);
    });
    return out;
  }

  return {
    HORARIOS: HORARIOS, DIAS: DIAS, TURNOS: TURNOS, HA_CREDITO: HA_CREDITO,
    lerHorario: lerHorario, lerMarcas: lerMarcas, lerTurma: lerTurma, lerTurmas: lerTurmas,
    casa: casa, diaDe: diaDe, horaDe: horaDe, semAcento: semAcento, buscar: buscar,
    conflito: conflito, grupos: grupos, turmaServe: turmaServe, medir: medir, pontuar: pontuar,
    combinar: combinar, destrava: destrava, choquesFixos: choquesFixos, rotuloCasa: rotuloCasa,
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Grade;
