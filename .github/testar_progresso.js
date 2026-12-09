#!/usr/bin/env node
// Testes das contas de optativas (web/progresso.js): a lista de optativas
// cursadas enchendo as caixas de optativa, somada às "outras horas".
// Uso: node .github/testar_progresso.js   (sai com 1 se algum teste falhar)
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Curriculo = require('../web/curriculo.js');
const Enfases = require('../web/enfases.js');
const Progresso = require('../web/progresso.js');

let falhas = 0;
function teste(nome, fn) {
  try { fn(); console.log(`ok  ${nome}`); }
  catch (e) { falhas++; console.log(`FALHOU  ${nome}\n  ${e.message.split('\n').join('\n  ')}`); }
}
const raiz = path.join(__dirname, '..');
const lerArq = f => fs.readFileSync(path.join(raiz, f), 'utf8');
const c24 = Curriculo.ler(lerArq('files/curriculos/engenharia_de_controle_e_automacao_20241.txt'));
const c91 = Curriculo.ler(lerArq('files/curriculos/engenharia_de_controle_e_automacao_19911.txt'));
const opt = (codigo, ha, tipo, extra) => Object.assign({ codigo, nome: 'Disciplina ' + codigo, ha, creditos: ha / 18, tipo, origem: 'grad', fonte: 'manual' }, extra || {});

teste('blocos de optativa dos dois currículos e o tipo de cada um', () => {
  const tipos = c => c.disciplinas.filter(d => !d.ob).map(d => d.id + ':' + Progresso.tipoBloco(d) + ':' + d.ha);
  assert.deepStrictEqual(tipos(c24), ['OPT_PROF8:prof:144', 'OPT_PROF16:prof:288', 'OPT_LIVR:livre:36']);
  assert.deepStrictEqual(tipos(c91), ['OPT_PROF8:prof:216', 'OPT_PROF9:prof:216', 'OPT_GERAL:livre:72']);
});

teste('profissionalizantes enchem OPT_PROF8 e depois OPT_PROF16, dividindo uma disciplina', () => {
  const r = Progresso.horasOptativas([opt('DAS5131', 72, 'prof'), opt('DAS5132', 54, 'prof'), opt('DAS5133', 72, 'prof')], {}, c24);
  assert.deepStrictEqual(r.porBloco, { OPT_PROF8: 144, OPT_PROF16: 54, OPT_LIVR: 0 });
  assert.deepStrictEqual(r.distribuicao[2].blocos, { OPT_PROF8: 18, OPT_PROF16: 54 });
  assert.strictEqual(r.excedente, 0);
});

teste('livres só nos blocos livres; sobra de profissionalizante vai para o livre', () => {
  const r = Progresso.horasOptativas([opt('LSB7244', 72, 'livre')], {}, c24);
  assert.deepStrictEqual(r.porBloco, { OPT_PROF8: 0, OPT_PROF16: 0, OPT_LIVR: 36 });
  assert.strictEqual(r.excedente, 36);   // OPT_LIVR tem 36 h/a
  // 450 h/a de profissionalizantes: 144 + 288 + 18 no livre
  const s = Progresso.horasOptativas([opt('A', 360, 'prof'), opt('B', 90, 'prof')], {}, c24);
  assert.deepStrictEqual(s.porBloco, { OPT_PROF8: 144, OPT_PROF16: 288, OPT_LIVR: 18 });
});

teste('livre tem prioridade no bloco livre sobre a sobra de profissionalizante', () => {
  const r = Progresso.horasOptativas([opt('A', 468, 'prof'), opt('LSB7244', 36, 'livre')], {}, c24);
  assert.deepStrictEqual(r.distribuicao[1].blocos, { OPT_LIVR: 36 });
  assert.strictEqual(r.distribuicao[0].excedente, 36);
});

teste('"outras horas" ocupam o bloco antes da lista', () => {
  const r = Progresso.horasOptativas([opt('DAS5131', 72, 'prof')], { OPT_PROF8: 108 }, c24);
  assert.deepStrictEqual(r.porBloco, { OPT_PROF8: 36, OPT_PROF16: 36, OPT_LIVR: 0 });
});

teste('pós a validar não soma; validada soma; sem horas não soma', () => {
  const r = Progresso.horasOptativas([
    opt('DAS410066', null, 'prof', { creditos: 2, origem: 'pos', validada: false }),
    opt('DAS410112', null, 'prof', { creditos: 2, origem: 'pos', validada: true }),
    opt('EAS410002', null, 'prof', { creditos: null }),
  ], {}, c24);
  assert.deepStrictEqual(r.aValidar.map(o => o.codigo), ['DAS410066']);
  assert.deepStrictEqual(r.semHoras.map(o => o.codigo), ['EAS410002']);
  assert.deepStrictEqual(r.porBloco.OPT_PROF8, 36);   // 2 créditos x 18
});

teste('currículo 1991: optativa geral aceita profissionalizante que sobrou', () => {
  const r = Progresso.horasOptativas([opt('A', 432, 'prof'), opt('B', 36, 'prof')], {}, c91);
  assert.deepStrictEqual(r.porBloco, { OPT_PROF8: 216, OPT_PROF9: 216, OPT_GERAL: 36 });
});

teste('progressoEnfase junta caixas marcadas e lista (pós a validar vale para a ênfase)', () => {
  const enf = Enfases.ler('[Ênfase 1 | Controle]\nDAS5131 | Controle Multivariável | creditos: 4 | obrigatoria\nDAS410066 | Controle Preditivo | creditos: 2 | grad: EAS5973\n').enfases[0];
  const p = Progresso.progressoEnfase([opt('DAS410066', null, 'prof', { creditos: 2, origem: 'pos', validada: false })], ['DAS5131'], enf);
  assert.strictEqual(p.creditos, 6);
  assert.strictEqual(p.obrigatoriasFeitas, 1);
  const q = Progresso.progressoEnfase([opt('EAS5973', 36, 'prof')], [], enf);
  assert.strictEqual(q.creditos, 2);   // pelo grad:
});

console.log(falhas ? `${falhas} teste(s) falharam` : 'todos os testes passaram');
process.exit(falhas ? 1 : 0);
