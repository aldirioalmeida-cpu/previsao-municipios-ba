/* Painel El Niño / La Niña e oceanos — INEMA
   Dados: enos.json (robô diário: NOAA/CPC índices semanais Niño relativos e simples, RONI, ONI, situação oficial;
   NOAA/PSL TNA e TSA). Índice único do painel: o relativo (RONI e sua versão semanal); o ONI só na comparação. */
(function () {
  "use strict";
  var RAIZ = document.getElementById("inema-enos");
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
  })("inema-enos", true);
  if (!RAIZ || RAIZ.getAttribute("data-ok")) return;
  RAIZ.setAttribute("data-ok", "1");
  var BASE = "https://cdn.jsdelivr.net/gh/aldirioalmeida-cpu/previsao-municipios-ba@main/";
  var CPC = "https://www.cpc.ncep.noaa.gov/products/analysis_monitoring/enso_update/";
  // figuras geradas pelo robô: lidas direto do GitHub (atualizam em minutos; o jsDelivr segura versões antigas)
  var RAW = "https://raw.githubusercontent.com/aldirioalmeida-cpu/previsao-municipios-ba/dados-enos/";   // mapas de TSM: ramo de dados do robô
  var TEND = RAIZ.getAttribute("data-tendencia") || "";

  var CSS = [
    "#inema-enos{--az:#0b4f8a;--az2:#e8f0f8;--tx:#1d2733;--tx2:#5b6773;--ln:#d7dee6;--cz:#f5f7f9;--en:#d6452f;--en2:#f39a6b;--ln2:#5b9bd5;--la:#1f4e9c;--neu:#9aa5b1;font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:var(--tx);font-size:15px;line-height:1.45;max-width:1280px;margin:0 auto 28px}",
    "#inema-enos *{box-sizing:border-box}",
    "#inema-enos .ie-topo{display:flex;flex-wrap:wrap;gap:12px;align-items:flex-end;justify-content:space-between;margin:0 0 14px}",
    "#inema-enos h2.ie-tit{margin:0;font-size:1.55em;color:var(--az);line-height:1.15}",
    "#inema-enos .ie-sub{margin:4px 0 0;color:var(--tx2);font-size:.92em}",
    "#inema-enos .ie-bol{display:flex;flex-wrap:wrap;align-items:stretch;gap:14px 22px;background:#fff;border:1px solid var(--ln);border-radius:14px;padding:16px 18px;margin:0 0 20px;box-shadow:0 2px 10px rgba(20,40,70,.06)}",
    "#inema-enos .ie-bol .tx{flex:1 1 320px;display:flex;flex-direction:column;justify-content:center}",
    "#inema-enos .ie-bol .etq{font-size:.72em;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--az)}",
    "#inema-enos .ie-bol h3{margin:2px 0 4px;font-size:1.25em;color:var(--tx);line-height:1.2}",
    "#inema-enos .ie-bol p{margin:0;font-size:.9em;color:var(--tx2)}",
    "#inema-enos a.ie-bol-ult{flex:0 1 280px;display:flex;flex-direction:column;gap:2px;padding:14px 16px;border-radius:12px;text-decoration:none;color:var(--tx);background:linear-gradient(135deg,#fff 0%,var(--az2) 100%);border:1px solid #c9d9ea;transition:box-shadow .15s,transform .15s}",
    "#inema-enos a.ie-bol-ult:hover{box-shadow:0 4px 14px rgba(11,79,138,.18);transform:translateY(-1px)}",
    "#inema-enos .ie-bol-ult .dt{font-size:1.6em;font-weight:700;letter-spacing:-.02em;font-variant-numeric:tabular-nums;line-height:1.15}",
    "#inema-enos .ie-bol-ult .sem{font-size:.84em;color:var(--tx2)}",
    "#inema-enos .ie-bol-ult .bt{align-self:flex-start;margin-top:8px;background:var(--az);color:#fff;font-weight:600;font-size:.88em;padding:6px 14px;border-radius:999px}",
    "#inema-enos .ie-hero{display:grid;grid-template-columns:minmax(0,300px) minmax(0,1fr);gap:16px;background:linear-gradient(135deg,#fff 0%,var(--hf,#fff4ef) 100%);border:1px solid var(--ln);border-radius:16px;padding:16px;margin:0 0 14px}",
    "#inema-enos .ie-gauge svg{width:100%;height:auto;display:block}",
    "#inema-enos .ie-est small{display:block;text-transform:uppercase;letter-spacing:.04em;font-size:.78em;color:var(--tx2)}",
    "#inema-enos .ie-est h3{margin:2px 0 6px;font-size:1.7em;line-height:1.1;color:var(--hc,#d6452f)}",
    "#inema-enos .ie-chips{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}",
    "#inema-enos .ie-chip{border:1px solid var(--ln);background:#fff;border-radius:999px;padding:4px 10px;font-size:.85em}",
    "#inema-enos .ie-chip b{font-variant-numeric:tabular-nums}",
    "#inema-enos .ie-noaa{background:#fff;border:1px solid var(--ln);border-radius:10px;padding:8px 12px;font-size:.88em;margin-top:8px}",
    "#inema-enos .ie-noaa q{font-style:italic;color:var(--tx)}",
    "#inema-enos .ie-noaa small{display:block;color:var(--tx2);margin-bottom:2px}",
    "#inema-enos .ie-regs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:0 0 14px}",
    "#inema-enos .ie-reg{background:#fff;border:1px solid var(--ln);border-radius:12px;padding:10px 12px;cursor:pointer}",
    "#inema-enos .ie-reg:focus-visible{outline:3px solid var(--az);outline-offset:2px}#inema-enos .ie-reg.on{border-color:var(--az);box-shadow:0 0 0 1px var(--az) inset}",
    "#inema-enos .ie-reg small{display:block;color:var(--tx2);font-size:.8em}",
    "#inema-enos .ie-reg strong{font-size:1.5em;font-variant-numeric:tabular-nums}",
    "#inema-enos .ie-reg strong{margin-right:6px}#inema-enos .ie-reg em{font-style:normal;font-size:.82em;color:var(--tx2);display:inline-block;white-space:nowrap}",
    "#inema-enos .ie-reg svg{width:100%;height:34px;display:block;margin-top:4px}",
    "#inema-enos .ie-reg small.ie-l2{margin-top:2px;font-size:.78em}",
    "#inema-enos .ie-cmp{background:var(--cz);border-left:4px solid #1d2733;border-radius:0 8px 8px 0;padding:8px 12px;margin:8px 0 0;font-size:.88em}",
    "#inema-enos .ie-cx{background:#fff;border:1px solid var(--ln);border-radius:12px;padding:12px;margin:0 0 14px}",
    "#inema-enos .ie-cx h3{margin:0;font-size:1.05em;color:var(--az)}",
    "#inema-enos .ie-cxt{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;justify-content:space-between;margin:0 0 8px}",
    "#inema-enos .ie-grp{display:flex;flex-wrap:wrap;gap:4px}",
    "#inema-enos button.ie-b{font:inherit;font-size:.85em;border:1px solid var(--ln);background:#fff;color:var(--tx);border-radius:999px;padding:4px 10px;cursor:pointer}",
    "#inema-enos button.ie-b.on{background:var(--az);border-color:var(--az);color:#fff}",
    "#inema-enos .ie-graf svg{width:100%;height:auto;display:block}",
    "#inema-enos .ie-nota{font-size:.84em;color:var(--tx2);margin:6px 0 0}",
    "#inema-enos .ie-2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px}",
    "#inema-enos table.ie-tab{width:100%;border-collapse:collapse;font-size:.88em}",
    "#inema-enos table.ie-tab th,#inema-enos table.ie-tab td{border:0;border-bottom:1px solid var(--ln);padding:4px 6px;text-align:left}",
    "#inema-enos table.ie-tab td.n{text-align:right;font-variant-numeric:tabular-nums;font-weight:600}",
    "#inema-enos table.ie-tab tr.atual td{background:#fff4ef;font-weight:700}",
    "#inema-enos .ie-imp{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}",
    "#inema-enos .ie-imp div{border-radius:12px;padding:10px 12px;font-size:.9em}",
    "#inema-enos .ie-imp h4{margin:0 0 4px;font-size:1em}",
    "#inema-enos .ie-imp ul{margin:0;padding-left:18px}",
    "#inema-enos .ie-gal{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}",
    "#inema-enos .ie-gal figure{margin:0;border:1px solid var(--ln);border-radius:12px;overflow:hidden;background:#fff}",
    "#inema-enos .ie-gal img{width:100%;height:auto;display:block;background:#f0f2f5;min-height:120px}",
    "#inema-enos .ie-gal figcaption{font-size:.84em;padding:6px 10px;color:var(--tx2)}",
    "#inema-enos .ie-tsm{display:grid;grid-template-columns:minmax(0,.85fr) minmax(0,1.15fr);gap:12px;align-items:start}",
    "#inema-enos .ie-tsm figure{margin:0;border:1px solid var(--ln);border-radius:12px;overflow:hidden;background:#fff}",
    "#inema-enos .ie-tsm img{width:100%;height:auto;display:block;background:#f0f2f5;min-height:160px}",
    "#inema-enos .ie-tsm figcaption{font-size:.84em;padding:6px 10px;color:var(--tx2)}",
    "@media (max-width:900px){#inema-enos .ie-tsm{grid-template-columns:1fr}}",
    "#inema-enos details.ie-ajuda{background:var(--cz);border:1px solid var(--ln);border-radius:12px;padding:8px 14px;font-size:.92em;margin:0 0 14px}",
    "#inema-enos details.ie-ajuda summary{cursor:pointer;font-weight:600;color:var(--az)}",
    "#inema-enos .ie-fonte{font-size:.8em;color:var(--tx2)}",
    "#inema-enos .ie-aviso{background:#fff4e0;border:1px solid #f0c27a;border-radius:10px;padding:8px 12px;margin:0 0 12px;font-size:.9em}",
    "#inema-enos .ie-carr{padding:40px;text-align:center;color:var(--tx2)}",
    "@media (max-width:900px){#inema-enos .ie-hero{grid-template-columns:1fr}#inema-enos .ie-gauge{max-width:320px;margin:0 auto}#inema-enos .ie-regs{grid-template-columns:repeat(2,minmax(0,1fr))}#inema-enos .ie-2,#inema-enos .ie-imp{grid-template-columns:minmax(0,1fr)}#inema-enos .ie-gal{grid-template-columns:1fr 1fr}}",
    "@media (max-width:560px){#inema-enos{font-size:14px}#inema-enos .ie-gal{grid-template-columns:1fr}#inema-enos a.ie-bol-ult{flex-basis:100%}#inema-enos .ie-est h3{font-size:1.4em}}"
  ].join("\n");
  var st = document.createElement("style");
  st.textContent = CSS;
  document.head.appendChild(st);
  RAIZ.innerHTML = "<div class='ie-carr'>Carregando o monitoramento oceânico…</div>";

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function f1(v) { return v == null || isNaN(v) ? "–" : (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
  function f2(v) { return v == null || isNaN(v) ? "–" : (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function t1(v) { return v.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
  var MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  function dBR(iso) { var p = iso.split("-"); return +p[2] + " " + MES[+p[1] - 1] + " " + p[0]; }
  var TRI = { DJF: "dez–fev", JFM: "jan–mar", FMA: "fev–abr", MAM: "mar–mai", AMJ: "abr–jun", MJJ: "mai–jul", JJA: "jun–ago", JAS: "jul–set", ASO: "ago–out", SON: "set–nov", OND: "out–dez", NDJ: "nov–jan" };
  function tri(s, a) { return (TRI[s] || s) + " " + a; }
  function corV(v) { return v >= 1.5 ? "#b2182b" : v >= 0.5 ? "#ef8a62" : v <= -1.5 ? "#2166ac" : v <= -0.5 ? "#67a9cf" : "#b8c0c8"; }
  // a mesma escala para texto: tons mais escuros, legíveis sobre o branco
  function corT(v) { return v >= 1.5 ? "#b2182b" : v >= 0.5 ? "#b4501f" : v <= -1.5 ? "#2166ac" : v <= -0.5 ? "#2a6f9f" : "#4b5763"; }
  function r1(v) { return Math.round(v * 10) / 10; }
  function seta(v) { return v >= 0.05 ? "▲ " : v <= -0.05 ? "▼ " : "■ "; }
  function classe(v) {
    var a = Math.abs(v), fase = v >= 0.5 ? "El Niño" : v <= -0.5 ? "La Niña" : null;
    if (!fase) return { fase: "Neutro", int: "", txt: "Neutralidade" };
    var int = a >= 2 ? "muito forte" : a >= 1.5 ? "forte" : a >= 1 ? "moderado" : "fraco";
    if (fase === "La Niña") int = int.replace(/o$/, "a").replace("fort", "fort");
    return { fase: fase, int: int, txt: fase + " " + int };
  }
  var STATUS = {
    "el niño advisory": ["Alerta de El Niño", "El Niño está em curso e deve continuar"],
    "la niña advisory": ["Alerta de La Niña", "La Niña está em curso e deve continuar"],
    "el niño watch": ["Vigilância de El Niño", "condições favoráveis à formação de El Niño nos próximos meses"],
    "la niña watch": ["Vigilância de La Niña", "condições favoráveis à formação de La Niña nos próximos meses"],
    "final el niño advisory": ["Aviso final de El Niño", "o El Niño terminou"],
    "final la niña advisory": ["Aviso final de La Niña", "a La Niña terminou"],
    "not active": ["Sistema de alerta inativo", "neutralidade esperada"]
  };
  function status(s) {
    if (!s) return null;
    var k = s.toLowerCase().replace(/\s+/g, " ").trim(), r = [];
    Object.keys(STATUS).forEach(function (x) { if (k.indexOf(x) >= 0 && !(x.indexOf("final") < 0 && k.indexOf("final " + x) >= 0)) r.push(STATUS[x]); });
    return r.length ? r : [[s, ""]];
  }

  (window.INEMA ? INEMA.dados("dados-enos", "enos.json") : fetch(BASE.replace("@main/", "@dados-enos/") + "enos.json", { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }))
    .then(monta).catch(function (e) { RAIZ.innerHTML = "<div class='ie-aviso'>Não foi possível carregar os dados agora (" + esc(e.message || e) + "). Tente novamente em alguns minutos.</div>"; });

  // Um índice só em todo o painel: o relativo, já sem o aquecimento médio dos trópicos, oficial no CPC/NOAA desde fev/2026.
  // ONI = série trimestral usada para classificar (o RONI; o ONI tradicional só se o RONI faltar); ONIB = ONI tradicional, só
  // para a comparação do gráfico trimestral; REL = os dados trazem o índice semanal relativo.
  var J, W, ONI, ONIB, IND = "ONI", REG = 3, PER = 104, ONIP = "30", REL = false, CMP = false;
  // valor da semana w na região r (1 a 4): relativo (colunas 9 a 12) ou, sem ele, a anomalia simples (colunas 1 a 4)
  function an(w, r) { return REL ? w[r + 8] : w[r]; }
  var NOMES = ["", "Niño 1+2", "Niño 3", "Niño 3.4", "Niño 4"];
  var AREAS = ["", "costa do Peru e Equador", "Pacífico leste", "Pacífico centro-leste (índice principal)", "Pacífico central"];

  function monta(j) {
    J = j; W = j.semanal || []; ONIB = j.oni || [];
    var wr = W.filter(function (w) { return w[11] != null; });
    REL = wr.length > 104; if (REL) W = wr;   // vale a semana mais recente que já tem o índice relativo
    if (j.roni && j.roni.length) { ONI = j.roni; IND = "RONI"; } else { ONI = ONIB; IND = "ONI"; }
    var u = W[W.length - 1], n34 = an(u, 3), oni = ONI.length ? ONI[ONI.length - 1] : null;
    var cl = classe(oni ? oni[2] : n34), sit = j.situacao || {}, stt = status(sit.status);
    var quente = (oni ? oni[2] : n34) >= 0.5, frio = (oni ? oni[2] : n34) <= -0.5;
    var hc = quente ? "#c0392b" : frio ? "#1f4e9c" : "#4b5763", hf = quente ? "#fff1ea" : frio ? "#eaf2fb" : "#f3f5f7";
    var bol = acharBoletim();
    var h = bol ? "<div class='ie-bol'><div class='tx'><span class='etq'>Boletim do INEMA</span><h3>Boletim de Monitoramento Mensal das TSMs</h3>" +
      "<p>Análise mensal da temperatura da superfície do mar nos oceanos Pacífico e Atlântico e de seus reflexos no clima da Bahia, elaborada pela equipe de meteorologia do INEMA.</p></div>" +
      "<a class='ie-bol-ult' href='" + esc(bol.href) + "' target='_blank' rel='noopener'><span class='etq'>Edição mais recente</span>" +
      "<span class='dt'>" + esc(bol.data || "Boletim") + "</span>" + (bol.sem ? "<span class='sem'>" + bol.sem + "</span>" : "") +
      "<span class='bt'>Abrir boletim ↗</span></a></div>" : "";
    h += "<div class='ie-topo'><div><h2 class='ie-tit'>Monitoramento Oceânico</h2><p class='ie-sub'>El Niño, La Niña e Atlântico Tropical · semana de " + dBR(u[0]) +
      " · atualizado em " + new Date(j.gerado_em).toLocaleDateString("pt-BR", { timeZone: "America/Bahia" }) + "</p></div></div>";
    var semanas = (Date.now() - new Date(u[0] + "T12:00:00").getTime()) / 864e5;
    if (semanas > 16) h += "<div class='ie-aviso'>Atenção: o índice semanal mais recente é de " + dBR(u[0]) + ".</div>";

    // destaque: medidor + situação
    var w4 = W[W.length - 5], dif = w4 ? r1(n34 - an(w4, 3)) : null;
    h += "<div class='ie-hero' style='--hc:" + hc + ";--hf:" + hf + "'><div class='ie-gauge'>" + gauge(n34) + "</div><div class='ie-est'>" +
      "<small>Situação atual do ENOS · intensidade pelo " + IND + (IND === "RONI" ? ", índice oficial da NOAA" : "") + "</small><h3>" + esc(cl.txt) + "</h3>" +
      "<div class='ie-chips'><span class='ie-chip'>Niño 3.4 na semana: <b>" + f1(n34) + " °C</b></span>" +
      (dif != null ? "<span class='ie-chip'>Em 4 semanas: <b>" + seta(dif) + f1(dif) + " °C</b></span>" : "") +
      (oni ? "<span class='ie-chip'>" + IND + " (" + tri(oni[0], oni[1]) + "): <b>" + f2(oni[2]) + " °C</b></span>" : "") +
      (stt ? stt.map(function (s) { return "<span class='ie-chip' title='" + esc(s[1]) + "'>NOAA: <b>" + esc(s[0]) + "</b></span>"; }).join("") : "") + "</div>" +
      "<p style='margin:6px 0 0'>" + frase(cl, oni, n34, dif) + "</p>" +
      (REL ? "<p class='ie-nota'>Os índices deste painel são <b>relativos</b>: dizem quanto o Pacífico equatorial está mais quente ou mais frio que o conjunto dos mares tropicais, em comparação com o normal. É essa diferença que muda as chuvas.</p>" : "") +
      (sit.resumo_pt ? "<div class='ie-noaa'><small>Resumo oficial da NOAA/CPC" + (sit.data_pt || sit.data ? ", " + esc(sit.data_pt || sit.data) : "") + " (tradução automática)</small><q lang='pt-BR'>" + esc(sit.resumo_pt) + "</q> <a href='" + esc(sit.url) + "' target='_blank' rel='noopener'>discussão completa (em inglês)</a></div>" :
        sit.resumo ? "<div class='ie-noaa'><small>Resumo oficial da NOAA/CPC" + (sit.data ? ", " + esc(sit.data) : "") + " (em inglês)</small><q lang='en'>" + esc(sit.resumo) + "</q> <a href='" + esc(sit.url) + "' target='_blank' rel='noopener'>discussão completa</a></div>" : "") +
      "</div></div>";

    // quatro regiões
    h += "<div class='ie-regs' id='ie-regs'>" + [1, 2, 3, 4].map(function (r) {
      var v = an(u, r), t = u[r + 4], a4 = w4 ? r1(v - an(w4, r)) : null;
      return "<div class='ie-reg" + (r === REG ? " on" : "") + "' role='button' tabindex='0' aria-pressed='" + (r === REG) + "' data-r='" + r + "' title='" + esc(AREAS[r]) + "'><small>" + NOMES[r] + " · " + AREAS[r].replace(" (índice principal)", "") + "</small>" +
        "<strong style='color:" + corT(v) + "'>" + f1(v) + " °C</strong>" + (a4 != null ? "<em>" + seta(a4) + f1(a4) + " em 4 semanas</em>" : "") +
        "<small class='ie-l2'>Água a " + t1(t) + " °C" + (REL ? " · anomalia simples " + f1(u[r]) + " °C" : "") + "</small>" + spark(r) + "</div>";
    }).join("") + "</div>";

    // série semanal
    h += "<div class='ie-cx'><div class='ie-cxt'><h3 id='ie-tsem'></h3><div class='ie-grp' id='ie-per'>" +
      [[26, "6 meses"], [52, "1 ano"], [104, "2 anos"], [260, "5 anos"], [W.length, "desde 1990"]].map(function (p) { return "<button class='ie-b' data-p='" + p[0] + "'>" + p[1] + "</button>"; }).join("") +
      "</div></div><div class='ie-graf' id='ie-gsem'></div><p class='ie-nota'>" + (REL ? "Versão semanal do RONI: anomalia da temperatura da superfície do mar na região (OISST v2.1, base 1991–2020) menos a anomalia média dos trópicos (20°N a 20°S), ajustada para manter a mesma escala. " : "Anomalia semanal da temperatura da superfície do mar (OISST v2.1, base 1991–2020). ") +
      "Linhas tracejadas: ±0,5 °C (El Niño / La Niña) e ±1,5 °C (evento forte). Clique nos cartões acima para trocar a região.</p></div>";

    // ONI + episódios
    h += "<div class='ie-2'><div class='ie-cx'><div class='ie-cxt'><h3>" + (IND === "RONI" ? "Índice Oceânico Niño Relativo (RONI)" : "Índice Oceânico Niño (ONI)") + "</h3><div class='ie-grp' id='ie-onip'><button class='ie-b' data-o='30'>30 anos</button><button class='ie-b' data-o='tudo'>desde 1950</button>" +
      (IND === "RONI" && ONIB.length ? "<button class='ie-b' data-cmp='1' aria-pressed='false'>Comparar com o ONI</button>" : "") + "</div></div>" +
      "<div class='ie-graf' id='ie-goni'></div><div id='ie-cmp' hidden>" + notaOni() + "</div><p class='ie-nota'>" + (IND === "RONI" ? "Média móvel de 3 meses do Niño 3.4 (ERSST v6), descontado o aquecimento médio de todos os trópicos. É o índice oficial da NOAA para acompanhar e prever o ENOS desde fevereiro de 2026, e o INMET também o usa. " : "Média móvel de 3 meses da anomalia no Niño 3.4 (ERSST v6). ") +
      "Um episódio exige 5 trimestres seguidos com +0,5 °C ou mais (El Niño) ou −0,5 °C ou menos (La Niña). Faixas de intensidade: fraco (0,5 a 0,9), moderado (1,0 a 1,4), forte (1,5 a 1,9) e muito forte (2,0 ou mais).</p></div>" +
      "<div class='ie-cx'><h3 style='margin-bottom:8px'>Episódios mais intensos desde 1950 (" + IND + ")</h3>" + episodios() + "</div></div>";

    // Atlântico
    h += "<div class='ie-cx'><div class='ie-cxt'><h3>Atlântico Tropical: TNA, TSA e gradiente</h3></div><div class='ie-graf' id='ie-gatl'></div>" +
      "<p class='ie-nota'>TNA e TSA são as anomalias médias do Atlântico Tropical Norte e do Atlântico Tropical Sul (este no setor oriental, perto da África — não junto à costa baiana; para a costa da Bahia, veja os mapas de anomalia da TSM abaixo). <b>Gradiente positivo</b> (Norte mais quente que o Sul) mantém a Zona de Convergência Intertropical mais ao norte e tende a <b>reduzir</b> as chuvas do <b>extremo norte da Bahia</b> no fim da estação chuvosa (março a maio); <b>gradiente negativo</b> favorece chuvas ali. No restante do estado essa influência é pequena. Anomalias mensais simples (NOAA/PSL, HadISST, base 1991–2020); o gradiente já é uma diferença entre os dois lados do oceano, por isso não precisa de versão relativa.</p></div>";

    // impactos
    h += "<div class='ie-cx'><h3 style='margin-bottom:8px'>O que costuma acontecer na Bahia</h3><div class='ie-imp'>" +
      "<div style='background:#fff1ea;border:1px solid #f4c7b2'><h4 style='color:#b2182b'>Em anos de El Niño</h4><ul>" +
      "<li>Tendência de <b>chuvas abaixo da média no centro-norte e nordeste do estado</b> (semiárido e Vale do São Francisco) durante a estação chuvosa, que na maior parte da Bahia vai de <b>novembro a março</b>; no extremo norte, perto de Pernambuco e do Piauí, as chuvas se estendem até abril e maio.</li>" +
      "<li>Temperaturas <b>acima da média</b> e maior risco de ondas de calor, estiagem prolongada e focos de calor.</li>" +
      "<li>No litoral leste (estação chuvosa de abril a julho), no sul, no extremo sul e no oeste o sinal é mais fraco e variável; o Atlântico e os sistemas locais podem predominar.</li></ul></div>" +
      "<div style='background:#eaf2fb;border:1px solid #b9d0ea'><h4 style='color:#1f4e9c'>Em anos de La Niña</h4><ul>" +
      "<li>Tendência de <b>chuvas normais a acima da média no semiárido</b>, mas sem garantia: houve anos de La Niña com seca forte no estado (por exemplo, 2012).</li>" +
      "<li>No extremo norte, o efeito é maior quando o gradiente do Atlântico também é negativo (março a maio).</li>" +
      "<li>Temperaturas mais amenas que em anos de El Niño.</li>" +
      "<li>Os impactos dependem da intensidade do evento e da época do ano; nenhum dos dois determina sozinho a chuva de uma estação.</li></ul></div></div>" +
      "<p class='ie-nota'>Relações climatológicas gerais, não previsão. Para o prognóstico dos próximos meses, consulte a " + (TEND ? "<a href='" + esc(TEND) + "'>Tendência Climática</a> do INEMA" : "Tendência Climática do INEMA") + ".</p></div>";

    // anomalia da TSM: mapas do INEMA (OISST, média de 7 dias, base 1991–2020) — Atlântico próximo à Bahia e global
    if (j.tsm && j.tsm.bahia) {
      var tv = "?v=" + encodeURIComponent(j.tsm.fim || j.gerado_em || "");
      h += "<div class='ie-cx'><h3 style='margin-bottom:4px'>Anomalia da temperatura da superfície do mar</h3>" +
        "<p class='ie-nota' style='margin:0 0 8px'>Média de " + dBR(j.tsm.ini) + " a " + dBR(j.tsm.fim) + (j.tsm.preliminar ? " (dados preliminares)" : "") +
        " · anomalia simples, em relação a " + esc(j.tsm.climatologia || "1991–2020") + ". Vermelho: oceano mais quente que o normal; azul: mais frio. " +
        (REL ? "Os mapas incluem o aquecimento geral dos oceanos; por isso o Pacífico aparece mais quente neles do que nos índices acima. " : "") + "Clique na figura para ampliar.</p>" +
        "<div class='ie-tsm'>" + fig(RAW + j.tsm.bahia + tv, "Atlântico próximo à costa da Bahia") + fig(RAW + j.tsm.global + tv, "Mapa global") + "</div>" +
        "<p class='ie-nota'>Fonte: NOAA OISST v2.1 (0,25°, diário), anomalia calculada pelo INEMA com a normal diária 1991–2020 do NOAA/PSL. Atualizado todos os dias.</p></div>";
    }

    // figuras
    h += "<div class='ie-cx'><h3 style='margin-bottom:8px'>Mapas do NOAA/CPC (atualização semanal)</h3><div class='ie-gal'>" +
      fig(CPC + "sstanim.gif", "Temperatura do mar nas últimas semanas, em °C (animação)") +
      fig(CPC + "ssta_c.gif", "Anomalia simples semanal da TSM no Pacífico") +
      fig(CPC + "heat-last-year.gif", "Anomalia do conteúdo de calor no Pacífico equatorial (subsuperfície), último ano") +
      "</div></div>";

    h += "<details class='ie-ajuda'><summary>Como ler este painel</summary><ul>" +
      "<li><b>El Niño</b> é o aquecimento anormal das águas do Pacífico equatorial central e leste; <b>La Niña</b>, o resfriamento. Juntos com a oscilação da pressão atmosférica (Oscilação Sul) formam o <b>ENOS</b>.</li>" +
      "<li>O <b>índice semanal</b> mostra a evolução mais recente; o <b>" + IND + "</b>, média de 3 meses, é o que a NOAA usa para declarar e classificar os episódios: fraco (0,5 a 0,9), moderado (1,0 a 1,4), forte (1,5 a 1,9) e muito forte (2,0 ou mais).</li>" +
      (REL ? "<li><b>Relativo e simples:</b> a <b>anomalia simples</b> compara o mar só com a média de 1991–2020 e cresce junto com o aquecimento dos oceanos. O <b>índice relativo</b> desconta a anomalia média de todos os trópicos e por isso representa melhor o El Niño e a La Niña. O painel usa o relativo; a anomalia simples aparece em letra menor nos cartões e nos mapas, e o ONI tradicional, só no botão \"Comparar com o ONI\".</li>" : "") +
      "<li>O medidor usa o índice semanal do Niño 3.4. A intensidade no título usa o " + IND + " mais recente; a situação oficial é a do sistema de alerta da NOAA.</li>" +
      "<li>A situação do NOAA segue o sistema de alerta americano (Watch = vigilância; Advisory = evento em curso).</li></ul></details>";
    h += "<p class='ie-fonte'>Fontes: NOAA Climate Prediction Center (índices semanais relativos e simples, OISST v2.1; RONI e ONI, ERSST v6; discussão diagnóstica mensal) e NOAA Physical Sciences Laboratory (TNA e TSA). Dados atualizados automaticamente todos os dias." +
      (j.erros && Object.keys(j.erros).length ? " Sem resposta da fonte nesta atualização (vale o último dado bom, quando há): " + esc(Object.keys(j.erros).map(function (k) { return ITENS[k] || k; }).join(", ")) + "." : "") + "</p>";
    RAIZ.innerHTML = h;
    if (bol) escondeTrechoBoletim(bol.a);

    function escolheReg(e) { var c = e.target.closest("[data-r]"); if (!c) return; REG = +c.getAttribute("data-r"); RAIZ.querySelectorAll(".ie-reg").forEach(function (x) { x.classList.toggle("on", x === c); x.setAttribute("aria-pressed", x === c); }); semanal(); }
    RAIZ.querySelector("#ie-regs").addEventListener("click", escolheReg);
    RAIZ.querySelector("#ie-regs").addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); escolheReg(e); } });
    RAIZ.querySelector("#ie-per").addEventListener("click", function (e) { var b = e.target.closest("[data-p]"); if (!b) return; PER = +b.getAttribute("data-p"); semanal(); });
    RAIZ.querySelector("#ie-onip").addEventListener("click", function (e) { 
      var c = e.target.closest("[data-cmp]");
      if (c) { CMP = !CMP; c.classList.toggle("on", CMP); c.setAttribute("aria-pressed", CMP); RAIZ.querySelector("#ie-cmp").hidden = !CMP; grafOni(); return; }
      var b = e.target.closest("[data-o]"); if (!b) return; ONIP = b.getAttribute("data-o"); grafOni();
    });
    semanal(); grafOni(); atlantico();
  }

  var ITENS = { semanal_rel: "índice semanal relativo", roni: "RONI", oni: "ONI", situacao: "situação da NOAA", atlantico: "índices do Atlântico" };

  function frase(cl, oni, n34, dif) {
    var tend = dif == null ? "" : dif >= 0.2 ? " e segue aquecendo" : dif <= -0.2 ? " e vem esfriando" : " e está estável nas últimas 4 semanas";
    var sem = " semana, " + (REL ? "o índice relativo do" : "a anomalia do") + " Niño 3.4 está em " + f1(n34) + " °C" + tend + ".";
    var tr = oni ? " " + IND + " do trimestre " + tri(oni[0], oni[1]) + " foi de " + f2(oni[2]) + " °C" : "";
    if (cl.fase === "Neutro") return "O Pacífico equatorial está em <b>neutralidade</b>: " + (tr ? "o" + tr + ", entre −0,5 e +0,5 °C. Na" + sem : "na" + sem);
    return "O Pacífico equatorial está sob <b>" + cl.txt + "</b>: na" + sem + (tr ? " O" + tr + "." : "");
  }

  // por que o ONI e o RONI dão números (e posições no ranking) diferentes
  function notaOni() {
    if (IND !== "RONI" || !ONIB.length) return "";
    var a = ONI[ONI.length - 1], b = null, pr = posicao(ONI), po = posicao(ONIB), fem = pr && pr.sg < 0;
    ONIB.forEach(function (q) { if (q[0] === a[0] && q[1] === a[1]) b = q; });
    function ord(p) { return (fem ? "a " : "o ") + (p === 1 ? "" : p + (fem ? "ª " : "º ")) + "mais forte"; }
    return "<p class='ie-cmp'><b>Por que os números diferem?</b> O ONI compara o mar só com a média de 30 anos, então inclui o aquecimento dos oceanos; o RONI desconta esse aquecimento." +
      (b ? " No trimestre " + tri(a[0], a[1]) + ", o ONI foi de " + f2(b[2]) + " °C e o RONI, de " + f2(a[2]) + " °C." : "") +
      (pr && po && pr.sg === po.sg && pr.pos !== po.pos ? " Pelo ONI, " + (fem ? "esta La Niña" : "este El Niño") + " é até agora " + ord(po.pos) + " desde 1950; pelo RONI, " + ord(pr.pos) + "." +
        (po.pos === 1 ? " É por isso que algumas notícias falam em recorde." : "") : "") + "</p>";
  }

  function acharBoletim() {
    var as = Array.prototype.slice.call(document.querySelectorAll("a[href*='.pdf']"));
    for (var i = 0; i < as.length; i++) {
      var a = as[i], href = decodeURIComponent(a.getAttribute("href") || "");
      if (RAIZ.contains(a)) continue;
      if (!/TSM|monitoramento/i.test(href + " " + a.textContent)) continue;
      var m = href.match(/(\d{2})[\-\/](\d{2})[\-\/](\d{4})/);
      var dia = m ? new Date(+m[3], +m[2] - 1, +m[1]) : null;
      return { a: a, href: a.href, data: m ? m[1] + "/" + m[2] + "/" + m[3] : "", sem: dia ? SEMANA[dia.getDay()] : "" };
    }
    return null;
  }
  var SEMANA = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];

  // o acesso ao boletim passa para o topo do painel: esconde o título e o parágrafo do conteúdo da página que traz o link
  // (o parágrafo continua no editor do site — é ali que a equipe troca o PDF do boletim — e reaparece se o painel falhar)
  function escondeTrechoBoletim(a) {
    var p = a.closest ? a.closest("p,li,div") : a.parentNode;
    if (!p || p === RAIZ || p.contains(RAIZ)) return;
    var tit = p.previousElementSibling;
    p.style.display = "none";
    if (tit && /^H[1-6]$/.test(tit.tagName) && /boletim/i.test(tit.textContent)) tit.style.display = "none";
  }

  // medidor semicircular −3 a +3 °C
  function gauge(v) {
    var cx = 150, cy = 140, R = 115, r0 = 80, min = -3, max = 3;
    function ang(x) { return Math.PI * (1 - (Math.max(min, Math.min(max, x)) - min) / (max - min)); }
    function pt(a, rr) { return [cx + rr * Math.cos(a), cy - rr * Math.sin(a)]; }
    function arco(a0, a1, c) {
      var p0 = pt(ang(a0), R), p1 = pt(ang(a1), R), p2 = pt(ang(a1), r0), p3 = pt(ang(a0), r0);
      return "<path d='M" + p0 + "A" + R + " " + R + " 0 0 1 " + p1 + "L" + p2 + "A" + r0 + " " + r0 + " 0 0 0 " + p3 + "Z' fill='" + c + "'/>";
    }
    var o = "<svg viewBox='0 0 300 190' role='img' aria-label='Medidor do índice semanal do Niño 3.4: " + f1(v) + " °C'>";
    o += arco(-3, -1.5, "#2166ac") + arco(-1.5, -0.5, "#67a9cf") + arco(-0.5, 0.5, "#d5dbe1") + arco(0.5, 1.5, "#ef8a62") + arco(1.5, 3, "#b2182b");
    [-3, -1.5, -0.5, 0.5, 1.5, 3].forEach(function (x) { var p = pt(ang(x), R + 10); o += "<text x='" + p[0] + "' y='" + (p[1] + 3) + "' font-size='10' text-anchor='middle' fill='#5b6773'>" + (x > 0 ? "+" : "") + t1(x).replace(",0", "") + "</text>"; });
    [[-2.25, "LA NIÑA"], [2.25, "EL NIÑO"]].forEach(function (l) {
      var a = ang(l[0]), p = pt(a, (R + r0) / 2), g = 90 - a * 180 / Math.PI;
      o += "<text x='" + p[0].toFixed(1) + "' y='" + p[1].toFixed(1) + "' transform='rotate(" + g.toFixed(1) + " " + p[0].toFixed(1) + " " + p[1].toFixed(1) + ")' dy='3.5' font-size='10' fill='#fff' text-anchor='middle' font-weight='700'>" + l[1] + "</text>";
    });
    var a = ang(v), pn = pt(a, r0 - 3), b1 = pt(a + Math.PI / 2, 7), b2 = pt(a - Math.PI / 2, 7);
    o += "<path d='M" + b1 + "L" + pn + "L" + b2 + "Z' fill='#1d2733'/><circle cx='" + cx + "' cy='" + cy + "' r='9' fill='#1d2733'/>";
    o += "<text x='" + cx + "' y='" + (cy + 34) + "' font-size='24' font-weight='700' text-anchor='middle' fill='" + corT(v) + "'>" + f1(v) + " °C</text>";
    o += "<text x='" + cx + "' y='" + (cy + 48) + "' font-size='10.5' text-anchor='middle' fill='#5b6773'>" + (REL ? "índice relativo da semana, Niño 3.4" : "anomalia semanal no Niño 3.4") + (Math.abs(v) > 3 ? " (fora da escala)" : "") + "</text>";
    return o + "</svg>";
  }

  function spark(r) {
    var s = W.slice(-26).map(function (w) { return an(w, r); }), mn = Math.min.apply(null, s.concat([-0.5])), mx = Math.max.apply(null, s.concat([0.5]));
    function y(v) { return 32 - (v - mn) / (mx - mn) * 30; }
    var pts = s.map(function (v, i) { return (i / (s.length - 1) * 200).toFixed(1) + "," + y(v).toFixed(1); }).join(" ");
    return "<svg viewBox='0 0 200 34' preserveAspectRatio='none'><line x1='0' x2='200' y1='" + y(0) + "' y2='" + y(0) + "' stroke='#ccd3da' stroke-dasharray='3 3'/><polyline fill='none' stroke='" + corT(s[s.length - 1]) + "' stroke-width='2' points='" + pts + "'/></svg>";
  }

  // no celular os gráficos rolam de lado dentro da caixa: abrem no fim, onde está o dado mais recente
  function noFim(sel) { var e = RAIZ.querySelector(sel); setTimeout(function () { if (e) e.scrollLeft = e.scrollWidth; }, 200); }

  // série semanal com área colorida
  function semanal() {
    RAIZ.querySelectorAll("#ie-per [data-p]").forEach(function (b) { b.classList.toggle("on", +b.getAttribute("data-p") === PER); });
    var s = W.slice(-PER).filter(function (w) { return w[0] >= "1990"; }), Wd = 900, H = 260, pe = 40, pd = 12, pt = 12, pb = 26, n = s.length;
    RAIZ.querySelector("#ie-tsem").textContent = (REL ? "Índice semanal relativo — " : "Anomalia semanal — ") + NOMES[REG];
    var vals = s.map(function (w) { return an(w, REG); }), mn = Math.min(-2, Math.floor(Math.min.apply(null, vals))), mx = Math.max(2, Math.ceil(Math.max.apply(null, vals)));
    function x(i) { return pe + (Wd - pe - pd) * (n === 1 ? 0.5 : i / (n - 1)); }
    function y(v) { return pt + (H - pt - pb) * (1 - (v - mn) / (mx - mn)); }
    var o = "<svg viewBox='0 0 " + Wd + " " + H + "' role='img' aria-label='" + (REL ? "Índice semanal relativo" : "Anomalia semanal") + " do " + NOMES[REG] + ", de " + dBR(s[0][0]) + " a " + dBR(s[n - 1][0]) + "; último valor " + f1(vals[n - 1]) + " °C'><defs><clipPath id='ie-cq'><rect x='0' y='0' width='" + Wd + "' height='" + y(0) + "'/></clipPath><clipPath id='ie-cf'><rect x='0' y='" + y(0) + "' width='" + Wd + "' height='" + H + "'/></clipPath></defs>";
    for (var g = mn; g <= mx; g++) o += "<line x1='" + pe + "' x2='" + (Wd - pd) + "' y1='" + y(g) + "' y2='" + y(g) + "' stroke='" + (g === 0 ? "#8a96a3" : "#eef1f4") + "'/><text x='" + (pe - 6) + "' y='" + (y(g) + 4) + "' font-size='11' text-anchor='end' fill='#5b6773'>" + (g > 0 ? "+" : "") + g + "</text>";
    [[0.5, "#ef8a62"], [-0.5, "#67a9cf"], [1.5, "#b2182b"], [-1.5, "#2166ac"]].forEach(function (l) { o += "<line x1='" + pe + "' x2='" + (Wd - pd) + "' y1='" + y(l[0]) + "' y2='" + y(l[0]) + "' stroke='" + l[1] + "' stroke-dasharray='5 4' opacity='.8'/>"; });
    var area = "M" + x(0) + "," + y(0) + vals.map(function (v, i) { return "L" + x(i).toFixed(1) + "," + y(v).toFixed(1); }).join("") + "L" + x(n - 1) + "," + y(0) + "Z";
    o += "<path d='" + area + "' fill='#ef8a62' opacity='.55' clip-path='url(#ie-cq)'/><path d='" + area + "' fill='#67a9cf' opacity='.6' clip-path='url(#ie-cf)'/>";
    o += "<polyline fill='none' stroke='#1d2733' stroke-width='1.4' points='" + vals.map(function (v, i) { return x(i).toFixed(1) + "," + y(v).toFixed(1); }).join(" ") + "'/>";
    var ultAno = null, passo = n > 400 ? 5 : 1;
    s.forEach(function (w, i) {
      var a = +w[0].slice(0, 4), m = +w[0].slice(5, 7);
      if (n <= 60) { if (i === 0 || w[0].slice(5, 7) !== s[i - 1][0].slice(5, 7)) o += "<text x='" + x(i) + "' y='" + (H - 8) + "' font-size='10.5' text-anchor='middle' fill='#5b6773'>" + MES[m - 1] + (m === 1 || i === 0 ? "/" + String(a).slice(2) : "") + "</text>"; }
      else if (a !== ultAno) { ultAno = a; if (a % passo === 0 && i > 0) o += "<line x1='" + x(i) + "' x2='" + x(i) + "' y1='" + pt + "' y2='" + (H - pb) + "' stroke='#eef1f4'/><text x='" + x(i) + "' y='" + (H - 8) + "' font-size='10.5' text-anchor='middle' fill='#5b6773'>" + a + "</text>"; }
    });
    var bw = (Wd - pe - pd) / Math.max(1, n - 1);
    s.forEach(function (w, i) { o += "<rect x='" + (x(i) - bw / 2) + "' y='" + pt + "' width='" + bw + "' height='" + (H - pt - pb) + "' fill='transparent'><title>Semana de " + dBR(w[0]) + ": " + f1(vals[i]) + " °C" + (REL ? " (relativo) · anomalia simples " + f1(w[REG]) + " °C" : "") + " · água a " + t1(w[REG + 4]) + " °C</title></rect>"; });
    var u = vals[n - 1]; o += "<circle cx='" + x(n - 1) + "' cy='" + y(u) + "' r='4' fill='" + corV(u) + "' stroke='#fff' stroke-width='1.5'/>";
    RAIZ.querySelector("#ie-gsem").innerHTML = o + "</svg>"; noFim("#ie-gsem");
  }

  function grafOni() {
    RAIZ.querySelectorAll("#ie-onip [data-o]").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-o") === ONIP); });
    var s = ONIP === "tudo" ? ONI : ONI.slice(-360), Wd = 600, H = 240, pe = 32, pd = 8, pt = 10, pb = 24, n = s.length;
    var ob = {}, cmp = null;
    if (CMP && IND === "RONI") { ONIB.forEach(function (q) { ob[q[0] + q[1]] = q[2]; }); cmp = s.map(function (q) { var v = ob[q[0] + q[1]]; return v == null ? null : v; }); }
    var vals = s.map(function (o) { return o[2]; }).concat((cmp || []).filter(function (v) { return v != null; }));
    var mn = Math.min(-2, Math.floor(Math.min.apply(null, vals))), mx = Math.max(2, Math.ceil(Math.max.apply(null, vals)));
    var bw = (Wd - pe - pd) / n;
    function y(v) { return pt + (H - pt - pb) * (1 - (v - mn) / (mx - mn)); }
    var o = "<svg viewBox='0 0 " + Wd + " " + H + "' role='img' aria-label='" + IND + " por trimestre, de " + tri(s[0][0], s[0][1]) + " a " + tri(s[n - 1][0], s[n - 1][1]) + "; último valor " + f2(s[n - 1][2]) + " °C" + (cmp ? ". Linha escura: ONI tradicional, " + f2(cmp[n - 1]) + " °C" : "") + "'>";
    for (var g = mn; g <= mx; g++) o += "<line x1='" + pe + "' x2='" + (Wd - pd) + "' y1='" + y(g) + "' y2='" + y(g) + "' stroke='" + (g === 0 ? "#8a96a3" : "#eef1f4") + "'/><text x='" + (pe - 5) + "' y='" + (y(g) + 4) + "' font-size='10.5' text-anchor='end' fill='#5b6773'>" + (g > 0 ? "+" : "") + g + "</text>";
    s.forEach(function (q, i) {
      var v = q[2], x0 = pe + i * bw;
      o += "<rect x='" + x0.toFixed(2) + "' y='" + Math.min(y(0), y(v)).toFixed(1) + "' width='" + Math.max(0.6, bw - (bw > 2 ? 0.3 : 0)).toFixed(2) + "' height='" + Math.abs(y(v) - y(0)).toFixed(1) + "' fill='" + corV(v) + "'><title>" + tri(q[0], q[1]) + ": " + (cmp ? IND + " " : "") + f2(v) + " °C" + (cmp && cmp[i] != null ? " · ONI " + f2(cmp[i]) + " °C" : "") + "</title></rect>";
      if (q[0] === "DJF" && q[1] % (n > 400 ? 10 : 5) === 0) o += "<text x='" + x0 + "' y='" + (H - 8) + "' font-size='10.5' text-anchor='middle' fill='#5b6773'>" + q[1] + "</text>";
    });
    if (cmp) {
      var dl = "", lig = false;
      cmp.forEach(function (v, i) { if (v == null) { lig = false; return; } dl += (lig ? "L" : "M") + (pe + (i + 0.5) * bw).toFixed(1) + "," + y(v).toFixed(1); lig = true; });
      o += "<path d='" + dl + "' fill='none' stroke='#1d2733' stroke-width='1.3' pointer-events='none'/>";
      o += "<g font-size='10.5' fill='#1d2733'><rect x='" + (pe + 4) + "' y='" + (pt + 2) + "' width='150' height='16' fill='#fff' opacity='.85'/><rect x='" + (pe + 8) + "' y='" + (pt + 6) + "' width='6' height='8' fill='#ef8a62'/><rect x='" + (pe + 14) + "' y='" + (pt + 6) + "' width='6' height='8' fill='#67a9cf'/><text x='" + (pe + 24) + "' y='" + (pt + 14) + "'>RONI</text>" +
        "<line x1='" + (pe + 62) + "' x2='" + (pe + 80) + "' y1='" + (pt + 10) + "' y2='" + (pt + 10) + "' stroke='#1d2733' stroke-width='1.6'/><text x='" + (pe + 84) + "' y='" + (pt + 14) + "'>ONI tradicional</text></g>";
    }
    RAIZ.querySelector("#ie-goni").innerHTML = o + "</svg>"; noFim("#ie-goni");
  }

  function lista(serie) {
    var eps = [], cur = null;
    serie.forEach(function (q, i) {
      var sg = q[2] >= 0.5 ? 1 : q[2] <= -0.5 ? -1 : 0;
      if (cur && cur.sg === sg) { cur.n++; if (Math.abs(q[2]) > Math.abs(cur.pico)) { cur.pico = q[2]; cur.qp = q; } cur.fim = q; cur.ult = i; }
      else { if (cur && cur.sg) eps.push(cur); cur = { sg: sg, n: 1, pico: q[2], qp: q, ini: q, fim: q, ult: i }; }
    });
    if (cur && cur.sg) eps.push(cur);
    return { cur: cur, eps: eps.filter(function (e) { return e.n >= 5; }) };   // só episódios completos (5 trimestres seguidos) entram no ranking
  }
  // posição do episódio em curso entre os mais fortes desde 1950 (null se não houver episódio completo em curso)
  function posicao(serie) {
    var l = lista(serie).eps, a = l[l.length - 1];
    if (!a || a.ult !== serie.length - 1) return null;
    return { sg: a.sg, pos: l.filter(function (e) { return e.sg === a.sg && Math.abs(e.pico) > Math.abs(a.pico); }).length + 1 };
  }
  function episodios() {
    var L = lista(ONI), eps = L.eps, cur = L.cur, emCurso = cur && cur.sg && cur.ult === ONI.length - 1 ? cur : null;
    function lin(e) {
      var atual = e.ult === ONI.length - 1;
      return "<tr" + (atual ? " class='atual'" : "") + "><td>" + e.ini[1] + (e.fim[1] !== e.ini[1] ? "–" + String(e.fim[1]).slice(2) : "") + (atual ? " (em curso)" : "") + "</td><td>" + tri(e.qp[0], e.qp[1]) + "</td><td class='n' style='color:" + corT(e.pico) + "'>" + f2(e.pico) + "</td></tr>";
    }
    var en = eps.filter(function (e) { return e.sg > 0; }).sort(function (a, b) { return b.pico - a.pico; }), la = eps.filter(function (e) { return e.sg < 0; }).sort(function (a, b) { return a.pico - b.pico; });
    var atual = eps.length && eps[eps.length - 1].ult === ONI.length - 1 ? eps[eps.length - 1] : null;
    var top = function (l) { var t = l.slice(0, 6); if (atual && l.indexOf(atual) >= 6) t.push(atual); return t; };
    var pos = atual ? (atual.sg > 0 ? en : la).indexOf(atual) + 1 : 0;
    var h = atual ? "<p style='margin:0 0 8px;font-size:.9em'>O episódio de <b>" + (atual.sg > 0 ? "El Niño" : "La Niña") + "</b> em curso já alcançou " + IND + " de <b>" + f2(atual.pico) + " °C</b>, " +
      (pos === 1 ? "o maior pico" : "o " + pos + "º maior pico") + " desde 1950 até agora. O pico final só se conhece quando o episódio terminar.</p>" :
      emCurso ? "<p style='margin:0 0 8px;font-size:.9em'>Há " + emCurso.n + " trimestre" + (emCurso.n > 1 ? "s" : "") + " seguido" + (emCurso.n > 1 ? "s" : "") + " com " + IND + " de " + (emCurso.sg > 0 ? "El Niño" : "La Niña") + "; o episódio entra na tabela quando completar 5.</p>" : "";
    h += "<table class='ie-tab'><thead><tr><th>El Niño</th><th>Pico</th><th style='text-align:right'>" + IND + "</th></tr></thead><tbody>" + top(en).map(lin).join("") + "</tbody></table>";
    h += "<table class='ie-tab' style='margin-top:10px'><thead><tr><th>La Niña</th><th>Pico</th><th style='text-align:right'>" + IND + "</th></tr></thead><tbody>" + top(la).map(lin).join("") + "</tbody></table>";
    return h;
  }

  function atlantico() {
    var el = RAIZ.querySelector("#ie-gatl"), a = (J.atlantico || []).slice(-48);
    if (!a.length) { el.innerHTML = "<p class='ie-nota'>Dados do Atlântico indisponíveis nesta atualização.</p>"; return; }
    var Wd = 900, H = 230, pe = 40, pd = 70, pt = 12, pb = 26, n = a.length, all = [];
    a.forEach(function (r) { [r[1], r[2], r[3]].forEach(function (v) { if (v != null) all.push(v); }); });
    var mn = Math.min(-1, Math.floor(Math.min.apply(null, all) * 2) / 2), mx = Math.max(1, Math.ceil(Math.max.apply(null, all) * 2) / 2), bw = (Wd - pe - pd) / n;
    function x(i) { return pe + bw * (i + 0.5); }
    function y(v) { return pt + (H - pt - pb) * (1 - (v - mn) / (mx - mn)); }
    var o = "<svg viewBox='0 0 " + Wd + " " + H + "' role='img' aria-label='Atlântico tropical'>";
    for (var g = mn; g <= mx + 1e-9; g += 0.5) o += "<line x1='" + pe + "' x2='" + (Wd - pd) + "' y1='" + y(g) + "' y2='" + y(g) + "' stroke='" + (Math.abs(g) < 1e-9 ? "#8a96a3" : "#eef1f4") + "'/><text x='" + (pe - 5) + "' y='" + (y(g) + 4) + "' font-size='10.5' text-anchor='end' fill='#5b6773'>" + (g > 0 ? "+" : "") + t1(g) + "</text>";
    a.forEach(function (r, i) {
      var v = r[3];
      if (v != null) o += "<rect x='" + (x(i) - bw * 0.35) + "' y='" + Math.min(y(0), y(v)) + "' width='" + bw * 0.7 + "' height='" + Math.abs(y(v) - y(0)) + "' fill='" + (v > 0 ? "#f4a582" : "#92c5de") + "'><title>" + r[0] + " — gradiente TNA−TSA: " + f2(v) + " °C</title></rect>";
      var m = +r[0].slice(5, 7);
      if (m === 1 || i === 0) o += "<text x='" + x(i) + "' y='" + (H - 8) + "' font-size='10.5' text-anchor='middle' fill='#5b6773'>" + MES[m - 1] + "/" + r[0].slice(2, 4) + "</text>";
    });
    function linha(k, c) { return "<polyline fill='none' stroke='" + c + "' stroke-width='2' points='" + a.map(function (r, i) { return r[k] == null ? "" : x(i).toFixed(1) + "," + y(r[k]).toFixed(1); }).join(" ") + "'/>"; }
    o += linha(1, "#c0392b") + linha(2, "#1f4e9c");
    var u = a[n - 1];
    o += "<text x='" + (Wd - pd + 6) + "' y='" + (y(u[1]) + 4) + "' font-size='11' fill='#c0392b'>TNA " + f2(u[1]) + "</text>";
    if (u[2] != null) o += "<text x='" + (Wd - pd + 6) + "' y='" + (y(u[2]) + (Math.abs(y(u[2]) - y(u[1])) < 12 ? 16 : 4)) + "' font-size='11' fill='#1f4e9c'>TSA " + f2(u[2]) + "</text>";
    o += "<g font-size='11' fill='#1d2733'><line x1='" + pe + "' x2='" + (pe + 18) + "' y1='6' y2='6' stroke='#c0392b' stroke-width='2'/><text x='" + (pe + 22) + "' y='10'>TNA (Atlântico Norte)</text>" +
      "<line x1='" + (pe + 160) + "' x2='" + (pe + 178) + "' y1='6' y2='6' stroke='#1f4e9c' stroke-width='2'/><text x='" + (pe + 182) + "' y='10'>TSA (Atlântico Sul)</text>" +
      "<rect x='" + (pe + 310) + "' y='1' width='10' height='9' fill='#f4a582'/><rect x='" + (pe + 320) + "' y='1' width='10' height='9' fill='#92c5de'/><text x='" + (pe + 334) + "' y='10'>Gradiente TNA − TSA</text></g>";
    el.innerHTML = o + "</svg>"; noFim("#ie-gatl");
  }

  function fig(src, leg) {
    return "<figure><a href='" + esc(src) + "' target='_blank' rel='noopener'><img loading='lazy' src='" + esc(src) + "' alt='" + esc(leg) + "' referrerpolicy='no-referrer'></a><figcaption>" + esc(leg) + "</figcaption></figure>";
  }
})();
