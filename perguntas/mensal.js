/* INEMA · Pergunte — séries mensais por município: chuva por satélite (CHIRPS e MERGE) e focos de calor
   As duas usam o mesmo motor; só mudam a unidade, a forma de juntar municípios (média pela área ou soma) e os textos. */
(function () {
  "use strict";
  function motor(K, E) {
    var P = K.P, nb = K.nb, esc = K.esc, MES = P.MES, MES3 = P.MES3, IX = null, DIAS = null, H = P.hojeBA(), SER = {};
    var ix = function (s) { return +s.slice(0, 4) * 12 + (+s.slice(5, 7)) - 1; }, ym = function (i) { return [Math.floor(i / 12), i % 12 + 1]; }, nomeM = function (i) { var a = ym(i); return P.mesNome(a[0], a[1]); };
    var fm = function (v, c) { return v == null ? "–" : E.fmt(v, c); }, md = function (a) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : null; }, ord = function (n) { return n + "º"; };
    function carrega() { return E.carrega(K).then(function (j) { if (IX) return; IX = j; IX.i0 = ix(j.ini); IX.i1 = ix(j.fim); IX.pos = {}; j.mun.forEach(function (n, k) { IX.pos[K.chave(n)] = k; }); }); }
    // série do lugar: média ponderada pela área (chuva) ou soma (focos)
    function serie(l) {
      var c = l.t + l.v; if (SER[c]) return SER[c]; var M = K.membros(l), n = IX.i1 - IX.i0 + 1, o = [], w = [], i;
      for (i = 0; i < n; i++) { o.push(0); w.push(0); }
      M.forEach(function (m) { var v = IX.v[IX.pos[m.k]], a = E.soma ? 1 : m.area; if (!v) return; for (i = 0; i < n; i++) if (v[i] != null) { o[i] += v[i] * a; w[i] += a; } });
      return SER[c] = o.map(function (x, k) { return w[k] ? (E.soma ? x : x / w[k]) : null; });
    }
    function val(l, i) { return i < IX.i0 || i > IX.i1 ? null : serie(l)[i - IX.i0]; }
    function soma(l, de, ate) { var t = 0, n = 0, i; for (i = de; i <= ate; i++) { var v = val(l, i); if (v != null) { t += v; n++; } } return n === ate - de + 1 ? t : n ? { parte: t, n: n } : null; }
    function media(l, m) { var v = [], a; for (a = E.ref[0]; a <= E.ref[1]; a++) { var x = val(l, a * 12 + m - 1); if (x != null) v.push(x); } return md(v); }
    function esper(l, de, ate) { var t = 0, i; for (i = de; i <= ate; i++) t += media(l, i % 12 + 1) || 0; return t; }
    function anual(l) { var o = {}, a, a0 = Math.ceil(IX.i0 / 12), a1 = Math.floor((IX.i1 + 1) / 12) - 1; for (a = a0; a <= a1; a++) { var s = soma(l, a * 12, a * 12 + 11); if (typeof s === "number") o[a] = s; } return o; }
    function R(Q, r) { r.Q = Q; r.fonte = r.fonte || { nome: K.A[E.id].nome, tipo: K.A[E.id].tipo, ate: "até " + E.ate(IX) }; r.notas = (r.notas || []).concat(E.notas).filter(Boolean); var l = Q.lug[0]; r.acoes = r.acoes || [{ t: "Abrir em " + K.A[E.id].nome, url: K.pag(E.id, l && l.t === "mun" ? K.q({ municipio: l.nome }) : l && l.t === "ter" ? K.q({ territorio: l.v }) : l && l.t === "reg" ? K.q({ regiao: l.v }) : "") }]; return r; }
    // período em meses inteiros: {de, ate, nome} em índices; dia a dia fica com E.recente
    function meses(t) {
      if (!t) return null; if (t.k === "anos") return { de: Math.max(IX.i0, t.a0 * 12), ate: Math.min(IX.i1, t.a1 * 12 + 11), nome: t.nome, anos: 1 };
      if (t.k === "cal") { var u = P.ultima(t.meses, IX.fimD || H, t.nome); return { de: ix(u.de), ate: Math.min(IX.i1, ix(u.ate)), nome: u.nome, parc: ix(u.ate) > IX.i1 }; }
      return { de: ix(t.de), ate: ix(t.ate), nome: t.nome + (ix(t.ate) > IX.i1 && ix(t.de) <= IX.i1 && t.u !== "mes" ? " (até " + MES[IX.i1 % 12] + ")" : "") };
    }
    function diario(t) { return t && t.k === "per" && (t.u === "dia" || (t.u === "int" && (t.de.slice(8) !== "01" || +t.ate.slice(8) !== P.dim(+t.ate.slice(0, 4), +t.ate.slice(5, 7)))) || ix(t.ate) > IX.i1) && P.dias(t.de, H) <= E.diasMax; }

    function valor(Q) {
      var l = Q.lug[0], t = Q.T[0]; if (!t) t = P.tMes(ym(IX.i1)[0], ym(IX.i1)[1]);
      if (diario(t) && E.recente) return E.recente(K, IX, l, t, Q).then(function (x) {
        if (!x) return R(Q, { titulo: K.Mai(l.nome) + " · " + t.nome, destaque: "Ainda sem dado", frase: "O último dado é de " + E.ate(IX) + "." });
        return R(Q, { titulo: K.Mai(E.nomeQ) + " " + K.em(l) + " · " + t.nome, destaque: fm(x.t, 1), frase: x.frase, graf: x.graf, tab: x.tab, notas: x.notas, fonte: x.fonte, seguir: E.seguir(K, l) }); });
      var p = meses(t); if (!p || p.de > IX.i1 || p.ate < IX.i0) return R(Q, { titulo: K.Mai(l.nome) + " · " + t.nome, destaque: "Fora do período", frase: "A série vai de " + nomeM(IX.i0) + " a " + nomeM(IX.i1) + "." }); if (p.anos && p.ate - p.de > 24) return anoaano(Q);
      p.de = Math.max(p.de, IX.i0); p.ate = Math.min(p.ate, IX.i1); var v = soma(l, p.de, p.ate), es = esper(l, p.de, p.ate), um = p.de === p.ate, x = typeof v === "number" ? v : v && v.parte; if (x == null) return R(Q, { titulo: K.Mai(l.nome), destaque: "Sem dado" });
      var aberto = E.soma && p.ate === IX.i1 && +IX.fimD.slice(8) < P.dim(+IX.fimD.slice(0, 4), +IX.fimD.slice(5, 7)), pc = es > E.minRef ? Math.round(100 * x / es) : null, L = [], i, j, mx = null; for (i = IX.i0 + (p.de - IX.i0) % 12; i <= IX.i1; i += 12) { j = soma(l, i, i + p.ate - p.de); if (typeof j === "number" && i + p.ate - p.de <= IX.i1) L.push([i, j]); }
      var men = L.filter(function (z) { return z[1] < x - .05; }).length + 1, mai = L.filter(function (z) { return z[1] > x + .05; }).length + 1, n = L.length, f = aberto ? "Contagem até " + P.dBR(IX.fimD) + ". A média de " + E.ref[0] + " a " + E.ref[1] + " para " + (um ? "o mês inteiro" : "os mesmos meses, inteiros,") + " é de " + fm(es) + "." : (pc != null ? "Corresponde a <b>" + pc + "%</b> da média de " + E.ref[0] + " a " + E.ref[1] + " (" + fm(es) + "). " : "Média de " + E.ref[0] + " a " + E.ref[1] + ": " + fm(es, 1) + ". ") + (n >= 8 ? "Em " + n + " anos, foi " + (men <= mai ? "o " + (men === 1 ? "" : ord(men) + " ") + E.baixo : "o " + (mai === 1 ? "" : ord(mai) + " ") + E.alto) + "." : "");
      var g = um ? { tipo: "barras", rot: L.map(function (z) { return String(ym(z[0])[0]); }), val: L.map(function (z) { return z[1]; }), marca: L.map(function (z) { return z[0]; }).indexOf(p.de), un: E.un, c: 0, titulo: K.Mai(E.nomeQ) + " em " + MES[p.de % 12] + ", ano a ano; em laranja, " + ym(p.de)[0] } : { tipo: "barras", rot: [], val: [], ref: [], refn: "média " + E.ref.join("–"), un: E.un, c: 0, titulo: K.Mai(E.nomeQ) + " por mês" };
      if (!um) for (i = p.de; i <= p.ate; i++) { g.rot.push(MES3[i % 12] + "/" + String(ym(i)[0]).slice(2)); g.val.push(val(l, i)); g.ref.push(media(l, i % 12 + 1)); }
      return R(Q, { titulo: K.Mai(E.nomeQ) + " " + K.em(l) + " · " + p.nome, destaque: fm(x), frase: f, graf: g, tab: um ? null : { cols: [{ t: "Mês" }, { t: E.col, n: 1 }, { t: "Média", n: 1 }], lin: g.rot.map(function (_, k) { return [nomeM(p.de + k), Math.round(g.val[k] || 0), Math.round(g.ref[k] || 0)]; }) }, notas: [ix(t.ate || "0000-01") > IX.i1 && t.k === "per" ? "O período ainda tem meses sem dado: somei até " + nomeM(IX.i1) + "." : ""], seguir: E.seguir(K, l) });
    }
    function extremo(Q, tipo, min) {   // mês ou ano com mais ou menos
      var l = Q.lug[0], t = Q.T[0], cal = t && t.k === "cal" ? t : null, an = t && t.k === "anos" ? t : null, L = [], i, S; if (t && t.k === "per") { if (t.u !== "ano") return valor(Q); tipo = "mes"; an = { a0: +t.nome, a1: +t.nome, nome: t.nome }; }
      if (tipo === "ano") { S = anual(l); Object.keys(S).forEach(function (a) { if (!an || (+a >= an.a0 && +a <= an.a1)) L.push([a, S[a], a]); }); } else for (i = IX.i0; i <= IX.i1; i++) { var y = ym(i); if ((!cal || cal.meses.indexOf(y[1]) >= 0) && (!an || (y[0] >= an.a0 && y[0] <= an.a1))) L.push([nomeM(i), val(l, i), i]); }
      L = L.filter(function (z) { return z[1] != null; }); if (!L.length) return valor(Q); var cr = L.slice(); L.sort(function (a, b) { return min ? a[1] - b[1] : b[1] - a[1]; }); var a = L[0], z = min ? L.filter(function (q) { return q[1] < .5; }).length : 0, ref = md(cr.map(function (q) { return q[1]; }));
      return R(Q, { titulo: (tipo === "ano" ? "Ano" : cal ? K.Mai(cal.nome.replace(/ .*/, "")) : "Mês") + " " + (min ? E.baixo : E.alto) + " " + K.em(l) + (an ? " · " + an.nome : ""), destaque: z > 1 ? z + (tipo === "ano" ? " anos" : " meses") + " sem " + E.semNada : K.Mai(a[0]) + ": " + fm(a[1]), frase: (z > 1 ? "O mais recente foi " + cr.filter(function (q) { return q[1] < .5; }).pop()[0] + "." : L[1] ? "Depois vêm " + L.slice(1, 4).map(function (q) { return q[0] + " (" + fm(q[1]) + ")"; }).join(", ") + "." : "") + (tipo === "ano" || cal ? " A média da série é " + fm(ref) + "." : ""),
        graf: cr.length <= 60 && cr.length > 2 ? { tipo: "barras", rot: cr.map(function (q) { return tipo === "ano" ? q[0] : cal ? String(ym(q[2])[0]) : MES3[q[2] % 12] + "/" + String(ym(q[2])[0]).slice(2); }), val: cr.map(function (q) { return q[1]; }), marca: cr.indexOf(a), un: E.un, c: 0, titulo: K.Mai(E.nomeQ) + "; em laranja, o da resposta" } : null, tab: { cols: [{ t: "" }, { t: tipo === "ano" ? "Ano" : "Mês" }, { t: E.col, n: 1 }], lin: L.slice(0, 60).map(function (q, k) { return { d: !k, c: [ord(k + 1), K.Mai(q[0]), Math.round(q[1])] }; }) }, seguir: E.seguir(K, l) });
    }
    function anoaano(Q) {
      var l = Q.lug[0], t = Q.T[0], S, L, cal = t && t.k === "cal" ? t.meses : null; if (cal && cal.length === 1) { S = {}; for (var i = IX.i0; i <= IX.i1; i++) if (i % 12 + 1 === cal[0] && val(l, i) != null) S[ym(i)[0]] = val(l, i); } else S = anual(l);
      L = Object.keys(S).map(Number).filter(function (a) { return !t || t.k !== "anos" || (a >= t.a0 && a <= t.a1); }); if (!L.length) return R(Q, { titulo: K.Mai(l.nome), destaque: "Sem ano completo nesse período" }); var v = L.map(function (a) { return S[a]; }), me = md(v), mx = L[v.indexOf(Math.max.apply(null, v))], mn = L[v.indexOf(Math.min.apply(null, v))];
      return R(Q, { titulo: K.Mai(E.nomeQ) + " ano a ano " + K.em(l) + (cal ? " em " + MES[cal[0] - 1] : ""), destaque: fm(me) + (cal ? "" : " por ano") + ", em média", frase: "São " + L.length + " anos, de " + L[0] + " a " + L[L.length - 1] + ". O ano " + E.alto + " foi <b>" + mx + "</b> (" + fm(S[mx]) + ") e o ano " + E.baixo + ", <b>" + mn + "</b> (" + fm(S[mn]) + ").", graf: { tipo: "barras", rot: L.map(String), val: v, un: E.un, c: 0, titulo: K.Mai(E.nomeQ) + " por ano" }, tab: { cols: [{ t: "Ano" }, { t: E.col, n: 1 }], lin: L.slice().reverse().map(function (a) { return [String(a), Math.round(S[a])]; }) }, seguir: E.seguir(K, l) });
    }
    function baixa(Q) { return /menos|menor|mais sec|minim/.test(Q.s) && !/mais chuv|maior/.test(Q.s); }
    function perfil(Q) {   // em que mês costuma ter mais
      var l = Q.lug[0], v = [], m; for (m = 1; m <= 12; m++) v.push(media(l, m)); var mx = v.indexOf(Math.max.apply(null, v)), mn = v.indexOf(Math.min.apply(null, v)), t = v.reduce(function (a, b) { return a + b; }, 0), cal = Q.T[0] && Q.T[0].k === "cal" ? Q.T[0].meses[0] - 1 : null;
      return R(Q, { titulo: "Média de " + E.nomeQ + " por mês " + K.em(l), destaque: cal != null ? K.Mai(MES[cal]) + ": " + fm(v[cal]) : /\bmes\b|epoca/.test(Q.s) ? (function (i) { return K.Mai(MES[i]) + ": " + fm(v[i]); })(baixa(Q) ? mn : mx) : fm(t) + " por ano", frase: "O mês com mais é <b>" + MES[mx] + "</b> (" + fm(v[mx]) + ") e o com menos, <b>" + MES[mn] + "</b> (" + fm(v[mn]) + "). Média de " + E.ref[0] + " a " + E.ref[1] + ".", graf: { tipo: "barras", rot: MES3, val: v, marca: cal != null ? cal : mx, un: E.un, c: 0, titulo: "Média de cada mês" }, tab: { cols: [{ t: "Mês" }, { t: E.col, n: 1 }], lin: MES.map(function (n, k) { return [n, Math.round(v[k])]; }) }, seguir: E.seguir(K, l) });
    }
    function ranking(Q) {
      var g = Q.gr || "mun", l = Q.lug[0], t = Q.T[0], p = meses(t && t.k !== "anos" ? t : t ? P.tAno(Math.min(t.a1, ym(IX.i1)[0])) : E.rankPadrao(P, IX)), min = baixa(Q), an = Q.media && !E.soma, UN = { mun: ["Município", "municípios"], ter: ["Território", "territórios"], reg: ["Região", "regiões"], rpga: ["RPGA", "RPGAs"] }[g];
      var pr = Promise.resolve(null); if (t && diario(t) && E.recenteTodos) pr = E.recenteTodos(K, IX, t); else { p.de = Math.max(p.de, IX.i0); p.ate = Math.min(p.ate, IX.i1); }
      return pr.then(function (D) {
        if (!D && t && diario(t) && E.recenteTodos) return R(Q, { titulo: K.Mai(E.nomeQ) + " · " + t.nome, destaque: "Ainda sem dado", frase: "O último dado é de " + E.ate(IX) + "." });
        var V = K.membros(l).map(function (m) { var L1 = { t: "mun", v: m.k }, v = D ? D.v[m.k] : (function () { var s = 0, i; var x = IX.v[IX.pos[m.k]]; for (i = p.de; i <= p.ate; i++) s += (x && x[i - IX.i0]) || 0; return s; })(); return { m: m, v: v, e: an && !D ? esper(L1, p.de, p.ate) : 0 }; }).filter(function (x) { return x.v != null; }), G = {};
        V.forEach(function (x) { var k = g === "mun" ? x.m.n : x.m[g], o = G[k] = G[k] || { k: k, v: 0, w: 0, e: 0 }, a = E.soma ? 1 : x.m.area; o.v += x.v * a; o.e += x.e * a; o.w += a; });
        var L = Object.keys(G).map(function (k) { var o = G[k]; return { k: k, v: E.soma ? o.v : o.v / o.w, e: E.soma ? o.e : o.e / o.w }; }); if (an && !D) { L = L.filter(function (o) { return o.e >= E.minRef; }); L.forEach(function (o) { o.p = 100 * o.v / o.e; }); }
        var lm = Q.lim && Q.lim.v != null && !an ? Q.lim : null, tot = L.length; if (lm) L = L.filter(function (o) { return lm.op === "<" ? o.v < lm.v : o.v >= lm.v; }); if (an && /abaixo|deficit|menos/.test(Q.s)) min = true;
        L.sort(function (a, b) { var x = an && !D ? a.p - b.p : a.v - b.v; return min ? x : -x; }); var per = D ? t.nome : p.nome, f1 = function (o) { return an && !D ? Math.round(o.p) + "% da média" : fm(o.v, D && !E.soma ? 1 : 0); }, zer = min ? L.filter(function (o) { return o.v < .5; }).length : 0;
        if (!L.length) return R(Q, { titulo: UN[1].replace(/^./, function (c) { return c.toUpperCase(); }) + (lm ? " com " + (lm.op === "<" ? "menos de " : "") + fm(lm.v) + (lm.op === "<" ? "" : " ou mais") : "") + " · " + per, destaque: "Nenhum caso", frase: "Nenhum lugar ficou nessa faixa." });
        return R(Q, { titulo: K.Mai(lm || zer > 1 ? UN[1] : UN[0]) + " com " + (lm ? (lm.op === "<" ? "menos de " : "") + fm(lm.v) + (lm.op === "<" ? "" : " ou mais") : (min ? "menos " : "mais ") + E.nomeQ + (an && !D ? ", comparado à média" : "")) + (l.t === "ba" ? "" : " " + K.em(l)) + " · " + per, destaque: lm ? L.length + " de " + tot + " " + UN[1] : zer > 1 ? zer + " " + UN[1] + " sem " + E.semNada : esc(L[0].k) + ": " + f1(L[0]), frase: (lm || zer > 1 ? "" : L.length > 1 ? "Em seguida: " + L.slice(1, 4).map(function (o) { return esc(o.k) + " (" + f1(o) + ")"; }).join(", ") + "." : ""), graf: !lm && zer < 2 && L.length > 2 ? { tipo: "barras", rot: L.slice(0, 10).map(function (o) { return o.k.slice(0, 13); }), val: L.slice(0, 10).map(function (o) { return an && !D ? o.p : o.v; }), un: an && !D ? "% da média" : E.un, c: 0, titulo: "Os 10 primeiros" } : null,
          tab: { cols: [{ t: "" }, { t: UN[0] }, { t: E.col, n: 1, c: D && !E.soma ? 1 : 0 }].concat(an && !D ? [{ t: "% da média", n: 1 }] : []), lin: L.map(function (o, k) { return { d: !k && !lm && zer < 2, c: [ord(k + 1), o.k, o.v].concat(an && !D ? [Math.round(o.p)] : []) }; }) }, fonte: D ? D.fonte : null, seguir: E.seguirRank });
      });
    }
    function comparar(Q) {
      var LS = Q.lug.slice(0, 5), TS = (Q.T.length ? Q.T : [P.tAno(ym(IX.i1)[0])]).slice(0, LS.length > 1 ? 1 : 5).map(meses), it = []; LS.forEach(function (l) { TS.forEach(function (p) { var de = Math.max(p.de, IX.i0), at = Math.min(p.ate, IX.i1), v = soma(l, de, at); it.push({ n: LS.length > 1 ? l.nome : p.nome, v: typeof v === "number" ? v : v ? v.parte : null, e: esper(l, de, at) }); }); });
      it = it.filter(function (x) { return x.v != null; }); if (it.length < 2) return valor(Q); var o = it.slice().sort(function (a, b) { return b.v - a.v; }), a = o[0], b = o[o.length - 1];
      return R(Q, { titulo: "Comparação de " + E.nomeQ + (LS.length > 1 ? " · " + TS[0].nome : " " + K.em(LS[0])), destaque: esc(a.n) + ": " + fm(a.v), frase: "São " + fm(a.v - b.v) + " a mais que " + esc(b.n) + " (" + fm(b.v) + ").", graf: { tipo: "barras", rot: it.map(function (x) { return x.n.slice(0, 20); }), val: it.map(function (x) { return x.v; }), ref: it.map(function (x) { return x.e; }), refn: "média " + E.ref.join("–"), un: E.un, c: 0, titulo: K.Mai(E.nomeQ) }, tab: { cols: [{ t: "" }, { t: E.col, n: 1 }, { t: "Média", n: 1 }], lin: o.map(function (x) { return [x.n, Math.round(x.v), Math.round(x.e)]; }) }, seguir: E.seguir(K, LS[0]) });
    }
    return function (Q) {
      return carrega().then(function () {
        if (!Q.lug.length) Q.lug = [K.BA]; if (E.soma && Q.T[0] && Q.T[0].k === "per" && Q.T[0].u === "dia" && Q.T[0].de > IX.fimD) Q.T = [P.per(IX.fimD, IX.fimD, P.dBR(IX.fimD) + ", último dia com dado", "dia")]; var s = Q.s, r = function (x) { return x.test(s); }, t = Q.T[0], ano = r(/\banos? (mais|menos|com|de)|(que|qual|quais) (foi |foram )?(o |os )?anos?\b|em um ano|recorde anual/), mes = r(/\bmes(es)? (mais|menos|com|de)|(que|qual|quais) (foi |foram |e )?(o |os )?mes(es)?\b|em um mes/);
        if ((Q.gr || Q.onde) && !(Q.lug[0].t === "mun")) return ranking(Q); if (r(/quem|qual (e )?(a |o )?(cidade|municipio)/) && Q.lug[0].t !== "mun") return ranking(Q);
        if ((Q.comp && (Q.lug.length > 1 || Q.T.length > 1)) || Q.T.length > 1) return comparar(Q); if (r(/ano a ano|por ano|cada ano|evoluc|todos os anos|ao longo|aumentando|diminuindo|historico/)) return anoaano(Q);
        if (r(/costuma|em media|media (de|por|mensal|historica)|normalmente|que epoca|geralmente|por mes\b|(que|qual) mes (tem|costuma|chove|queima)/) && !(t && t.k === "per")) return perfil(Q);
        if (t && t.k === "cal" && (Q.max || Q.min)) return extremo(Q, "mes", baixa(Q)); if (ano && (Q.max || Q.min || !t)) return extremo(Q, "ano", baixa(Q)); if ((mes || Q.max || Q.min) && (!t || t.k !== "per" || t.u === "ano")) return extremo(Q, mes ? "mes" : E.soma ? "ano" : "mes", baixa(Q)); if (t && t.k === "anos") return anoaano(Q);
        return valor(Q);
      });
    };
  }

  window.INEMA_CAMPO.registra("satelite", function (K) {
    var P = K.P, nb = K.nb;
    function merge() { return K.dados("dados-merge", "chuva/merge.json"); }
    function doPeriodo(j, k, t) { var i = P.dias(j.inicio, t.de), f = Math.min(P.dias(j.inicio, t.ate), P.dias(j.inicio, j.fim)), v = j.v[k], s = 0, n = 0; if (i < 0 || f < i) return null; for (var d = i; d <= f; d++) if (v[d] != null) { s += v[d]; n++; } return n ? { s: s, n: n } : null; }
    var FT = function (j) { return { nome: "Chuva por satélite", tipo: "satélite corrigido com pluviômetros (MERGE/INPE)", ate: "até " + P.dBR(j.fim) }; };
    return motor(K, { id: "satelite", nomeQ: "chuva", un: "mm", col: "Chuva (mm)", soma: false, ref: [1991, 2020], minRef: 10, alto: "mais chuvoso", baixo: "mais seco", semNada: "chuva (menos de 0,5 mm)", diasMax: 185, carrega: function () { return K.dados("dados-municipio", "perguntas/satelite.json").then(function (j) { var a = +j.fim.slice(0, 4), m = +j.fim.slice(5, 7); j.fimD = P.dt(a, m, P.dim(a, m)); return j; }); },
      fmt: function (v, c) { return nb(v, c && v < 100 ? 1 : 0) + " mm"; }, ate: function (x) { return P.mesNome(+x.fim.slice(0, 4), +x.fim.slice(5, 7)); }, notas: ["Média do município inteiro estimada por satélite, não de um pluviômetro. Pode diferir da estação."],
      recente: function (K, IX, l, t) { return merge().then(function (j) {
        var pos = {}, W = 0, S = 0, M = K.membros(l), n = 0; j.mun.forEach(function (x, k) { pos[K.chave(x)] = k; }); M.forEach(function (m) { var r = doPeriodo(j, pos[m.k], t); if (r) { S += r.s * m.area; W += m.area; n = Math.max(n, r.n); } }); if (!W) return null; var fr = "Soma de " + n + (n === 1 ? " dia" : " dias") + ", na média da área.", g = null;
        if (l.t === "mun") { var v = j.v[pos[l.v]], u = v.length, seco = 0; while (seco < u && v[u - 1 - seco] != null && v[u - 1 - seco] < 1) seco++; fr += seco ? " Já são <b>" + seco + (seco === 1 ? " dia" : " dias") + "</b> seguidos com menos de 1 mm até " + P.dBR(j.fim) + "." : " Choveu no último dia com dado."; if (n > 1 && n < 70) { var i0 = P.dias(j.inicio, t.de); g = { tipo: "barras", rot: [], val: [], un: "mm", titulo: "Chuva por dia (mm)" }; for (var d = 0; d < n; d++) { g.rot.push(P.dBR(P.soma(t.de, d)).slice(0, 5)); g.val.push(v[i0 + d]); } } }
        return { t: S / W, frase: fr, graf: g, fonte: FT(j) }; }); },
      recenteTodos: function (K, IX, t) { return merge().then(function (j) { var v = {}; j.mun.forEach(function (x, k) { var r = doPeriodo(j, k, t); v[K.chave(x)] = r ? r.s : null; }); return { v: v, fonte: FT(j) }; }); },
      rankPadrao: function (P, IX) { return P.tMes(+IX.fim.slice(0, 4), +IX.fim.slice(5, 7)); },
      seguir: function (K, l) { var e = K.em(l); return ["Ano mais seco por satélite " + e, "Chuva por satélite ano a ano " + e, "Chuva por satélite nos últimos 30 dias " + e]; }, seguirRank: ["Territórios mais abaixo da média de chuva este ano, por satélite", "Municípios com menos chuva por satélite nos últimos 30 dias"] });
  });
  window.INEMA_CAMPO.registra("focos", function (K) {
    var P = K.P, nb = K.nb;
    function rec(K, IX, t) { var a = P.dias(t.ate, IX.fimD), b = P.dias(t.de, IX.fimD), v = {}; IX.mun.forEach(function (n) { v[K.chave(n)] = 0; }); if (b < 0) return null; IX.dias.forEach(function (x) { if (x[0] >= a && x[0] <= b) v[K.chave(IX.mun[x[1]])] += x[2]; }); return v; }
    var FT = function (IX) { return { nome: "Focos de calor", tipo: "satélite de referência (INPE)", ate: "até " + P.dBR(IX.fimD) }; };
    return motor(K, { id: "focos", nomeQ: "focos de calor", un: "focos", col: "Focos", soma: true, ref: [2003, 2025], minRef: 3, alto: "com mais focos", baixo: "com menos focos", semNada: "focos", diasMax: 59, carrega: function () { return K.dados("dados-municipio", "perguntas/focos.json").then(function (j) { j.fimD = j.fimD || j.fim; return j; }); },
      fmt: function (v) { return nb(v, v > 0 && v < 10 && v % 1 ? 1 : 0) + (Math.round(v) === 1 ? " foco" : " focos"); }, ate: function (x) { return P.dBR(x.fimD); }, notas: ["Foco é um ponto quente visto pelo satélite, não o número de incêndios nem a área queimada. O satélite de referência passa uma vez por dia e só ele serve para comparar os anos.", "Em caso de fogo, ligue 193."],
      recente: function (K, IX, l, t) { var v = rec(K, IX, t); if (!v) return Promise.resolve(null); var M = K.membros(l), s = M.reduce(function (a, m) { return a + (v[m.k] || 0); }, 0), L = M.map(function (m) { return [m.n, v[m.k] || 0]; }).filter(function (x) { return x[1]; }).sort(function (a, b) { return b[1] - a[1]; });
        return Promise.resolve({ t: s, frase: (l.t === "mun" ? "Contagem do município" : (L.length ? L.length + (L.length === 1 ? " município teve" : " municípios tiveram") : "Nenhum município teve") + " focos" + (L[0] ? "; mais em <b>" + K.esc(L[0][0]) + "</b> (" + L[0][1] + ")" : "")) + ". " + (t.ate > IX.fimD ? "O último dia com dado é " + P.dBR(IX.fimD) + "." : ""), tab: l.t !== "mun" && L.length ? { cols: [{ t: "Município" }, { t: "Focos", n: 1 }], lin: L } : null, fonte: FT(IX) }); },
      recenteTodos: function (K, IX, t) { var v = rec(K, IX, t); return Promise.resolve(v ? { v: v, fonte: FT(IX) } : null); }, rankPadrao: function (P, IX) { return P.tAno(+IX.fimD.slice(0, 4)); },
      seguir: function (K, l) { var e = K.em(l); return ["Ano com mais focos " + e, "Focos ano a ano " + e, "Focos nos últimos 7 dias " + e, "Em que mês costuma ter mais focos " + e + "?"]; }, seguirRank: ["Municípios com mais focos nos últimos 7 dias", "Territórios com mais focos este ano", "Focos ano a ano na Bahia"] });
  });
})();
