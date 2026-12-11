/*
 * Layout em grade uniforme com corredores para o fluxograma web.
 *
 * Recebe os DADOS do fluxograma (disciplinas com fase, x, y e pré-requisitos,
 * como gera curriculo.js) e devolve posições novas e linhas novas:
 *
 *   - todas as caixas do mesmo tamanho, alinhadas em colunas (fases) e em
 *     linhas (a mesma ordem vertical do layout original);
 *   - entre duas colunas há um "vão" e entre duas linhas um "corredor"; todos
 *     os vãos têm a mesma largura e todos os corredores a mesma altura;
 *   - cada ligação anda por pistas (trilhos paralelos, a PISTA px um do
 *     outro): as que saem da mesma disciplina formam um tronco só e se
 *     separam perto do destino; cada uma entra no destino por uma porta
 *     própria na lateral esquerda;
 *   - ligação entre fases vizinhas: sai pela direita, desce ou sobe no vão e
 *     entra pela esquerda. Ligação que pula fases: passa pelo corredor colado
 *     na linha do destino, sem atravessar nenhuma caixa.
 *
 * As pistas são distribuídas por coloração de intervalos (o menor número de
 * pistas que não deixa dois trechos se sobreporem), e o tamanho do vão e do
 * corredor sai do trecho mais cheio da grade inteira.
 *
 * Não substitui roteador.js (que continua sendo o do app Qt): só a página
 * web usa este arquivo. Testado por ../.github/testar_corredores.js.
 */
var Corredores = (function () {
    'use strict';

    var PADRAO = {
        caixa: [204, 80],   // largura, altura de cada disciplina
        pista: 6,           // distância entre pistas vizinhas
        folgaVao: 12,       // da caixa (ou do painel) até a primeira pista do vão
        folgaCorredor: 10,  // idem no corredor
        painel: 14,         // margem do painel da fase em volta das caixas
        cabecalho: 46,      // altura do título da fase, dentro do painel
        porta: 8,           // distância entre portas de entrada vizinhas
        saida: 10,          // a saída fica este tanto acima do meio da caixa
        entrada: 0,         // a primeira entrada fica este tanto abaixo do meio
        raio: 6,            // raio das curvas das linhas
        x0: 0, y0: 0        // canto superior esquerdo do primeiro painel
    };

    function montar(dados, opcoes) {
        var o = {}, k;
        for (k in PADRAO) o[k] = PADRAO[k];
        for (k in (opcoes || {})) o[k] = opcoes[k];
        var BW = o.caixa[0], BH = o.caixa[1];
        var discs = dados.disciplinas;
        var porId = {};
        discs.forEach(function (d) { porId[d.id] = d; });

        // colunas: as fases que existem, em ordem; dentro de cada fase as caixas
        // ficam em sequência, de cima para baixo na ordem do layout original
        // (sem linhas vazias entre elas)
        var fases = [], porFase = {};
        discs.forEach(function (d) {
            if (fases.indexOf(d.fase) < 0) fases.push(d.fase);
            (porFase[d.fase] = porFase[d.fase] || []).push(d);
        });
        fases.sort(function (a, b) { return a - b; });
        var col = {}, lin = {}, NR = 0;
        fases.forEach(function (f, i) {
            porFase[f].sort(function (a, b) { return a.y - b.y; });
            porFase[f].forEach(function (d, r) { col[d.id] = i; lin[d.id] = r; });
            NR = Math.max(NR, porFase[f].length);
        });
        var NC = fases.length;

        var arestas = [];
        discs.forEach(function (d) {
            d.pre.forEach(function (p) { if (porId[p]) arestas.push([p, d.id]); });
        });

        // portas de entrada: ordenadas pela altura de onde vem cada ligação
        var entradas = {};
        discs.forEach(function (d) { entradas[d.id] = []; });
        arestas.forEach(function (a) { entradas[a[1]].push(a[0]); });
        Object.keys(entradas).forEach(function (id) {
            entradas[id].sort(function (a, b) { return (lin[a] - lin[b]) || (col[b] - col[a]); });
        });
        // posição abstrata: linha r ocupa [10r-3, 10r+3]; corredor k (acima da linha k) fica em 10k-5.
        // A saída fica acima do meio da caixa e as entradas do meio para baixo: assim, numa
        // mesma linha da grade, a saída de uma caixa nunca corre junto com a entrada de outra.
        var paraAbs = function (px) { return px * 3 / (BH / 2); };
        var SAIDA = -o.saida;
        function portaEntrada(alvo, de) {
            var l = entradas[alvo], n = l.length, i = l.indexOf(de);
            var espaco = BH / 2 - 6 - o.entrada;           // da primeira entrada até perto da borda de baixo
            var passo = n > 1 ? Math.min(o.porta, espaco / (n - 1)) : 0;
            var px = n === 1 ? o.entrada + o.porta / 2 : o.entrada + i * passo;
            return { abs: lin[alvo] * 10 + paraAbs(px), px: px };
        }

        // trechos: vertical num vão g (à direita da coluna g; -1 = antes da primeira)
        // ou horizontal num corredor k; trechos com a mesma chave se juntam (tronco)
        var trechos = {}, rotas = [];
        function trecho(tipo, onde, chave, a, b) {
            var id = tipo + '|' + onde + '|' + chave;
            var lo = Math.min(a, b), hi = Math.max(a, b);
            if (trechos[id]) { trechos[id].lo = Math.min(trechos[id].lo, lo); trechos[id].hi = Math.max(trechos[id].hi, hi); }
            else trechos[id] = { tipo: tipo, onde: onde, lo: lo, hi: hi, pista: 0 };
            return id;
        }
        arestas.forEach(function (ar) {
            var s = ar[0], t = ar[1], a = col[s], b = col[t], rs = lin[s], rt = lin[t];
            var ys0 = rs * 10 + paraAbs(SAIDA), pe = portaEntrada(t, s);
            if (b === a + 1) {
                var v = trecho('v', a, 's' + s, ys0, pe.abs);
                rotas.push({ de: s, para: t, passos: [v], porta: pe.px });
            } else {
                // corredor colado no destino, do lado de onde vem a ligação
                var kc = rs <= rt ? rt : rt + 1;
                var yc = kc * 10 - 5;
                var gIni = a, gFim = b - 1;   // vão depois da origem, vão antes do destino
                var v1 = trecho('v', gIni, 's' + s, ys0, yc);
                var h = trecho('h', kc, 's' + s, gIni, gFim);
                var v2 = trecho('v', gFim, 't' + t + '|' + kc, yc, pe.abs);
                rotas.push({ de: s, para: t, passos: [v1, h, v2], porta: pe.px });
            }
        });

        // pistas: coloração de intervalos dentro de cada vão / corredor
        var maxV = 1, maxH = 1, porLugar = {};
        Object.keys(trechos).forEach(function (id) {
            var tr = trechos[id], lugar = tr.tipo + '|' + tr.onde;
            (porLugar[lugar] = porLugar[lugar] || []).push(tr);
        });
        Object.keys(porLugar).forEach(function (lugar) {
            var lista = porLugar[lugar], vertical = lugar.charAt(0) === 'v';
            var folga = vertical ? 1.5 : 0.4;
            lista.sort(function (p, q) { return (p.lo - q.lo) || (p.hi - q.hi); });
            var fins = [];
            lista.forEach(function (tr) {
                for (var i = 0; i < fins.length; i++)
                    if (fins[i] < tr.lo - folga) { fins[i] = tr.hi; tr.pista = i; return; }
                fins.push(tr.hi); tr.pista = fins.length - 1;
            });
            if (vertical) maxV = Math.max(maxV, fins.length); else maxH = Math.max(maxH, fins.length);
        });

        // geometria: vão e corredor do mesmo tamanho em toda a grade
        var vao = 2 * o.folgaVao + (maxV - 1) * o.pista;
        var corredor = 2 * o.folgaCorredor + (maxH - 1) * o.pista;
        var passoX = BW + 2 * o.painel + vao, passoY = BH + corredor;
        var colX = [], linY = [];
        for (var c = 0; c < NC; c++) colX.push(o.x0 + o.painel + c * passoX);
        var topoCaixas = o.y0 + o.cabecalho + corredor;
        for (var r = 0; r < NR; r++) linY.push(topoCaixas + r * passoY);
        var fundo = linY[NR - 1] + BH + corredor;   // fim do último corredor

        function xVao(g, pista) {
            var ini = g < 0 ? colX[0] - o.painel - vao : colX[g] + BW + o.painel;
            return ini + o.folgaVao + pista * o.pista;
        }
        function yCorredor(k, pista) {
            var ini = k < NR ? linY[k] - corredor : linY[NR - 1] + BH;
            return ini + o.folgaCorredor + pista * o.pista;
        }
        function yCaixa(id, desloc) { return linY[lin[id]] + BH / 2 + desloc; }

        var linhas = rotas.map(function (rt) {
            var s = rt.de, t = rt.para;
            var xs = colX[col[s]] + BW, xt = colX[col[t]];
            var ys = yCaixa(s, SAIDA), yt = yCaixa(t, rt.porta);
            var pts = [[xs, ys]];
            if (rt.passos.length === 1) {
                var x = xVao(trechos[rt.passos[0]].onde, trechos[rt.passos[0]].pista);
                pts.push([x, ys], [x, yt]);
            } else {
                var t1 = trechos[rt.passos[0]], th = trechos[rt.passos[1]], t2 = trechos[rt.passos[2]];
                var x1 = xVao(t1.onde, t1.pista), yh = yCorredor(th.onde, th.pista), x2 = xVao(t2.onde, t2.pista);
                pts.push([x1, ys], [x1, yh], [x2, yh], [x2, yt]);
            }
            pts.push([xt, yt]);
            return { de: s, para: t, pts: limpar(pts) };
        });

        var posicoes = {};
        discs.forEach(function (d) { posicoes[d.id] = { x: colX[col[d.id]], y: linY[lin[d.id]] }; });
        var paineis = fases.map(function (f, i) {
            return { fase: f, x: colX[i] - o.painel, y: o.y0, w: BW + 2 * o.painel, h: fundo - o.y0 + o.painel };
        });
        return {
            caixa: [BW, BH], posicoes: posicoes, linhas: linhas, paineis: paineis,
            vao: vao, corredor: corredor, pistasVao: maxV, pistasCorredor: maxH,
            largura: paineis[NC - 1].x + paineis[NC - 1].w - o.x0, altura: fundo + o.painel - o.y0
        };
    }

    // tira pontos repetidos e pontos no meio de um segmento reto
    function limpar(pts) {
        var r = [];
        pts.forEach(function (p) {
            var u = r[r.length - 1];
            if (u && Math.abs(u[0] - p[0]) < 0.01 && Math.abs(u[1] - p[1]) < 0.01) return;
            r.push([Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]);
        });
        for (var i = r.length - 2; i > 0; i--) {
            var a = r[i - 1], b = r[i], c = r[i + 1];
            if ((a[0] === b[0] && b[0] === c[0]) || (a[1] === b[1] && b[1] === c[1])) r.splice(i, 1);
        }
        return r;
    }

    // caminho SVG com cantos arredondados
    function caminho(pts, raio) {
        var d = 'M' + pts[0][0] + ' ' + pts[0][1];
        for (var i = 1; i < pts.length - 1; i++) {
            var a = pts[i - 1], b = pts[i], c = pts[i + 1];
            var l1 = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]), l2 = Math.abs(c[0] - b[0]) + Math.abs(c[1] - b[1]);
            var rr = Math.min(raio, l1 / 2, l2 / 2);
            var ax = b[0] - Math.sign(b[0] - a[0]) * rr, ay = b[1] - Math.sign(b[1] - a[1]) * rr;
            var cx = b[0] + Math.sign(c[0] - b[0]) * rr, cy = b[1] + Math.sign(c[1] - b[1]) * rr;
            d += ' L' + ax + ' ' + ay + ' Q' + b[0] + ' ' + b[1] + ' ' + cx + ' ' + cy;
        }
        var u = pts[pts.length - 1];
        return d + ' L' + u[0] + ' ' + u[1];
    }

    return { montar: montar, caminho: caminho, PADRAO: PADRAO };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Corredores;
