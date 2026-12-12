#!/usr/bin/env node
// Testes do leitor/escritor de currículos (web/curriculo.js), sem
// dependências: só o módulo assert do Node.
// Uso: node .github/testar_curriculo.js   (sai com 1 se algum teste falhar)
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Curriculo = require('../web/curriculo.js');

let falhas = 0;
function teste(nome, fn) {
  try { fn(); console.log(`ok  ${nome}`); }
  catch (e) { falhas++; console.log(`FALHOU  ${nome}\n  ${e.message.split('\n').join('\n  ')}`); }
}

const BASE = [
  '[Fase 1]',
  'DAS_5334 | Introdução | ha: 72',
  '[Fase 2]',
  'DAS_5102 | Fundamentos | ha: 72 | pre: DAS_5334',
  '',
].join('\n');

teste('lê o rol de optativas e as equivalências', () => {
  const l = Curriculo.ler(BASE + [
    '[Optativas Profissionalizantes]',
    'DAS5131 | Controle Multivariável | ha: 72 | pre: DAS5120',
    'DAS5931 | Programa de Intercâmbio I',
    'DAS410066 | Controle Preditivo (pós) | ha: 36',
    '[Optativas Livres]',
    'LSB7244 | Libras I | ha: 72',
    '[Equivalências]',
    'DAS5411 = DAS_5334',
    'DAS5101 = DAS5102',
    'DAS_5130 = DAS5131',
  ].join('\n'));
  assert.deepStrictEqual(l.erros, []);
  assert.deepStrictEqual(l.optativas.prof.map(o => [o.codigo, o.ha]),
    [['DAS5131', 72], ['DAS5931', null], ['DAS410066', 36]]);
  assert.deepStrictEqual(l.optativas.prof[0].pre, ['DAS5120']);
  assert.deepStrictEqual(l.optativas.livre.map(o => o.codigo), ['LSB7244']);
  // o destino vira o id da grade quando é uma caixa; o antigo perde o "_"
  assert.deepStrictEqual(l.equivalencias, [
    { de: 'DAS5411', para: 'DAS_5334' },
    { de: 'DAS5101', para: 'DAS_5102' },
    { de: 'DAS5130', para: 'DAS5131' },
  ]);
});

teste('aceita o título da seção sem acento e com maiúsculas diferentes', () => {
  const l = Curriculo.ler(BASE + '[EQUIVALENCIAS]\nDAS5411 = DAS_5334\n[optativas livres]\nLSB7244 | Libras | ha: 72\n');
  assert.deepStrictEqual(l.erros, []);
  assert.strictEqual(l.equivalencias.length, 1);
  assert.strictEqual(l.optativas.livre.length, 1);
});

teste('currículo sem as seções novas continua igual', () => {
  const l = Curriculo.ler(BASE);
  assert.deepStrictEqual(l.erros, []);
  assert.deepStrictEqual(l.optativas, { prof: [], livre: [] });
  assert.deepStrictEqual(l.equivalencias, []);
  assert.strictEqual(Curriculo.escrever(l).indexOf('[Optativas'), -1);
});

teste('aponta os erros das seções novas', () => {
  const erros = Curriculo.ler(BASE + [
    '[Optativas Profissionalizantes]',
    'DAS5131 | Controle | ha: 72',
    'DAS5131 | Repetida | ha: 72',
    'xx | sem código válido',
    'DAS5520 | Sinais | creditos: 4',
    '[Equivalências]',
    'DAS5411 = NADA9999',
    'DAS5411 = DAS_5334',
    'DAS5101 DAS_5102',
    'DAS5131 = DAS_5334',
  ].join('\n')).erros.join('\n');
  assert.match(erros, /optativa repetida no rol: DAS5131/);
  assert.match(erros, /no rol de optativas, com código como DAS5131/);
  assert.match(erros, /campo inválido no rol de optativas: creditos: 4/);
  assert.match(erros, /não está na grade nem no rol de optativas: NADA9999/);
  assert.match(erros, /equivalência repetida para DAS5411/);
  assert.match(erros, /esperado "CÓDIGO_ANTIGO = CÓDIGO_ATUAL"/);
  assert.match(erros, /DAS5131 é um código atual do currículo/);
});

teste('escrever(ler(x)) é estável e não perde nada', () => {
  const texto = BASE + '[Optativas Profissionalizantes]\nDAS5131 | Controle | ha: 72 | pre: DAS5120\n'
    + '[Optativas Livres]\nLSB7244 | Libras | ha: 72\n[Equivalências]\nDAS5411 = DAS_5334\n';
  const uma = Curriculo.escrever(Curriculo.ler(texto));
  assert.strictEqual(Curriculo.escrever(Curriculo.ler(uma)), uma);
  const l = Curriculo.ler(uma);
  assert.strictEqual(l.optativas.prof[0].pre[0], 'DAS5120');
  assert.strictEqual(l.equivalencias[0].para, 'DAS_5334');
});

// todos os currículos da pasta: lidos sem erro e estáveis na ida e volta
const PASTA = path.join(__dirname, '..', 'files', 'curriculos');
for (const f of fs.readdirSync(PASTA).filter(f => /\.txt$/i.test(f) && f !== 'lista.txt')) {
  teste(`ida e volta sem perda: ${f}`, () => {
    const lido = Curriculo.ler(fs.readFileSync(path.join(PASTA, f), 'utf8'));
    assert.deepStrictEqual(lido.erros, []);
    const relido = Curriculo.ler(Curriculo.escrever(lido));
    assert.deepStrictEqual(relido.erros, []);
    for (const k of ['disciplinas', 'grupos', 'optativas', 'equivalencias'])
      assert.deepStrictEqual(relido[k], lido[k], `${k} mudou na ida e volta`);
  });
}

teste('ECA 2024: rol e equivalências do PDF do CAGR', () => {
  const l = Curriculo.ler(fs.readFileSync(path.join(PASTA, 'engenharia_de_controle_e_automacao_20241.txt'), 'utf8'));
  const eq = Object.fromEntries(l.equivalencias.map(e => [e.de, e.para]));
  assert.strictEqual(eq.DAS5411, 'DAS_5412');   // código antigo do 19911
  assert.strictEqual(eq.EAS5332, 'DAS_5332');   // código novo do EAS
  assert.strictEqual(eq.EAS5142, 'DAS_5142');
  assert.ok(l.optativas.prof.some(o => o.codigo === 'EAS5973' && o.ha === 36), 'EAS5973 Controle Preditivo no rol');
  assert.ok(l.optativas.livre.some(o => o.codigo === 'LSB7244'), 'Libras nas livres');
});

teste('acrescentarAoRol: uma linha nova por optativa, em ordem, sem mexer no resto', () => {
  const base = [
    '# topo',
    '[Fase 1]',
    'DAS_5334 | Intro | ha: 72',
    '',
    '[Optativas Profissionalizantes]',
    'DAS5131 | Controle Multivariável      | ha: 72',
    'EAS5306 | Concorrência e Tempo Real   | ha: 36',
    'INE5413 | Grafos                      | ha: 72',
    '',
    '[Equivalências]',
    'DAS5411 = DAS_5334',
    '',
  ].join('\n');
  assert.strictEqual(Curriculo.acrescentarAoRol(base, 'prof', []), base);
  assert.strictEqual(Curriculo.acrescentarAoRol(base, 'prof', [{ codigo: 'DAS5131', nome: 'outra', ha: 72 }]), base, 'já no rol');
  const novo = Curriculo.acrescentarAoRol(base, 'prof', [
    { codigo: 'EAS5991', nome: 'Visão Computacional', ha: 36 },
    { codigo: 'AAA1000', nome: 'Primeira', ha: null },
  ]);
  const linhas = novo.split('\n');
  assert.strictEqual(linhas.length, base.split('\n').length + 2);
  assert.strictEqual(linhas[5], 'AAA1000 | Primeira');
  assert.strictEqual(linhas[8], 'EAS5991 | Visão Computacional         | ha: 36');
  assert.strictEqual(linhas[9], 'INE5413 | Grafos                      | ha: 72');
  const l = Curriculo.ler(novo);
  assert.deepStrictEqual(l.erros, []);
  assert.deepStrictEqual(l.optativas.prof.map(o => o.codigo), ['AAA1000', 'DAS5131', 'EAS5306', 'EAS5991', 'INE5413']);
  // seção que não existe vai no fim
  const livre = Curriculo.acrescentarAoRol(base, 'livre', [{ codigo: 'LSB7244', nome: 'Libras I', ha: 72 }]);
  assert.ok(livre.endsWith('\n[Optativas Livres]\nLSB7244 | Libras I | ha: 72\n'), livre);
  assert.deepStrictEqual(Curriculo.ler(livre).erros, []);
});

teste('acrescentarAoRol nos currículos da lista: sem novas, o texto não muda', () => {
  const pasta = path.join(__dirname, '..', 'files', 'curriculos');
  for (const f of fs.readdirSync(pasta).filter(f => f.endsWith('.txt') && f !== 'lista.txt')) {
    const t = fs.readFileSync(path.join(pasta, f), 'utf8');
    assert.strictEqual(Curriculo.acrescentarAoRol(t, 'prof', []), t, f);
  }
});

teste('equivalência composta: "A + B = C" (o "eh" do CAGR)', () => {
  const l = Curriculo.ler(BASE + [
    '[Optativas Livres]', 'LSB7244 | Libras I | ha: 72',
    '[Equivalências]',
    'MTM3102 = DAS_5102',
    'MTM3102 + MTM3111 = DAS5334',
    'MTM_5162 + MTM5512 + MTM3111 = LSB7244',
  ].join('\n'));
  assert.deepStrictEqual(l.erros, []);
  // a simples e a composta com o mesmo código antigo convivem
  assert.deepStrictEqual(l.equivalencias, [{ de: 'MTM3102', para: 'DAS_5102' }]);
  assert.deepStrictEqual(l.compostas, [
    { de: ['MTM3102', 'MTM3111'], para: 'DAS_5334' },
    { de: ['MTM5162', 'MTM5512', 'MTM3111'], para: 'LSB7244' },
  ]);
  // escrever(ler(x)) mantém as compostas
  const de = Curriculo.ler(Curriculo.escrever(l));
  assert.deepStrictEqual(de.erros, []);
  assert.deepStrictEqual(de.compostas, l.compostas);
  assert.deepStrictEqual(de.equivalencias, l.equivalencias);
});

teste('equivalência composta: erros', () => {
  const erros = Curriculo.ler(BASE + [
    '[Equivalências]',
    'MTM3102 + MTM3111 = DAS_5334',
    'MTM3111 + MTM3102 = DAS_5334',
    'MTM3102 + MTM3102 = DAS_5334',
    'MTM3102 + DAS5102 = DAS_5334',
    'MTM3102 + MTM3111 = NADA9999',
    'MTM3102 + = DAS_5334',
  ].join('\n')).erros.join('\n');
  assert.match(erros, /equivalência composta repetida: MTM3111 \+ MTM3102/);
  assert.match(erros, /código repetido na equivalência composta/);
  assert.match(erros, /DAS5102 é um código atual do currículo/);
  assert.match(erros, /não está na grade nem no rol de optativas: NADA9999/);
  assert.match(erros, /ANTIGO_A \+ ANTIGO_B = CÓDIGO_ATUAL/);
});

console.log(falhas ? `${falhas} teste(s) falharam` : 'todos os testes passaram');
process.exit(falhas ? 1 : 0);
