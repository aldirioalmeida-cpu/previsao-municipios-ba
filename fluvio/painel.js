/* INEMA · Meteorologia — Rios da Bahia: nível (cota) e vazão das estações fluviométricas telemétricas da ANA.
   Monta a página dentro de #inema-rios. Dados no ramo "fluvio-dados" (robô fluvio/atualizar_ana.py, de hora em hora),
   servidos pelo jsDelivr: o info.json é lido pelo ramo e os demais arquivos pelo commit gravado nele. */
(function () {
  "use strict";
  var REPO = "aldirioalmeida-cpu/previsao-municipios-ba";
  var BASE_INFO = (window.INEMA_RIOS_BASE || ("https://cdn.jsdelivr.net/gh/" + REPO + "@fluvio-dados/")) + "fluvio/";
  var BASE = BASE_INFO;
  var LIMITE = "https://cdn.jsdelivr.net/gh/" + REPO + "@main/estacoes/camadas/limite.json";
  var RAIZ = document.getElementById("inema-rios");
  if (!RAIZ) return;

  // acessibilidade (trecho comum aos painéis do INEMA)
  (function (id) {
    var st = document.createElement("style");
    st.textContent = "#" + id + " :focus-visible{outline:3px solid #0b4f8a!important;outline-offset:2px!important}" +
      "@media (pointer:coarse){#" + id + " .leaflet-container.leaflet-touch-drag,#" + id + " .leaflet-container.leaflet-touch-drag.leaflet-touch-zoom{touch-action:pan-y!important}}";
    document.head.appendChild(st);
  })("inema-rios");

  var CSS =
    "#inema-rios{--az:#0b4f8a;--tx:#1d2733;--tx2:#4f5b67;--ln:#d7dee6;--cz:#f5f7f9;font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:var(--tx);font-size:15px;line-height:1.45;max-width:1400px;margin:0 auto}" +
    "#inema-rios h2{margin:0 0 4px;color:var(--az);font-size:1.5em;line-height:1.2}" +
    "#inema-rios .ir-nav{margin:0 0 6px;font-size:.88em;display:flex;flex-wrap:wrap;gap:4px 12px}#inema-rios .ir-nav a{color:var(--az)}" +
    "#inema-rios .ir-sub{margin:0 0 12px;color:var(--tx2);font-size:.9em}" +
    "#inema-rios .ir-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:0 0 12px}" +
    "#inema-rios .ir-kpi{background:#fff;border:1px solid var(--ln);border-radius:12px;padding:10px 12px}#inema-rios .ir-kpi b{display:block;font-size:1.45em;font-variant-numeric:tabular-nums}#inema-rios .ir-kpi span{font-size:.82em;color:var(--tx2)}" +
    "#inema-rios .ir-ctl{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;margin:0 0 10px}" +
    "#inema-rios .ir-ctl input,#inema-rios .ir-ctl select{font:inherit;border:1px solid #8a96a3;border-radius:8px;padding:6px 10px;min-height:38px;background:#fff;color:var(--tx)}" +
    "#inema-rios .ir-chips{display:inline-flex;flex-wrap:wrap;gap:4px}#inema-rios .ir-chips button{font:inherit;font-size:.88em;border:1px solid #8a96a3;background:#fff;color:var(--tx);border-radius:999px;padding:6px 12px;min-height:36px;cursor:pointer}" +
    "#inema-rios .ir-chips button[aria-pressed=true]{background:var(--az);border-color:var(--az);color:#fff}" +
    "#inema-rios .ir-app{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:14px;align-items:start}" +
    "#inema-rios #ir-map{height:560px;border:1px solid var(--ln);border-radius:12px;background:#eef1f4}" +
    "#inema-rios .ir-leg{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:.82em;color:var(--tx2);margin:6px 0 0}#inema-rios .ir-leg i{display:inline-block;width:12px;height:12px;border-radius:50%;margin-right:5px;vertical-align:-1px;border:1px solid rgba(0,0,0,.35)}" +
    "#inema-rios .ir-box{background:#fff;border:1px solid var(--ln);border-radius:12px;padding:12px;margin:0 0 12px}" +
    "#inema-rios .ir-box h3{margin:0 0 6px;font-size:1.08em;color:var(--az)}" +
    "#inema-rios .ir-tabw{max-height:560px;overflow:auto;border:1px solid var(--ln);border-radius:12px;background:#fff}" +
    "#inema-rios table{width:100%;border-collapse:collapse;font-size:.86em}#inema-rios th,#inema-rios td{padding:6px 8px;border-bottom:1px solid #e8edf2;text-align:left;white-space:nowrap}" +
    "#inema-rios th{position:sticky;top:0;background:var(--cz);z-index:1}#inema-rios th button{font:inherit;font-weight:700;background:none;border:0;padding:0;cursor:pointer;color:var(--tx)}" +
    "#inema-rios td.n{text-align:right;font-variant-numeric:tabular-nums}#inema-rios tbody tr{cursor:pointer}#inema-rios tbody tr:hover,#inema-rios tbody tr.sel{background:#eef5fc}" +
    "#inema-rios .ir-tag{display:inline-block;padding:1px 8px;border-radius:999px;font-size:.82em;font-weight:600;color:#fff}" +
    "#inema-rios .ir-ficha .ir-k{display:flex;flex-wrap:wrap;gap:6px 16px;margin:6px 0;font-size:.9em}#inema-rios .ir-ficha .ir-k b{font-variant-numeric:tabular-nums}" +
    "#inema-rios .ir-graf{overflow-x:auto}#inema-rios .ir-graf svg{display:block;width:100%;height:auto;}#inema-rios .ir-graf text{font-size:12px;fill:#4f5b67}" +
    "#inema-rios .ir-nota{font-size:.82em;color:var(--tx2);margin:6px 0 0}" +
    "#inema-rios details.ir-sobre{background:var(--cz);border:1px solid var(--ln);border-radius:12px;padding:8px 14px;margin:12px 0}#inema-rios details.ir-sobre summary{cursor:pointer;font-weight:700;color:var(--az)}" +
    "#inema-rios .ir-erro{background:#fff4e0;border:1px solid #f0c27a;border-radius:10px;padding:10px 14px}" +
    "#inema-rios .ir-app>div{min-width:0}" +
    "@media (max-width:900px){#inema-rios .ir-app{grid-template-columns:minmax(0,1fr)}#inema-rios .ir-ctl input{flex:1 1 100%}#inema-rios .ir-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}#inema-rios #ir-map{height:58vh;min-height:340px}}";

  var COR = { sobe: "#c0392b", desce: "#1f6fb2", estavel: "#5e8c4a", velho: "#a7b0ba" };
  var ROT = { sobe: "subindo", desce: "descendo", estavel: "estável", velho: "sem dado recente" };
  var CORP = function (p) { return p == null ? "#a7b0ba" : p >= 90 ? "#08306b" : p >= 75 ? "#2171b5" : p > 25 ? "#74a9cf" : p > 10 ? "#e6a23c" : "#b4471d"; };
  var ROTP = function (p) { return p == null ? "sem histórico" : p >= 90 ? "muito acima do normal" : p >= 75 ? "acima do normal" : p > 25 ? "normal para o mês" : p > 10 ? "abaixo do normal" : "muito abaixo do normal"; };
  var MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  var S = { cor: "tend", q: "", rio: "", ord: "d24", desc: true, sel: null };
  var INFO, EST = [], L, mapa, marc = {}, SER = {};

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function tc(s) {   // "Rio Do Peixe" -> "Rio do Peixe"; siglas de usinas em maiúsculas
    if (!s) return s;
    return String(s).toLowerCase().replace(/(^|[\s\-\/(])([a-zà-ú])/g, function (m, a, b) { return a + b.toUpperCase(); })
      .replace(/ (D[aeo]s?|E|Ou|Em|No|Na|Nos|Nas) /g, function (m) { return m.toLowerCase(); })
      .replace(/\b(Uhe|Pch|Cgh|Ute)\b/g, function (m) { return m.toUpperCase(); });
  }
  function json(u) { return fetch(u, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }); }
  function carregaScript(u) { return new Promise(function (ok, er) { var s = document.createElement("script"); s.src = u; s.onload = ok; s.onerror = function () { er(new Error("não carregou " + u)); }; document.head.appendChild(s); }); }
  function carregaCss(u) { var l = document.createElement("link"); l.rel = "stylesheet"; l.href = u; document.head.appendChild(l); }
  function nb(v, c) { return v == null ? "–" : v.toLocaleString("pt-BR", { minimumFractionDigits: c, maximumFractionDigits: c }); }
  function m2(cm) { return cm == null ? "–" : nb(cm / 100, 2) + " m"; }
  function sinal(v) { return v == null ? "–" : (v > 0 ? "+" : v < 0 ? "−" : "") + nb(Math.abs(v), 0) + " cm"; }
  function quando(t) { if (!t) return "–"; var d = t.slice(8, 10) + "/" + t.slice(5, 7); return d + " " + t.slice(11, 16); }
  function idadeH(t) { if (!t) return 1e9; var a = new Date(t + ":00-03:00").getTime(); return (Date.now() - a) / 36e5; }
  function situacao(e) { return idadeH(e.t) > 6 ? "velho" : e.tend || "velho"; }
  function cor(e) { return S.cor === "hist" ? (idadeH(e.t) > 6 ? COR.velho : CORP(e.pct)) : COR[situacao(e)]; }

  RAIZ.innerHTML = "<p class='ir-sub'>Carregando os dados dos rios…</p>";
  var css = document.createElement("style"); css.textContent = CSS; document.head.appendChild(css);
  carregaCss("https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css");
  var infoP = json(BASE_INFO + "info.json?t=" + Date.now()).then(function (j) {
    if (j.commit && /^[0-9a-f]{40}$/.test(j.commit) && BASE_INFO.indexOf("cdn.jsdelivr.net") >= 0) BASE = "https://cdn.jsdelivr.net/gh/" + REPO + "@" + j.commit + "/fluvio/";
    return j;
  });
  Promise.all([carregaScript("https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js"), infoP, infoP.then(function () { return json(BASE + "estacoes.json"); }), json(LIMITE).catch(function () { return null; })])
    .then(function (r) {
      L = window.L; INFO = r[1]; EST = r[2];
      EST.forEach(function (e) { e.n = tc(e.n) || e.c; e.rio = tc(e.rio); e.mun = tc(e.mun); });
      monta(r[3]);
    })
    .catch(function (e) { RAIZ.innerHTML = "<div class='ir-erro' role='alert'>Não foi possível carregar os dados dos rios agora (" + esc(e.message) + "). Tente de novo em alguns minutos. <button type='button' onclick='location.reload()'>Tentar de novo</button></div>"; });

  function monta(lim) {
    var rios = {}; EST.forEach(function (e) { if (e.rio) rios[e.rio] = 1; });
    RAIZ.innerHTML = "<h2>Rios da Bahia — nível e vazão</h2>" +
      "<p class='ir-nav'><b>Meteorologia:</b><a href='/inema/meteorologia'>Ferramentas</a><a href='/inema/meteorologia/chuva-nas-estacoes'>Chuva nas estações</a><a href='/inema/meteorologia/monitor-de-secas'>Monitor de Secas</a><a href='/inema/meteorologia/alertas'>Alertas</a></p>" +
      "<p class='ir-sub' id='ir-sub'></p><div class='ir-kpis' id='ir-kpis'></div>" +
      "<div class='ir-ctl'><input type='search' id='ir-q' placeholder='Buscar estação, rio ou município' aria-label='Buscar estação, rio ou município'>" +
      "<select id='ir-rio' aria-label='Filtrar por rio'><option value=''>Todos os rios</option>" + Object.keys(rios).sort(function (a, b) { return a.localeCompare(b, "pt-BR"); }).map(function (r) { return "<option>" + esc(r) + "</option>"; }).join("") + "</select>" +
      "<span>Cor no mapa:</span><span class='ir-chips' id='ir-cor'><button type='button' data-c='tend'>Tendência (6 h)</button><button type='button' data-c='hist'>Situação no mês (histórico)</button></span></div>" +
      "<div class='ir-app'><div><div id='ir-map' role='region' aria-label='Mapa das estações'></div><div class='ir-leg' id='ir-leg'></div></div>" +
      "<div><div class='ir-box ir-ficha' id='ir-ficha'><h3>Escolha uma estação</h3><p class='ir-nota'>Clique num ponto do mapa ou numa linha da tabela para ver o nível dos últimos 30 dias.</p></div>" +
      "<div class='ir-tabw'><table><thead id='ir-th'></thead><tbody id='ir-tb'></tbody></table></div></div></div>" +
      "<details class='ir-sobre'><summary>Sobre os dados</summary>" +
      "<p><b>Fonte:</b> Agência Nacional de Águas e Saneamento Básico (ANA), Hidro Webservice — estações fluviométricas telemétricas em operação na Bahia, operadas pelo INEMA, pelo Serviço Geológico do Brasil e por outras entidades. São dados brutos, transmitidos automaticamente e <b>sem consistência</b>: podem conter erros de sensor. Horários de Brasília.</p>" +
      "<p><b>Cota</b> é a altura da água na régua da estação (não é a profundidade do rio). Valores de estações diferentes não se comparam entre si; compare cada estação com ela mesma. Estações de usinas (UHE, PCH) medem o reservatório ou um trecho de rio controlado pela operação da barragem. <b>Vazão</b> é estimada pela curva-chave da estação e só existe onde a ANA a calcula.</p>" +
      "<p><b>Tendência</b>: variação da cota nas últimas 6 horas (subindo: +5 cm ou mais; descendo: −5 cm ou menos). Estações sem medição há mais de 6 horas aparecem em cinza.</p>" +
      "<p><b>Situação no mês</b>: posição da cota atual entre as cotas diárias registradas no mesmo mês em anos anteriores (estações convencionais com pelo menos 5 anos de dados; o histórico é montado aos poucos). As cotas oficiais de alerta e inundação ainda não estão incluídas: para avisos oficiais, consulte a Defesa Civil e o Serviço Geológico do Brasil.</p>" +
      "<p>O robô consulta a ANA de hora em hora; as estações transmitem a cada 15 minutos a algumas horas.</p></details>";
    var sub = RAIZ.querySelector("#ir-sub");
    sub.textContent = INFO.n_estacoes + " estações · última medição: " + quando(INFO.ultima_medicao) + " · atualizado em " + quando((INFO.gerado_em || "").slice(0, 16));
    kpis(); mapaMonta(lim); legenda(); tabela();
    RAIZ.querySelector("#ir-q").oninput = function () { S.q = this.value; tabela(); filtraMapa(); };
    RAIZ.querySelector("#ir-rio").onchange = function () { S.rio = this.value; tabela(); filtraMapa(true); };
    var bc = RAIZ.querySelectorAll("#ir-cor button");
    Array.prototype.forEach.call(bc, function (b) { b.setAttribute("aria-pressed", b.dataset.c === S.cor); b.onclick = function () { S.cor = b.dataset.c; Array.prototype.forEach.call(bc, function (x) { x.setAttribute("aria-pressed", x === b); }); pinta(); legenda(); }; });
    var q = new URLSearchParams(location.search).get("estacao");
    if (q && EST.some(function (e) { return e.c === q; })) abre(q);
  }

  function kpis() {
    var rec = EST.filter(function (e) { return idadeH(e.t) <= 6; });
    var sobe = rec.filter(function (e) { return e.tend === "sobe"; });
    var mx = rec.filter(function (e) { return e.d24 != null; }).sort(function (a, b) { return b.d24 - a.d24; })[0];
    var alto = rec.filter(function (e) { return e.pct != null && e.pct >= 90; });
    RAIZ.querySelector("#ir-kpis").innerHTML =
      "<div class='ir-kpi'><b>" + rec.length + "</b><span>estações com medição nas últimas 6 h (de " + EST.length + ")</span></div>" +
      "<div class='ir-kpi'><b style='color:" + COR.sobe + "'>" + sobe.length + "</b><span>com o nível subindo (+5 cm ou mais em 6 h)</span></div>" +
      "<div class='ir-kpi'><b>" + (mx ? sinal(mx.d24) : "–") + "</b><span>" + (mx ? "maior subida em 24 h: " + esc(mx.n) : "maior subida em 24 h") + "</span></div>" +
      "<div class='ir-kpi'><b>" + (INFO.n_com_historico ? alto.length : "–") + "</b><span>" + (INFO.n_com_historico ? "muito acima do normal do mês (de " + INFO.n_com_historico + " com histórico)" : "comparação com o histórico: em preparação") + "</span></div>";
  }

  function visiveis() {
    var q = S.q.trim().toLowerCase();
    return EST.filter(function (e) {
      if (S.rio && e.rio !== S.rio) return false;
      if (!q) return true;
      return [e.n, e.rio, e.mun, e.c].some(function (x) { return x && String(x).toLowerCase().indexOf(q) >= 0; });
    });
  }

  function mapaMonta(lim) {
    mapa = L.map("ir-map", { zoomSnap: .25, minZoom: 5, maxZoom: 14 }).fitBounds([[-18.4, -46.7], [-8.5, -37.3]]);
    L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}", { maxZoom: 16, attribution: "Mapa base © Esri · dados: ANA" }).addTo(mapa);
    L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}", { maxZoom: 16, opacity: .8 }).addTo(mapa);
    if (lim && lim.f) lim.f.forEach(function (f) { f.g.forEach(function (anel) { L.polyline(anel.map(function (p) { return [p[1], p[0]]; }), { color: "#1d2733", weight: 1.6, interactive: false }).addTo(mapa); }); });
    EST.forEach(function (e) {
      if (e.la == null || e.lo == null) return;
      var m = L.circleMarker([e.la, e.lo], { radius: 7, weight: 1.2, color: "#1d2733", fillColor: cor(e), fillOpacity: .95 }).addTo(mapa);
      m.bindTooltip("<b>" + esc(e.n) + "</b><br>" + esc(e.rio || "") + (e.mun ? " · " + esc(e.mun) : "") + "<br>Cota " + m2(e.cota) + " · 24 h: " + sinal(e.d24) + "<br>" + quando(e.t));
      m.on("click", function () { abre(e.c); });
      marc[e.c] = m;
    });
  }
  function pinta() { EST.forEach(function (e) { var m = marc[e.c]; if (m) m.setStyle({ fillColor: cor(e) }); }); }
  function filtraMapa(zoom) {
    var v = {}; visiveis().forEach(function (e) { v[e.c] = 1; });
    var b = [];
    EST.forEach(function (e) { var m = marc[e.c]; if (!m) return; if (v[e.c]) { if (!mapa.hasLayer(m)) m.addTo(mapa); b.push(m.getLatLng()); } else if (mapa.hasLayer(m)) mapa.removeLayer(m); });
    if (zoom && b.length) mapa.fitBounds(L.latLngBounds(b).pad(.3), { maxZoom: 10 });
  }
  function legenda() {
    var it = S.cor === "tend" ? ["sobe", "estavel", "desce", "velho"].map(function (k) { return [COR[k], ROT[k]]; })
      : [[CORP(95), "muito acima do normal (≥ P90)"], [CORP(80), "acima (P75–P90)"], [CORP(50), "normal (P25–P75)"], [CORP(20), "abaixo (P10–P25)"], [CORP(5), "muito abaixo (< P10)"], [COR.velho, "sem histórico ou sem dado recente"]];
    RAIZ.querySelector("#ir-leg").innerHTML = it.map(function (x) { return "<span><i style='background:" + x[0] + "'></i>" + x[1] + "</span>"; }).join("");
  }

  var COLS = [["n", "Estação"], ["rio", "Rio"], ["mun", "Município"], ["cota", "Cota"], ["d6", "6 h"], ["d24", "24 h"], ["vazao", "Vazão (m³/s)"], ["pct", "No mês"], ["t", "Medição"]];
  function tabela() {
    var v = visiveis(), o = S.ord, k = S.desc ? -1 : 1;
    v.sort(function (a, b) {
      var x = a[o], y = b[o];
      if (x == null && y == null) return a.n.localeCompare(b.n, "pt-BR"); if (x == null) return 1; if (y == null) return -1;
      return (typeof x === "string" ? x.localeCompare(y, "pt-BR") : x - y) * k;
    });
    RAIZ.querySelector("#ir-th").innerHTML = "<tr>" + COLS.map(function (c) { return "<th scope='col'" + (S.ord === c[0] ? " aria-sort='" + (S.desc ? "descending" : "ascending") + "'" : "") + "><button type='button' data-o='" + c[0] + "'>" + c[1] + (S.ord === c[0] ? (S.desc ? " ▾" : " ▴") : "") + "</button></th>"; }).join("") + "</tr>";
    RAIZ.querySelector("#ir-tb").innerHTML = v.map(function (e) {
      var s = situacao(e);
      return "<tr data-c='" + e.c + "' tabindex='0'" + (S.sel === e.c ? " class='sel'" : "") + "><td>" + esc(e.n) + "</td><td>" + esc(e.rio || "–") + "</td><td>" + esc(e.mun || "–") + "</td>" +
        "<td class='n'>" + m2(e.cota) + "</td><td class='n' style='color:" + (s === "velho" ? "inherit" : COR[e.tend] || "inherit") + "'>" + sinal(e.d6) + "</td><td class='n'>" + sinal(e.d24) + "</td>" +
        "<td class='n'>" + (e.vazao == null ? "–" : nb(e.vazao, e.vazao < 10 ? 2 : 0)) + "</td><td>" + (e.pct == null ? "–" : "<span class='ir-tag' style='background:" + CORP(e.pct) + "'>P" + e.pct + "</span>") + "</td>" +
        "<td" + (idadeH(e.t) > 6 ? " style='color:#9a5b00'" : "") + ">" + quando(e.t) + "</td></tr>";
    }).join("") || "<tr><td colspan='9'>Nenhuma estação encontrada.</td></tr>";
    Array.prototype.forEach.call(RAIZ.querySelectorAll("#ir-th button"), function (b) { b.onclick = function () { if (S.ord === b.dataset.o) S.desc = !S.desc; else { S.ord = b.dataset.o; S.desc = ["n", "rio", "mun"].indexOf(S.ord) < 0; } tabela(); }; });
    Array.prototype.forEach.call(RAIZ.querySelectorAll("#ir-tb tr[data-c]"), function (tr) {
      tr.onclick = function () { abre(tr.dataset.c); };
      tr.onkeydown = function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); abre(tr.dataset.c); } };
    });
  }

  function abre(c) {
    var e = EST.filter(function (x) { return x.c === c; })[0]; if (!e) return;
    S.sel = c; tabela();
    var m = marc[c]; if (m) { mapa.setView(m.getLatLng(), Math.max(mapa.getZoom(), 8)); m.openTooltip(); }
    try { var u = new URL(location.href); u.searchParams.set("estacao", c); history.replaceState(null, "", u); } catch (er) { /* ignora */ }
    var f = RAIZ.querySelector("#ir-ficha");
    f.innerHTML = "<h3>" + esc(e.n) + "</h3><div class='ir-nota'>" + esc([e.rio, e.mun].filter(Boolean).join(" · ")) + " · código ANA " + esc(e.c) + (e.op ? " · operadora " + esc(e.op) : "") + (e.area ? " · área de drenagem " + nb(e.area, 0) + " km²" : "") + "</div>" +
      "<div class='ir-k'><span>Cota: <b>" + m2(e.cota) + "</b></span><span>6 h: <b>" + sinal(e.d6) + "</b></span><span>24 h: <b>" + sinal(e.d24) + "</b></span>" +
      (e.vazao != null ? "<span>Vazão: <b>" + nb(e.vazao, e.vazao < 10 ? 2 : 0) + " m³/s</b></span>" : "") +
      (e.chuva24 ? "<span>Chuva 24 h na estação: <b>" + nb(e.chuva24, 1) + " mm</b></span>" : "") +
      "<span>Máx. 30 dias: <b>" + m2(e.max30) + "</b></span><span>Medição: <b>" + quando(e.t) + "</b></span></div>" +
      (e.pct != null ? "<div class='ir-nota'>No mês: <span class='ir-tag' style='background:" + CORP(e.pct) + "'>" + ROTP(e.pct) + " (P" + e.pct + ")</span> — comparado a " + e.anos_ref + " anos de registros de " + MES[new Date().getMonth()] + ".</div>" : "") +
      "<div class='ir-graf' id='ir-g'><p class='ir-nota'>Carregando a série…</p></div>";
    (SER[c] ? Promise.resolve(SER[c]) : json(BASE + "serie/" + c + ".json").then(function (s) { SER[c] = s; return s; }))
      .then(function (s) { RAIZ.querySelector("#ir-g").innerHTML = grafico(s, e); })
      .catch(function () { RAIZ.querySelector("#ir-g").innerHTML = "<p class='ir-nota'>Série indisponível.</p>"; });
  }

  function grafico(s, e) {
    var gw = RAIZ.querySelector("#ir-g"), W = Math.max(300, Math.min(900, Math.round((gw && gw.clientWidth) || 640))), H = 220, pe = 46, pd = 8, pt = 10, pb = 28;
    var i0 = -1; s.cota.some(function (v, i) { if (v != null) { i0 = i; return true; } return false; });
    if (i0 < 0) return "<p class='ir-nota'>Sem medições de cota nos últimos 30 dias.</p>";
    var ini = Math.max(0, Math.min(i0, s.cota.length - 73));      // recorta ao período com dados (no mínimo 3 dias)
    s = { t0: s.t0, cota: s.cota.slice(ini), vazao: s.vazao.slice(ini) };
    var n = s.cota.length, t0 = new Date(s.t0 + ":00-03:00").getTime() + ini * 36e5;
    var vals = s.cota.filter(function (v) { return v != null; });
    var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
    if (e.ref) { lo = Math.min(lo, e.ref[0]); hi = Math.max(hi, e.ref[4]); }
    var pad = Math.max(5, (hi - lo) * .08); lo -= pad; hi += pad;
    function x(i) { return pe + (W - pe - pd) * i / (n - 1); } function y(v) { return pt + (H - pt - pb) * (1 - (v - lo) / (hi - lo)); }
    var o = "<svg viewBox='0 0 " + W + " " + H + "' role='img' aria-label='Cota da estação nos últimos 30 dias'>";
    if (e.ref) o += "<rect x='" + pe + "' y='" + y(e.ref[4]) + "' width='" + (W - pe - pd) + "' height='" + Math.max(0, y(e.ref[0]) - y(e.ref[4])) + "' fill='#dbe9f6'/><line x1='" + pe + "' x2='" + (W - pd) + "' y1='" + y(e.ref[2]) + "' y2='" + y(e.ref[2]) + "' stroke='#6c8fb3' stroke-dasharray='4 3'/>";
    for (var k = 0; k <= 4; k++) { var v = lo + (hi - lo) * k / 4; o += "<line x1='" + pe + "' x2='" + (W - pd) + "' y1='" + y(v) + "' y2='" + y(v) + "' stroke='#e8edf2'/><text x='" + (pe - 6) + "' y='" + (y(v) + 4) + "' text-anchor='end'>" + nb(v / 100, 2) + "</text>"; }
    var dias = n / 24, passo = dias <= 5 ? 1 : dias <= 12 ? 2 : 5, h0 = new Date(t0).getHours(), cont = 0;
    for (var i = (24 - h0) % 24; i < n; i += 24) {           // marcas à meia-noite (hora de Brasília)
      if (cont++ % passo) continue;
      var dd = new Date(t0 + i * 36e5);
      o += "<line x1='" + x(i) + "' x2='" + x(i) + "' y1='" + pt + "' y2='" + (H - pb) + "' stroke='#eef2f6'/><text x='" + x(i) + "' y='" + (H - 8) + "' text-anchor='middle'>" + ("0" + dd.getDate()).slice(-2) + "/" + ("0" + (dd.getMonth() + 1)).slice(-2) + "</text>";
    }
    var seg = [], pts = [];
    s.cota.forEach(function (v, i) { if (v == null) { if (pts.length) seg.push(pts); pts = []; } else pts.push(x(i).toFixed(1) + "," + y(v).toFixed(1)); });
    if (pts.length) seg.push(pts);
    seg.forEach(function (p) { o += p.length === 1 ? "<circle cx='" + p[0].split(",")[0] + "' cy='" + p[0].split(",")[1] + "' r='2' fill='#0b4f8a'/>" : "<polyline fill='none' stroke='#0b4f8a' stroke-width='2' points='" + p.join(" ") + "'/>"; });
    o += "<text x='" + pe + "' y='" + (pt + 2) + "' dy='8' style='font-weight:600'>cota (m)</text></svg>";
    var temV = s.vazao.some(function (v) { return v != null; });
    var nota = "<p class='ir-nota'>Cota horária (última leitura de cada hora), em metros na régua da estação." + (i0 > 24 ? " Os dias anteriores ainda estão sendo baixados da ANA e aparecem aos poucos." : "") + (e.ref ? " Faixa azul: entre os percentis 10 e 90 das cotas diárias de " + MES[new Date().getMonth()] + " em anos anteriores; tracejado: mediana." : "") + (temV ? " Vazão da última medição: " + (e.vazao == null ? "–" : nb(e.vazao, e.vazao < 10 ? 2 : 0) + " m³/s") + "." : "") + "</p>";
    return o + nota;
  }
})();
