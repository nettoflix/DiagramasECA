/*
 * Leitor do texto de dois documentos da UFSC (Parte C do plano,
 * docs/plano_importacao.md):
 *
 *   - o "Histórico Síntese de Graduação" do CAGR (PDF do JasperReports);
 *   - a "Declaração" de disciplinas isoladas da pós-graduação (CAPG).
 *
 * Recebe o TEXTO do PDF, não o PDF: quem abre o arquivo (pdf.js no
 * navegador, Parte E) passa as linhas por linhasDoPdfJs() e o resultado
 * para ler(). O PDF não sai do navegador.
 *
 * Só lê o que interessa ao fluxograma: códigos, nomes de disciplinas,
 * notas, frequência, horas, créditos e semestres, mais o currículo e o
 * curso do cabeçalho. NÃO lê nome, CPF, RG, matrícula nem data de
 * nascimento: esses campos são ignorados e não aparecem no resultado.
 *
 * Ordem do texto: a ordem de leitura do PDF, que é a do pdf.js e a do
 * "pdftotext -raw". Nela, cada disciplina do histórico vem em pedaços,
 * nesta ordem: "Física I 72" / "6.5 FS Ob" / "FSC5101 Rv" (o código fecha
 * a disciplina). A ordem de layout ("pdftotext -layout") NÃO serve: o
 * histórico tem duas colunas de semestres, e as linhas misturam as duas.
 * O leitor avisa quando o texto parece estar nessa ordem.
 *
 * Resultado de ler(texto):
 *   {
 *     documento: 'historico' | 'capg' | null,
 *     curriculo: '19911' | null,     // só no histórico ("Currículo: 1991/1")
 *     curso: '220' | null,
 *     registros: [{
 *       codigo: 'FSC5101', nome: 'Física I', semestre: '2022/2',
 *       nota: 6.5 | null, ha: 72 | null, creditos: 2 | null,
 *       frequencia: 'FS' | 'FI' | null, tipo: 'Ob' | 'Op' | 'Ex' | null,
 *       revalidada: true | false,
 *       semNota: 'V' | 'R' | null,  // aprovada sem nota (só no histórico)
 *       situacao: 'aprovada' | 'reprovada' | 'em curso' | 'ignorada',
 *       origem: 'grad' | 'pos'
 *     }],
 *     avisos: ['...']                 // o que não deu para entender
 *   }
 *
 * Regras de aprovação (impressas nos próprios documentos):
 *   graduação: FS e nota >= 6.0;  pós: FS e nota >= 7.
 *   "V" ou "R" no lugar da nota, com FS: aprovada sem nota (o histórico
 *   usa para proficiência, atividade complementar e dispensa EFC).
 * "ignorada": códigos ZZ (ENADE) e registros sem nota nem frequência
 * que não são de um semestre em curso.
 *
 * ES5, como curriculo.js, para rodar também no Node (testes em
 * .github/testar_historico.js).
 */
var Historico = (function () {
    'use strict';

    var NOTA_MIN_GRAD = 6.0;
    var NOTA_MIN_POS = 7.0;
    var COD_GRAD = /\b([A-Z]{3}\d{4})\b/;
    var COD_POS = /\b([A-Z]{3}\d{6})\b/;

    function limpar(s) { return s.replace(/\s+/g, ' ').trim(); }

    // Junta os itens de page.getTextContent() do pdf.js em linhas. Cada item
    // tem str, hasEOL e transform (a posição). Mantém a ordem dos itens, que é
    // a ordem de leitura do PDF.
    function linhasDoPdfJs(itens) {
        var linhas = [], atual = '', y = null;
        for (var i = 0; i < itens.length; i++) {
            var it = itens[i];
            if (typeof it.str !== 'string') continue;
            var yi = it.transform ? Math.round(it.transform[5]) : y;
            if (atual && y !== null && yi !== null && Math.abs(yi - y) > 2) {
                linhas.push(limpar(atual));
                atual = '';
            }
            if (it.str) atual += (atual && !/\s$/.test(atual) && !/^\s/.test(it.str) ? ' ' : '') + it.str;
            y = yi;
            if (it.hasEOL) { if (atual.trim()) linhas.push(limpar(atual)); atual = ''; }
        }
        if (atual.trim()) linhas.push(limpar(atual));
        return linhas.filter(Boolean).join('\n');
    }

    function tipoDocumento(texto) {
        if (/HIST[ÓO]RICO S[ÍI]NTESE DE GRADUA/i.test(texto)) return 'historico';
        if (/P[óo]s-Gradua[çc][ãa]o/i.test(texto) && /Per[íi]odo Letivo/i.test(texto)) return 'capg';
        return null;
    }

    function ler(texto) {
        texto = String(texto || '').replace(/\r/g, '');
        var doc = tipoDocumento(texto);
        if (doc === 'historico') return lerHistorico(texto);
        if (doc === 'capg') return lerCapg(texto);
        return {documento: null, curriculo: null, curso: null, registros: [],
                avisos: ['Não reconheci o documento: esperava o histórico do CAGR ou a declaração do CAPG.']};
    }

    // ------------------------------------------------------------ histórico

    // Partes de uma disciplina, em qualquer ordem, a partir das palavras.
    function montarGrad(codigo, palavras, semestre) {
        var r = {codigo: codigo, nome: '', semestre: semestre, nota: null, ha: null, creditos: null,
                 frequencia: null, tipo: null, revalidada: false, semNota: null, situacao: null, origem: 'grad'};
        var nome = [];
        for (var i = 0; i < palavras.length; i++) {
            var p = palavras[i];
            if (p === codigo) continue;
            if (p === 'Rv') r.revalidada = true;
            else if (p === 'FS' || p === 'FI') r.frequencia = p;
            else if (p === 'Ob' || p === 'Op' || p === 'Ex') r.tipo = p;
            else if (/^\d{1,2}\.\d$/.test(p) && r.nota === null) r.nota = +p;
            // "V" ou "R" no lugar da nota, logo antes da frequência: aprovada
            // sem nota (proficiência, atividade complementar, dispensa EFC).
            // Só antes de FS/FI, para não pegar um "V" do fim do nome.
            else if ((p === 'V' || p === 'R') && (palavras[i + 1] === 'FS' || palavras[i + 1] === 'FI')
                     && r.nota === null && !r.semNota) r.semNota = p;
            else if (/^\d{2,3}$/.test(p) && r.ha === null) r.ha = +p;
            else if (/^\([IRVS]\)$/.test(p)) { /* marcas da legenda: só informativas */ }
            else nome.push(p);
        }
        r.nome = nome.join(' ');
        return r;
    }

    function situacaoGrad(r, ultimoSemestre) {
        if (/^ZZ/.test(r.codigo)) return 'ignorada';
        if (r.nota === null && r.semNota) return r.frequencia === 'FS' ? 'aprovada' : 'reprovada';
        if (r.nota === null) return r.semestre === ultimoSemestre ? 'em curso' : 'ignorada';
        return r.frequencia === 'FS' && r.nota >= NOTA_MIN_GRAD ? 'aprovada' : 'reprovada';
    }

    function lerHistorico(texto) {
        var avisos = [], registros = [];
        var res = {documento: 'historico', curriculo: null, curso: null, registros: registros, avisos: avisos};
        var inicio = texto.search(/Semestre \d{4}\/[12]/);
        var cab = inicio >= 0 ? texto.slice(0, inicio) : texto;
        // "Currículo: 1991/1" (layout) ou o valor solto antes do rótulo
        // (ordem de leitura); datas como 01/01/2000 não casam com AAAA/S
        var m = /Curr[íi]culo:\s*(\d{4})\/([12])\b/.exec(cab) || /(?:^|\s)(\d{4})\/([12])(?=\s|$)/.exec(cab);
        if (m) res.curriculo = m[1] + m[2];
        else avisos.push('Não achei o currículo no cabeçalho.');
        m = /Curso:\s*(\d{2,4})\b/.exec(cab) || /(?:^|\s)(\d{3})(?=\s|$)/.exec(cab);
        if (m) res.curso = m[1];
        if (inicio < 0) { avisos.push('Não achei nenhum semestre no histórico.'); return res; }

        // o fim das disciplinas: o rodapé ("Prazo máximo ...")
        var corpo = texto.slice(inicio);
        var fim = corpo.search(/Prazo m[áa]ximo para integraliza/);
        if (fim >= 0) corpo = corpo.slice(0, fim);

        // separa por semestre. No layout de duas colunas, um "Semestre" pode
        // aparecer no meio da linha: cada coluna é tratada como um texto.
        var blocos = [], re = /Semestre (\d{4}\/[12])/g, achados = [], a;
        while ((a = re.exec(corpo))) achados.push({sem: a[1], pos: a.index, fim: re.lastIndex});
        for (var i = 0; i < achados.length; i++)
            blocos.push({sem: achados[i].sem, texto: corpo.slice(achados[i].fim, i + 1 < achados.length ? achados[i + 1].pos : corpo.length)});

        var ultimo = achados.length ? achados.map(function (x) { return x.sem; }).sort().pop() : null;
        blocos.forEach(function (b) {
            // palavra por palavra: as quebras de linha mudam de um leitor de
            // PDF para outro (o pdf.js junta o que está na mesma altura), a
            // ordem das palavras não. O resumo do semestre ("IA - ...") fecha
            // o bloco; o cabeçalho da tabela abre.
            var t = b.texto, ia = t.search(/(?:^|\s)IA\s*-/);
            if (ia >= 0) t = t.slice(0, ia);
            var palavras = limpar(t).split(' ').filter(Boolean);
            while (palavras.length && /^(H\/A|Disciplina|Nota|Fr|Tipo)$/.test(palavras[0])) palavras.shift();
            var pendentes = [];   // palavras desde a última disciplina
            for (var k = 0; k < palavras.length; k++) {
                var p = palavras[k];
                pendentes.push(p);
                if (!/^[A-Z]{3}\d{4}$/.test(p)) continue;
                // o código fecha a disciplina; "Rv" logo depois é dela
                if (palavras[k + 1] === 'Rv') pendentes.push(palavras[++k]);
                var r = montarGrad(p, pendentes, b.sem);
                if (!r.nome) avisos.push(b.sem + ': ' + p + ' sem nome; o texto parece estar na ordem de '
                                         + 'layout, e não na ordem de leitura do PDF');
                registros.push(r);
                pendentes = [];
            }
            var sobra = limpar(pendentes.join(' '));
            if (sobra) avisos.push(b.sem + ': texto que não virou disciplina: "' + sobra.slice(0, 80) + '"');
        });
        registros.forEach(function (r) { r.situacao = situacaoGrad(r, ultimo); });
        if (!registros.length) avisos.push('Nenhuma disciplina encontrada no histórico.');
        return res;
    }

    // ------------------------------------------------------------ CAPG

    var RUIDO_CAPG = /^(- Cr[ée]d\. -|Freq\.|Avalia[çc][ãa]o|Professor|T TP P)/;

    function lerCapg(texto) {
        var avisos = [], registros = [];
        var res = {documento: 'capg', curriculo: null, curso: null, registros: registros, avisos: avisos};
        var fim = texto.search(/Escala de Equival[êe]ncia|\nConc\. Conceito/);
        var corpo = fim >= 0 ? texto.slice(0, fim) : texto;
        var re = /Per[íi]odo Letivo:\s*(\d{4}\/[12])/g, achados = [], a;
        while ((a = re.exec(corpo))) achados.push({sem: a[1], pos: a.index, fim: re.lastIndex});
        if (!achados.length) { avisos.push('Não achei nenhum período letivo na declaração.'); return res; }
        for (var i = 0; i < achados.length; i++) {
            var bloco = corpo.slice(achados[i].fim, i + 1 < achados.length ? achados[i + 1].pos : corpo.length);
            // uma disciplina por trecho que começa em "Disciplina" (o cabeçalho
            // da tabela), sem contar "Disciplina do Programa ..."
            var partes = bloco.split(/\n(?=\s*Disciplina(?!\s+do\s+Programa))/);
            partes.forEach(function (p) {
                if (COD_POS.test(p)) registros.push(montarPos(p, achados[i].sem, avisos));
            });
        }
        if (!registros.length) avisos.push('Nenhuma disciplina encontrada na declaração.');
        return res;
    }

    function montarPos(trecho, semestre, avisos) {
        var codigo = COD_POS.exec(trecho)[1];
        var r = {codigo: codigo, nome: '', semestre: semestre, nota: null, ha: null, creditos: null,
                 frequencia: null, tipo: null, revalidada: false, semNota: null, situacao: null, origem: 'pos'};
        var linhas = trecho.split('\n');
        var nome = [], noNome = false;
        for (var i = 0; i < linhas.length; i++) {
            var l = linhas[i].replace(/^\s+/, ''), t = limpar(l);
            if (!t) continue;
            if (/^Disciplina do Programa/.test(t)) break;   // daqui para baixo, a ementa
            // frequência e créditos (T, TP, P) logo depois: "FS 2", "FS 2 1"
            var f = /\b(FS|FI)((?: \d{1,2}){1,3})\b/.exec(t);
            if (f && r.frequencia === null) {
                r.frequencia = f[1];
                r.creditos = f[2].trim().split(' ').reduce(function (s, n) { return s + (+n); }, 0);
            }
            var n = /(?:^|\s)(\d{1,2}\.\d)(?:\s|$)/.exec(t);
            if (n && r.nota === null) r.nota = +n[1];
            else if (r.nota === null && /(?:^|\s)I(?:\s|$)/.test(t) && t.indexOf(codigo) >= 0) r.nota = 0;  // "I" = incompleto
            var pos = l.indexOf(codigo);
            if (pos >= 0) {
                // nome na mesma linha do código (layout), até um vão de 3 espaços
                var depois = l.slice(pos + codigo.length).split(/\s{3,}/)[0];
                depois = limpar(depois.replace(/(?:^|\s)\d{1,2}\.\d(?=\s|$)/, ' '));
                if (depois) nome.push(depois);
                noNome = true;
                continue;
            }
            if (!noNome) continue;
            if (RUIDO_CAPG.test(t) || /^(FS|FI)\b/.test(t)) continue;
            // professor: tudo em maiúsculas; no layout ele vem depois do nome
            var letras = t.replace(/[^A-Za-zÀ-ÿ]/g, '');
            if (letras && letras === letras.toUpperCase()) continue;
            nome.push(t.split(/\s{3,}/)[0]);
        }
        // o professor (todo em maiúsculas, 2 palavras ou mais) pode vir
        // grudado no fim do nome. Vale do fim para trás até uma palavra com
        // minúscula ou um número romano ("II"): "... MIMO II ANA SOUZA"
        var ps = limpar(nome.join(' ')).split(' '), k = ps.length;
        while (k > 0 && /^[A-ZÀ-Ý][A-ZÀ-Ý'.-]*$/.test(ps[k - 1]) && !/^[IVX]+$/.test(ps[k - 1])) k--;
        if (ps.length - k >= 2 && k > 0) ps = ps.slice(0, k);
        r.nome = ps.join(' ');
        if (!r.nome) avisos.push(semestre + ': ' + codigo + ' sem nome');
        if (r.nota === null) r.situacao = 'em curso';
        else r.situacao = r.frequencia === 'FS' && r.nota >= NOTA_MIN_POS ? 'aprovada' : 'reprovada';
        return r;
    }

    return {ler: ler, linhasDoPdfJs: linhasDoPdfJs, tipoDocumento: tipoDocumento,
            NOTA_MIN_GRAD: NOTA_MIN_GRAD, NOTA_MIN_POS: NOTA_MIN_POS};
})();

if (typeof module !== 'undefined' && module.exports)
    module.exports = Historico;
