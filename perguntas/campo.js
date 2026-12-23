/* INEMA · Tempo e Clima — campo único "Pergunte" (perguntas/campo.js)
   Uma pergunta em linguagem comum, sem IA: por regras, acha o lugar, o período e o assunto, carrega só o módulo e os dados desse assunto e
   mostra a resposta com a fonte. Carregado só quando alguém pergunta (comum/perguntas.js e o botão da barra em comum/tempo-e-clima.js).
   Módulos: estacoes/perguntas.js e fluvio/perguntas.js (os mesmos dos painéis) e perguntas/{cidade,mensal,seca,reserv,outros}.js.
   Cada módulo novo se registra com INEMA_CAMPO.registra(id, function (K) { return function (Q) { ... devolve R ou Promise } }).
   Q = {txt, s0, s, lug[], T[], lim, top, max, min, gr, onde, comp, media, dia, ant}; R = o cartão de comum/perguntas.js, mais {fonte, opcoes, tambem}. */
(function () {
  "use strict";
  if (window.INEMA_CAMPO) return;
  var P = window.INEMA_PERG, I = window.INEMA, esc = P.esc, nb = P.nb, TC = "/inema/tempo-e-clima/", REPO = "aldirioalmeida-cpu/previsao-municipios-ba", CDN = "https://cdn.jsdelivr.net/gh/" + REPO + "@";
  var TESTE = window.INEMA_CAMPO_TESTE;   // página de testes: função (ramo, arquivo) -> endereço local
  function json(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }); }
  var DAD = {};
  function dados(ramo, arq) { var k = ramo + "/" + arq; return DAD[k] = DAD[k] || (TESTE && TESTE(ramo, arq) ? json(TESTE(ramo, arq)) : ramo === "codigo" ? json(P.BASE + arq) : ramo === "fixo" ? json(CDN + arq) : I.dados(ramo, arq)).catch(function (e) { delete DAD[k]; throw e; }); }

  // ---------- assuntos: nome, página, arquivo do módulo e palavras (com peso) ----------
  var A = {
    cidade: { nome: "Meu município", tipo: "resumo dos painéis", pag: "meu-municipio", arq: "perguntas/cidade.js" },
    previsao: { nome: "Previsão por município", tipo: "previsão automática", pag: "previsao-por-municipio", arq: "perguntas/cidade.js", v: [[/\bvai (chover|chove|fazer|ventar|esfriar|esquentar|estar|dar|ter)|\bchovera|chance de chuva|previs(ao|oes) (do tempo|para)/, 4], [/\bamanha\b|proxim[oa]s? (\w+ )?(dias?|horas?|semana)\b|fim de semana|semana que vem|\bchove\b(?!.*(mais|menos|costuma))|que horas chove/, 3], [/temperatura|\bcalor\b|\bfrio\b|\bquente|\bvento|ventania|rajada|umidade|\bprevis|protetor solar|\buv\b|ultraviolet|\bsol\b/, 3], [/\btempo\b/, 1]] },
    alertas: { nome: "Alertas automáticos", tipo: "cálculo automático, não é aviso oficial", pag: "alertas", arq: "perguntas/cidade.js", v: [[/\balertas?\b|\bavisos?\b|\bperigo|risco de (temporal|tempestade|alag|chuva|deslizamento)|alagamento/, 4], [/temporal|tempestade|trovoada/, 2]] },
    fogo: { nome: "Risco de incêndio", tipo: "previsão automática", pag: "focos-de-calor?aba=risco", arq: "perguntas/cidade.js", v: [[/(risco|chance|perigo) de (fogo|incendio|queimada|focos?)|(posso|pode|da para|da pra) (queimar|botar fogo|fazer queima)|queimar (a |o )?(roca|pasto|lixo|mato)/, 9]] },
    vegetacao: { nome: "Vegetação", tipo: "satélite, por semana", pag: "vegetacao", arq: "perguntas/cidade.js", v: [[/vegetac|\bvhi\b|\bndvi\b|\bvci\b|\btci\b|caatinga|\bpastos?\b|pastagem/, 5]] },
    campo: { nome: "Agrometeorologia", tipo: "previsão e zoneamento", pag: "agrometeorologia", arq: "perguntas/cidade.js", v: [[/plant(ar|io|a\b|o\b)|\bsafra|lavoura|zoneamento|\bzarc\b|irrig|semea|colhe|pulveriz|veneno|defensivo|agrotoxico|\bgado\b|rebanho|\bboi\b|animais|evapotransp/, 5]] },
    estacoes: { nome: "Chuva nas estações", tipo: "medida em pluviômetros", pag: "chuva-nas-estacoes", v: [[/choveu|choveram|chovendo|nao chove|sem (chuva|chover)|estac(ao|oes) de chuva|pluvi|dias de chuva/, 4], [/\bchuvas?\b|chuvos|precipit|chove (mais|menos)|costuma chover/, 2], [/\bestac(ao|oes)\b/, 2], [/\bmm\b|milimetros/, 1]] },
    satelite: { nome: "Chuva por satélite", tipo: "estimativa por satélite (CHIRPS)", pag: "chuva-por-satelite", arq: "perguntas/mensal.js", v: [[/satelite|chirps|\bspi\b|\bmerge\b/, 6]] },
    rios: { nome: "Rios", tipo: "medido pela ANA", pag: "rios", v: [[/\brios?\b|\bvaz(ao|oes)\b|\bcheias?\b|enchente|inundac|transbord|\bregua|ribeirao|riacho|velho chico/, 4], [/\bcotas?\b/, 3], [/\bnive(l|is)\b/, 2]] },
    onda: { nome: "Onda do São Francisco", tipo: "medido e previsto", pag: "onda-do-sao-francisco", arq: "perguntas/outros.js", v: [[/onda (de cheia |d[oe] )?(chega|sao fran|rio)|(cheia|onda|agua)\b.*\b(de minas|pirapora|sao romao|tres marias)|(cheia|onda) (ja )?cheg|quando\b.*\b(cheia|onda)\b.*\bcheg|\bpirapora\b/, 8]] },
    reserv: { nome: "Reservatórios", tipo: "medido (SAR/ANA e ONS)", pag: "reservatorios", arq: "perguntas/reserv.js", v: [[/reservat|barrage|\bacudes?\b|\bhm3\b|represa|lago de|volume (util|morto|d[aoe])/, 6], [/\bvolume\b|\bsangr/, 3]] },
    seca: { nome: "Monitor de Secas", tipo: "mapa mensal (ANA e parceiros)", pag: "monitor-de-secas", arq: "perguntas/seca.js", v: [[/monitor de secas|\bdsci\b|\bseca (fraca|moderada|grave|extrema|excepcional)|\bs[0-4]\b/, 6], [/\b(na|em|de|da|a) secas?\b|\bsecas?\b|estiagem/, 3]] },
    focos: { nome: "Focos de calor", tipo: "satélite de referência (INPE)", pag: "focos-de-calor", arq: "perguntas/mensal.js", v: [[/\bfocos?\b|queimad|incendi|\bfogo\b|\bqueima\b|queimou/, 6]] },
    ceurh: { nome: "Cadastro de usuários de água", tipo: "CNARH/ANA", pag: "/inema/ceurh", arq: "perguntas/outros.js", v: [[/outorg|\bceurh\b|\bcnarh\b|usuarios? de (agua|recurso)|\bcapta(m|cao|coes|ndo)?\b|\bpocos?\b|cadastr/, 7]] },
    normais: { nome: "Normais climatológicas", tipo: "INMET, médias de 30 anos", pag: "normais-climatologicas", arq: "perguntas/outros.js", v: [[/normal climat|\bnormais\b|chuva normal|temperatura (media|normal)|1991|1961/, 6], [/costuma|em media|geralmente|mes mais (frio|quente|umido|seco|chuvoso)|esquentou|ficou mais quente/, 2]] },
    tendencia: { nome: "Tendência climática", tipo: "previsão para meses, com pouca certeza", pag: "tendencia-climatica", arq: "perguntas/outros.js", v: [[/proximos meses|tendencia (climat|de chuva|para)|trimestre que vem|proximo trimestre|proximo ano|ano que vem|(vai ser|sera|como vai ser|vai ter)\b.*\b(verao|inverno|outono|primavera|trimestre|ano|2027|2028|seco|chuvoso)|(verao|inverno|outono|primavera|20\d\d) (vai ser|sera)|(chover|chuva) acima da media em/, 7]] },
    enos: { nome: "Oceanos e El Niño", tipo: "NOAA", pag: "oceanos-el-nino", arq: "perguntas/outros.js", v: [[/\bel nin[oh]o?\b|\bla nin|\benos\b|\broni\b|\boni\b|pacifico|temperatura do (mar|oceano)|atlantico tropical/, 8]] },
    solo: { nome: "Umidade do solo", tipo: "modelo com satélite GRACE (NASA)", pag: "umidade-do-solo", arq: "perguntas/outros.js", v: [[/\bsolo\b|agua subterranea|lencol|aquifero|\bgrace\b/, 7]] },
    ar: { nome: "Qualidade do ar", tipo: "medido", pag: "qualidade-do-ar", arq: "perguntas/outros.js", v: [[/qualidade do ar|poluic|poluente|\bpm ?(10|2)|\bmp ?(10|2)|ozonio|fumaca|\biqar\b|\bo ar\b|\bar (em|de|esta|hoje|ruim|bom)\b/, 7]] },
    mar: { nome: "Ondas e marés", tipo: "previsão por modelo", pag: "ondas-e-mares", arq: "perguntas/outros.js", v: [[/\bmares?\b|\bo mar\b|\bmar (esta|agitado|calmo|em|de)\b|\bondas\b|altura da onda|ressaca|\bpraias?\b|\bsurf|\bpesca/, 6]] }
  };
  var ORD = Object.keys(A);

  // ---------- lugares ----------
  var LUG = null, MUN = [], POR = {}, RES = null, pronto = null;
  function chave(n) { var k = P.norm(n); return { ibirapoa: "ibirapua", "lafayette coutinho": "lafaiete coutinho" }[k] || k; }
  var VOC = /^(chuva|chuvas|choveu|chover|chove|maior|maiores|menor|menores|media|medias|normal|total|dia|dias|mes|meses|ano|anos|quanto|quanta|quantos|quantas|quando|qual|quais|onde|foram|foi|como|mais|menos|seca|secas|seco|secos|municipio|municipios|cidade|cidades|estacao|estacoes|territorio|territorios|regiao|regioes|bacia|entre|desde|ultimo|ultima|ultimos|ultimas|comparar|compare|acima|abaixo|sobre|tempo|houve|teve|tiveram|tem|estado|unico|mesmo|horas|esta|estao|dados|agora|atual|pior|melhor|epoca|verao|inverno|outono|primavera|cada|vezes|seguidos|muito|pouco|nivel|cota|cotas|vazao|cheia|cheias|cheio|alerta|alertas|atencao|emergencia|estiagem|barragem|barragens|acude|acudes|reservatorio|reservatorios|volume|foco|focos|calor|fogo|queimada|queimadas|risco|previsao|amanha|hoje|ontem|semana|sabado|domingo|segunda|terca|quarta|quinta|sexta|vento|ventos|frio|quente|temperatura|umidade|solo|agua|mar|mare|ondas|praia|praias|poco|pocos|outorga|outorgas|plantar|plantio|milho|feijao|soja|mandioca|algodao|vegetacao|caatinga|pasto|satelite|qualidade|moderada|moderado|grave|extrema|extremo|excepcional|fraca|pessoas|populacao|baianos|gente|ruim|boa|bom|poluicao|proximo|proximos|proxima|proximas|trimestre|verdade|posso|devo|pode|consigo|quero|saber|existe|existem|lista|ranking|numero|situacao|resumo|setembro|outubro|novembro|dezembro|janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|encheu|secou|subiu|desceu|baixou|subindo|chegou|chega|chegar|costuma|geral|direito|especial|particular|media|relacao|torno|andamento|vigor|volta|frente|cima|baixo|dentro|perto|longe|todas|todos|toda|todo|nenhum|nenhuma|algum|alguma|irrigacao|abastecimento|industria|gado|bahia|mundo|brasil|pacifico|atlantico|oceano|graus|celsius|milimetros|metros|centimetros|porcento|cento|comparacao|minha|meu|nossa|nosso|aqui|la|area|areas|torno|base|vez|lugar|lugares|epoca|risco|cadastro|painel|litoral|interior|sertao|costa)$/;
  function prepara() {
    return pronto = pronto || dados("codigo", "perguntas/mun.json").then(function (j) {
      var ent = [], visto = {};
      MUN = j.mun.map(function (m) { var o = { n: m[0], k: P.norm(m[0]), la: m[1], lo: m[2], ter: m[3], reg: m[4], rpga: m[5], area: m[6], pop: m[7] }; POR[o.k] = o; return o; });
      function poe(k, t, v, nome, m) { if (k.length > 1 && !visto[k + t]) { visto[k + t] = 1; ent.push({ k: k, t: t, v: v, nome: nome, m: m }); } }
      MUN.forEach(function (m) { poe(m.k, "mun", m.k, m.n, m); });
      [["conquista", "vitoria da conquista"], ["feira", "feira de santana"], ["lem", "luis eduardo magalhaes"], ["luis eduardo", "luis eduardo magalhaes"], ["ssa", "salvador"], ["lapa", "bom jesus da lapa"], ["livramento", "livramento de nossa senhora"], ["teixeira", "teixeira de freitas"], ["euclides", "euclides da cunha"], ["formosa", "formosa do rio preto"], ["simoes", "simoes filho"], ["bonfim", "senhor do bonfim"]].forEach(function (a) { poe(a[0], "mun", a[1], POR[a[1]].n, POR[a[1]]); });
      MUN.forEach(function (m) { poe(P.norm(m.reg), "reg", m.reg, "região " + m.reg); });
      MUN.forEach(function (m) { poe(P.norm(m.ter), "ter", m.ter, "território " + m.ter); });
      MUN.forEach(function (m) { var k = P.norm(m.rpga); poe(k, "rpga", m.rpga, m.rpga); });
      poe("bahia", "ba", "ba", "Bahia"); poe("estado", "ba", "ba", "Bahia");
      MUN.forEach(function (m) { poe(P.norm(m.rpga).replace(/^rpga d[aeo]s? (rios? )?(d[aeo]s? )?/, ""), "rpga", m.rpga, m.rpga); });
      // nomes que também são palavras comuns só valem depois de "em", "de" ou "para"
      var COMUM = /^(central|saude|una|prado|barra|conde|planalto|queimadas|uruçuca|mansidao|gloria|esplanada|entre rios|agua fria|bonito|canavieiras|cocos|cairu|candeal|sul|norte|nordeste|estado)$/;
      LUG = P.Lugares(ent, { mun: /municip|cidade/, ter: /territ/, reg: /regi/, rpga: /rpga|bacia/ }, VOC); LUG.COMUM = COMUM;
    });
  }
  function membros(l) { return !l || l.t === "ba" ? MUN : l.t === "mun" ? [POR[l.v]] : MUN.filter(function (m) { return m[l.t] === l.v; }); }
  var BA = { t: "ba", v: "ba", nome: "Bahia" };
  function em(l) { return ({ mun: "em ", ba: "na ", reg: "na ", ter: "no ", rpga: "na " }[l.t] || "em ") + l.nome; }

  // ---------- dias à frente (a leitura de datas comum olha para trás) ----------
  var SEM = ["domingo", "segunda", "terca", "quarta", "quinta", "sexta", "sabado"], SEMN = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
  function futuro(s) {
    var h = P.hojeBA(), dow = P.D(h).getUTCDay(), m, S = P.soma, f = function (de, ate, nome, exp) { return { de: de, ate: ate, nome: nome, exp: exp !== false }; };
    if (/depois de amanha/.test(s)) return f(S(h, 2), S(h, 2), "depois de amanhã"); if (/\bamanha\b/.test(s)) return f(S(h, 1), S(h, 1), "amanhã"); if (/\bhoje\b|\bagora\b|esta noite|hoje a (tarde|noite)/.test(s)) return f(h, h, "hoje");
    if (/fim de semana|final de semana/.test(s)) { var sb = (6 - dow + 7) % 7; if (dow === 0) return f(h, h, "domingo, hoje"); return f(S(h, sb), S(h, sb + 1), "fim de semana"); }
    m = s.match(/proxim[oa]s? (\d+|dois|tres|quatro|cinco|seis|sete|dez) dias/); if (m) { var n = +m[1] || { dois: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, dez: 10 }[m[1]]; return f(h, S(h, n - 1), "próximos " + n + " dias"); }
    if (/semana que vem|proxima semana/.test(s)) { var sg = (8 - dow) % 7 || 7; return f(S(h, sg), S(h, sg + 6), "semana que vem"); } if (/(esta|nesta|essa|dessa|nessa|desta|da|na) semana|proximos dias/.test(s)) return f(h, S(h, 6), "próximos 7 dias");
    for (var i = 0; i < 7; i++) if (new RegExp("\\b" + SEM[i] + "\\b").test(s)) { var d = (i - dow + 7) % 7; return f(S(h, d), S(h, d), SEMN[i] + (d ? "" : ", hoje")); }
    m = s.match(/\bdia (\d{1,2})(?: de ([a-z]+))?/); if (m) { var a = +h.slice(0, 4), me = m[2] ? P.MES3.indexOf(m[2].slice(0, 3)) + 1 : +h.slice(5, 7), dd = +m[1]; if (me && dd <= P.dim(a, me)) { var x = P.dt(a, me, dd); if (x < h) { if (m[2]) a++; else { me++; if (me > 12) { me = 1; a++; } } x = P.dt(a, me, Math.min(dd, P.dim(a, me))); if (m[2] && P.dias(h, x) > 45) return null; } if (x >= h) return f(x, x, P.dBR(x)); } }
    return null;
  }

  // ---------- leitura ----------
  function le(txt) {
    var s0 = P.abrev(txt), G = LUG.acha(s0), lug = G.L.filter(function (e) { return e.t !== "mun" && e.t !== "reg" && e.t !== "ba" || !LUG.COMUM.test(e.k) || new RegExp("(^| )(em|de|da|do|no|na|para|municipio|cidade|regiao|oeste|e|prefeitura) " + e.k + "( |$)").test(s0) || s0 === e.k; }), s = lug.length === G.L.length ? G.s : s0;
    if (lug.length !== G.L.length) lug.forEach(function (e) { s = s.replace(e.k, "#"); });
    var notas = [], fut = futuro(s0), T = P.tempos(s, P.hojeBA()), L = P.limite(" " + T.s, "mm|milimetros?|graus|%|por cento|km\\/?h?|focos?|pontos?"); s = L.s.trim();
    if (!lug.length && !ACU.test(s0)) { var p = LUG.parecido(s.replace(/%/g, "")); if (p && p.k.length >= 5 && !/^(rio|serra|santo|santa|sao)$/.test(p.p)) { lug = [p.e]; s = s.replace(p.p, "#"); notas.push("Entendi “" + esc(p.p) + "” como <b>" + esc(p.e.nome) + "</b>."); } }
    var nao = null; if (!lug.length) { var nl = (s + " ").match(/(?:^| )(?:em|no|na) ((?:sao |santa |santo )?[a-z]{4,}(?: [a-z]{3,})?) /); if (nl && !VOC.test(nl[1].split(" ")[0])) nao = nl[1]; }
    var re = function (r) { return r.test(s); }, Q = { txt: txt, s0: s0, s: s, lug: lug, T: T.T, fut: fut, lim: L.lim, top: P.quantos(s), notas: notas, nao: nao };
    Q.max = re(/\bmaior|maxim|record|\bpior|mais (alt|chei|chuv|chov|quent|foco|queim|sec|umid|vent|fri|afetad|atingid)|(chov\w*|queim\w*|quem) mais|\btop\b/); Q.min = re(/\bmenor|minim|mais (baix|vazi|sec|fri)|menos/);
    Q.gr = re(/municip|cidade/) ? "mun" : re(/territ/) ? "ter" : re(/regi(ao|oes)/) ? "reg" : re(/\brpga|bacias?\b/) ? "rpga" : null; Q.onde = re(/\bonde\b|quais|ranking|que lugar|qual (municip|cidade|territ|regi|bacia|rpga)|quant[ao]s (municip|cidade)/);
    Q.quantos = re(/quant[ao]s/); Q.comp = re(/compar|\bou\b|versus|\bvs\b|diferenca/) || lug.length > 1; Q.media = re(/\bmedia|normal|acima|abaixo|esperado|anomal|costum/);
    Q.cont = /^(e|mas|agora|entao|tambem) /.test(s0 + " "); return Q;
  }
  // açude pelo nome ("sobradinho ta com quanto", "miroros")
  var ACU = /\b(pedra do cavalo|miroros|zabumbao|ceraima|cocorobo|apertado|bandeira de melo|jacurici|romulo campos|luiz vieira|estreito|cova da mandioca|joanes|ipitanga|pituacu|santa helena|itaparica|luiz gonzaga|pinhoes|pedras altas|poco do magro|champrao|truvisco|anage|sohen|quice|serrote|gasparino|funil|franca|riacho do paulo|cristalandia|morrinhos)\b/, ACUM = /\b(sobradinho|ponto novo|sao jose do jacuipe|tremedal|pindobacu|adustina|araci|andorinha|anage)\b/;
  function pontua(Q, pag) {
    var p = {}, s = Q.s, s0 = Q.s0; ORD.forEach(function (a) { p[a] = (A[a].v || []).reduce(function (t, x) { return t + (x[0].test(s) || (x[1] >= 5 && x[0].test(s0)) ? x[1] : 0); }, 0); });
    var has = function (r) { return r.test(s0); };
    if (has(ACU) && !has(/\brio|chov|chuva|focos?|seca\b/)) p.reserv += 6; if (has(ACUM) && has(/nivel|cota|volume|chei|vazi|encheu|por cento|%|quanto|sangr|com quant/) && !has(/chov|chuva|focos?|pocos?|outorg|quantos|quantas/)) p.reserv += 7;
    // rios de nome conhecido
    if (has(/\brio (de ondas|branco|grande|corrente|paraguacu|pardo|itapicuru|sao francisco|jacuipe|cachoeira|colonia|preto|formoso|arrojado|das femeas|vaza barris|utinga|gaviao|jequitinhonha|joanes|pojuca)\b|sao francisco/)) p.rios += 3;
    if (has(/velho chico (em|no municipio)\b/)) p.rios += 5; if (has(/velho chico|rio real|rio de contas/) && has(/\b(o|do|no) (velho chico|rio real|rio de contas)|chei[oa]|subi|desc|baix|nivel|vazao|\bcota|sec[oa]\b/)) p.rios += 5;
    if (has(/nivel de alerta/) && !has(/\brios?\b/)) { p.alertas += 3; p.rios = 0; } if (has(/temporal|tempestade/)) p.alertas += 1;
    if (has(/mais (fri[oa]|quent\w)/) && !Q.fut && !has(/\bvai\b/)) p.normais += 2;
    if (Q.T.some(function (t) { return t.k === "per" && t.de > P.hojeBA(); }) && !Q.fut && (p.estacoes || p.previsao)) p.tendencia += 7;
    // desempates (a mesma palavra em assuntos diferentes)
    if (p.reserv >= 6) { p.rios = 0; p.seca = 0; p.estacoes = Math.min(p.estacoes, 2); } if (p.onda) { p.rios = 0; p.mar = 0; } if (p.ceurh) { p.rios = 0; p.solo = 0; if (has(/outorgad/)) p.ceurh += 3; }
    if (has(/\brio de ondas\b/)) p.mar = 0; if (p.solo) { p.seca = 0; p.previsao = 0; if (has(/umidade/)) p.solo += 2; } if (p.vegetacao) p.seca = 0; if (p.ar) { p.previsao = Math.max(0, p.previsao - 3); } if (has(/umidade (relativa )?do ar/)) { p.ar = 0; p.previsao += 5; }
    if (p.fogo) { p.focos = 0; p.alertas = 0; p.previsao = 0; } if (p.focos) { p.previsao = 0; p.seca = 0; } if (p.rios && has(/\b(rio|rios|cota|vazao|nivel)\b/)) { if (has(/alerta|atencao|emergenc|estiagem|sec[oa]/)) { p.rios += 2; p.alertas = 0; p.seca = 0; } p.previsao = 0; }
    if (p.enos) { p.estacoes = p.previsao = p.normais = p.tendencia = 0; } if (p.tendencia) { p.estacoes = p.previsao = p.normais = p.seca = 0; } if (p.satelite) { p.estacoes = 0; }
    if (p.normais >= 6) { p.estacoes = p.previsao = 0; } else if (p.normais) { if (p.estacoes) p.normais = 0; else if (has(/temperatura|quente|fri[oa]\b|calor|umid|esquent|sol\b|vento/)) { p.normais += 4; p.previsao = 0; } else p.normais = 0; }
    if (p.mar) p.previsao = 0; if (p.campo) { p.previsao = 0; p.estacoes = 0; p.solo = 0; } if (p.alertas) { p.previsao = Math.min(p.previsao, 2); if (has(/temporal|tempestade/)) p.estacoes = 0; }
    // o tempo do verbo decide a chuva: passado = medida; futuro = prevista
    var ft = Q.fut && Q.fut.de > P.hojeBA() || p.previsao >= 3 && has(/\bvai\b|chovera|chance/), pas = has(/choveu|choveram|foi|teve|houve|ontem|ultim|passad|sem chuva|nao chove|estac/) || Q.T.some(function (t) { return t.k !== "cal" && t.ate && t.ate < P.hojeBA(); });
    if (p.estacoes && ft && !pas) { p.previsao = Math.max(p.previsao, 4) + 2; p.estacoes = 0; } else if (p.estacoes && pas) { p.estacoes += 3; p.previsao = 0; }
    if (p.previsao && !ft && !p.estacoes && Q.T.some(function (t) { return t.k === "anos" || (t.k === "per" && t.ate < P.soma(P.hojeBA(), -1)); }) && has(/temperatura|quente|frio|calor/)) { p.normais += 3; p.previsao = 0; }
    if (p.previsao && !Q.fut && has(/recorde|ja (fez|registr)|historia/)) p.previsao = 0;
    // "nível" ou "cota" sozinho com um lugar: rio
    if (pag && p[pag] > 0) p[pag] += 2; return p;
  }
  function escolhe(Q, ant, pag) {
    var p = pontua(Q, pag), o = ORD.slice().sort(function (a, b) { return p[b] - p[a]; }), a = o[0]; Q.pontos = p;
    if (!p[a]) return { a: ant && (Q.cont || !Q.lug.length || Q.T.length) ? ant.mod : Q.lug.length ? (Q.fut && Q.lug[0].t === "mun" ? "previsao" : pag && !/^(cidade|inicio)$/.test(pag) && Q.lug.length ? pag : "cidade") : null };
    if (p[o[1]] && p[a] - p[o[1]] < 1) return { a: null, empate: o.filter(function (x) { return p[a] - p[x] < 1 && p[x]; }).slice(0, 3) }; return { a: a };
  }

  // ---------- fora do alcance ----------
  var FORA = [
    [/balneab|(boa|bom|propri\w+|limpa) (pra|para) (o )?banho|agua (esta )?limpa/, "A balneabilidade não está nestes painéis", "Aqui há ondas, marés e temperatura da água. O boletim de balneabilidade é publicado pelo INEMA em outra página.", ["Como está o mar em Salvador hoje?"]],
    [/quem (colocou|botou|causou|tacou|ateou|provocou)|culpad|criminos|multa/, "Os dados não dizem quem causou", "Os satélites mostram onde houve foco de calor, não a causa nem o responsável. Para denunciar, use os canais do INEMA; em caso de fogo, ligue 193.", ["Focos de calor em Lençóis este mês"]],
    [/como (tirar|pedir|solicitar|renovar|faco)|licenc|documento|telefone|contato|endereco|horario de atendimento|inscric|concurso/, "Isso é um serviço, não um dado de tempo e clima", "Procure o serviço no portal do INEMA ou no ba.gov.br. Aqui respondo com os dados dos painéis.", []],
    [/decret\w+ (de )?(emergencia|calamidade)|situacao de emergencia/, "Decretos de emergência não estão nos painéis", "Eles são publicados pela Defesa Civil e pelo Diário Oficial. Aqui há o mapa mensal do Monitor de Secas.", ["Quais municípios estão em seca grave?"]],
    [/seca (vai|deve) (acabar|terminar|piorar|melhorar|continuar)|quando (a |essa )?seca (acaba|termina|vai)/, "Os painéis não preveem o fim da seca", "O Monitor de Secas mostra o que já aconteceu, mês a mês. Para os próximos meses, há a tendência de chuva, com pouca certeza.", ["Como será a chuva nos próximos meses?", "Como está a seca na Bahia?"]],
    [/falta(r|ra)? (de )?agua|racionamento|abastecimento da cidade/, "Os painéis não dizem se vai faltar água", "O abastecimento depende da concessionária. Aqui há o volume dos açudes e a situação de seca.", ["Quais açudes estão abaixo de 30%?", "Situação da seca na Bahia"]]
  ];
  var EX = ["Vai chover amanhã em Jequié?", "Quanto choveu ontem em Barreiras?", "Como está o açude de Mirorós?", "Irecê está em seca?", "Quais rios estão abaixo da cota de estiagem?", "Focos de calor em Barra este ano"];
  function ajuda() { return { titulo: "O que dá para perguntar", frase: "Diga o assunto, o lugar e, se quiser, a data. Respondo sobre previsão, chuva, rios, reservatórios, seca, fogo, campo, vegetação, solo, mar, ar, El Niño e cadastro de usuários de água.", seguir: EX.concat(["Quando plantar milho em Barreiras?", "Maré baixa em Itacaré no sábado", "Quantas outorgas há em Barreiras?"]) }; }

  // ---------- módulos ----------
  var FAB = {}, PR = {};
  function registra(id, f) { FAB[id] = f; }
  var K = { P: P, A: A, TC: TC, dados: dados, esc: esc, nb: nb, em: em, membros: membros, chave: chave, SEMN: SEMN, km: P.km, get MUN() { return MUN; }, get POR() { return POR; }, BA: BA,
    Mai: function (s) { return String(s).replace(/^./, function (c) { return c.toUpperCase(); }); }, pag: function (a, q) { var p = A[a].pag; return (p.charAt(0) === "/" ? p : TC + p) + (q ? (p.indexOf("?") > 0 ? "&" : "?") + q : ""); },
    q: function (o) { return Object.keys(o).filter(function (k) { return o[k] != null; }).map(function (k) { return k + "=" + encodeURIComponent(o[k]); }).join("&"); } };
  function modulo(a) {
    if (a === "estacoes" || a === "rios") return PR[a] = PR[a] || antigo(a).catch(function (e) { delete PR[a]; throw e; });
    return PR[a] = PR[a] || P.script(A[a].arq).then(function () { if (!FAB[a]) throw new Error("módulo " + a); return FAB[a](K); }).catch(function (e) { delete PR[a]; throw e; });
  }
  // os módulos dos painéis Chuva nas estações e Rios, com os dados deles e sem o mapa: as ações viram links para o painel
  function antigo(a) {
    var el = document.createElement("div"), nada = function () { /* sem tela */ };
    var R = a === "estacoes" ? { ramo: "estacoes-dados", pasta: "estacoes/" } : { ramo: "fluvio-dados", pasta: "fluvio/" };
    return Promise.all([P.script(R.pasta + "perguntas.js"), TESTE && TESTE(R.ramo, R.pasta + "info.json") ? json(TESTE(R.ramo, R.pasta + "info.json")) : I.info(R.ramo, R.pasta)]).then(function (r) {
      var INFO = r[1], B = TESTE && TESTE(R.ramo, "") ? TESTE(R.ramo, "") + R.pasta : CDN + (INFO.commit || R.ramo) + "/" + R.pasta, G = {}, pega = function (f) { return G[f] = G[f] || json(B + f).catch(function (e) { delete G[f]; throw e; }); };
      if (a === "estacoes") return pega("estacoes.json").then(function (EST) {
        var PE = {}, AN = {}; EST.forEach(function (e) { PE[e.c] = e; });
        return window.INEMA_PERGUNTAS_CHUVA({ el: el, INFO: INFO, EST: EST, POR: PE, mens: function () { return pega("mensal.json").then(function (j) { return j.est; }); }, idx: function () { return pega("perguntas.json"); },
          anosP: function (l) { return Promise.all(l.map(function (y) { return pega("diario/" + y + ".json").then(function (j) { AN[y] = j; }); })); },
          serie: function (c, de, ate) { var o = [], d = de; while (d <= ate) { var y = +d.slice(0, 4), f = y + "-12-31", x = AN[y] && AN[y].est[c], k = P.dias(y + "-01-01", d), n = P.dias(d, ate < f ? ate : f) + 1; for (var i = 0; i < n; i++) o.push(x && x[k + i] !== undefined ? x[k + i] : null); d = P.soma(d, n); } return o; },
          abre: nada, aplica: nada, explora: nada, baixa: nada });
      });
      return Promise.all([pega("estacoes.json"), pega("perguntas.json"), dados("codigo", "fluvio/cotas_referencia.json")]).then(function (x) {
        var EST = x[0], IX = x[1], REF = x[2].estacoes || {}, SIT = { emergencia: "Acima da cota de emergência", alerta: "Acima da cota de alerta", atencao: "Acima da cota de atenção", normal: "Nível normal", seca: "Abaixo da cota de estiagem", semref: "Sem cota de referência", semdado: "Sem dado nas últimas 48 h" }, HI = {};
        Object.keys(SIT).forEach(function (k) { SIT[k] = { r: SIT[k] }; });
        var tc = function (s) { return !s ? s : String(s).toLowerCase().replace(/(^|[\s\-\/(])([a-zà-ú])/g, function (m, p, b) { return p + b.toUpperCase(); }).replace(/ (D[aeo]s?|E|Ou|Em|No|Na|Nos|Nas) /g, function (m) { return m.toLowerCase(); }).replace(/\b(Uhe|Pch|Cgh|Ute)\b/g, function (m) { return m.toUpperCase(); }).replace(/\bCatole\b/g, "Catolé"); };
        var idade = function (t) { return t ? (Date.now() - new Date(t + ":00-03:00").getTime()) / 36e5 : 1e9; };
        var sv = function (v, c) { var r = REF[c]; return v == null ? "semdado" : !r ? "semref" : r.emergencia != null && v >= r.emergencia ? "emergencia" : r.alerta != null && v >= r.alerta ? "alerta" : r.atencao != null && v >= r.atencao ? "atencao" : r.estiagem != null && v < r.estiagem ? "seca" : "normal"; };
        EST.forEach(function (e) { e.n = tc(e.n) || e.c; e.rio = tc(e.rio); e.mun = tc(e.mun); e.sit = e.cota == null || idade(e.t) > 48 ? "semdado" : sv(e.cota, e.c); var l = (IX.loc || {})[e.c] || []; e.rpga = l[0] || null; e.sbs = l[1] || []; });
        var abre = function (b) { var o = {}; if (!Array.isArray(b)) return b || {}; b.forEach(function (z) { var t = Date.parse(z[0] + "T12:00:00Z"); z[1].forEach(function (v, i) { if (v != null) o[new Date(t + i * 864e5).toISOString().slice(0, 10)] = v; }); }); return o; };
        return window.INEMA_PERGUNTAS_RIOS({ el: el, INFO: INFO, REF: REF, SIT: SIT, EST: function () { return EST; }, idadeH: idade, sitValor: sv, idx: function () { return Promise.resolve(IX); },
          hist: function (c) {
            return HI[c] = HI[c] || Promise.all([pega("hist/" + c + ".json").catch(function () { return {}; }), pega("serie/" + c + ".json").catch(function () { return null; })]).then(function (q) {
              var h = { diario: abre(q[0].diario), vazao: abre(q[0].vazao) }, s = q[1], d = {}; if (!s) return h; var t0 = new Date(s.t0 + ":00-03:00").getTime();
              s.cota.forEach(function (v, i) { var k = new Date(t0 + i * 36e5 - 3 * 36e5).toISOString().slice(0, 10), z = d[k] = d[k] || [0, 0, 0, 0], w = (s.vazao || [])[i]; if (v != null) { z[0] += v; z[1]++; } if (w != null) { z[2] += w; z[3]++; } });
              Object.keys(d).forEach(function (k) { var z = d[k]; if (h.diario[k] == null && z[1] >= 2) h.diario[k] = Math.round(10 * z[0] / z[1]) / 10; if (h.vazao[k] == null && z[3] >= 2) h.vazao[k] = Math.round(100 * z[2] / z[3]) / 100; }); return h;
            });
          }, abre: nada, filtra: nada, data: nada, prev: nada, baixa: nada });
      });
    }).then(function (C) { return function (Q) { return C.responde(Q.txtX || Q.s0, Q.ant && Q.ant.mod === a ? Q.ant.q : null); }; });
  }

  // ---------- resposta ----------
  function acaba(R, a, Q, opc) {
    var local = opc.local && opc.local.id === a, m = A[a];
    if (R.Q || !R.fonte && R.titulo && !/^(Não entendi|Previsão$|Outro painel)/.test(R.titulo)) R.fonte = R.fonte || { nome: m.nome, tipo: m.tipo };
    if (!local && (a === "estacoes" || a === "rios")) {
      var t = Q.txtX || Q.s0; R.acoes = R.Q ? [{ t: "Abrir em " + m.nome, url: K.pag(a, "pergunta=" + encodeURIComponent(t)) }] : [];
      if (R.tab) R.tab.lin.forEach(function (l) { (l.c || l).forEach(function (c) { if (c && c.est) { c.url = K.pag(a, "estacao=" + encodeURIComponent(c.est)); delete c.est; } }); });
    }
    R.tambem = R.tambem || (R.Q && Q.lug.length < 2 ? ({ estacoes: [["satelite", "satélite"], ["previsao", "previsão"]], satelite: [["estacoes", "estações"]], previsao: [["alertas", "alertas"], ["estacoes", "chuva medida"]], reserv: [["rios", "rios"]], seca: [["satelite", "chuva por satélite"], ["solo", "umidade do solo"]] }[a] || []) : []).map(function (x) {
      var l = (Q.lug[0] || {}).nome, w = l && Q.lug[0].t !== "ba" ? " em " + l.replace(/^(região|território) /, "") : ""; return { m: x[0], t: K.Mai(x[1]), q: { satelite: "Chuva por satélite" + w, previsao: "Previsão" + w, estacoes: "Quanto choveu" + w, alertas: "Alertas" + w, rios: "Rios" + w, solo: "Umidade do solo" + w }[x[0]] }; });
    R.Q = R.Q ? { mod: a, q: R.Q.mod ? null : R.Q, lug: Q.lug, T: Q.T, fut: Q.fut, i: R.i || Q.i, txt: Q.txt } : null; return R;
  }
  // continuação: completa lugar e período com os da pergunta anterior
  function herda(Q, ant, a) {
    if (!ant) return; var novo = ant.mod !== a;
    if (!Q.lug.length && ant.lug && ant.lug.length) { Q.lug = ant.lug; Q.herdou = true; } if (!Q.T.length && !Q.fut && ant.T) { Q.T = ant.T; Q.fut = ant.fut; }
    Q.ant = ant; if (novo && (a === "estacoes" || a === "rios")) Q.txtX = Q.s0.replace(/^(e|mas|agora|entao|tambem) /, "") + (Q.herdou && Q.lug[0].t !== "ba" ? " em " + Q.lug[0].nome.replace(/^(região|território) /, "") : "") + (Q.T.length && Q.T === ant.T && Q.T[0].nome ? " em " + Q.T[0].nome.replace(/\(.*\)/, "") : "");
  }
  // campo restrito a um assunto (página do CEURH, que é de outro setor): o que for de tempo e clima é recusado
  var SO = { ceurh: { forte: /outorg|\bceurh\b|\bcnarh\b|cadastr|registr|usuari|\bcapta|\bpocos?\b|dispens|insignific|finalidade/, fraco: /irrig|abastec|industri|consumo humano|animal|\bgado\b|pecuar|miner|\bareia|aquicult|peixe|esgot|vencid|subterr|interferenc|\brpga/, fora: /chov|chuv|temperatura|\bcalor|\bfrio|\bseca\b|focos?\b|incendi|queimad|previs|\bnivel|alerta|umidade|\bmares?\b|\bonda|\brios?\b|vazao|\bacude|reservat|barrage|el nin|\bsolo\b|plant/,
    titulo: "Pergunte sobre o cadastro de usuários de água", dica: "Ex.: quantas outorgas há em Barreiras?", pag: "/inema/ceurh", seguir: ["Quantas outorgas há em Barreiras?", "Onde há mais poços cadastrados?", "Quais municípios têm mais registros de irrigação?"],
    ajuda: [["Um lugar", ["Quantas outorgas há em Barreiras?", "Quantos poços há em Irecê?", "Registros de irrigação na região Oeste", "Outorgas vencidas em Juazeiro"]], ["Comparar", ["Onde há mais poços cadastrados?", "Quais municípios têm mais registros de irrigação?", "Qual RPGA tem mais registros?"]]],
    nota: "Respostas automáticas, por regras, só com os totais do cadastro, sem inteligência artificial. Não informa nomes, documentos nem localização de usuários." } };
  function soUm(txt, ant, id) {
    var S = SO[id], Q = le(txt), s = Q.s0; ant = ant && ant.mod === id ? ant : null;
    if (/^(ajuda|o que (eu |voce )?(posso|da para|da pra|consigo|sabe|pode|responde).*)$/.test(s)) return { titulo: "O que dá para perguntar", frase: "Quantos registros há num município, território, região ou RPGA, por finalidade, poços ou prazo vencido, e onde há mais.", seguir: S.seguir };
    if (/como (tirar|pedir|solicitar|renovar|faco)|documento|telefone|contato|endereco|inscric/.test(s)) return { titulo: "Isso é um serviço, não um dado do cadastro", frase: "Procure o serviço no portal do INEMA ou no ba.gov.br. Aqui respondo só com os totais do cadastro.", seguir: S.seguir };
    var pess = /\bquem\b|\bnomes?\b|\bcpf\b|cnpj|fazenda|\bdono|proprietari|empresa|vizinho|perto de mim/.test(s), ok = S.forte.test(s) || pess || (S.fraco.test(s) && !S.fora.test(s)) || (!S.fora.test(s) && (Q.lug.length && ((ant && Q.cont) || !Q.s.replace(/#|\b(e|em|no|na|de|do|da|o|a|municipio|cidade)\b/g, "").trim())));
    if (!ok) return Q.nao && ant ? { titulo: "Lugar não encontrado", destaque: "Não achei “" + esc(Q.nao) + "”", frase: "Confira o nome do município, território, região ou RPGA.", seguir: S.seguir } : { titulo: "Fora deste painel", destaque: "Aqui respondo só sobre o cadastro de usuários de água", frase: "Pergunte por outorgas, poços, finalidades ou prazos, com o município, o território, a região ou a RPGA.", seguir: S.seguir };
    if (Q.nao && !Q.lug.length) return { titulo: "Lugar não encontrado", destaque: "Não achei “" + esc(Q.nao) + "”", frase: "Confira o nome do município, território, região ou RPGA.", seguir: S.seguir };
    if (ant && (Q.cont || !S.forte.test(s))) { herda(Q, ant, id); if (Q.cont && !S.forte.test(s) && !S.fraco.test(s)) Q.s0 += " " + P.norm(ant.txt).replace(/\b(onde|quais|qual)\b/g, ""); }
    return modulo(id).then(function (f) { return f(Q); }).then(function (R) { R.notas = Q.notas.concat(R.notas || []); R = acaba(R, id, Q, {}); R.tambem = []; var l = Q.lug[0]; R.acoes = !pess && l && l.t === "mun" ? [{ t: "Filtrar o painel por " + l.nome, url: K.pag(id, K.q({ mun: l.nome })) }] : []; return R; });
  }
  function responde(txt, ant, mod, opc) {
    opc = opc || {}; if (opc.so && SO[opc.so]) return prepara().then(function () { return soUm(txt, ant, opc.so); }); ant = ant && ant.mod ? ant : null;
    return prepara().then(function () {
      var Q = le(txt), pag = opc.pagina && A[opc.pagina] ? opc.pagina : null, i;
      if (/^(ajuda|o que (eu |voce )?(posso|da para|da pra|consigo|sabe|pode|responde).*)$/.test(Q.s0)) return ajuda();
      for (i = 0; i < FORA.length && !mod; i++) if (FORA[i][0].test(Q.s0)) return { titulo: "Fora destes painéis", destaque: FORA[i][1], frase: FORA[i][2], seguir: FORA[i][3] };
      var e = mod && A[mod] ? { a: mod } : escolhe(Q, ant, pag);
      if (!e.a && e.empate) return { titulo: "Sobre qual assunto?", frase: "A pergunta serve a mais de um painel.", opcoes: e.empate.map(function (x) { return { t: A[x].nome + " (" + A[x].tipo + ")", q: txt, m: x }; }) };
      // "chuva em Barreiras", sem tempo nenhum: medida, por satélite ou prevista
      if (!mod && e.a === "estacoes" && !pag && !ant && !Q.T.length && !Q.fut && Q.pontos.estacoes <= 3 && /^(a |as )?(chuvas?|precipitacao)( (em|no|na|de|do|da))? ?#?$/.test(Q.s.replace(/\s+/g, " ").trim()) && Q.lug.length) {
        var w = Q.lug[0].nome.replace(/^(região|território) /, ""); return { titulo: "Chuva em " + w, frase: "Qual chuva você quer ver?", opcoes: [{ t: "Quanto choveu (medido nas estações)", q: "Quanto choveu em " + w + " este mês?", m: "estacoes" }, { t: "Quanto choveu (estimado por satélite)", q: "Chuva por satélite em " + w, m: "satelite" }, { t: "Vai chover? (previsão)", q: "Vai chover em " + w + "?", m: "previsao" }] };
      }
      // o nome é do município e do lago; e "seco" sozinho serve a três painéis
      if (!mod && !pag && !ant && Q.lug.length === 1 && Q.lug[0].v === "sobradinho" && e.a === "cidade") return { titulo: "Sobradinho", frase: "O lago ou a cidade?", opcoes: [{ t: "Reservatório de Sobradinho", q: "Como está o lago de Sobradinho?", m: "reserv" }, { t: "Cidade de Sobradinho", q: "Como está o município de Sobradinho?", m: "cidade" }] };
      if (!mod && !pag && (!e.a || e.a === "cidade") && /\bsec[oa]\b/.test(Q.s0) && !Q.cont) { var lg = Q.lug.length ? " em " + Q.lug[0].nome.replace(/^(região|território) /, "") : " na Bahia"; return { titulo: "Seco em que sentido?", frase: "Há mais de um painel sobre isso.", opcoes: [{ t: "Situação da seca (mapa mensal)", q: "Como está a seca" + lg + "?", m: "seca" }, { t: "Dias sem chuva", q: Q.lug.length && Q.lug[0].t === "mun" ? "Há quantos dias não chove" + lg + "?" : "Onde está há mais dias sem chover?", m: "estacoes" }, { t: "Umidade do solo", q: "Umidade do solo" + lg, m: "solo" }] }; }
      if (!e.a) return Q.nao ? { titulo: "Lugar não encontrado", destaque: "Não achei “" + esc(Q.nao) + "”", frase: "Confira o nome. Entendo município, território, região e RPGA da Bahia.", seguir: EX.slice(0, 3) } : { titulo: "Não entendi a pergunta", frase: "Diga o assunto, o lugar e, se quiser, a data. Por exemplo:", seguir: EX };
      var a = e.a; if (Q.cont || (ant && !Q.lug.length && ant.mod === a)) herda(Q, ant, a); else Q.ant = null;
      if (Q.nao && !Q.lug.length && a !== "rios" && a !== "reserv" && a !== "estacoes" && a !== "onda" && a !== "mar" && a !== "ar") return { titulo: "Lugar não encontrado", destaque: "Não achei “" + esc(Q.nao) + "”", frase: "Confira o nome. Entendo município, território, região e RPGA da Bahia.", seguir: EX.slice(0, 3) };
      if (opc.local && opc.local.id === a) return Promise.resolve(opc.local.responde(Q.txtX || Q.s0, ant && ant.mod === a ? ant.q : null)).then(function (R) { return acaba(R, a, Q, opc); });
      return modulo(a).then(function (f) { return f(Q); }).then(function (R) { if (Q.notas.length && a !== "estacoes" && a !== "rios") R.notas = Q.notas.concat(R.notas || []); return acaba(R, a, Q, opc); }, function (er) { if (window.console) console.error(er); return { titulo: A[a].nome, destaque: "Os dados não carregaram agora", frase: "Isso não quer dizer que esteja tudo normal: só não consegui ler os dados. Tente de novo ou abra o painel.", acoes: [{ t: "Abrir " + A[a].nome, url: K.pag(a) }] }; });
    });
  }

  // ---------- caixa em qualquer página ----------
  var EXP = { rios: ["Como está o Rio São Francisco?", "Quais rios estão abaixo da cota de estiagem?"], estacoes: ["Onde mais choveu este mês?", "Há quantos dias não chove em Juazeiro?"], reserv: ["Quais açudes estão abaixo de 30%?", "Como está o lago de Sobradinho?"], seca: ["Desde quando Irecê está em seca?", "Quantos municípios estão em seca grave?"], satelite: ["Quanto choveu por satélite em Uauá em 1985?", "Ano mais seco no Oeste, por satélite"], focos: ["Qual município teve mais focos este ano?", "Focos em Barra em setembro"], fogo: ["Risco de fogo amanhã em Lençóis"], previsao: ["Vai chover amanhã em Jequié?", "Onde vai fazer mais calor amanhã?"], alertas: ["Quais municípios estão em alerta hoje?", "Tem alerta em Ilhéus?"], vegetacao: ["Como está a vegetação em Ipirá?"], campo: ["Quando plantar milho em Barreiras?", "Dá para pulverizar hoje em Barreiras?"], mar: ["Maré baixa em Itacaré no sábado", "Como está o mar em Ilhéus?"], ar: ["Como está o ar em Camaçari?"], solo: ["O solo está seco em Seabra?"], normais: ["Mês mais frio em Vitória da Conquista"], tendencia: ["Como será a chuva nos próximos meses?"], enos: ["Estamos em El Niño?"], onda: ["Quando a cheia chega em Barra?"], ceurh: ["Quantas outorgas há em Barreiras?", "Onde há mais poços cadastrados?", "Quais municípios têm mais registros de irrigação?"] };
  function monta(el, opc) {
    opc = opc || {}; var S = opc.so && SO[opc.so]; if (S) return P.caixa({ el: el, titulo: S.titulo, dica: S.dica, exemplos: S.seguir.concat(["Outorgas vencidas em Juazeiro"]), ajuda: S.ajuda, nota: S.nota, responde: function (t, ant) { return responde(t, ant, null, { so: opc.so }); }, baixa: function (nome, lin) { I.csv(nome, lin); }, arquivo: "cadastro", abre: function () { /* sem uso */ }, link: function (t) { return location.origin + S.pag + "?pergunta=" + encodeURIComponent(t); } });
    var pag = opc.pagina && A[opc.pagina] ? opc.pagina : null, ex = (EXP[pag] || []).concat(EX.filter(function (q) { return !pag || pontuaRapido(q) !== pag; })).slice(0, 5);
    return P.caixa({ el: el, titulo: opc.titulo || "Pergunte sobre tempo, chuva, rios e seca", dica: opc.dica || "Ex.: quanto choveu em Barreiras ontem?", exemplos: ex, ajuda: AJUDA, nota: "Respostas automáticas, por regras, com os dados dos painéis, sem inteligência artificial. Não é atendimento nem aviso oficial. Em emergência, ligue 199 (Defesa Civil) ou 193 (Bombeiros).",
      responde: function (t, ant, mod) { return responde(t, ant, mod, { pagina: pag }); }, baixa: function (nome, lin) { I.csv(nome, lin); }, arquivo: "resposta", url: opc.url, abre: function () { /* os lugares viram links */ }, link: function (t) { return location.origin + "/inema/tempo-e-clima?q=" + encodeURIComponent(t); } });
  }
  function pontuaRapido(q) { var m = { "Vai chover amanhã em Jequié?": "previsao", "Quanto choveu ontem em Barreiras?": "estacoes", "Como está o açude de Mirorós?": "reserv", "Irecê está em seca?": "seca", "Quais rios estão abaixo da cota de estiagem?": "rios", "Focos de calor em Barra este ano": "focos" }; return m[q]; }
  var AJUDA = [["Sua cidade e a previsão", ["Como está Irecê?", "Vai chover amanhã em Jequié?", "Previsão para o fim de semana em Porto Seguro", "Onde vai fazer mais calor amanhã?", "Quais municípios estão em alerta hoje?"]], ["Chuva", ["Quanto choveu ontem em Barreiras?", "Maior chuva em um mês em Ilhéus", "Quais estações de Seabra têm dados em janeiro de 2014?", "Quanto choveu por satélite em Uauá em 1985?"]],
    ["Rios e reservatórios", ["Qual o nível do rio em Ibotirama?", "Quais rios estão abaixo da cota de estiagem?", "Como está o lago de Sobradinho?", "Quais açudes estão abaixo de 30%?", "Quando a cheia chega em Barra?"]], ["Seca e fogo", ["Desde quando Irecê está em seca?", "Quantas pessoas vivem em área de seca?", "Qual município teve mais focos este ano?", "Risco de fogo amanhã em Lençóis"]],
    ["Campo e solo", ["Quando plantar milho em Barreiras?", "Dá para pulverizar hoje em Barreiras?", "O solo está seco em Seabra?", "Como está a vegetação em Ipirá?"]], ["Clima, mar, ar e cadastro", ["Estamos em El Niño?", "Como será a chuva nos próximos meses?", "Mês mais frio em Vitória da Conquista", "Maré baixa em Itacaré no sábado", "Como está o ar em Camaçari?", "Quantas outorgas há em Barreiras?"]]];
  window.INEMA_CAMPO = { registra: registra, responde: responde, monta: monta, ASSUNTOS: A, le: function (t) { return prepara().then(function () { return le(t); }); }, assunto: function (t, ant, pag) { return prepara().then(function () { var Q = le(t); for (var i = 0; i < FORA.length; i++) if (FORA[i][0].test(Q.s0)) return "fora"; var e = escolhe(Q, ant, pag); return e.a || (e.empate ? "empate:" + e.empate.join() : "nada"); }); } };
})();
