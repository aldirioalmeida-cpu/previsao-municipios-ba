/* INEMA · Chuva nas estações — perguntas em linguagem comum (sem IA)
   Lê a pergunta com comum/perguntas.js e faz a conta com os dados do painel: mensal.json (total e dias com dado de cada mês), perguntas.json
   (maior chuva diária e dias de chuva de cada mês, dias com 40 mm ou mais, sequências secas) e, quando precisa do dia a dia, diario/<ano>.json.
   cx = {el, INFO, EST, POR, mens(), idx(), anosP([anos]), serie(c, de, ate), abre(c), aplica({...}), explora([c]), baixa(nome, linhas)} */
(function () {
  "use strict";
  window.INEMA_PERGUNTAS_CHUVA = function (cx) {
    var P = window.INEMA_PERG, esc = P.esc, nb = P.nb, dt = P.dt, dim = P.dim, soma = P.soma, dias = P.dias, dBR = P.dBR, MES = P.MES, MES3 = P.MES3;
    var EST = cx.EST, FIM = cx.INFO.fim, INI = cx.INFO.inicio, ME = null, IX = null, COB = .8;
    var BA = { t: "ba", v: "ba", nome: "Bahia" }, mm = function (v, c) { return nb(v, c == null ? (v != null && v < 100 && v % 1 ? 1 : 0) : c) + " mm"; };

    // ---------- lugares ----------
    var ent = [], tem = {}, porMun = {};
    EST.forEach(function (e) { var k = P.norm(e.mun); (porMun[k] = porMun[k] || []).push(e); });
    P.MUN.forEach(function (m) { ent.push({ k: P.norm(m.n), t: "mun", v: P.norm(m.n), nome: m.n, m: m }); });
    Object.keys(porMun).forEach(function (k) { if (!ent.some(function (x) { return x.k === k; })) ent.push({ k: k, t: "mun", v: k, nome: porMun[k][0].mun }); });
    [["conquista", "vitoria da conquista"], ["feira", "feira de santana"], ["lem", "luis eduardo magalhaes"], ["luis eduardo", "luis eduardo magalhaes"], ["ssa", "salvador"], ["lapa", "bom jesus da lapa"], ["livramento", "livramento de nossa senhora"], ["teixeira", "teixeira de freitas"], ["pau brasil", "pau brasil"], ["itaete", "itaete"], ["santa maria", "santa maria da vitoria"], ["euclides", "euclides da cunha"]].forEach(function (a) { var e = ent.filter(function (x) { return x.k === a[1]; })[0]; if (e) ent.push({ k: a[0], t: "mun", v: e.v, nome: e.nome, m: e.m }); });
    [["reg", "Região "], ["ter", "Território "], ["bac", "Bacia do "], ["rpga", ""], ["bio", ""]].forEach(function (g) {
      EST.forEach(function (e) {
        var v = e[g[0]]; if (!v || tem[g[0] + v] || v === "Sem Nome") return; tem[g[0] + v] = 1; var k = P.norm(v), nome = g[0] === "reg" ? "região " + v : g[0] === "ter" ? "território " + v : g[0] === "bac" ? "bacia do " + v : v;
        ent.push({ k: k, t: g[0], v: v, nome: nome });
        if (g[0] === "bac") ent.push({ k: k.replace(/^(rio|riacho) (d[aeo]s? )?/, ""), t: "bac", v: v, nome: nome, soQ: 1 }); if (g[0] === "rpga") ent.push({ k: k.replace(/^rpga d[aeo]s? (rios? )?(d[aeo]s? )?/, ""), t: "rpga", v: v, nome: nome, soQ: 1 }, { k: k.replace(/^rpga d[aeo]s? /, ""), t: "rpga", v: v, nome: nome, soQ: 1 });
      });
    });
    ent.push({ k: "semiarido", t: "semi", v: "semi", nome: "Semiárido" }, { k: "bahia", t: "ba", v: "ba", nome: "Bahia" }, { k: "estado", t: "ba", v: "ba", nome: "Bahia" }, { k: "todo o estado", t: "ba", v: "ba", nome: "Bahia" }, { k: "mata atlantica", t: "bio", v: "Mata Atlântica", nome: "Mata Atlântica" });
    EST.forEach(function (e) {
      var c = P.norm(e.c), n = P.norm(e.n), n0 = P.norm(e.n.replace(e.c, "").replace(/\s*-\s*$/, "")); if (c.length >= 4 && /\d/.test(c)) ent.push({ k: c, t: "est", v: e.c, nome: e.n }); ent.push({ k: n, t: "est", v: e.c, nome: e.n }); if (n0 !== n && n0.length > 4 && !porMun[n0]) ent.push({ k: n0, t: "est", v: e.c, nome: e.n });
      var b = e.n.match(/\(([^)]{5,})\)/); if (b && !porMun[P.norm(b[1])]) ent.push({ k: P.norm(b[1]), t: "est", v: e.c, nome: e.n });
    });
    // nomes curtos de bacia e RPGA ("paraguaçu") ficam por último, para não tomar o lugar de um município com o mesmo nome
    ent = ent.filter(function (e) { return !e.soQ; }).concat(ent.filter(function (e) { return e.soQ && e.k.length > 3; }));
    var VOC = /^(chuva|chuvas|choveu|chover|chove|chovendo|maior|maiores|menor|menores|media|medias|mediana|normal|normais|acumulado|acumulada|total|dias|dia|mes|meses|ano|anos|quanto|quantos|quantas|quando|qual|quais|onde|foram|foi|como|mais|menos|seco|seca|secos|chuvoso|chuvosa|chuvosos|municipio|municipios|cidade|cidades|estacao|estacoes|territorio|territorios|regiao|regioes|bacia|bacias|precipitacao|precipitacoes|volume|registrado|registrada|registrou|historico|historica|recorde|ranking|todos|todas|entre|desde|durante|ultimo|ultima|ultimos|ultimas|comparar|compare|comparado|acima|abaixo|numero|sequencia|periodo|evolucao|grafico|tabela|lista|mostre|mostrar|quero|saber|sobre|tempo|houve|teve|tiveram|estado|unico|mesmo|horas|costuma|geralmente|esta|estao|esteve|dados|serie|valor|valores|maxima|maximo|minima|minimo|intensa|forte|fortes|temporal|temporais|agora|atual|chuvarada|pior|melhor|epoca|verao|inverno|outono|primavera|primeiro|segundo|pela|pelo|deste|dessa|nesse|nesta|cada|algum|alguma|vezes|consecutivos|seguidos|sem|muito|pouco|percentual|relacao)$/;
    var LUG = P.Lugares(ent, { est: /estacao|posto/, mun: /municip|cidade/, ter: /territ/, reg: /regi/, bac: /bacia|rio/, rpga: /rpga/, bio: /bioma/ }, VOC);
    var MEMO = {};
    function estDe(l) {
      var k = l.t + "|" + l.v; if (MEMO[k]) return MEMO[k];
      return MEMO[k] = l.t === "ba" ? EST : l.t === "semi" ? EST.filter(function (e) { return e.semi; }) : l.t === "est" ? EST.filter(function (e) { return e.c === l.v; }) : l.t === "mun" ? (porMun[l.v] || []) : EST.filter(function (e) { return e[l.t] === l.v; });
    }
    var EM = { mun: "em ", est: "em ", semi: "no ", ba: "na ", reg: "na ", ter: "no ", bac: "na ", rpga: "na ", bio: "na " };
    function em(l) { return (l.v === "Cerrado" ? "no " : EM[l.t]) + l.nome; }
    function no(e) { return e.n; }

    // ---------- acesso aos dados ----------
    var ix = function (ym) { return +ym.slice(0, 4) * 12 + (+ym.slice(5, 7)) - 1; };
    var ymDe = function (i) { return [Math.floor(i / 12), i % 12 + 1]; };
    function carrega() { return Promise.all([cx.mens(), cx.idx()]).then(function (r) { ME = r[0]; IX = r[1]; }); }
    function mens(c, i) { var m = ME[c]; if (!m) return null; var k = i - ix(m[0]); return k < 0 || k >= m[1].length || m[1][k] == null || !m[2][k] ? null : [m[1][k], m[2][k]]; }
    function extra(c, i) { var m = IX.est[c]; if (!m) return null; var k = i - ix(m[0]); return k < 0 || k >= m[1].length || m[1][k] == null ? null : [m[1][k], m[2][k], m[3][k]]; }
    function clip(t) { return P.per(t.de < INI ? INI : t.de, t.ate > FIM ? FIM : t.ate, t.nome, t.u); }
    function mesInteiro(t) { return t.de.slice(8) === "01" && (t.ate === FIM || +t.ate.slice(8) === dim(+t.ate.slice(0, 4), +t.ate.slice(5, 7))); }
    function anosDe(t) { var l = []; for (var a = +t.de.slice(0, 4); a <= +t.ate.slice(0, 4); a++) if (cx.INFO.anos.indexOf(a) >= 0) l.push(a); return l; }
    // resumo de uma estação no período: total, dias com dado, dias de chuva, maior chuva em um dia e normal proporcional aos dias com dado
    function resumoEst(e, t, diario) {
      var N = dias(t.de, t.ate) + 1, r = { e: e, t: 0, n: 0, N: N, dc: 0, mx: null, dm: null, nm: 0 };
      if (!diario) {
        for (var i = ix(t.de); i <= ix(t.ate); i++) { var m = mens(e.c, i), x = extra(e.c, i), a = ymDe(i); if (!m) continue; r.t += m[0]; r.n += m[1]; if (x) { r.dc += x[2]; if (r.mx == null || x[0] > r.mx) { r.mx = x[0]; r.dm = dt(a[0], a[1], x[1]); } } if (e.nm && r.nm != null) r.nm = e.nm[a[1] - 1] == null ? null : r.nm + e.nm[a[1] - 1] * m[1] / dim(a[0], a[1]); else r.nm = null; }
      } else cx.serie(e.c, t.de, t.ate).forEach(function (v, k) { if (v == null) return; var d = soma(t.de, k); r.t += v; r.n++; if (v >= 1) r.dc++; if (r.mx == null || v > r.mx) { r.mx = v; r.dm = d; } if (e.nm && r.nm != null) { var q = e.nm[+d.slice(5, 7) - 1]; r.nm = q == null ? null : r.nm + q / dim(+d.slice(0, 4), +d.slice(5, 7)); } else r.nm = null; });
      r.cob = r.n / N; return r.n ? r : null;
    }
    function prepara(t) { return mesInteiro(t) ? Promise.resolve(false) : cx.anosP(anosDe(t)).then(function () { return true; }); }
    var md = function (l) { return l.length ? l.reduce(function (a, b) { return a + b; }, 0) / l.length : null; };
    function porEst(l, t, diario) { return estDe(l).filter(function (e) { return e.ini <= t.ate && e.fim >= t.de; }).map(function (e) { return resumoEst(e, t, diario); }).filter(Boolean); }
    // média das estações com pelo menos 80% dos dias; sem nenhuma, usa a mais completa e avisa
    function juntaEst(R) {
      var ok = R.filter(function (r) { return r.cob >= COB; }), fraca = !ok.length && R.length, u = ok.length ? ok : R.slice().sort(function (a, b) { return b.cob - a.cob; }).slice(0, 1); if (!u.length) return null;
      var nm = u.filter(function (r) { return r.nm != null; }).map(function (r) { return r.nm; }), M = R.slice().sort(function (a, b) { return b.mx - a.mx; })[0];
      return { t: md(u.map(function (r) { return r.t; })), nm: nm.length === u.length ? md(nm) : null, dc: md(u.map(function (r) { return r.dc; })), mx: M.mx, dm: M.dm, em: M.e, u: u, fraca: fraca, n: u.length };
    }
    var SER = {};   // série mensal do lugar: média das estações com 80% dos dias do mês
    function serieMes(l) {
      var k = l.t + "|" + l.v; if (SER[k]) return SER[k]; var o = {}, S = {};
      estDe(l).forEach(function (e) { var m = ME[e.c]; if (!m) return; var i0 = ix(m[0]); m[1].forEach(function (v, j) { var a = ymDe(i0 + j); if (v != null && m[2][j] >= COB * dim(a[0], a[1])) { var q = o[i0 + j] = o[i0 + j] || [0, 0]; q[0] += v; q[1]++; } }); });
      Object.keys(o).forEach(function (i) { S[i] = { m: o[i][0] / o[i][1], n: o[i][1] }; }); return SER[k] = S;
    }
    var SAN = {};
    function serieAno(l) {   // média das estações que mediram os 12 meses; se nenhuma mediu, soma das médias mensais (anos em .comp)
      var ch = l.t + "|" + l.v; if (SAN[ch]) return SAN[ch]; var E = {}; estDe(l).forEach(function (e) { var m = ME[e.c]; if (!m) return; var i0 = ix(m[0]), c = {}; m[1].forEach(function (v, j) { var a = ymDe(i0 + j); if (v != null && m[2][j] >= COB * dim(a[0], a[1])) { var q = c[a[0]] = c[a[0]] || [0, 0]; q[0] += v; q[1]++; } }); Object.keys(c).forEach(function (a) { if (c[a][1] === 12) (E[a] = E[a] || []).push(c[a][0]); }); });
      var S = serieMes(l), o = {}; Object.keys(S).forEach(function (i) { var a = Math.floor(i / 12); o[a] = o[a] || [0, 0]; o[a][0] += S[i].m; o[a][1]++; }); var r = {}, comp = []; Object.keys(o).forEach(function (a) { if (o[a][1] === 12) { r[a] = E[a] ? md(E[a]) : o[a][0]; if (!E[a]) comp.push(+a); } }); Object.defineProperty(r, "comp", { value: comp, enumerable: false }); return SAN[ch] = r;
    }
    var RANO = "Total do ano: média das estações que mediram os 12 meses. Por isso ele pode diferir da soma das médias mensais.";
    function normal(l, m) { var v = estDe(l).filter(function (e) { return e.nm && e.nm[m - 1] != null; }).map(function (e) { return e.nm[m - 1]; }); return md(v); }
    function acimaAbaixo(p) { return p == null ? "" : p < 40 ? "muito abaixo da média" : p < 80 ? "abaixo da média" : p <= 120 ? "perto da média" : p <= 200 ? "acima da média" : "muito acima da média"; }
    function posicao(l, i) {   // posição do mês entre os mesmos meses de todos os anos
      var S = serieMes(l), v = S[i]; if (!v) return null; var L = Object.keys(S).filter(function (k) { return k % 12 === i % 12; }); if (L.length < 8) return null;
      return { sec: L.filter(function (k) { return S[k].m < v.m - .05; }).length + 1, chu: L.filter(function (k) { return S[k].m > v.m + .05; }).length + 1, n: L.length, a0: Math.min.apply(null, L.map(function (k) { return Math.floor(k / 12); })) };
    }
    function ord(n) { return n + "º"; }

    // ---------- leitura da pergunta ----------
    function interpreta(txt, ant) {
      var s0 = P.norm(txt), L = P.limite(" " + s0, "mm|milimetros?"), T = P.tempos(L.s.trim(), FIM), top = P.quantos(T.s), G = LUG.acha(T.s), s = G.s, Q = { txt: txt, lug: G.L, T: T.T, lim: L.lim, top: top, notas: T.nota ? [T.nota] : [] };
      var re = function (r) { return r.test(s); }, re0 = function (r) { return r.test(s0); };
      var chuvaP = re0(/chuv|chov|precipit|acumul|temporal|mm\b|pluvio|seco|sec[ao]s?\b|estiag|veranic|pancada/), sozinho = /^(e |mas |agora |entao |tambem )/.test(s0 + " ");
      if (!Q.lug.length) {
        var p = LUG.parecido(s); if (p) { Q.lug = [p.e]; s = s.replace(p.p, "#"); Q.notas.push("Entendi “" + esc(p.p) + "” como <b>" + esc(p.e.nome) + "</b>."); }
        else { var nf = s.match(/(?:municipio|cidade) (?:de |do |da )?([a-z]{4,}(?: [a-z]+)?)/); if (nf && !VOC.test(nf[1].split(" ")[0]) && !/^(com|que|mais|menos|onde|tem)\b/.test(nf[1])) Q.nao = nf[1];
          var nl = (s + " ").match(/(?:^| )(?:em|no|na|nos|nas) ([a-z]{3,}(?: [a-z]{3,})*) /); if (!Q.nao && nl && !VOC.test(nl[1].split(" ")[0]) && !/^(uma?|geral|que|qual|quais|torno|relacao|aqui|toda|todo|cima|milimetros)\b/.test(nl[1])) Q.nao = nl[1]; }
      }
      var MAX = re(/mais dias|maior|maxim|record|pior|extrem|intens|temporal|fort|\btop\b|mais (chuv|chov|volum|alt|int|molhad|abundan)|chov\w* mais|mais\b.*\bchov|ganh/), RELM = re(/(mais|menos) (do )?que (a|o|n[ao]) (media|normal|esperado|comum)|mais ou menos que|(mais|menos) (do )?que o normal|mais (sec|chuvos|molhad)\w* (do )?que|(foi|esta|estao) (normal|acima|abaixo|dentro)|dentro d[ao] (normal|media)/) || (re(/(choveu|chovendo|chove) (mais|menos)\b/) && !re(/onde|qua(l|is)|municip|cidade|estac/) && Q.T.length === 1 && !re(/costum|geralmente/)), MIN = re(/nao (teve|tiveram|houve|chov\w+|registr\w+)|sem chuva|menos dias|menor|minim|menos (chuv|chov)|chov\w* menos|menos\b.*\bchov|mais sec|\bsec[ao]s?\b|pouca chuva/);
      var DIA1 = re(/(em|num|de|no) (um|1|so|unico|mesmo)( so| unico)? dia\b|24 ?h|diari[ao]s?\b|dia (com |de |em que )?(mais|maior|menos|choveu)|dias mais|maior dia|qual (foi )?o dia|que dia|quais (foram )?os dias|por dia/), MES1 = re(/(em|num|de) (um|1|so|unico)( so| unico)? mes\b|mensa(l|is)\b|mes(es)? (com |de |em que |que )?(mais|menos|maior|menor|choveu)|qual (foi |e )?o mes\b|(que|qual) mes\b|quais (foram |sao )?os meses/), ANO1 = re(/(em|num|de) (um|1|so|unico)( so| unico)? ano\b|anua(l|is)\b|anos? (com |de |em que |que )?(mais|menos|maior|menor|choveu)|qual (foi |e )?o ano\b|(que|qual) ano\b|quais (foram |sao )?os anos/);
      var MED = re(/\bmedia|normal|climatolog|historic|costum|geralmente|em geral|tipic|esperad|habitual/), CMP = re(/acima|abaixo|compar|relacao|desvio|anomal|percent|por cento|%|deficit|excedent/);
      var GR = re(/municip|cidade/) ? "mun" : re(/estac(ao|oes)\b|\bpostos?\b/) ? "est" : re(/territ/) ? "ter" : re(/regi(ao|oes)/) ? "reg" : re(/\brpga/) ? "rpga" : re(/bacia/) ? "bac" : null, ONDE = re(/\bonde\b|em que lugar|qual lugar|quais lugares|locais|ranking/);
      if (RELM) { MAX = MIN = MED = false; CMP = true; Q.T = Q.T.map(function (t) { return t.k === "cal" && t.a0 == null && t.meses.length === 1 ? concreto(t) : t; }); } Q.max = MAX; Q.min = MIN; Q.gr = GR; Q.med = MED;
      var SERIE = re(/\bseries?\b|matriz|historico completo|todos os (dados|meses|dias)|dados (completos|brutos)|completa\b/), PD = re(/diari|dia a dia|cada dia|todos os dias|por dia\b/), PM = re(/mensa(l|is)|mes a mes|por mes\b|cada mes|todos os meses|matriz/), t9 = Q.T[0], LONGO = !t9 || t9.k === "anos" || (t9.k === "per" && dias(t9.de, t9.ate) > 740);
      var i = null;
      if (re0(/o que (eu |voce )?(posso|da para|da pra|consigo|sabe|pode|responde)|^ajuda|como (usar|pergunt)|exemplos? de pergunt/)) i = "ajuda";
      else if (re0(/vai chover|chovera|previs|\bamanha|proxim[oa]s? (\d+ |\w+ )?(dia|semana|hora|mes)/)) i = "previsao";
      else if (re(/temperatur|\bcalor|\bfrio|\bventos?\b|umidade|\bnivel\b|\bcotas?\b|\bvazao|barrage|reservat|acude|queimad|\bfocos?\b|incendi/) && !chuvaP) i = "fora";
      else if (!GR && !MAX && !MIN && PD && (SERIE || re(/dia a dia|cada dia|todos os dias|diari/)) && !re(/media diari/)) i = "diaadia";
      else if (!GR && !MAX && !MIN && PM && LONGO && (SERIE || (t9 && t9.k === "anos"))) i = "matriz";
      else if (!GR && !MAX && !MIN && SERIE && !re(/estac/) && !re(/sem chuva|sem chover/)) i = t9 && t9.k === "per" && dias(t9.de, t9.ate) <= 62 ? "diaadia" : t9 && t9.k === "per" && dias(t9.de, t9.ate) <= 740 ? "mesames" : "anoaano";
      else if (re(/quant[ao]s? estac|quais (sao |as )*estac(oes)?( existe| tem| ha| fica| est|$| #| na| no| em| do| da| de)|lista\w* (de |as |das )*estac|(tem|existe|ha) (alguma )?estac|estac\w* (tem|existe|ha|mais (antig|proxim|complet))|desde quando|inicio d[ao]s? (serie|dado)|dados disponiv|\b(tem|ha|existe\w*) dados?\b|estac.*\b(dados?|medi\w+|funciona\w*|oper\w+|leitura|falha\w*|serie)\b/) && (!re(/chov|chuv|\bmm\b/) || re(/\bdados?\b|serie|falha/))) i = "estacoes";
      else if (re(/ha (quant[oa]s? )?(dias|tempo|semanas)?.*(nao chove|sem chov|sem chuva|nao cho)|(esta|estao|estamos).*sem (chuva|chov)|sem chuva (hoje|agora|atual)|nao chove (ha|desde|a)\b|quant[oa]s? (dias|tempo) (que )?nao chove|desde quando (que )?nao chove/) || (re(/quant[oa]s? (dias|tempo)\b.*sem (chuva|chover)/) && !re(/maior|maxim|record|mais longo/) && !Q.T.length)) i = "semchover";
      else if (re(/sem (chuva|chover|chove|precip)|sequencia sec|estiag|veranic|dias sec|periodo (mais )?sec|consecutiv|seguidos/)) i = "seca";
      else if (!MAX && re(/ultim\w+ (vez|chuva|precip|dia)|quando (foi que |que )?choveu|quando foi a ultim/)) i = "ultima";
      else if (re(/quantos dias|quantas vezes|(numero|quantidade) de (dias|vezes|eventos)|\bdias? (de|com|que)\b.*(chuva|chov|#)|dias chuvosos|frequencia|eventos|ocorrencias/) && !(MAX && DIA1 && !Q.lim && !re(/dias (de|com) chuva/))) i = (GR || ONDE) && (MAX || MIN) ? "ranking" : Q.lim ? "diaslim" : "diaschuva";
      else if ((GR || ONDE) && (MAX || MIN || ONDE || CMP || re(/chov|chuv/)) && !(G.L.length && !MAX && !MIN)) i = "ranking";
      else if (MED && !CMP && !Q.T.length && !MAX && !MIN && re(/por mes|cada mes|mensa/)) i = "media";
      else if (re(/mes a mes|por mes|cada mes|distribuicao|mensalmente|todos os meses/)) i = "mesames";
      else if (re(/ano a ano|por ano|cada ano|ao longo d|evoluc|tendenc|serie (historic|anual)|todos os anos|vem (diminu|aument)|esta (diminu|aument)/)) i = "anoaano";
      else if (re(/dia a dia|cada dia|diariamente|todos os dias/) || (re(/por dia/) && !MAX)) i = "diaadia";
      else if (Q.lug.length > 1 || Q.T.length > 1 || re(/compar(e|ar|acao)\b.*( com | e )|versus|\bvs\b|diferenca/)) i = Q.lug.length > 1 || Q.T.length > 1 ? "comparar" : null;
      if (!i && re(/(quando|que mes|qual mes|qual o mes|quais (os |sao os )*meses|que epoca|qual a epoca|em que).*(costuma|normalmente|geralmente|em media|chove mais|chove menos|chovem)|(periodo|estacao|epoca|meses|mes) (mais )?(chuvos|sec)\w*( em media)?|quando (e|comeca|ocorre|vai) .*(chuv)|(mes|meses) (sao |e )(os |o )?(mais|menos) (chuv|sec|chov)|trimestre/) && !Q.T.length && !re(/foi|registrad|record|ja (teve|houve)|maior/)) i = "regime";
      if (!i && (MAX || MIN)) {
        var t1 = Q.T[0], mesmo = t1 && t1.k === "per" && t1.u === "mes" && re(/mais (chuvos|sec|molhad)|record|foi [oa]/);
        i = mesmo ? "posicao" : t1 && t1.k === "cal" && t1.meses.length > 1 && !DIA1 && !MES1 ? "epoca" : DIA1 ? "maxdia" : MES1 ? (MED && !re(/histor/) ? "regime" : MIN && !MAX ? "minmes" : "maxmes") : ANO1 ? (MIN && !re(/maior/) ? "minano" : "maxano") : MIN && !MAX ? "minmes" : "maior";
      }
      if (!i && re(/posicao|colocacao|foi o (mais|menos)|desde quando nao/)) i = "posicao";
      if (!i && DIA1 && !Q.T.length) i = "maxdia";
      if (!i && MED && !CMP && !(Q.T[0] && Q.T[0].k === "per")) i = "media";
      if (!i && ANO1 && !Q.T.length) i = "anoaano";
      if (!i && MES1 && !Q.T.length && !MED) i = "mesames";
      if (!i && (Q.T.length || chuvaP || MED || CMP || re(/quanto|como|total|volume|resum|situac/)) && !(sozinho && ant)) i = "resumo";
      if (Q.lim && (GR || ONDE) && !re(/\bdias?\b|vezes/)) i = "ranking";
      else if (Q.lim && (Q.lim.op === ">" || Q.lim.op === "<>") && Q.lim.v <= 250 && (!i || i === "resumo" || i === "maior")) i = "diaslim";
      // continuação: "e em Irecê?", "e em 2024?"
      if (ant && (sozinho || !i) && (Q.lug.length || Q.T.length || Q.lim)) { i = i && i !== "resumo" ? i : ant.i; if (!Q.lug.length) Q.lug = ant.lug; if (!Q.T.length) Q.T = ant.T; if (!Q.lim) Q.lim = ant.lim; if (!Q.gr) Q.gr = ant.gr; if (!MAX && !MIN) { Q.max = ant.max; Q.min = ant.min; } if (i === "comparar" && Q.lug.length < 2 && Q.T.length < 2) i = "resumo"; Q.cont = true; }
      if (!i && Q.lug.length) i = "resumo"; if (Q.lug.length > 1 && (i === "resumo" || (i === "ranking" && !GR) || (/^(maior|maxmes|minmes)$/.test(i || "") && re0(/\bou\b|qual (cidade|municipio|lugar)/)))) i = "comparar";
      if ((!i || i === "resumo") && Q.T[0] && Q.T[0].k === "cal" && Q.T[0].a0 != null && Q.lug.length < 2) i = "anoaano";
      if (re0(/quant\w* dias (que )?(nao|sem) (chov\w+|chuva)/) && Q.T.length) i = "diaspouco"; if (re0(/(sequencia|seguidos|consecutivos|seguida)/) && re0(/(com|de) chuva|chovendo|chuvos/) && !re0(/sem (chuva|chover)/)) i = "molhado"; if (re0(/primeir[ao] (dia (de|com|que) )?(chuva|chov\w+|temporal)/)) i = "primeira"; if (i === "semchover" && Q.lim && Q.lim.v > 1) i = "ultima";
      if (re0(/(qual|quanto) (e |seria |foi )?(o |a )?(normal|media|esperad)/) && !CMP && Q.T[0] && Q.T[0].k === "per" && Q.T[0].u === "mes") { i = "media"; Q.T = [{ k: "cal", meses: [+Q.T[0].de.slice(5, 7)], nome: MES[+Q.T[0].de.slice(5, 7) - 1] }]; }
      Q.porLugar = re0(/(mes|meses|dezembro|janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro) (mais|menos) (chuvos|sec|molhad)/);
      Q.i = i; if (!Q.lug.length) { Q.lug = [BA]; Q.semLug = true; } return Q;
    }

    // ---------- montagem das respostas ----------
    var REG = "Total do lugar: média das estações com pelo menos 80% dos dias.", BRUTO = "Dados brutos das estações, sem consistência completa. Valor isolado muito alto pode ser leitura acumulada de vários dias.";
    function cel(e) { return { t: e.n, est: e.c }; }
    function filtroMapa(l) { return l.t === "ba" ? { t: "" } : l.t === "semi" ? { t: "semi" } : l.t === "est" ? { est: l.v } : { t: l.t, v: l.t === "mun" ? (estDe(l)[0] || {}).mun : l.v }; }
    function aMapa(l, t, vr, txt) { return { t: txt || "Ver no mapa", f: function () { cx.aplica({ t: t && clip(t), vr: vr || "total", f: filtroMapa(l) }); } }; }
    function aEst(e) { return { t: "Abrir a estação " + e.n, f: function () { cx.abre(e.c); } }; }
    function aExp(l) { var L = (Array.isArray(l) ? l : estDe(l)).slice(0, 30); return { t: L.length > 1 ? "Séries completas das estações" : "Série completa e planilha", f: function () { cx.explora(L.map(function (e) { return e.c; })); } }; }
    function aviso(Q, R) { var vd = dias(FIM, P.hojeBA()); if (vd > 2) R.notas = ["<b>Atenção:</b> o último dado é de " + dBR(FIM) + ", há " + vd + " dias. A atualização está atrasada."].concat(R.notas || []); R.notas = Q.notas.concat(R.notas || []); R.Q = Q; return R; }
    function vazio(l, t, Q) {
      if (l.t === "mun" && !estDe(l).length) return perto(l, Q);
      var E = estDe(l), a = E.length ? E.reduce(function (m, e) { return e.ini < m ? e.ini : m; }, "9") : null, b = E.length ? E.reduce(function (m, e) { return e.fim > m ? e.fim : m; }, "0") : null;
      return aviso(Q, { titulo: l.nome + (t ? " · " + t.nome : ""), destaque: "Sem dado nesse período", frase: a ? "As estações " + esc(em(l)).replace(/^em /, "de ") + " têm dado entre " + dBR(a) + " e " + dBR(b) + ", mas com falhas, e nenhuma mediu nesse período." : "Não há estação nesse lugar.", acoes: E.length ? [aExp(l)] : [], seguir: ["Quais estações existem " + em(l) + "?"] });
    }
    // município sem estação: mostra as mais próximas
    function perto(l, Q) {
      var m = l.m, L = EST.filter(function (e) { return e.fim >= soma(FIM, -30); }).map(function (e) { return { e: e, d: P.km(m.la, m.lo, e.la, e.lo) }; }).sort(function (a, b) { return a.d - b.d; }).slice(0, 5);
      return aviso(Q, { titulo: l.nome, destaque: esc(l.nome) + " não tem estação de chuva nesta rede", frase: "A mais próxima em funcionamento é <b>" + esc(L[0].e.n) + "</b>, em " + esc(L[0].e.mun) + ", a " + nb(L[0].d) + " km da sede.", tab: { cols: [{ t: "Estação" }, { t: "Município" }, { t: "Distância (km)", n: 1 }], lin: L.map(function (x) { return [cel(x.e), x.e.mun, Math.round(x.d)]; }) },
        notas: ["Para a chuva estimada por satélite em todos os municípios, veja <a href='/inema/tempo-e-clima/chuva-por-satelite?municipio=" + encodeURIComponent(l.nome) + "'>Chuva por satélite</a>."], acoes: [aEst(L[0].e)], seguir: [Q.txt.length < 80 ? "Quanto choveu em " + L[0].e.mun + " este mês?" : "", "Maior chuva em um dia em " + L[0].e.mun].filter(Boolean) });
    }
    function concreto(t) { return t.k === "cal" ? P.ultima(t.meses, FIM, t.nome) : t; }
    function parcial(t) { return t.ate > FIM && t.de <= FIM ? " (até " + dBR(FIM) + ")" : ""; }

    // quanto choveu / como foi
    function resumo(Q) {
      var l = Q.lug[0], t0 = Q.T[0]; if (t0 && t0.k === "anos") return anoaano(Q);
      if (!t0) { t0 = P.tMes(+FIM.slice(0, 4), +FIM.slice(5, 7)); Q.notas.push("Sem período na pergunta: mostro o mês atual."); }
      var veioCal = t0.k === "cal", tp = concreto(t0), par = parcial(tp), t = clip(tp); if (tp.de > FIM) return Promise.resolve(aviso(Q, { titulo: l.nome, destaque: "Ainda não há dado de " + esc(tp.nome), frase: "O último dia com chuva registrada é " + dBR(FIM) + "." }));
      if (l.t === "mun" && !estDe(l).length) return Promise.resolve(perto(l, Q));
      return prepara(t).then(function (diario) {
        var R = porEst(l, t, diario), j = juntaEst(R); if (!j) return vazio(l, t, Q);
        var p = j.nm > .5 && dias(t.de, t.ate) >= 9 ? Math.round(100 * j.t / j.nm) : null, umDia = t.de === t.ate, i = ix(t.de), pos = tp.u === "mes" && !par && !umDia ? posicao(l, i) : null;
        var f = umDia ? (j.n > 1 ? "É a média de " + j.n + " estações. " + (j.mx > 0 ? "O maior valor foi <b>" + mm(j.mx) + "</b>, em " + esc(no(j.em)) + "." : "Nenhuma registrou chuva.") : "Medido em " + esc(no(j.u[0].e)) + ".") :
          (j.n > 1 ? "Média de " + j.n + " estações. " : "Medido em " + esc(no(j.u[0].e)) + ". ") + (p != null ? "Corresponde a <b>" + p + "%</b> do esperado para o período (" + mm(j.nm, 0) + "): " + acimaAbaixo(p) + ". " : "") + "Choveu em " + nb(j.dc) + (Math.round(j.dc) === 1 ? " dia" : " dias") + (j.n > 1 ? ", em média" : "") + ". " + (j.mx > 0 ? "O maior volume em um dia foi <b>" + mm(j.mx) + "</b>, em " + dBR(j.dm) + (j.n > 1 || R.length > 1 ? ", em " + esc(no(j.em)) : "") + "." : "");
        if (pos) f += " Entre os " + pos.n + " meses de " + MES[i % 12] + " com dado desde " + pos.a0 + ", foi " + (pos.sec === 1 ? "o <b>mais seco</b>" : pos.chu === 1 ? "o <b>mais chuvoso</b>" : pos.sec <= pos.chu ? "o <b>" + ord(pos.sec) + " mais seco</b>" : "o <b>" + ord(pos.chu) + " mais chuvoso</b>") + ".";
        var ord1 = R.slice().sort(function (a, b) { return (b.cob >= COB) - (a.cob >= COB) || b.t - a.t; }), g = null, N = dias(t.de, t.ate) + 1, prox = Promise.resolve();
        if (!umDia && N <= 62) prox = cx.anosP(anosDe(t)).then(function () { var U = j.u.slice(0, 60), S = U.map(function (r) { return cx.serie(r.e.c, t.de, t.ate); }), v = [], rt = []; for (var k = 0; k < N; k++) { v.push(md(S.map(function (q) { return q[k]; }).filter(function (x) { return x != null; }))); rt.push(soma(t.de, k).slice(8, 10) + "/" + soma(t.de, k).slice(5, 7)); } g = { tipo: "barras", rot: rt, val: v, un: "mm", titulo: "Chuva por dia (mm)" + (U.length > 1 ? ", média das estações" : "") }; });
        else if (!umDia) { var rt = [], v = [], rf = [], S = serieMes(l); for (var q = ix(t.de); q <= ix(t.ate); q++) { var a = ymDe(q); rt.push(MES3[a[1] - 1] + "/" + String(a[0]).slice(2)); v.push(S[q] ? S[q].m : null); rf.push(normal(l, a[1])); } g = { tipo: "barras", rot: rt, val: v, ref: rf, refn: "média do mês (INMET 1991–2020)", un: "mm", titulo: "Chuva por mês (mm)" }; }
        return prox.then(function () {
          var lug = l.nome, mesN = tp.u === "mes" ? MES[i % 12] : null;
          return aviso(Q, { titulo: lug + " · " + tp.nome + par, destaque: mm(j.t), frase: f, graf: g,
            tab: R.length > 1 ? { cols: [{ t: "Estação" }, { t: "Município" }, { t: "Chuva (mm)", n: 1, c: 1 }, { t: "% do esperado", n: 1 }, { t: "Maior em um dia (mm)", n: 1, c: 1 }, { t: "Dias com dado", n: 1 }], lin: ord1.map(function (r) { return [cel(r.e), r.e.mun, r.t, p != null && r.nm > .5 ? Math.round(100 * r.t / r.nm) : null, r.mx, r.n + " de " + r.N]; }) } : null,
            notas: [j.fraca ? "<b>Atenção:</b> nenhuma estação tem 80% dos dias; usei a mais completa (" + Math.round(100 * j.u[0].cob) + "%)." : j.n > 1 ? REG : "", umDia && t.ate === FIM ? "É o último dia da série: algumas estações ainda podem enviar dado." : "", p != null ? "Esperado: normal do INMET 1991–2020, proporcional aos dias com dado." : "", BRUTO].filter(Boolean),
            acoes: [aMapa(l, t, "total"), p != null ? aMapa(l, t, "anom", "Ver a comparação com a média no mapa") : null, j.em && j.mx > 0 ? aEst(j.em) : null, aExp(l)].filter(Boolean),
            seguir: [mesN ? "Qual foi o " + mesN + " mais chuvoso " + em(l) + "?" : null, mesN ? "Quanto costuma chover " + em(l) + " em " + mesN + "?" : null, tp.u === "mes" ? "Compare " + mesN + " de " + ymDe(i)[0] + " com " + mesN + " de " + (ymDe(i)[0] - 1) + " " + em(l) : null, umDia ? null : "Chuva dia a dia " + em(l) + (tp.u === "mes" ? " em " + tp.nome : " neste mês"), "Maior chuva em um dia " + em(l)].filter(Boolean).slice(0, 4) });
        });
      });
    }

    function noRecorte(t) { return function (ym) { if (!t) return true; var a = ymDe(ym); if (t.k === "cal") return t.meses.indexOf(a[1]) >= 0 && (!t.a0 || a[0] >= t.a0) && (!t.a1 || a[0] <= t.a1); if (t.k === "anos") return a[0] >= t.a0 && a[0] <= t.a1; return ym >= ix(t.de) && ym <= ix(t.ate); }; }
    function nomeT(t) { return !t ? "toda a série" : t.k === "cal" ? "todos os meses de " + t.nome : t.nome; }
    // maior chuva em um dia
    function listaDias(l, t) {   // candidatos: dias com 40 mm ou mais e o maior dia de cada mês
      var ok = noRecorte(t), L = [], ds = IX.base;
      estDe(l).forEach(function (e) {
        var v = {}; (IX.fortes[e.c] || []).forEach(function (x) { var d = soma(ds, x[0]); if (ok(ix(d))) v[d] = x[1]; });
        var m = IX.est[e.c]; if (m) { var i0 = ix(m[0]); m[1].forEach(function (x, k) { if (x > 0 && ok(i0 + k)) { var a = ymDe(i0 + k); v[dt(a[0], a[1], m[2][k])] = x; } }); }
        Object.keys(v).forEach(function (d) { if (!t || t.k !== "per" || (d >= t.de && d <= t.ate)) L.push({ e: e, d: d, v: v[d] }); });
      });
      return L.sort(function (a, b) { return b.v - a.v || (a.d < b.d ? 1 : -1); });
    }
    function maxdia(Q) {
      var l = Q.lug[0], t = Q.T[0]; if (l.t === "mun" && !estDe(l).length) return perto(l, Q);
      var L = listaDias(l, t), n = Q.top || 5; if (!L.length) return vazio(l, t, Q); var a = L[0], sos = a.v >= 200;
      return aviso(Q, { titulo: "Maior chuva em um dia " + em(l) + " · " + nomeT(t), destaque: mm(a.v), frase: "Em <b>" + dBR(a.d) + "</b>, na estação " + esc(no(a.e)) + (l.t === "mun" || l.t === "est" ? "" : ", em " + esc(a.e.mun)) + "." + (L[1] ? " A segunda maior foi " + mm(L[1].v) + ", em " + dBR(L[1].d) + "." : ""),
        tab: { cols: [{ t: "" }, { t: "Data" }, { t: "Chuva (mm)", n: 1, c: 1 }, { t: "Estação" }, { t: "Município" }], lin: L.slice(0, Math.max(n, 30)).map(function (x, i) { return { d: i === 0, c: [ord(i + 1), dBR(x.d), x.v, cel(x.e), x.e.mun] }; }) },
        notas: [sos ? "Valor acima de 200 mm: confira a série da estação antes de usar. Pode ser chuva real ou leitura acumulada." : "", L.length > 1 && L[Math.min(L.length, n) - 1].v < 40 ? "Abaixo de 40 mm, a lista traz só o maior dia de cada mês de cada estação." : "", "O dia pluviométrico vai das 9h do dia anterior às 9h da data.", BRUTO].filter(Boolean),
        acoes: [aEst(a.e), aMapa(l, P.per(a.d, a.d, dBR(a.d)), "total", "Ver a chuva desse dia no mapa"), aExp([a.e])],
        seguir: ["Quanto choveu na Bahia em " + dBR(a.d) + "?", "Maior chuva em um mês " + em(l), "Quantos dias com mais de 50 mm " + em(l) + "?", "Maiores chuvas em um dia " + em(l) + " nos últimos 10 anos"] });
    }
    // maior e menor chuva em um mês
    function meses(Q, min) {
      var l = Q.lug[0], t = Q.T[0], ok = noRecorte(t); if (l.t === "mun" && !estDe(l).length) return perto(l, Q);
      var L = []; estDe(l).forEach(function (e) { var m = ME[e.c]; if (!m) return; var i0 = ix(m[0]); m[1].forEach(function (v, k) { if (v == null || !ok(i0 + k)) return; var a = ymDe(i0 + k), D = dim(a[0], a[1]), c = m[2][k] / D; if (min ? c < .95 : m[2][k] < 5) return; L.push({ e: e, i: i0 + k, v: v, c: c, n: m[2][k], D: D }); }); });
      if (!L.length) return vazio(l, t, Q); L.sort(function (a, b) { return min ? a.v - b.v || b.i - a.i : b.v - a.v; });
      var a = L[0], n = Math.max(Q.top || 5, 30), nm = function (x) { var y = ymDe(x.i); return P.mesNome(y[0], y[1]); }, ym = ymDe(a.i), nor = a.e.nm && a.e.nm[ym[1] - 1], zero = min ? L.filter(function (x) { return x.v < .05; }) : [];
      var S = serieMes(l), Lm = Object.keys(S).map(Number).filter(ok).sort(function (x, y) { return min ? S[x].m - S[y].m : S[y].m - S[x].m; }), jm = Lm[0];
      if (Q.porLugar && Lm.length > 1) { var nl = function (k) { return P.mesNome(ymDe(k)[0], ymDe(k)[1]); }, z0 = min ? Lm.filter(function (k) { return S[k].m < .05; }) : [], Lz = Lm.slice(0, Math.max(n, 40)); return aviso(Q, { titulo: "Mês mais " + (min ? "seco " : "chuvoso ") + em(l) + " · " + nomeT(t), destaque: z0.length > 1 ? "0 mm, em " + z0.length + " meses" : nl(jm).replace(/^./, function (c) { return c.toUpperCase(); }) + ": " + mm(S[jm].m), frase: z0.length > 1 ? "O mais recente sem chuva foi " + nl(Math.max.apply(null, z0)) + "." : "Depois vêm " + Lm.slice(1, 4).map(function (k) { return nl(k) + " (" + mm(S[k].m) + ")"; }).join(", ") + "." + (S[jm].n > 1 ? " Numa estação só, o maior valor foi " + mm(L[0].v) + ", em " + esc(no(L[0].e)) + "." : "").replace("o maior valor", min ? "o menor valor" : "o maior valor"), tab: { cols: [{ t: "" }, { t: "Mês" }, { t: "Chuva (mm)", n: 1, c: 1 }, { t: "Estações", n: 1 }], lin: Lz.map(function (k, i) { return { d: !i && z0.length < 2, c: [ord(i + 1), nl(k).replace(/^./, function (c) { return c.toUpperCase(); }), S[k].m, S[k].n] }; }) }, notas: [REG, "O conjunto de estações muda ao longo do tempo."], acoes: [aExp(l)], seguir: ["Maior chuva em um mês " + em(l), "Quando chove mais " + em(l) + "?"] }); }
      return aviso(Q, { titulo: (min ? "Menor" : "Maior") + " chuva em um mês " + em(l) + " · " + nomeT(t), destaque: min && zero.length > 1 ? "0 mm, em " + zero.length + " meses" : mm(a.v),
        frase: min && zero.length > 1 ? "Houve " + zero.length + " registros mensais sem chuva nenhuma. O mais recente foi em <b>" + nm(zero[0]) + "</b>, em " + esc(no(zero[0].e)) + "." + (t ? "" : " Para comparar meses parecidos, diga o mês: por exemplo, “dezembro mais seco”.") :
          "Em <b>" + nm(a) + "</b>, na estação " + esc(no(a.e)) + (l.t === "mun" || l.t === "est" ? "" : ", em " + esc(a.e.mun)) + "." + (nor > 1 ? " A média de " + MES[ym[1] - 1] + " ali é de " + mm(nor, 0) + "." : "") + (estDe(l).length > 1 && jm != null && S[jm].n > 1 ? " Pela média das estações, o " + (min ? "mais seco" : "mais chuvoso") + " foi " + P.mesNome(ymDe(jm)[0], ymDe(jm)[1]) + ", com " + mm(S[jm].m, 0) + "." : ""),
        tab: { cols: [{ t: "" }, { t: "Mês" }, { t: "Chuva (mm)", n: 1, c: 1 }, { t: "Estação" }, { t: "Município" }, { t: "Dias com dado", n: 1 }], lin: L.slice(0, n).map(function (x, i) { return { d: i === 0, c: [ord(i + 1), nm(x), x.v, cel(x.e), x.e.mun, x.n + " de " + x.D] }; }) },
        notas: [!min && a.c < .8 ? "O mês do recorde tem dados em só " + a.n + " de " + a.D + " dias: o total real pode ser maior." : "", min ? "Só entram meses com pelo menos 95% dos dias." : "", BRUTO].filter(Boolean),
        acoes: [aMapa(l, P.tMes(ym[0], ym[1]), "total", "Ver " + nm(a) + " no mapa"), aEst(a.e), aExp([a.e])],
        seguir: ["Como foi a chuva " + em(l) + " em " + nm(a) + "?", (min ? "Maior" : "Menor") + " chuva em um mês " + em(l), t && t.k === "cal" ? "Quanto costuma chover " + em(l) + " em " + t.nome + "?" : (min ? "Dezembro mais seco " : "Dezembro mais chuvoso ") + em(l), "Ano mais " + (min ? "seco " : "chuvoso ") + em(l)] });
    }
    function anosX(Q, min) {
      var l = Q.lug[0], t = Q.T[0], S = serieAno(l), L = Object.keys(S).map(Number).filter(function (a) { return !t || t.k !== "anos" || (a >= t.a0 && a <= t.a1); }).sort(function (a, b) { return min ? S[a] - S[b] : S[b] - S[a]; });
      if (l.t === "mun" && !estDe(l).length) return perto(l, Q); if (!L.length) return vazio(l, t, Q);
      var a = L[0], nor = 0; for (var m = 1; m <= 12; m++) nor += normal(l, m) || 0; var cr = L.slice().sort(function (x, y) { return x - y; });
      return aviso(Q, { titulo: "Ano mais " + (min ? "seco " : "chuvoso ") + em(l), destaque: a + ": " + mm(S[a], 0), frase: (nor ? "São " + Math.round(100 * S[a] / nor) + "% da média anual (" + mm(nor, 0) + "). " : "") + (L[1] ? "Em seguida vêm " + L.slice(1, 4).map(function (x) { return x + " (" + mm(S[x], 0) + ")"; }).join(", ") + "." : ""),
        graf: { tipo: "barras", rot: cr.map(String), val: cr.map(function (x) { return S[x]; }), marca: cr.indexOf(a), un: "mm", titulo: "Chuva por ano (mm); em laranja, o ano da resposta" }, tab: { cols: [{ t: "" }, { t: "Ano" }, { t: "Chuva (mm)", n: 1 }, { t: "% da média", n: 1 }], lin: L.map(function (x, i) { return { d: i === 0, c: [ord(i + 1), String(x), Math.round(S[x]), nor ? Math.round(100 * S[x] / nor) : null] }; }) },
        notas: ["Só entram anos com os 12 meses medidos: " + L.length + " anos. O conjunto de estações muda ao longo do tempo.", RANO], acoes: [aMapa(l, P.tAno(a), "total", "Ver " + a + " no mapa"), aExp(l)], seguir: ["Chuva mês a mês " + em(l) + " em " + a, "Ano mais " + (min ? "chuvoso " : "seco ") + em(l), "Chuva ano a ano " + em(l)] });
    }
    // verão, inverno ou conjunto de meses mais chuvoso (ou mais seco), ano a ano
    function epoca(Q) {
      var l = Q.lug[0], t = Q.T[0], min = Q.min && !/mais chuv|maior/.test(P.norm(Q.txt)), S = serieMes(l), L = [], a, ms = t.meses, nor = ms.reduce(function (x, m) { return x + (normal(l, m) || 0); }, 0); if (l.t === "mun" && !estDe(l).length) return perto(l, Q);
      for (a = +INI.slice(0, 4); a <= +FIM.slice(0, 4); a++) { var v = 0, ok = true, i0 = a * 12 + ms[0] - 1; ms.forEach(function (_, k) { var q = S[i0 + k]; if (!q || i0 + k >= ix(FIM)) ok = false; else v += q.m; }); if (ok && (!t.a0 || a >= t.a0) && (!t.a1 || a <= t.a1)) L.push({ a: a, n: ms[ms.length - 1] < ms[0] ? a + "/" + (a + 1) : String(a), v: v, de: dt(a, ms[0], 1), f: i0 + ms.length - 1 }); }
      if (!L.length) return vazio(l, t, Q); var cr = L.slice(), o = L.sort(function (x, y) { return min ? x.v - y.v : y.v - x.v; }), z = o[0], f = ymDe(z.f), nm = t.nome.replace(/ (desde|de \d|até|nos).*/, "");
      return aviso(Q, { titulo: nm.replace(/^./, function (c) { return c.toUpperCase(); }) + " mais " + (min ? "seco " : "chuvoso ") + em(l), destaque: z.n + ": " + mm(z.v, 0), frase: (nor ? "São " + Math.round(100 * z.v / nor) + "% da média do período (" + mm(nor, 0) + "). " : "") + (o[1] ? "Em seguida vêm " + o.slice(1, 4).map(function (x) { return x.n + " (" + mm(x.v, 0) + ")"; }).join(", ") + "." : ""),
        graf: { tipo: "barras", rot: cr.map(function (x) { return x.n; }), val: cr.map(function (x) { return x.v; }), marca: cr.indexOf(z), un: "mm", titulo: "Chuva em " + nm + ", ano a ano (mm)" }, tab: { cols: [{ t: "" }, { t: "Ano" }, { t: "Chuva (mm)", n: 1 }, { t: "% da média", n: 1 }], lin: o.map(function (x, i) { return { d: i === 0, c: [ord(i + 1), x.n, Math.round(x.v), nor ? Math.round(100 * x.v / nor) : null] }; }) },
        notas: ["Só entram anos com todos os meses medidos: " + L.length + ".", REG], acoes: [aMapa(l, P.per(z.de, dt(f[0], f[1], dim(f[0], f[1])), z.n), "total", "Ver " + z.n + " no mapa"), aExp(l)], seguir: [nm.replace(/^./, function (c) { return c.toUpperCase(); }) + " mais " + (min ? "chuvoso " : "seco ") + em(l), "Quando chove mais " + em(l) + "?"] });
    }
    function maior(Q) {   // sem dizer se é dia ou mês: responde os dois
      var a = maxdia(Q); if (!a.tab || a.tab.cols[1].t !== "Data") return a; var n0 = Q.notas; Q.notas = []; var b = meses(Q, false); Q.notas = n0;
      a.frase += " Em um mês, o maior total foi <b>" + b.destaque + "</b>: " + b.frase.charAt(0).toLowerCase() + b.frase.slice(1); return a;
    }
    // quanto costuma chover
    function media(Q) {
      var l = Q.lug[0], t = Q.T[0]; if (l.t === "mun" && !estDe(l).length) return perto(l, Q); if (t && t.k === "anos") t = null;
      var S = serieMes(l), N = [], O = [], no_ = [], m; for (m = 1; m <= 12; m++) { N.push(normal(l, m)); var L = Object.keys(S).filter(function (k) { return k % 12 === m - 1 && +k < ix(FIM); }).map(function (k) { return S[k].m; }); O.push(L.length >= 3 ? md(L) : null); no_.push(L.length); }
      var tot = N.reduce(function (a, b) { return a + (b || 0); }, 0), cal = t && t.k === "cal" ? t : null, soma3 = [], i; for (i = 0; i < 12; i++) soma3.push([i, N[i] + N[(i + 1) % 12] + N[(i + 2) % 12]]);
      var ch = soma3.slice().sort(function (a, b) { return b[1] - a[1]; })[0], se = soma3.slice().sort(function (a, b) { return a[1] - b[1]; })[0], nome3 = function (k) { return MES[k] + ", " + MES[(k + 1) % 12] + " e " + MES[(k + 2) % 12]; }, regime = Q.i === "regime", or = N.map(function (v, k) { return [k, v]; }).sort(function (a, b) { return b[1] - a[1]; }), sc = regime && Q.min && !Q.max;
      var sm = cal ? cal.meses.reduce(function (a, x) { return a + (N[x - 1] || 0); }, 0) : null, so = cal ? cal.meses.reduce(function (a, x) { return a == null || O[x - 1] == null ? null : a + O[x - 1]; }, 0) : null;
      return aviso(Q, { titulo: (regime ? "Quando chove " : "Chuva média ") + em(l) + (cal ? " · " + cal.nome : ""), destaque: cal ? mm(sm, 0) : regime ? (sc ? MES[or[11][0]] : MES[or[0][0]]).replace(/^./, function (c) { return c.toUpperCase(); }) : mm(tot, 0) + " por ano",
        frase: cal ? "É a normal do INMET (1991–2020) para " + cal.nome + "." + (so != null ? " Nas estações desta rede, a média medida é de " + mm(so, 0) + " (" + Math.min.apply(null, cal.meses.map(function (x) { return no_[x - 1]; })) + " anos com dado)." : "") + " No ano inteiro, são " + mm(tot, 0) + "." :
          (regime ? "É o mês em que " + (sc ? "menos" : "mais") + " chove, em média: " + mm(sc ? or[11][1] : or[0][1], 0) + ". " : "") + "Os três meses mais chuvosos são <b>" + nome3(ch[0]) + "</b> (" + mm(ch[1], 0) + ", " + Math.round(100 * ch[1] / tot) + "% do ano). Os mais secos são <b>" + nome3(se[0]) + "</b> (" + mm(se[1], 0) + ").",
        graf: { tipo: "barras", rot: MES3, val: N, ref: O, refn: "média medida nas estações", marca: cal && cal.meses.length === 1 ? cal.meses[0] - 1 : null, un: "mm", titulo: "Normal mensal INMET 1991–2020 (mm)" }, tab: { cols: [{ t: "Mês" }, { t: "Normal INMET (mm)", n: 1 }, { t: "Média medida (mm)", n: 1 }, { t: "Anos medidos", n: 1 }], lin: MES.map(function (x, k) { return { d: cal && cal.meses.indexOf(k + 1) >= 0, c: [x, N[k] == null ? null : Math.round(N[k]), O[k] == null ? null : Math.round(O[k]), no_[k]] }; }) },
        notas: ["A normal é do INMET, interpolada no ponto de cada estação. A média medida usa só os anos que cada estação tem, por isso as duas podem diferir."], acoes: [aExp(l), { t: "Normais climatológicas", f: function () { location.href = "/inema/tempo-e-clima/normais-climatologicas"; } }],
        seguir: cal ? ["Como foi " + cal.nome + " " + em(l) + "?", cal.meses.length === 1 ? MES[cal.meses[0] - 1].replace(/^./, function (c) { return c.toUpperCase(); }) + " mais chuvoso " + em(l) : null, "Quando chove mais " + em(l) + "?"].filter(Boolean) : ["Quanto choveu " + em(l) + " este ano?", "Ano mais chuvoso " + em(l), "Quanto costuma chover " + em(l) + " em " + MES[+FIM.slice(5, 7) - 1] + "?"] });
    }
    // dias de chuva
    function diaschuva(Q) {
      var l = Q.lug[0], t0 = Q.T[0]; if (l.t === "mun" && !estDe(l).length) return Promise.resolve(perto(l, Q));
      if (!t0 || t0.k === "anos" || (t0.k === "cal" && Q.med)) {   // média por mês
        var ok = noRecorte(t0), v = []; for (var m = 0; m < 12; m++) v.push([]);
        estDe(l).forEach(function (e) { var x = IX.est[e.c]; if (!x) return; var i0 = ix(x[0]); x[3].forEach(function (d, k) { var q = mens(e.c, i0 + k), a = ymDe(i0 + k); if (d != null && q && ok(i0 + k) && q[1] >= .9 * dim(a[0], a[1])) v[(i0 + k) % 12].push(d); }); });
        var M = v.map(md), T = M.reduce(function (a, b) { return a + (b || 0); }, 0), i = M.indexOf(Math.max.apply(null, M.map(function (x) { return x || 0; })));
        if (!T) return Promise.resolve(vazio(l, t0, Q));
        return Promise.resolve(aviso(Q, { titulo: "Dias com chuva " + em(l) + " · média" + (t0 ? " " + nomeT(t0) : ""), destaque: nb(T) + " dias por ano", frase: "Dia com chuva é o que tem 1 mm ou mais. O mês com mais dias de chuva é <b>" + MES[i] + "</b>, com " + nb(M[i], 1) + " em média.", graf: { tipo: "barras", rot: MES3, val: M, c: 1, un: "dias", titulo: "Dias com chuva por mês, em média" }, tab: { cols: [{ t: "Mês" }, { t: "Dias com chuva", n: 1, c: 1 }], lin: MES.map(function (x, k) { return [x, M[k]]; }) }, acoes: [aExp(l)], seguir: ["Quantos dias choveu " + em(l) + " este ano?", "Maior período sem chuva " + em(l), "Quantos dias com mais de 50 mm " + em(l) + "?"] }));
      }
      var tp = concreto(t0), t = clip(tp); return prepara(t).then(function (dd) {
        var R = porEst(l, t, dd), j = juntaEst(R); if (!j) return vazio(l, t, Q); R.sort(function (a, b) { return b.dc - a.dc; });
        return aviso(Q, { titulo: "Dias com chuva " + em(l) + " · " + tp.nome + parcial(tp), destaque: nb(j.dc) + (Math.round(j.dc) === 1 ? " dia" : " dias"), frase: "Dia com chuva é o que tem 1 mm ou mais. O período tem " + (dias(t.de, t.ate) + 1) + " dias." + (j.n > 1 ? " É a média de " + j.n + " estações." : "") + " O total foi de " + mm(j.t) + ".", tab: { cols: [{ t: "Estação" }, { t: "Município" }, { t: "Dias com chuva", n: 1 }, { t: "Chuva (mm)", n: 1, c: 1 }, { t: "Dias com dado", n: 1 }], lin: R.map(function (r) { return [cel(r.e), r.e.mun, r.dc, r.t, r.n + " de " + r.N]; }) }, notas: [BRUTO], acoes: [aMapa(l, t, "dias"), aExp(l)], seguir: ["Quanto choveu " + em(l) + " em " + tp.nome + "?", "Quantos dias de chuva por ano " + em(l) + "?"] });
      });
    }
    // dias acima (ou abaixo) de um limite
    // série mensal completa: uma linha por ano, com os 12 meses e o total; o que falta aparece como "–"
    function matriz(Q) {
      var l = Q.lug[0], t = Q.T[0], S = serieMes(l), SA = serieAno(l), a0 = t && t.k === "anos" ? t.a0 : t && t.k === "per" ? +t.de.slice(0, 4) : 0, a1 = t && t.k === "anos" ? t.a1 : t && t.k === "per" ? +t.ate.slice(0, 4) : 9999; if (l.t === "mun" && !estDe(l).length) return Promise.resolve(perto(l, Q));
      var K0 = Object.keys(S).map(Number).filter(function (i) { var a = Math.floor(i / 12); return a >= a0 && a <= a1; }).sort(function (a, b) { return a - b; }); if (!K0.length) return Promise.resolve(vazio(l, null, Q));
      var ya = Math.floor(K0[0] / 12), yb = Math.floor(K0[K0.length - 1] / 12), L = [], falta = 0, a, m, rot = [], val = []; for (a = yb; a >= ya; a--) { var v = [], n = 0, s = 0; for (m = 0; m < 12; m++) { var x = S[a * 12 + m]; v.push(x ? x.m : null); if (x) { n++; s += x.m; } else if (a * 12 + m >= K0[0] && a * 12 + m <= K0[K0.length - 1]) falta++; } L.push([String(a)].concat(v).concat([n === 12 ? (SA[a] != null ? SA[a] : s) : null])); }
      for (m = K0[0]; m <= K0[K0.length - 1]; m++) { rot.push(MES3[m % 12] + "/" + Math.floor(m / 12)); val.push(S[m] ? S[m].m : null); } var nor = ["Normal INMET"], tn = 0; for (m = 1; m <= 12; m++) { var q = normal(l, m); nor.push(q); tn += q || 0; } L.unshift({ d: 1, c: nor.concat([tn || null]) });
      return Promise.resolve(aviso(Q, { titulo: "Chuva mensal " + em(l) + " · de " + ya + " a " + yb, destaque: K0.length + " meses com dado", frase: "Cada linha da tabela é um ano, com os 12 meses e o total em mm. " + (falta ? "Faltam <b>" + falta + "</b> meses no período; eles aparecem como “–”, e o ano sem os 12 meses fica sem total." : "Não falta nenhum mês."), graf: { tipo: "linha", rot: rot, val: val, un: "mm", c: 0, zero: 1, titulo: "Chuva de cada mês (mm)" }, tab: { cols: [{ t: "Ano" }].concat(MES3.map(function (x) { return { t: x, n: 1, c: 1 }; })).concat([{ t: "Total", n: 1 }]), lin: L }, notas: ["Cada mês: média das estações com pelo menos 80% dos dias.", RANO, "O conjunto de estações muda ao longo do tempo."], acoes: [aExp(l)], seguir: ["Chuva ano a ano " + em(l), "Chuva dia a dia " + em(l) + " em " + mesNomeFim(), "Quando chove mais " + em(l) + "?"] }));
    }
    function mesNomeFim() { return P.mesNome(+FIM.slice(0, 4), +FIM.slice(5, 7)); }
    function diaslim(Q) {
      var l = Q.lug[0], t0 = Q.T[0], v = Q.lim.v, L = []; if (l.t === "mun" && !estDe(l).length) return Promise.resolve(perto(l, Q));
      if (Q.lim.op === "<" || Q.lim.op === "=") return diasPouco(Q); var FX = Q.lim.op === "<>" ? Q.lim.ate : 1e9, LT = P.limTxt(Q.lim, mm); if (Q.lim.op === "xx") return Promise.resolve(aviso(Q, { titulo: "Dias com pouca chuva", destaque: "Pergunte pelos dias sem chuva", frase: "Conto os dias acima de um limite. Para o contrário, use “maior período sem chuva” ou “quantos dias de chuva”.", seguir: ["Maior período sem chuva " + em(l), "Quantos dias de chuva por ano " + em(l) + "?"] }));
      if (t0 && t0.k === "cal" && t0.a0 == null && !/todos|\bja\b|histor|costum|sempre|desde|geralmente/.test(P.norm(Q.txt))) t0 = concreto(t0); if (t0 && t0.k === "per") t0 = clip(t0); var pr = Promise.resolve();
      if (v >= IX.forte) L = listaDias(l, t0).filter(function (x) { return x.v >= v && x.v <= FX; });
      else { var t = t0; if (!t || t.k !== "per" || anosDe(t).length > 5) { var a1 = +FIM.slice(0, 4); if (t && t.k === "anos") a1 = Math.min(a1, t.a1); t = clip(P.per((a1 - 4) + "-01-01", a1 + "-12-31", "de " + (a1 - 4) + " a " + a1)); Q.notas.push("Para limites abaixo de 40 mm, a contagem vai até 5 anos por vez: mostro " + t.nome + "."); }
        t0 = t; pr = cx.anosP(anosDe(t)).then(function () { estDe(l).forEach(function (e) { if (e.ini > t.ate || e.fim < t.de) return; cx.serie(e.c, t.de, t.ate).forEach(function (x, k) { if (x != null && x >= v && x <= FX) L.push({ e: e, d: soma(t.de, k), v: x }); }); }); L.sort(function (a, b) { return b.v - a.v; }); }); }
      return pr.then(function () {
        var D = {}, E = {}, A = {}; L.forEach(function (x) { D[x.d] = 1; E[x.e.c] = (E[x.e.c] || 0) + 1; var a = x.d.slice(0, 4); A[a] = A[a] || {}; A[a][x.d] = 1; }); var nd = Object.keys(D).length, an = Object.keys(A).sort(), um = estDe(l).length === 1, cm = Object.keys(E).sort(function (a, b) { return E[b] - E[a]; })[0], tm = t0 && t0.k === "cal" ? t0.nome : null;
        if (!nd) return aviso(Q, { titulo: "Dias com " + LT + " " + em(l) + " · " + nomeT(t0), destaque: "Nenhum dia", frase: "Nenhuma estação registrou " + LT + " em um dia nesse período.", seguir: ["Maior chuva em um dia " + em(l)] });
        var g = null; if (an.length > 1) { var r = []; for (var a = +an[0]; a <= +an[an.length - 1]; a++) r.push(a); g = { tipo: "barras", rot: r.map(String), val: r.map(function (x) { return A[x] ? Object.keys(A[x]).length : 0; }), c: 0, un: "dias", titulo: "Dias por ano com " + LT + (um ? "" : " em alguma estação") }; }
        return aviso(Q, { titulo: "Dias com " + LT + " " + em(l) + " · " + nomeT(t0), destaque: nd + (nd === 1 ? " dia" : " dias"), frase: (um ? "" : "Dias em que pelo menos uma estação chegou a esse valor. A que mais registrou foi " + esc(no(cx.POR[cm])) + ", com " + E[cm] + ". ") + "O maior valor foi <b>" + mm(L[0].v) + "</b>, em " + dBR(L[0].d) + ". O mais recente foi em " + dBR(Object.keys(D).sort().pop()) + ".", graf: g,
          tab: { cols: [{ t: "Data" }, { t: "Chuva (mm)", n: 1, c: 1 }, { t: "Estação" }, { t: "Município" }], lin: L.slice(0, 500).map(function (x) { return [dBR(x.d), x.v, cel(x.e), x.e.mun]; }) }, notas: ["O número de estações cresceu com o tempo; mais estações, mais chance de registrar chuva forte.", BRUTO], acoes: [aEst(L[0].e), aExp(l)], seguir: ["Quantos dias com mais de " + (v >= 80 ? 50 : 100) + " mm " + em(l) + "?", "Maior chuva em um dia " + em(l), tm ? null : "Quantos dias com mais de " + nb(v) + " mm " + em(l) + " em " + MES[+FIM.slice(5, 7) - 1] + "?"].filter(Boolean) });
      });
    }
    function periodo(Q) { var t0 = Q.T[0]; if (t0 && t0.k === "cal") t0 = concreto(t0); if (t0 && t0.k === "anos") { t0 = P.tAno(Math.min(t0.a1, +FIM.slice(0, 4))); Q.notas.push("Conto um ano de cada vez: mostro " + t0.nome + "."); } if (!t0) { t0 = P.tAno(+FIM.slice(0, 4)); Q.notas.push("Sem período na pergunta: mostro o ano atual."); } return t0; }
    function diasPouco(Q) {
      var l = Q.lug[0], lm = Q.lim && Q.lim.op !== ">" ? Q.lim : { op: "<", v: 1 }, t0 = periodo(Q), t = clip(t0), N = dias(t.de, t.ate) + 1, tx = lm.op === "=" ? "0 mm" : P.limTxt(lm, mm); if (l.t === "mun" && !estDe(l).length) return Promise.resolve(perto(l, Q)); if (t0.de > FIM) return Promise.resolve(vazio(l, t0, Q));
      return cx.anosP(anosDe(t)).then(function () {
        var L = estDe(l).filter(function (e) { return e.ini <= t.ate && e.fim >= t.de; }).map(function (e) { var n = 0, c = 0; cx.serie(e.c, t.de, t.ate).forEach(function (x) { if (x == null) return; n++; if (P.cabe(lm, x)) c++; }); return { e: e, n: n, c: c }; }).filter(function (x) { return x.n; }).sort(function (a, b) { return b.n - a.n; }), ok = L.filter(function (x) { return x.n >= COB * N; }); if (!L.length) return vazio(l, t, Q); var u = ok.length ? ok : L.slice(0, 1), m = md(u.map(function (x) { return x.c; }));
        return aviso(Q, { titulo: "Dias com " + tx + " " + em(l) + " · " + t0.nome + parcial(t0), destaque: nb(m) + " de " + (ok.length ? nb(N) + (N === 1 ? " dia" : " dias") : nb(u[0].n) + " dias com dado"), frase: (u.length > 1 ? "É a média de " + u.length + " estações. " : "Medido em " + esc(no(u[0].e)) + ", com " + nb(u[0].n) + " dias de dado. ") + (lm.op === "<" && lm.v === 1 ? "Dia sem chuva é o que tem menos de 1 mm." : ""), tab: { cols: [{ t: "Estação" }, { t: "Município" }, { t: "Dias com " + tx, n: 1 }, { t: "Dias com dado", n: 1 }], lin: L.map(function (x) { return [cel(x.e), x.e.mun, x.c, x.n + " de " + N]; }) }, notas: [ok.length ? "" : "<b>Atenção:</b> nenhuma estação tem 80% dos dias; usei a mais completa.", BRUTO].filter(Boolean), acoes: [aExp(l)], seguir: ["Quantos dias choveu " + em(l) + " em " + t0.nome + "?", "Maior período sem chuva " + em(l) + " em " + t0.nome] });
      });
    }
    function molhado(Q) {   // maior sequência de dias com chuva
      var l = Q.lug[0], t0 = periodo(Q), t = clip(t0), L = []; if (l.t === "mun" && !estDe(l).length) return Promise.resolve(perto(l, Q));
      return cx.anosP(anosDe(t)).then(function () {
        estDe(l).forEach(function (e) { if (e.ini > t.ate || e.fim < t.de) return; var n = 0, s = 0, ini = 0, b = null; cx.serie(e.c, t.de, t.ate).concat([null]).forEach(function (x, k) { if (x != null && x >= 1) { if (!n) { ini = k; s = 0; } n++; s += x; } else { if (n && (!b || n > b[1])) b = [ini, n, s]; n = 0; } }); if (b) L.push({ e: e, de: soma(t.de, b[0]), n: b[1], s: b[2] }); }); if (!L.length) return vazio(l, t, Q); L.sort(function (a, b) { return b.n - a.n || b.s - a.s; }); var a = L[0];
        return aviso(Q, { titulo: "Maior sequência de dias com chuva " + em(l) + " · " + t0.nome + parcial(t0), destaque: a.n + (a.n === 1 ? " dia" : " dias seguidos"), frase: "De <b>" + dBR(a.de) + "</b> a <b>" + dBR(soma(a.de, a.n - 1)) + "</b>, em " + esc(no(a.e)) + ", com " + mm(a.s) + " ao todo.", tab: { cols: [{ t: "Estação" }, { t: "Município" }, { t: "Início" }, { t: "Fim" }, { t: "Dias", n: 1 }, { t: "Chuva (mm)", n: 1, c: 1 }], lin: L.map(function (x) { return [cel(x.e), x.e.mun, dBR(x.de), dBR(soma(x.de, x.n - 1)), x.n, x.s]; }) }, notas: ["Conta dias seguidos com 1 mm ou mais. Um dia sem dado interrompe a contagem."], acoes: [aEst(a.e), aExp(l)], seguir: ["Maior período sem chuva " + em(l), "Quantos dias choveu " + em(l) + " em " + t0.nome + "?"] });
      });
    }
    function primeira(Q) {
      var l = Q.lug[0], v = Q.lim ? Q.lim.v : 1, t0 = periodo(Q), t = clip(t0), L = []; if (l.t === "mun" && !estDe(l).length) return Promise.resolve(perto(l, Q));
      return cx.anosP(anosDe(t)).then(function () {
        estDe(l).forEach(function (e) { if (e.ini > t.ate || e.fim < t.de) return; var S = cx.serie(e.c, t.de, t.ate), k; for (k = 0; k < S.length; k++) if (S[k] != null && S[k] >= v) { L.push({ e: e, d: soma(t.de, k), v: S[k] }); break; } }); if (!L.length) return vazio(l, t, Q); L.sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : b.v - a.v; }); var a = L[0];
        return aviso(Q, { titulo: "Primeira chuva de " + mm(v) + " ou mais " + em(l) + " · " + t0.nome, destaque: dBR(a.d), frase: "Foram <b>" + mm(a.v) + "</b> em " + esc(no(a.e)) + ".", tab: { cols: [{ t: "Estação" }, { t: "Município" }, { t: "Data" }, { t: "Chuva (mm)", n: 1, c: 1 }], lin: L.map(function (x) { return [cel(x.e), x.e.mun, dBR(x.d), x.v]; }) }, acoes: [aEst(a.e)], seguir: ["Primeira chuva de mais de 20 mm " + em(l) + " em " + t0.nome, "Quando foi a última chuva " + em(l) + "?"] });
      });
    }
    // períodos secos
    function seca(Q) {
      var l = Q.lug[0], t0 = Q.T[0], L = [], pr = Promise.resolve(), esp = false; if (l.t === "mun" && !estDe(l).length) return Promise.resolve(perto(l, Q));
      if (t0 && t0.k === "cal") t0 = concreto(t0); if (t0 && t0.k === "per") {
        esp = true; var t = clip(t0); pr = cx.anosP(anosDe(t)).then(function () { estDe(l).forEach(function (e) { if (e.ini > t.ate || e.fim < t.de) return; var n = 0, ini = 0, b = [0, 0]; cx.serie(e.c, t.de, t.ate).concat([null]).forEach(function (x, k) { if (x != null && x < 1) { if (!n) ini = k; n++; } else { if (n > b[1]) b = [ini, n]; n = 0; } }); if (b[1]) L.push({ e: e, de: soma(t.de, b[0]), n: b[1] }); }); });
      } else estDe(l).forEach(function (e) { (IX.secas[e.c] || []).forEach(function (x) { var d = soma(IX.base, x[0]); if (!t0 || (+d.slice(0, 4) >= t0.a0 && +d.slice(0, 4) <= t0.a1)) L.push({ e: e, de: d, n: x[1] }); }); });
      return pr.then(function () {
        if (!L.length) return vazio(l, t0, Q); L.sort(function (a, b) { return b.n - a.n; }); var a = L[0];
        return aviso(Q, { titulo: "Maior período sem chuva " + em(l) + " · " + nomeT(t0), destaque: a.n + " dias", frase: "De <b>" + dBR(a.de) + "</b> a <b>" + dBR(soma(a.de, a.n - 1)) + "</b>, na estação " + esc(no(a.e)) + (l.t === "mun" || l.t === "est" ? "" : ", em " + esc(a.e.mun)) + ".", tab: { cols: [{ t: "" }, { t: "Início" }, { t: "Fim" }, { t: "Dias", n: 1 }, { t: "Estação" }, { t: "Município" }], lin: L.slice(0, 40).map(function (x, i) { return { d: i === 0, c: [ord(i + 1), dBR(x.de), dBR(soma(x.de, x.n - 1)), x.n, cel(x.e), x.e.mun] }; }) },
          notas: [a.n > 200 ? "<b>Atenção:</b> mais de 200 dias sem nenhuma chuva pode ser defeito do sensor. Compare com as estações vizinhas." : "", "Conta dias seguidos com menos de 1 mm. Um dia sem dado interrompe a contagem, então o período real pode ser maior.", esp ? "" : "Guardo os 12 maiores períodos de cada estação."].filter(Boolean), acoes: [aEst(a.e), aExp([a.e])], seguir: ["Há quantos dias não chove " + em(l) + "?", "Maior período sem chuva " + em(l) + (esp ? "" : " em " + FIM.slice(0, 4)), "Quando chove menos " + em(l) + "?"] });
      });
    }
    function semchover(Q) {
      var l = Q.lug[0], L = estDe(l).map(function (e) { var a = IX.agora[e.c]; return a ? { e: e, n: a[2], u: a[0] == null ? null : soma(IX.base, a[0]), f: soma(IX.base, a[3]) } : null; }).filter(function (x) { return x && dias(x.f, FIM) <= 3; }).sort(function (a, b) { return b.n - a.n; });
      if (l.t === "mun" && !estDe(l).length) return perto(l, Q); if (!L.length) return aviso(Q, { titulo: l.nome, destaque: "Sem leitura recente", frase: "Nenhuma estação " + esc(em(l)) + " tem dado dos últimos 3 dias.", seguir: ["Quando choveu pela última vez " + em(l) + "?"] });
      var u = L.filter(function (x) { return x.u; }).sort(function (a, b) { return a.u < b.u ? 1 : -1; })[0], mn = L[L.length - 1], v = L.map(function (x) { return x.n; }), me = v[Math.floor(v.length / 2)], muitos = L.length > 6;
      return aviso(Q, { titulo: "Dias sem chuva " + em(l) + " · até " + dBR(FIM), destaque: muitos ? nb(me) + " dias, na estação do meio" : mn.n === 0 ? "Choveu no último dia" : mn.n + (mn.n === 1 ? " dia" : " dias"), frase: (muitos ? "Metade das " + L.length + " estações está há " + me + " dias ou mais sem chuva de 1 mm. A que está há mais tempo é <b>" + esc(no(L[0].e)) + "</b>, em " + esc(L[0].e.mun) + ", com " + L[0].n + " dias." : "A última chuva de 1 mm ou mais foi em <b>" + dBR(u && u.u) + "</b>, em " + esc(no((u || L[0]).e)) + "." + (L.length > 1 && L[0].n !== mn.n ? " A estação há mais tempo sem chuva é " + esc(no(L[0].e)) + ", com " + L[0].n + " dias." : "")),
        tab: { cols: [{ t: "Estação" }, { t: "Município" }, { t: "Dias sem chuva", n: 1 }, { t: "Última chuva (1 mm ou mais)" }], lin: L.map(function (x) { return [cel(x.e), x.e.mun, x.n, dBR(x.u)]; }) }, notas: ["Conta dias seguidos com menos de 1 mm até o último dado. Um dia sem dado interrompe a contagem."], acoes: [aMapa(l, P.per(soma(FIM, -29), FIM, "30 dias"), "dias", "Dias com chuva nos últimos 30 dias, no mapa"), aExp(l)], seguir: ["Maior período sem chuva " + em(l), "Última chuva de mais de 20 mm " + em(l), "Quanto choveu " + em(l) + " nos últimos 30 dias?"] });
    }
    function ultima(Q) {
      var l = Q.lug[0], v = Q.lim ? Q.lim.v : 1; if (l.t === "mun" && !estDe(l).length) return Promise.resolve(perto(l, Q)); var a = +FIM.slice(0, 4), L = [];
      function acha(n) {   // procura de trás para a frente, ano a ano (até 6 anos)
        if (n > 5 || a - n < cx.INFO.anos[0]) return Promise.resolve();
        return cx.anosP([a - n]).then(function () { var t = clip(P.tAno(a - n)); estDe(l).forEach(function (e) { if (e.ini > t.ate || e.fim < t.de) return; var S = cx.serie(e.c, t.de, t.ate); for (var k = S.length - 1; k >= 0; k--) if (S[k] != null && S[k] >= v) { L.push({ e: e, d: soma(t.de, k), v: S[k] }); break; } }); return L.length ? null : acha(n + 1); });
      }
      return acha(0).then(function () {
        if (!L.length) return aviso(Q, { titulo: "Última chuva " + em(l), destaque: "Nada nos últimos 6 anos", frase: "Não achei chuva de " + mm(v) + " ou mais em um dia nesse período.", seguir: ["Maior chuva em um dia " + em(l)] }); L.sort(function (x, y) { return x.d < y.d ? 1 : x.d > y.d ? -1 : y.v - x.v; }); var u = L[0], n = dias(u.d, FIM);
        return aviso(Q, { titulo: "Última chuva de " + mm(v) + " ou mais " + em(l), destaque: dBR(u.d), frase: "Foram <b>" + mm(u.v) + "</b> em " + esc(no(u.e)) + (n ? ", " + n + (n === 1 ? " dia" : " dias") + " antes do último dado" : "") + ".", tab: { cols: [{ t: "Estação" }, { t: "Município" }, { t: "Data" }, { t: "Chuva (mm)", n: 1, c: 1 }], lin: L.map(function (x) { return [cel(x.e), x.e.mun, dBR(x.d), x.v]; }) }, acoes: [aMapa(l, P.per(u.d, u.d, dBR(u.d)), "total", "Ver esse dia no mapa"), aEst(u.e)], seguir: ["Há quantos dias não chove " + em(l) + "?", "Última chuva de mais de " + (v < 20 ? 20 : 50) + " mm " + em(l)] });
      });
    }
    // onde mais (ou menos) choveu
    function ranking(Q) {
      var l = Q.lug[0], t0 = Q.T[0], s = P.norm(Q.txt), gr = Q.gr || "est", min = Q.min && !/maior|mais (chuv|chov|dias)|chov\w* mais/.test(s), n = Q.top || 10, NG = { mun: ["Município", "municípios"], est: ["Estação", "estações"], ter: ["Território", "territórios"], reg: ["Região", "regiões"], rpga: ["RPGA", "RPGAs"], bac: ["Bacia", "bacias"] }[gr];
      var met = /dias? (de|com) chuva|dias chuvosos/.test(s) || (Q.lim && /quantos dias|dias/.test(s)) ? "dc" : /(em|num) (um|1|so) dia|24 ?h|diari/.test(s) ? "mx" : /acima|abaixo|anomal|media|normal|deficit|esperad|%/.test(s) && t0 ? "p" : /sem (chuva|chov)/.test(s) ? "sec" : "t";
      if (met === "sec") return Promise.resolve(semchover(Q)); if (met === "p" && /abaixo|deficit/.test(s)) min = true;
      if (met === "mx" && (!t0 || t0.k !== "per") && gr === "est") return Promise.resolve(maxdia(Q));
      var normalQ = (!t0 && (/(mais|menos) (chuvos|sec)|normal|em media|costum|geralmente/.test(s))) || (t0 && t0.k === "cal" && /media|normal|costum/.test(s)), pr, tp;
      function agrupa(vals) { var o = {}; vals.forEach(function (x) { var k = gr === "est" ? x.e.c : x.e[gr]; if (k) (o[k] = o[k] || []).push(x); }); return Object.keys(o).map(function (k) { var a = o[k], M = a.slice().sort(function (p, q) { return q.v - p.v; }); return { k: k, v: gr === "est" ? a[0].v : met === "mx" ? M[0].v : md(a.map(function (x) { return x.v; })), n: a.length, e: a[0].e, M: M[0] }; }); }
      if (normalQ) { var ms = t0 && t0.k === "cal" ? t0.meses : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]; tp = { nome: "em média" + (t0 && t0.k === "cal" ? ", " + t0.nome : "") }; pr = Promise.resolve(estDe(l).filter(function (e) { return e.nm; }).map(function (e) { return { e: e, v: ms.reduce(function (a, m) { return a + (e.nm[m - 1] || 0); }, 0) }; })); }
      else { if (t0 && t0.k === "anos") { Q.notas.push("Para ranking, uso um período de cada vez: mostro o ano mais recente do intervalo."); t0 = P.tAno(Math.min(t0.a1, +FIM.slice(0, 4))); }
        if (!t0) { t0 = P.tMes(+FIM.slice(0, 4), +FIM.slice(5, 7)); Q.notas.push("Sem período na pergunta: mostro o mês atual."); } tp = concreto(t0); var t = clip(tp); pr = prepara(t).then(function (dd) { var R0 = porEst(l, t, dd), R1 = R0.filter(function (r) { return r.cob >= COB; }); if (!R1.length && R0.length) { R1 = R0; Q.notas.push("<b>Atenção:</b> nenhuma estação tem 80% dos dias do período; os totais estão incompletos."); } return R1.filter(function (r) { return met !== "p" || r.nm > 5; }).map(function (r) { return { e: r.e, v: met === "p" ? 100 * r.t / r.nm : r[met], r: r }; }); }); }
      return pr.then(function (V) {
        var G = agrupa(V).sort(function (a, b) { return min ? a.v - b.v : b.v - a.v; }); if (!G.length) return vazio(l, tp.de ? tp : null, Q);
        var lm = Q.lim && Q.lim.v != null && (met === "t" || met === "mx") ? Q.lim : null, tot0 = G.length; if (lm) { G = G.filter(function (x) { return P.cabe(lm, x.v); }).sort(function (a, b) { return lm.op === "<" ? a.v - b.v : b.v - a.v; }); if (!G.length) return aviso(Q, { titulo: NG[0] + " com " + P.limTxt(lm, mm) + " · " + tp.nome, destaque: "Nenhum caso", frase: "Entre " + tot0 + " " + NG[1] + " com dado suficiente, nenhum ficou nessa faixa.", seguir: ["Onde mais choveu este mês?"] }); }
        var un = met === "dc" ? "dias" : met === "p" ? "% do esperado" : "mm", fm = function (v) { return met === "dc" ? nb(v) + " dias" : met === "p" ? nb(v) + "% do esperado" : mm(v); }, ig = min ? G.filter(function (x) { return x.v < .05; }).length : 0, g0 = G[0], nomeG = function (x) { return gr === "est" ? x.e.n : x.k; };
        var tit = NG[0] + (min ? " com menos " : " com mais ") + (met === "dc" ? "dias de chuva" : met === "mx" ? "chuva em um dia" : met === "p" ? (min ? "chuva, comparada ao esperado" : "chuva, comparada ao esperado") : "chuva") + (l.t === "ba" ? "" : " " + em(l)) + " · " + tp.nome + (tp.de ? parcial(tp) : "");
        if (lm) tit = NG[0] + " com " + P.limTxt(lm, mm) + (met === "mx" ? " em um dia" : "") + (l.t === "ba" ? "" : " " + em(l)) + " · " + tp.nome + (tp.de ? parcial(tp) : "");
        return aviso(Q, { titulo: tit, destaque: lm ? G.length + " " + NG[1] : ig > 1 ? ig + " " + NG[1] + " sem chuva" : esc(nomeG(g0)) + ": " + fm(g0.v), frase: lm ? "De " + tot0 + " " + NG[1] + " com dado suficiente. No topo da lista: " + esc(nomeG(g0)) + ", com " + fm(g0.v) + "." : ig > 1 ? "Entre " + G.length + " " + NG[1] + " com dado suficiente, " + ig + " não tiveram chuva nesse período." : "Entre " + G.length + " " + NG[1] + " com dado suficiente." + (G[1] ? " Em seguida: " + G.slice(1, 4).map(function (x) { return esc(nomeG(x)) + " (" + fm(x.v) + ")"; }).join(", ") + "." : ""),
          graf: G.length > 2 && ig < 2 ? { tipo: "barras", rot: G.slice(0, n).map(function (x, i, a) { var q = nomeG(x), c = q.slice(0, 12), d = a.some(function (y) { return y !== x && nomeG(y).slice(0, 12) === c; }); return d && q.length > 14 ? "…" + q.slice(-11) : c; }), val: G.slice(0, n).map(function (x) { return x.v; }), un: un, titulo: "Os " + Math.min(n, G.length) + " primeiros (" + un + ")" } : null,
          tab: { cols: [{ t: "" }, { t: NG[0] }].concat(gr === "est" ? [{ t: "Município" }] : [{ t: "Estações", n: 1 }]).concat([{ t: un === "mm" ? "Chuva (mm)" : un, n: 1, c: met === "t" || met === "mx" ? 1 : 0 }]), lin: G.slice(0, 500).map(function (x, i) { return { d: i === 0 && ig < 2, c: [ord(i + 1), gr === "est" ? cel(x.e) : gr === "mun" ? { t: x.k, q: "Quanto choveu em " + x.k + (tp.de && tp.u === "mes" ? " em " + tp.nome : tp.de && tp.u === "ano" ? " em " + tp.nome : "") + "?" } : x.k].concat(gr === "est" ? [x.e.mun] : [x.n]).concat([x.v]) }; }) },
          notas: [normalQ ? "Pela normal do INMET 1991–2020 no ponto das estações." : gr !== "est" && met !== "mx" ? "Valor de cada lugar: média das estações com pelo menos 80% dos dias." : "Só entram estações com pelo menos 80% dos dias.", gr === "mun" ? "Só aparecem municípios que têm estação." : "", BRUTO].filter(Boolean), acoes: tp.de ? [aMapa(l, tp, met === "p" ? "anom" : met === "dc" ? "dias" : met === "mx" ? "max" : "total")] : [],
          seguir: [min ? "Onde mais choveu " + (tp.u === "mes" ? "em " + tp.nome : "este mês") + "?" : "Onde menos choveu " + (tp.u === "mes" ? "em " + tp.nome : "este mês") + "?", "Os 10 municípios com mais chuva este ano", "Quais municípios estão mais abaixo da média este ano?", "Maior chuva em um dia na Bahia"] });
      });
    }
    function comparar(Q) {
      var tL = Q.lug.length > 1, tT = Q.T.length > 1; if (Q.T.some(function (t) { return t.k === "anos"; })) Q.T = Q.T.filter(function (t) { return t.k !== "anos"; }).concat([]); if (Q.T.length < 2) tT = false;
      var TS = (Q.T.length ? Q.T : [P.tAno(+FIM.slice(0, 4))]).slice(0, tL ? 2 : 6), LS = Q.lug.slice(0, 6), it = []; if (!Q.T.length) Q.notas.push("Sem período na pergunta: comparo o ano atual."); LS.forEach(function (l) { TS.forEach(function (t) { it.push({ l: l, tp: concreto(t) }); }); });
      // período em andamento ao lado de um completo: compara só até o mesmo dia
      var ab = it.filter(function (x) { return x.tp.ate > FIM; })[0], corta = false; if (ab && LS.length === 1) it.forEach(function (x) { if (x !== ab && x.tp.ate <= FIM && ab.tp.u === "int" && x.tp.de.slice(5) === ab.tp.de.slice(5)) { var d3 = soma(x.tp.de, dias(ab.tp.de, FIM)); if (d3 < x.tp.ate) { corta = true; x.tp = P.per(x.tp.de, d3, x.tp.nome + " (até " + dBR(d3).slice(0, 5) + ")"); return; } } if (x.tp.ate <= FIM && x.tp.u === ab.tp.u && /ano|mes/.test(x.tp.u) && (x.tp.u === "ano" || x.tp.de.slice(5, 7) === ab.tp.de.slice(5, 7))) { var d2 = x.tp.de.slice(0, 4) + FIM.slice(4).replace("-02-29", "-02-28"); if (d2 < x.tp.ate) { corta = true; x.tp = P.per(x.tp.de, d2, x.tp.nome + " (até " + dBR(d2).slice(0, 5) + ")"); } } });
      return Promise.all(it.map(function (x) { x.t = clip(x.tp); return x.tp.de > FIM ? null : prepara(x.t).then(function (d) { x.R = porEst(x.l, x.t, d); x.j = juntaEst(x.R); }); })).then(function () {
        // as mesmas estações nos dois lados: redes diferentes podem até inverter o resultado
        var par = null; if (LS.length === 1) { var cs = it.filter(function (x) { return x.R; }).map(function (x) { return x.R.filter(function (r) { return r.cob >= COB; }).map(function (r) { return r.e.c; }); }); if (cs.length > 1) { var com = cs[0].filter(function (c) { return cs.every(function (q) { return q.indexOf(c) >= 0; }); }); if (com.length) { par = com.length; it.forEach(function (x) { if (x.R) x.j = juntaEst(x.R.filter(function (r) { return com.indexOf(r.e.c) >= 0; })); }); } else par = 0; } }
        var ok = it.filter(function (x) { return x.j; }); if (ok.length < 2) return ok.length ? resumo({ txt: Q.txt, lug: [ok[0].l], T: [ok[0].tp], notas: Q.notas.concat(["Só achei dado de um dos lados da comparação" + (LS.length > 1 ? ": sem dado em " + LS.filter(function (l) { return l !== ok[0].l; }).map(function (l) { return esc(l.nome); }).join(", ") : "") + "."]) }) : LS.length > 1 ? aviso(Q, { titulo: "Comparação · " + TS[0].nome, destaque: "Nenhum dos lugares tem estação com dado", frase: "A chuva por satélite cobre todos os municípios.", seguir: ["Chuva por satélite em " + TS[0].nome.replace(/ \(.*/, "") + " em " + LS.map(function (l) { return l.nome; }).join(" ou ")] }) : vazio(LS[0], null, Q);
        var nome = function (x) { return LS.length > 1 && TS.length > 1 ? x.l.nome + ", " + x.tp.nome : LS.length > 1 ? x.l.nome : x.tp.nome + parcial(x.tp); }, o = ok.slice().sort(function (a, b) { return b.j.t - a.j.t; }), a = o[0], b = o[o.length - 1], dif = a.j.t - b.j.t;
        var seg = ok.some(function (x) { return x.tp.ate > FIM; }) && LS.length === 1;
        return aviso(Q, { titulo: "Comparação" + (LS.length === 1 ? " " + em(LS[0]) : TS.length === 1 ? " · " + ok[0].tp.nome + parcial(ok[0].tp) : ""), destaque: esc(nome(a)) + ": " + mm(a.j.t), frase: ok.length === 2 ? "São <b>" + mm(dif) + " a mais</b> que " + esc(nome(b)) + " (" + mm(b.j.t) + ")" + (b.j.t > 1 ? ", ou " + (a.j.t / b.j.t >= 2 ? nb(a.j.t / b.j.t, 1) + " vezes" : Math.round(100 * dif / b.j.t) + "% a mais") : "") + "." : "O menor é " + esc(nome(b)) + ", com " + mm(b.j.t) + ".",
          graf: { tipo: "barras", rot: ok.map(function (x) { return nome(x).slice(0, 22); }), val: ok.map(function (x) { return x.j.t; }), ref: ok.map(function (x) { return x.j.nm; }), refn: "esperado (INMET 1991–2020)", un: "mm", titulo: "Chuva (mm)" }, tab: { cols: [{ t: LS.length > 1 ? "Lugar" : "Período" }, { t: "Chuva (mm)", n: 1, c: 1 }, { t: "Esperado (mm)", n: 1 }, { t: "% do esperado", n: 1 }, { t: "Dias com chuva", n: 1 }, { t: "Maior em um dia (mm)", n: 1, c: 1 }, { t: "Estações", n: 1 }], lin: o.map(function (x) { return [nome(x), x.j.t, x.j.nm == null ? null : Math.round(x.j.nm), x.j.nm > .5 ? Math.round(100 * x.j.t / x.j.nm) : null, Math.round(x.j.dc), x.j.mx, x.j.n]; }) },
          notas: [corta ? "Um dos períodos ainda está em andamento: comparo os dois até o mesmo dia." : "", par ? "Comparo só " + (par === 1 ? "a estação que tem" : "as " + par + " estações que têm") + " pelo menos 80% dos dias em todos os períodos, para não misturar redes diferentes." : par === 0 ? "Nenhuma estação tem dado suficiente em todos os períodos: a diferença pode vir da troca de estações, não da chuva." : "", seg && !corta ? "Um dos períodos ainda está em andamento: compare pela porcentagem do esperado, não só pelo total." : "", ok.some(function (x) { return x.j.fraca; }) ? "Em um dos lados nenhuma estação tem 80% dos dias; usei a mais completa." : "", REG].filter(Boolean), acoes: ok.slice(0, 2).map(function (x) { return aMapa(x.l, x.t, "total", "Mapa: " + nome(x)); }).concat(LS.length > 1 ? [aExp([].concat.apply([], LS.map(function (l) { return estDe(l).slice(0, 5); })))] : [aExp(LS[0])]),
          seguir: LS.length > 1 ? ["Compare a chuva de " + LS[0].nome + " e " + LS[1].nome + " no ano passado", "Quando chove mais " + em(LS[0]) + "?", "Ano mais chuvoso " + em(LS[1])] : ["Chuva ano a ano " + em(LS[0]), "Ano mais seco " + em(LS[0])] });
      });
    }
    function posic(Q) {
      var l = Q.lug[0], t = Q.T[0]; if (t && t.k === "cal") t = concreto(t); if (!t || t.k !== "per" || t.u !== "mes") return t && t.k === "per" && t.u === "ano" ? anosX(Q, Q.min && !Q.max) : resumo(Q); if (l.t === "mun" && !estDe(l).length) return Promise.resolve(perto(l, Q));
      var i = ix(t.de), S = serieMes(l), min = Q.min, L = Object.keys(S).map(Number).filter(function (k) { return k % 12 === i % 12; }).sort(function (a, b) { return min ? S[a].m - S[b].m : S[b].m - S[a].m; }), k = L.indexOf(i), m = MES[i % 12], parc = t.ate > FIM; if (k < 0) return resumo(Q);
      var cr = L.slice().sort(function (a, b) { return a - b; });
      return Promise.resolve(aviso(Q, { titulo: m.replace(/^./, function (c) { return c.toUpperCase(); }) + " " + em(l) + ": posição de " + ymDe(i)[0], destaque: k === 0 ? "Sim, foi o mais " + (min ? "seco" : "chuvoso") : "Foi o " + ord(k + 1) + " mais " + (min ? "seco" : "chuvoso"), frase: "Choveu <b>" + mm(S[i].m) + "</b>, entre " + L.length + " meses de " + m + " com dado desde " + ymDe(cr[0])[0] + ". O mais " + (min ? "seco" : "chuvoso") + " foi o de " + ymDe(L[0])[0] + ", com " + mm(S[L[0]].m) + "." + (parc ? " O mês ainda não acabou." : ""),
        graf: { tipo: "barras", rot: cr.map(function (x) { return String(ymDe(x)[0]); }), val: cr.map(function (x) { return S[x].m; }), marca: cr.indexOf(i), un: "mm", titulo: "Chuva em " + m + ", ano a ano (mm); em laranja, " + ymDe(i)[0] }, tab: { cols: [{ t: "" }, { t: "Ano" }, { t: "Chuva (mm)", n: 1, c: 1 }, { t: "Estações", n: 1 }], lin: L.map(function (x, q) { return { d: x === i, c: [ord(q + 1), String(ymDe(x)[0]), S[x].m, S[x].n] }; }) }, notas: [REG, "O conjunto de estações muda ao longo do tempo."], acoes: [aMapa(l, t, "anom", "Ver no mapa, comparado à média"), aExp(l)], seguir: ["Como foi " + t.nome + " " + em(l) + "?", "Quanto costuma chover " + em(l) + " em " + m + "?"] }));
    }
    function anoaano(Q) {
      var l = Q.lug[0], t = Q.T[0], cal = t && t.k === "cal" ? t : null, S, L, nor = 0; if (l.t === "mun" && !estDe(l).length) return Promise.resolve(perto(l, Q));
      if (cal) { var M = serieMes(l); S = {}; Object.keys(M).forEach(function (k) { if (k % 12 + 1 === cal.meses[0]) S[Math.floor(k / 12)] = M[k].m; }); nor = normal(l, cal.meses[0]); } else { S = serieAno(l); for (var m = 1; m <= 12; m++) nor += normal(l, m) || 0; }
      var a0 = t && t.a0 || (t && t.k === "per" ? +t.de.slice(0, 4) : 0), a1 = t && t.a1 || 9999; L = Object.keys(S).map(Number).filter(function (a) { return a >= a0 && a <= a1; }).sort(function (a, b) { return a - b; }); if (!L.length) return Promise.resolve(vazio(l, null, Q));
      var v = L.map(function (a) { return S[a]; }), me = md(v), mx = L[v.indexOf(Math.max.apply(null, v))], mi = L[v.indexOf(Math.min.apply(null, v))], abaixo = L.filter(function (a) { return S[a] < .8 * nor; }).length;
      return Promise.resolve(aviso(Q, { titulo: "Chuva " + (cal ? "em " + cal.nome.replace(/ .*/, "") + ", " : "") + "ano a ano " + em(l) + (t && t.nome && !cal ? " · " + t.nome : ""), destaque: mm(me, 0) + (cal ? " em média" : " por ano, em média"), frase: "São " + L.length + " anos completos, de " + L[0] + " a " + L[L.length - 1] + ". O mais chuvoso foi <b>" + mx + "</b> (" + mm(S[mx], 0) + ") e o mais seco, <b>" + mi + "</b> (" + mm(S[mi], 0) + "). Em " + abaixo + (abaixo === 1 ? " ano" : " anos") + " choveu menos de 80% da média do INMET (" + mm(nor, 0) + ").",
        graf: { tipo: "barras", rot: L.map(String), val: v, ref: L.length <= 40 ? L.map(function () { return nor; }) : null, refn: "normal INMET 1991–2020", un: "mm", titulo: "Chuva por ano (mm)" }, tab: { cols: [{ t: "Ano" }, { t: "Chuva (mm)", n: 1 }, { t: "% da normal", n: 1 }], lin: L.slice().reverse().map(function (a) { return [String(a), Math.round(S[a]), nor ? Math.round(100 * S[a] / nor) : null]; }) }, notas: [(function () { var f = [], a; for (a = L[0]; a <= L[L.length - 1]; a++) if (L.indexOf(a) < 0) f.push(a); return f.length ? "Sem " + (cal ? "dado" : "os 12 meses") + ": " + f.slice(0, 14).join(", ") + (f.length > 14 ? " e mais " + (f.length - 14) : "") + "." : ""; })(), cal ? REG : RANO, "O conjunto de estações muda ao longo do tempo, então não use esta série para afirmar tendência de clima. Para isso, pergunte pela tendência da chuva: ela usa o satélite, com a mesma área todos os anos."].filter(Boolean), acoes: [aExp(l)], seguir: ["Ano mais seco " + em(l), "Chuva mês a mês " + em(l) + " em " + L[L.length - 1], "Quantos dias com mais de 50 mm " + em(l) + "?"] }));
    }
    function mesames(Q) {
      var l = Q.lug[0], t0 = Q.T[0]; if (!t0) return anoOuMedia(); if (t0.k === "anos") return Promise.resolve(anoaano(Q)); if (t0.k === "cal") return Promise.resolve(media(Q)); if (l.t === "mun" && !estDe(l).length) return Promise.resolve(perto(l, Q));
      function anoOuMedia() { Q.T = [P.tAno(+FIM.slice(0, 4))]; Q.notas.push("Sem ano na pergunta: mostro o ano atual."); return mesames(Q); }
      var t = clip(t0), S = serieMes(l), L = [], i, sn = 0, st = 0; for (i = ix(t.de); i <= ix(t.ate); i++) { var a = ymDe(i), v = S[i], par = i === ix(FIM); if (par && !v) { var j = juntaEst(porEst(l, P.per(FIM.slice(0, 8) + "01", FIM, ""), false)); v = j ? { m: j.t, n: j.n } : null; } var n = normal(l, a[1]); L.push({ a: a, v: v ? v.m : null, n: n, e: v ? v.n : 0, par: par }); if (v) { st += v.m; sn += par ? n * (+FIM.slice(8)) / dim(a[0], a[1]) : n; } }
      if (!L.some(function (x) { return x.v != null; })) return Promise.resolve(vazio(l, t, Q)); var sa = t0.u === "ano" ? serieAno(l)[+t0.nome] : null, dif = sa != null && Math.abs(sa - st) > 1; if (sa != null) st = sa;
      return Promise.resolve(aviso(Q, { titulo: "Chuva mês a mês " + em(l) + " · " + t0.nome + parcial(t0), destaque: mm(st, 0) + " no total", frase: sn > 1 ? "Corresponde a <b>" + Math.round(100 * st / sn) + "%</b> do esperado para os meses com dado (" + mm(sn, 0) + ")." : "", graf: { tipo: "barras", rot: L.map(function (x) { return MES3[x.a[1] - 1] + (L.length > 12 ? "/" + String(x.a[0]).slice(2) : ""); }), val: L.map(function (x) { return x.v; }), ref: L.map(function (x) { return x.n; }), refn: "normal do mês (INMET 1991–2020)", un: "mm", titulo: "Chuva por mês (mm)" },
        tab: { cols: [{ t: "Mês" }, { t: "Chuva (mm)", n: 1, c: 1 }, { t: "Normal (mm)", n: 1 }, { t: "% da normal", n: 1 }, { t: "Estações", n: 1 }], lin: L.map(function (x) { return [P.mesNome(x.a[0], x.a[1]) + (x.par ? " (até " + dBR(FIM) + ")" : ""), x.v, x.n == null ? null : Math.round(x.n), x.v != null && x.n > 1 && !x.par ? Math.round(100 * x.v / x.n) : null, x.e]; }) }, notas: ["Cada mês: média das estações com pelo menos 80% dos dias.", dif ? RANO : ""].filter(Boolean), acoes: [aMapa(l, t, "total"), aExp(l)], seguir: ["Chuva ano a ano " + em(l), t0.u === "ano" ? "Compare " + t0.nome + " com " + (+t0.nome - 1) + " " + em(l) : null, "Quando chove mais " + em(l) + "?"].filter(Boolean) }));
    }
    function diaadia(Q) {
      var l = Q.lug[0], tp = Q.T[0] && Q.T[0].k !== "anos" ? concreto(Q.T[0]) : P.per(soma(FIM, -29), FIM, "últimos 30 dias"), t = clip(tp); if (l.t === "mun" && !estDe(l).length) return Promise.resolve(perto(l, Q)); if (dias(t.de, t.ate) > 366) { t = P.per(soma(t.ate, -365), t.ate, "de " + dBR(soma(t.ate, -365)) + " a " + dBR(t.ate)); tp = t; Q.notas.push("A série diária vai de 366 em 366 dias: mostro o fim do período pedido. Para outro ano, diga qual."); }
      return cx.anosP(anosDe(t)).then(function () {
        var E = estDe(l).filter(function (e) { return e.ini <= t.ate && e.fim >= t.de; }), N = dias(t.de, t.ate) + 1, L = [], S = E.map(function (e) { return cx.serie(e.c, t.de, t.ate); }), k; for (k = 0; k < N; k++) { var v = [], mx = -1, me = null; S.forEach(function (q, i) { if (q[k] != null) { v.push(q[k]); if (q[k] > mx) { mx = q[k]; me = E[i]; } } }); L.push({ d: soma(t.de, k), m: md(v), mx: v.length ? mx : null, e: me, n: v.length }); }
        if (!L.some(function (x) { return x.n; })) return vazio(l, t, Q); var tot = L.reduce(function (a, x) { return a + (x.m || 0); }, 0), ma = L.slice().sort(function (a, b) { return (b.mx || 0) - (a.mx || 0); })[0], um = E.length === 1;
        return aviso(Q, { titulo: "Chuva dia a dia " + em(l) + " · " + tp.nome + parcial(tp), destaque: mm(tot) + " no período", frase: (um ? "" : "Média das estações de cada dia. ") + (ma.mx > 0 ? "O maior valor foi <b>" + mm(ma.mx) + "</b>, em " + dBR(ma.d) + (um ? "" : ", em " + esc(no(ma.e))) + "." : "Não houve chuva."), graf: { tipo: "barras", rot: L.map(function (x) { return x.d.slice(8, 10) + "/" + x.d.slice(5, 7); }), val: L.map(function (x) { return x.m; }), un: "mm", titulo: "Chuva por dia (mm)" }, tab: { cols: [{ t: "Dia" }, { t: um ? "Chuva (mm)" : "Média (mm)", n: 1, c: 1 }].concat(um ? [] : [{ t: "Maior (mm)", n: 1, c: 1 }, { t: "Estação do maior" }, { t: "Estações", n: 1 }]), lin: L.map(function (x) { return [dBR(x.d), x.m].concat(um ? [] : [x.mx, x.mx > 0 ? cel(x.e) : "–", x.n]); }) }, notas: ["O dia pluviométrico vai das 9h do dia anterior às 9h da data."], acoes: [aMapa(l, t, "total"), aExp(l)], seguir: ["Quanto choveu " + em(l) + " em " + (tp.u === "mes" ? tp.nome : "este mês") + "?", "Maior chuva em um dia " + em(l)] });
      });
    }
    function estacoes(Q) {
      var l = Q.lug[0], E = estDe(l).slice().sort(function (a, b) { return a.ini < b.ini ? -1 : 1; }), t0 = Q.T[0], s = P.norm(Q.txt), m = s.match(/mais de (\d+) anos/), comp = /mais complet|menos falha|melhor/.test(s); if (!E.length) return perto(l, Q);
      if (m) E = E.filter(function (e) { return dias(e.ini, e.fim) >= +m[1] * 365.25; }); if (comp) E.sort(function (a, b) { return b.nd - a.nd; }); if (t0) return estPeriodo(Q, l, E, t0, s);
      if (!E.length) return aviso(Q, { titulo: "Estações " + em(l) + " com mais de " + m[1] + " anos de série", destaque: "Nenhuma", seguir: ["Quais estações existem " + em(l) + "?"] });
      var at = E.filter(function (e) { return e.fim >= soma(FIM, -7); }).length, ant = E.slice().sort(function (a, b) { return a.ini < b.ini ? -1 : 1; })[0];
      return aviso(Q, { titulo: "Estações de chuva " + em(l) + (m ? " com mais de " + m[1] + " anos de série" : ""), destaque: E.length + (E.length === 1 ? " estação" : " estações"), frase: (E.length === 1 ? (at ? "Tem dado dos últimos 7 dias." : "Não tem dado recente: o último é de " + dBR(E[0].fim) + ".") + " A série começa em " + dBR(ant.ini) + "." : at + (at === 1 ? " tem dado" : " têm dado") + " dos últimos 7 dias. " + (comp ? "A série com mais dias medidos é a de <b>" + esc(E[0].n) + "</b>: " + nb(E[0].nd) + " dias." : "A série mais antiga é a de <b>" + esc(ant.n) + "</b>, desde " + dBR(ant.ini) + ".")), tab: { cols: [{ t: "Estação" }, { t: "Município" }, { t: "Tipo" }, { t: "Início" }, { t: "Último dado" }, { t: "Dias com dado (%)", n: 1 }], lin: E.map(function (e) { return [cel(e), e.mun, e.tipo, dBR(e.ini), dBR(e.fim), e.cob]; }) }, acoes: [aMapa(l, P.per(soma(FIM, -29), FIM, "30 dias"), "total"), aExp(E)], seguir: ["Quais estações " + em(l).replace(/^em /, "de ") + " têm dado em " + MES[+FIM.slice(5, 7) - 1] + " de " + (+FIM.slice(0, 4) - 10) + "?", "Maior chuva em um dia " + em(l), "Quanto choveu " + em(l) + " este ano?"] });
    }
    // quais estações têm (ou não têm) dado num período, com os dias medidos de cada uma
    function estPeriodo(Q, l, E, t0, s) {
      if (t0.k === "cal") t0 = concreto(t0); if (t0.k === "anos") t0 = P.per(Math.max(t0.a0, +INI.slice(0, 4)) + "-01-01", t0.a1 + "-12-31", t0.nome); var t = clip(t0), N = dias(t.de, t.ate) + 1, neg = /sem dado|nao (tem|tinham?|possu\w*|ha|existe|med\w+|funciona\w*)|falha|falta/.test(s);
      if (t.de > t.ate) return aviso(Q, { titulo: "Estações " + em(l) + " · " + t0.nome, destaque: "Fora da série", frase: "Os dados deste painel vão de " + dBR(INI) + " a " + dBR(FIM) + "." });
      return prepara(t).then(function (dd) {
        var L = E.map(function (e) { var r = e.ini <= t.ate && e.fim >= t.de ? resumoEst(e, t, dd) : null; return { e: e, n: r ? r.n : 0, t: r ? r.t : null }; }).sort(function (a, b) { return b.n - a.n; }), com = L.filter(function (x) { return x.n; }), comp = com.filter(function (x) { return x.n >= COB * N; }).length, V = neg ? L.filter(function (x) { return x.n < N; }).reverse() : com, zero = L.length - com.length;
        return aviso(Q, { titulo: "Estações " + em(l) + (neg ? " sem dado completo · " : " com dado · ") + t0.nome + parcial(t0), destaque: neg ? zero + " de " + L.length + " sem nenhum dado" : com.length + " de " + L.length + (L.length === 1 ? " estação" : " estações"), frase: com.length && N === 1 ? "" : com.length ? (comp === com.length && com.length > 1 ? "Todas elas medem" : "<b>" + comp + "</b> " + (comp === 1 ? "mediu" : "mediram")) .replace("medem", "mediram") + " pelo menos 80% dos " + nb(N) + (N === 1 ? " dia" : " dias") + "." + (neg ? "" : " A mais completa é <b>" + esc(com[0].e.n) + "</b>, com " + nb(com[0].n) + (com[0].n === 1 ? " dia" : " dias") + ".") : "Nenhuma estação " + esc(em(l)) + " mediu chuva nesse período.",
          tab: { cols: [{ t: "Estação" }, { t: "Município" }, { t: "Dias com dado", n: 1 }, { t: "% do período", n: 1 }, { t: "Chuva (mm)", n: 1, c: 1 }, { t: "Série" }], lin: (com.length || neg ? V : L).map(function (x) { return [cel(x.e), x.e.mun, x.n, Math.round(100 * x.n / N), x.t, dBR(x.e.ini) + " a " + dBR(x.e.fim)]; }) }, notas: ["O total de chuva soma só os dias medidos."], acoes: com.length ? [aMapa(l, t, "total"), aExp(com.map(function (x) { return x.e; }))] : [aExp(E)], seguir: [com.length ? "Quanto choveu " + em(l) + " em " + t0.nome + "?" : null, neg ? "Quais estações " + em(l) + " têm dado em " + t0.nome + "?" : "Quais estações " + em(l) + " não têm dado em " + t0.nome + "?", "Quais estações existem " + em(l) + "?"].filter(Boolean) });
      });
    }
    var EXEMPLOS = ["Maior chuva em um mês em Barreiras", "Como foi dezembro de 2025 em Irecê?", "Onde mais choveu este mês?", "Há quantos dias não chove em Juazeiro?", "Quanto costuma chover em Ilhéus em março?"];
    var AJUDA = [["Quanto choveu", ["Quanto choveu em Salvador ontem?", "Quanto choveu em Barreiras nos últimos 30 dias?", "Como foram as chuvas em novembro de 2025 no Oeste?", "Chuva em Feira de Santana de 01/11/2025 a 15/12/2025", "Quanto choveu no ano hidrológico 2025/2026 na bacia do Paraguaçu?"]],
      ["Recordes", ["Maior chuva em um dia em Salvador", "Maior precipitação em um mês em Ilhéus", "Dezembro mais seco em Irecê", "Ano mais chuvoso em Vitória da Conquista", "As 10 maiores chuvas em um dia na Bahia desde 2015"]],
      ["Média e época", ["Quanto costuma chover em Barreiras em dezembro?", "Quando chove mais em Porto Seguro?", "Chuva média por mês em Lençóis"]],
      ["Dias de chuva e de seca", ["Quantos dias choveu em Ilhéus em 2025?", "Quantos dias com mais de 50 mm em Salvador?", "Maior período sem chuva em Juazeiro", "Há quantos dias não chove no Semiárido?", "Quando foi a última chuva de mais de 20 mm em Remanso?"]],
      ["Onde", ["Onde mais choveu ontem?", "Quais municípios tiveram menos chuva em novembro de 2025?", "Os 10 municípios com mais chuva este ano", "Quais territórios estão mais abaixo da média este ano?"]],
      ["Comparar e acompanhar", ["Compare Barreiras e Irecê em 2025", "Compare novembro de 2025 com novembro de 2024 em Bom Jesus da Lapa", "Chuva ano a ano em Caetité", "Chuva mês a mês em Jequié em 2025", "Dia a dia em Salvador em abril de 2025", "Dezembro de 2025 foi o mais seco em Barreiras?"]],
      ["Estações", ["Quais estações existem em Mucugê?", "Quais estações de Seabra têm dados em janeiro de 2014?", "Desde quando há dados em Andaraí?", "Estações com mais de 40 anos de dados no Oeste", "Quais estações de Barreiras não têm dado em novembro de 2026?"]]];
    function responde(txt, ant) {
      var Q = interpreta(txt, ant), leve = Q.nao || !Q.i || ["ajuda", "previsao", "fora"].indexOf(Q.i) >= 0;   // sem baixar os índices quando a resposta não usa dados
      return (leve ? Promise.resolve() : carrega()).then(function () {
        var f;
        if (Q.nao) return { titulo: "Lugar não encontrado", destaque: "Não achei “" + esc(Q.nao) + "”", frase: "Confira o nome do município. Também entendo estação, território, região, bacia, RPGA e bioma.", seguir: ["Quais estações existem em Barreiras?", "Onde mais choveu este mês?"] };
        if (Q.i === "ajuda") return { titulo: "O que dá para perguntar", frase: "Diga o que quer saber, o lugar e o período. O lugar pode ser município, estação, território, região, bacia, RPGA, bioma, Semiárido ou Bahia.", seguir: [].concat.apply([], AJUDA.map(function (a) { return a[1].slice(0, 2); })) };
        if (Q.i === "previsao") return { titulo: "Previsão", destaque: "Aqui só há chuva já medida", frase: "Para saber se vai chover, veja a <a href='/inema/tempo-e-clima/previsao-por-municipio" + (Q.lug[0].t === "mun" ? "?municipio=" + encodeURIComponent(Q.lug[0].nome) : "") + "'>previsão por município</a>. Para os próximos meses, a <a href='/inema/tempo-e-clima/tendencia-climatica'>tendência climática</a>.", seguir: ["Quanto choveu " + em(Q.lug[0]) + " nos últimos 7 dias?"] };
        if (Q.i === "fora") return { titulo: "Outro painel responde isso", frase: "Aqui só há dados de chuva. Veja <a href='/inema/tempo-e-clima/rios'>Rios</a>, <a href='/inema/tempo-e-clima/reservatorios'>Reservatórios</a>, <a href='/inema/tempo-e-clima/previsao-por-municipio'>Previsão por município</a>, <a href='/inema/tempo-e-clima/normais-climatologicas'>Normais climatológicas</a> ou <a href='/inema/tempo-e-clima/focos-de-calor'>Focos de calor</a>.", seguir: EXEMPLOS.slice(0, 3) };
        if (!Q.i) return { titulo: "Não entendi a pergunta", frase: "Diga o que quer saber sobre a chuva, o lugar e o período. Por exemplo:", seguir: EXEMPLOS };
        f = { resumo: resumo, maxdia: maxdia, maxmes: function (q) { return meses(q, false); }, minmes: function (q) { return meses(q, true); }, maxano: function (q) { return anosX(q, false); }, minano: function (q) { return anosX(q, true); }, maior: maior, epoca: epoca, media: media, regime: media, diaschuva: diaschuva, diaslim: diaslim, seca: seca, semchover: semchover, ultima: ultima, ranking: ranking, comparar: comparar, posicao: posic, anoaano: anoaano, matriz: matriz, mesames: mesames, diaadia: diaadia, estacoes: estacoes, diaspouco: diasPouco, molhado: molhado, primeira: primeira }[Q.i];
        if (Q.lug.length > 1 && Q.i !== "comparar" && Q.i !== "ranking") Q.notas.push("Respondi só para " + esc(Q.lug[0].nome) + ". Para juntar lugares, use “compare X e Y”.");
        if (Q.semLug && Q.i !== "ranking") Q.notas.push("Sem lugar na pergunta: usei a Bahia inteira.");
        return f(Q);
      });
    }
    var C = P.caixa({ el: cx.el, titulo: "Pergunte sobre a chuva", dica: "Ex.: qual a maior chuva em um mês em Barreiras?", exemplos: EXEMPLOS, ajuda: AJUDA, assunto: "estacoes", nota: "As respostas são contas feitas na hora com os dados das estações, por regras, sem inteligência artificial. Confira o que foi entendido no título de cada resposta.", responde: responde, baixa: cx.baixa, arquivo: "resposta_chuva", abre: cx.abre, url: cx.url });
    C.interpreta = interpreta; C.responde = responde;
    C.mensal = function (mun) { return carrega().then(function () { var l = LUG.acha(P.norm(mun)).L.filter(function (x) { return x.t === "mun"; })[0]; return l && estDe(l).length ? { s: serieMes(l), n: estDe(l).length } : null; }); };   // para os cruzamentos do campo único
    C.maxAno = function (mun) {
      return carrega().then(function () {
        var l = LUG.acha(P.norm(mun)).L.filter(function (x) { return x.t === "mun"; })[0], b = null; if (!l) return null;
        estDe(l).forEach(function (e) { var o = {}, x = IX.est[e.c]; if (!x) return; var i0 = ix(x[0]); x[1].forEach(function (v, k) { var a = ymDe(i0 + k)[0], q = mens(e.c, i0 + k), z = o[a] = o[a] || [0, 0]; if (q) z[0] += q[1]; if (v > z[1]) z[1] = v; }); var V = Object.keys(o).map(Number).filter(function (a) { return o[a][0] >= 329 && o[a][1] > 0; }).sort(function (a, c) { return a - c; }).map(function (a) { return [a, o[a][1]]; }); if (V.length >= 15 && (!b || V.length > b.v.length)) b = { e: e, v: V }; }); return b;
      });
    };
    return C;
  };
})();
