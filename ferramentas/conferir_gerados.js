#!/usr/bin/env node
// Confere os currículos gerados por ferramentas/baixar_curriculos.py
// (files/ufsc/curriculos/) com o mesmo leitor da página (web/curriculo.js)
// e grava files/ufsc/relatorio.md: um curso por linha, com a nota.
//
//   node ferramentas/conferir_gerados.js
//
// Nota (de 0 a 100), para saber quais revisar primeiro:
//   - abre no site (sem erro do leitor): obrigatório; senão, nota 0;
//   - h/a obrigatórias da grade perto das do PDF: até -40;
//   - avisos do script (pré-requisito ilegível, fora da fase etc.): -5 cada, até -40;
//   - pré-requisitos com "ou": -1 cada, até -20 (o site ainda não entende "ou").
'use strict';
const fs = require('fs');
const path = require('path');
const Curriculo = require('../web/curriculo.js');

const RAIZ = path.join(__dirname, '..');
const PASTA = path.join(RAIZ, 'files', 'ufsc', 'curriculos');
const SAIDA = path.join(RAIZ, 'files', 'ufsc', 'relatorio.md');

const meta = (texto, chave) => {
  const m = texto.match(new RegExp('^# ' + chave + ': (.*)$', 'm'));
  return m ? m[1].trim() : '';
};

const linhas = [];
let comErro = 0;
for (const arq of fs.readdirSync(PASTA).filter(f => f.endsWith('.txt')).sort((a, b) => parseInt(a) - parseInt(b) || a.localeCompare(b))) {
  const texto = fs.readFileSync(path.join(PASTA, arq), 'utf8');
  const lido = Curriculo.ler(texto);
  const titulo = (texto.split('\n')[0] || '').replace(/^#\s*/, '');
  const avisos = (texto.match(/^#\s+- /gm) || []).length;
  const ous = (texto.match(/^# pre \(CAGR\): .*\bou\b/gm) || []).length;
  const pdf = parseInt(meta(texto, 'ch_obrigatoria_pdf'), 10);
  const grade = lido.disciplinas.filter(d => d.ob).reduce((t, d) => t + d.ha, 0);
  let nota = 100;
  const notas = [];
  if (lido.erros.length) {
    nota = 0;
    comErro++;
    notas.push('não abre: ' + lido.erros.slice(0, 3).join('; ') + (lido.erros.length > 3 ? ` (+${lido.erros.length - 3})` : ''));
  } else {
    if (pdf) {
      const dif = Math.abs(grade - pdf) / pdf;
      const menos = Math.min(40, Math.round(dif * 100));
      nota -= menos;
      if (menos >= 10) notas.push(`h/a da grade ${grade}, PDF ${pdf}`);
    }
    nota -= Math.min(40, avisos * 5);
    nota -= Math.min(20, ous);
    if (avisos) notas.push(`${avisos} aviso(s)`);
    if (ous) notas.push(`${ous} pré-requisito(s) com "ou"`);
  }
  linhas.push({ arq, titulo, nota: Math.max(0, nota), disc: lido.disciplinas.length, fases: lido.fases.length, notas });
}

const hoje = new Date().toLocaleDateString('pt-BR');
const md = [
  '# Currículos gerados do CAGR: conferência',
  '',
  `Gerado por \`ferramentas/conferir_gerados.js\` em ${hoje}. Nota de 0 a 100 (como é calculada:`,
  'cabeçalho do script). Os de nota baixa são os primeiros a revisar.',
  '',
  `${linhas.length} currículos, ${comErro} não abrem no site.`,
  '',
  '| Nota | Curso | Fases | Disciplinas | Observações | Arquivo |',
  '|---:|---|---:|---:|---|---|',
  ...linhas.sort((a, b) => a.nota - b.nota || parseInt(a.arq) - parseInt(b.arq))
    .map(l => `| ${l.nota} | ${l.titulo.replace(/\|/g, '/')} | ${l.fases} | ${l.disc} | ${l.notas.join('; ').replace(/\|/g, '/')} | \`${l.arq}\` |`),
  ''
].join('\n');
fs.writeFileSync(SAIDA, md);

// ---------- lista de revisão: o que arrumar em cada currículo ----------
// Um bloco por currículo, com caixas de marcar. Os de currículo recente
// (2015 em diante) vêm antes; dentro de cada grupo, os com mais problemas.
const REVISAO = path.join(RAIZ, 'files', 'ufsc', 'revisao.md');
const ESCOLHA = /\b(eleger|apenas uma|apenas 1|optar por|uma das disciplinas|uma dentre|uma entre|escolher obrigatoriamente|terminalidade)\b/i;
const blocos = [];
for (const arq of fs.readdirSync(PASTA).filter(f => f.endsWith('.txt'))) {
  const texto = fs.readFileSync(path.join(PASTA, arq), 'utf8');
  const lido = Curriculo.ler(texto);
  const titulo = (texto.split('\n')[0] || '').replace(/^#\s*/, '');
  if (meta(texto, 'situacao') === 'revisado') continue;
  const curriculo = meta(texto, 'curriculo');
  const fonte = (texto.match(/files\/ufsc\/fontes\/(\S+\.txt)/) || [])[1];
  const itens = [];
  lido.erros.forEach(e => itens.push(`Não abre no site: ${e}`));
  const pdf = parseInt(meta(texto, 'ch_obrigatoria_pdf'), 10);
  const grade = parseInt(meta(texto, 'ch_obrigatoria_grade'), 10);
  if (pdf && grade > pdf * 1.05)
    itens.push(`h/a obrigatórias da grade (${grade}) passam das do PDF (${pdf}): provável escolha entre disciplinas ou bloco de outra habilitação`);
  else if (pdf && grade < pdf * 0.8)
    itens.push(`h/a obrigatórias da grade (${grade}) bem abaixo das do PDF (${pdf}): faltam disciplinas, optativas ou extensão`);
  if (fonte && fs.existsSync(path.join(RAIZ, 'files', 'ufsc', 'fontes', fonte))) {
    const notas = new Set();
    for (const l of fs.readFileSync(path.join(RAIZ, 'files', 'ufsc', 'fontes', fonte), 'utf8').split(/\r?\n/)) {
      const t = l.trim().replace(/\s+/g, ' ');
      if (ESCOLHA.test(t) && t.length < 220) notas.add(t);
    }
    notas.forEach(n => itens.push(`Escolha no PDF: "${n}"`));
  }
  const conj = [];
  const linhasTxt = texto.split(/\r?\n/);
  linhasTxt.forEach((l, i) => {
    const m = l.match(/^# conjunto \(CAGR\): (.*)$/);
    if (m && /[A-Z]{3}\d{4}/.test(m[1])) conj.push(`${(linhasTxt[i + 1] || '').split('|')[0].trim()} com ${m[1]}`);
  });
  if (conj.length) itens.push(`Cursar em conjunto: ${conj.join('; ')}`);
  const ous = linhasTxt.filter(l => /^# pre \(CAGR\): .*\bou\b/.test(l)).length;
  if (ous) itens.push(`${ous} pré-requisito(s) com "ou": conferir o que ficou em pre:`);
  if (/ciclo b[áa]sico/i.test(titulo)) itens.push('Ciclo básico (ABI): conferir se puxou disciplinas do bacharelado ou da licenciatura');
  else if (meta(texto, 'blocos do PDF usados')) itens.push(`Várias habilitações: conferir os blocos usados (${meta(texto, 'blocos do PDF usados')})`);
  const fases = lido.disciplinas.length ? Math.max(...lido.disciplinas.map(d => d.fase)) : 0;
  if (lido.fases.length <= 2 && lido.disciplinas.length) itens.push(`Só ${lido.fases.length} fase(s): conferir os títulos das fases no PDF`);
  const avisosScript = linhasTxt.filter(l => /^#\s+- /.test(l)).map(l => l.replace(/^#\s+- /, ''));
  const juntadas = avisosScript.filter(a => /equivalentes na mesma fase/.test(a)).map(a => a.match(/ficou (\S+) \((\S+)/)).filter(Boolean);
  if (juntadas.length) itens.push(`${juntadas.length} par(es) equivalentes na mesma fase juntados (conferir): ${juntadas.map(m => m[2] + '→' + m[1]).join(', ')}`);
  avisosScript.filter(a => !/equivalentes na mesma fase/.test(a)).forEach(a => itens.push('Aviso do script: ' + a));
  if (!itens.length) itens.push('Nada apontado: conferir por amostragem e marcar como revisado');
  const PESO = [[/^Não abre/, 100], [/^h\/a obrigatórias da grade .* passam/, 10], [/^Escolha no PDF/, 10],
                [/^Só \d+ fase/, 8], [/^Ciclo básico|^Várias habilitações/, 5], [/^Cursar em conjunto/, 5],
                [/^h\/a obrigatórias da grade .* abaixo/, 4], [/pré-requisito\(s\) com "ou"/, 2]];
  const peso = itens.reduce((t, i) => t + ((PESO.find(([re]) => re.test(i)) || [0, 1])[1]), 0);
  blocos.push({ arq, titulo, recente: parseInt(curriculo, 10) >= 20151, itens, fases, peso });
}
blocos.sort((a, b) => (b.recente - a.recente) || (b.peso - a.peso) || parseInt(a.arq) - parseInt(b.arq));
const totalItens = blocos.reduce((t, b) => t + b.itens.length, 0);
const rev = [
  '# Revisão dos currículos gerados do CAGR',
  '',
  `Gerado por \`ferramentas/conferir_gerados.js\` em ${hoje}: ${blocos.length} currículos, ${totalItens} itens.`,
  'Currículos recentes (2015 em diante) primeiro; dentro de cada grupo, os problemas mais graves primeiro',
  '(não abre, escolha entre disciplinas, fases, habilitações, disciplinas em conjunto).',
  'Revisou um currículo? Ponha `# situacao: revisado` no cabeçalho dele: ele sai desta lista.',
  '',
];
let grupo = null;
for (const b of blocos) {
  if (grupo !== b.recente) {
    grupo = b.recente;
    rev.push(`## ${b.recente ? 'Currículos de 2015 em diante' : 'Currículos antigos'}`, '');
  }
  rev.push(`### ${b.titulo}`, '', `Arquivo: \`files/ufsc/curriculos/${b.arq}\``, '');
  b.itens.forEach(i => rev.push(`- [ ] ${i.replace(/\|/g, '/')}`));
  rev.push('');
}
fs.writeFileSync(REVISAO, rev.join('\n'));
console.log(`revisão: ${path.relative(RAIZ, REVISAO)} (${totalItens} itens)`);

const media = linhas.reduce((t, l) => t + l.nota, 0) / (linhas.length || 1);
console.log(`${linhas.length} currículos; ${comErro} não abrem no site; nota média ${media.toFixed(0)}`);
console.log(`relatório: ${path.relative(RAIZ, SAIDA)}`);
