/* Tendência climática (1 a 3 meses) — INEMA (página Tendência Climática)
   Dados: clima/tendencia.json (robô no GitHub: NMME/NOAA-CPC com probabilidades por tercil, anomalias e skill calculada
   com hindcasts desde 1991; ECMWF SEAS5/EC46 pela API sazonal do Open-Meteo), clima/pesos.json (fração de cada pixel em
   cada município, território, RPGA e região) e as malhas do IBGE/INEMA já usadas nos outros painéis. Tudo via jsDelivr. */
(function () {
  "use strict";
  var RAIZ = document.getElementById("inema-clima");
  if (!RAIZ || RAIZ.getAttribute("data-ok")) return;
  RAIZ.setAttribute("data-ok", "1");
  var REPO = "https://cdn.jsdelivr.net/gh/aldirioalmeida-cpu/previsao-municipios-ba@";
  var BASE = RAIZ.getAttribute("data-base") || (REPO + "main/");          // malhas
  var DADOS = RAIZ.getAttribute("data-dados") || (REPO + "main/clima/");  // tendencia.json e pesos.json

  var CSS = [
    "#inema-clima{--ac:#0b4f8a;--tx:#1d2733;--tx2:#55616d;--ln:#d7dee6;--cz:#f6f7f9;font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:var(--tx);font-size:15px;line-height:1.45;max-width:1280px;margin:0 auto 28px}",
    "#inema-clima *{box-sizing:border-box}",
    "#inema-clima :focus-visible{outline:3px solid #0b4f8a;outline-offset:2px}",
    "#inema-clima .tc-topo{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:flex-end;justify-content:space-between;margin:0 0 12px}",
    "#inema-clima h2.tc-tit{margin:0;font-size:1.55em;color:var(--ac);line-height:1.15}",
    "#inema-clima .tc-sub{margin:4px 0 0;color:var(--tx2);font-size:.92em}",
    "#inema-clima .tc-selo{display:inline-flex;gap:6px;align-items:center;background:#eef5fb;border:1px solid #c5dbef;color:#0b3d6b;border-radius:999px;padding:4px 12px;font-size:.82em;font-weight:600}",
    "#inema-clima .tc-resumo{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:0 0 12px}",
    "#inema-clima .tc-kpi{border:1px solid var(--ln);border-radius:12px;padding:10px 12px;position:relative;overflow:hidden;background:#fff}",
    "#inema-clima .tc-kpi:before{content:'';position:absolute;left:0;top:0;bottom:0;width:4px;background:var(--k,#0b4f8a)}",
    "#inema-clima .tc-kpi small{display:block;color:var(--tx2);font-size:.76em;text-transform:uppercase;letter-spacing:.03em}",
    "#inema-clima .tc-kpi strong{display:block;font-size:1.2em;line-height:1.2;margin:2px 0}",
    "#inema-clima .tc-kpi em{font-style:normal;font-size:.82em;color:var(--tx2)}",
    "#inema-clima .tc-ctl{display:flex;flex-wrap:wrap;gap:8px 18px;align-items:center;background:var(--cz);border:1px solid var(--ln);border-radius:12px;padding:10px 12px;margin:0 0 12px}",
    "#inema-clima .tc-grp{display:flex;flex-wrap:wrap;gap:4px;align-items:center}",
    "#inema-clima .tc-grp>span{font-size:.76em;color:var(--tx2);margin-right:4px;text-transform:uppercase;letter-spacing:.03em}",
    "#inema-clima button.tc-b{font:inherit;font-size:.86em;border:1px solid var(--ln);background:#fff;color:var(--tx);border-radius:999px;padding:5px 11px;cursor:pointer;line-height:1.2}",
    "#inema-clima button.tc-b:hover{border-color:var(--ac)}",
    "#inema-clima button.tc-b[aria-pressed=true]{background:var(--ac);border-color:var(--ac);color:#fff}",
    "#inema-clima button.tc-b:disabled{opacity:.45;cursor:not-allowed}",
    "#inema-clima label.tc-chk{font-size:.86em;display:inline-flex;gap:6px;align-items:center;cursor:pointer}",
    "#inema-clima .tc-corpo{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:14px}",
    "#inema-clima .tc-cx{background:#fff;border:1px solid var(--ln);border-radius:12px;padding:12px}",
    "#inema-clima .tc-cx h3{margin:0 0 6px;font-size:1.02em;color:var(--ac)}",
    "#inema-clima .tc-cxh{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:flex-start;justify-content:space-between;margin:0 0 6px}",
    "#inema-clima .tc-cxh p{margin:2px 0 0;color:var(--tx2);font-size:.86em}",
    "#inema-clima .tc-mapa{position:relative}",
    "#inema-clima .tc-mapa svg{width:100%;height:auto;display:block;max-height:660px}",
    "#inema-clima .tc-mapa .u{stroke:#fff;stroke-width:.5;cursor:pointer}",
    "#inema-clima .tc-mapa .u:hover,#inema-clima .tc-mapa .px:hover{stroke:#111;stroke-width:1.4}",
    "#inema-clima .tc-mapa .u.sel,#inema-clima .tc-mapa .px.sel{stroke:#000;stroke-width:2}",
    "#inema-clima .tc-mapa .px{stroke:rgba(255,255,255,.7);stroke-width:.4;cursor:pointer}",
    "#inema-clima .tc-tip{position:absolute;pointer-events:none;background:rgba(20,28,38,.94);color:#fff;border-radius:8px;padding:6px 9px;font-size:.84em;line-height:1.35;white-space:nowrap;display:none;z-index:3}",
    "#inema-clima .tc-leg{display:flex;flex-wrap:wrap;gap:4px 10px;font-size:.8em;margin-top:6px;align-items:center}",
    "#inema-clima .tc-leg i{display:inline-block;width:16px;height:12px;border-radius:2px;margin-right:3px;vertical-align:-1px;border:1px solid rgba(0,0,0,.18)}",
    "#inema-clima .tc-leg b{font-weight:600;color:var(--tx2);margin-right:2px}",
    "#inema-clima .tc-lnk{color:#0b4f8a;cursor:pointer;text-decoration:underline;background:none;border:0;font:inherit;font-size:.86em;padding:0}",
    "#inema-clima .tc-lado{display:flex;flex-direction:column;gap:14px}",
    "#inema-clima table.tc-t{width:100%;border-collapse:collapse;font-size:.85em}",
    "#inema-clima table.tc-t th,#inema-clima table.tc-t td{padding:5px 6px;border-bottom:1px solid var(--ln);text-align:left;vertical-align:middle}",
    "#inema-clima table.tc-t th{color:var(--tx2);font-weight:600;font-size:.92em}",
    "#inema-clima table.tc-t td.v{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}",
    "#inema-clima .tc-bar{display:flex;height:16px;border-radius:4px;overflow:hidden;min-width:120px;font-size:.72em;font-weight:700;color:#fff}",
    "#inema-clima .tc-bar i{display:flex;align-items:center;justify-content:center;font-style:normal;height:100%}",
    "#inema-clima .tc-skb{display:inline-block;border-radius:999px;padding:1px 8px;font-size:.78em;font-weight:700;border:1px solid rgba(0,0,0,.12);white-space:nowrap}",
    "#inema-clima ol.tc-rank{margin:0;padding:0;list-style:none;font-size:.86em;max-height:300px;overflow:auto}",
    "#inema-clima ol.tc-rank li{border-bottom:1px dotted var(--ln)}",
    "#inema-clima ol.tc-rank button{font:inherit;width:100%;display:flex;gap:8px;align-items:center;background:none;border:0;padding:4px 0;cursor:pointer;color:var(--tx);text-align:left}",
    "#inema-clima ol.tc-rank button:hover{color:var(--ac)}",
    "#inema-clima ol.tc-rank .nm{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    "#inema-clima .tc-aviso{background:#fff4e0;border:1px solid #f0c27a;border-radius:10px;padding:8px 12px;margin:0 0 12px;font-size:.9em}",
    "#inema-clima .tc-info{background:#eef5fb;border:1px solid #c5dbef;border-radius:10px;padding:8px 12px;margin:0 0 12px;font-size:.88em}",
    "#inema-clima details.tc-dt{margin-top:14px;background:var(--cz);border:1px solid var(--ln);border-radius:12px;padding:8px 14px;font-size:.92em}",
    "#inema-clima details.tc-dt>summary{cursor:pointer;font-weight:600;color:var(--ac)}",
    "#inema-clima details.tc-dt li{margin:4px 0}",
    "#inema-clima .tc-fonte{font-size:.8em;color:var(--tx2);margin-top:10px}",
    "#inema-clima .tc-bol{display:flex;flex-wrap:wrap;align-items:stretch;gap:14px 22px;background:#fff;border:1px solid var(--ln);border-radius:14px;padding:16px 18px;margin:0 0 20px;box-shadow:0 2px 10px rgba(20,40,70,.06)}",
    "#inema-clima .tc-bol .tx{flex:1 1 320px;display:flex;flex-direction:column;justify-content:center}",
    "#inema-clima .tc-bol .etq{font-size:.72em;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--ac)}",
    "#inema-clima .tc-bol h3{margin:2px 0 4px;font-size:1.25em;color:var(--tx);line-height:1.2}",
    "#inema-clima .tc-bol p{margin:0;font-size:.9em;color:var(--tx2)}",
    "#inema-clima a.tc-bol-ult{flex:0 1 300px;display:flex;flex-direction:column;gap:2px;padding:14px 16px;border-radius:12px;text-decoration:none;color:var(--tx);background:linear-gradient(135deg,#fff 0%,#e6eff8 100%);border:1px solid #c3d6ea;transition:box-shadow .15s,transform .15s}",
    "#inema-clima a.tc-bol-ult:hover{box-shadow:0 4px 14px rgba(11,79,138,.18);transform:translateY(-1px)}",
    "#inema-clima .tc-bol-ult .dt{font-size:1.45em;font-weight:700;letter-spacing:-.02em;line-height:1.15}",
    "#inema-clima .tc-acaso{background:#fff6dd;border:1px solid #e3c46b;border-radius:10px;padding:8px 12px;margin:6px 0 8px;font-size:.92em;color:#5c4400}#inema-clima .tc-acaso[hidden]{display:none}",
    "#inema-clima .tc-bol-ult .sem{font-size:.84em;color:var(--tx2)}",
    "#inema-clima .tc-bol-ult .bt{align-self:flex-start;margin-top:8px;background:var(--ac);color:#fff;font-weight:600;font-size:.88em;padding:6px 14px;border-radius:999px}",
    "@media (max-width:640px){#inema-clima a.tc-bol-ult{flex-basis:100%}}",
    "#inema-clima .tc-carr{padding:40px;text-align:center;color:var(--tx2)}",
    "#inema-clima select.tc-sel,#inema-clima input.tc-busca{font:inherit;font-size:.88em;border:1px solid var(--ln);border-radius:999px;padding:5px 10px;background:#fff;color:var(--tx)}",
    "@media (max-width:1000px){#inema-clima .tc-corpo{grid-template-columns:1fr}#inema-clima .tc-resumo{grid-template-columns:repeat(2,minmax(0,1fr))}}",
    "@media (max-width:640px){#inema-clima{font-size:14px}#inema-clima .tc-grp{width:100%}#inema-clima .tc-resumo{grid-template-columns:1fr}}"
  ].join("\n");
  var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
  RAIZ.innerHTML = "<div class='tc-carr' role='status'>Carregando a tendência climática…</div>";

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function json(u) { return fetch(u, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(r.status + " em " + u.split("/").pop()); return r.json(); }); }
  function fmt(v, nd) { return v == null || isNaN(v) ? "–" : Number(v).toLocaleString("pt-BR", { minimumFractionDigits: nd || 0, maximumFractionDigits: nd || 0 }); }
  function sinal(v, nd) { return v == null || isNaN(v) ? "–" : (v > 0 ? "+" : v < 0 ? "−" : "") + fmt(Math.abs(v), nd); }

  // ---------- paletas
  var PAL = {
    prate: { b: ["#f6e8c3", "#dfc27d", "#bf812d", "#8c510a"], a: ["#c7eae5", "#80cdc1", "#35978f", "#01665e"], nb: "abaixo do normal (mais seco)", na: "acima do normal (mais chuvoso)" },
    tmp2m: { b: ["#d1e5f0", "#92c5de", "#4393c3", "#2166ac"], a: ["#fddbc7", "#f4a582", "#d6604d", "#b2182b"], nb: "abaixo do normal (mais frio)", na: "acima do normal (mais quente)" }
  };
  var COR_NORMAL = "#c9c9c9", COR_SEM = "#f1f1ee", COR_ND = "#e4e7eb";
  function faixa(p) { return p >= 70 ? 3 : p >= 60 ? 2 : p >= 50 ? 1 : 0; }
  function corTercil(v, pb, pn, pa) {
    if (pb == null || pa == null) return COR_ND;
    var m = Math.max(pb, pn, pa);
    if (m < 40) return COR_SEM;
    if (m === pn) return COR_NORMAL;
    return m === pb ? PAL[v].b[faixa(pb)] : PAL[v].a[faixa(pa)];
  }
  function interp(c1, c2, t) {
    var a = [1, 3, 5].map(function (i) { return parseInt(c1.substr(i, 2), 16); }), b = [1, 3, 5].map(function (i) { return parseInt(c2.substr(i, 2), 16); });
    return "rgb(" + a.map(function (x, i) { return Math.round(x + (b[i] - x) * t); }).join(",") + ")";
  }
  function rampa(cores, t) { t = Math.max(0, Math.min(1, t)); var n = cores.length - 1, i = Math.min(n - 1, Math.floor(t * n)); return interp(cores[i], cores[i + 1], t * n - i); }
  function divergente(v, lim, neg, pos) {
    if (v == null || isNaN(v)) return COR_ND;
    var t = v / lim;
    return t < 0 ? rampa(["#f7f7f7"].concat(neg), -t) : rampa(["#f7f7f7"].concat(pos), t);
  }
  var SK = [[-9, "#d9d9d9", "≤ 0"], [0.05, "#d9f0d3", "0 a 0,05"], [0.1, "#a6dba0", "0,05 a 0,10"], [0.2, "#5aae61", "0,10 a 0,20"], [0.3, "#1b7837", "≥ 0,20"]];
  var COR_SECO = "#ece8df";
  function corSkill(v) { if (v == null) return COR_ND; if (v <= 0) return SK[0][1]; return v < 0.05 ? SK[1][1] : v < 0.1 ? SK[2][1] : v < 0.2 ? SK[3][1] : SK[4][1]; }
  function rotSkill(v) { return v == null ? "sem dado" : v <= 0 ? "sem sinal confiável" : v < 0.1 ? "confiança moderada" : "confiança boa"; }

  // ---------- estado
  var T, P, GEO = {}, PROJ, S = { f: "nmme", v: "prate", h: "m1", p: "tercil", e: "mun", esm: true, sel: null };
  var UNID = { px: "Pixel", mun: "Município", ti: "Território", rpga: "RPGA", reg: "Região" };
  var UNID_PL = { mun: "municípios", ti: "territórios", rpga: "RPGAs", reg: "regiões", px: "pixels" };

  var LOCAL = RAIZ.getAttribute("data-dados");
  // sem o script comum: tendencia.json vem do ramo do robô (não fica mais no main); pesos.json é fixo, no main
  // camadas de contorno são opcionais: se uma falhar, o painel abre sem ela (antes o painel inteiro caía)
  function opc(u) { return json(u).catch(function () { return { features: [] }; }); }
  Promise.all([LOCAL ? json(DADOS + "tendencia.json") : !window.INEMA ? json(REPO + "dados-clima/clima/tendencia.json") : INEMA.dados("dados-clima", "clima/tendencia.json"), json(DADOS + "pesos.json"),
    window.INEMA ? INEMA.municipiosGeo() : json(BASE + "extremos/municipios_ba.geojson"),
    opc(BASE + "mapas/uf_br.geojson"), opc(BASE + "focos/ti_ba.geojson"), opc(BASE + "mapas/rpga_ba.geojson"), opc(BASE + "mapas/regioes_ba.geojson")])
    .then(function (r) {
      T = r[0]; P = r[1]; GEO.mun = r[2]; GEO.uf = r[3]; GEO.ti = r[4]; GEO.rpga = r[5]; GEO.reg = r[6];
      if (!T.nmme) S.f = "seas5";
      montar();
    }).catch(function (e) {
      RAIZ.innerHTML = "<div class='tc-aviso' role='alert'>Não foi possível carregar a tendência climática agora (" + esc(e.message || e) + "). Tente novamente em alguns minutos.</div>";
    });

  // ---------- projeção (equirretangular com fator do cosseno da latitude média)
  function projetar() {
    var b = [180, 90, -180, -90];
    GEO.mun.features.forEach(function (f) { cada(f.geometry, function (p) { if (p[0] < b[0]) b[0] = p[0]; if (p[1] < b[1]) b[1] = p[1]; if (p[0] > b[2]) b[2] = p[0]; if (p[1] > b[3]) b[3] = p[1]; }); });
    var cx = Math.cos((b[1] + b[3]) / 2 * Math.PI / 180), W = 800, m = 12, k = (W - 2 * m) / ((b[2] - b[0]) * cx);
    PROJ = { b: b, k: k, cx: cx, m: m, W: W, H: Math.round((b[3] - b[1]) * k + 2 * m) };
  }
  function cada(g, fn) { (g.type === "Polygon" ? [g.coordinates] : g.coordinates).forEach(function (pl) { pl.forEach(function (an) { an.forEach(fn); }); }); }
  function xy(lon, lat) { return [PROJ.m + (lon - PROJ.b[0]) * PROJ.cx * PROJ.k, PROJ.m + (PROJ.b[3] - lat) * PROJ.k]; }
  function caminho(g) {
    var d = "";
    (g.type === "Polygon" ? [g.coordinates] : g.coordinates).forEach(function (pl) {
      pl.forEach(function (an) {
        var ult = null;
        an.forEach(function (p, i) { var q = xy(p[0], p[1]); q = [Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10];
          if (i && ult && q[0] === ult[0] && q[1] === ult[1]) return; d += (i ? "L" : "M") + q[0] + " " + q[1]; ult = q; });
        d += "Z";
      });
    });
    return d;
  }

  // ---------- acesso aos dados
  function fonte() { return S.f === "nmme" ? T.nmme : T.seas5; }
  function grade() { return S.f === "nmme" ? "n" : "s"; }
  function horizontesFonte() {
    var H = (T.horizontes || []).slice();
    if (S.f === "seas5" && T.seas5 && T.seas5.status === "ok") {
      H = H.filter(function (h) { return T.seas5.prate && T.seas5.prate[h.id]; });
      (T.seas5.semanas || []).forEach(function (d, i) { H.push({ id: "s" + (i + 1), tipo: "sem", nome: "Semana de " + br(d), curto: "Sem " + (i + 1) }); });
    }
    return H;
  }
  function br(d) { var p = String(d).slice(0, 10).split("-"); return p[2] + "/" + p[1]; }
  function campo(f, v, h, c) { var F = f === "nmme" ? T.nmme : T.seas5; return F && F[v] && F[v][h] ? F[v][h][c] : null; }
  function skill(v, h, c, e) { var s = T.skill_nmme; e = e || S.e; return s && s[v] && s[v][e] && s[v][e][h] ? s[v][e][h][c] : null; }
  function sk(i, c, h, v, e) { var a = skill(v || S.v, h || S.h, c, e); return a ? a[i] : null; }
  // o período inteiro passa no teste contra o acaso? (o robô embaralha os anos 2.000 vezes; null = robô antigo, sem o teste)
  function campoAc(v, h) { var s = T.skill_nmme; return s && s.campo && s.campo[v || S.v] ? s.campo[v || S.v][h || S.h] || null : null; }
  function semCampo(v, h) { var c = campoAc(v, h); return !!c && c.ok === false; }
  // confiança para o público: sem sinal confiável / moderada / boa
  function conf(i, h, v, e) {
    var r = sk(i, "rpss", h, v, e), g = sk(i, "sig", h, v, e);
    if (sk(i, "seco", h, v, e)) return { n: -1, t: "estação seca", c: "#ece8df" };
    if (r == null) return { n: -2, t: "sem dado", c: COR_ND };
    if (!g || r <= 0 || semCampo(v, h)) return { n: 0, t: "sem sinal confiável", c: "#d9d9d9" };
    return r < 0.1 ? { n: 1, t: "confiança moderada", c: "#a6dba0" } : { n: 2, t: "confiança boa", c: "#1b7837" };
  }
  function media(arr, pesos) {
    if (!arr) return null;
    var s = 0, w = 0;
    pesos.forEach(function (p) { var x = arr[p[0]]; if (x != null) { s += x * p[1]; w += p[1]; } });
    return w > 0.25 ? s / w : null;
  }
  // valor de um campo para o item i da espacialização atual (pixel ou unidade)
  function val(arr, i, e, g) {
    e = e || S.e; g = g || grade();
    if (!arr) return null;
    if (e === "px") return arr[i];
    return media(arr, P[g][e][i]);
  }
  function itens() {
    var g = grade(), G = T.grades[g];
    if (S.e === "px") {
      var out = [];
      P[g].frac.forEach(function (f, k) { if (f > 0) out.push(k); });
      return out;
    }
    return P.nomes[S.e].map(function (_, i) { return i; });
  }
  function nomeItem(i) {
    if (S.e !== "px") return P.nomes[S.e][i];
    var G = T.grades[grade()], r = Math.floor(i / G.nx), c = i % G.nx;
    var la = G.lat0 - r * G.d, lo = G.lon0 + c * G.d;
    return "Pixel " + fmt(Math.abs(la), G.d < 1 ? 1 : 0) + "°S, " + fmt(Math.abs(lo), G.d < 1 ? 1 : 0) + "°O";
  }
  function modelosVar() { return (T.nmme && T.nmme.modelos_var && T.nmme.modelos_var[S.v]) || (T.nmme && T.nmme.modelos) || []; }
  function produtos() {
    if (S.f === "nmme") return [["tercil", "Categoria mais provável"], ["pa", "Chance acima do normal"], ["pb", "Chance abaixo do normal"], ["an", "Anomalia"], ["conc", "Concordância dos modelos"], ["conf", "Confiabilidade"], ["rpss", "RPSS (técnico)"], ["acerto", "Acerto histórico"]];
    var h = horizontesFonte().filter(function (x) { return x.id === S.h; })[0];
    if (h && h.tipo === "sem") return [["an", "Anomalia"], ["p0", "Chance de ficar acima da média"]];
    return [["an", "Anomalia"], ["media", "Valor previsto"]];
  }
  // cor + texto de um item para o produto atual
  function info(i) {
    var f = S.f, v = S.v, h = S.h, p = S.p, o = {};
    var seco = f === "nmme" && v === "prate" && sk(i, "seco") && p !== "rpss" && p !== "acerto" && p !== "conf";
    if (seco) { o.cor = COR_SECO; o.txt = "estação seca: sem previsão por tercis (normal de " + fmt(sk(i, "normal")) + " mm)"; o.seco = true; return o; }
    if (p === "conf") { var cf = conf(i); o.cor = cf.c; o.txt = cf.t; o.y = cf.n; return o; }
    if (p === "tercil") {
      var pb = val(campo(f, v, h, "pb"), i), pn = val(campo(f, v, h, "pn"), i), pa = val(campo(f, v, h, "pa"), i);
      o.cor = corTercil(v, pb, pn, pa); o.pb = pb; o.pn = pn; o.pa = pa;
      var m = Math.max(pb, pn, pa);
      o.txt = pb == null ? "sem dado" : m < 40 ? "sem tendência definida (" + fmt(pb) + "/" + fmt(pn) + "/" + fmt(pa) + "%)" : m === pb ? fmt(pb) + "% " + PAL[v].nb : m === pa ? fmt(pa) + "% " + PAL[v].na : fmt(pn) + "% perto do normal";
    } else if (p === "pa" || p === "pb") {
      var x = val(campo(f, v, h, p), i), c = p === "pa" ? PAL[v].a : PAL[v].b;
      o.cor = x == null ? COR_ND : x < 33.4 ? "#f7f7f7" : rampa(["#f7f7f7"].concat(c), (x - 33.3) / 46.7);
      o.txt = fmt(x) + "% de chance de ficar " + (p === "pa" ? PAL[v].na : PAL[v].nb);
    } else if (p === "an" || p === "media") {
      var y = val(campo(f, v, h, p), i), un = v === "prate" ? " mm" : " °C";
      if (p === "an") { o.cor = v === "prate" ? divergente(y, S.h.charAt(0) === "t" ? 150 : 60, PAL.prate.b, PAL.prate.a) : divergente(y, 1.5, PAL.tmp2m.b, PAL.tmp2m.a); o.txt = "anomalia " + sinal(y, v === "prate" ? 0 : 1) + un; }
      else { o.cor = v === "prate" ? rampa(["#ffffe5", "#a1dab4", "#41b6c4", "#225ea8", "#081d58"], (y || 0) / (S.h.charAt(0) === "t" ? 600 : 250)) : rampa(["#ffffcc", "#fd8d3c", "#bd0026"], ((y || 20) - 20) / 10); o.txt = "previsto " + fmt(y, v === "prate" ? 0 : 1) + un; }
      o.y = y;
    } else if (p === "p0") {
      var z = val(campo(f, v, h, "p0"), i);
      o.cor = z == null ? COR_ND : z >= 50 ? rampa(["#f7f7f7"].concat(PAL[v].a), (z - 50) / 40) : rampa(["#f7f7f7"].concat(PAL[v].b), (50 - z) / 40);
      o.txt = fmt(z) + "% de chance de ficar acima da média";
    } else if (p === "conc") {
      var n = val(campo(f, v, h, "conc"), i), an = val(campo(f, v, h, "an"), i), tot = val(campo(f, v, h, "nmod"), i) || modelosVar().length;
      o.cor = n == null ? COR_ND : rampa(["#f7f7f7", "#9e9ac8", "#54278f"], n / tot);
      o.txt = fmt(n, S.e === "px" ? 0 : 1) + " de " + fmt(tot) + " modelos indicam " + (an < 0 ? (v === "prate" ? "menos chuva" : "temperatura menor") : (v === "prate" ? "mais chuva" : "temperatura maior")) + " que o normal (com anomalia relevante)";
      o.y = n;
    } else if (p === "rpss" || p === "acerto") {
      var s = sk(i, p);
      o.cor = p === "rpss" ? corSkill(s) : s == null ? COR_ND : s <= 33.3 ? "#d9d9d9" : rampa(["#e5f5e0", "#31a354", "#00441b"], (s - 33.3) / 36.7);
      o.txt = p === "rpss" ? "RPSS " + fmt(s, 2) + (sk(i, "sig") && !semCampo() ? " (significativo)" : " (não significativo)") : fmt(s) + "% dos anos acertou a categoria (acaso: 33%)";
      if (sk(i, "seco")) { o.cor = COR_SECO; o.txt = "estação seca: sem verificação por tercis"; }
      o.y = s;
    }
    if (S.f === "nmme" && S.esm && p !== "rpss" && p !== "acerto") o.sem = conf(i).n === 0;
    return o;
  }

  // ---------- boletim mensal do INEMA: o link (PDF) que a equipe publica no texto da página vira um cartão no topo do painel
  function acharBoletim() {
    var as = Array.prototype.slice.call(document.querySelectorAll("a[href$='.pdf'], a[href*='.pdf?']"));
    for (var i = 0; i < as.length; i++) {
      var a = as[i], href = a.getAttribute("href") || "";
      if (RAIZ.contains(a)) continue;
      var nome = "", txt = (a.parentNode ? a.parentNode.textContent : a.textContent).replace(/\s+/g, " ");
      try { nome = decodeURIComponent(href); } catch (e) { nome = href; }
      if (!/tend[eê]ncia|clim/i.test(nome + " " + txt)) continue;
      var m = txt.match(/trimestre de\s*([^.]+?)\s*\.?\s*$/i) || txt.match(/([A-Za-zçÇ]+\/\d{4}\s*a\s*[A-Za-zçÇ]+\/\d{4})/);
      var per = m ? m[1].replace(/\s*a\s*/, " a ").trim() : "";
      return { a: a, href: a.href, per: per };
    }
    return null;
  }
  // esconde o parágrafo do link (e um título "boletim" logo antes): o acesso passa a ser o cartão
  function escondeSecaoBoletim(a) {
    var p = a.closest ? a.closest("p,li,div") : a.parentNode;
    if (!p || p === RAIZ || p.contains(RAIZ)) return;
    var ant = p.previousElementSibling;
    p.style.display = "none";
    if (ant && /^H[1-6]$/.test(ant.tagName) && /boletim/i.test(ant.textContent)) ant.style.display = "none";
  }

  // ---------- montagem
  function montar() {
    projetar();
    var bol = acharBoletim(), h = "";
    if (bol) h += "<div class='tc-bol'><div class='tx'><span class='etq'>Boletim do INEMA</span><h3>Boletim Mensal de Tendência Climática</h3>" +
      "<p>Prognóstico de consenso para o trimestre, elaborado todo mês pela equipe de meteorologia do INEMA a partir das Reuniões Climáticas (CPTEC/INPE, INMET e centros estaduais). Os mapas abaixo, atualizados automaticamente pelos modelos, complementam o boletim.</p></div>" +
      "<a class='tc-bol-ult' href='" + esc(bol.href) + "' target='_blank' rel='noopener'><span class='etq'>Edição mais recente</span>" +
      "<span class='dt'>" + esc(bol.per || "Boletim mensal") + "</span>" + (bol.per ? "<span class='sem'>Trimestre</span>" : "") +
      "<span class='bt'>Abrir boletim (PDF) ↗</span></a></div>";
    h += "<div class='tc-topo'><div><h2 class='tc-tit'>Tendência climática — próximos meses</h2>" +
      "<p class='tc-sub' id='tc-sub'></p></div><span class='tc-selo'>Protótipo · em avaliação</span></div>" +
      "<div id='tc-avisos'></div><div class='tc-resumo' id='tc-resumo'></div>" +
      "<div class='tc-ctl' role='group' aria-label='Opções do mapa'>" +
      "<div class='tc-grp' id='tc-gf'><span>Modelo</span></div><div class='tc-grp' id='tc-gv'><span>Variável</span></div>" +
      "<div class='tc-grp' id='tc-gh'><span>Período</span></div><div class='tc-grp' id='tc-gp'><span>Mostrar</span></div>" +
      "<div class='tc-grp' id='tc-ge'><span>Espacialização</span></div>" +
      "<label class='tc-chk' id='tc-lesm'><input type='checkbox' id='tc-esm' checked> Hachurar onde não há sinal confiável</label></div>" +
      "<div class='tc-corpo'><div class='tc-cx'><div class='tc-cxh'><div><h3 id='tc-tmapa' aria-live='polite'></h3><p id='tc-smapa'></p></div>" +
      "<span style='display:flex;gap:14px'><button class='tc-lnk' id='tc-png' type='button'>Baixar mapa (PNG)</button><button class='tc-lnk' id='tc-csv' type='button'>Baixar tabela (CSV)</button></span></div>" +
      "<p class='tc-acaso' id='tc-acaso' role='note' hidden></p><div class='tc-mapa' id='tc-mapa'></div><div class='tc-leg' id='tc-leg'></div></div>" +
      "<div class='tc-lado'><div class='tc-cx' id='tc-det'></div><div class='tc-cx'><div class='tc-cxh'><h3 id='tc-trank'></h3>" +
      "<input class='tc-busca' id='tc-busca' type='search' placeholder='Buscar…' aria-label='Buscar na lista'></div><ol class='tc-rank' id='tc-rank'></ol></div></div></div>" +
      "<details class='tc-dt'><summary>Como ler este painel</summary><ul>" +
      "<li><b>Tendência por tercis.</b> Os anos de referência (1991–2020) são divididos em três partes iguais: abaixo do normal, perto do normal e acima do normal. Sem nenhuma informação, cada uma tem 33% de chance. O mapa mostra a categoria mais provável e com que chance; abaixo de 40% não há tendência definida.</li>" +
      "<li><b>Confiabilidade.</b> Para o mesmo mês de início, as previsões retrospectivas do NMME desde 1991 foram comparadas com a chuva e a temperatura observadas. Onde o modelo não superou, com significância estatística, o simples uso da média histórica, o mapa fica hachurado: <i>sem sinal confiável — a chance é praticamente a mesma (cerca de 1 em 3) para abaixo, perto e acima do normal</i>. A verificação usa as probabilidades sem o ajuste do CPC (estimativa conservadora) e é feita para cada município, território, RPGA ou região com a previsão e a observação agregadas.</li>" +
      "<li><b>Teste contra o acaso.</b> Mesmo um modelo sem acerto nenhum pode parecer “confiável” em algumas áreas, só por sorte. Por isso o robô embaralha os anos observados 2.000 vezes, repete a verificação e conta quantas áreas da Bahia pareceriam confiáveis ao acaso. Se o período não passar do que acontece em 95% dos sorteios, o mapa inteiro fica hachurado, com o aviso “sem sinal confiável”, mesmo que alguma área isolada pareça ter acerto.</li>" +
      "<li><b>Estação seca.</b> Onde a chuva normal do período é muito baixa (menos de 10 mm por mês, ou muitos anos sem chuva), tercis não fazem sentido e o painel não mostra tendência de chuva.</li>" +
      "<li><b>60% de chance de abaixo do normal</b> não quer dizer que vai faltar chuva: em 4 de cada 10 casos assim, a chuva ficará perto ou acima do normal. A tendência também não informa a distribuição da chuva no mês, veranicos nem eventos extremos.</li>" +
      "<li>O <b>mês corrente</b> já começou quando o NMME é publicado (por volta do dia 8); dê mais atenção aos meses seguintes e ao trimestre. Compare com o prognóstico de consenso do INMET/CPTEC e acompanhe o El Niño/La Niña.</li>" +
      "<li><b>Anomalia</b> é a diferença em relação à média do próprio modelo: chuva em milímetros no período e temperatura em °C.</li>" +
      "<li><b>Concordância</b> é quantos dos modelos do NMME apontam o mesmo sinal da média do conjunto.</li>" +
      "<li>Os modelos globais têm resolução de 50 a 100 km: use o valor por pixel ou por região como indicação de tendência, não como previsão para um ponto.</li>" +
      "<li>Município, território, RPGA e região recebem a média dos pixels, ponderada pela área de cada pixel dentro da unidade.</li></ul></details>" +
      "<p class='tc-fonte' id='tc-fonte'></p>";
    RAIZ.innerHTML = h;
    if (bol) escondeSecaoBoletim(bol.a);
    RAIZ.querySelector("#tc-esm").addEventListener("change", function (e) { S.esm = e.target.checked; desenhar(); });
    RAIZ.querySelector("#tc-csv").addEventListener("click", baixaCsv);
    RAIZ.querySelector("#tc-png").addEventListener("click", baixaPng);
    RAIZ.querySelector("#tc-busca").addEventListener("input", lista);
    var avisos = [];
    if (T.seas5 && T.seas5.status !== "ok") avisos.push("<b>ECMWF SEAS5:</b> " + esc(T.seas5.msg || "indisponível no momento") + " O robô tenta de novo a cada atualização.");
    if (T.seas5 && T.seas5.aviso) avisos.push(esc(T.seas5.aviso));
    if (T.nmme && T.nmme.aviso) avisos.push(esc(T.nmme.aviso));
    RAIZ.querySelector("#tc-avisos").innerHTML = avisos.length ? "<div class='tc-info'>" + avisos.join("<br>") + "</div>" : "";
    controles();
    desenhar();
  }

  function grupo(id, ops, atual, fn) {
    var g = RAIZ.querySelector("#" + id), rot = g.querySelector("span").outerHTML;
    g.innerHTML = rot + ops.map(function (o) { return "<button type='button' class='tc-b' data-v='" + o[0] + "' aria-pressed='" + (o[0] === atual) + "'" + (o[2] ? " disabled title='" + esc(o[2]) + "'" : "") + ">" + esc(o[1]) + "</button>"; }).join("");
    Array.prototype.forEach.call(g.querySelectorAll("button"), function (b) { b.addEventListener("click", function () { fn(b.getAttribute("data-v")); controles(); desenhar(); }); });
  }
  function controles() {
    var s5ok = T.seas5 && T.seas5.status === "ok";
    grupo("tc-gf", [["nmme", "NMME (" + ((T.nmme && T.nmme.modelos) || []).length + " modelos)", T.nmme ? "" : "indisponível"], ["seas5", "ECMWF SEAS5/EC46", s5ok ? "" : "indisponível no momento"]].concat(T.c3s && T.c3s.status === "ok" ? [["c3s", "Copernicus C3S", ""]] : []), S.f, function (v) { S.f = v; });
    grupo("tc-gv", [["prate", "Chuva"], ["tmp2m", "Temperatura"]], S.v, function (v) { S.v = v; });
    var H = horizontesFonte();
    if (!H.some(function (x) { return x.id === S.h; })) S.h = H[0].id;
    grupo("tc-gh", H.map(function (x) { return [x.id, x.tipo === "tri" ? "Trimestre " + x.curto : x.tipo === "sem" ? x.curto : x.curto, ""]; }), S.h, function (v) { S.h = v; });
    var PR = produtos();
    if (!PR.some(function (x) { return x[0] === S.p; })) S.p = PR[0][0];
    grupo("tc-gp", PR, S.p, function (v) { S.p = v; });
    grupo("tc-ge", Object.keys(UNID).map(function (k) { return [k, UNID[k]]; }), S.e, function (v) { S.e = v; S.sel = null; });
    RAIZ.querySelector("#tc-lesm").style.display = S.f === "nmme" && ["rpss", "acerto", "conf"].indexOf(S.p) < 0 ? "" : "none";
    Array.prototype.forEach.call(RAIZ.querySelectorAll("#tc-gh button"), function (b) {
      var x = H.filter(function (y) { return y.id === b.getAttribute("data-v"); })[0]; if (x) b.title = x.nome;
    });
  }
  function hAtual() { return horizontesFonte().filter(function (x) { return x.id === S.h; })[0] || {}; }

  // ---------- mapa
  var CACHE_P = {};
  function pathsUnid(e) {
    if (CACHE_P[e]) return CACHE_P[e];
    var g = GEO[e], nomes = P.nomes[e];
    var por = {}; g.features.forEach(function (f) { por[f.properties.nome] = f; });
    return (CACHE_P[e] = nomes.map(function (n) { return por[n] ? caminho(por[n].geometry) : ""; }));
  }
  var BA_D, UF_D;
  function contornos() {
    if (BA_D) return;
    UF_D = GEO.uf.features.filter(function (f) { return f.properties.nome !== "Bahia"; }).map(function (f) { return caminho(f.geometry); }).join("");
    var ba = GEO.uf.features.filter(function (f) { return f.properties.nome === "Bahia"; })[0];
    BA_D = ba ? caminho(ba.geometry) : GEO.mun.features.map(function (f) { return caminho(f.geometry); }).join("");
  }
  function svgMapa(paraPng) {
    contornos();
    var W = PROJ.W, H = PROJ.H, it = itens(), s = "";
    s += "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 " + W + " " + H + "' role='img' aria-label='" + esc(tituloMapa()) + "'>";
    s += "<defs><clipPath id='tc-clip'><path d='" + BA_D + "'/></clipPath>" +
      "<pattern id='tc-hach' width='6' height='6' patternUnits='userSpaceOnUse' patternTransform='rotate(45)'><rect width='6' height='6' fill='rgba(255,255,255,.55)'/><line x1='0' y1='0' x2='0' y2='6' stroke='rgba(90,90,90,.35)' stroke-width='1.2'/></pattern></defs>";
    s += "<rect width='" + W + "' height='" + H + "' fill='#f4f7fa'/><path d='" + UF_D + "' fill='#e9edf1' stroke='#c3ccd5' stroke-width='.6'/>";
    if (S.e === "px") {
      var G = T.grades[grade()];
      s += "<g clip-path='url(#tc-clip)'>";
      it.forEach(function (k) {
        var r = Math.floor(k / G.nx), c = k % G.nx, la = G.lat0 - r * G.d, lo = G.lon0 + c * G.d;
        var p1 = xy(lo - G.d / 2, la + G.d / 2), p2 = xy(lo + G.d / 2, la - G.d / 2), o = info(k);
        var a = "x='" + p1[0].toFixed(1) + "' y='" + p1[1].toFixed(1) + "' width='" + (p2[0] - p1[0]).toFixed(1) + "' height='" + (p2[1] - p1[1]).toFixed(1) + "'";
        s += "<rect class='px" + (S.sel === k ? " sel" : "") + "' data-i='" + k + "' " + a + " fill='" + o.cor + "'/>";
        if (o.sem) s += "<rect " + a + " fill='url(#tc-hach)' pointer-events='none'/>";
      });
      s += "</g><path d='" + pathsUnid("reg").join("") + "' fill='none' stroke='rgba(40,50,60,.45)' stroke-width='.7' pointer-events='none'/>";
    } else {
      var ps = pathsUnid(S.e);
      it.forEach(function (i) {
        var o = info(i);
        s += "<path class='u" + (S.sel === i ? " sel" : "") + "' data-i='" + i + "' d='" + ps[i] + "' fill='" + o.cor + "'/>";
        if (o.sem) s += "<path d='" + ps[i] + "' fill='url(#tc-hach)' pointer-events='none'/>";
      });
    }
    s += "<path d='" + BA_D + "' fill='none' stroke='#33404d' stroke-width='1.1' pointer-events='none'/>";
    s += "</svg>";
    return s;
  }
  function tituloMapa() {
    var h = hAtual(), PR = produtos().filter(function (x) { return x[0] === S.p; })[0];
    return (S.v === "prate" ? "Chuva" : "Temperatura") + " — " + (PR ? PR[1].toLowerCase() : "") + " — " + (h.nome || "");
  }
  function legenda() {
    var v = S.v, p = S.p, h = "";
    var it = function (c, t) { return "<span><i style='background:" + c + "'></i>" + t + "</span>"; };
    if (p === "tercil") {
      h = "<b>Abaixo do normal:</b>" + PAL[v].b.map(function (c, i) { return it(c, ["40–50%", "50–60%", "60–70%", "≥70%"][i]); }).join("") +
        " <b>Acima do normal:</b>" + PAL[v].a.map(function (c, i) { return it(c, ["40–50%", "50–60%", "60–70%", "≥70%"][i]); }).join("") +
        it(COR_NORMAL, "perto do normal") + it(COR_SEM, "sem tendência (&lt;40%)");
    } else if (p === "pa" || p === "pb") {
      var c = p === "pa" ? PAL[v].a : PAL[v].b;
      h = [33, 45, 55, 65, 80].map(function (x) { return it(x <= 33 ? "#f7f7f7" : rampa(["#f7f7f7"].concat(c), (x - 33.3) / 46.7), (x <= 33 ? "≤33" : x) + "%"); }).join("");
    } else if (p === "an") {
      var lim = v === "prate" ? (S.h.charAt(0) === "t" ? 150 : 60) : 1.5, un = v === "prate" ? " mm" : " °C";
      h = [-1, -0.5, -0.15, 0.15, 0.5, 1].map(function (x) { return it(v === "prate" ? divergente(x * lim, lim, PAL.prate.b, PAL.prate.a) : divergente(x * lim, lim, PAL.tmp2m.b, PAL.tmp2m.a), sinal(x * lim, v === "prate" ? 0 : 1) + un); }).join("");
    } else if (p === "rpss") {
      h = "<b>RPSS:</b>" + SK.map(function (x) { return it(x[1], x[2]); }).join("");
    } else if (p === "conf") {
      h = it("#d9d9d9", "sem sinal confiável (use a média histórica)") + it("#a6dba0", "confiança moderada") + it("#1b7837", "confiança boa");
    } else if (p === "acerto") {
      h = [33, 45, 55, 65].map(function (x) { return it(x <= 33.3 ? "#d9d9d9" : rampa(["#e5f5e0", "#31a354", "#00441b"], (x - 33.3) / 36.7), (x <= 33 ? "≤33 (acaso)" : x) + "%"); }).join("");
    } else if (p === "conc") {
      var tot = modelosVar().length;
      for (var n = 0; n <= tot; n++) h += it(rampa(["#f7f7f7", "#9e9ac8", "#54278f"], n / tot), n + " de " + tot);
    } else if (p === "p0") {
      h = [10, 30, 50, 70, 90].map(function (x) { return it(x >= 50 ? rampa(["#f7f7f7"].concat(PAL[v].a), (x - 50) / 40) : rampa(["#f7f7f7"].concat(PAL[v].b), (50 - x) / 40), x + "%"); }).join("");
    } else if (p === "media") {
      h = "<span style='color:var(--tx2)'>Valor previsto pela média do conjunto (" + (v === "prate" ? "mm no período" : "°C") + ")</span>";
    }
    if (S.f === "nmme" && S.esm && ["rpss", "acerto", "conf"].indexOf(p) < 0) h += "<span><i style='background:repeating-linear-gradient(45deg,#bbb 0 2px,#fff 2px 5px)'></i>sem sinal confiável</span>";
    if (S.f === "nmme" && S.v === "prate" && T.skill_nmme) h += it(COR_SECO, "estação seca");
    if (S.e === "px" && RAIZ.querySelector("#inema-clima svg rect.px[fill='" + COR_ND + "']")) h += it(COR_ND, "sem dado (célula tratada como oceano pelo modelo)");
    return h;
  }
  function desenhar() {
    var box = RAIZ.querySelector("#tc-mapa"), h = hAtual();
    box.innerHTML = svgMapa() + "<div class='tc-tip' id='tc-tip'></div>";
    RAIZ.querySelector("#tc-tmapa").textContent = tituloMapa();
    var F = fonte();
    RAIZ.querySelector("#tc-smapa").textContent = (S.f === "nmme" ? "NMME, rodada de " + mesAno(T.nmme.inicio) + " · média de " + (T.nmme.modelos || []).length + " modelos · células de 1°" : "ECMWF " + (h.tipo === "sem" ? "EC46" : "SEAS5") + " · pontos de 0,5°") +
      " · por " + UNID[S.e].toLowerCase();
    RAIZ.querySelector("#tc-leg").innerHTML = legenda();
    RAIZ.querySelector("#tc-sub").textContent = "Rodada do NMME de " + mesAno(T.nmme && T.nmme.inicio) + " · atualizado em " + new Date(T.gerado.replace("Z", ":00Z")).toLocaleString("pt-BR", { timeZone: "America/Bahia", dateStyle: "short", timeStyle: "short" }) + (T.proxima ? " · próxima rodada por volta de " + T.proxima : "") + " · confiabilidade verificada em " + (T.skill_nmme ? T.skill_nmme.anos : "—");
    RAIZ.querySelector("#tc-fonte").innerHTML = "Fontes: NMME — North American Multi-Model Ensemble (NOAA/CPC: " + esc((T.nmme && T.nmme.modelos || []).join(", ")) +
      "), probabilidades ajustadas pela skill; observações PREC/L e GHCN-CAMS (NOAA) para a verificação; ECMWF SEAS5 e EC46 via Open-Meteo (Source: www.ecmwf.int; sem verificação de skill no painel, pois a API não fornece os hindcasts); malhas IBGE e INEMA. " +
      "Previsões climáticas indicam tendência; não substituem a previsão do tempo nem os avisos da Defesa Civil.";
    var av = RAIZ.querySelector("#tc-acaso"), ca = S.f === "nmme" ? campoAc() : null;
    av.hidden = !(ca && ca.ok === false);
    if (!av.hidden) av.innerHTML = "<b>" + (S.v === "prate" ? "Chuva" : "Temperatura") + " de " + esc(String(h.nome || "").replace(/ \(.*/, "").toLowerCase()) + ": sem sinal confiável.</b> Use a média histórica. Nas previsões feitas desde 1991, " + (ca.n ? "só " + ca.n : "nenhuma") + " das " + ca.de +
      " áreas do estado " + (ca.n > 1 ? "tiveram" : "teve") + " acerto confiável, e a sorte sozinha pode dar até " + ca.lim + ".";
    var svg = box.querySelector("svg"), tip = box.querySelector("#tc-tip");
    svg.addEventListener("mousemove", function (e) {
      var t = e.target.getAttribute && e.target.getAttribute("data-i"); if (t == null) { tip.style.display = "none"; return; }
      var i = +t, o = info(i), r = box.getBoundingClientRect();
      tip.innerHTML = "<b>" + esc(nomeItem(i)) + "</b><br>" + esc(o.txt) + (o.sem ? "<br><span style='opacity:.8'>sem sinal confiável: " + (semCampo() ? "neste período, os acertos do modelo no estado não passam do que a sorte daria" : "nos anos verificados o modelo não superou a média histórica") + "</span>" : "");
      tip.style.display = "block";
      var x = e.clientX - r.left + 14, y = e.clientY - r.top + 14;
      if (x + tip.offsetWidth > r.width) x = e.clientX - r.left - tip.offsetWidth - 10;
      tip.style.left = x + "px"; tip.style.top = y + "px";
    });
    svg.addEventListener("mouseleave", function () { tip.style.display = "none"; });
    svg.addEventListener("click", function (e) { var t = e.target.getAttribute && e.target.getAttribute("data-i"); if (t == null) return; S.sel = +t; desenhar(); });
    resumo(); detalhe(); lista();
  }
  var MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  function mesAno(s) { if (!s) return ""; var p = s.split("-"); return MESES[+p[1] - 1] + "/" + p[0]; }

  // ---------- resumo (estado todo, pela área dos pixels)
  function resumo() {
    var el = RAIZ.querySelector("#tc-resumo");
    if (S.f !== "nmme" || !T.nmme) { el.innerHTML = ""; return; }
    var H = (T.horizontes || []).filter(function (x) { return x.tipo === "mes" || x.id === "t1"; }), fr = P.n.frac;
    el.innerHTML = H.slice(0, 4).map(function (h) {
      var cnt = { b: 0, n: 0, a: 0, s: 0 }, tot = 0, sk = 0, skw = 0;
      var pb = campo("nmme", S.v, h.id, "pb"), pn = campo("nmme", S.v, h.id, "pn"), pa = campo("nmme", S.v, h.id, "pa");
      fr.forEach(function (f, k) {
        if (!f || pb[k] == null) return;
        var c = conf(k, h.id, S.v, "px");
        if (c.n === -1) return;          // estação seca fora da conta
        tot += f;
        var m = Math.max(pb[k], pn[k], pa[k]);
        if (m < 40) cnt.s += f; else if (m === pb[k]) cnt.b += f; else if (m === pa[k]) cnt.a += f; else cnt.n += f;
        if (c.n >= 0) { sk += (c.n > 0 ? 1 : 0) * f; skw += f; }
      });
      if (!tot) return "<div class='tc-kpi' style='--k:#c8bfa8'><small>" + esc(h.tipo === "tri" ? "Trimestre " + h.curto : h.nome) + "</small><strong>Estação seca</strong><em>sem previsão por tercis</em></div>";
      var dom = ["b", "a", "n", "s"].sort(function (x, y) { return cnt[y] - cnt[x]; })[0];
      var txt = { b: S.v === "prate" ? "Abaixo do normal" : "Abaixo do normal", a: "Acima do normal", n: "Perto do normal", s: "Sem tendência definida" }[dom];
      var cor = dom === "b" ? PAL[S.v].b[2] : dom === "a" ? PAL[S.v].a[2] : "#9aa3ad";
      var fc = skw ? sk / skw : 0;
      if (semCampo(S.v, h.id)) return "<div class='tc-kpi' style='--k:#9aa3ad'><small>" + esc(h.tipo === "tri" ? "Trimestre " + h.curto : h.nome) + "</small><strong>Sem sinal confiável</strong><em>use a média histórica: não há prova de que o modelo acerte mais que a sorte neste período</em></div>";
      return "<div class='tc-kpi' style='--k:" + cor + "'><small>" + esc(h.tipo === "tri" ? "Trimestre " + h.curto : h.nome) + "</small><strong>" + txt + "</strong><em>em " + fmt(100 * cnt[dom] / tot) + "% da área · " +
        "sinal confiável em " + fmt(100 * fc) + "% da área</em></div>";
    }).join("");
  }

  // ---------- detalhe do item selecionado
  function detalhe() {
    var el = RAIZ.querySelector("#tc-det");
    if (S.sel == null) {
      el.innerHTML = "<h3>Detalhe</h3><p style='margin:0;color:var(--tx2);font-size:.9em'>Clique num " + (S.e === "px" ? "pixel" : UNID[S.e].toLowerCase()) + " do mapa ou na lista para ver a tendência de todos os períodos, a skill e a comparação entre modelos.</p>";
      return;
    }
    var i = S.sel, v = S.v, un = v === "prate" ? " mm" : " °C", nd = v === "prate" ? 0 : 1;
    var h = "<h3>" + esc(nomeItem(i)) + "</h3><p style='margin:0 0 8px;color:var(--tx2);font-size:.86em'>" + (v === "prate" ? "Chuva" : "Temperatura") + " · " + UNID[S.e] + "</p>";
    if (T.nmme) {
      h += "<table class='tc-t'><thead><tr><th>Período</th><th>Abaixo · normal · acima (NMME)</th><th class='v'>Normal</th><th class='v'>Anomalia</th><th>Confiança</th></tr></thead><tbody>";
      (T.horizontes || []).forEach(function (hz) {
        var pb = val(campo("nmme", v, hz.id, "pb"), i), pn = val(campo("nmme", v, hz.id, "pn"), i), pa = val(campo("nmme", v, hz.id, "pa"), i);
        var an = val(campo("nmme", v, hz.id, "an"), i), rp = sk(i, "rpss", hz.id, v), ac = sk(i, "acerto", hz.id, v), nor = sk(i, "normal", hz.id, v), cf = conf(i, hz.id, v);
        var pct = v === "prate" && nor > 10 && an != null ? " <small style='color:var(--tx2)'>(≈" + fmt(100 * (nor + an) / nor) + "%)</small>" : "";
        var bar = pb == null ? "–" : "<div class='tc-bar' title='abaixo " + fmt(pb) + "% · normal " + fmt(pn) + "% · acima " + fmt(pa) + "%'>" +
          "<i style='width:" + pb + "%;background:" + PAL[v].b[2] + "'>" + fmt(pb) + "</i><i style='width:" + pn + "%;background:#9aa3ad'>" + fmt(pn) + "</i><i style='width:" + pa + "%;background:" + PAL[v].a[2] + "'>" + fmt(pa) + "</i></div>";
        if (cf.n === -1) bar = "<span style='color:var(--tx2);font-size:.9em'>estação seca</span>";
        h += "<tr><td title='" + esc(hz.nome) + "'>" + esc(hz.curto) + "</td><td>" + bar + "</td><td class='v'>" + fmt(nor, nd) + un + "</td><td class='v'>" + sinal(an, nd) + un + pct + "</td><td><span class='tc-skb' style='background:" + cf.c + ";color:" + (cf.n === 2 ? "#fff" : "#1d2733") + "' title='RPSS " + fmt(rp, 2) + " · acerto " + fmt(ac) + "% (acaso 33%)'>" + esc(cf.t) + "</span></td></tr>";
      });
      h += "</tbody></table><p style='margin:6px 0 0;font-size:.78em;color:var(--tx2)'>Normal observada de 1991–2020. Anomalia: diferença em relação à média do próprio modelo. Passe o mouse na confiança para ver o RPSS e o acerto.</p>";
      // modelos individuais no período atual
      var mod = campo("nmme", v, S.h.charAt(0) === "s" ? "m1" : S.h, "mod");
      if (mod) {
        h += "<p style='margin:10px 0 4px;font-size:.86em'><b>Anomalia por modelo</b> (" + esc(hAtual().nome || "") + ")</p><table class='tc-t'><tbody>";
        Object.keys(mod).forEach(function (m) { var x = val(mod[m], i, null, "n"); h += "<tr><td>" + esc(m.replace(/_/g, " ")) + "</td><td class='v'>" + sinal(x, nd) + un + "</td></tr>"; });
        var s5 = T.seas5 && T.seas5.status === "ok" ? val(campo("seas5", v, S.h, "an"), i, null, "s") : null;
        h += "<tr><td>ECMWF SEAS5</td><td class='v'>" + (s5 == null ? "<span style='color:var(--tx2)'>indisponível</span>" : sinal(s5, nd) + un) + "</td></tr></tbody></table>";
      }
    }
    el.innerHTML = h;
  }

  // ---------- lista ordenada
  function lista() {
    var el = RAIZ.querySelector("#tc-rank"), q = (RAIZ.querySelector("#tc-busca").value || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    RAIZ.querySelector("#tc-trank").textContent = (S.e === "px" ? "Pixels" : UNID_PL[S.e].charAt(0).toUpperCase() + UNID_PL[S.e].slice(1)) + " — " + (produtos().filter(function (x) { return x[0] === S.p; })[0] || [0, ""])[1].toLowerCase();
    var arr = itens().map(function (i) {
      var o = info(i), chave = S.p === "tercil" ? Math.max(o.pb || 0, o.pa || 0) * ((o.pb || 0) >= (o.pa || 0) ? -1 : 1) : (o.y != null ? o.y : parseFloat(String(o.txt).replace(/[^\d,.-]/g, "").replace(",", ".")) || 0);
      return { i: i, o: o, k: chave, n: nomeItem(i) };
    }).filter(function (x) { return !q || x.n.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").indexOf(q) >= 0; });
    arr.sort(function (a, b) { return a.k - b.k; });
    el.innerHTML = arr.slice(0, 450).map(function (x) {
      return "<li><button type='button' data-i='" + x.i + "'><i style='display:inline-block;width:14px;height:12px;border-radius:2px;background:" + x.o.cor + ";border:1px solid rgba(0,0,0,.15)'></i><span class='nm'>" + esc(x.n) + "</span><span style='color:var(--tx2);font-size:.9em'>" + esc(x.o.txt) + "</span></button></li>";
    }).join("");
    Array.prototype.forEach.call(el.querySelectorAll("button"), function (b) { b.addEventListener("click", function () { S.sel = +b.getAttribute("data-i"); desenhar(); }); });
  }

  // ---------- exportações
  function baixaCsv() {
    var v = S.v, linhas = [[UNID[S.e], "periodo", "prob_abaixo_%", "prob_normal_%", "prob_acima_%", "anomalia_" + (v === "prate" ? "mm" : "C"), "concordancia_modelos", "rpss", "rpss_significativo", "acerto_%", "normal_1991_2020", "estacao_seca"].join(";")];
    itens().forEach(function (i) {
      (T.horizontes || []).forEach(function (hz) {
        var f = function (c) { var x = val(campo("nmme", v, hz.id, c), i); return x == null ? "" : String(Math.round(x * 10) / 10).replace(".", ","); };
        var s = function (c) { var x = sk(i, c, hz.id, v); return x == null ? "" : String(Math.round(x * 100) / 100).replace(".", ","); };
        linhas.push(['"' + nomeItem(i).replace(/"/g, "'") + '"', hz.nome, f("pb"), f("pn"), f("pa"), f("an"), f("conc"), s("rpss"), s("sig"), s("acerto"), s("normal"), s("seco")].join(";"));
      });
    });
    var blob = new Blob(["﻿" + linhas.join("\r\n")], { type: "text/csv;charset=utf-8" }), a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "tendencia_" + (v === "prate" ? "chuva" : "temperatura") + "_" + UNID[S.e].toLowerCase() + "_" + (T.nmme ? T.nmme.inicio : "") + ".csv";
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function baixaPng() {
    var bt = RAIZ.querySelector("#tc-png"); bt.disabled = true; bt.textContent = "Preparando…";
    var W = 1400, M = 40, mw = W - 2 * M, mh = Math.round(mw * PROJ.H / PROJ.W), TOP = 118, F = "'Segoe UI', Roboto, Arial, sans-serif";
    var svg = svgMapa(true).replace("<svg ", "<svg width='" + mw + "' height='" + mh + "' ");
    svg = svg.replace(/class='u( sel)?'/g, "stroke='#fff' stroke-width='.5'").replace(/class='px( sel)?'/g, "stroke='rgba(255,255,255,.7)' stroke-width='.4'");
    var leg = Array.prototype.map.call(RAIZ.querySelectorAll("#tc-leg > span, #tc-leg > b"), function (s) {
      if (s.tagName === "B") return [null, s.textContent.trim(), false, true];
      var i = s.querySelector("i"); return [i ? getComputedStyle(i).backgroundColor : "#fff", s.textContent.trim(), i && i.style.background.indexOf("gradient") >= 0];
    });
    var larg = function (g, x) { g.font = (x[3] ? "bold " : "") + "21px " + F; return (x[3] ? 0 : 32) + g.measureText(x[1]).width + (x[3] ? 10 : 22); };
    var im = new Image(), fim = function () { bt.disabled = false; bt.textContent = "Baixar mapa (PNG)"; };
    im.onerror = function () { fim(); alert("Não foi possível gerar a imagem do mapa."); };
    im.onload = function () {
      var cv = document.createElement("canvas"), g = cv.getContext("2d");
      g.font = "21px " + F;
      var ls = [], cur = [], lw = 0;
      leg.forEach(function (x) { var w = larg(g, x); if (cur.length && lw + w > mw) { ls.push([cur, lw]); cur = []; lw = 0; } cur.push(x); lw += w; });
      if (cur.length) ls.push([cur, lw]);
      g.font = "17px " + F;
      var rod = [], pal = RAIZ.querySelector("#tc-fonte").textContent.split(" "), l0 = "";
      pal.forEach(function (w) { var t = l0 ? l0 + " " + w : w; if (l0 && g.measureText(t).width > mw) { rod.push(l0); l0 = w; } else l0 = t; }); if (l0) rod.push(l0);
      var H = TOP + mh + 24 + ls.length * 34 + 20 + rod.length * 24 + 16;
      cv.width = W; cv.height = H; g = cv.getContext("2d");
      g.fillStyle = "#fff"; g.fillRect(0, 0, W, H);
      var tit = tituloMapa(), ts = 34; g.fillStyle = "#1d2733";
      do { g.font = "bold " + ts + "px " + F; ts--; } while (g.measureText(tit).width > mw && ts > 18);
      g.fillText(tit, M, 52);
      g.font = "21px " + F; g.fillStyle = "#5b6773"; g.fillText(RAIZ.querySelector("#tc-smapa").textContent + " · INEMA", M, 90);
      g.drawImage(im, M, TOP, mw, mh);
      var y = TOP + mh + 38;
      ls.forEach(function (ln) {
        var x = M + (mw - ln[1]) / 2;
        ln[0].forEach(function (it) {
          if (it[3]) { g.fillStyle = "#5b6773"; g.font = "bold 21px " + F; g.fillText(it[1], x, y); x += larg(g, it); return; }
          if (it[2]) { g.fillStyle = "#fff"; g.fillRect(x, y - 17, 24, 18); g.strokeStyle = "#999"; for (var q = -18; q < 24; q += 5) { g.beginPath(); g.moveTo(x + q, y + 1); g.lineTo(x + q + 18, y - 17); g.stroke(); } }
          else { g.fillStyle = it[0]; g.fillRect(x, y - 17, 24, 18); }
          g.strokeStyle = "rgba(0,0,0,.3)"; g.strokeRect(x + .5, y - 16.5, 23, 17);
          g.fillStyle = "#1d2733"; g.font = "21px " + F; g.fillText(it[1], x + 32, y); x += 32 + g.measureText(it[1]).width + 22;
        });
        y += 34;
      });
      g.font = "17px " + F; g.fillStyle = "#5b6773";
      rod.forEach(function (t, k) { g.fillText(t, M, H - 16 - (rod.length - 1 - k) * 24); });
      cv.toBlob(function (b) {
        fim(); if (!b) return;
        var a = document.createElement("a"); a.href = URL.createObjectURL(b);
        a.download = "tendencia_" + (S.v === "prate" ? "chuva" : "temperatura") + "_" + S.p + "_" + S.h + "_" + S.e + ".png";
        document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      }, "image/png");
    };
    im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }
})();
