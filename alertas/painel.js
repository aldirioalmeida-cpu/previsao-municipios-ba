/* Painel de alertas automáticos por município — INEMA / Meteorologia
   Dados: extremos.json (robô de previsão: maior ou menor valor do ECMWF IFS 0,25° entre os pixels que tocam cada município).
   Malha municipal: estacoes/camadas/municipios.json. Tudo servido pelo jsDelivr (única origem liberada pelo CSP do ba.gov.br). */
(function () {
  "use strict";
  var REPO = "aldirioalmeida-cpu/previsao-municipios-ba";
  var BASE = window.INEMA_AL_BASE || ("https://cdn.jsdelivr.net/gh/" + REPO + "@main/");

  // dados (comum/inema.js): versão atual pelo info.json do ramo de dados de cada robô e malha única dos municípios.
  // Sem a biblioteca na página, lê do ramo principal, como antes.

  // Aviso de dado antigo (22/12/2026): se o robô parar, o painel continua mostrando o último arquivo, mas avisa.
  function avisoIdade(g, limH, freq) {
    var t = Date.parse(g || ""), h = (Date.now() - t) / 3600e3;
    if (!(h > limH)) return "";
    var q = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Bahia", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(t)).replace(",", " às");
    return "<div class='inema-idade' role='status' style='margin:8px 0;padding:9px 12px;border-left:4px solid #b3261e;background:#fdecea;color:#5c1a13;border-radius:6px;font-size:.92rem;line-height:1.4'>" +
      "<b>Atenção: dados desatualizados.</b> A última atualização foi em " + q + " (há " + (h < 48 ? Math.round(h) + " horas" : Math.floor(h / 24) + " dias") +
      "); o normal é " + freq + ". Os valores podem não refletir a previsão mais recente.</div>";
  }
  function dadosJ(ramo, arq) { return window.INEMA ? INEMA.dados(ramo, arq) : json(BASE.replace("@main/", "@" + ramo + "/") + arq); }   // reserva sem o script comum: os dados ficam no ramo do robô (não no main desde 08/12/2026)
  function munJ() { return window.INEMA ? INEMA.municipios() : json(BASE + "estacoes/camadas/municipios.json"); }
  function munGeoJ() { return window.INEMA ? INEMA.municipiosGeo() : json(BASE + "extremos/municipios_ba.geojson"); }
  var RAIZ = document.getElementById("inema-alertas");
  // acessibilidade (trecho comum aos painéis do INEMA): foco do teclado visível (contraste 8,6:1), mapa que não prende
  // a rolagem da página no celular (deslizar na vertical rola a página; horizontal ou dois dedos movem o mapa) e
  // gráficos SVG com largura mínima em telas estreitas, para os rótulos não ficarem menores que ~9 px (rolam de lado).
  (function (id, graf) {
    var r = document.getElementById(id); if (!r) return;
    var st = document.createElement("style");
    st.textContent = "#" + id + " :focus-visible{outline:3px solid #0b4f8a!important;outline-offset:2px!important}" +
      "@media (pointer:coarse){#" + id + " .leaflet-container.leaflet-touch-drag,#" + id + " .leaflet-container.leaflet-touch-drag.leaflet-touch-zoom{touch-action:pan-y!important}}";
    document.head.appendChild(st);
    if (!graf) return;
    var tm, leg = function () {
      Array.prototype.forEach.call(r.querySelectorAll("svg[viewBox]"), function (s) {
        if (s.closest(".leaflet-container")) return;
        var vb = s.viewBox && s.viewBox.baseVal; if (!vb || !vb.width) return;
        var fs = 99; Array.prototype.forEach.call(s.querySelectorAll("text"), function (t) { var v = parseFloat(t.getAttribute("font-size") || getComputedStyle(t).fontSize); if (v && v < fs) fs = v; });
        if (fs === 99) return;
        var alvo = Math.min(1100, vb.width * 9 / fs), p = s.parentElement;
        if (p && p.clientWidth && p.clientWidth < alvo - 2) { s.style.minWidth = Math.round(alvo) + "px"; p.style.overflowX = "auto"; }
        else if (s.style.minWidth) s.style.minWidth = "";
      });
    };
    new MutationObserver(function () { clearTimeout(tm); tm = setTimeout(leg, 80); }).observe(r, { childList: true, subtree: true });
    window.addEventListener("resize", function () { clearTimeout(tm); tm = setTimeout(leg, 150); });
  })("inema-alertas", true);
  if (!RAIZ) return;
  // aba "Tabelas de extremos": painel extremos/painel.js da mesma versão (mesmo commit) deste arquivo
  var EU = document.currentScript && document.currentScript.src;
  var SRC_EXT = EU && /alertas\/painel\.js/.test(EU) ? EU.replace(/alertas\/painel\.js.*$/, "extremos/painel.js") : BASE + "extremos/painel.js";
  var NDIAS = 6;   // hoje + 5

  /* ---------------- variáveis e critérios ----------------
     lim = [a, b, c] com faixas inteiras, sem repetir valores entre faixas:
       "sobe" (quanto maior, pior): amarelo a a b · laranja b+1 a c · vermelho > c
       senão (umidade, quanto menor, pior): amarelo b+1 a a · laranja c a b · vermelho < c
     O valor do modelo é arredondado para o inteiro antes de ser classificado. */
  var VARS = {
    chuva24: { nome: "Chuva volumosa (24 h)", curto: "Chuva 24 h", campo: "mm", un: "mm", casas: 1, sobe: true, lim: [40, 80, 150],
      oque: "maior chuva acumulada em 24 horas (dia das 00h às 24h) entre os pixels do município",
      ref: "Critério do INEMA para chuva acumulada em 24 horas, a partir da escala de chuva diária dos avisos do INMET." },
    chuva6: { nome: "Chuva intensa (6 h)", curto: "Chuva 6 h", campo: "mm6", un: "mm/6h", casas: 1, sobe: true, lim: [30, 40, 60],
      oque: "maior chuva em 6 horas consecutivas no dia",
      ref: "Critério do INEMA para chuva em seis horas." },
    trov: { nome: "Potencial de tempestade", curto: "Tempestade", campo: "cape", direto: "trov", un: "J/kg", casas: 0,
      faixas: ["CAPE ≥ 1.000 J/kg e chuva convectiva ≥ 5 mm/6h", "CAPE ≥ 2.000 J/kg e chuva convectiva ≥ 15 mm/6h", "CAPE ≥ 3.000 J/kg e chuva convectiva ≥ 30 mm/6h, ou laranja com rajada > 90 km/h"],
      oque: "combinação, no mesmo pixel e na mesma janela de 6 horas, da instabilidade (CAPE da parcela mais instável) com a chuva convectiva prevista; vale o maior nível do dia entre os pixels do município (o valor mostrado é o maior CAPE do dia)",
      ref: "Critério do INEMA a partir da literatura de previsão de tempestades: CAPE acima de 1.000 J/kg indica instabilidade moderada, acima de 2.500 J/kg forte e acima de 3.500 J/kg extrema; a chuva convectiva confirma que o modelo dispara a convecção. Indica potencial de tempestade (trovoadas, chuva forte, rajadas e granizo), não a ocorrência de raios." },
    temp: { nome: "Temperatura elevada", curto: "Temp. máx.", campo: "max", un: "°C", casas: 0, sobe: true, lim: [36, 37, 41],
      oque: "maior temperatura máxima prevista em pelo menos 10% da área do município ou na sede",
      ref: "Critério do INEMA (limiares absolutos de temperatura máxima). O aviso de onda de calor do INMET usa 5 °C acima da média por 2 a 5 dias, o que exige a normal de cada município." },
    ic: { nome: "Índice de calor (calor com umidade)", curto: "Índ. calor", campo: "ic", un: "°C", casas: 0, sobe: true, lim: [38, 40, 44],
      oque: "maior índice de calor do dia entre os pixels do município: a sensação de calor que combina temperatura e umidade relativa, calculada a cada 3 horas",
      ref: "Índice de calor do NWS/NOAA (equação de Rothfusz), calculado para sombra e vento fraco (ao sol a sensação pode ser até cerca de 8 °C maior). Critério do INEMA: atenção a partir de 38 °C (topo do “cuidado extremo” do NWS), alerta a partir de 41 °C (“perigo” do NWS, a partir de 39 °C) e alerta máximo a partir de 45 °C, entre o nível 4 (≥ 40 °C) e o nível 5 (≥ 44 °C) do Protocolo de Calor do Rio de Janeiro. Segundo o NWS, com exposição prolongada ou esforço físico: de 32 a 39 °C, cãibras e exaustão pelo calor são possíveis; de 39 a 51 °C, são prováveis, e a insolação é possível. Valores de 33 a 37 °C são comuns em boa parte da Bahia e não geram aviso." },
    umid: { nome: "Umidade relativa reduzida", curto: "UR mín.", campo: "urmin", un: "%", casas: 0, sobe: false, lim: [30, 20, 12],
      oque: "menor umidade relativa prevista em pelo menos 10% da área do município ou na sede",
      ref: "Critério de baixa umidade do INMET, alinhado à OMS e à Defesa Civil." },
    vento: { nome: "Vento intenso", curto: "Rajada", campo: "raj", un: "km/h", casas: 0, sobe: true, lim: [60, 80, 120],
      oque: "maior rajada de vento a 10 m prevista entre os pixels do município",
      ref: "Critério do INEMA para rajadas de vento." }
  };
  var ORDEM = ["todos", "chuva24", "chuva6", "trov", "temp", "ic", "umid", "vento"];
  // mapas que juntam variáveis: o município recebe o maior nível entre elas
  var GRUPOS = { todos: null };
  var NOMEG = { todos: "Todos os alertas" };
  function membros(v) { return v === "todos" ? Object.keys(VARS) : GRUPOS[v] || null; }
  var NIV = [
    { n: "Sem alerta", c: "#eef2f5", b: "#c9d2db", t: "#5b6773" },
    { n: "Atenção (automático)", c: "#ffd400", b: "#c9a600", t: "#3a3000" },
    { n: "Alerta (automático)", c: "#ff8c00", b: "#c96d00", t: "#3a1f00" },
    { n: "Alerta máximo (automático)", c: "#d7191c", b: "#8f0e10", t: "#fff" }
  ];
  var DS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

  var S = { v: "todos", d: 0, mun: null, busca: "" };
  var LIM = {}; Object.keys(VARS).forEach(function (k) { LIM[k] = VARS[k].lim || null; });
  (function () { var q = new URLSearchParams(location.search); var qv = q.get("var"); if (qv === "chuva1" || qv === "chuva3" || qv === "intensa") qv = "chuva6"; if (ORDEM.indexOf(qv) >= 0) S.v = qv; var d = Math.floor(+q.get("dia")); if (d >= 0 && d < NDIAS) S.d = d; S.mun = q.get("municipio"); })();

  // grade do ECMWF usada nos extremos publicados (o robô grava "0p1" ou "0p25")
  function gradeTxt(km) { var g = ((D && D.modelos && D.modelos.ecmwf) || {}).grade === "0p1"; return (g ? "0,1°" : "0,25°") + (km ? (g ? " (≈ 11 km)" : " (≈ 28 km)") : ""); }
  var D = null, MUN = null, LIMITE = null, mapa = null, CAMADA = {}, DATAS = [], IDX = [];

  /* ---------------- utilidades ---------------- */
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function chave(s) { return String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z]/g, "").replace("lafayette", "lafaiete").replace("ibirapoa", "ibirapua"); }
  function json(u) { return fetch(u, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(r.status + " em " + u); return r.json(); }); }
  function carregaScript(u) { return new Promise(function (ok, erro) { var s = document.createElement("script"); s.src = u; s.onload = ok; s.onerror = function () { erro(new Error("não carregou " + u)); }; document.head.appendChild(s); }); }
  function carregaCss(u) { var l = document.createElement("link"); l.rel = "stylesheet"; l.href = u; document.head.appendChild(l); }
  function num(x, c) { return x == null ? "—" : Number(x).toLocaleString("pt-BR", { minimumFractionDigits: c, maximumFractionDigits: c }); }
  function dataTxt(iso, longa) { var p = iso.split("-"), d = new Date(+p[0], p[1] - 1, +p[2]); return (longa ? DS[d.getDay()] + ", " : "") + p[2] + "/" + p[1]; }
  function hojeBahia() { var d = new Date(Date.now() - 3 * 3600e3); return d.toISOString().slice(0, 10); }

  function nivel(k, x) {
    if (x == null) return null;
    var l = LIM[k], v = Math.round(x);
    if (VARS[k].sobe) return v > l[2] ? 3 : v > l[1] ? 2 : v >= l[0] ? 1 : 0;
    return v < l[2] ? 3 : v <= l[1] ? 2 : v <= l[0] ? 1 : 0;
  }
  function nivelM(m, k, d) {
    var dir = VARS[k].direto;
    if (dir) { var a = m[dir], n = a ? a[IDX[d]] : null; return n == null ? null : Math.round(n); }
    return nivel(k, valor(m, k, d));
  }
  function valor(m, k, d) { var a = m[VARS[k].campo]; return a ? a[IDX[d]] : null; }
  /* nível de um município num dia para a variável escolhida (ou o maior entre todas) */
  function avalia(m, d, v) {
    var ks = membros(v);
    if (!ks) { var x = valor(m, v, d); return { n: nivelM(m, v, d), x: x, k: v }; }
    var best = { n: 0, x: null, k: null, lista: [] }, algum = false;
    ks.forEach(function (k) {
      var x = valor(m, k, d), n = nivelM(m, k, d); if (n == null) return; algum = true;
      if (n > 0) best.lista.push({ k: k, n: n, x: x });
      if (n > best.n) { best.n = n; best.x = x; best.k = k; }
    });
    best.lista.sort(function (a, b) { return b.n - a.n; });
    if (!algum) best.n = null;
    return best;
  }

  /* ---------------- estilo ---------------- */
  var CSS = "#inema-alertas{--az:#0b4f8a;--az2:#e8f0f8;--tx:#1d2733;--tx2:#5b6773;--ln:#d7dee6;--bg:#fff;--fd:#f4f6f8;color-scheme:light;font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:var(--tx);max-width:1400px;margin:0 auto;line-height:1.45}" +
    "#inema-alertas *{box-sizing:border-box}" +
    "#inema-alertas h2{font-size:1.45rem;margin:0 0 .2rem;color:var(--az)}" +
    ".ia-nav{display:flex;flex-wrap:wrap;gap:.3rem 1rem;font-size:.85rem;margin:.3rem 0 .6rem}.ia-nav a{color:var(--az)}" +
    ".ia-atual{font-size:.82rem;color:var(--tx2);margin:0 0 .8rem}" +
    ".ia-aviso{display:flex;gap:.7rem;align-items:flex-start;background:#fff4e5;color:#7a4b00;border-radius:10px;padding:.8rem 1rem;margin:0 0 1rem;font-size:.9rem}" +
    ".ia-aviso b{color:#5c3800}.ia-aviso .ic{font-size:1.4rem;line-height:1}" +
    ".ia-rot{font-size:.78rem;font-weight:600;letter-spacing:.03em;color:var(--tx2);text-transform:uppercase;margin:0 0 .35rem}" +
    ".ia-bts{display:flex;flex-wrap:wrap;gap:.4rem;margin:0 0 .9rem}" +
    ".ia-bts button{border:1px solid var(--ln);background:var(--bg);color:var(--tx);border-radius:999px;padding:.42rem .8rem;font-size:.88rem;cursor:pointer;font-family:inherit}" +
    ".ia-bts button:hover{border-color:var(--az)}.ia-bts button[aria-pressed=true]{background:var(--az);border-color:var(--az);color:#fff}" +
    ".ia-dias{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:.5rem;margin:0 0 1rem}" +
    ".ia-dia{border:1px solid var(--ln);background:var(--bg);border-radius:12px;padding:.55rem .6rem;cursor:pointer;text-align:left;font-family:inherit;color:var(--tx)}" +
    ".ia-dia:hover{border-color:var(--az)}.ia-dia[aria-pressed=true]{border:2px solid var(--az);padding:calc(.55rem - 1px) calc(.6rem - 1px);background:var(--az2)}" +
    ".ia-dia .dt{font-weight:700;font-size:.95rem}.ia-dia .ds{font-size:.78rem;color:var(--tx2)}" +
    ".ia-dia .ct{display:flex;gap:.25rem;margin-top:.35rem;flex-wrap:wrap}.ia-dia .ct span{font-size:.74rem;font-weight:700;border-radius:6px;padding:.05rem .4rem;min-width:1.6rem;text-align:center}" +
    ".ia-grade{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:1rem;align-items:start}" +
    ".ia-mapa{position:relative;border:1px solid var(--ln);border-radius:12px;overflow:hidden;background:var(--fd)}" +
    "#ia-map{height:640px}" +
    ".ia-tit{position:absolute;left:12px;top:10px;z-index:500;background:rgba(255,255,255,.93);border-radius:8px;padding:.4rem .65rem;font-size:.86rem;box-shadow:0 1px 4px rgba(0,0,0,.15);max-width:calc(100% - 70px)}" +
    ".ia-leg{position:absolute;left:12px;bottom:12px;z-index:500;background:rgba(255,255,255,.95);border-radius:8px;padding:.45rem .6rem;font-size:.8rem;box-shadow:0 1px 4px rgba(0,0,0,.15)}" +
    ".ia-leg div{display:flex;align-items:center;gap:.4rem;margin:.1rem 0}.ia-leg i{width:16px;height:12px;border-radius:3px;border:1px solid rgba(0,0,0,.25);display:inline-block}" +
    ".ia-lado{display:flex;flex-direction:column;gap:1rem;min-width:0}" +
    ".ia-box{border:1px solid var(--ln);border-radius:12px;padding:.85rem 1rem;background:var(--bg)}" +
    ".ia-box h3{font-size:1.05rem;margin:0 0 .5rem}" +
    ".ia-resumo{display:grid;grid-template-columns:repeat(3,1fr);gap:.4rem;margin:0 0 .6rem}.ia-resumo div{border-radius:8px;padding:.4rem .5rem;text-align:center}.ia-resumo b{display:block;font-size:1.4rem;line-height:1.1}.ia-resumo span{font-size:.72rem}" +
    ".ia-lista{max-height:330px;overflow:auto;margin:0;padding:0;list-style:none}" +
    ".ia-lista li button{display:flex;width:100%;gap:.5rem;align-items:center;border:0;border-bottom:1px solid #eef1f4;background:none;padding:.4rem .2rem;cursor:pointer;font:inherit;text-align:left;color:var(--tx)}" +
    ".ia-lista li button:hover,.ia-lista li button.sel{background:var(--az2)}" +
    ".ia-lista .bo{width:12px;height:12px;border-radius:3px;flex:none;border:1px solid rgba(0,0,0,.25)}.ia-lista .nm{flex:1;min-width:0;font-size:.88rem}.ia-lista .vl{font-size:.82rem;color:var(--tx2);white-space:nowrap}" +
    "#inema-alertas input[type=search],#inema-alertas input[type=number]{border:1px solid var(--ln);border-radius:8px;padding:.4rem .55rem;font:inherit;font-size:.88rem;width:100%;background:var(--bg);color:var(--tx)}" +
    ".ia-lim{display:grid;grid-template-columns:repeat(3,1fr);gap:.4rem;margin:.3rem 0 .4rem}.ia-lim label{font-size:.75rem;color:var(--tx2);display:flex;flex-direction:column;gap:.15rem}.ia-lim label i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:.25rem;vertical-align:-1px}" +
    ".ia-nota{font-size:.8rem;color:var(--tx2);margin:.35rem 0 0}" +
    ".ia-crit{padding:.4rem 0;border-bottom:1px solid #eef1f4}.ia-crit .nm{font-size:.84rem;font-weight:600;margin-bottom:.25rem}.ia-crit .fx{display:flex;flex-wrap:wrap;gap:.3rem}.ia-crit .fx span{font-size:.76rem;border-radius:5px;padding:.1rem .45rem;line-height:1.35}" +
    ".ia-exp{display:flex;flex-wrap:wrap;gap:.4rem;margin-top:.6rem}.ia-ctl{background:#fff;border-radius:4px;box-shadow:0 1px 5px rgba(0,0,0,.25)}.ia-ctl button{display:block;width:34px;height:34px;border:0;background:#fff;cursor:pointer;font-size:1.05rem;color:#1d2733;border-radius:4px}.ia-ctl button:hover{background:#f4f4f4}" +
    ".ia-bt{border:1px solid var(--ln);background:var(--bg);color:var(--az);border-radius:8px;padding:.4rem .9rem;font-size:.86rem;cursor:pointer;font-family:inherit}.ia-bt:hover{border-color:var(--az)}" +
    ".ia-ficha table{width:100%;border-collapse:collapse;font-size:.8rem}.ia-ficha th{font-size:.74rem;line-height:1.2}.ia-ficha th,.ia-ficha td{padding:.25rem .2rem;border-bottom:1px solid #eef1f4;text-align:center}.ia-ficha th:first-child,.ia-ficha td:first-child{text-align:left}.ia-ficha td.n1,.ia-ficha td.n2,.ia-ficha td.n3{font-weight:700}" +
    ".ia-fx{float:right;border:0;background:none;font-size:1.2rem;cursor:pointer;color:var(--tx2);line-height:1;min-width:28px;min-height:28px}" +
    ".ia-sobre{margin-top:1rem}.ia-sobre summary{cursor:pointer;font-weight:600;color:var(--az)}.ia-sobre table{border-collapse:collapse;font-size:.85rem;width:100%;margin:.5rem 0}.ia-sobre th,.ia-sobre td{border-bottom:1px solid var(--ln);padding:.35rem .4rem;text-align:left;vertical-align:top}" +
    ".ia-rodape{font-size:.8rem;color:var(--tx2);margin-top:1rem}" +
    ".ia-abas{display:flex;gap:.25rem;border-bottom:2px solid var(--ln);margin:0 0 1rem}" +
    ".ia-abas button{border:0;background:none;font:inherit;font-size:.98rem;font-weight:600;color:var(--tx2);padding:.6rem 1rem;margin-bottom:-2px;border-bottom:3px solid transparent;cursor:pointer;border-radius:8px 8px 0 0}" +
    ".ia-abas button:hover{color:var(--az);background:var(--az2)}.ia-abas button[aria-selected=true]{color:var(--az);border-bottom-color:var(--az)}" +
    "@media(max-width:560px){.ia-abas button{flex:1;padding:.55rem .4rem;font-size:.9rem}}" +
    ".ia-status{background:var(--az2);border-radius:6px;padding:.8rem 1rem}.ia-erro{background:#fdecea;color:#8a1c12;border-radius:6px;padding:.8rem 1rem}" +
    "#inema-alertas button:focus-visible,#inema-alertas a:focus-visible,#inema-alertas input:focus-visible{outline:3px solid #f2b705;outline-offset:2px}" +
    "@media(max-width:1000px){.ia-grade{grid-template-columns:1fr}#ia-map{height:520px}.ia-dias{grid-template-columns:repeat(3,minmax(0,1fr))}}" +
    "@media(max-width:560px){#ia-map{height:420px}.ia-dias{grid-template-columns:repeat(2,minmax(0,1fr))}.ia-bts button{min-height:36px}.ia-tit{font-size:.78rem;left:8px}}";

  /* ---------------- montagem ---------------- */
  var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
  RAIZ.innerHTML = "<h2>Alertas automáticos e extremos previstos — Bahia</h2>" +
    "<p class='ia-atual' id='ia-atual'>Carregando a previsão…</p>" +
    "<div class='ia-aviso' role='note'><span class='ic' aria-hidden='true'>⚠</span><div><b>Página automática, sem análise humana.</b> Os níveis abaixo são calculados por computador a partir da previsão numérica do modelo ECMWF e de limiares fixos. " +
    "<b>Não substituem os alertas emitidos pela <a href='/inema/tempo-e-clima/sala-de-situacao'>Sala de Situação do INEMA</a></b>, elaborados com o acompanhamento de profissionais hidrólogos e meteorologistas. Em situação de risco, siga sempre as orientações da Defesa Civil (telefone 199).</div></div>" +
    "<div class='ia-abas' role='tablist' aria-label='Conteúdo da página'><button type='button' role='tab' id='ia-t-mapa' aria-controls='ia-aba-mapa' aria-selected='true'>Mapa de alertas</button><button type='button' role='tab' id='ia-t-ext' aria-controls='ia-aba-ext' aria-selected='false'>Tabelas de extremos</button></div>" +
    "<div id='ia-aba-ext' role='tabpanel' aria-labelledby='ia-t-ext' hidden><div id='inema-prev'><p class='ip-status'>Carregando as tabelas de extremos…</p></div></div>" +
    "<div id='ia-aba-mapa' role='tabpanel' aria-labelledby='ia-t-mapa'>" +
    "<p class='ia-rot' id='ia-rot-var'>Tipo de alerta</p><div class='ia-bts' id='ia-vars' role='group' aria-labelledby='ia-rot-var'></div>" +
    "<p class='ia-rot' id='ia-rot-dia'>Dia</p><div class='ia-dias' id='ia-dias' role='group' aria-labelledby='ia-rot-dia'></div>" +
    "<div class='ia-grade'><div class='ia-mapa'><div id='ia-map' role='region' aria-label='Mapa dos municípios com alerta'></div><div class='ia-tit' id='ia-tit'></div><div class='ia-leg' id='ia-leg'></div></div>" +
    "<div class='ia-lado'><div class='ia-box ia-ficha' id='ia-ficha' hidden></div>" +
    "<div class='ia-box'><h3 id='ia-lista-tit'>Municípios em alerta</h3><div class='ia-resumo' id='ia-resumo'></div>" +
    "<input type='search' id='ia-busca' placeholder='Procurar município…' aria-label='Procurar município'><ul class='ia-lista' id='ia-lista'></ul>" +
    "<div class='ia-exp'><button class='ia-bt' id='ia-png' title='Mapa do dia e do alerta escolhidos, com título, legenda e fonte'>⤓ Imagem (PNG)</button><button class='ia-bt' id='ia-geo' title='Polígonos dos municípios com nível e valores (abre no QGIS)'>⤓ GeoJSON (QGIS)</button><button class='ia-bt' id='ia-csv'>⤓ CSV (6 dias)</button></div></div>" +
    "<div class='ia-box' id='ia-limbox'></div></div></div>" +
    "<details class='ia-sobre'><summary>Como os alertas são calculados e referências</summary><div id='ia-sobre'></div></details>" +
    "<p class='ia-rodape' id='ia-rodape'>Fonte: ECMWF IFS (dados abertos), processado pelo INEMA · malha municipal IBGE 2024.</p></div>";
  $("ia-map").innerHTML = "<div class='ia-status' style='margin:1rem'>Carregando mapa e previsão…</div>";

  /* ---------------- abas: mapa de alertas × tabelas de extremos ---------------- */
  var extCarregado = false, mapaVisto = !/^#(extremos|tabelas)$/.test(location.hash);
  function abreAba(qual, rola) {
    var ext = qual === "ext";
    $("ia-t-mapa").setAttribute("aria-selected", !ext); $("ia-t-ext").setAttribute("aria-selected", ext);
    $("ia-aba-mapa").hidden = ext; $("ia-aba-ext").hidden = !ext;
    if (ext && !extCarregado) {
      extCarregado = true;
      carregaScript(SRC_EXT).catch(function () { extCarregado = false; $("inema-prev").innerHTML = "<p class='ia-erro'>Não foi possível carregar as tabelas de extremos. Tente recarregar a página.</p>"; });
    }
    // o mapa pode ter sido criado com a aba escondida (página aberta em #extremos): reajusta tamanho e enquadramento
    if (!ext && mapa) setTimeout(function () { mapa.invalidateSize(); if (!mapaVisto) mapa.fitBounds(BA); mapaVisto = true; }, 50);
    try { history.replaceState(null, "", location.pathname + location.search + (ext ? "#extremos" : "")); } catch (e) { /* ignora */ }
    if (rola) $("ia-t-mapa").parentNode.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  $("ia-t-mapa").onclick = function () { abreAba("mapa"); };
  $("ia-t-ext").onclick = function () { abreAba("ext"); };
  RAIZ.querySelector(".ia-abas").onkeydown = function (e) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    var ext = $("ia-t-mapa").getAttribute("aria-selected") === "true";
    abreAba(ext ? "ext" : "mapa"); $(ext ? "ia-t-ext" : "ia-t-mapa").focus();
  };
  if (/^#(extremos|tabelas)$/.test(location.hash)) abreAba("ext");

  carregaCss("https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css");
  Promise.all([carregaScript("https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js"), dadosJ("dados-previsao", "extremos.json"),
               munJ(), json(BASE + "estacoes/camadas/limite.json").catch(function () { return { f: [] }; })])
    .then(function (r) { D = r[1]; MUN = r[2]; LIMITE = r[3]; prepara(); })
    .catch(function (e) { $("ia-map").innerHTML = "<div class='ia-erro' style='margin:1rem'>Não foi possível carregar os dados (" + esc(e.message) + "). Tente recarregar a página.</div>"; $("ia-atual").textContent = ""; });

  function prepara() {
    var ec = D.modelos && D.modelos.ecmwf;
    if (!ec) { $("ia-map").innerHTML = "<div class='ia-erro' style='margin:1rem'>A previsão do ECMWF não está disponível no momento" + (D.erros && D.erros.ecmwf ? " (" + esc(D.erros.ecmwf) + ")" : "") + ".</div>"; return; }
    // dias a partir de hoje (horário da Bahia); se o arquivo for de ontem, descarta o primeiro dia
    var hoje = hojeBahia();
    D.datas.forEach(function (d, i) { if (d >= hoje && IDX.length < NDIAS) { IDX.push(i); DATAS.push(d); } });
    if (!DATAS.length) { $("ia-map").innerHTML = "<div class='ia-erro' style='margin:1rem'>A previsão disponível está desatualizada (gerada em " + esc(String(D.gerado_em).slice(0, 10).split("-").reverse().join("/")) + "); o robô da previsão pode estar parado.</div>"; $("ia-atual").textContent = "Sem previsão para hoje em diante."; return; }
    if (S.d >= DATAS.length) S.d = 0;
    var porChave = {}; Object.keys(ec.municipios).forEach(function (n) { porChave[chave(n)] = ec.municipios[n]; });
    MUN.f.forEach(function (f) { f.m = porChave[chave(f.n)] || null; });
    var r = ec.rodada.match(/(\d+)-(\d+)-(\d+)T(\d+)Z/), g = D.gerado_em.match(/(\d+)-(\d+)-(\d+)T(\d+):(\d+)/);
    $("ia-atual").textContent = "Previsão do modelo ECMWF, rodada de " + r[3] + "/" + r[2] + " às " + r[4] + " UTC · processada em " + g[3] + "/" + g[2] + "/" + g[1] + " às " + g[4] + ":" + g[5] + " (horário da Bahia).";
    var av = avisoIdade(D.gerado_em, 18, "várias vezes por dia"); if (av) $("ia-atual").insertAdjacentHTML("afterend", av);
    montaMapa(); montaVars(); montaSobre(); desenha();
    if (S.mun) { var f = MUN.f.filter(function (x) { return chave(x.n) === chave(S.mun); })[0]; if (f) abre(f, true); }
    $("ia-busca").oninput = function () { S.busca = this.value; lista(); };
    $("ia-csv").onclick = csv; $("ia-png").onclick = png; $("ia-geo").onclick = geojson;
    document.addEventListener("keydown", function (ev) { if (ev.key === "Escape" && S.mun) fecha(); });
  }

  function montaMapa() {
    $("ia-map").innerHTML = "";
    mapa = L.map("ia-map", { preferCanvas: true, zoomSnap: .25, zoomControl: false }).fitBounds(BA);
    L.control.zoom({ position: "topright" }).addTo(mapa);
    var Centro = L.Control.extend({ options: { position: "topright" }, onAdd: function () {
      var d = L.DomUtil.create("div", "ia-ctl leaflet-bar"); d.innerHTML = "<button type='button' title='Recentralizar o mapa na Bahia' aria-label='Recentralizar o mapa'>⌖</button>";
      L.DomEvent.disableClickPropagation(d); d.firstChild.onclick = function () { mapa.fitBounds(BA); }; return d; } });
    new Centro().addTo(mapa);
    L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}", { attribution: "Esri", maxZoom: 13 }).addTo(mapa);
    var rend = L.canvas({ padding: .3 });
    MUN.f.forEach(function (f) {
      var ll = f.g.map(function (anel) { return anel.map(function (q) { return [q[1], q[0]]; }); });
      var p = L.polygon(ll, { renderer: rend, weight: .6, color: "#7d8a97", fillOpacity: .85 }).addTo(mapa);
      p.on("click", function (ev) { L.DomEvent.stopPropagation(ev); abre(f); });
      p.on("mouseover", function () { p.setStyle({ weight: 2, color: "#1d2733" }); p.bindTooltip(dica(f), { sticky: true }).openTooltip(); });
      p.on("mouseout", function () { p.setStyle({ weight: f === S.sel ? 2.5 : .6, color: f === S.sel ? "#0b4f8a" : "#7d8a97" }); });
      CAMADA[f.n] = p;
    });
    var lim = LIMITE.f || LIMITE; (lim.forEach ? lim : []).forEach(function (f) {
      L.polygon(f.g.map(function (a) { return a.map(function (q) { return [q[1], q[0]]; }); }), { renderer: rend, weight: 1.6, color: "#1d2733", fill: false, interactive: false }).addTo(mapa);
    });
    mapa.on("click", fecha);
    L.control.scale({ imperial: false }).addTo(mapa);
  }
  var BA = [[-18.4, -46.7], [-8.5, -37.3]];
  function dica(f) {
    if (!f.m) return esc(f.n) + "<br>sem dado";
    var a = avalia(f.m, S.d, S.v);
    if (membros(S.v)) return "<b>" + esc(f.n) + "</b><br>" + (a.n == null ? "sem dado" : a.lista.length ? a.lista.map(function (x) { return NIV[x.n].n + ": " + VARS[x.k].nome + " (" + num(x.x, VARS[x.k].casas) + " " + VARS[x.k].un + ")"; }).join("<br>") : "sem alerta" + (GRUPOS[S.v] ? "<br>" + GRUPOS[S.v].map(function (k) { return VARS[k].curto + ": " + num(valor(f.m, k, S.d), 1) + " mm"; }).join(" · ") : ""));
    var v = VARS[S.v]; return "<b>" + esc(f.n) + "</b><br>" + v.curto + ": " + num(a.x, v.casas) + " " + v.un + "<br>" + (a.n == null ? "sem dado" : NIV[a.n].n);
  }

  function montaVars() {
    $("ia-vars").innerHTML = ORDEM.map(function (k) { return "<button data-v='" + k + "' aria-pressed='" + (S.v === k) + "'>" + (NOMEG[k] || VARS[k].nome) + "</button>"; }).join("");
    $("ia-vars").onclick = function (ev) { var b = ev.target.closest("button"); if (!b) return; S.v = b.dataset.v; desenha(); };
    $("ia-dias").onclick = function (ev) { var b = ev.target.closest("button"); if (!b) return; S.d = +b.dataset.d; desenha(); };
  }

  function contagem(d) {
    var c = [0, 0, 0, 0, 0];
    MUN.f.forEach(function (f) { if (!f.m) { c[4]++; return; } var a = avalia(f.m, d, S.v); if (a.n == null) c[4]++; else c[a.n]++; });
    return c;
  }

  function desenha() {
    [].forEach.call($("ia-vars").children, function (b) { b.setAttribute("aria-pressed", b.dataset.v === S.v); });
    $("ia-dias").innerHTML = DATAS.map(function (d, i) {
      var c = contagem(i), sem = c[4] === MUN.f.length;
      var rotDia = (i === 0 ? "Hoje" : i === 1 ? "Amanhã" : dataTxt(d, true).split(",")[0]);
      // nome lido pelo leitor de tela: "Hoje, 15/12: 0 em alerta máximo, 65 em alerta, 172 em atenção (municípios)" (antes saía "Hoje15/12065172")
      var lido = rotDia + ", " + dataTxt(d) + ": " + (sem ? "sem previsão" : [3, 2, 1].map(function (n) { return c[n] + " em " + NIV[n].n.replace(" (automático)", "").toLowerCase(); }).join(", ")) + " (municípios)";
      return "<button type='button' class='ia-dia' data-d='" + i + "' aria-pressed='" + (i === S.d) + "' aria-label='" + esc(lido) + "'><div class='dt'>" + rotDia + "</div><div class='ds'>" + dataTxt(d) + "</div>" +
        "<div class='ct'>" + (sem ? "<span style='background:#eef2f5;color:#5b6773;font-weight:400'>sem previsão</span>" : [3, 2, 1].map(function (n) { return "<span title='" + NIV[n].n + "' style='background:" + NIV[n].c + ";color:" + NIV[n].t + "'>" + c[n] + "</span>"; }).join("")) + "</div></button>";
    }).join("");
    MUN.f.forEach(function (f) {
      var a = f.m ? avalia(f.m, S.d, S.v) : { n: null }, p = CAMADA[f.n];
      p.setStyle({ fillColor: a.n == null ? "#ffffff" : NIV[a.n].c, fillOpacity: a.n == null ? .5 : (a.n ? .88 : .55) });
      f.a = a;
    });
    var nome = S.v === "todos" ? "Todos os alertas (maior nível entre as variáveis)" : VARS[S.v].nome;
    var semDia = contagem(S.d)[4] === MUN.f.length;
    $("ia-tit").innerHTML = "<b>" + esc(nome) + "</b><br>" + (S.d === 0 ? "Hoje, " : "") + dataTxt(DATAS[S.d], true) + " · ECMWF" +
      (semDia ? "<br><span style='color:#8a1c12'>" + "Previsão desta variável ainda não disponível." + "</span>" : "");
    $("ia-leg").innerHTML = [3, 2, 1, 0].map(function (n) { return "<div><i style='background:" + NIV[n].c + "'></i>" + NIV[n].n + (!membros(S.v) && n ? " (" + faixa(S.v, n) + ")" : "") + "</div>"; }).join("") +
      (contagem(S.d)[4] ? "<div><i style='background:#fff'></i>Sem dado do modelo</div>" : "");
    resumo(); lista(); limites();
    if (S.sel) ficha(S.sel);
    url();
  }
  function faixa(k, n) {
    if (VARS[k].faixas) return VARS[k].faixas[n - 1];
    var l = LIM[k], v = VARS[k], u = " " + v.un;
    if (v.sobe) return n === 3 ? "> " + l[2] + u : n === 2 ? (l[1] + 1) + " a " + l[2] + u : l[0] + " a " + l[1] + u;
    return n === 3 ? "< " + l[2] + u : n === 2 ? l[2] + " a " + l[1] + u : (l[1] + 1) + " a " + l[0] + u;
  }

  function resumo() {
    var c = contagem(S.d);
    $("ia-resumo").innerHTML = [3, 2, 1].map(function (n) { return "<div style='background:" + NIV[n].c + ";color:" + NIV[n].t + "'><b>" + c[n] + "</b><span>" + NIV[n].n + "</span></div>"; }).join("");
    var tot = c[1] + c[2] + c[3];
    $("ia-lista-tit").textContent = tot ? tot + (tot === 1 ? " município em alerta" : " municípios em alerta") : "Nenhum município em alerta";
  }
  function lista() {
    var b = chave(S.busca || ""), fs = MUN.f.filter(function (f) { return f.a && (b ? chave(f.n).indexOf(b) >= 0 : f.a.n > 0); });
    fs.sort(function (x, y) { return ((y.a.n || 0) - (x.a.n || 0)) || x.n.localeCompare(y.n, "pt-BR"); });
    $("ia-lista").innerHTML = fs.length ? fs.slice(0, 200).map(function (f) {
      var a = f.a, k = a.k, t = a.n == null ? "sem dado" : (k ? (membros(S.v) ? VARS[k].curto + " " : "") + num(a.x, VARS[k].casas) + " " + VARS[k].un : "sem alerta");
      return "<li><button data-n='" + esc(f.n) + "'" + (f === S.sel ? " class='sel'" : "") + "><span class='bo' style='background:" + (a.n == null ? "#fff" : NIV[a.n].c) + "'></span><span class='nm'>" + esc(f.n) + "</span><span class='vl'>" + t + "</span></button></li>";
    }).join("") : "<li class='ia-nota' style='padding:.4rem 0'>" + (b ? "Nenhum município encontrado." : "Nenhum município atinge os limiares neste dia.") + "</li>";
    $("ia-lista").onclick = function (ev) { var bt = ev.target.closest("button"); if (!bt) return; var f = MUN.f.filter(function (x) { return x.n === bt.dataset.n; })[0]; if (f) abre(f, true); };
  }

  function limites() {
    var box = $("ia-limbox"), ks = membros(S.v) || [S.v];
    var semDado = function (k) { return !MUN.f.some(function (f) { return f.m && f.m[VARS[k].campo]; }); };
    box.innerHTML = "<h3>Critérios" + (S.v === "todos" ? "" : " — " + esc(NOMEG[S.v] || VARS[S.v].nome)) + "</h3>" +
      ks.map(function (k) {
        return "<div class='ia-crit'><div class='nm'>" + VARS[k].nome + (semDado(k) ? " <span style='color:#8a1c12;font-weight:400'>(sem dado)</span>" : "") + "</div><div class='fx'>" +
          [1, 2, 3].map(function (n) { return "<span style='background:" + NIV[n].c + ";color:" + NIV[n].t + "' title='" + NIV[n].n + "'>" + faixa(k, n) + "</span>"; }).join("") + "</div></div>";
      }).join("") +
      (S.v !== "todos" ? ks.map(function (k) { return "<p class='ia-nota'><b>" + VARS[k].curto + ":</b> " + VARS[k].oque + ". " + VARS[k].ref + "</p>"; }).join("") : "");
  }

  /* ---------------- ficha do município ---------------- */
  function abre(f, centraliza) {
    if (S.sel && CAMADA[S.sel.n]) CAMADA[S.sel.n].setStyle({ weight: .6, color: "#7d8a97" });
    S.sel = f; S.mun = f.n; CAMADA[f.n].setStyle({ weight: 2.5, color: "#0b4f8a" }); CAMADA[f.n].bringToFront();
    if (centraliza) mapa.fitBounds(CAMADA[f.n].getBounds(), { maxZoom: 7.5, padding: [60, 60] });
    ficha(f); lista(); url();
  }
  function fecha() {
    if (!S.sel) return;
    CAMADA[S.sel.n].setStyle({ weight: .6, color: "#7d8a97" }); S.sel = null; S.mun = null;
    $("ia-ficha").hidden = true; lista(); url();
  }
  function ficha(f) {
    var el = $("ia-ficha"); el.hidden = false;
    if (!f.m) { el.innerHTML = "<button class='ia-fx' aria-label='Fechar'>×</button><h3>" + esc(f.n) + "</h3><p class='ia-nota'>Sem previsão para este município.</p>"; el.querySelector(".ia-fx").onclick = fecha; return; }
    var cab = "<tr><th></th>" + DATAS.map(function (d, i) { var p = d.split("-"); return "<th" + (i === S.d ? " style='background:#e8f0f8'" : "") + ">" + (i === 0 ? "hoje" : DS[new Date(+p[0], p[1] - 1, +p[2]).getDay()]) + "<br><span style='font-weight:400'>" + p[2] + "</span></th>"; }).join("") + "</tr>";
    var lin = Object.keys(VARS).map(function (k) {
      var v = VARS[k];
      return "<tr><td style='white-space:nowrap'>" + v.curto + "<br><span style='color:#5b6773;font-size:.72rem'>" + v.un + "</span></td>" + DATAS.map(function (d, i) {
        var x = valor(f.m, k, i), n = nivelM(f.m, k, i);
        return "<td class='n" + (n || 0) + "' style='" + (n ? "background:" + NIV[n].c + ";color:" + NIV[n].t : "") + "' title='" + (n == null ? "sem dado" : NIV[n].n) + "'>" + num(x, v.casas) + "</td>";
      }).join("") + "</tr>";
    }).join("");
    el.innerHTML = "<button class='ia-fx' aria-label='Fechar ficha do município'>×</button><h3>" + esc(f.n) + "</h3><div style='overflow-x:auto'><table>" + cab + lin + "</table></div>" +
      "<p class='ia-nota'>Valores extremos do ECMWF entre os pixels que tocam o município (maior valor; para umidade, o menor). Células coloridas atingem os critérios de alerta.</p>";
    el.querySelector(".ia-fx").onclick = fecha;
  }

  /* ---------------- sobre ---------------- */
  function montaSobre() {
    $("ia-sobre").innerHTML = "<p>Para cada município, o robô de previsão do INEMA lê a grade de " + gradeTxt(true) + " do modelo <b>ECMWF IFS</b> (dados abertos do Centro Europeu) e guarda, a cada dia (00h–24h, horário da Bahia), o <b>maior valor</b> previsto em pelo menos 10% da área do município (para a umidade relativa, o <b>menor</b>), para um ponto isolado de serra ou de borda não decidir sozinho. Temperatura, umidade e rajada também consideram a previsão para a sede, na grade de 9 km. Logo depois de cada rodada, a grade é a de 0,25° (≈ 28 km); umas 2 horas mais tarde o Centro Europeu publica a de 0,1° (≈ 11 km), e o robô refaz a conta com ela. " +
      "O valor é arredondado para o número inteiro e comparado com três faixas; o município recebe a cor da faixa atingida. O potencial de tempestade é classificado pelo robô, pixel a pixel, combinando CAPE e chuva convectiva na mesma janela de 6 h. Em \"Todos os alertas\", vale o maior nível entre todas as variáveis. A previsão é atualizada duas vezes por dia: de madrugada, com a rodada das 00 UTC, e por volta das 17h30, com a das 12 UTC. À tarde, o dia de hoje junta as duas: até as 9h vale a rodada das 00 UTC e, das 9h em diante, a das 12 UTC. Se a rodada das 12 UTC atrasar, continua a das 00 UTC; a que está em uso aparece no alto do painel.</p>" +
      "<table><tr><th>Alerta</th><th>Valor do modelo</th><th>Atenção</th><th>Alerta</th><th>Alerta máximo</th></tr>" + Object.keys(VARS).map(function (k) { var v = VARS[k]; return "<tr><td>" + v.nome + "</td><td>" + v.oque + "</td><td>" + faixa(k, 1) + "</td><td>" + faixa(k, 2) + "</td><td>" + faixa(k, 3) + "</td></tr>"; }).join("") + "</table>" +
      "<p><b>Limitações.</b> Um modelo global com pixels de 11 a 28 km suaviza os extremos locais. Pancadas de chuva convectivas, rajadas de tempestades e máximas em vales e cidades podem ser bem mais fortes que o previsto. A chuva em 6 h usa os passos do ECMWF. O potencial de tempestade indica condições favoráveis; tempestades isoladas podem ocorrer fora das áreas destacadas, e os dados abertos do ECMWF não incluem previsão de raios. A confiabilidade diminui a cada dia de antecedência.</p>" +
      "<p><b>Referências.</b> INMET: critérios dos avisos meteorológicos (alertas2.inmet.gov.br) para acumulado de chuva, baixa umidade e ventos. OMS: umidade relativa abaixo de 30 % é inadequada à saúde humana. Protocolo de cores amarelo, laranja e vermelho conforme o padrão CAP (Common Alerting Protocol) e o Meteoalarm, usados pelo INMET e pela Defesa Civil.</p>";
  }

  /* ---------------- CSV e URL ---------------- */
  function arquivo(blob, nome) { var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nome; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }
  function nomeArq(ext) { return "alertas_" + S.v + "_" + DATAS[S.d] + "." + ext; }
  function titulo() { return (S.v === "todos" ? "Todos os alertas" : VARS[S.v].nome) + " — " + dataTxt(DATAS[S.d], true) + "/" + DATAS[S.d].slice(0, 4); }

  /* PNG desenhado direto dos polígonos (sem o mapa de fundo), com título, legenda e fonte */
  function png() {
    var W = 1400, H = 1560, M = 40, TOP = 150, BOT = 190, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    var g = cv.getContext("2d"), x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    MUN.f.forEach(function (f) { f.g.forEach(function (r) { r.forEach(function (q) { if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; }); }); });
    var kx = Math.cos((y0 + y1) / 2 * Math.PI / 180), sc = Math.min((W - 2 * M) / ((x1 - x0) * kx), (H - TOP - BOT) / (y1 - y0));
    var ox = (W - (x1 - x0) * kx * sc) / 2, oy = TOP + (H - TOP - BOT - (y1 - y0) * sc) / 2;
    function P(q) { return [ox + (q[0] - x0) * kx * sc, oy + (y1 - q[1]) * sc]; }
    function anel(r) { r.forEach(function (q, i) { var p = P(q); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }); g.closePath(); }
    g.fillStyle = "#fff"; g.fillRect(0, 0, W, H);
    MUN.f.forEach(function (f) { var a = f.a || { n: null }; g.beginPath(); f.g.forEach(anel); g.fillStyle = a.n == null ? "#ffffff" : NIV[a.n].c; g.fill("evenodd"); g.strokeStyle = "#8c97a3"; g.lineWidth = .7; g.stroke(); });
    var lim = LIMITE.f || []; g.strokeStyle = "#1d2733"; g.lineWidth = 2; lim.forEach(function (f) { g.beginPath(); f.g.forEach(anel); g.stroke(); });
    g.fillStyle = "#0b4f8a"; g.font = "bold 34px system-ui,Segoe UI,Arial"; g.fillText("Alertas automáticos — Bahia", M, 58);
    g.fillStyle = "#1d2733"; g.font = "26px system-ui,Segoe UI,Arial"; g.fillText(titulo(), M, 98);
    g.fillStyle = "#5b6773"; g.font = "18px system-ui,Segoe UI,Arial"; g.fillText("Previsão ECMWF, rodada " + D.modelos.ecmwf.rodada.replace("T", " ").replace("Z", " UTC") + " · maior (ou menor) valor do modelo no município", M, 128);
    var c = contagem(S.d), ly = H - BOT + 30, lx = M;
    [3, 2, 1, 0].forEach(function (n) {
      g.fillStyle = NIV[n].c; g.fillRect(lx, ly, 26, 20); g.strokeStyle = "#8c97a3"; g.strokeRect(lx, ly, 26, 20);
      var txt = NIV[n].n + (n ? " (" + c[n] + ")" : "") + (!membros(S.v) && n && !VARS[S.v].faixas ? ": " + faixa(S.v, n) : "");
      g.fillStyle = "#1d2733"; g.font = "18px system-ui,Segoe UI,Arial"; g.fillText(txt, lx + 34, ly + 16); lx += g.measureText(txt).width + 70;
      if (lx > W - 300) { lx = M; ly += 32; }
    });
    g.fillStyle = "#7a4b00"; g.font = "bold 17px system-ui,Segoe UI,Arial";
    g.fillText("Página automática: não substitui os alertas da Sala de Situação do INEMA, elaborados por hidrólogos e meteorologistas.", M, H - 70);
    g.fillStyle = "#5b6773"; g.font = "16px system-ui,Segoe UI,Arial";
    g.fillText("Fonte: ECMWF IFS " + gradeTxt() + " (dados abertos), processado pelo INEMA · malha IBGE 2024 · gerado em " + new Date().toLocaleString("pt-BR"), M, H - 40);
    cv.toBlob(function (b) { arquivo(b, nomeArq("png")); }, "image/png");
  }

  /* GeoJSON para QGIS: um polígono por município (anéis internos viram buracos), com nível e valores do dia */
  function dentro(pt, r) { var c = false; for (var i = 0, j = r.length - 1; i < r.length; j = i++) { var a = r[i], b = r[j]; if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
  function fecha_(r) { var a = r[0], b = r[r.length - 1]; return a[0] === b[0] && a[1] === b[1] ? r : r.concat([a]); }
  function geom(rs) {
    var prof = rs.map(function (r, i) { return rs.filter(function (o, j) { return j !== i && dentro(r[0], o); }).length; }), polis = [];
    rs.forEach(function (r, i) { if (prof[i] % 2 === 0) polis.push([fecha_(r)]); });
    rs.forEach(function (r, i) { if (prof[i] % 2 === 1) { var dono = polis.filter(function (p) { return dentro(r[0], p[0]); })[0]; if (dono) dono.push(fecha_(r)); } });
    return polis.length === 1 ? { type: "Polygon", coordinates: polis[0] } : { type: "MultiPolygon", coordinates: polis };
  }
  function geojson() {
    var fs = MUN.f.map(function (f) {
      var a = f.a || { n: null }, pr = { municipio: f.n, data: DATAS[S.d], alerta: S.v === "todos" ? "todos" : VARS[S.v].nome, nivel: a.n, nivel_nome: a.n == null ? "sem dado" : NIV[a.n].n,
        variavel_do_nivel: a.k ? VARS[a.k].nome : null, cor: a.n == null ? null : NIV[a.n].c };
      Object.keys(VARS).forEach(function (k) { var x = f.m ? valor(f.m, k, S.d) : null; pr["valor_" + k] = x == null ? null : x; pr["nivel_" + k] = f.m ? nivelM(f.m, k, S.d) : null; });
      return { type: "Feature", properties: pr, geometry: geom(f.g) };
    });
    var gj = { type: "FeatureCollection", name: "alertas_" + S.v + "_" + DATAS[S.d], crs: { type: "name", properties: { name: "urn:ogc:def:crs:OGC:1.3:CRS84" } },
      metadata: { fonte: "ECMWF IFS " + gradeTxt() + " (dados abertos), processado pelo INEMA", rodada: D.modelos.ecmwf.rodada, aviso: "Página automática: não substitui os alertas da Sala de Situação do INEMA." }, features: fs };
    arquivo(new Blob([JSON.stringify(gj)], { type: "application/geo+json" }), nomeArq("geojson"));
  }

  function csv() {
    var ks = Object.keys(VARS), linhas = [["municipio", "data"].concat(ks.map(function (k) { return VARS[k].campo + "_" + VARS[k].un.replace("°", ""); }), ks.map(function (k) { return "nivel_" + k; })).join(";")];
    MUN.f.slice().sort(function (a, b) { return a.n.localeCompare(b.n, "pt-BR"); }).forEach(function (f) {
      DATAS.forEach(function (d, i) {
        if (!f.m) return;
        linhas.push([f.n, d].concat(ks.map(function (k) { var x = valor(f.m, k, i); return x == null ? "" : String(x).replace(".", ","); }), ks.map(function (k) { var n = nivelM(f.m, k, i); return n == null ? "" : NIV[n].n; })).join(";"));
      });
    });
    var blob = new Blob(["﻿" + linhas.join("\r\n")], { type: "text/csv;charset=utf-8" }), a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "alertas_automaticos_ecmwf_" + DATAS[0] + ".csv"; document.body.appendChild(a); a.click(); a.remove();
  }
  function url() {
    try { var q = new URLSearchParams(location.search); q.set("var", S.v); q.set("dia", S.d); if (S.mun) q.set("municipio", S.mun); else q.delete("municipio"); history.replaceState(null, "", location.pathname + "?" + q.toString() + location.hash); } catch (e) { /* ignora */ }
  }
})();
