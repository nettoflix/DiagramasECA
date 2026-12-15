#!/usr/bin/env node
// Testes do leitor do histórico do CAGR e da declaração do CAPG
// (web/historico.js), com os textos anonimizados de .github/dados_teste/.
// Uso: node .github/testar_historico.js   (sai com 1 se algum teste falhar)
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Historico = require('../web/historico.js');

let falhas = 0;
function teste(nome, fn) {
  try { fn(); console.log(`ok  ${nome}`); }
  catch (e) { falhas++; console.log(`FALHOU  ${nome}\n  ${e.message.split('\n').join('\n  ')}`); }
}
const DADOS = path.join(__dirname, 'dados_teste');
const ler = f => Historico.ler(fs.readFileSync(path.join(DADOS, f), 'utf8'));
const hist = ler('historico_cagr.txt');
const capg = ler('declaracao_capg.txt');
const de = (r, cod) => r.registros.filter(x => x.codigo === cod);

// ---------- histórico do CAGR ----------
teste('histórico: documento, currículo e curso do cabeçalho', () => {
  assert.strictEqual(hist.documento, 'historico');
  assert.strictEqual(hist.curriculo, '19911');
  assert.strictEqual(hist.curso, '220');
  assert.deepStrictEqual(hist.avisos, []);
});

teste('histórico: todas as 38 linhas viram registros, com nome, nota, h/a e semestre', () => {
  assert.strictEqual(hist.registros.length, 38);
  const f = de(hist, 'FSC5101')[0];
  assert.deepStrictEqual(
    { nome: f.nome, semestre: f.semestre, ha: f.ha, frequencia: f.frequencia, tipo: f.tipo, situacao: f.situacao },
    { nome: 'Física I', semestre: '2022/2', ha: 72, frequencia: 'FS', tipo: 'Ob', situacao: 'aprovada' });
  for (const r of hist.registros.filter(x => !/^ZZ/.test(x.codigo))) {
    assert.ok(r.nome && r.ha && r.nota !== null && r.frequencia, `incompleto: ${JSON.stringify(r)}`);
    assert.ok(!/\d{3}/.test(r.nome), `número no nome: ${r.nome}`);
  }
});

teste('histórico: quebras de linha diferentes dão o mesmo resultado (o pdf.js junta a linha da tabela)', () => {
  const texto = fs.readFileSync(path.join(DADOS, 'historico_cagr.txt'), 'utf8');
  // tudo de um semestre numa linha só, como o pdf.js entrega
  const junto = texto.replace(/\n(?!Semestre )/g, ' ');
  const r = Historico.ler(junto);
  assert.deepStrictEqual(r.avisos, []);
  assert.deepStrictEqual(r.registros, hist.registros);
  assert.strictEqual(r.curriculo, '19911');
});

teste('histórico: semestre revalidado (Rv) e Pré-Cálculo sem tipo', () => {
  const rv = hist.registros.filter(x => x.revalidada);
  assert.strictEqual(rv.length, 9);
  assert.ok(rv.every(x => x.semestre === '2022/2'));
  const pre = de(hist, 'MTM3100')[0];
  assert.strictEqual(pre.tipo, null);
  assert.strictEqual(pre.revalidada, true);
  assert.strictEqual(pre.situacao, 'aprovada');
});

teste('histórico: reprovou com nota e depois passou (Física III)', () => {
  assert.deepStrictEqual(de(hist, 'FSC5113').map(x => [x.semestre, x.situacao]),
    [['2023/2', 'reprovada'], ['2025/1', 'aprovada']]);
});

teste('histórico: FI e depois aprovada', () => {
  for (const cod of ['ECZ5102', 'INE5108']) {
    const rs = de(hist, cod);
    assert.strictEqual(rs[0].frequencia, 'FI');
    assert.strictEqual(rs[0].situacao, 'reprovada');
    assert.strictEqual(rs[rs.length - 1].situacao, 'aprovada');
  }
});

teste('histórico: ENADE (ZZ) é ignorado; código antigo (DAS5411) é lido como está', () => {
  const z = de(hist, 'ZZD0082')[0];
  assert.strictEqual(z.situacao, 'ignorada');
  assert.strictEqual(z.nome, 'ENADE - REGULAR');
  assert.strictEqual(de(hist, 'DAS5411')[0].situacao, 'aprovada');
});

const CAB = 'HISTÓRICO SÍNTESE DE GRADUAÇÃO\nCurrículo: 2024/1\nCurso: 220\n';
teste('histórico: aprovação é FS e nota >= 6,0 (6,0 passa, 5,9 não)', () => {
  const r = Historico.ler(CAB + 'Semestre 2024/1\nA 72\n6.0 FS Ob\nDAS5102\nB 72\n5.9 FS Ob\nDAS5103\nC 72\n9.0 FI Ob\nDAS5104\n');
  assert.deepStrictEqual(r.registros.map(x => x.situacao), ['aprovada', 'reprovada', 'reprovada']);
  assert.strictEqual(r.curriculo, '20241');
});

teste('histórico: optativa (Op), extracurso (Ex) e disciplina em curso (sem nota, último semestre)', () => {
  const r = Historico.ler(CAB
    + 'Semestre 2025/2\nControle Multivariável 72\n8.0 FS Op\nDAS5131\nLíngua Brasileira de Sinais I 72\n7.0 FS Ex\nLSB7244\n'
    + 'Semestre 2026/1\nGrafos 72\nINE5413\n');
  assert.deepStrictEqual(r.registros.map(x => [x.codigo, x.tipo, x.situacao]),
    [['DAS5131', 'Op', 'aprovada'], ['LSB7244', 'Ex', 'aprovada'], ['INE5413', null, 'em curso']]);
  assert.strictEqual(r.registros[2].ha, 72);
});

teste('histórico: "V" ou "R" no lugar da nota, com FS → aprovada sem nota', () => {
  const r = Historico.ler(CAB
    + 'Semestre 2019/1\nPré-Cálculo 72\nV FS Ob\nMTM3100\nPrograma de Intercâmbio I V FS Op\nEEL7701\n'
    + 'Dispensa 36\nR FS Ob\nDEF0001\nOutra 36\nV FI Ob\nDEF0002\n'
    + 'Semestre 2019/2\nCálculo V 72\n8.0 FS Ob\nMTM9999\n');
  assert.deepStrictEqual(r.registros.map(x => [x.codigo, x.nome, x.nota, x.semNota, x.situacao]), [
    ['MTM3100', 'Pré-Cálculo', null, 'V', 'aprovada'],
    ['EEL7701', 'Programa de Intercâmbio I', null, 'V', 'aprovada'],
    ['DEF0001', 'Dispensa', null, 'R', 'aprovada'],
    ['DEF0002', 'Outra', null, 'V', 'reprovada'],
    ['MTM9999', 'Cálculo V', 8, null, 'aprovada']]);
});

teste('histórico: sem nota num semestre que não é o último → ignorada', () => {
  const r = Historico.ler(CAB + 'Semestre 2024/1\nGrafos 72\nINE5413\nSemestre 2024/2\nB 72\n7.0 FS Ob\nDAS5103\n');
  assert.strictEqual(r.registros[0].situacao, 'ignorada');
});

teste('histórico: texto na ordem de layout (duas colunas) gera aviso', () => {
  const r = Historico.ler(CAB + 'Semestre 2022/2 Semestre 2025/2\n'
    + 'DAS5312 Metodologia 7.0 54 FS Ob Rv DAS5203 Modelagem 7.5 90 FS Ob\n'
    + 'IA - 7,86 IAA - 7,86 IAP - 7,86 EEL7540 Circuitos 6.0 72 FS Ob\n');
  assert.ok(r.avisos.length > 0);
});

// ---------- declaração do CAPG ----------
teste('CAPG: documento, códigos da pós, créditos, nota e semestre', () => {
  assert.strictEqual(capg.documento, 'capg');
  assert.deepStrictEqual(capg.avisos, []);
  assert.deepStrictEqual(capg.registros.map(x => [x.codigo, x.semestre, x.creditos, x.frequencia, x.situacao, x.origem]),
    [['DAS410066', '2025/1', 2, 'FS', 'aprovada', 'pos'], ['DAS410112', '2025/2', 2, 'FS', 'aprovada', 'pos']]);
});

teste('CAPG: nome em duas linhas e sem o professor', () => {
  assert.strictEqual(capg.registros[0].nome, 'Controle Preditivo');
  assert.strictEqual(capg.registros[1].nome, 'Modelagem, Operação e Controle de Sistemas de Energia Renovável');
});

const CAPG = n => 'Pró-Reitoria de Pós-Graduação\nPeríodo Letivo: 2025/1\nDisciplina T TP P\n' + n + '\nDisciplina do Programa de Pós\n';
teste('CAPG: aprovação é FS e nota >= 7 (6,5 com FS reprova na pós)', () => {
  assert.strictEqual(Historico.ler(CAPG('FS 2\nDAS410066 6.5\nControle Preditivo')).registros[0].situacao, 'reprovada');
  assert.strictEqual(Historico.ler(CAPG('FS 2\nDAS410066 7.0\nControle Preditivo')).registros[0].situacao, 'aprovada');
  assert.strictEqual(Historico.ler(CAPG('FI 2\nDAS410066 9.0\nControle Preditivo')).registros[0].situacao, 'reprovada');
});

teste('CAPG: créditos T + TP + P e sigla romana no fim do nome', () => {
  const r = Historico.ler(CAPG('FS 2 1\nDAS410043 8.0\nSistemas a Eventos Discretos II FULANO DE TAL')).registros[0];
  assert.strictEqual(r.creditos, 3);
  assert.strictEqual(r.nome, 'Sistemas a Eventos Discretos II');
});

teste('CAPG: duas disciplinas no mesmo período', () => {
  const r = Historico.ler('Pró-Reitoria de Pós-Graduação\nPeríodo Letivo: 2025/1\n'
    + 'Disciplina T TP P\nFS 2\nDAS410066 8.0\nControle Preditivo\nDisciplina do Programa\nementa\n'
    + 'Disciplina T TP P\nFS 2\nDAS410067 9.0\nControle Robusto\nDisciplina do Programa\nementa\n');
  assert.deepStrictEqual(r.registros.map(x => [x.codigo, x.nome]), [['DAS410066', 'Controle Preditivo'], ['DAS410067', 'Controle Robusto']]);
});

// ---------- geral ----------
teste('documento desconhecido: sem registros e com aviso', () => {
  const r = Historico.ler('Uma nota fiscal qualquer\nDAS5102 7.0');
  assert.strictEqual(r.documento, null);
  assert.strictEqual(r.registros.length, 0);
  assert.strictEqual(r.avisos.length, 1);
});

teste('o resultado não traz dados pessoais (só os campos previstos)', () => {
  const campos = ['codigo', 'nome', 'semestre', 'nota', 'ha', 'creditos', 'frequencia', 'tipo', 'revalidada', 'semNota', 'situacao', 'origem'];
  for (const r of [hist, capg]) {
    assert.deepStrictEqual(Object.keys(r).sort(), ['avisos', 'curriculo', 'curso', 'documento', 'registros']);
    for (const x of r.registros) assert.deepStrictEqual(Object.keys(x).sort(), campos.slice().sort());
  }
  const comPessoais = Historico.ler(CAB.replace('Curso', 'Aluno: Fulano de Tal\nCPF: 000.000.000-00\nCurso')
    + 'Semestre 2024/1\nA 72\n7.0 FS Ob\nDAS5102\n');
  assert.ok(!/Fulano|000\.000/.test(JSON.stringify(comPessoais)));
});

teste('linhasDoPdfJs: junta os itens do pdf.js em linhas, na ordem', () => {
  const it = (str, y, hasEOL) => ({ str, transform: [1, 0, 0, 1, 0, y], hasEOL: !!hasEOL });
  const texto = Historico.linhasDoPdfJs([
    it('Física I', 500), it('72', 500, true),
    it('6.5', 490), it('FS', 490), it('Ob', 490),
    it('FSC5101', 480), it(' ', 480), it('Rv', 480),
  ]);
  assert.strictEqual(texto, 'Física I 72\n6.5 FS Ob\nFSC5101 Rv');
});

console.log(falhas ? `${falhas} teste(s) falharam` : 'todos os testes passaram');
process.exit(falhas ? 1 : 0);
