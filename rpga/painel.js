/* INEMA · Ficha integrada por RPGA (Regiões de Planejamento e Gestão das Águas)
   Página: /inema/tempo-e-clima/ficha-por-rpga — corpo: <div id="inema-rpga"></div> + comum/inema.js + este arquivo.
   Dados: rpga/resumo.json (rpga/gerar_rpga.py, junto com a previsão): para cada RPGA, a previsão de 7 dias, a chuva
   do último mês, os rios, a seca, a vegetação, o risco de fogo, a área queimada, a umidade do solo e a tendência de chuva. Mapa: estacoes/camadas/rpga.json.
   Cada cartão leva ao painel completo do assunto. */
(function () {
  var RAIZ = document.getElementById("inema-rpga");
  if (!RAIZ || RAIZ.getAttribute("data-ok")) return;
  RAIZ.setAttribute("data-ok", "1");
  var REPO = "aldirioalmeida-cpu/previsao-municipios-ba";
  var BASE = RAIZ.getAttribute("data-base") || ("https://cdn.jsdelivr.net/gh/" + REPO + "@main/");
  var LOCAL = RAIZ.getAttribute("data-dados");          // teste: endereço de um resumo.json local
  var TC = "/inema/tempo-e-clima/";
  var I = window.INEMA || {};
  var COR = I.COR || { pri: "#0b4f8a", txt: "#1d2733", txt2: "#5b6773", borda: "#d7dee6", fundo: "#f5f7fa", ok: "#2e7d32", atencao: "#ffd400", alerta: "#ff8c00", perigo: "#d7191c", semdado: "#eef2f5" };

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function num(x, c) { return x == null || isNaN(x) ? "–" : Number(x).toLocaleString("pt-BR", { minimumFractionDigits: c || 0, maximumFractionDigits: c || 0 }); }
  function json(u) { return I.json ? I.json(u) : fetch(u).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }); }
  function dataBR(s) { if (!s) return ""; var p = s.slice(0, 10).split("-"); return p[2] + "/" + p[1] + "/" + p[0]; }
  var MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  function mesBR(s) { if (!s) return ""; var p = s.split("-"); return MESES[+p[1] - 1] + " de " + p[0]; }
  function curto(nome) { return String(nome || "").replace(/^RPGA d(o|a|os|as) /, ""); }

  // ------------------------------------------------------------ indicadores do mapa (cores: paleta única + escalas de dados)
  var SECA_COR = ["#dfeee0", "#ffff00", "#fcd37f", "#ffaa00", "#e60000", "#730000"];
  var SECA_NOME = ["Sem seca", "S0 · fraca", "S1 · moderada", "S2 · grave", "S3 · extrema", "S4 · excepcional"];
  var FOGO_COR = [COR.ok, COR.atencao, COR.alerta, COR.perigo, "#7a0019"];
  var IND = [
    { id: "seca", nome: "Seca agora",
      cl: function (f) { if (!f.seca) return null; var p = f.seca, k = 0; for (var i = 1; i < 6; i++) if (p[i] >= 20) k = i; return k; },
      cores: SECA_COR, nomes: SECA_NOME, nota: "Pior classe do Monitor de Secas que cobre ao menos 20% da área." },
    { id: "chuva", nome: "Chuva do último mês fechado",
      cl: function (f) { var a = f.chuva && f.chuva.anom; return a == null ? null : a <= -50 ? 0 : a <= -20 ? 1 : a < 20 ? 2 : a < 50 ? 3 : 4; },
      cores: ["#8c510a", "#d8b365", "#f2efe6", "#5ab4ac", "#01665e"],
      nomes: ["50% ou mais abaixo", "20 a 50% abaixo", "perto da normal", "20 a 50% acima", "50% ou mais acima"], nota: "Comparação com a normal 1991–2020 do mesmo mês (CHIRPS). O CHIRPS final de um mês sai por volta da terceira semana do mês seguinte." },
    { id: "rios", nome: "Rios",
      cl: function (f) { var r = f.rios; if (!r || !r.n) return null; var c = r.classes || {}, b = (c.abaixo || 0) + (c.muito_abaixo || 0), t = 0; for (var k in c) t += c[k]; if (!t) return null; var q = b / t; return q < .25 ? 0 : q < .5 ? 1 : q < .75 ? 2 : 3; },
      cores: [COR.ok, COR.atencao, COR.alerta, COR.perigo],
      nomes: ["menos de 25% das estações abaixo do normal", "25 a 50% abaixo do normal", "50 a 75% abaixo do normal", "75% ou mais abaixo do normal"],
      nota: "Estações com leitura nos últimos 3 dias; abaixo do normal = nível abaixo do percentil 25 do mês." },
    { id: "fogo", nome: "Chance de foco de calor (7 dias)",
      cl: function (f) { return f.fogo ? f.fogo.max7 : null; }, cores: FOGO_COR, nomes: ["Baixo", "Moderado", "Alto", "Muito alto", "Extremo"],
      nota: "Maior chance, em algum município da RPGA, de o satélite detectar foco de calor nos próximos 7 dias. Não mede o perigo do tempo para o fogo." },
    { id: "tend", nome: "Tendência de chuva",
      cl: function (f) { var t = f.tend && (f.tend[HZ] || null); if (!t) return null; if (semSinal(HZ)) return 3; return t.pb >= 40 && t.pb > t.pa ? 0 : t.pa >= 40 && t.pa > t.pb ? 2 : 1; },
      cores: ["#c98b3f", "#e4e7eb", "#3f8fc9", "#76818c"], nomes: ["mais chance abaixo da média", "sem tendência clara", "mais chance acima da média", "sem sinal confiável: use a média histórica"],
      nota: "Probabilidades dos modelos NMME, média das células da RPGA. Sem sinal confiável: naquele período, os acertos do modelo no estado não passam do que a sorte daria." },
    { id: "chuva7", nome: "Chuva dos últimos 7 dias",
      cl: function (f) { var x = f.merge && f.merge.d7; return x == null ? null : x < 1 ? 0 : x < 10 ? 1 : x < 25 ? 2 : x < 50 ? 3 : x < 100 ? 4 : 5; },
      cores: ["#f3efe2", "#d4e6f3", "#a3cbe6", "#64a5d3", "#2a78bd", "#0b4f8a"], nomes: ["menos de 1 mm", "1 a 10 mm", "10 a 25 mm", "25 a 50 mm", "50 a 100 mm", "100 mm ou mais"],
      nota: "Média da RPGA, do MERGE (INPE): satélite corrigido com pluviômetros." },
    { id: "solo", nome: "Umidade do solo", cl: function (f) { var s = f.solo && f.solo.raiz; return s ? clSolo(s[0]) : null; },
      cores: ["#7a0000", "#c22f1a", "#e8743b", "#f5b169", "#fbe2ae", "#e9edf0", "#9cc7e6", "#2a78bd"],
      nomes: ["Excepcionalmente seco", "Extremamente seco", "Muito seco", "Seco", "Um pouco seco", "Perto do normal", "Úmido", "Muito úmido"],
      nota: "Zona das raízes (primeiro metro), pelo percentil médio da RPGA. Compara com a mesma época do ano de 1948 a 2014. Modelo da NASA com o satélite GRACE-FO, não medição em campo." },
    { id: "queima", nome: "Área queimada no ano", cl: function (f) { var q = f.queima; return !q ? null : q.ano < .05 ? 0 : q.pct < .1 ? 1 : q.pct < .5 ? 2 : q.pct < 2 ? 3 : q.pct < 5 ? 4 : 5; },
      cores: ["#ffffff", "#f7cdb5", "#ec9870", "#cf6239", "#983517", "#531606"], nomes: ["nenhuma detectada", "menos de 0,1% da RPGA", "0,1 a 0,5%", "0,5 a 2%", "2 a 5%", "5% ou mais"],
      nota: "Parte da área que queimou no ano, até o último mês publicado pelo MapBiomas. Inclui queima autorizada." }
  ];
  function clSolo(x) { return x < 2 ? 0 : x < 5 ? 1 : x < 10 ? 2 : x < 20 ? 3 : x < 30 ? 4 : x < 70 ? 5 : x < 90 ? 6 : 7; }
  function por(id) { return IND.filter(function (x) { return x.id === id; })[0]; }
  function ha(x) { return x < .05 ? "0 ha" : num(x, x < 10 ? 1 : 0) + " ha"; }
  function pq(q) { return q.ano < .05 ? "0" : q.pct < .1 ? "menos de 0,1" : num(q.pct, q.pct < 10 ? 1 : 0); }
  function perQ(mes) { var a = mes.slice(0, 4), n = +mes.slice(5); return n === 12 ? "em " + a : n === 1 ? "em janeiro de " + a : "de janeiro a " + MESES[n - 1] + " de " + a; }
  var HZ = "t1";
  function semSinal(id) { var z = (R && R.fontes && R.fontes.tend && R.fontes.tend.horizontes) || []; return z.some(function (h) { return h.id === id && h.sinal === false; }); }

  // ------------------------------------------------------------ estilo
  var st = document.createElement("style");
  st.textContent = [
    "#inema-rpga{font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:" + COR.txt + ";font-size:16px;line-height:1.5;max-width:1200px;margin:0 auto}",
    "#inema-rpga *{box-sizing:border-box}",
    "#inema-rpga .rp-ind{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}",
    "#inema-rpga .rp-ind button{border:1px solid " + COR.borda + ";background:#fff;color:" + COR.txt + ";border-radius:999px;padding:6px 14px;font-size:15px;cursor:pointer;min-height:36px}",
    "#inema-rpga .rp-ind button[aria-pressed=true]{background:" + COR.pri + ";border-color:" + COR.pri + ";color:#fff;font-weight:600}",
    "#inema-rpga .rp-grade{display:grid;grid-template-columns:minmax(280px,5fr) 7fr;gap:16px;align-items:start}",
    "@media (max-width:860px){#inema-rpga .rp-grade{grid-template-columns:1fr}}",
    "#inema-rpga .rp-mapa{background:" + COR.fundo + ";border:1px solid " + COR.borda + ";border-radius:12px;padding:8px}",
    "#inema-rpga .rp-mapa svg{width:100%;height:auto;display:block}",
    "#inema-rpga .rp-mapa path{stroke:#fff;stroke-width:.9;cursor:pointer;vector-effect:non-scaling-stroke}",
    "#inema-rpga .rp-mapa path:hover{stroke:" + COR.txt + ";stroke-width:1.6}",
    "#inema-rpga .rp-mapa path:focus{outline:none;stroke:#000;stroke-width:2.6}",
    "#inema-rpga .rp-mapa path.rp-sel{stroke:#000;stroke-width:2.6}",
    "#inema-rpga .rp-leg{display:flex;flex-direction:column;gap:3px;margin:8px 4px 2px;font-size:14px}",
    "#inema-rpga .rp-leg span{display:inline-block;width:16px;height:12px;border-radius:3px;margin-right:6px;vertical-align:-1px;border:1px solid rgba(0,0,0,.15)}",
    "#inema-rpga .rp-leg small{color:" + COR.txt2 + ";font-size:13px;margin-top:4px}",
    "#inema-rpga .rp-esc{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:0 0 10px}",
    "#inema-rpga .rp-esc select{font-size:15px;padding:4px 8px;border:1px solid " + COR.borda + ";border-radius:8px;min-height:38px;max-width:100%}",
    "#inema-rpga .rp-cab h3{font-size:1.3rem;margin:0 0 2px;color:" + COR.txt + "}",
    "#inema-rpga .rp-cab p{margin:0 0 12px;color:" + COR.txt2 + ";font-size:15px}",
    "#inema-rpga .rp-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px}",
    "#inema-rpga .rp-card{border:1px solid " + COR.borda + ";border-radius:12px;padding:12px 14px;background:#fff;display:flex;flex-direction:column;gap:4px}",
    "#inema-rpga .rp-card h4{margin:0;font-size:15px;color:" + COR.txt2 + ";font-weight:600;text-transform:none}",
    "#inema-rpga .rp-v{font-size:1.5rem;font-weight:700;line-height:1.2}",
    "#inema-rpga .rp-d{font-size:14px;color:" + COR.txt + "}",
    "#inema-rpga .rp-card a{margin-top:auto;padding-top:4px;font-size:14px;color:" + COR.pri + ";font-weight:600;text-decoration:none}",
    "#inema-rpga .rp-card a:hover{text-decoration:underline}",
    "#inema-rpga .rp-barra{display:flex;height:12px;border-radius:6px;overflow:hidden;margin:4px 0;border:1px solid rgba(0,0,0,.08)}",
    "#inema-rpga .rp-chip{display:inline-block;padding:1px 8px;border-radius:999px;font-size:13px;font-weight:600}",
    "#inema-rpga .rp-mun{margin:12px 0 0;font-size:14px;color:" + COR.txt2 + "}",
    "#inema-rpga .rp-mun summary{cursor:pointer;color:" + COR.pri + ";font-weight:600}",
    "#inema-rpga .rp-tab{width:100%;border-collapse:collapse;font-size:14px;margin-top:14px}",
    "#inema-rpga .rp-tab th,#inema-rpga .rp-tab td{border-bottom:1px solid " + COR.borda + ";padding:6px 8px;text-align:left}",
    "#inema-rpga .rp-tab th{background:" + COR.fundo + "}",
    "#inema-rpga .rp-tab td.n{text-align:right;font-variant-numeric:tabular-nums}",
    "#inema-rpga .rp-tab tr{cursor:pointer}#inema-rpga .rp-tab tr:hover td{background:#f0f5fa}"
  ].join("\n");
  document.head.appendChild(st);

  // ------------------------------------------------------------ carga
  var R = null, CAM = null, SEL = null, IN = IND[0];
  function carregando() {
    RAIZ.innerHTML = "";
    if (I.carregando) I.carregando(RAIZ, "Carregando a ficha das RPGA…");
    else RAIZ.innerHTML = "<p class='inema-carregando'>Carregando a ficha das RPGA…</p>";
  }
  function carregar() {
    carregando();
    var pr = LOCAL ? json(LOCAL) : I.dados ? I.dados("dados-previsao", "rpga/resumo.json") : json(BASE + "rpga/resumo.json");
    Promise.all([pr, json(BASE + "estacoes/camadas/rpga.json")]).then(function (v) {
      R = v[0]; CAM = v[1];
      var h = (location.hash.match(/rpga=([^&]+)/) || [])[1];
      try { SEL = h ? decodeURIComponent(h) : null; } catch (e) { SEL = null; }
      if (!R.rpga.some(function (f) { return f.nome === SEL; })) SEL = null;
      if (!SEL) SEL = (R.rpga.filter(function (f) { return f.codigo === "X"; })[0] || R.rpga[0]).nome;
      montar();
    }).catch(function (e) {
      RAIZ.innerHTML = "";
      if (I.erro) I.erro(RAIZ, "Não foi possível carregar a ficha das RPGA (" + e.message + ").", carregar);
      else RAIZ.innerHTML = "<p class='inema-erro'>Não foi possível carregar a ficha das RPGA (" + esc(e.message) + "). Recarregue a página.</p>";
    });
  }

  function ficha(nome) { for (var i = 0; i < R.rpga.length; i++) if (R.rpga[i].nome === nome) return R.rpga[i]; return null; }

  // ------------------------------------------------------------ mapa SVG (sem bibliotecas)
  function mapaSvg() {
    var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    CAM.f.forEach(function (f) { f.g.forEach(function (a) { a.forEach(function (p) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }); }); });
    var kx = Math.cos((y0 + y1) / 2 * Math.PI / 180), W = 520, s = W / ((x1 - x0) * kx), H = Math.round((y1 - y0) * s);
    function P(p) { return ((p[0] - x0) * kx * s).toFixed(1) + "," + ((y1 - p[1]) * s).toFixed(1); }
    var h = "<svg viewBox='0 0 " + W + " " + H + "' role='group' aria-label='Mapa das RPGA da Bahia. Use Tab para escolher uma região e Enter para abrir a ficha.'>";
    CAM.f.forEach(function (f) {
      var d = f.g.map(function (a) { return "M" + a.map(P).join("L") + "Z"; }).join("");
      h += "<path d='" + d + "' data-n='" + esc(f.n) + "' tabindex='0' role='button' aria-label='" + esc(f.n) + "'><title>" + esc(f.n) + "</title></path>";
    });
    return h + "</svg>";
  }
  function pinta() {
    var ps = RAIZ.querySelectorAll(".rp-mapa path");
    for (var i = 0; i < ps.length; i++) {
      var n = ps[i].getAttribute("data-n"), f = ficha(n), c = f ? IN.cl(f) : null;
      ps[i].setAttribute("fill", c == null ? COR.semdado : IN.cores[c]);
      ps[i].setAttribute("class", n === SEL ? "rp-sel" : "");
      ps[i].setAttribute("aria-label", n + ": " + (c == null ? "sem dado" : IN.nomes[c]) + (n === SEL ? " (selecionada)" : ""));
      ps[i].setAttribute("aria-pressed", n === SEL ? "true" : "false");
    }
    var sel = RAIZ.querySelector(".rp-mapa path.rp-sel"); if (sel) sel.parentNode.appendChild(sel);   // contorno por cima
    var leg = IN.cores.map(function (c, i) { return "<div><span style='background:" + c + "'></span>" + esc(IN.nomes[i]) + "</div>"; }).join("");
    if (IN.id === "tend") {
      var hz = (R.fontes.tend && R.fontes.tend.horizontes) || [], nm = hz.filter(function (h) { return h.id === HZ; })[0];
      leg = "<div><b>" + esc(nm ? nm.nome : HZ) + "</b></div>" + leg;
    }
    RAIZ.querySelector(".rp-leg").innerHTML = leg + "<div><span style='background:" + COR.semdado + "'></span>sem dado</div><small>" + esc(IN.nota) + "</small>";
    RAIZ.querySelector(".rp-mapa svg").setAttribute("aria-label", "Mapa das RPGA da Bahia colorido por: " + IN.nome + ". Use Tab para escolher uma região e Enter para abrir a ficha.");
  }

  // ------------------------------------------------------------ cartões
  function card(tit, valor, det, link, rotulo) {
    return "<div class='rp-card'><h4>" + tit + "</h4><div class='rp-v'>" + valor + "</div><div class='rp-d'>" + det + "</div>" +
      (link ? "<a href='" + TC + link + "'>" + (rotulo || "Ver painel completo") + " →</a>" : "") + "</div>";
  }
  function barra(pcts, cores, nomes) {
    return "<div class='rp-barra' role='img' aria-label='" + esc(pcts.map(function (p, i) { return nomes[i] + " " + p + "%"; }).filter(function (s, i) { return pcts[i] > 0; }).join(", ")) + "'>" +
      pcts.map(function (p, i) { return p > 0 ? "<span style='width:" + p + "%;background:" + cores[i] + "' title='" + esc(nomes[i]) + ": " + p + "%'></span>" : ""; }).join("") + "</div>";
  }
  // texto escuro ou branco: o que tiver mais contraste com a cor da classe
  function lum(c) { return [[1, .2126], [3, .7152], [5, .0722]].reduce(function (s, k) { var v = parseInt(c.slice(k[0], k[0] + 2), 16) / 255; return s + k[1] * (v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4)); }, 0); }
  function chip(c, txt) { var l = lum(c); return "<span class='rp-chip' style='background:" + c + ";color:" + ((l + .05) / .07 > 1.05 / (l + .05) ? "#1d2733" : "#fff") + (l > .85 ? ";border:1px solid " + COR.borda : "") + "'>" + esc(txt) + "</span>"; }

  function cards(f) {
    var F = R.fontes, h = "";
    // previsão
    var p = f.prev;
    h += p ? card("Previsão · 7 dias", num(p.mm_med) + " mm",
      "chuva média na bacia (ponto mais chuvoso: " + num(p.mm_max) + " mm) · Tmáx até " + num(p.tmax) + " °C" +
      (p.n50 ? "<br><b>" + p.n50 + " município" + (p.n50 > 1 ? "s" : "") + " com 50 mm ou mais em 3 dias</b>" : "") +
      "<br><small>ECMWF, rodada " + esc((F.prev && F.prev.rodada || "").replace("T", " ")) + "</small>", "alertas", "Alertas e extremos")
      : card("Previsão · 7 dias", "–", "sem municípios com previsão nesta RPGA", "previsao-por-municipio");
    // chuva recente: 7 dias e o mês até agora
    var mg = f.merge;
    if (F.merge) {
      var diaM = +F.merge.fim.slice(8, 10), mesM = MESES[+F.merge.fim.slice(5, 7) - 1];
      h += mg ? card("Chuva recente · até " + dataBR(F.merge.fim).slice(0, 5), mg.d7 == null ? "–" : num(mg.d7, mg.d7 < 10 ? 1 : 0) + " mm",
        "nos últimos 7 dias, média da RPGA" + (mg.mais && mg.mais[1] >= 1 ? ". Onde mais choveu: " + esc(mg.mais[0]) + ", " + num(mg.mais[1]) + " mm" : "") +
        (mg.mes == null ? "" : "<br><b>" + (diaM === 1 ? "Em 1º" : "De 1º a " + diaM) + " de " + mesM + ": " + num(mg.mes, mg.mes < 10 ? 1 : 0) + " mm.</b>" + (mg.normal ? " A média do mês inteiro é de " + num(mg.normal) + " mm" + (mg.normal >= 10 ? ": choveu cerca de " + Math.round(100 * mg.mes / mg.normal) + "% dela até agora" : "") + "." : "")), "chuva-por-satelite")
        : card("Chuva recente", "–", "sem dado", "chuva-por-satelite");
    }
    // chuva observada
    var c = f.chuva;
    h += c ? card("Chuva em " + mesBR(F.chuva.mes) + (F.chuva.preliminar ? " (preliminar)" : " · último mês fechado"), num(c.mm) + " mm",
      "normal: " + num(c.normal) + " mm · " + (c.anom == null ? "" : chip(IND[1].cores[IND[1].cl(f)], (c.anom > 0 ? "+" : "") + c.anom + "%")), "chuva-por-satelite")
      : card("Chuva do último mês", "–", "sem dado", "chuva-por-satelite");
    // rios
    var r = f.rios;
    if (r && r.n) {
      var cl = r.classes || {}, ordem = ["muito_abaixo", "abaixo", "normal", "acima", "muito_acima"], nm = ["muito abaixo", "abaixo", "normal", "acima", "muito acima"];
      var tot = 0; ordem.forEach(function (k) { tot += cl[k] || 0; });
      var det = tot ? barra(ordem.map(function (k) { return Math.round(100 * (cl[k] || 0) / tot); }), ["#8c510a", "#d8b365", "#9cc59f", "#5ab4ac", "#01665e"], nm) +
        ordem.filter(function (k) { return cl[k]; }).map(function (k) { return cl[k] + " " + nm[ordem.indexOf(k)]; }).join(" · ") : "sem referência histórica para comparar";
      det += "<br><small>" + r.est.slice(0, 3).map(function (e) { return esc(e.n) + (e.pct != null ? " (p" + e.pct + ")" : ""); }).join(" · ") + "</small>";
      h += card("Rios agora", r.n + " estaç" + (r.n > 1 ? "ões" : "ão"), det, "rios");
    } else h += card("Rios agora", "–", "nenhuma estação com leitura nos últimos 3 dias", "rios");
    // seca
    if (f.seca) {
      var ps = f.seca, pior = IND[0].cl(f);
      h += card("Seca · " + mesBR(R.fontes.seca.mes), chip(SECA_COR[pior], SECA_NOME[pior]),
        barra(ps, SECA_COR, SECA_NOME) + (100 - ps[0]) + "% da área com alguma seca", "monitor-de-secas");
    } else h += card("Seca", "–", "sem dado", "monitor-de-secas");
    // solo
    if (F.solo) {
      var so = f.solo, isl = por("solo");
      if (so && so.raiz) {
        var dl = so.raiz[2] == null ? null : so.raiz[0] - so.raiz[2];
        h += card("Umidade do solo · semana de " + dataBR(F.solo.semana).slice(0, 5), chip(isl.cores[clSolo(so.raiz[0])], isl.nomes[clSolo(so.raiz[0])]),
          "na zona das raízes" + (dl == null ? "" : Math.abs(dl) < 5 ? ", parecido com 4 semanas atrás" : dl > 0 ? ", mais úmido que há 4 semanas" : ", mais seco que há 4 semanas") + ". Seco ou pior em " + so.raiz[1] + "% da área." +
          (so.sub ? "<br>Água subterrânea: <b>" + isl.nomes[clSolo(so.sub[0])].toLowerCase() + "</b> (seco ou pior em " + so.sub[1] + "% da área)." : "") + "<br><small>Modelo da NASA com satélite, não medição em poço.</small>", "umidade-do-solo");
      } else h += card("Umidade do solo", "–", "sem dado", "umidade-do-solo");
    }
    // vegetação
    var v = f.veg;
    h += v ? card("Vegetação · semana de " + dataBR(R.fontes.veg.semana), "VHI " + num(v.vhi),
      v.estresse + "% da área com vegetação estressada (VHI abaixo de 40)", "vegetacao")
      : card("Vegetação", "–", "sem dado", "vegetacao");
    // fogo
    var g = f.fogo;
    if (g) {
      var t = 0; g.hoje.forEach(function (x) { t += x; });
      h += card("Chance de foco de calor", chip(FOGO_COR[g.max7], "até " + IND[3].nomes[g.max7]),
        "hoje: " + barra(g.hoje.map(function (x) { return Math.round(100 * x / (t || 1)); }), FOGO_COR, IND[3].nomes) +
        (g.focos7 == null ? "focos dos últimos 7 dias indisponíveis agora" : num(g.focos7) + " foco" + (g.focos7 === 1 ? "" : "s") + " de calor nos últimos 7 dias" + (F.fogo && F.fogo.focos_sat === "referencia" ? "<br><small>Satélite de referência do INPE (uma passagem por dia), o mesmo do painel de Focos.</small>" : "<br><small>Todos os satélites.</small>")), "focos-de-calor");
    } else h += card("Chance de foco de calor", "–", "sem dado", "focos-de-calor");
    // área queimada
    if (F.queima) {
      var qm = f.queima, lkq = "area-queimada?por=rpga&area=" + encodeURIComponent(f.nome);
      h += qm ? card("Área queimada", qm.ano < .05 ? "nenhuma detectada" : ha(qm.ano), perQ(F.queima.mes) + (qm.ano < .05 ? "" : ": <b>" + pq(qm) + "%</b> da área") + ". " +
        (qm.meio < .05 ? "" : "O habitual " + (F.queima.mes.slice(5) === "01" ? "nesse mês" : "nesses meses") + " é perto de " + ha(qm.meio) + " (valor do meio, " + F.queima.ref[0] + " a " + F.queima.ref[1] + "). ") + (qm.mais && f.municipios.length > 1 ? "Mais em " + esc(qm.mais[0]) + ": " + ha(qm.mais[1]) + ". " : "") +
        (qm.pior ? "<br><small>Em outra série de satélite, de " + F.queima.hist[0] + " a " + F.queima.hist[1] + ", o ano com mais área foi " + qm.pior[0] + ". Não compare as duas.</small>" : ""), lkq) : card("Área queimada", "–", "sem municípios com sede nesta RPGA", "area-queimada");
    }
    // tendência
    var td = f.tend, hz = (F.tend && F.tend.horizontes) || [];
    if (td) {
      var linhas = hz.filter(function (x) { return td[x.id]; }).map(function (x) {
        var q = td[x.id];
        return "<div style='display:flex;align-items:center;gap:6px'><span style='min-width:62px'>" + esc(x.curto || x.id) + "</span>" +
          barra([q.pb, q.pn, q.pa], ["#c98b3f", "#e4e7eb", "#3f8fc9"], ["abaixo", "normal", "acima"]).replace("class='rp-barra'", "class='rp-barra' style='flex:1" + (semSinal(x.id) ? ";opacity:.35" : "") + "'") + (semSinal(x.id) ? "<span style='font-size:.85em'>sem sinal</span>" : "") + "</div>";
      }).join("");
      var t1 = td[HZ];
      h += card("Tendência de chuva", t1 ? chip(IND[4].cores[IND[4].cl(f)], IND[4].nomes[IND[4].cl(f)]) : "–",
        linhas + "<small>marrom: abaixo · cinza: normal · azul: acima da média" + (hz.some(function (x) { return x.sinal === false; }) ? ". <b>Sem sinal</b>: não há prova de que o modelo acerte mais que a sorte; use a média histórica" : "") + "</small>", "tendencia-climatica");
    } else h += card("Tendência de chuva", "–", "sem dado", "tendencia-climatica");
    return h;
  }

  function mostraFicha() {
    var f = ficha(SEL), el = RAIZ.querySelector(".rp-ficha");
    if (!f) { el.innerHTML = ""; return; }
    el.innerHTML = "<div class='rp-cab'><h3>" + esc(f.nome) + (f.codigo ? " <small style='color:" + COR.txt2 + ";font-weight:400'>(" + esc(f.codigo) + ")</small>" : "") + "</h3>" +
      "<p>" + (f.bacias ? "Bacias: " + esc(f.bacias) + " · " : "") + (f.comite ? "Comitê de bacia: " + esc(f.comite).toLowerCase() + " · " : "") +
      f.municipios.length + " município" + (f.municipios.length === 1 ? "" : "s") + " com sede na RPGA</p></div>" +
      "<div class='rp-cards'>" + cards(f) + "</div>" +
      (f.municipios.length ? "<details class='rp-mun'><summary>Municípios</summary>" + f.municipios.map(esc).join(", ") + "</details>" : "");
    var s = RAIZ.querySelector(".rp-esc select"); if (s) s.value = SEL;
    try { history.replaceState(null, "", "#rpga=" + encodeURIComponent(SEL)); } catch (e) {}
  }
  function escolhe(n) { SEL = n; pinta(); mostraFicha(); }

  function tabela() {
    var linhas = R.rpga.slice().sort(function (a, b) { return curto(a.nome).localeCompare(curto(b.nome), "pt-BR"); }).map(function (f) {
      var s = f.seca ? 100 - f.seca[0] : null, c = f.chuva ? f.chuva.anom : null, g = f.fogo ? IND[3].nomes[f.fogo.max7] : "–", t = f.tend && f.tend[HZ];
      return "<tr data-n='" + esc(f.nome) + "' tabindex='0'><td>" + esc(curto(f.nome)) + "</td><td class='n'>" + (f.prev ? num(f.prev.mm_med) : "–") + "</td><td class='n'>" +
        (c == null ? "–" : (c > 0 ? "+" : "") + c + "%") + "</td><td class='n'>" + (f.rios ? f.rios.n : "–") + "</td><td class='n'>" + (s == null ? "–" : s + "%") +
        "</td><td class='n'>" + (f.veg ? num(f.veg.vhi) : "–") + "</td><td>" + g + "</td><td class='n'>" + (f.merge && f.merge.d7 != null ? num(f.merge.d7, f.merge.d7 < 10 ? 1 : 0) : "–") + "</td><td class='n'>" + (f.solo && f.solo.raiz ? f.solo.raiz[1] + "%" : "–") + "</td><td class='n'>" + (f.queima ? num(f.queima.ano) : "–") + "</td><td class='n'>" + (t ? semSinal(HZ) ? "sem sinal" : t.pb + "/" + t.pn + "/" + t.pa : "–") + "</td></tr>";
    }).join("");
    return "<details style='margin-top:18px'><summary style='cursor:pointer;color:" + COR.pri + ";font-weight:600'>Tabela com todas as RPGA</summary>" +
      "<div style='overflow-x:auto'><table class='rp-tab'><caption class='inema-sr'>Resumo por RPGA</caption><thead><tr><th>RPGA</th><th>Chuva prevista 7 dias (mm)</th><th>Chuva do mês vs normal</th><th>Estações de rio</th><th>Área com seca</th><th>VHI</th><th>Chance de foco (7 dias)</th><th>Chuva dos últimos 7 dias (mm)</th><th>Área com solo seco</th><th>Área queimada no ano (ha)</th><th>Tendência abaixo/normal/acima (%)</th></tr></thead><tbody>" +
      linhas + "</tbody></table></div></details>";
  }
  function csv() {
    var cab = ["rpga", "codigo", "municipios", "chuva_prevista_7d_mm", "chuva_prevista_max_mm", "tmax_c", "mun_50mm_3d", "chuva_mes_mm", "chuva_normal_mm", "anomalia_pct",
      "estacoes_rio", "area_com_seca_pct", "vhi", "vegetacao_estressada_pct", "risco_fogo_max_7d", "focos_7d", "tend_abaixo", "tend_normal", "tend_acima", "tend_sinal_confiavel",
      "chuva_ultimos_7d_mm", "chuva_do_mes_ate_agora_mm", "chuva_media_do_mes_inteiro_mm", "solo_raizes_percentil", "solo_raizes_area_seca_pct", "agua_subterranea_percentil", "agua_subterranea_area_seca_pct", "area_queimada_ano_ha", "area_queimada_ano_pct", "area_queimada_habitual_ha", "area_queimada_ate"];
    var L = R.rpga.map(function (f) {
      var p = f.prev || {}, c = f.chuva || {}, t = (f.tend || {})[HZ] || {}, g = f.merge || {}, s = f.solo || {}, sr = s.raiz || [], ss = s.sub || [], q = f.queima || {};
      return [f.nome, f.codigo, f.municipios.length, p.mm_med, p.mm_max, p.tmax, p.n50, c.mm, c.normal, c.anom, f.rios ? f.rios.n : "",
        f.seca ? 100 - f.seca[0] : "", f.veg ? f.veg.vhi : "", f.veg ? f.veg.estresse : "", f.fogo ? IND[3].nomes[f.fogo.max7] : "", f.fogo ? f.fogo.focos7 : "", t.pb, t.pn, t.pa, semSinal(HZ) ? "não" : "sim",
        g.d7, g.mes, g.normal, sr[0], sr[1], ss[0], ss[1], q.ano, q.pct, q.meio, f.queima ? R.fontes.queima.mes : ""];
    });
    var txt = "﻿" + [cab].concat(L).map(function (l) { return l.map(function (x) { x = x == null ? "" : String(x).replace(".", ","); return /[;"\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; }).join(";"); }).join("\r\n");
    if (I.baixa) I.baixa("rpga_resumo.csv", txt, "text/csv;charset=utf-8");
    else { var a = document.createElement("a"); a.href = "data:text/csv;charset=utf-8," + encodeURIComponent(txt); a.download = "rpga_resumo.csv"; document.body.appendChild(a); a.click(); a.remove(); }
  }

  // aviso quando o resumo não foi renovado (ele é gerado junto com a previsão, várias vezes por dia)
  function avisoIdade(g, limH, freq) {
    var t = Date.parse(g || ""), h = (Date.now() - t) / 3600e3;
    if (!(h > limH)) return "";
    var q = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Bahia", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(t)).replace(",", " às");
    return "<div class='inema-idade' role='status' style='margin:8px 0;padding:9px 12px;border-left:4px solid #b3261e;background:#fdecea;color:#5c1a13;border-radius:6px;font-size:.92rem;line-height:1.4'>" +
      "<b>Atenção: dados desatualizados.</b> A última atualização foi em " + q + " (há " + (h < 48 ? Math.round(h) + " horas" : Math.floor(h / 24) + " dias") +
      "); o normal é " + freq + ". A previsão e os rios podem não refletir a situação atual.</div>";
  }

  function montar() {
    var opts = R.rpga.slice().sort(function (a, b) { return curto(a.nome).localeCompare(curto(b.nome), "pt-BR"); })
      .map(function (f) { return "<option value='" + esc(f.nome) + "'>" + esc(curto(f.nome)) + (f.codigo ? " (" + esc(f.codigo) + ")" : "") + "</option>"; }).join("");
    RAIZ.innerHTML =
      "<div class='inema-cab'><div><h2 class='inema-tit'>Ficha por região hidrográfica (RPGA)</h2>" +
      "<p class='inema-atual'>Atualizado em " + esc(I.dataHora ? I.dataHora(R.gerado_em) : R.gerado_em) + " · previsão, chuva, rios, seca, solo, vegetação, fogo e tendência em cada uma das 25 RPGA</p></div>" +
      "<div class='inema-dl'><button type='button' class='inema-bt-dl rp-csv'>Baixar tabela (CSV)</button></div></div>" +
      avisoIdade(R.gerado_em, 18, "várias vezes por dia, junto com a previsão") +
      "<div class='rp-esc'><label for='rp-sel'>Escolha a RPGA:</label> <select id='rp-sel'>" + opts + "</select></div>" +
      "<div class='rp-grade'><div><div class='rp-ind' role='group' aria-label='Colorir o mapa por'>" +
      IND.filter(function (x) { return !({ chuva7: 1, solo: 1, queima: 1 })[x.id] || R.fontes[x.id === "chuva7" ? "merge" : x.id]; }).map(function (x) { return "<button type='button' data-i='" + x.id + "' aria-pressed='" + (x === IN) + "'>" + esc(x.nome) + "</button>"; }).join("") +
      "</div><div class='rp-mapa'>" + mapaSvg() + "<div class='rp-leg' aria-live='polite'></div></div></div>" +
      "<div class='rp-ficha' aria-live='polite'></div></div>" + tabela() +
      "<p style='font-size:14px;color:" + COR.txt2 + ";margin-top:14px'>RPGA: Regiões de Planejamento e Gestão das Águas (Resolução CONERH). " +
      "Os municípios entram na RPGA onde fica a sede. Fontes: ECMWF (previsão), MERGE/INPE (chuva recente), CHIRPS (chuva do mês fechado), ANA/INEMA (rios), Monitor de Secas (ANA), NASA GRACE-FO (solo), NOAA VHI (vegetação), MapBiomas (área queimada), INPE e índices FWI/FMA+ (fogo), NMME (tendência).</p>";
    RAIZ.querySelector(".rp-ind").addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      IN = IND.filter(function (x) { return x.id === b.getAttribute("data-i"); })[0];
      [].forEach.call(this.querySelectorAll("button"), function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      pinta();
    });
    var svg = RAIZ.querySelector(".rp-mapa svg");
    svg.addEventListener("click", function (e) { var p = e.target.closest("path"); if (p) escolhe(p.getAttribute("data-n")); });
    svg.addEventListener("keydown", function (e) { var p = e.target.closest("path"); if (p && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); escolhe(p.getAttribute("data-n")); RAIZ.querySelector(".rp-ficha").scrollIntoView({ behavior: "smooth", block: "nearest" }); } });
    RAIZ.querySelector("#rp-sel").addEventListener("change", function () { escolhe(this.value); });
    var tb = RAIZ.querySelector(".rp-tab tbody");
    tb.addEventListener("click", function (e) { var tr = e.target.closest("tr"); if (tr) { escolhe(tr.getAttribute("data-n")); RAIZ.scrollIntoView({ behavior: "smooth" }); } });
    tb.addEventListener("keydown", function (e) { var tr = e.target.closest("tr"); if (tr && e.key === "Enter") { escolhe(tr.getAttribute("data-n")); RAIZ.scrollIntoView({ behavior: "smooth" }); } });
    RAIZ.querySelector(".rp-csv").addEventListener("click", csv);
    pinta(); mostraFicha();
  }

  carregar();
})();
