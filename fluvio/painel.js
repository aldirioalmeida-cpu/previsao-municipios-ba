/* INEMA · Meteorologia — Rios da Bahia: nível (cota), chuva e vazão das estações telemétricas da ANA.
   Monta a página dentro de #inema-rios. Dados no ramo "fluvio-dados" (robô fluvio/atualizar_ana.py, de hora em hora),
   servidos pelo jsDelivr: o info.json é lido pelo ramo e os demais arquivos pelo commit gravado nele.
   Cotas de referência (estiagem, atenção, alerta, emergência): fluvio/cotas_referencia.json (boletim da Sala de Situação).
   Exportações: boletim em Word (.docx, biblioteca "docx" carregada só na hora), CSV da tabela, CSV das séries e PNG do gráfico. */
(function () {
  "use strict";
  var REPO = "aldirioalmeida-cpu/previsao-municipios-ba", CDN = "https://cdn.jsdelivr.net/gh/" + REPO;
  var BASE_INFO = (window.INEMA_RIOS_BASE || (CDN + "@fluvio-dados/")) + "fluvio/", BASE = BASE_INFO;
  var CAM = window.INEMA_RIOS_CAMADAS || (CDN + "@main/estacoes/camadas/");
  var REFURL = window.INEMA_RIOS_REF || (CDN + "@main/fluvio/cotas_referencia.json");
  var LOGO = window.INEMA_RIOS_LOGO || (CDN + "@main/pagina/logo-inema.png");
  var DOCX = "https://cdn.jsdelivr.net/npm/docx@9.16.2/dist/index.iife.js";
  var RAIZ = document.getElementById("inema-rios");
  if (!RAIZ) return;

  // ------------------------------------------------------------------ estilos
  var CSS =
    "#inema-rios{--az:#0b4f8a;--az2:#e8f1fa;--tx:#17212b;--tx2:#52606d;--ln:#dde3ea;--fd:#f4f7fa;--r:14px;font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:var(--tx);font-size:15px;line-height:1.45;max-width:1440px;margin:0 auto}" +
    "#inema-rios *{box-sizing:border-box}" +
    "#inema-rios :focus-visible{outline:3px solid #0b4f8a!important;outline-offset:2px!important}" +
    "#inema-rios button{font:inherit;cursor:pointer}" +
    "#inema-rios .ir-top{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:10px 20px;margin:0 0 14px}" +
    "#inema-rios h2{margin:0;color:var(--az);font-size:1.6em;line-height:1.15;letter-spacing:-.01em}" +
    "#inema-rios .ir-nav{margin:4px 0 0;font-size:.86em;display:flex;flex-wrap:wrap;gap:2px 12px;color:var(--tx2)}#inema-rios .ir-nav a{color:var(--az)}" +
    "#inema-rios .ir-at{display:inline-flex;align-items:center;gap:6px;font-size:.84em;color:var(--tx2);background:var(--fd);border:1px solid var(--ln);border-radius:999px;padding:5px 12px}" +
    "#inema-rios .ir-at i{width:8px;height:8px;border-radius:50%;background:#2e7d32;display:inline-block}" +
    "#inema-rios .ir-btn{border:1px solid #9aa7b4;background:#fff;color:var(--tx);border-radius:10px;padding:7px 14px;min-height:38px;font-size:.9em;display:inline-flex;align-items:center;gap:6px}" +
    "#inema-rios .ir-btn:hover{background:var(--fd)}#inema-rios .ir-btn.pri{background:var(--az);border-color:var(--az);color:#fff}#inema-rios .ir-btn.pri:hover{background:#093f6f}" +
    "#inema-rios .ir-btn[disabled]{opacity:.5;cursor:not-allowed}" +
    "#inema-rios .ir-sits{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px;margin:0 0 10px}" +
    "#inema-rios .ir-sit{text-align:left;background:#fff;border:1px solid var(--ln);border-radius:12px;padding:8px 10px;border-left:6px solid var(--c);min-height:64px;color:var(--tx)}" +
    "#inema-rios .ir-sit b{display:block;font-size:1.35em;font-variant-numeric:tabular-nums;line-height:1.1}#inema-rios .ir-sit span{font-size:.78em;color:var(--tx2);line-height:1.2;display:block}" +
    "#inema-rios .ir-sit[aria-pressed=true]{background:var(--az2);border-color:var(--az);box-shadow:inset 0 0 0 1px var(--az)}" +
    "#inema-rios .ir-kpis{display:flex;flex-wrap:wrap;gap:6px 18px;margin:0 0 12px;font-size:.88em;color:var(--tx2)}#inema-rios .ir-kpis b{color:var(--tx);font-variant-numeric:tabular-nums}" +
    "#inema-rios .ir-ctl{display:flex;flex-wrap:wrap;gap:8px 10px;align-items:center;margin:0 0 12px;padding:10px;background:var(--fd);border:1px solid var(--ln);border-radius:var(--r)}" +
    "#inema-rios .ir-ctl input,#inema-rios .ir-ctl select,#inema-rios .ir-modal input,#inema-rios .ir-modal select,#inema-rios .ir-modal textarea{font:inherit;font-size:.92em;border:1px solid #9aa7b4;border-radius:10px;padding:6px 10px;min-height:38px;background:#fff;color:var(--tx)}" +
    "#inema-rios .ir-ctl input[type=search]{flex:1 1 220px;min-width:0}#inema-rios .ir-ctl select{max-width:260px}" +
    "#inema-rios .ir-seg{display:inline-flex;border:1px solid #9aa7b4;border-radius:10px;overflow:hidden;background:#fff}" +
    "#inema-rios .ir-seg button{border:0;background:none;padding:6px 12px;min-height:36px;font-size:.88em;color:var(--tx)}#inema-rios .ir-seg button+button{border-left:1px solid #c9d2db}" +
    "#inema-rios .ir-seg button[aria-pressed=true]{background:var(--az);color:#fff}" +
    "#inema-rios .ir-lab{font-size:.84em;color:var(--tx2)}" +
    "#inema-rios .ir-app{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:14px;align-items:stretch;margin:0 0 14px}#inema-rios .ir-app>div{min-width:0}" +
    "#inema-rios .ir-card{background:#fff;border:1px solid var(--ln);border-radius:var(--r);box-shadow:0 1px 2px rgba(16,24,40,.05)}" +
    "#inema-rios #ir-map{height:620px;border-radius:var(--r);background:#e9eef3}" +
    "#inema-rios .ir-ficha{padding:14px 16px;height:620px;overflow:auto}" +
    "#inema-rios .ir-ficha h3{margin:0;font-size:1.25em;color:var(--tx);line-height:1.2}" +
    "#inema-rios .ir-meta{font-size:.82em;color:var(--tx2);margin:3px 0 8px}" +
    "#inema-rios .ir-acoes{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}" +
    "#inema-rios .ir-badge{display:inline-flex;align-items:center;gap:6px;padding:3px 10px;border-radius:999px;font-size:.8em;font-weight:600;color:#fff;background:var(--c)}" +
    "#inema-rios .ir-num{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:8px 0}" +
    "#inema-rios .ir-num div{background:var(--fd);border-radius:10px;padding:6px 9px}#inema-rios .ir-num b{display:block;font-size:1.08em;font-variant-numeric:tabular-nums}#inema-rios .ir-num span{font-size:.74em;color:var(--tx2)}" +
    "#inema-rios .ir-refs{width:100%;border-collapse:collapse;font-size:.82em;margin:6px 0 10px}#inema-rios .ir-refs td{padding:3px 6px;border-bottom:1px solid #edf1f5}#inema-rios .ir-refs td.n{text-align:right;font-variant-numeric:tabular-nums}" +
    "#inema-rios .ir-refs i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:6px;vertical-align:-1px}" +
    "#inema-rios .ir-gctl{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;margin:6px 0;font-size:.86em}#inema-rios .ir-gctl label{display:inline-flex;align-items:center;gap:5px;cursor:pointer}" +
    "#inema-rios .ir-gctl input{width:18px;height:18px;accent-color:var(--az)}" +
    "#inema-rios .ir-graf svg{display:block;width:100%;height:auto}" +
    "#inema-rios .ir-nota{font-size:.8em;color:var(--tx2);margin:6px 0 0}" +
    "#inema-rios .ir-vazio{color:var(--tx2);display:flex;flex-direction:column;justify-content:center;height:100%;text-align:center;padding:20px}#inema-rios .ir-vazio b{color:var(--tx);font-size:1.1em}" +
    "#inema-rios .ir-exp{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid var(--ln)}#inema-rios .ir-exp .ir-cnt{font-weight:700;margin-right:auto}" +
    "#inema-rios .ir-tabw{max-height:560px;overflow:auto;border-radius:0 0 var(--r) var(--r)}" +
    "#inema-rios table.ir-t{width:100%;border-collapse:collapse;font-size:.85em}#inema-rios .ir-t th,#inema-rios .ir-t td{padding:7px 8px;border-bottom:1px solid #edf1f5;text-align:left;white-space:nowrap}" +
    "#inema-rios .ir-t th{position:sticky;top:0;background:var(--fd);z-index:2}#inema-rios .ir-t th button{background:none;border:0;padding:0;font-weight:700;color:var(--tx)}" +
    "#inema-rios .ir-t td.n{text-align:right;font-variant-numeric:tabular-nums}#inema-rios .ir-t tbody tr{cursor:pointer}#inema-rios .ir-t tbody tr:hover{background:#f6f9fc}#inema-rios .ir-t tbody tr.sel{background:var(--az2)}" +
    "#inema-rios .ir-t input[type=checkbox]{width:18px;height:18px;accent-color:var(--az);cursor:pointer}" +
    "#inema-rios .ir-dot{display:inline-block;width:11px;height:11px;border-radius:50%;margin-right:6px;vertical-align:-1px;border:1px solid rgba(0,0,0,.3)}" +
    "#inema-rios details.ir-sobre{background:var(--fd);border:1px solid var(--ln);border-radius:var(--r);padding:10px 16px;margin:14px 0}#inema-rios details.ir-sobre summary{cursor:pointer;font-weight:700;color:var(--az)}" +
    "#inema-rios .ir-erro{background:#fff4e0;border:1px solid #f0c27a;border-radius:10px;padding:10px 14px}" +
    "#inema-rios .ir-modal{position:fixed;inset:0;background:rgba(15,23,32,.45);z-index:100000;display:flex;align-items:center;justify-content:center;padding:16px}#inema-rios .ir-modal[hidden]{display:none}" +
    "#inema-rios .ir-mbox{background:#fff;border-radius:16px;max-width:560px;width:100%;max-height:92vh;overflow:auto;padding:18px 20px;box-shadow:0 20px 50px rgba(0,0,0,.25)}" +
    "#inema-rios .ir-mbox h3{margin:0 0 4px;color:var(--az)}#inema-rios .ir-mbox label{display:block;margin:10px 0 0;font-size:.9em}#inema-rios .ir-mbox label>input:not([type=checkbox]),#inema-rios .ir-mbox select,#inema-rios .ir-mbox textarea{display:block;width:100%;margin-top:3px}" +
    "#inema-rios .ir-mbox label.ck{display:flex;align-items:center;gap:8px}#inema-rios .ir-mbox label.ck input{width:18px;height:18px;accent-color:var(--az)}" +
    "#inema-rios .ir-mbt{display:flex;gap:8px;justify-content:flex-end;margin-top:16px}" +
    "#inema-rios .leaflet-control.ir-mc{background:#fff;border-radius:8px;box-shadow:0 1px 5px rgba(0,0,0,.35)}#inema-rios .ir-mc button{display:block;width:34px;height:34px;border:0;background:#fff;border-radius:8px;font-size:18px;line-height:34px;color:#17212b;padding:0}" +
    "#inema-rios .ir-mc button+button{border-top:1px solid #ccd;border-radius:0 0 8px 8px}#inema-rios .ir-mc button:hover{background:#f2f4f7}" +
    "#inema-rios .leaflet-control.ir-leg{background:rgba(255,255,255,.93);border-radius:10px;padding:6px 10px;font-size:12px;line-height:1.5;box-shadow:0 1px 5px rgba(0,0,0,.25);max-width:240px}" +
    "#inema-rios .ir-leg i{display:inline-block;width:11px;height:11px;border-radius:50%;margin-right:6px;vertical-align:-1px;border:1px solid rgba(0,0,0,.35)}" +
    "#inema-rios .leaflet-control-layers{border-radius:10px}#inema-rios .leaflet-control-layers-expanded{font-size:13px;padding:8px 12px}" +
    "@media (max-width:1100px){#inema-rios .ir-sits{grid-template-columns:repeat(4,minmax(0,1fr))}}" +
    "@media (max-width:900px){#inema-rios .ir-app{grid-template-columns:minmax(0,1fr)}#inema-rios #ir-map{height:62vh;min-height:360px}#inema-rios .ir-ficha{height:auto;max-height:none}" +
    "#inema-rios .ir-sits{grid-template-columns:repeat(2,minmax(0,1fr))}#inema-rios .ir-ctl select{max-width:none;flex:1 1 45%}#inema-rios .ir-leg{display:none}}" +
    "@media (pointer:coarse){#inema-rios .leaflet-container.leaflet-touch-drag{touch-action:pan-y!important}}";

  // ------------------------------------------------------------------ situações (mesma lógica do boletim da Sala de Situação)
  var SIT = {
    emergencia: { c: "#6a1b9a", r: "Acima da cota de emergência", k: "Emergência" },
    alerta: { c: "#d32f2f", r: "Acima da cota de alerta", k: "Alerta" },
    atencao: { c: "#f39c12", r: "Acima da cota de atenção", k: "Atenção" },
    normal: { c: "#2e7d32", r: "Nível normal", k: "Normal" },
    seca: { c: "#a0522d", r: "Abaixo da cota de estiagem", k: "Estiagem" },
    semref: { c: "#90a4ae", r: "Sem cota de referência", k: "Sem referência" },
    semdado: { c: "#dfe5ea", r: "Sem dado nas últimas 24 h", k: "Sem dado" }
  };
  var ORD = ["emergencia", "alerta", "atencao", "normal", "seca", "semref", "semdado"];
  var REFC = [["estiagem", "Estiagem", "#a0522d"], ["atencao", "Atenção", "#f39c12"], ["alerta", "Alerta", "#d32f2f"], ["emergencia", "Emergência", "#6a1b9a"]];
  var TEND = { sobe: ["#c0392b", "subindo (≥ +5 cm em 6 h)"], estavel: ["#5e8c4a", "estável"], desce: ["#1f6fb2", "descendo (≤ −5 cm em 6 h)"], velho: ["#b8c2cc", "sem dado recente (6 h)"] };
  var CORP = function (p) { return p == null ? "#b8c2cc" : p >= 90 ? "#08306b" : p >= 75 ? "#2171b5" : p > 25 ? "#74a9cf" : p > 10 ? "#e6a23c" : "#b4471d"; };

  var S = { cor: "sit", q: "", rio: "", rpga: "", sit: "", ord: "sit", desc: false, sel: null, dias: 7, chuva: true, refs: true, marc: {} };
  try { (JSON.parse(localStorage.getItem("inema-rios-marcadas") || "[]") || []).forEach(function (c) { S.marc[c] = 1; }); } catch (e) { /* ignora */ }
  var INFO, EST = [], REF = {}, REFINFO = {}, L, mapa, marc = {}, SER = {}, CAMS = {}, legCtl;

  // ------------------------------------------------------------------ utilidades
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function tc(s) {
    if (!s) return s;
    return String(s).toLowerCase().replace(/(^|[\s\-\/(])([a-zà-ú])/g, function (m, a, b) { return a + b.toUpperCase(); })
      .replace(/ (D[aeo]s?|E|Ou|Em|No|Na|Nos|Nas) /g, function (m) { return m.toLowerCase(); })
      .replace(/\b(Uhe|Pch|Cgh|Ute)\b/g, function (m) { return m.toUpperCase(); });
  }
  function json(u) { return fetch(u, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }); }
  function carregaScript(u) { return new Promise(function (ok, er) { var s = document.createElement("script"); s.src = u; s.onload = ok; s.onerror = function () { er(new Error("não carregou " + u)); }; document.head.appendChild(s); }); }
  function nb(v, c) { return v == null || isNaN(v) ? "–" : Number(v).toLocaleString("pt-BR", { minimumFractionDigits: c, maximumFractionDigits: c }); }
  function cm(v) { return v == null ? "–" : nb(v, 0) + " cm"; }
  function sinal(v) { return v == null ? "–" : (v > 0 ? "+" : v < 0 ? "−" : "") + nb(Math.abs(v), 0); }
  function vaz(v) { return v == null ? "–" : nb(v, v < 10 ? 2 : v < 100 ? 1 : 0); }
  function quando(t) { return t ? t.slice(8, 10) + "/" + t.slice(5, 7) + " " + t.slice(11, 16) : "–"; }
  function quandoAno(t) { return t ? t.slice(8, 10) + "/" + t.slice(5, 7) + "/" + t.slice(0, 4) + " " + t.slice(11, 16) : "–"; }
  function ms(t) { return new Date(t + ":00-03:00").getTime(); }
  function idadeH(t) { return t ? (Date.now() - ms(t)) / 36e5 : 1e9; }
  function situacao(e) {
    if (e.cota == null || idadeH(e.t) > 24) return "semdado";
    var r = REF[e.c]; if (!r) return "semref";
    if (r.emergencia != null && e.cota >= r.emergencia) return "emergencia";
    if (r.alerta != null && e.cota >= r.alerta) return "alerta";
    if (r.atencao != null && e.cota >= r.atencao) return "atencao";
    if (r.estiagem != null && e.cota < r.estiagem) return "seca";
    return "normal";
  }
  function tend(e) { return idadeH(e.t) > 6 || !e.tend ? "velho" : e.tend; }
  function cor(e) { return S.cor === "tend" ? TEND[tend(e)][0] : S.cor === "hist" ? (idadeH(e.t) > 24 ? "#b8c2cc" : CORP(e.pct)) : SIT[e.sit].c; }
  function dEst(e) { var r = REF[e.c]; return r && r.estiagem != null && e.cota != null ? e.cota - r.estiagem : null; }
  function guarda() { try { localStorage.setItem("inema-rios-marcadas", JSON.stringify(Object.keys(S.marc))); } catch (er) { /* ignora */ } }
  function baixa(blob, nome) { var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nome; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
  function hojeArq() { var d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function dentro(x, y, anel) {
    var ok = false;
    for (var i = 0, j = anel.length - 1; i < anel.length; j = i++) {
      var xi = anel[i][0], yi = anel[i][1], xj = anel[j][0], yj = anel[j][1];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ok = !ok;
    }
    return ok;
  }
  function serie(c) { return SER[c] ? Promise.resolve(SER[c]) : json(BASE + "serie/" + c + ".json").then(function (s) { SER[c] = s; return s; }); }
  function porCod(c) { return EST.filter(function (e) { return e.c === c; })[0]; }

  // ------------------------------------------------------------------ início
  RAIZ.innerHTML = "<p style='color:#52606d'>Carregando os dados dos rios…</p>";
  var css = document.createElement("style"); css.textContent = CSS; document.head.appendChild(css);
  var lk = document.createElement("link"); lk.rel = "stylesheet"; lk.href = "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css"; document.head.appendChild(lk);
  var infoP = json(BASE_INFO + "info.json?t=" + Date.now()).then(function (j) {
    if (j.commit && /^[0-9a-f]{40}$/.test(j.commit) && BASE_INFO.indexOf("cdn.jsdelivr.net") >= 0) BASE = CDN + "@" + j.commit + "/fluvio/";
    return j;
  });
  Promise.all([carregaScript("https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js"), infoP, infoP.then(function () { return json(BASE + "estacoes.json"); }),
    json(REFURL).catch(function () { return {}; }), json(CAM + "limite.json").catch(function () { return null; }), json(CAM + "rpga.json").catch(function () { return null; })])
    .then(function (r) {
      L = window.L; INFO = r[1]; EST = r[2]; REFINFO = r[3] || {}; REF = REFINFO.estacoes || {}; CAMS.limite = r[4]; CAMS.rpga = r[5];
      EST.forEach(function (e) {
        e.n = tc(e.n) || e.c; e.rio = tc(e.rio); e.mun = tc(e.mun); e.sit = situacao(e); e.dest = dEst(e);
        e.estiagem = REF[e.c] && REF[e.c].estiagem != null ? REF[e.c].estiagem : null;
        if (CAMS.rpga && e.la != null) {
          CAMS.rpga.f.some(function (f) { return f.g.some(function (a) { if (dentro(e.lo, e.la, a)) { e.rpga = f.n; return true; } return false; }); });
          if (!e.rpga) {   // estação na divisa (ex.: margem do São Francisco): RPGA mais próxima, até ~10 km
            var best = 1e9;
            CAMS.rpga.f.forEach(function (f) { f.g.forEach(function (a) { a.forEach(function (q) { var d = (q[0] - e.lo) * (q[0] - e.lo) + (q[1] - e.la) * (q[1] - e.la); if (d < best) { best = d; e.rpga = f.n; } }); }); });
            if (best > .01) e.rpga = null;
          }
        }
      });
      monta();
    })
    .catch(function (e) { RAIZ.innerHTML = "<div class='ir-erro' role='alert'>Não foi possível carregar os dados dos rios agora (" + esc(e.message) + "). <button type='button' class='ir-btn' onclick='location.reload()'>Tentar de novo</button></div>"; });

  // ------------------------------------------------------------------ estrutura da página
  function monta() {
    var rios = {}, rpgas = {};
    EST.forEach(function (e) { if (e.rio) rios[e.rio] = 1; if (e.rpga) rpgas[e.rpga] = 1; });
    var ops = function (o) { return Object.keys(o).sort(function (a, b) { return a.localeCompare(b, "pt-BR"); }).map(function (r) { return "<option>" + esc(r) + "</option>"; }).join(""); };
    RAIZ.innerHTML =
      "<div class='ir-top'><div><h2>Rios da Bahia — nível, chuva e vazão</h2>" +
      "<p class='ir-nav'><b>Meteorologia:</b><a href='/inema/meteorologia'>Ferramentas</a><a href='/inema/meteorologia/chuva-nas-estacoes'>Chuva nas estações</a><a href='/inema/meteorologia/monitor-de-secas'>Monitor de Secas</a><a href='/inema/meteorologia/alertas'>Alertas</a></p></div>" +
      "<div style='display:flex;flex-wrap:wrap;gap:8px;align-items:center'><span class='ir-at' id='ir-at'></span><button type='button' class='ir-btn pri' id='ir-bexp'>Exportar boletim (Word)</button></div></div>" +
      "<div class='ir-sits' id='ir-sits' role='group' aria-label='Situação dos rios (clique para filtrar)'></div>" +
      "<div class='ir-kpis' id='ir-kpis'></div>" +
      "<div class='ir-ctl'><input type='search' id='ir-q' placeholder='Buscar estação, rio, município ou código' aria-label='Buscar estação, rio, município ou código'>" +
      "<select id='ir-rpga' aria-label='Filtrar por RPGA'><option value=''>Todas as RPGA</option>" + ops(rpgas) + "</select>" +
      "<select id='ir-rio' aria-label='Filtrar por rio'><option value=''>Todos os rios</option>" + ops(rios) + "</select>" +
      "<span class='ir-lab'>Cor no mapa</span><span class='ir-seg' id='ir-cor'><button type='button' data-c='sit'>Situação</button><button type='button' data-c='tend'>Tendência 6 h</button><button type='button' data-c='hist'>Histórico do mês</button></span></div>" +
      "<div class='ir-app'><div class='ir-card'><div id='ir-map' role='region' aria-label='Mapa das estações fluviométricas'></div></div>" +
      "<div class='ir-card ir-ficha' id='ir-ficha' aria-live='polite'></div></div>" +
      "<div class='ir-card'><div class='ir-exp'><span class='ir-cnt' id='ir-cnt'></span>" +
      "<button type='button' class='ir-btn' id='ir-mvis'>Marcar as da lista</button><button type='button' class='ir-btn' id='ir-mlim'>Desmarcar todas</button>" +
      "<button type='button' class='ir-btn pri' id='ir-word'>Word (boletim)</button><button type='button' class='ir-btn' id='ir-csv'>CSV da tabela</button><button type='button' class='ir-btn' id='ir-csvs'>CSV das séries</button></div>" +
      "<div class='ir-tabw'><table class='ir-t'><thead id='ir-th'></thead><tbody id='ir-tb'></tbody></table></div></div>" +
      sobre() + modal();
    RAIZ.querySelector("#ir-at").innerHTML = "<i></i>Última medição " + quando(INFO.ultima_medicao) + " · atualizado " + quando((INFO.gerado_em || "").slice(0, 16));
    situacoes(); kpis(); mapaMonta(); tabela(); fichaVazia(); contador();
    RAIZ.querySelector("#ir-q").oninput = function () { S.q = this.value; atualiza(); };
    RAIZ.querySelector("#ir-rio").onchange = function () { S.rio = this.value; atualiza(true); };
    RAIZ.querySelector("#ir-rpga").onchange = function () { S.rpga = this.value; atualiza(true); };
    seg("#ir-cor", "cor", function () { pinta(); legenda(); });
    RAIZ.querySelector("#ir-mvis").onclick = function () { visiveis().forEach(function (e) { S.marc[e.c] = 1; }); guarda(); tabela(); contador(); pinta(); };
    RAIZ.querySelector("#ir-mlim").onclick = function () { S.marc = {}; guarda(); tabela(); contador(); pinta(); if (S.sel) abre(S.sel, true); };
    RAIZ.querySelector("#ir-word").onclick = RAIZ.querySelector("#ir-bexp").onclick = abreModal;
    RAIZ.querySelector("#ir-csv").onclick = csvTabela;
    RAIZ.querySelector("#ir-csvs").onclick = csvSeries;
    ligaModal();
    var q = new URLSearchParams(location.search).get("estacao");
    if (q && porCod(q)) abre(q);
  }
  function seg(sel, chave, fn) {
    var bs = RAIZ.querySelectorAll(sel + " button");
    Array.prototype.forEach.call(bs, function (b) {
      b.setAttribute("aria-pressed", String(b.dataset.c === String(S[chave])));
      b.onclick = function () { S[chave] = isNaN(+b.dataset.c) ? b.dataset.c : +b.dataset.c; Array.prototype.forEach.call(bs, function (x) { x.setAttribute("aria-pressed", String(x === b)); }); fn(); };
    });
  }
  function sobre() {
    return "<details class='ir-sobre'><summary>Sobre os dados e as cotas de referência</summary>" +
      "<p><b>Fonte:</b> Agência Nacional de Águas e Saneamento Básico (ANA), Hidro Webservice — estações fluviométricas telemétricas na Bahia, operadas pelo INEMA, pelo Serviço Geológico do Brasil (SGB) e por outras entidades. Dados brutos, transmitidos automaticamente e <b>sem consistência</b>: podem conter erros de sensor. Horários de Brasília. O robô consulta a ANA de hora em hora.</p>" +
      "<p><b>Cota</b> é a altura da água na régua da estação, em centímetros (não é a profundidade do rio): compare cada estação com ela mesma e com as suas cotas de referência. <b>Vazão</b> é estimada pela curva-chave e só existe onde a ANA a calcula. Estações de usinas (UHE, PCH) medem o reservatório ou um trecho controlado pela barragem.</p>" +
      "<p><b>Situação</b>: compara a última cota (até 24 h) com as cotas de referência da Sala de Situação/INEMA — <b>estiagem</b> (cota de permanência de 90%), <b>atenção</b> (10%) e <b>alerta</b> (5%) para inundação, e <b>emergência</b>; nas estações do São Francisco, as cotas de alerta e emergência são do Sistema de Alerta (SACE/SGB). " + esc(REFINFO.fonte ? "Fonte das cotas: " + REFINFO.fonte + "." : "") + " As cotas não estão definidas para todas as estações.</p>" +
      "<p><b>Tendência</b>: variação da cota nas últimas 6 horas (subindo: +5 cm ou mais; descendo: −5 cm ou menos). <b>Histórico do mês</b>: posição da cota atual entre as cotas diárias do mesmo mês em anos anteriores (em preparação).</p>" +
      "<p><b>Mapa</b>: no botão de camadas (canto superior direito) escolha o mapa de fundo (claro, satélite ou topográfico) e ligue RPGA, bacias e municípios. Os botões à esquerda centralizam o mapa na Bahia, na estação escolhida ou nas estações da lista.</p>" +
      "<p><b>Exportar</b>: marque as estações na tabela (ou na ficha) e gere o boletim em Word, com mapa, tabela por RPGA e gráficos de nível e chuva, ou baixe os dados em CSV (abre no Excel). As marcações ficam guardadas neste navegador.</p></details>";
  }

  // ------------------------------------------------------------------ resumo
  function situacoes() {
    var n = {}; ORD.forEach(function (k) { n[k] = 0; }); EST.forEach(function (e) { n[e.sit]++; });
    var box = RAIZ.querySelector("#ir-sits");
    box.innerHTML = ORD.map(function (k) { return "<button type='button' class='ir-sit' data-s='" + k + "' aria-pressed='" + (S.sit === k) + "' style='--c:" + SIT[k].c + "'><b>" + n[k] + "</b><span>" + SIT[k].r + "</span></button>"; }).join("");
    Array.prototype.forEach.call(box.querySelectorAll("button"), function (b) {
      b.onclick = function () { S.sit = S.sit === b.dataset.s ? "" : b.dataset.s; situacoes(); atualiza(true); var x = box.querySelector("[data-s='" + b.dataset.s + "']"); if (x) x.focus(); };
    });
  }
  function kpis() {
    var rec = EST.filter(function (e) { return idadeH(e.t) <= 6; });
    var sobe = rec.filter(function (e) { return e.tend === "sobe"; });
    var mx = rec.filter(function (e) { return e.d24 != null; }).sort(function (a, b) { return b.d24 - a.d24; })[0];
    var comRef = EST.filter(function (e) { return REF[e.c]; }).length;
    RAIZ.querySelector("#ir-kpis").innerHTML =
      "<span><b>" + EST.length + "</b> estações · <b>" + rec.length + "</b> com medição nas últimas 6 h</span>" +
      "<span><b style='color:#c0392b'>" + sobe.length + "</b> com o nível subindo</span>" +
      (mx ? "<span>maior subida em 24 h: <b>" + sinal(mx.d24) + " cm</b> em " + esc(mx.n) + "</span>" : "") +
      "<span><b>" + comRef + "</b> com cotas de referência</span>";
  }
  function visiveis() {
    var q = S.q.trim().toLowerCase();
    return EST.filter(function (e) {
      if (S.rio && e.rio !== S.rio) return false;
      if (S.rpga && e.rpga !== S.rpga) return false;
      if (S.sit && e.sit !== S.sit) return false;
      if (!q) return true;
      return [e.n, e.rio, e.mun, e.c, e.rpga].some(function (x) { return x && String(x).toLowerCase().indexOf(q) >= 0; });
    });
  }
  function atualiza(zoom) { tabela(); filtraMapa(zoom); }
  function contador() {
    var n = Object.keys(S.marc).length;
    RAIZ.querySelector("#ir-cnt").textContent = n ? n + (n > 1 ? " estações marcadas para exportar" : " estação marcada para exportar") : "Marque as estações para exportar";
    ["#ir-csvs", "#ir-mlim"].forEach(function (s) { RAIZ.querySelector(s).disabled = !n; });
  }

  // ------------------------------------------------------------------ mapa
  function mapaMonta() {
    var BA = [[-18.4, -46.7], [-8.5, -37.3]];
    mapa = L.map("ir-map", { zoomSnap: .25, minZoom: 5, maxZoom: 17, scrollWheelZoom: false }).fitBounds(BA);
    mapa.on("click focus", function () { mapa.scrollWheelZoom.enable(); });
    mapa.on("mouseout blur", function () { mapa.scrollWheelZoom.disable(); });
    var esri = function (s, o) { return L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/" + s + "/MapServer/tile/{z}/{y}/{x}", o || {}); };
    var claro = L.layerGroup([esri("Canvas/World_Light_Gray_Base", { maxZoom: 16, attribution: "Mapa base © Esri · dados: ANA, INEMA" }), esri("Canvas/World_Light_Gray_Reference", { maxZoom: 16, opacity: .85 })]);
    var sat = L.layerGroup([esri("World_Imagery", { maxZoom: 18, attribution: "Imagem © Esri, Maxar, Earthstar Geographics · dados: ANA, INEMA" }), esri("Reference/World_Boundaries_and_Places", { maxZoom: 18 })]);
    var topo = esri("World_Topo_Map", { maxZoom: 18, attribution: "Mapa © Esri · dados: ANA, INEMA" });
    claro.addTo(mapa);
    var sob = {
      limite: camada("limite", { color: "#17212b", weight: 1.8 }, false),
      rpga: camada("rpga", { color: "#1565c0", weight: 1.6, dashArray: "6 4", fillColor: "#1565c0", fillOpacity: .03 }, true),
      bacias: camada("bacias", { color: "#00838f", weight: 1.3, fillColor: "#00838f", fillOpacity: .03 }, true),
      municipios: camada("municipios", { color: "#6b7785", weight: .6, fillOpacity: 0 }, true)
    };
    sob.limite.addTo(mapa);
    L.control.layers({ "Mapa claro": claro, "Satélite": sat, "Topográfico": topo },
      { "Limite da Bahia": sob.limite, "RPGA": sob.rpga, "Bacias hidrográficas": sob.bacias, "Municípios": sob.municipios },
      { collapsed: window.innerWidth < 1200, position: "topright" }).addTo(mapa);
    var Bt = L.Control.extend({
      options: { position: "topleft" },
      onAdd: function () {
        var d = L.DomUtil.create("div", "leaflet-control ir-mc");
        d.innerHTML = "<button type='button' title='Centralizar o mapa na Bahia' aria-label='Centralizar o mapa na Bahia'>⌖</button><button type='button' title='Centralizar na estação escolhida' aria-label='Centralizar na estação escolhida'>◎</button><button type='button' title='Enquadrar as estações da lista' aria-label='Enquadrar as estações da lista'>⛶</button>";
        var b = d.querySelectorAll("button");
        b[0].onclick = function () { mapa.fitBounds(BA); };
        b[1].onclick = function () { var m = S.sel && marc[S.sel]; if (m) mapa.setView(m.getLatLng(), Math.max(mapa.getZoom(), 10)); else mapa.fitBounds(BA); };
        b[2].onclick = function () { filtraMapa(true); };
        L.DomEvent.disableClickPropagation(d);
        return d;
      }
    });
    new Bt().addTo(mapa);
    var Lg = L.Control.extend({ options: { position: "bottomleft" }, onAdd: function () { var d = L.DomUtil.create("div", "leaflet-control ir-leg"); L.DomEvent.disableClickPropagation(d); return d; } });
    legCtl = new Lg().addTo(mapa); legenda();
    L.control.scale({ imperial: false, position: "bottomright" }).addTo(mapa);
    EST.forEach(function (e) {
      if (e.la == null || e.lo == null) return;
      var m = L.circleMarker([e.la, e.lo], estilo(e)).addTo(mapa);
      m.bindTooltip(function () {
        return "<b>" + esc(e.n) + "</b> <span style='color:#52606d'>(" + e.c + ")</span><br>" + esc(e.rio || "") + (e.mun ? " · " + esc(e.mun) : "") +
          "<br>Cota <b>" + cm(e.cota) + "</b> · 24 h: " + sinal(e.d24) + " cm<br><span style='color:" + SIT[e.sit].c + "'>●</span> " + SIT[e.sit].r + "<br>" + quando(e.t);
      });
      m.on("click", function () { abre(e.c); });
      marc[e.c] = m;
    });
  }
  function camada(nome, st, interativa) {
    var g = L.layerGroup(), feito = false;
    g.on("add", function () {
      if (feito) return; feito = true;
      (CAMS[nome] ? Promise.resolve(CAMS[nome]) : json(CAM + nome + ".json")).then(function (j) {
        CAMS[nome] = j;
        j.f.forEach(function (f) {
          var p = L.polygon(f.g.map(function (a) { return a.map(function (q) { return [q[1], q[0]]; }); }), L.extend({ interactive: !!interativa, fill: !!interativa }, st));
          if (interativa) p.bindTooltip(esc(f.n), { sticky: true });
          g.addLayer(p);
        });
        EST.forEach(function (e) { if (marc[e.c] && mapa.hasLayer(marc[e.c])) marc[e.c].bringToFront(); });
      }).catch(function () { feito = false; });
    });
    return g;
  }
  function estilo(e) {
    var m = !!S.marc[e.c], r = !!REF[e.c];
    return { radius: r ? 8 : 6.5, weight: m ? 3.2 : r ? 1.6 : 1.1, color: m ? "#0b4f8a" : "#17212b", fillColor: cor(e), fillOpacity: e.sit === "semdado" && S.cor === "sit" ? .7 : .95 };
  }
  function pinta() { EST.forEach(function (e) { var m = marc[e.c]; if (m) m.setStyle(estilo(e)); }); }
  function filtraMapa(zoom) {
    var v = {}; visiveis().forEach(function (e) { v[e.c] = 1; });
    var b = [];
    EST.forEach(function (e) { var m = marc[e.c]; if (!m) return; if (v[e.c]) { if (!mapa.hasLayer(m)) m.addTo(mapa); b.push(m.getLatLng()); } else if (mapa.hasLayer(m)) mapa.removeLayer(m); });
    if (zoom && b.length) mapa.fitBounds(L.latLngBounds(b).pad(.25), { maxZoom: 10 });
  }
  function legenda() {
    var it = S.cor === "tend" ? ["sobe", "estavel", "desce", "velho"].map(function (k) { return TEND[k]; })
      : S.cor === "hist" ? [[CORP(95), "muito acima (≥ P90)"], [CORP(80), "acima (P75–P90)"], [CORP(50), "normal (P25–P75)"], [CORP(20), "abaixo (P10–P25)"], [CORP(5), "muito abaixo (< P10)"], ["#b8c2cc", "sem histórico"]]
        : ORD.map(function (k) { return [SIT[k].c, SIT[k].r]; });
    legCtl.getContainer().innerHTML = "<b>" + (S.cor === "tend" ? "Tendência (6 h)" : S.cor === "hist" ? "Cota no mês × histórico" : "Situação do nível") + "</b><br>" +
      it.map(function (x) { return "<i style='background:" + x[0] + "'></i>" + x[1]; }).join("<br>") +
      "<br><span style='color:#52606d'>borda azul: marcada para exportar<br>ponto maior: tem cotas de referência</span>";
  }

  // ------------------------------------------------------------------ tabela
  var COLS = [["sit", "Situação"], ["n", "Estação"], ["rio", "Rio"], ["mun", "Município"], ["rpga", "RPGA"], ["cota", "Cota (cm)"], ["d6", "6 h"], ["d24", "24 h"],
    ["chuva24", "Chuva 24 h (mm)"], ["vazao", "Vazão (m³/s)"], ["estiagem", "Estiagem (cm)"], ["dest", "Cota − estiagem"], ["t", "Medição"]];
  function chave(e, o) { return o === "sit" ? ORD.indexOf(e.sit) : e[o]; }
  function tabela() {
    var v = visiveis(), o = S.ord, k = S.desc ? -1 : 1;
    v.sort(function (a, b) {
      var x = chave(a, o), y = chave(b, o);
      if (x === y || x == null && y == null) return (a.rpga || "~").localeCompare(b.rpga || "~", "pt-BR") || a.c.localeCompare(b.c);
      if (x == null) return 1; if (y == null) return -1;
      return (typeof x === "string" ? x.localeCompare(y, "pt-BR") : x - y) * k;
    });
    var todas = v.length && v.every(function (e) { return S.marc[e.c]; });
    RAIZ.querySelector("#ir-th").innerHTML = "<tr><th scope='col'><input type='checkbox' id='ir-mall' aria-label='Marcar ou desmarcar todas as estações da lista'" + (todas ? " checked" : "") + "></th>" +
      COLS.map(function (c) { return "<th scope='col'" + (S.ord === c[0] ? " aria-sort='" + (S.desc ? "descending" : "ascending") + "'" : "") + "><button type='button' data-o='" + c[0] + "'>" + c[1] + (S.ord === c[0] ? (S.desc ? " ▾" : " ▴") : "") + "</button></th>"; }).join("") + "</tr>";
    RAIZ.querySelector("#ir-tb").innerHTML = v.map(function (e) {
      var r = REF[e.c] || {}, de = e.dest;
      return "<tr data-c='" + e.c + "'" + (S.sel === e.c ? " class='sel'" : "") + "><td><input type='checkbox' data-m='" + e.c + "' aria-label='Marcar " + esc(e.n) + " para exportar'" + (S.marc[e.c] ? " checked" : "") + "></td>" +
        "<td><span class='ir-dot' style='background:" + SIT[e.sit].c + "'></span>" + SIT[e.sit].k + "</td><td><b>" + esc(e.n) + "</b> <span style='color:#7b8794'>" + e.c + "</span></td><td>" + esc(e.rio || "–") + "</td><td>" + esc(e.mun || "–") + "</td>" +
        "<td>" + esc((e.rpga || "–").replace(/^RPGA d[aeo]s? /, "")) + "</td><td class='n'><b>" + nb(e.cota, 0) + "</b></td>" +
        "<td class='n' style='color:" + (tend(e) === "sobe" ? "#c0392b" : tend(e) === "desce" ? "#1f6fb2" : "inherit") + "'>" + sinal(e.d6) + "</td><td class='n'>" + sinal(e.d24) + "</td>" +
        "<td class='n'>" + (e.chuva24 ? nb(e.chuva24, 1) : e.chuva24 === 0 ? "0" : "–") + "</td><td class='n'>" + vaz(e.vazao) + "</td><td class='n'>" + nb(r.estiagem, 0) + "</td>" +
        "<td class='n'" + (de != null && de < 0 ? " style='color:#a0522d;font-weight:700'" : "") + ">" + (de == null ? "–" : sinal(de) + " (" + nb(de / r.estiagem * 100, 0) + "%)") + "</td>" +
        "<td" + (idadeH(e.t) > 6 ? " style='color:#9a5b00'" : "") + ">" + quando(e.t) + "</td></tr>";
    }).join("") || "<tr><td colspan='14'>Nenhuma estação encontrada com esses filtros.</td></tr>";
    Array.prototype.forEach.call(RAIZ.querySelectorAll("#ir-th button"), function (b) {
      b.onclick = function () { if (S.ord === b.dataset.o) S.desc = !S.desc; else { S.ord = b.dataset.o; S.desc = ["d6", "d24", "chuva24", "vazao", "cota", "t"].indexOf(S.ord) >= 0; } tabela(); };
    });
    RAIZ.querySelector("#ir-mall").onchange = function () { var ck = this.checked; v.forEach(function (e) { if (ck) S.marc[e.c] = 1; else delete S.marc[e.c]; }); guarda(); tabela(); contador(); pinta(); };
    Array.prototype.forEach.call(RAIZ.querySelectorAll("#ir-tb tr[data-c]"), function (tr) {
      tr.onclick = function (ev) { if (ev.target.type === "checkbox") return; abre(tr.dataset.c); };
    });
    Array.prototype.forEach.call(RAIZ.querySelectorAll("#ir-tb input[data-m]"), function (ck) {
      ck.onchange = function () { marca(ck.dataset.m, ck.checked); };
    });
  }
  function marca(c, sim) {
    if (sim) S.marc[c] = 1; else delete S.marc[c];
    guarda(); contador(); if (marc[c]) marc[c].setStyle(estilo(porCod(c)));
    var ck = RAIZ.querySelector("#ir-tb input[data-m='" + c + "']"); if (ck) ck.checked = sim;
    if (S.sel === c) { var b = RAIZ.querySelector("#ir-fmarca"); if (b) { b.textContent = sim ? "✓ Marcada para exportar" : "☐ Marcar para exportar"; b.setAttribute("aria-pressed", String(sim)); } }
  }

  // ------------------------------------------------------------------ ficha da estação
  function fichaVazia() {
    RAIZ.querySelector("#ir-ficha").innerHTML = "<div class='ir-vazio'><b>Escolha uma estação</b><p>Clique num ponto do mapa ou numa linha da tabela para ver o nível, a chuva e as cotas de referência.</p><p>Use os quadros coloridos acima para filtrar pela situação e as caixas da tabela para marcar estações e exportar o boletim.</p></div>";
  }
  function abre(c, semMapa) {
    var e = porCod(c); if (!e) return;
    S.sel = c;
    Array.prototype.forEach.call(RAIZ.querySelectorAll("#ir-tb tr.sel"), function (t) { t.classList.remove("sel"); });
    var tr = RAIZ.querySelector("#ir-tb tr[data-c='" + c + "']"); if (tr) tr.classList.add("sel");
    var m = marc[c]; if (m && !semMapa) { if (!mapa.getBounds().pad(-.1).contains(m.getLatLng())) mapa.panTo(m.getLatLng()); m.openTooltip(); }
    try { var u = new URL(location.href); u.searchParams.set("estacao", c); history.replaceState(null, "", u); } catch (er) { /* ignora */ }
    var r = REF[c] || {}, s = SIT[e.sit];
    var refs = REFC.filter(function (x) { return r[x[0]] != null; });
    RAIZ.querySelector("#ir-ficha").innerHTML =
      "<h3>" + esc(e.n) + "</h3><div class='ir-meta'>" + esc([e.rio, e.mun].filter(Boolean).join(" · ")) + " · código " + e.c +
      (e.op ? " · operadora " + esc(e.op) : "") + (e.area ? " · área de drenagem " + nb(e.area, 0) + " km²" : "") + (e.rpga ? "<br>" + esc(e.rpga) : "") + "</div>" +
      "<span class='ir-badge' style='--c:" + s.c + ";" + (e.sit === "semdado" ? "color:#17212b" : "") + "'>" + s.r + "</span>" +
      "<div class='ir-acoes'><button type='button' class='ir-btn' id='ir-fmarca' aria-pressed='" + !!S.marc[c] + "'>" + (S.marc[c] ? "✓ Marcada para exportar" : "☐ Marcar para exportar") + "</button>" +
      "<button type='button' class='ir-btn' id='ir-fmapa'>◎ Ver no mapa</button><button type='button' class='ir-btn' id='ir-fpng'>Baixar gráfico (PNG)</button></div>" +
      "<div class='ir-num'><div><b>" + cm(e.cota) + "</b><span>cota em " + quando(e.t) + "</span></div><div><b>" + sinal(e.d6) + " cm</b><span>variação em 6 h</span></div><div><b>" + sinal(e.d24) + " cm</b><span>variação em 24 h</span></div>" +
      "<div><b>" + (e.chuva24 != null ? nb(e.chuva24, 1) + " mm" : "–") + "</b><span>chuva em 24 h</span></div><div><b>" + (e.vazao != null ? vaz(e.vazao) + " m³/s" : "–") + "</b><span>vazão</span></div><div><b>" + cm(e.max30) + "</b><span>máxima em 30 dias</span></div></div>" +
      (refs.length ? "<table class='ir-refs'><tbody>" + refs.map(function (x) {
        var d = e.cota != null ? e.cota - r[x[0]] : null;
        return "<tr><td><i style='background:" + x[2] + "'></i>Cota de " + (x[0] === "estiagem" ? "estiagem" : x[1].toLowerCase()) + ((x[0] === "alerta" || x[0] === "emergencia") && r.fonte_inundacao ? " (" + esc(r.fonte_inundacao) + ")" : "") + "</td><td class='n'>" + cm(r[x[0]]) + "</td><td class='n' style='color:#52606d'>" + (d == null ? "" : d >= 0 ? sinal(d) + " cm acima" : nb(-d, 0) + " cm abaixo") + "</td></tr>";
      }).join("") + "</tbody></table>" : "<p class='ir-nota'>Esta estação ainda não tem cotas de referência.</p>") +
      "<div class='ir-gctl'><span class='ir-seg' id='ir-dias'><button type='button' data-c='4'>96 h</button><button type='button' data-c='7'>7 dias</button><button type='button' data-c='15'>15 dias</button><button type='button' data-c='30'>30 dias</button></span>" +
      "<label><input type='checkbox' id='ir-gch'" + (S.chuva ? " checked" : "") + ">Chuva em barras</label><label><input type='checkbox' id='ir-grf'" + (S.refs ? " checked" : "") + ">Cotas de referência</label></div>" +
      "<div class='ir-graf' id='ir-g'><p class='ir-nota'>Carregando a série…</p></div><p class='ir-nota' id='ir-gn'></p>";
    RAIZ.querySelector("#ir-fmarca").onclick = function () { marca(c, !S.marc[c]); };
    RAIZ.querySelector("#ir-fmapa").onclick = function () { if (m) { mapa.setView(m.getLatLng(), Math.max(mapa.getZoom(), 10)); m.openTooltip(); RAIZ.querySelector("#ir-map").scrollIntoView({ block: "nearest", behavior: "smooth" }); } };
    RAIZ.querySelector("#ir-fpng").onclick = function () { serie(c).then(function (sr) { pngGrafico(sr, e); }); };
    seg("#ir-dias", "dias", desenhaFicha);
    RAIZ.querySelector("#ir-gch").onchange = function () { S.chuva = this.checked; desenhaFicha(); };
    RAIZ.querySelector("#ir-grf").onchange = function () { S.refs = this.checked; desenhaFicha(); };
    desenhaFicha();
    function desenhaFicha() {
      serie(c).then(function (sr) {
        if (S.sel !== c) return;
        var g = RAIZ.querySelector("#ir-g"), W = Math.max(300, Math.min(900, Math.round(g.clientWidth || 600)));
        var p = penSVG(W, 290), info = grafico(p, sr, e, { W: W, H: 290, dias: S.dias, chuva: S.chuva, refs: S.refs, fs: 12 });
        g.innerHTML = p.fim("Nível" + (S.chuva ? " e chuva" : "") + " da estação " + e.n);
        RAIZ.querySelector("#ir-gn").textContent = "Nível horário (última leitura de cada hora) em cm" + (S.chuva && !info.semChuva ? "; chuva horária em barras, de cima para baixo (escala à direita)" : "") + "." +
          (info.parcial ? " Os dias anteriores ainda estão sendo baixados da ANA e aparecem aos poucos." : "") + (info.semChuva && S.chuva ? " Esta estação não transmitiu chuva no período." : "");
      }).catch(function () { var g = RAIZ.querySelector("#ir-g"); if (g) g.innerHTML = "<p class='ir-nota'>Série indisponível.</p>"; });
    }
  }

  // ------------------------------------------------------------------ gráfico (SVG na página, canvas nas exportações)
  function f1(v) { return Math.round(v * 10) / 10; }
  function penSVG(W, H) {
    var o = [];
    return {
      line: function (x1, y1, x2, y2, c, w, d) { o.push("<line x1='" + f1(x1) + "' y1='" + f1(y1) + "' x2='" + f1(x2) + "' y2='" + f1(y2) + "' stroke='" + c + "' stroke-width='" + (w || 1) + "'" + (d ? " stroke-dasharray='" + d.join(" ") + "'" : "") + "/>"); },
      poly: function (p, c, w) { o.push("<polyline fill='none' stroke='" + c + "' stroke-width='" + w + "' stroke-linejoin='round' stroke-linecap='round' points='" + p.map(function (q) { return f1(q[0]) + "," + f1(q[1]); }).join(" ") + "'/>"); },
      rect: function (x, y, w, h, c, op) { o.push("<rect x='" + f1(x) + "' y='" + f1(y) + "' width='" + f1(Math.max(w, .5)) + "' height='" + f1(Math.max(h, 0)) + "' fill='" + c + "'" + (op != null ? " fill-opacity='" + op + "'" : "") + "/>"); },
      text: function (x, y, s, a, sz, c, b, halo) { o.push("<text x='" + f1(x) + "' y='" + f1(y) + "' text-anchor='" + (a || "start") + "' font-size='" + sz + "' fill='" + (c || "#52606d") + "'" + (b ? " font-weight='700'" : "") + (halo ? " stroke='#fff' stroke-width='3.5' stroke-linejoin='round' paint-order='stroke'" : "") + " font-family='Arial,Helvetica,sans-serif'>" + esc(s) + "</text>"); },
      fim: function (rot) { return "<svg viewBox='0 0 " + W + " " + H + "' role='img' aria-label='" + esc(rot) + "'>" + o.join("") + "</svg>"; }
    };
  }
  function penCanvas(ctx) {
    return {
      line: function (x1, y1, x2, y2, c, w, d) { ctx.beginPath(); ctx.setLineDash(d || []); ctx.strokeStyle = c; ctx.lineWidth = w || 1; ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]); },
      poly: function (p, c, w) { ctx.beginPath(); ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineJoin = "round"; ctx.lineCap = "round"; p.forEach(function (q, i) { if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }); ctx.stroke(); },
      rect: function (x, y, w, h, c, op) { ctx.globalAlpha = op == null ? 1 : op; ctx.fillStyle = c; ctx.fillRect(x, y, Math.max(w, .5), Math.max(h, 0)); ctx.globalAlpha = 1; },
      text: function (x, y, s, a, sz, c, b, halo) {
        ctx.font = (b ? "bold " : "") + sz + "px Arial, Helvetica, sans-serif"; ctx.textAlign = a === "middle" ? "center" : a === "end" ? "right" : "left";
        if (halo) { ctx.lineWidth = 4; ctx.lineJoin = "round"; ctx.strokeStyle = "#fff"; ctx.strokeText(s, x, y); }
        ctx.fillStyle = c || "#52606d"; ctx.fillText(s, x, y);
      }
    };
  }
  function passo(span, n) { var p = Math.pow(10, Math.floor(Math.log(span / n) / Math.LN10)), r = span / n / p; return p * (r < 1.5 ? 1 : r < 3 ? 2 : r < 7 ? 5 : 10); }
  function grafico(P, s, e, o) {
    var W = o.W, H = o.H, fs = o.fs, len = s.cota.length;
    var i0 = -1; s.cota.some(function (v, i) { if (v != null) { i0 = i; return true; } return false; });
    var ini = Math.max(0, len - (o.dias * 24 + 1));
    var parcial = i0 > ini + 24;
    if (i0 > ini) ini = Math.max(ini, Math.min(i0, len - 73));
    var cot = s.cota.slice(ini), chu = (s.chuva || []).slice(ini), n = cot.length, t0 = ms(s.t0) + ini * 36e5;
    var r = REF[e.c] || {}, refs = o.refs ? REFC.filter(function (x) { return r[x[0]] != null; }) : [];
    var vals = cot.filter(function (v) { return v != null; });
    var semChuva = !chu.some(function (v) { return v != null; }), comChuva = o.chuva && !semChuva;
    var leg = o.legenda !== false;
    var tt = o.titulo ? fs * 1.8 : 0;
    var pt = tt + fs * 1.9, pb = fs * 2.1 + (leg ? fs * 2.4 : 0), pe = fs * 3.8, pd = comChuva ? fs * 3.2 : fs;
    var x = function (i) { return pe + (W - pe - pd) * i / Math.max(1, n - 1); };
    if (o.titulo) P.text(pe, fs * 1.2, o.titulo, "start", fs * 1.05, "#17212b", true);
    if (!vals.length) { P.text(W / 2, H / 2, "Sem medições de nível no período", "middle", fs, "#52606d"); return { parcial: parcial, semChuva: semChuva }; }
    var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
    refs.forEach(function (x) { lo = Math.min(lo, r[x[0]]); hi = Math.max(hi, r[x[0]]); });
    if (hi - lo < 20) { var mm = (hi + lo) / 2; lo = mm - 10; hi = mm + 10; }
    var st = passo(hi - lo, 5); lo = Math.floor((lo - (hi - lo) * .03) / st) * st; hi = Math.ceil((hi + (hi - lo) * .03) / st) * st;
    var hiN = hi;
    if (comChuva) hi += (hi - lo) * .3 / .7;                   // espaço no alto para as barras de chuva
    var y = function (v) { return pt + (H - pt - pb) * (1 - (v - lo) / (hi - lo)); };
    // grade e eixo do nível
    for (var v = lo; v <= hiN + 1e-6; v += st) { P.line(pe, y(v), W - pd, y(v), "#e9eef3", 1); P.text(pe - 5, y(v) + fs * .35, nb(v, 0), "end", fs * .92); }
    P.text(2, pt - fs * .6, "Nível (cm)", "start", fs * .92, "#17212b", true);
    // marcas dos dias
    var dias = n / 24, pd2 = dias <= 5 ? 1 : dias <= 12 ? 2 : 5, h0 = new Date(t0).getHours(), cont = 0;
    for (var i = (24 - h0) % 24; i < n; i += 24) {
      if (cont++ % pd2) continue;
      var dd = new Date(t0 + i * 36e5);
      P.line(x(i), pt, x(i), H - pb, "#eef2f6", 1);
      P.text(x(i), H - pb + fs * 1.3, ("0" + dd.getDate()).slice(-2) + "/" + ("0" + (dd.getMonth() + 1)).slice(-2), "middle", fs * .92);
    }
    // chuva: barras de cima para baixo, escala à direita
    if (comChuva) {
      var mc = Math.max.apply(null, chu.map(function (v) { return v || 0; })), ap = (H - pt - pb) * .27, pp = passo(Math.max(mc, 2), 2);
      var top = Math.max(2, Math.ceil(mc / pp) * pp), bw = Math.max(1, (W - pe - pd) / n * .8);
      chu.forEach(function (c, i) { if (c) P.rect(x(i) - bw / 2, pt, bw, ap * c / top, "#3b82c4", .8); });
      [0, top / 2, top].forEach(function (c) { P.text(W - pd + 5, pt + ap * c / top + fs * .35, nb(c, c % 1 ? 1 : 0), "start", fs * .85, "#2f6fa8"); });
      P.line(W - pd, pt, W - pd, pt + ap, "#9cc2e5", 1);
      P.text(W - 2, pt - fs * .6, "Chuva (mm)", "end", fs * .92, "#2f6fa8", true);
    }
    // cotas de referência
    refs.forEach(function (x) { var yy = y(r[x[0]]); P.line(pe, yy, W - pd, yy, x[2], 1.6, [7, 4]); });
    // nível (liga lacunas de até 12 h: há estações que transmitem a cada poucas horas)
    var sg = [], pts = [], ult = -1;
    cot.forEach(function (v, i) { if (v == null) return; if (ult >= 0 && i - ult > 12) { sg.push(pts); pts = []; } pts.push([x(i), y(v)]); ult = i; });
    if (pts.length) sg.push(pts);
    sg.forEach(function (p) { if (p.length === 1) P.rect(p[0][0] - 2, p[0][1] - 2, 4, 4, "#0b4f8a"); else P.poly(p, "#0b4f8a", Math.max(2, fs * .17)); });
    // rótulos das cotas por cima de tudo, de cima para baixo; abaixo da linha se encostar no anterior
    var ultY = -1e9;
    refs.slice().sort(function (a, b) { return r[b[0]] - r[a[0]]; }).forEach(function (x) {
      var yy = y(r[x[0]]), ty = yy - 4;
      if (ty - ultY < fs * 1.05) ty = yy + fs * .95;
      P.text(pe + 6, ty, x[1] + " " + nb(r[x[0]], 0) + " cm", "start", fs * .85, x[2], true, true); ultY = ty;
    });
    P.line(pe, H - pb, W - pd, H - pb, "#9aa7b4", 1);
    // legenda
    if (leg) {
      var it = [["l", "#0b4f8a", "Nível adotado"]].concat(comChuva ? [["b", "#3b82c4", "Chuva horária"]] : []).concat(refs.map(function (x) { return ["d", x[2], "Cota de " + (x[0] === "estiagem" ? "estiagem" : x[1].toLowerCase())]; }));
      var lx = pe, ly = H - pb + fs * 3;
      it.forEach(function (q) {
        var w = q[2].length * fs * .55 + fs * 2.8;
        if (lx + w > W) { lx = pe; ly += fs * 1.3; }
        if (q[0] === "b") P.rect(lx, ly - fs * .75, fs * 1.4, fs * .8, q[1], .8); else P.line(lx, ly - fs * .35, lx + fs * 1.6, ly - fs * .35, q[1], q[0] === "l" ? Math.max(2, fs * .17) : 1.6, q[0] === "d" ? [6, 3] : null);
        P.text(lx + fs * 2, ly, q[2], "start", fs * .9, "#17212b"); lx += w;
      });
    }
    return { parcial: parcial, semChuva: semChuva };
  }
  function canvasGrafico(s, e, o) {
    var k = 2, cv = document.createElement("canvas"); cv.width = o.W * k; cv.height = o.H * k;
    var ctx = cv.getContext("2d"); ctx.scale(k, k); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, o.W, o.H);
    grafico(penCanvas(ctx), s, e, o); return cv;
  }
  function blobDe(cv) { return new Promise(function (ok, er) { cv.toBlob(function (b) { if (b) ok(b); else er(new Error("imagem")); }, "image/png"); }); }
  function pngGrafico(s, e) {
    var o = { W: 1100, H: 480, dias: S.dias, chuva: S.chuva, refs: S.refs, fs: 17, titulo: e.c + " – " + e.n.toUpperCase() + " · " + (e.rio || "").toUpperCase() + (e.mun ? " / " + e.mun.toUpperCase() : "") };
    blobDe(canvasGrafico(s, e, o)).then(function (b) { baixa(b, "nivel_" + e.c + "_" + hojeArq() + ".png"); });
  }

  // ------------------------------------------------------------------ resumo numérico de uma série (tabela do boletim)
  function resumoSerie(s) {
    var c = s.cota, n = c.length, u = -1;
    for (var i = n - 1; i >= 0; i--) if (c[i] != null) { u = i; break; }
    var soma = function (h) { var t = 0, ok = false; for (var i = Math.max(0, n - h); i < n; i++) if (s.chuva[i] != null) { t += s.chuva[i]; ok = true; } return ok ? Math.round(t * 10) / 10 : null; };
    var antes = function (h) { if (u < 0) return null; for (var d = 0; d <= 3; d++) { if (c[u - h - d] != null) return c[u - h - d]; if (d && c[u - h + d] != null) return c[u - h + d]; } return null; };
    var t = u < 0 ? null : new Date(ms(s.t0) + u * 36e5 - 3 * 36e5).toISOString().slice(0, 16);
    return { t: t, cota: u < 0 ? null : c[u], c96: antes(96), ch24: soma(24), ch96: soma(96) };
  }

  // ------------------------------------------------------------------ exportações CSV
  function csv(linhas) { return new Blob(["﻿" + linhas.map(function (l) { return l.map(function (v) { v = v == null ? "" : typeof v === "number" ? String(v).replace(".", ",") : String(v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(";"); }).join("\r\n")], { type: "text/csv;charset=utf-8" }); }
  function csvTabela() {
    var v = Object.keys(S.marc).length ? EST.filter(function (e) { return S.marc[e.c]; }) : visiveis();
    var l = [["codigo", "estacao", "rio", "municipio", "rpga", "latitude", "longitude", "situacao", "data_hora_medicao", "cota_cm", "variacao_6h_cm", "variacao_24h_cm", "chuva_24h_mm", "vazao_m3s",
      "cota_estiagem_cm", "cota_atencao_cm", "cota_alerta_cm", "cota_emergencia_cm", "cota_menos_estiagem_cm", "operadora"]];
    v.forEach(function (e) { var r = REF[e.c] || {}; l.push([e.c, e.n, e.rio, e.mun, e.rpga, e.la, e.lo, SIT[e.sit].r, e.t ? e.t.replace("T", " ") : "", e.cota, e.d6, e.d24, e.chuva24, e.vazao, r.estiagem, r.atencao, r.alerta, r.emergencia, e.dest, e.op]); });
    baixa(csv(l), "rios_bahia_tabela_" + hojeArq() + ".csv");
  }
  function csvSeries() {
    var v = EST.filter(function (e) { return S.marc[e.c]; }); if (!v.length) return;
    var b = RAIZ.querySelector("#ir-csvs"); b.disabled = true; b.textContent = "Preparando…";
    Promise.all(v.map(function (e) { return serie(e.c).catch(function () { return null; }); })).then(function (ss) {
      var l = [["codigo", "estacao", "rio", "data_hora", "cota_cm", "vazao_m3s", "chuva_mm"]];
      ss.forEach(function (s, k) {
        if (!s) return; var e = v[k], t0 = ms(s.t0);
        s.cota.forEach(function (c, i) {
          if (c == null && s.chuva[i] == null) return;
          var d = new Date(t0 + i * 36e5 - 3 * 36e5).toISOString().slice(0, 16).replace("T", " ");
          l.push([e.c, e.n, e.rio, d, c, s.vazao[i], s.chuva[i]]);
        });
      });
      baixa(csv(l), "rios_bahia_series_horarias_" + hojeArq() + ".csv");
    }).then(function () { b.disabled = false; b.textContent = "CSV das séries"; });
  }

  // ------------------------------------------------------------------ boletim em Word
  function modal() {
    return "<div class='ir-modal' id='ir-modal' role='dialog' aria-modal='true' aria-labelledby='ir-mt' hidden><div class='ir-mbox'>" +
      "<h3 id='ir-mt'>Exportar boletim em Word</h3><p class='ir-nota' id='ir-mn'></p>" +
      "<label>Título<input id='ir-x-tit' value='Boletim de Monitoramento Hidrometeorológico do Estado da Bahia'></label>" +
      "<label>Responsável<input id='ir-x-resp' value='Sala de Situação / DIRAM / INEMA / ANA'></label>" +
      "<label>Previsão meteorológica ou observações (opcional)<textarea id='ir-x-obs' rows='3' placeholder='Texto que entra no início do boletim'></textarea></label>" +
      "<label>Período dos gráficos<select id='ir-x-dias'><option value='4'>últimas 96 horas</option><option value='7'>7 dias</option><option value='15'>15 dias</option><option value='30'>30 dias</option></select></label>" +
      "<label class='ck'><input type='checkbox' id='ir-x-chuva' checked>Chuva horária em barras nos gráficos</label>" +
      "<label class='ck'><input type='checkbox' id='ir-x-refs' checked>Cotas de referência nos gráficos</label>" +
      "<label class='ck'><input type='checkbox' id='ir-x-rpga' checked>Agrupar por RPGA (tabela e gráficos de cada região)</label>" +
      "<label class='ck'><input type='checkbox' id='ir-x-mapa' checked>Mapa de localização das estações</label>" +
      "<div class='ir-mbt'><button type='button' class='ir-btn' id='ir-x-can'>Cancelar</button><button type='button' class='ir-btn pri' id='ir-x-ok'>Gerar Word</button></div>" +
      "<p class='ir-nota' id='ir-x-st' aria-live='polite'></p></div></div>";
  }
  var focoAntes;
  function abreModal() {
    var n = Object.keys(S.marc).length;
    if (!n) { var cn = RAIZ.querySelector("#ir-cnt"); cn.textContent = "Marque ao menos uma estação na tabela para exportar o boletim"; cn.style.color = "#c0392b"; RAIZ.querySelector(".ir-tabw").scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    focoAntes = document.activeElement;
    RAIZ.querySelector("#ir-mn").textContent = n + (n > 1 ? " estações marcadas." : " estação marcada.") + " O arquivo é montado no seu navegador.";
    RAIZ.querySelector("#ir-x-st").textContent = "";
    var md = RAIZ.querySelector("#ir-modal"); md.hidden = false; RAIZ.querySelector("#ir-x-tit").focus();
  }
  function fechaModal() { RAIZ.querySelector("#ir-modal").hidden = true; if (focoAntes && focoAntes.focus) focoAntes.focus(); }
  function ligaModal() {
    var md = RAIZ.querySelector("#ir-modal");
    RAIZ.querySelector("#ir-x-can").onclick = fechaModal;
    md.addEventListener("click", function (ev) { if (ev.target === md) fechaModal(); });
    md.addEventListener("keydown", function (ev) { if (ev.key === "Escape") fechaModal(); });
    RAIZ.querySelector("#ir-x-ok").onclick = function () {
      var b = this, st = RAIZ.querySelector("#ir-x-st");
      var o = { tit: RAIZ.querySelector("#ir-x-tit").value.trim(), resp: RAIZ.querySelector("#ir-x-resp").value.trim(), obs: RAIZ.querySelector("#ir-x-obs").value.trim(),
        dias: +RAIZ.querySelector("#ir-x-dias").value, chuva: RAIZ.querySelector("#ir-x-chuva").checked, refs: RAIZ.querySelector("#ir-x-refs").checked,
        rpga: RAIZ.querySelector("#ir-x-rpga").checked, mapa: RAIZ.querySelector("#ir-x-mapa").checked };
      b.disabled = true; st.textContent = "Preparando o boletim…";
      geraWord(o, function (m) { st.textContent = m; }).then(function () { st.textContent = "Boletim baixado."; setTimeout(fechaModal, 900); })
        .catch(function (e) { st.textContent = "Não foi possível gerar o arquivo: " + e.message; })
        .then(function () { b.disabled = false; });
    };
  }
  function mapaCanvas(sel) {
    var W = 900, H = 840, k = 2, cv = document.createElement("canvas"); cv.width = W * k; cv.height = H * k;
    var ctx = cv.getContext("2d"); ctx.scale(k, k); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H);
    var x0 = -46.8, x1 = -37.2, y0 = -18.5, y1 = -8.4, cx = Math.cos(13.3 * Math.PI / 180);
    var sc = Math.min((W - 40) / ((x1 - x0) * cx), (H - 110) / (y1 - y0));
    var px = function (lo) { return 20 + (lo - x0) * cx * sc; }, py = function (la) { return 20 + (y1 - la) * sc; };
    var anel = function (a, fill, stroke, w) { ctx.beginPath(); a.forEach(function (q, i) { if (i) ctx.lineTo(px(q[0]), py(q[1])); else ctx.moveTo(px(q[0]), py(q[1])); }); ctx.closePath(); if (fill) { ctx.fillStyle = fill; ctx.fill(); } ctx.strokeStyle = stroke; ctx.lineWidth = w; ctx.stroke(); };
    if (CAMS.limite) CAMS.limite.f.forEach(function (f) { f.g.forEach(function (a) { anel(a, "#f4f7fa", "#17212b", 1.6); }); });
    if (CAMS.rpga) CAMS.rpga.f.forEach(function (f) { f.g.forEach(function (a) { anel(a, null, "#8fb3d9", .8); }); });
    if (CAMS.limite) CAMS.limite.f.forEach(function (f) { f.g.forEach(function (a) { anel(a, null, "#17212b", 1.6); }); });
    sel.forEach(function (e) {
      if (e.la == null) return;
      ctx.beginPath(); ctx.arc(px(e.lo), py(e.la), 6, 0, 2 * Math.PI); ctx.fillStyle = SIT[e.sit].c; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = "#17212b"; ctx.stroke();
    });
    if (sel.length <= 40) sel.forEach(function (e) {
      if (e.la == null) return;
      ctx.font = "12px Arial"; ctx.textAlign = "left"; ctx.lineWidth = 3; ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.strokeText(e.n, px(e.lo) + 8, py(e.la) + 4); ctx.fillStyle = "#17212b"; ctx.fillText(e.n, px(e.lo) + 8, py(e.la) + 4);
    });
    var usados = ORD.filter(function (k2) { return sel.some(function (e) { return e.sit === k2; }); }), lx = 20, ly = H - 60;
    usados.forEach(function (k2) {
      var t = SIT[k2].r; ctx.font = "14px Arial"; var w = ctx.measureText(t).width + 36;
      if (lx + w > W - 10) { lx = 20; ly += 24; }
      ctx.beginPath(); ctx.arc(lx + 7, ly - 5, 6, 0, 2 * Math.PI); ctx.fillStyle = SIT[k2].c; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = "#17212b"; ctx.stroke();
      ctx.fillStyle = "#17212b"; ctx.textAlign = "left"; ctx.fillText(t, lx + 18, ly); lx += w;
    });
    return cv;
  }
  function geraWord(o, aviso) {
    var sel = EST.filter(function (e) { return S.marc[e.c]; });
    sel.sort(function (a, b) { return (o.rpga ? (a.rpga || "~").localeCompare(b.rpga || "~", "pt-BR") : 0) || a.c.localeCompare(b.c); });
    aviso("Carregando a biblioteca do Word e as séries…");
    var logoP = fetch(LOGO).then(function (r) { return r.ok ? r.blob() : null; }).then(function (b) {
      if (!b) return null;
      return Promise.all([b.arrayBuffer(), window.createImageBitmap ? createImageBitmap(b) : null]).then(function (x) { return { d: new Uint8Array(x[0]), w: x[1] ? x[1].width : 300, h: x[1] ? x[1].height : 100 }; });
    }).catch(function () { return null; });
    return Promise.all([window.docx ? Promise.resolve() : carregaScript(DOCX), logoP, Promise.all(sel.map(function (e) { return serie(e.c).catch(function () { return null; }); }))])
      .then(function (r) {
        var D = window.docx; if (!D || !D.Document) throw new Error("biblioteca do Word indisponível");
        var logo = r[1], ss = r[2], imgs = [];
        aviso("Desenhando " + sel.length + (sel.length > 1 ? " gráficos…" : " gráfico…"));
        return Promise.all(sel.map(function (e, k) {
          if (!ss[k]) return null;
          return blobDe(canvasGrafico(ss[k], e, { W: 1000, H: 420, dias: o.dias, chuva: o.chuva, refs: o.refs, fs: 17 })).then(function (b) { return b.arrayBuffer(); }).then(function (a) { imgs[k] = new Uint8Array(a); });
        })).then(function () { return o.mapa ? blobDe(mapaCanvas(sel)).then(function (b) { return b.arrayBuffer(); }) : null; })
          .then(function (mp) { aviso("Montando o documento…"); return documento(D, logo, ss, imgs, mp ? new Uint8Array(mp) : null); });
      });

    function documento(D, logo, ss, imgs, mp) {
      var P = D.Paragraph, T = D.TextRun, AZ = "0B4F8A", agora = new Date();
      var dataTxt = agora.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
      var txt = function (s, op) { return new T(L.extend({ text: String(s), font: "Arial", size: 20 }, op || {})); };
      var par = function (s, op, pop) { return new P(L.extend({ children: [txt(s, op)], spacing: { after: 120 } }, pop || {})); };
      var hex = function (c) { return c.replace("#", "").toUpperCase(); };
      var claro = function (c) { var nn = parseInt(c.slice(1), 16), rr = nn >> 16, gg = nn >> 8 & 255, bb = nn & 255; var m = function (v) { return Math.round(v + (255 - v) * .7); }; return ((1 << 24) + (m(rr) << 16) + (m(gg) << 8) + m(bb)).toString(16).slice(1).toUpperCase(); };
      var borda = { style: D.BorderStyle.SINGLE, size: 4, color: "B7C3CF" };
      var bordas = { top: borda, bottom: borda, left: borda, right: borda };
      var cel = function (s, op) {
        op = op || {};
        var c = { borders: bordas, verticalAlign: D.VerticalAlign.CENTER, margins: { top: 40, bottom: 40, left: 60, right: 60 },
          children: [new P({ alignment: op.al || D.AlignmentType.CENTER, children: [txt(s == null ? "–" : s, { size: op.sz || 15, bold: !!op.b, color: op.cor })] })] };
        if (op.fundo) c.shading = { fill: op.fundo, type: D.ShadingType.CLEAR, color: "auto" };
        if (op.span) c.columnSpan = op.span;
        return new D.TableCell(c);
      };
      var tituloSec = function (s) { return par(s, { bold: true, color: AZ, size: 22 }, { spacing: { before: 200, after: 80 }, keepNext: true }); };
      var filhos = [];
      filhos.push(new P({ alignment: D.AlignmentType.CENTER, spacing: { after: 60 }, children: [txt(o.tit || "Boletim", { size: 32, bold: true, color: AZ })] }));
      filhos.push(new P({ alignment: D.AlignmentType.CENTER, spacing: { after: 60 }, children: [txt("Gerado em " + dataTxt + " às " + ("0" + agora.getHours()).slice(-2) + ":" + ("0" + agora.getMinutes()).slice(-2) + " · última medição " + quandoAno(INFO.ultima_medicao), { size: 21, bold: true })] }));
      if (o.resp) filhos.push(new P({ alignment: D.AlignmentType.CENTER, spacing: { after: 240 }, children: [txt(o.resp.toUpperCase(), { size: 18, color: "52606D" })] }));
      filhos.push(par("Neste boletim são exibidos os dados de monitoramento das precipitações acumuladas nas últimas 24 e 96 horas e dos níveis dos rios na última medição e 96 horas antes, obtidos das estações telemétricas da Agência Nacional de Águas e Saneamento Básico (ANA) localizadas no estado da Bahia. Os dados são brutos, sem consistência, e os horários são de Brasília.", {}, { alignment: D.AlignmentType.JUSTIFIED }));
      if (o.obs) {
        filhos.push(tituloSec("PREVISÃO METEOROLÓGICA E OBSERVAÇÕES"));
        o.obs.split(/\n+/).forEach(function (l) { filhos.push(par(l, {}, { alignment: D.AlignmentType.JUSTIFIED })); });
      }
      if (mp) {
        filhos.push(tituloSec("LOCALIZAÇÃO DAS ESTAÇÕES"));
        filhos.push(new P({ alignment: D.AlignmentType.CENTER, children: [new D.ImageRun({ type: "png", data: mp, transformation: { width: 500, height: 467 } })] }));
      }
      filhos.push(tituloSec("SITUAÇÃO DO NÍVEL DOS RIOS"));
      ORD.forEach(function (k) { filhos.push(new P({ spacing: { after: 20 }, children: [txt("■ ", { color: hex(SIT[k].c), size: 22 }), txt(SIT[k].r, { size: 17 })] })); });
      filhos.push(par("Cotas de referência: estiagem = permanência de 90%; atenção = 10%; alerta = 5% (ou SACE/SGB, quando indicado); emergência. As cotas não estão definidas para todas as estações.", { size: 16, color: "52606D", italics: true }, { spacing: { before: 60, after: 200 } }));

      var grupos = [], atual = null;
      sel.forEach(function (e, k) {
        var g = o.rpga ? (e.rpga || "Fora das RPGA mapeadas") : "Estações selecionadas";
        if (!atual || atual.n !== g) { atual = { n: g, it: [] }; grupos.push(atual); }
        atual.it.push(k);
      });
      grupos.forEach(function (g) {
        filhos.push(new P({ heading: D.HeadingLevel.HEADING_2, spacing: { before: 280, after: 120 }, keepNext: true, children: [txt(g.n, { size: 24, bold: true, color: AZ })] }));
        var cab1 = new D.TableRow({ tableHeader: true, children: [
          cel("INFORMAÇÕES GERAIS", { span: 5, b: true, fundo: "D9E6F2" }), cel("CHUVA (mm)", { span: 2, b: true, fundo: "D9E6F2" }), cel("NÍVEL DO RIO (cm)", { span: 5, b: true, fundo: "D9E6F2" })] });
        var cab2 = new D.TableRow({ tableHeader: true, children: ["Código", "Estação", "Município", "Rio", "Data/hora do último dado", "Últimas 24 h", "Últimas 96 h", "Última medição", "96 h antes", "Cota de estiagem",
          "Variação em relação à estiagem (cm)", "(%)"].map(function (h) { return cel(h, { b: true, fundo: "EEF3F8", sz: 14 }); }) });
        var linhas = [cab1, cab2];
        g.it.forEach(function (k) {
          var e = sel[k], s = ss[k], rs = s ? resumoSerie(s) : { cota: e.cota, t: e.t }, r = REF[e.c] || {};
          var cota = rs.cota != null ? rs.cota : e.cota, ve = r.estiagem != null && cota != null ? cota - r.estiagem : null;
          var neg = ve != null && ve < 0;
          linhas.push(new D.TableRow({ cantSplit: true, children: [
            cel(e.c), cel(e.n, { al: D.AlignmentType.LEFT }), cel(e.mun), cel(e.rio ? e.rio.replace(/^Rio /, "") : "–"), cel(quandoAno(rs.t || e.t)),
            cel(rs.ch24 == null ? "–" : nb(rs.ch24, 1)), cel(rs.ch96 == null ? "–" : nb(rs.ch96, 1)),
            cel(nb(cota, 0), { fundo: claro(SIT[e.sit].c), b: true }), cel(rs.c96 == null ? "–" : nb(rs.c96, 0)), cel(nb(r.estiagem, 0)),
            cel(ve == null ? "–" : sinal(ve), neg ? { cor: "A0522D", b: true } : {}),
            cel(ve == null || !r.estiagem ? "–" : nb(ve / r.estiagem * 100, 1) + "%", neg ? { cor: "A0522D" } : {})] }));
        });
        filhos.push(new D.Table({ rows: linhas, width: { size: 100, type: D.WidthType.PERCENTAGE },
          columnWidths: [900, 1500, 1100, 1000, 1050, 600, 600, 700, 650, 700, 800, 600] }));
        g.it.forEach(function (k) {
          var e = sel[k], r = REF[e.c] || {};
          filhos.push(new P({ keepNext: true, spacing: { before: 240, after: 40 }, children: [txt(e.c + " – " + e.n.toUpperCase(), { bold: true, size: 20 })] }));
          filhos.push(new P({ keepNext: true, spacing: { after: 60 }, children: [txt(((e.rio || "") + (e.mun ? " / " + e.mun : "")).toUpperCase(), { size: 17, color: "52606D" }),
            txt("   ·   " + SIT[e.sit].r, { size: 17, color: e.sit === "semdado" ? "52606D" : hex(SIT[e.sit].c), bold: true })] }));
          if (imgs[k]) filhos.push(new P({ alignment: D.AlignmentType.CENTER, keepNext: true, children: [new D.ImageRun({ type: "png", data: imgs[k], transformation: { width: 640, height: 269 } })] }));
          else filhos.push(par("Série indisponível no momento.", { italics: true, color: "52606D" }));
          var rf = REFC.filter(function (x) { return r[x[0]] != null; }).map(function (x) { return "cota de " + (x[0] === "estiagem" ? "referência para estiagem" : x[1].toLowerCase()) + ": " + nb(r[x[0]], 0) + " cm"; });
          filhos.push(par(rf.length ? rf.join(" · ") + (r.fonte_inundacao ? " (alerta/emergência: " + r.fonte_inundacao + ")" : "") : "Sem cotas de referência definidas.", { size: 15, color: "52606D" }));
        });
      });
      filhos.push(par("Fonte dos dados: ANA – Hidro Webservice (estações telemétricas; dados brutos, sem consistência). Cotas de referência: " + (REFINFO.fonte || "Sala de Situação/INEMA") + ". Painel: www.ba.gov.br/inema/meteorologia/rios", { size: 15, color: "52606D" }, { spacing: { before: 300 } }));

      var cab = [txt("  " + (o.tit || "Boletim"), { bold: true, color: AZ, size: 18 })];
      if (logo) cab.unshift(new D.ImageRun({ type: "png", data: logo.d, transformation: { width: Math.round(36 * logo.w / logo.h), height: 36 } }));
      var cinza = { size: 15, color: "52606D", font: "Arial" };
      var doc = new D.Document({
        creator: "INEMA", title: o.tit || "Boletim", description: "Boletim de níveis dos rios gerado no painel Rios da Bahia",
        styles: { default: { document: { run: { font: "Arial" } } } },
        sections: [{
          properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1100, bottom: 1000, left: 800, right: 800, header: 450, footer: 450 } } },
          headers: { default: new D.Header({ children: [new P({ border: { bottom: { style: D.BorderStyle.SINGLE, size: 6, color: AZ, space: 4 } }, children: cab })] }) },
          footers: { default: new D.Footer({ children: [new P({ alignment: D.AlignmentType.RIGHT, children: [new T(L.extend({ text: "INEMA · Rios da Bahia · página " }, cinza)), new T(L.extend({ children: [D.PageNumber.CURRENT] }, cinza)), new T(L.extend({ text: " de " }, cinza)), new T(L.extend({ children: [D.PageNumber.TOTAL_PAGES] }, cinza))] })] }) },
          children: filhos
        }]
      });
      return D.Packer.toBlob(doc).then(function (b) { baixa(b, "boletim_rios_bahia_" + hojeArq() + ".docx"); });
    }
  }
})();
