/* Painel Monitor de Secas por município — INEMA / Meteorologia
   Dados: secas/secas.json (robô mensal: mapas do Monitor de Secas do Brasil/ANA cruzados com a malha municipal).
   Malha: estacoes/camadas/municipios.json. Tudo servido pelo jsDelivr (única origem liberada pelo CSP do ba.gov.br). */
(function () {
  "use strict";
  var REPO = "aldirioalmeida-cpu/previsao-municipios-ba";
  var BASE = window.INEMA_MS_BASE || ("https://cdn.jsdelivr.net/gh/" + REPO + "@main/");
  var RAIZ = document.getElementById("inema-secas");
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
  var MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  var MC = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  function nomeMes(m, curto) { var a = +m.slice(0, 4), i = +m.slice(5) - 1; return curto ? MC[i] + "/" + String(a).slice(2) : MESES[i] + " de " + a; }
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function norm(s) { return String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); }
  function json(u) { return fetch(u, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(r.status + " em " + u.split("/").pop()); return r.json(); }); }
  function carregaScript(u) { return new Promise(function (ok, erro) { var s = document.createElement("script"); s.src = u; s.onload = ok; s.onerror = function () { erro(new Error("não carregou " + u)); }; document.head.appendChild(s); }); }
  function carregaCss(u) { var l = document.createElement("link"); l.rel = "stylesheet"; l.href = u; document.head.appendChild(l); }

  var CSS = "#inema-secas{--az:#0b4f8a;--az2:#e8f0f8;--tx:#1d2733;--tx2:#5b6773;--ln:#d7dee6;--bg:#fff;color-scheme:light;font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:var(--tx);max-width:1400px;margin:0 auto;line-height:1.45}" +
    "#inema-secas *{box-sizing:border-box}#inema-secas [hidden]{display:none!important}#inema-secas h2{font-size:1.45rem;margin:0 0 .2rem;color:var(--az)}#inema-secas h3{font-size:1.05rem;margin:0 0 .5rem}" +
    ".ms-nav{display:flex;flex-wrap:wrap;gap:.3rem 1rem;font-size:.85rem;margin:.3rem 0 .6rem}.ms-nav a{color:var(--az)}.ms-atual{font-size:.85rem;color:var(--tx2);margin:0 0 .8rem}" +
    ".ms-aviso{background:#fff4e5;color:#7a4b00;border-radius:10px;padding:.7rem 1rem;margin:0 0 1rem;font-size:.88rem}" +
    ".ms-barra{position:sticky;top:var(--ms-topo,0px);z-index:30;background:#fff;border-bottom:1px solid var(--ln);padding:.5rem 0;margin:0 0 1rem;display:flex;flex-wrap:wrap;gap:.6rem 1.2rem;align-items:center}" +
    ".ms-rot{font-size:.74rem;font-weight:600;letter-spacing:.03em;color:var(--tx2);text-transform:uppercase;margin:0 .3rem 0 0}" +
    ".ms-mes{display:flex;align-items:center;gap:.35rem}.ms-mes select{font:inherit;font-size:.92rem;padding:.35rem .5rem;border:1px solid var(--ln);border-radius:8px;background:#fff;color:var(--tx)}" +
    ".ms-bt,.ms-chips button{font:inherit;font-size:.88rem;border:1px solid var(--ln);background:#fff;color:var(--tx);border-radius:999px;padding:.38rem .75rem;cursor:pointer;min-height:34px}" +
    ".ms-bt:hover,.ms-chips button:hover{border-color:var(--az)}.ms-chips{display:flex;flex-wrap:wrap;gap:.35rem}.ms-chips button[aria-pressed=true]{background:var(--az);border-color:var(--az);color:#fff}" +
    ".ms-grade{display:grid;grid-template-columns:minmax(0,1fr) 360px;gap:1rem;align-items:start}" +
    ".ms-mapa{position:relative;border:1px solid var(--ln);border-radius:12px;overflow:hidden;background:#eef3f7}#ms-map{height:620px}" +
    ".ms-tit{position:absolute;left:54px;top:10px;z-index:500;background:rgba(255,255,255,.94);border-radius:8px;padding:.4rem .65rem;font-size:.86rem;box-shadow:0 1px 4px rgba(0,0,0,.15);max-width:calc(100% - 70px)}" +
    ".ms-leg{position:absolute;left:10px;bottom:12px;z-index:500;background:rgba(255,255,255,.95);border-radius:8px;padding:.45rem .6rem;font-size:.78rem;box-shadow:0 1px 4px rgba(0,0,0,.15)}.ms-leg div{display:flex;align-items:center;gap:.4rem;margin:.1rem 0}.ms-leg i{width:16px;height:12px;border-radius:3px;border:1px solid rgba(0,0,0,.25);display:inline-block}" +
    ".ms-ctl{background:#fff;border-radius:4px;box-shadow:0 1px 5px rgba(0,0,0,.25)}.ms-ctl a{display:block;width:34px;height:34px;line-height:34px;text-align:center;font-size:18px;font-weight:700;color:#1d2733;text-decoration:none}" +
    ".ms-lado{display:flex;flex-direction:column;gap:1rem;min-width:0}.ms-box{border:1px solid var(--ln);border-radius:12px;padding:.85rem 1rem;background:#fff;min-width:0}" +
    ".ms-cont{display:grid;grid-template-columns:repeat(3,1fr);gap:.35rem}.ms-cont div{border-radius:8px;padding:.35rem .45rem;text-align:center}.ms-cont b{display:block;font-size:1.25rem;line-height:1.1}.ms-cont span{font-size:.7rem}" +
    ".ms-pilha{display:flex;height:18px;border-radius:5px;overflow:hidden;border:1px solid var(--ln);margin:.35rem 0}.ms-pilha i{display:block;height:100%}" +
    ".ms-nota{font-size:.8rem;color:var(--tx2);margin:.4rem 0 0}.ms-x{float:right;border:0;background:none;font-size:1.25rem;cursor:pointer;color:var(--tx2);min-width:30px;min-height:30px}" +
    ".ms-busca{position:relative}.ms-busca input{width:100%;font:inherit;font-size:.9rem;border:1px solid var(--ln);border-radius:8px;padding:.45rem .6rem}" +
    ".ms-sug{position:absolute;left:0;right:0;top:100%;z-index:900;background:#fff;border:1px solid var(--ln);border-radius:8px;box-shadow:0 4px 12px rgba(0,0,0,.12);max-height:260px;overflow:auto}.ms-sug button{display:block;width:100%;text-align:left;border:0;background:none;padding:.4rem .6rem;font:inherit;font-size:.88rem;cursor:pointer}.ms-sug button:hover{background:var(--az2)}" +
    ".ms-linha{display:flex;gap:1px;height:22px;margin:.3rem 0;overflow:hidden;border-radius:4px}.ms-linha i{flex:1;min-width:1px}" +
    ".ms-sec{margin-top:1.1rem}.ms-acoes{display:flex;flex-wrap:wrap;gap:.5rem;align-items:center;justify-content:space-between;margin:0 0 .6rem}" +
    ".ms-acoes select,.ms-acoes input{font:inherit;font-size:.88rem;border:1px solid var(--ln);border-radius:8px;padding:.35rem .5rem;background:#fff}" +
    ".ms-tabw{max-height:520px;overflow:auto;border:1px solid var(--ln);border-radius:10px}" +
    ".ms-tab{border-collapse:separate;border-spacing:0;width:100%;font-size:.85rem;font-variant-numeric:tabular-nums}.ms-tab th{position:sticky;top:0;background:var(--az);color:#fff;font-weight:600;padding:.4rem .45rem;text-align:right;white-space:nowrap;cursor:pointer;z-index:2}" +
    ".ms-tab th:first-child,.ms-tab td:first-child{text-align:left}.ms-tab td{padding:.32rem .45rem;border-bottom:1px solid #eef1f4;text-align:right;white-space:nowrap}.ms-tab tr:hover td{background:var(--az2);cursor:pointer}" +
    ".ms-tab .ch{display:inline-block;border-radius:5px;padding:.05rem .4rem;font-size:.76rem;font-weight:600}" +
    ".ms-sobre{margin-top:1rem}.ms-sobre summary{cursor:pointer;font-weight:600;color:var(--az)}.ms-sobre p{font-size:.9rem}" +
    ".ms-erro{background:#fdecea;color:#8a1c12;border-radius:6px;padding:.8rem 1rem}.ms-status{background:var(--az2);border-radius:6px;padding:.8rem 1rem}" +
    "#inema-secas button:focus-visible,#inema-secas select:focus-visible,#inema-secas input:focus-visible,#inema-secas a:focus-visible{outline:3px solid #f2b705;outline-offset:2px}" +
    "@media(max-width:1000px){.ms-grade{grid-template-columns:1fr}#ms-map{height:480px}}" +
    "@media(max-width:600px){#ms-map{height:400px}.ms-tit{font-size:.76rem;left:50px}.ms-barra{gap:.4rem .8rem}.ms-chips button,.ms-bt{padding:.32rem .6rem;font-size:.84rem}}";
  var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);

  RAIZ.innerHTML = "<h2>Monitor de Secas — municípios da Bahia</h2>" +
    "<p class='ms-nav'><b>Meteorologia:</b><a href='/inema/meteorologia'>Ferramentas</a><a href='/inema/meteorologia/chuva-nas-estacoes'>Chuva nas estações</a><a href='/inema/iniciativas/indice-de-precipitacao'>Boletins de chuva</a><a href='/inema/iniciativas/tendencia-climatica'>Tendência climática</a></p>" +
    "<p class='ms-atual' id='ms-atual'>Carregando…</p>" +
    "<div class='ms-aviso' role='note'><b>Fonte: Monitor de Secas do Brasil</b> (ANA, com instituições estaduais e federais, incluindo o INEMA). O mapa mensal é feito por consenso entre os especialistas e retrata a seca no último dia de cada mês, com base em indicadores de chuva, umidade do solo, vegetação e reservatórios. Os valores por município são calculados pelo INEMA cruzando o mapa oficial com a malha municipal.</div>" +
    "<div class='ms-barra' id='ms-barra'><div class='ms-mes'><span class='ms-rot'>Mês</span><button type='button' class='ms-bt' id='ms-ant' aria-label='Mês anterior'>‹</button><select id='ms-sel' aria-label='Mês do mapa'></select><button type='button' class='ms-bt' id='ms-prox' aria-label='Próximo mês'>›</button><button type='button' class='ms-bt' id='ms-play' title='Animar a sequência de mapas'>▶ Animar</button></div>" +
    "<div><span class='ms-rot'>Mapa</span><span class='ms-chips' id='ms-modo'><button type='button' data-m='pior' aria-pressed='true'>Pior categoria</button><button type='button' data-m='area' aria-pressed='false'>% da área com seca</button><button type='button' data-m='var' aria-pressed='false'>Mudança no mês</button></span></div></div>" +
    "<div class='ms-grade'><div class='ms-mapa'><div id='ms-map' role='region' aria-label='Mapa dos municípios'></div><div class='ms-tit' id='ms-tit'></div><div class='ms-leg' id='ms-leg'></div></div>" +
    "<div class='ms-lado'><div class='ms-box'><div class='ms-busca'><input type='search' id='ms-busca' placeholder='Procurar município…' aria-label='Procurar município' autocomplete='off'><div class='ms-sug' id='ms-sug' hidden></div></div></div>" +
    "<div class='ms-box' id='ms-ficha' hidden></div><div class='ms-box' id='ms-resumo'></div></div></div>" +
    "<div class='ms-sec ms-box'><h3>Bahia — área em cada categoria ao longo do tempo</h3><div id='ms-graf'></div><p class='ms-nota'>% da área do estado em cada categoria, segundo a ANA. Clique no gráfico para ver o mês no mapa.</p></div>" +
    "<div class='ms-sec ms-box'><div class='ms-acoes'><h3 style='margin:0' id='ms-t-tit'>Municípios</h3><span style='display:flex;gap:.4rem;flex-wrap:wrap'><select id='ms-f-reg' aria-label='Região climática'><option value=''>Todas as regiões</option></select><select id='ms-f-ter' aria-label='Território de identidade'><option value=''>Todos os territórios</option></select><button type='button' class='ms-bt' id='ms-csv'>⤓ CSV do mês</button><button type='button' class='ms-bt' id='ms-csv2'>⤓ CSV histórico</button></span></div>" +
    "<div class='ms-tabw'><table class='ms-tab' id='ms-tab'><thead></thead><tbody></tbody></table></div><p class='ms-nota'>Clique no título de uma coluna para ordenar e numa linha para ver o município. “Meses seguidos” conta os meses consecutivos com seca (S0 ou pior) até o mês escolhido.</p></div>" +
    "<details class='ms-sobre'><summary>Sobre o Monitor de Secas e o cálculo por município</summary><div id='ms-sobre'></div></details>";
  $("ms-map").innerHTML = "<div class='ms-status' style='margin:1rem'>Carregando mapa e dados…</div>";

  var D, MUN, L, mapa, CAMADA = [], S = { i: null, modo: "pior", mun: null, ord: { k: "pior", desc: true }, reg: "", ter: "" }, BA = [[-18.4, -46.7], [-8.5, -37.3]], anima = null;
  try { var q = new URLSearchParams(location.search); if (q.get("municipio")) S.munNome = q.get("municipio"); if (/^\d{4}-\d{2}$/.test(q.get("mes") || "")) S.mesUrl = q.get("mes"); if (["pior", "area", "var"].indexOf(q.get("mapa")) >= 0) S.modo = q.get("mapa"); } catch (e) { /* ignora */ }

  carregaCss("https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css");
  Promise.all([carregaScript("https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js"), json(BASE + "secas/secas.json"), json(BASE + "estacoes/camadas/municipios.json")])
    .then(function (r) { D = r[1]; MUN = r[2]; L = window.L; prepara(); })
    .catch(function (e) { $("ms-map").innerHTML = "<div class='ms-erro' style='margin:1rem'>Não foi possível carregar os dados (" + esc(e.message) + "). Tente recarregar a página.</div>"; $("ms-atual").textContent = ""; });

  function prepara() {
    var n = D.meses.length;
    S.i = n - 1;
    if (S.mesUrl) D.meses.forEach(function (m, i) { if (m.m === S.mesUrl) S.i = i; });
    var ult = D.meses[n - 1];
    $("ms-atual").innerHTML = "Mapa mais recente: <b>" + nomeMes(ult.m) + "</b>" + (ult.pub ? " (publicado pela ANA em " + ult.pub.split("-").reverse().join("/") + ")" : "") + " · histórico desde " + nomeMes(D.meses[0].m) + " · " + D.municipios.length + " municípios";
    $("ms-sel").innerHTML = D.meses.map(function (m, i) { return "<option value='" + i + "'>" + nomeMes(m.m) + "</option>"; }).reverse().join("");
    var regs = {}, ters = {}; D.municipios.forEach(function (m) { regs[m.reg] = 1; ters[m.ter] = 1; });
    $("ms-f-reg").innerHTML += Object.keys(regs).sort(cmp).map(function (r) { return "<option>" + esc(r) + "</option>"; }).join("");
    $("ms-f-ter").innerHTML += Object.keys(ters).sort(cmp).map(function (r) { return "<option>" + esc(r) + "</option>"; }).join("");
    montaMapa(); controles(); grafico(); sobre();
    if (S.munNome) D.municipios.forEach(function (m, k) { if (norm(m.n) === norm(S.munNome)) S.mun = k; });
    desenha();
    topo(); window.addEventListener("resize", topo);
  }
  function cmp(a, b) { return a.localeCompare(b, "pt-BR"); }
  function topo() {   // barras fixas do portal (ex.: barra de administração) ficam acima da barra de mês
    var h = 0; Array.prototype.forEach.call(document.querySelectorAll("body *"), function (e) { if (e.offsetHeight < 20 || e.offsetHeight > 200) return; if (getComputedStyle(e).position !== "fixed") return; var r = e.getBoundingClientRect(); if (r.top <= 1 && r.bottom > h && r.width > innerWidth / 2) h = r.bottom; });
    RAIZ.style.setProperty("--ms-topo", Math.round(h) + "px");
  }

  function ll(anel) { return anel.map(function (p) { return [p[1], p[0]]; }); }
  function montaMapa() {
    $("ms-map").innerHTML = "";
    mapa = L.map("ms-map", { preferCanvas: true, zoomSnap: .25, zoomDelta: .5, wheelPxPerZoomLevel: 160, minZoom: 5, maxZoom: 11 }).fitBounds(BA);
    L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}", { maxZoom: 16, attribution: "Mapa base © Esri · Monitor de Secas: ANA" }).addTo(mapa);
    var Rec = L.Control.extend({ options: { position: "topleft" }, onAdd: function () {
      var d = L.DomUtil.create("div", "leaflet-bar ms-ctl"); d.innerHTML = "<a href='#' role='button' title='Recentralizar o mapa' aria-label='Recentralizar o mapa'>⌖</a>";
      L.DomEvent.disableClickPropagation(d); d.firstChild.onclick = function (ev) { ev.preventDefault(); mapa.fitBounds(BA); }; return d; } });
    mapa.addControl(new Rec());
    var rend = L.canvas({ padding: .3 });
    MUN.f.forEach(function (f, k) {
      var p = L.polygon(f.g.map(ll), { renderer: rend, weight: .5, color: "#8a96a3", fillOpacity: .9 }).addTo(mapa);
      p.on("click", function () { escolhe(k, false); });
      p.on("mouseover", function () { p.setStyle({ weight: 2, color: "#1d2733" }); p.bindTooltip(dica(k), { sticky: true, opacity: .95 }).openTooltip(); });
      p.on("mouseout", function () { estilo(k); });
      CAMADA.push(p);
    });
    setTimeout(function () { mapa.invalidateSize(); mapa.fitBounds(BA); }, 300);
  }
  function tem(i) { return !!D.pior[i]; }   // meses em que o arquivo da ANA não permitiu o cálculo por município
  function dica(k) {
    var i = S.i;
    if (!tem(i)) return "<b>" + esc(D.municipios[k].n) + "</b><br>sem dado municipal neste mês";
    var w = D.pior[i][k], p = D.pct[i][k];
    return "<b>" + esc(D.municipios[k].n) + "</b><br>" + cat(w).s + "<br><span style='font-size:.8rem'>área com seca: " + (100 - p[0]) + "%</span>";
  }
  function corArea(v) { return v <= 0 ? "#f3f3f3" : v < 25 ? "#fff3b0" : v < 50 ? "#fcd37f" : v < 75 ? "#ffaa00" : v < 99.5 ? "#e05a00" : "#b30000"; }
  function corVar(d) { return d == null ? "#f3f3f3" : d >= 2 ? "#b30000" : d === 1 ? "#ff8c42" : d === 0 ? "#f3f3f3" : d === -1 ? "#9fd6a4" : "#2e8b57"; }
  function valorMapa(k) {
    var i = S.i;
    if (S.modo === "area") return 100 - D.pct[i][k][0];
    if (S.modo === "var") return i > 0 && tem(i - 1) ? D.pior[i][k] - D.pior[i - 1][k] : null;
    return D.pior[i][k];
  }
  function estilo(k) {
    if (!tem(S.i)) { CAMADA[k].setStyle({ fillColor: "#d9dee4", weight: k === S.mun ? 3 : .5, color: k === S.mun ? "#0b4f8a" : "#8a96a3" }); return; }
    var v = valorMapa(k), cor = S.modo === "area" ? corArea(v) : S.modo === "var" ? corVar(v) : cat(v).c;
    CAMADA[k].setStyle({ fillColor: cor, weight: k === S.mun ? 3 : .5, color: k === S.mun ? "#0b4f8a" : "#8a96a3" });
  }
  function legenda() {
    var it = S.modo === "area" ? [["#f3f3f3", "0%"], ["#fff3b0", "até 25%"], ["#fcd37f", "25–50%"], ["#ffaa00", "50–75%"], ["#e05a00", "75–99%"], ["#b30000", "100%"]]
      : S.modo === "var" ? [["#b30000", "piorou 2+ categorias"], ["#ff8c42", "piorou 1 categoria"], ["#f3f3f3", "sem mudança"], ["#9fd6a4", "melhorou 1 categoria"], ["#2e8b57", "melhorou 2+ categorias"]]
      : CAT.map(function (c) { return [c.c, c.s]; });
    $("ms-leg").innerHTML = it.map(function (x) { return "<div><i style='background:" + x[0] + "'></i>" + x[1] + "</div>"; }).join("");
  }

  function controles() {
    $("ms-sel").onchange = function () { para(); S.i = +this.value; desenha(); };
    $("ms-ant").onclick = function () { para(); if (S.i > 0) { S.i--; desenha(); } };
    $("ms-prox").onclick = function () { para(); if (S.i < D.meses.length - 1) { S.i++; desenha(); } };
    $("ms-play").onclick = function () {
      if (anima) { para(); return; }
      if (S.i >= D.meses.length - 1) S.i = Math.max(0, D.meses.length - 25);
      this.textContent = "❚❚ Parar";
      anima = setInterval(function () { if (S.i >= D.meses.length - 1) { para(); return; } S.i++; desenha(); }, 700);
    };
    $("ms-modo").onclick = function (e) { var b = e.target.closest("button"); if (!b) return; S.modo = b.dataset.m; desenha(); };
    var bi = $("ms-busca"), sg = $("ms-sug");
    bi.oninput = function () {
      var t = norm(bi.value.trim()); if (t.length < 2) { sg.hidden = true; return; }
      var r = D.municipios.map(function (m, k) { return [m, k]; }).filter(function (x) { return norm(x[0].n).indexOf(t) >= 0; }).slice(0, 12);
      sg.innerHTML = r.length ? r.map(function (x) { return "<button type='button' data-k='" + x[1] + "'>" + esc(x[0].n) + "</button>"; }).join("") : "<div class='ms-nota' style='padding:.4rem .6rem'>Nada encontrado.</div>";
      sg.hidden = false;
    };
    bi.onkeydown = function (e) { if (e.key === "Enter") { var b = sg.querySelector("button"); if (b) b.click(); } };
    sg.onclick = function (e) { var b = e.target.closest("button"); if (!b) return; sg.hidden = true; bi.value = ""; escolhe(+b.dataset.k, true); };
    document.addEventListener("click", function (e) { if (!e.target.closest(".ms-busca")) sg.hidden = true; });
    $("ms-f-reg").onchange = function () { S.reg = this.value; tabela(); };
    $("ms-f-ter").onchange = function () { S.ter = this.value; tabela(); };
    $("ms-tab").tHead.onclick = function (e) { var th = e.target.closest("th[data-k]"); if (!th) return; var k = th.dataset.k; S.ord = S.ord.k === k ? { k: k, desc: !S.ord.desc } : { k: k, desc: k !== "n" }; tabela(); };
    $("ms-tab").tBodies[0].onclick = function (e) { var tr = e.target.closest("tr[data-k]"); if (tr) escolhe(+tr.dataset.k, true); };
    $("ms-csv").onclick = function () { csvMes(); };
    $("ms-csv2").onclick = function () { csvHist(); };
  }
  function para() { if (anima) { clearInterval(anima); anima = null; $("ms-play").textContent = "▶ Animar"; } }
  function escolhe(k, centra) {
    S.mun = k; desenha();
    if (centra) mapa.fitBounds(CAMADA[k].getBounds(), { maxZoom: 9, padding: [40, 40] });
    if (innerWidth < 1000) $("ms-ficha").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function desenha() {
    $("ms-sel").value = S.i;
    [].forEach.call($("ms-modo").children, function (b) { b.setAttribute("aria-pressed", b.dataset.m === S.modo); });
    CAMADA.forEach(function (_, k) { estilo(k); });
    if (S.mun != null) CAMADA[S.mun].bringToFront();
    var m = D.meses[S.i];
    $("ms-tit").innerHTML = "<b>" + { pior: "Pior categoria de seca no município", area: "% da área do município com seca (S0–S4)", "var": "Mudança da pior categoria em relação ao mês anterior" }[S.modo] + "</b><br>" + nomeMes(m.m) +
      (tem(S.i) ? "" : "<br><span style='color:#9a4a00'>Sem dado por município neste mês (" + esc(m.obs || "arquivo indisponível") + "); veja a área do estado ao lado.</span>");
    legenda(); resumo(); ficha(); tabela(); marcaGrafico(); url();
  }

  function contagem(i) { var c = {}; CAT.forEach(function (x) { c[x.k] = 0; }); (D.pior[i] || []).forEach(function (w) { c[w]++; }); return c; }
  function resumo() {
    var i = S.i, c = contagem(i), e = D.estado[i], ant = i > 0 && tem(i) ? D.pior[i - 1] : null, piorou = 0, melhorou = 0;
    if (ant) D.pior[i].forEach(function (w, k) { if (w > ant[k]) piorou++; else if (w < ant[k]) melhorou++; });
    var h = "<h3>Resumo — " + nomeMes(D.meses[i].m) + "</h3>" + (tem(i) ? "<div class='ms-cont'>" + CAT.map(function (x) { return "<div style='background:" + x.c + ";color:" + x.t + "'><b>" + c[x.k] + "</b><span>" + x.s + "</span></div>"; }).join("") + "</div>" +
      "<p class='ms-nota'>Municípios pela pior categoria presente em alguma parte do território.</p>" : "<p class='ms-nota'>Sem dado por município neste mês.</p>");
    if (e) h += "<div style='margin-top:.6rem'><b style='font-size:.9rem'>Área da Bahia</b>" + pilha(e) + "<div class='ms-nota'>" + (100 - e[0]).toFixed(1).replace(".", ",") + "% do estado com seca" + (e[4] + e[5] > 0 ? " · " + (e[4] + e[5]).toFixed(1).replace(".", ",") + "% em seca extrema ou excepcional" : "") + "</div></div>";
    if (ant) h += "<p class='ms-nota'>Em relação a " + nomeMes(D.meses[i - 1].m) + ": <b style='color:#b30000'>" + piorou + "</b> municípios pioraram e <b style='color:#2e8b57'>" + melhorou + "</b> melhoraram.</p>";
    $("ms-resumo").innerHTML = h;
  }
  function pilha(p) { return "<div class='ms-pilha'>" + p.map(function (v, j) { return v > 0 ? "<i style='width:" + v + "%;background:" + CAT[j].c + "' title='" + CAT[j].s + ": " + String(v).replace(".", ",") + "%'></i>" : ""; }).join("") + "</div>"; }
  // meses seguidos com seca até o mês i (um mês sem dado municipal no meio não interrompe a contagem)
  function seguidos(k, i) { var n = 0; for (var j = i; j >= 0; j--) { if (!D.pior[j]) continue; if (D.pior[j][k] < 0) break; n++; } return n; }

  function ficha() {
    var el = $("ms-ficha"), k = S.mun;
    if (k == null) { el.hidden = true; return; }
    if (!tem(S.i)) { el.hidden = false; el.innerHTML = "<button type='button' class='ms-x' id='ms-fx' aria-label='Fechar'>×</button><h3>" + esc(D.municipios[k].n) + "</h3><p class='ms-nota'>Sem dado por município em " + nomeMes(D.meses[S.i].m) + ". Escolha outro mês.</p>"; $("ms-fx").onclick = function () { S.mun = null; desenha(); }; return; }
    var m = D.municipios[k], i = S.i, w = D.pior[i][k], p = D.pct[i][k], n = seguidos(k, i);
    var pior = -2, quando = null; D.pior.forEach(function (lin, j) { if (lin && lin[k] > pior) { pior = lin[k]; quando = j; } });
    var linha = D.pior.map(function (lin, j) { var c = lin ? cat(lin[k]) : { c: "repeating-linear-gradient(45deg,#ccc 0 2px,#fff 2px 4px)", s: "sem dado" }; return "<i style='background:" + c.c + (j === i ? ";outline:2px solid #0b4f8a" : "") + "' title='" + nomeMes(D.meses[j].m, true) + ": " + c.s + "'></i>"; }).join("");
    var ult12 = D.pior.slice(Math.max(0, i - 11), i + 1).filter(Boolean).map(function (lin) { return lin[k]; }), sec12 = ult12.filter(function (x) { return x >= 0; }).length;
    el.hidden = false;
    el.innerHTML = "<button type='button' class='ms-x' id='ms-fx' aria-label='Fechar'>×</button><h3>" + esc(m.n) + "</h3>" +
      "<div class='ms-nota' style='margin:0 0 .5rem'>Território " + esc(m.ter) + " · região " + esc(m.reg) + "</div>" +
      "<div><span class='ms-rot'>" + nomeMes(D.meses[i].m) + "</span> <span class='ch' style='display:inline-block;border-radius:6px;padding:.1rem .5rem;font-weight:700;background:" + cat(w).c + ";color:" + cat(w).t + "'>" + cat(w).s + "</span></div>" +
      pilha(p) + "<div class='ms-nota'>" + p.map(function (v, j) { return v ? CAT[j].s + " " + v + "%" : ""; }).filter(Boolean).join(" · ") + "</div>" +
      "<p class='ms-nota'><b>" + n + "</b> " + (n === 1 ? "mês" : "meses") + " seguidos com seca · " + sec12 + " dos últimos 12 meses com seca · pior registro: <b>" + cat(pior).s + "</b>" + (quando != null && pior >= 0 ? " (" + nomeMes(D.meses[quando].m, true) + ")" : "") + "</p>" +
      "<div class='ms-rot' style='margin-top:.6rem'>Histórico desde " + nomeMes(D.meses[0].m, true) + "</div><div class='ms-linha' title='Clique para ver o mês no mapa' id='ms-lin'>" + linha + "</div>" +
      "<div class='ms-nota' style='display:flex;justify-content:space-between'><span>" + nomeMes(D.meses[0].m, true) + "</span><span>" + nomeMes(D.meses[D.meses.length - 1].m, true) + "</span></div>" +
      "<button type='button' class='ms-bt' id='ms-csvm' style='margin-top:.5rem'>⤓ CSV deste município</button>";
    $("ms-fx").onclick = function () { S.mun = null; desenha(); };
    $("ms-lin").onclick = function (e) { var it = e.target.closest("i"); if (!it) return; para(); S.i = [].indexOf.call(this.children, it); desenha(); };
    $("ms-csvm").onclick = function () { csvMun(k); };
  }

  function tabela() {
    var i = S.i, ant = i > 0 ? D.pior[i - 1] : null;
    if (!tem(i)) { $("ms-tab").tHead.innerHTML = ""; $("ms-tab").tBodies[0].innerHTML = "<tr><td style='text-align:left;padding:1rem'>Sem dado por município em " + nomeMes(D.meses[i].m) + ".</td></tr>"; $("ms-t-tit").textContent = "Municípios — " + nomeMes(D.meses[i].m); return; }
    var lin = D.municipios.map(function (m, k) {
      var p = D.pct[i][k];
      return { k: k, n: m.n, ter: m.ter, reg: m.reg, pior: D.pior[i][k], area: 100 - p[0], s2: p[3] + p[4] + p[5], seg: seguidos(k, i), d: ant ? D.pior[i][k] - ant[k] : 0 };
    }).filter(function (r) { return (!S.reg || r.reg === S.reg) && (!S.ter || r.ter === S.ter); });
    var o = S.ord;
    lin.sort(function (a, b) { var x = a[o.k], y = b[o.k]; var r = typeof x === "string" ? x.localeCompare(y, "pt-BR") : x - y; return (o.desc ? -r : r) || b.area - a.area || a.n.localeCompare(b.n, "pt-BR"); });
    var cols = [["n", "Município"], ["ter", "Território"], ["pior", "Pior categoria"], ["area", "% área com seca"], ["s2", "% em S2 ou pior"], ["seg", "Meses seguidos"], ["d", "Mudança no mês"]];
    $("ms-tab").tHead.innerHTML = "<tr>" + cols.map(function (c) { return "<th data-k='" + c[0] + "'" + (c[0] === "ter" ? " style='text-align:left'" : "") + ">" + c[1] + (o.k === c[0] ? (o.desc ? " ▾" : " ▴") : "") + "</th>"; }).join("") + "</tr>";
    $("ms-tab").tBodies[0].innerHTML = lin.map(function (r) {
      var c = cat(r.pior);
      return "<tr data-k='" + r.k + "'" + (r.k === S.mun ? " style='font-weight:700'" : "") + "><td>" + esc(r.n) + "</td><td style='text-align:left'>" + esc(r.ter) + "</td><td><span class='ch' style='background:" + c.c + ";color:" + c.t + "'>" + c.s + "</span></td><td>" + r.area + "%</td><td>" + r.s2 + "%</td><td>" + r.seg + "</td><td style='color:" + (r.d > 0 ? "#b30000" : r.d < 0 ? "#2e8b57" : "inherit") + "'>" + (r.d > 0 ? "▲ " + r.d : r.d < 0 ? "▼ " + (-r.d) : "–") + "</td></tr>";
    }).join("");
    $("ms-t-tit").textContent = "Municípios — " + nomeMes(D.meses[i].m) + " (" + lin.length + ")";
  }

  // gráfico de área empilhada do estado (SVG)
  function grafico() {
    var W = 1000, H = 220, ml = 34, mr = 8, mt = 8, mb = 24, n = D.meses.length, e = D.estado;
    function X(j) { return ml + j / (n - 1) * (W - ml - mr); } function Y(v) { return mt + (1 - v / 100) * (H - mt - mb); }
    var s = "<svg viewBox='0 0 " + W + " " + H + "' width='100%' role='img' aria-label='Área da Bahia em cada categoria de seca ao longo do tempo' id='ms-svg' style='cursor:pointer'>";
    for (var v = 0; v <= 100; v += 25) s += "<line x1='" + ml + "' x2='" + (W - mr) + "' y1='" + Y(v) + "' y2='" + Y(v) + "' stroke='#eef1f4'/><text x='" + (ml - 4) + "' y='" + (Y(v) + 3) + "' font-size='10' text-anchor='end' fill='#5b6773'>" + v + "%</text>";
    // camadas acumuladas de baixo para cima: S4, S3, S2, S1, S0
    for (var c = 5; c >= 1; c--) {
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
  function marcaGrafico() { var l = $("ms-cur"); if (l && grafico.X) { var x = grafico.X(S.i); l.setAttribute("x1", x); l.setAttribute("x2", x); } }

  function baixa(txt, nome) { var b = new Blob(["﻿" + txt], { type: "text/csv;charset=utf-8" }), a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = nome; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
  var CAB = ["municipio", "territorio", "regiao", "mes", "pior_categoria", "pct_sem_seca", "pct_S0", "pct_S1", "pct_S2", "pct_S3", "pct_S4"];
  function linhaCsv(k, i) { var m = D.municipios[k]; if (!tem(i)) return [m.n, m.ter, m.reg, D.meses[i].m, "sem dado", "", "", "", "", "", ""].join(";"); var w = D.pior[i][k]; return [m.n, m.ter, m.reg, D.meses[i].m, w < 0 ? "sem seca" : "S" + w].concat(D.pct[i][k]).join(";"); }
  function csvMes() { var l = [CAB.join(";")]; D.municipios.forEach(function (_, k) { l.push(linhaCsv(k, S.i)); }); baixa(l.join("\r\n"), "monitor_secas_municipios_" + D.meses[S.i].m + ".csv"); }
  function csvMun(k) { var l = [CAB.join(";")]; D.meses.forEach(function (_, i) { l.push(linhaCsv(k, i)); }); baixa(l.join("\r\n"), "monitor_secas_" + norm(D.municipios[k].n).replace(/[^a-z0-9]+/g, "_") + ".csv"); }
  function csvHist() { var l = [CAB.join(";")]; D.meses.forEach(function (_, i) { D.municipios.forEach(function (_, k) { l.push(linhaCsv(k, i)); }); }); baixa(l.join("\r\n"), "monitor_secas_municipios_historico.csv"); }

  function sobre() {
    $("ms-sobre").innerHTML = "<p><b>O que é.</b> O Monitor de Secas do Brasil acompanha mensalmente a situação da seca, integrando conhecimento técnico e científico de instituições estaduais e federais. O mapa é elaborado por consenso, a partir de indicadores de chuva (SPI e outros), umidade do solo, vegetação, reservatórios e impactos observados.</p>" +
      "<p><b>Categorias.</b> S0 – seca fraca; S1 – moderada; S2 – grave; S3 – extrema; S4 – excepcional. A tabela de classificação está no site do Monitor de Secas.</p>" +
      "<p><b>Cálculo por município.</b> Para cada mês, o robô do INEMA baixa o mapa oficial (shapefile) e calcula a porcentagem da área de cada município em cada categoria e a pior categoria presente em alguma parte do município. Para o estado, usamos os percentuais oficiais da ANA (a soma das áreas municipais confere com eles). O mapa é atualizado todo mês, a partir do dia 10, quando a ANA publica o mapa do mês anterior.</p>" +
      "<p><b>Mais informações:</b> <a href='https://monitordesecas.ana.gov.br/' target='_blank' rel='noopener'>monitordesecas.ana.gov.br</a> (mapas, relatórios e calendário de publicação).</p>";
  }
  function url() { try { var q = new URLSearchParams(location.search); q.set("mes", D.meses[S.i].m); q.set("mapa", S.modo); if (S.mun != null) q.set("municipio", D.municipios[S.mun].n); else q.delete("municipio"); history.replaceState(null, "", location.pathname + "?" + q.toString() + location.hash); } catch (e) { /* ignora */ } }
})();
