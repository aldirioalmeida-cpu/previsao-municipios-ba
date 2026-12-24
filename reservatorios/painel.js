/* INEMA · Tempo e Clima — Reservatórios da Bahia: volume armazenado nos açudes do SAR/ANA e em Sobradinho, Itaparica e
   Pedra do Cavalo (ONS). Monta o painel dentro de <div id="inema-reserv"></div>.
   Dados: ramo dados-reservatorios (robô reservatorios/gerar_reservatorios.py): reservatorios/atual.json (situação de todos)
   e reservatorios/serie/<código>.json (série diária, lida só quando a ficha do reservatório é aberta).
   Leitura pelo comum/inema.js (INEMA.dados: info.json do ramo + commit no jsDelivr); sem o script comum, lê direto do ramo.
   Link direto: ?reservatorio=<código do SAR ou do ONS> (ex.: ?reservatorio=12129, ?reservatorio=SFSOBR).
   Teste local: window.INEMA_RES_BASE = pasta com reservatorios/atual.json (ex.: "/site_teste/reserv_dados/");
   window.INEMA_RES_CAMADAS = pasta com rpga.json e limite.json (padrão: estacoes/camadas/ do main). */
(function () {
  "use strict";
  var RAIZ = document.getElementById("inema-reserv");
  if (!RAIZ || RAIZ.getAttribute("data-montado")) return;
  RAIZ.setAttribute("data-montado", "1");
  var REPO = "aldirioalmeida-cpu/previsao-municipios-ba", CDN = "https://cdn.jsdelivr.net/gh/" + REPO;
  var BASE = CDN + "@main/";
  // arquivos do código (curvas dos operadores, referências): mesmo commit deste script
  var SRC = (document.currentScript && document.currentScript.src) || "";
  var CODE = window.INEMA_RES_CODIGO || (/reservatorios\/painel\.js/.test(SRC) ? SRC.replace(/reservatorios\/painel\.js.*$/, "") : BASE);
  var TESTE = window.INEMA_RES_BASE || null;
  var CAM = window.INEMA_RES_CAMADAS || (CDN + "@main/estacoes/camadas/");
  var RAMO = "dados-reservatorios";
  var RIOS_URL = "https://www.ba.gov.br/inema/tempo-e-clima/rios";
  var P = "#inema-reserv ";

  // ------------------------------------------------------------------ faixas e cores
  // escala seca→cheia do modo "Comparado ao histórico" do painel Rios; nunca as cores de situação do Rios (rosa/roxo = inundação)
  var FX = {
    mb: { n: "Muito baixo", r: "10% ou menos", c: "#b4471d", t: "#fff" },
    b: { n: "Baixo", r: "10% a 30%", c: "#e6a23c", t: "#17212b" },
    mod: { n: "Moderado", r: "30% a 50%", c: "#d9c64b", t: "#17212b" },
    med: { n: "Médio", r: "50% a 70%", c: "#5aae61", t: "#17212b" },
    a: { n: "Alto", r: "70% a 90%", c: "#2171b5", t: "#fff" },
    ch: { n: "Cheio", r: "90% ou mais", c: "#08306b", t: "#fff" },
    ac: { n: "Acima da capacidade", r: "acima de 100%", c: "#08306b", t: "#fff" }
  };
  var ORD_FX = ["ch", "a", "med", "mod", "b", "mb"];
  var SEM = { c: "#aeb8c2", t: "#17212b" };
  var VAR = [[-10, "#b4471d", "#fff", "caiu 10 p.p. ou mais"], [-3, "#e6a23c", "#17212b", "caiu de 3 a 10 p.p."], [3, "#dfe5eb", "#17212b", "variou menos de 3 p.p."],
    [10, "#6baed6", "#17212b", "subiu de 3 a 10 p.p."], [1e9, "#2171b5", "#fff", "subiu 10 p.p. ou mais"]];
  function corVar(pp) { if (pp == null) return SEM; for (var i = 0; i < VAR.length; i++) if (pp < VAR[i][0] || i === VAR.length - 1) return { c: VAR[i][1], t: VAR[i][2] }; return SEM; }
  function fxDe(p) { return p == null ? null : p <= 10 ? "mb" : p < 30 ? "b" : p < 50 ? "mod" : p < 70 ? "med" : p < 90 ? "a" : p <= 100 ? "ch" : "ac"; }

  // ------------------------------------------------------------------ estilos
  var CSS =
    "#inema-reserv{--az:#0b4f8a;--az2:#e8f1fa;--tx:#17212b;--tx2:#52606d;--ln:#dde3ea;--fd:#f4f7fa;--r:14px;--pvf:rgba(11,79,138,.14);--pvf2:rgba(11,79,138,.30);font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:var(--tx);font-size:15px;line-height:1.45;max-width:1440px;margin:0 auto}" +
    P + "*{box-sizing:border-box}" + P + ":focus-visible{outline:3px solid #0b2f55!important;outline-offset:2px!important;box-shadow:0 0 0 5px #fff!important}" +
    P + "button{font:inherit;cursor:pointer}" + P + "[hidden]{display:none!important}" + P + "a{color:var(--az)}" +
    P + ".rs-sr{position:absolute!important;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}" +
    P + ".rs-top{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:10px 20px;margin:0 0 14px}" +
    P + "h2{margin:0;color:var(--az);font-size:1.3em;line-height:1.15}" + P + ".rs-sub{font-size:.86em;color:var(--tx2);margin:4px 0 0}" +
    P + ".rs-at{display:inline-flex;align-items:center;gap:6px;font-size:.84em;color:var(--tx2);background:var(--fd);border:1px solid var(--ln);border-radius:999px;padding:5px 12px}" +
    P + ".rs-at i{width:8px;height:8px;border-radius:50%;background:#2e7d32;display:inline-block;flex:none}" +
    P + ".rs-at.pas{background:#fff6dd;border-color:#e3c46b;color:#5c4400}" + P + ".rs-at.pas i{background:#b8860b}" +
    P + ".rs-banner{background:#fff6dd;border:1px solid #e3c46b;color:#5c4400;border-radius:12px;padding:10px 14px;margin:0 0 12px;display:flex;gap:10px;align-items:flex-start}" +
    P + ".rs-banner b{color:#3d2e00}" +
    P + ".rs-sits{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px;margin:0 0 6px}" +
    P + ".rs-sit{text-align:left;background:#fff;border:1px solid var(--ln);border-radius:12px;padding:8px 10px;border-left:6px solid var(--c);min-height:64px;color:var(--tx)}" +
    P + ".rs-sit b{display:block;font-size:1.35em;line-height:1.1;font-variant-numeric:tabular-nums}" + P + ".rs-sit span{font-size:.82em;color:var(--tx2);display:block;line-height:1.2}" +
    P + ".rs-sit[aria-pressed=true]{background:var(--az2);border-color:var(--az);box-shadow:inset 0 0 0 1px var(--az)}" +
    P + ".rs-sit.sd{border-left-style:dashed}" +
    P + ".rs-capt{font-size:.8em;color:var(--tx2);margin:0 0 10px}" +
    P + ".rs-kpis{display:flex;flex-wrap:wrap;gap:6px 18px;margin:0 0 12px;font-size:.9em;color:var(--tx2)}" + P + ".rs-kpis b{color:var(--tx);font-variant-numeric:tabular-nums}" +
    P + ".rs-ctl{display:flex;flex-wrap:wrap;gap:8px 10px;align-items:center;margin:0 0 12px;padding:10px;background:var(--fd);border:1px solid var(--ln);border-radius:var(--r)}" +
    P + ".rs-ctl input[type=search]," + P + ".rs-ctl select{font:inherit;font-size:.92em;border:1px solid #9aa7b4;border-radius:10px;padding:6px 10px;min-height:38px;background:#fff;color:var(--tx);min-width:0}" +
    P + ".rs-ctl input[type=search]{flex:1 1 240px}" + P + ".rs-ctl select{max-width:300px}" +
    P + ".rs-lab{font-size:.84em;color:var(--tx2)}" +
    P + ".rs-seg{display:inline-flex;border:1px solid #9aa7b4;border-radius:10px;overflow:hidden;background:#fff;max-width:100%}" +
    P + ".rs-seg button{border:0;background:none;padding:6px 12px;min-height:36px;font-size:.88em;color:var(--tx);white-space:nowrap}" + P + ".rs-seg button+button{border-left:1px solid #c9d2db}" +
    P + ".rs-seg button[aria-pressed=true]{background:var(--az);color:#fff}" +
    P + ".rs-app{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:14px;align-items:stretch;margin:0 0 14px}" + P + ".rs-app>div{min-width:0}" +
    P + ".rs-card{background:#fff;border:1px solid var(--ln);border-radius:var(--r);box-shadow:0 1px 2px rgba(16,24,40,.05)}" +
    P + "#rs-map{height:640px;border-radius:var(--r);background:#e9eef3;z-index:0}" + P + ".leaflet-container{font:inherit}" +
    P + ".rs-pula{position:absolute;left:-9999px;top:0;z-index:1000;background:#fff;padding:6px 10px;border-radius:8px}" + P + ".rs-pula:focus{left:8px;top:8px}" +
    P + ".rs-ficha{padding:14px 16px;height:640px;overflow:auto}" +
    P + ".rs-ficha h3{margin:0;font-size:1.25em;line-height:1.2;color:var(--tx)}" + P + ".rs-meta{font-size:.84em;color:var(--tx2);margin:3px 0 8px}" +
    P + ".rs-selo{display:inline-block;margin:3px 0 0;padding:1px 7px;border-radius:6px;font-size:.76em;font-weight:600;background:#fff0dc;color:#7a3b00;border:1px solid #e8b878;white-space:normal}" + P + ".rs-selo.g5," + P + ".rs-selo.g4{background:#8a1c12;color:#fff;border-color:#8a1c12}" + P + ".rs-selo.g3{background:#fbe0d8;color:#7a1f10;border-color:#d98b78}" + P + ".rs-selo.g1{background:#f4f6f8;color:#3d4852;border-color:#c3ccd4}" + P + ".rs-ficha .rs-selo{font-size:.84em;padding:3px 9px;margin:0 4px 4px 0}" + P + "td .rs-selo{display:table}" +
    P + ".rs-selos{border-left:4px solid #b4500f;background:#fff6ec;border-radius:8px;padding:10px 14px;margin:0 0 12px;font-size:.93em}" + P + ".rs-selos ul{margin:4px 0;padding-left:18px}" + P + ".rs-selos button{font:inherit;border:0;background:none;padding:0;color:var(--az,#0b4f8a);text-decoration:underline;cursor:pointer}" +
    P + ".rs-badge{display:inline-flex;align-items:center;gap:6px;padding:3px 10px;border-radius:999px;font-size:.8em;font-weight:600;margin:0 4px 4px 0}" +
    P + ".rs-num{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:8px 0}" +
    P + ".rs-num div{background:var(--fd);border-radius:10px;padding:6px 9px}" + P + ".rs-num b{display:block;font-size:1.08em;font-variant-numeric:tabular-nums;white-space:nowrap}" + P + ".rs-num span{font-size:.76em;color:var(--tx2);display:block;line-height:1.25}" + P + ".rs-num b span.st{display:inline;font-size:1em;color:inherit}" +
    P + ".rs-frase{font-size:.9em;margin:6px 0}" +
    P + ".rs-gctl{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;margin:8px 0 4px;font-size:.88em}" + P + ".rs-gctl label{display:inline-flex;align-items:center;gap:5px;cursor:pointer}" +
    P + ".rs-gctl input{width:18px;height:18px;accent-color:var(--az)}" +
    P + ".rs-svgw>svg{display:block;width:100%;height:auto;touch-action:pan-y}" + P + ".rs-graf svg.rs-am{display:inline-block;width:24px;height:10px;vertical-align:-1px;margin-right:5px}" + P + ".rs-svgw>svg:focus-visible{outline:3px solid #0b2f55;outline-offset:2px}" +
    P + ".rs-svgw{position:relative}" +
    P + ".rs-dica{position:absolute;z-index:5;pointer-events:none;background:#fff;border:1px solid #9aa7b4;border-radius:8px;padding:6px 9px;font-size:.82em;line-height:1.4;box-shadow:0 2px 10px rgba(16,24,40,.18);white-space:nowrap;color:var(--tx);font-variant-numeric:tabular-nums}" +
    P + ".rs-dica b{display:block;color:var(--tx)}" + P + ".rs-dica small{color:var(--tx2)}" +
    P + ".rs-gbar{display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center;margin:6px 0 0}" +
    P + ".rs-gacoes{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 4px}" + P + ".rs-gctl .rs-lab{margin-right:-4px}" +
    P + ".rs-leit{background:var(--fd);border-radius:8px;padding:5px 9px;font-size:.84em;line-height:1.4;margin:4px 0 0;font-variant-numeric:tabular-nums;min-height:2.6em}" + P + ".rs-leit b{color:var(--tx)}" +
    "html:has(dialog.rs-dlg[open]){overflow:hidden}" + "@media (max-width:600px){" + P + ".rs-dlg-xt{display:none}" + P + ".rs-dlg-h h3{font-size:1em}" + P + ".rs-dlg-c{padding:10px}}" +
    P + ".rs-ibt,.rs-ibt.inema-bt-dl{border:1px solid #9aa7b4!important;background:#fff!important;color:var(--tx)!important;border-radius:10px!important;min-height:36px;padding:5px 12px!important;font-size:14px!important;font-weight:600!important;white-space:nowrap}" + P + ".rs-ibt:hover{background:var(--fd)}" +
    P + ".rs-refs{font-size:.8em;color:var(--tx2);margin:6px 0 0;display:flex;flex-wrap:wrap;gap:2px 14px}" + P + ".rs-refs b{flex:1 1 100%;color:var(--tx)}" +
    P + ".rs-refs i{display:inline-block;width:20px;height:0;vertical-align:3px;margin-right:5px}" +
    P + "dialog.rs-dlg{border:0;border-radius:14px;padding:0;width:min(1440px,96vw);max-width:96vw;max-height:94vh;box-shadow:0 12px 40px rgba(0,0,0,.35);color:var(--tx)}" +
    P + "dialog.rs-dlg::backdrop{background:rgba(23,33,43,.6)}" + P + ".rs-dlg-c{padding:12px 18px 16px;max-height:94vh;overflow:auto}" +
    P + ".rs-dlg-h{display:flex;gap:10px;align-items:center;justify-content:space-between;position:sticky;top:-12px;background:#fff;padding:4px 0;z-index:6}" + P + ".rs-dlg-h h3{margin:0;font-size:1.15em}" + P + ".rs-leg-g{font-size:.8em;color:var(--tx2);margin:4px 0 0;display:flex;flex-wrap:wrap;gap:2px 12px}" +
    P + ".rs-leg-g i{display:inline-block;width:18px;height:10px;vertical-align:-1px;margin-right:4px;border-radius:2px}" +
    P + ".rs-prev{background:var(--fd);border-radius:10px;padding:8px 10px;font-size:.88em;margin:8px 0}" + P + ".rs-prev b{color:var(--tx)}" +
    P + ".rs-prev table{border-collapse:collapse;margin:6px 0 0;font-size:.95em}" + P + ".rs-prev td," + P + ".rs-prev th{padding:2px 8px 2px 0;text-align:left;font-variant-numeric:tabular-nums}" +
    P + ".rs-chuva{border:1px solid var(--ln);border-radius:10px;padding:8px 10px;font-size:.88em;margin:8px 0}" +
    P + ".rs-cal{display:flex;gap:2px;align-items:flex-end;height:46px;margin:6px 0 2px}" + P + ".rs-cal span{flex:1;background:#c6dbef;border-radius:2px 2px 0 0;position:relative}" + P + ".rs-cal span.on{background:#2171b5}" + P + ".rs-cal span.at{outline:2px solid #17212b;outline-offset:1px}" +
    P + ".rs-calm{display:flex;gap:2px;font-size:.72em;color:var(--tx2)}" + P + ".rs-calm span{flex:1;text-align:center}" +
    P + ".rs-acoes{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 0}" +
    P + ".rs-btn{border:1px solid #9aa7b4;background:#fff;color:var(--tx);border-radius:10px;padding:6px 12px;min-height:38px;font-size:.88em;display:inline-flex;align-items:center;gap:6px;text-decoration:none}" +
    P + ".rs-btn:hover{background:var(--fd)}" +
    P + ".rs-nota{font-size:.8em;color:var(--tx2);margin:6px 0 0}" +
    P + ".rs-vazio{color:var(--tx2);display:flex;flex-direction:column;justify-content:center;height:100%;text-align:center;padding:20px}" + P + ".rs-vazio b{color:var(--tx);font-size:1.1em}" +
    P + ".rs-exp{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid var(--ln)}" + P + ".rs-exp .rs-cnt{font-weight:700;margin-right:auto}" +
    P + ".rs-tabw{max-height:620px;overflow:auto;border-radius:0 0 var(--r) var(--r)}" +
    P + "table.rs-t{width:100%;border-collapse:collapse;font-size:.86em}" + P + ".rs-t th," + P + ".rs-t td{padding:7px 8px;border-bottom:1px solid #edf1f5;text-align:left;white-space:nowrap}" +
    P + ".rs-t thead th{position:sticky;top:0;background:var(--fd);z-index:2}" + P + ".rs-t th button{background:none;border:0;padding:0;font-weight:700;color:var(--tx);text-align:left}" +
    P + ".rs-t td.n{text-align:right;font-variant-numeric:tabular-nums}" + P + ".rs-t tbody tr:hover{background:#f6f9fc}" + P + ".rs-t tr.sel{background:var(--az2)}" +
    P + ".rs-t tr.velho td{color:#5f6b78}" + P + ".rs-t tr.grp td{background:#eef2f6;font-weight:700;color:var(--tx);white-space:normal}" +
    P + ".rs-t .nm{font:inherit;font-weight:700;color:var(--az);background:none;border:0;padding:0;text-align:left;text-decoration:underline;text-underline-offset:2px;white-space:normal}" +
    P + ".rs-t .mun{display:none;font-size:.86em;color:var(--tx2);font-weight:400}" +
    P + ".rs-bar{display:inline-block;width:64px;height:10px;border:1px solid #6b7785;border-radius:3px;vertical-align:-1px;position:relative;background:#fff;margin-right:6px;overflow:hidden}" +
    P + ".rs-bar i{position:absolute;left:0;top:0;bottom:0}" + P + ".rs-bar.def i{background-image:repeating-linear-gradient(45deg,rgba(255,255,255,.6) 0 2px,transparent 2px 5px)}" +
    P + ".rs-tot{margin:14px 0 0}" + P + ".rs-tot table{width:100%}" +
    P + "details.rs-sobre{background:var(--fd);border:1px solid var(--ln);border-radius:var(--r);padding:10px 16px;margin:14px 0}" + P + "details.rs-sobre summary{cursor:pointer;font-weight:700;color:var(--az)}" +
    P + "details.rs-sobre li{margin:4px 0}" + P + "details.rs-sobre table{border-collapse:collapse;font-size:.85em;margin:6px 0}" + P + "details.rs-sobre td," + P + "details.rs-sobre th{border:1px solid var(--ln);padding:3px 7px;text-align:left}" +
    P + "details.rs-dados{margin:6px 0}" + P + "details.rs-dados summary{cursor:pointer;color:var(--az);font-size:.88em}" + P + "details.rs-dados table{border-collapse:collapse;font-size:.82em;margin:6px 0}" + P + "details.rs-dados td," + P + "details.rs-dados th{border-bottom:1px solid var(--ln);padding:2px 8px;text-align:right}" + P + "details.rs-dados td:first-child," + P + "details.rs-dados th:first-child{text-align:left}" +
    // marcadores "tanque": quadrado preenchido até a % de volume; tamanho = capacidade
    P + ".rs-mk{position:relative;width:100%;height:100%;border:1.3px solid #17212b;border-radius:4px;background:#fff;overflow:hidden;cursor:pointer}" +
    P + ".rs-mk i{position:absolute;left:0;right:0;bottom:0}" +
    P + ".rs-mk.def i{background-image:repeating-linear-gradient(45deg,rgba(255,255,255,.6) 0 3px,transparent 3px 6px)}" +
    P + ".rs-mk.par{background:repeating-linear-gradient(45deg,#eef1f4 0 3px,#aeb8c2 3px 5px);border-style:dashed}" + P + ".rs-mk.par i{display:none}" +
    P + ".rs-mk.ons{border-width:2.4px;border-radius:2px}" +
    P + ".rs-ico.sel .rs-mk{box-shadow:0 0 0 3px #fff,0 0 0 6px #0b4f8a}" + P + ".rs-ico.fora{opacity:.22}" +
    P + ".leaflet-marker-icon.rs-ico:focus-visible{outline:3px solid #0b2f55!important;outline-offset:4px}" +
    P + ".rs-rot{background:rgba(255,255,255,.92);border:0;box-shadow:0 1px 3px rgba(0,0,0,.3);font-size:12px;font-weight:600;padding:1px 6px;color:#17212b}" + P + ".rs-rot:before{display:none}" +
    P + ".leaflet-control.rs-leg{background:rgba(255,255,255,.95);border-radius:10px;padding:6px 10px;font-size:12px;line-height:1.55;box-shadow:0 1px 5px rgba(0,0,0,.25);max-width:250px}" +
    P + ".rs-leg button{all:unset;cursor:pointer;font-weight:700;display:flex;justify-content:space-between;gap:8px;width:100%}" + P + ".rs-leg button:focus-visible{outline:2px solid #0b2f55}" +
    P + ".rs-leg.min .rs-leg-c{display:none}" + P + ".rs-leg i{display:inline-block;width:12px;height:12px;margin-right:6px;vertical-align:-2px;border:1px solid rgba(0,0,0,.45)}" +
    P + ".rs-leg small{display:block;color:var(--tx2);line-height:1.35;margin-top:4px}" +
    "@media (max-width:1100px){" + P + ".rs-sits{grid-template-columns:repeat(4,minmax(0,1fr))}}" +
    "@media (max-width:900px){" + P + ".rs-app{grid-template-columns:minmax(0,1fr)}" + P + "#rs-map{height:58vh;min-height:340px}" + P + ".rs-ficha{height:auto}" + P + ".rs-sits{grid-template-columns:repeat(2,minmax(0,1fr))}" +
    P + ".rs-ctl select{max-width:none;flex:1 1 100%}" + P + ".rs-num{grid-template-columns:repeat(2,minmax(0,1fr))}}" +
    "@media (max-width:600px){" + P + ".rs-t .c-rio," + P + ".rs-t .c-mun," + P + ".rs-t .c-rpga," + P + ".rs-t .c-hm3," + P + ".rs-t .c-v7," + P + ".rs-t .c-md," + P + ".rs-t .c-cota," + P + ".rs-t .c-prev{display:none}" +
    P + ".rs-t .mun{display:block}" + P + ".rs-t td{white-space:normal}" + P + ".rs-t td.n{white-space:nowrap}" + P + ".rs-t th," + P + ".rs-t td{padding:7px 5px}" + P + ".rs-bar{width:36px}" + P + ".rs-seg{display:flex;width:100%}" + P + ".rs-seg button{flex:1 1 0;padding:6px 4px;white-space:normal}" + P + ".rs-tabw{max-height:none}}" +
    "@media (pointer:coarse){" + P + ".leaflet-container.leaflet-touch-drag{touch-action:pan-y!important}" + P + ".rs-t th button{min-height:44px}" + P + ".rs-t td:first-child{padding:11px 8px}" + P + ".leaflet-touch .leaflet-bar a{width:44px;height:44px;line-height:44px}}" +
    "@media (prefers-reduced-motion:reduce){" + P + "*{transition:none!important;animation:none!important}}";
  var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);

  // ------------------------------------------------------------------ utilidades
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function nf(v, d) { return v == null || isNaN(v) ? "–" : (+v).toLocaleString("pt-BR", { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  function pp(v) { return v == null ? "–" : (v > 0 ? "+" : v < 0 ? "−" : "") + nf(Math.abs(v), 1) + " p.p."; }
  function seta(v) { return v == null ? "" : v >= 1 ? " <span class='st' aria-label='subiu'>↑</span>" : v <= -1 ? " <span class='st' aria-label='caiu'>↓</span>" : " <span class='st' aria-label='estável'>→</span>"; }
  function hm3(v) { return v == null ? "–" : nf(v, Math.abs(v) >= 100 ? 0 : 1); }
  function json(u) { return fetch(u, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status + " em " + u.split("/").pop()); return r.json(); }); }
  // reserva sem o script comum: os dados ficam no ramo do robô (não no main)
  function dadosJ(ramo, arq) {
    if (TESTE) return json(TESTE + arq + "?t=" + Date.now());
    return window.INEMA ? INEMA.dados(ramo, arq) : json(BASE.replace("@main/", "@" + ramo + "/") + arq);
  }
  function carregaScript(u) { return new Promise(function (ok, erro) { var s = document.createElement("script"); s.src = u; s.onload = ok; s.onerror = function () { erro(new Error("não carregou " + u)); }; document.head.appendChild(s); }); }
  function carregaCss(u) { var l = document.createElement("link"); l.rel = "stylesheet"; l.href = u; document.head.appendChild(l); }
  var MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  var MESL = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  function dt(s) { return new Date(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10))); }
  function iso(d) { return d.toISOString().slice(0, 10); }
  function dBR(s) { return s ? s.slice(8, 10) + "/" + s.slice(5, 7) : "–"; }
  function dBRa(s) { return s ? s.slice(8, 10) + "/" + s.slice(5, 7) + "/" + s.slice(0, 4) : "–"; }
  var FMT = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Bahia", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  function dh(d) { return FMT.format(d).replace(",", " às"); }
  function dias(n) { return n + (n === 1 ? " dia" : " dias"); }
  function anun(t) { var dl = document.getElementById("rs-dlg"), a = dl && dl.open ? document.getElementById("rs-anun-d") : document.getElementById("rs-anun"); if (a) { a.textContent = ""; setTimeout(function () { a.textContent = t; }, 50); } }
  function norm(s) { return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); }
  function rpgaCurta(n) { return String(n || "").replace(/^RPGA d[aeo]s? /, ""); }

  // ------------------------------------------------------------------ estado
  var D = null, R = [], IDX = {}, SER = {}, mapa = null, MARC = {}, LEG = null;
  var S = { q: "", rpga: "", fx: "", cor: "vol", sel: null, per: "12m", faixa: true, anos: true, refs: true, un: "pct", ord: "pct", desc: false };
  var PREV_OK = true;   // previsão só se a rodada tiver até 2 dias

  function pctPrin(x) { return x.u ? x.u.pct : null; }
  function velho(x) { return x.est !== "atual"; }
  function grupo(x) { return x.fonte === "ONS" ? "ons" : "sar"; }

  // ------------------------------------------------------------------ esqueleto
  function monta() {
    RAIZ.innerHTML =
      "<div class='rs-top'><div><h2>Reservatórios da Bahia — volume armazenado</h2>" +
      "<p class='rs-sub'>Açudes e barragens monitorados pela ANA (SAR) e pelo ONS · <a href='#rs-sobre' id='rs-como'>Como ler este painel</a></p></div>" +
      "<span class='rs-at' id='rs-at' role='status'><i></i>Carregando…</span></div>" +
      "<div id='rs-banner'></div>" +
      "<div class='rs-sits' id='rs-sits' role='group' aria-label='Açudes do SAR por faixa de volume (clique para filtrar)'></div>" +
      "<p class='rs-capt'>Contagem dos açudes do SAR/ANA com leitura nos últimos 7 dias, por faixa de volume em % da capacidade de referência (o volume máximo operacional pela curva do operador, quando há; senão, a capacidade do SAR). Sobradinho, Itaparica e Pedra do Cavalo (ONS, % do volume útil) ficam à parte.</p>" +
      "<div class='rs-kpis' id='rs-kpis'></div>" +
      "<div class='rs-selos' id='rs-selos' hidden></div>" +
      "<div class='rs-ctl'><label class='rs-sr' for='rs-q'>Buscar reservatório, rio ou município</label><input type='search' id='rs-q' placeholder='Buscar reservatório, rio ou município'>" +
      "<label class='rs-sr' for='rs-rpga'>RPGA</label><select id='rs-rpga'><option value=''>Todas as RPGA</option></select>" +
      "<span class='rs-lab' id='rs-corl'>Cor no mapa</span><span class='rs-seg' id='rs-cor' role='group' aria-labelledby='rs-corl'>" +
      "<button type='button' data-c='vol' aria-pressed='true'>Volume (%)</button><button type='button' data-c='v30' aria-pressed='false'>Variação em 30 dias</button><button type='button' data-c='prev' aria-pressed='false'>Previsão (3 meses)</button></span></div>" +
      "<div class='rs-app'><div class='rs-card' style='position:relative'><a href='#rs-tabela' class='rs-pula'>Pular o mapa e ir para a tabela</a>" +
      "<div id='rs-map' role='region' aria-label='Mapa dos reservatórios. A tabela abaixo traz as mesmas informações.'></div></div>" +
      "<div class='rs-card rs-ficha' id='rs-ficha'></div></div>" +
      "<div class='rs-sr' id='rs-anun' aria-live='polite'></div>" +
      "<div class='rs-card' id='rs-tabela' tabindex='-1'><div class='rs-exp'><span class='rs-cnt' id='rs-cnt'></span>" +
      "<button type='button' class='rs-btn' id='rs-limpa' hidden>Limpar filtros</button><span class='rs-lab'>Baixar dados:</span>" +
      "<button type='button' class='rs-btn' id='rs-csv'>⤓ CSV da tabela</button><button type='button' class='rs-btn' id='rs-mpng'>⤓ Mapa (PNG)</button></div><div class='rs-tabw' id='rs-tabw'></div>" +
      "<p class='rs-nota' style='padding:0 12px 10px'>Volume: nos açudes do SAR/ANA, % da capacidade de referência (o volume máximo operacional pela curva do operador, quando há; senão, a capacidade total do SAR); % do volume útil nos reservatórios do ONS. " +
      "Linhas em cinza: sem leitura nos últimos 7 dias (o valor é a última leitura disponível e não entra nas contagens por faixa). " +
      "p.p. = pontos percentuais. <abbr title='hectômetro cúbico = 1 bilhão de litros'>hm³</abbr> = hectômetro cúbico (1 bilhão de litros).</p></div>" +
      "<div class='rs-card rs-tot' id='rs-tot'></div>" +
      "<details class='rs-sobre' id='rs-sobre'><summary>Sobre os dados, as faixas e a faixa provável</summary><div id='rs-sobre-c'></div></details>";
    fichaVazia();
  }

  function fichaVazia() {
    document.getElementById("rs-ficha").innerHTML = "<div class='rs-vazio'><b>Escolha um reservatório</b><span>Clique num marcador do mapa ou num nome da tabela para ver o volume, a cota, a comparação com anos anteriores e, quando houver, a faixa provável para os próximos meses.</span></div>";
  }

  // ------------------------------------------------------------------ topo: selo, aviso, cartões, indicadores
  function topo() {
    var ger = new Date(D.gerado_em), idadeH = (Date.now() - ger) / 36e5, f = D.fontes || {};
    var sar = f.sar || {}, ons = f.ons || {};
    PREV_OK = idadeH <= 48;
    var at = document.getElementById("rs-at");
    at.className = "rs-at" + (idadeH > 36 ? " pas" : "");
    at.innerHTML = "<i></i>SAR/ANA: leituras até " + dBR(sar.ultima_leitura) + " · ONS: " + dBR(ons.ultima_leitura) + " · atualizado em " + dh(ger);
    var b = [];
    if (idadeH > 36) b.push("<b>Dados parados desde " + dh(ger) + ".</b> O robô que lê o SAR/ANA e o ONS não atualiza há " + dias(Math.floor(idadeH / 24)) +
      ". Os volumes abaixo podem não refletir a situação atual. <a href='https://www.ana.gov.br/sar/' target='_blank' rel='noopener'>Ver no SAR/ANA ↗</a>");
    if (sar.api_erro && (!sar.api_ok || sar.api_erro.slice(0, 16) > sar.api_ok.slice(0, 16)))
      b.push("A ANA não respondeu na última consulta (" + esc(sar.api_erro.slice(8, 10) + "/" + sar.api_erro.slice(5, 7) + " " + sar.api_erro.slice(11, 16)) + "). Os volumes do SAR são os da última consulta que deu certo.");
    if (ons.erro && ons.ok && ons.erro.slice(0, 16) > ons.ok.slice(0, 16)) b.push("O ONS não respondeu na última consulta. Sobradinho, Itaparica e Pedra do Cavalo mostram a última leitura obtida.");
    document.getElementById("rs-banner").innerHTML = b.map(function (t) { return "<div class='rs-banner' role='status'><span aria-hidden='true'>⚠</span><div>" + t + "</div></div>"; }).join("");

    var sarR = R.filter(function (x) { return x.fonte === "SAR"; });
    var cont = {}; ORD_FX.forEach(function (k) { cont[k] = 0; }); var sd = 0;
    sarR.forEach(function (x) { if (velho(x) || !x.u) { sd++; return; } var k = x.fx === "ac" ? "ch" : x.fx; cont[k]++; });
    document.getElementById("rs-sits").innerHTML = ORD_FX.map(function (k) {
      return "<button type='button' class='rs-sit' data-fx='" + k + "' style='--c:" + FX[k].c + "' aria-pressed='" + (S.fx === k) + "'><b>" + cont[k] + "</b><span>" + FX[k].r + " · " + FX[k].n.toLowerCase() + "</span></button>";
    }).join("") + "<button type='button' class='rs-sit sd' data-fx='sd' style='--c:" + SEM.c + "' aria-pressed='" + (S.fx === "sd") + "'><b>" + sd + "</b><span>Sem leitura há mais de 7 dias</span></button>";

    var t = D.totais.estado, k = [];
    k.push("<span><b>" + R.length + "</b> reservatórios (" + sarR.length + " do SAR, " + (R.length - sarR.length) + " do ONS)</span>");
    k.push("<span><b>" + R.filter(function (x) { return x.est === "atual"; }).length + "</b> com leitura nos últimos 7 dias</span>");
    if (t && t.pct != null) k.push("<span>Açudes do SAR, somados: <b>" + nf(t.pct, 0) + "%</b> da capacidade (" + hm3(t.vol) + " de " + hm3(t.cap) + " <abbr title='hectômetro cúbico = 1 bilhão de litros'>hm³</abbr>" +
      (t.pct30 != null ? "; há 30 dias, " + nf(t.pct30, 0) + "%" : "") + ")</span>");
    R.filter(function (x) { return x.fonte === "ONS" && x.u; }).forEach(function (x) {
      k.push("<span><b>" + esc(x.nome.replace(/ \(.*\)/, "")) + "</b> " + nf(x.u.pct, 0) + "% do volume útil" + (x.v30 && x.v30.pp != null ? seta(x.v30.pp) + " " + pp(x.v30.pp).replace(" p.p.", "") + " p.p. em 30 dias" : "") + "</span>");
    });
    document.getElementById("rs-kpis").innerHTML = k.join("");
  }

  // ------------------------------------------------------------------ selo: abaixo da cota mínima operacional ou de uma cota de alerta (referencias.json)
  function seloCota(x) {   // {g: gravidade, t: texto curto, r: referência, d: cota lida menos a referência, em m}
    var rf = REFS[x.cod], c = x.u && x.u.cota; if (!rf || !rf.refs || c == null || velho(x)) return null;
    var ac = function (k) { return rf.refs.filter(function (r) { return r.k === k && r.cota != null; })[0]; }, m = ac("cmin"), out = null;
    if (m && c < m.cota) return { g: 5, t: "Abaixo da cota mínima", r: m, d: c - m.cota };
    [["a3", 4, "Abaixo do Alerta 3"], ["a2", 3, "Abaixo do Alerta 2"], ["a1", 2, "Abaixo do Alerta 1"], ["ana", 2, "Abaixo da cota de alerta (ANA)"]].some(function (q) { var r = ac(q[0]); if (r && c < r.cota) { out = { g: q[1], t: q[2], r: r, d: c - r.cota }; return true; } return false; });
    if (out) return out;
    var a = ac("a1") || ac("ana") || m; if (a && c - a.cota <= .2 && x.v30 && x.v30.pp < 0) return { g: 1, t: "Perto " + (a.k === "cmin" ? "da cota mínima" : "da cota de alerta"), r: a, d: c - a.cota };
    return null;
  }
  function dist(m) { m = Math.abs(m); return m < 1 ? nf(m * 100, 0) + " cm" : nf(m, 2) + " m"; }
  function seloHtml(x, longo) {
    var q = seloCota(x); if (!q) return "";
    return "<span class='rs-selo g" + q.g + "' title='" + esc(q.r.n + ": " + nf(q.r.cota, 2) + " m. Cota lida: " + nf(x.u.cota, 2) + " m.") + "'>" + (q.g > 1 ? "▼ " : "") + esc(q.t) + (longo ? ": " + (q.d < 0 ? "faltam " + dist(q.d) + " para " : dist(q.d) + " acima de ") + nf(q.r.cota, 2) + " m" : "") + "</span>";
  }
  function faixaSelo() {
    var L = R.map(function (x) { return { x: x, q: seloCota(x) }; }).filter(function (o) { return o.q; }).sort(function (a, b) { return b.q.g - a.q.g || a.q.d - b.q.d; }), el = document.getElementById("rs-selos");
    el.hidden = !L.length; if (!L.length) return;
    el.innerHTML = "<b>Abaixo ou perto da cota de alerta ou da mínima</b><ul>" + L.map(function (o) { return "<li><button type='button' data-c='" + esc(o.x.cod) + "'>" + esc(o.x.nome) + "</button>: " + (o.q.d < 0 ? dist(o.q.d) + " abaixo " : dist(o.q.d) + " acima ") + (o.q.r.k === "cmin" ? "da " : "da ") + esc(o.q.r.n.charAt(0).toLowerCase() + o.q.r.n.slice(1)) + " (" + nf(o.q.r.cota, 2) + " m)" + (o.x.v30 && o.x.v30.pp != null ? "; " + (o.x.v30.pp < -.5 ? "em queda" : o.x.v30.pp > .5 ? "em recuperação" : "estável") + " em 30 dias" : "") + "</li>"; }).join("") + "</ul><span class='rs-nota'>Cotas de alerta e mínimas publicadas pela COCSB/INEMA; nem todo reservatório tem.</span>";
    el.onclick = function (ev) { var b = ev.target.closest("button[data-c]"); if (b) abre(b.getAttribute("data-c")); };
  }

  // ------------------------------------------------------------------ filtros
  function passa(x, semFx) {
    if (S.q) { var q = norm(S.q); if (norm([x.nome, x.rio, x.municipio, x.rpga, x.cod].join(" ")).indexOf(q) < 0) return false; }
    if (S.rpga && x.rpga !== S.rpga) return false;
    if (!semFx && S.fx && x.fonte === "SAR") {
      if (S.fx === "sd") { if (!(velho(x) || !x.u)) return false; }
      else if (velho(x) || !x.u || (x.fx === "ac" ? "ch" : x.fx) !== S.fx) return false;
    }
    if (!semFx && S.fx && x.fonte === "ONS") return false;
    return true;
  }

  // ------------------------------------------------------------------ mapa
  function corMarc(x) {
    if (!x.u || x.est === "parado" || x.est === "sem") return SEM;
    if (S.cor === "v30") return corVar(x.v30 ? x.v30.pp : null);
    if (S.cor === "prev") { var p = prev3(x); return p ? FX[fxDe(p.p50)] : { c: "#ffffff", t: "#17212b" }; }
    return FX[x.fx] || SEM;
  }
  function prev3(x) { return PREV_OK && x.prev && x.prev.length ? x.prev[x.prev.length - 1] : null; }
  function tam(x) { var c = x.capacidade_hm3 || 1; return Math.round(Math.max(16, Math.min(34, 14 + 5 * Math.log10(c)))); }
  function icone(x) {
    var s = tam(x), c = corMarc(x), p = pctPrin(x), h = p == null ? 0 : Math.max(4, Math.min(100, p));
    if (S.cor === "prev") { var q = prev3(x); h = q ? Math.max(4, Math.min(100, q.p50)) : 0; }
    var cls = "rs-mk" + (x.est === "defasado" ? " def" : "") + (x.est === "parado" || x.est === "sem" ? " par" : "") + (x.fonte === "ONS" ? " ons" : "");
    var icls = "rs-ico" + (S.sel === x.cod ? " sel" : "") + (passa(x) ? "" : " fora");
    return L.divIcon({ className: icls, html: "<div class='" + cls + "'><i style='height:" + h + "%;background-color:" + c.c + "'></i></div>", iconSize: [s, s], iconAnchor: [s / 2, s / 2] });
  }
  function rotulo(x) {
    var p = pctPrin(x);
    return esc(x.nome) + (p != null ? " · " + nf(p, 0) + "%" + (x.fonte === "ONS" ? " do vol. útil" : "") : "") + (velho(x) && x.u ? " · leitura de " + dBR(x.u.d) : "");
  }
  // o divIcon não recebe "alt": nome e volume vão no aria-label do marcador (Enter abre a ficha)
  function rotuloAcess(m, x) {
    var el = m.getElement(); if (!el) return;
    var p = pctPrin(x);
    el.setAttribute("role", "button");
    el.setAttribute("aria-label", x.nome + (p != null ? ", " + nf(p, 0) + "% " + (x.fonte === "ONS" ? "do volume útil" : "da capacidade") + (velho(x) ? ", leitura de " + dBR(x.u.d) : "") : ", sem leitura") + ". Abrir ficha");
    el.setAttribute("aria-pressed", S.sel === x.cod ? "true" : "false");
    if (!el.getAttribute("data-tecla")) {
      el.setAttribute("data-tecla", "1");
      el.addEventListener("keydown", function (ev) {
        if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); abre(x.cod, true); var ft = document.getElementById("rs-ft"); if (ft && window.innerWidth >= 900) ft.focus({ preventScroll: true }); }
      });
    }
  }
  function iniciaMapa() {
    var el = document.getElementById("rs-map");
    if (!window.L) { el.innerHTML = "<p style='padding:12px'>O mapa não carregou; as mesmas informações estão na tabela abaixo.</p>"; return; }
    mapa = L.map(el, { zoomSnap: .25, minZoom: 5, maxZoom: 15, scrollWheelZoom: false });
    var liga = function () { mapa.scrollWheelZoom.enable(); };
    mapa.on("focus", liga); el.addEventListener("mousedown", liga, true);
    mapa.on("mouseout blur", function () { mapa.scrollWheelZoom.disable(); });
    var esri = function (s, o) { return L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/" + s + "/MapServer/tile/{z}/{y}/{x}", L.extend({ crossOrigin: true }, o || {})); };
    var fundos = {
      "Topográfico": esri("World_Topo_Map", { maxZoom: 18, attribution: "Mapa © Esri" }),
      "Mapa claro": L.layerGroup([esri("Canvas/World_Light_Gray_Base", { maxZoom: 16, attribution: "Mapa base © Esri" }), esri("Canvas/World_Light_Gray_Reference", { maxZoom: 16, pane: "shadowPane", opacity: .85 })]),
      "Satélite": L.layerGroup([esri("World_Imagery", { maxZoom: 18, attribution: "Imagem © Esri, Maxar, Earthstar Geographics" }), esri("Reference/World_Boundaries_and_Places", { maxZoom: 18, pane: "shadowPane", opacity: .9 })])
    };
    fundos["Topográfico"].addTo(mapa);
    mapa.createPane("rsLim"); mapa.getPane("rsLim").style.zIndex = 410; mapa.getPane("rsLim").style.pointerEvents = "none";
    var rp = L.layerGroup().addTo(mapa), lim = L.layerGroup().addTo(mapa);
    function compacto(c, cam, est) {
      (c.f || []).forEach(function (f) {
        cam.addLayer(L.polygon(f.g.map(function (a) { return a.map(function (p) { return [p[1], p[0]]; }); }), L.extend({ pane: "rsLim", interactive: false, fill: false }, est)));
      });
    }
    json(CAM + "rpga.json").then(function (c) { CAMC.rp = c; compacto(c, rp, { color: "#4a5a6a", weight: 1.1, opacity: .7, dashArray: "4 3" }); }).catch(function () { /* sem camada */ });
    json(CAM + "limite.json").then(function (c) { CAMC.lim = c; compacto(c, lim, { color: "#17212b", weight: 1.6, opacity: .8 }); }).catch(function () { /* sem camada */ });
    L.control.layers(fundos, { "RPGA (regiões de gestão das águas)": rp, "Limite da Bahia": lim }, { collapsed: true, position: "topright" }).addTo(mapa);
    var pts = R.filter(function (x) { return x.lat != null; });
    var lim0 = L.latLngBounds(pts.map(function (x) { return [x.lat, x.lon]; })).pad(.08);
    var enquadra = function () { mapa.invalidateSize(false); mapa.fitBounds(lim0); };
    enquadra();
    var Centro = L.Control.extend({ options: { position: "topleft" }, onAdd: function () {
      var d = L.DomUtil.create("div", "leaflet-bar");
      d.innerHTML = "<a href='#' role='button' title='Ver todos os reservatórios' aria-label='Ver todos os reservatórios' style='font-size:18px;line-height:30px'>⌖</a>";
      L.DomEvent.disableClickPropagation(d);
      d.firstChild.onclick = function (ev) { ev.preventDefault(); enquadra(); };
      return d; } });
    new Centro().addTo(mapa);
    var Exp = L.Control.extend({ options: { position: "topright" }, onAdd: function () {
      var d = L.DomUtil.create("div", "leaflet-bar");
      d.innerHTML = "<a href='#' role='button' title='Baixar o mapa em PNG' aria-label='Baixar o mapa em PNG' style='font-size:15px;line-height:30px;font-weight:700'>⤓</a>";
      L.DomEvent.disableClickPropagation(d);
      d.firstChild.onclick = function (ev) { ev.preventDefault(); mapaPng(); };
      return d; } });
    new Exp().addTo(mapa);
    var Leg = L.Control.extend({ options: { position: "bottomleft" }, onAdd: function () {
      var d = L.DomUtil.create("div", "leaflet-control rs-leg" + (window.innerWidth < 600 ? " min" : ""));
      L.DomEvent.disableClickPropagation(d); L.DomEvent.disableScrollPropagation(d);
      LEG = d; legenda(); return d; } });
    new Leg().addTo(mapa);
    pts.forEach(function (x) {
      var m = L.marker([x.lat, x.lon], { icon: icone(x), keyboard: true, alt: x.nome, title: x.nome, riseOnHover: true, zIndexOffset: x.fonte === "ONS" ? 500 : Math.round(tam(x) * 10) }).addTo(mapa);
      m.bindTooltip(rotulo(x), { className: "rs-rot", direction: "top", offset: [0, -tam(x) / 2], permanent: x.fonte === "ONS" && x.federal });
      m.on("click", function () { abre(x.cod, true); });
      MARC[x.cod] = m; rotuloAcess(m, x);
    });
  }
  function legenda() {
    if (!LEG) return;
    var h = "<button type='button' aria-expanded='" + !LEG.classList.contains("min") + "'><span>" + (S.cor === "v30" ? "Variação em 30 dias" : S.cor === "prev" ? "Previsão para 3 meses" : "Volume armazenado") + "</span><span aria-hidden='true'>▾</span></button><div class='rs-leg-c'>";
    if (S.cor === "v30") h += VAR.map(function (v) { return "<i style='background:" + v[1] + "'></i>" + v[3]; }).join("<br>");
    else h += ORD_FX.map(function (k) { return "<i style='background:" + FX[k].c + "'></i>" + FX[k].r; }).join("<br>");
    if (S.cor === "prev") h += "<br><i style='background:#fff'></i>sem faixa provável";
    h += "<br><i style='background:repeating-linear-gradient(45deg,#fff 0 2px," + FX.med.c + " 2px 5px)'></i>leitura de 8 a 30 dias<br><i style='background:repeating-linear-gradient(45deg,#eef1f4 0 3px,#aeb8c2 3px 5px)'></i>sem leitura há mais de 30 dias" +
      "<small>Altura do preenchimento = " + (S.cor === "prev" ? "volume provável (mediana)" : "% do volume") + " · tamanho = capacidade · borda grossa = ONS (% do volume útil)</small></div>";
    LEG.innerHTML = h;
    LEG.querySelector("button").onclick = function () { LEG.classList.toggle("min"); this.setAttribute("aria-expanded", !LEG.classList.contains("min")); };
  }
  function atualizaMapa() {
    if (!mapa) return;
    R.forEach(function (x) { var m = MARC[x.cod]; if (m) { m.setIcon(icone(x)); rotuloAcess(m, x); } });
    legenda();
  }

  // ------------------------------------------------------------------ tabela
  var COLS = [
    ["nome", "Reservatório", "", function (x) { return norm(x.nome); }],
    ["rio", "Rio", "c-rio", function (x) { return norm(x.rio); }],
    ["mun", "Município", "c-mun", function (x) { return norm(x.municipio); }],
    ["rpga", "RPGA", "c-rpga", function (x) { return norm(x.rpga); }],
    ["pct", "Volume", "", function (x) { return pctPrin(x); }],
    ["hm3", "hm³ / capacidade", "c-hm3", function (x) { return x.u ? x.u.vol : null; }],
    ["v7", "7 dias", "c-v7", function (x) { return x.v7 ? x.v7.pp : null; }],
    ["v30", "30 dias", "", function (x) { return x.v30 ? x.v30.pp : null; }],
    ["md", "Mesma data (mediana)", "c-md", function (x) { return x.md ? x.md.med : null; }],
    ["cota", "Cota (m)", "c-cota", function (x) { return x.u ? x.u.cota : null; }],
    ["prev", "Previsão (3 meses)", "c-prev", function (x) { var p = prev3(x); return p ? p.p50 : null; }],
    ["leit", "Leitura", "", function (x) { return x.idade; }]
  ];
  function linha(x) {
    var u = x.u || {}, p = pctPrin(x), c = FX[x.fx] || SEM, pv = prev3(x);
    var barra = p == null ? "–" : "<span class='rs-bar" + (x.est === "defasado" ? " def" : "") + "' aria-hidden='true'><i style='width:" + Math.min(100, p) + "%;background:" + (velho(x) && x.est !== "defasado" ? SEM.c : c.c) + "'></i></span>" +
      nf(p, 0) + "%" + (velho(x) ? "*" : "") + (p > 100 ? " <span title='acima da capacidade nominal'>!</span>" : "");
    var v = function (o) { return o && o.pp != null ? pp(o.pp).replace(" p.p.", "") + seta(o.pp) : (o && o.lacuna ? "<span title='sem leitura perto da data de comparação'>lacuna</span>" : "–"); };
    return "<tr data-c='" + esc(x.cod) + "' class='" + (velho(x) ? "velho" : "") + (S.sel === x.cod ? " sel" : "") + "'>" +
      "<td><button type='button' class='nm' data-c='" + esc(x.cod) + "'>" + esc(x.nome) + "</button><span class='mun'>" + esc(x.municipio || "") + "</span>" + seloHtml(x) + "</td>" +
      "<td class='c-rio'>" + esc(x.rio || "–") + "</td><td class='c-mun'>" + esc(x.municipio || "–") + "</td><td class='c-rpga'>" + esc(rpgaCurta(x.rpga)) + "</td>" +
      "<td class='n'>" + barra + "</td><td class='n c-hm3'>" + (u.vol != null ? hm3(u.vol) + " / " + hm3(x.capacidade_hm3) : "–") + "</td>" +
      "<td class='n c-v7'>" + (velho(x) ? "–" : v(x.v7)) + "</td><td class='n'>" + (velho(x) ? "–" : v(x.v30)) + "</td>" +
      "<td class='n c-md'>" + (x.md ? nf(x.md.med, 0) + "%" : "–") + "</td><td class='n c-cota'>" + (u.cota != null ? nf(u.cota, 2) : "–") + "</td>" +
      "<td class='c-prev'>" + (pv ? nf(pv.p10, 0) + "% a " + nf(pv.p90, 0) + "%" : velho(x) ? "— (sem dado recente)" : "–") + "</td>" +
      "<td>" + (x.u ? (velho(x) ? "⏱ " : "") + dBR(u.d) + (velho(x) ? " (" + dias(x.idade) + ")" : "") : "sem leitura") + "</td></tr>";
  }
  function ordena(lst) {
    var col = COLS.filter(function (c) { return c[0] === S.ord; })[0] || COLS[4], f = col[3], k = S.desc ? -1 : 1;
    return lst.slice().sort(function (a, b) {
      var va = f(a), vb = f(b);
      if (va == null && vb == null) return 0; if (va == null) return 1; if (vb == null) return -1;
      return (va < vb ? -1 : va > vb ? 1 : 0) * k;
    });
  }
  function tabela() {
    var vis = R.filter(function (x) { return passa(x); });
    var sar = ordena(vis.filter(function (x) { return x.fonte === "SAR"; })), ons = ordena(vis.filter(function (x) { return x.fonte === "ONS"; }));
    var h = "<table class='rs-t'><caption class='rs-sr'>Reservatórios: volume, variação, comparação com anos anteriores, cota, faixa provável e data da leitura. Ordene clicando no título da coluna.</caption><thead><tr>" +
      COLS.map(function (c) {
        var at = S.ord === c[0];
        return "<th class='" + c[2] + "' aria-sort='" + (at ? (S.desc ? "descending" : "ascending") : "none") + "'><button type='button' data-o='" + c[0] + "'>" + c[1] + (at ? (S.desc ? " ▾" : " ▴") : "") + "</button></th>";
      }).join("") + "</tr></thead><tbody>";
    if (sar.length) h += "<tr class='grp'><td colspan='12'>Açudes do SAR/ANA — % da capacidade de referência</td></tr>" + sar.map(linha).join("");
    if (ons.length) h += "<tr class='grp'><td colspan='12'>Operados pelo ONS — % do volume útil (não comparável com os açudes do SAR)</td></tr>" + ons.map(linha).join("");
    if (!vis.length) h += "<tr><td colspan='12'><div class='rs-vazio' style='height:auto'><b>Nenhum reservatório com esses filtros.</b><button type='button' class='rs-btn' style='margin:8px auto 0' data-limpa='1'>Limpar filtros</button></div></td></tr>";
    document.getElementById("rs-tabw").innerHTML = h + "</tbody></table>";
    var filtros = [];
    if (S.fx) filtros.push(S.fx === "sd" ? "sem leitura recente" : FX[S.fx].r);
    if (S.rpga) filtros.push(rpgaCurta(S.rpga)); if (S.q) filtros.push("“" + S.q + "”");
    document.getElementById("rs-cnt").textContent = vis.length + " de " + R.length + " reservatórios" + (filtros.length ? " (filtro: " + filtros.join(", ") + ")" : "");
    document.getElementById("rs-limpa").hidden = !filtros.length;
  }
  function totais() {
    var t = D.totais || {}, rp = (t.rpga || []).slice().sort(function (a, b) { return (b.cap || 0) - (a.cap || 0); });
    document.getElementById("rs-tot").innerHTML = "<div class='rs-exp'><span class='rs-cnt'>Açudes do SAR somados por RPGA</span><span class='rs-lab'>% = soma dos volumes ÷ soma das capacidades (não é a média das porcentagens); sem os reservatórios parados há mais de 30 dias.</span></div>" +
      "<div class='rs-tabw'><table class='rs-t'><thead><tr><th>RPGA</th><th>Açudes</th><th class='n'>Volume somado</th><th class='n'>hm³ / capacidade</th><th>Fora da soma</th></tr></thead><tbody>" +
      rp.map(function (r) {
        var c = FX[fxDe(r.pct)] || SEM;
        return "<tr><td>" + esc(rpgaCurta(r.rpga)) + "</td><td>" + r.n + "</td><td class='n'>" + (r.pct != null ? "<span class='rs-bar' aria-hidden='true'><i style='width:" + Math.min(100, r.pct) + "%;background:" + c.c + "'></i></span>" + nf(r.pct, 0) + "%" : "–") +
          "</td><td class='n'>" + hm3(r.vol) + " / " + hm3(r.cap) + "</td><td>" + (r.fora ? r.fora + " (sem leitura recente)" : "–") + "</td></tr>";
      }).join("") +
      (t.estado ? "<tr class='grp'><td>Bahia (açudes do SAR)</td><td>" + t.estado.n + "</td><td class='n'>" + nf(t.estado.pct, 0) + "%</td><td class='n'>" + hm3(t.estado.vol) + " / " + hm3(t.estado.cap) + "</td><td>" + (t.estado.fora || "–") + "</td></tr>" : "") +
      "</tbody></table></div><p class='rs-nota' style='padding:0 12px 10px'>Sobradinho e Itaparica (federais, ONS) ficam fora da soma estadual: juntos armazenam muitas vezes mais que todos os açudes do SAR e apagariam o sinal. Pedra do Cavalo (ONS) também fica à parte, porque o ONS informa a % do volume útil.</p>";
  }

  // ------------------------------------------------------------------ ficha
  function abre(cod, doMapa) {
    var x = IDX[cod]; if (!x) return;
    S.sel = cod;
    try { var u = new URL(location.href); u.searchParams.set("reservatorio", cod); history.replaceState(null, "", u); } catch (er) { /* ignora */ }
    atualizaMapa(); tabela();
    if (mapa && MARC[cod] && !doMapa) mapa.setView(MARC[cod].getLatLng(), Math.max(mapa.getZoom(), 8));
    ficha(x);
    var p = pctPrin(x);
    anun("Ficha aberta: " + x.nome + (p != null ? ", " + nf(p, 0) + "% " + (x.fonte === "ONS" ? "do volume útil" : "da capacidade") + " em " + dBRa(x.u.d) : ", sem leitura") + ".");
    if (window.innerWidth < 900) { var f = document.getElementById("rs-ficha"); if (f.scrollIntoView) f.scrollIntoView({ block: "start", behavior: "smooth" }); }
  }
  function badge(c, txt) { return "<span class='rs-badge' style='background:" + c.c + ";color:" + c.t + "'>" + txt + "</span>"; }
  function ficha(x) {
    var el = document.getElementById("rs-ficha"), u = x.u || {}, ons = x.fonte === "ONS", p = pctPrin(x);
    var meta = [x.rio, x.municipio, x.rpga, "fonte: " + (ons ? "ONS" : "SAR/ANA"), x.vol_util_curva ? "volume útil entre ≈ " + hm3(x.vol_util_curva[0]) + " e " + hm3(x.vol_util_curva[1]) + " hm³ (curva da CERB)" : (x.curva ? "100% = " : "capacidade ") + hm3(x.capacidade_hm3) + " hm³"];
    if (x.finalidade) meta.push("uso: " + x.finalidade); if (x.operador) meta.push("operador: " + x.operador);
    var h = "<h3 id='rs-ft' tabindex='-1'>" + esc(x.nome) + "</h3><div class='rs-meta'>" + meta.filter(Boolean).map(esc).join(" · ") + "</div>";
    if (!x.u) { el.innerHTML = h + "<p>Este reservatório ainda não tem leituras no SAR/ANA.</p>"; return; }
    if (x.est === "atual" || x.est === "defasado") h += badge(FX[x.fx] || SEM, FX[x.fx] ? FX[x.fx].r + " · " + FX[x.fx].n.toLowerCase() : "–");
    h += badge(velho(x) ? { c: "#eef1f4", t: "#17212b" } : { c: "#e8f1fa", t: "#0b4f8a" }, (velho(x) ? "⏱ Última leitura em " : "Leitura de ") + dBRa(u.d) + " (" + dias(x.idade) + ")");
    h += seloHtml(x, true);
    if (p > 100) { var c100 = x.curva && x.curva.cota100, fg = x.cod === "12354" || x.cod === "12189";
      h += badge({ c: "#fff6dd", t: "#5c4400" }, ons ? (x.cod === "PGUCV" ? "Acima do volume útil: ocupando o volume de espera para cheias" : "Acima do volume útil") :
        fg && !(x.curva && x.curva.cap_tipo === "vmax_fg") ? "Nível acima da referência, retido pelas fusegates (não é vertimento)" : c100 && u.cota > c100 ? "Vertendo: lâmina de " + nf((u.cota - c100) * 100, 0) + " cm acima de " + nf(c100, 2) + " m" : "Acima da capacidade de referência (vertendo ou capacidade desatualizada)"); }
    if (x.est === "parado") h += "<p class='rs-nota'>Sem medição recente: o valor é a última leitura enviada ao SAR. Este reservatório fica fora das contagens e das somas.</p>";
    if (u.tele) h += "<p class='rs-nota'>Cota da telemetria da ANA (estação " + esc(u.tele) + "): este reservatório não tem leitura recente no SAR.</p>";
    var c = [];
    c.push(["<b>" + nf(p, 1) + "%</b>", ons ? "% do volume útil (ONS) em " + dBR(u.d) : (unidadeX(x) + " em ") + dBR(u.d)]);
    c.push(["<b>" + hm3(u.vol) + " hm³</b>", ons ? (x.curva ? "volume total armazenado (curva da " + esc(x.curva.dono) + " na cota do ONS)" : "volume total armazenado (calculado" + (u.pcap != null ? "; " + nf(u.pcap, 0) + "% da capacidade" : "") + ")") : "volume armazenado" + (x.curva ? " (curva do operador)" : "")]);
    c.push(["<b>" + (u.cota != null ? nf(u.cota, 2) + " m" : "–") + "</b>", "cota (nível da água)"]);
    var vt = function (o, n) {
      if (!o || o.lacuna) return ["<b>–</b>", "variação em " + n + " dias (sem leitura perto de " + n + " dias atrás)"];
      return ["<b>" + pp(o.pp) + seta(o.pp) + "</b>", "em " + n + " dias" + (o.hm3 != null ? " (" + (o.hm3 > 0 ? "+" : o.hm3 < 0 ? "−" : "") + hm3(Math.abs(o.hm3)) + " hm³)" : "") + (o.ref ? "; comparado a " + dBR(o.ref) : "")];
    };
    c.push(vt(x.v7, 7)); c.push(vt(x.v30, 30));
    if (ons) { c.push(["<b>" + (u.afl7 != null ? nf(u.afl7, 0) + " m³/s" : "–") + "</b>", "afluência (média de 7 dias)"]); c.push(["<b>" + (u.defl7 != null ? nf(u.defl7, 0) + " m³/s" : "–") + "</b>", "defluência (média de 7 dias)"]); }
    else if (x.md) c.push(["<b>" + nf(x.md.med, 0) + "%</b>", "mediana da mesma data em " + x.md.n + " anos anteriores"]);
    h += "<div class='rs-num'>" + c.map(function (q) { return "<div>" + q[0] + "<span>" + q[1] + "</span></div>"; }).join("") + "</div>";
    if (x.md) {
      var m = x.md;
      h += "<p class='rs-frase'>Em " + dBR(u.d) + " dos anos anteriores (" + m.ini + "–" + m.fim + ", " + m.n + " anos com leitura), o volume ficou entre <b>" + nf(m.min, 0) + "%</b> (" + m.amin + ") e <b>" + nf(m.max, 0) + "%</b> (" + m.amax + "), com mediana de " + nf(m.med, 0) + "%." +
        (m.pctl != null ? " O volume atual é maior ou igual ao de <b>" + m.pctl + "%</b> desses anos." : m.n < 10 ? " (Com menos de 10 anos, não calculamos a posição do volume atual entre eles.)" : "") + "</p>";
    }
    if (x.curva) {
      var vs = u.vol_sar, dif = vs != null && u.vol ? Math.abs(u.vol - vs) / u.vol : 0;
      h += "<p class='rs-nota'>Volume calculado pela cota lida, com a curva cota–volume do operador (" + esc(x.curva.dono || "") + ")" + (ons ? " na cota do ONS; o % é o do volume útil do ONS" : "; 100% = " + esc((x.curva.cap_ref || "").replace(/ \(COCSB\/INEMA\)$/, "")) + " (" + hm3(x.capacidade_hm3) + " hm³)") + "." + (x.curva.aviso ? " Atenção: " + esc(x.curva.aviso) + "." : "") + (x.curva.nota ? " " + esc(x.curva.nota) : "") +
        (dif > .01 ? " Pela curva do SAR/ANA, seriam " + hm3(vs) + " hm³" + (x.cap_sar ? " de " + hm3(x.cap_sar) + " hm³" : "") + "." : "") + (u.sem_cota ? " Esta leitura veio sem cota no SAR: a cota foi estimada pelo volume do SAR." : "") + "</p>";
    } else if (REFS[x.cod] && REFS[x.cod].aviso) h += "<p class='rs-nota'>Atenção: " + esc(REFS[x.cod].aviso) + ".</p>";
    h += "<div class='rs-graf' id='rs-graf'><p class='rs-nota'>Carregando a série…</p></div>";
    h += blocoPrev(x) + blocoChuva(x);
    h += "<div class='rs-acoes'><button type='button' class='rs-btn' id='rs-csvs'>⤓ CSV da série</button><button type='button' class='rs-btn' id='rs-link'>Copiar link deste reservatório</button>" +
      (ons ? "<a class='rs-btn' href='https://www.ons.org.br/paginas/energia-agora/reservatorios' target='_blank' rel='noopener'>Ver no ONS ↗</a>" : "<a class='rs-btn' href='https://www.ana.gov.br/sar/' target='_blank' rel='noopener'>Ver no SAR/ANA ↗</a>") +
      (x.cod === "SFSOBR" || x.cod === "PGUCV" || x.cod === "SFLGON" ? "<a class='rs-btn' href='" + RIOS_URL + "' >Estações a jusante no painel Rios →</a>" : "") + "</div>";
    el.innerHTML = h;
    el.scrollTop = 0;
    el.querySelector("#rs-csvs").onclick = function () { csvSerie(x); };
    el.querySelector("#rs-link").onclick = function () {
      var b = this, link = location.href;
      (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(function () { b.textContent = "Link copiado"; }, function () { window.prompt("Copie o link:", link); });
    };
    serie(x).then(function () { if (S.sel === x.cod) grafico(x); }, function () { var g = document.getElementById("rs-graf"); if (g) g.innerHTML = "<p class='rs-nota'>Não foi possível carregar a série deste reservatório agora. Tente de novo em alguns minutos.</p>"; });
  }
  function blocoPrev(x) {
    var v = x.val, frase = "Se as chuvas dos próximos meses forem parecidas com as de anos anteriores, ";
    if (x.prev && !PREV_OK) return "<div class='rs-prev' role='status'>⚠ Faixa provável da rodada de " + dBRa(D.hoje) + ", antiga demais: fica oculta até a próxima atualização.</div>";
    if (x.prev) {
      var q = x.prev[x.prev.length - 1], un = x.fonte === "ONS" ? "% do volume útil" : "%";
      return "<div class='rs-prev'><b>Faixa provável, não é previsão exata.</b> " + frase + "o volume em <b>" + dBRa(q.d) + "</b> deve ficar <b>entre " + nf(q.p10, 0) + "% e " + nf(q.p90, 0) + "%</b>" + (x.fonte === "ONS" ? " do volume útil" : "") + " (em 8 de cada 10 casos)." +
        "<table><thead><tr><th>Data</th><th>Mediana</th><th>5 em 10 casos</th><th>8 em 10 casos</th></tr></thead><tbody>" +
        x.prev.map(function (r) { return "<tr><td>" + dBRa(r.d) + "</td><td>" + nf(r.p50, 0) + "%</td><td>" + nf(r.p25, 0) + "–" + nf(r.p75, 0) + "%</td><td>" + nf(r.p10, 0) + "–" + nf(r.p90, 0) + "%</td></tr>"; }).join("") +
        "</tbody></table><p class='rs-nota'>Calculada pelo que aconteceu com este reservatório na mesma época de anos anteriores, partindo do volume de " + dBR(x.u.d) + ". Não usa a previsão do tempo nem considera mudanças na operação da barragem. " +
        (v ? "Na validação com " + v.anos + " anos de dados, errou em média " + Math.round((v.ganho[0] + v.ganho[1] + v.ganho[2]) / 3) + "% menos que supor que o volume fica como está, e a faixa de 8 em 10 casos conteve o valor observado em " + Math.min.apply(null, v.cob80) + "% a " + Math.max.apply(null, v.cob80) + "% das vezes." : "") + " Unidade: " + un + ".</p></div>";
    }
    if (velho(x)) return "<div class='rs-prev'><b>Sem faixa provável:</b> a última leitura é antiga demais (mais de 7 dias).</div>";
    return "<div class='rs-prev'><b>Sem faixa provável para este reservatório.</b> " + (v && v.motivo ? "Motivo: " + esc(v.motivo) + "." : "Série insuficiente para calcular.") + " Só mostramos a faixa onde ela foi testada e acertou mais que a persistência.</div>";
  }
  function faixaMeses(ms) {
    if (!ms || !ms.length || ms.length === 12) return null;
    var on = {}; ms.forEach(function (m) { on[m] = 1; });
    var ini = ms.filter(function (m) { return !on[(m + 10) % 12 + 1]; });   // meses chuvosos cujo anterior é seco
    return ini.map(function (a) { var b = a; while (on[b % 12 + 1] && (b % 12 + 1) !== a) b = b % 12 + 1; return a === b ? MESL[a - 1] : MESL[a - 1] + " a " + MESL[b - 1]; }).join(" e ");
  }
  function blocoChuva(x) {
    var c = x.chuva;
    if (!c) return x.fonte === "SAR" || x.cod === "PGUCV" ? "<div class='rs-chuva'><b>Chuva na bacia:</b> ainda não disponível para este reservatório.</div>" : "";
    var mes = +D.hoje.slice(5, 7), on = {}; (c.chuvosa || []).forEach(function (m) { on[m] = 1; });
    var mx = Math.max.apply(null, c.normal), falta = "";
    if (on[mes]) { var n = 0, m = mes; while (on[m % 12 + 1] && n < 11) { n++; m = m % 12 + 1; } falta = n ? " Faltam " + n + (n === 1 ? " mês" : " meses") + " para o fim da estação chuvosa na bacia." : " Este é o último mês da estação chuvosa na bacia."; }
    else falta = " Fora da estação chuvosa: é normal o volume cair nesta época.";
    var fm = faixaMeses(c.chuvosa);
    return "<div class='rs-chuva'><b>Chuva na bacia:</b> " + nf(c.c90, 0) + " mm em 90 dias" + (c.a90 != null ? " (" + c.a90 + "% da normal)" : "") + " · " + nf(c.c30, 0) + " mm em 30 dias" + (c.a30 != null ? " (" + c.a30 + "% da normal)" : "") + ", até " + dBR(c.ate) + "." +
      (fm ? " Estação chuvosa na bacia: " + fm + "." : "") + falta +
      "<div class='rs-cal' role='img' aria-label='Chuva normal de cada mês na bacia (1991–2020): " + c.normal.map(function (v, i) { return MES[i] + " " + nf(v, 0) + " mm"; }).join(", ") + "'>" +
      c.normal.map(function (v, i) { return "<span class='" + (on[i + 1] ? "on" : "") + (i + 1 === mes ? " at" : "") + "' style='height:" + Math.max(4, Math.round(100 * v / mx)) + "%' title='" + MES[i] + ": " + nf(v, 0) + " mm'></span>"; }).join("") + "</div>" +
      "<div class='rs-calm' aria-hidden='true'>" + MES.map(function (m) { return "<span>" + m.charAt(0).toUpperCase() + "</span>"; }).join("") + "</div>" +
      "<p class='rs-nota'>Média ponderada dos municípios da área de contribuição" + (x.area_km2 ? " (" + nf(x.area_km2, 0) + " km²)" : "") + ", CHIRPS por município (painel de Chuva); normal 1991–2020. Barras: chuva normal de cada mês; em azul-escuro, a estação chuvosa." +
      (c.fora_ba > .05 ? " Parte da bacia (" + Math.round(c.fora_ba * 100) + "%) fica fora da Bahia e não entra na conta." : "") + "</p></div>";
  }

  // ------------------------------------------------------------------ série e gráfico
  // curvas cota–volume dos operadores e referências da COCSB/INEMA: arquivos do código (mesmo commit deste script)
  var AUX = null, CURV = {}, REFS = {}, REF_FONTE = "";
  function aux() {
    return AUX || (AUX = Promise.all([
      json(CODE + "reservatorios/curvas_donos.json").catch(function () { return {}; }),
      json(CODE + "reservatorios/referencias.json").catch(function () { return {}; })
    ]).then(function (r) { CURV = r[0].curvas || {}; REFS = r[1].reservatorios || {}; REF_FONTE = r[1].fonte || ""; }));
  }
  function naCurva(c, cota) {
    var p = c.pts; if (cota == null || cota <= 0 || cota < p[0][0] - 3 || cota > (c.cota100 || p[p.length - 1][0]) + 4) return null;
    if (cota <= p[0][0]) return p[0][1];
    for (var i = 1; i < p.length; i++) if (p[i][0] >= cota || i === p.length - 1) { var a = p[i - 1], b = p[i]; return b[0] > a[0] ? Math.max(0, a[1] + (b[1] - a[1]) * (cota - a[0]) / (b[0] - a[0])) : b[1]; }
    return null;
  }
  // pontos da série: [data, %, hm³, cota, 1 se o volume é o do SAR (dia sem cota válida)]
  function serie(x) {
    if (SER[x.cod]) return Promise.resolve(SER[x.cod]);
    return Promise.all([dadosJ(RAMO, "reservatorios/serie/" + x.cod + ".json"), aux()]).then(function (r) {
      var j = r[0], cv = CURV[x.cod], ip = j.campos.indexOf("pct"), iv = j.campos.indexOf("vol"), ic = j.campos.indexOf("cota");
      var ons = x.fonte === "ONS", cap = x.capacidade_hm3, vu = x.volume_util_hm3, vm = x.volume_morto_hm3, pts = [];
      // mesma regra do robô: cota isolada (digitação) sai; dia sem cota usa a cota do volume do SAR (relação do próprio SAR)
      var ruins = {}, rel = [];
      if (cv && !ons) {
        var xs = j.s.filter(function (l) { return l[ic] > 0; });
        for (var i = 1; i < xs.length - 1; i++) {
          var a = xs[i - 1], b = xs[i], c = xs[i + 1];
          if ((dt(b[0]) - dt(a[0])) / 864e5 <= 62 && (dt(c[0]) - dt(b[0])) / 864e5 <= 62 && Math.abs(a[ic] - c[ic]) < 1 && Math.abs(b[ic] - a[ic]) > 1.5 && Math.abs(b[ic] - c[ic]) > 1.5) ruins[b[0]] = 1;
        }
        j.s.forEach(function (l) { if (!ruins[l[0]] && l[ic] > 0 && l[iv] > 0 && naCurva(cv, l[ic]) != null) rel.push([l[iv], l[ic]]); });
        rel.sort(function (a, b) { return a[0] - b[0]; });
      }
      j.s.forEach(function (l) {
        var cota = ic >= 0 && l[ic] > 0 ? l[ic] : null, p = ip >= 0 ? l[ip] : null, v = null, sar = 0;
        if (ons) {
          if (p == null) return;
          v = cv ? naCurva(cv, cota) : (vu && vm != null ? vm + p / 100 * vu : null);
        } else if (cv) {
          if (ruins[l[0]]) return;
          if (cota != null) v = naCurva(cv, cota);
          else if (l[iv] > 0 && rel.length > 20) {
            var vs = l[iv], k = 0; while (k < rel.length && rel[k][0] < vs) k++;
            if (k > 0 && k < rel.length) { var r0 = rel[k - 1], r1 = rel[k]; cota = r1[0] > r0[0] ? r0[1] + (r1[1] - r0[1]) * (vs - r0[0]) / (r1[0] - r0[0]) : r0[1]; v = naCurva(cv, cota); sar = 1; }
          }
          if (v == null) return;
          p = 100 * v / cap;
        } else {
          if (p == null) return;
          v = iv >= 0 ? l[iv] : null;
        }
        pts.push([l[0], p, v, cota, sar]);
      });
      // tira leituras isoladas que fogem das vizinhas (mesma regra do robô: erro de digitação no SAR)
      pts = pts.filter(function (p, i) {
        if (i === 0 || i === pts.length - 1) return true;
        var a = pts[i - 1], b = pts[i + 1], da = (dt(p[0]) - dt(a[0])) / 864e5, db = (dt(b[0]) - dt(p[0])) / 864e5;
        return !(da <= 5 && db <= 5 && Math.abs(a[1] - b[1]) < 5 && Math.abs(p[1] - a[1]) > 10 && Math.abs(p[1] - b[1]) > 10 && (p[1] - a[1]) * (p[1] - b[1]) > 0);
      });
      var M = {}, nv = 0; pts.forEach(function (p) { M[p[0]] = p; if (p[2] != null) nv++; });
      // % → hm³ (faixa provável, referências): exata no SAR (volume = % × capacidade) e com volume útil/morto do ONS;
      // em Pedra do Cavalo (volume pela curva da CERB, % do ONS), reta ajustada aos pares da série
      var p2v = null, v2p = null;
      if (!ons) { p2v = function (p) { return p / 100 * cap; }; v2p = function (v) { return 100 * v / cap; }; }
      else if (!cv && vu && vm != null) { p2v = function (p) { return vm + p / 100 * vu; }; v2p = function (v) { return 100 * (v - vm) / vu; }; }
      else if (nv > 30) {
        var n = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
        pts.forEach(function (q) { if (q[2] != null) { n++; sx += q[1]; sy += q[2]; sxx += q[1] * q[1]; sxy += q[1] * q[2]; } });
        var b = (n * sxy - sx * sy) / (n * sxx - sx * sx), a = (sy - b * sx) / n;
        if (b > 0) { p2v = function (p) { return a + b * p; }; v2p = function (v) { return (v - a) / b; }; }
      }
      // ONS com curva: dia sem cota válida ganha o volume estimado pelo % (mesma reta), para a linha em hm³ não ter buraco
      if (ons && cv && p2v) pts.forEach(function (q) { if (q[2] == null && q[1] != null) { q[2] = p2v(q[1]); q[4] = 2; } });
      SER[x.cod] = { j: j, M: M, pts: pts, temVol: nv > pts.length / 2, p2v: p2v, v2p: v2p, curva: cv || null };
      return SER[x.cod];
    });
  }
  function perto(M, d, tol) { for (var k = 0; k <= tol; k++) { var a = M[iso(new Date(d - k * 864e5))]; if (a != null) return a; if (k) { a = M[iso(new Date(+d + k * 864e5))]; if (a != null) return a; } } return null; }
  function anoMenos(d, k) { var x = new Date(d); x.setUTCFullYear(x.getUTCFullYear() - k); return x; }
  function mediana(a) { a = a.slice().sort(function (p, q) { return p - q; }); var n = a.length; return n ? (n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2) : null; }
  function passoBom(r) { var e = Math.pow(10, Math.floor(Math.log10(r))), f = r / e; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * e; }
  function casasDe(st) { return st >= 1 ? 0 : st >= .1 ? 1 : 2; }
  function vfmt(v) { return v == null ? "–" : nf(v, Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : 2); }

  // referências (COCSB/INEMA): cor, traço e rótulo curto (cores com contraste ≥ 4,5:1 no branco; sem rosa/roxo)
  var REFE = {
    vmax: ["#3b4754", "8 3", "Máx. operacional"], vmax_fg: ["#3b4754", "2 2", "Máx. com fusegate"], maxmax: ["#3b4754", "10 3 2 3", "Máx. maximorum"],
    a1: ["#8a5a00", "6 3", "Alerta 1"], a2: ["#b4500f", "3 3", "Alerta 2"], a3: ["#9b2c14", "", "Alerta 3"], ana: ["#7a2a00", "1.5 2.5", "Alerta (ANA)"],
    vmin_df: ["#5a6672", "1.5 2.5", "Mín. descarga de fundo"], vmin: ["#5a6672", "1.5 2.5", "Volume mínimo"], vmin_comp: ["#5a6672", "1.5 2.5", "Mín. comportas"],
    adufa_inf: ["#5a6672", "5 2 1 2", "Adufa inferior"], cmin: ["#5a6672", "4 3", "Cota mín. operacional"],
    soleira_canal: ["#5a6672", "4 3", "Soleira do canal"], comporta_canal: ["#5a6672", "6 2 1 2", "Comporta do canal"],
    nmaxn: ["#3b4754", "8 3", "Máx. normal"], cheia_dm: ["#1f5f99", "6 3", "Limite de cheias (dez–mar)"],
    faixa_a: ["#6b7785", "2 3", "Regra: < 113,5 m, 12 m³/s"], faixa_b: ["#6b7785", "1.5 2.5", "Regra: < 112,5 m, 3 m³/s"]
  };
  function refsDe(x, s) {
    var rf = REFS[x.cod]; if (!rf || !rf.refs) return [];
    var out = [];
    rf.refs.forEach(function (r) {
      var e = REFE[r.k] || ["#5a6672", "4 2", r.n], h = /\(([^)]+)\)\s*$/.exec(r.n);
      var o = { k: r.k, n: r.n, cur: e[2] + (h && /^a\d$/.test(r.k) ? " (" + h[1] + ")" : ""), cor: e[0], tr: e[1], v: r.v, cota: r.cota, pct: r.v != null && s.v2p ? s.v2p(r.v) : null };
      // mesma linha (volumes iguais, ex.: cota mínima operacional = descarga de fundo): um item só
      var ig = out.filter(function (q) { return q.cota != null && o.cota != null ? Math.abs(q.cota - o.cota) < .05 : (q.v != null && o.v != null && Math.abs(q.v - o.v) <= .005 * Math.max(q.v, o.v, .01)); })[0];
      if (ig) { ig.n += " = " + o.n.charAt(0).toLowerCase() + o.n.slice(1); ig.cur += " = " + o.cur.charAt(0).toLowerCase() + o.cur.slice(1); if (ig.cota == null) ig.cota = o.cota; return; }
      out.push(o);
    });
    return out;
  }
  var CAPT = { vmax_fg: "% do volume máximo operacional com fusegate", vmax_inf: "% do volume máximo operacional", cmax: "% do volume na cota máxima operacional", soleira: "% do volume na soleira do sangradouro", sar: "% da capacidade do SAR/ANA" };
  function unidadeX(x) { return x.fonte === "ONS" ? "% do volume útil" : x.curva ? (CAPT[x.curva.cap_tipo] || "% da capacidade de referência") : "% da capacidade (volume total)"; }
  function unidadeP(x) { return unidadeX(x); }
  function suaviza(b) {   // média móvel de 3 pontos na faixa dos anos anteriores (a amostra de anos muda de um dia para outro)
    return b.map(function (q, i) {
      var a = b.slice(Math.max(0, i - 1), i + 2), m = function (j) { return a.reduce(function (s, r) { return s + r[j]; }, 0) / a.length; };
      return [q[0], m(1), m(2), m(3), q[4]];
    });
  }

  function figura(x, opc) {
    var s = SER[x.cod], pts = s.pts, ons = x.fonte === "ONS", F = opc.fs || 1;
    var fz = function (v) { return (v * F).toFixed(1); };
    var modo = s.temVol ? S.un : "pct", ambos = modo === "ambos" && !!s.p2v, c0 = modo === "vol" ? "vol" : "pct";
    var IX = { pct: 1, vol: 2 }, unP = unidadeP(x, s);
    var tEnd = dt(pts[pts.length - 1][0]), meses = { "3m": 3, "12m": 12, "5a": 60, tudo: 0 }[S.per];
    var t0 = meses ? new Date(Date.UTC(tEnd.getUTCFullYear(), tEnd.getUTCMonth() - meses, tEnd.getUTCDate())) : dt(pts[0][0]);
    var curto = S.per === "3m" || S.per === "12m";
    var comPrev = curto && S.faixa && PREV_OK && x.prev && x.prev.length;
    var tMax = comPrev ? dt(x.prev[x.prev.length - 1].d) : tEnd;
    var vis = pts.filter(function (p) { var d = dt(p[0]); return d >= t0 && d <= tEnd; });
    var passo = Math.max(1, Math.ceil(vis.length / (opc.W > 700 ? 1400 : 900)));
    if (passo > 1) vis = vis.filter(function (p, i) { return i % passo === 0 || i === vis.length - 1; });
    // anos anteriores (mínimo–máximo e mediana do mesmo dia), só nos períodos curtos
    var banda = { pct: [], vol: [] };
    if (curto && S.anos) {
      var y0 = dt(pts[0][0]).getUTCFullYear(), passoB = S.per === "3m" ? 2 : 5;
      for (var t = +t0; t <= +tMax; t += passoB * 864e5) {
        var vs = { pct: [], vol: [] };
        for (var k = 1; k <= tEnd.getUTCFullYear() - y0 + 1; k++) {
          var d = anoMenos(t, k); if (d.getUTCFullYear() < y0) break; if (+d > +tEnd - 300 * 864e5) continue;
          var q = perto(s.M, d, 3); if (q) { vs.pct.push(q[1]); if (q[2] != null) vs.vol.push(q[2]); }
        }
        ["pct", "vol"].forEach(function (c) { var a = vs[c]; if (a.length >= 3) banda[c].push([t, Math.min.apply(null, a), mediana(a), Math.max.apply(null, a), a.length]); });
      }
      banda.pct = suaviza(banda.pct); banda.vol = suaviza(banda.vol);
    }
    var prevV = function (p, c) { return c === "pct" ? p : (s.p2v ? s.p2v(p) : null); };
    var refs = S.refs ? refsDe(x, s) : [];
    var W = opc.W, alt = opc.hP, mt = opc.exp ? 70 : 12, mbX = Math.round(26 * F);
    // escala (um só eixo de valores; em "os dois", o eixo da direita reescreve a mesma escala em hm³)
    var ix = IX[c0], hi = 0, lo = Infinity, ref100 = c0 === "pct" ? 100 : (ons ? (s.p2v ? s.p2v(100) : null) : x.capacidade_hm3);
    vis.forEach(function (p) { if (p[ix] != null) { hi = Math.max(hi, p[ix]); lo = Math.min(lo, p[ix]); } });
    banda[c0].forEach(function (b) { hi = Math.max(hi, b[3]); lo = Math.min(lo, b[1]); });
    if (comPrev) x.prev.forEach(function (r) { var a = prevV(r.p90, c0), b = prevV(r.p10, c0); if (a != null) { hi = Math.max(hi, a); lo = Math.min(lo, b); } });
    var teto = Math.max(hi, ref100 || 0) * 1.15, rv = [];
    if (ref100) hi = Math.max(hi, ref100);
    refs.forEach(function (r) { var v = c0 === "pct" ? r.pct : r.v; if (v == null || v > teto) return; rv.push([r, v]); hi = Math.max(hi, v); lo = Math.min(lo, v); });
    if (!isFinite(lo)) lo = 0;
    var st = passoBom((hi || 1) / 5), top = Math.ceil(hi / st - 1e-9) * st, bot = 0;
    if (c0 === "vol" && lo > .4 * top) { bot = Math.floor(lo * .97 / st) * st; st = passoBom((top - bot) / 5); bot = Math.floor(lo * .97 / st) * st; top = Math.ceil(hi / st - 1e-9) * st; }
    if (c0 === "pct" && top < 100) top = 100;
    var cs = casasDe(st), sufE = c0 === "pct" ? "%" : "";
    var ticksY = []; for (var yv = bot; yv <= top + 1e-9; yv += st) ticksY.push(yv);
    var cw = 6.6 * F, rotD = ambos ? ticksY.map(function (v) { return vfmt(s.p2v(v)); }) : [];
    var ml = Math.max(40, 14 + cw * Math.max.apply(null, ticksY.map(function (v) { return (nf(v, cs) + sufE).length; })) + (c0 === "vol" || ambos ? 16 * F : 0));
    var mr = ambos ? 12 + cw * Math.max.apply(null, rotD.map(function (t) { return t.length; })) + 16 * F : 12;
    var X = function (tt) { return ml + (W - ml - mr) * (tt - t0) / Math.max(1, tMax - t0); };
    var y1 = mt, y2 = mt + alt;
    var Y = function (v) { return y1 + (y2 - y1) * (1 - (v - bot) / Math.max(1e-9, top - bot)); };
    var o = [];
    ticksY.forEach(function (v, i) {
      o.push("<line x1='" + ml + "' x2='" + (W - mr) + "' y1='" + Y(v).toFixed(1) + "' y2='" + Y(v).toFixed(1) + "' stroke='#e4e9ee'/><text x='" + (ml - 6) + "' y='" + (Y(v) + 4).toFixed(1) + "' font-size='" + fz(11) + "' text-anchor='end' fill='#52606d'>" + nf(v, cs) + sufE + "</text>");
      if (ambos) o.push("<text x='" + (W - mr + 6) + "' y='" + (Y(v) + 4).toFixed(1) + "' font-size='" + fz(11) + "' fill='#52606d'>" + rotD[i] + "</text>");
    });
    var unE = c0 === "pct" ? unP : "volume (hm³)";
    if (c0 === "vol" || ambos) o.push("<text transform='translate(" + fz(11) + " " + ((y1 + y2) / 2).toFixed(1) + ") rotate(-90)' font-size='" + fz(11) + "' text-anchor='middle' fill='#52606d'>" + esc(unE) + "</text>");
    if (ambos) o.push("<text transform='translate(" + (W - 15 * F).toFixed(1) + " " + ((y1 + y2) / 2).toFixed(1) + ") rotate(90)' font-size='" + fz(11) + "' text-anchor='middle' fill='#52606d'>volume (hm³)</text>");
    if (c0 === "pct" && top > 100) o.push("<line x1='" + ml + "' x2='" + (W - mr) + "' y1='" + Y(100) + "' y2='" + Y(100) + "' stroke='#8a96a3' stroke-dasharray='2 3'/>");
    if (comPrev) o.push("<rect x='" + X(tEnd).toFixed(1) + "' y='" + y1 + "' width='" + (X(tMax) - X(tEnd)).toFixed(1) + "' height='" + (y2 - y1) + "' fill='#f4f7fa'/><text x='" + ((X(tEnd) + X(tMax)) / 2).toFixed(1) + "' y='" + (y1 + 12 * F) + "' font-size='" + fz(11) + "' text-anchor='middle' fill='#52606d'>PREVISÃO</text>");
    var bd = banda[c0];
    if (bd.length) {
      o.push("<path d='M" + bd.map(function (b) { return X(b[0]).toFixed(1) + " " + Y(b[3]).toFixed(1); }).join(" L") + " L" + bd.slice().reverse().map(function (b) { return X(b[0]).toFixed(1) + " " + Y(b[1]).toFixed(1); }).join(" L") + " Z' fill='#e3e8ed'/>");
      o.push("<path d='M" + bd.map(function (b) { return X(b[0]).toFixed(1) + " " + Y(b[2]).toFixed(1); }).join(" L") + "' fill='none' stroke='#8a96a3' stroke-width='1.5' stroke-dasharray='2 3'/>");
    }
    if (comPrev && (c0 === "pct" || s.p2v)) {
      var lp = pts[pts.length - 1], v0 = c0 === "pct" ? lp[1] : (lp[2] != null ? lp[2] : prevV(lp[1], "vol"));
      var pr = [[+tEnd, v0, v0, v0, v0, v0]].concat(x.prev.map(function (r) { return [+dt(r.d), prevV(r.p10, c0), prevV(r.p25, c0), prevV(r.p50, c0), prevV(r.p75, c0), prevV(r.p90, c0)]; }));
      var area = function (a, b) { return "M" + pr.map(function (q) { return X(q[0]).toFixed(1) + " " + Y(q[b]).toFixed(1); }).join(" L") + " L" + pr.slice().reverse().map(function (q) { return X(q[0]).toFixed(1) + " " + Y(q[a]).toFixed(1); }).join(" L") + " Z"; };
      o.push("<path d='" + area(1, 5) + "' fill='rgba(11,79,138,.14)'/><path d='" + area(2, 4) + "' fill='rgba(11,79,138,.30)'/>");
      o.push("<path d='M" + pr.map(function (q) { return X(q[0]).toFixed(1) + " " + Y(q[3]).toFixed(1); }).join(" L") + "' fill='none' stroke='#0b4f8a' stroke-width='1.6' stroke-dasharray='5 4'/>");
    }
    // linhas de referência; rótulos à esquerda, sempre do lado da própria linha (acima, ou abaixo se não couber)
    var rot = [], lhR = 12 * F;
    rv.forEach(function (a) {
      var r = a[0], yy = Y(a[1]);
      o.push("<line x1='" + ml + "' x2='" + (W - mr) + "' y1='" + yy.toFixed(1) + "' y2='" + yy.toFixed(1) + "' stroke='" + r.cor + "' stroke-width='" + (r.tr ? 1.5 : 1.7) + "'" + (r.tr ? " stroke-dasharray='" + r.tr + "'" : "") + "><title>" + esc(r.n + ": " + vfmt(r.v) + " hm³" + (r.cota != null ? ", cota " + nf(r.cota, 2) + " m" : "")) + "</title></line>");
      rot.push({ yl: yy, r: r });
    });
    rot.sort(function (a, b) { return a.yl - b.yl; });   // de cima para baixo
    var ocup = [];
    rot.forEach(function (q) {
      var cand = [q.yl - 3, q.yl + lhR - 1], ok = null;
      for (var i = 0; i < cand.length && ok == null; i++) {
        var y = cand[i]; if (y < y1 + lhR - 2 || y > y2 - 2) continue;
        if (ocup.every(function (u) { return Math.abs(u - y) >= lhR; })) ok = y;
      }
      if (ok == null) return;   // sem lugar: fica só na lista da legenda
      ocup.push(ok);
      o.push("<text x='" + (ml + 5) + "' y='" + ok.toFixed(1) + "' font-size='" + fz(10.5) + "' fill='" + q.r.cor + "' stroke='#fff' stroke-width='3' stroke-linejoin='round' paint-order='stroke' font-weight='600'>" + esc(q.r.cur) + "</text>");
    });
    // observado (quebra a linha em lacunas de mais de 45 dias)
    var dd = "", ant = null;
    vis.forEach(function (p) { if (p[ix] == null) { ant = null; return; } var d = dt(p[0]); dd += (ant && d - ant <= 45 * 864e5 ? " L" : " M") + X(d).toFixed(1) + " " + Y(p[ix]).toFixed(1); ant = d; });
    o.push("<path d='" + dd + "' fill='none' stroke='#17212b' stroke-width='2' stroke-linejoin='round'/>");
    if (vis.length < 40) vis.forEach(function (p) { if (p[ix] != null) o.push("<circle cx='" + X(dt(p[0])).toFixed(1) + "' cy='" + Y(p[ix]).toFixed(1) + "' r='2.2' fill='#17212b'/>"); });
    o.push("<line x1='" + X(tEnd).toFixed(1) + "' x2='" + X(tEnd).toFixed(1) + "' y1='" + y1 + "' y2='" + y2 + "' stroke='#17212b' stroke-dasharray='3 3'/>");
    var ticks = [], dIni = new Date(Date.UTC(t0.getUTCFullYear(), t0.getUTCMonth() + 1, 1)), larga = W / F > 700;
    var pm = S.per === "3m" ? 1 : S.per === "12m" ? (larga ? 1 : 2) : S.per === "5a" ? (larga ? 6 : 12) : Math.max(12, 12 * Math.ceil((tMax - t0) / 864e5 / 365 / (larga ? 14 : 8)));
    if (pm >= 12) dIni = new Date(Date.UTC(t0.getUTCFullYear() + 1, 0, 1));
    for (var tk = dIni; tk <= tMax; tk = new Date(Date.UTC(tk.getUTCFullYear(), tk.getUTCMonth() + pm, 1))) ticks.push(tk);
    ticks.forEach(function (tk) { var xx = X(tk).toFixed(1); o.push("<line x1='" + xx + "' x2='" + xx + "' y1='" + y2 + "' y2='" + (y2 + 4) + "' stroke='#9aa7b4'/><text x='" + xx + "' y='" + (y2 + 17 * F).toFixed(1) + "' font-size='" + fz(11) + "' text-anchor='middle' fill='#52606d'>" + (pm >= 12 ? tk.getUTCFullYear() : MES[tk.getUTCMonth()] + "/" + String(tk.getUTCFullYear()).slice(2)) + "</text>"); });
    var H = y2 + mbX;
    var cur = "<g class='rs-cur' visibility='hidden' pointer-events='none'><line stroke='#17212b' stroke-width='1' y1='" + y1 + "' y2='" + y2 + "'/><circle r='4.5' fill='#fff' stroke='#17212b' stroke-width='2'/></g>";
    var un = modo === "vol" ? "volume em hm³" : ambos ? unP + " e hm³" : unP;
    var perT = { "3m": "últimos 3 meses", "12m": "últimos 12 meses", "5a": "últimos 5 anos", tudo: "toda a série" }[S.per];
    var tit = "Volume de " + x.nome + " (" + un + "), " + perT + (comPrev ? ", com a faixa provável para os próximos 3 meses" : "");
    var lp2 = pts[pts.length - 1];
    var desc = "Última leitura em " + dBRa(iso(tEnd)) + ": " + nf(lp2[1], 1) + " " + unP + (lp2[2] != null ? " (" + vfmt(lp2[2]) + " hm³)" : "") + (lp2[3] != null ? ", cota " + nf(lp2[3], 2) + " m" : "") + ". ";
    var m0 = vis.length ? vis[0] : null; if (m0) desc += "No início do período (" + dBRa(m0[0]) + "): " + nf(m0[1], 1) + "%. ";
    if (banda.pct.length) { var bl = banda.pct.filter(function (b) { return b[0] <= +tEnd; }).pop(); if (bl) desc += "Na mesma data dos anos anteriores: mediana de " + nf(bl[2], 0) + "%, entre " + nf(bl[1], 0) + "% e " + nf(bl[3], 0) + "%. "; }
    if (comPrev) { var qq = x.prev[x.prev.length - 1]; desc += "Faixa provável (8 em cada 10 casos) para " + dBRa(qq.d) + ": entre " + nf(qq.p10, 0) + "% e " + nf(qq.p90, 0) + "%. "; }
    var rr = refs.filter(function (r) { return r.v != null; });
    if (rr.length) desc += "Referências: " + rr.map(function (r) { return r.n + " " + vfmt(r.v) + " hm³"; }).join("; ") + ".";
    // legenda
    var leg = [["linha", "#17212b", "", "volume medido"]];
    if (bd.length) leg.push(["area", "#e3e8ed", "", "mínimo a máximo dos anos anteriores"], ["linha", "#8a96a3", "2 3", "mediana dos anos anteriores"]);
    if (comPrev) leg.push(["area", "rgba(11,79,138,.30)", "", "faixa provável, 5 em 10 casos"], ["area", "rgba(11,79,138,.14)", "", "8 em 10 casos"], ["linha", "#0b4f8a", "5 4", "mediana prevista"]);
    var refLeg = refs.map(function (r) {
      var fora = rv.every(function (a) { return a[0] !== r; });
      return ["linha", r.cor, r.tr, r.n + ": " + (r.v != null ? vfmt(r.v) + " hm³" : "–") + (r.pct != null ? " (" + nf(Math.abs(r.pct) < .5 ? 0 : r.pct, 0) + "%)" : "") + (r.cota != null ? " · cota " + nf(r.cota, 2) + " m" : "") + (fora ? " (fora da escala)" : "")];
    });
    var amostra = function (l) {
      return "<svg class='rs-am' width='24' height='10' viewBox='0 0 24 10' aria-hidden='true'>" + (l[0] === "area" ? "<rect width='24' height='10' rx='2' fill='" + l[1] + "'/>" :
        "<line x1='0' x2='24' y1='5' y2='5' stroke='" + l[1] + "' stroke-width='2'" + (l[2] ? " stroke-dasharray='" + l[2] + "'" : "") + "/>") + "</svg>";
    };
    var svgIni = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 " + W + " " + H + "' width='" + W + "' height='" + H + "' font-family='system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif'";
    if (opc.exp) {
      // figura para baixar: título, legenda e fonte dentro da própria imagem (largura dos textos medida num canvas)
      var cx = document.createElement("canvas").getContext("2d"); cx.font = "11.5px system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif";
      var linhas = [], lx = ml, ly = H + 10, lh = 18;
      leg.concat(refLeg).forEach(function (l) { var w = 32 + cx.measureText(l[3]).width; if (lx + w > W - 12 && lx > ml) { lx = ml; ly += lh; } linhas.push([lx, ly, l]); lx += w + 16; });
      var Hx = ly + 40;
      var g = [svgIni.replace("viewBox='0 0 " + W + " " + H + "' width='" + W + "' height='" + H + "'", "viewBox='0 0 " + W + " " + Hx + "' width='" + W + "' height='" + Hx + "'") + "><rect width='100%' height='100%' fill='#fff'/>",
        "<text x='" + ml + "' y='26' font-size='19' font-weight='700' fill='#0b4f8a'>" + esc(x.nome) + " — volume armazenado</text>",
        "<text x='" + ml + "' y='48' font-size='13' fill='#52606d'>" + esc(un.charAt(0).toUpperCase() + un.slice(1) + " · " + perT + " · última leitura em " + dBRa(iso(tEnd)) + (x.municipio ? " · " + x.municipio : "")) + "</text>", o.join("")];
      linhas.forEach(function (q) {
        var l = q[2], xx = q[0], yy = q[1];
        g.push(l[0] === "area" ? "<rect x='" + xx + "' y='" + (yy - 9) + "' width='24' height='11' rx='2' fill='" + l[1] + "'/>" : "<line x1='" + xx + "' x2='" + (xx + 24) + "' y1='" + (yy - 4) + "' y2='" + (yy - 4) + "' stroke='" + l[1] + "' stroke-width='2'" + (l[2] ? " stroke-dasharray='" + l[2] + "'" : "") + "/>");
        g.push("<text x='" + (xx + 30) + "' y='" + yy + "' font-size='11.5' fill='#17212b'>" + esc(l[3]) + "</text>");
      });
      var fonte = (ons ? "ONS (dados hidrológicos abertos)" : "SAR/ANA (cota e leituras)") + (s.curva ? " · volume pela curva cota–volume do operador (" + (s.curva.dono || "") + ")" : "") + (refs.length ? " · referências: COCSB/INEMA, Informativo Barragens nº 35 (14/12/2026)" : "") + " · INEMA / Tempo e Clima · gerado em " + dBRa(iso(new Date(Date.now() - 108e5)));
      g.push("<text x='" + ml + "' y='" + (Hx - 12) + "' font-size='11' fill='#52606d'>" + esc(fonte) + "</text></svg>");
      return { svg: g.join(""), W: W, H: Hx };
    }
    var svg = svgIni + " role='slider' aria-roledescription='gráfico' tabindex='0' aria-valuemin='0' aria-valuemax='" + Math.max(0, vis.length - 1) + "' aria-labelledby='" + opc.id + "-t' aria-describedby='" + opc.id + "-d'><title id='" + opc.id + "-t'>" + esc(tit) + "</title><desc id='" + opc.id + "-d'>" + esc(desc + " Use as setas para percorrer as leituras.") + "</desc>" + o.join("") + cur +
      "<rect class='rs-hit' x='" + ml + "' y='" + y1 + "' width='" + (W - ml - mr) + "' height='" + (y2 - y1) + "' fill='transparent'/></svg>";
    var legH = "<figcaption class='rs-leg-g'>" + leg.map(function (l) { return "<span>" + amostra(l) + l[3] + "</span>"; }).join("") +
      "<span>linha tracejada vertical: última leitura</span></figcaption>" +
      (refLeg.length ? "<div class='rs-refs'>" + refLeg.map(function (l) { return "<span>" + amostra(l) + esc(l[3]) + "</span>"; }).join("") + "</div>" : "");
    return { svg: svg, leg: legH, W: W, H: H, X: X, Y: Y, ix: ix, c0: c0, t0: t0, tEnd: tEnd, tMax: tMax, vis: vis, banda: banda, comPrev: comPrev, modo: modo, ml: ml, mr: mr, mt: mt, y1: y1, y2: y2, mbX: mbX, refs: refs, unP: unP };
  }

  // controles do gráfico (na ficha e na janela ampliada): período e unidade em cima; o que mostrar; ações abaixo da legenda
  function controles(x, s) {
    var seg = function (nome, at, lst, chave) { return "<span class='rs-seg' role='group' aria-label='" + nome + "'>" + lst.map(function (b) { return "<button type='button' data-" + chave + "='" + b[0] + "' aria-pressed='" + (at === b[0]) + "'>" + b[1] + "</button>"; }).join("") + "</span>"; };
    var temRef = REFS[x.cod] && REFS[x.cod].refs && REFS[x.cod].refs.length;
    return "<div class='rs-gbar'>" + seg("Período do gráfico", S.per, [["3m", "3 meses"], ["12m", "12 meses"], ["5a", "5 anos"], ["tudo", "Tudo"]], "p") +
      (s.temVol ? seg("Unidade do gráfico", S.un, [["pct", "%"], ["vol", "hm³"]].concat(s.p2v ? [["ambos", "% e hm³"]] : []), "u") : "") + "</div>" +
      "<div class='rs-gctl'><span class='rs-lab'>Mostrar:</span>" + (x.prev && PREV_OK ? "<label><input type='checkbox' data-k='faixa'" + (S.faixa ? " checked" : "") + "> Faixa provável</label>" : "") +
      "<label><input type='checkbox' data-k='anos'" + (S.anos ? " checked" : "") + "> Anos anteriores</label>" +
      (temRef ? "<label><input type='checkbox' data-k='refs'" + (S.refs ? " checked" : "") + "> Referências</label>" : "") + "</div>";
  }
  function acoes(amp) {
    return "<div class='rs-gacoes'>" + (amp ? "" : "<button type='button' class='rs-ibt' data-a='amplia'><span aria-hidden='true'>⤢ </span>Ampliar</button>") +
      "<button type='button' class='rs-ibt' data-a='png' aria-label='Baixar PNG do gráfico'><span aria-hidden='true'>⤓ </span>PNG</button>" +
      "<button type='button' class='rs-ibt' data-a='svg' aria-label='Baixar SVG do gráfico'><span aria-hidden='true'>⤓ </span>SVG</button></div>";
  }
  function desenhaEm(x, g, amp) {
    var s = SER[x.cod]; if (!g || !s) return;
    if (!s.pts.length) { g.innerHTML = "<p class='rs-nota'>Sem série.</p>"; return; }
    if (S.un === "ambos" && !s.p2v) S.un = "pct";
    var larg = g.clientWidth || (amp ? 1000 : 560);
    var W = amp ? Math.round(Math.max(320, Math.min(1400, larg))) : Math.round(Math.max(330, Math.min(620, larg)));
    var fs = amp ? Math.min(1.3, Math.max(1, W / 800)) : 1;
    var hP = amp ? Math.round(Math.max(240, Math.min(560, window.innerHeight - 340))) : (W < 450 ? 220 : 240);
    var f = figura(x, { W: W, hP: hP, id: amp ? "rs-ga" : "rs-gf", fs: fs });
    g.innerHTML = controles(x, s) + "<figure class='rs-fig' style='margin:6px 0'><div class='rs-svgw'>" + f.svg + "<div class='rs-dica' hidden></div></div>" +
      "<div class='rs-leit' aria-hidden='true'></div>" + f.leg + "</figure>" + acoes(amp) + tabelaGraf(x, s, f);
    ligaGraf(x, g, f, amp);
  }
  function grafico(x) {
    desenhaEm(x, document.getElementById("rs-graf"), false);
    var dl = document.getElementById("rs-dlg"); if (dl && dl.open && dl.getAttribute("data-c") === x.cod) desenhaEm(x, document.getElementById("rs-dlg-g"), true);
  }
  function dicaTxt(x, s, f, p, prev) {
    var cv = function (v) { return s.p2v ? " (" + vfmt(s.p2v(v)) + " hm³)" : ""; };
    if (prev) return { h: "<b>Faixa provável para " + dBRa(prev.d) + "</b>Mediana: " + nf(prev.p50, 0) + "%" + cv(prev.p50) + "<br>5 em 10 casos: " + nf(prev.p25, 0) + "–" + nf(prev.p75, 0) + "%<br>8 em 10 casos: " + nf(prev.p10, 0) + "–" + nf(prev.p90, 0) + "%",
      t: "Faixa provável para " + dBRa(prev.d) + ": mediana " + nf(prev.p50, 0) + "%, 8 em 10 casos entre " + nf(prev.p10, 0) + "% e " + nf(prev.p90, 0) + "%" };
    var h = "<b>" + dBRa(p[0]) + "</b>Volume: " + (p[2] != null ? vfmt(p[2]) + " hm³<br>" : "") + nf(p[1], 1) + " " + f.unP + "<br>Cota: " + (p[3] != null ? nf(p[3], 2) + " m" : "–");
    if (p[4] === 2) h += "<br><small>sem cota válida: volume estimado pelo % do ONS</small>"; else if (p[4]) h += "<br><small>sem cota no SAR: cota estimada pelo volume do SAR</small>";
    var t = +dt(p[0]), b = null;
    f.banda.pct.forEach(function (q) { if (!b || Math.abs(q[0] - t) < Math.abs(b[0] - t)) b = q; });
    if (b && Math.abs(b[0] - t) > 6 * 864e5) b = null;
    if (b) h += "<br>Anos anteriores: mediana " + nf(b[2], 0) + "% (" + nf(b[1], 0) + "–" + nf(b[3], 0) + "%)";
    return { h: h, t: dBRa(p[0]) + ": " + (p[2] != null ? vfmt(p[2]) + " hm³, " : "") + nf(p[1], 1) + "%" + (p[3] != null ? ", cota " + nf(p[3], 2) + " m" : "") };
  }
  function ligaGraf(x, g, f, amp) {
    var s = SER[x.cod], svg = g.querySelector("svg"), dica = g.querySelector(".rs-dica"), leit = g.querySelector(".rs-leit"), cur = svg.querySelector(".rs-cur"), wrap = g.querySelector(".rs-svgw");
    var vis = f.vis, atual = -1, porPonteiro = false;
    var alvos = vis.map(function (p) { return { t: +dt(p[0]), p: p }; });
    if (f.comPrev) x.prev.forEach(function (r) { alvos.push({ t: +dt(r.d), prev: r }); });
    var toque = function () { return window.innerWidth < 600 || wrap.clientWidth < 360 || (window.matchMedia && matchMedia("(pointer:coarse)").matches); };
    function mostra(k) {
      if (k < 0 || k >= alvos.length) return;
      atual = k; var a = alvos[k], xx = f.X(a.t);
      var ln = cur.querySelector("line"), c = cur.querySelector("circle"); ln.setAttribute("x1", xx); ln.setAttribute("x2", xx);
      var v = a.prev ? (f.c0 === "pct" ? a.prev.p50 : (s.p2v ? s.p2v(a.prev.p50) : null)) : a.p[f.ix];
      if (v == null) c.setAttribute("visibility", "hidden"); else { c.setAttribute("visibility", "visible"); c.setAttribute("cx", xx); c.setAttribute("cy", f.Y(v)); }
      cur.setAttribute("visibility", "visible");
      var d = dicaTxt(x, s, f, a.p, a.prev);
      svg.setAttribute("aria-valuenow", Math.min(k, vis.length - 1)); svg.setAttribute("aria-valuetext", d.t);
      if (toque()) { leit.innerHTML = d.h.replace(/<br>/g, " · ").replace(/<\/b>/, "</b> "); leit.hidden = false; dica.hidden = true; return; }
      dica.innerHTML = d.h; dica.hidden = false; leit.hidden = true;
      var k2 = wrap.clientWidth / f.W, px = xx * k2, dw = dica.offsetWidth, dh = dica.offsetHeight;
      dica.style.left = Math.max(0, Math.min(wrap.clientWidth - dw, px + (px + dw + 14 > wrap.clientWidth ? -dw - 12 : 12))) + "px";
      // do lado oposto ao ponto, para não cobrir a curva
      var py = v == null ? 0 : f.Y(v) * k2, meio = (f.y1 + f.y2) / 2 * k2;
      dica.style.top = (py < meio ? Math.max(0, f.y2 * k2 - dh - 4) : (f.y1 + 4) * k2) + "px";
    }
    function esconde() { cur.setAttribute("visibility", "hidden"); dica.hidden = true; }
    function maisPerto(t) { var best = -1, bd = Infinity; alvos.forEach(function (a, k) { var d = Math.abs(a.t - t); if (d < bd) { bd = d; best = k; } }); return best; }
    function evt(ev) {
      var r = svg.getBoundingClientRect(), sx = (ev.clientX - r.left) * f.W / r.width;
      if (sx < f.ml - 4 || sx > f.W - f.mr + 4) { if (ev.pointerType === "mouse") esconde(); return; }
      mostra(maisPerto(+f.t0 + (sx - f.ml) / (f.W - f.ml - f.mr) * (f.tMax - f.t0)));
    }
    svg.addEventListener("pointerdown", function () { porPonteiro = true; }, true);
    svg.addEventListener("pointermove", evt); svg.addEventListener("pointerdown", evt);
    svg.addEventListener("pointerleave", function (ev) { if (ev.pointerType === "mouse") esconde(); });
    svg.addEventListener("focus", function () { if (!porPonteiro) mostra(vis.length - 1); porPonteiro = false; });
    svg.addEventListener("blur", esconde);
    svg.addEventListener("keydown", function (ev) {
      var k = atual < 0 ? vis.length - 1 : atual, salto = ev.shiftKey ? 30 : 1;
      if (ev.key === "ArrowLeft" || ev.key === "ArrowDown") k = Math.max(0, k - salto); else if (ev.key === "ArrowRight" || ev.key === "ArrowUp") k = Math.min(alvos.length - 1, k + salto);
      else if (ev.key === "PageDown") k = Math.max(0, k - 30); else if (ev.key === "PageUp") k = Math.min(alvos.length - 1, k + 30);
      else if (ev.key === "Home") k = 0; else if (ev.key === "End") k = vis.length - 1;
      else if (ev.key === "Escape") { if (!dica.hidden || cur.getAttribute("visibility") === "visible") { ev.preventDefault(); ev.stopPropagation(); esconde(); } return; } else return;
      ev.preventDefault(); mostra(k);
    });
    if (toque()) mostra(vis.length - 1); else leit.hidden = true;
    // controles
    g.querySelectorAll("[data-p]").forEach(function (b) { b.onclick = function () { S.per = b.getAttribute("data-p"); grafico(x); foco(amp, "[data-p='" + S.per + "']"); }; });
    g.querySelectorAll("[data-u]").forEach(function (b) { b.onclick = function () { S.un = b.getAttribute("data-u"); grafico(x); foco(amp, "[data-u='" + S.un + "']"); anun("Gráfico em " + b.textContent); }; });
    g.querySelectorAll("input[data-k]").forEach(function (c) { c.onchange = function () { S[c.getAttribute("data-k")] = c.checked; grafico(x); foco(amp, "input[data-k='" + c.getAttribute("data-k") + "']"); }; });
    g.querySelectorAll("[data-a]").forEach(function (b) {
      b.onclick = function () { var a = b.getAttribute("data-a"); if (a === "amplia") amplia(x); else baixaGraf(x, a); };
    });
  }
  function foco(amp, sel) { var r = document.getElementById(amp ? "rs-dlg-g" : "rs-graf"); var e = r && r.querySelector(sel); if (e) e.focus(); }
  function amplia(x) {
    var dl = document.getElementById("rs-dlg");
    if (!dl) {
      dl = document.createElement("dialog"); dl.id = "rs-dlg"; dl.className = "rs-dlg"; dl.setAttribute("aria-labelledby", "rs-dlg-t");
      dl.innerHTML = "<div class='rs-dlg-c'><div class='rs-dlg-h'><h3 id='rs-dlg-t'></h3><button type='button' class='rs-btn' id='rs-dlg-x' aria-label='Fechar o gráfico ampliado'><span aria-hidden='true'>✕</span><span class='rs-dlg-xt'> Fechar</span></button></div><div id='rs-dlg-g' class='rs-graf'></div><div class='rs-sr' id='rs-anun-d' aria-live='polite'></div></div>";
      RAIZ.appendChild(dl);
      dl.querySelector("#rs-dlg-x").onclick = function () { dl.close(); };
      dl.addEventListener("click", function (ev) { if (ev.target === dl) dl.close(); });
      dl.addEventListener("close", function () { var b = document.querySelector("#rs-graf [data-a='amplia']"); if (b) b.focus(); });
      var tr = null; window.addEventListener("resize", function () { clearTimeout(tr); tr = setTimeout(function () { if (dl.open && IDX[dl.getAttribute("data-c")]) desenhaEm(IDX[dl.getAttribute("data-c")], document.getElementById("rs-dlg-g"), true); }, 200); });
    }
    dl.setAttribute("data-c", x.cod);
    dl.querySelector("#rs-dlg-t").textContent = x.nome + " — volume armazenado";
    if (dl.showModal) dl.showModal(); else dl.setAttribute("open", "");
    desenhaEm(x, document.getElementById("rs-dlg-g"), true);
    dl.querySelector("#rs-dlg-x").focus();
  }
  function nomeArq(s) { return norm(s).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
  function baixaUrl(nome, url) { var a = document.createElement("a"); a.href = url; a.download = nome; document.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); }, 1500); }
  function svgPng(nome, xml, w, h) {
    return new Promise(function (ok, erro) {
      var img = new Image();
      img.onload = function () { var c = document.createElement("canvas"); c.width = w * 2; c.height = h * 2; var g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); baixaUrl(nome, c.toDataURL("image/png")); ok(); };
      img.onerror = function () { erro(new Error("não foi possível gerar a imagem")); };
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(xml);   // data: (o CSP do portal bloqueia blob: em img-src)
    });
  }
  function baixaGraf(x, tipo) {
    var f = figura(x, { W: 1000, hP: 360, exp: true }), nome = "reservatorio-" + nomeArq(x.nome) + "-" + { "3m": "3-meses", "12m": "12-meses", "5a": "5-anos", tudo: "serie" }[S.per] + "-" + ({ pct: "pct", vol: "hm3", ambos: "pct-hm3" }[SER[x.cod].temVol ? S.un : "pct"]);
    if (tipo === "svg") baixaUrl(nome + ".svg", "data:image/svg+xml;charset=utf-8," + encodeURIComponent("<?xml version='1.0' encoding='UTF-8'?>" + f.svg));
    else svgPng(nome + ".png", f.svg, f.W, f.H).catch(function () { anun("Não foi possível gerar a imagem."); });
  }
  function tabelaGraf(x, s, f) {
    var lin = [], M = s.M, t0 = f.t0, tEnd = f.tEnd;
    for (var d = new Date(Date.UTC(t0.getUTCFullYear(), t0.getUTCMonth() + 1, 1)); d <= tEnd; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + (S.per === "tudo" || S.per === "5a" ? 12 : 1), 1))) {
      var p = perto(M, d, 7), b = null;
      f.banda.pct.forEach(function (q) { if (!b || Math.abs(q[0] - d) < Math.abs(b[0] - d)) b = q; });
      if (b && Math.abs(b[0] - d) > 6 * 864e5) b = null;
      lin.push("<tr><td>" + dBRa(iso(d)) + "</td><td>" + (p ? nf(p[1], 1) + "%" : "–") + "</td><td>" + (p && p[2] != null ? vfmt(p[2]) : "–") + "</td><td>" + (p && p[3] != null ? nf(p[3], 2) : "–") + "</td><td>" + (b ? nf(b[2], 0) + "%" : "–") + "</td><td>" + (b ? nf(b[1], 0) + "–" + nf(b[3], 0) + "%" : "–") + "</td><td></td></tr>");
    }
    if (f.comPrev) x.prev.forEach(function (r) { lin.push("<tr><td>" + dBRa(r.d) + " (previsão)</td><td>–</td><td>–</td><td>–</td><td></td><td></td><td>mediana " + nf(r.p50, 0) + "%; " + nf(r.p25, 0) + "–" + nf(r.p75, 0) + "% (5 em 10); " + nf(r.p10, 0) + "–" + nf(r.p90, 0) + "% (8 em 10)</td></tr>"); });
    var refs = refsDe(x, s);
    return "<details class='rs-dados'><summary>Ver os dados do gráfico em tabela</summary><table><thead><tr><th>Data</th><th>%</th><th>hm³</th><th>Cota (m)</th><th>Mediana anos ant.</th><th>Mín–máx anos ant.</th><th>Faixa provável</th></tr></thead><tbody>" + lin.join("") + "</tbody></table>" +
      (refs.length ? "<table><thead><tr><th>Referência (COCSB/INEMA)</th><th>hm³</th><th>%</th><th>Cota (m)</th></tr></thead><tbody>" + refs.map(function (r) { return "<tr><td>" + esc(r.n) + "</td><td>" + vfmt(r.v) + "</td><td>" + (r.pct != null ? nf(r.pct, 1) + "%" : "–") + "</td><td>" + (r.cota != null ? nf(r.cota, 2) : "–") + "</td></tr>"; }).join("") + "</tbody></table>" : "") + "</details>";
  }
  function csvSerie(x) {
    serie(x).then(function (s) {
      var ons = x.fonte === "ONS", j = s.j, ic = j.campos.indexOf("cota"), iv = j.campos.indexOf("vol"), ip = j.campos.indexOf("pct");
      var cab = ["data", "cota (m)", s.curva ? "volume pela curva do operador (hm³)" : "volume (hm³)", ons ? "% do volume útil (ONS)" : (s.curva ? "% do volume máximo operacional" : "% da capacidade")];
      if (s.curva && !ons) cab.push("volume do SAR/ANA (hm³)", "% do SAR/ANA", "cota estimada pelo volume do SAR (dia sem cota)");
      if (ons) cab.push("afluência (m³/s)", "defluência (m³/s)");
      var raw = {}; j.s.forEach(function (l) { raw[l[0]] = l; });
      var linhas = [cab].concat(s.pts.map(function (p) {
        var l = raw[p[0]], r = [p[0], p[3], p[2] != null ? +p[2].toFixed(3) : null, +p[1].toFixed(2)];
        if (s.curva && !ons) r.push(iv >= 0 ? l[iv] : null, ip >= 0 ? l[ip] : null, p[4] ? "sim" : "");
        if (ons) r.push(l[j.campos.indexOf("afl")], l[j.campos.indexOf("defl")]);
        return r;
      }));
      if (window.INEMA && INEMA.csv) return INEMA.csv("reservatorio_" + x.cod + ".csv", linhas);
      var t = linhas.map(function (l) { return l.map(function (v) { return v == null ? "" : String(v).replace(".", ","); }).join(";"); }).join("\r\n");
      baixaUrl("reservatorio_" + x.cod + ".csv", "data:text/csv;charset=utf-8," + encodeURIComponent("﻿" + t));
    });
  }
  // mapa em PNG: figura desenhada (limite, RPGA e marcadores com a cor do modo atual), sem o mapa de fundo
  var CAMC = { lim: null, rp: null };
  function mapaPng() {
    var pts = R.filter(function (x) { return x.lat != null; }), bb = [-46.7, -18.4, -37.3, -8.5];
    var lat0 = (bb[1] + bb[3]) / 2 * Math.PI / 180, MW = 900, k = MW / ((bb[2] - bb[0]) * Math.cos(lat0)), MH = Math.round((bb[3] - bb[1]) * k);
    var W = 1100, top = 92, H = top + MH + 150, ox = 40;
    var c = document.createElement("canvas"); c.width = W * 2; c.height = H * 2; var g = c.getContext("2d"); g.scale(2, 2);
    var X = function (lo) { return ox + (lo - bb[0]) * Math.cos(lat0) * k; }, Y = function (la) { return top + (bb[3] - la) * k; };
    g.fillStyle = "#fff"; g.fillRect(0, 0, W, H);
    g.fillStyle = "#0b4f8a"; g.font = "bold 24px Arial, sans-serif"; g.fillText("Reservatórios da Bahia — " + (S.cor === "v30" ? "variação do volume em 30 dias" : S.cor === "prev" ? "faixa provável para 3 meses (mediana)" : "volume armazenado"), ox, 38);
    var f = D.fontes || {};
    g.fillStyle = "#52606d"; g.font = "15px Arial, sans-serif";
    g.fillText("Leituras SAR/ANA até " + dBRa((f.sar || {}).ultima_leitura) + " · ONS até " + dBRa((f.ons || {}).ultima_leitura) + (S.rpga || S.q || S.fx ? " · em destaque: reservatórios do filtro atual" : ""), ox, 64);
    var anel = function (cam, cor, lw, tr) {
      if (!cam) return; g.strokeStyle = cor; g.lineWidth = lw; g.setLineDash(tr || []);
      (cam.f || []).forEach(function (ft) { ft.g.forEach(function (a) { g.beginPath(); a.forEach(function (q, i) { if (i) g.lineTo(X(q[0]), Y(q[1])); else g.moveTo(X(q[0]), Y(q[1])); }); g.closePath(); g.stroke(); }); });
      g.setLineDash([]);
    };
    anel(CAMC.rp, "#8a96a3", 1, [4, 3]); anel(CAMC.lim, "#17212b", 1.8);
    // hachura das leituras de 8 a 30 dias (listras brancas diagonais sobre a cor)
    var pc = document.createElement("canvas"); pc.width = pc.height = 6; var pg = pc.getContext("2d");
    pg.strokeStyle = "rgba(255,255,255,.85)"; pg.lineWidth = 1.6; pg.beginPath(); pg.moveTo(-1, 7); pg.lineTo(7, -1); pg.moveTo(-1, 1); pg.lineTo(1, -1); pg.moveTo(5, 7); pg.lineTo(7, 5); pg.stroke();
    var hach = g.createPattern(pc, "repeat"), caixas = [], rots = [];
    pts.slice().sort(function (a, b) { return (b.capacidade_hm3 || 0) - (a.capacidade_hm3 || 0); }).forEach(function (x) {
      var s = Math.round(tam(x) * 1.15), cx = X(x.lon), cy = Y(x.lat), cc = corMarc(x), p = pctPrin(x), h = p == null ? 0 : Math.max(4, Math.min(100, p));
      if (S.cor === "prev") { var q = prev3(x); h = q ? Math.max(4, Math.min(100, q.p50)) : 0; }
      g.globalAlpha = passa(x) ? 1 : .25;
      var x0 = cx - s / 2, y0 = cy - s / 2, par = x.est === "parado" || x.est === "sem";
      g.fillStyle = par ? "#dfe5eb" : "#fff"; g.fillRect(x0, y0, s, s);
      if (!par) { g.fillStyle = cc.c; g.fillRect(x0, y0 + s * (1 - h / 100), s, s * h / 100); if (x.est === "defasado") { g.fillStyle = hach; g.fillRect(x0, y0 + s * (1 - h / 100), s, s * h / 100); } }
      caixas.push([x0 - 1, y0 - 1, x0 + s + 1, y0 + s + 1]);
      g.strokeStyle = "#17212b"; g.lineWidth = x.fonte === "ONS" ? 2.6 : 1.3; g.setLineDash(par ? [3, 2] : []); g.strokeRect(x0, y0, s, s); g.setLineDash([]);
      if (x.fonte === "ONS" || (x.capacidade_hm3 || 0) >= 200) rots.push({ t: x.nome.replace(/ \(.*\)/, "") + (p != null ? " " + nf(p, 0) + "%" : ""), cx: cx, cy: cy, s: s, a: passa(x) ? 1 : .25 });
      g.globalAlpha = 1;
    });
    // rótulos depois dos marcadores, sem cobrir outro rótulo nem outro marcador (direita, esquerda, acima, abaixo; depois mais longe, com linha de chamada)
    g.font = "bold 12px Arial";
    var cruza = function (b, l) { return !(b[2] <= l[0] || b[0] >= l[2] || b[3] <= l[1] || b[1] >= l[3]); };
    var ocup = [];
    rots.sort(function (a, b) { return a.cy - b.cy; }).forEach(function (r) {
      var w = g.measureText(r.t).width, hs = r.s / 2, cand = [];
      [0, 14, 28, 42].forEach(function (d) {
        cand.push([r.cx + hs + 4 + d, r.cy + 4], [r.cx - hs - 4 - w - d, r.cy + 4], [r.cx - w / 2, r.cy - hs - 5 - d], [r.cx - w / 2, r.cy + hs + 14 + d],
          [r.cx + hs + 4, r.cy + 4 - 14 - d], [r.cx + hs + 4, r.cy + 4 + 14 + d], [r.cx - hs - 4 - w, r.cy + 4 - 14 - d], [r.cx - hs - 4 - w, r.cy + 4 + 14 + d]);
      });
      var esc = null;
      for (var i = 0; i < cand.length && !esc; i++) {
        var b = [cand[i][0] - 1, cand[i][1] - 11, cand[i][0] + w + 1, cand[i][1] + 3];
        if (b[0] < 4 || b[2] > W - 4 || b[1] < top) continue;
        if (ocup.concat(caixas).every(function (o) { return !cruza(b, o); })) esc = [cand[i], b, i >= 8];
      }
      if (!esc) { var c0 = cand[0]; esc = [c0, [c0[0], c0[1] - 11, c0[0] + w, c0[1] + 3], false]; }
      ocup.push(esc[1]);
      g.globalAlpha = r.a;
      if (esc[2]) { var bx = esc[1], ax = Math.max(bx[0], Math.min(bx[2], r.cx)), ay = Math.max(bx[1], Math.min(bx[3], r.cy)); g.strokeStyle = "#52606d"; g.lineWidth = 1; g.beginPath(); g.moveTo(r.cx, r.cy); g.lineTo(ax, ay); g.stroke(); }
      g.lineWidth = 3; g.strokeStyle = "#fff"; g.lineJoin = "round"; g.strokeText(r.t, esc[0][0], esc[0][1]); g.fillStyle = "#17212b"; g.fillText(r.t, esc[0][0], esc[0][1]);
      g.globalAlpha = 1;
    });
    // legenda
    var ly = top + MH + 26, lx = ox;
    var itens = S.cor === "v30" ? VAR.map(function (v) { return [v[1], v[3]]; }) : ORD_FX.map(function (kk) { return [FX[kk].c, FX[kk].r]; });
    itens.push(["#4f7fae", "leitura de 8 a 30 dias", 1], ["#dfe5eb", "sem leitura há mais de 30 dias", 0, 1]);
    g.font = "14px Arial";
    itens.forEach(function (it) {
      var w = g.measureText(it[1]).width + 34; if (lx + w > W - 30) { lx = ox; ly += 24; }
      g.fillStyle = it[0]; g.fillRect(lx, ly - 12, 16, 16); if (it[2]) { g.fillStyle = hach; g.fillRect(lx, ly - 12, 16, 16); }
      g.strokeStyle = "#17212b"; g.lineWidth = 1; g.setLineDash(it[3] ? [3, 2] : []); g.strokeRect(lx, ly - 12, 16, 16); g.setLineDash([]);
      g.fillStyle = "#17212b"; g.fillText(it[1], lx + 22, ly + 1); lx += w;
    });
    g.fillStyle = "#52606d"; g.font = "13px Arial";
    g.fillText("Preenchimento = " + (S.cor === "prev" ? "volume provável (mediana)" : "% do volume") + " · tamanho = capacidade · borda grossa = ONS (% do volume útil)", ox, ly + 30);
    g.fillText("Fontes: SAR/ANA, ONS; volume pela curva cota–volume do operador (CERB, DNOCS, Codevasf) quando disponível · Elaboração: INEMA / Tempo e Clima", ox, ly + 52);
    baixaUrl("reservatorios-bahia-" + (S.cor === "v30" ? "variacao-30-dias" : S.cor === "prev" ? "previsao-3-meses" : "volume") + "-" + D.hoje + ".png", c.toDataURL("image/png"));
  }
  function csvTabela() {
    var lin = [["código", "reservatório", "fonte", "rio", "município", "RPGA", "latitude", "longitude", "capacidade (hm³)", "data da leitura", "idade (dias)", "situação da leitura",
      "volume (%)", "unidade do %", "volume (hm³)", "cota (m)", "variação 7 dias (p.p.)", "variação 30 dias (p.p.)", "mesma data: mediana (%)", "mesma data: mínimo (%)", "mesma data: máximo (%)", "anos",
      "previsão 3 meses: data", "previsão: P10 (%)", "previsão: mediana (%)", "previsão: P90 (%)", "área de contribuição (km²)", "cota de alerta ou mínima", "diferença até essa cota (m)"]];
    R.filter(function (x) { return passa(x); }).forEach(function (x) {
      var u = x.u || {}, q = prev3(x);
      lin.push([x.cod, x.nome, x.fonte, x.rio, x.municipio, x.rpga, x.lat, x.lon, x.capacidade_hm3, u.d, x.idade, x.est, u.pct, unidadeX(x),
        u.vol, u.cota, x.v7 ? x.v7.pp : null, x.v30 ? x.v30.pp : null, x.md ? x.md.med : null, x.md ? x.md.min : null, x.md ? x.md.max : null, x.md ? x.md.n : null,
        q ? q.d : null, q ? q.p10 : null, q ? q.p50 : null, q ? q.p90 : null, x.area_km2, (seloCota(x) || {}).t || null, seloCota(x) ? Math.round(100 * seloCota(x).d) / 100 : null]);
    });
    if (window.INEMA && INEMA.csv) return INEMA.csv("reservatorios_bahia_" + D.hoje + ".csv", lin);
    var t = lin.map(function (l) { return l.map(function (v) { if (v == null) return ""; if (typeof v === "number") return String(v).replace(".", ","); v = String(v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(";"); }).join("\r\n");
    var a = document.createElement("a"); a.href = "data:text/csv;charset=utf-8," + encodeURIComponent("﻿" + t); a.download = "reservatorios_bahia.csv"; document.body.appendChild(a); a.click(); a.remove();
  }

  // ------------------------------------------------------------------ sobre
  function sobre() {
    var val = R.filter(function (x) { return x.val; }).sort(function (a, b) { return (b.val.ok - a.val.ok) || a.nome.localeCompare(b.nome); });
    document.getElementById("rs-sobre-c").innerHTML = "<ul class='rs-nota' style='font-size:.9em;color:var(--tx)'>" +
      "<li><b>Fontes.</b> Açudes: Sistema de Acompanhamento de Reservatórios (SAR) da ANA, com leituras enviadas pelos operadores (INEMA, Embasa, DNOCS, Codevasf, Chesf e outros). Sobradinho, Itaparica (Luiz Gonzaga) e Pedra do Cavalo: dados hidrológicos abertos do ONS. O robô do INEMA lê as duas fontes duas vezes ao dia e guarda a série diária de cada reservatório.</li>" +
      "<li><b>O que é o %.</b> No SAR, o “Volume (%)” é o volume armazenado dividido pela capacidade total (volume total, incluindo o volume morto), e não o volume útil. No ONS, é a % do volume útil (entre o nível mínimo operacional e o máximo). Por isso os dois grupos ficam separados na tabela e nas somas. Acima de 100%: nos açudes, o nível passou da cota de referência, em geral vertendo pelo sangradouro (volume passageiro); em França e Ponto Novo, o 100% já inclui o volume retido pelas fusegates acima da soleira fixa. No ONS, acima de 100% do volume útil o reservatório ocupa o volume de espera para cheias (caso de Pedra do Cavalo).</li>" +
      "<li><b>Curvas cota–volume dos operadores.</b> Nos açudes com curva enviada pela COCSB/INEMA (CERB, DNOCS e Codevasf; planilhas de 2024–2025), o volume é calculado pela cota lida no SAR com a curva do operador (cotas isoladas, típicas de erro de digitação, ficam de fora; num dia sem cota, ela é estimada pelo volume do SAR), e o % é o volume dividido pelo volume máximo operacional publicado no Informativo Barragens da COCSB/INEMA (sem esse valor, o volume na soleira do sangradouro ou a capacidade do SAR). É a mesma conta do Informativo; quando o volume publicado não bate com a curva do operador na cota máxima operacional (Pedras Altas, Ceraíma), o 100% é o volume da curva nessa cota. A curva do SAR/ANA dá volumes diferentes em alguns açudes (Pedras Altas, Ponto Novo, Champrão, Truvisco, Anagé, Luiz Vieira, Cocorobó). Em Pedra do Cavalo, o % continua o do volume útil do ONS e o volume em hm³ vem da curva da CERB. Ipitanga I usa a curva da Embasa; Cova da Mandioca e Estreito, a curva atual da Codevasf (2025). Nos demais (Chesf, outras barragens da Embasa, Morrinhos, Sohen, Quicé, Serrote e outros), ficam o volume e o % do SAR.</li>" +
      "<li><b>Referências no gráfico.</b> Volumes máximos operacionais (com e sem fusegate), volume máximo maximorum, volumes mínimos (descarga de fundo, comportas), adufas e cotas de alerta 01, 02 e 03 (horizontes de atendimento) e de alerta da ANA, como publicados no Relatório de Monitoramento de Barragens e no Informativo Barragens nº 35 da COCSB/INEMA (14/12/2026); soleiras do canal da Codevasf (Cova da Mandioca e Estreito); em Pedra do Cavalo, também o nível máximo normal (120 m), o limite para o volume de espera de cheias de dezembro a março (114,5 m; 119,0 m em novembro e 119,5 m em abril) e as faixas da Regra Operativa Provisória do INEMA (dez/2019: abaixo de 113,5 m, vazão média de 12 m³/s; abaixo de 112,5 m, 3 m³/s). A cota de cada referência é a publicada ou, sem ela, a da curva do operador para o volume publicado.</li>" +
      "<li><b>Faixas de volume.</b> " + ["mb", "b", "mod", "med", "a", "ch"].map(function (k) { return FX[k].n + ": " + FX[k].r; }).join("; ") + ".</li>" +
      "<li><b>Leituras antigas.</b> Até 7 dias: atual. De 8 a 30 dias: mostrada com hachura e ainda entra nas somas. Mais de 30 dias: em cinza, fora das contagens e das somas (“sem medição recente”). Sem faixa provável para leitura com mais de 7 dias.</li>" +
      "<li><b>Variação em 7 e 30 dias.</b> Diferença em pontos percentuais (p.p.) para a leitura mais próxima de 7 ou 30 dias antes (até 3 dias de diferença); sem leitura nesse intervalo, aparece “lacuna”.</li>" +
      "<li><b>Mesma data em anos anteriores.</b> Leitura mais próxima da mesma data (até 7 dias) em cada ano anterior da série. A posição do volume atual (percentil) só aparece com pelo menos 10 anos.</li>" +
      "<li><b>Somas por RPGA.</b> Soma dos volumes dividida pela soma das capacidades, só com açudes do SAR com leitura de até 30 dias.</li>" +
      "<li><b>Faixa provável (experimental).</b> Para cada reservatório, o robô aplica ao volume atual as variações que ocorreram em anos anteriores na mesma época (janela de um mês para cada lado) e alarga a faixa conforme os erros que o método teria cometido no passado (calibração com dados anteriores a cada data). É publicada só para reservatórios com pelo menos 10 anos de série que, no teste, erraram em média pelo menos 10% menos que supor “fica como está” e cuja faixa de 8 em 10 casos conteve o valor real em pelo menos 75% das vezes. Não usa a previsão do tempo nem considera mudanças na operação. Não substitui as informações dos operadores, da ANA e do ONS.</li>" +
      "<li><b>Chuva na bacia.</b> Média dos municípios da área de contribuição, ponderada pela área de cada um dentro da bacia (base hidrográfica ottocodificada da ANA), com a chuva do CHIRPS por município do painel de Chuva e a normal 1991–2020. Área de contribuição aproximada.</li>" +
      "<li><b>Limitações.</b> Coordenadas aproximadas (centro do espelho d’água; Bandeira de Melo pela barragem, da lista da COMON/INEMA; Gasparino pela sede do município). Nos açudes sem curva do operador, a capacidade e a curva cota–volume são as do SAR/ANA e podem estar desatualizadas. Afluência e defluência só existem para os reservatórios do ONS.</li></ul>" +
      "<p class='rs-nota'><b>Validação da faixa provável</b> (ganho = quanto o erro médio diminui em relação a “fica como está”; cobertura = % de vezes em que o valor real caiu na faixa de 8 em 10 casos), em 1, 2 e 3 meses:</p>" +
      "<div style='overflow:auto'><table><thead><tr><th>Reservatório</th><th>Anos</th><th>Ganho (1/2/3 meses)</th><th>Cobertura (1/2/3 meses)</th><th>Faixa provável</th></tr></thead><tbody>" +
      val.map(function (x) { var v = x.val, f = function (a) { return a.map(function (q) { return q == null ? "–" : q + "%"; }).join(" / "); }; return "<tr><td>" + esc(x.nome) + "</td><td>" + v.anos + "</td><td>" + f(v.ganho) + "</td><td>" + f(v.cob80) + "</td><td>" + (v.ok ? (x.prev ? "publicada" : "aprovada (sem leitura recente)") : esc(v.motivo || "não")) + "</td></tr>"; }).join("") +
      "</tbody></table></div><p class='rs-nota'>Dúvidas: Sala de Situação do INEMA.</p>";
  }

  // ------------------------------------------------------------------ eventos
  function liga() {
    var sel = document.getElementById("rs-rpga");
    Array.from(new Set(R.map(function (x) { return x.rpga; }).filter(Boolean))).sort().forEach(function (r) { var o = document.createElement("option"); o.value = r; o.textContent = rpgaCurta(r); sel.appendChild(o); });
    sel.onchange = function () { S.rpga = sel.value; refaz(); };
    var q = document.getElementById("rs-q"), tq = null;
    q.oninput = function () { clearTimeout(tq); tq = setTimeout(function () { S.q = q.value.trim(); refaz(); }, 200); };
    document.getElementById("rs-sits").onclick = function (ev) {
      var b = ev.target.closest(".rs-sit"); if (!b) return;
      var k = b.getAttribute("data-fx"); S.fx = S.fx === k ? "" : k;
      this.querySelectorAll(".rs-sit").forEach(function (o) { o.setAttribute("aria-pressed", o.getAttribute("data-fx") === S.fx); });
      refaz(); anun(S.fx ? "Filtro: " + (S.fx === "sd" ? "sem leitura há mais de 7 dias" : FX[S.fx].r) : "Filtro de faixa removido");
    };
    document.getElementById("rs-cor").onclick = function (ev) {
      var b = ev.target.closest("button"); if (!b) return;
      S.cor = b.getAttribute("data-c");
      this.querySelectorAll("button").forEach(function (o) { o.setAttribute("aria-pressed", o === b); });
      atualizaMapa(); anun("Cor do mapa: " + b.textContent);
    };
    document.getElementById("rs-tabw").onclick = function (ev) {
      var o = ev.target.closest("button[data-o]");
      if (o) { var k = o.getAttribute("data-o"); if (S.ord === k) S.desc = !S.desc; else { S.ord = k; S.desc = k === "pct" || k === "hm3"; } tabela(); var nb = document.querySelector(P + "button[data-o='" + k + "']"); if (nb) nb.focus(); return; }
      if (ev.target.closest("[data-limpa]")) { limpa(); return; }
      var n = ev.target.closest("button.nm"); if (n) { abre(n.getAttribute("data-c")); var ft = document.getElementById("rs-ft"); if (ft && window.innerWidth >= 900) ft.focus({ preventScroll: true }); }
    };
    document.getElementById("rs-limpa").onclick = limpa;
    document.getElementById("rs-csv").onclick = csvTabela;
    document.getElementById("rs-mpng").onclick = function () { try { mapaPng(); } catch (e) { anun("Não foi possível gerar o mapa."); } };
    document.getElementById("rs-como").onclick = function () { document.getElementById("rs-sobre").open = true; };
  }
  function limpa() {
    S.q = ""; S.rpga = ""; S.fx = "";
    document.getElementById("rs-q").value = ""; document.getElementById("rs-rpga").value = "";
    document.querySelectorAll(P + ".rs-sit").forEach(function (o) { o.setAttribute("aria-pressed", "false"); });
    refaz(); anun("Filtros removidos");
  }
  function refaz() { tabela(); atualizaMapa(); }

  // ------------------------------------------------------------------ início
  function inicia() {
    monta();
    carregaCss("https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css");
    var pl = window.L ? Promise.resolve() : carregaScript("https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js").catch(function () { /* segue sem mapa */ });
    Promise.all([dadosJ(RAMO, "reservatorios/atual.json"), pl, aux()]).then(function (r) {
      D = r[0]; R = D.reservatorios || []; IDX = {};
      R.forEach(function (x) { IDX[x.cod] = x; });
      topo(); faixaSelo(); liga(); tabela(); totais(); sobre(); iniciaMapa();
      var q = new URLSearchParams(location.search).get("reservatorio");
      if (q) {
        var alvo = IDX[q] || IDX[q.toUpperCase()] || R.filter(function (x) { return norm(x.nome) === norm(q) || norm(x.nome).indexOf(norm(q)) === 0; })[0];
        if (alvo) abre(alvo.cod);
      }
    }).catch(function (e) {
      RAIZ.innerHTML = "<div class='rs-banner' role='alert' style='background:#fff4e0;border-color:#f0c27a'><span aria-hidden='true'>⚠</span><div>Não foi possível carregar os dados dos reservatórios agora (" + esc(e && e.message) + "). Tente novamente em alguns minutos. " +
        "<button type='button' class='rs-btn' id='rs-tenta'>Tentar de novo</button> <a class='rs-btn' href='https://www.ana.gov.br/sar/' target='_blank' rel='noopener'>Ver no SAR/ANA ↗</a></div></div>";
      var b = document.getElementById("rs-tenta"); if (b) b.onclick = function () { RAIZ.removeAttribute("data-montado"); inicia(); };
    });
  }
  inicia();
})();
