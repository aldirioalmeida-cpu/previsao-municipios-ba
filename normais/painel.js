/* INEMA · Tempo e Clima — Normais Climatológicas do INMET (normais/painel.js).
   Monta toda a página dentro de #inema-normais (o editor do site apaga elementos vazios).
   Dados fixos, convertidos das planilhas do INMET (portal.inmet.gov.br/normais) e da API dos Gráficos Climatológicos
   (1931-1960) por normais/converte.py; ficam ao lado deste arquivo (normais/indice.json, estacoes.json, uf.json, v/<variável>.json)
   e são lidos pelo mesmo commit do script (endereço imutável no jsDelivr).
   Mapa: pontos, valores ou superfície interpolada (krigagem ordinária com variograma linear — o mesmo padrão do Surfer usado
   no painel de chuva das estações — ou inverso do quadrado da distância), recortada no estado, no Nordeste ou no Brasil.
   Gráficos, tabela e planilhas só usam as estações que têm a normal calculada pelo INMET. */
(function () {
  "use strict";
  var R = document.getElementById("inema-normais");
  if (!R || R.getAttribute("data-ok")) return;
  R.setAttribute("data-ok", "1");
  var SRC = (document.currentScript && document.currentScript.src) || "";
  var BASE = window.INEMA_NORMAIS_BASE || (/normais\/painel\.js/.test(SRC) ? SRC.replace(/painel\.js.*$/, "")
    : "https://cdn.jsdelivr.net/gh/aldirioalmeida-cpu/previsao-municipios-ba@main/normais/");
  var I = function () { return window.INEMA || null; };
  var TD = "<" + "td", TH = "<" + "th", TB = "<" + "table";

  // ---------------- constantes ----------------
  var PERS = ["1931-1960", "1961-1990", "1981-2010", "1991-2020"];
  // cores dos períodos: ordem fixa da paleta categórica validada (a cor segue o período em todos os gráficos)
  var CORP = { "1991-2020": "#257de0", "1981-2010": "#f47230", "1961-1990": "#00a888", "1931-1960": "#b07c00" };
  var MES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez", "Ano"];
  var MESL = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro", "Anual"];
  var NE = ["MA", "PI", "CE", "RN", "PB", "PE", "AL", "SE", "BA"];
  var UFN = { AC: "Acre", AL: "Alagoas", AP: "Amapá", AM: "Amazonas", BA: "Bahia", CE: "Ceará", DF: "Distrito Federal", ES: "Espírito Santo", GO: "Goiás",
    MA: "Maranhão", MT: "Mato Grosso", MS: "Mato Grosso do Sul", MG: "Minas Gerais", PA: "Pará", PB: "Paraíba", PR: "Paraná", PE: "Pernambuco", PI: "Piauí",
    RJ: "Rio de Janeiro", RN: "Rio Grande do Norte", RS: "Rio Grande do Sul", RO: "Rondônia", RR: "Roraima", SC: "Santa Catarina", SP: "São Paulo", SE: "Sergipe", TO: "Tocantins" };
  function decRot(i) { return (i % 3 + 1) + "º dec. " + MES[Math.floor(i / 3)]; }
  // paletas dos mapas (sequenciais: claro → escuro; divergentes: dois polos e cinza no meio)
  var PAL = {
    azul: ["#f7fcf0", "#e0f3db", "#ccebc5", "#a8ddb5", "#7bccc4", "#4eb3d3", "#2b8cbe", "#0868ac", "#084081"],
    quente: ["#ffffcc", "#ffeda0", "#fed976", "#feb24c", "#fd8d3c", "#fc4e2a", "#e31a1c", "#bd0026", "#800026"],
    sol: ["#ffffe5", "#fff7bc", "#fee391", "#fec44f", "#fe9929", "#ec7014", "#cc4c02", "#993404", "#662506"],
    roxo: ["#fcfbfd", "#efedf5", "#dadaeb", "#bcbddc", "#9e9ac8", "#807dba", "#6a51a3", "#54278f", "#3f007d"],
    frio: ["#f7fbff", "#deebf7", "#c6dbef", "#9ecae1", "#6baed6", "#4292c6", "#2171b5", "#08519c", "#08306b"],
    divT: ["#2166ac", "#4393c3", "#92c5de", "#d1e5f0", "#efefef", "#fddbc7", "#f4a582", "#d6604d", "#b2182b"],
    divP: ["#8c510a", "#bf812d", "#dfc27d", "#f6e8c3", "#efefef", "#c7eae5", "#80cdc1", "#35978f", "#01665e"]
  };
  var PALV = { prec: "azul", pdec: "azul", pd1: "azul", pd5: "azul", pd10: "azul", pd15: "azul", pd35: "azul", pd50: "azul", pd100: "azul", pdecd: "azul",
    ur: "azul", ur12: "azul", ur18: "azul", ur24: "azul", pvap: "azul", pseco: "sol", ss3: "sol", ss5: "sol", ss10: "sol", evap: "sol", etp: "sol", inso: "sol",
    neb: "frio", neb12: "frio", neb18: "frio", neb24: "frio", tn10: "frio", pest: "roxo", pnmm: "roxo", vel: "roxo", vu: "roxo", vv: "roxo" };
  function palDe(id) { return PALV[id] || "quente"; }

  // ---------------- estilo ----------------
  var CSS = "" +
    "#inema-normais{--az:#0b4f8a;--az2:#e8f0f8;--tx:#1d2733;--tx2:#5b6773;--ln:#d7dee6;--bg:#fff;--bg2:#f4f7fa;" +
    "font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:var(--tx);font-size:15px;line-height:1.45;max-width:1400px;margin:0 auto}" +
    "#inema-normais *{box-sizing:border-box}#inema-normais [hidden]{display:none!important}" +
    "#inema-normais h2{font-size:1.45rem;margin:0 0 4px;color:var(--az);line-height:1.2}" +
    "#inema-normais h3{font-size:1.1rem;margin:0;color:var(--az)}#inema-normais h4{font-size:.98rem;margin:14px 0 4px;color:var(--tx)}" +
    "#inema-normais .nm-intro{color:var(--tx2);font-size:14px;margin:0 0 12px;max-width:980px}" +
    "#inema-normais .nm-ctl{position:sticky;top:var(--nm-topo,0px);z-index:500;background:#fff;border:1px solid var(--ln);border-radius:12px;padding:10px 12px;margin:0 0 12px;display:flex;flex-wrap:wrap;gap:8px 12px;align-items:flex-end}" +
    "#inema-normais .nm-ctl label{display:grid;gap:3px;font-size:12px;font-weight:600;color:var(--tx2);text-transform:uppercase;letter-spacing:.03em;margin:0;min-width:0}" +
    "#inema-normais select,#inema-normais input[type=search]{font:inherit;font-size:14px;text-transform:none;letter-spacing:0;font-weight:400;padding:6px 8px;border:1px solid var(--ln);border-radius:8px;background:#fff;color:var(--tx);min-height:34px;max-width:100%}" +
    "#inema-normais #nm-v{min-width:min(330px,80vw)}" +
    "#inema-normais .nm-seg{display:inline-flex;flex-wrap:wrap;border:1px solid var(--az);border-radius:999px;overflow:hidden}" +
    "#inema-normais .nm-seg button{font:inherit;font-size:14px;border:0;border-right:1px solid var(--az);background:#fff;color:var(--az);padding:6px 12px;cursor:pointer;min-height:34px}" +
    "#inema-normais .nm-seg button:last-child{border-right:0}#inema-normais .nm-seg button[aria-pressed=true]{background:var(--az);color:#fff}" +
    "#inema-normais .nm-seg button:disabled{opacity:.4;cursor:not-allowed}" +
    "#inema-normais .nm-sec{border:1px solid var(--ln);border-radius:12px;padding:12px;margin:0 0 14px;background:#fff;min-width:0}" +
    "#inema-normais .nm-sec-cab{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:6px 12px;margin:0 0 6px}" +
    "#inema-normais .nm-sub{color:var(--tx2);font-size:14px;margin:0 0 8px}" +
    "#inema-normais .nm-dl{display:flex;flex-wrap:wrap;gap:6px}" +
    "#inema-normais .nm-bt{display:inline-flex;align-items:center;gap:6px;min-height:34px;padding:5px 12px;border:1px solid var(--az);border-radius:999px;background:#fff;color:var(--az);font:inherit;font-size:14px;font-weight:600;cursor:pointer}" +
    "#inema-normais .nm-bt:hover{background:var(--az2)}#inema-normais .nm-bt:disabled{opacity:.5;cursor:wait}" +
    "#inema-normais .nm-mapwrap{position:relative}#inema-normais #nm-map{height:560px;border-radius:10px;border:1px solid var(--ln);background:#eef2f5}" +
    "@media (max-width:700px){#inema-normais #nm-map{height:420px}}" +
    "#inema-normais .nm-ler{position:absolute;left:10px;bottom:10px;z-index:800;background:rgba(255,255,255,.95);border:1px solid var(--ln);border-radius:8px;padding:4px 10px;font-size:13px;pointer-events:none}" +
    "#inema-normais .nm-leg{display:flex;flex-wrap:wrap;align-items:flex-end;gap:0;margin:10px 0 0;font-size:12px;color:var(--tx2)}" +
    "#inema-normais .nm-leg .t{width:100%;font-size:13px;color:var(--tx);margin:0 0 4px;font-weight:600}" +
    "#inema-normais .nm-leg .c{display:grid;justify-items:start;min-width:44px;flex:1 1 44px;max-width:90px}" +
    "#inema-normais .nm-leg .c i{display:block;width:100%;height:14px;border-right:2px solid #fff}" +
    "#inema-normais .nm-leg .c span{font-variant-numeric:tabular-nums;transform:translateX(-50%)}#inema-normais .nm-leg .c0 span{transform:none}" +
    "#inema-normais .nm-nota{color:var(--tx2);font-size:13px;margin:8px 0 0}" +
    "#inema-normais .nm-val{background:#fff;border:1px solid rgba(0,0,0,.35);border-radius:6px;padding:0 4px;font:600 12px/18px system-ui,Arial,sans-serif;white-space:nowrap;text-align:center;font-variant-numeric:tabular-nums;box-shadow:0 1px 2px rgba(0,0,0,.25)}" +
    "#inema-normais .nm-val.sel{outline:3px solid #1d2733}" +
    "#inema-normais .nm-seta{font-size:20px;line-height:22px;text-align:center;color:#1d2733;text-shadow:0 0 2px #fff,0 0 3px #fff}" +
    "#inema-normais .nm-dois{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px}@media (max-width:980px){#inema-normais .nm-dois{grid-template-columns:minmax(0,1fr)}}" +
    "#inema-normais .nm-est-ctl{display:flex;flex-wrap:wrap;gap:8px 12px;margin:0 0 8px}#inema-normais .nm-est-ctl select{min-width:0;max-width:100%;width:100%}#inema-normais .nm-est-ctl label{max-width:100%}" +
    "#inema-normais .nm-est-ctl label{display:grid;gap:3px;font-size:12px;font-weight:600;color:var(--tx2);text-transform:uppercase;letter-spacing:.03em;margin:0;min-width:0}" +
    "#inema-normais .nm-ficha{display:flex;flex-wrap:wrap;gap:6px 18px;font-size:14px;background:var(--bg2);border-radius:10px;padding:8px 12px;margin:0 0 8px}" +
    "#inema-normais .nm-ficha b{font-variant-numeric:tabular-nums}" +
    "#inema-normais .nm-chip{display:inline-flex;align-items:center;gap:5px;font-size:13px;margin-right:8px;white-space:nowrap}#inema-normais .nm-chip i{width:12px;height:12px;border-radius:3px;display:inline-block}" +
    "#inema-normais .nm-g{position:relative;min-width:0;overflow-x:auto}#inema-normais .nm-g svg{display:block;width:100%;height:auto}" +
    "#inema-normais .nm-tip{position:absolute;z-index:5;pointer-events:none;background:#fff;border:1px solid var(--ln);border-radius:8px;box-shadow:0 4px 12px rgba(0,0,0,.15);padding:6px 9px;font-size:13px;white-space:nowrap}" +
    "#inema-normais .nm-tip b{display:block;margin-bottom:2px}#inema-normais .nm-tip i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:5px}" +
    "#inema-normais .nm-vazio{color:var(--tx2);font-size:14px;padding:16px;background:var(--bg2);border-radius:10px}" +
    "#inema-normais .nm-tbar{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;margin:0 0 8px}#inema-normais .nm-tbar span{color:var(--tx2);font-size:13px}" +
    "#inema-normais .nm-tw{overflow:auto;max-height:70vh;border:1px solid var(--ln);border-radius:8px}" +
    "#inema-normais table{border-collapse:separate;border-spacing:0;width:100%;font-size:13px;font-variant-numeric:tabular-nums;margin:0}" +
    "#inema-normais th,#inema-normais td{padding:5px 7px;border:0;border-bottom:1px solid var(--ln);text-align:right;white-space:nowrap}" +
    "#inema-normais thead th{position:sticky;top:0;background:var(--az);color:#fff;font-weight:600;cursor:pointer;z-index:2}" +
    "#inema-normais thead th.ord::after{content:' ▾'}#inema-normais thead th.ord.asc::after{content:' ▴'}" +
    "#inema-normais th.l,#inema-normais td.l{text-align:left}#inema-normais td.n{position:sticky;left:0;background:#fff;z-index:1;text-align:left;border-right:1px solid var(--ln)}" +
    "#inema-normais thead th.n{left:0;z-index:3;text-align:left}" +
    "#inema-normais tbody tr:nth-child(even) td{background:#f6f8fa}#inema-normais tbody tr.sel td{background:#fff4c2}" +
    "#inema-normais td.n button{font:inherit;color:var(--az);background:none;border:0;padding:0;cursor:pointer;text-decoration:underline;min-height:0;text-align:left}" +
    "#inema-normais td.a{font-weight:700;border-left:1px solid var(--ln)}#inema-normais td.pos{color:#b2182b}#inema-normais td.neg{color:#2166ac}" +
    "#inema-normais details{font-size:14px;color:var(--tx)}#inema-normais details summary{cursor:pointer;font-weight:600;color:var(--az)}#inema-normais details li{margin:4px 0}" +
    "#inema-normais .nm-prog{height:4px;background:var(--az2);border-radius:2px;overflow:hidden;margin:6px 0 0}#inema-normais .nm-prog i{display:block;height:100%;background:var(--az);width:0}" +
    "@media (max-width:760px){#inema-normais .nm-ctl{position:static}}" +
    "@media (pointer:coarse){#inema-normais .leaflet-container.leaflet-touch-drag{touch-action:pan-y!important}}";

  // ---------------- utilitários ----------------
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function $(id) { return document.getElementById(id); }
  function json(u) {
    if (I()) return I().json(u);
    return fetch(u).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); });
  }
  function fmt(v, casas) {
    if (v == null || (typeof v === "number" && isNaN(v))) return "–";
    if (typeof v !== "number") return String(v);
    return v.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
  }
  function sa(s) { return String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }
  function carregaScript(src) { return new Promise(function (ok, erro) { var s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = function () { erro(new Error("não carregou " + src)); }; document.head.appendChild(s); }); }
  function carregaCss(href) { var l = document.createElement("link"); l.rel = "stylesheet"; l.href = href; document.head.appendChild(l); }
  function baixa(nome, conteudo, tipo) {
    if (I()) return I().baixa(nome, conteudo, tipo);
    var a = document.createElement("a"); a.href = /^data:/.test(conteudo) ? conteudo : URL.createObjectURL(new Blob([conteudo], { type: tipo }));
    a.download = nome; document.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); }, 1500);
  }
  function csv(nome, linhas) {
    if (I()) return I().csv(nome, linhas);
    baixa(nome, "﻿" + linhas.map(function (l) { return l.map(function (v) { return v == null ? "" : typeof v === "number" ? String(v).replace(".", ",") : /[;"\n]/.test(v) ? '"' + String(v).replace(/"/g, '""') + '"' : v; }).join(";"); }).join("\r\n"), "text/csv;charset=utf-8");
  }
  function arq(s) { return sa(s).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
  var libX = null;
  function xlsx() {
    if (window.XLSX) return Promise.resolve(window.XLSX);
    if (!libX) libX = carregaScript("https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js").then(function () { if (!window.XLSX) throw new Error("biblioteca de planilhas não carregou"); return window.XLSX; }, function (e) { libX = null; throw e; });
    return libX;
  }
  function ocupado(bt, p) {
    var t = bt.textContent; bt.disabled = true; bt.textContent = "Gerando…";
    return p.catch(function (e) { alert("Não foi possível gerar o arquivo (" + (e && e.message) + ")."); }).then(function () { bt.disabled = false; bt.textContent = t; });
  }
  function hex2rgb(h) { var n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }
  function rgb2hex(c) { return "#" + c.map(function (x) { return ("0" + Math.round(x).toString(16)).slice(-2); }).join(""); }
  function amostra(pal, t) {
    t = Math.max(0, Math.min(1, t)); var x = t * (pal.length - 1), i = Math.min(pal.length - 2, Math.floor(x)), f = x - i, a = hex2rgb(pal[i]), b = hex2rgb(pal[i + 1]);
    return rgb2hex([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]);
  }
  function claro(h) { var c = hex2rgb(h); return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) > 150; }
  function passo(x) { var e = Math.pow(10, Math.floor(Math.log10(x))), f = x / e; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * e; }
  function ticks(lo, hi, n) {
    if (lo === hi) { lo -= 1; hi += 1; }
    var st = passo((hi - lo) / (n || 5)), a = Math.floor(lo / st) * st, b = Math.ceil(hi / st) * st, t = [];
    for (var x = a; x <= b + st / 2; x += st) t.push(+x.toFixed(6));
    return { lo: a, hi: b, t: t, st: st };
  }

  // ---------------- estado (fica no endereço da página, para compartilhar a mesma vista) ----------------
  var S = { v: "prec", p: "1991-2020", c: "", m: 12, d: 36, r: "BA", vis: "krig", e: "83229", e2: "" };
  try {
    var q = new URLSearchParams(location.search);
    ["v", "p", "c", "r", "vis", "e", "e2"].forEach(function (k) { if (q.get("n" + k)) S[k] = q.get("n" + k); });
    if (/^\d+$/.test(q.get("nm") || "")) S.m = Math.min(12, +q.get("nm"));
    if (/^\d+$/.test(q.get("nd") || "")) S.d = Math.min(36, +q.get("nd"));
  } catch (e) { /* ignora */ }
  function gravaUrl() {
    try {
      var q = new URLSearchParams(location.search);
      ["v", "p", "c", "r", "vis", "e", "e2", "m", "d"].forEach(function (k) { var v = S[k]; if (v === "" || v == null) q.delete("n" + k); else q.set("n" + k, v); });
      history.replaceState(null, "", location.pathname + "?" + q.toString() + location.hash);
    } catch (e) { /* ignora */ }
  }

  // ---------------- dados ----------------
  var IDX, EST, POR = {}, UF, VAR = {}, CACHE = {}, L;
  function variavel(id) {
    if (!CACHE[id]) CACHE[id] = json(BASE + "v/" + id + ".json").catch(function (e) { CACHE[id] = null; throw e; });
    return CACHE[id];
  }
  var D = null;   // dados da variável atual
  function meta() { return VAR[S.v]; }
  function temNumero() { var t = meta().tipo; return t === "m" || t === "d"; }
  function serieDe(dv, per, c) { var p = dv && dv.p[per]; return p && p[c] || null; }
  // valor de uma estação no período (mês/decêndio escolhido; total anual dos decêndios só com os 36 presentes)
  function valorP(dv, per, c) {
    var s = serieDe(dv, per, c); if (!s) return null;
    if (dv.tipo === "d") {
      if (S.d < 36) return s[S.d];
      for (var i = 0, t = 0; i < 36; i++) { if (s[i] == null) return null; t += s[i]; }
      return Math.round(t * 10) / 10;
    }
    return s[S.m];
  }
  function difAng(a, b) { return ((b - a + 540) % 360) - 180; }
  // valor mostrado no mapa/tabela: o período, ou a diferença (comparado − escolhido) quando há comparação
  function valor(c) {
    var a = valorP(D, S.p, c);
    if (!S.c) return a;
    var b = valorP(D, S.c, c);
    if (a == null || b == null || typeof a !== "number") return null;
    return meta().tipo === "g" ? difAng(a, b) : Math.round((b - a) * 100) / 100;
  }
  function periodosDe(id) { var n = VAR[id].n || {}; return PERS.filter(function (p) { return n[p]; }); }

  // ---------------- recortes ----------------
  function ufsDe(r) { return r === "BR" ? Object.keys(UFN) : r === "NE" ? NE : [r]; }
  function nomeRec(r) { return r === "BR" ? "Brasil" : r === "NE" ? "Nordeste" : UFN[r] || r; }
  function aneisDe(r) {
    var ufs = ufsDe(r), out = [];
    UF.f.forEach(function (f) { if (ufs.indexOf(f.uf) >= 0) f.g.forEach(function (a) { out.push(a); }); });
    return out;
  }
  function caixa(r) {
    var b = [999, 999, -999, -999];
    aneisDe(r).forEach(function (a) { a.forEach(function (p) { if (p[0] < b[0]) b[0] = p[0]; if (p[1] < b[1]) b[1] = p[1]; if (p[0] > b[2]) b[2] = p[0]; if (p[1] > b[3]) b[3] = p[1]; }); });
    return b;
  }
  function noRecorte(e) { return ufsDe(S.r).indexOf(e.uf) >= 0; }
  function perto(e, b, folga) { return e.lo >= b[0] - folga && e.lo <= b[2] + folga && e.la >= b[1] - folga && e.la <= b[3] + folga; }

  // ---------------- escala de cores ----------------
  var ESC = null;
  function montaEscala(vals) {
    var t = meta().tipo, nums = vals.filter(function (v) { return typeof v === "number"; });
    if (!nums.length || t === "c") { ESC = null; return; }
    var mn = Math.min.apply(null, nums), mx = Math.max.apply(null, nums), b = [], cores = [], pal;
    if (S.c) {
      pal = PAL[palDe(S.v) === "azul" ? "divP" : "divT"];
      var m = Math.max(Math.abs(mn), Math.abs(mx)) || 1, st = passo(m / 4.5), K = Math.max(1, Math.ceil(m / st - .5));
      for (var i = -K; i <= K + 1; i++) b.push(+((i - .5) * st).toFixed(6));
      for (var k = 0; k < b.length - 1; k++) cores.push(amostra(pal, k / (b.length - 2)));
    } else {
      pal = PAL[palDe(S.v)];
      var tk = ticks(mn, mx, 9); b = tk.t; if (b.length < 3) b = [tk.lo, (tk.lo + tk.hi) / 2, tk.hi];
      for (var j = 0; j < b.length - 1; j++) cores.push(amostra(pal, b.length > 2 ? j / (b.length - 2) : 0));
    }
    ESC = { b: b, cores: cores };
  }
  function corDe(v) {
    if (!ESC || typeof v !== "number") return "#9aa5b1";
    var b = ESC.b; for (var i = 1; i < b.length - 1; i++) if (v < b[i]) return ESC.cores[i - 1];
    return ESC.cores[ESC.cores.length - 1];
  }
  function casasEsc() { if (!ESC || ESC.b.length < 3) return casas(); var st = Math.abs(ESC.b[2] - ESC.b[1]); return st >= 1 ? 0 : st >= .1 ? 1 : 2; }
  function casas() { var m = meta(); return S.c ? Math.max(1, m.casas) : (m.tipo === "d" && S.d === 36 ? 0 : m.casas); }
  function unidade() { return meta().un ? " " + meta().un : ""; }
  function rotMes() { return meta().tipo === "d" ? (S.d === 36 ? "total anual" : decRot(S.d)) : MESL[S.m].toLowerCase(); }
  function rotPer() { return S.c ? S.c + " − " + S.p : S.p; }

  // ---------------- estrutura ----------------
  R.innerHTML = "<style>" + CSS + "</style><div class='nm-vazio' role='status'>Carregando as normais climatológicas…</div>";
  carregaCss("https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css");
  Promise.all([carregaScript("https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js"), json(BASE + "indice.json"), json(BASE + "estacoes.json"), json(BASE + "uf.json")])
    .then(function (r) {
      L = window.L; IDX = r[1]; EST = r[2]; UF = r[3];
      EST.forEach(function (e) { POR[e.c] = e; });
      IDX.variaveis.forEach(function (v) { VAR[v.id] = v; });
      if (!VAR[S.v]) S.v = "prec";
      monta();
    })
    .catch(function (e) { R.innerHTML = "<style>" + CSS + "</style><div class='inema-erro' role='alert'>Não foi possível carregar o painel (" + esc(e.message) + "). Tente recarregar a página.</div>"; });

  function opcRecortes() {
    return "<option value='BA'>Bahia</option><option value='NE'>Nordeste</option><option value='BR'>Brasil</option><optgroup label='Outro estado'>" +
      Object.keys(UFN).filter(function (u) { return u !== "BA"; }).sort(function (a, b) { return UFN[a].localeCompare(UFN[b], "pt"); })
        .map(function (u) { return "<option value='" + u + "'>" + UFN[u] + "</option>"; }).join("") + "</optgroup>";
  }
  function opcVariaveis() {
    var g = {}, ordem = [];
    IDX.variaveis.forEach(function (v) { if (!g[v.g]) { g[v.g] = []; ordem.push(v.g); } g[v.g].push(v); });
    return ordem.map(function (k) {
      return "<optgroup label='" + esc(k) + "'>" + g[k].map(function (v) {
        return "<option value='" + v.id + "'>" + esc(v.nome) + (v.un && v.tipo !== "c" ? " (" + esc(v.un) + ")" : "") + "</option>";
      }).join("") + "</optgroup>";
    }).join("");
  }

  function monta() {
    var cab = I() && I().cabecalho ? I().cabecalho({ titulo: "Normais climatológicas — INMET", atualizado: "Normais oficiais do INMET: " + IDX.periodos.join(", ") + " · " + EST.length + " estações com normal" })
      : "<h2>Normais climatológicas — INMET</h2>";
    R.innerHTML = "<style>" + CSS + "</style>" + cab +
      "<p class='nm-intro'>Médias de 30 anos calculadas pelo INMET nas estações meteorológicas convencionais. Escolha a variável, o período e o mês; " +
      "compare dois períodos (o mapa e a tabela mostram a diferença) e veja os pontos ou a superfície interpolada. Gráficos, tabela e planilhas trazem só as estações que têm a normal.</p>" +
      "<div class='nm-ctl' id='nm-ctl' role='group' aria-label='Escolha dos dados'>" +
        "<label>Variável<select id='nm-v'>" + opcVariaveis() + "</select></label>" +
        "<label>Período<select id='nm-p'></select></label>" +
        "<label>Comparar com<select id='nm-c'></select></label>" +
        "<label id='nm-m-rot'>Mês<select id='nm-m'></select></label>" +
        "<label>Recorte<select id='nm-r'>" + opcRecortes() + "</select></label>" +
        "<label>Mapa<span class='nm-seg' id='nm-vis' role='group' aria-label='Forma de mostrar o mapa'>" +
          "<button type='button' data-vis='pontos'>Pontos</button><button type='button' data-vis='valores'>Valores</button>" +
          "<button type='button' data-vis='krig' title='Krigagem ordinária, variograma linear (padrão do Surfer)'>Krigagem</button>" +
          "<button type='button' data-vis='idw' title='Inverso do quadrado da distância'>IDW</button></span></label>" +
      "</div>" +
      "<section class='nm-sec' aria-labelledby='nm-tit-mapa'><div class='nm-sec-cab'><h3 id='nm-tit-mapa'></h3><div class='nm-dl'>" +
        "<button type='button' class='nm-bt' id='nm-dl-png'>⤓ Mapa (PNG)</button>" +
        "<button type='button' class='nm-bt' id='nm-dl-grade'>⤓ Grade interpolada (CSV)</button>" +
        "<button type='button' class='nm-bt' id='nm-dl-geo'>⤓ Pontos (GeoJSON)</button></div></div>" +
        "<p class='nm-sub' id='nm-sub-mapa'></p>" +
        "<div class='nm-mapwrap'><div id='nm-map'></div><div id='nm-ler' class='nm-ler' hidden></div></div>" +
        "<div class='nm-leg' id='nm-leg'></div><p class='nm-nota' id='nm-nota-mapa'></p></section>" +
      "<section class='nm-sec' aria-labelledby='nm-tit-g'><div class='nm-sec-cab'><h3 id='nm-tit-g'>Estação</h3><div class='nm-dl'>" +
        "<button type='button' class='nm-bt' id='nm-dl-g1'>⤓ Gráfico (PNG)</button>" +
        "<button type='button' class='nm-bt' id='nm-dl-g2'>⤓ Climograma (PNG)</button>" +
        "<button type='button' class='nm-bt' id='nm-dl-gcsv'>⤓ Dados do gráfico (CSV)</button>" +
        "<button type='button' class='nm-bt' id='nm-dl-est'>⤓ Todas as variáveis da estação (XLSX)</button></div></div>" +
        "<div class='nm-est-ctl'><label>Estação<select id='nm-e'></select></label><label>Comparar com a estação<select id='nm-e2'></select></label></div>" +
        "<div class='nm-ficha' id='nm-ficha'></div><div class='nm-prog' id='nm-prog' hidden><i></i></div>" +
        "<div class='nm-dois'><div><h4 id='nm-tit-g1'></h4><div class='nm-g' id='nm-g1'></div></div>" +
        "<div><h4 id='nm-tit-g2'></h4><div class='nm-g' id='nm-g2'></div><div class='nm-g' id='nm-g3'></div></div></div></section>" +
      "<section class='nm-sec' aria-labelledby='nm-tit-t'><div class='nm-sec-cab'><h3 id='nm-tit-t'></h3><div class='nm-dl'>" +
        "<button type='button' class='nm-bt' id='nm-dl-csv'>⤓ Tabela (CSV)</button>" +
        "<button type='button' class='nm-bt' id='nm-dl-xlsx'>⤓ Planilha com todos os períodos (XLSX)</button></div></div>" +
        "<div class='nm-tbar'><input type='search' id='nm-busca' placeholder='Buscar estação…' aria-label='Buscar estação na tabela'><span id='nm-cont'></span></div>" +
        "<div class='nm-tw'>" + TB + " id='nm-tab'><thead></thead><tbody></tbody></table></div></section>" +
      "<section class='nm-sec'><details><summary>Sobre os dados</summary><ul>" +
        "<li><b>Fonte:</b> INMET — Normais Climatológicas do Brasil (planilhas de 1961-1990, 1981-2010 e 1991-2020 em portal.inmet.gov.br/normais) e, para 1931-1960, os valores dos Gráficos Climatológicos do INMET (clima.inmet.gov.br), disponíveis para precipitação, temperaturas, umidade, pressão, evaporação e insolação.</li>" +
        "<li><b>Períodos:</b> o INMET publica as normais de 1931-1960, 1961-1990, 1981-2010 e 1991-2020. Não existe normal oficial de 1971-2000. A de 1981-2010 é uma normal provisória do INMET; as de referência da OMM são 1961-1990 e 1991-2020.</li>" +
        "<li><b>Estações:</b> cada período tem a sua lista de estações (a quantidade muda: estações foram abertas e fechadas). Ao comparar períodos, só entram as estações com normal nos dois.</li>" +
        "<li><b>Valor anual:</b> o do INMET; quando a planilha não traz o anual e os 12 meses existem, o painel calcula (soma para totais e contagens, média para as demais).</li>" +
        "<li><b>Interpolação:</b> krigagem ordinária pontual com variograma linear isotrópico, sem efeito pepita (o padrão do Surfer usado nos mapas do INEMA), ou inverso do quadrado da distância (IDW). Usa as estações do recorte e as vizinhas até 2° de distância. É uma estimativa entre as estações; em áreas com poucas estações (e no relevo) o erro pode ser grande. Direção do vento não é interpolada.</li>" +
        "<li><b>Nebulosidade:</b> em décimos do céu coberto, escritos de 0 a 1 como nas planilhas do INMET. <b>Horários:</b> 12, 18 e 00 UTC = 9, 15 e 21 h de Brasília.</li>" +
      "</ul></details></section>";

    $("nm-v").value = S.v; $("nm-r").value = S.r; if ($("nm-r").value !== S.r) { S.r = "BA"; $("nm-r").value = "BA"; }
    $("nm-v").onchange = function () { S.v = this.value; trocaVariavel(); };
    $("nm-p").onchange = function () { S.p = this.value; if (S.c === S.p) S.c = ""; opcPeriodos(); tudo(); };
    $("nm-c").onchange = function () { S.c = this.value; tudo(); };
    $("nm-m").onchange = function () { if (meta().tipo === "d") S.d = +this.value; else S.m = +this.value; tudo(); };
    $("nm-r").onchange = function () { S.r = this.value; enquadra(); tudo(); };
    $("nm-vis").onclick = function (ev) { var b = ev.target.closest("button"); if (!b || b.disabled) return; S.vis = b.getAttribute("data-vis"); desenhaMapa(); gravaUrl(); };
    $("nm-e").onchange = function () { S.e = this.value; estacao(); desenhaMapa(); marcaLinha(); gravaUrl(); };
    $("nm-e2").onchange = function () { S.e2 = this.value; estacao(); gravaUrl(); };
    $("nm-busca").oninput = tabela;
    $("nm-tab").tHead.onclick = function (ev) { var th = ev.target.closest("[data-k]"); if (!th) return; var k = th.getAttribute("data-k"); ORD = ORD.k === k ? { k: k, asc: !ORD.asc } : { k: k, asc: k === "n" || k === "uf" }; tabela(); };
    $("nm-tab").tBodies[0].onclick = function (ev) { var b = ev.target.closest("button[data-c]"); if (!b) return; S.e = b.getAttribute("data-c"); $("nm-e").value = S.e; estacao(); desenhaMapa(); marcaLinha(); gravaUrl(); $("nm-tit-g").scrollIntoView({ behavior: "smooth", block: "start" }); };
    $("nm-dl-png").onclick = function () { ocupado(this, mapaPng()); };
    $("nm-dl-grade").onclick = function () { gradeCsv(); };
    $("nm-dl-geo").onclick = function () { pontosGeo(); };
    $("nm-dl-g1").onclick = function () { ocupado(this, exportaGraf("g1")); };
    $("nm-dl-g2").onclick = function () { ocupado(this, exportaGraf("g2")); };
    $("nm-dl-gcsv").onclick = function () { graficoCsv(); };
    $("nm-dl-est").onclick = function () { ocupado(this, estacaoXlsx()); };
    $("nm-dl-csv").onclick = function () { tabelaCsv(); };
    $("nm-dl-xlsx").onclick = function () { ocupado(this, variavelXlsx()); };
    montaMapa(); topo(); setTimeout(topo, 1500); window.addEventListener("resize", topo);
    trocaVariavel();
  }
  // barra de filtros fixa abaixo do cabeçalho fixo do portal
  function topo() {
    var h = 0;
    Array.prototype.forEach.call(document.querySelectorAll("body *"), function (e) {
      if (e.offsetHeight < 20 || e.offsetHeight > 200) return;
      if (getComputedStyle(e).position !== "fixed") return;
      var r = e.getBoundingClientRect(); if (r.top <= 1 && r.bottom > h && r.width > window.innerWidth / 2) h = r.bottom;
    });
    R.style.setProperty("--nm-topo", Math.round(h) + "px");
  }

  function opcPeriodos() {
    var ps = periodosDe(S.v);
    if (ps.indexOf(S.p) < 0) S.p = ps[ps.length - 1];
    if (S.c && (ps.indexOf(S.c) < 0 || S.c === S.p || meta().tipo === "c")) S.c = "";
    $("nm-p").innerHTML = ps.map(function (p) { return "<option" + (p === S.p ? " selected" : "") + ">" + p + "</option>"; }).join("");
    $("nm-c").innerHTML = "<option value=''>Não comparar</option>" + (meta().tipo === "c" ? "" : ps.filter(function (p) { return p !== S.p; })
      .map(function (p) { return "<option value='" + p + "'" + (p === S.c ? " selected" : "") + ">" + p + " (diferença " + p + " − " + S.p + ")</option>"; }).join(""));
    $("nm-c").disabled = meta().tipo === "c";
  }
  function opcMes() {
    var d = meta().tipo === "d";
    $("nm-m-rot").firstChild.nodeValue = d ? "Decêndio" : "Mês";
    $("nm-m").innerHTML = d ? Array.apply(null, Array(36)).map(function (x, i) { return "<option value='" + i + "'>" + decRot(i) + "</option>"; }).join("") + "<option value='36'>Total anual</option>"
      : MESL.map(function (m, i) { return "<option value='" + i + "'>" + m + "</option>"; }).join("");
    $("nm-m").value = d ? S.d : S.m;
  }
  function trocaVariavel() {
    $("nm-v").value = S.v; opcPeriodos(); opcMes();
    var t = meta().tipo, num = t === "m" || t === "d";
    Array.prototype.forEach.call($("nm-vis").children, function (b) { var v = b.getAttribute("data-vis"); b.disabled = !num && (v === "krig" || v === "idw"); });
    R.style.cursor = "progress";
    var pedida = S.v; variavel(S.v).then(function (dv) { if (S.v !== pedida) return; D = dv; R.style.cursor = ""; tudo(); }, function (e) { R.style.cursor = ""; alert("Não foi possível carregar a variável (" + e.message + ")."); });
  }
  function tudo() {
    if (!D || D.id !== S.v) return;
    gravaUrl(); listaEstacoes(); desenhaMapa(); estacao(); tabela();
  }

  // ---------------- mapa ----------------
  var mapa, camPts, camRec, img = null, GRADE = null;
  function ll(a) { return a.map(function (p) { return [p[1], p[0]]; }); }
  function montaMapa() {
    mapa = L.map("nm-map", { preferCanvas: true, zoomSnap: .25, zoomDelta: .5, wheelPxPerZoomLevel: 160, minZoom: 3, maxZoom: 12 });
    L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}", { maxZoom: 16, attribution: "Mapa base © Esri · Dados: INMET" }).addTo(mapa);
    mapa.createPane("nmImg"); mapa.getPane("nmImg").style.zIndex = 402; mapa.getPane("nmImg").style.pointerEvents = "none";
    mapa.createPane("nmUf"); mapa.getPane("nmUf").style.zIndex = 410; mapa.getPane("nmUf").style.pointerEvents = "none";
    UF.f.forEach(function (f) { f.g.forEach(function (a) { L.polygon(ll(a), { pane: "nmUf", fill: false, color: "#7b8794", weight: .8, interactive: false }).addTo(mapa); }); });
    camRec = L.layerGroup().addTo(mapa); camPts = L.layerGroup().addTo(mapa);
    var Rec = L.Control.extend({ options: { position: "topleft" }, onAdd: function () {
      var d = L.DomUtil.create("div", "leaflet-bar"); d.innerHTML = "<a href='#' role='button' title='Recentralizar o mapa' aria-label='Recentralizar o mapa'>⌖</a>";
      L.DomEvent.disableClickPropagation(d); d.firstChild.onclick = function (ev) { ev.preventDefault(); enquadra(); }; return d; } });
    mapa.addControl(new Rec());
    mapa.on("mousemove", function (ev) {
      var el = $("nm-ler");
      if (!GRADE) { el.hidden = true; return; }
      var v = GRADE.em(ev.latlng.lng, ev.latlng.lat);
      if (v == null) { el.hidden = true; return; }
      el.hidden = false; el.textContent = "Interpolado neste ponto: " + fmt(v, casas()) + unidade();
    });
    mapa.on("mouseout", function () { $("nm-ler").hidden = true; });
    enquadra();
  }
  function enquadra() { var b = caixa(S.r); mapa.fitBounds([[b[1], b[0]], [b[3], b[2]]], { padding: [10, 10] }); }

  function pontos() {
    // estações do recorte e vizinhas (até 2°) com valor
    var b = caixa(S.r), folga = S.r === "BR" ? 0 : 2;
    return EST.filter(function (e) { return perto(e, b, folga); }).map(function (e) { return { e: e, v: valor(e.c), dentro: noRecorte(e) }; })
      .filter(function (p) { return p.v != null; });
  }
  var ANG = { N: 0, NNE: 22.5, NE: 45, ENE: 67.5, E: 90, ESE: 112.5, SE: 135, SSE: 157.5, S: 180, SSW: 202.5, SW: 225, WSW: 247.5, W: 270, WNW: 292.5, NW: 315, NNW: 337.5 };
  function angulo(v) { if (typeof v === "number") return v; var k = String(v).replace(/O/g, "W"); return ANG[k] == null ? null : ANG[k]; }
  function rotuloMapa(v) { return (S.c && typeof v === "number" && v > 0 ? "+" : "") + rotuloVal(v); }
  function rotuloVal(v) { return v == null ? "–" : typeof v === "number" ? fmt(v, casas()) : v === "C" ? "Calmo" : String(v).replace(/W/g, "O"); }

  function desenhaMapa() {
    if (!D || !mapa) return;
    Array.prototype.forEach.call($("nm-vis").children, function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-vis") === S.vis); });
    var t = meta().tipo, num = t === "m" || t === "d", vento = t === "c" || (t === "g" && !S.c);
    var vis = (!num && (S.vis === "krig" || S.vis === "idw")) ? "pontos" : S.vis;
    var P = pontos();
    montaEscala(P.filter(function (p) { return p.dentro; }).map(function (p) { return p.v; }));
    // contorno do recorte
    camRec.clearLayers();
    aneisDe(S.r).forEach(function (a) { L.polygon(ll(a), { pane: "nmUf", fill: false, color: "#1d2733", weight: 2, interactive: false }).addTo(camRec); });
    // superfície interpolada
    if (img) { mapa.removeLayer(img); img = null; } GRADE = null;
    if (num && (vis === "krig" || vis === "idw")) {
      GRADE = superficie(P, vis);
      if (GRADE) img = L.imageOverlay(GRADE.canvas.toDataURL(), [[GRADE.bb[1], GRADE.bb[0]], [GRADE.bb[3], GRADE.bb[2]]], { pane: "nmImg", opacity: .85, interactive: false }).addTo(mapa);
    }
    camPts.clearLayers();
    P.forEach(function (p) {
      var e = p.e, sel = e.c === S.e, op = p.dentro ? 1 : .55, mk;
      var dica = "<b>" + esc(e.n) + " (" + e.uf + ")</b><br>" + (S.c ? "Diferença " + rotPer() : S.p) + ": <b>" + esc(rotuloMapa(p.v)) + (typeof p.v === "number" ? esc(unidade()) : "") + "</b>" +
        (S.c ? "<br>" + S.p + ": " + esc(rotuloVal(valorP(D, S.p, e.c))) + " · " + S.c + ": " + esc(rotuloVal(valorP(D, S.c, e.c))) : "") + "<br><small>Clique para ver os gráficos</small>";
      if (vento) {
        var a = angulo(p.v), txt = a == null ? "○" : "<span style='display:inline-block;transform:rotate(" + ((a + 180) % 360) + "deg)'>↑</span>";
        mk = L.marker([e.la, e.lo], { opacity: op, icon: L.divIcon({ className: "nm-seta", html: txt + (vis === "valores" ? "<div class='nm-val" + (sel ? " sel" : "") + "'>" + esc(rotuloVal(p.v)) + "</div>" : ""), iconSize: vis === "valores" ? [52, 44] : [22, 22], iconAnchor: [vis === "valores" ? 26 : 11, 11] }) });
      } else if (vis === "valores") {
        var cor = corDe(p.v);
        mk = L.marker([e.la, e.lo], { opacity: op, icon: L.divIcon({ className: "", html: "<div class='nm-val" + (sel ? " sel" : "") + "' style='background:" + cor + ";color:" + (claro(cor) ? "#1d2733" : "#fff") + "'>" + esc(rotuloMapa(p.v)) + "</div>", iconSize: [48, 20], iconAnchor: [24, 10] }) });
      } else if (vis === "pontos") {
        mk = L.circleMarker([e.la, e.lo], { radius: sel ? 9 : 7, color: sel ? "#1d2733" : "#fff", weight: sel ? 3 : 2, fillColor: corDe(p.v), fillOpacity: op, opacity: op });
      } else {
        mk = L.circleMarker([e.la, e.lo], { radius: sel ? 6 : 3.5, color: sel ? "#1d2733" : "#fff", weight: sel ? 3 : 1, fillColor: "#1d2733", fillOpacity: op * .9, opacity: op });
      }
      mk.bindTooltip(dica, { direction: "top", offset: [0, -6] });
      mk.on("click", function () { S.e = e.c; if ($("nm-e").querySelector("option[value='" + e.c + "']")) $("nm-e").value = e.c; estacao(); desenhaMapa(); marcaLinha(); gravaUrl(); });
      mk.addTo(camPts);
    });
    // títulos, legenda e notas
    var nDentro = P.filter(function (p) { return p.dentro; }).length;
    $("nm-tit-mapa").textContent = meta().nome + " — " + rotMes() + " · " + (S.c ? "diferença " + rotPer() : "normal " + S.p);
    $("nm-sub-mapa").textContent = nomeRec(S.r) + " · " + nDentro + " estaç" + (nDentro === 1 ? "ão" : "ões") + " com " + (S.c ? "normal nos dois períodos" : "normal") +
      (P.length > nDentro ? " (mais " + (P.length - nDentro) + " vizinhas, mais claras, usadas na interpolação)" : "") +
      (GRADE ? " · superfície por " + (vis === "krig" ? "krigagem" : "IDW") : "");
    legenda(vento);
    var nota = [];
    if (!num && (S.vis === "krig" || S.vis === "idw")) nota.push("Direção do vento não é interpolada; o mapa mostra as setas nas estações.");
    if (vento) nota.push("Setas no sentido para onde o vento sopra (a direção do INMET é de onde ele vem). ○ = calmaria.");
    if (num && (vis === "krig" || vis === "idw") && !GRADE) nota.push("Poucas estações (menos de 4) para interpolar neste recorte.");
    if (S.c && nDentro === 0) nota.push("Nenhuma estação do recorte tem a normal nos dois períodos.");
    $("nm-nota-mapa").textContent = nota.join(" ");
    $("nm-dl-grade").disabled = !GRADE;
  }
  function legenda(vento) {
    var el = $("nm-leg");
    if (vento) { el.innerHTML = ""; return; }
    if (!ESC) { el.innerHTML = "<div class='t'>Sem dados para este recorte.</div>"; return; }
    var c = casasEsc(), b = ESC.b, h = "<div class='t'>" + esc(meta().nome) + (S.c ? " — diferença " + rotPer() : "") + (meta().un ? " (" + esc(meta().un) + ")" : "") + "</div>";
    ESC.cores.forEach(function (cor, i) {
      var r = i === 0 ? "< " + fmt(b[1], c) : i === ESC.cores.length - 1 ? "≥ " + fmt(b[i], c) : fmt(b[i], c);
      h += "<div class='c" + (i ? "" : " c0") + "'><i style='background:" + cor + "'></i><span>" + r + "</span></div>";
    });
    el.innerHTML = h;
  }

  // ---------------- interpolação ----------------
  function my(la) { return Math.log(Math.tan(Math.PI / 4 + la * Math.PI / 360)); }
  function resolve(K, y) {   // eliminação de Gauss com pivoteamento parcial
    var n = y.length, i, j, k;
    for (k = 0; k < n; k++) {
      var p = k, m = Math.abs(K[k][k]);
      for (i = k + 1; i < n; i++) if (Math.abs(K[i][k]) > m) { m = Math.abs(K[i][k]); p = i; }
      if (m < 1e-12) return null;
      if (p !== k) { var t = K[k]; K[k] = K[p]; K[p] = t; var ty = y[k]; y[k] = y[p]; y[p] = ty; }
      for (i = k + 1; i < n; i++) { var fa = K[i][k] / K[k][k]; if (!fa) continue; for (j = k; j < n; j++) K[i][j] -= fa * K[k][j]; y[i] -= fa * y[k]; }
    }
    var x = new Float64Array(n);
    for (i = n - 1; i >= 0; i--) { var s = y[i]; for (j = i + 1; j < n; j++) s -= K[i][j] * x[j]; x[i] = s / K[i][i]; }
    return x;
  }
  // krigagem ordinária, variograma linear sem pepita (interpolador exato) — ou IDW (potência 2)
  function interpolador(P, modo, latc) {
    var KX = 111.32 * Math.cos(latc * Math.PI / 180), KY = 110.57, Q = [];
    P.forEach(function (p) {
      var x = p.e.lo * KX, y = p.e.la * KY;
      for (var j = 0; j < Q.length; j++) if (Math.abs(Q[j][0] - x) < 1 && Math.abs(Q[j][1] - y) < 1) { Q[j][3].push(p.v); Q[j][2] = Q[j][3].reduce(function (s, v) { return s + v; }, 0) / Q[j][3].length; return; }
      Q.push([x, y, p.v, [p.v]]);
    });
    var n = Q.length; if (n < 4) return null;
    if (modo === "idw") return function (lo, la) {
      var x = lo * KX, y = la * KY, sw = 0, s = 0;
      for (var t = 0; t < n; t++) { var d2 = (Q[t][0] - x) * (Q[t][0] - x) + (Q[t][1] - y) * (Q[t][1] - y); if (d2 < 1e-6) return Q[t][2]; var w = 1 / d2; sw += w; s += w * Q[t][2]; }
      return s / sw;
    };
    var K = [], yv = new Float64Array(n + 1);
    for (var i = 0; i <= n; i++) {
      var lin = new Float64Array(n + 1);
      for (var j = 0; j <= n; j++) lin[j] = i === n || j === n ? (i === n && j === n ? 0 : 1) : i === j ? 0 : Math.hypot(Q[i][0] - Q[j][0], Q[i][1] - Q[j][1]);
      K.push(lin); if (i < n) yv[i] = Q[i][2];
    }
    var w = resolve(K, yv); if (!w) return null;
    return function (lo, la) { var x = lo * KX, y = la * KY, s = w[n]; for (var t = 0; t < n; t++) s += w[t] * Math.hypot(Q[t][0] - x, Q[t][1] - y); return s; };
  }
  function superficie(P, modo) {
    var bb = caixa(S.r); bb = [bb[0] - .05, bb[1] - .05, bb[2] + .05, bb[3] + .05];
    var fn = interpolador(P, modo, (bb[1] + bb[3]) / 2); if (!fn) return null;
    var W = S.r === "BR" ? 460 : S.r === "NE" ? 500 : 520, y0 = my(bb[3]), y1 = my(bb[1]);
    var H = Math.max(40, Math.round(W * (y0 - y1) / ((bb[2] - bb[0]) * Math.PI / 180)));
    var cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    var g = cv.getContext("2d"), im = g.createImageData(W, H), Z = new Float32Array(W * H);
    for (var j = 0; j < H; j++) {
      var la = (2 * Math.atan(Math.exp(y0 + (y1 - y0) * (j + .5) / H)) - Math.PI / 2) * 180 / Math.PI;
      for (var i = 0; i < W; i++) {
        var lo = bb[0] + (bb[2] - bb[0]) * (i + .5) / W, v = fn(lo, la), o = (j * W + i) * 4, c = hex2rgb(corDe(v));
        Z[j * W + i] = v; im.data[o] = c[0]; im.data[o + 1] = c[1]; im.data[o + 2] = c[2]; im.data[o + 3] = 255;
      }
    }
    g.putImageData(im, 0, 0);
    // recorte pelo contorno (estado, região ou país)
    var mask = document.createElement("canvas"); mask.width = W; mask.height = H; var gm = mask.getContext("2d");
    gm.beginPath();
    aneisDe(S.r).forEach(function (a) { a.forEach(function (q, k) { var x = (q[0] - bb[0]) / (bb[2] - bb[0]) * W, y = (y0 - my(q[1])) / (y0 - y1) * H; if (k) gm.lineTo(x, y); else gm.moveTo(x, y); }); gm.closePath(); });
    gm.fillStyle = "#000"; gm.fill();
    var md = gm.getImageData(0, 0, W, H).data;
    g.globalCompositeOperation = "destination-in"; g.drawImage(mask, 0, 0);
    return {
      canvas: cv, bb: bb, W: W, H: H, fn: fn, Z: Z,
      px: function (lo, la) { return [Math.floor((lo - bb[0]) / (bb[2] - bb[0]) * W), Math.floor((y0 - my(la)) / (y0 - y1) * H)]; },
      dentro: function (i, j) { return i >= 0 && j >= 0 && i < W && j < H && md[(j * W + i) * 4 + 3] > 127; },
      em: function (lo, la) { var p = this.px(lo, la); return this.dentro(p[0], p[1]) ? fn(lo, la) : null; },
      y0: y0, y1: y1
    };
  }

  // ---------------- exportações do mapa ----------------
  function mapaPng() {
    return new Promise(function (ok) {
      var t = meta().tipo, num = t === "m" || t === "d", vento = t === "c" || (t === "g" && !S.c), vis = (!num && (S.vis === "krig" || S.vis === "idw")) ? "pontos" : S.vis;
      var P = pontos(), bb = caixa(S.r); bb = [bb[0] - .3, bb[1] - .3, bb[2] + .3, bb[3] + .3];
      var y0 = my(bb[3]), y1 = my(bb[1]), MW = 1000, MH = Math.round(MW * (y0 - y1) / ((bb[2] - bb[0]) * Math.PI / 180));
      if (MH > 1100) { MW = Math.round(MW * 1100 / MH); MH = 1100; }
      var W = Math.max(MW + 80, 1080), top = 96, H = top + MH + 120, ox = Math.round((W - MW) / 2);
      var c = document.createElement("canvas"); c.width = W; c.height = H; var g = c.getContext("2d");
      function X(lo) { return ox + (lo - bb[0]) / (bb[2] - bb[0]) * MW; }
      function Y(la) { return top + (y0 - my(la)) / (y0 - y1) * MH; }
      g.fillStyle = "#fff"; g.fillRect(0, 0, W, H);
      g.fillStyle = "#1d2733"; g.font = "bold 26px Arial, sans-serif"; g.fillText(meta().nome + (meta().un && !vento ? " (" + meta().un + ")" : ""), 30, 40);
      g.font = "18px Arial, sans-serif"; g.fillStyle = "#5b6773";
      g.fillText((S.c ? "Diferença entre normais " + rotPer() : "Normal climatológica " + S.p) + " · " + rotMes() + " · " + nomeRec(S.r) + (GRADE ? " · " + (vis === "krig" ? "krigagem" : "IDW") : ""), 30, 70);
      g.save(); g.beginPath(); g.rect(ox, top, MW, MH); g.clip();
      g.fillStyle = "#f3f5f7"; g.fillRect(ox, top, MW, MH);
      if (GRADE) {   // superfície já calculada, reprojetada na caixa da figura
        var gb = GRADE.bb; g.imageSmoothingEnabled = true;
        g.drawImage(GRADE.canvas, X(gb[0]), Y(gb[3]), X(gb[2]) - X(gb[0]), Y(gb[1]) - Y(gb[3]));
      }
      g.lineWidth = 1; g.strokeStyle = "#8a96a3";
      UF.f.forEach(function (f) { f.g.forEach(function (a) { g.beginPath(); a.forEach(function (q, k) { if (k) g.lineTo(X(q[0]), Y(q[1])); else g.moveTo(X(q[0]), Y(q[1])); }); g.closePath(); g.stroke(); }); });
      g.lineWidth = 2.2; g.strokeStyle = "#1d2733";
      aneisDe(S.r).forEach(function (a) { g.beginPath(); a.forEach(function (q, k) { if (k) g.lineTo(X(q[0]), Y(q[1])); else g.moveTo(X(q[0]), Y(q[1])); }); g.closePath(); g.stroke(); });
      P.forEach(function (p) {
        var x = X(p.e.lo), y = Y(p.e.la); g.globalAlpha = p.dentro ? 1 : .5;
        if (vento) {
          var a = angulo(p.v); g.save(); g.translate(x, y);
          if (a == null) { g.strokeStyle = "#1d2733"; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 5, 0, 7); g.stroke(); }
          else { g.rotate(((a + 180) % 360) * Math.PI / 180); g.strokeStyle = "#1d2733"; g.fillStyle = "#1d2733"; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, 11); g.lineTo(0, -9); g.stroke(); g.beginPath(); g.moveTo(0, -13); g.lineTo(-5, -5); g.lineTo(5, -5); g.closePath(); g.fill(); }
          g.restore();
          if (vis === "valores") { g.font = "bold 13px Arial"; g.textAlign = "center"; g.lineWidth = 3; g.strokeStyle = "#fff"; g.strokeText(rotuloVal(p.v), x, y + 26); g.fillStyle = "#1d2733"; g.fillText(rotuloVal(p.v), x, y + 26); g.textAlign = "left"; }
        } else if (vis === "valores") {
          var txt = rotuloMapa(p.v), cor = corDe(p.v); g.font = "bold 13px Arial"; var w = g.measureText(txt).width + 8;
          g.fillStyle = cor; g.strokeStyle = "rgba(0,0,0,.45)"; g.lineWidth = 1; g.beginPath(); g.rect(x - w / 2, y - 9, w, 18); g.fill(); g.stroke();
          g.fillStyle = claro(cor) ? "#1d2733" : "#fff"; g.textAlign = "center"; g.fillText(txt, x, y + 5); g.textAlign = "left";
        } else if (vis === "pontos") {
          g.beginPath(); g.arc(x, y, 7, 0, 7); g.fillStyle = corDe(p.v); g.fill(); g.lineWidth = 2; g.strokeStyle = "#fff"; g.stroke(); g.lineWidth = .8; g.strokeStyle = "#1d2733"; g.beginPath(); g.arc(x, y, 8, 0, 7); g.stroke();
        } else {
          g.beginPath(); g.arc(x, y, 3.2, 0, 7); g.fillStyle = "#1d2733"; g.fill(); g.lineWidth = 1; g.strokeStyle = "#fff"; g.stroke();
        }
        g.globalAlpha = 1;
      });
      g.restore();
      g.strokeStyle = "#d7dee6"; g.lineWidth = 1; g.strokeRect(ox + .5, top + .5, MW, MH);
      // legenda
      var ly = top + MH + 22;
      if (ESC && !vento) {
        var n = ESC.cores.length, lw = Math.min(90, (W - 60) / n), cc = casasEsc();
        g.fillStyle = "#1d2733"; g.font = "bold 15px Arial"; g.fillText(meta().un || "", 30, ly + 14);
        var lx = 30 + Math.max(60, g.measureText(meta().un || "").width + 16);
        lw = Math.min(90, (W - lx - 30) / n);
        ESC.cores.forEach(function (cor, i) {
          g.fillStyle = cor; g.fillRect(lx + i * lw, ly, lw - 2, 18);
          g.fillStyle = "#5b6773"; g.font = "13px Arial"; g.textAlign = i === 0 ? "left" : "center";
          var r = i === 0 ? "< " + fmt(ESC.b[1], cc) : i === n - 1 ? "≥ " + fmt(ESC.b[i], cc) : fmt(ESC.b[i], cc);
          g.fillText(r, i === 0 ? lx : lx + i * lw, ly + 36); g.textAlign = "left";
        });
      } else if (vento) { g.fillStyle = "#5b6773"; g.font = "14px Arial"; g.fillText("Setas no sentido para onde o vento sopra (o INMET informa de onde ele vem). ○ = calmaria.", 30, ly + 14); }
      g.fillStyle = "#5b6773"; g.font = "13px Arial";
      g.fillText("Fonte: INMET — Normais Climatológicas do Brasil · Elaboração: INEMA / Tempo e Clima" + (GRADE ? " · interpolação estimada entre estações" : ""), 30, H - 18);
      baixa("normais-" + S.v + "-" + arq(rotPer()) + "-" + arq(rotMes()) + "-" + arq(nomeRec(S.r)) + ".png", c.toDataURL("image/png"));
      ok();
    });
  }
  function gradeCsv() {
    if (!GRADE) return;
    var bb = GRADE.bb, st = S.r === "BR" ? .25 : .1, cc = casas() + 1, l = [["longitude", "latitude", (meta().nome + (S.c ? " — diferença " + rotPer() : " " + S.p) + " (" + (meta().un || "") + ")")]];
    for (var la = Math.ceil(bb[3] / st) * st; la >= bb[1]; la -= st) for (var lo = Math.ceil(bb[0] / st) * st; lo <= bb[2]; lo += st) {
      var v = GRADE.em(lo, la); if (v != null) l.push([+lo.toFixed(3), +la.toFixed(3), +v.toFixed(cc)]);
    }
    csv("grade-" + S.v + "-" + arq(rotPer()) + "-" + arq(rotMes()) + "-" + arq(nomeRec(S.r)) + ".csv", l);
  }
  function pontosGeo() {
    var fc = { type: "FeatureCollection", properties: { variavel: meta().nome, unidade: meta().un, periodo: S.p, comparado: S.c || null, mes: rotMes(), fonte: "INMET — Normais Climatológicas" },
      features: pontos().filter(function (p) { return p.dentro; }).map(function (p) {
        var pr = { codigo: p.e.c, estacao: p.e.n, uf: p.e.uf, altitude: p.e.al, valor: p.v };
        if (S.c) { pr[S.p] = valorP(D, S.p, p.e.c); pr[S.c] = valorP(D, S.c, p.e.c); }
        return { type: "Feature", geometry: { type: "Point", coordinates: [p.e.lo, p.e.la] }, properties: pr };
      }) };
    baixa("normais-" + S.v + "-" + arq(rotPer()) + "-" + arq(rotMes()) + "-" + arq(nomeRec(S.r)) + ".geojson", JSON.stringify(fc), "application/geo+json");
  }

  // ---------------- estação: ficha e gráficos ----------------
  function listaEstacoes() {
    // só estações com normal da variável escolhida (em algum período); as do recorte primeiro
    var com = EST.filter(function (e) { return periodosDe(S.v).some(function (p) { return serieDe(D, p, e.c); }); });
    var den = com.filter(noRecorte), fora = com.filter(function (e) { return !noRecorte(e); });
    if (!com.some(function (e) { return e.c === S.e; })) S.e = (den.filter(function (e) { return e.c === "83229"; })[0] || den[0] || com[0] || {}).c || "";
    if (S.e2 && (!com.some(function (e) { return e.c === S.e2; }) || S.e2 === S.e)) S.e2 = "";
    function opc(l) { return l.map(function (e) { return "<option value='" + e.c + "'>" + esc(e.n) + " · " + e.uf + " (" + e.c + ")</option>"; }).join(""); }
    var h = "<optgroup label='" + esc(nomeRec(S.r)) + "'>" + opc(den) + "</optgroup>" + (fora.length ? "<optgroup label='Outras'>" + opc(fora) + "</optgroup>" : "");
    $("nm-e").innerHTML = h; $("nm-e").value = S.e;
    $("nm-e2").innerHTML = "<option value=''>Nenhuma</option>" + h; $("nm-e2").value = S.e2;
  }
  var GR = {};   // configuração dos gráficos desenhados (para PNG e CSV)
  function estacao() {
    var e = POR[S.e]; if (!e || !D) { $("nm-ficha").innerHTML = ""; $("nm-g1").innerHTML = "<div class='nm-vazio'>Escolha uma estação no mapa, na lista ou na tabela.</div>"; return; }
    var e2 = S.e2 ? POR[S.e2] : null, m = meta(), ps = periodosDe(S.v).filter(function (p) { return serieDe(D, p, e.c) || (e2 && serieDe(D, p, e2.c)); });
    $("nm-tit-g").textContent = e.n + " (" + e.uf + ")" + (e2 ? " × " + e2.n + " (" + e2.uf + ")" : "");
    var anual = function (p, c) { var s = serieDe(D, p, c); if (!s) return null; if (m.tipo === "d") { for (var i = 0, t = 0; i < 36; i++) { if (s[i] == null) return null; t += s[i]; } return t; } return s[12]; };
    $("nm-ficha").innerHTML = "<span>Código INMET <b>" + e.c + "</b></span><span>Lat. <b>" + fmt(e.la, 2) + "°</b> · Lon. <b>" + fmt(e.lo, 2) + "°</b></span>" +
      (e.al != null ? "<span>Altitude <b>" + fmt(e.al, 0) + " m</b></span>" : "") + (e.sit ? "<span>Situação <b>" + esc(e.sit) + "</b></span>" : "") +
      "<span>Normais da estação: " + PERS.filter(function (p) { return e.p.indexOf(p) >= 0; }).map(function (p) { return "<span class='nm-chip'><i style='background:" + CORP[p] + "'></i>" + p + "</span>"; }).join("") + "</span>" +
      (m.tipo === "m" || m.tipo === "d" ? "<span>" + (m.tipo === "d" ? "Total anual" : "Anual") + ": " + ps.map(function (p) { var a = anual(p, e.c); return a == null ? "" : p + " <b>" + fmt(a, m.casas) + "</b>"; }).filter(Boolean).join(" · ") + (m.un ? " " + esc(m.un) : "") + "</span>" : "");
    // gráfico 1: a variável nos períodos (e na segunda estação, tracejada)
    $("nm-tit-g1").textContent = m.nome + (m.un && m.tipo !== "c" ? " (" + m.un + ")" : "") + " por " + (m.tipo === "d" ? "decêndio" : "mês");
    if (m.tipo === "c") {
      var linhas = ps.map(function (p) { var s = serieDe(D, p, e.c); return s ? "<tr>" + TD + " class='l'>" + p + "</td>" + s.map(function (v) { return TD + ">" + esc(rotuloVal(v)) + "</td>"; }).join("") + "</tr>" : ""; }).join("");
      $("nm-g1").innerHTML = "<div class='nm-tw'>" + TB + "><thead><tr>" + TH + " class='l'>Período</th>" + MES.map(function (x) { return TH + ">" + x + "</th>"; }).join("") + "</tr></thead><tbody>" + linhas + "</tbody></table></div>";
      GR.g1 = null;
    } else {
      var n = m.tipo === "d" ? 36 : 12, series = [];
      // com comparação de períodos, mostra só os dois; sem ela, todos os períodos que a estação tem
      var mostra = S.c ? [S.p, S.c] : ps;
      [e, e2].forEach(function (est, k) {
        if (!est) return;
        mostra.forEach(function (p) { var s = serieDe(D, p, est.c); if (s) series.push({ nome: p + (e2 ? " · " + est.n : ""), cor: CORP[p], v: s.slice(0, n), traco: k === 1 }); });
      });
      GR.g1 = { x: n === 36 ? Array.apply(null, Array(36)).map(function (x, i) { return i % 3 === 0 ? MES[i / 3] : ""; }) : MES.slice(0, 12), xl: n === 36 ? Array.apply(null, Array(36)).map(function (x, i) { return decRot(i); }) : MESL.slice(0, 12),
        series: series, barras: m.regra === "s" && n === 12 && !e2, pontos: m.tipo === "g", un: m.un, casas: m.casas, zero: m.regra === "s",
        titulo: m.nome + (m.un ? " (" + m.un + ")" : "") + " — " + e.n + " (" + e.uf + ")" + (e2 ? " × " + e2.n + " (" + e2.uf + ")" : ""), sub: "Normais climatológicas do INMET" };
      desenha("nm-g1", GR.g1);
    }
    climograma(e);
  }
  // climograma: chuva (barras) e temperaturas (linhas) em dois gráficos alinhados — nunca dois eixos no mesmo gráfico
  function climograma(e) {
    var per = S.p;
    $("nm-tit-g2").textContent = "Climograma — normal " + per;
    Promise.all(["prec", "tmax", "tmed", "tmin"].map(function (id) { return variavel(id).catch(function () { return null; }); })).then(function (r) {
      if (POR[S.e] !== e) return;
      var pr = serieDe(r[0], per, e.c), tx = serieDe(r[1], per, e.c), tm = serieDe(r[2], per, e.c), tn = serieDe(r[3], per, e.c);
      if (!pr && !tx && !tm && !tn) { $("nm-g2").innerHTML = "<div class='nm-vazio'>Esta estação não tem chuva nem temperatura na normal " + per + ".</div>"; $("nm-g3").innerHTML = ""; GR.g2 = GR.g3 = null; return; }
      GR.g2 = pr ? { x: MES.slice(0, 12), xl: MESL.slice(0, 12), series: [{ nome: "Precipitação", cor: "#2b8cbe", v: pr.slice(0, 12) }], barras: true, zero: true, un: "mm", casas: 1, alt: 210,
        titulo: "Climograma — " + e.n + " (" + e.uf + ") · normal " + per, sub: "Precipitação (mm)" + (pr[12] != null ? " · anual " + fmt(pr[12], 1) + " mm" : "") } : null;
      var ts = [];
      if (tx) ts.push({ nome: "Máxima", cor: "#d6604d", v: tx.slice(0, 12) });
      if (tm) ts.push({ nome: "Média", cor: "#6a4ce2", v: tm.slice(0, 12) });
      if (tn) ts.push({ nome: "Mínima", cor: "#2166ac", v: tn.slice(0, 12) });
      GR.g3 = ts.length ? { x: MES.slice(0, 12), xl: MESL.slice(0, 12), series: ts, un: "°C", casas: 1, alt: 230, titulo: "", sub: "Temperatura (°C)" + (tm && tm[12] != null ? " · média anual " + fmt(tm[12], 1) + " °C" : "") } : null;
      if (GR.g2) desenha("nm-g2", GR.g2, { subtitulo: true }); else $("nm-g2").innerHTML = "<div class='nm-vazio'>Sem precipitação na normal " + per + ".</div>";
      if (GR.g3) desenha("nm-g3", GR.g3, { subtitulo: true }); else $("nm-g3").innerHTML = "";
    });
  }

  // gráfico SVG (linhas ou barras agrupadas), com legenda, grade discreta e dica ao passar o mouse
  function svgGrafico(cfg, opc) {
    opc = opc || {};
    var W = 760, H = (cfg.alt || 300) + (opc.exp ? 70 : 0), n = cfg.x.length, ns = cfg.series.length;
    var topoT = opc.exp ? (cfg.titulo ? 58 : 34) : opc.subtitulo ? 24 : 0, posL = [], lx0 = 54, lin = 0;
    // legenda em uma ou mais linhas (quebra quando não cabe)
    if (ns > 1) cfg.series.forEach(function (s) { var w = (cfg.barras ? 24 : 30) + s.nome.length * 6.6 + 14; if (lx0 + w > W - 10 && lx0 > 54) { lin++; lx0 = 54; } posL.push([lx0, lin]); lx0 += w; });
    var leg = ns > 1 ? (lin + 1) * 20 + 6 : 0;
    var M = { l: 54, r: 14, t: topoT + leg + 14, b: 30 + (opc.exp ? 22 : 0) };
    var vals = []; cfg.series.forEach(function (s) { s.v.forEach(function (v) { if (typeof v === "number") vals.push(v); }); });
    var lo = vals.length ? Math.min.apply(null, vals) : 0, hi = vals.length ? Math.max.apply(null, vals) : 1;
    if (cfg.zero) { lo = Math.min(0, lo); hi = Math.max(0, hi); }
    if (cfg.pontos) { lo = 0; hi = 360; }
    var tk = cfg.pontos ? { lo: 0, hi: 360, t: [0, 90, 180, 270, 360] } : ticks(lo, hi, 5);
    var pw = W - M.l - M.r, ph = H - M.t - M.b, bw = pw / n;
    function X(i) { return M.l + bw * (i + .5); }
    function Y(v) { return M.t + ph - (v - tk.lo) / (tk.hi - tk.lo) * ph; }
    var o = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 " + W + " " + H + "' font-family='Arial, Helvetica, sans-serif' role='img' aria-label='" + esc(cfg.titulo || cfg.sub || "Gráfico") + "'>";
    o += "<rect width='" + W + "' height='" + H + "' fill='#fff'/>";
    if (opc.exp && cfg.titulo) o += "<text x='12' y='24' font-size='17' font-weight='700' fill='#1d2733'>" + esc(cfg.titulo) + "</text>";
    if (opc.exp || opc.subtitulo) o += "<text x='12' y='" + (opc.exp ? (cfg.titulo ? 46 : 22) : 16) + "' font-size='13' fill='#5b6773'>" + esc(cfg.sub || "") + "</text>";
    if (ns > 1) {
      cfg.series.forEach(function (s, k) {
        o += "<g transform='translate(" + posL[k][0] + "," + (topoT + 10 + posL[k][1] * 20) + ")'>" + (cfg.barras ? "<rect x='0' y='-9' width='12' height='12' rx='2' fill='" + s.cor + "'/>"
          : "<line x1='0' y1='-3' x2='18' y2='-3' stroke='" + s.cor + "' stroke-width='2.5'" + (s.traco ? " stroke-dasharray='5 3'" : "") + "/><circle cx='9' cy='-3' r='3.5' fill='" + s.cor + "' stroke='#fff' stroke-width='1.5'/>") +
          "<text x='" + (cfg.barras ? 17 : 23) + "' y='1' font-size='12' fill='#1d2733'>" + esc(s.nome) + "</text></g>";
      });
    }
    tk.t.forEach(function (t) {
      var y = Y(t);
      o += "<line x1='" + M.l + "' x2='" + (W - M.r) + "' y1='" + y + "' y2='" + y + "' stroke='" + (t === 0 && tk.lo < 0 ? "#c2c2c2" : "#e7e7e7") + "' stroke-width='1'/>" +
        "<text x='" + (M.l - 6) + "' y='" + (y + 4) + "' font-size='12' fill='#5b6773' text-anchor='end'>" + fmt(t, tk.st < 1 ? (tk.st < .1 ? 2 : 1) : 0) + "</text>";
    });
    if (cfg.un) o += "<text x='" + (M.l - 6) + "' y='" + (M.t - 6) + "' font-size='12' fill='#5b6773' text-anchor='end'>" + esc(cfg.un) + "</text>";
    o += "<line x1='" + M.l + "' x2='" + (W - M.r) + "' y1='" + Y(Math.max(tk.lo, 0) === tk.lo ? tk.lo : 0) + "' y2='" + Y(Math.max(tk.lo, 0) === tk.lo ? tk.lo : 0) + "' stroke='#c2c2c2'/>";
    cfg.x.forEach(function (t, i) { if (t) o += "<text x='" + (n === 36 ? M.l + bw * i : X(i)) + "' y='" + (M.t + ph + 18) + "' font-size='12' fill='#5b6773' text-anchor='" + (n === 36 ? "start" : "middle") + "'>" + esc(t) + "</text>"; });
    if (cfg.barras) {
      var gw = bw * .8, gap = 2, w = Math.max(2, (gw - gap * (ns - 1)) / ns), base = Y(Math.max(tk.lo, Math.min(0, tk.hi)));
      cfg.series.forEach(function (s, k) {
        s.v.forEach(function (v, i) {
          if (typeof v !== "number") return;
          var x = M.l + bw * i + bw * .1 + k * (w + gap), y = Y(v), h = Math.abs(base - y), r = Math.min(4, w / 2, h);
          // ponta arredondada, base reta no eixo
          var yt = Math.min(y, base);
          o += v >= 0 ? "<path d='M" + x + "," + base + "V" + (yt + r) + "Q" + x + "," + yt + " " + (x + r) + "," + yt + "H" + (x + w - r) + "Q" + (x + w) + "," + yt + " " + (x + w) + "," + (yt + r) + "V" + base + "Z' fill='" + s.cor + "'/>"
            : "<rect x='" + x + "' y='" + base + "' width='" + w + "' height='" + h + "' fill='" + s.cor + "'/>";
        });
      });
    } else {
      cfg.series.forEach(function (s) {
        var d = "", ant = false;
        if (!cfg.pontos) s.v.forEach(function (v, i) { if (typeof v === "number") { d += (ant ? "L" : "M") + X(i).toFixed(1) + "," + Y(v).toFixed(1); ant = true; } else ant = false; });
        if (d) o += "<path d='" + d + "' fill='none' stroke='" + s.cor + "' stroke-width='2'" + (s.traco ? " stroke-dasharray='6 4'" : "") + " stroke-linejoin='round'/>";
        if (n <= 12 || cfg.pontos) s.v.forEach(function (v, i) { if (typeof v === "number") o += "<circle cx='" + X(i).toFixed(1) + "' cy='" + Y(v).toFixed(1) + "' r='4' fill='" + (s.traco ? "#fff" : s.cor) + "' stroke='" + (s.traco ? s.cor : "#fff") + "' stroke-width='2'/>"; });
      });
    }
    if (opc.exp) o += "<text x='12' y='" + (H - 10) + "' font-size='12' fill='#5b6773'>Fonte: INMET — Normais Climatológicas do Brasil · Elaboração: INEMA / Tempo e Clima</text>";
    if (!opc.exp) o += "<line class='nm-cruz' x1='0' x2='0' y1='" + M.t + "' y2='" + (M.t + ph) + "' stroke='#9aa5b1' stroke-width='1' visibility='hidden'/><rect class='nm-alvo' x='" + M.l + "' y='" + M.t + "' width='" + pw + "' height='" + ph + "' fill='transparent'/>";
    return { svg: o + "</svg>", X: X, bw: bw, M: M, W: W };
  }
  function desenha(id, cfg, opc) {
    var box = $(id), r = svgGrafico(cfg, opc);
    box.innerHTML = r.svg + "<div class='nm-tip' hidden></div>";
    var svg = box.querySelector("svg"), alvo = svg.querySelector(".nm-alvo"), cruz = svg.querySelector(".nm-cruz"), tip = box.querySelector(".nm-tip");
    function mostra(ev) {
      var bb = svg.getBoundingClientRect(), k = r.W / bb.width, x = (ev.clientX - bb.left) * k, i = Math.floor((x - r.M.l) / r.bw);
      if (i < 0 || i >= cfg.x.length) { esconde(); return; }
      cruz.setAttribute("x1", r.X(i)); cruz.setAttribute("x2", r.X(i)); cruz.setAttribute("visibility", "visible");
      tip.innerHTML = "<b>" + esc(cfg.xl[i]) + "</b>" + cfg.series.map(function (s) { return "<div><i style='background:" + s.cor + "'></i>" + esc(s.nome) + ": <b style='display:inline'>" + fmt(s.v[i], cfg.casas) + "</b>" + (cfg.un && s.v[i] != null ? " " + esc(cfg.un) : "") + "</div>"; }).join("");
      tip.hidden = false;
      var bx = box.getBoundingClientRect(), px = ev.clientX - bx.left + box.scrollLeft, tw = tip.offsetWidth;
      tip.style.left = Math.max(0, Math.min(px + 14, box.scrollWidth - tw - 4) - (px + 14 + tw > box.clientWidth + box.scrollLeft ? tw + 28 : 0)) + "px";
      tip.style.top = Math.max(0, ev.clientY - bx.top - 10) + "px";
    }
    function esconde() { cruz.setAttribute("visibility", "hidden"); tip.hidden = true; }
    alvo.addEventListener("mousemove", mostra); alvo.addEventListener("mouseleave", esconde);
    alvo.addEventListener("touchstart", function (ev) { if (ev.touches[0]) mostra(ev.touches[0]); }, { passive: true });
  }
  function exportaGraf(qual) {
    var e = POR[S.e];
    if (qual === "g1") {
      if (!GR.g1) return Promise.reject(new Error("variável sem gráfico; use a tabela"));
      return pngSvg("grafico-" + S.v + "-" + arq(e.n) + ".png", svgGrafico(GR.g1, { exp: true }).svg);
    }
    if (!GR.g2 && !GR.g3) return Promise.reject(new Error("sem dados para o climograma"));
    // climograma: os dois gráficos empilhados numa imagem só
    var a = GR.g2 ? svgGrafico(GR.g2, { exp: true }).svg : "", b = GR.g3 ? svgGrafico(GR.g3, { exp: !GR.g2, subtitulo: !!GR.g2 }).svg : "";
    var ha = a ? +/viewBox='0 0 760 (\d+)'/.exec(a)[1] : 0, hb = b ? +/viewBox='0 0 760 (\d+)'/.exec(b)[1] : 0;
    var junto = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 760 " + (ha + hb) + "'>" + a.replace("<svg ", "<svg y='0' ") + b.replace("<svg ", "<svg y='" + ha + "' ") + "</svg>";
    return pngSvg("climograma-" + arq(e.n) + "-" + S.p + ".png", junto);
  }
  function pngSvg(nome, svgTxt) {
    return new Promise(function (ok, erro) {
      var vb = /viewBox='0 0 (\d+) (\d+)'/.exec(svgTxt), w = +vb[1], h = +vb[2], k = 2, im = new Image();
      im.onload = function () { var c = document.createElement("canvas"); c.width = w * k; c.height = h * k; var g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); baixa(nome, c.toDataURL("image/png")); ok(); };
      im.onerror = function () { erro(new Error("não foi possível gerar a imagem")); };
      im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgTxt);   // data: (o CSP do portal bloqueia blob: em imagens)
    });
  }
  function graficoCsv() {
    var e = POR[S.e]; if (!e) return;
    var l = [], add = function (cfg, rot) { if (!cfg) return; l.push([rot]); l.push([cfg.xl.length === 36 ? "Decêndio" : "Mês"].concat(cfg.series.map(function (s) { return s.nome + (cfg.un ? " (" + cfg.un + ")" : ""); })));
      cfg.xl.forEach(function (x, i) { l.push([x].concat(cfg.series.map(function (s) { return s.v[i]; }))); }); l.push([]); };
    if (GR.g1) add(GR.g1, GR.g1.titulo);
    else { l.push([meta().nome + " — " + e.n]); l.push(["Período"].concat(MES)); periodosDe(S.v).forEach(function (p) { var s = serieDe(D, p, e.c); if (s) l.push([p].concat(s.map(rotuloVal))); }); l.push([]); }
    add(GR.g2, "Climograma " + S.p + " — precipitação"); add(GR.g3, "Climograma " + S.p + " — temperaturas");
    l.push(["Fonte: INMET — Normais Climatológicas do Brasil"]);
    csv("grafico-" + S.v + "-" + arq(e.n) + ".csv", l);
  }
  // planilha com todas as variáveis da estação (uma aba por período, mais os decêndios)
  function estacaoXlsx() {
    var e = POR[S.e]; if (!e) return Promise.reject(new Error("escolha uma estação"));
    var ids = IDX.variaveis.map(function (v) { return v.id; }), feitos = 0, pg = $("nm-prog");
    pg.hidden = false; pg.firstChild.style.width = "0";
    return Promise.all([xlsx()].concat(ids.map(function (id) { return variavel(id).then(function (d) { feitos++; pg.firstChild.style.width = Math.round(100 * feitos / ids.length) + "%"; return d; }); })))
      .then(function (r) {
        var X = r[0], dv = r.slice(1), wb = X.utils.book_new();
        X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([["Normais climatológicas do INMET — " + e.n + " (" + e.uf + ")"], ["Código", e.c], ["Latitude", e.la], ["Longitude", e.lo], ["Altitude (m)", e.al],
          ["Situação", e.sit || ""], [], ["Fonte: INMET — Normais Climatológicas do Brasil (portal.inmet.gov.br/normais; 1931-1960: clima.inmet.gov.br)"], ["Gerado no painel de normais do INEMA em " + new Date().toLocaleDateString("pt-BR")]]), "Estação");
        PERS.forEach(function (p) {
          var l = [["Variável", "Unidade"].concat(MES)], tem = false;
          dv.forEach(function (d, k) { var v = IDX.variaveis[k]; if (v.tipo === "d") return; var s = serieDe(d, p, e.c); if (!s) return; tem = true; l.push([v.nome, v.un].concat(s.map(function (x) { return x == null ? "" : typeof x === "number" ? x : rotuloVal(x); }))); });
          if (tem) { var ws = X.utils.aoa_to_sheet(l); ws["!cols"] = [{ wch: 44 }, { wch: 12 }]; X.utils.book_append_sheet(wb, ws, p); }
        });
        var ld = [["Variável", "Período", "Unidade"].concat(Array.apply(null, Array(36)).map(function (x, i) { return decRot(i); }))], temd = false;
        dv.forEach(function (d, k) { var v = IDX.variaveis[k]; if (v.tipo !== "d") return; PERS.forEach(function (p) { var s = serieDe(d, p, e.c); if (s) { temd = true; ld.push([v.nome, p, v.un].concat(s.map(function (x) { return x == null ? "" : x; }))); } }); });
        if (temd) X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(ld), "Decêndios");
        X.writeFile(wb, "normais-" + arq(e.n) + "-" + e.uf.toLowerCase() + "-" + e.c + ".xlsx");
      }).then(function () { pg.hidden = true; }, function (er) { pg.hidden = true; throw er; });
  }

  // ---------------- tabela ----------------
  var ORD = { k: "n", asc: true };
  function colunas() {
    var t = meta().tipo;
    return t === "d" ? Array.apply(null, Array(36)).map(function (x, i) { return { k: "m" + i, r: (i % 3 + 1) + "º " + MES[Math.floor(i / 3)], i: i }; }).concat([{ k: "m36", r: "Total", i: 36 }])
      : MES.map(function (x, i) { return { k: "m" + i, r: x, i: i }; });
  }
  function celula(c, per, i) {
    var s = serieDe(D, per, c); if (!s) return null;
    if (i === 36) { for (var k = 0, t = 0; k < 36; k++) { if (s[k] == null) return null; t += s[k]; } return Math.round(t * 10) / 10; }
    return s[i];
  }
  function celulaVis(c, i) {
    var a = celula(c, S.p, i); if (!S.c) return a;
    var b = celula(c, S.c, i); if (typeof a !== "number" || typeof b !== "number") return null;
    return meta().tipo === "g" ? difAng(a, b) : Math.round((b - a) * 100) / 100;
  }
  function linhasTabela() {
    return EST.filter(function (e) { return noRecorte(e) && serieDe(D, S.p, e.c) && (!S.c || serieDe(D, S.c, e.c)); });
  }
  function tabela() {
    if (!D) return;
    var cols = colunas(), q = sa($("nm-busca").value.trim()), cc = casas(), t = meta().tipo;
    $("nm-tit-t").textContent = meta().nome + (meta().un && t !== "c" ? " (" + meta().un + ")" : "") + " — " + (S.c ? "diferença " + rotPer() : "normal " + S.p) + " · " + nomeRec(S.r);
    var rows = linhasTabela().filter(function (e) { return !q || sa(e.n + " " + e.c + " " + e.uf).indexOf(q) >= 0; });
    var k = ORD.k, sinal = ORD.asc ? 1 : -1;
    rows.sort(function (a, b) {
      if (k === "n") return sinal * a.n.localeCompare(b.n, "pt");
      if (k === "uf") return sinal * (a.uf.localeCompare(b.uf) || a.n.localeCompare(b.n, "pt"));
      if (k === "al") return sinal * ((a.al || 0) - (b.al || 0));
      var i = +k.slice(1), va = celulaVis(a.c, i), vb = celulaVis(b.c, i);
      if (typeof va !== "number") return 1; if (typeof vb !== "number") return -1;
      return sinal * (va - vb);
    });
    var th = function (key, rot, cls) { return TH + " data-k='" + key + "' class='" + (cls || "") + (ORD.k === key ? " ord" + (ORD.asc ? " asc" : "") : "") + "' scope='col'>" + rot + "</th>"; };
    $("nm-tab").tHead.innerHTML = "<tr>" + th("n", "Estação", "n l") + th("uf", "UF", "l") + th("al", "Alt. (m)") + cols.map(function (c) { return th(c.k, c.r); }).join("") + "</tr>";
    $("nm-tab").tBodies[0].innerHTML = rows.map(function (e) {
      return "<tr data-c='" + e.c + "'" + (e.c === S.e ? " class='sel'" : "") + ">" + TD + " class='n'><button type='button' data-c='" + e.c + "' title='Ver gráficos de " + esc(e.n) + "'>" + esc(e.n) + "</button></td>" +
        TD + " class='l'>" + e.uf + "</td>" + TD + ">" + fmt(e.al, 0) + "</td>" +
        cols.map(function (c) { var v = celulaVis(e.c, c.i), cl = (c.i === 12 && t !== "d") || c.i === 36 ? "a" : ""; if (S.c && typeof v === "number" && v) cl += v > 0 ? " pos" : " neg";
          return TD + (cl ? " class='" + cl + "'" : "") + ">" + (typeof v === "number" ? (S.c && v > 0 ? "+" : "") + fmt(v, (c.i === 36) ? Math.max(cc, 0) : cc) : esc(rotuloVal(v)).replace("–", "–")) + "</td>"; }).join("") + "</tr>";
    }).join("") || "<tr>" + TD + " colspan='" + (cols.length + 3) + "' class='l'>Nenhuma estação com " + (S.c ? "normal nos dois períodos" : "esta normal") + " neste recorte.</td></tr>";
    $("nm-cont").textContent = rows.length + " estaç" + (rows.length === 1 ? "ão" : "ões") + (S.c ? " com normal nos dois períodos" : " com normal " + S.p) + ". Clique no nome para ver os gráficos; no cabeçalho para ordenar.";
  }
  function marcaLinha() { Array.prototype.forEach.call($("nm-tab").tBodies[0].rows, function (r) { r.classList.toggle("sel", r.getAttribute("data-c") === S.e); }); }
  function tabelaCsv() {
    var cols = colunas(), l = [["Código", "Estação", "UF", "Latitude", "Longitude", "Altitude (m)"].concat(cols.map(function (c) { return c.r; }))];
    linhasTabela().forEach(function (e) { l.push([e.c, e.n, e.uf, e.la, e.lo, e.al].concat(cols.map(function (c) { var v = celulaVis(e.c, c.i); return typeof v === "number" ? v : v == null ? "" : rotuloVal(v); }))); });
    l.push([]); l.push([meta().nome + (meta().un ? " (" + meta().un + ")" : "") + " — " + (S.c ? "diferença " + rotPer() : "normal " + S.p) + " · " + nomeRec(S.r)]); l.push(["Fonte: INMET — Normais Climatológicas do Brasil"]);
    csv("normais-" + S.v + "-" + arq(rotPer()) + "-" + arq(nomeRec(S.r)) + ".csv", l);
  }
  // planilha da variável: uma aba por período (só estações com a normal), mais a diferença se houver comparação
  function variavelXlsx() {
    return xlsx().then(function (X) {
      var wb = X.utils.book_new(), m = meta(), cols = colunas();
      X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([["Normais climatológicas do INMET"], ["Variável", m.nome], ["Unidade", m.un], ["Recorte", nomeRec(S.r)],
        ["Fonte", "INMET — Normais Climatológicas do Brasil (portal.inmet.gov.br/normais; 1931-1960: clima.inmet.gov.br)"],
        ["Observação", "Cada aba traz só as estações com a normal calculada pelo INMET naquele período."], ["Gerado em", new Date().toLocaleDateString("pt-BR")]]), "Leia-me");
      var cab = ["Código", "Estação", "UF", "Latitude", "Longitude", "Altitude (m)"].concat(cols.map(function (c) { return c.r; }));
      function linha(e, f) { return [e.c, e.n, e.uf, e.la, e.lo, e.al].concat(cols.map(function (c) { var v = f(e.c, c.i); return typeof v === "number" ? v : v == null ? "" : rotuloVal(v); })); }
      periodosDe(S.v).forEach(function (p) {
        var l = [cab]; EST.forEach(function (e) { if (noRecorte(e) && serieDe(D, p, e.c)) l.push(linha(e, function (c, i) { return celula(c, p, i); })); });
        if (l.length > 1) X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(l), p);
      });
      if (S.c) {
        var l = [cab]; linhasTabela().forEach(function (e) { l.push(linha(e, celulaVis)); });
        X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(l), ("Dif " + S.c.slice(2, 4) + S.c.slice(7) + "-" + S.p.slice(2, 4) + S.p.slice(7)).slice(0, 31));
      }
      X.writeFile(wb, "normais-" + S.v + "-" + arq(nomeRec(S.r)) + ".xlsx");
    });
  }
})();
