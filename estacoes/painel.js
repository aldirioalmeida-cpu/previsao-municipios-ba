/* INEMA · Meteorologia — Chuva nas estações (rede pluviométrica do SEIA/INEMA).
   Monta toda a página dentro de #inema-est (o editor do site apaga elementos vazios).
   Dados no ramo "estacoes-dados" (gerados pelo robô estacoes/atualizar_seia.py), servidos pelo jsDelivr. */
(function () {
  "use strict";
  var REPO = "aldirioalmeida-cpu/previsao-municipios-ba";
  // dados no ramo "estacoes-dados" (o robô recria esse ramo a cada busca, sem acumular histórico).
  // O info.json é lido pelo ramo; os demais arquivos, pelo commit que o robô grava no info.json ("commit"):
  // endereço que nunca muda no jsDelivr, então não há mistura de arquivos novos com cópias antigas do cache
  // (o site da ba.gov.br só permite buscar dados no jsDelivr).
  var BASE_INFO = (window.INEMA_EST_BASE || ("https://cdn.jsdelivr.net/gh/" + REPO + "@estacoes-dados/")) + "estacoes/";
  var BASE = BASE_INFO;
  var BASE_RESERVA = window.INEMA_EST_BASE ? null : "https://raw.githubusercontent.com/" + REPO + "/estacoes-dados/estacoes/";
  var RAIZ = document.getElementById("inema-est");
  var AQUI = document.currentScript && /^(.*\/)estacoes\/painel\.js/.exec(document.currentScript.src);   // mesma versão (commit) do painel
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
  })("inema-est", true);
  if (!RAIZ) return;

  // ---------------- estilo ----------------
  var CSS = "" +
    "#inema-est{--az:#0b4f8a;--az2:#e8f0f8;--az3:#d3e3f3;--tx:#1d2733;--tx2:#5b6773;--ln:#d7dee6;--bg:#fff;--bg2:#f4f7fa;--ok:#2e6b4f;--al:#9a5b00;--alb:#fff4e5;" +
    "font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:var(--tx);font-size:15px;line-height:1.4;max-width:1400px;margin:0 auto;color-scheme:light}" +
    "#inema-est *{box-sizing:border-box}#inema-est [hidden]{display:none!important}" +
    "#inema-est h2{font-size:1.45rem;margin:0;color:var(--az);line-height:1.2}" +
    "#inema-est .ie-top{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:.6rem 1.5rem;margin-bottom:.8rem}" +
    "#inema-est .ie-nav{display:flex;flex-wrap:wrap;gap:.3rem 1rem;font-size:.85rem;margin:.3rem 0 0}#inema-est .ie-nav a{color:var(--az)}" +
    "#inema-est .ie-kpis{display:flex;flex-wrap:wrap;gap:.5rem}" +
    "#inema-est .ie-kpi{background:var(--bg2);border:1px solid var(--ln);border-radius:10px;padding:.35rem .75rem;min-width:7.5rem}" +
    "#inema-est .ie-dir{display:grid;gap:6px;justify-items:end}#inema-est .ie-acoes{display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:flex-end;font-size:.82rem;color:var(--tx2)}" +
    "#inema-est .ie-acoes b{color:var(--tx)}#inema-est #ie-atu-st{max-width:520px;text-align:right}" +
    "@media (max-width:760px){#inema-est .ie-dir{justify-items:start}#inema-est .ie-acoes{justify-content:flex-start}#inema-est #ie-atu-st{text-align:left}}" +
    "#inema-est .ie-kpi b{display:block;font-size:1.15rem;font-variant-numeric:tabular-nums}#inema-est .ie-kpi span{font-size:.75rem;color:var(--tx2)}" +
    "#inema-est .ie-app{display:grid;grid-template-columns:250px minmax(0,1fr) 360px;gap:12px;align-items:start}" +
    "#inema-est .ie-side,#inema-est .ie-info{background:var(--bg);border:1px solid var(--ln);border-radius:12px;padding:12px;display:grid;gap:12px;min-width:0}" +
    "#inema-est .ie-side{position:sticky;top:8px;max-height:calc(100vh - 16px);overflow:auto}" +
    "#inema-est .ie-grp{display:grid;gap:6px}" +
    "#inema-est .ie-rot{font-size:.78rem;font-weight:600;color:var(--tx2);text-transform:uppercase;letter-spacing:.03em}" +
    "#inema-est select,#inema-est input[type=date],#inema-est input[type=number],#inema-est input[type=search]{font:inherit;font-size:.9rem;padding:.38rem .5rem;border:1px solid var(--ln);border-radius:8px;background:#fff;color:var(--tx);width:100%;min-width:0}" +
    "#inema-est .ie-chips{display:flex;flex-wrap:wrap;gap:4px}" +
    "#inema-est .ie-chips button{font:inherit;font-size:.82rem;border:1px solid var(--ln);background:#fff;color:var(--tx);padding:.42rem .8rem;font-size:.88rem;border-radius:999px;cursor:pointer}" +
    "#inema-est .ie-chips button[aria-pressed=true]{background:var(--az);border-color:var(--az);color:#fff}" +
    "#inema-est .ie-chips.v button[aria-pressed=true]{background:var(--ok);border-color:var(--ok)}" +
    "#inema-est .ie-dupla{display:grid;grid-template-columns:1fr 1fr;gap:6px}" +
    "#inema-est .ie-dupla label{display:grid;gap:2px;font-size:.78rem;color:var(--tx2)}" +
    "#inema-est .ie-cam{display:grid;gap:3px}#inema-est .ie-cam label{display:flex;gap:7px;align-items:center;font-size:.88rem;cursor:pointer}" +
    "#inema-est .ie-cam i{width:16px;height:0;border-top:3px solid;border-radius:2px;display:inline-block}#inema-est input[type=checkbox],#inema-est input[type=range]{accent-color:var(--az)}" +
    "#inema-est .ie-mapa{position:relative;border:1px solid var(--ln);border-radius:12px;overflow:hidden;background:#eef3f7;min-width:0}" +
    "#inema-est #ie-map{height:min(78vh,760px);min-height:440px}" +
    "#inema-est .ie-cv{position:absolute;inset:0;pointer-events:none;z-index:450}" +
    "#inema-est .ie-tit{position:absolute;left:54px;top:10px;z-index:500;background:rgba(255,255,255,.93);border:1px solid var(--ln);border-radius:10px;padding:.4rem .7rem;font-size:.85rem;max-width:calc(100% - 70px);box-shadow:0 1px 4px rgba(0,0,0,.08)}" +
    "#inema-est .ie-tit b{color:var(--az)}" +
    "#inema-est .ie-leg{position:absolute;left:10px;bottom:22px;z-index:500;background:rgba(255,255,255,.93);border:1px solid var(--ln);border-radius:10px;padding:.4rem .6rem;font-size:.72rem;color:var(--tx2);max-width:calc(100% - 20px)}" +
    "#inema-est .ie-leg .es{position:relative;display:flex;padding-bottom:14px}#inema-est .ie-leg .es i{width:28px;height:12px;display:block;box-shadow:inset 0 0 0 .5px rgba(0,0,0,.12)}" +
    "#inema-est .ie-leg .es b{position:absolute;top:14px;transform:translateX(-50%);font-weight:400;white-space:nowrap;font-size:.68rem}" +
    "#inema-est .ie-dica{position:absolute;z-index:600;pointer-events:none;background:#1d2733;color:#fff;font-size:.8rem;padding:.35rem .55rem;border-radius:6px;max-width:min(260px,calc(100% - 12px));box-sizing:border-box;line-height:1.35}" +
    "#inema-est .ie-camp{position:absolute;right:10px;top:10px;z-index:650;background:rgba(255,255,255,.97);border:1px solid var(--ln);border-radius:10px;box-shadow:0 1px 6px rgba(0,0,0,.15);max-width:calc(100% - 70px)}" +
    "#inema-est .ie-camp-bt{font:inherit;font-size:.84rem;font-weight:600;border:0;background:none;color:var(--az);padding:.45rem .7rem;cursor:pointer;width:100%;text-align:left}" +
    "#inema-est .ie-camp-c{display:none;padding:0 .7rem .6rem;max-height:60vh;overflow:auto}#inema-est .ie-camp.aberto .ie-camp-c{display:grid;gap:6px}" +
    "#inema-est .ie-camp .ie-chips button{padding:.3rem .6rem;font-size:.8rem}#inema-est .ie-camp .ie-cam label{font-size:.82rem}" +
    "#inema-est .ie-ctl a{font-size:18px;line-height:30px;font-weight:700;color:#1d2733}" +
    "#inema-est .ie-tit{max-width:calc(100% - 250px)}@media (max-width:760px){#inema-est .ie-tit{top:52px!important;max-width:none}}#inema-est .ie-ord th[data-o]{cursor:pointer;white-space:nowrap}#inema-est .ie-ord th[data-o]:hover{color:var(--az)}#inema-est .ie-ord th.on{color:var(--az)}" +
    "#inema-est .ie-carr{position:absolute;right:10px;bottom:22px;z-index:500;background:var(--az);color:#fff;font-size:.8rem;padding:.3rem .6rem;border-radius:999px}" +
    "#inema-est .ie-abas{display:flex;gap:0;border-bottom:1px solid var(--ln);margin:-4px -4px 0;overflow-x:auto;scrollbar-width:thin}" +
    "#inema-est .ie-abas button{font:inherit;font-size:.84rem;white-space:nowrap;flex:0 0 auto;border:0;background:none;padding:.45rem .5rem;cursor:pointer;color:var(--tx2);border-bottom:3px solid transparent}" +
    "#inema-est .ie-abas button[aria-selected=true]{color:var(--az);border-bottom-color:var(--az);font-weight:600}" +
    "#inema-est .ie-res{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}" +
    "#inema-est .ie-res div{background:var(--bg2);border-radius:8px;padding:.4rem .55rem}#inema-est .ie-res b{display:block;font-size:1.1rem;font-variant-numeric:tabular-nums}#inema-est .ie-res span{font-size:.74rem;color:var(--tx2)}" +
    "#inema-est table{border-collapse:collapse;width:100%;font-size:.85rem}" +
    "#inema-est td,#inema-est th{padding:.3rem .35rem;border-bottom:1px solid var(--ln);text-align:left;vertical-align:top}" +
    "#inema-est th{font-size:.75rem;color:var(--tx2);font-weight:600}" +
    "#inema-est td.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}" +
    "#inema-est tr.cl{cursor:pointer}#inema-est tr.cl:hover td{background:var(--bg2)}" +
    "#inema-est .ie-bar{height:6px;border-radius:3px;background:var(--az);opacity:.75;margin-top:3px}" +
    "#inema-est .ie-nota{font-size:.8rem;color:var(--tx2)}" +
    "#inema-est .ie-aviso{background:#fff4e5;color:#7a4b00;border-radius:6px;padding:.55rem .75rem;font-size:.84rem}#inema-est .ie-erro{background:#fdecea;color:#8a1c12;border-radius:6px;padding:.8rem 1rem}#inema-est .ie-status{background:var(--az2);border-radius:6px;padding:.8rem 1rem}#inema-est .ie-rodape{font-size:.8rem;color:var(--tx2);margin-top:1rem}" +
    "#inema-est .ie-pill{display:inline-block;font-size:.72rem;padding:.1rem .5rem;border-radius:999px;background:var(--az2);color:var(--tx);margin:2px 2px 0 0}" +
    "#inema-est .ie-pill.r{background:var(--alb);color:var(--al)}" +
    "#inema-est .ie-bt{font:inherit;font-size:.84rem;border:1px solid var(--az);background:#fff;color:var(--az);padding:.4rem .9rem;font-size:.86rem;border-radius:8px;cursor:pointer}" +
    "#inema-est .ie-bt:hover{background:var(--az2)}" +
    "#inema-est svg text{font-size:10.5px;fill:var(--tx2)}" +
    "#inema-est .ie-rolar{max-height:420px;overflow:auto}" +
    "#inema-est button:focus-visible,#inema-est select:focus-visible,#inema-est input:focus-visible,#inema-est a:focus-visible,#inema-est [tabindex]:focus-visible{outline:3px solid #7fb2e5;outline-offset:1px}" +
    "#inema-est .ie-busca{position:relative}#inema-est .ie-sug{position:absolute;left:0;right:0;top:100%;z-index:700;background:#fff;border:1px solid var(--ln);border-radius:8px;max-height:240px;overflow:auto;box-shadow:0 4px 12px rgba(0,0,0,.12)}" +
    "#inema-est .ie-sug button{display:block;width:100%;text-align:left;font:inherit;font-size:.84rem;border:0;background:#fff;padding:.35rem .55rem;cursor:pointer}#inema-est .ie-sug button:hover{background:var(--bg2)}" +
    "#inema-est .leaflet-container{font:inherit}" +
    // explorador de dados
    "#inema-est .ie-bt-p{background:var(--az);color:#fff}#inema-est .ie-bt-p:hover{background:#093f6e}#inema-est .ie-bt:disabled{opacity:.4;cursor:default}" +
    "#inema-est .ie-ex{margin-top:18px;background:linear-gradient(180deg,#f4f8fc 0,#fff 140px);border:1px solid var(--ln);border-radius:14px;padding:18px;display:grid;gap:14px}" +
    "#inema-est .ie-ex-cab{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:8px 20px}" +
    "#inema-est .ie-ex-cab h3{margin:0;font-size:1.1rem;color:var(--az)}#inema-est .ie-ex-cab p{margin:.2rem 0 0;color:var(--tx2);font-size:.9rem;max-width:70ch}" +
    "#inema-est .ie-ex-ctl{display:grid;grid-template-columns:minmax(260px,1.3fr) repeat(3,minmax(0,1fr));gap:12px;align-items:start}" +
    "#inema-est .ie-ex-box{background:#fff;border:1px solid var(--ln);border-radius:10px;padding:10px;display:grid;gap:8px;min-width:0}" +
    "#inema-est .ie-sel{display:flex;flex-wrap:wrap;gap:5px;min-height:28px}" +
    "#inema-est .ie-chip{display:inline-flex;align-items:center;gap:6px;background:var(--az2);border:1px solid var(--az3);border-radius:999px;padding:.18rem .3rem .18rem .65rem;font-size:.8rem;max-width:100%}" +
    "#inema-est .ie-chip i{width:10px;height:10px;border-radius:50%;flex:0 0 auto}#inema-est .ie-chip span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
    "#inema-est .ie-chip button{border:0;background:none;cursor:pointer;font-size:1rem;line-height:1;color:var(--tx2);padding:0 .25rem;min-width:28px;min-height:28px}" +
    "#inema-est .ie-ex-res{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}" +
    "#inema-est .ie-ex-res div{background:#fff;border:1px solid var(--ln);border-radius:10px;padding:.5rem .7rem}#inema-est .ie-ex-res b{display:block;font-size:1.2rem;font-variant-numeric:tabular-nums}#inema-est .ie-ex-res span{font-size:.76rem;color:var(--tx2)}" +
    "#inema-est .ie-ex-graf{background:#fff;border:1px solid var(--ln);border-radius:10px;padding:8px 10px}" +
    "#inema-est .ie-ex-tab{background:#fff;border:1px solid var(--ln);border-radius:10px;overflow:auto;max-height:460px}" +
    "#inema-est .ie-ex-tab table{font-size:.84rem}#inema-est .ie-ex-tab th{position:sticky;top:0;background:#eef3f8;z-index:1;white-space:nowrap;color:var(--tx)}" +
    "#inema-est .ie-ex-tab tbody tr:nth-child(even) td{background:#fafcfe}#inema-est .ie-ex-tab td.f{color:#5f6b76;text-align:right}" +
    "#inema-est .ie-ex-pe{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;font-size:.84rem;color:var(--tx2)}" +
    "#inema-est .ie-ex-exp{display:flex;flex-wrap:wrap;gap:6px}" +
    "#inema-est .ie-prog{height:6px;border-radius:3px;background:var(--az2);overflow:hidden}#inema-est .ie-prog i{display:block;height:100%;background:var(--az);transition:width .2s}" +
    "#inema-est .ie-vazio{padding:28px 16px;text-align:center;color:var(--tx2);background:#fff;border:1px dashed var(--ln);border-radius:10px}" +
    "@media (max-width:1100px){#inema-est .ie-ex-ctl{grid-template-columns:1fr 1fr}}@media (max-width:620px){#inema-est .ie-ex-ctl{grid-template-columns:1fr}#inema-est .ie-ex{padding:12px}}" +
    "#inema-est .ie-exc{border-left:4px solid #8a5a00;background:#fff8e6;border-radius:8px;padding:.5rem .7rem;margin:.5rem 0;font-size:.9rem}#inema-est .ie-exc ul{margin:.2rem 0 0;padding-left:1.1rem}#inema-est .ie-exc button{font:inherit;border:0;background:none;padding:0;color:var(--az);text-decoration:underline;cursor:pointer;text-align:left}" +
    "@media (max-width:1250px){#inema-est .ie-app{grid-template-columns:250px minmax(0,1fr)}#inema-est .ie-info{grid-column:1/-1}}" +
    "@media (max-width:760px){#inema-est .ie-app{grid-template-columns:minmax(0,1fr)}#inema-est .ie-side{position:static;max-height:none}#inema-est #ie-map{height:62vh;min-height:360px}#inema-est .ie-mapa{order:-1}#inema-est .ie-chips button{min-height:36px}#inema-est .ie-tit{left:50px;right:8px;top:8px;max-width:none;font-size:.76rem;padding:.3rem .5rem}#inema-est .ie-leg .es i{width:21px}}";

  // ---------------- utilidades ----------------
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function br(v, c) { return v == null || isNaN(v) ? "–" : Number(v).toLocaleString("pt-BR", { minimumFractionDigits: c || 0, maximumFractionDigits: c || 0 }); }
  // "no-cache": o navegador confere com o servidor se o arquivo mudou
  // versão dos dados (gerado_em do info.json): vai em todos os pedidos de dados, para o cache de 5 min do GitHub não
  // misturar um info.json novo com arquivos antigos
  var VER = "";
  function json(u) { if (VER && u.indexOf(BASE) === 0 && u.indexOf("?") < 0) u += VER; return fetch(u, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status + " em " + u.split("/").pop()); return r.json(); }); }
  function carregaScript(u) { return new Promise(function (ok, erro) { var s = document.createElement("script"); s.src = u; s.onload = ok; s.onerror = function () { erro(new Error("falha ao carregar " + u)); }; document.head.appendChild(s); }); }
  function carregaCss(u) { var l = document.createElement("link"); l.rel = "stylesheet"; l.href = u; document.head.appendChild(l); }
  var MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  var MESESL = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  function D(iso) { return new Date(iso + "T12:00:00Z"); }
  function iso(d) { return d.toISOString().slice(0, 10); }
  function soma(iso0, n) { var d = D(iso0); d.setUTCDate(d.getUTCDate() + n); return iso(d); }
  function dias(a, b) { return Math.round((D(b) - D(a)) / 864e5); }
  function dBR(s) { return s ? s.slice(8, 10) + "/" + s.slice(5, 7) + "/" + s.slice(0, 4) : "–"; }
  function dCurto(s) { return s.slice(8, 10) + "/" + s.slice(5, 7); }
  // data completa e dentro da série (o Chrome dispara change enquanto o ano é digitado: 0002, 0020, 0202…)
  function dataOk(v) { return /^\d{4}-\d{2}-\d{2}$/.test(v || "") && v >= INFO.inicio && v <= INFO.fim; }
  function diasNoMes(a, m) { return new Date(Date.UTC(a, m, 0)).getUTCDate(); }

  // ---------------- escalas ----------------
  var CORES_CHUVA = ["#ffffff", "#d4efcf", "#a3dc99", "#62bd6a", "#2a8f4e", "#47b3dc", "#1c79c0", "#0d4a9c", "#6a3fa0", "#b0238a"];
  var ESC = {
    dia: { niv: [1, 5, 10, 20, 30, 50, 75, 100, 150], cor: CORES_CHUVA, u: "mm" },
    sem: { niv: [1, 10, 20, 30, 50, 75, 100, 150, 200], cor: CORES_CHUVA, u: "mm" },
    mes: { niv: [5, 25, 50, 75, 100, 150, 200, 300, 400], cor: CORES_CHUVA, u: "mm" },
    tri: { niv: [25, 75, 150, 250, 400, 600, 800, 1000, 1300], cor: CORES_CHUVA, u: "mm" },
    ano: { niv: [200, 400, 600, 800, 1000, 1200, 1500, 1800, 2200], cor: CORES_CHUVA, u: "mm" },
    anom: { niv: [25, 50, 75, 90, 110, 125, 150, 200], cor: ["#d9601f", "#f2a13a", "#f9c287", "#fdf2c0", "#ffffff", "#d8e3ee", "#87aef7", "#2c5cc3", "#0b17c6"], u: "% da normal" },
    // anomalia em mm de um mês: mesmas faixas e cores do mapa "Anomalia de precipitação (mm)" do INEMA
    anomm: { niv: [-300, -200, -150, -100, -50, -25, 25, 50, 100, 150, 200, 300, 400],
             cor: ["#8b0000", "#d9601f", "#f2a13a", "#f9c287", "#fcd590", "#fdf2c0", "#ffffff", "#d8e3ee", "#adc8ec", "#87aef7", "#5a86e9", "#2c5cc3", "#0b17c6", "#000a7d"], u: "mm" },
    // dias com chuva: poucos dias (até 5) do vermelho (mais seco) ao amarelo; daí em diante, azuis
    diasc: { niv: [1, 3, 5, 8, 12, 16, 20, 25, 30], cor: ["#99000d", "#e31a1c", "#fd8d3c", "#fed976", "#c4e1f2", "#93c6e6", "#5ea6d6", "#3584c2", "#1f62a6", "#0d2b63"], u: "dias" },
    // maior chuva em um dia: verde → lilás
    max: { niv: [5, 10, 20, 30, 50, 75, 100, 150, 200], cor: ["#ffffff", "#d9f0d3", "#a6dba0", "#5aae61", "#1b7837", "#35978f", "#4575b4", "#6a51a3", "#9e6ac8", "#c9a0dc"], u: "mm/dia" }
  };
  function corDe(e, v) { for (var i = 0; i < e.niv.length; i++) if (v < e.niv[i]) return e.cor[i]; return e.cor[e.cor.length - 1]; }
  function lum(c) { var n = parseInt(c.slice(1), 16); return .299 * (n >> 16) + .587 * (n >> 8 & 255) + .114 * (n & 255); }

  var CAM = [
    ["regioes", "Regiões climáticas", "#2e6b4f", 1.6, true],
    ["territorios", "Territórios de identidade", "#8a4fb3", 1.4, false],
    ["rpga", "RPGA", "#0b6fa8", 1.6, false],
    ["bacias", "Bacias hidrográficas", "#2a9bb0", 1, false],
    ["municipios", "Municípios", "#7d8a96", .6, false],
    ["semiarido", "Semiárido", "#c2771c", 2, false],
    ["biomas", "Biomas", "#6a8f2a", 1.6, false],
    ["ucs", "Unidades de conservação", "#1f7a3d", 1.2, false],
    ["barragens", "Barragens e reservatórios", "#1565c0", 1, false]
  ];
  var PREENCHE = { semiarido: .06, ucs: .18, barragens: .55 };   // camadas com preenchimento
  var UNID = { reg: ["regioes", "Região climática"], ter: ["territorios", "Território de identidade"], rpga: ["rpga", "RPGA"], bac: ["bacias", "Bacia hidrográfica"], mun: ["municipios", "Município"], bio: ["biomas", "Bioma"] };

  // ---------------- estado ----------------
  var S = { per: "dias", n: 3, mes: null, tri: null, ano: null, de: null, ate: null, vis: "valores", vr: "total", cob: 80, unid: "ter",
            cam: { regioes: true }, base: "claro", filtro: null, est: null, aba: "resumo" };
  try { var q = new URLSearchParams(location.search);
    var dt = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
    if (q.get("estacao")) { S.est = q.get("estacao"); S.aba = "est"; }
    if (["valores", "pontos", "idw", "unid"].indexOf(q.get("vis")) >= 0) S.vis = q.get("vis");
    if (["total", "anom", "anomm", "dias", "max"].indexOf(q.get("var")) >= 0) S.vr = q.get("var");
    if (["dias", "mes", "tri", "ano", "livre"].indexOf(q.get("per")) >= 0) S.per = q.get("per");
    if (/^\d{4}-(0[1-9]|1[0-2])$/.test(q.get("mes") || "")) S.mes = q.get("mes");
    if (/^\d{4}-(0[1-9]|1[0-2])$/.test(q.get("tri") || "")) S.tri = q.get("tri");     // primeiro mês do trimestre
    if (/^\d{4}$/.test(q.get("ano") || "")) S.ano = +q.get("ano");
    if (dt.test(q.get("de") || "")) S.de = q.get("de"); if (dt.test(q.get("ate") || "")) S.ate = q.get("ate");
    var nq = parseInt(q.get("n"), 10); if (nq >= 1 && nq <= 90) S.n = nq;
  } catch (e) { /* ignora */ }

  var INFO, EST = [], POR = {}, MENS = {}, ANOS = {}, ANOSP = {}, CAMS = {}, L, mapa, cv, ctx, layersCam = {}, idwLayer = null, unidLayer = null, VAL = [], baseLayers = {};

  RAIZ.innerHTML = "<style>" + CSS + "</style><p class='ie-status'>Carregando o painel de chuva das estações…</p>";
  carregaCss("https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css");
  // reserva: 2ª tentativa no jsDelivr depois de 3 s (falha passageira); o raw.githubusercontent só fora do ba.gov.br,
  // porque a política de segurança (CSP) do ba.gov.br bloqueia esse endereço
  var infoP = (window.INEMA && INEMA.info && !window.INEMA_EST_BASE ? INEMA.info("estacoes-dados", "estacoes/") : json(BASE_INFO + "info.json?t=" + Date.now())).catch(function () {
    return new Promise(function (ok) { setTimeout(ok, 3000); }).then(function () { return json(BASE_INFO + "info.json?t=" + Date.now()); });
  }).catch(function (e) {
    if (!BASE_RESERVA || /(^|\.)ba\.gov\.br$/.test(location.hostname)) throw e;
    BASE = BASE_INFO = BASE_RESERVA; return json(BASE_INFO + "info.json?t=" + Date.now());
  })
    .then(function (j) {
      if (j.commit && /^[0-9a-f]{40}$/.test(j.commit)) BASE = BASE_INFO.indexOf("cdn.jsdelivr.net") >= 0
        ? "https://cdn.jsdelivr.net/gh/" + REPO + "@" + j.commit + "/estacoes/" : BASE_INFO.replace("/estacoes-dados/", "/" + j.commit + "/");
      else VER = "?v=" + encodeURIComponent(j.gerado_em || "");
      return j;
    });
  Promise.all([carregaScript("https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js"), infoP,
               infoP.then(function () { return json(BASE + "estacoes.json"); }), infoP.then(function () { return json(BASE + "camadas/limite.json").catch(function () { return { f: [{ g: [] }] }; }); })])
    .then(function (r) { INFO = r[1]; EST = r[2]; CAMS.limite = r[3]; L = window.L; EST.forEach(function (e) { POR[e.c] = e; }); monta(); })
    .catch(function (e) { RAIZ.innerHTML = "<style>" + CSS + "</style><div class='ie-erro'>Não foi possível carregar o painel (" + esc(e.message) + "). Tente recarregar a página.</div>"; });

  // aviso quando o último dia com dado ficou para trás (o robô busca no SEIA 4 vezes por dia; o normal é ter até ontem)
  function avisoFim() {
    var hoje = new Date(Date.now()).toLocaleDateString("sv-SE", { timeZone: "America/Bahia" }), atraso = Math.round((Date.parse(hoje) - Date.parse(INFO.fim)) / 864e5);
    if (!(atraso > 2)) return "";
    return "<div class='inema-idade' role='status' style='margin:8px 0;padding:9px 12px;border-left:4px solid #b3261e;background:#fdecea;color:#5c1a13;border-radius:6px;font-size:.92rem;line-height:1.4'>" +
      "<b>Atenção: dados desatualizados.</b> O último dia com chuva registrada é " + dBR(INFO.fim) + " (há " + atraso + " dias); o normal é ter dados até ontem. " +
      "Os períodos que terminam hoje mostram só até essa data.</div>";
  }

  // ---------------- estrutura ----------------
  function monta() {
    var fim = INFO.fim;
    if (S.est && !POR[S.est]) { S.est = null; S.aba = "resumo"; }
    if (S.ano && INFO.anos.indexOf(S.ano) < 0) S.ano = null;
    if (!S.mes) S.mes = fim.slice(0, 7);
    if (!S.tri) S.tri = somaMes(fim.slice(0, 7), -2);    // padrão: trimestre que termina no mês mais recente
    if (!S.ano) S.ano = +fim.slice(0, 4);
    if (!S.ate) S.ate = fim; if (!S.de) S.de = soma(fim, -29);
    var anosOpt = INFO.anos.slice().reverse().map(function (a) { return "<option>" + a + "</option>"; }).join("");
    RAIZ.innerHTML = "<style>" + CSS + "</style>" +
      "<div class='ie-top'><div><h2>Chuva nas estações — Bahia</h2>" +
      "</div>" +
      "<div class='ie-dir'><div class='ie-kpis' id='ie-kpis'></div>" +
      "<div class='ie-acoes'><span id='ie-atu-hora'></span><button type='button' class='ie-bt' id='ie-atu' title='Pede ao robô uma busca agora no SEIA'>⟳ Atualizar agora</button>" +
      "<button type='button' class='ie-bt' id='ie-png' title='Baixa o mapa atual com título, legenda e fonte (sem o mapa de fundo)'>⤓ Salvar imagem</button></div><div class='ie-nota' id='ie-atu-st' hidden></div></div></div>" +
      avisoFim() +
      "<p class='ie-nota' style='margin:0 0 .8rem'>Aqui, a chuva de cada dia, fechada às 9h. Para a chuva das últimas horas, a temperatura, a umidade e o vento, veja <a href='/inema/tempo-e-clima/tempo-nas-estacoes'>Tempo nas estações</a>.</p>" +
      "<section id='ie-perg' aria-label='Perguntas sobre a chuva'></section>" +
      "<div class='ie-app'>" +
      "<aside class='ie-side' aria-label='Opções do mapa'>" +
        "<div class='ie-grp ie-busca'><span class='ie-rot'>Buscar estação ou município</span><input id='ie-busca' type='search' placeholder='ex.: Barreiras, Ibicuí, 1241008' autocomplete='off' aria-label='Buscar estação ou município'><div class='ie-sug' id='ie-sug' hidden></div></div>" +
        "<div class='ie-grp'><span class='ie-rot'>Período</span><div class='ie-chips' id='ie-per'></div><div id='ie-per-op'></div></div>" +
        "<div class='ie-grp'><span class='ie-rot'>Informação</span><select id='ie-var' aria-label='Informação mostrada no mapa'>" +
          "<option value='total'>Chuva acumulada (mm)</option><option value='anom'>Anomalia (% da normal INMET 1991–2020)</option><option value='anomm'>Anomalia (mm em relação à normal)</option><option value='dias'>Dias com chuva (≥ 1 mm)</option><option value='max'>Maior chuva em um dia (mm)</option></select></div>" +
        "<div class='ie-grp'><span class='ie-rot'>Visualização</span><div class='ie-chips v' id='ie-vis'></div><div id='ie-vis-op'></div></div>" +
        "<div class='ie-grp'><span class='ie-rot'>Recorte</span><div class='ie-dupla'><select id='ie-ft' aria-label='Tipo de recorte'><option value=''>Bahia inteira</option>" +
          Object.keys(UNID).map(function (k) { return "<option value='" + k + "'>" + UNID[k][1] + "</option>"; }).join("") + "<option value='semi'>Semiárido</option></select><select id='ie-fv' aria-label='Unidade do recorte' hidden></select></div></div>" +
        "<div class='ie-grp'><span class='ie-rot'>Qualidade mínima</span><label class='ie-nota' for='ie-cob'>Mostrar estações com pelo menos <b id='ie-cob-v'>80</b>% dos dias com dado</label><input id='ie-cob' type='range' min='0' max='100' step='5' value='80'></div>" +
      "</aside>" +
      "<div class='ie-mapa'><div id='ie-map'></div>" +
        "<div class='ie-camp' id='ie-camp'><button type='button' class='ie-camp-bt' id='ie-camp-bt' aria-expanded='false' aria-controls='ie-camp-c'>☰ Camadas e fundo</button>" +
        "<div class='ie-camp-c' id='ie-camp-c'><span class='ie-rot'>Mapa de fundo</span><div class='ie-chips' id='ie-base'><button type='button' data-b='claro' aria-pressed='true'>Claro</button><button type='button' data-b='satelite' aria-pressed='false'>Satélite</button><button type='button' data-b='nenhum' aria-pressed='false'>Sem fundo</button></div>" +
        "<span class='ie-rot'>Camadas</span><div class='ie-cam' id='ie-cam'></div></div></div><canvas class='ie-cv' id='ie-cv'></canvas><div class='ie-tit' id='ie-tit'></div><div class='ie-leg' id='ie-leg'></div><div class='ie-dica' id='ie-dica' hidden></div><div class='ie-carr' id='ie-carr' hidden>Carregando dados…</div></div>" +
      "<section class='ie-info' aria-label='Informações'><div class='ie-abas' role='tablist'>" +
        "<button type='button' role='tab' data-a='resumo'>Resumo</button><button type='button' role='tab' data-a='unid'>Por unidade</button><button type='button' role='tab' data-a='est'>Estação</button><button type='button' role='tab' data-a='dados'>Dados</button><button type='button' role='tab' data-a='sobre'>Sobre</button></div>" +
        "<div id='ie-aba'></div></section>" +
      "</div>" +
      "<section class='ie-ex' id='ie-ex' aria-labelledby='ie-ex-tit'></section>" +
      "<p class='ie-rodape'>Fonte: SEIA/INEMA (rede pluviométrica, dados sem consistência completa) · normal climatológica INMET 1991–2020 (interpolada) · dados até " + dBR(INFO.fim) + ".</p>";
    window.__ieAnos = anosOpt;
    montaControles();
    montaMapa();
    montaExplorador();
    atualiza();
    montaPerguntas();
    carregaExc();
  }

  // ---------------- perguntas em linguagem comum (comum/perguntas.js e estacoes/perguntas.js) ----------------
  // o que está fora do comum (estacoes/exc.json, calculado pelo robô): aparece no Resumo e na ficha da estação
  var EXC = null;
  function carregaExc() { json(BASE + "exc.json").then(function (j) { EXC = j.est || {}; if (Object.keys(EXC).length) aba(); }).catch(function () { /* robô ainda não gerou */ }); }
  function excTxt(c) { return ((EXC && EXC[c]) || []).map(function (x) { return x[1].charAt(0).toUpperCase() + x[1].slice(1) + (x[0] === "estio" ? "" : " (" + br(x[2], x[2] < 100 ? 1 : 0) + " mm)"); }); }
  function montaPerguntas() {
    var el = document.getElementById("ie-perg"), base = AQUI ? AQUI[1] : "https://cdn.jsdelivr.net/gh/" + REPO + "@main/", idx = null; if (!el) return;
    var rola = function (id) { document.getElementById(id).scrollIntoView({ behavior: "smooth", block: "start" }); };
    carregaScript(base + "comum/perguntas.js").then(function () { return carregaScript(base + "estacoes/perguntas.js"); }).then(function () {
      var C = window.INEMA_PERGUNTAS_CHUVA({ el: el, INFO: INFO, EST: EST, POR: POR, serie: serie, anosP: garanteAnos, baixa: baixa,
        mens: function () { return garanteMensal().then(function () { return MENS.est; }); },
        idx: function () { return idx ? Promise.resolve(idx) : json(BASE + "perguntas.json").then(function (j) { return idx = j; }); },
        abre: function (c) { escolhe(c, true); rola("ie-map"); },
        explora: function (l) { EX.sel = []; l.slice(0, EX_MAX).forEach(function (c) { if (EX.sel.indexOf(c) < 0) EX.sel.push(c); }); exAtualiza(); rola("ie-ex"); },
        aplica: function (o) {   // leva o período, a informação e o recorte da resposta para o mapa
          var t = o.t, f = o.f || {}, $ = function (i) { return document.getElementById(i); };
          if (t) { if (t.u === "mes") { S.per = "mes"; S.mes = t.de.slice(0, 7); } else if (t.u === "ano") { S.per = "ano"; S.ano = +t.de.slice(0, 4); } else { S.per = "livre"; S.de = t.de; S.ate = t.ate; } }
          S.vr = o.vr; $("ie-var").value = S.vr;
          if (f.est) { S.filtro = null; $("ie-ft").value = ""; $("ie-fv").hidden = true; atualiza(); escolhe(f.est, true); }
          else { var ft = $("ie-ft"), ok = !f.t || [].some.call(ft.options, function (x) { return x.value === f.t; }); ft.value = ok ? f.t : ""; ft.onchange(); if (ok && f.v && f.t !== "semi") { $("ie-fv").value = f.v; $("ie-fv").onchange(); } atualiza(); }
          rola("ie-map");
        },
        url: function (p) { S.perg = p; url(); } });
      window.__iePerg = C; var q = null; try { q = new URLSearchParams(location.search).get("pergunta"); } catch (e) { /* ignora */ } if (q) C.pergunta(q.slice(0, 200), false);
    }).catch(function (e) { if (window.console) console.error(e); el.hidden = true; });
  }

  function chips(id, itens, atual, attr) {
    document.getElementById(id).innerHTML = itens.map(function (it) { return "<button type='button' data-" + attr + "='" + it[0] + "' aria-pressed='" + (it[0] === atual) + "'" + (it[2] ? " title='" + esc(it[2]) + "'" : "") + ">" + it[1] + "</button>"; }).join("");
  }
  function montaControles() {
    var $ = function (i) { return document.getElementById(i); };
    $("ie-atu").onclick = forcaAtualizacao;
    $("ie-png").onclick = function () { try { salvaImagem(); } catch (e) { var st = $("ie-atu-st"); st.hidden = false; st.textContent = "Não foi possível gerar a imagem (" + e.message + ")."; } };
    $("ie-per").onclick = function (ev) { var b = ev.target.closest("button"); if (!b) return; S.per = b.dataset.p; if (S.per === "dias" && !S.n) S.n = 30; atualiza(); };
    $("ie-vis").onclick = function (ev) { var b = ev.target.closest("button"); if (!b) return; S.vis = b.dataset.v; atualiza(); };
    $("ie-var").value = S.vr; $("ie-var").onchange = function () { S.vr = this.value; atualiza(); };
    $("ie-cob").oninput = function () { $("ie-cob-v").textContent = this.value; };
    $("ie-cob").onchange = function () { S.cob = +this.value; $("ie-cob-v").textContent = S.cob; atualiza(true); };
    $("ie-base").onclick = function (ev) { var b = ev.target.closest("button"); if (!b) return; S.base = b.dataset.b; [].forEach.call(this.children, function (x) { x.setAttribute("aria-pressed", x === b); }); fundo(); };
    $("ie-cam").innerHTML = CAM.map(function (c) { return "<label><input type='checkbox' data-c='" + c[0] + "'" + (S.cam[c[0]] ? " checked" : "") + "><i style='border-color:" + c[2] + "'></i>" + c[1] + "</label>"; }).join("");
    $("ie-cam").onchange = function (ev) { var c = ev.target.dataset.c; if (!c) return; S.cam[c] = ev.target.checked; camadas(); };
    $("ie-ft").onchange = function () { var t = this.value, fv = $("ie-fv");
      if (!t) { S.filtro = null; fv.hidden = true; atualiza(true); zoomFiltro(); return; }
      if (t === "semi") { S.filtro = { t: "semi", v: true }; fv.hidden = true; atualiza(true); zoomFiltro(); return; }
      var vals = {}; EST.forEach(function (e) { if (e[t]) vals[e[t]] = 1; });
      fv.innerHTML = Object.keys(vals).sort(function (a, b) { return a.localeCompare(b, "pt-BR"); }).map(function (v) { return "<option>" + esc(v) + "</option>"; }).join("");
      fv.hidden = false; S.filtro = { t: t, v: fv.value }; atualiza(true); zoomFiltro(); };
    $("ie-fv").onchange = function () { S.filtro = { t: $("ie-ft").value, v: this.value }; atualiza(true); zoomFiltro(); };
    $("ie-aba").addEventListener("click", function (ev) { var b = ev.target.closest("[data-exc]"); if (b) escolhe(b.dataset.exc, true); });
    document.querySelector("#inema-est .ie-abas").onclick = function (ev) { var b = ev.target.closest("button"); if (!b) return; S.aba = b.dataset.a; aba(); };
    // busca
    var bi = $("ie-busca"), sg = $("ie-sug");
    bi.oninput = function () {
      var t = norm(bi.value); if (t.length < 2) { sg.hidden = true; return; }
      var r = EST.filter(function (e) { return norm(e.n + " " + e.c + " " + e.mun).indexOf(t) >= 0; }).slice(0, 12);
      sg.innerHTML = r.length ? r.map(function (e) { return "<button type='button' data-c='" + esc(e.c) + "'>" + esc(e.n) + " <span class='ie-nota'>" + esc(e.mun) + "</span></button>"; }).join("") : "<div class='ie-nota' style='padding:.4rem'>Nada encontrado.</div>";
      sg.hidden = false;
    };
    sg.onclick = function (ev) { var b = ev.target.closest("button"); if (!b) return; sg.hidden = true; bi.value = ""; escolhe(b.dataset.c, true); };
    document.addEventListener("click", function (ev) { if (!ev.target.closest(".ie-busca")) sg.hidden = true; });
  }
  function norm(s) { return String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase(); }

  // ---------------- período ----------------
  function somaMes(ym, k) { var a = +ym.slice(0, 4), m = +ym.slice(5) - 1 + k; a += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return a + "-" + ("0" + (m + 1)).slice(-2); }
  function triNome(ini) {   // ex.: "set–out–nov" ; "dez–jan–fev"
    var m = +ini.slice(5) - 1; return [0, 1, 2].map(function (i) { return MESES[(m + i) % 12]; }).join("–");
  }
  function periodo() {
    var fim = INFO.fim, p = { tipo: S.per };
    if (S.per === "tri") {
      if (S.tri > fim.slice(0, 7)) S.tri = somaMes(fim.slice(0, 7), -2);
      var ult = somaMes(S.tri, 2), ya = +S.tri.slice(0, 4), yb = +ult.slice(0, 4);
      p.de = S.tri + "-01"; p.ate = ult + "-" + ("0" + diasNoMes(yb, +ult.slice(5))).slice(-2);
      if (p.de < INFO.inicio) p.de = INFO.inicio;
      if (p.ate > fim) { p.ate = fim; p.parcial = true; }
      p.nome = "Trimestre " + triNome(S.tri) + " " + (ya === yb ? ya : ya + "/" + yb) + (p.parcial ? " (até " + dCurto(fim) + ")" : "");
      p.n = dias(p.de, p.ate) + 1;
      return p;
    }
    if (S.per === "dias") { p.de = soma(fim, -(S.n - 1)); p.ate = fim; p.nome = S.n === 1 ? "Último dia (" + dBR(fim) + ")" : "Últimos " + S.n + " dias (" + dCurto(p.de) + " a " + dCurto(fim) + ")"; }
    else if (S.per === "mes") { if (S.mes > fim.slice(0, 7) || S.mes < INFO.inicio.slice(0, 7)) S.mes = fim.slice(0, 7); var a = +S.mes.slice(0, 4), m = +S.mes.slice(5); p.de = S.mes + "-01"; p.ate = S.mes + "-" + ("0" + diasNoMes(a, m)).slice(-2); if (p.ate > fim) { p.ate = fim; p.parcial = true; } p.nome = MESESL[m - 1] + " de " + a + (p.parcial ? " (até " + dCurto(fim) + ")" : ""); }
    else if (S.per === "ano") { p.de = S.ano + "-01-01"; p.ate = S.ano + "-12-31"; if (p.ate > fim) { p.ate = fim; p.parcial = true; } p.nome = "Ano de " + S.ano + (p.parcial ? " (até " + dCurto(fim) + ")" : ""); }
    else { p.de = S.de < INFO.inicio ? INFO.inicio : S.de; p.ate = S.ate > fim ? fim : S.ate; if (p.de > p.ate) { var t = p.de; p.de = p.ate; p.ate = t; } p.nome = dBR(p.de) + " a " + dBR(p.ate); }
    p.n = dias(p.de, p.ate) + 1;
    return p;
  }
  function escala(p) {
    if (S.vr === "anom") return ESC.anom;
    if (S.vr === "anomm") {   // faixas do mapa mensal do INEMA, proporcionais ao tamanho do período
      var k = p.n <= 10 ? .25 : p.n <= 45 ? 1 : p.n <= 120 ? 2 : 4;
      return { niv: ESC.anomm.niv.map(function (x) { return Math.round(x * k); }), cor: ESC.anomm.cor, u: "mm", div: true };
    }
    if (S.vr === "dias") return ESC.diasc; if (S.vr === "max") return ESC.max;
    return p.n <= 3 ? ESC.dia : p.n <= 20 ? ESC.sem : p.n <= 45 ? ESC.mes : p.n <= 120 ? ESC.tri : ESC.ano;
  }
  function controlesPeriodo() {
    chips("ie-per", [["dias", "Últimos dias"], ["mes", "Mês"], ["tri", "Trimestre"], ["ano", "Ano"], ["livre", "Intervalo"]], S.per, "p");
    var o = document.getElementById("ie-per-op"), h = "";
    if (S.per === "dias") h = "<div class='ie-chips'>" + [1, 3, 7, 15, 30, 60, 90].map(function (n) { return "<button type='button' data-n='" + n + "' aria-pressed='" + (S.n === n) + "'>" + (n === 1 ? "24 h" : n + " d") + "</button>"; }).join("") + "</div>";
    else if (S.per === "mes") h = "<div class='ie-dupla'><select id='ie-mm' aria-label='Mês'>" + MESESL.map(function (m, i) { return "<option value='" + ("0" + (i + 1)).slice(-2) + "'>" + m + "</option>"; }).join("") + "</select><select id='ie-ma' aria-label='Ano'>" + window.__ieAnos + "</select></div>";
    else if (S.per === "tri") h = "<div class='ie-dupla'><select id='ie-tm' aria-label='Trimestre'>" + MESES.map(function (m, i) { var v = ("0" + (i + 1)).slice(-2); return "<option value='" + v + "'>" + triNome("2000-" + v) + "</option>"; }).join("") +
      "</select><select id='ie-ta' aria-label='Ano do último mês do trimestre'>" + window.__ieAnos + "</select></div><span class='ie-nota'>O ano é o do último mês (ex.: dez–jan–fev 2026 = dez/2025 a fev/2026).</span>";
    else if (S.per === "ano") h = "<select id='ie-aa' aria-label='Ano'>" + window.__ieAnos + "</select>";
    else h = "<div class='ie-dupla'><label>De<input type='date' id='ie-de' min='" + INFO.inicio + "' max='" + INFO.fim + "' value='" + S.de + "'></label><label>Até<input type='date' id='ie-ate' min='" + INFO.inicio + "' max='" + INFO.fim + "' value='" + S.ate + "'></label></div><span class='ie-nota'>Intervalos longos carregam vários anos de dados.</span>";
    o.innerHTML = h;
    if (S.per === "dias") o.onclick = function (ev) { var b = ev.target.closest("button"); if (!b) return; S.n = +b.dataset.n; atualiza(); };
    else o.onclick = null;
    if (S.per === "mes") { var mm = document.getElementById("ie-mm"), ma = document.getElementById("ie-ma"); mm.value = S.mes.slice(5); ma.value = S.mes.slice(0, 4); mm.onchange = ma.onchange = function () { S.mes = ma.value + "-" + mm.value; atualiza(); }; }
    if (S.per === "tri") {
      var tm = document.getElementById("ie-tm"), ta = document.getElementById("ie-ta");
      tm.value = S.tri.slice(5); ta.value = somaMes(S.tri, 2).slice(0, 4);
      tm.onchange = ta.onchange = function () { S.tri = somaMes(ta.value + "-" + tm.value, 0); if (+tm.value >= 11) S.tri = somaMes(S.tri, -12); atualiza(); };
    }
    if (S.per === "ano") { var aa = document.getElementById("ie-aa"); aa.value = S.ano; aa.onchange = function () { S.ano = +aa.value; atualiza(); }; }
    if (S.per === "livre") { document.getElementById("ie-de").onchange = function () { if (dataOk(this.value)) { S.de = this.value; atualiza(); } }; document.getElementById("ie-ate").onchange = function () { if (dataOk(this.value)) { S.ate = this.value; atualiza(); } }; }
  }

  // ---------------- dados ----------------
  function anos(p) { var r = []; for (var a = +p.de.slice(0, 4); a <= +p.ate.slice(0, 4); a++) if (INFO.anos.indexOf(a) >= 0) r.push(a); return r; }
  function garanteAnos(lista) {
    var falta = lista.filter(function (a) { return !ANOS[a]; });
    if (!falta.length) return Promise.resolve();
    document.getElementById("ie-carr").hidden = false;
    return Promise.all(falta.map(function (a) {
      return ANOSP[a] = ANOSP[a] || json(BASE + "diario/" + a + ".json").then(function (j) { ANOS[a] = j; }, function (e) { delete ANOSP[a]; throw e; });
    }))
      .then(function () { document.getElementById("ie-carr").hidden = true; }, function (e) { document.getElementById("ie-carr").hidden = true; throw e; });
  }
  function garanteMensal() { return MENS.est ? Promise.resolve() : json(BASE + "mensal.json").then(function (j) { MENS = j; }); }
  // série diária de uma estação entre duas datas (null = sem dado)
  function serie(c, de, ate) {
    var out = [], d = de;
    while (d <= ate) {
      var a = +d.slice(0, 4), y = ANOS[a], ini = a + "-01-01", k0 = dias(ini, d), fimAno = a + "-12-31", ate2 = ate < fimAno ? ate : fimAno, n = dias(d, ate2) + 1;
      var arr = y && y.est[c];
      for (var i = 0; i < n; i++) out.push(arr ? (arr[k0 + i] === undefined ? null : arr[k0 + i]) : null);
      d = soma(ate2, 1);
    }
    return out;
  }
  // normal do período proporcional aos dias. Com a série s (mesmos dias do período), soma só os dias com dado:
  // o total observado também soma só esses dias, então os dois ficam comparáveis (sem viés seco por falha).
  function normalPeriodo(e, p, s) {
    if (!e.nm) return null;
    var t = 0, d = p.de;
    for (var i = 0; i < p.n; i++) { var a = +d.slice(0, 4), m = +d.slice(5, 7), nm = e.nm[m - 1]; if (nm == null) return null; if (!s || s[i] != null) t += nm / diasNoMes(a, m); d = soma(d, 1); }
    return t;
  }
  function calcula(p) {
    VAL = [];
    EST.forEach(function (e) {
      if (e.ini > p.ate || e.fim < p.de) return;
      if (!passaFiltro(e)) return;
      var s = serie(e.c, p.de, p.ate), n = 0, t = 0, dc = 0, mx = null;
      s.forEach(function (v) { if (v != null) { n++; t += v; if (v >= 1) dc++; if (mx == null || v > mx) mx = v; } });
      if (!n) return;
      var cob = Math.round(100 * n / p.n), r = { e: e, tot: Math.round(t * 10) / 10, n: n, cob: cob, dias: dc, max: mx };
      var nm = normalPeriodo(e, p, s); r.norm = nm; r.anom = nm && nm > 0.5 ? Math.round(100 * t / nm) : null;
      r.anomm = nm != null ? Math.round((t - nm) * 10) / 10 : null;   // anomalia em mm (total − normal do período)
      r.ok = cob >= S.cob;
      r.v = S.vr === "total" ? r.tot : S.vr === "anom" ? r.anom : S.vr === "anomm" ? r.anomm : S.vr === "dias" ? r.dias : r.max;
      VAL.push(r);
    });
  }
  function passaFiltro(e) { var f = S.filtro; if (!f) return true; if (f.t === "semi") return e.semi; return e[f.t] === f.v; }
  function validos() { return VAL.filter(function (r) { return r.ok && r.v != null; }); }

  // ---------------- mapa ----------------
  function montaMapa() {
    // zoom em passos menores (roda do mouse e botões + / −)
    mapa = L.map("ie-map", { preferCanvas: true, zoomSnap: .25, zoomDelta: .5, wheelPxPerZoomLevel: 160, wheelDebounceTime: 60, minZoom: 5, maxZoom: 13 }).fitBounds(BA);
    // botão para recentralizar (Bahia inteira ou o recorte escolhido)
    var Rec = L.Control.extend({ options: { position: "topleft" }, onAdd: function () {
      var d = L.DomUtil.create("div", "leaflet-bar ie-ctl"); d.innerHTML = "<a href='#' role='button' title='Recentralizar o mapa' aria-label='Recentralizar o mapa'>⌖</a>";
      L.DomEvent.disableClickPropagation(d); d.firstChild.onclick = function (ev) { ev.preventDefault(); zoomFiltro(); }; return d; } });
    mapa.addControl(new Rec());
    // painel de camadas e mapa de fundo dentro do mapa (canto superior direito)
    var pc = document.getElementById("ie-camp"); L.DomEvent.disableClickPropagation(pc); L.DomEvent.disableScrollPropagation(pc);
    document.getElementById("ie-camp-bt").onclick = function () { var ab = pc.classList.toggle("aberto"); this.setAttribute("aria-expanded", ab); };
    baseLayers.claro = [L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}", { maxZoom: 16, attribution: "Mapa base © Esri" }),
                        L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}", { maxZoom: 16, pane: "shadowPane", opacity: .8 })];
    baseLayers.satelite = [L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom: 17, attribution: "Imagens © Esri" })];
    fundo();
    mapa.createPane("limite"); mapa.getPane("limite").style.zIndex = 420; mapa.getPane("limite").style.pointerEvents = "none";
    mapa.createPane("unid"); mapa.getPane("unid").style.zIndex = 405;
    mapa.createPane("idw"); mapa.getPane("idw").style.zIndex = 402; mapa.getPane("idw").style.pointerEvents = "none";
    L.polyline(CAMS.limite.f[0].g.map(ll), { pane: "limite", color: "#1d2733", weight: 2, interactive: false }).addTo(mapa);
    cv = document.getElementById("ie-cv"); ctx = cv.getContext("2d");
    mapa.on("move zoom resize viewreset", desenhaEst);
    mapa.on("zoomend", function () { if (S.vis === "valores") desenhaEst(); });
    mapa.on("mousemove", passa); mapa.on("mouseout", function () { document.getElementById("ie-dica").hidden = true; });
    // clique numa estação seleciona; clique em área vazia do mapa (ou tecla Esc, ou o × da ficha) desmarca
    mapa.on("click", function (ev) { var r = maisPerto(ev.containerPoint); if (r) escolhe(r.e.c, false); else desmarca(); });
    document.addEventListener("keydown", function (ev) {
      if (ev.key !== "Escape") return;
      if (ev.target.closest && ev.target.closest("input,select,textarea")) { ["ie-sug", "ie-ex-sug"].forEach(function (i) { var s = document.getElementById(i); if (s) s.hidden = true; }); return; }
      if (S.est) desmarca();
    });
    // depois do ajuste inicial, qualquer movimento (do usuário ou ao abrir uma estação) desliga o reajuste automático
    var mexeu = false, largura = window.innerWidth; setTimeout(function () { mapa.on("dragstart zoomstart movestart", function () { mexeu = true; }); }, 1200);
    window.addEventListener("resize", function () { setTimeout(function () { mapa.invalidateSize(); if (!mexeu && !S.filtro && window.innerWidth !== largura) mapa.fitBounds(BA); largura = window.innerWidth; desenhaEst(); }, 150); });
    setTimeout(function () { mapa.invalidateSize(); if (!mexeu) mapa.fitBounds(BA); }, 300);
    camadas();
  }
  var BA = [[-18.4, -46.7], [-8.5, -37.3]];
  function ll(anel) { return anel.map(function (p) { return [p[1], p[0]]; }); }
  function fundo() {
    Object.keys(baseLayers).forEach(function (k) { baseLayers[k].forEach(function (l) { if (mapa.hasLayer(l)) mapa.removeLayer(l); }); });
    if (baseLayers[S.base]) baseLayers[S.base].forEach(function (l) { l.addTo(mapa); });
  }
  function carregaCamada(k) { return CAMS[k] ? Promise.resolve(CAMS[k]) : (k === "municipios" && window.INEMA ? INEMA.municipios() : json(BASE + "camadas/" + k + ".json")).then(function (j) { CAMS[k] = j; return j; }); }
  function camadas() {
    CAM.forEach(function (c) {
      var k = c[0];
      if (S.cam[k] && !layersCam[k]) {
        carregaCamada(k).then(function (j) {
          if (!S.cam[k] || layersCam[k]) return;
          var g = L.layerGroup();
          j.f.forEach(function (f) {
            L.polygon(f.g.map(ll), { color: c[2], weight: c[3], fill: !!PREENCHE[k], fillColor: c[2], fillOpacity: PREENCHE[k] || 0, interactive: true })
              .bindTooltip(esc(f.n), { sticky: true, direction: "top", opacity: .9 }).addTo(g);
          });
          layersCam[k] = g; g.addTo(mapa); desenhaEst();
        });
      } else if (!S.cam[k] && layersCam[k]) { mapa.removeLayer(layersCam[k]); layersCam[k] = null; }
    });
  }
  function zoomFiltro() {
    var pts = EST.filter(passaFiltro).map(function (e) { return [e.la, e.lo]; });
    if (!S.filtro || !pts.length) { mapa.fitBounds(BA); return; }
    mapa.fitBounds(L.latLngBounds(pts).pad(.15), { maxZoom: 10 });
  }

  // desenho das estações num canvas sobre o mapa
  function desenhaEst() {
    if (!mapa) return;
    var sz = mapa.getSize(), dpr = window.devicePixelRatio || 1;
    if (cv.width !== sz.x * dpr || cv.height !== sz.y * dpr) { cv.width = sz.x * dpr; cv.height = sz.y * dpr; cv.style.width = sz.x + "px"; cv.style.height = sz.y + "px"; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, sz.x, sz.y);
    var p = window.__iePer, es = window.__ieEsc; if (!p) return;
    VAL.forEach(function (r) { var pt = mapa.latLngToContainerPoint([r.e.la, r.e.lo]); r.x = pt.x; r.y = pt.y; });
    var vis = validos(), fora = VAL.filter(function (r) { return !r.ok || r.v == null; });
    // estações abaixo do mínimo de dias com dado não aparecem no mapa (continuam na aba Dados, em laranja)
    if (S.vis === "valores") etiquetas(vis, es, sz);
    else {
      var raio = S.vis === "pontos" ? 5.5 : 2.5;
      vis.slice().sort(function (a, b) { return a.v - b.v; }).forEach(function (r) {
        if (r.x < -10 || r.y < -10 || r.x > sz.x + 10 || r.y > sz.y + 10) return;
        ctx.beginPath(); ctx.arc(r.x, r.y, raio, 0, 7);
        ctx.fillStyle = S.vis === "pontos" ? corDe(es, r.v) : "#1d2733"; ctx.fill();
        if (S.vis === "pontos") { ctx.strokeStyle = "rgba(29,39,51,.6)"; ctx.lineWidth = .8; ctx.stroke(); }
      });
    }
    var sel = S.est && VAL.filter(function (r) { return r.e.c === S.est; })[0];
    if (sel) { ctx.beginPath(); ctx.arc(sel.x, sel.y, 14, 0, 7); ctx.strokeStyle = "#e4572e"; ctx.lineWidth = 3; ctx.stroke(); }
  }
  function txt(v) { if (S.vr === "anomm") { var a = Math.abs(v); return (v > 0 ? "+" : v < 0 ? "−" : "") + (a >= 100 ? String(Math.round(a)) : a.toFixed(1).replace(".", ",")); }
    return S.vr === "anom" ? v + "%" : S.vr === "dias" ? String(v) : v >= 100 ? String(Math.round(v)) : v.toFixed(1).replace(".", ","); }
  function etiquetas(vis, es, sz) {
    ctx.font = "600 12px system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    var ord = vis.slice().sort(function (a, b) { return S.vr === "anom" ? Math.abs(b.v - 100) - Math.abs(a.v - 100) : S.vr === "anomm" ? Math.abs(b.v) - Math.abs(a.v) : b.v - a.v; }), pos = [], resto = [], ok = [];
    ord.forEach(function (r) {
      if (r.x < -30 || r.y < -15 || r.x > sz.x + 30 || r.y > sz.y + 15) return;
      var t = txt(r.v), w = ctx.measureText(t).width + 10, h = 18, b = { x: r.x - w / 2, y: r.y - h / 2, w: w, h: h };
      for (var i = 0; i < pos.length; i++) { var o = pos[i]; if (b.x < o.x + o.w + 1 && o.x < b.x + b.w + 1 && b.y < o.y + o.h + 1 && o.y < b.y + b.h + 1) { resto.push(r); return; } }
      pos.push(b); ok.push([r, t, b]);
    });
    resto.forEach(function (r) { ctx.beginPath(); ctx.arc(r.x, r.y, 2.6, 0, 7); ctx.fillStyle = corDe(es, r.v); ctx.fill(); ctx.strokeStyle = "rgba(29,39,51,.55)"; ctx.lineWidth = .8; ctx.stroke(); });
    ok.reverse().forEach(function (a) {
      var r = a[0], b = a[2], c = corDe(es, r.v);
      ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(b.x, b.y, b.w, b.h, 4); else ctx.rect(b.x, b.y, b.w, b.h);
      ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = "rgba(29,39,51,.45)"; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = lum(c) > 150 ? "#1d2733" : "#fff"; ctx.fillText(a[1], b.x + b.w / 2, b.y + b.h / 2 + .5);
    });
  }
  function maisPerto(pt) {
    var m = null, dm = 15 * 15;
    VAL.forEach(function (r) { if (r.x == null || !r.ok || r.v == null) return; var d =(r.x - pt.x) * (r.x - pt.x) + (r.y - pt.y) * (r.y - pt.y); if (d < dm) { dm = d; m = r; } });
    return m;
  }
  function passa(ev) {
    var r = maisPerto(ev.containerPoint), t = document.getElementById("ie-dica");
    if (!r) { t.hidden = true; mapa.getContainer().style.cursor = ""; return; }
    mapa.getContainer().style.cursor = "pointer";
    t.innerHTML = "<b>" + esc(r.e.n) + "</b><br>" + esc(r.e.mun) + "<br>" +
      "Chuva: <b>" + br(r.tot, 1) + " mm</b>" + (r.anom != null ? " · " + r.anom + "% da normal" : "") + (r.anomm != null ? " (" + (r.anomm > 0 ? "+" : "") + br(r.anomm, 1) + " mm)" : "") + "<br>" +
      r.dias + " dias com chuva · máx. " + br(r.max, 1) + " mm<br><span style='opacity:.8'>" + r.cob + "% dos dias com dado" + (r.ok ? "" : " (abaixo do mínimo)") + "</span>";
    t.hidden = false;
    // mede o cartão já preenchido e o mantém inteiro dentro do mapa (no celular ele quase ocupa a largura toda)
    var p = ev.containerPoint, sz = mapa.getSize(), w = t.offsetWidth, h = t.offsetHeight, m = 6;
    var x = p.x + 14 + w > sz.x - m ? p.x - 14 - w : p.x + 14;
    var y = p.y + 14 + h > sz.y - m ? p.y - 14 - h : p.y + 14;
    x = Math.max(m, Math.min(x, sz.x - w - m)); y = Math.max(m, Math.min(y, sz.y - h - m));
    t.style.left = x + "px"; t.style.top = y + "px";
  }

  // ---------------- krigagem ordinária ----------------
  // Mesmo padrão do Surfer usado nos mapas do INEMA (GridData com Algorithm 2 e opções padrão): krigagem ordinária
  // pontual, variograma linear isotrópico sem efeito pepita, sem deriva, com todas as estações. É um interpolador
  // exato (passa pelo valor de cada estação) e, com variograma linear, a inclinação não altera o resultado.
  // Resolve o sistema uma vez: w = K⁻¹·[z;0]; o valor em cada ponto da grade é Σ γ(dᵢ)·wᵢ + w_n.
  var KX = 111.32 * Math.cos(13 * Math.PI / 180), KY = 110.57;
  function variogramaLinear(h) { return h; }
  function resolve(K, y) {   // eliminação de Gauss com pivoteamento parcial (K é alterada)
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
  function krigagem(pts) {
    // junta estações a menos de 1 km (coordenadas repetidas tornam o sistema singular)
    var P = [];
    pts.forEach(function (r) {
      var x = r.e.lo * KX, y = r.e.la * KY, j;
      for (j = 0; j < P.length; j++) if (Math.abs(P[j][0] - x) < 1 && Math.abs(P[j][1] - y) < 1) { P[j][3].push(r.v); P[j][2] = P[j][3].reduce(function (s, v) { return s + v; }, 0) / P[j][3].length; return; }
      P.push([x, y, r.v, [r.v]]);
    });
    var n = P.length; if (n < 5) return null;
    var g = variogramaLinear, K = [], y = new Float64Array(n + 1);
    for (var i = 0; i <= n; i++) {
      var lin = new Float64Array(n + 1);
      for (var j = 0; j <= n; j++) lin[j] = i === n || j === n ? (i === n && j === n ? 0 : 1) : i === j ? 0 : g(Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]));
      K.push(lin); if (i < n) y[i] = P[i][2];
    }
    var w = resolve(K, y); if (!w) return null;
    return { P: P, w: w, g: g, n: n,
      v: function (lo, la) { var x = lo * KX, yy = la * KY, s = w[n]; for (var t = 0; t < n; t++) s += w[t] * g(Math.hypot(P[t][0] - x, P[t][1] - yy)); return s; } };
  }

  // superfície interpolada (krigagem) sobre todo o estado, recortada no limite estadual
  function interpola(es) {
    if (idwLayer) { mapa.removeLayer(idwLayer); idwLayer = null; }
    window.__ieKrig = null;
    if (S.vis !== "idw") return;
    var pts = validos(); if (pts.length < 5) return;
    var kr = krigagem(pts); if (!kr) return; window.__ieKrig = kr;
    var lo0 = -46.7, lo1 = -37.2, la0 = -18.5, la1 = -8.4, W = 520;
    function my(la) { return Math.log(Math.tan(Math.PI / 4 + la * Math.PI / 360)); }
    var y0 = my(la1), y1 = my(la0), H = Math.round(W * (y1 - y0) / ((lo1 - lo0) * Math.PI / 180) * -1);
    if (H < 0) H = -H;
    var c = document.createElement("canvas"); c.width = W; c.height = H; var g = c.getContext("2d"), img = g.createImageData(W, H);
    var P = kr.P;
    for (var j = 0; j < H; j++) {
      var yy = y0 + (y1 - y0) * (j + .5) / H, la = (2 * Math.atan(Math.exp(yy)) - Math.PI / 2) * 180 / Math.PI;
      for (var i = 0; i < W; i++) {
        // sem máscara de distância: a krigagem cobre o estado inteiro (longe das estações tende à média regional);
        // o recorte pelo limite da Bahia é feito logo abaixo
        var lo = lo0 + (lo1 - lo0) * (i + .5) / W, o = (j * W + i) * 4, zv = kr.v(lo, la);
        var cor = corDe(es, S.vr === "anomm" ? zv : Math.max(0, zv)), n = parseInt(cor.slice(1), 16); img.data[o] = n >> 16; img.data[o + 1] = n >> 8 & 255; img.data[o + 2] = n & 255; img.data[o + 3] = 235;
      }
    }
    g.putImageData(img, 0, 0);
    g.globalCompositeOperation = "destination-in"; g.beginPath();
    CAMS.limite.f[0].g.forEach(function (anel) { anel.forEach(function (q, k) { var x = (q[0] - lo0) / (lo1 - lo0) * W, y = (my(q[1]) - y0) / (y1 - y0) * H; k ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); });
    g.fillStyle = "#000"; g.fill("evenodd");
    idwLayer = L.imageOverlay(c.toDataURL(), [[la0, lo0], [la1, lo1]], { pane: "idw", opacity: .82, interactive: false }).addTo(mapa);
  }

  // média por unidade (polígonos coloridos)
  function porUnidade() {
    var k = S.unid, campo = k, out = {};
    validos().forEach(function (r) { var u = r.e[campo]; if (!u) return; (out[u] = out[u] || []).push(r.v); });
    return Object.keys(out).map(function (u) { var l = out[u], m = l.reduce(function (a, b) { return a + b; }, 0) / l.length; return { u: u, m: S.vr === "dias" ? Math.round(m) : Math.round(m * 10) / 10, n: l.length }; })
      .sort(function (a, b) { return b.m - a.m; });
  }
  function coropletico(es) {
    if (unidLayer) { mapa.removeLayer(unidLayer); unidLayer = null; }
    if (S.vis !== "unid") return;
    var nome = UNID[S.unid][0], lista = porUnidade(), por = {}; lista.forEach(function (x) { por[x.u] = x; });
    carregaCamada(nome).then(function (j) {
      if (S.vis !== "unid" || UNID[S.unid][0] !== nome) return;
      if (unidLayer) mapa.removeLayer(unidLayer);
      var g = L.layerGroup();
      j.f.forEach(function (f) {
        var x = por[f.n];
        L.polygon(f.g.map(ll), { pane: "unid", color: "#4a5560", weight: .8, fillColor: x ? corDe(es, x.m) : "#ffffff", fillOpacity: x ? .82 : .15 })
          .bindTooltip("<b>" + esc(f.n) + "</b><br>" + (x ? "média " + txt(x.m) + (S.vr === "anom" ? "" : " " + es.u) + " · " + x.n + " estações" : "sem estação com dados suficientes"), { sticky: true, opacity: .92 }).addTo(g);
      });
      unidLayer = g.addTo(mapa);
    });
  }

  // ---------------- atualização ----------------
  var atuVez = 0;
  function atualiza(rapido) {
    var p = periodo(), vez = ++atuVez; window.__iePer = p;
    controlesPeriodo();
    chips("ie-vis", [["valores", "Valores", "Etiqueta com o valor de cada estação"], ["pontos", "Pontos"], ["idw", "Interpolado", "Superfície contínua a partir das estações (krigagem ordinária)"], ["unid", "Por unidade", "Média das estações em cada território, RPGA, região…"]], S.vis, "v");
    var vo = document.getElementById("ie-vis-op");
    vo.innerHTML = S.vis === "unid" ? "<select id='ie-un' aria-label='Unidade'>" + Object.keys(UNID).map(function (k) { return "<option value='" + k + "'" + (k === S.unid ? " selected" : "") + ">" + UNID[k][1] + "</option>"; }).join("") + "</select>" : "";
    if (S.vis === "unid") document.getElementById("ie-un").onchange = function () { S.unid = this.value; atualiza(true); };
    garanteAnos(anos(p)).then(function () {
      if (vez !== atuVez) return;   // outro período foi escolhido enquanto este carregava
      calcula(p);
      var es = escala(p); window.__ieEsc = es;
      titulo(p, es); legenda(es); kpis(p);
      desenhaEst(); interpola(es); coropletico(es);
      aba(); url();
    }).catch(function (e) { if (vez !== atuVez) return; document.getElementById("ie-tit").innerHTML = "<span style='color:#8a1c12'>Não foi possível carregar os dados (" + esc(e.message) + ").</span>"; });
  }
  var NOMEVAR = { total: "Chuva acumulada", anom: "Anomalia (% da normal)", anomm: "Anomalia em relação à normal", dias: "Dias com chuva ≥ 1 mm", max: "Maior chuva em um dia" };
  function titulo(p, es) {
    var f = S.filtro ? " · " + (S.filtro.t === "semi" ? "Semiárido" : esc(S.filtro.v)) : "";
    document.getElementById("ie-tit").innerHTML = "<b>" + NOMEVAR[S.vr] + "</b> · " + esc(p.nome) + f + "<br><span class='ie-nota'>" + validos().length + (validos().length === 1 ? " estação com dado suficiente" : " estações com dados suficientes") + " · fonte: SEIA/INEMA</span>";
  }
  function rotNiv(v) { return v < 0 ? "−" + Math.abs(v) : String(v); }
  function legenda(es) {
    var h = "<div style='margin-bottom:2px'>" + (S.vr === "anom" ? "% da normal INMET 1991–2020 (interpolada)" : NOMEVAR[S.vr] + " (" + es.u + ")") + "</div><div class='es'>";
    var n = es.cor.length;
    es.cor.forEach(function (c) { h += "<i style='background:" + c + "'></i>"; });
    es.niv.forEach(function (v, i) { h += "<b style='left:" + (100 * (i + 1) / n).toFixed(2) + "%'>" + rotNiv(v) + "</b>"; });
    document.getElementById("ie-leg").innerHTML = h + "</div>";
  }
  function kpis(p) {
    var v = validos(), tot = v.map(function (r) { return r.tot; }).sort(function (a, b) { return a - b; });
    var med = tot.length ? tot[Math.floor(tot.length / 2)] : null, mx = v.slice().sort(function (a, b) { return b.tot - a.tot; })[0];
    var an = v.filter(function (r) { return r.anom != null; }).map(function (r) { return r.anom; }).sort(function (a, b) { return a - b; }), anm = an.length ? an[Math.floor(an.length / 2)] : null;
    document.getElementById("ie-kpis").innerHTML =
      "<div class='ie-kpi'><b>" + v.length + "</b><span>estações no mapa</span></div>" +
      "<div class='ie-kpi'><b>" + br(med, 1) + " mm</b><span>mediana do período</span></div>" +
      "<div class='ie-kpi'><b>" + (mx ? br(mx.tot, 1) + " mm" : "–") + "</b><span>" + (mx ? "maior: " + esc(mx.e.mun) : "maior total") + "</span></div>" +
      "<div class='ie-kpi'><b>" + (anm != null ? anm + "%" : "–") + "</b><span>mediana da anomalia</span></div>" +
      "<div class='ie-kpi'><b>" + dBR(INFO.fim) + "</b><span>último dia com dado</span></div>";
    var at = INFO.atualizado_seia || INFO.gerado_em;
    document.getElementById("ie-atu-hora").innerHTML = at ? "Última atualização: <b>" + dBR(at.slice(0, 10)) + " às " + at.slice(11, 16) + "</b>" + (INFO.atualizado_seia ? " · busca no SEIA às 9h, 10h, 12h e 0h" : "") : "";
    document.getElementById("ie-atu").hidden = !URL_DISPARO;
  }

  // ---------------- atualização forçada ----------------
  // O botão abre o disparador (Apps Script do INEMA), que pede ao GitHub uma execução do robô; o painel então
  // confere o info.json a cada minuto e recarrega quando os dados novos chegam.
  var URL_DISPARO = window.INEMA_EST_DISPARO || "";
  function forcaAtualizacao() {
    var st = document.getElementById("ie-atu-st"), antes = INFO.gerado_em, t0 = Date.now(), b = document.getElementById("ie-atu");
    if (!URL_DISPARO) { st.hidden = false; st.textContent = "O disparo manual ainda não foi configurado."; return; }
    window.open(URL_DISPARO, "_blank", "noopener");
    b.disabled = true; st.hidden = false;
    st.textContent = "Atualização pedida. A busca no SEIA leva de 5 a 15 minutos; o painel recarrega sozinho quando os dados chegarem.";
    var iv = setInterval(function () {
      fetch(BASE_INFO + "info.json?t=" + Date.now(), { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) {
        if (j.gerado_em && j.gerado_em !== antes) { clearInterval(iv); st.textContent = "Dados atualizados (" + j.gerado_em.slice(11, 16) + "). Recarregando…"; setTimeout(function () { location.reload(); }, 1200); }
        else if (Date.now() - t0 > 25 * 60e3) { clearInterval(iv); b.disabled = false; st.textContent = "A atualização ainda não chegou. O SEIA pode estar fora do ar; tente de novo mais tarde."; }
      }).catch(function () { /* tenta no próximo minuto */ });
    }, 60e3);
  }

  // ---------------- salvar imagem ----------------
  function salvaImagem() {
    var p = window.__iePer, es = window.__ieEsc, sz = mapa.getSize(), k = 2, W = sz.x, H = sz.y;
    // textos quebrados em linhas na largura da imagem (no celular o título não cabia numa linha só)
    var FT = "700 18px system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif", FS = "13px system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif", FR = "11px system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif";
    var med = document.createElement("canvas").getContext("2d");
    function quebra(txt, fonte) {
      med.font = fonte; var pal = String(txt).split(" "), lin = [], cur = "";
      pal.forEach(function (w) { var t = cur ? cur + " " + w : w; if (cur && med.measureText(t).width > W - 24) { lin.push(cur); cur = w; } else cur = t; });
      if (cur) lin.push(cur); return lin;
    }
    var fl = S.filtro ? " · " + (S.filtro.t === "semi" ? "Semiárido" : S.filtro.v) : "";
    var visT = { valores: "valores por estação", pontos: "pontos", idw: "interpolação por krigagem", unid: "média por " + UNID[S.unid][1].toLowerCase() }[S.vis];
    var atT = INFO.atualizado_seia || INFO.gerado_em;
    var lT = quebra(NOMEVAR[S.vr] + " nas estações — " + p.nome + fl, FT), lS = quebra(validos().length + " estações com ≥ " + S.cob + "% dos dias com dado · " + visT, FS);
    var lR = quebra("Fonte: SEIA/INEMA (rede pluviométrica) · INEMA – Meteorologia · dados até " + dBR(INFO.fim) + (atT ? " · atualizado em " + dBR(atT.slice(0, 10)) + " " + atT.slice(11, 16) : ""), FR);
    var topo = 10 + lT.length * 23 + lS.length * 17 + 8, rod = 64 + lR.length * 15;
    var c = document.createElement("canvas"); c.width = W * k; c.height = (H + topo + rod) * k;
    var g = c.getContext("2d"); g.scale(k, k);
    g.fillStyle = "#ffffff"; g.fillRect(0, 0, W, H + topo + rod);
    g.save(); g.translate(0, topo); g.beginPath(); g.rect(0, 0, W, H); g.clip();
    g.fillStyle = "#eef3f7"; g.fillRect(0, 0, W, H);
    function pt(q) { return mapa.latLngToContainerPoint([q[1], q[0]]); }
    function anel(r) { r.forEach(function (q, i) { var s = pt(q); i ? g.lineTo(s.x, s.y) : g.moveTo(s.x, s.y); }); g.closePath(); }
    g.fillStyle = "#fbfbf8"; g.beginPath(); CAMS.limite.f[0].g.forEach(anel); g.fill("evenodd");
    if (S.vis === "unid" && CAMS[UNID[S.unid][0]]) {
      var por = {}; porUnidade().forEach(function (x) { por[x.u] = x; });
      CAMS[UNID[S.unid][0]].f.forEach(function (f) { var x = por[f.n]; g.beginPath(); f.g.forEach(anel); g.fillStyle = x ? corDe(es, x.m) : "rgba(255,255,255,.4)"; g.globalAlpha = x ? .85 : 1; g.fill("evenodd"); g.globalAlpha = 1; g.strokeStyle = "#4a5560"; g.lineWidth = .7; g.stroke(); });
    }
    if (idwLayer && idwLayer._image) {
      var b = idwLayer.getBounds(), a1 = mapa.latLngToContainerPoint(b.getNorthWest()), a2 = mapa.latLngToContainerPoint(b.getSouthEast());
      g.globalAlpha = .82; g.drawImage(idwLayer._image, a1.x, a1.y, a2.x - a1.x, a2.y - a1.y); g.globalAlpha = 1;
    }
    CAM.forEach(function (cm) {
      if (!S.cam[cm[0]] || !CAMS[cm[0]]) return;
      g.strokeStyle = cm[2]; g.lineWidth = cm[3];
      CAMS[cm[0]].f.forEach(function (f) { g.beginPath(); f.g.forEach(anel); if (PREENCHE[cm[0]]) { g.globalAlpha = PREENCHE[cm[0]]; g.fillStyle = cm[2]; g.fill("evenodd"); g.globalAlpha = 1; } g.stroke(); });
    });
    g.strokeStyle = "#1d2733"; g.lineWidth = 1.6; g.beginPath(); CAMS.limite.f[0].g.forEach(anel); g.stroke();
    g.drawImage(cv, 0, 0, W, H);
    g.restore();
    g.strokeStyle = "#d7dee6"; g.lineWidth = 1; g.strokeRect(.5, topo + .5, W - 1, H - 1);
    // título
    var yy = 26;
    g.fillStyle = "#0b4f8a"; g.font = FT; g.textBaseline = "alphabetic";
    lT.forEach(function (l) { g.fillText(l, 12, yy); yy += 23; });
    g.fillStyle = "#5b6773"; g.font = FS; yy -= 3;
    lS.forEach(function (l) { g.fillText(l, 12, yy); yy += 17; });
    // legenda
    var y = topo + H + 14, x = 12;
    g.fillStyle = "#1d2733"; g.font = "600 12px system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif";
    g.fillText(S.vr === "anom" ? "% da normal INMET 1991–2020 (interpolada)" : NOMEVAR[S.vr] + " (" + es.u + ")", x, y + 10);
    var bw = Math.min(44, (W - 24) / es.cor.length); g.font = "11px system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif"; g.textAlign = "center";
    es.cor.forEach(function (cc, i) { g.fillStyle = cc; g.fillRect(x + i * bw, y + 18, bw, 12); });
    g.strokeStyle = "#c9d2db"; g.strokeRect(x + .5, y + 18.5, bw * es.cor.length - 1, 11); g.fillStyle = "#5b6773";
    es.niv.forEach(function (v, i) { g.fillText(rotNiv(v), x + (i + 1) * bw, y + 44); });
    g.textAlign = "left"; g.fillStyle = "#5b6773"; g.font = FR;
    lR.forEach(function (l, i) { g.fillText(l, x, y + 70 + i * 15); });
    c.toBlob(function (bl) {
      var a = document.createElement("a"); a.href = URL.createObjectURL(bl);
      a.download = "chuva_estacoes_" + p.de + "_" + p.ate + "_" + S.vis + ".png"; document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    }, "image/png");
  }

  // ---------------- abas ----------------
  function aba() {
    [].forEach.call(document.querySelectorAll("#inema-est .ie-abas button"), function (b) { b.setAttribute("aria-selected", b.dataset.a === S.aba); });
    var el = document.getElementById("ie-aba");
    if (S.aba === "resumo") el.innerHTML = abaResumo();
    else if (S.aba === "unid") el.innerHTML = abaUnid();
    else if (S.aba === "est") { el.innerHTML = "<p class='ie-nota'>Carregando…</p>"; abaEst(el); return; }
    else if (S.aba === "dados") el.innerHTML = abaDados();
    else el.innerHTML = abaSobre();
    liga(el);
  }
  function liga(el) {
    el.onclick = function (ev) {
      var oh = ev.target.closest("th[data-o]"); if (oh) { var k = oh.dataset.o, o = S.dord || { k: "n", asc: true }; S.dord = o.k === k ? { k: k, asc: !o.asc } : { k: k, asc: k === "n" }; var rl = el.querySelector(".ie-rolar"), st = rl ? rl.scrollTop : 0; aba(); rl = el.querySelector(".ie-rolar"); if (rl) rl.scrollTop = 0; return; }
      var tr = ev.target.closest("tr[data-c]"); if (tr) { escolhe(tr.dataset.c, true); return; }
      var u = ev.target.closest("tr[data-u]"); if (u) { var t = S.unid; document.getElementById("ie-ft").value = t; document.getElementById("ie-ft").onchange(); var fv = document.getElementById("ie-fv"); fv.value = u.dataset.u; fv.onchange(); return; }
      var b = ev.target.closest("button[data-x]"); if (b) exporta(b.dataset.x);
    };
    var su = el.querySelector("#ie-un2"); if (su) su.onchange = function () { S.unid = this.value; aba(); if (S.vis === "unid") atualiza(true); };
  }
  function abaResumo() {
    var v = validos(), p = window.__iePer, es = window.__ieEsc;
    var top = v.slice().sort(function (a, b) { return b.v - a.v; });   // lista inteira, rolável
    var secos = v.filter(function (r) { return r.tot < 1; }).length;
    var h = "<div class='ie-res'><div><b>" + v.length + "</b><span>estações com ≥ " + S.cob + "% dos dias</span></div><div><b>" + (VAL.length - v.length) + "</b><span>com dados insuficientes</span></div>" +
      "<div><b>" + secos + "</b><span>sem chuva (< 1 mm)</span></div><div><b>" + v.filter(function (r) { return r.anom != null && r.anom < 75; }).length + "</b><span>abaixo de 75% da normal</span></div></div>";
    var xs = Object.keys(EXC || {}).filter(function (c) { return POR[c]; });
    if (xs.length) h += "<div class='ie-exc'><span class='ie-rot'>Fora do comum</span><ul>" + xs.slice(0, 8).map(function (c) { return "<li><button type='button' data-exc='" + esc(c) + "'>" + esc(POR[c].n) + "</button>: " + esc(excTxt(c).join("; ")) + "</li>"; }).join("") + "</ul></div>";
    h += "<div><span class='ie-rot'>Maiores valores — " + NOMEVAR[S.vr].toLowerCase() + " <span style='text-transform:none;font-weight:400'>(" + top.length + " estações; role a lista)</span></span><div class='ie-rolar' style='max-height:420px'><table><thead><tr><th>Estação</th><th style='text-align:right'>" + es.u + "</th></tr></thead><tbody>" +
      top.map(function (r, i) { return "<tr class='cl' data-c='" + esc(r.e.c) + "'><td>" + (i + 1) + ". " + esc(r.e.n) + "<br><span class='ie-nota'>" + esc(r.e.ter || "") + "</span></td><td class='n'>" + txt(r.v) + "</td></tr>"; }).join("") + "</tbody></table></div></div>";
    h += "<p class='ie-nota'>Clique numa estação no mapa ou na lista para ver a série completa. " + (p.parcial ? "O período ainda está em andamento." : "") + "</p>";
    return h;
  }
  function abaUnid() {
    var lista = porUnidade(), mx = Math.max.apply(null, lista.map(function (x) { return Math.abs(x.m); }).concat([1])), es = window.__ieEsc;
    var h = "<div class='ie-grp'><span class='ie-rot'>Média das estações por</span><select id='ie-un2'>" + Object.keys(UNID).map(function (k) { return "<option value='" + k + "'" + (k === S.unid ? " selected" : "") + ">" + UNID[k][1] + "</option>"; }).join("") + "</select></div>";
    h += "<div class='ie-rolar'><table><thead><tr><th>" + UNID[S.unid][1] + "</th><th style='text-align:right'>" + es.u + "</th><th style='text-align:right'>est.</th></tr></thead><tbody>" +
      lista.map(function (x) { return "<tr class='cl' data-u='" + esc(x.u) + "' title='Filtrar o mapa'><td>" + esc(x.u) + "<div class='ie-bar' style='width:" + Math.max(2, 100 * Math.abs(x.m) / mx) + "%;background:" + corDe(es, x.m) + ";opacity:1;border:1px solid #d7dee6'></div></td><td class='n'>" + txt(x.m) + "</td><td class='n'>" + x.n + "</td></tr>"; }).join("") + "</tbody></table></div>";
    return h + "<p class='ie-nota'>Média simples das estações com dados suficientes dentro de cada unidade. Clique numa linha para recortar o mapa. Para ver no mapa, use a visualização “Por unidade”.</p>";
  }
  function abaDados() {
    // ordenação pelo cabeçalho (clique: maior → menor; de novo: menor → maior). Sem valor vai sempre para o fim.
    var o = S.dord || { k: "n", asc: true }, cmp = function (a, b) {
      if (o.k === "n") return (o.asc ? 1 : -1) * a.e.n.localeCompare(b.e.n, "pt-BR");
      var va = a[o.k], vb = b[o.k]; if (va == null && vb == null) return 0; if (va == null) return 1; if (vb == null) return -1;
      return (o.asc ? va - vb : vb - va) || a.e.n.localeCompare(b.e.n, "pt-BR");
    };
    var v = VAL.slice().sort(cmp);
    var th = function (k, t, dir) { var on = o.k === k; return "<th data-o='" + k + "'" + (on ? " class='on' aria-sort='" + (o.asc ? "ascending" : "descending") + "'" : "") + (dir ? " style='text-align:right'" : "") + " title='Ordenar'>" + t + (on ? (o.asc ? " ▴" : " ▾") : "") + "</th>"; };
    var am = function (x) { return x == null ? "–" : (x > 0 ? "+" : x < 0 ? "−" : "") + br(Math.abs(x), 1); };
    return "<div style='display:flex;gap:6px;flex-wrap:wrap'><button type='button' class='ie-bt' data-x='periodo'>Baixar tabela do período (CSV)</button></div>" +
      "<div class='ie-rolar'><table class='ie-ord'><thead><tr>" + th("n", "Estação") + th("tot", "mm", 1) + th("anomm", "anom. mm", 1) + th("anom", "% normal", 1) + th("cob", "dados", 1) + "</tr></thead><tbody>" +
      v.map(function (r) { return "<tr class='cl' data-c='" + esc(r.e.c) + "'><td>" + esc(r.e.n) + "</td><td class='n'>" + br(r.tot, 1) + "</td><td class='n' style='color:" + (r.anomm == null ? "inherit" : r.anomm < 0 ? "#9a4a00" : "#1b7a3a") + "'>" + am(r.anomm) + "</td><td class='n'>" + (r.anom != null ? r.anom + "%" : "–") + "</td><td class='n'" + (r.ok ? "" : " style='color:#9a5b00'") + ">" + r.cob + "%</td></tr>"; }).join("") + "</tbody></table></div>" +
      "<p class='ie-nota'>Clique no título de uma coluna para ordenar. Anomalia em mm = chuva do período − normal INMET 1991–2020 (interpolada) do mesmo período. Tabela de todas as estações com algum dado no período (inclusive as abaixo da qualidade mínima, em laranja). O CSV abre no Excel.</p>";
  }
  function abaSobre() {
    return "<div class='ie-grp' style='gap:8px;font-size:.88rem'>" +
      "<p><b>Dados.</b> Chuva diária das estações do monitoramento hidrometeorológico do SEIA/INEMA (PCDs do INEMA, CEMADEN, ANA e INMET), de " + dBR(INFO.inicio) + " a " + dBR(INFO.fim) + ": " + br(INFO.n_estacoes) + " estações e " + br(INFO.n_registros) + " registros diários. Os períodos que a COTIC pediu para excluir já foram retirados.</p>" +
      "<p><b>Qualidade.</b> Uma estação só entra no mapa se tiver pelo menos o percentual de dias com dado escolhido no período (80% por padrão). Os totais somam apenas os dias com dado.</p>" +
      "<p><b>Anomalia.</b> Compara o total com a normal climatológica 1991–2020 do INMET (proporcional aos dias do período). As normais são calculadas nas estações do INMET; o valor usado para cada estação do SEIA é resultado de interpolação dessas normais numa grade de cerca de 2,5 km, lido no ponto da estação. É, portanto, uma estimativa: onde há poucas estações do INMET por perto (ou relevo acidentado) a normal interpolada pode diferir da chuva típica do local.</p>" +
      "<p><b>Interpolado.</b> Krigagem ordinária com as estações válidas, no mesmo padrão do Surfer usado nos mapas do INEMA: variograma linear, sem efeito pepita, com todas as estações. A superfície passa pelo valor de cada estação e cobre todo o estado; nas áreas com poucas estações (parte do oeste e do norte) o valor é uma extrapolação e é menos confiável. Chuva convectiva varia muito em poucos quilômetros: use o mapa interpolado como visão geral.</p>" +
      "<p><b>Camadas.</b> Territórios de identidade, RPGA, regiões climáticas, unidades de conservação e barragens: as mesmas camadas dos outros painéis do INEMA. Municípios (SEI 2026), bacias hidrográficas (INEMA 2012), semiárido (INSA 2024) e biomas (IBGE), do GeoServer do INEMA. Cada estação foi associada às unidades pela sua coordenada.</p>" +
      "<div class='ie-aviso'>Dados brutos de estações automáticas e convencionais, sem consistência completa. Valores isolados muito altos podem ser leituras acumuladas de vários dias. Use com cautela e confira a série da estação.</div></div>";
  }

  // ficha da estação
  function escolhe(c, centraliza) {
    S.est = c; S.aba = "est"; var e = POR[c];
    if (centraliza && e) mapa.setView([e.la, e.lo], Math.max(mapa.getZoom(), 9));
    desenhaEst(); aba(); url();
  }
  function desmarca() {
    if (!S.est) return;
    S.est = null; if (S.aba === "est") S.aba = "resumo";
    desenhaEst(); aba(); url();
  }
  function abaEst(el) {
    var e = S.est && POR[S.est];
    if (!e) { el.innerHTML = "<p class='ie-nota'>Clique numa estação no mapa, ou busque pelo nome ou município, para ver a série de chuva.</p>"; return; }
    var fim = e.fim, de = soma(fim, -119);
    Promise.all([garanteMensal(), garanteAnos([+de.slice(0, 4), +fim.slice(0, 4)].filter(function (a, i, l) { return l.indexOf(a) === i; }))]).then(function () {
      if (S.est !== e.c || S.aba !== "est") return;
      var r = VAL.filter(function (x) { return x.e.c === e.c; })[0], p = window.__iePer, m = MENS.est[e.c];
      var h = "<div class='ie-grp'><div style='display:flex;justify-content:space-between;gap:8px;align-items:flex-start'><div><b style='font-size:1.05rem'>" + esc(e.n) + "</b><br><span class='ie-nota'>código " + esc(e.c) + " · " + esc(e.tipo) + " · " + e.la.toFixed(4) + ", " + e.lo.toFixed(4) + "</span></div>" +
        "<button type='button' class='ie-bt' data-x='fechar' title='Desmarcar a estação (ou clique numa área vazia do mapa, ou tecle Esc)' aria-label='Fechar a ficha da estação' style='padding:.15rem .55rem;font-size:1.1rem;line-height:1'>×</button></div>" +
        "<div>" + [["Município", e.mun], ["Território", e.ter], ["RPGA", e.rpga], ["Região", e.reg], ["Bacia", e.bac], ["Bioma", e.bio]].filter(function (x) { return x[1]; }).map(function (x) { return "<span class='ie-pill' title='" + x[0] + "'>" + esc(x[1]) + "</span>"; }).join("") + (e.semi ? "<span class='ie-pill'>Semiárido</span>" : "") + "</div>" +
        "<div class='ie-res'><div><b>" + (r ? br(r.tot, 1) + " mm" : "–") + "</b><span>" + esc(p.nome) + "</span></div><div><b>" + (r && r.anom != null ? r.anom + "%" : "–") + "</b><span>da normal no período</span></div>" +
        "<div><b>" + dBR(e.ini).slice(3) + "</b><span>início da série</span></div><div><b>" + e.cob + "%</b><span>dos dias com dado desde o início</span></div></div>" +
        (r && !r.ok ? "<div class='ie-aviso'>Esta estação tem só " + r.cob + "% dos dias com dado no período escolhido.</div>" : "") + "</div>";
      if (excTxt(e.c).length) h += "<div class='ie-exc'><span class='ie-rot'>Fora do comum</span><ul>" + excTxt(e.c).map(function (t) { return "<li>" + esc(t) + ".</li>"; }).join("") + "</ul></div>";
      h += "<div><span class='ie-rot'>Chuva diária — últimos 120 dias com registro</span>" + grafDiario(e, de, fim) + "</div>";
      h += "<div><span class='ie-rot'>Chuva mensal — 36 meses</span>" + grafMensal(e, m) + "</div>";
      h += "<div><span class='ie-rot'>Total por ano</span>" + grafAnual(e, m) + "</div>";
      h += "<div style='display:flex;gap:6px;flex-wrap:wrap'><button type='button' class='ie-bt ie-bt-p' data-x='explorar'>Ver série completa e exportar planilha</button><button type='button' class='ie-bt' data-x='mensal'>Série mensal (CSV)</button></div>";
      el.innerHTML = h; liga(el);
    }).catch(function (er) { el.innerHTML = "<div class='ie-aviso'>Não foi possível carregar a série (" + esc(er.message) + ").</div>"; });
  }
  function svgBarras(vals, rot, cor, opc) {
    opc = opc || {}; var W = 340, H = opc.h || 120, pe = 30, pd = 4, pt = 8, pb = 18, n = vals.length;
    var mx = Math.max.apply(null, vals.map(function (v) { return v == null ? 0 : v; }).concat(opc.linha || []).concat([opc.min || 5])) * 1.08;
    function y(v) { return pt + (H - pt - pb) * (1 - v / mx); }
    var bw = (W - pe - pd) / n, o = "<svg viewBox='0 0 " + W + " " + H + "' style='width:100%;height:auto' role='img'>";
    [0, mx / 2 / 1.08, mx / 1.08].forEach(function (v) { o += "<line x1='" + pe + "' x2='" + (W - pd) + "' y1='" + y(v) + "' y2='" + y(v) + "' stroke='#e3e8ee'/><text x='" + (pe - 3) + "' y='" + (y(v) + 3) + "' text-anchor='end'>" + Math.round(v) + "</text>"; });
    vals.forEach(function (v, i) {
      if (v == null) { if (opc.falta) o += "<rect x='" + (pe + i * bw) + "' y='" + (y(0) - 2) + "' width='" + Math.max(bw - .5, .5) + "' height='2' fill='#f0a340'><title>" + rot[i] + ": sem dado</title></rect>"; return; }
      var c = typeof cor === "function" ? cor(i, v) : cor;
      o += "<rect x='" + (pe + i * bw + (bw > 3 ? .5 : 0)) + "' y='" + y(v) + "' width='" + Math.max(bw - (bw > 3 ? 1 : 0), .6) + "' height='" + Math.max(0, y(0) - y(v)) + "' fill='" + c + "'><title>" + rot[i] + ": " + br(v, 1) + " mm" + (opc.tip ? opc.tip(i) : "") + "</title></rect>";
    });
    if (opc.linha) o += "<polyline fill='none' stroke='#e4572e' stroke-width='1.8' points='" + opc.linha.map(function (v, i) { return (pe + i * bw + bw / 2) + "," + y(v || 0); }).join(" ") + "'/>";
    (opc.marcas || []).forEach(function (mk) { o += "<text x='" + (pe + mk[0] * bw) + "' y='" + (H - 4) + "'>" + mk[1] + "</text>"; });
    return o + "</svg>";
  }
  function grafDiario(e, de, ate) {
    var s = serie(e.c, de, ate), rot = [], mk = [];
    for (var i = 0; i < s.length; i++) { var d = soma(de, i); rot.push(dBR(d)); if (d.slice(8) === "01") mk.push([i, MESES[+d.slice(5, 7) - 1]]); }
    return svgBarras(s, rot, "#1c79c0", { falta: true, marcas: mk }) + "<span class='ie-nota'>Laranja: dia sem dado.</span>";
  }
  function mesesDe(m) { var a = +m[0].slice(0, 4), mm = +m[0].slice(5) - 1; return m[1].map(function (_, i) { var t = a * 12 + mm + i; return Math.floor(t / 12) + "-" + ("0" + (t % 12 + 1)).slice(-2); }); }
  function grafMensal(e, m) {
    if (!m) return "<p class='ie-nota'>Sem totais mensais.</p>";
    var ms = mesesDe(m), k = Math.max(0, ms.length - 36), ult = ms.slice(k), tot = m[1].slice(k), dv = m[2].slice(k);
    var nm = e.nm ? ult.map(function (x) { return e.nm[+x.slice(5) - 1]; }) : null, mk = [];
    ult.forEach(function (x, i) { if (x.slice(5) === "01") mk.push([i, x.slice(0, 4)]); });
    return svgBarras(tot.map(function (v, i) { return dv[i] ? v : null; }), ult.map(function (x) { return MESES[+x.slice(5) - 1] + "/" + x.slice(0, 4); }),
      function (i) { var dm = diasNoMes(+ult[i].slice(0, 4), +ult[i].slice(5)); return dv[i] / dm >= .8 ? "#1c79c0" : "#9cc3e4"; },
      { linha: nm, marcas: mk, tip: function (i) { return " (" + dv[i] + " dias com dado)"; } }) +
      "<span class='ie-nota'>" + (nm ? "Linha vermelha: normal INMET 1991–2020, interpolada para o ponto da estação. " : "") + "Barras claras: mês com menos de 80% dos dias.</span>";
  }
  function grafAnual(e, m) {
    if (!m) return "";
    var ms = mesesDe(m), por = {};
    ms.forEach(function (x, i) { var a = x.slice(0, 4); por[a] = por[a] || { t: 0, d: 0, n: 0 }; if (m[1][i] != null) por[a].t += m[1][i]; por[a].d += m[2][i]; por[a].n += diasNoMes(+a, +x.slice(5)); });
    // normal de cada ano só com os dias que têm dado (anos incompletos não aparecem como "secos")
    ms.forEach(function (x, i) { var a = x.slice(0, 4), mm = +x.slice(5); if (e.nm && e.nm[mm - 1] != null) por[a].nn = (por[a].nn || 0) + e.nm[mm - 1] * m[2][i] / diasNoMes(+a, mm); });
    var anos = Object.keys(por).sort(), norm = e.nm ? e.nm.reduce(function (a, b) { return a + (b || 0); }, 0) : null, mk = [];
    anos.forEach(function (a, i) { if (i === 0 || i === anos.length - 1 || +a % 10 === 0) mk.push([i, a]); });
    return svgBarras(anos.map(function (a) { return por[a].d ? Math.round(por[a].t) : null; }), anos,
      function (i) { var a = por[anos[i]]; return a.d / a.n >= .9 ? "#2e6b4f" : "#a9cbb9"; },
      { linha: norm ? anos.map(function (a) { return por[a].d ? Math.round(por[a].nn || 0) : null; }) : null, marcas: mk, h: 110, tip: function (i) { var a = por[anos[i]]; return " (" + Math.round(100 * a.d / a.n) + "% dos dias dos meses com registro)"; } }) +
      "<span class='ie-nota'>Verde escuro: ano com 90% ou mais dos dias com dado." + (norm ? " Linha: normal dos dias com dado de cada ano (normal anual completa: " + br(norm) + " mm)." : "") + "</span>";
  }

  // ---------------- exportação ----------------
  function baixa(nome, linhas) {
    var csv = "﻿" + linhas.map(function (l) { return l.map(function (x) { var s = x == null ? "" : String(x); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(";"); }).join("\r\n");
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" })); a.download = nome; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function num(v, c) { return v == null ? "" : Number(v).toFixed(c == null ? 1 : c).replace(".", ","); }
  function exporta(t) {
    var p = window.__iePer, e = POR[S.est];
    if (t === "fechar") { desmarca(); return; }
    if (t === "explorar" && e) { exAdiciona(e.c, true); return; }
    if (t === "periodo") {
      var l = [["codigo", "estacao", "municipio", "territorio", "rpga", "regiao", "latitude", "longitude", "de", "ate", "chuva_mm", "normal_mm", "pct_normal", "anomalia_mm", "dias_com_chuva", "max_diaria_mm", "pct_dias_com_dado"]];
      VAL.forEach(function (r) { l.push([r.e.c, r.e.n, r.e.mun, r.e.ter, r.e.rpga, r.e.reg, num(r.e.la, 5), num(r.e.lo, 5), p.de, p.ate, num(r.tot), num(r.norm), r.anom, num(r.anomm), r.dias, num(r.max), r.cob]); });
      baixa("chuva_estacoes_" + p.de + "_" + p.ate + ".csv", l);
    } else if (t === "mensal" && e) {
      var m = MENS.est[e.c], ms = mesesDe(m), l2 = [["codigo", "estacao", "mes", "chuva_mm", "dias_com_dado", "normal_inmet_mm"]];
      ms.forEach(function (x, i) { l2.push([e.c, e.n, x, num(m[1][i]), m[2][i], e.nm ? num(e.nm[+x.slice(5) - 1]) : ""]); });
      baixa("chuva_mensal_" + e.c + ".csv", l2);
    } else if (t === "diaria" && e) {
      var s = serie(e.c, p.de, p.ate), l3 = [["codigo", "estacao", "data", "chuva_mm"]];
      s.forEach(function (v, i) { l3.push([e.c, e.n, soma(p.de, i), num(v)]); });
      baixa("chuva_diaria_" + e.c + "_" + p.de + "_" + p.ate + ".csv", l3);
    }
  }

  // ---------------- explorador de dados ----------------
  // Escolha de estações (busca, estação do mapa ou todas do recorte), resolução diária/mensal/anual, série completa
  // ou intervalo; mostra resumo, gráfico e tabela paginada e exporta Excel (abas Dados, Estações e Notas) ou CSV.
  var EX = { sel: [], res: "mes", per: "tudo", de: null, ate: null, forma: "larga", pag: 0, linhas: null, cols: null, carregando: false };
  var EX_MAX = 30, EX_PAG = 100, EX_CORES = ["#0b4f8a", "#e4572e", "#2e7d32", "#8a4fb3", "#c2771c", "#1f9aa8", "#b0238a", "#5b6773"];
  function montaExplorador() {
    var el = document.getElementById("ie-ex");
    el.innerHTML =
      "<div class='ie-ex-cab'><div><h3 id='ie-ex-tit'>Explorador de dados</h3><p>Escolha uma ou mais estações e veja a série diária, mensal ou anual — completa ou num intervalo. Exporte para Excel ou CSV.</p></div>" +
      "<div class='ie-ex-exp'><button type='button' class='ie-bt ie-bt-p' id='ie-ex-xlsx' disabled>⤓ Excel (.xlsx)</button><button type='button' class='ie-bt' id='ie-ex-csv' disabled>⤓ CSV</button>" +
        "<button type='button' class='ie-bt' id='ie-ex-rel' disabled title='Uma estação: totais diários por ano (dia × mês), com total, máxima, dia da máxima e dias de chuva de cada mês'>⤓ Relatório pluviométrico</button><span class='ie-nota' id='ie-ex-dica' style='flex-basis:100%;text-align:right'></span></div></div>" +
      "<div class='ie-ex-ctl'>" +
        "<div class='ie-ex-box'><span class='ie-rot'>Estações <span id='ie-ex-n'></span></span><div class='ie-busca'><input id='ie-ex-busca' type='search' autocomplete='off' placeholder='Adicionar estação: nome, código ou município' aria-label='Adicionar estação ao explorador'><div class='ie-sug' id='ie-ex-sug' hidden></div></div>" +
          "<div class='ie-sel' id='ie-ex-sel'></div><div style='display:flex;gap:6px;flex-wrap:wrap'><button type='button' class='ie-bt' id='ie-ex-mapa' title='Adiciona a estação aberta na ficha'>+ Estação selecionada no mapa</button><button type='button' class='ie-bt' id='ie-ex-recorte' title='Adiciona as estações do recorte atual (até " + EX_MAX + ")'>+ Estações do recorte</button><button type='button' class='ie-bt' id='ie-ex-limpa'>Limpar</button></div></div>" +
        "<div class='ie-ex-box'><span class='ie-rot'>Resolução</span><div class='ie-chips' id='ie-ex-res'></div><span class='ie-rot'>Formato da tabela</span><div class='ie-chips' id='ie-ex-forma'></div></div>" +
        "<div class='ie-ex-box'><span class='ie-rot'>Período</span><div class='ie-chips' id='ie-ex-per'></div><div class='ie-dupla' id='ie-ex-datas' hidden><label>De<input type='date' id='ie-ex-de'></label><label>Até<input type='date' id='ie-ex-ate'></label></div></div>" +
        "<div class='ie-ex-box'><span class='ie-rot'>Procurar por</span>" +
          "<select id='ie-fx-reg' aria-label='Região climática'></select><select id='ie-fx-ter' aria-label='Território de identidade'></select>" +
          "<select id='ie-fx-rpga' aria-label='RPGA'></select><select id='ie-fx-mun' aria-label='Município'></select>" +
          "<label class='ie-nota' style='display:flex;gap:6px;align-items:center'><input type='checkbox' id='ie-fx-ativa' checked> só estações com dado nos últimos 12 meses</label></div>" +
      "</div><div class='ie-ex-box' id='ie-fx-res' hidden></div>" +
      "<p class='ie-nota' style='margin:0'>“Uma coluna por estação” é melhor para comparar e fazer gráficos no Excel; “Lista” traz dias com dado e normal. Dias sem registro ficam vazios. O relatório pluviométrico (uma estação) traz cada ano em uma aba, no formato dia × mês.</p>" +
      "<div id='ie-ex-corpo'></div>";
    var $ = function (i) { return document.getElementById(i); };
    var bi = $("ie-ex-busca"), sg = $("ie-ex-sug");
    bi.oninput = function () {
      var t = norm(bi.value); if (t.length < 2) { sg.hidden = true; return; }
      var r = EST.filter(function (e) { return EX.sel.indexOf(e.c) < 0 && norm(e.n + " " + e.c + " " + e.mun).indexOf(t) >= 0; }).slice(0, 12);
      sg.innerHTML = r.length ? r.map(function (e) { return "<button type='button' data-c='" + esc(e.c) + "'>" + esc(e.n) + " <span class='ie-nota'>" + esc(e.mun) + " · " + e.ini.slice(0, 4) + "–" + e.fim.slice(0, 4) + "</span></button>"; }).join("") : "<div class='ie-nota' style='padding:.4rem'>Nada encontrado.</div>";
      sg.hidden = false;
    };
    sg.onclick = function (ev) { var b = ev.target.closest("button"); if (!b) return; sg.hidden = true; bi.value = ""; exAdiciona(b.dataset.c); };
    document.addEventListener("click", function (ev) { if (!ev.target.closest("#ie-ex .ie-busca")) sg.hidden = true; });
    $("ie-ex-sel").onclick = function (ev) { var b = ev.target.closest("button[data-r]"); if (!b) return; EX.sel = EX.sel.filter(function (c) { return c !== b.dataset.r; }); exAtualiza(); };
    $("ie-ex-mapa").onclick = function () { if (S.est) exAdiciona(S.est); };
    $("ie-ex-recorte").onclick = function () {
      var lista = validos().slice().sort(function (a, b) { return a.e.n.localeCompare(b.e.n, "pt-BR"); }).map(function (r) { return r.e.c; });
      lista.forEach(function (c) { if (EX.sel.length < EX_MAX && EX.sel.indexOf(c) < 0) EX.sel.push(c); }); exAtualiza();
    };
    $("ie-ex-limpa").onclick = function () { EX.sel = []; exAtualiza(); };
    $("ie-ex-res").onclick = function (ev) { var b = ev.target.closest("button"); if (!b) return; EX.res = b.dataset.r; EX.pag = 0; exAtualiza(); };
    $("ie-ex-forma").onclick = function (ev) { var b = ev.target.closest("button"); if (!b) return; EX.forma = b.dataset.f; EX.pag = 0; exAtualiza(); };
    $("ie-ex-per").onclick = function (ev) { var b = ev.target.closest("button"); if (!b) return; EX.per = b.dataset.p; if (EX.per === "int" && !EX.de) { EX.ate = INFO.fim; EX.de = soma(INFO.fim, -364); } EX.pag = 0; exAtualiza(); };
    $("ie-ex-de").onchange = function () { if (dataOk(this.value)) { EX.de = this.value; EX.pag = 0; exAtualiza(); } };
    $("ie-ex-ate").onchange = function () { if (dataOk(this.value)) { EX.ate = this.value; EX.pag = 0; exAtualiza(); } };
    $("ie-ex-xlsx").onclick = function () { exExcel(); };
    $("ie-ex-csv").onclick = function () { exCsv(); };
    $("ie-ex-rel").onclick = function () { relatorio(); };
    $("ie-ex-corpo").onclick = function (ev) { var b = ev.target.closest("button[data-pg]"); if (!b) return; EX.pag += +b.dataset.pg; exTabela(); };
    // filtros: região, território, RPGA e município (listas dependentes entre si)
    ["reg", "ter", "rpga", "mun"].forEach(function (k) { $("ie-fx-" + k).onchange = fxAtualiza; });
    $("ie-fx-ativa").onchange = fxAtualiza;
    $("ie-fx-res").onclick = function (ev) {
      var b = ev.target.closest("button[data-a]"); if (!b) return;
      if (b.dataset.a === "todas") fxLista().forEach(function (e) { if (EX.sel.length < EX_MAX && EX.sel.indexOf(e.c) < 0) EX.sel.push(e.c); });
      else if (EX.sel.indexOf(b.dataset.a) < 0) { if (EX.sel.length >= EX_MAX) EX.sel.shift(); EX.sel.push(b.dataset.a); }
      exAtualiza(); fxAtualiza();
    };
    fxAtualiza();
    exAtualiza();
  }
  var FX = [["reg", "Região climática"], ["ter", "Território de identidade"], ["rpga", "RPGA"], ["mun", "Município"]];
  function fxValores() { var v = {}; FX.forEach(function (f) { v[f[0]] = document.getElementById("ie-fx-" + f[0]).value; }); return v; }
  function fxLista(ignora) {
    var v = fxValores(), ativa = document.getElementById("ie-fx-ativa").checked, corte = soma(INFO.fim, -365);
    return EST.filter(function (e) {
      if (ativa && e.fim < corte) return false;
      return FX.every(function (f) { return f[0] === ignora || !v[f[0]] || e[f[0]] === v[f[0]]; });
    }).sort(function (a, b) { return a.n.localeCompare(b.n, "pt-BR"); });   // mesma ordem da lista mostrada
  }
  function fxAtualiza() {
    var v = fxValores();
    FX.forEach(function (f) {   // cada lista mostra só as opções compatíveis com os outros filtros
      var el = document.getElementById("ie-fx-" + f[0]), ops = {};
      fxLista(f[0]).forEach(function (e) { if (e[f[0]]) ops[e[f[0]]] = (ops[e[f[0]]] || 0) + 1; });
      el.innerHTML = "<option value=''>" + f[1] + ": todos</option>" + Object.keys(ops).sort(function (a, b) { return a.localeCompare(b, "pt-BR"); })
        .map(function (o) { return "<option" + (o === v[f[0]] ? " selected" : "") + " value='" + esc(o) + "'>" + esc(o) + " (" + ops[o] + ")</option>"; }).join("");
    });
    v = fxValores();   // uma opção pode ter sumido ao refazer as listas
    var res = document.getElementById("ie-fx-res"), algum = FX.some(function (f) { return v[f[0]]; });
    if (!algum) { res.hidden = true; return; }
    var l = fxLista();
    res.hidden = false;
    res.innerHTML = "<div style='display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap'><span class='ie-rot'>" + l.length + " estaç" + (l.length === 1 ? "ão encontrada" : "ões encontradas") + "</span>" +
      (l.length ? "<button type='button' class='ie-bt' data-a='todas'>+ Adicionar " + (l.length > EX_MAX ? "as " + EX_MAX + " primeiras" : "todas") + "</button>" : "") + "</div>" +
      "<div class='ie-rolar' style='max-height:220px'><table><tbody>" + l.map(function (e) {
        var ja = EX.sel.indexOf(e.c) >= 0;
        return "<tr><td>" + esc(e.n) + "<br><span class='ie-nota'>" + esc(e.mun) + " · " + e.ini.slice(0, 4) + "–" + e.fim.slice(0, 4) + " · " + e.cob + "% dos dias</span></td>" +
          "<td class='n'>" + (ja ? "<span class='ie-nota'>adicionada</span>" : "<button type='button' class='ie-bt' data-a='" + esc(e.c) + "'>+ Adicionar</button>") + "</td></tr>";
      }).join("") + "</tbody></table></div>";
  }
  function exAdiciona(c, rola) {
    if (EX.sel.indexOf(c) < 0) { if (EX.sel.length >= EX_MAX) EX.sel.shift(); EX.sel.push(c); }
    exAtualiza();
    if (rola) document.getElementById("ie-ex").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function exIntervalo() {
    var es = EX.sel.map(function (c) { return POR[c]; }).filter(Boolean);
    if (!es.length) return null;
    var de = EX.per === "tudo" ? es.reduce(function (m, e) { return e.ini < m ? e.ini : m; }, "9999") : EX.de;
    var ate = EX.per === "tudo" ? es.reduce(function (m, e) { return e.fim > m ? e.fim : m; }, "0000") : EX.ate;
    if (EX.per === "ano") { ate = INFO.fim; de = soma(INFO.fim, -364); }
    if (EX.per === "10a") { ate = INFO.fim; de = (+INFO.fim.slice(0, 4) - 9) + "-01-01"; }
    if (de < INFO.inicio) de = INFO.inicio; if (ate > INFO.fim) ate = INFO.fim; if (de > ate) { var t = de; de = ate; ate = t; }
    if (EX.res === "mes") { de = de.slice(0, 7) + "-01"; }
    if (EX.res === "ano") { de = de.slice(0, 4) + "-01-01"; }
    return { de: de, ate: ate, es: es };
  }
  function exAtualiza() {
    var $ = function (i) { return document.getElementById(i); };
    $("ie-ex-n").textContent = EX.sel.length ? "(" + EX.sel.length + ")" : "";
    $("ie-ex-sel").innerHTML = EX.sel.length ? EX.sel.map(function (c, i) { var e = POR[c]; return "<span class='ie-chip' title='" + esc(e.n + " · " + e.mun) + "'><i style='background:" + EX_CORES[i % EX_CORES.length] + "'></i><span>" + esc(e.n) + "</span><button type='button' data-r='" + esc(c) + "' aria-label='Remover " + esc(e.n) + "'>×</button></span>"; }).join("") : "<span class='ie-nota'>Nenhuma estação escolhida.</span>";
    chips("ie-ex-res", [["dia", "Diária"], ["mes", "Mensal"], ["ano", "Anual"]], EX.res, "r");
    chips("ie-ex-forma", [["larga", "Uma coluna por estação"], ["longa", "Lista"]], EX.forma, "f");
    chips("ie-ex-per", [["tudo", "Série completa"], ["10a", "Últimos 10 anos"], ["ano", "Últimos 12 meses"], ["int", "Intervalo"]], EX.per, "p");
    $("ie-ex-datas").hidden = EX.per !== "int";
    if (EX.per === "int") { $("ie-ex-de").value = EX.de; $("ie-ex-ate").value = EX.ate; $("ie-ex-de").min = $("ie-ex-ate").min = INFO.inicio; $("ie-ex-de").max = $("ie-ex-ate").max = INFO.fim; }
    $("ie-ex-rel").disabled = EX.sel.length !== 1;
    $("ie-ex-dica").textContent = !EX.sel.length ? "Escolha uma estação para exportar." : EX.sel.length > 1 ? "Relatório pluviométrico: escolha só 1 estação." : "";
    $("ie-ex-rel").title = EX.sel.length === 1 ? "Relatório pluviométrico de " + POR[EX.sel[0]].n + " (anos do período escolhido)" : "Escolha uma única estação para gerar o relatório pluviométrico";
    if ($("ie-fx-res") && !$("ie-fx-res").hidden) fxAtualiza();
    exMonta();
  }

  // ---------------- relatório pluviométrico (uma estação, modelo SEIA melhorado) ----------------
  // Uma aba por ano: cabeçalho da estação, tabela dia × mês (mm) e, por mês: total, máxima, dia da máxima,
  // dias com chuva (≥ 1 mm), dias com dado, normal INMET e % da normal; mais o resumo anual.
  // Aba "Resumo" com o total de cada ano. Gerado com ExcelJS (permite formatação), carregado só quando usado.
  var EXCELJS_P = null;
  function relatorio() {
    var e = POR[EX.sel[0]]; if (!e) return;
    var b = document.getElementById("ie-ex-rel"), t0 = b.textContent; b.disabled = true; b.textContent = "Gerando…";
    var iv = exIntervalo(), a0 = Math.max(+iv.de.slice(0, 4), +e.ini.slice(0, 4)), a1 = Math.min(+iv.ate.slice(0, 4), +e.fim.slice(0, 4)), lista = [];
    for (var a = a0; a <= a1; a++) if (INFO.anos.indexOf(a) >= 0) lista.push(a);
    if (!lista.length) { b.disabled = false; b.textContent = t0; alert("Esta estação não tem dados no período escolhido. Use “Série completa”."); return; }
    (EXCELJS_P = EXCELJS_P || (window.ExcelJS ? Promise.resolve() : carregaScript("https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js")))
      .then(function () { return garanteAnos(lista); })
      .then(function () { return relMonta(e, lista); })
      .then(function (buf) {
        var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
        a.download = "relatorio_pluviometrico_" + e.c.replace(/[^\w-]+/g, "_") + "_" + lista[0] + "-" + lista[lista.length - 1] + ".xlsx";
        document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
      })
      .catch(function (er) { alert("Não foi possível gerar o relatório (" + er.message + ")."); })
      .then(function () { b.disabled = EX.sel.length !== 1; b.textContent = t0; });
  }
  function relMonta(e, anos) {
    var X = window.ExcelJS, wb = new X.Workbook(); wb.creator = "INEMA – Meteorologia"; wb.created = new Date();
    var AZUL = "FF0B4F8A", AZUL2 = "FFE8F0F8", CINZA = "FFF1F3F5", LINHA = "FFD7DEE6", MESC = ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"];
    var CH = [[1, null], [5, "FFE3F2DC"], [10, "FFC7E6B9"], [20, "FFA3D68E"], [30, "FF7CC36A"], [50, "FF9FD3EF"], [75, "FF6FB3E0"], [100, "FF3F8FCC"], [Infinity, "FF2166AC"]];
    function corChuva(v) { for (var i = 0; i < CH.length; i++) if (v < CH[i][0]) return CH[i][1]; return null; }
    var borda = { top: { style: "thin", color: { argb: LINHA } }, left: { style: "thin", color: { argb: LINHA } }, bottom: { style: "thin", color: { argb: LINHA } }, right: { style: "thin", color: { argb: LINHA } } };
    function cab(ws) {
      ws.mergeCells("A1:M1"); var c = ws.getCell("A1"); c.value = "Relatório Pluviométrico — " + e.n;
      c.font = { bold: true, size: 14, color: { argb: "FFFFFFFF" } }; c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: AZUL } }; c.alignment = { vertical: "middle" }; ws.getRow(1).height = 24;
      var cod = e.c; if (cod === e.n || cod.length > 20) { var mc = /([A-Z]{2}-[A-Z]{2}-\d+|\d{6,}[A-Z]?|A\d{3})\s*$/.exec(e.n); cod = mc ? mc[1] : "—"; }
      var info = [["Estação", e.n, "Código", cod, "Tipo", e.tipo], ["Município", e.mun + " – BA", "Território", e.ter || "", "Região climática", e.reg || ""],
                  ["RPGA", e.rpga || "", "Bacia", e.bac || "", "Bioma", (e.bio || "") + (e.semi ? " · Semiárido" : "")], ["Latitude", e.la, "Longitude", e.lo, "Série", dBR(e.ini) + " a " + dBR(e.fim)]];
      info.forEach(function (l, i) {
        var r = ws.getRow(2 + i);
        [[1, 2, 4], [5, 6, 8], [9, 10, 13]].forEach(function (p, k) {
          r.getCell(p[0]).value = l[k * 2]; r.getCell(p[0]).font = { bold: true, color: { argb: "FF5B6773" } };
          ws.mergeCells(2 + i, p[1], 2 + i, p[2]); r.getCell(p[1]).value = l[k * 2 + 1];
          if (typeof l[k * 2 + 1] === "number") r.getCell(p[1]).numFmt = "0.0000";
          r.getCell(p[1]).alignment = { horizontal: "left" };
        });
      });
    }
    var resumo = [], rs = wb.addWorksheet("Resumo", { views: [{ state: "frozen", ySplit: 7 }] });   // primeira aba
    anos.forEach(function (ano) {
      var ws = wb.addWorksheet(String(ano), { views: [{ state: "frozen", ySplit: 9, xSplit: 1 }], pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 1, paperSize: 9 } });
      ws.columns = [{ width: 24 }].concat(MESC.map(function () { return { width: 9 }; }));
      cab(ws);
      ws.mergeCells("A7:M7"); var t = ws.getCell("A7"); t.value = "Totais pluviométricos diários (mm) — " + ano;
      t.font = { bold: true, size: 12, color: { argb: AZUL } };
      ws.mergeCells("A8:M8"); ws.getCell("A8").value = "Cada valor é a chuva acumulada no dia, conforme registrada no SEIA. Célula vazia (cinza): dia sem dado. Fonte: SEIA/INEMA.";
      ws.getCell("A8").font = { italic: true, size: 9, color: { argb: "FF5B6773" } };
      var h = ws.getRow(9); h.values = ["DIA"].concat(MESC);
      h.eachCell(function (c) { c.font = { bold: true, color: { argb: "FFFFFFFF" } }; c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: AZUL } }; c.alignment = { horizontal: "center" }; c.border = borda; });
      var Y = ANOS[ano], arr = (Y && Y.est[e.c]) || [], ini = ano + "-01-01", porMes = MESC.map(function () { return { t: 0, n: 0, mx: null, dmx: null, ch: 0 }; });
      for (var d = 1; d <= 31; d++) {
        var r = ws.getRow(9 + d); r.getCell(1).value = d; r.getCell(1).alignment = { horizontal: "center" }; r.getCell(1).font = { bold: true }; r.getCell(1).border = borda;
        for (var m = 1; m <= 12; m++) {
          var c = r.getCell(m + 1); c.border = borda; c.alignment = { horizontal: "center" };
          if (d > diasNoMes(ano, m)) { c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFFFFF" } }; c.border = {}; continue; }
          var k = dias(ini, ano + "-" + ("0" + m).slice(-2) + "-" + ("0" + d).slice(-2)), v = k < arr.length ? arr[k] : null;
          if (v == null) { c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: CINZA } }; continue; }
          c.value = v; c.numFmt = "0.0"; var cor = corChuva(v); if (cor) c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: cor } };
          if (v >= 75) c.font = { color: { argb: "FFFFFFFF" }, bold: true };
          var pm = porMes[m - 1]; pm.t += v; pm.n++; if (v >= 1) pm.ch++; if (pm.mx == null || v > pm.mx) { pm.mx = v; pm.dmx = d; }
        }
      }
      var linhas = [["Total (mm)", function (p) { return p.n ? Math.round(p.t * 10) / 10 : null; }, "0.0"], ["Máxima diária (mm)", function (p) { return p.mx; }, "0.0"],
        ["Dia da máxima", function (p) { return p.mx ? p.dmx : null; }, "0"], ["Dias com chuva (≥ 1 mm)", function (p) { return p.n ? p.ch : null; }, "0"],
        ["Dias com dado", function (p, m) { return p.n + " / " + diasNoMes(ano, m); }, "@"],
        ["Normal INMET 1991–2020 (mm)", function (p, m) { return e.nm ? e.nm[m - 1] : null; }, "0.0"],
        ["% da normal", function (p, m) { return p.n >= 0.8 * diasNoMes(ano, m) && e.nm && e.nm[m - 1] ? Math.round(100 * p.t / (e.nm[m - 1] * p.n / diasNoMes(ano, m))) : null; }, "0\"%\""]];
      linhas.forEach(function (l, i) {
        var r = ws.getRow(42 + i); r.getCell(1).value = l[0]; r.getCell(1).font = { bold: true }; r.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: AZUL2 } }; r.getCell(1).border = borda;
        for (var m = 1; m <= 12; m++) { var c = r.getCell(m + 1), v = l[1](porMes[m - 1], m); c.value = v; c.numFmt = l[2]; c.alignment = { horizontal: "center" }; c.border = borda; c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: AZUL2 } }; if (i === 0) c.font = { bold: true }; }
      });
      var tot = porMes.reduce(function (s, p) { return s + p.t; }, 0), nd = porMes.reduce(function (s, p) { return s + p.n; }, 0), ch = porMes.reduce(function (s, p) { return s + p.ch; }, 0);
      var mx = null, dmx = null; porMes.forEach(function (p, i) { if (p.mx != null && (mx == null || p.mx > mx)) { mx = p.mx; dmx = ("0" + p.dmx).slice(-2) + "/" + ("0" + (i + 1)).slice(-2) + "/" + ano; } });
      var nAno = e.nm ? Math.round(e.nm.reduce(function (s, v) { return s + (v || 0); }, 0)) : null, dAno = (ano % 4 === 0 && (ano % 100 !== 0 || ano % 400 === 0)) ? 366 : 365;
      // normal só dos dias com dado: compara o total observado com o esperado para os mesmos dias
      var nDias = e.nm ? porMes.reduce(function (s, p, i) { return s + (e.nm[i] || 0) * p.n / diasNoMes(ano, i + 1); }, 0) : null, pAno = nd >= 0.8 * dAno && nDias ? Math.round(100 * tot / nDias) : null;
      ws.mergeCells("A50:M50"); var ra = ws.getCell("A50"); ra.value = "Resumo anual"; ra.font = { bold: true, size: 12, color: { argb: AZUL } };
      [["Total anual (mm)", nd ? Math.round(tot * 10) / 10 : "–"], ["Máxima diária (mm)", mx == null ? "–" : mx], ["Data da máxima", dmx || "–"], ["Dias com chuva (≥ 1 mm)", nd ? ch : "–"],
       ["Dias com dado", nd + " de " + dAno + " (" + Math.round(100 * nd / dAno) + "%)"], ["Normal anual INMET 1991–2020 (mm)", nAno == null ? "–" : nAno], ["% da normal (dias com dado)", pAno == null ? "– (menos de 80% dos dias com dado)" : pAno + "%"]]
        .forEach(function (l, i) { var r = ws.getRow(51 + i); r.getCell(1).value = l[0]; r.getCell(1).font = { bold: true }; ws.mergeCells(51 + i, 2, 51 + i, 4); r.getCell(2).value = l[1]; r.getCell(2).alignment = { horizontal: "left" }; });
      ws.getCell("A59").value = "Escala de cores (mm): <1 · 1–5 · 5–10 · 10–20 · 20–30 · 30–50 · 50–75 · 75–100 · ≥100"; ws.getCell("A59").font = { italic: true, size: 9, color: { argb: "FF5B6773" } };
      resumo.push([ano, nd ? Math.round(tot * 10) / 10 : null, mx, dmx, nd ? ch : null, nd, Math.round(100 * nd / dAno), nAno, pAno]);
    });
    // aba de resumo
    rs.columns = [{ width: 24 }, { width: 14 }, { width: 14 }, { width: 14 }, { width: 14 }, { width: 13 }, { width: 13 }, { width: 14 }, { width: 13 }, { width: 6 }, { width: 6 }, { width: 6 }, { width: 6 }];
    cab(rs);
    var hr = rs.getRow(7); hr.values = ["Ano", "Total (mm)", "Máx. diária (mm)", "Data da máxima", "Dias c/ chuva", "Dias c/ dado", "% dias c/ dado", "Normal (mm)", "% da normal"];
    hr.eachCell(function (c) { c.font = { bold: true, color: { argb: "FFFFFFFF" } }; c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: AZUL } }; c.alignment = { horizontal: "center", wrapText: true }; c.border = borda; });
    resumo.forEach(function (l, i) {
      var r = rs.getRow(8 + i); r.values = l;
      r.eachCell({ includeEmpty: true }, function (c, j) { if (j > 9) return; c.border = borda; c.alignment = { horizontal: "center" }; if (j === 2 || j === 3) c.numFmt = "0.0"; if (l[6] < 80) c.font = { color: { argb: "FF9A5B00" } }; });
    });
    var nr = 9 + resumo.length;
    rs.getCell("A" + nr).value = "Anos em laranja têm menos de 80% dos dias com dado: o total do ano fica subestimado e o % da normal não é calculado. O % da normal compara o total com a normal dos mesmos dias com dado (vale também para o ano corrente, ainda incompleto).";
    rs.getCell("A" + (nr + 1)).value = "Fonte: SEIA/INEMA (monitoramento hidrometeorológico). Períodos inconsistentes listados pela COTIC e valores fora do intervalo 0–400 mm/dia foram retirados.";
    rs.getCell("A" + (nr + 2)).value = "Normal: normal climatológica INMET 1991–2020, resultado de interpolação das normais das estações do INMET, lida no ponto da estação. Gerado em " + new Date().toLocaleString("pt-BR") + " no painel Chuva nas estações (INEMA – Meteorologia).";
    [nr, nr + 1, nr + 2].forEach(function (n) { rs.getCell("A" + n).font = { italic: true, size: 9, color: { argb: "FF5B6773" } }; });
    return wb.xlsx.writeBuffer();
  }
  var exVez = 0;
  function exMonta() {
    var corpo = document.getElementById("ie-ex-corpo"), iv = exIntervalo(), vez = ++exVez;
    document.getElementById("ie-ex-xlsx").disabled = document.getElementById("ie-ex-csv").disabled = true;
    EX.linhas = null;
    if (!iv) { corpo.innerHTML = "<div class='ie-vazio'><b>Escolha uma estação para começar.</b><br>Busque pelo nome ou município acima, clique numa estação no mapa e use “+ Estação selecionada no mapa”, ou adicione as estações do recorte atual.</div>"; return; }
    var prom;
    if (EX.res === "dia") {
      var anosL = []; for (var a = +iv.de.slice(0, 4); a <= +iv.ate.slice(0, 4); a++) if (INFO.anos.indexOf(a) >= 0 && !ANOS[a]) anosL.push(a);
      if (anosL.length) {
        var feitos = 0;
        corpo.innerHTML = "<div class='ie-vazio'>Carregando a chuva diária de " + anosL.length + " ano" + (anosL.length > 1 ? "s" : "") + "…<div class='ie-prog' style='margin:10px auto 0;max-width:320px'><i id='ie-ex-prog' style='width:0'></i></div></div>";
        prom = Promise.all(anosL.map(function (a) { return json(BASE + "diario/" + a + ".json").then(function (j) { ANOS[a] = j; feitos++; var p = document.getElementById("ie-ex-prog"); if (p) p.style.width = Math.round(100 * feitos / anosL.length) + "%"; }); }));
      } else prom = Promise.resolve();
    } else prom = garanteMensal();
    prom.then(function () { if (vez !== exVez) return; exCalcula(iv); exDesenha(iv); })
      .catch(function (e) { corpo.innerHTML = "<div class='ie-aviso'>Não foi possível carregar os dados (" + esc(e.message) + ").</div>"; });
  }
  // monta EX.linhas: [{t: rótulo de tempo, v: {codigo: [valor, dias com dado, dias no período]}}]
  function exCalcula(iv) {
    var L = [];
    if (EX.res === "dia") {
      var series = {}; iv.es.forEach(function (e) { series[e.c] = serie(e.c, iv.de, iv.ate); });
      var n = dias(iv.de, iv.ate) + 1;
      for (var i = 0; i < n; i++) { var v = {}; iv.es.forEach(function (e) { var x = series[e.c][i]; v[e.c] = [x, x == null ? 0 : 1, 1]; }); L.push({ t: soma(iv.de, i), v: v }); }
    } else {
      var m0 = +iv.de.slice(0, 4) * 12 + +iv.de.slice(5, 7) - 1, m1 = +iv.ate.slice(0, 4) * 12 + +iv.ate.slice(5, 7) - 1, porMes = {};
      iv.es.forEach(function (e) {
        var m = MENS.est[e.c]; if (!m) return; var b = +m[0].slice(0, 4) * 12 + +m[0].slice(5, 7) - 1;
        porMes[e.c] = function (t) { var k = t - b; return k >= 0 && k < m[1].length ? [m[1][k], m[2][k]] : [null, 0]; };
      });
      if (EX.res === "mes") {
        for (var t = m0; t <= m1; t++) {
          var a = Math.floor(t / 12), mm = t % 12 + 1, dm = diasNoMes(a, mm), vv = {};
          // normal só dos dias com dado (o total do mês também soma só esses dias)
          iv.es.forEach(function (e) { var r = porMes[e.c] ? porMes[e.c](t) : [null, 0]; vv[e.c] = [r[1] ? r[0] : null, r[1], dm, e.nm && e.nm[mm - 1] != null && r[1] ? Math.round(e.nm[mm - 1] * r[1] / dm * 10) / 10 : null]; });
          L.push({ t: a + "-" + ("0" + mm).slice(-2), v: vv });
        }
      } else {
        for (var y = Math.floor(m0 / 12); y <= Math.floor(m1 / 12); y++) {
          var va = {};
          iv.es.forEach(function (e) {
            // normal proporcional aos dias com dado de cada mês do intervalo (ano corrente ou "últimos 12 meses" incompletos)
            var s = 0, d = 0, nd = 0, tem = false, nn = 0, semN = !e.nm;
            for (var mm2 = 0; mm2 < 12; mm2++) { var tt = y * 12 + mm2; if (tt < m0 || tt > m1) continue; var dmes = diasNoMes(y, mm2 + 1); nd += dmes; var r = porMes[e.c] ? porMes[e.c](tt) : [null, 0]; if (r[1]) { s += r[0] || 0; d += r[1]; tem = true; if (e.nm && e.nm[mm2] != null) nn += e.nm[mm2] * r[1] / dmes; else semN = true; } }
            va[e.c] = [tem ? Math.round(s * 10) / 10 : null, d, nd, !semN && tem ? Math.round(nn) : null];
          });
          L.push({ t: String(y), v: va });
        }
      }
    }
    EX.linhas = L;
  }
  function exRotT(t) { return EX.res === "dia" ? dBR(t) : EX.res === "mes" ? MESES[+t.slice(5) - 1] + "/" + t.slice(0, 4) : t; }
  function exDesenha(iv) {
    var corpo = document.getElementById("ie-ex-corpo"), L = EX.linhas, es = iv.es;
    var nTot = 0, nDado = 0, soma1 = 0, mx = null, mxT = null, mxE = null;
    L.forEach(function (l) { es.forEach(function (e) { var v = l.v[e.c]; nTot += v[2]; nDado += v[1]; if (v[0] != null) { soma1 += v[0]; if (mx == null || v[0] > mx) { mx = v[0]; mxT = l.t; mxE = e; } } }); });
    var unid = EX.res === "dia" ? "dia" : EX.res === "mes" ? "mês" : "ano";
    var h = "<div class='ie-ex-res'>" +
      "<div><b>" + br(L.length) + "</b><span>" + (EX.res === "dia" ? "dias" : EX.res === "mes" ? "meses" : "anos") + " · " + dBR(iv.de) + " a " + dBR(iv.ate) + "</span></div>" +
      "<div><b>" + br(es.length) + "</b><span>estaç" + (es.length > 1 ? "ões" : "ão") + "</span></div>" +
      "<div><b>" + (nTot ? Math.round(100 * nDado / nTot) + "%" : "–") + "</b><span>dos dias com dado</span></div>" +
      "<div><b>" + (mx != null ? br(mx, 1) + " mm" : "–") + "</b><span>maior " + unid + (mxT ? ": " + exRotT(mxT) + (es.length > 1 ? " · " + esc(mxE.mun) : "") : "") + "</span></div>" +
      (es.length === 1 && EX.res !== "dia" ? "<div><b>" + br(soma1 / Math.max(1, L.filter(function (l) { return l.v[es[0].c][0] != null; }).length), 1) + " mm</b><span>média por " + unid + " com dado</span></div>" : "") +
      "</div>";
    h += "<div class='ie-ex-graf'>" + exGrafico(iv) + "</div>";
    h += "<div class='ie-ex-tab' id='ie-ex-tab'></div><div class='ie-ex-pe' id='ie-ex-pe'></div>";
    corpo.innerHTML = h;
    exTabela();
    document.getElementById("ie-ex-xlsx").disabled = document.getElementById("ie-ex-csv").disabled = false;
  }
  function exGrafico(iv) {
    var L = EX.linhas, es = iv.es.slice(0, EX_CORES.length), W = 1100, H = 220, pe = 46, pd = 10, pt = 12, pb = 26, n = L.length;
    if (!n) return "";
    var mx = 1; L.forEach(function (l) { es.forEach(function (e) { var v = l.v[e.c][0]; if (v != null && v > mx) mx = v; }); });
    var ticks = [0, mx / 2, mx].map(function (v) { return v; }), top = mx * 1.08;
    function x(i) { return pe + (W - pe - pd) * (n === 1 ? .5 : i / (n - 1)); } function y(v) { return pt + (H - pt - pb) * (1 - v / top); }
    var o = "<svg viewBox='0 0 " + W + " " + H + "' style='width:100%;height:auto' role='img' aria-label='Gráfico da série'>";
    ticks.forEach(function (v) { o += "<line x1='" + pe + "' x2='" + (W - pd) + "' y1='" + y(v) + "' y2='" + y(v) + "' stroke='#e3e8ee'/><text x='" + (pe - 6) + "' y='" + (y(v) + 4) + "' text-anchor='end'>" + br(v, v < 10 ? 1 : 0) + "</text>"; });
    var marcas = [], passo = Math.max(1, Math.ceil(n / 10));
    for (var i = 0; i < n; i += passo) marcas.push(i);
    marcas.forEach(function (i) { o += "<text x='" + x(i) + "' y='" + (H - 6) + "' text-anchor='middle'>" + exRotT(L[i].t).replace(/^\d\d\//, EX.res === "dia" ? "" : "$&") + "</text>"; });
    if (es.length === 1 && n <= 400) {   // uma estação: barras
      var bw = Math.max(.8, (W - pe - pd) / n * .8), e = es[0];
      L.forEach(function (l, i) { var v = l.v[e.c][0]; if (v == null) { o += "<rect x='" + (x(i) - bw / 2) + "' y='" + (y(0) - 2) + "' width='" + bw + "' height='2' fill='#f0a340'><title>" + exRotT(l.t) + ": sem dado</title></rect>"; return; } o += "<rect x='" + (x(i) - bw / 2) + "' y='" + y(v) + "' width='" + bw + "' height='" + Math.max(0, y(0) - y(v)) + "' fill='" + EX_CORES[0] + "' rx='1'><title>" + exRotT(l.t) + ": " + br(v, 1) + " mm</title></rect>"; });
      if (EX.res === "mes" && e.nm) o += "<polyline fill='none' stroke='#e4572e' stroke-width='1.6' stroke-dasharray='4 3' points='" + L.map(function (l, i) { return x(i) + "," + y(e.nm[+l.t.slice(5) - 1] || 0); }).join(" ") + "'/>";
    } else {
      es.forEach(function (e, k) {
        var seg = [], pts = [];
        L.forEach(function (l, i) { var v = l.v[e.c][0]; if (v == null) { if (pts.length) seg.push(pts); pts = []; } else pts.push(x(i).toFixed(1) + "," + y(v).toFixed(1)); });
        if (pts.length) seg.push(pts);
        seg.forEach(function (s) { o += s.length === 1 ? "<circle cx='" + s[0].split(",")[0] + "' cy='" + s[0].split(",")[1] + "' r='2' fill='" + EX_CORES[k] + "'/>" : "<polyline fill='none' stroke='" + EX_CORES[k] + "' stroke-width='1.6' stroke-linejoin='round' points='" + s.join(" ") + "'/>"; });
      });
    }
    o += "</svg>";
    var leg = es.length > 1 ? "<div class='ie-sel' style='margin-top:4px'>" + es.map(function (e, k) { return "<span class='ie-nota' style='display:inline-flex;align-items:center;gap:4px;margin-right:10px'><i style='width:14px;height:3px;background:" + EX_CORES[k] + ";display:inline-block'></i>" + esc(e.n) + "</span>"; }).join("") + (iv.es.length > EX_CORES.length ? "<span class='ie-nota'>(gráfico mostra as " + EX_CORES.length + " primeiras; a tabela tem todas)</span>" : "") + "</div>"
      : "<div class='ie-nota'>" + (EX.res === "mes" && es[0].nm ? "Linha tracejada: normal INMET 1991–2020, interpolada para o ponto da estação. " : "") + (n > 400 && es.length === 1 ? "Série longa: mostrada como linha. " : "Laranja: sem dado.") + "</div>";
    return o + leg;
  }
  // linhas da tabela no formato escolhido (usadas também na exportação)
  function exTabelaDados() {
    var es = exIntervalo().es, L = EX.linhas, cab, rows = [];
    var rot = EX.res === "dia" ? "data" : EX.res === "mes" ? "mes" : "ano";
    if (EX.forma === "larga") {
      cab = [rot].concat(es.map(function (e) { return e.n + " (mm)"; }));
      L.forEach(function (l) { rows.push([l.t].concat(es.map(function (e) { return l.v[e.c][0]; }))); });
    } else {
      cab = ["codigo", "estacao", "municipio", rot, "chuva_mm"].concat(EX.res === "dia" ? [] : ["dias_com_dado", "dias_no_periodo", "pct_dias", "normal_inmet_dias_com_dado_mm", "pct_normal"]);
      es.forEach(function (e) { L.forEach(function (l) {
        var v = l.v[e.c], r = [e.c, e.n, e.mun, l.t, v[0]];
        if (EX.res !== "dia") r.push(v[1], v[2], v[2] ? Math.round(100 * v[1] / v[2]) : null, v[3], v[0] != null && v[3] ? Math.round(100 * v[0] / v[3]) : null);
        rows.push(r);
      }); });
    }
    return { cab: cab, rows: rows };
  }
  function exTabela() {
    var d = exTabelaDados(), np = Math.max(1, Math.ceil(d.rows.length / EX_PAG));
    if (EX.pag < 0) EX.pag = 0; if (EX.pag >= np) EX.pag = np - 1;
    var ini = EX.pag * EX_PAG, pag = d.rows.slice(ini, ini + EX_PAG), numCol = function (j) { return EX.forma === "larga" ? j > 0 : j >= 4; };
    var h = "<table><thead><tr>" + d.cab.map(function (c, j) { return "<th" + (numCol(j) ? " style='text-align:right'" : "") + ">" + esc(c.replace(/_/g, " ")) + "</th>"; }).join("") + "</tr></thead><tbody>" +
      pag.map(function (r) { return "<tr>" + r.map(function (v, j) {
        if (j === (EX.forma === "larga" ? 0 : 3)) return "<td style='white-space:nowrap'>" + exRotT(v) + "</td>";
        if (!numCol(j)) return "<td>" + esc(v) + "</td>";
        return v == null ? "<td class='f'>—</td>" : "<td class='n'>" + br(v, typeof v === "number" && v % 1 ? 1 : 0) + "</td>";
      }).join("") + "</tr>"; }).join("") + "</tbody></table>";
    document.getElementById("ie-ex-tab").innerHTML = h;
    document.getElementById("ie-ex-pe").innerHTML = "<span>Linhas " + br(d.rows.length ? ini + 1 : 0) + "–" + br(Math.min(ini + EX_PAG, d.rows.length)) + " de " + br(d.rows.length) + "</span>" +
      "<span style='display:flex;gap:6px'><button type='button' class='ie-bt' data-pg='-" + EX.pag + "'" + (EX.pag ? "" : " disabled") + ">« início</button><button type='button' class='ie-bt' data-pg='-1'" + (EX.pag ? "" : " disabled") + ">‹ anterior</button>" +
      "<span style='align-self:center'>página " + (EX.pag + 1) + " de " + np + "</span><button type='button' class='ie-bt' data-pg='1'" + (EX.pag < np - 1 ? "" : " disabled") + ">próxima ›</button><button type='button' class='ie-bt' data-pg='" + (np - 1 - EX.pag) + "'" + (EX.pag < np - 1 ? "" : " disabled") + ">fim »</button></span>";
  }
  function exNomeArq(ext) {
    var iv = exIntervalo(), es = iv.es;
    var quem = es.length === 1 ? es[0].c.replace(/[^\w-]+/g, "_") : es.length + "_estacoes";
    return "chuva_" + { dia: "diaria", mes: "mensal", ano: "anual" }[EX.res] + "_" + quem + "_" + iv.de.slice(0, 7) + "_" + iv.ate.slice(0, 7) + "." + ext;
  }
  function exCsv() {
    var d = exTabelaDados();
    baixa(exNomeArq("csv"), [d.cab].concat(d.rows.map(function (r) { return r.map(function (v) { return typeof v === "number" ? String(v).replace(".", ",") : v; }); })));
  }
  var XLSX_P = null;
  function exExcel() {
    var b = document.getElementById("ie-ex-xlsx"), txt0 = b.textContent; b.disabled = true; b.textContent = "Gerando…";
    (XLSX_P = XLSX_P || (window.XLSX ? Promise.resolve() : carregaScript("https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js"))).then(function () {
      var X = window.XLSX, d = exTabelaDados(), iv = exIntervalo(), wb = X.utils.book_new();
      var dados = [d.cab].concat(d.rows.map(function (r) { return r.slice(); }));
      // datas como data do Excel (diária) — facilita filtros e gráficos
      var colT = EX.forma === "larga" ? 0 : 3;
      var ws = X.utils.aoa_to_sheet(dados);
      // número de série do Excel calculado em UTC (Date local pode cair no dia anterior por causa do fuso de 1899)
      if (EX.res === "dia") dados.forEach(function (r, i) { if (!i) return; var s = r[colT], ref = X.utils.encode_cell({ r: i, c: colT }); ws[ref] = { t: "n", v: (Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) - Date.UTC(1899, 11, 30)) / 864e5, z: "dd/mm/yyyy" }; });
      ws["!cols"] = d.cab.map(function (c, j) { return { wch: j === colT ? 12 : Math.min(42, Math.max(10, String(c).length + 2)) }; });
      ws["!freeze"] = { xSplit: EX.forma === "larga" ? 1 : 0, ySplit: 1 };
      ws["!autofilter"] = { ref: ws["!ref"] };
      X.utils.book_append_sheet(wb, ws, "Dados");
      var meta = [["codigo", "estacao", "tipo", "municipio", "territorio", "rpga", "regiao", "bacia", "bioma", "semiarido", "latitude", "longitude", "inicio", "fim", "dias_com_dado", "pct_dias_com_dado"]];
      iv.es.forEach(function (e) { meta.push([e.c, e.n, e.tipo, e.mun, e.ter, e.rpga, e.reg, e.bac, e.bio, e.semi ? "sim" : "não", e.la, e.lo, e.ini, e.fim, e.nd, e.cob]); });
      var wm = X.utils.aoa_to_sheet(meta); wm["!cols"] = meta[0].map(function (c, j) { return { wch: j === 1 ? 40 : 14 }; });
      X.utils.book_append_sheet(wb, wm, "Estações");
      var at = INFO.atualizado_seia || INFO.gerado_em;
      var notas = [["Chuva nas estações — INEMA / Meteorologia"], [""],
        ["Resolução", { dia: "diária", mes: "mensal", ano: "anual" }[EX.res]], ["Período", dBR(iv.de) + " a " + dBR(iv.ate)], ["Estações", iv.es.length],
        ["Fonte", "SEIA/INEMA — monitoramento hidrometeorológico (rede pluviométrica)"],
        ["Atualização dos dados", at ? dBR(at.slice(0, 10)) + " " + at.slice(11, 16) : ""], ["Gerado em", new Date().toLocaleString("pt-BR")], [""],
        ["Observações"],
        ["Células vazias: dia ou mês sem registro na estação."],
        ["Os períodos que a COTIC pediu para excluir e valores negativos ou acima de 400 mm/dia foram retirados."],
        ["Totais mensais e anuais somam apenas os dias com dado; confira as colunas de dias com dado (formato lista)."],
        ["Normal: normal climatológica INMET 1991–2020, resultado de interpolação das normais das estações do INMET, lida no ponto da estação."],
        ["Dados brutos, sem consistência completa: use com cautela."]];
      var wn = X.utils.aoa_to_sheet(notas); wn["!cols"] = [{ wch: 24 }, { wch: 80 }];
      X.utils.book_append_sheet(wb, wn, "Notas");
      X.writeFile(wb, exNomeArq("xlsx"), { compression: true });
    }).catch(function (e) { alert("Não foi possível gerar o Excel (" + e.message + "). Use o CSV."); })
      .then(function () { b.disabled = false; b.textContent = txt0; });
  }

  // ---------------- link da página ----------------
  function url() {
    try {
      var q = new URLSearchParams(location.search); ["n", "mes", "tri", "ano", "de", "ate", "estacao"].forEach(function (k) { q.delete(k); }); q.set("per", S.per); q.set("var", S.vr); q.set("vis", S.vis);
      if (S.per === "dias") q.set("n", S.n); if (S.per === "mes") q.set("mes", S.mes); if (S.per === "tri") q.set("tri", S.tri); if (S.per === "ano") q.set("ano", S.ano);
      if (S.per === "livre") { q.set("de", S.de); q.set("ate", S.ate); }
      if (S.est) q.set("estacao", S.est);
      if (S.perg) q.set("pergunta", S.perg); else if (S.perg === null) q.delete("pergunta");
      history.replaceState(null, "", location.pathname + "?" + q.toString() + location.hash);
    } catch (e) { /* ignora */ }
  }
})();
