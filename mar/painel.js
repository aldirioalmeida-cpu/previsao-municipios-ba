/* Mar, ondas e marés — litoral da Bahia (INEMA / Meteorologia)
   Dados: mar.json (robô mar/gerar_mar.py): ondas MFWAM, nível do mar SMOC (Copernicus), vento ECMWF, praias do OpenStreetMap.
   Servido pelo jsDelivr (única origem liberada pelo CSP do ba.gov.br). */
(function () {
  "use strict";
  var REPO = "aldirioalmeida-cpu/previsao-municipios-ba";
  var BASE = window.INEMA_MAR_BASE || ("https://cdn.jsdelivr.net/gh/" + REPO + "@main/");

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
  var RAIZ = document.getElementById("inema-mar");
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
  })("inema-mar", true);
  if (!RAIZ) return;

  /* ---------------- escalas ---------------- */
  // estado do mar pela altura significativa (escala de Douglas, agrupada)
  var MARCAT = [[0.5, "Calmo", "#a8d8f0"], [1.25, "Pouco agitado", "#5aa9de"], [2.5, "Moderado", "#1f6fb2"], [4, "Agitado", "#f2a541"], [6, "Muito agitado", "#e4572e"], [99, "Mar grosso", "#9b1d20"]];
  // vento (escala Beaufort, agrupada), km/h
  var VENCAT = [[12, "Fraco (até 2 Bft)", "#d4ecd9"], [29, "Moderado (3–4 Bft)", "#8cc99a"], [39, "Fresco (5 Bft)", "#f6d55c"], [50, "Muito fresco (6 Bft)", "#f2a541"], [62, "Forte (7 Bft)", "#e4572e"], [999, "Muito forte (8+ Bft)", "#9b1d20"]];
  function cat(t, v) { for (var i = 0; i < t.length; i++) if (v < t[i][0]) return t[i]; return t[t.length - 1]; }
  var BFT = [1, 6, 12, 20, 29, 39, 50, 62, 75, 89, 103, 118];
  function beaufort(v) { for (var i = 0; i < BFT.length; i++) if (v < BFT[i]) return i; return 12; }
  var RUMOS = ["N", "NNE", "NE", "ENE", "L", "ESE", "SE", "SSE", "S", "SSO", "SO", "OSO", "O", "ONO", "NO", "NNO"];
  function rumo(g) { return g == null ? "—" : RUMOS[Math.round(((g % 360) + 360) % 360 / 22.5) % 16]; }
  var DS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"], DSL = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

  var S = { p: null, d: 0, camada: "ondas", busca: "" };
  (function () { try { var q = new URLSearchParams(location.search); if (q.get("praia")) S.p = +q.get("praia"); var d = +q.get("dia"); if (d >= 0 && d < 7) S.d = d; if (["ondas", "vento", "mare", "agua"].indexOf(q.get("camada")) >= 0) S.camada = q.get("camada"); } catch (e) { /* ignora */ } })();
  var D, P = [], C = [], mapa, MK = {}, T0, NH, LIM;

  function $(i) { return document.getElementById(i); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function n1(v, c) { if (v != null && Math.abs(v) < .5 * Math.pow(10, -(c || 0))) v = 0; return v == null ? "—" : Number(v).toLocaleString("pt-BR", { minimumFractionDigits: c, maximumFractionDigits: c }); }
  function norm(s) { return String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); }
  function json(u) { return fetch(u, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(r.status + " em " + u.split("/").pop()); return r.json(); }); }
  function carregaScript(u) { return new Promise(function (ok, erro) { var s = document.createElement("script"); s.src = u; s.onload = ok; s.onerror = function () { erro(new Error("não carregou " + u)); }; document.head.appendChild(s); }); }
  function carregaCss(u) { return new Promise(function (ok) { var l = document.createElement("link"); l.rel = "stylesheet"; l.href = u; l.onload = l.onerror = function () { ok(); }; document.head.appendChild(l); setTimeout(ok, 4000); }); }
  // horas da série -> data/hora local (a série começa às 00h do 1º dia, horário da Bahia)
  function quando(h) { var m = Math.round(h * 60), d = Math.floor(m / 1440), r = m - d * 1440; return { d: d, hh: Math.floor(r / 60), mm: r % 60 }; }
  function hm(h) { var q = quando(h); return ("0" + q.hh).slice(-2) + ":" + ("0" + q.mm).slice(-2); }
  function dataDia(d) { var x = new Date(T0.getTime() + d * 864e5); return x; }
  function rotDia(d, longo) { var x = dataDia(d); return (d === 0 ? "Hoje" : d === 1 ? "Amanhã" : (longo ? DSL : DS)[x.getUTCDay()]) + ""; }
  function ddmm(d) { var x = dataDia(d); return ("0" + x.getUTCDate()).slice(-2) + "/" + ("0" + (x.getUTCMonth() + 1)).slice(-2); }
  function agoraH() { return (Date.now() - 3 * 3600e3 - T0.getTime()) / 3600e3; }
  function seta(g, cor, tam) { if (g == null) return ""; tam = tam || 14; return "<svg width='" + tam + "' height='" + tam + "' viewBox='-10 -10 20 20' style='vertical-align:-2px' aria-hidden='true'><g transform='rotate(" + ((g + 180) % 360) + ")'><path d='M0 -8 L5 4 L0 1 L-5 4 Z' fill='" + (cor || "#1d2733") + "'/></g></svg>"; }
  function faixa(a, i0, i1) { var o = []; for (var i = i0; i < i1 && i < a.length; i++) if (a[i] != null) o.push(a[i]); return o; }
  function maxF(a, i0, i1) { var o = faixa(a, i0, i1); return o.length ? Math.max.apply(null, o) : null; }
  function idxMax(a, i0, i1) { var b = -1, v = -1e9; for (var i = i0; i < i1 && i < a.length; i++) if (a[i] != null && a[i] > v) { v = a[i]; b = i; } return b; }

  /* ---------------- estilo ---------------- */
  var CSS = "#inema-mar{--az:#0b4f8a;--az2:#e8f0f8;--tx:#1d2733;--tx2:#5b6773;--ln:#d7dee6;--bg:#fff;--mar:#0e6e9c;color-scheme:light;font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:var(--tx);max-width:1400px;margin:0 auto;line-height:1.45;font-size:15px}" +
    "#inema-mar *{box-sizing:border-box}#inema-mar [hidden]{display:none!important}" +
    "#inema-mar h2{font-size:1.45rem;margin:0 0 .2rem;color:var(--az)}#inema-mar h3{font-size:1.05rem;margin:0 0 .5rem}" +
    ".im2-nav{display:flex;flex-wrap:wrap;gap:.3rem 1rem;font-size:.85rem;margin:.3rem 0 .6rem}.im2-nav a{color:var(--az)}" +
    ".im2-atual{font-size:.82rem;color:var(--tx2);margin:0 0 .8rem}" +
    ".im2-aviso{display:flex;gap:.7rem;background:#fff4e5;color:#7a4b00;border-radius:10px;padding:.75rem 1rem;margin:0 0 1rem;font-size:.88rem}.im2-aviso b{color:#5c3800}.im2-aviso a{color:#7a4b00}" +
    ".im2-barra{display:grid;grid-template-columns:minmax(220px,1fr) auto;gap:.8rem 1.2rem;align-items:end;margin:0 0 .9rem}" +
    ".im2-rot{font-size:.78rem;font-weight:600;letter-spacing:.03em;color:var(--tx2);text-transform:uppercase;margin:0 0 .35rem}" +
    ".im2-bts{display:flex;flex-wrap:wrap;gap:.4rem}.im2-bts button{border:1px solid var(--ln);background:var(--bg);color:var(--tx);border-radius:999px;padding:.42rem .8rem;font-size:.88rem;cursor:pointer;font-family:inherit}" +
    ".im2-bts button:hover{border-color:var(--az)}.im2-bts button[aria-pressed=true]{background:var(--az);border-color:var(--az);color:#fff}" +
    ".im2-busca{position:relative}#inema-mar input[type=search]{width:100%;border:1px solid var(--ln);border-radius:10px;padding:.55rem .8rem;font:inherit;font-size:.95rem}" +
    ".im2-sug{position:absolute;left:0;right:0;top:100%;z-index:900;background:#fff;border:1px solid var(--ln);border-radius:10px;box-shadow:0 6px 18px rgba(0,0,0,.12);max-height:300px;overflow:auto}" +
    ".im2-sug button{display:block;width:100%;text-align:left;border:0;background:none;padding:.45rem .8rem;font:inherit;font-size:.9rem;cursor:pointer}.im2-sug button:hover{background:var(--az2)}.im2-sug span{color:var(--tx2);font-size:.8rem}" +
    ".im2-dias{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:.45rem;margin:0 0 1rem}" +
    ".im2-dia{border:1px solid var(--ln);background:#fff;border-radius:12px;padding:.5rem .55rem;cursor:pointer;text-align:left;font-family:inherit;color:var(--tx)}.im2-dia:hover{border-color:var(--az)}" +
    ".im2-dia[aria-pressed=true]{border:2px solid var(--az);padding:calc(.5rem - 1px) calc(.55rem - 1px);background:var(--az2)}" +
    ".im2-dia .a{font-weight:700;font-size:.92rem}.im2-dia .b{font-size:.76rem;color:var(--tx2)}.im2-dia .c{display:flex;gap:.35rem;align-items:center;margin-top:.3rem;font-size:.78rem;flex-wrap:wrap}.im2-dia .c i{display:inline-block;width:10px;height:10px;border-radius:50%}" +
    ".im2-grade{display:grid;grid-template-columns:minmax(0,1fr) 390px;gap:1rem;align-items:start}" +
    ".im2-mapa{position:sticky;top:8px;border:1px solid var(--ln);border-radius:14px;overflow:hidden;background:#eef3f7}#im2-map{height:680px}" +
    ".im2-leg{position:absolute;left:10px;bottom:22px;z-index:500;background:rgba(255,255,255,.95);border-radius:10px;padding:.45rem .6rem;font-size:.76rem;box-shadow:0 1px 4px rgba(0,0,0,.15)}.im2-leg div{display:flex;align-items:center;gap:.35rem;margin:.08rem 0}.im2-leg i{width:12px;height:12px;border-radius:50%;border:1px solid rgba(0,0,0,.2)}" +
    ".im2-tit{position:absolute;left:10px;top:10px;z-index:500;background:rgba(255,255,255,.95);border-radius:10px;padding:.4rem .65rem;font-size:.84rem;box-shadow:0 1px 4px rgba(0,0,0,.15);max-width:calc(100% - 70px)}" +
    ".im2-ctl{background:#fff;border-radius:4px}.im2-ctl button{display:block;width:34px;height:34px;border:0;background:#fff;cursor:pointer;font-size:1.05rem}" +
    ".im2-lado{display:flex;flex-direction:column;gap:1rem;min-width:0}" +
    ".im2-box{border:1px solid var(--ln);border-radius:14px;padding:.9rem 1rem;background:#fff}" +
    ".im2-cab{display:flex;justify-content:space-between;gap:.5rem;align-items:flex-start}.im2-cab .n{font-size:1.15rem;font-weight:700;color:var(--az);line-height:1.25}.im2-cab .m{font-size:.85rem;color:var(--tx2)}" +
    ".im2-kpis{display:grid;grid-template-columns:1fr 1fr;gap:.55rem;margin:.75rem 0 0}" +
    ".im2-kpi{border-radius:12px;padding:.6rem .7rem;background:#f4f8fb}.im2-kpi .r{font-size:.72rem;font-weight:600;color:var(--tx2);text-transform:uppercase;letter-spacing:.03em}.im2-kpi .v{font-size:1.45rem;font-weight:700;letter-spacing:-.02em;line-height:1.15}.im2-kpi .s{font-size:.78rem;color:var(--tx2)}" +
    ".im2-mares{width:100%;border-collapse:collapse;font-size:.92rem;margin:.2rem 0 .4rem}.im2-mares td{padding:.35rem .2rem;border-bottom:1px solid #eef1f4}.im2-mares td.t{font-weight:700;font-variant-numeric:tabular-nums}.im2-mares td.h{text-align:right;font-variant-numeric:tabular-nums}" +
    ".im2-p{color:#0b4f8a}.im2-b{color:#8a5a00}" +
    ".im2-nota{font-size:.78rem;color:var(--tx2);margin:.4rem 0 0}" +
    ".im2-sec{margin-top:1.1rem}.im2-sec>.im2-box{overflow-x:auto}" +
    ".im2-tab{width:100%;border-collapse:collapse;font-size:.86rem}.im2-tab th{font-size:.74rem;color:var(--tx2);font-weight:600;text-align:right;padding:.35rem .4rem;border-bottom:2px solid var(--ln);white-space:nowrap}.im2-tab th:first-child,.im2-tab td:first-child{text-align:left}" +
    ".im2-tab td{padding:.32rem .4rem;border-bottom:1px solid #eef1f4;text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}.im2-tab tr.ag td{background:#f7fbff}" +
    ".im2-tab tr.cl{cursor:pointer}.im2-tab tr.cl:hover td{background:var(--az2)}.im2-tab td.mn{font-weight:600;color:var(--az);background:#f4f8fb}" +
    ".im2-bt{border:1px solid var(--ln);background:#fff;color:var(--az);border-radius:8px;padding:.4rem .9rem;font-size:.86rem;cursor:pointer;font-family:inherit}.im2-bt:hover{border-color:var(--az)}" +
    ".im2-acoes{display:flex;flex-wrap:wrap;gap:.4rem;justify-content:space-between;align-items:center;margin-bottom:.6rem}" +
    ".im2-rodape{font-size:.8rem;color:var(--tx2);margin-top:1rem}.im2-erro{background:#fdecea;color:#8a1c12;border-radius:6px;padding:.8rem 1rem}.im2-status{background:var(--az2);border-radius:6px;padding:.8rem 1rem}" +
    ".im2-chip{display:inline-block;border-radius:6px;padding:.05rem .4rem;font-size:.78rem;font-weight:600}" +
    "#inema-mar button:focus-visible,#inema-mar input:focus-visible,#inema-mar a:focus-visible,#inema-mar tr:focus-visible{outline:3px solid #f2b705;outline-offset:2px}" +
    "#inema-mar svg text{font-family:inherit}" +
    ".im2-mh{display:flex;align-items:center;justify-content:space-between;gap:.4rem;margin:0 0 .4rem}.im2-mh h3{margin:0}.im2-set{display:flex;gap:.3rem}" +
    ".im2-set button{width:36px;height:36px;border:1px solid var(--ln);background:#fff;border-radius:10px;cursor:pointer;font-size:1.1rem;color:var(--az);font-family:inherit}.im2-set button:hover:not(:disabled){border-color:var(--az)}.im2-set button:disabled{opacity:.35;cursor:default}" +
    ".im2-flut{position:fixed;left:0;right:0;bottom:0;z-index:1200;display:flex;gap:.35rem;overflow-x:auto;background:rgba(255,255,255,.97);box-shadow:0 -2px 12px rgba(0,0,0,.18);padding:.45rem .5rem calc(.45rem + env(safe-area-inset-bottom));transform:translateY(120%);visibility:hidden;transition:transform .2s,visibility .2s}" +
    ".im2-flut.on{transform:none;visibility:visible}" +
    ".im2-flut button{flex:1 1 0;min-width:44px;border:1px solid var(--ln);background:#fff;border-radius:10px;padding:.3rem .15rem;font-family:inherit;font-size:.8rem;line-height:1.2;color:var(--tx);cursor:pointer;text-align:center}" +
    ".im2-flut button b{display:block;font-size:.85rem}.im2-flut button i{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:3px}" +
    ".im2-flut button[aria-pressed=true]{background:var(--az);border-color:var(--az);color:#fff}" +
    "@media(min-width:760px){.im2-flut{left:50%;right:auto;width:min(760px,calc(100% - 24px));bottom:12px;border-radius:14px;transform:translate(-50%,130%)}.im2-flut.on{transform:translate(-50%,0)}}" +
    "@media(max-width:1050px){.im2-grade{grid-template-columns:1fr}.im2-mapa{position:relative}#im2-map{height:520px}.im2-dias{grid-template-columns:repeat(4,minmax(0,1fr))}}" +
    "@media(max-width:600px){.im2-leg{font-size:.66rem;padding:.3rem .45rem;bottom:18px}.im2-leg i{width:9px;height:9px}.im2-tit{font-size:.76rem}.im2-barra{grid-template-columns:1fr}#im2-map{height:420px}.im2-dias{grid-template-columns:repeat(3,minmax(0,1fr))}.im2-bts button{min-height:36px}}";

  var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
  RAIZ.innerHTML = "<h2>Mar, ondas e marés — litoral da Bahia</h2>" +
    "<p class='im2-atual' id='im2-atual'>Carregando a previsão…</p>" +
    "<div class='im2-aviso' role='note'><span aria-hidden='true' style='font-size:1.3rem'>⚓</span><div><b>Previsão automática por modelos numéricos.</b> As marés são estimadas por um modelo oceânico e podem diferir da tábua oficial em cerca de 30 a 60 minutos e alguns decímetros. " +
    "<b>Não use para navegação:</b> consulte as <a href='https://www.marinha.mil.br/chm/tabuas-de-mare' target='_blank' rel='noopener'>Tábuas de Marés</a> e os <a href='https://www.marinha.mil.br/chm/dados-do-smm-avisos-de-mau-tempo' target='_blank' rel='noopener'>avisos de mau tempo</a> da Marinha do Brasil.</div></div>" +
    "<div class='im2-barra'><div class='im2-busca'><p class='im2-rot' id='im2-rot-b'>Praia ou município</p><input type='search' id='im2-busca' placeholder='Ex.: Porto da Barra, Itacaré, Trancoso…' autocomplete='off' aria-labelledby='im2-rot-b'><div class='im2-sug' id='im2-sug' hidden></div></div>" +
    "<div><p class='im2-rot' id='im2-rot-c'>Mapa</p><div class='im2-bts' id='im2-cam' role='group' aria-labelledby='im2-rot-c'></div></div></div>" +
    "<p class='im2-rot' id='im2-rot-d'>Dia</p><div class='im2-dias' id='im2-dias' role='group' aria-labelledby='im2-rot-d'></div>" +
    "<div class='im2-grade'><div class='im2-mapa' style='position:relative'><div id='im2-map' role='region' aria-label='Mapa das praias'></div><div class='im2-tit' id='im2-tit'></div><div class='im2-leg' id='im2-leg'></div></div>" +
    "<div class='im2-lado'><div class='im2-box' id='im2-ficha'></div><div class='im2-box' id='im2-mare'></div></div></div>" +
    "<div class='im2-sec'><div class='im2-box'><div class='im2-acoes'><h3 style='margin:0' id='im2-g-tit'>Próximos 7 dias</h3><button class='im2-bt' id='im2-csv1'>⤓ CSV desta praia (7 dias, de hora em hora)</button></div><div id='im2-graf'></div></div></div>" +
    "<div class='im2-sec'><div class='im2-box'><h3 id='im2-h-tit'>Hora a hora</h3><div id='im2-horas'></div></div></div>" +
    "<div class='im2-sec'><div class='im2-box'><div class='im2-acoes'><h3 style='margin:0' id='im2-t-tit'>Previsão de maré (modelo) — municípios litorâneos</h3><button class='im2-bt' id='im2-csv2'>⤓ Previsão de maré de todas as praias (7 dias, CSV)</button></div><div id='im2-tabua'></div></div></div>" +
    "<details class='im2-sec'><summary style='cursor:pointer;font-weight:600;color:var(--az)'>Como esta previsão é feita</summary><div id='im2-sobre' style='font-size:.9rem'></div></details>" +
    "<p class='im2-rodape' id='im2-rodape'></p>" +
    "<div class='im2-flut' id='im2-flut' role='group' aria-label='Trocar o dia'></div>";
  $("im2-map").innerHTML = "<div class='im2-status' style='margin:1rem'>Carregando mapa e previsão…</div>";

  var cssP = carregaCss("https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css");
  Promise.all([cssP, carregaScript("https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js"), dadosJ("dados-previsao", "mar.json"), json(BASE + "estacoes/camadas/limite.json").catch(function () { return null; })])
    .then(function (r) { D = r[2]; LIM = r[3]; prepara(); })
    .catch(function (e) { $("im2-map").innerHTML = "<div class='im2-erro' style='margin:1rem'>Não foi possível carregar a previsão (" + esc(e.message) + "). Tente recarregar a página.</div>"; $("im2-atual").textContent = ""; });

  function prepara() {
    P = D.pontos; C = D.celulas; NH = D.horas;
    var t = D.inicio.match(/(\d+)-(\d+)-(\d+)T(\d+)/); T0 = new Date(Date.UTC(+t[1], t[2] - 1, +t[3], +t[4]));
    // se o arquivo é de ontem, começa no dia de hoje
    var hj = Math.floor(agoraH() / 24); S.d0 = Math.max(0, Math.min(hj, Math.floor(NH / 24) - 1));
    S.nd = Math.floor(NH / 24) - S.d0; if (S.d >= S.nd) S.d = 0;
    if (S.p == null || !P.filter(function (p) { return p.id === S.p; }).length) S.p = (P.filter(function (p) { return p.n === "Porto da Barra"; })[0] || P[0]).id;
    var g = D.gerado_em.match(/(\d+)-(\d+)-(\d+)T(\d+):(\d+)/);
    $("im2-atual").textContent = "Atualizado em " + g[3] + "/" + g[2] + "/" + g[1] + " às " + g[4] + ":" + g[5] + " · " + P.length + " praias e pontos de orla em " + contaMun() + " municípios litorâneos.";
    var av = avisoIdade(D.gerado_em, 18, "várias vezes por dia"); if (av) $("im2-atual").insertAdjacentHTML("afterend", av);
    $("im2-rodape").textContent = "Fontes: ondas Météo-France MFWAM; nível do mar e temperatura da água Copernicus Marine (Mercator SMOC); vento ECMWF IFS — via Open-Meteo. Praias: OpenStreetMap. Processado pelo INEMA.";
    montaMapa(); montaControles(); montaSobre(); desenha();
  }
  function contaMun() { var m = {}; P.forEach(function (p) { m[p.mun] = 1; }); return Object.keys(m).length; }
  function ponto(id) { return P.filter(function (p) { return p.id === id; })[0]; }
  function dia() { return S.d0 + S.d; }

  /* ---------------- valores do dia ---------------- */
  function resumoDia(p, d) {
    var c = C[p.c], i0 = d * 24, i1 = i0 + 24, im = idxMax(c.hs, i0, i1), iv = idxMax(p.v, i0, i1);
    return { hs: im < 0 ? null : c.hs[im] / 100, tp: im < 0 ? null : c.tp[im] / 10, dir: im < 0 ? null : c.dir[im],
      v: iv < 0 ? null : p.v[iv], vd: iv < 0 ? null : p.vd[iv], raj: maxF(p.raj, i0, i1),
      mares: c.mares.filter(function (e) { return e[0] >= i0 && e[0] < i1; }), agua: c.agua };
  }
  function nivelAgora(p) { var c = C[p.c], h = agoraH(), i = Math.floor(h); if (i < 0 || i + 1 >= c.nm.length || c.nm[i] == null) return null; var f = h - i; return (c.nm[i] * (1 - f) + c.nm[i + 1] * f) / 100; }
  function tendencia(p) { var c = C[p.c], i = Math.floor(agoraH()); if (i < 0 || i + 1 >= c.nm.length) return ""; return c.nm[i + 1] > c.nm[i] ? "enchendo" : "vazando"; }

  function corPonto(p) {
    var r = resumoDia(p, dia());
    if (S.camada === "ondas") return r.hs == null ? "#ccc" : cat(MARCAT, r.hs)[2];
    if (S.camada === "vento") return r.v == null ? "#ccc" : cat(VENCAT, r.v)[2];
    if (S.camada === "agua") { var a = r.agua; if (a == null) return "#ccc"; var t = Math.max(0, Math.min(1, (a - 24) / 6)); return "hsl(" + Math.round(210 - 200 * t) + ",70%,50%)"; }
    var n = nivelAgora(p); if (n == null) return "#ccc"; var x = Math.max(0, Math.min(1, n / 2.4)); return "hsl(205," + Math.round(40 + 40 * x) + "%," + Math.round(80 - 50 * x) + "%)";
  }
  function valorPonto(p) {
    var r = resumoDia(p, dia());
    if (S.camada === "ondas") return r.hs == null ? "sem dado" : "ondas até " + n1(r.hs, 1) + " m (" + cat(MARCAT, r.hs)[1].toLowerCase() + ")";
    if (S.camada === "vento") return r.v == null ? "sem dado" : "vento até " + r.v + " km/h, rajadas " + r.raj + " km/h";
    if (S.camada === "agua") return "água " + n1(r.agua, 1) + " °C";
    var n = nivelAgora(p); return n == null ? "sem dado" : "maré agora " + n1(n, 1) + " m, " + tendencia(p);
  }

  /* ---------------- mapa ---------------- */
  var BA = [[-18.4, -40.2], [-11.3, -37.2]];
  function montaMapa() {
    $("im2-map").innerHTML = "";
    mapa = L.map("im2-map", { preferCanvas: true, zoomSnap: .25, zoomControl: false }).fitBounds(BA);
    L.control.zoom({ position: "topright" }).addTo(mapa);
    // o portal pode montar o mapa antes de o contêiner ter tamanho (ou antes do CSS do Leaflet): reajusta quando ganhar tamanho
    var cx = $("im2-map"), enq = false;
    var ajusta = function () {
      if (!mapa || !cx.clientWidth || !cx.clientHeight) return;
      mapa.invalidateSize();
      if (!enq) { enq = true; mapa.fitBounds(BA); }
    };
    if (window.ResizeObserver) new ResizeObserver(ajusta).observe(cx);
    setTimeout(ajusta, 400); setTimeout(ajusta, 1500); window.addEventListener("load", ajusta);
    var Ctl = L.Control.extend({ options: { position: "topright" }, onAdd: function () {
      var d = L.DomUtil.create("div", "im2-ctl leaflet-bar"); d.innerHTML = "<button type='button' title='Recentralizar no litoral' aria-label='Recentralizar no litoral'>⌖</button>";
      L.DomEvent.disableClickPropagation(d); d.firstChild.onclick = function () { mapa.fitBounds(BA); }; return d; } });
    new Ctl().addTo(mapa);
    var claro = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}", { attribution: "Esri", maxZoom: 16 });
    var sat = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { attribution: "Esri", maxZoom: 17 });
    var ref = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}", { maxZoom: 16 });
    claro.addTo(mapa); ref.addTo(mapa);
    L.control.layers({ "Mapa claro": L.layerGroup([claro, ref]), "Satélite": sat }, null, { position: "bottomright" }).addTo(mapa);
    mapa.on("baselayerchange", function (e) { if (e.name === "Satélite") { mapa.removeLayer(claro); mapa.removeLayer(ref); } else { claro.addTo(mapa); ref.addTo(mapa); } });
    if (LIM && LIM.f) LIM.f.forEach(function (f) { L.polyline(f.g.map(function (a) { return a.map(function (q) { return [q[1], q[0]]; }); }), { color: "#1d2733", weight: 1.2, opacity: .5, interactive: false }).addTo(mapa); });
    P.forEach(function (p) {
      var m = L.circleMarker([p.la, p.lo], { radius: 7, weight: 1.5, color: "#fff", fillOpacity: .95 }).addTo(mapa);
      m.on("click", function () { escolhe(p.id, false); });
      m.bindTooltip("", { direction: "top", offset: [0, -6] });
      m.on("mouseover", function () { m.setTooltipContent("<b>" + esc(p.n) + "</b><br>" + esc(p.mun) + "<br>" + valorPonto(p)); });
      MK[p.id] = m;
    });
    L.control.scale({ imperial: false }).addTo(mapa);
  }

  function montaControles() {
    $("im2-cam").innerHTML = [["ondas", "Ondas"], ["vento", "Vento"], ["mare", "Maré agora"], ["agua", "Temp. da água"]].map(function (c) { return "<button data-c='" + c[0] + "' aria-pressed='" + (S.camada === c[0]) + "'>" + c[1] + "</button>"; }).join("");
    $("im2-cam").onclick = function (e) { var b = e.target.closest("button"); if (!b) return; S.camada = b.dataset.c; desenha(); };
    $("im2-dias").onclick = $("im2-flut").onclick = function (e) { var b = e.target.closest("button"); if (!b) return; S.d = +b.dataset.d; desenha(); };
    $("im2-mare").onclick = function (e) { var b = e.target.closest("button[data-passo]"); if (!b || b.disabled) return; S.d = Math.max(0, Math.min(S.nd - 1, S.d + +b.dataset.passo)); desenha(); };
    // barra de dias flutuante: aparece quando o seletor de dias saiu da tela e o painel ainda está à vista
    var fl = $("im2-flut"), pend = false;
    function barra() {
      pend = false;
      var a = $("im2-dias").getBoundingClientRect(), r = RAIZ.getBoundingClientRect(), on = a.bottom < 0 && r.bottom > window.innerHeight * 0.6;
      if (on !== fl.classList.contains("on")) { fl.classList.toggle("on", on); fl.setAttribute("aria-hidden", !on); }
    }
    window.addEventListener("scroll", function () { if (!pend) { pend = true; requestAnimationFrame(barra); } }, { passive: true });
    window.addEventListener("resize", barra);
    fl.setAttribute("aria-hidden", "true");
    var bi = $("im2-busca"), sg = $("im2-sug");
    bi.oninput = function () {
      var t = norm(bi.value.trim()); if (t.length < 2) { sg.hidden = true; return; }
      var r = P.filter(function (p) { return norm(p.n + " " + p.mun).indexOf(t) >= 0; }).slice(0, 14);
      sg.innerHTML = r.length ? r.map(function (p) { return "<button type='button' data-id='" + p.id + "'>" + esc(p.n) + " <span>· " + esc(p.mun) + "</span></button>"; }).join("") : "<div class='im2-nota' style='padding:.5rem .8rem'>Nada encontrado.</div>";
      sg.hidden = false;
    };
    bi.onkeydown = function (e) { if (e.key === "Enter") { var b = sg.querySelector("button"); if (b) b.click(); } if (e.key === "Escape") sg.hidden = true; };
    sg.onclick = function (e) { var b = e.target.closest("button"); if (!b) return; sg.hidden = true; bi.value = ""; escolhe(+b.dataset.id, true); };
    document.addEventListener("click", function (e) { if (!e.target.closest(".im2-busca")) sg.hidden = true; });
    $("im2-csv1").onclick = csvPonto; $("im2-csv2").onclick = csvTabua;
  }

  function escolhe(id, centra) {
    S.p = id; var p = ponto(id);
    if (centra) mapa.setView([p.la, p.lo], Math.max(mapa.getZoom(), 11));
    desenha();
    if (centra && window.innerWidth < 1050) $("im2-ficha").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* ---------------- desenho geral ---------------- */
  function desenha() {
    [].forEach.call($("im2-cam").children, function (b) { b.setAttribute("aria-pressed", b.dataset.c === S.camada); });
    var p = ponto(S.p);
    $("im2-dias").innerHTML = Array.apply(null, Array(S.nd)).map(function (_, i) {
      var r = resumoDia(p, S.d0 + i), cm = r.hs == null ? null : cat(MARCAT, r.hs);
      return "<button class='im2-dia' data-d='" + i + "' aria-pressed='" + (i === S.d) + "'><div class='a'>" + rotDiaRel(i) + "</div><div class='b'>" + ddmm(S.d0 + i) + "</div>" +
        "<div class='c'>" + (cm ? "<i style='background:" + cm[2] + "'></i>" + n1(r.hs, 1) + " m" : "—") + (r.v != null ? " · " + r.v + " km/h" : "") + "</div></button>";
    }).join("");
    $("im2-flut").innerHTML = Array.apply(null, Array(S.nd)).map(function (_, i) {
      var r = resumoDia(p, S.d0 + i), cm = r.hs == null ? null : cat(MARCAT, r.hs);
      return "<button data-d='" + i + "' aria-pressed='" + (i === S.d) + "'><b>" + (i === 0 ? "Hoje" : DS[dataDia(S.d0 + i).getUTCDay()]) + "</b>" + (cm ? "<i style='background:" + cm[2] + "'></i>" : "") + ddmm(S.d0 + i) + "</button>";
    }).join("");
    P.forEach(function (q) { var m = MK[q.id]; m.setStyle({ fillColor: corPonto(q), radius: q.id === S.p ? 11 : 7, weight: q.id === S.p ? 3 : 1.5, color: q.id === S.p ? "#1d2733" : "#fff" }); if (q.id === S.p) m.bringToFront(); });
    var nomeCam = { ondas: "Ondas — maior altura do dia", vento: "Vento — maior velocidade média do dia", mare: "Maré agora (altura acima da referência)", agua: "Temperatura da água" }[S.camada];
    $("im2-tit").innerHTML = "<b>" + nomeCam + "</b>" + (S.camada === "mare" || S.camada === "agua" ? "" : "<br>" + rotDiaRel(S.d) + ", " + ddmm(dia()));
    legenda(); ficha(p); mares(p); grafico(p); horas(p); tabua(); url();
  }
  function rotDiaRel(i) { return i === 0 ? "Hoje" : i === 1 ? "Amanhã" : DSL[dataDia(S.d0 + i).getUTCDay()]; }
  function legenda() {
    var t = S.camada === "ondas" ? MARCAT.map(function (c, i) { return [c[2], c[1] + " (" + (i ? MARCAT[i - 1][0] : 0) + (c[0] < 99 ? "–" + c[0] : "+") + " m)"]; })
      : S.camada === "vento" ? VENCAT.map(function (c, i) { return [c[2], c[1] + " (" + (i ? VENCAT[i - 1][0] : 0) + (c[0] < 999 ? "–" + (c[0] - 1) : "+") + " km/h)"]; })
      : S.camada === "agua" ? [[ "hsl(210,70%,50%)", "24 °C ou menos" ], ["hsl(110,70%,50%)", "27 °C"], ["hsl(10,70%,50%)", "30 °C ou mais"]]
      : [["hsl(205,40%,80%)", "Maré baixa"], ["hsl(205,60%,55%)", "Meia maré"], ["hsl(205,80%,30%)", "Maré alta"]];
    $("im2-leg").innerHTML = t.map(function (x) { return "<div><i style='background:" + x[0] + "'></i>" + x[1] + "</div>"; }).join("");
  }

  /* ---------------- ficha da praia ---------------- */
  function ficha(p) {
    var d = dia(), r = resumoDia(p, d), cm = r.hs == null ? null : cat(MARCAT, r.hs), vc = r.v == null ? null : cat(VENCAT, r.v), irmas = P.filter(function (q) { return q.mun === p.mun && q.id !== p.id; });
    var prox = C[p.c].mares.filter(function (e) { return e[0] > agoraH(); })[0];
    $("im2-ficha").innerHTML = "<div class='im2-cab'><div><div class='n'>" + esc(p.n) + "</div><div class='m'>" + esc(p.mun) + " – BA" + (p.fonte === "orla" ? " · ponto na orla do município" : "") + "</div></div></div>" +
      "<div class='im2-kpis'>" +
      "<div class='im2-kpi' style='background:" + (cm ? cm[2] + "22" : "#f4f8fb") + "'><div class='r'>Ondas (máx.)</div><div class='v'>" + n1(r.hs, 1) + " m</div><div class='s'>" + (cm ? cm[1] : "") + " · " + n1(r.tp, 0) + " s · " + seta(r.dir) + " de " + rumo(r.dir) + "</div></div>" +
      "<div class='im2-kpi' style='background:" + (vc ? vc[2] + "33" : "#f4f8fb") + "'><div class='r'>Vento (máx.)</div><div class='v'>" + (r.v == null ? "—" : r.v) + " <small style='font-size:.8rem'>km/h</small></div><div class='s'>rajadas " + (r.raj == null ? "—" : r.raj) + " km/h · " + seta(r.vd) + " de " + rumo(r.vd) + " · " + (r.v == null ? "" : beaufort(r.v) + " Bft") + "</div></div>" +
      "<div class='im2-kpi'><div class='r'>Próxima maré</div><div class='v'>" + (prox ? hm(prox[0]) : "—") + "</div><div class='s'>" + (prox ? (prox[2] === "P" ? "▲ preamar " : "▼ baixa-mar ") + n1(prox[1], 1) + " m" + (quando(prox[0]).d !== Math.floor(agoraH() / 24) ? " (" + ddmm(quando(prox[0]).d) + ")" : "") : "") + "</div></div>" +
      "<div class='im2-kpi'><div class='r'>Água do mar</div><div class='v'>" + n1(r.agua, 1) + " °C</div><div class='s'>temperatura da superfície</div></div></div>" +
      (irmas.length ? "<p class='im2-nota'>Outras praias em " + esc(p.mun) + ": " + irmas.map(function (q) { return "<a href='#' data-id='" + q.id + "' style='color:var(--az)'>" + esc(q.n) + "</a>"; }).join(" · ") + "</p>" : "");
    [].forEach.call($("im2-ficha").querySelectorAll("a[data-id]"), function (a) { a.onclick = function (e) { e.preventDefault(); escolhe(+a.dataset.id, true); }; });
  }

  /* ---------------- tábua e curva da maré do dia ---------------- */
  function mares(p) {
    var d = dia(), c = C[p.c], i0 = d * 24, ev = c.mares.filter(function (e) { return e[0] >= i0 && e[0] < i0 + 24; });
    var W = 360, H = 150, ml = 30, mr = 8, mt = 10, mb = 22, vals = faixa(c.nm, i0, i0 + 25), mn = Math.min.apply(null, vals.concat([0])) / 100, mx = Math.max.apply(null, vals) / 100 + .2;
    function X(h) { return ml + (h - i0) / 24 * (W - ml - mr); } function Y(v) { return mt + (1 - (v - mn) / (mx - mn)) * (H - mt - mb); }
    var pts = []; for (var i = i0; i <= i0 + 24 && i < c.nm.length; i++) if (c.nm[i] != null) pts.push(X(i).toFixed(1) + "," + Y(c.nm[i] / 100).toFixed(1));
    var svg = "<svg viewBox='0 0 " + W + " " + H + "' width='100%' role='img' aria-label='Curva da maré do dia'>" +
      "<defs><linearGradient id='im2-g' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#0e6e9c' stop-opacity='.35'/><stop offset='1' stop-color='#0e6e9c' stop-opacity='.03'/></linearGradient></defs>";
    for (var v = Math.ceil(mn * 2) / 2; v <= mx; v += .5) svg += "<line x1='" + ml + "' x2='" + (W - mr) + "' y1='" + Y(v) + "' y2='" + Y(v) + "' stroke='#eef1f4'/><text x='" + (ml - 4) + "' y='" + (Y(v) + 3) + "' font-size='9' text-anchor='end' fill='#5b6773'>" + n1(v, 1) + "</text>";
    [0, 6, 12, 18, 24].forEach(function (h) { svg += "<text x='" + X(i0 + h) + "' y='" + (H - 6) + "' font-size='9' text-anchor='middle' fill='#5b6773'>" + ("0" + h).slice(-2) + "h</text>"; });
    if (pts.length) svg += "<polygon points='" + pts[0].split(",")[0] + "," + (H - mb) + " " + pts.join(" ") + " " + pts[pts.length - 1].split(",")[0] + "," + (H - mb) + "' fill='url(#im2-g)'/><polyline points='" + pts.join(" ") + "' fill='none' stroke='#0e6e9c' stroke-width='2'/>";
    ev.forEach(function (e) { svg += "<circle cx='" + X(e[0]) + "' cy='" + Y(e[1]) + "' r='3.5' fill='" + (e[2] === "P" ? "#0b4f8a" : "#c27c0e") + "'/><text x='" + X(e[0]) + "' y='" + (Y(e[1]) + (e[2] === "P" ? -7 : 13)) + "' font-size='9.5' text-anchor='middle' fill='#1d2733'>" + hm(e[0]) + "</text>"; });
    var ag = agoraH(); if (ag >= i0 && ag < i0 + 24) svg += "<line x1='" + X(ag) + "' x2='" + X(ag) + "' y1='" + mt + "' y2='" + (H - mb) + "' stroke='#d7191c' stroke-dasharray='3 3'/><text x='" + (X(ag) + 3) + "' y='" + (mt + 8) + "' font-size='9' fill='#d7191c'>agora</text>";
    svg += "</svg>";
    $("im2-mare").innerHTML = "<div class='im2-mh'><h3>Previsão de maré (modelo) — " + rotDiaRel(S.d).toLowerCase() + ", " + ddmm(d) + "</h3>" +
      "<div class='im2-set'><button type='button' data-passo='-1' aria-label='Dia anterior'" + (S.d ? "" : " disabled") + ">‹</button><button type='button' data-passo='1' aria-label='Próximo dia'" + (S.d < S.nd - 1 ? "" : " disabled") + ">›</button></div></div>" +
      (ev.length ? "<table class='im2-mares'>" + ev.map(function (e) { return "<tr><td class='" + (e[2] === "P" ? "im2-p" : "im2-b") + "'>" + (e[2] === "P" ? "▲ Preamar" : "▼ Baixa-mar") + "</td><td class='t'>" + hm(e[0]) + "</td><td class='h'>" + n1(e[1], 1) + " m</td></tr>"; }).join("") + "</table>" : "<p class='im2-nota'>Sem dado de maré para este dia.</p>") +
      svg + "<p class='im2-nota'><b>Altura</b>: quanto a água está acima do zero da tábua, que aqui é a maré mais baixa do modelo neste ponto nos últimos 3 meses (como o nível de redução das tábuas da Marinha, por isso as alturas são quase sempre positivas). " +
      "<b>Maré total</b>: astronômica (Lua e Sol) somada à meteorológica (vento e pressão do ar). Horário de Brasília.</p>";
  }

  /* ---------------- gráfico de 7 dias ---------------- */
  function grafico(p) {
    var c = C[p.c], h0 = S.d0 * 24, n = S.nd * 24, W = 1100, H = 250, ml = 40, mr = 44, mt = 26, mb = 34, hsM = 0.5, vM = 20;
    for (var i = h0; i < h0 + n; i++) { if (c.hs[i] != null) hsM = Math.max(hsM, c.hs[i] / 100); if (p.raj[i] != null) vM = Math.max(vM, p.raj[i]); }
    hsM = Math.ceil(hsM * 2) / 2 + .5; vM = Math.ceil(vM / 10) * 10 + 10;
    function X(i) { return ml + (i - h0) / n * (W - ml - mr); } function Y1(v) { return mt + (1 - v / hsM) * (H - mt - mb); } function Y2(v) { return mt + (1 - v / vM) * (H - mt - mb); }
    var s = "<svg viewBox='0 0 " + W + " " + H + "' width='100%' style='min-width:720px' role='img' aria-label='Ondas e vento nos próximos dias'>";
    for (var d = 0; d < S.nd; d++) { var x = X(h0 + d * 24); s += (d === S.d ? "<rect x='" + x + "' y='" + mt + "' width='" + (X(h0 + 24) - X(h0)) + "' height='" + (H - mt - mb) + "' fill='#e8f0f8'/>" : "") + "<line x1='" + x + "' x2='" + x + "' y1='" + mt + "' y2='" + (H - mb) + "' stroke='#d7dee6'/><text x='" + (x + 4) + "' y='" + (H - 18) + "' font-size='11' font-weight='600' fill='#1d2733'>" + rotDiaRel(d) + "</text><text x='" + (x + 4) + "' y='" + (H - 5) + "' font-size='10' fill='#5b6773'>" + ddmm(S.d0 + d) + "</text>"; }
    for (var v = 0; v <= hsM; v += .5) s += "<line x1='" + ml + "' x2='" + (W - mr) + "' y1='" + Y1(v) + "' y2='" + Y1(v) + "' stroke='#f0f3f6'/><text x='" + (ml - 5) + "' y='" + (Y1(v) + 3) + "' font-size='10' text-anchor='end' fill='#0e6e9c'>" + n1(v, 1) + "</text>";
    for (v = 0; v <= vM; v += 10) s += "<text x='" + (W - mr + 5) + "' y='" + (Y2(v) + 3) + "' font-size='10' fill='#7a4b00'>" + v + "</text>";
    s += "<text x='" + ml + "' y='14' font-size='11' fill='#0e6e9c' font-weight='600'>Ondas (m)</text><text x='" + (W - mr) + "' y='14' font-size='11' text-anchor='end' fill='#7a4b00' font-weight='600'>Vento e rajada (km/h)</text>";
    var bw = (X(h0 + 3) - X(h0)) * .8;
    for (i = h0; i < h0 + n; i += 3) { var hs = c.hs[i]; if (hs == null) continue; var cm = cat(MARCAT, hs / 100); s += "<rect x='" + (X(i) + 1) + "' y='" + Y1(hs / 100) + "' width='" + bw + "' height='" + (H - mb - Y1(hs / 100)) + "' fill='" + cm[2] + "' rx='2'><title>" + ddmm(Math.floor(i / 24)) + " " + ("0" + i % 24).slice(-2) + "h · ondas " + n1(hs / 100, 1) + " m, " + n1(c.tp[i] / 10, 0) + " s, de " + rumo(c.dir[i]) + "</title></rect>"; }
    var lv = [], lr = []; for (i = h0; i < h0 + n; i++) { if (p.v[i] != null) lv.push(X(i).toFixed(1) + "," + Y2(p.v[i]).toFixed(1)); if (p.raj[i] != null) lr.push(X(i).toFixed(1) + "," + Y2(p.raj[i]).toFixed(1)); }
    s += "<polyline points='" + lr.join(" ") + "' fill='none' stroke='#e4a33d' stroke-width='1.2' stroke-dasharray='4 3'/><polyline points='" + lv.join(" ") + "' fill='none' stroke='#b35c00' stroke-width='2'/>";
    for (i = h0 + 6; i < h0 + n; i += 12) if (p.vd[i] != null) s += "<g transform='translate(" + X(i) + "," + (mt + 8) + ")'>" + "<g transform='rotate(" + ((p.vd[i] + 180) % 360) + ")'><path d='M0 -7 L4 4 L0 1.5 L-4 4 Z' fill='#b35c00'/></g></g>";
    s += "</svg>";
    $("im2-g-tit").textContent = "Próximos dias — " + p.n;
    $("im2-graf").innerHTML = "<div style='overflow-x:auto'>" + s + "</div><p class='im2-nota'>Barras: altura significativa das ondas a cada 3 h (cor = estado do mar). Linha cheia: vento médio; tracejada: rajadas; setas: para onde o vento sopra.</p>";
  }

  /* ---------------- hora a hora ---------------- */
  function horas(p) {
    var c = C[p.c], d = dia(), i0 = d * 24, ag = Math.floor(agoraH()), lin = [];
    for (var i = i0; i < i0 + 24; i += 1) {
      if ((i - i0) % 2 && i !== ag) continue;
      var hs = c.hs[i] == null ? null : c.hs[i] / 100, cm = hs == null ? null : cat(MARCAT, hs), vc = p.v[i] == null ? null : cat(VENCAT, p.v[i]);
      lin.push("<tr" + (i === ag ? " class='ag'" : "") + "><td>" + ("0" + (i - i0)).slice(-2) + "h" + (i === ag ? " <small style='color:#d7191c'>agora</small>" : "") + "</td>" +
        "<td><span class='im2-chip' style='background:" + (cm ? cm[2] + "33" : "") + "'>" + n1(hs, 1) + "</span></td><td>" + n1(c.tp[i] / 10, 0) + "</td><td>" + seta(c.dir[i], "#0e6e9c", 12) + " " + rumo(c.dir[i]) + "</td>" +
        "<td>" + n1(c.sw[i] == null ? null : c.sw[i] / 100, 1) + "</td><td>" + n1(c.ww[i] == null ? null : c.ww[i] / 100, 1) + "</td>" +
        "<td><span class='im2-chip' style='background:" + (vc ? vc[2] + "55" : "") + "'>" + (p.v[i] == null ? "—" : p.v[i]) + "</span></td><td>" + (p.raj[i] == null ? "—" : p.raj[i]) + "</td><td>" + seta(p.vd[i], "#b35c00", 12) + " " + rumo(p.vd[i]) + "</td>" +
        "<td>" + n1(c.nm[i] == null ? null : c.nm[i] / 100, 1) + "</td></tr>");
    }
    $("im2-h-tit").textContent = "Hora a hora — " + p.n + ", " + rotDiaRel(S.d).toLowerCase() + " " + ddmm(d);
    $("im2-horas").innerHTML = "<div style='overflow-x:auto'><table class='im2-tab'><thead><tr><th>Hora</th><th>Ondas (m)</th><th>Período (s)</th><th>Vêm de</th><th>Swell (m)</th><th>Mar de vento (m)</th><th>Vento (km/h)</th><th>Rajada</th><th>Vento de</th><th>Maré (m)</th></tr></thead><tbody>" + lin.join("") + "</tbody></table></div>" +
      "<p class='im2-nota'>Ondas: altura significativa (média do terço maior das ondas); ondas isoladas podem chegar ao dobro. Swell: ondas formadas longe da costa; mar de vento: ondas do vento local. Direções indicam de onde vêm.</p>";
  }

  /* ---------------- tábua de todos os municípios ---------------- */
  function tabua() {
    var d = dia(), i0 = d * 24, porMun = [], vist = {};
    P.slice().sort(function (a, b) { return b.la - a.la; }).forEach(function (p) { if (!vist[p.mun]) { vist[p.mun] = []; porMun.push(p.mun); } vist[p.mun].push(p); });
    var lin = porMun.map(function (m) {
      return vist[m].map(function (p, k) {
        var r = resumoDia(p, d), ev = r.mares.slice(0, 4), cm = r.hs == null ? null : cat(MARCAT, r.hs);
        var cel = []; for (var j = 0; j < 4; j++) { var e = ev[j]; cel.push(e ? "<td class='" + (e[2] === "P" ? "im2-p" : "im2-b") + "'>" + (e[2] === "P" ? "▲ " : "▼ ") + hm(e[0]) + " <b>" + n1(e[1], 1) + "</b></td>" : "<td></td>"); }
        return "<tr class='cl' tabindex='0' data-id='" + p.id + "'>" + (k === 0 ? "<td class='mn' rowspan='" + vist[m].length + "'>" + esc(m) + "</td>" : "") + "<td style='text-align:left'>" + esc(p.n) + "</td>" + cel.join("") +
          "<td><span class='im2-chip' style='background:" + (cm ? cm[2] + "33" : "") + "'>" + n1(r.hs, 1) + " m</span></td><td>" + (r.v == null ? "—" : r.v) + "</td><td>" + n1(r.agua, 1) + "</td></tr>";
      }).join("");
    }).join("");
    $("im2-t-tit").textContent = "Tábua de marés — municípios litorâneos, " + rotDiaRel(S.d).toLowerCase() + " " + ddmm(d);
    $("im2-tabua").innerHTML = "<div style='overflow-x:auto'><table class='im2-tab'><thead><tr><th>Município</th><th style='text-align:left'>Praia / ponto</th><th>1ª maré</th><th>2ª maré</th><th>3ª maré</th><th>4ª maré</th><th>Ondas máx.</th><th>Vento máx. (km/h)</th><th>Água (°C)</th></tr></thead><tbody>" + lin + "</tbody></table></div>" +
      "<p class='im2-nota'>▲ preamar · ▼ baixa-mar · hora e altura (m). Municípios de norte a sul. Clique numa linha para ver a praia no mapa.</p>";
    var tb = $("im2-tabua"); tb.onclick = function (e) { var tr = e.target.closest("tr[data-id]"); if (tr) { escolhe(+tr.dataset.id, true); $("im2-ficha").scrollIntoView({ behavior: "smooth", block: "center" }); } };
    tb.onkeydown = function (e) { if (e.key === "Enter") { var tr = e.target.closest("tr[data-id]"); if (tr) escolhe(+tr.dataset.id, true); } };
  }

  /* ---------------- exportação ---------------- */
  function baixa(txt, nome) { var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + txt], { type: "text/csv;charset=utf-8" })); a.download = nome; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }
  function dataHora(i) { var x = new Date(T0.getTime() + i * 3600e3); return x.toISOString().slice(0, 10) + " " + x.toISOString().slice(11, 16); }
  function v2(x, f) { return x == null ? "" : String(Math.round(x / f * 100) / 100).replace(".", ","); }
  function csvPonto() {
    var p = ponto(S.p), c = C[p.c], l = ["data_hora;ondas_m;periodo_s;direcao_ondas_graus;swell_m;mar_de_vento_m;vento_kmh;rajada_kmh;direcao_vento_graus;mare_m"];
    for (var i = S.d0 * 24; i < NH; i++) l.push([dataHora(i), v2(c.hs[i], 100), v2(c.tp[i], 10), c.dir[i], v2(c.sw[i], 100), v2(c.ww[i], 100), p.v[i], p.raj[i], p.vd[i], v2(c.nm[i], 100)].map(function (x) { return x == null ? "" : x; }).join(";"));
    baixa(l.join("\r\n"), "mar_" + norm(p.n).replace(/[^a-z0-9]+/g, "_") + ".csv");
  }
  function csvTabua() {
    var l = ["municipio;praia;latitude;longitude;data;hora;tipo;altura_m"];
    P.slice().sort(function (a, b) { return b.la - a.la; }).forEach(function (p) {
      C[p.c].mares.forEach(function (e) { var q = quando(e[0]); if (q.d < S.d0) return; l.push([p.mun, p.n, p.la, p.lo, dataDia(q.d).toISOString().slice(0, 10), hm(e[0]), e[2] === "P" ? "preamar" : "baixa-mar", String(e[1]).replace(".", ",")].join(";")); });
    });
    baixa(l.join("\r\n"), "tabua_de_mares_bahia_" + dataDia(S.d0).toISOString().slice(0, 10) + ".csv");
  }

  function montaSobre() {
    $("im2-sobre").innerHTML = "<p><b>Ondas.</b> Modelo de ondas MFWAM da Météo-France (grade de ~8 km), via Open-Meteo: altura significativa, período, direção, swell e mar de vento, de hora em hora, por 7 dias. O estado do mar segue a escala de Douglas: calmo (até 0,5 m), pouco agitado (0,5–1,25 m), moderado (1,25–2,5 m), agitado (2,5–4 m), muito agitado (4–6 m) e mar grosso (acima de 6 m).</p>" +
      "<p><b>Vento.</b> Modelo ECMWF IFS (0,25°), célula de mar mais próxima de cada praia; categorias pela escala Beaufort.</p>" +
      "<p><b>Marés.</b> Nível do mar do modelo oceânico Mercator/Copernicus (SMOC), que dá a maré total: a maré astronômica (atração da Lua e do Sol) somada à maré meteorológica (água empilhada pelo vento e elevação ou rebaixamento pela pressão do ar). Na Bahia a parte meteorológica costuma ficar em poucos centímetros a 1–2 decímetros, mais em frentes frias e ventos fortes. O empilhamento de água causado pela arrebentação das ondas na praia não entra.Preamares e baixa-mares são encontradas na série horária e refinadas por interpolação. As alturas são dadas acima de um nível de referência próprio de cada ponto (a menor maré do modelo nos últimos 3 meses), parecido com o nível de redução das tábuas, mas não idêntico. " +
      "Comparado com a previsão da tábua de Salvador, o modelo adianta as marés em cerca de 40 minutos e subestima a amplitude em 10 a 15%. Em baías, estuários e canais (Baía de Todos os Santos, Camamu, Canavieiras, Caravelas) a diferença pode ser maior.</p>" +
      "<p><b>Praias.</b> Coordenadas do OpenStreetMap; nos municípios sem praia mapeada usamos um ponto na orla. Santo Amaro e Cachoeira ficam no interior da baía/estuário, fora da grade do modelo, e não têm previsão.</p>" +
      "<p><b>Não use para navegação.</b> Para navegação e operações portuárias, use as Tábuas de Marés e os avisos da Marinha do Brasil (Centro de Hidrografia da Marinha).</p>";
  }
  function url() { try { var q = new URLSearchParams(location.search); q.set("praia", S.p); q.set("dia", S.d); q.set("camada", S.camada); history.replaceState(null, "", location.pathname + "?" + q.toString() + location.hash); } catch (e) { /* ignora */ } }
})();
