#!/usr/bin/env node
// Testes do classificador da importação (web/classificador.js): leitura do
// histórico/CAPG + currículo + ênfases -> proposta de progresso.
// Uso: node .github/testar_classificador.js   (sai com 1 se algum teste falhar)
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Historico = require('../web/historico.js');
const Curriculo = require('../web/curriculo.js');
const Enfases = require('../web/enfases.js');
const Classificador = require('../web/classificador.js');

let falhas = 0;
function teste(nome, fn) {
  try { fn(); console.log(`ok  ${nome}`); }
  catch (e) { falhas++; console.log(`FALHOU  ${nome}\n  ${e.message.split('\n').join('\n  ')}`); }
}
const raiz = path.join(__dirname, '..');
const lerArq = f => fs.readFileSync(path.join(raiz, f), 'utf8');
const hist = Historico.ler(lerArq('.github/dados_teste/historico_cagr.txt'));
const capg = Historico.ler(lerArq('.github/dados_teste/declaracao_capg.txt'));
const enfases = Enfases.ler(lerArq('files/enfases/eca.txt')).enfases;
const c91 = Curriculo.ler(lerArq('files/curriculos/engenharia_de_controle_e_automacao_19911.txt'));
const c24 = Curriculo.ler(lerArq('files/curriculos/engenharia_de_controle_e_automacao_20241.txt'));

// currículo pequeno para os casos sintéticos
const MINI = Curriculo.ler([
  '[Fase 1]', 'DAS_5334 | Introdução    | ha: 72',
  '[Fase 2]', 'DAS_5102 | Fundamentos   | ha: 72 | pre: DAS_5334',
  '[Fase 3]', 'DAS_5402 | Ética         | ha: 36 | preCH: 100',
  'OPT_PROF | Optativas Profissionalizantes | ha: 216 | optativa',
  '[Optativas Profissionalizantes]', 'DAS5131 | Controle Multivariável | ha: 72', 'EAS5973 | Controle Preditivo | ha: 36',
  '[Optativas Livres]', 'LSB7244 | Libras I | ha: 72',
  '[Equivalências]', 'DAS5411 = DAS_5334', 'DAS5130 = DAS5131',
].join('\n'));
assert.deepStrictEqual(MINI.erros, []);
const ENF = Enfases.ler('[Ênfase 1 | Controle]\nDAS410066 | Controle Preditivo | creditos: 2 | obrigatoria | grad: EAS5973\nDAS410067 | Controle Robusto | creditos: 2\nINE5413 | Grafos | creditos: 4\n').enfases;
const reg = (codigo, semestre, situacao, extra) => Object.assign({
  codigo, nome: 'Disciplina ' + codigo, semestre, nota: situacao === 'aprovada' ? 8 : situacao === 'reprovada' ? 2 : null,
  ha: 72, creditos: null, frequencia: situacao === 'em curso' ? null : 'FS', tipo: 'Ob', revalidada: false, situacao, origem: 'grad',
}, extra || {});
const leitura = (registros, extra) => Object.assign({ documento: 'historico', curriculo: '20241', curso: '220', registros, avisos: [] }, extra || {});
const pos = (codigo, semestre, situacao) => reg(codigo, semestre, situacao, { origem: 'pos', ha: null, creditos: 2, tipo: null });

// ---------- casos sintéticos ----------
teste('caixa direta e caixa por equivalência (código antigo)', () => {
  const p = Classificador.classificar(leitura([reg('DAS5334', '2023/1', 'aprovada'), reg('DAS5411', '2022/2', 'aprovada')]), MINI);
  // DAS5411 vale pela mesma caixa: conta uma vez
  assert.deepStrictEqual(p.caixas.map(c => [c.codigo, c.id, c.via]), [['DAS5334', 'DAS_5334', 'direto']]);
  const q = Classificador.classificar(leitura([reg('DAS5411', '2022/2', 'aprovada')]), MINI);
  assert.deepStrictEqual(q.caixas.map(c => [c.id, c.via]), [['DAS_5334', 'equivalencia']]);
});

teste('reprovou e depois passou: vale a aprovação; só reprovada: ignorada', () => {
  const p = Classificador.classificar(leitura([
    reg('DAS5334', '2023/1', 'reprovada'), reg('DAS5334', '2023/2', 'aprovada'), reg('DAS5102', '2023/2', 'reprovada'),
  ]), MINI);
  assert.deepStrictEqual(p.caixas.map(c => c.semestre), ['2023/2']);
  assert.deepStrictEqual(p.ignoradas.map(x => [x.codigo, x.motivo]), [['DAS5102', 'reprovada']]);
});

teste('FI e depois aprovada; ENADE ignorado', () => {
  const p = Classificador.classificar(leitura([
    reg('DAS5334', '2023/1', 'reprovada', { frequencia: 'FI' }), reg('DAS5334', '2025/1', 'aprovada'),
    reg('ZZD0082', '2023/2', 'ignorada', { nota: null, frequencia: null, tipo: null }),
  ]), MINI);
  assert.strictEqual(p.caixas.length, 1);
  assert.deepStrictEqual(p.ignoradas.map(x => x.motivo), ['ENADE']);
});

teste('optativas: rol de profissionalizantes (direto e por equivalência) e de livres', () => {
  const p = Classificador.classificar(leitura([
    reg('DAS5130', '2024/1', 'aprovada', { tipo: 'Op' }), reg('LSB7244', '2024/2', 'aprovada', { tipo: 'Ex' }),
  ]), MINI);
  assert.deepStrictEqual(p.optativas.map(o => [o.codigo, o.tipo, o.equivalente || null]),
    [['DAS5130', 'prof', 'DAS5131'], ['LSB7244', 'livre', null]]);
  assert.strictEqual(p.resumo.horasProf, 72);
  assert.strictEqual(p.resumo.horasLivre, 72);
});

teste('disciplina de ênfase fora do rol vira profissionalizante; pós do CAPG vira prof, origem pos', () => {
  const p = Classificador.classificar([
    leitura([reg('INE5413', '2025/1', 'aprovada', { tipo: 'Op' })]),
    { documento: 'capg', curriculo: null, curso: null, avisos: [], registros: [pos('DAS410067', '2025/1', 'aprovada'), pos('EAS410999', '2025/2', 'aprovada')] },
  ], MINI, ENF);
  assert.deepStrictEqual(p.optativas.map(o => [o.codigo, o.tipo, o.origem, o.motivo, o.ha, o.creditos]), [
    ['INE5413', 'prof', 'grad', 'ênfase 1', 72, 4],
    ['DAS410067', 'prof', 'pos', 'ênfase 1', 36, 2],
    ['EAS410999', 'prof', 'pos', 'pós-graduação', 36, 2],
  ]);
  assert.ok(!('validada' in p.optativas[1]), 'a pós soma direto, sem validada');
  assert.strictEqual(p.optativas[1].fonte, 'capg');
});

teste('pós no CAPG e a mesma já validada no histórico: conta uma vez', () => {
  const p = Classificador.classificar([
    leitura([reg('EAS5973', '2025/2', 'aprovada', { tipo: 'Op', ha: 36 })]),
    { documento: 'capg', avisos: [], registros: [pos('DAS410066', '2025/1', 'aprovada')] },
  ], MINI, ENF);
  assert.deepStrictEqual(p.optativas.map(o => o.codigo), ['EAS5973']);
  assert.deepStrictEqual(p.optativas[0].enfases, [1]);
  assert.ok(p.avisos.some(a => /DAS410066.*EAS5973.*uma vez/.test(a)));
});

teste('não reconhecida, com sugestão pelo tipo do histórico', () => {
  const p = Classificador.classificar(leitura([
    reg('ABC1234', '2024/1', 'aprovada', { tipo: 'Op' }), reg('XYZ5678', '2024/1', 'aprovada', { tipo: 'Ex' }),
    reg('MTM3100', '2022/2', 'aprovada', { tipo: null, revalidada: true }), reg('MTM3111', '2022/2', 'aprovada'),
  ]), MINI);
  assert.deepStrictEqual(p.naoReconhecidas.map(n => [n.codigo, n.sugestao]),
    [['ABC1234', 'prof'], ['XYZ5678', 'livre'], ['MTM3100', 'livre'], ['MTM3111', 'livre']]);
  assert.match(p.naoReconhecidas[2].porque, /revalidada/);
  assert.strictEqual(p.optativas.length, 0);
});

teste('em curso: guardada para o montador de grade, não marca nada', () => {
  const p = Classificador.classificar(leitura([reg('DAS5102', '2026/1', 'em curso')]), MINI);
  assert.strictEqual(p.caixas.length, 0);
  assert.deepStrictEqual(p.emCurso.map(x => x.codigo), ['DAS5102']);
});

teste('currículo do histórico diferente do aberto: aviso', () => {
  const p = Classificador.classificar(leitura([], { curriculo: '19911' }), MINI, null, { curriculoAberto: '20241' });
  assert.ok(p.avisos.some(a => /19911.*20241/.test(a)));
  assert.strictEqual(p.curriculoDoHistorico, '19911');
});

// ---------- mesclar ----------
teste('mesclar soma ao estado atual, sem apagar nada nem repetir', () => {
  const p = Classificador.classificar(leitura([reg('DAS5334', '2023/1', 'aprovada'), reg('DAS5131', '2024/1', 'aprovada', { tipo: 'Op' })]), MINI);
  const atual = { feitas: ['DAS_5334'], cursadas: {}, quebradas: [], lista: [{ codigo: 'LSB7244', tipo: 'livre', fonte: 'manual' }] };
  const { estado, relatorio } = Classificador.mesclar(atual, p, MINI);
  assert.deepStrictEqual(estado.feitas, ['DAS_5334']);
  assert.deepStrictEqual(relatorio.jaMarcadas, ['DAS_5334']);
  assert.deepStrictEqual(estado.lista.map(o => o.codigo), ['LSB7244', 'DAS5131']);
  assert.ok(!('motivo' in estado.lista[1]) && !('nota' in estado.lista[1]), 'sem campos só da revisão');
  // aplicar de novo não muda nada
  const de2 = Classificador.mesclar(estado, p, MINI);
  assert.deepStrictEqual(de2.estado, estado);
  assert.deepStrictEqual(de2.relatorio.novasOptativas, []);
});

teste('aprovada sem o pré-requisito marcado (ou sem o Pré CH) vira pré-requisito quebrado', () => {
  const p = Classificador.classificar(leitura([reg('DAS5102', '2023/2', 'aprovada'), reg('DAS5402', '2024/1', 'aprovada')]), MINI);
  const { estado, relatorio } = Classificador.mesclar({}, p, MINI);
  assert.deepStrictEqual(relatorio.quebras.sort(), ['DAS_5102', 'DAS_5402']);   // falta DAS_5334; 72 h/a < 100
  assert.deepStrictEqual(estado.quebradas.sort(), ['DAS_5102', 'DAS_5402']);
  // com o pré-requisito já marcado, não quebra
  const ok = Classificador.mesclar({ feitas: ['DAS_5334'] }, p, MINI);
  assert.deepStrictEqual(ok.relatorio.quebras, []);
});

teste('progresso antigo só com horas nas caixas + lista importada: aviso de contar duas vezes', () => {
  const p = Classificador.classificar(leitura([reg('DAS5131', '2024/1', 'aprovada', { tipo: 'Op' })]), MINI);
  const { relatorio } = Classificador.mesclar({ cursadas: { OPT_PROF: 72 } }, p, MINI);
  assert.strictEqual(relatorio.avisos.length, 1);
  assert.match(relatorio.avisos[0], /72 h\/a/);
});

teste('escolhas da revisão: ignorar uma disciplina e classificar uma não reconhecida', () => {
  const p = Classificador.classificar(leitura([reg('DAS5334', '2023/1', 'aprovada'), reg('XYZ5678', '2024/1', 'aprovada', { tipo: 'Ex' })]), MINI);
  const { estado } = Classificador.mesclar({}, p, MINI, { ignorar: ['DAS5334'], naoReconhecidas: { XYZ5678: 'livre' } });
  assert.deepStrictEqual(estado.feitas, []);
  assert.deepStrictEqual(estado.lista.map(o => [o.codigo, o.tipo]), [['XYZ5678', 'livre']]);
});

// ---------- com os documentos de exemplo (anonimizados) ----------
teste('exemplo, currículo 1991: 30 caixas, 2 da pós nas ênfases, 2 não reconhecidas', () => {
  const p = Classificador.classificar([hist, capg], c91, enfases, { curriculoAberto: '19911' });
  assert.deepStrictEqual(p.avisos, []);
  assert.strictEqual(p.caixas.length, 30);
  assert.deepStrictEqual(p.optativas.map(o => [o.codigo, o.origem, o.enfases]), [['DAS410066', 'pos', [1, 4]], ['DAS410112', 'pos', [1, 4]]]);
  assert.deepStrictEqual(p.naoReconhecidas.map(n => n.codigo), ['MTM3100', 'MTM3111']);
  assert.strictEqual(p.ignoradas.length, 3);   // ENADE e 2 só reprovadas (EMC5258, CNM7820)
  const { relatorio } = Classificador.mesclar({}, p, c91);
  assert.deepStrictEqual(relatorio.quebras, []);
});

teste('exemplo, currículo 2024: códigos do 1991 ligados pelas equivalências, com aviso', () => {
  const p = Classificador.classificar([hist, capg], c24, enfases, { curriculoAberto: '20241' });
  assert.strictEqual(p.avisos.length, 1);
  const eq = Object.fromEntries(p.caixas.filter(c => c.via === 'equivalencia').map(c => [c.codigo, c.id]));
  assert.deepStrictEqual(eq, { DAS5312: 'DAS_5320', DAS5411: 'DAS_5412' });
  const ids = new Set(c24.disciplinas.map(d => d.id));
  assert.ok(p.caixas.every(c => ids.has(c.id)));
});

teste('equivalência composta: só com as duas aprovadas; a simples continua valendo', () => {
  const C = Curriculo.ler([
    '[Fase 1]', 'MTM_3120 | Cálculo 2 | ha: 72',
    '[Fase 2]', 'MTM_3131 | EDO       | ha: 72',
    '[Optativas Livres]', 'LSB7244 | Libras I | ha: 72',
    '[Equivalências]', 'MTM3102 = MTM_3131',
    'MTM3102 + MTM3111 = MTM_3120', 'MTM5162 + MTM5512 = MTM_3120', 'ABC1111 + ABC2222 = LSB7244',
  ].join('\n'));
  assert.deepStrictEqual(C.erros, []);
  // só MTM3102: vale EDO, Cálculo 2 fica em aberto
  let p = Classificador.classificar(leitura([reg('MTM3102', '2018/1', 'aprovada')]), C);
  assert.deepStrictEqual(p.caixas.map(c => [c.codigo, c.id, c.via]), [['MTM3102', 'MTM_3131', 'equivalencia']]);
  // MTM3102 e MTM3111: Cálculo 2 (composta) e EDO; MTM3111 não sobra como não reconhecida
  p = Classificador.classificar(leitura([reg('MTM3111', '2017/2', 'aprovada'), reg('MTM3102', '2018/1', 'aprovada')]), C);
  assert.deepStrictEqual(p.caixas.map(c => [c.codigo, c.id, c.via, c.semestre]).sort(),
    [['MTM3102 + MTM3111', 'MTM_3120', 'composta', '2018/1'], ['MTM3102', 'MTM_3131', 'equivalencia', '2018/1']]);
  assert.deepStrictEqual(p.naoReconhecidas, []);
  // uma das duas reprovada: não vale
  p = Classificador.classificar(leitura([reg('MTM5162', '2010/1', 'aprovada'), reg('MTM5512', '2010/1', 'reprovada')]), C);
  assert.deepStrictEqual(p.caixas, []);
  assert.deepStrictEqual(p.naoReconhecidas.map(n => n.codigo), ['MTM5162']);
  // já tem a caixa pelo código atual: a composta não duplica
  p = Classificador.classificar(leitura([reg('MTM3120', '2020/1', 'aprovada'), reg('MTM3102', '2018/1', 'aprovada'),
                                         reg('MTM3111', '2017/2', 'aprovada')]), C);
  assert.deepStrictEqual(p.caixas.filter(c => c.id === 'MTM_3120').map(c => c.via), ['direto']);
  // composta para o rol de optativas
  p = Classificador.classificar(leitura([reg('ABC1111', '2015/1', 'aprovada'), reg('ABC2222', '2015/2', 'aprovada')]), C);
  assert.deepStrictEqual(p.optativas.map(o => [o.codigo, o.equivalente, o.tipo, o.ha]), [['ABC1111 + ABC2222', 'LSB7244', 'livre', 144]]);
  assert.deepStrictEqual(p.naoReconhecidas, []);
});

teste('currículos de ECA: Cálculo 2 antigo (MTM3102 + MTM3111) marca MTM_3120', () => {
  [c91, c24].forEach(c => {
    const p = Classificador.classificar(leitura([reg('MTM3102', '2018/1', 'aprovada'), reg('MTM3111', '2017/2', 'aprovada')]), c);
    assert.deepStrictEqual(p.caixas.map(x => x.id).sort(), ['MTM_3120', 'MTM_3131']);
  });
  const p = Classificador.classificar(leitura([reg('MTM5162', '2009/1', 'aprovada'), reg('MTM5512', '2008/2', 'aprovada')]), c91);
  assert.deepStrictEqual(p.caixas.map(x => [x.codigo, x.id]), [['MTM5162 + MTM5512', 'MTM_3120']]);
});

console.log(falhas ? `${falhas} teste(s) falharam` : 'todos os testes passaram');
process.exit(falhas ? 1 : 0);
