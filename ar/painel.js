/* INEMA · Tempo e Clima — Qualidade do ar (rede CETREL/INEMA, Região Metropolitana de Salvador e Polo de Camaçari).
   Monta o painel dentro de <div id="inema-ar"></div>.
   Dados: ar/status.json (últimos 7 dias, hora a hora) e ar/historico.json (tudo o que o robô já guardou), no ramo
   dados-ar (robô ar/gerar_ar.py). Fontes: MonitorAr/MMA (IQAr por poluente) e Open-Meteo (vento, modelo).
   Teste local: window.INEMA_AR_DADOS = URL do status.json; window.INEMA_AR_HIST = URL do historico.json. */
(function () {
  "use strict";
  var RAIZ = document.getElementById("inema-ar");
  if (!RAIZ || RAIZ.getAttribute("data-montado")) return;
  RAIZ.setAttribute("data-montado", "1");
  var REPO = "aldirioalmeida-cpu/previsao-municipios-ba", CDN = "https://cdn.jsdelivr.net/gh/" + REPO;
  var P = "#inema-ar ";

  // cores das classes do IQAr (Orientação Técnica IQAr, MMA, jan/2025, Quadro 1) e cor do texto sobre elas (≥ 4,5:1);
  // f = versão clara para o fundo dos gráficos. Amarelo e laranja têm pouco contraste com o branco: sempre com contorno escuro.
  var CL = {
    "Boa": { c: "#4ea72e", t: "#1d2733", f: "#dceed5" },
    "Moderada": { c: "#f6d300", t: "#1d2733", f: "#fdf6cc" },
    "Ruim": { c: "#ee8a2b", t: "#1d2733", f: "#fce8d5" },
    "Muito ruim": { c: "#cb0c19", t: "#fff", f: "#f5cfd1" },
    "Péssima": { c: "#95105f", t: "#fff", f: "#eacfdf" }
  };
  var SEM = { c: "#c9d2dc", t: "#1d2733", f: "#eef1f4" };
  var NOME = { "MP2.5": "MP2,5", "MP10": "MP10", "O3": "O₃", "NO2": "NO₂", "SO2": "SO₂", "CO": "CO" };
  var LONGO = { "MP2.5": "Partículas finas (MP2,5)", "MP10": "Partículas inaláveis (MP10)", "O3": "Ozônio (O₃)",
    "NO2": "Dióxido de nitrogênio (NO₂)", "SO2": "Dióxido de enxofre (SO₂)", "CO": "Monóxido de carbono (CO)" };
  var SAUDE = {
    "Boa": "Dentro do valor recomendado pela OMS.",
    "Moderada": "Pessoas de grupos sensíveis (crianças, idosos e quem tem doenças respiratórias e cardíacas) podem ter sintomas como tosse seca e cansaço. A população em geral não é afetada.",
    "Ruim": "Toda a população pode ter sintomas como tosse seca, cansaço, ardor nos olhos, nariz e garganta. Grupos sensíveis podem ter efeitos mais sérios.",
    "Muito ruim": "Toda a população pode ter agravamento dos sintomas e falta de ar e respiração ofegante. Efeitos ainda mais graves nos grupos sensíveis.",
    "Péssima": "Toda a população pode ter sérios riscos de manifestação de doenças respiratórias e cardiovasculares, e aumento de mortes prematuras em pessoas de grupos sensíveis."
  };

  var CSS =
    "#inema-ar{--az:#0b4f8a;--tx:#17212b;--tx2:#52606d;--ln:#dde3ea;--fd:#f4f7fa;--al:#b3261e;--av:#8a5a00;font-family:inherit;color:var(--tx);font-size:1rem;line-height:1.45;margin:14px 0 0}" +
    P + "*{box-sizing:border-box}" + P + ":focus-visible{outline:3px solid #0b4f8a!important;outline-offset:2px!important}" +
    P + ".ar-sr{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}" +
    P + "h2{margin:0;color:var(--az);font-size:1.3em;line-height:1.2}" + P + "h3{margin:0 0 6px;font-size:1.05em;color:var(--az)}" +
    P + ".ar-sub{font-size:.86em;color:var(--tx2);margin:2px 0 0}" + P + ".ar-lead{margin:4px 0 0;max-width:62em}" + P + ".ar-polinfo{font-size:.84em;color:var(--tx2);flex-basis:100%;margin:-2px 0 0}" +
    P + ".ar-tabd{max-height:320px;overflow:auto;margin:6px 0 0}" + P + ".ar-tabd table{border-collapse:collapse;font-size:.85em;width:100%}" + P + ".ar-tabd th," + P + ".ar-tabd td{border-bottom:1px solid var(--ln);padding:3px 8px;text-align:right;white-space:nowrap}" + P + ".ar-tabd th:first-child," + P + ".ar-tabd td:first-child{text-align:left}" + P + ".ar-tabd th{position:sticky;top:0;background:#eef2f6}" +
    P + ".ar-sum{margin:6px 0;font-size:.92em}" +
    P + ".ar-top{display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px;align-items:flex-start;margin:0 0 10px}" +
    P + ".ar-btn{font:inherit;cursor:pointer;border:1px solid #9aa7b4;background:#fff;color:var(--tx);border-radius:10px;padding:6px 12px;min-height:40px}" +
    P + ".ar-btn:hover{border-color:var(--az)}" + P + ".ar-btn.pri{background:var(--az);border-color:var(--az);color:#fff;font-weight:600}" +
    P + ".ar-alertas{margin:0 0 12px}" + P + ".ar-al{display:flex;gap:10px;align-items:flex-start;border:1px solid #e6b3ae;border-left:6px solid var(--al);background:#fdf1f0;border-radius:10px;padding:8px 12px;margin:0 0 6px}" +
    P + ".ar-al.av{border-color:#ecd39a;border-left-color:#c58a00;background:#fff8e6}" + P + ".ar-al.ok{border-color:#bfe0c7;border-left-color:#1e8f3e;background:#eff8f1}" +
    P + ".ar-al b{display:block}" + P + ".ar-al small{color:var(--tx2)}" + P + ".ar-al .ic{flex:none;font-weight:700;width:24px;height:24px;border-radius:50%;display:grid;place-items:center;color:#fff;background:var(--al)}" +
    P + ".ar-al.av .ic{background:var(--av)}" + P + ".ar-al.ok .ic{background:#1e8f3e}" +
    P + ".ar-ctl{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;margin:0 0 10px}" +
    P + ".ar-pols{display:flex;flex-wrap:wrap;gap:6px}" + P + ".ar-pols button{font:inherit;cursor:pointer;border:1px solid #9aa7b4;background:#fff;border-radius:999px;padding:5px 12px;min-height:36px}" +
    P + ".ar-pols button[aria-pressed=true]{background:var(--az);border-color:var(--az);color:#fff;font-weight:600}" +
    P + ".ar-hora{display:flex;gap:8px;align-items:center;flex:1 1 320px}" + P + ".ar-hora input{flex:1;min-width:120px;accent-color:var(--az)}" + P + ".ar-hora output{font-weight:600;min-width:96px;font-variant-numeric:tabular-nums}" +
    P + ".ar-grid{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:14px;align-items:start}" +
    P + "#ar-map{height:480px;border:1px solid var(--ln);border-radius:12px;background:#eef2f5;z-index:0}" +
    P + ".leaflet-container{font:inherit}" + P + ".ar-mk{position:relative;width:32px;height:32px;border-radius:50%;cursor:pointer}" + P + ".ar-mk svg{position:absolute;left:-16px;top:-16px;overflow:visible;pointer-events:none}" +
    P + ".leaflet-marker-icon:focus-visible{outline:3px solid #0b4f8a!important;outline-offset:3px;border-radius:50%}" + P + ".ar-vcel{display:none}" + P + "#ar-agora{white-space:nowrap}" +
    P + ".ar-leg{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:.82em;color:var(--tx2);margin:6px 0 0;align-items:center}" + P + ".ar-leg i{display:inline-block;width:14px;height:14px;border-radius:50%;vertical-align:-2px;margin-right:4px;border:1px solid rgba(0,0,0,.25)}" +
    P + ".ar-lista{border:1px solid var(--ln);border-radius:12px;overflow:auto;max-height:520px;background:#fff}" +
    P + ".ar-lista table{border-collapse:collapse;width:100%;font-size:.9em}" + P + ".ar-lista th{position:sticky;top:0;background:#eef2f6;text-align:left;padding:6px 8px;font-weight:600;z-index:1}" +
    P + ".ar-lista td{padding:6px 8px;border-top:1px solid var(--ln);vertical-align:top}" + P + ".ar-lista tr[aria-selected=true] td{background:#e8f1fb}" +
    P + ".ar-lnk{font:inherit;font-weight:600;color:var(--az);background:none;border:0;padding:0;cursor:pointer;text-align:left;text-decoration:underline;text-underline-offset:2px}" +
    P + ".ar-chips{display:flex;flex-wrap:wrap;gap:4px}" + P + ".ar-chip{display:inline-flex;gap:4px;align-items:center;border-radius:6px;padding:1px 6px;font-size:.84em;font-variant-numeric:tabular-nums;white-space:nowrap;border:1px solid rgba(0,0,0,.15)}" +
    P + ".ar-chip.sel{outline:2px solid var(--tx);outline-offset:1px}" + P + ".ar-chip .w{font-weight:700}" +
    P + ".ar-cod{color:var(--tx2);font-size:.86em}" +
    P + ".ar-det{margin:16px 0 0;border:1px solid var(--ln);border-radius:12px;padding:12px 14px;background:#fff}" +
    P + ".ar-det .ar-ctl label{font-size:.9em;color:var(--tx2);display:flex;gap:6px;align-items:center}" +
    P + ".ar-det select{font:inherit;border:1px solid #9aa7b4;border-radius:8px;padding:5px 8px;min-height:38px;background:#fff;color:var(--tx)}" +
    P + ".ar-seg{display:inline-flex;border:1px solid #9aa7b4;border-radius:10px;overflow:hidden}" + P + ".ar-seg button{font:inherit;border:0;background:#fff;padding:6px 10px;cursor:pointer;min-height:36px}" +
    P + ".ar-seg button+button{border-left:1px solid #9aa7b4}" + P + ".ar-seg button[aria-pressed=true]{background:var(--az);color:#fff;font-weight:600}" +
    P + ".ar-graf{position:relative}" + P + ".ar-graf svg{width:100%;height:auto;display:block}" +
    P + ".ar-tip{position:absolute;pointer-events:none;background:#17212b;color:#fff;border-radius:8px;padding:6px 9px;font-size:.82em;line-height:1.35;white-space:nowrap;z-index:2;display:none}" +
    P + ".ar-resumo{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:8px;margin:8px 0}" +
    P + ".ar-resumo div{background:var(--fd);border-radius:10px;padding:8px 10px}" + P + ".ar-resumo b{display:block;font-size:1.15em;font-variant-numeric:tabular-nums}" + P + ".ar-resumo span{font-size:.8em;color:var(--tx2)}" +
    P + ".ar-saude{border-left:4px solid var(--c);background:var(--f);border-radius:8px;padding:6px 10px;font-size:.9em;margin:8px 0}" +
    P + ".ar-exp{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:12px 0 0;padding:10px 0 0;border-top:1px solid var(--ln)}" +
    P + ".ar-nota{font-size:.84em;color:var(--tx2);margin:12px 0 0}" + P + ".ar-nota summary{cursor:pointer;font-weight:600;color:var(--az)}" + P + ".ar-nota li{margin:3px 0}" +
    P + ".ar-nota table{border-collapse:collapse;margin:6px 0;font-size:.95em}" + P + ".ar-nota td," + P + ".ar-nota th{border:1px solid var(--ln);padding:3px 7px;text-align:left}" +
    "@media (max-width:900px){" + P + ".ar-grid{grid-template-columns:1fr}" + P + "#ar-map{height:380px}" + P + ".ar-lista{max-height:none}}" +
    "@media (max-width:600px){" + P + "#ar-map{height:320px}" + P + ".ar-hora{flex-basis:100%;flex-wrap:wrap;min-width:0}" + P + ".ar-hora input{flex:1 1 100%;order:3;min-width:0}" + P + ".ar-hora output{min-width:0}" + P + ".ar-lista td:nth-child(2){display:none}" + P + ".ar-lista th:nth-child(2){display:none}" + P + ".ar-vcel{display:block}" +
    P + ".ar-al small{display:none}" + P + ".ar-al.aberto small{display:block}" + P + ".ar-resumo b{font-size:1em}}";
  var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);

  // ---------- utilidades ----------
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function nf(v, d) { return v == null ? "–" : (+v).toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function json(u) { return fetch(u, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }); }
  function comT(u) { return u + (u.indexOf("?") < 0 ? "?t=" : "&t=") + Date.now(); }
  function carregaScript(u) { return new Promise(function (ok, erro) { var s = document.createElement("script"); s.src = u; s.onload = ok; s.onerror = function () { erro(new Error("não carregou " + u)); }; document.head.appendChild(s); }); }
  function carregaCss(u) { var l = document.createElement("link"); l.rel = "stylesheet"; l.href = u; document.head.appendChild(l); }
  var BASE_DADOS = null;      // CDN@<commit>/ dos dados (para buscar o histórico do mesmo commit)
  function carrega() {
    if (window.INEMA_AR_DADOS) return json(comT(window.INEMA_AR_DADOS));
    return json(comT(CDN + "@dados-ar/info.json")).then(function (i) { BASE_DADOS = CDN + "@" + i.commit + "/"; return json(BASE_DADOS + "ar/status.json"); });
  }
  function carregaHist() {
    if (window.INEMA_AR_HIST) return json(comT(window.INEMA_AR_HIST));
    return (BASE_DADOS ? Promise.resolve(BASE_DADOS) : json(comT(CDN + "@dados-ar/info.json")).then(function (i) { return CDN + "@" + i.commit + "/"; }))
      .then(function (b) { return json(b + "ar/historico.json"); });
  }
  // horas locais "AAAA-MM-DDTHH"
  function tAdd(t, h) { var d = new Date(Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8, 10), +t.slice(11, 13) + h)); return d.toISOString().slice(0, 13); }
  function tDif(a, b) { return Math.round((Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10), +b.slice(11, 13)) - Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10), +a.slice(11, 13))) / 36e5); }
  function tTxt(t) { return t ? t.slice(8, 10) + "/" + t.slice(5, 7) + " " + t.slice(11, 13) + "h" : "–"; }
  function dirTxt(d) { return d == null ? "" : ["N", "NE", "L", "SE", "S", "SO", "O", "NO"][Math.round(((d % 360) + 360) % 360 / 45) % 8]; }

  function classe(iq) {
    if (iq == null) return null;
    var cs = D.classes || [];
    for (var i = 0; i < cs.length; i++) if (iq <= cs[i][2] + 0.999) return cs[i][0];
    return "Péssima";
  }
  function cor(iq) { var c = classe(iq); return c ? CL[c] : SEM; }
  function conc(pol, iq) {
    var fx = D.faixas[pol]; if (iq == null || !fx) return null;
    var c = fx.c, lim = [[0, 40], [40, 80], [80, 120], [120, 200], [200, 400]];
    if (iq >= 400) return c[5];     // índice saturado: concentração desconhecida acima deste valor (texto "≥")
    for (var k = 0; k < lim.length; k++) if (iq <= lim[k][1] || k === lim.length - 1) return c[k] + (Math.min(iq, lim[k][1]) - lim[k][0]) * (c[k + 1] - c[k]) / (lim[k][1] - lim[k][0]);
    return null;
  }
  // nível de sinalização, pelo mesmo critério da classe (Orientação Técnica do IQAr):
  // 2 = acima do nível do padrão vigente da CONAMA 506/2024 (Ruim ou pior; CO: fora de Boa); 1 = acima do Padrão Final / OMS (fora de Boa); 0 = Boa
  function nivel(pol, iq) {
    var c = classe(iq);
    if (!c || c === "Boa") return 0;
    if (pol === "CO" || (c !== "Moderada")) return 2;
    return 1;
  }
  // subida brusca num índice de média de 24 h ou 8 h (sinal de dado a conferir)
  function brusca(sid, pol, t) {
    var hp = (HI[sid] || {})[pol] || {}, v = hp[t], a = hp[tAdd(t, -3)];
    return v != null && a != null && D.faixas[pol] && D.faixas[pol].media !== "1 h" && v - a > 50;
  }
  function un(pol) { return (D.faixas[pol] || {}).un || ""; }
  function cdec(pol) { return pol === "CO" ? 1 : 0; }

  // ---------- estado e dados ----------
  var D, HI = {}, VE = {}, ME = {}, HIST_OK = false, EST = {}, HORAS = [], S = { pol: "pior", i: 0, sid: null, dpol: null, per: 72, modo: "iqar", comp: false };
  var mapa = null, marcas = {};

  function indexa(d) {     // status.json -> mapas por hora (HI[sid][pol][t], VE[sid][t], ME[sid][t])
    HORAS = []; for (var k = 0; k < d.n; k++) HORAS.push(tAdd(d.ini, k));
    d.estacoes.forEach(function (e) {
      EST[e.id] = e; var hi = HI[e.id] = HI[e.id] || {};
      e.poluentes.forEach(function (p) { var hp = hi[p] = hi[p] || {}; (e.serie[p] || []).forEach(function (v, k) { if (v != null) hp[HORAS[k]] = v; }); });
      var ve = VE[e.id] = VE[e.id] || {}; (e.vento || []).forEach(function (v, k) { if (v) ve[HORAS[k]] = v; });
      var me = ME[e.id] = ME[e.id] || {}; (e.met || []).forEach(function (v, k) { if (v) me[HORAS[k]] = v; });
    });
  }
  function juntaHist(h) {
    Object.keys(h.iqar || {}).forEach(function (sid) { var hi = HI[sid] = HI[sid] || {}; Object.keys(h.iqar[sid]).forEach(function (p) { var hp = hi[p] = hi[p] || {}; var o = h.iqar[sid][p]; for (var t in o) hp[t] = o[t]; }); });
    Object.keys(h.vento || {}).forEach(function (sid) { var v = VE[sid] = VE[sid] || {}; for (var t in h.vento[sid]) v[t] = h.vento[sid][t]; });
    Object.keys(h.met || {}).forEach(function (sid) { var v = ME[sid] = ME[sid] || {}; for (var t in h.met[sid]) v[t] = h.met[sid][t]; });
    HIST_OK = true;
  }
  function primeiraHora() { var m = null; Object.keys(HI).forEach(function (s) { Object.keys(HI[s]).forEach(function (p) { for (var t in HI[s][p]) if (!m || t < m) m = t; }); }); return m; }
  function valor(sid, pol, t) {
    var hi = HI[sid] || {};
    if (pol !== "pior") { var v = (hi[pol] || {})[t]; return v == null ? null : v; }
    var m = null, mp = null; Object.keys(hi).forEach(function (p) { var v = hi[p][t]; if (v != null && (m == null || v > m)) { m = v; mp = p; } });
    return m == null ? null : { v: m, p: mp };
  }
  function ativa(e) { return e.atual && Object.keys(e.atual).some(function (p) { var a = e.atual[p]; return a.t && tDif(a.t, HORAS[HORAS.length - 1]) <= 72; }); }

  // ---------- montagem ----------
  function monta() {
    indexa(D);
    var ult = 0; HORAS.forEach(function (t, k) { Object.keys(HI).forEach(function (s) { if (valor(s, "pior", t)) ult = Math.max(ult, k); }); });
    S.i = ult;
    var lista = D.estacoes.filter(ativa);
    S.sid = S.sid || (lista.slice().sort(function (a, b) { return ((b.pior || {}).iqar || 0) - ((a.pior || {}).iqar || 0); })[0] || D.estacoes[0]).id;
    var pols = (D.ordem || []).filter(function (p) { return D.estacoes.some(function (e) { return e.poluentes.indexOf(p) >= 0; }); });
    RAIZ.innerHTML =
      "<div class='ar-top'><div><h2>Qualidade do ar — Região Metropolitana de Salvador e Polo de Camaçari</h2>" +
      "<p class='ar-lead'>Veja como está o ar nas estações de monitoramento de Salvador, Candeias, Camaçari, Dias d'Ávila e São Sebastião do Passé e consulte as horas anteriores.</p>" +
      "<p class='ar-sub'>Rede CETREL/INEMA · " + D.estacoes.filter(ativa).length + " estações em operação de " + D.estacoes.length + " · atualizado às " + esc(D.gerado_em.slice(11, 13)) + "h de " + esc(D.gerado_em.slice(8, 10) + "/" + D.gerado_em.slice(5, 7)) + " (hora da Bahia), último dado das estações: " + esc(tTxt(HORAS[S.i])) + " (a fonte publica com atraso) · atualiza de hora em hora · " +
      "<b>dados preliminares</b>, transmitidos automaticamente e sujeitos a revisão</p></div>" +
      "<button type='button' class='ar-btn' id='ar-csv-top'>Exportar dados ↓</button></div>" +
      "<div class='ar-alertas' id='ar-alertas'></div><p class='ar-sr' id='ar-anun' aria-live='polite'></p>" +
      "<div class='ar-ctl'><div class='ar-pols' role='group' aria-label='Poluente exibido no mapa e na lista'>" +
      "<button type='button' data-p='pior' aria-pressed='true' title='Para cada estação, o poluente com o maior índice'>Pior índice</button>" +
      pols.map(function (p) { return "<button type='button' data-p='" + p + "' aria-pressed='false' title='" + esc(LONGO[p]) + "'>" + NOME[p] + "</button>"; }).join("") + "</div>" +
      "<div class='ar-hora'><label for='ar-h' class='ar-cod'>Hora</label><input type='range' id='ar-h' min='0' max='" + (HORAS.length - 1) + "' value='" + S.i + "' aria-describedby='ar-hv'>" +
      "<output id='ar-hv' for='ar-h'></output><button type='button' class='ar-btn' id='ar-agora' title='Voltar para a última hora com dados'>Agora</button></div><p class='ar-polinfo' id='ar-polinfo' aria-live='polite'></p></div>" +
      "<div class='ar-grid'><div><div id='ar-map' role='region' aria-label='Mapa das estações de qualidade do ar'></div><div class='ar-leg' id='ar-leg'></div></div>" +
      "<div class='ar-lista' id='ar-lista'></div></div>" +
      "<section class='ar-det' id='ar-det' aria-labelledby='ar-dtit'></section>" +
      "<details class='ar-nota'><summary>Como ler este painel</summary>" + notaHTML() + "</details>";
    RAIZ.querySelectorAll(".ar-pols button").forEach(function (b) { b.onclick = function () { S.pol = b.getAttribute("data-p"); if (S.pol !== "pior") S.dpol = S.pol; RAIZ.querySelectorAll(".ar-pols button").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); }); atualiza(); detalhe(); }; });
    var hr = document.getElementById("ar-h");
    hr.oninput = function () { S.i = +hr.value; atualiza(); };
    document.getElementById("ar-agora").onclick = function () { S.i = ult; hr.value = ult; atualiza(); };
    document.getElementById("ar-csv-top").onclick = function () { rola(document.getElementById("ar-exp-est"), "center"); var b = document.getElementById("ar-exp-est"); if (b) b.focus(); };
    alertas();
    legenda();
    iniciaMapa();
    atualiza();
    detalhe();
  }

  function notaHTML() {
    var fx = D.faixas, l = D.limites;
    var linhas = (D.ordem || []).filter(function (p) { return fx[p]; }).map(function (p) {
      return "<tr><td>" + LONGO[p] + "</td><td>" + esc(fx[p].media) + "</td><td>" + nf(l[p].padrao, cdec(p)) + " " + esc(fx[p].un) + " (" + esc(l[p].etapa) + ")</td><td>" + nf(l[p].oms, cdec(p)) + " " + esc(fx[p].un) + "</td></tr>";
    }).join("");
    return "<ul>" +
      "<li><b>IQAr</b> é o índice de qualidade do ar de cada poluente (0 a 40 Boa, 41 a 80 Moderada, 81 a 120 Ruim, 121 a 200 Muito ruim, acima de 200 Péssima). A cor da estação no mapa é a classe do poluente escolhido, ou do pior poluente.</li>" +
      "<li>O MonitorAr informa só o índice. A <b>concentração</b> mostrada é <b>estimada</b> a partir do índice (interpolação linear em cada faixa do IQAr), referida à média que a norma prevê para o índice (1 h, 8 h ou 24 h); o MonitorAr não detalha como calcula a média a cada hora.</li>" +
      "<li><b>Sinalização:</b> ▲ “acima do valor recomendado pela OMS” quando o índice passa de 40 (fim da faixa Boa, igual ao Padrão Final da CONAMA 506/2024 e à diretriz da OMS de 2021); ! “acima do padrão vigente” quando passa de 80 (etapa PI-2 da CONAMA 506/2024, em vigor desde 2025; para o CO, que já está no Padrão Final, acima de 40). " +
      "São <b>valores indicativos</b>: a ultrapassagem formal de um padrão depende de dado validado e de média representativa. Este painel não declara episódios críticos (Atenção, Alerta, Emergência), que cabem ao órgão ambiental.</li>" +
      "<li>Uma subida brusca num índice de média de 24 h ou 8 h é sinalizada como possível falha de medição, até a validação dos dados.</li>" +
      "<li><b>Vento:</b> a seta indica, aproximadamente, para onde o ar se desloca; o tamanho cresce com a velocidade; um anel tracejado indica calmaria. Direção e velocidade vêm de modelo (Open-Meteo, grade de alguns quilômetros) no ponto de cada estação e podem diferir do vento local (brisa da Baía, calmaria e inversão noturna). " +
      "A velocidade medida pela estação, quando existe, aparece no detalhe, em km/h; a velocidade do modelo também é mostrada em km/h.</li>" +
      "<li>Os dados são <b>preliminares</b> (ainda não validados) e podem mudar. O histórico começa em " + esc(tTxt(primeiraHora())) + " e cresce a cada hora.</li>" +
      "<li>Fontes: rede de monitoramento CETREL/INEMA, via MonitorAr (Ministério do Meio Ambiente e Mudança do Clima); vento: Open-Meteo. Índice e classes: Orientação Técnica IQAr (MMA, jan/2025) e Resolução CONAMA 506/2024; efeitos à saúde: Cetesb. " +
      "Histórico anual oficial: <a href='https://dados.mma.gov.br/dataset/ar-puro-monitorar' target='_blank' rel='noopener'>dados abertos do MMA</a>.</li></ul>" +
      "<table><thead><tr><th>Poluente</th><th>Média do índice</th><th>Padrão vigente (CONAMA 506)</th><th>OMS 2021 / Padrão Final</th></tr></thead><tbody>" + linhas + "</tbody></table>";
  }

  function alertas() {
    var el = document.getElementById("ar-alertas"), it = [];
    D.estacoes.forEach(function (e) {
      Object.keys(e.atual || {}).forEach(function (p) {
        var a = e.atual[p]; if (!a.t || tDif(a.t, HORAS[HORAS.length - 1]) > 6) return;
        var nv = nivel(p, a.iqar); if (!nv) return;
        var br = brusca(e.id, p, a.t);
        it.push({ e: e, p: p, a: a, nv: nv, br: br, g: br ? 0.5 : nv });     // valor atípico: fica em amarelo, depois dos alertas
      });
    });
    it.sort(function (x, y) { return y.g - x.g || y.a.iqar - x.a.iqar; });
    var nRec = D.estacoes.filter(function (e) { return Object.keys(e.atual || {}).some(function (p) { var a = e.atual[p]; return a.t && tDif(a.t, HORAS[HORAS.length - 1]) <= 6; }); }).length;
    if (!it.length) { el.innerHTML = "<div class='ar-al ok'><span class='ic' aria-hidden='true'>✓</span><div><b>Nenhuma sinalização nas " + nRec + " estações com dados recentes</b> (dos poluentes que cada uma mede): todos dentro do valor recomendado pela OMS.</div></div>"; return; }
    el.innerHTML = it.slice(0, 6).map(function (x) {
      var l = D.limites[x.p], c = conc(x.p, x.a.iqar), med = D.faixas[x.p].media;
      var txt = x.br ? "valor atípico, aguardando validação"
        : x.nv === 2 ? "acima do nível do padrão vigente (CONAMA 506/2024, " + l.etapa + ": " + nf(l.padrao, cdec(x.p)) + " " + un(x.p) + " em " + med + ")"
        : "acima do valor recomendado pela OMS (" + nf(l.oms, cdec(x.p)) + " " + un(x.p) + " em " + med + ")";
      return "<div class='ar-al " + (x.nv === 2 && !x.br ? "" : "av") + "'><span class='ic' aria-hidden='true'>" + (x.br ? "?" : x.nv === 2 ? "!" : "▲") + "</span><div><b>" + esc(x.e.nome) + " (" + esc(x.e.municipio) + "): " + LONGO[x.p] + " — " + txt + "</b>" +
        "<small>Valor indicativo e preliminar · IQAr " + nf(x.a.iqar, 0) + " (" + esc(x.a.classe) + ") · aprox. " + (x.a.iqar >= 400 ? "≥ " : "") + nf(c, cdec(x.p)) + " " + un(x.p) + " · " + tTxt(x.a.t) +
        (x.br ? " · o índice subiu mais de 50 pontos em 3 h, o que não é compatível com uma média de " + med + "; pode ser falha de medição" : "") +
        " · <button type='button' class='ar-lnk' data-sid='" + x.e.id + "' data-p='" + x.p + "'>ver histórico</button></small>" +
        (x.nv === 2 && !x.br ? "<small style='display:block'>" + esc(SAUDE[x.a.classe] || "") + "</small>" : "") + "</div></div>";
    }).join("") + (it.length > 6 ? "<p class='ar-cod'>e mais " + (it.length - 6) + " sinalizações na lista abaixo.</p>" : "");
    el.querySelectorAll("button[data-sid]").forEach(function (b) { b.onclick = function () { S.sid = b.getAttribute("data-sid"); S.dpol = b.getAttribute("data-p"); detalhe(); atualiza(); rola(document.getElementById("ar-det")); }; });
    el.querySelectorAll(".ar-al").forEach(function (d) { d.addEventListener("click", function (ev) { if (ev.target.closest("button")) return; d.classList.toggle("aberto"); }); });
  }

  // símbolo único da sinalização (mapa, lista, tabela, tooltip): ▲ acima da OMS; ! acima do padrão vigente; ? valor a confirmar
  function sinal(sid, pol, t, iq) {
    if (pol && brusca(sid, pol, t)) return { s: "?", t: "valor a confirmar (subida muito rápida; pode ser falha de medição)" };
    var nv = pol ? nivel(pol, iq) : 0;
    return nv === 2 ? { s: "!", t: "acima do nível do padrão vigente" } : nv === 1 ? { s: "▲", t: "acima do valor recomendado pela OMS" } : { s: "", t: "" };
  }
  function legenda() {
    document.getElementById("ar-leg").innerHTML = Object.keys(CL).map(function (k) { return "<span><i style='background:" + CL[k].c + "'></i>" + k + "</span>"; }).join("") +
      "<span><i style='background:#fff;border-style:dashed'></i>não mede</span><span>→ vento (para onde o ar se desloca; modelo)</span>" +
      "<span>▲ acima da OMS (índice &gt; 40)</span><span>! acima do padrão vigente (índice &gt; 80)</span><span>? valor a confirmar</span>";
  }

  function abreEst(id) { S.sid = id; if (S.pol !== "pior") S.dpol = S.pol; atualiza(); detalhe(); var a = document.getElementById("ar-anun"); if (a) a.textContent = "Histórico aberto: " + EST[id].nome + ", " + EST[id].municipio; }
  function iniciaMapa() {
    var el = document.getElementById("ar-map");
    if (!window.L) { el.innerHTML = "<p style='padding:12px'>O mapa não carregou; as mesmas informações estão na lista.</p>"; return; }
    mapa = L.map(el, { zoomSnap: .25, minZoom: 6, maxZoom: 17, scrollWheelZoom: false });
    // rodinha do mouse: liga depois de um clique (ou toque) em qualquer ponto do mapa, desliga ao sair; assim a página rola normalmente
    var ligaRoda = function () { mapa.scrollWheelZoom.enable(); };
    mapa.on("focus", ligaRoda); el.addEventListener("mousedown", ligaRoda, true); el.addEventListener("touchstart", ligaRoda, { passive: true, capture: true });
    mapa.on("mouseout blur", function () { mapa.scrollWheelZoom.disable(); });
    // mapas de fundo e camadas (botão no canto superior direito)
    var esri = function (s, o) { return L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/" + s + "/MapServer/tile/{z}/{y}/{x}", L.extend({ crossOrigin: true }, o || {})); };
    var fundos = {
      "Mapa claro": L.layerGroup([esri("Canvas/World_Light_Gray_Base", { maxZoom: 16, attribution: "Mapa base © Esri" }), esri("Canvas/World_Light_Gray_Reference", { maxZoom: 16, pane: "shadowPane", opacity: .85 })]),
      "Satélite": L.layerGroup([esri("World_Imagery", { maxZoom: 18, attribution: "Imagem © Esri, Maxar, Earthstar Geographics" }), esri("Reference/World_Boundaries_and_Places", { maxZoom: 18, pane: "shadowPane", opacity: .9 })]),
      "Relevo": L.layerGroup([esri("Elevation/World_Hillshade", { maxZoom: 16, attribution: "Relevo © Esri" }), esri("Canvas/World_Light_Gray_Reference", { maxZoom: 16, pane: "shadowPane", opacity: .9 })]),
      "Topográfico": esri("World_Topo_Map", { maxZoom: 18, attribution: "Mapa © Esri" })
    };
    fundos["Mapa claro"].addTo(mapa);
    mapa.createPane("arMun"); mapa.getPane("arMun").style.zIndex = 420; mapa.getPane("arMun").style.pointerEvents = "none";
    var mun = L.geoJSON(null, { pane: "arMun", style: { color: "#7a5c2e", weight: 1.1, opacity: .85, fill: false }, interactive: false }), munOk = false;
    var vias = esri("Reference/World_Transportation", { maxZoom: 18, pane: "shadowPane", opacity: .8 });
    var ventoCam = L.layerGroup();   // só um interruptor: as setas fazem parte do ícone de cada estação
    if (S.vento !== false) ventoCam.addTo(mapa);
    mapa.on("overlayadd overlayremove", function (ev) {
      if (ev.layer === ventoCam) { S.vento = ev.type === "overlayadd"; atualiza(); return; }
      if (ev.layer !== mun || ev.type !== "overlayadd" || munOk) return;
      munOk = true;
      (window.INEMA && INEMA.municipiosGeo ? INEMA.municipiosGeo() : fetch(CDN + "@main/extremos/municipios_ba.geojson").then(function (r) { if (!r.ok) throw new Error(); return r.json(); }))
        .then(function (gj) { mun.addData(gj); })
        .catch(function () { munOk = false; mapa.removeLayer(mun); alert("Não foi possível carregar os limites dos municípios. Tente de novo."); });
    });
    L.control.layers(fundos, { "Setas de vento (modelo)": ventoCam, "Limites dos municípios": mun, "Rodovias": vias }, { collapsed: true, position: "topright" }).addTo(mapa);
    var ativas = D.estacoes.filter(ativa);       // paradas há mais de 3 dias ficam só na lista
    var lim = L.latLngBounds((ativas.length ? ativas : D.estacoes).map(function (e) { return [e.lat, e.lon]; })).pad(.12);
    var enquadra = function () { mapa.invalidateSize(false); mapa.fitBounds(lim); };
    enquadra();
    // botão para voltar a enquadrar as estações (abaixo do + e −)
    var Centro = L.Control.extend({ options: { position: "topleft" }, onAdd: function () {
      var d = L.DomUtil.create("div", "leaflet-bar");
      d.innerHTML = "<a href='#' role='button' title='Centralizar o mapa nas estações' aria-label='Centralizar o mapa nas estações' style='font-size:18px;line-height:30px'>⌖</a>";
      L.DomEvent.disableClickPropagation(d);
      d.firstChild.onclick = function (ev) { ev.preventDefault(); enquadra(); };
      return d; } });
    new Centro().addTo(mapa);
    // clique fora das estações: desmarca a estação escolhida
    mapa.on("click", function () { if (!S.sid) return; S.sid = null; atualiza(); detalhe(); var a = document.getElementById("ar-anun"); if (a) a.textContent = "Nenhuma estação marcada"; });
    ativas.forEach(function (e) {
      var m = L.marker([e.lat, e.lon], { icon: L.divIcon({ className: "", html: "", iconSize: [32, 32], iconAnchor: [16, 16] }), keyboard: true, alt: e.nome }).addTo(mapa);
      m.on("click", function () { abreEst(e.id); });
      m.on("add", function () { ligaTecla(m, e.id); });
      ligaTecla(m, e.id);
      marcas[e.id] = m;
    });
  }
  function ligaTecla(m, id) {
    var el = m.getElement && m.getElement(); if (!el || el.__arTecla) return;
    el.__arTecla = 1;
    el.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); abreEst(id); } });
  }

  function seta(dir, vel, r) {   // seta do vento saindo do círculo, apontando para onde o vento sopra
    if (dir == null) return "";
    if ((vel || 0) < 0.5) return "<circle cx='32' cy='32' r='" + (r + 4) + "' fill='none' stroke='#17212b' stroke-width='1' stroke-dasharray='2 2'/>";   // calmaria
    var len = 8 + Math.min(vel || 0, 10) * 2.2, a = (dir + 180) * Math.PI / 180, x0 = 32 + Math.sin(a) * (r + 2), y0 = 32 - Math.cos(a) * (r + 2), x1 = 32 + Math.sin(a) * (r + 2 + len), y1 = 32 - Math.cos(a) * (r + 2 + len);
    var hx = Math.sin(a + 2.6) * 6, hy = -Math.cos(a + 2.6) * 6, hx2 = Math.sin(a - 2.6) * 6, hy2 = -Math.cos(a - 2.6) * 6;
    return "<g stroke='#17212b' stroke-width='2.4' stroke-linecap='round' fill='none'><line x1='" + x0 + "' y1='" + y0 + "' x2='" + x1 + "' y2='" + y1 + "' stroke='#fff' stroke-width='5'/><line x1='" + x0 + "' y1='" + y0 + "' x2='" + x1 + "' y2='" + y1 + "'/>" +
      "<polyline points='" + (x1 + hx) + "," + (y1 + hy) + " " + x1 + "," + y1 + " " + (x1 + hx2) + "," + (y1 + hy2) + "'/></g>";
  }
  function kmh(ms) { return ms == null ? "–" : nf(ms * 3.6, 0) + " km/h"; }   // o modelo vem em m/s; o painel mostra em km/h, como as estações
  function ventoTxt(w) { return w ? "vento de " + dirTxt(w[0]) + ", " + kmh(w[1]) + " (modelo)" : "vento sem dado"; }

  function atualiza() {
    var t = HORAS[S.i], hr = document.getElementById("ar-h");
    document.getElementById("ar-hv").textContent = tTxt(t);
    hr.setAttribute("aria-valuetext", tTxt(t) + " (hora da Bahia)");
    var nm = D.estacoes.filter(function (e) { return ativa(e) && (S.pol === "pior" || e.poluentes.indexOf(S.pol) >= 0); }).length, nat = D.estacoes.filter(ativa).length;
    document.getElementById("ar-polinfo").textContent = S.pol === "pior"
      ? "Pior índice: em cada estação, a cor e o número são do poluente com o maior índice naquela hora (critério oficial de divulgação)."
      : LONGO[S.pol] + " · média prevista na norma para o índice: " + D.faixas[S.pol].media + " · medido em " + nm + " de " + nat + " estações em operação.";
    var lin = [];
    D.estacoes.forEach(function (e) {
      var v = valor(e.id, S.pol, t), iq = S.pol === "pior" ? (v ? v.v : null) : v, pp = S.pol === "pior" ? (v ? v.p : null) : S.pol;
      var mede = S.pol === "pior" || e.poluentes.indexOf(S.pol) >= 0;
      var c = cor(iq), sg = sinal(e.id, pp, t, iq), w = (VE[e.id] || {})[t], sel = e.id === S.sid;
      if (marcas[e.id]) {
        var r = sel ? 15 : 13;
        var svg = "<svg viewBox='0 0 64 64' width='64' height='64' aria-hidden='true'>" + (S.vento === false ? "" : seta(w ? w[0] : null, w ? w[1] : null, r)) +
          "<circle cx='32' cy='32' r='" + r + "' fill='" + (mede ? c.c : "#fff") + "' stroke='" + (sel ? "#0b4f8a" : "#1d2733") + "' stroke-width='" + (sel ? 3.5 : 2) + "'" + (mede && iq != null && sg.s !== "?" ? "" : " stroke-dasharray='3 2'") + (mede ? "" : " opacity='.75'") + "/>" +
          "<text x='32' y='36' text-anchor='middle' font-size='11' font-weight='700' fill='" + (mede ? c.t : "#52606d") + "'>" + (iq == null ? (mede ? "–" : "") : Math.round(iq)) + "</text>" +
          (sg.s ? "<circle cx='" + (32 + r - 1) + "' cy='" + (32 - r + 1) + "' r='7' fill='#fff' stroke='#1d2733' stroke-width='1.5'/><text x='" + (32 + r - 1) + "' y='" + (32 - r + 4.5) + "' text-anchor='middle' font-size='10' font-weight='700' fill='#1d2733'>" + sg.s + "</text>" : "") + "</svg>";
        marcas[e.id].setIcon(L.divIcon({ className: "", html: "<div class='ar-mk'>" + svg + "</div>", iconSize: [32, 32], iconAnchor: [16, 16] }));
        marcas[e.id].setZIndexOffset(sel ? 1000 : Math.round(iq || 0));
        var desc = e.nome + ", " + e.municipio + ": " + (!mede ? "não mede " + NOME[S.pol] : iq == null ? "sem dado às " + tTxt(t) : (pp ? NOME[pp] + " " : "") + "índice " + nf(iq, 0) + ", " + classe(iq) + (sg.t ? ", " + sg.t : "")) + "; " + ventoTxt(w);
        var me = marcas[e.id].getElement(); if (me) { me.setAttribute("aria-label", desc); me.removeAttribute("title"); me.setAttribute("role", "button"); ligaTecla(marcas[e.id], e.id); }
        marcas[e.id].unbindTooltip().bindTooltip("<b>" + esc(e.nome) + "</b> · " + esc(e.municipio) + "<br>" + (!mede ? "não mede " + NOME[S.pol] : iq == null ? "sem dado às " + tTxt(t) : (pp ? NOME[pp] + ": " : "") + "IQAr " + nf(iq, 0) + " (" + classe(iq) + ")" + (sg.s ? " " + sg.s + " " + sg.t : "")) +
          (w ? "<br>" + ventoTxt(w).replace("vento", "Vento") : ""), { direction: "top", offset: [0, -14] });
      }
      lin.push({ e: e, iq: iq });
    });
    lin.sort(function (a, b) { return (b.iq == null ? -1 : b.iq) - (a.iq == null ? -1 : a.iq); });
    var pols = D.ordem.filter(function (p) { return D.estacoes.some(function (e) { return e.poluentes.indexOf(p) >= 0; }); });
    document.getElementById("ar-lista").innerHTML = "<table><caption class='ar-sr'>Índice de cada poluente por estação às " + tTxt(t) + "</caption><thead><tr><th scope='col'>Estação</th><th scope='col'>Vento (modelo)</th><th scope='col'>IQAr por poluente às " + tTxt(t) + "</th></tr></thead><tbody>" +
      lin.map(function (x) {
        var e = x.e, w = (VE[e.id] || {})[t];
        var vt = w ? "<span aria-hidden='true' style='display:inline-block;transform:rotate(" + (w[0] + 180) + "deg)'>↑</span> de " + dirTxt(w[0]) + " · " + kmh(w[1]) : "–";
        var chips = pols.filter(function (p) { return e.poluentes.indexOf(p) >= 0; }).map(function (p) {
          var iq = ((HI[e.id] || {})[p] || {})[t], c = cor(iq), sg = sinal(e.id, p, t, iq);
          return "<span class='ar-chip" + (S.pol === p ? " sel" : "") + "' style='background:" + c.c + ";color:" + c.t + "' title='" + esc(LONGO[p] + ": " + (iq == null ? "sem dado" : "IQAr " + nf(iq, 0) + " (" + classe(iq) + ")" + (sg.t ? ", " + sg.t : ""))) + "'>" +
            NOME[p] + " <span class='w'>" + (iq == null ? "–" : Math.round(iq)) + "</span>" + (sg.s ? " " + sg.s : "") + "<span class='ar-sr'>" + (iq == null ? "sem dado" : classe(iq)) + (sg.t ? ", " + sg.t : "") + "</span></span>";
        }).join("");
        return "<tr aria-selected='" + (e.id === S.sid) + "'><td><button type='button' class='ar-lnk' data-sid='" + e.id + "'>" + esc(e.nome) + "</button><div class='ar-cod'>" + esc(e.municipio) + (ativa(e) ? "" : " · sem dados desde " + tTxt(ultimaT(e))) + "</div>" +
          "<div class='ar-cod ar-vcel'>Vento (modelo): " + vt + "</div></td>" +
          "<td class='ar-cod'>" + vt.replace(" · ", "<br>") + "</td><td><div class='ar-chips'>" + chips + "</div></td></tr>";
      }).join("") + "</tbody></table>";
    document.querySelectorAll("#ar-lista button[data-sid]").forEach(function (b) { b.onclick = function () { abreEst(b.getAttribute("data-sid")); rola(document.getElementById("ar-det"), "nearest"); }; });
  }
  function rola(el, bl) { if (!el) return; var reduz = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches; el.scrollIntoView({ behavior: reduz ? "auto" : "smooth", block: bl || "start" }); }
  function ultimaT(e) { var m = null; Object.keys(e.atual || {}).forEach(function (p) { var t = e.atual[p].t; if (t && (!m || t > m)) m = t; }); return m; }

  // ---------- detalhe e histórico ----------
  function detalhe() {
    var e = EST[S.sid];
    if (!e) {   // nenhuma estação marcada (clique fora das estações no mapa)
      var op0 = "<option value=''>— escolha —</option>" + D.estacoes.map(function (x) { return "<option value='" + x.id + "'>" + esc(x.nome + " — " + x.municipio) + "</option>"; }).join("");
      document.getElementById("ar-det").innerHTML = "<h3 id='ar-dtit' tabindex='-1'>Histórico</h3><p class='ar-cod' style='font-size:.95em'>Clique numa estação no mapa ou na lista, ou escolha aqui, para ver o histórico e exportar os dados.</p>" +
        "<div class='ar-ctl'><label>Estação <select id='ar-dse'>" + op0 + "</select></label></div>";
      document.getElementById("ar-dse").onchange = function () { if (this.value) abreEst(this.value); };
      return;
    }
    if (!S.dpol || e.poluentes.indexOf(S.dpol) < 0) S.dpol = (e.pior && e.pior.pol) || e.poluentes[0];
    var el = document.getElementById("ar-det");
    var opE = D.estacoes.map(function (x) { return "<option value='" + x.id + "'" + (x.id === S.sid ? " selected" : "") + ">" + esc(x.nome + " — " + x.municipio) + "</option>"; }).join("");
    var opP = e.poluentes.map(function (p) { return "<option value='" + p + "'" + (p === S.dpol ? " selected" : "") + ">" + esc(LONGO[p] || p) + "</option>"; }).join("");
    var pers = [[24, "24 h"], [72, "3 dias"], [168, "7 dias"], [720, "30 dias"], [0, "Tudo"]];
    var a = e.atual[S.dpol] || {}, c = a.iqar == null ? SEM : CL[a.classe] || SEM, l = D.limites[S.dpol] || {}, m = e.met_atual, w0 = a.t && (VE[e.id] || {})[a.t], w = w0 ? { t: a.t, dir: w0[0], vel: w0[1] } : e.vento_atual;
    el.innerHTML = "<h3 id='ar-dtit' tabindex='-1'>Histórico — " + esc(e.nome) + " (" + esc(e.municipio) + ")</h3>" +
      "<div class='ar-ctl'><label>Estação <select id='ar-dse'>" + opE + "</select></label><label>Poluente <select id='ar-dpo'>" + opP + "</select></label>" +
      "<span class='ar-seg' role='group' aria-label='Período'>" + pers.map(function (p) { return "<button type='button' data-h='" + p[0] + "' aria-pressed='" + (S.per === p[0]) + "'>" + p[1] + "</button>"; }).join("") + "</span>" +
      "<span class='ar-seg' role='group' aria-label='Escala do gráfico'><button type='button' data-m='iqar' aria-pressed='" + (S.modo === "iqar") + "'>Índice IQAr</button><button type='button' data-m='conc' aria-pressed='" + (S.modo === "conc") + "'>Concentração</button></span>" +
      "<label><input type='checkbox' id='ar-comp'" + (S.comp ? " checked" : "") + "> comparar com as outras estações</label></div>" +
      "<div class='ar-resumo'>" +
      "<div><span>Última medição (" + esc(tTxt(a.t)) + ")</span><b>IQAr " + nf(a.iqar, 0) + " · " + esc(a.classe || "sem dado") + "</b></div>" +
      "<div><span>Concentração estimada (média " + esc((D.faixas[S.dpol] || {}).media || "") + ")</span><b>" + nf(a.conc, cdec(S.dpol)) + " " + esc(un(S.dpol)) + (a.acima_padrao ? " ⚠" : "") + "</b></div>" +
      "<div><span>Padrão CONAMA vigente · OMS</span><b>" + nf(l.padrao, cdec(S.dpol)) + " · " + nf(l.oms, cdec(S.dpol)) + " " + esc(un(S.dpol)) + "</b></div>" +
      "<div><span>Vento (modelo, " + esc(tTxt(w && w.t)) + ")</span><b>" + (w ? "de " + dirTxt(w.dir) + " (" + w.dir + "°) · " + kmh(w.vel) : "–") + "</b></div>" +
      (m ? "<div><span>Medido na estação (" + esc(tTxt(m.t)) + ")</span><b>" + [m.temp != null ? nf(m.temp, 0) + " °C" : null, m.ur != null ? nf(m.ur, 0) + "% UR" : null, m.vel != null ? "vento " + nf(m.vel, 0) + " km/h" : null, m.chuva != null ? "chuva " + nf(m.chuva, 1) + " mm" : null].filter(Boolean).join(" · ") + "</b></div>" : "") +
      "</div>" +
      (a.classe && !brusca(e.id, S.dpol, a.t) ? "<div class='ar-saude' style='--c:" + c.c + ";--f:" + c.f + "'><b>" + esc(a.classe) + ":</b> " + esc(SAUDE[a.classe] || "") + "</div>" : "") +
      "<div class='ar-graf' id='ar-graf'></div>" +
      "<div class='ar-exp'><b>Exportar (CSV):</b><button type='button' class='ar-btn' id='ar-exp-est'>Esta estação, todos os poluentes</button><button type='button' class='ar-btn' id='ar-exp-tod'>Todas as estações</button>" +
      "<span class='ar-cod' id='ar-exp-per'>no período escolhido acima</span></div>";
    document.getElementById("ar-dse").onchange = function () { S.sid = this.value; S.dpol = null; detalhe(); atualiza(); };
    document.getElementById("ar-dpo").onchange = function () { S.dpol = this.value; detalhe(); };
    el.querySelectorAll("[data-h]").forEach(function (b) { b.onclick = function () { S.per = +b.getAttribute("data-h"); garanteHist().then(detalhe); }; });
    el.querySelectorAll("[data-m]").forEach(function (b) { b.onclick = function () { S.modo = b.getAttribute("data-m"); detalhe(); }; });
    document.getElementById("ar-comp").onchange = function () { S.comp = this.checked; detalhe(); };
    document.getElementById("ar-exp-est").onclick = function () { exporta([S.sid]); };
    document.getElementById("ar-exp-tod").onclick = function () { exporta(D.estacoes.map(function (x) { return x.id; })); };
    grafico();
  }
  function garanteHist() {
    if (HIST_OK || (S.per && S.per <= HORAS.length)) return Promise.resolve();
    var g = document.getElementById("ar-graf"); if (g) g.innerHTML = "<p class='ar-cod'>Carregando o histórico…</p>";
    return carregaHist().then(juntaHist).catch(function (er) { HIST_OK = true; if (window.console) console.warn("histórico", er); });
  }
  function janela() {   // horas do período escolhido (até a última hora do status)
    var fim = HORAS[HORAS.length - 1], ini = S.per ? tAdd(fim, -(S.per - 1)) : (primeiraHora() || HORAS[0]);
    var n = tDif(ini, fim) + 1, hs = []; for (var k = 0; k < n; k++) hs.push(tAdd(ini, k));
    return hs;
  }

  function grafico() {
    var g = document.getElementById("ar-graf"), e = EST[S.sid], pol = S.dpol, hs = janela(), n = hs.length;
    var y_ = function (sid, t) { var iq = ((HI[sid] || {})[pol] || {})[t]; if (iq == null) return null; return S.modo === "iqar" ? iq : conc(pol, iq); };
    var vals = hs.map(function (t) { return y_(e.id, t); }), ok = vals.filter(function (v) { return v != null; });
    var outras = S.comp ? D.estacoes.filter(function (x) { return x.id !== e.id && x.poluentes.indexOf(pol) >= 0; }) : [];
    var todos = ok.slice(); outras.forEach(function (x) { hs.forEach(function (t) { var v = y_(x.id, t); if (v != null) todos.push(v); }); });
    var l = D.limites[pol] || {};
    var mx = S.modo === "iqar" ? Math.max(60, Math.max.apply(null, todos.concat([0])) * 1.1) : Math.max(l.padrao * 1.15, Math.max.apply(null, todos.concat([0])) * 1.1);
    if (S.modo === "iqar") { var cs = D.classes; for (var q = 0; q < cs.length; q++) if (mx <= cs[q][2] + 1) { mx = cs[q][2] + 1; break; } }
    var W = Math.max(300, Math.min(1100, (g.clientWidth || 700))), H = W < 500 ? 170 : 210, E = 44, T = 8, B = 58, pw = W - E - 10, bw = pw / Math.max(1, n);
    var x = function (k) { return E + (k + .5) * bw; }, y = function (v) { return T + H * (1 - Math.min(v, mx) / mx); };
    var s = "";
    if (S.modo === "iqar") D.classes.forEach(function (c) { var a = c[1], b = Math.min(c[2] + 1, mx); if (a >= mx) return; s += "<rect x='" + E + "' width='" + pw + "' y='" + y(b) + "' height='" + (y(a) - y(b)) + "' fill='" + CL[c[0]].f + "'/>" + "<text x='" + (E + 4) + "' y='" + (y(b) + 12) + "' font-size='10' fill='#52606d'>" + c[0] + "</text>"; });
    // grade das horas: 00h forte, 12h fraca (com até ~10 dias); senão, um traço por dia
    var passo = n <= 30 ? 6 : n <= 240 ? 12 : 24 * Math.ceil(n / 24 / 12);
    hs.forEach(function (t, k) {
      var h = +t.slice(11, 13); if (h % Math.min(passo, 24) && !(passo > 24 && h === 0)) return;
      if (passo > 24 && (h !== 0 || (tDif(hs[0], t) / 24) % (passo / 24))) return;
      var xx = E + k * bw;
      s += "<line x1='" + xx + "' x2='" + xx + "' y1='" + T + "' y2='" + (T + H + 4) + "' stroke='" + (h ? "#d5dce3" : "#8d99a6") + "'" + (h ? " stroke-dasharray='2 2'" : "") + "/>";
      if (!h || passo <= 12) s += "<text x='" + xx + "' y='" + (T + H + 15) + "' font-size='10' fill='#52606d' text-anchor='middle'" + (h ? "" : " font-weight='700'") + ">" + (h ? ("0" + h).slice(-2) + "h" : t.slice(8, 10) + "/" + t.slice(5, 7)) + "</text>";
    });
    s += "<line x1='" + E + "' x2='" + (E + pw) + "' y1='" + (T + H) + "' y2='" + (T + H) + "' stroke='#8d99a6'/>";
    (S.modo === "iqar" ? [0, 40, 80, 120, 200, 400].filter(function (v) { return v <= mx; }) : [0, mx / 2, mx]).forEach(function (v) { s += "<text x='" + (E - 5) + "' y='" + (y(v) + 4) + "' font-size='10' fill='#52606d' text-anchor='end'>" + nf(v, S.modo === "conc" && pol === "CO" ? 1 : 0) + "</text>"; });
    if (S.modo === "iqar") [[40, "OMS / Padrão Final"], [pol === "CO" ? null : 80, "padrão vigente (" + (l.etapa || "PI-2") + ")"]].forEach(function (r) {
      if (r[0] == null || r[0] > mx) return;
      s += "<line x1='" + E + "' x2='" + (E + pw) + "' y1='" + y(r[0]) + "' y2='" + y(r[0]) + "' stroke='#1d2733' stroke-width='1.3' stroke-dasharray='6 4'/><text x='" + (E + pw - 4) + "' y='" + (y(r[0]) - 3) + "' font-size='10' fill='#1d2733' text-anchor='end'>" + r[1] + "</text>";
    });
    if (S.modo === "conc") {
      [[l.padrao, "#b3261e", "padrão CONAMA " + nf(l.padrao, cdec(pol))], [l.oms, "#8a5a00", "OMS " + nf(l.oms, cdec(pol))]].forEach(function (r) {
        if (r[0] == null || r[0] > mx) return; s += "<line x1='" + E + "' x2='" + (E + pw) + "' y1='" + y(r[0]) + "' y2='" + y(r[0]) + "' stroke='" + r[1] + "' stroke-width='1.5' stroke-dasharray='6 3'/><text x='" + (E + 4) + "' y='" + (y(r[0]) - 3) + "' font-size='10' fill='" + r[1] + "'>" + r[2] + "</text>";
      });
    }
    function linha(sid, corL, larg) {
      var o = "", seg = "";
      hs.forEach(function (t, k) { var v = y_(sid, t); if (v == null) { if (seg) o += "<polyline points='" + seg + "' fill='none' stroke='" + corL + "' stroke-width='" + larg + "' stroke-linejoin='round'/>"; seg = ""; return; } seg += x(k) + "," + y(v) + " "; });
      if (seg) o += "<polyline points='" + seg + "' fill='none' stroke='" + corL + "' stroke-width='" + larg + "' stroke-linejoin='round'/>";
      return o;
    }
    outras.forEach(function (o) { s += linha(o.id, "#9aa5b1", 1.2); });
    s += linha(e.id, "#17212b", 2.2);
    if (n <= 200) vals.forEach(function (v, k) { if (v != null) { var iq = ((HI[e.id] || {})[pol] || {})[hs[k]]; s += "<circle cx='" + x(k) + "' cy='" + y(v) + "' r='" + (n <= 72 ? 3 : 2) + "' fill='" + cor(iq).c + "' stroke='#17212b' stroke-width='.6'/>"; } });
    // faixa do vento: uma seta a cada 3 h (ou menos, conforme o período)
    var pv = Math.max(1, Math.ceil(n / (W / 22))), yv = T + H + 38;
    s += "<text x='" + (E - 5) + "' y='" + (yv + 4) + "' font-size='10' fill='#52606d' text-anchor='end'>vento</text>";
    hs.forEach(function (t, k) {
      if (k % pv) return; var w = (VE[e.id] || {})[t]; if (!w) return;
      var a = w[0] + 180, L2 = 5 + Math.min(w[1], 10) * .6;
      s += "<g transform='translate(" + x(k) + "," + yv + ") rotate(" + a + ")'><line y1='" + L2 + "' y2='" + (-L2) + "' stroke='#0b4f8a' stroke-width='1.6'/><polyline points='-3," + (-L2 + 4) + " 0," + (-L2) + " 3," + (-L2 + 4) + "' fill='none' stroke='#0b4f8a' stroke-width='1.6'/><title>" + tTxt(t) + ": vento de " + dirTxt(w[0]) + " (" + w[0] + "°), " + kmh(w[1]) + "</title></g>";
    });
    var mn = ok.length ? Math.max.apply(null, ok) : null, kmx = mn == null ? -1 : vals.indexOf(mn);
    var rot = (S.modo === "iqar" ? "IQAr" : "concentração estimada (" + un(pol) + ")");
    var desc = LONGO[pol] + " em " + e.nome + ", " + rot + ", de " + tTxt(hs[0]) + " a " + tTxt(hs[n - 1]) + ": " + (ok.length ? "máximo " + nf(mn, S.modo === "conc" && pol === "CO" ? 1 : 0) + " em " + tTxt(hs[kmx]) + ", último " + nf(ok[ok.length - 1], S.modo === "conc" && pol === "CO" ? 1 : 0) + "." : "sem dados no período.");
    // resumo em texto (leitura rápida e leitor de tela) e tabela equivalente ao gráfico
    var iqs = hs.map(function (t) { return ((HI[e.id] || {})[pol] || {})[t]; }), comD = iqs.filter(function (v) { return v != null; });
    var nPad = iqs.filter(function (v) { return v != null && nivel(pol, v) === 2; }).length, nOms = iqs.filter(function (v) { return v != null && nivel(pol, v) >= 1; }).length;
    var piq = comD.length ? Math.max.apply(null, comD) : null, kp = iqs.indexOf(piq);
    var sum = comD.length ? "<p class='ar-sum'><b>" + (S.per ? "Últimos " + (S.per >= 48 ? Math.round(S.per / 24) + " dias" : S.per + " h") : "Todo o histórico") + " em " + esc(e.nome) + " (" + NOME[pol] + "):</b> pior hora IQAr " + nf(piq, 0) + " (" + classe(piq) + ") em " + tTxt(hs[kp]) +
      "; " + nPad + " h com índice acima do nível do padrão vigente e " + nOms + " h acima do valor recomendado pela OMS (indicativo; a ultrapassagem formal é contada por média representativa, não por hora); " + comD.length + " de " + n + " horas com dado.</p>" : "";
    var tab = "<details><summary class='ar-cod' style='cursor:pointer'>Ver os dados em tabela</summary><div class='ar-tabd'><table><thead><tr><th>Hora</th><th>IQAr</th><th>Classe</th><th>Concentração estimada (" + esc(un(pol)) + ")</th><th>Vento (modelo)</th></tr></thead><tbody>" +
      hs.slice().reverse().map(function (t) { var iq = ((HI[e.id] || {})[pol] || {})[t], w = (VE[e.id] || {})[t]; if (iq == null && !w) return ""; return "<tr><td>" + tTxt(t) + "</td><td>" + nf(iq, 0) + "</td><td>" + (classe(iq) || "–") + (sinal(e.id, pol, t, iq).s ? " " + sinal(e.id, pol, t, iq).s : "") + "</td><td>" + nf(conc(pol, iq), cdec(pol)) + "</td><td>" + (w ? "de " + dirTxt(w[0]) + " " + kmh(w[1]) : "–") + "</td></tr>"; }).join("") +
      "</tbody></table></div></details>";
    g.innerHTML = sum + (ok.length ? "" : "<p class='ar-cod'>Sem dados de " + esc(NOME[pol]) + " nesta estação no período.</p>") +
      "<svg viewBox='0 0 " + W + " " + (T + H + B) + "' role='img' aria-label='" + esc(desc) + "'>" + s + "<line id='ar-cx' y1='" + T + "' y2='" + (T + H) + "' stroke='#17212b' stroke-width='1' visibility='hidden'/></svg>" +
      "<div class='ar-tip' id='ar-tip'></div>" +
      "<p class='ar-cod' style='margin:2px 0 0'>Eixo: " + rot + ". " + (S.modo === "iqar" ? "Faixas coloridas = classes do IQAr." : "Linhas tracejadas = padrão CONAMA vigente e valor-guia da OMS (média de " + esc(D.faixas[pol].media) + ").") +
      (S.comp ? " Linhas cinza = outras estações que medem " + NOME[pol] + "." : "") + " Setas = vento (para onde sopra; modelo).</p>" + tab;
    var sv = g.querySelector("svg"), tip = document.getElementById("ar-tip"), cx = document.getElementById("ar-cx");
    sv.addEventListener("mousemove", function (ev) {
      var r = sv.getBoundingClientRect(), px = (ev.clientX - r.left) * W / r.width, k = Math.floor((px - E) / bw);
      if (k < 0 || k >= n) { tip.style.display = "none"; cx.setAttribute("visibility", "hidden"); return; }
      var t = hs[k], iq = ((HI[e.id] || {})[pol] || {})[t], w = (VE[e.id] || {})[t];
      cx.setAttribute("x1", x(k)); cx.setAttribute("x2", x(k)); cx.setAttribute("visibility", "visible");
      tip.innerHTML = "<b>" + tTxt(t) + "</b><br>" + (iq == null ? "sem dado" : "IQAr " + nf(iq, 0) + " (" + classe(iq) + ")<br>≈ " + nf(conc(pol, iq), cdec(pol)) + " " + un(pol) + (nivel(pol, iq) === 2 ? " ⚠ acima do padrão" : nivel(pol, iq) === 1 ? " · acima da OMS" : "")) +
        (w ? "<br>Vento de " + dirTxt(w[0]) + ", " + kmh(w[1]) + " (modelo)" : "");
      tip.style.display = "block";
      var lx = (x(k) * r.width / W) + 12; if (lx > r.width - 190) lx = (x(k) * r.width / W) - 190;
      tip.style.left = lx + "px"; tip.style.top = "8px";
    });
    sv.addEventListener("mouseleave", function () { tip.style.display = "none"; cx.setAttribute("visibility", "hidden"); });
  }

  // ---------- exportação ----------
  function exporta(ids) {
    garanteHist().then(function () {
      var hs = janela(), lin = [["data_hora_bahia", "estacao", "municipio", "latitude", "longitude", "poluente", "iqar", "classe", "concentracao_estimada", "unidade", "media_do_indice",
        "indice_acima_nivel_padrao_vigente", "indice_acima_oms", "valor_atipico", "vento_direcao_graus_modelo", "vento_velocidade_kmh_modelo", "temperatura_c_estacao", "umidade_pct_estacao", "chuva_mm_estacao", "vento_velocidade_kmh_estacao", "fonte"]];
      ids.forEach(function (sid) {
        var e = EST[sid]; if (!e) return;
        hs.forEach(function (t) {
          var w = (VE[sid] || {})[t], m = (ME[sid] || {})[t];
          e.poluentes.forEach(function (p) {
            var iq = ((HI[sid] || {})[p] || {})[t]; if (iq == null) return;
            var c = conc(p, iq), nv = nivel(p, iq);
            lin.push([t.replace("T", " ") + ":00", e.nome, e.municipio, e.lat, e.lon, p, iq, classe(iq), c == null ? "" : +c.toFixed(p === "CO" ? 2 : 1), un(p), D.faixas[p].media,
              nv === 2 ? "sim" : "não", nv >= 1 ? "sim" : "não", brusca(sid, p, t) ? "sim" : "não", w ? w[0] : "", w ? +(w[1] * 3.6).toFixed(1) : "", m && m[0] != null ? m[0] : "", m && m[1] != null ? m[1] : "", m && m[2] != null ? m[2] : "", m && m[3] != null ? m[3] : "", "MonitorAr/MMA (rede CETREL/INEMA), dados preliminares; vento: Open-Meteo (modelo)"]);
          });
        });
      });
      var csv = "﻿" + lin.map(function (r) { return r.map(function (v) { v = typeof v === "number" ? String(v).replace(".", ",") : String(v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(";"); }).join("\r\n");
      var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
      a.download = "qualidade-ar_" + (ids.length === 1 ? EST[ids[0]].nome.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-") : "todas") + "_" + hs[0].slice(0, 10) + "_a_" + hs[hs.length - 1].slice(0, 10) + ".csv";
      document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    });
  }

  // ---------- início ----------
  RAIZ.innerHTML = "<p class='ar-cod'>Carregando a qualidade do ar…</p>";
  carregaCss("https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css");
  var pl = window.L ? Promise.resolve() : carregaScript("https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js").catch(function () { /* segue sem mapa */ });
  Promise.all([carrega(), pl]).then(function (r) { D = r[0]; monta(); }).catch(function (er) {
    RAIZ.innerHTML = "<div class='ar-al'><span class='ic' aria-hidden='true'>!</span><div><b>Não foi possível carregar os dados de qualidade do ar agora.</b> Tente de novo em alguns minutos.<br><small>Detalhe técnico: " + esc(er && er.message) + "</small></div></div>";
  });
  var redim; window.addEventListener("resize", function () { clearTimeout(redim); redim = setTimeout(function () { if (D && document.getElementById("ar-graf")) grafico(); if (mapa) mapa.invalidateSize(); }, 200); });
  setInterval(function () { carrega().then(function (j) { if (j.gerado_em !== D.gerado_em) { D = j; HIST_OK = false; HI = {}; VE = {}; ME = {}; monta(); } }).catch(function () {}); }, 30 * 60 * 1000);
})();
