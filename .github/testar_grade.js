#!/usr/bin/env node
// Testes da montagem de grade (web/grade.js): horários, conflitos, grupos,
// restrições, combinações e nota. Turmas inventadas, no formato do
// files/turmas/*.json; o último teste lê o arquivo real, se ele existir.
// Uso: node .github/testar_grade.js   (sai com 1 se algum teste falhar)
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Grade = require('../web/grade.js');

let falhas = 0;
function teste(nome, fn) {
  try { fn(); console.log(`ok  ${nome}`); }
  catch (e) { falhas++; console.log(`FALHOU  ${nome}\n  ${e.message.split('\n').join('\n  ')}`); }
}
// turma(código, [horários], {saldo, marcas, prof, ha})
const turma = (cod, hs, o = {}) => [cod, o.ha || 72, 20, 0, 0, o.saldo === undefined ? 20 : o.saldo, 0, hs, o.prof || ['Prof. ' + cod], o.marcas || ''];
const disc = (cod, turmas, ob = true) => {
  const ts = turmas.map(Grade.lerTurma);
  return { codigo: cod, creditos: ts[0].creditos, turmas: ts, obrigatoria: ob };
};

teste('lê o horário do CAGR', () => {
  const h = Grade.lerHorario('2.1010-2 / CTC-CTC105');
  assert.strictEqual(h.dia, 2);
  assert.strictEqual(Grade.HORARIOS[h.inicio], '1010');
  assert.strictEqual(h.aulas, 2);
  assert.strictEqual(h.predio, 'CTC');
  assert.deepStrictEqual(h.casas, [Grade.casa(2, '1010'), Grade.casa(2, '1100')]);
  assert.strictEqual(Grade.lerHorario('3.1330-2 / AUX-ALOCAR').predio, '');
  assert.strictEqual(Grade.lerHorario('lixo'), null);
});

teste('bloco da tarde que entra na noite segue os horários seguidos', () => {
  const h = Grade.lerHorario('4.1710-2 / CDS-CDS209');
  assert.deepStrictEqual(h.casas.map(Grade.horaDe).map(i => Grade.HORARIOS[i]), ['1710', '1830']);
});

teste('pós: aula de um bimestre só e sala com espaço', () => {
  const h = Grade.lerHorario('2.0820-2b1 / PosAuto-PosAuto 1');
  assert.strictEqual(h.bimestre, 1);
  assert.strictEqual(h.sala, 'PosAuto-PosAuto 1');
  assert.strictEqual(h.predio, 'PosAuto');
  assert.strictEqual(Grade.lerHorario('2.0820-2 / PosAuto-PosAuto 1').bimestre, 0);
  const t = Grade.lerTurma(turma('PÓS', ['2.0820-2b1 / X-1'], { marcas: '[Pós-graduação] [Bimestral]' }));
  assert.ok(t.pos && t.bimestral);
});

teste('bimestres diferentes não chocam; semestral choca com os dois', () => {
  const b1 = Grade.lerTurma(turma('P1', ['2.0820-2b1 / X-1']));
  const b2 = Grade.lerTurma(turma('P2', ['2.0820-2b2 / X-1']));
  const sem = Grade.lerTurma(turma('G', ['2.0820-2 / CTC-1']));
  assert.strictEqual(Grade.conflito(b1, b2), false);
  assert.strictEqual(Grade.conflito(b1, sem), true);
  assert.strictEqual(Grade.conflito(b2, sem), true);
  const r = Grade.combinar([
    disc('AAA410001', [turma('PÓS', ['2.0820-2b1 / X-1'])]),
    disc('BBB410002', [turma('PÓS', ['2.0820-2b2 / X-1'])]),
  ], { outrosCursos: true });
  assert.strictEqual(r.total, 1);
  assert.strictEqual(r.combinacoes[0].medidas.janelas, 0);
});

teste('arquivo da pós (2027/1): lê todas as aulas', () => {
  const arq = path.join(__dirname, '..', 'files', 'turmas', 'pos', '20271.json');
  if (!fs.existsSync(arq)) return;
  const dados = JSON.parse(fs.readFileSync(arq, 'utf8'));
  const t = Grade.lerTurmas(dados, 'POS');
  assert.ok(t.lista.length >= 8);
  t.lista.forEach(d => d.turmas.forEach(x => {
    assert.ok(x.pos, d.codigo + ' sem a marca da pós');
    const brutos = dados.POS.find(e => e[0] === d.codigo)[3][0][7];
    assert.strictEqual(x.horarios.length, brutos.length, d.codigo + ': horário que não li');
  }));
});

teste('marcas: cancelada e curso reservado', () => {
  const m = Grade.lerMarcas('[Cancelada] *ENGENHARIA DE CONTROLE E AUTOMAÇÃO');
  assert.ok(m.cancelada);
  assert.deepStrictEqual(m.cursos, ['ENGENHARIA DE CONTROLE E AUTOMAÇÃO']);
  assert.deepStrictEqual(Grade.lerMarcas('[Bloqueada (inativa)]').cursos, []);
});

teste('conflito: mesma casa conflita, horários que encostam não', () => {
  const a = Grade.lerTurma(turma('A', ['2.0730-2 / CTC-1']));
  const b = Grade.lerTurma(turma('B', ['2.0820-2 / CTC-1']));
  const c = Grade.lerTurma(turma('C', ['2.0910-2 / CTC-1']));
  assert.ok(Grade.conflito(a, b));
  assert.ok(!Grade.conflito(a, c));
});

teste('turmas com os mesmos horários viram um grupo', () => {
  const ts = [turma('01', ['2.0730-2 / X-1']), turma('02', ['2.0730-2 / X-2']), turma('03', ['3.0730-2 / X-1'])].map(Grade.lerTurma);
  const g = Grade.grupos(ts);
  assert.strictEqual(g.length, 2);
  assert.deepStrictEqual(g[0].turmas.map(t => t.codigo), ['01', '02']);
});

teste('combina sem conflito e conta todas as combinações', () => {
  const r = Grade.combinar([
    disc('AAA1111', [turma('A1', ['2.0730-2 / X-1']), turma('A2', ['3.0730-2 / X-1'])]),
    disc('BBB2222', [turma('B1', ['2.0730-2 / X-1']), turma('B2', ['4.0730-2 / X-1'])]),
  ]);
  assert.strictEqual(r.total, 3);  // A1+B2, A2+B1, A2+B2 (A1+B1 conflita)
  r.combinacoes.forEach(c => assert.strictEqual(c.escolha.length, 2));
});

teste('disciplina sem horário (estágio, TCC) entra sem ocupar a grade', () => {
  const r = Grade.combinar([
    disc('AAA1111', [turma('A1', ['2.0730-2 / X-1'])]),
    disc('TCC0001', [turma('T1', [], { ha: 36 })]),
  ]);
  assert.strictEqual(r.total, 1);
  assert.strictEqual(r.combinacoes[0].medidas.creditos, 6);
});

teste('obrigatória que não cabe: nenhuma combinação, com o motivo', () => {
  const r = Grade.combinar([
    disc('AAA1111', [turma('A1', ['2.0730-2 / X-1'])]),
    disc('BBB2222', [turma('B1', ['2.0820-1 / X-1'])]),
  ]);
  assert.strictEqual(r.total, 0);
  assert.ok(r.motivo);
});

teste('opcional que não cabe fica de fora; a que cabe sobe na nota', () => {
  const r = Grade.combinar([
    disc('AAA1111', [turma('A1', ['2.0730-2 / X-1'])]),
    disc('BBB2222', [turma('B1', ['2.0820-1 / X-1'])], false),
    disc('CCC3333', [turma('C1', ['3.0730-2 / X-1'])], false),
  ]);
  assert.deepStrictEqual(r.combinacoes[0].escolha.map(e => e.codigo).sort(), ['AAA1111', 'CCC3333']);
  assert.ok(r.combinacoes.every(c => !c.escolha.some(e => e.codigo === 'BBB2222')));
});

teste('modo MatrUFSC (maximo): só as combinações com mais disciplinas', () => {
  const r = Grade.combinar([
    disc('AAA1111', [turma('A1', ['2.0730-2 / X-1'])], false),
    disc('BBB2222', [turma('B1', ['2.0730-2 / X-1']), turma('B2', ['3.0730-2 / X-1'])], false),
  ], { maximo: true });
  assert.strictEqual(r.total, 1);
  assert.strictEqual(r.combinacoes[0].escolha.length, 2);
});

teste('janelas, dias livres, máximo por dia e troca de prédio', () => {
  const r = Grade.combinar([
    disc('AAA1111', [turma('A1', ['2.0730-2 / CTC-1'])]),
    disc('BBB2222', [turma('B1', ['2.1010-2 / CFM-1'])]),
    disc('CCC3333', [turma('C1', ['3.0910-1 / CTC-1', '3.1010-1 / CFH-1'])]),
  ]);
  const m = r.combinacoes[0].medidas;
  assert.strictEqual(m.janelas, 1);        // segunda: 07:30, 08:20, [09:10 vazio], 10:10, 11:00
  assert.deepStrictEqual(m.diasLivres, [4, 5, 6]);
  assert.strictEqual(m.aulasMaxDia, 4);
  assert.strictEqual(m.trocasPredio, 1);   // terça: CTC às 09:10, CFH às 10:10
  assert.ok(r.combinacoes[0].motivos.includes('1 janela'));
});

teste('restrições: horário riscado, turno, dia livre, só com vaga, outro curso', () => {
  const ts = [
    turma('M', ['2.0730-2 / X-1']),
    turma('T', ['2.1330-2 / X-1']),
    turma('S', ['6.1330-2 / X-1']),
    turma('V', ['4.1330-2 / X-1'], { saldo: 0 }),
    turma('R', ['5.1330-2 / X-1'], { marcas: '*ENGENHARIA CIVIL' }),
    turma('E', ['3.1330-2 / X-1'], { marcas: '*ENGENHARIA DE CONTROLE E AUTOMAÇÃO' }),
    turma('X', ['3.1510-2 / X-1'], { marcas: '[Cancelada]' }),
  ];
  const r = Grade.combinar([disc('AAA1111', ts)], {
    bloqueados: [Grade.casa(2, '1330')], turnos: ['tarde'], diasLivres: [6],
    soComVaga: true, curso: 'Engenharia de Controle e Automação',
  });
  assert.deepStrictEqual(r.combinacoes.map(c => c.escolha[0].grupo.turmas[0].codigo), ['E']);
  const sem = Grade.combinar([disc('AAA1111', [ts[0]])], { turnos: ['noite'] });
  assert.strictEqual(sem.total, 0);
  assert.deepStrictEqual(sem.semTurma[0].porque, { 'fora do turno': 1 });
});

teste('faixa de créditos e máximo de aulas por dia', () => {
  const ds = [
    disc('AAA1111', [turma('A1', ['2.0730-4 / X-1'])], false),
    disc('BBB2222', [turma('B1', ['2.1330-2 / X-1']), turma('B2', ['3.1330-2 / X-1'])], false),
  ];
  const r = Grade.combinar(ds, { creditos: [8, 8] });
  assert.ok(r.total > 0 && r.combinacoes.every(c => c.medidas.creditos === 8));
  const r2 = Grade.combinar(ds, { maxAulasDia: 4, creditos: [8, 8] });
  assert.deepStrictEqual(r2.combinacoes.map(c => c.escolha.map(e => e.grupo.turmas[0].codigo).join('+')), ['A1+B2']);
});

teste('professor a evitar e destrava pesam na nota', () => {
  const ds = [disc('AAA1111', [turma('A1', ['2.0730-2 / X-1'], { prof: ['Fulano'] }), turma('A2', ['3.0730-2 / X-1'], { prof: ['Beltrano'] })])];
  const r = Grade.combinar(ds, { evitarProfessores: ['fulano'] });
  assert.strictEqual(r.combinacoes[0].escolha[0].grupo.turmas[0].codigo, 'A2');
  const cur = { disciplinas: [{ id: 'A', pre: [] }, { id: 'B', pre: ['A'] }, { id: 'C', pre: ['B'] }, { id: 'D', pre: ['A'] }] };
  assert.deepStrictEqual(Grade.destrava(cur, { D: true }), { A: 2, B: 1, C: 0, D: 0 });
});

teste('choques fixos: pares que nunca cabem juntos, com o horário', () => {
  const ds = [
    disc('AAA1111', [turma('A1', ['4.1010-2 / X-1']), turma('A2', ['4.1010-2 / X-2', '6.1010-2 / X-2'])]),
    disc('BBB2222', [turma('B1', ['4.1010-2 / X-3'])]),
    disc('CCC3333', [turma('C1', ['4.1010-2 / X-1']), turma('C2', ['2.0730-2 / X-1'])]),
  ];
  const ch = Grade.choquesFixos(ds, {});
  assert.deepStrictEqual(ch.map(x => x.a + '-' + x.b), ['AAA1111-BBB2222']);  // C tem uma turma livre (C2)
  assert.strictEqual(Grade.rotuloCasa(ch[0].casa), 'Qua 10:10');
});

teste('limite de tentativas corta a busca e avisa', () => {
  const ds = [];
  for (let i = 0; i < 8; i++) ds.push(disc('D' + i, [0, 1, 2, 3, 4].map(j => turma('T' + j, [`${2 + j}.0730-1 / X-1`])), false));
  const r = Grade.combinar(ds, { limite: 1000 });
  assert.ok(r.cortado);
});

teste('busca por código e por nome sem acento', () => {
  const t = Grade.lerTurmas({ DATA: 'x', FLO: [['MTM3110', 'CALCULO 1', 'Cálculo 1', [turma('01', [])]], ['DAS5334', 'INTRODUCAO', 'Introdução à Informática', [turma('01', [])]]] });
  assert.deepStrictEqual(Grade.buscar(t, 'mtm').map(d => d.codigo), ['MTM3110']);
  assert.deepStrictEqual(Grade.buscar(t, 'informatica').map(d => d.codigo), ['DAS5334']);
  assert.deepStrictEqual(Grade.buscar(t, 'calculo').map(d => d.codigo), ['MTM3110']);
});

const real = path.join(__dirname, '..', 'files', 'turmas', '20271_FLO.json');
if (fs.existsSync(real)) {
  teste('arquivo real (2027/1, FLO): todos os horários são lidos', () => {
    const t = Grade.lerTurmas(fs.readFileSync(real, 'utf8'));
    let n = 0;
    const ruins = [];
    t.lista.forEach(d => { n += d.turmas.length; });
    const bruto = JSON.parse(fs.readFileSync(real, 'utf8')).FLO;
    bruto.forEach(d => d[3].forEach(tu => tu[7].forEach(h => { if (!Grade.lerHorario(h)) ruins.push(d[0] + ' ' + h); })));
    assert.ok(n > 1000, 'poucas turmas: ' + n);
    assert.deepStrictEqual(ruins, []);
    assert.ok(t.disciplinas.DAS5334);
  });

  // a grade troca o código da caixa sem turma pelo equivalente que tem turma
  // (lerPonte em grade.html); no currículo 1991, DAS5310, DAS5411 e DAS5312
  // só aparecem assim, porque as turmas vêm com DAS5318, DAS5412 e DAS5320
  teste('arquivo real (2027/1, FLO): caixas de código antigo do 1991 acham turma pela equivalência', () => {
    const Curriculo = require('../web/curriculo.js');
    const t = Grade.lerTurmas(fs.readFileSync(real, 'utf8'));
    const c = Curriculo.ler(fs.readFileSync(path.join(__dirname, '../files/curriculos/engenharia_de_controle_e_automacao_19911.txt'), 'utf8'));
    for (const [caixa, nova] of [['DAS_5310', 'DAS5318'], ['DAS_5411', 'DAS5412'], ['DAS_5312', 'DAS5320']]) {
      const eqs = c.equivalencias.filter(e => e.para === caixa).map(e => e.de);
      assert.ok(!t.disciplinas[caixa.replace('_', '')], caixa + ' passou a ter turma: o teste perdeu o sentido');
      assert.strictEqual(eqs.find(x => t.disciplinas[x]), nova, caixa);
    }
  });
}

if (falhas) { console.log(`\n${falhas} teste(s) falharam`); process.exit(1); }
console.log('\ntodos os testes passaram');
