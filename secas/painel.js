/* Painel Monitor de Secas — INEMA / Meteorologia
   Dados: secas/secas.json (robô mensal: mapas do Monitor de Secas do Brasil/ANA cruzados com municípios, territórios de
   identidade e RPGA) e secas/mapas/AAAA-MM.json (traçado original de cada mês, recortado na Bahia).
   Malhas: estacoes/camadas/{municipios,territorios,rpga}.json. Tudo servido pelo jsDelivr (única origem liberada pelo CSP).
   Índice de severidade e cobertura da seca (DSCI, como no U.S. Drought Monitor): 1·S0 + 2·S1 + 3·S2 + 4·S3 + 5·S4,
   com o % da área em cada categoria (0 = sem seca; 500 = toda a área em seca excepcional). */
(function () {
  "use strict";
  var REPO = "aldirioalmeida-cpu/previsao-municipios-ba";
  var BASE = window.INEMA_MS_BASE || ("https://cdn.jsdelivr.net/gh/" + REPO + "@main/");

  // dados (comum/inema.js): versão atual pelo info.json do ramo de dados de cada robô e malha única dos municípios.
  // Sem a biblioteca na página, lê do ramo principal, como antes.
  function dadosJ(ramo, arq) { return window.INEMA ? INEMA.dados(ramo, arq) : json(BASE.replace("@main/", "@" + ramo + "/") + arq); }   // reserva sem o script comum: os dados ficam no ramo do robô (não no main desde 08/12/2026)
  function munJ() { return window.INEMA ? INEMA.municipios() : json(BASE + "estacoes/camadas/municipios.json"); }
  var BSECAS = BASE;   // base do ramo dados-secas (secas.json e os traçados mensais), resolvida na primeira carga
  function baseSecas() { return (window.INEMA ? INEMA.base("dados-secas") : Promise.resolve(BASE.replace("@main/", "@dados-secas/"))).then(function (b) { BSECAS = b; return b; }); }
  function munGeoJ() { return window.INEMA ? INEMA.municipiosGeo() : json(BASE + "extremos/municipios_ba.geojson"); }
  var RAIZ = document.getElementById("inema-secas");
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
  })("inema-secas", true);
  if (!RAIZ) return;

  // categorias do Monitor de Secas (cores da legenda oficial)
  var CAT = [
    { k: -1, s: "Sem seca", c: "#f3f3f3", t: "#1d2733" },
    { k: 0, s: "S0 Fraca", c: "#ffff00", t: "#1d2733" },
    { k: 1, s: "S1 Moderada", c: "#fcd37f", t: "#1d2733" },
    { k: 2, s: "S2 Grave", c: "#ffaa00", t: "#1d2733" },
    { k: 3, s: "S3 Extrema", c: "#e60000", t: "#fff" },
    { k: 4, s: "S4 Excepcional", c: "#730000", t: "#fff" }
  ];
  function cat(k) { return CAT[(k == null ? -1 : k) + 1]; }
  // faixas do DSCI (0–500): cada 100 pontos equivale a toda a área uma categoria acima
  var FX = [[0, "#f3f3f3", "0 (sem seca)"], [100, "#fff59d", "1 – 100"], [200, "#fcd37f", "101 – 200"], [300, "#ffaa00", "201 – 300"], [400, "#e60000", "301 – 400"], [500, "#730000", "401 – 500"]];
  function corDsci(v) { if (v == null) return "#d9dee4"; if (v <= 0) return FX[0][1]; for (var j = 1; j < FX.length; j++) if (v <= FX[j][0]) return FX[j][1]; return FX[5][1]; }
  function corVar(d) { return d == null ? "#d9dee4" : d >= 50 ? "#b30000" : d >= 10 ? "#ff8c42" : d > -10 ? "#f3f3f3" : d > -50 ? "#9fd6a4" : "#2e8b57"; }
  var TIPOS = { mun: { s: "Municípios", um: "município", arq: "municipios" }, ter: { s: "Territórios de Identidade", um: "território", arq: "territorios" }, rpga: { s: "RPGA", um: "RPGA", arq: "rpga" } };
  var MODOS = { pior: "Pior categoria de seca", dsci: "Índice de severidade e cobertura da seca (DSCI)", "var": "Mudança do DSCI em relação ao mês anterior", orig: "Traçado original do Monitor de Secas" };
  var MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  var MC = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  function nomeMes(m, curto) { var a = +m.slice(0, 4), i = +m.slice(5) - 1; return curto ? MC[i] + "/" + String(a).slice(2) : MESES[i] + " de " + a; }
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function norm(s) { return String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); }
  // a malha (IBGE) e o Monitor escrevem alguns nomes de forma diferente (Itaeté/Itaetê, Pau Brasil/Pau-Brasil,
  // Ibirapuã/Ibirapoã, Lafaiete/Lafayette Coutinho, Dias d'Ávila/D'Ávila): compara sem acento, hífen e apóstrofo
  var ALIAS_N = { ibirapoa: "ibirapua", lafayettecoutinho: "lafaietecoutinho" };
  function chaveN(n) { var c = norm(n).replace(/[^a-z]/g, ""); return ALIAS_N[c] || c; }
  function json(u) { return fetch(u, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(r.status + " em " + u.split("/").pop()); return r.json(); }); }
  function carregaScript(u) { return new Promise(function (ok, erro) { var s = document.createElement("script"); s.src = u; s.onload = ok; s.onerror = function () { erro(new Error("não carregou " + u)); }; document.head.appendChild(s); }); }
  function carregaCss(u) { var l = document.createElement("link"); l.rel = "stylesheet"; l.href = u; document.head.appendChild(l); }
  function n0(v) { return v == null ? "–" : String(v); }

  var CSS = "#inema-secas{--az:#0b4f8a;--az2:#e8f0f8;--tx:#1d2733;--tx2:#5b6773;--ln:#d7dee6;--bg:#fff;color-scheme:light;font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:var(--tx);max-width:1400px;margin:0 auto;line-height:1.45}" +
    "#inema-secas *{box-sizing:border-box}#inema-secas [hidden]{display:none!important}#inema-secas h2{font-size:1.45rem;margin:0 0 .2rem;color:var(--az)}#inema-secas h3{font-size:1.05rem;margin:0 0 .5rem}" +
    ".ms-nav{display:flex;flex-wrap:wrap;gap:.3rem 1rem;font-size:.85rem;margin:.3rem 0 .6rem}.ms-nav a{color:var(--az)}.ms-atual{font-size:.85rem;color:var(--tx2);margin:0 0 .8rem}" +
    ".ms-aviso{background:#fff4e5;color:#7a4b00;border-radius:10px;padding:.7rem 1rem;margin:0 0 1rem;font-size:.88rem}" +
    ".ms-barra{position:sticky;top:var(--ms-topo,0px);z-index:30;background:#fff;border-bottom:1px solid var(--ln);padding:.5rem 0;margin:0 0 1rem;display:flex;flex-wrap:wrap;gap:.6rem 1.2rem;align-items:center}" +
    ".ms-rot{white-space:nowrap;font-size:.74rem;font-weight:600;letter-spacing:.03em;color:var(--tx2);text-transform:uppercase;margin:0 .3rem 0 0}" +
    ".ms-mes{display:flex;align-items:center;gap:.35rem}.ms-mes select{font:inherit;font-size:.92rem;padding:.35rem .5rem;border:1px solid var(--ln);border-radius:8px;background:#fff;color:var(--tx)}" +
    ".ms-grp{display:flex;align-items:center;flex-wrap:wrap;gap:.3rem}" +
    ".ms-bt,.ms-chips button{font:inherit;font-size:.88rem;border:1px solid var(--ln);background:#fff;color:var(--tx);border-radius:999px;padding:.38rem .75rem;cursor:pointer;min-height:34px}" +
    ".ms-bt:hover,.ms-chips button:hover{border-color:var(--az)}.ms-chips{display:flex;flex-wrap:wrap;gap:.35rem}.ms-chips button[aria-pressed=true]{background:var(--az);border-color:var(--az);color:#fff}" +
    ".ms-grade{display:grid;grid-template-columns:minmax(0,1fr) 380px;gap:1rem;align-items:start}" +
    ".ms-mapa{position:relative;border:1px solid var(--ln);border-radius:12px;overflow:hidden;background:#eef3f7}#ms-map{height:640px}" +
    ".ms-tit{position:absolute;left:54px;top:10px;z-index:500;background:rgba(255,255,255,.94);border-radius:8px;padding:.4rem .65rem;font-size:.86rem;box-shadow:0 1px 4px rgba(0,0,0,.15);max-width:calc(100% - 70px)}" +
    ".ms-leg{position:absolute;left:10px;bottom:12px;z-index:500;background:rgba(255,255,255,.95);border-radius:8px;padding:.45rem .6rem;font-size:.78rem;box-shadow:0 1px 4px rgba(0,0,0,.15)}.ms-leg div{display:flex;align-items:center;gap:.4rem;margin:.1rem 0}.ms-leg i{width:16px;height:12px;border-radius:3px;border:1px solid rgba(0,0,0,.25);display:inline-block}.ms-leg b{display:block;margin:0 0 .15rem}" +
    ".ms-ctl{background:#fff;border-radius:4px;box-shadow:0 1px 5px rgba(0,0,0,.25)}.ms-ctl a{display:block;width:34px;height:34px;line-height:34px;text-align:center;font-size:18px;font-weight:700;color:#1d2733;text-decoration:none}" +
    ".ms-lado{display:flex;flex-direction:column;gap:1rem;min-width:0}.ms-box{border:1px solid var(--ln);border-radius:12px;padding:.85rem 1rem;background:#fff;min-width:0}" +
    ".ms-cont{display:grid;grid-template-columns:repeat(3,1fr);gap:.35rem}.ms-cont div{border-radius:8px;padding:.35rem .45rem;text-align:center}.ms-cont b{display:block;font-size:1.25rem;line-height:1.1}.ms-cont span{font-size:.7rem}" +
    ".ms-pilha{display:flex;height:18px;border-radius:5px;overflow:hidden;border:1px solid var(--ln);margin:.35rem 0}.ms-pilha i{display:block;height:100%}" +
    ".ms-nota{font-size:.8rem;color:var(--tx2);margin:.4rem 0 0}.ms-x{float:right;border:0;background:none;font-size:1.25rem;cursor:pointer;color:var(--tx2);min-width:30px;min-height:30px}" +
    ".ms-num{display:flex;gap:.6rem;flex-wrap:wrap;margin:.4rem 0}.ms-num div{flex:1;min-width:100px;background:var(--az2);border-radius:8px;padding:.4rem .6rem}.ms-num b{display:block;font-size:1.35rem;line-height:1.1}.ms-num span{font-size:.72rem;color:var(--tx2)}" +
    ".ms-busca{position:relative}.ms-busca input{width:100%;font:inherit;font-size:.9rem;border:1px solid var(--ln);border-radius:8px;padding:.45rem .6rem}" +
    ".ms-sug{position:absolute;left:0;right:0;top:100%;z-index:900;background:#fff;border:1px solid var(--ln);border-radius:8px;box-shadow:0 4px 12px rgba(0,0,0,.12);max-height:260px;overflow:auto}.ms-sug button{display:block;width:100%;text-align:left;border:0;background:none;padding:.4rem .6rem;font:inherit;font-size:.88rem;cursor:pointer}.ms-sug button:hover{background:var(--az2)}" +
    ".ms-acum{width:100%;border-collapse:collapse;font-size:.8rem;margin:.4rem 0;font-variant-numeric:tabular-nums}.ms-acum th,.ms-acum td{padding:.2rem .3rem;text-align:center;border:1px solid #eef1f4}.ms-acum th{font-weight:600}" +
    ".ms-sec{margin-top:1.1rem}.ms-acoes{display:flex;flex-wrap:wrap;gap:.5rem;align-items:center;justify-content:space-between;margin:0 0 .6rem}" +
    ".ms-acoes select,.ms-acoes input{font:inherit;font-size:.88rem;border:1px solid var(--ln);border-radius:8px;padding:.35rem .5rem;background:#fff;max-width:220px}" +
    ".ms-tabw{max-height:560px;overflow:auto;border:1px solid var(--ln);border-radius:10px}" +
    ".ms-tab{border-collapse:separate;border-spacing:0;width:100%;font-size:.85rem;font-variant-numeric:tabular-nums}.ms-tab th{position:sticky;top:0;background:var(--az);color:#fff;font-weight:600;padding:.4rem .45rem;text-align:right;white-space:nowrap;cursor:pointer;z-index:2}" +
    ".ms-tab th:first-child,.ms-tab td:first-child{text-align:left;position:sticky;left:0;z-index:1}.ms-tab td:first-child{background:#fff}.ms-tab th:first-child{z-index:3}.ms-tab td{padding:.32rem .45rem;border-bottom:1px solid #eef1f4;text-align:right;white-space:nowrap}.ms-tab tr:hover td{background:var(--az2);cursor:pointer}" +
    ".ms-tab .ch{display:inline-block;border-radius:5px;padding:.05rem .4rem;font-size:.76rem;font-weight:600}.ms-tab .ds{display:inline-block;min-width:2.6rem;border-radius:5px;padding:.05rem .35rem;font-weight:700;text-align:center}" +
    ".ms-exp{display:flex;flex-wrap:wrap;gap:.4rem;align-items:center;margin:.6rem 0 0}.ms-exp .ms-bt{font-size:.84rem}.ms-exp .ms-bt[disabled]{opacity:.55;cursor:wait}" +
    ".ms-sobre{margin-top:1rem}.ms-sobre summary{cursor:pointer;font-weight:600;color:var(--az)}.ms-sobre p{font-size:.9rem}" +
    ".ms-erro{background:#fdecea;color:#8a1c12;border-radius:6px;padding:.8rem 1rem}.ms-status{background:var(--az2);border-radius:6px;padding:.8rem 1rem}" +
    "#inema-secas button:focus-visible,#inema-secas select:focus-visible,#inema-secas input:focus-visible,#inema-secas a:focus-visible{outline:3px solid #f2b705;outline-offset:2px}" +
    "@media(max-width:1000px){.ms-grade{grid-template-columns:1fr}#ms-map{height:480px}}" +
    "@media(max-width:600px){#ms-map{height:400px}.ms-tit{font-size:.76rem;left:50px}.ms-barra{gap:.4rem .8rem}.ms-chips button,.ms-bt{padding:.32rem .6rem;font-size:.84rem}}";
  var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);

  RAIZ.innerHTML = "<h2>Monitor de Secas — Bahia</h2>" +
    "<p class='ms-atual' id='ms-atual'>Carregando…</p>" +
    "<div class='ms-aviso' role='note'><b>Fonte: Monitor de Secas do Brasil</b> (ANA, com instituições estaduais e federais, incluindo o INEMA). O mapa mensal é feito por consenso entre os especialistas e retrata a seca no último dia de cada mês, com base em indicadores de chuva, umidade do solo, vegetação e reservatórios. Os valores por município, território de identidade e RPGA são calculados pelo INEMA cruzando o mapa oficial com cada área.</div>" +
    "<div class='ms-barra' id='ms-barra'><div class='ms-mes'><span class='ms-rot'>Mês</span><button type='button' class='ms-bt' id='ms-ant' aria-label='Mês anterior'>‹</button><select id='ms-sel' aria-label='Mês do mapa'></select><button type='button' class='ms-bt' id='ms-prox' aria-label='Próximo mês'>›</button><button type='button' class='ms-bt' id='ms-play' title='Animar a sequência de mapas'>▶ Animar</button></div>" +
    "<div class='ms-grp'><span class='ms-rot'>Mapa</span><span class='ms-chips' id='ms-modo'><button type='button' data-m='orig' aria-pressed='false'>Traçado original</button><button type='button' data-m='pior' aria-pressed='true'>Pior categoria</button><button type='button' data-m='dsci' aria-pressed='false'>Índice DSCI</button><button type='button' data-m='var' aria-pressed='false'>Mudança no mês</button></span></div>" +
    "<div class='ms-grp'><span class='ms-rot'>Por</span><span class='ms-chips' id='ms-tipo'><button type='button' data-t='mun' aria-pressed='true'>Município</button><button type='button' data-t='ter' aria-pressed='false'>Território</button><button type='button' data-t='rpga' aria-pressed='false'>RPGA</button></span></div></div>" +
    "<div class='ms-grade'><div style='min-width:0'><div class='ms-mapa'><div id='ms-map' role='region' aria-label='Mapa do Monitor de Secas'></div><div class='ms-tit' id='ms-tit'></div><div class='ms-leg' id='ms-leg'></div></div>" +
    "<div class='ms-exp'><span class='ms-rot'>Exportar</span><button type='button' class='ms-bt' id='ms-png' title='Figura do mapa como está na tela (modo, mês e divisão escolhidos)'>🖼 Imagem do mapa (PNG)</button><button type='button' class='ms-bt' id='ms-gj' title='Camada vetorial com os valores do mês, para abrir no QGIS'>🗺 Arquivo para QGIS</button><button type='button' class='ms-bt' id='ms-gjo' title='Polígonos oficiais do mês (traçado original), recortados na Bahia'>🗺 Traçado original para QGIS</button><button type='button' class='ms-bt' id='ms-xls' title='Planilha do mês com a classificação dos municípios, territórios e RPGA'>📊 Planilha categorizada (Excel)</button><span class='ms-nota' id='ms-exp-msg' style='margin:0'></span></div></div>" +
    "<div class='ms-lado'><div class='ms-box'><div class='ms-busca'><input type='search' id='ms-busca' placeholder='Procurar município…' aria-label='Procurar' autocomplete='off'><div class='ms-sug' id='ms-sug' hidden></div></div></div>" +
    "<div class='ms-box' id='ms-ficha' hidden></div><div class='ms-box' id='ms-resumo'></div></div></div>" +
    "<div class='ms-sec ms-box'><h3>Bahia — área em cada categoria e índice DSCI ao longo do tempo</h3><div id='ms-graf'></div><div id='ms-graf2' style='margin-top:.6rem'></div><p class='ms-nota'>Em cima, % da área do estado em cada categoria (ANA); embaixo, o índice DSCI do estado (0 a 500). Clique num dos gráficos para ver o mês no mapa.</p></div>" +
    "<div class='ms-sec ms-box'><div class='ms-acoes'><h3 style='margin:0' id='ms-t-tit'>Municípios</h3><span style='display:flex;gap:.4rem;flex-wrap:wrap'><select id='ms-f-ter' aria-label='Território de identidade'><option value=''>Todos os territórios</option></select><select id='ms-f-rpga' aria-label='RPGA'><option value=''>Todas as RPGA</option></select><button type='button' class='ms-bt' id='ms-csv'>⤓ CSV do mês</button><button type='button' class='ms-bt' id='ms-csv2'>⤓ CSV histórico</button></span></div>" +
    "<div class='ms-tabw'><table class='ms-tab' id='ms-tab'><thead></thead><tbody></tbody></table></div><p class='ms-nota' id='ms-t-nota'></p></div>" +
    "<details class='ms-sobre'><summary>Sobre o Monitor de Secas, o índice DSCI e o cálculo por área</summary><div id='ms-sobre'></div></details>";
  $("ms-map").innerHTML = "<div class='ms-status' style='margin:1rem'>Carregando mapa e dados…</div>";

  var D, L, mapa, rend, GEO = {}, CAMADA = {}, ORIG = null, ORIGC = {}, S = { i: null, modo: "pior", tipo: "mun", sel: null, ord: { k: "dsci", desc: true }, fter: "", frpga: "" }, BA = [[-18.4, -46.7], [-8.5, -37.3]], anima = null;
  try {
    var q = new URLSearchParams(location.search);
    if (TIPOS[q.get("por")]) S.tipo = q.get("por");
    S.selNome = q.get("area") || q.get("municipio");
    if (/^\d{4}-\d{2}$/.test(q.get("mes") || "")) S.mesUrl = q.get("mes");
    var mq = q.get("mapa"); if (mq === "area") mq = "dsci"; if (MODOS[mq]) S.modo = mq;
  } catch (e) { /* ignora */ }

  carregaCss("https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css");
  json(window.INEMA_MS_POP || BASE + "secas/populacao.json").then(function (j) { POP = j.pop; if (D && S.i != null) { resumo(); ficha(); } }).catch(function () { /* sem o arquivo, o painel segue sem a população */ });
  Promise.all([carregaScript("https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js"), baseSecas().then(function (b) { return json(b + "secas/secas.json"); }), geo("mun")])
    .then(function (r) { D = r[1]; L = window.L; prepara(); })
    .catch(function (e) { $("ms-map").innerHTML = "<div class='ms-erro' style='margin:1rem'>Não foi possível carregar os dados (" + esc(e.message) + "). Tente recarregar a página.</div>"; $("ms-atual").textContent = ""; });

  function geo(t) { if (!GEO[t]) GEO[t] = TIPOS[t].arq === "municipios" ? munJ() : json(BASE + "estacoes/camadas/" + TIPOS[t].arq + ".json"); return GEO[t]; }

  // ---------- acesso aos dados ----------
  function tem(i) { return !!D.pior[i]; }   // meses em que o arquivo da ANA não permitiu o cálculo por área
  function nomes(t) { t = t || S.tipo; return t === "mun" ? D.municipios.map(function (m) { return m.n; }) : (D.unid && D.unid[t] ? D.unid[t].nomes : []); }
  function pct(i, k, t) { t = t || S.tipo; if (!tem(i)) return null; if (t === "mun") return D.pct[i][k]; var u = D.unid && D.unid[t]; return u && u.pct[i] ? u.pct[i][k] : null; }
  function dsci(p) { if (!p) return null; var s = 0; for (var j = 1; j < 6; j++) s += j * p[j]; return Math.round(s); }
  function piorDe(p) { if (!p) return null; for (var j = 5; j >= 1; j--) if (p[j] > 0) return j - 1; return -1; }
  function pior(i, k, t) { t = t || S.tipo; if (!tem(i)) return null; return t === "mun" ? D.pior[i][k] : piorDe(pct(i, k, t)); }
  function acum(p, j) { var s = 0; for (var q = j; q < 6; q++) s += p[q]; return s; }   // % da área em Sj-1 ou pior
  function dsciEst(i) { var e = D.estado[i]; return e ? Math.round(e.reduce(function (s, v, j) { return s + j * v; }, 0)) : null; }
  function serie(k, t) { return D.meses.map(function (_, i) { return dsci(pct(i, k, t)); }); }
  // meses seguidos com seca (DSCI > 0) até o mês i; mês sem dado no meio não interrompe
  function seguidos(k, i) { var n = 0; for (var j = i; j >= 0; j--) { if (!tem(j)) continue; var v = dsci(pct(j, k)); if (!v) break; n++; } return n; }

  function prepara() {
    var n = D.meses.length;
    S.i = n - 1;
    if (S.mesUrl) D.meses.forEach(function (m, i) { if (m.m === S.mesUrl) S.i = i; });
    var ult = D.meses[n - 1];
    $("ms-atual").innerHTML = "Mapa mais recente: <b>" + nomeMes(ult.m) + "</b>" + (ult.pub ? " (publicado pela ANA em " + ult.pub.split("-").reverse().join("/") + ")" : "") + " · histórico desde " + nomeMes(D.meses[0].m) + " · " + D.municipios.length + " municípios, 27 territórios de identidade e 25 RPGA";
    $("ms-sel").innerHTML = D.meses.map(function (m, i) { return "<option value='" + i + "'>" + nomeMes(m.m) + "</option>"; }).reverse().join("");
    var ters = {}, rpgas = {}; D.municipios.forEach(function (m) { ters[m.ter] = 1; if (m.rpga) rpgas[m.rpga] = 1; });
    $("ms-f-ter").innerHTML += Object.keys(ters).sort(cmp).map(function (r) { return "<option>" + esc(r) + "</option>"; }).join("");
    $("ms-f-rpga").innerHTML += Object.keys(rpgas).sort(cmp).map(function (r) { return "<option>" + esc(r) + "</option>"; }).join("");
    montaMapa(); controles(); grafico(); sobre();
    trocaTipo(S.tipo, true);
    topo(); window.addEventListener("resize", topo);
  }
  function cmp(a, b) { return a.localeCompare(b, "pt-BR"); }
  function topo() {   // barras fixas do portal (ex.: barra de administração) ficam acima da barra de mês
    var h = 0; Array.prototype.forEach.call(document.querySelectorAll("body *"), function (e) { if (e.offsetHeight < 20 || e.offsetHeight > 200) return; if (getComputedStyle(e).position !== "fixed") return; var r = e.getBoundingClientRect(); if (r.top <= 1 && r.bottom > h && r.width > innerWidth / 2) h = r.bottom; });
    RAIZ.style.setProperty("--ms-topo", Math.round(h) + "px");
  }

  // ---------- mapa ----------
  function ll(anel) { return anel.map(function (p) { return [p[1], p[0]]; }); }
  function montaMapa() {
    $("ms-map").innerHTML = "";
    mapa = L.map("ms-map", { preferCanvas: true, zoomSnap: .25, zoomDelta: .5, wheelPxPerZoomLevel: 160, minZoom: 5, maxZoom: 11 }).fitBounds(BA);
    L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}", { maxZoom: 16, attribution: "Mapa base © Esri · Monitor de Secas: ANA" }).addTo(mapa);
    var Rec = L.Control.extend({ options: { position: "topleft" }, onAdd: function () {
      var d = L.DomUtil.create("div", "leaflet-bar ms-ctl"); d.innerHTML = "<a href='#' role='button' title='Recentralizar o mapa' aria-label='Recentralizar o mapa'>⌖</a>";
      L.DomEvent.disableClickPropagation(d); d.firstChild.onclick = function (ev) { ev.preventDefault(); mapa.fitBounds(BA); }; return d; } });
    mapa.addControl(new Rec());
    mapa.on("click", function (ev) { if (S.sel != null && !(ev.originalEvent && ev.originalEvent.__lugar)) { S.sel = null; desenha(); } });   // toque fora da Bahia desmarca
    mapa.createPane("orig"); mapa.getPane("orig").style.zIndex = 390; mapa.getPane("orig").style.pointerEvents = "none";
    rend = L.canvas({ padding: .3 });
    ORIG = L.layerGroup().addTo(mapa);
    setTimeout(function () { mapa.invalidateSize(); mapa.fitBounds(BA); }, 300);
  }
  function camada(t) {
    if (CAMADA[t]) return Promise.resolve(CAMADA[t]);
    return geo(t).then(function (G) {
      var ix = idx(t), lst = [];
      G.f.forEach(function (f) {
        var k = ix[chaveN(f.n)]; if (k == null) { if (window.console) console.warn("Monitor de Secas: sem dado para", f.n); return; }
        var p = L.polygon(f.g.map(ll), { renderer: rend, weight: .5, color: "#8a96a3", fillOpacity: .9 });
        p.on("click", function (ev) { if (ev && ev.originalEvent) ev.originalEvent.__lugar = 1; escolhe(k, false); });
        p.on("mouseover", function () { p.setStyle({ weight: 2, color: "#1d2733" }); p.bindTooltip(dica(k), { sticky: true, opacity: .95 }).openTooltip(); });
        p.on("mouseout", function () { estilo(k); });
        lst[k] = p;
      });
      CAMADA[t] = lst; return lst;
    });
  }
  function trocaTipo(t, inicio) {
    var antes = S.tipo; S.tipo = t;
    if (!inicio || S.selNome == null) S.sel = null;
    camada(t).then(function (lst) {
      Object.keys(CAMADA).forEach(function (x) { if (x !== t) CAMADA[x].forEach(function (p) { if (p && mapa.hasLayer(p)) mapa.removeLayer(p); }); });
      lst.forEach(function (p) { if (p && !mapa.hasLayer(p)) p.addTo(mapa); });
      if (inicio && S.selNome) { nomes(t).forEach(function (n, k) { if (norm(n) === norm(S.selNome)) S.sel = k; }); S.selNome = null; }
      $("ms-busca").placeholder = "Procurar " + TIPOS[t].um + "…";
      $("ms-f-ter").hidden = $("ms-f-rpga").hidden = t !== "mun";
      if (antes !== t) S.ord = { k: "dsci", desc: true };
      desenha();
    }).catch(function (e) { $("ms-tit").innerHTML = "<span style='color:#8a1c12'>Não foi possível carregar a malha (" + esc(e.message) + ").</span>"; });
  }
  function dica(k) {
    var i = S.i, n = nomes()[k];
    if (!tem(i)) return "<b>" + esc(n) + "</b><br>sem dado por área neste mês";
    var p = pct(i, k), w = pior(i, k), v = dsci(p);
    return "<b>" + esc(n) + "</b><br>" + cat(w).s + "<br><span style='font-size:.8rem'>DSCI " + v + " · área com seca: " + (100 - p[0]) + "%" + (S.modo === "var" && i > 0 && tem(i - 1) ? " · mudança " + sinal(v - dsci(pct(i - 1, k))) : "") + "</span>";
  }
  function sinal(d) { return d > 0 ? "+" + d : String(d); }
  function valorMapa(k) {
    var i = S.i;
    if (S.modo === "dsci") return dsci(pct(i, k));
    if (S.modo === "var") return i > 0 && tem(i - 1) ? dsci(pct(i, k)) - dsci(pct(i - 1, k)) : null;
    return pior(i, k);
  }
  function estilo(k) {
    var p = CAMADA[S.tipo] && CAMADA[S.tipo][k]; if (!p) return;
    var selec = k === S.sel, borda = { weight: selec ? 3 : (S.modo === "orig" ? .6 : .5), color: selec ? "#0b4f8a" : (S.modo === "orig" ? "#55606b" : "#8a96a3") };
    if (S.modo === "orig") { p.setStyle(L.extend({ fillOpacity: 0, opacity: S.tipo === "mun" ? .55 : .9 }, borda)); return; }
    if (!tem(S.i)) { p.setStyle(L.extend({ fillColor: "#d9dee4", fillOpacity: .9, opacity: 1 }, borda)); return; }
    var v = valorMapa(k), cor = S.modo === "dsci" ? corDsci(v) : S.modo === "var" ? corVar(v) : cat(v).c;
    p.setStyle(L.extend({ fillColor: cor, fillOpacity: .9, opacity: 1 }, borda));
  }
  function original() {
    ORIG.clearLayers();
    if (S.modo !== "orig") return;
    var m = D.meses[S.i];
    if (!m.mapa) { $("ms-tit").innerHTML += "<br><span style='color:#9a4a00'>Traçado não disponível neste mês" + (m.obs ? " (" + esc(m.obs) + ")" : "") + ".</span>"; return; }
    var pede = ORIGC[m.m] || (ORIGC[m.m] = json(BSECAS + "secas/mapas/" + m.m + ".json"));
    pede.then(function (o) {
      if (S.modo !== "orig" || D.meses[S.i].m !== m.m) return;
      ORIG.clearLayers();
      // fundo "sem seca" no limite do estado e as categorias por cima (S0 → S4)
      o.cat.sort(function (a, b) { return a.k - b.k; }).forEach(function (c) {
        c.g.forEach(function (pol) { L.polygon(pol.map(ll), { pane: "orig", interactive: false, stroke: true, weight: .4, color: "rgba(0,0,0,.35)", fillColor: cat(c.k).c, fillOpacity: .85 }).addTo(ORIG); });
      });
    }).catch(function () { delete ORIGC[m.m]; $("ms-tit").innerHTML += "<br><span style='color:#8a1c12'>Não foi possível carregar o traçado deste mês.</span>"; });
  }
  function itensLeg() {
    if (S.modo === "dsci") return { tit: "DSCI (0–500)", it: FX.map(function (f) { return [f[1], f[2]]; }) };
    if (S.modo === "var") return { tit: "Mudança do DSCI", it: [["#b30000", "piorou 50 ou mais"], ["#ff8c42", "piorou 10 a 49"], ["#f3f3f3", "estável (±9)"], ["#9fd6a4", "melhorou 10 a 49"], ["#2e8b57", "melhorou 50 ou mais"]] };
    return { tit: "", it: CAT.map(function (c) { return [c.c, c.s]; }) };
  }
  function legenda() {
    var l = itensLeg(), it = l.it, tit = l.tit;
    $("ms-leg").innerHTML = (tit ? "<b>" + tit + "</b>" : "") + it.map(function (x) { return "<div><i style='background:" + x[0] + "'></i>" + x[1] + "</div>"; }).join("");
  }

  // ---------- controles ----------
  function controles() {
    $("ms-sel").onchange = function () { para(); S.i = +this.value; desenha(); };
    $("ms-ant").onclick = function () { para(); if (S.i > 0) { S.i--; desenha(); } };
    $("ms-prox").onclick = function () { para(); if (S.i < D.meses.length - 1) { S.i++; desenha(); } };
    $("ms-play").onclick = function () {
      if (anima) { para(); return; }
      if (S.i >= D.meses.length - 1) S.i = Math.max(0, D.meses.length - 25);
      this.textContent = "❚❚ Parar";
      anima = setInterval(function () { if (S.i >= D.meses.length - 1) { para(); return; } S.i++; desenha(); }, S.modo === "orig" ? 1100 : 700);
    };
    $("ms-modo").onclick = function (e) { var b = e.target.closest("button"); if (!b) return; S.modo = b.dataset.m; desenha(); };
    $("ms-tipo").onclick = function (e) { var b = e.target.closest("button"); if (!b || b.dataset.t === S.tipo) return; trocaTipo(b.dataset.t); };
    var bi = $("ms-busca"), sg = $("ms-sug");
    bi.oninput = function () {
      var t = norm(bi.value.trim()); if (t.length < 2) { sg.hidden = true; return; }
      var r = nomes().map(function (n, k) { return [n, k]; }).filter(function (x) { return norm(x[0]).indexOf(t) >= 0; }).slice(0, 12);
      sg.innerHTML = r.length ? r.map(function (x) { return "<button type='button' data-k='" + x[1] + "'>" + esc(x[0]) + "</button>"; }).join("") : "<div class='ms-nota' style='padding:.4rem .6rem'>Nada encontrado.</div>";
      sg.hidden = false;
    };
    bi.onkeydown = function (e) { if (e.key === "Enter") { var b = sg.querySelector("button"); if (b) b.click(); } };
    sg.onclick = function (e) { var b = e.target.closest("button"); if (!b) return; sg.hidden = true; bi.value = ""; escolhe(+b.dataset.k, true); };
    document.addEventListener("click", function (e) { if (!e.target.closest(".ms-busca")) sg.hidden = true; });
    $("ms-f-ter").onchange = function () { S.fter = this.value; tabela(); };
    $("ms-f-rpga").onchange = function () { S.frpga = this.value; tabela(); };
    $("ms-tab").tHead.onclick = function (e) { var th = e.target.closest("th[data-k]"); if (!th) return; var k = th.dataset.k; S.ord = S.ord.k === k ? { k: k, desc: !S.ord.desc } : { k: k, desc: k !== "n" && k !== "ter" }; tabela(); };
    $("ms-tab").tBodies[0].onclick = function (e) { var tr = e.target.closest("tr[data-k]"); if (tr) escolhe(+tr.dataset.k, true); };
    $("ms-csv").onclick = function () { csvMes(); };
    $("ms-csv2").onclick = function () { csvHist(); };
    exporta("ms-png", fotoMapa); exporta("ms-gj", function () { return geojsonUnid(); }); exporta("ms-gjo", geojsonOrig); exporta("ms-xls", planilha);
  }
  // executa uma exportação com o botão desabilitado e mensagem de erro, se houver
  function exporta(id, fn) {
    $(id).onclick = function () {
      var b = this, txt = b.textContent; b.disabled = true; b.textContent = "Gerando…"; $("ms-exp-msg").textContent = "";
      Promise.resolve().then(fn).catch(function (e) { $("ms-exp-msg").textContent = "Não foi possível exportar: " + e.message; })
        .then(function () { b.disabled = false; b.textContent = txt; });
    };
  }
  function para() { if (anima) { clearInterval(anima); anima = null; $("ms-play").textContent = "▶ Animar"; } }
  function escolhe(k, centra) {
    S.sel = k; desenha();
    var p = CAMADA[S.tipo] && CAMADA[S.tipo][k];
    if (centra && p) mapa.fitBounds(p.getBounds(), { maxZoom: 9, padding: [40, 40] });
    if (innerWidth < 1000) $("ms-ficha").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function desenha() {
    if (!CAMADA[S.tipo]) return;
    $("ms-sel").value = S.i;
    [].forEach.call($("ms-modo").children, function (b) { b.setAttribute("aria-pressed", b.dataset.m === S.modo); });
    [].forEach.call($("ms-tipo").children, function (b) { b.setAttribute("aria-pressed", b.dataset.t === S.tipo); });
    CAMADA[S.tipo].forEach(function (_, k) { estilo(k); });
    if (S.sel != null && CAMADA[S.tipo][S.sel]) CAMADA[S.tipo][S.sel].bringToFront();
    var m = D.meses[S.i];
    $("ms-tit").innerHTML = "<b>" + MODOS[S.modo] + (S.modo === "orig" ? "" : " — " + (S.tipo === "rpga" ? "RPGA" : TIPOS[S.tipo].s.toLowerCase())) + "</b><br>" + nomeMes(m.m) +
      (S.modo === "orig" || tem(S.i) ? "" : "<br><span style='color:#9a4a00'>Sem dado por área neste mês (" + esc(m.obs || "arquivo indisponível") + "); veja a área do estado ao lado.</span>");
    original(); legenda(); resumo(); ficha(); tabela(); marcaGrafico(); url();
  }

  // ---------- painel lateral ----------
  function contagem(i) { var c = {}; CAT.forEach(function (x) { c[x.k] = 0; }); if (tem(i)) nomes().forEach(function (_, k) { c[pior(i, k)]++; }); return c; }
  function resumo() {
    var i = S.i, c = contagem(i), e = D.estado[i], de = dsciEst(i), da = i > 0 ? dsciEst(i - 1) : null, piorou = 0, melhorou = 0, um = TIPOS[S.tipo];
    if (tem(i) && i > 0 && tem(i - 1)) nomes().forEach(function (_, k) { var d = dsci(pct(i, k)) - dsci(pct(i - 1, k)); if (d >= 10) piorou++; else if (d <= -10) melhorou++; });
    var h = "<h3>Resumo — " + nomeMes(D.meses[i].m) + "</h3>";
    if (de != null) h += "<div class='ms-num'><div><b style='color:" + (de > 200 ? "#b30000" : "inherit") + "'>" + de + "</b><span>DSCI da Bahia" + (da != null ? " (" + sinal(de - da) + " no mês)" : "") + "</span></div><div><b>" + (100 - e[0]).toFixed(1).replace(".", ",") + "%</b><span>do estado com seca</span></div></div>" + pilha(e);
    h += tem(i) ? "<div style='margin-top:.6rem'><b style='font-size:.9rem'>" + um.s + " pela pior categoria</b></div><div class='ms-cont' style='margin-top:.3rem'>" + CAT.map(function (x) { return "<div style='background:" + x.c + ";color:" + x.t + "'><b>" + c[x.k] + "</b><span>" + x.s + "</span></div>"; }).join("") + "</div>" +
      (i > 0 && tem(i - 1) ? "<p class='ms-nota'>Em relação a " + nomeMes(D.meses[i - 1].m) + ": DSCI subiu 10 pontos ou mais em <b style='color:#b30000'>" + piorou + "</b> e caiu 10 ou mais em <b style='color:#2e8b57'>" + melhorou + "</b>.</p>" : "")
      : "<p class='ms-nota'>Sem dado por área neste mês.</p>";
    h += blocoPop(i);
    $("ms-resumo").innerHTML = h;
  }
  // população em seca: moradores de cada município (Censo 2022) x parte da área do município em cada categoria
  var POP = null;
  function popSeca(i, dentroDe) {
    if (!POP || !tem(i)) return null; var c = [0, 0, 0, 0, 0, 0], tot = 0;
    D.municipios.forEach(function (m, k) { if (dentroDe && !dentroDe(m, k)) return; var h = POP[chaveN(m.n)], p = D.pct[i][k]; if (!h || !p) return; tot += h; var sm = p.reduce(function (a, b) { return a + b; }, 0) || 100; p.forEach(function (v, j) { c[j] += h * v / sm; }); });
    return tot ? { c: c, tot: tot, mod: c[2] + c[3] + c[4] + c[5], gr: c[3] + c[4] + c[5] } : null;
  }
  function gente(v) { return v >= 9.995e5 ? (v / 1e6).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + (v >= 1.95e6 ? " milhões" : " milhão") : v >= 1e4 ? Math.round(v / 1e3) + " mil" : v >= 100 ? (Math.round(v / 100) * 100).toLocaleString("pt-BR") : String(Math.round(v)); }
  function parte(v, t) { var x = 100 * v / t; return (x > 0 && x < 1 ? "menos de 1" : Math.round(x)) + "%"; }
  function blocoPop(i) {
    var q = popSeca(i); if (!q) return ""; var a = i > 0 ? popSeca(i - 1) : null, d = a ? q.mod - a.mod : null;
    return "<div style='margin-top:.8rem'><b style='font-size:.9rem'>População em seca</b></div><div class='ms-num'><div><b>" + gente(q.mod) + "</b><span>em seca moderada ou pior (" + parte(q.mod, q.tot) + " dos baianos)</span></div><div><b>" + gente(q.gr) + "</b><span>em seca grave ou pior (" + parte(q.gr, q.tot) + ")</span></div></div>" +
      pilha(q.c.map(function (v) { return Math.round(1000 * v / q.tot) / 10; })) +
      "<p class='ms-nota'>" + (d != null && Math.abs(d) >= 5e3 ? "Seca moderada ou pior: " + gente(Math.abs(d)) + " pessoas a " + (d > 0 ? "mais" : "menos") + " que em " + nomeMes(D.meses[i - 1].m) + ". " : "") + "Estimativa: moradores de cada município (Censo 2022) multiplicados pela parte da área em cada categoria, como se vivessem espalhados por igual.</p>";
  }
  function pilha(p) { return "<div class='ms-pilha'>" + p.map(function (v, j) { return v > 0 ? "<i style='width:" + v + "%;background:" + CAT[j].c + "' title='" + CAT[j].s + ": " + String(v).replace(".", ",") + "%'></i>" : ""; }).join("") + "</div>"; }

  function ficha() {
    var el = $("ms-ficha"), k = S.sel;
    if (k == null) { el.hidden = true; return; }
    var nome = nomes()[k], i = S.i, mi = S.tipo === "mun" ? D.municipios[k] : null;
    var sub = mi ? "Território " + esc(mi.ter) + (mi.rpga ? " · " + esc(mi.rpga) : "") : S.tipo === "ter" ? "Território de Identidade · " + D.municipios.filter(function (m) { return m.ter === nome; }).length + " municípios" : "Região de Planejamento e Gestão das Águas";
    var cab = "<button type='button' class='ms-x' id='ms-fx' aria-label='Fechar'>×</button><h3>" + esc(nome) + "</h3><div class='ms-nota' style='margin:0 0 .5rem'>" + sub + "</div>";
    el.hidden = false;
    if (!tem(i)) { el.innerHTML = cab + "<p class='ms-nota'>Sem dado por área em " + nomeMes(D.meses[i].m) + ". Escolha outro mês.</p>" + grafSerie(serie(k), "ms-fs", 360, 110) + "<button type='button' class='ms-bt' id='ms-csvm' style='margin-top:.5rem'>⤓ CSV histórico</button>"; liga(k); return; }
    var p = pct(i, k), w = pior(i, k), v = dsci(p), s = serie(k), n = seguidos(k, i);
    var mx = -1, quando = null; s.forEach(function (x, j) { if (x != null && x > mx) { mx = x; quando = j; } });
    var u12 = s.slice(Math.max(0, i - 11), i + 1).filter(function (x) { return x != null; }), med12 = u12.length ? Math.round(u12.reduce(function (a, b) { return a + b; }, 0) / u12.length) : null;
    var ant = i > 0 && tem(i - 1) ? dsci(pct(i - 1, k)) : null;
    el.innerHTML = cab +
      "<div><span class='ms-rot'>" + nomeMes(D.meses[i].m) + "</span> <span style='display:inline-block;border-radius:6px;padding:.1rem .5rem;font-weight:700;background:" + cat(w).c + ";color:" + cat(w).t + "'>" + cat(w).s + "</span></div>" +
      "<div class='ms-num'><div><b>" + v + "</b><span>DSCI" + (ant != null ? " (" + sinal(v - ant) + " no mês)" : "") + "</span></div><div><b>" + n0(med12) + "</b><span>DSCI médio em 12 meses</span></div><div><b>" + n + "</b><span>" + (n === 1 ? "mês" : "meses") + " seguidos com seca</span></div></div>" +
      pilha(p) +
      "<table class='ms-acum'><tr><th></th><th>Nenhuma</th><th>S0–S4</th><th>S1–S4</th><th>S2–S4</th><th>S3–S4</th><th>S4</th></tr>" +
      "<tr><th>Acumulado</th><td>" + p[0] + "</td><td>" + acum(p, 1) + "</td><td>" + acum(p, 2) + "</td><td>" + acum(p, 3) + "</td><td>" + acum(p, 4) + "</td><td>" + p[5] + "</td></tr>" +
      "<tr><th>Por categoria</th><td>" + p[0] + "</td><td>" + p[1] + "</td><td>" + p[2] + "</td><td>" + p[3] + "</td><td>" + p[4] + "</td><td>" + p[5] + "</td></tr></table>" +
      (function () {
        var q = popSeca(i, S.tipo === "mun" ? function (m, j) { return j === k; } : function (m) { return m[S.tipo] === nome; });
        return q ? "<p style='margin:.4rem 0;font-size:.88rem'><b>≈ " + gente(q.mod) + "</b> de " + gente(q.tot) + " moradores em área de seca moderada ou pior (" + parte(q.mod, q.tot) + "); <b>≈ " + gente(q.gr) + "</b> em seca grave ou pior." + (S.tipo === "rpga" ? " <span class='ms-nota'>Soma os municípios pela RPGA principal de cada um.</span>" : "") + "</p>" : "";
      })() +
      "<div class='ms-nota' style='margin:0'>% da área. Maior DSCI do histórico: <b>" + mx + "</b>" + (quando != null && mx > 0 ? " (" + nomeMes(D.meses[quando].m, true) + ")" : "") + ".</div>" +
      "<div class='ms-rot' style='margin-top:.7rem'>DSCI desde " + nomeMes(D.meses[0].m, true) + "</div>" + grafSerie(s, "ms-fs", 360, 110) +
      "<button type='button' class='ms-bt' id='ms-csvm' style='margin-top:.5rem'>⤓ CSV histórico de " + esc(TIPOS[S.tipo].um) + "</button>";
    liga(k);
  }
  function liga(k) {
    $("ms-fx").onclick = function () { S.sel = null; desenha(); };
    $("ms-csvm").onclick = function () { csvUnid(k); };
    clicaSerie("ms-fs");
  }

  // ---------- gráficos ----------
  // série do DSCI em barras coloridas pela faixa; o mês escolhido fica marcado
  function grafSerie(s, id, W, H) {
    var ml = 30, mr = 4, mt = 6, mb = 18, n = s.length, bw = (W - ml - mr) / n;
    function Y(v) { return mt + (1 - v / 500) * (H - mt - mb); }
    var g = "<svg viewBox='0 0 " + W + " " + H + "' width='100%' id='" + id + "' data-w='" + W + "' data-ml='" + ml + "' data-mr='" + mr + "' role='img' aria-label='Índice DSCI ao longo do tempo' style='cursor:pointer;display:block'>";
    [0, 100, 200, 300, 400, 500].forEach(function (v) { g += "<line x1='" + ml + "' x2='" + (W - mr) + "' y1='" + Y(v) + "' y2='" + Y(v) + "' stroke='#eef1f4'/><text x='" + (ml - 3) + "' y='" + (Y(v) + 3) + "' font-size='" + (W > 600 ? 10 : 8) + "' text-anchor='end' fill='#5b6773'>" + v + "</text>"; });
    s.forEach(function (v, j) {
      var x = ml + j * bw;
      if (v == null) g += "<rect x='" + x.toFixed(1) + "' y='" + mt + "' width='" + Math.max(bw, .6).toFixed(2) + "' height='" + (H - mt - mb) + "' fill='#f0f0f0'/>";
      else if (v > 0) g += "<rect x='" + x.toFixed(1) + "' y='" + Y(v).toFixed(1) + "' width='" + Math.max(bw - (bw > 3 ? .5 : 0), .6).toFixed(2) + "' height='" + (H - mb - Y(v)).toFixed(1) + "' fill='" + corDsci(v) + "' stroke='rgba(0,0,0,.12)' stroke-width='.3'/>";
    });
    D.meses.forEach(function (m, j) { if (m.m.slice(5) === "01" && (W > 600 || +m.m.slice(0, 4) % 2 === 0)) g += "<text x='" + (ml + j * bw).toFixed(1) + "' y='" + (H - 5) + "' font-size='" + (W > 600 ? 10 : 8) + "' text-anchor='middle' fill='#5b6773'>" + (W > 600 ? m.m.slice(0, 4) : "’" + m.m.slice(2, 4)) + "</text>"; });
    var xc = ml + (S.i + .5) * bw;
    g += "<line class='ms-cur' x1='" + xc + "' x2='" + xc + "' y1='" + mt + "' y2='" + (H - mb) + "' stroke='#0b4f8a' stroke-width='" + (W > 600 ? 2 : 1.5) + "'/></svg>";
    return g;
  }
  function clicaSerie(id) {
    var el = $(id); if (!el) return;
    el.onclick = function (ev) {
      var W = +this.dataset.w, ml = +this.dataset.ml, mr = +this.dataset.mr, r = this.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * W;
      var j = Math.floor((x - ml) / (W - ml - mr) * D.meses.length);
      if (j >= 0 && j < D.meses.length) { para(); S.i = j; desenha(); }
    };
  }
  // gráfico de área empilhada do estado (SVG) + série do DSCI do estado
  function grafico() {
    var W = 1000, H = 220, ml = 34, mr = 8, mt = 8, mb = 24, n = D.meses.length, e = D.estado;
    function X(j) { return ml + j / (n - 1) * (W - ml - mr); } function Y(v) { return mt + (1 - v / 100) * (H - mt - mb); }
    var s = "<svg viewBox='0 0 " + W + " " + H + "' width='100%' role='img' aria-label='Área da Bahia em cada categoria de seca ao longo do tempo' id='ms-svg' style='cursor:pointer'>";
    for (var v = 0; v <= 100; v += 25) s += "<line x1='" + ml + "' x2='" + (W - mr) + "' y1='" + Y(v) + "' y2='" + Y(v) + "' stroke='#eef1f4'/><text x='" + (ml - 4) + "' y='" + (Y(v) + 3) + "' font-size='10' text-anchor='end' fill='#5b6773'>" + v + "%</text>";
    for (var c = 5; c >= 1; c--) {   // camadas acumuladas de baixo para cima: S4, S3, S2, S1, S0
      var topo = [], base = [];
      for (var j = 0; j < n; j++) {
        var p = e[j] || [100, 0, 0, 0, 0, 0], acc = 0, acc0 = 0;
        for (var q = 5; q >= c; q--) acc += p[q];
        for (q = 5; q > c; q--) acc0 += p[q];
        topo.push(X(j).toFixed(1) + "," + Y(acc).toFixed(1)); base.unshift(X(j).toFixed(1) + "," + Y(acc0).toFixed(1));
      }
      s += "<polygon points='" + topo.concat(base).join(" ") + "' fill='" + CAT[c].c + "' stroke='rgba(0,0,0,.15)' stroke-width='.5'/>";
    }
    D.meses.forEach(function (m, j) { if (m.m.slice(5) === "01") s += "<text x='" + X(j) + "' y='" + (H - 6) + "' font-size='10' text-anchor='middle' fill='#5b6773'>" + m.m.slice(0, 4) + "</text>"; });
    s += "<line id='ms-cur' x1='0' x2='0' y1='" + mt + "' y2='" + (H - mb) + "' stroke='#0b4f8a' stroke-width='2'/></svg>";
    $("ms-graf").innerHTML = s;
    $("ms-svg").onclick = function (ev) {
      var r = this.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * W, j = Math.round((x - ml) / (W - ml - mr) * (n - 1));
      if (j >= 0 && j < n) { para(); S.i = j; desenha(); }
    };
    grafico.X = X;
  }
  function marcaGrafico() {
    var l = $("ms-cur"); if (l && grafico.X) { var x = grafico.X(S.i); l.setAttribute("x1", x); l.setAttribute("x2", x); }
    $("ms-graf2").innerHTML = grafSerie(D.meses.map(function (_, i) { return dsciEst(i); }), "ms-gs", 1000, 150); clicaSerie("ms-gs");
  }

  // ---------- tabela ----------
  function tabela() {
    var i = S.i, t = S.tipo, um = TIPOS[t];
    $("ms-t-nota").innerHTML = "Clique no título de uma coluna para ordenar e numa linha para ver a ficha. <b>DSCI</b> = 1·S0 + 2·S1 + 3·S2 + 4·S3 + 5·S4 (% da área em cada categoria; 0 a 500). As colunas S0–S4 … S4 são <b>acumuladas</b> (% da área naquela categoria ou pior), como nas tabelas do U.S. Drought Monitor. “Meses seguidos” conta os meses consecutivos com DSCI acima de zero.";
    if (!tem(i)) { $("ms-tab").tHead.innerHTML = ""; $("ms-tab").tBodies[0].innerHTML = "<tr><td style='text-align:left;padding:1rem'>Sem dado por área em " + nomeMes(D.meses[i].m) + ".</td></tr>"; $("ms-t-tit").textContent = um.s + " — " + nomeMes(D.meses[i].m); return; }
    var lin = nomes().map(function (n, k) {
      var p = pct(i, k), v = dsci(p), pa = i > 0 ? pct(i - 1, k) : null, mi = t === "mun" ? D.municipios[k] : {};
      return { k: k, n: n, ter: mi.ter || "", rpga: mi.rpga || "", pior: pior(i, k), dsci: v, d: pa ? v - dsci(pa) : null, a0: acum(p, 1), a1: acum(p, 2), a2: acum(p, 3), a3: acum(p, 4), a4: p[5], seg: seguidos(k, i) };
    }).filter(function (r) { return t !== "mun" || ((!S.fter || r.ter === S.fter) && (!S.frpga || r.rpga === S.frpga)); });
    var o = S.ord;
    lin.sort(function (a, b) { var x = a[o.k], y = b[o.k]; if (x == null) x = -1e9; if (y == null) y = -1e9; var r = typeof x === "string" ? x.localeCompare(y, "pt-BR") : x - y; return (o.desc ? -r : r) || b.dsci - a.dsci || a.n.localeCompare(b.n, "pt-BR"); });
    var cols = [["n", t === "mun" ? "Município" : t === "ter" ? "Território" : "RPGA"]].concat(t === "mun" ? [["ter", "Território"]] : [], [["pior", "Pior categoria"], ["dsci", "DSCI"], ["d", "Mudança"], ["a0", "S0–S4"], ["a1", "S1–S4"], ["a2", "S2–S4"], ["a3", "S3–S4"], ["a4", "S4"], ["seg", "Meses seguidos"]]);
    $("ms-tab").tHead.innerHTML = "<tr>" + cols.map(function (c) { return "<th data-k='" + c[0] + "'" + (c[0] === "ter" ? " style='text-align:left'" : "") + ">" + c[1] + (o.k === c[0] ? (o.desc ? " ▾" : " ▴") : "") + "</th>"; }).join("") + "</tr>";
    $("ms-tab").tBodies[0].innerHTML = lin.map(function (r) {
      var c = cat(r.pior), cd = corDsci(r.dsci), escuro = r.dsci > 300;
      return "<tr data-k='" + r.k + "'" + (r.k === S.sel ? " style='font-weight:700'" : "") + "><td>" + esc(r.n) + "</td>" + (t === "mun" ? "<td style='text-align:left'>" + esc(r.ter) + "</td>" : "") +
        "<td><span class='ch' style='background:" + c.c + ";color:" + c.t + "'>" + c.s + "</span></td><td><span class='ds' style='background:" + cd + ";color:" + (escuro ? "#fff" : "#1d2733") + "'>" + r.dsci + "</span></td>" +
        "<td style='color:" + (r.d > 0 ? "#b30000" : r.d < 0 ? "#2e8b57" : "inherit") + "'>" + (r.d == null ? "–" : r.d > 0 ? "▲ " + r.d : r.d < 0 ? "▼ " + (-r.d) : "–") + "</td>" +
        "<td>" + r.a0 + "%</td><td>" + r.a1 + "%</td><td>" + r.a2 + "%</td><td>" + r.a3 + "%</td><td>" + r.a4 + "%</td><td>" + r.seg + "</td></tr>";
    }).join("");
    $("ms-t-tit").textContent = um.s + " — " + nomeMes(D.meses[i].m) + " (" + lin.length + ")";
  }

  // ---------- CSV ----------
  function baixa(txt, nome) { var b = new Blob(["﻿" + txt], { type: "text/csv;charset=utf-8" }), a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = nome; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
  function cab() { return (S.tipo === "mun" ? ["municipio", "territorio", "rpga"] : [S.tipo === "ter" ? "territorio" : "rpga"]).concat(["mes", "pior_categoria", "dsci", "pct_sem_seca", "pct_S0", "pct_S1", "pct_S2", "pct_S3", "pct_S4", "acum_S0_S4", "acum_S1_S4", "acum_S2_S4", "acum_S3_S4"]).join(";"); }
  function linhaCsv(k, i) {
    var mi = D.municipios[k], id = S.tipo === "mun" ? [mi.n, mi.ter, mi.rpga || ""] : [nomes()[k]], p = pct(i, k);
    if (!p) return id.concat([D.meses[i].m, "sem dado"]).join(";");
    var w = pior(i, k);
    return id.concat([D.meses[i].m, w < 0 ? "sem seca" : "S" + w, dsci(p)], p, [acum(p, 1), acum(p, 2), acum(p, 3), acum(p, 4)]).join(";");
  }
  function arqNome(s) { return norm(s).replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, ""); }
  function csvMes() { var l = [cab()]; nomes().forEach(function (_, k) { l.push(linhaCsv(k, S.i)); }); baixa(l.join("\r\n"), "monitor_secas_" + S.tipo + "_" + D.meses[S.i].m + ".csv"); }
  function csvUnid(k) { var l = [cab()]; D.meses.forEach(function (_, i) { l.push(linhaCsv(k, i)); }); baixa(l.join("\r\n"), "monitor_secas_" + arqNome(nomes()[k]) + ".csv"); }
  function csvHist() { var l = [cab()]; D.meses.forEach(function (_, i) { nomes().forEach(function (_, k) { l.push(linhaCsv(k, i)); }); }); baixa(l.join("\r\n"), "monitor_secas_" + S.tipo + "_historico.csv"); }

  // ---------- exportações: imagem, QGIS e planilha ----------
  var NIVEL = ["Sem Seca Relativa", "Seca Fraca", "Seca Moderada", "Seca Grave", "Seca Extrema", "Seca Excepcional"];
  var SIG = ["Sem seca", "S0", "S1", "S2", "S3", "S4"];
  var COD = null;
  function codigos() { if (!COD) COD = json(BASE + "secas/codigos_ibge.json").catch(function () { return {}; }); return COD; }
  function limite() { if (!limite.p) limite.p = json(BASE + "estacoes/camadas/limite.json"); return limite.p; }
  function tracadoMes(i) { var m = D.meses[i]; if (!m.mapa) return Promise.reject(new Error("traçado não disponível em " + nomeMes(m.m))); return ORIGC[m.m] || (ORIGC[m.m] = json(BSECAS + "secas/mapas/" + m.m + ".json")); }
  function baixaBlob(b, nome) { var a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = nome; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 800); }
  function sufixo() { return D.meses[S.i].m + "_" + (S.modo === "orig" ? "tracado" : S.modo) + (S.modo === "orig" ? "" : "_" + S.tipo); }
  function hoje() { return new Date().toLocaleDateString("pt-BR"); }
  function idx(t) { var o = {}; nomes(t).forEach(function (n, k) { o[chaveN(n)] = k; }); return o; }

  // imagem no padrão dos mapas do INEMA: moldura com coordenadas, estados vizinhos e oceano,
  // quadro de título, legenda e créditos fora da área da Bahia
  var BASEMAPA = null;
  function baseMapa() { if (!BASEMAPA) BASEMAPA = json(BASE + "secas/base_mapa.json").catch(function () { BASEMAPA = null; return { uf: [], logos: {} }; }); return BASEMAPA; }
  function imagem(src) { return new Promise(function (ok) { if (!src) return ok(null); var im = new Image(); im.onload = function () { ok(im); }; im.onerror = function () { ok(null); }; im.src = src; }); }
  function fotoMapa() {
    var i = S.i, orig = S.modo === "orig";
    if (!orig && !tem(i)) throw new Error("sem dado por área em " + nomeMes(D.meses[i].m));
    return Promise.all([geo(S.tipo), limite(), orig ? tracadoMes(i) : null, baseMapa()]).then(function (r) {
      var BM = r[3] || { uf: [], logos: {} };
      return Promise.all([imagem(BM.logos && BM.logos.ms), imagem(BM.logos && BM.logos.inema)]).then(function (lg) {
        var cv = desenhaFoto(r[0], r[1], r[2], BM.uf || [], lg[0], lg[1]);
        return new Promise(function (ok) { cv.toBlob(function (b) { baixaBlob(b, "monitor_secas_" + sufixo() + ".png"); ok(); }, "image/png"); });
      });
    });
  }
  function desenhaFoto(G, LIM, TR, UF, logoMs, logoInema) {
    var i = S.i, orig = S.modo === "orig", FT = "'Segoe UI', Verdana, Arial, sans-serif";
    // coordenadas geográficas (SIRGAS 2000) desenhadas em grau, como no mapa do QGIS
    var kx = 1, lo0 = -47.0, lo1 = -37.05, la0 = -18.8, la1 = -8.04, m = 46, W = 1800, fx = m, fy = m, fw = W - 2 * m;
    var e = fw / ((lo1 - lo0) * kx), fh = Math.round((la1 - la0) * e), H = fh + 2 * m;
    var ox = fx + (fw - (lo1 - lo0) * kx * e) / 2, oy = fy + (fh - (la1 - la0) * e) / 2;
    function P(p) { return [ox + (p[0] - lo0) * kx * e, oy + (la1 - p[1]) * e]; }
    var cv = document.createElement("canvas"); cv.width = W; cv.height = H; var c = cv.getContext("2d");
    function caminho(aneis) { c.beginPath(); aneis.forEach(function (a) { a.forEach(function (p, j) { var q = P(p); if (j) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); }); c.closePath(); }); }
    function fonte(px, peso) { c.font = (peso ? peso + " " : "") + px + "px " + FT; }
    function texto(s, x, y, px, cor, peso, al, mx) { fonte(px, peso); while (mx && px > 12 && c.measureText(s).width > mx) fonte(--px, peso); c.fillStyle = cor || "#1d2733"; c.textAlign = al || "left"; c.fillText(s, x, y); c.textAlign = "left"; }
    function quadro(x, y, w, h, borda, lw) { c.fillStyle = "#fff"; c.fillRect(x, y, w, h); c.strokeStyle = borda || "#1d2733"; c.lineWidth = lw || 2; c.strokeRect(x, y, w, h); }
    function corCat(k) { return (k == null || k < 0) ? "#ffffff" : cat(k).c; }
    function quebra(s, larg, px) { fonte(px); var out = [], lin = ""; s.split(" ").forEach(function (p) { var t = lin ? lin + " " + p : p; if (c.measureText(t).width > larg && lin) { out.push(lin); lin = p; } else lin = t; }); if (lin) out.push(lin); return out; }
    var mes = D.meses[i].m, mesTit = MESES[+mes.slice(5) - 1].replace(/^./, function (x) { return x.toUpperCase(); }) + "/" + mes.slice(0, 4);
    var porQue = S.tipo === "mun" ? "por município" : S.tipo === "ter" ? "por Território de Identidade" : "por RPGA";
    var sub = orig ? "Traçado original" : S.modo === "pior" ? "Pior categoria " + porQue : S.modo === "dsci" ? "Índice DSCI " + porQue : "Mudança do DSCI " + porQue;
    if (S.sel != null) sub += " · destaque: " + nomes()[S.sel];

    // ---- quadros (calculados antes, para os rótulos não ficarem por baixo) ----
    // título
    var lh = logoMs ? 108 : 0, lw = logoMs ? Math.round(logoMs.width * lh / logoMs.height) : 0;
    fonte(48, "bold"); var wt = c.measureText("MONITOR DE SECAS").width; fonte(38); wt = Math.max(wt, c.measureText("Bahia - " + mesTit).width); fonte(22); var wsub = c.measureText(sub).width;
    var T = { x: fx + 10, y: fy + 10, h: 168 }; T.w = Math.max(28 + lw + 34 + wt + 34, 34 + wsub + 34);
    // legenda
    var l = itensLeg(), ehCat = !l.tit, itens = ehCat ? CAT.map(function (x, j) { return [corCat(x.k), j ? "S" + (j - 1) + " - " + NIVEL[j] : NIVEL[0]]; }) : l.it;
    var rot1 = S.tipo === "mun" ? "Limites Municipais (BA)" : S.tipo === "ter" ? "Territórios de Identidade (BA)" : "RPGA (BA)";
    var LH = 52, L = { w: 580 }; L.h = 20 + 74 + 16 + 20 + 50 + itens.length * LH + 16 + 20; L.x = fx + 10; L.y = fy + fh - 10 - L.h;
    // créditos
    var I = { w: 490, x: L.x + L.w + 22 };
    var ih = 0, lwi = 0, hu = 56;
    function mede() {
      lwi = Math.min(300, I.w - 72); ih = logoInema ? Math.round(logoInema.height * lwi / logoInema.width) : 0;
      I.h = 16 + (ih ? ih + 20 : 0) + hu + 16 + 30 + 30 + 30 + 74 + 50; I.y = fy + fh - 10 - I.h;
    }
    // o quadro de créditos não pode cobrir o sul da Bahia: estreita até ficar a oeste do estado
    function encaixa() {
      var oeste = Infinity; LIM.f.forEach(function (f) { f.g.forEach(function (a) { a.forEach(function (p) { var q = P(p); if (q[1] >= I.y - 30 && q[0] > I.x) oeste = Math.min(oeste, q[0]); }); }); });
      if (oeste - 30 < I.x + I.w) I.w = Math.max(340, Math.floor(oeste - 30 - I.x));
    }
    mede(); encaixa(); mede(); encaixa(); mede();
    var caixas = [T, L, I];
    function livre(x, y, w, h) { return caixas.every(function (b) { return x + w < b.x || x > b.x + b.w || y + h < b.y || y > b.y + b.h; }); }

    // ---- mapa ----
    c.fillStyle = "#fff"; c.fillRect(0, 0, W, H);
    c.save(); c.beginPath(); c.rect(fx, fy, fw, fh); c.clip();
    c.fillStyle = "#b9d6de"; c.fillRect(fx, fy, fw, fh);                       // oceano
    UF.forEach(function (u) { caminho(u.g); c.fillStyle = "#fff"; c.fill("evenodd"); c.strokeStyle = "#fff"; c.lineWidth = 4; c.stroke(); });
    UF.forEach(function (u) { caminho(u.g); c.strokeStyle = "#3c4650"; c.lineWidth = 1.4; c.stroke(); });
    LIM.f.forEach(function (f) { caminho(f.g); c.fillStyle = "#fff"; c.fill("evenodd"); });
    var ix = idx(S.tipo);
    if (orig) {
      TR.cat.slice().sort(function (a, b) { return a.k - b.k; }).forEach(function (ct) { ct.g.forEach(function (pol) { caminho(pol); c.fillStyle = corCat(ct.k); c.fill("evenodd"); }); });
      G.f.forEach(function (f) { caminho(f.g); c.strokeStyle = S.tipo === "mun" ? "rgba(40,45,50,.55)" : "rgba(30,35,40,.9)"; c.lineWidth = S.tipo === "mun" ? .8 : 1.6; c.stroke(); });
    } else {
      G.f.forEach(function (f) {
        var k = ix[chaveN(f.n)]; if (k == null) return;
        var v = valorMapa(k); caminho(f.g);
        c.fillStyle = S.modo === "dsci" ? corDsci(v) : S.modo === "var" ? corVar(v) : corCat(v); c.fill("evenodd");
        c.strokeStyle = S.tipo === "mun" ? "rgba(40,45,50,.55)" : "rgba(30,35,40,.9)"; c.lineWidth = S.tipo === "mun" ? .8 : 1.6; c.stroke();
      });
    }
    LIM.f.forEach(function (f) { caminho(f.g); c.strokeStyle = "#1d2733"; c.lineWidth = 2.2; c.stroke(); });
    if (S.sel != null) G.f.forEach(function (f) { if (ix[chaveN(f.n)] === S.sel) { caminho(f.g); c.strokeStyle = "#0b4f8a"; c.lineWidth = 5; c.stroke(); } });
    // rótulos dos estados vizinhos e do oceano
    [["PI", -44.6, -9.3], ["PE", -38.1, -8.45], ["AL", -37.2, -9.5], ["SE", -37.35, -10.8], ["TO", -46.6, -10.4], ["GO", -46.6, -14.5], ["MG", -42.6, -16.7], ["ES", -40.3, -18.6]].forEach(function (s) {
      var q = P([s[1], s[2]]); fonte(30); var w = c.measureText(s[0]).width;
      if (livre(q[0] - w / 2 - 6, q[1] - 30, w + 12, 40)) texto(s[0], q[0], q[1], 30, "#1d2733", "", "center");
    });
    var qo = P([-37.6, -14.6]); c.save(); c.translate(qo[0], qo[1]); c.rotate(-72 * Math.PI / 180); fonte(38); c.fillStyle = "#6d8a96"; c.textAlign = "center";
    if ("letterSpacing" in c) c.letterSpacing = "8px"; c.fillText("OCEANO ATLÂNTICO", 0, 0); c.restore();
    c.restore();
    // moldura e coordenadas
    c.strokeStyle = "#555"; c.lineWidth = 2; c.strokeRect(fx, fy, fw, fh);
    [-45, -40].forEach(function (lo) {
      var x = P([lo, 0])[0], s = (-lo).toFixed(1) + "°W";
      c.strokeStyle = "#555"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, fy - 8); c.lineTo(x, fy + 8); c.moveTo(x, fy + fh - 8); c.lineTo(x, fy + fh + 8); c.stroke();
      texto(s, x, fy - 14, 22, "#333", "", "center"); texto(s, x, fy + fh + 32, 22, "#333", "", "center");
    });
    [-10, -15].forEach(function (la) {
      var y = P([0, la])[1], s = (-la).toFixed(1) + "°S";
      c.strokeStyle = "#555"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(fx - 8, y); c.lineTo(fx + 8, y); c.moveTo(fx + fw - 8, y); c.lineTo(fx + fw + 8, y); c.stroke();
      c.save(); c.translate(fx - 14, y); c.rotate(-Math.PI / 2); texto(s, 0, 0, 22, "#333", "", "center"); c.restore();
      c.save(); c.translate(fx + fw + 14, y); c.rotate(Math.PI / 2); texto(s, 0, 0, 22, "#333", "", "center"); c.restore();
    });
    // norte
    var nx = fx + fw - 64, ny = fy + 92;
    c.fillStyle = "#3a3f45"; c.beginPath(); c.moveTo(nx, ny - 44); c.lineTo(nx - 22, ny + 26); c.lineTo(nx, ny + 12); c.closePath(); c.fill();
    c.fillStyle = "#9aa1a8"; c.beginPath(); c.moveTo(nx, ny - 44); c.lineTo(nx + 22, ny + 26); c.lineTo(nx, ny + 12); c.closePath(); c.fill();
    c.strokeStyle = "#3a3f45"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(nx, ny - 44); c.lineTo(nx - 22, ny + 26); c.lineTo(nx, ny + 12); c.lineTo(nx + 22, ny + 26); c.closePath(); c.stroke();
    texto("N", nx, ny - 52, 24, "#3a3f45", "bold", "center");

    // ---- título ----
    quadro(T.x, T.y, T.w, T.h, "#555", 1.5);
    var tx = T.x + 28;
    if (logoMs) { c.drawImage(logoMs, tx, T.y + 18, lw, lh); tx += lw + 34; }
    var tcx = tx + wt / 2;
    texto("MONITOR DE SECAS", tcx, T.y + 66, 48, "#111", "bold", "center");
    texto("Bahia - " + mesTit, tcx, T.y + 114, 38, "#111", "", "center");
    texto(sub, T.x + T.w / 2, T.y + 152, 22, "#4a5560", "", "center");

    // ---- legenda ----
    quadro(L.x, L.y, L.w, L.h, "#888", 1.5);
    var bx = L.x + 18, bw = L.w - 36, y = L.y + 20;
    quadro(bx, y, bw, 74, "#111", 3);
    c.fillStyle = "#fff"; c.fillRect(bx + 22, y + 18, 82, 38); c.strokeStyle = "#555"; c.lineWidth = 2; c.strokeRect(bx + 22, y + 18, 82, 38);
    fonte(30); texto(rot1, bx + 130, y + 48, c.measureText(rot1).width > bw - 145 ? 25 : 30, "#111");
    y += 74 + 16;
    var hb = 20 + 50 + itens.length * LH + 16;
    quadro(bx, y, bw, hb, "#111", 3);
    texto(ehCat ? "Intensidade:" : l.tit + ":", bx + 26, y + 50, 30, "#111");
    var yy = y + 20 + 50;
    itens.forEach(function (it) {
      c.fillStyle = it[0]; c.fillRect(bx + 22, yy + 6, 82, 38); c.strokeStyle = "#555"; c.lineWidth = 2; c.strokeRect(bx + 22, yy + 6, 82, 38);
      texto(it[1], bx + 130, yy + 36, 30, "#111"); yy += LH;
    });

    // ---- créditos ----
    quadro(I.x, I.y, I.w, I.h, "#888", 1.5);
    var cx0 = I.x + 16, cw = I.w - 32; y = I.y + 16;
    if (logoInema) { quadro(cx0, y, cw, ih + 20, "#111", 3); c.drawImage(logoInema, I.x + (I.w - lwi) / 2, y + 10, lwi, ih); y += ih + 20; }
    quadro(cx0, y, cw, hu, "#111", 3);
    [["DIRAM", "#2f7fc1"], ["COCEP", "#d0342c"]].forEach(function (u, j) {
      var mx = cx0 + cw / 4 + j * cw / 2; fonte(26);
      c.fillStyle = u[1]; c.beginPath(); c.arc(mx - c.measureText(u[0]).width / 2 - 16, y + 28, 6, 0, 2 * Math.PI); c.fill();
      texto(u[0], mx + 6, y + 37, 26, "#111", "", "center");
    });
    y += hu;
    var hd = I.y + I.h - 16 - y;
    quadro(cx0, y, cw, hd, "#111", 3);
    texto("Datum horizontal: SIRGAS 2000", I.x + I.w / 2, y + 34, 21, "#222", "", "center", cw - 24);
    texto("Base cartográfica: IBGE · Monitor de Secas (ANA)", I.x + I.w / 2, y + 62, 21, "#222", "", "center", cw - 24);
    // escala
    var pkm = e / (111.32 * Math.cos(13.5 * Math.PI / 180)), km = 200 * pkm + 90 <= cw ? 200 : 100, sx = I.x + (I.w - km * pkm - 44) / 2, sy = y + 128;
    c.strokeStyle = "#111"; c.lineWidth = 2; c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + km * pkm, sy);
    [0, .25, .5, .75, 1].forEach(function (f) { var k = f * km, x = sx + k * pkm; c.moveTo(x, sy); c.lineTo(x, sy - 14); texto(String(k), x, sy - 22, 20, "#111", "", "center"); });
    texto("km", sx + km * pkm + 12, sy - 2, 20, "#111");
    c.stroke();
    texto("Fonte: Monitor de Secas do Brasil (ANA)" + (orig ? "" : "; cálculo por área: INEMA"), I.x + I.w / 2, sy + 40, 18, "#444", "", "center", cw - 24);
    texto("Gerado em " + hoje() + " · www.ba.gov.br/inema", I.x + I.w / 2, sy + 64, 18, "#444", "", "center", cw - 24);
    return cv;
  }

  // anéis em par-ímpar -> polígonos GeoJSON (cada anel externo com os buracos que contém)
  function dentro(p, anel) { var x = p[0], y = p[1], d = false; for (var a = 0, b = anel.length - 1; a < anel.length; b = a++) { var xi = anel[a][0], yi = anel[a][1], xj = anel[b][0], yj = anel[b][1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) d = !d; } return d; }
  function poligonos(aneis) {
    var prof = aneis.map(function (r, a) { return aneis.filter(function (s, b) { return b !== a && dentro(r[0], s); }).length; });
    var out = [];
    aneis.forEach(function (r, a) { if (prof[a] % 2 === 0) out.push({ a: a, r: [r] }); });
    aneis.forEach(function (r, a) {
      if (prof[a] % 2 === 0) return;
      var dono = out.filter(function (o) { return prof[o.a] === prof[a] - 1 && dentro(r[0], aneis[o.a]); })[0];
      if (dono) dono.r.push(r);
    });
    return { type: "MultiPolygon", coordinates: out.map(function (o) { return o.r; }) };
  }
  function props(k, i, t) {
    var p = pct(i, k, t), w = pior(i, k, t), mi = t === "mun" ? D.municipios[k] : null, o = {};
    o.nome = nomes(t)[k];
    if (mi) { o.cod_ibge = (COD_V || {})[mi.n] || null; o.territorio = mi.ter; o.rpga = mi.rpga || null; }
    o.mes = D.meses[i].m;
    if (!p) { o.categoria = "sem dado"; return o; }
    o.categoria = SIG[w + 1]; o.cat_num = w; o.nivel = NIVEL[w + 1]; o.dsci = dsci(p);
    var pa = i > 0 ? pct(i - 1, k, t) : null; o.mud_dsci = pa ? o.dsci - dsci(pa) : null;
    o.pct_sem = p[0]; o.pct_s0 = p[1]; o.pct_s1 = p[2]; o.pct_s2 = p[3]; o.pct_s3 = p[4]; o.pct_s4 = p[5];
    o.acum_s0 = acum(p, 1); o.acum_s1 = acum(p, 2); o.acum_s2 = acum(p, 3); o.acum_s3 = acum(p, 4);
    o.meses_seg = seguidosT(k, i, t);
    return o;
  }
  function seguidosT(k, i, t) { var n = 0; for (var j = i; j >= 0; j--) { if (!tem(j)) continue; var v = dsci(pct(j, k, t)); if (!v) break; n++; } return n; }
  var COD_V = null;
  function geojsonUnid() {
    var i = S.i, t = S.tipo;
    if (!tem(i)) throw new Error("sem dado por área em " + nomeMes(D.meses[i].m));
    return Promise.all([geo(t), codigos()]).then(function (r) {
      COD_V = r[1]; var ix = idx(t);
      var fc = { type: "FeatureCollection", name: "monitor_secas_" + t + "_" + D.meses[i].m,
        crs: { type: "name", properties: { name: "urn:ogc:def:crs:OGC:1.3:CRS84" } },
        features: r[0].f.filter(function (f) { return ix[chaveN(f.n)] != null; }).map(function (f) { return { type: "Feature", properties: props(ix[chaveN(f.n)], i, t), geometry: poligonos(f.g) }; }) };
      var nome = "monitor_secas_" + t + "_" + D.meses[i].m;
      baixaBlob(new Blob([JSON.stringify(fc)], { type: "application/geo+json" }), nome + ".geojson");
      setTimeout(function () { baixaBlob(new Blob([qml("categoria")], { type: "application/xml" }), nome + ".qml"); }, 600);
      $("ms-exp-msg").textContent = "Baixados o .geojson e o estilo .qml (com o mesmo nome; o QGIS aplica as cores oficiais ao abrir a camada).";
    });
  }
  function geojsonOrig() {
    var i = S.i;
    return tracadoMes(i).then(function (o) {
      var fc = { type: "FeatureCollection", name: "monitor_secas_tracado_" + o.m,
        crs: { type: "name", properties: { name: "urn:ogc:def:crs:OGC:1.3:CRS84" } },
        features: o.cat.slice().sort(function (a, b) { return a.k - b.k; }).map(function (ct) { return { type: "Feature", properties: { mes: o.m, categoria: SIG[ct.k + 1], cat_num: ct.k, nivel: NIVEL[ct.k + 1], fonte: "Monitor de Secas do Brasil (ANA)" }, geometry: { type: "MultiPolygon", coordinates: ct.g } }; }) };
      var nome = "monitor_secas_tracado_" + o.m;
      baixaBlob(new Blob([JSON.stringify(fc)], { type: "application/geo+json" }), nome + ".geojson");
      setTimeout(function () { baixaBlob(new Blob([qml("categoria")], { type: "application/xml" }), nome + ".qml"); }, 600);
      $("ms-exp-msg").textContent = "Baixados o .geojson do traçado original (categorias isoladas, recortadas na Bahia) e o estilo .qml.";
    });
  }
  // estilo categorizado do QGIS com as cores oficiais
  function qml(campo) {
    function rgb(h) { return [1, 3, 5].map(function (j) { return parseInt(h.substr(j, 2), 16); }).join(",") + ",255"; }
    var cats = "", syms = "";
    CAT.forEach(function (ct, j) {
      cats += "<category symbol='" + j + "' value='" + SIG[j] + "' label='" + (j ? SIG[j] + " – " : "") + NIVEL[j] + "' render='true'/>";
      syms += "<symbol type='fill' name='" + j + "' alpha='1' clip_to_extent='1' force_rhr='0'><layer class='SimpleFill' enabled='1' locked='0' pass='0'><Option type='Map'><Option name='color' value='" + rgb(ct.c) + "' type='QString'/><Option name='outline_color' value='110,110,110,255' type='QString'/><Option name='outline_width' value='0.2' type='QString'/><Option name='outline_width_unit' value='MM' type='QString'/><Option name='style' value='solid' type='QString'/><Option name='outline_style' value='solid' type='QString'/></Option>" +
        "<prop k='color' v='" + rgb(ct.c) + "'/><prop k='outline_color' v='110,110,110,255'/><prop k='outline_width' v='0.2'/><prop k='style' v='solid'/><prop k='outline_style' v='solid'/></layer></symbol>";
    });
    return "<!DOCTYPE qgis PUBLIC 'http://mrcc.com/qgis.dtd' 'SYSTEM'>\n<qgis version='3.28.0' styleCategories='Symbology'><renderer-v2 type='categorizedSymbol' attr='" + campo + "' symbollevels='0' enableorderby='0' forceraster='0'><categories>" + cats + "</categories><symbols>" + syms + "</symbols></renderer-v2></qgis>\n";
  }

  // planilha Excel categorizada (ExcelJS, carregado só quando pedida)
  function planilha() {
    var i = S.i;
    if (!tem(i)) throw new Error("sem dado por área em " + nomeMes(D.meses[i].m));
    return Promise.all([window.ExcelJS ? null : carregaScript("https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js"), codigos()]).then(function (r) {
      COD_V = r[1];
      var X = window.ExcelJS, wb = new X.Workbook(), mes = nomeMes(D.meses[i].m), MES = mes.charAt(0).toUpperCase() + mes.slice(1);
      wb.creator = "INEMA – Meteorologia"; wb.created = new Date();
      function argb(h) { return "FF" + h.slice(1).toUpperCase(); }
      function pinta(cel, w) { var ct = cat(w); cel.fill = { type: "pattern", pattern: "solid", fgColor: { argb: argb(ct.c) } }; cel.font = { bold: true, color: { argb: argb(ct.t) } }; }
      function pintaDsci(cel, v) { cel.fill = { type: "pattern", pattern: "solid", fgColor: { argb: argb(corDsci(v)) } }; if (v > 300) cel.font = { bold: true, color: { argb: "FFFFFFFF" } }; else cel.font = { bold: true }; }
      var borda = { top: { style: "thin", color: { argb: "FFD7DEE6" } }, bottom: { style: "thin", color: { argb: "FFD7DEE6" } }, left: { style: "thin", color: { argb: "FFD7DEE6" } }, right: { style: "thin", color: { argb: "FFD7DEE6" } } };
      function cabecalho(ws, linha) { var rw = ws.getRow(linha); rw.eachCell(function (c) { c.font = { bold: true, color: { argb: "FFFFFFFF" } }; c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0B4F8A" } }; c.alignment = { vertical: "middle", horizontal: "center", wrapText: true }; c.border = borda; }); rw.height = 32; }
      function titulo(ws, txt, sub, ncol) {
        ws.mergeCells(1, 1, 1, ncol); ws.getCell(1, 1).value = txt; ws.getCell(1, 1).font = { bold: true, size: 14, color: { argb: "FF0B4F8A" } };
        ws.mergeCells(2, 1, 2, ncol); ws.getCell(2, 1).value = sub; ws.getCell(2, 1).font = { italic: true, size: 10, color: { argb: "FF5B6773" } };
      }
      var FONTE = "Fonte: Monitor de Secas do Brasil (ANA e parceiros) – mapa de " + mes + "; classificação por área: INEMA/Meteorologia. Gerado em " + hoje() + ".";
      var mun = D.municipios.map(function (m, k) { return props(k, i, "mun"); });
      var cont = [0, 0, 0, 0, 0, 0]; mun.forEach(function (o) { cont[o.cat_num + 1]++; });

      // 1. Resumo
      var ws = wb.addWorksheet("Resumo", { views: [{ showGridLines: false }] });
      ws.columns = [{ width: 12 }, { width: 26 }, { width: 18 }, { width: 18 }, { width: 22 }];
      titulo(ws, "Monitor de Secas – classificação dos municípios da Bahia – " + MES, FONTE, 5);
      ws.addRow([]); ws.addRow(["Categoria", "Nível de seca", "Nº de municípios", "% dos municípios", "% da área do estado (ANA)"]); cabecalho(ws, 4);
      var e = D.estado[i] || [];
      for (var j = 5; j >= 0; j--) {
        var rw = ws.addRow([SIG[j], NIVEL[j], cont[j], cont[j] / mun.length, e[j] != null ? e[j] / 100 : null]);
        pinta(rw.getCell(1), j - 1); pinta(rw.getCell(2), j - 1); rw.getCell(4).numFmt = "0.0%"; rw.getCell(5).numFmt = "0.0%"; rw.eachCell(function (c) { c.border = borda; });
      }
      var tot = ws.addRow(["Total", "", mun.length, 1, e.length ? 1 : null]); tot.font = { bold: true }; tot.getCell(4).numFmt = "0.0%"; tot.getCell(5).numFmt = "0.0%"; tot.eachCell(function (c) { c.border = borda; });
      ws.addRow([]);
      var de = dsciEst(i), rd = ws.addRow(["DSCI da Bahia", "", de]); rd.font = { bold: true }; pintaDsci(rd.getCell(3), de);
      ws.addRow(["", "Índice de severidade e cobertura da seca: 1·S0 + 2·S1 + 3·S2 + 4·S3 + 5·S4 (% da área), de 0 a 500."]).getCell(2).font = { italic: true, size: 9, color: { argb: "FF5B6773" } };
      ws.addRow([]);
      ws.addRow(["Abas: Municípios (lista completa, com filtros) · Por categoria (municípios agrupados pelo nível de seca) · Territórios · RPGA · Notas."]).getCell(1).font = { size: 9, color: { argb: "FF5B6773" } };

      // 2. Municípios (ordem alfabética, com filtro)
      var cols = [["Município", 30], ["Código IBGE", 13], ["Território de Identidade", 30], ["RPGA", 44], ["Categoria", 11], ["Nível de seca", 20], ["DSCI", 8], ["Mudança DSCI", 10], ["% sem seca", 9], ["% S0", 8], ["% S1", 8], ["% S2", 8], ["% S3", 8], ["% S4", 8], ["Meses seguidos com seca", 12]];
      ws = wb.addWorksheet("Municípios", { views: [{ state: "frozen", ySplit: 3, xSplit: 1 }] });
      ws.columns = cols.map(function (c) { return { width: c[1] }; });
      titulo(ws, "Classificação dos municípios – " + MES, FONTE, cols.length);
      ws.addRow(cols.map(function (c) { return c[0]; })); cabecalho(ws, 3);
      mun.slice().sort(function (a, b) { return a.nome.localeCompare(b.nome, "pt-BR"); }).forEach(function (o) {
        var rw = ws.addRow([o.nome, o.cod_ibge ? +o.cod_ibge : "", o.territorio, o.rpga || "", o.categoria, o.nivel, o.dsci, o.mud_dsci, o.pct_sem, o.pct_s0, o.pct_s1, o.pct_s2, o.pct_s3, o.pct_s4, o.meses_seg]);
        pinta(rw.getCell(5), o.cat_num); pinta(rw.getCell(6), o.cat_num); pintaDsci(rw.getCell(7), o.dsci);
        if (o.mud_dsci) rw.getCell(8).font = { color: { argb: o.mud_dsci > 0 ? "FFB30000" : "FF2E8B57" } };
        rw.eachCell({ includeEmpty: true }, function (c, n) { c.border = borda; if (n > 4) c.alignment = { horizontal: "center" }; });
      });
      ws.autoFilter = { from: { row: 3, column: 1 }, to: { row: 3 + mun.length, column: cols.length } };

      // 3. Por categoria (agrupado, do pior para sem seca)
      ws = wb.addWorksheet("Por categoria", { views: [{ state: "frozen", ySplit: 3 }] });
      ws.columns = [{ width: 30 }, { width: 13 }, { width: 30 }, { width: 8 }, { width: 12 }];
      titulo(ws, "Municípios por nível de seca – " + MES, FONTE, 5);
      ws.addRow(["Município", "Código IBGE", "Território de Identidade", "DSCI", "% da área com seca"]); cabecalho(ws, 3);
      for (j = 5; j >= 0; j--) {
        var grupo = mun.filter(function (o) { return o.cat_num === j - 1; }).sort(function (a, b) { return a.nome.localeCompare(b.nome, "pt-BR"); });
        var rg = ws.addRow([SIG[j] + (j ? " – " : " ") + NIVEL[j] + "  (" + grupo.length + " município" + (grupo.length === 1 ? "" : "s") + ")"]);
        ws.mergeCells(rg.number, 1, rg.number, 5); pinta(rg.getCell(1), j - 1); rg.height = 22;
        grupo.forEach(function (o) { var rw = ws.addRow([o.nome, o.cod_ibge ? +o.cod_ibge : "", o.territorio, o.dsci, 100 - o.pct_sem]); rw.eachCell(function (c) { c.border = borda; }); rw.getCell(4).alignment = rw.getCell(5).alignment = { horizontal: "center" }; });
        if (!grupo.length) ws.addRow(["(nenhum)"]).getCell(1).font = { italic: true, color: { argb: "FF5B6773" } };
      }

      // 4 e 5. Territórios e RPGA
      [["ter", "Territórios", "Território de Identidade"], ["rpga", "RPGA", "RPGA"]].forEach(function (tp) {
        if (!D.unid || !D.unid[tp[0]]) return;
        var lst = nomes(tp[0]).map(function (_, k) { return props(k, i, tp[0]); }).sort(function (a, b) { return b.dsci - a.dsci || a.nome.localeCompare(b.nome, "pt-BR"); });
        var c2 = [[tp[2], tp[0] === "rpga" ? 50 : 32]].concat(tp[0] === "ter" ? [["Nº de municípios", 11]] : [], [["Pior categoria", 11], ["Nível", 18], ["DSCI", 8], ["Mudança DSCI", 10], ["% sem seca", 9], ["% S0", 8], ["% S1", 8], ["% S2", 8], ["% S3", 8], ["% S4", 8], ["Meses seguidos com seca", 12]]);
        var w2 = wb.addWorksheet(tp[1], { views: [{ state: "frozen", ySplit: 3, xSplit: 1 }] });
        w2.columns = c2.map(function (c) { return { width: c[1] }; });
        titulo(w2, tp[2] + " – " + MES + " (ordem decrescente de DSCI)", FONTE, c2.length);
        w2.addRow(c2.map(function (c) { return c[0]; })); cabecalho(w2, 3);
        lst.forEach(function (o) {
          var v = [o.nome].concat(tp[0] === "ter" ? [D.municipios.filter(function (m) { return m.ter === o.nome; }).length] : [], [o.categoria, o.nivel, o.dsci, o.mud_dsci, o.pct_sem, o.pct_s0, o.pct_s1, o.pct_s2, o.pct_s3, o.pct_s4, o.meses_seg]);
          var rw = w2.addRow(v), b0 = tp[0] === "ter" ? 3 : 2;
          pinta(rw.getCell(b0), o.cat_num); pinta(rw.getCell(b0 + 1), o.cat_num); pintaDsci(rw.getCell(b0 + 2), o.dsci);
          rw.eachCell({ includeEmpty: true }, function (c, n) { c.border = borda; if (n > 1) c.alignment = { horizontal: "center" }; });
        });
        w2.autoFilter = { from: { row: 3, column: 1 }, to: { row: 3 + lst.length, column: c2.length } };
      });

      // 6. Notas
      ws = wb.addWorksheet("Notas", { views: [{ showGridLines: false }] });
      ws.columns = [{ width: 120 }];
      ["Notas", "", "Categorias do Monitor de Secas: S0 – seca fraca; S1 – moderada; S2 – grave; S3 – extrema; S4 – excepcional. “Sem Seca Relativa”: nenhuma parte da área em seca no mapa do mês.",
        "Categoria do município/território/RPGA: a pior categoria presente em alguma parte da área (mesmo critério do painel).",
        "% S0 … % S4: percentual da área em cada categoria (não acumulado). A soma com “% sem seca” dá 100 (pode diferir 1 ponto pelo arredondamento).",
        "DSCI (índice de severidade e cobertura da seca, adaptado do U.S. Drought Monitor): 1×%S0 + 2×%S1 + 3×%S2 + 4×%S3 + 5×%S4; vai de 0 (sem seca) a 500 (toda a área em seca excepcional).",
        "Mudança DSCI: diferença em relação ao mês anterior. Meses seguidos com seca: meses consecutivos com DSCI acima de zero até o mês da planilha.",
        "O mapa é elaborado mensalmente por consenso (ANA, instituições estaduais e federais, incluindo o INEMA) e retrata a seca no último dia do mês.",
        FONTE, "Painel: www.ba.gov.br/inema/tempo-e-clima/monitor-de-secas"].forEach(function (t, n) { var c = ws.addRow([t]).getCell(1); c.alignment = { wrapText: true, vertical: "top" }; if (!n) c.font = { bold: true, size: 14, color: { argb: "FF0B4F8A" } }; });

      return wb.xlsx.writeBuffer().then(function (buf) { baixaBlob(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), "Classificacao_Municipios_Seca_" + D.meses[i].m + ".xlsx"); });
    });
  }

  function sobre() {
    $("ms-sobre").innerHTML = "<p><b>O que é.</b> O Monitor de Secas do Brasil acompanha mensalmente a situação da seca, integrando conhecimento técnico e científico de instituições estaduais e federais. O mapa é elaborado por consenso, a partir de indicadores de chuva (SPI e outros), umidade do solo, vegetação, reservatórios e impactos observados.</p>" +
      "<p><b>Categorias.</b> S0 – seca fraca; S1 – moderada; S2 – grave; S3 – extrema; S4 – excepcional. A opção <b>Traçado original</b> mostra os polígonos do mapa oficial do mês, sem a classificação por área; os limites de municípios, territórios ou RPGA ficam por cima só como referência.</p>" +
      "<p><b>Índice de severidade e cobertura da seca (DSCI).</b> Adaptado do <i>Drought Severity and Coverage Index</i> do U.S. Drought Monitor, resume em um único número a extensão e a intensidade da seca numa área: DSCI = 1×(% em S0) + 2×(% em S1) + 3×(% em S2) + 4×(% em S3) + 5×(% em S4), com o percentual da área em cada categoria (não acumulado). Vai de 0 (nenhuma seca) a 500 (toda a área em seca excepcional). É o mesmo que somar os percentuais acumulados S0–S4 + S1–S4 + S2–S4 + S3–S4 + S4. Como referência, 100 equivale a toda a área em S0, 200 a toda a área em S1, e assim por diante. É um índice experimental, útil para comparar áreas e acompanhar a evolução no tempo.</p>" +
      "<p><b>Cálculo por área.</b> Para cada mês, o robô do INEMA baixa o mapa oficial (shapefile) e calcula a porcentagem da área de cada município, território de identidade e RPGA (Região de Planejamento e Gestão das Águas) em cada categoria e a pior categoria presente em alguma parte da área. Para o estado, usamos os percentuais oficiais da ANA (a soma das áreas confere com eles). O mapa é atualizado todo mês, a partir do dia 10, quando a ANA publica o mapa do mês anterior.</p>" +
      "<p><b>Mais informações:</b> <a href='https://monitordesecas.ana.gov.br/' target='_blank' rel='noopener'>monitordesecas.ana.gov.br</a> (mapas, relatórios e calendário de publicação) e <a href='https://droughtmonitor.unl.edu/About/AbouttheData/DSCI.aspx' target='_blank' rel='noopener'>DSCI no U.S. Drought Monitor</a>.</p>";
  }
  function url() { try { var q = new URLSearchParams(location.search); q.delete("municipio"); q.set("mes", D.meses[S.i].m); q.set("mapa", S.modo); q.set("por", S.tipo); if (S.sel != null) q.set("area", nomes()[S.sel]); else q.delete("area"); history.replaceState(null, "", location.pathname + "?" + q.toString() + location.hash); } catch (e) { /* ignora */ } }
})();
