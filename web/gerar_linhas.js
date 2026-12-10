#!/usr/bin/env node
/*
 * Calcula as linhas do currículo padrão e grava ../files/linhas.json, que
 * gerar_dados.py embute em index.html.
 *
 *   node web/gerar_linhas.js            recalcula só se algo mudou
 *   node web/gerar_linhas.js --forcar   recalcula sempre
 *
 * Usa as mesmas peças da página: curriculo.js monta a grade (a geometria
 * do QGridLayout do app Qt original) e roteador.js calcula as linhas, com
 * as opções de Curriculo.OPCOES_ROTEADOR. O arquivo sai no mesmo formato que
 * o app Qt gravava (branch app-qt): JSON compacto com as chaves em ordem,
 * com a entrada que gerou as linhas e o SHA-1 de roteador.js, para saber
 * quando recalcular. Leva uns 10 s.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const Curriculo = require('./curriculo.js');
const Roteador = require('./roteador.js');

const PROJ = path.dirname(__dirname);
const ORIGEM = path.join(PROJ, 'files', 'disciplinas.txt');
const DESTINO = path.join(PROJ, 'files', 'linhas.json');

// JSON com as chaves dos objetos em ordem alfabética, como o QJsonDocument
function ordenado(v) {
  if (Array.isArray(v)) return v.map(ordenado);
  if (v && typeof v === 'object') {
    const o = {};
    for (const k of Object.keys(v).sort()) o[k] = ordenado(v[k]);
    return o;
  }
  return v;
}
const texto = v => JSON.stringify(ordenado(v));

const lido = Curriculo.ler(fs.readFileSync(ORIGEM, 'utf8'));
if (lido.erros.length) {
  console.error('files/disciplinas.txt tem erros:\n  ' + lido.erros.join('\n  '));
  process.exit(1);
}
const entrada = Curriculo.entradaRoteador(lido, Curriculo.montarGrade(lido));
const opcoes = Curriculo.OPCOES_ROTEADOR;
const versao = crypto.createHash('sha1').update(fs.readFileSync(path.join(__dirname, 'roteador.js'))).digest('hex');

let cache = null;
try { cache = JSON.parse(fs.readFileSync(DESTINO, 'utf8')); } catch (e) { /* sem cache */ }
if (!process.argv.includes('--forcar') && cache && cache.roteador === versao &&
    texto(cache.entrada) === texto(entrada) && texto(cache.opcoes) === texto(opcoes)) {
  console.log('files/linhas.json já está em dia.');
  process.exit(0);
}

console.log('Calculando as linhas (uns 10 s)…');
const inicio = Date.now();
const r = Roteador.rotear(entrada, opcoes);
fs.writeFileSync(DESTINO, texto({ roteador: versao, entrada, opcoes, relatorio: r.relatorio, linhas: r.linhas }));
console.log(`files/linhas.json gravado: ${r.linhas.length} linhas em ${((Date.now() - inicio) / 1000).toFixed(1)} s.`);
