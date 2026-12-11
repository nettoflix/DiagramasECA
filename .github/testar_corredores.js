#!/usr/bin/env node
// Testes do layout em grade uniforme com corredores (web/corredores.js), em
// todos os currículos de files/curriculos. Sem dependências: só o assert do Node.
// Uso: node .github/testar_corredores.js   (sai com 1 se algum teste falhar)
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Curriculo = require('../web/curriculo.js');
const Corredores = require('../web/corredores.js');

let falhas = 0;
function teste(nome, fn) {
  try { fn(); console.log(`ok  ${nome}`); }
  catch (e) { falhas++; console.log(`FALHOU  ${nome}\n  ${e.message.split('\n').join('\n  ')}`); }
}

// os mesmos dados que index.html recebe (sem rodar o roteador do Qt, que é lento)
function dadosDe(texto) {
  const lido = Curriculo.ler(texto);
  assert.deepStrictEqual(lido.erros, []);
  const grade = Curriculo.montarGrade(lido);
  return {
    disciplinas: lido.disciplinas.map(d => ({ id: d.id, fase: d.fase, x: grade.caixas[d.id].x, y: grade.caixas[d.id].y, pre: d.pre })),
  };
}

const EPS = 0.05;
function segmentos(l) {
  const s = [];
  for (let i = 1; i < l.pts.length; i++) s.push({ a: l.pts[i - 1], b: l.pts[i], de: l.de, para: l.para });
  return s;
}

const pasta = path.join(__dirname, '..', 'files', 'curriculos');
const arquivos = fs.readFileSync(path.join(pasta, 'lista.txt'), 'utf8').split(/\r?\n/)
  .map(l => l.trim()).filter(l => l && !l.startsWith('#')).map(l => l.split('|')[0].trim());

for (const arq of arquivos) {
  const dados = dadosDe(fs.readFileSync(path.join(pasta, arq), 'utf8'));
  const L = Corredores.montar(dados);
  const [BW, BH] = L.caixa;
  const caixas = dados.disciplinas.map(d => ({ id: d.id, x: L.posicoes[d.id].x, y: L.posicoes[d.id].y }));
  const arestas = [].concat(...dados.disciplinas.map(d => d.pre.map(p => [p, d.id])));

  teste(`${arq}: uma linha por pré-requisito, da direita da origem à esquerda do destino`, () => {
    assert.strictEqual(L.linhas.length, arestas.length);
    for (const l of L.linhas) {
      const o = L.posicoes[l.de], t = L.posicoes[l.para];
      const p0 = l.pts[0], p1 = l.pts[l.pts.length - 1];
      assert.ok(Math.abs(p0[0] - (o.x + BW)) < EPS && p0[1] > o.y && p0[1] < o.y + BH, `${l.de}→${l.para}: saída fora da lateral direita`);
      assert.ok(Math.abs(p1[0] - t.x) < EPS && p1[1] > t.y && p1[1] < t.y + BH, `${l.de}→${l.para}: entrada fora da lateral esquerda`);
    }
  });

  teste(`${arq}: só trechos retos (horizontais ou verticais)`, () => {
    for (const l of L.linhas) for (const s of segmentos(l))
      assert.ok(Math.abs(s.a[0] - s.b[0]) < EPS || Math.abs(s.a[1] - s.b[1]) < EPS, `${l.de}→${l.para} tem trecho diagonal`);
  });

  teste(`${arq}: nenhuma linha atravessa uma caixa`, () => {
    for (const l of L.linhas) for (const s of segmentos(l)) for (const c of caixas) {
      const x0 = Math.min(s.a[0], s.b[0]), x1 = Math.max(s.a[0], s.b[0]);
      const y0 = Math.min(s.a[1], s.b[1]), y1 = Math.max(s.a[1], s.b[1]);
      const dentro = x1 > c.x + EPS && x0 < c.x + BW - EPS && y1 > c.y + EPS && y0 < c.y + BH - EPS;
      assert.ok(!dentro, `${l.de}→${l.para} passa por dentro de ${c.id}`);
    }
  });

  teste(`${arq}: linhas de origens e destinos diferentes não se sobrepõem`, () => {
    const todos = [].concat(...L.linhas.map(segmentos));
    for (let i = 0; i < todos.length; i++) for (let j = i + 1; j < todos.length; j++) {
      const p = todos[i], q = todos[j];
      if (p.de === q.de || p.para === q.para) continue;   // tronco da mesma origem ou chegada no mesmo destino
      const vert = s => Math.abs(s.a[0] - s.b[0]) < EPS;
      if (vert(p) !== vert(q)) continue;
      const fixo = vert(p) ? 0 : 1, livre = 1 - fixo;
      if (Math.abs(p.a[fixo] - q.a[fixo]) > EPS) continue;
      const lo = Math.max(Math.min(p.a[livre], p.b[livre]), Math.min(q.a[livre], q.b[livre]));
      const hi = Math.min(Math.max(p.a[livre], p.b[livre]), Math.max(q.a[livre], q.b[livre]));
      assert.ok(hi - lo <= EPS, `${p.de}→${p.para} e ${q.de}→${q.para} correm juntas por ${(hi - lo).toFixed(1)} px`);
    }
  });

  teste(`${arq}: grade uniforme (vão ${L.vao} px, corredor ${L.corredor} px)`, () => {
    const xs = [...new Set(caixas.map(c => c.x))].sort((a, b) => a - b);
    const ys = [...new Set(caixas.map(c => c.y))].sort((a, b) => a - b);
    const passos = v => new Set(v.slice(1).map((x, i) => Math.round(x - v[i])));
    assert.ok(passos(xs).size <= 1, 'colunas com espaços diferentes');
    assert.ok(passos(ys).size <= 1, 'linhas com espaços diferentes');
  });
}

console.log(falhas ? `\n${falhas} teste(s) falharam` : '\ntodos os testes passaram');
process.exit(falhas ? 1 : 0);
