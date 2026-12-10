#!/usr/bin/env node
// Testes das ênfases (web/enfases.js) e conferência de files/enfases/.
// Uso: node .github/testar_enfases.js   (sai com 1 se algum teste falhar)
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Enfases = require('../web/enfases.js');
const Curriculo = require('../web/curriculo.js');

let falhas = 0;
function teste(nome, fn) {
  try { fn(); console.log(`ok  ${nome}`); }
  catch (e) { falhas++; console.log(`FALHOU  ${nome}\n  ${e.message.split('\n').join('\n  ')}`); }
}

const EXEMPLO = [
  '# comentário',
  '[Ênfase 1 | Controle]',
  'DAS5131   | Controle Multivariável | creditos: 4 | obrigatoria',
  'DAS410066 | Controle Preditivo     | creditos: 2 | obrigatoria | grad: EAS5973',
  'DAS410067 | Controle Robusto       | creditos: 2',
  'EAS410002 | Sem créditos',
  'INE5413   | Grafos                 | creditos: 4',
  'DAS410048 | Otimização Convexa     | creditos: 2',
  'DAS410049 | Programação Inteira    | creditos: 2',
  'DAS410047 | Introdução a Algoritmos | creditos: 2',
  'INE5423   | Banco de Dados I       | creditos: 4',
  '[Enfase 2 | Outra]',
  'DAS410057 | IA | creditos: 2 | obrigatória',
].join('\n');

teste('lê ênfases, campos e título sem acento', () => {
  const r = Enfases.ler(EXEMPLO);
  assert.deepStrictEqual(r.erros, []);
  assert.strictEqual(r.enfases.length, 2);
  const [a, b] = r.enfases;
  assert.strictEqual(a.nome, 'Controle');
  assert.deepStrictEqual(a.disciplinas[1], { codigo: 'DAS410066', nome: 'Controle Preditivo', creditos: 2, obrigatoria: true, grad: 'EAS5973' });
  assert.strictEqual(a.disciplinas[3].creditos, null);
  assert.strictEqual(b.disciplinas[0].obrigatoria, true);
});

teste('cabeçalho e escrever(ler(x)): mesmo texto', () => {
  const texto = '# Ênfases de teste\n#\n#   recuo mantido\n\n' + EXEMPLO.split('\n').slice(1).join('\n') + '\n';
  const r = Enfases.ler(texto);
  assert.strictEqual(r.cabecalho, 'Ênfases de teste\n\n  recuo mantido');
  const escrito = Enfases.escrever(r);
  assert.deepStrictEqual(Enfases.ler(escrito).enfases, r.enfases);
  assert.strictEqual(Enfases.escrever(Enfases.ler(escrito)), escrito);
  assert.match(escrito, /^DAS410066 \| Controle Preditivo +\| creditos: 2 \| obrigatoria \| grad: EAS5973$/m);
  assert.match(escrito, /^EAS410002 \| Sem créditos$/m);
  // as ênfases são renumeradas na ordem
  assert.match(Enfases.escrever({ enfases: [r.enfases[1], r.enfases[0]] }), /^\[Ênfase 1 \| Outra\]$/m);
});

teste('aponta os erros do arquivo', () => {
  const erros = Enfases.ler([
    'DAS5131 | antes do título',
    '[Ênfase sem número]',
    '[Ênfase 1 | A]',
    'xx | código ruim',
    'DAS5131 | A | creditos: 4',
    'DAS5131 | A de novo',
    'DAS5132 | B | horas: 3',
    'DAS5133 | C | grad: abc',
    '[Ênfase 2 | Vazia]',
  ].join('\n')).erros.join('\n');
  assert.match(erros, /antes do primeiro/);
  assert.match(erros, /título de ênfase inválido/);
  assert.match(erros, /código inválido: xx/);
  assert.match(erros, /repetida na ênfase 1: DAS5131/);
  assert.match(erros, /campo desconhecido: horas: 3/);
  assert.match(erros, /código inválido em grad: abc/);
  assert.match(erros, /ênfase 2 sem disciplinas/);
});

teste('progresso: créditos, obrigatórias, "?" e grad contado uma vez', () => {
  const e = Enfases.ler(EXEMPLO).enfases[0];
  let p = Enfases.progresso(e, () => false);
  assert.strictEqual(p.creditos, 0);
  assert.strictEqual(p.obrigatorias, 2);
  assert.strictEqual(p.semCreditos, 1);
  assert.strictEqual(p.creditosDisponiveis, 22);
  assert.strictEqual(p.completa, false);
  // a pós e a graduação equivalente cursadas: conta uma vez só
  const feitas = new Set(['DAS410066', 'EAS5973', 'EAS410002']);
  p = Enfases.progresso(e, c => feitas.has(c));
  assert.strictEqual(p.creditos, 2);
  assert.strictEqual(p.obrigatoriasFeitas, 1);
  assert.deepStrictEqual(p.feitas, ['DAS410066', 'EAS410002']);
  // só a graduação equivalente também vale
  p = Enfases.progresso(e, c => c === 'EAS5973');
  assert.strictEqual(p.obrigatoriasFeitas, 1);
});

teste('ênfase completa: todas as obrigatórias e >= 18 créditos', () => {
  const e = Enfases.ler(EXEMPLO).enfases[0];
  const comum = ['DAS5131', 'EAS5973', 'INE5413', 'DAS410067', 'DAS410048', 'DAS410049'];
  let p = Enfases.progresso(e, c => comum.includes(c));           // 4+2+4+2+2+2 = 16
  assert.strictEqual(p.creditos, 16);
  assert.strictEqual(p.completa, false);
  p = Enfases.progresso(e, c => comum.concat('DAS410047').includes(c));   // 18
  assert.strictEqual(p.completa, true);
  // 18 créditos sem uma obrigatória: incompleta
  p = Enfases.progresso(e, c => ['DAS5131', 'INE5413', 'INE5423', 'DAS410067', 'DAS410048', 'DAS410049', 'DAS410047'].includes(c));
  assert.ok(p.creditos >= 18);
  assert.strictEqual(p.completa, false);
});

teste('lista.txt: qual arquivo vale para cada currículo', () => {
  const lista = Enfases.lerLista('# x\neca.txt | ECA | curriculos: a.txt, b.txt\nruim/x.txt | X\n');
  assert.strictEqual(lista.length, 1);
  assert.strictEqual(Enfases.paraCurriculo(lista, 'b.txt').arquivo, 'eca.txt');
  assert.strictEqual(Enfases.paraCurriculo(lista, 'c.txt'), null);
});

// ---------- os arquivos de files/enfases/ ----------
const PASTA = path.join(__dirname, '..', 'files', 'enfases');
const PASTA_CURR = path.join(__dirname, '..', 'files', 'curriculos');
const lista = Enfases.lerLista(fs.readFileSync(path.join(PASTA, 'lista.txt'), 'utf8'));

teste('lista.txt aponta para arquivos e currículos que existem', () => {
  assert.ok(lista.length > 0, 'lista vazia');
  for (const item of lista) {
    assert.ok(fs.existsSync(path.join(PASTA, item.arquivo)), `não existe: files/enfases/${item.arquivo}`);
    assert.ok(item.curriculos.length, `${item.arquivo} sem "curriculos:"`);
    for (const c of item.curriculos)
      assert.ok(fs.existsSync(path.join(PASTA_CURR, c)), `${item.arquivo}: currículo não existe: ${c}`);
  }
});

for (const item of lista) {
  teste(`${item.arquivo}: lido sem erro, e cada grad: existe no rol de optativas`, () => {
    const r = Enfases.ler(fs.readFileSync(path.join(PASTA, item.arquivo), 'utf8'));
    assert.deepStrictEqual(r.erros, []);
    assert.ok(r.enfases.length > 0);
    for (const c of item.curriculos) {
      const cur = Curriculo.ler(fs.readFileSync(path.join(PASTA_CURR, c), 'utf8'));
      const conhecidos = new Set([
        ...cur.optativas.prof.map(o => o.codigo), ...cur.optativas.livre.map(o => o.codigo),
        ...cur.disciplinas.map(d => Curriculo.codigoDisciplina(d.id)),
      ]);
      for (const e of r.enfases)
        for (const d of e.disciplinas)
          if (d.grad) assert.ok(conhecidos.has(d.grad), `ênfase ${e.numero}: ${d.codigo} grad: ${d.grad} não está em ${c}`);
    }
  });
}

for (const item of lista) {
  teste(`${item.arquivo}: o editor de ênfases o reescreve igual (escrever(ler(x)) === x)`, () => {
    const t = fs.readFileSync(path.join(PASTA, item.arquivo), 'utf8');
    assert.strictEqual(Enfases.escrever(Enfases.ler(t)), t);
  });
}

teste('eca.txt: 5 ênfases, 3 obrigatórias cada (Portaria 01/2025/ECA)', () => {
  const r = Enfases.ler(fs.readFileSync(path.join(PASTA, 'eca.txt'), 'utf8'));
  assert.strictEqual(r.enfases.length, 5);
  for (const e of r.enfases) assert.strictEqual(e.disciplinas.filter(d => d.obrigatoria).length, 3, `ênfase ${e.numero}`);
});

console.log(falhas ? `${falhas} teste(s) falharam` : 'todos os testes passaram');
process.exit(falhas ? 1 : 0);
