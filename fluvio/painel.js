/* INEMA · Meteorologia — Rios da Bahia: nível (cota), chuva e vazão das estações telemétricas da ANA.
   Monta a página dentro de #inema-rios. Dados no ramo "fluvio-dados" (robô fluvio/atualizar_ana.py, de hora em hora),
   servidos pelo jsDelivr: o info.json é lido pelo ramo e os demais arquivos pelo commit gravado nele.
   Cotas de referência (estiagem, atenção, alerta, emergência): fluvio/cotas_referencia.json (boletim da Sala de Situação).
   Exportações: boletins diário e mensal em Word (.docx, biblioteca "docx" carregada só na hora), CSV da tabela, CSV das séries e PNG do gráfico. */
(function () {
  "use strict";
  var REPO = "aldirioalmeida-cpu/previsao-municipios-ba", CDN = "https://cdn.jsdelivr.net/gh/" + REPO;
  var BASE_INFO = (window.INEMA_RIOS_BASE || (CDN + "@fluvio-dados/")) + "fluvio/", BASE = BASE_INFO;
  var CAM = window.INEMA_RIOS_CAMADAS || (CDN + "@main/estacoes/camadas/");
  // cotas de referência: da mesma pasta (mesmo commit) do painel.js, para a página fixada não depender do cache de @main
  var REFURL = window.INEMA_RIOS_REF || (/\/painel\.js([?#].*)?$/.test((document.currentScript || {}).src || "") ? document.currentScript.src.replace(/painel\.js([?#].*)?$/, "cotas_referencia.json") : CDN + "@main/fluvio/cotas_referencia.json");
  var LOGO = window.INEMA_RIOS_LOGO || (CDN + "@main/pagina/logo-inema.png");
  var CAB = window.INEMA_RIOS_CAB || (CDN + "@main/fluvio/boletim_cabecalho.jpg");   // faixa do cabeçalho do boletim
  var CAPA = window.INEMA_RIOS_CAPA || (CDN + "@main/fluvio/capa_mensal.jpg");     // arte da capa do boletim mensal (faixa do mês em branco)
  var ACESSO = window.INEMA_RIOS_ACESSO || (CDN + "@main/fluvio/acesso.json");      // usuário e hash da senha do boletim
  var DOCX = "https://cdn.jsdelivr.net/npm/docx@9.16.2/dist/index.iife.js";
  // previsão hidrológica: módulo fluvio/previsao.js, da mesma pasta (e do mesmo commit) deste arquivo, carregado só quando pedido
  var PREV_JS = window.INEMA_RIOS_PREV_JS || (/\/painel\.js([?#].*)?$/.test((document.currentScript || {}).src || "") ? document.currentScript.src.replace(/painel\.js([?#].*)?$/, "previsao.js") : CDN + "@main/fluvio/previsao.js");
  var AQUI = /^(.*\/)fluvio\/painel\.js/.exec((document.currentScript || {}).src || "");   // mesma versão (commit) deste arquivo
  var RAIZ = document.getElementById("inema-rios");
  // boletins em Word só na área de uso interno (página com senha, que define INEMA_RIOS_INTERNO antes de carregar este arquivo)
  // (ou quem entrou na página "Uso interno": chave "inema-interno" no sessionStorage, que vale até fechar a aba)
  var INTERNO = !!window.INEMA_RIOS_INTERNO;
  try { if (sessionStorage.getItem("inema-interno") === "ok") { INTERNO = true; sessionStorage.setItem("inema-rios-boletim", "ok"); } } catch (er) { /* ignora */ }
  if (!RAIZ) return;

  // ------------------------------------------------------------------ estilos
  var CSS =
    "#inema-rios{--az:#0b4f8a;--az2:#e8f1fa;--tx:#17212b;--tx2:#52606d;--ln:#dde3ea;--fd:#f4f7fa;--r:14px;font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:var(--tx);font-size:15px;line-height:1.45;max-width:1440px;margin:0 auto}" +
    "#inema-rios *{box-sizing:border-box}" +
    "#inema-rios :focus-visible{outline:3px solid #0b4f8a!important;outline-offset:2px!important}" +
    "#inema-rios button{font:inherit;cursor:pointer}" +
    "#inema-rios .ir-exc,#inema-rios .ir-exf{border-left:4px solid #8a5a00;background:#fff8e6;border-radius:8px;padding:10px 14px;margin:0 0 12px;font-size:.93em}#inema-rios .ir-exc ul{margin:4px 0 0;padding-left:18px}#inema-rios .ir-exc button{border:0;background:none;padding:0;color:var(--az);text-decoration:underline;text-align:left}#inema-rios .ir-exc>button{margin-top:6px;font-weight:600}#inema-rios .ir-exf{margin:8px 0;padding:7px 11px}" +
    "#inema-rios .ir-top{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:10px 20px;margin:0 0 14px}" +
    "#inema-rios h2{margin:0;color:var(--az);font-size:1.3em;line-height:1.15;letter-spacing:-.01em}" +
    "#inema-rios .ir-nav{margin:4px 0 0;font-size:.86em;display:flex;flex-wrap:wrap;gap:2px 12px;color:var(--tx2)}#inema-rios .ir-nav a{color:var(--az)}" +
    "#inema-rios .ir-at{display:inline-flex;align-items:center;gap:6px;font-size:.84em;color:var(--tx2);background:var(--fd);border:1px solid var(--ln);border-radius:999px;padding:5px 12px}" +
    "#inema-rios .ir-at i{width:8px;height:8px;border-radius:50%;background:#2e7d32;display:inline-block}" +
    "#inema-rios .ir-btn{border:1px solid #9aa7b4;background:#fff;color:var(--tx);border-radius:10px;padding:7px 14px;min-height:38px;font-size:.9em;display:inline-flex;align-items:center;gap:6px}" +
    "#inema-rios .ir-btn:hover{background:var(--fd)}#inema-rios .ir-btn.pri{background:var(--az);border-color:var(--az);color:#fff}#inema-rios .ir-btn.pri:hover{background:#093f6f}" +
    "#inema-rios .ir-btn[disabled]{opacity:1;color:#6b7785;background:#f1f4f7;border-color:#d5dce3;cursor:not-allowed}" +
    "#inema-rios .ir-sits{display:grid;grid-template-columns:repeat(9,minmax(0,1fr));gap:8px;margin:0 0 10px}" +
    "#inema-rios .ir-sit{text-align:left;background:#fff;border:1px solid var(--ln);border-radius:12px;padding:8px 10px;border-left:6px solid var(--c);min-height:64px;color:var(--tx)}" +
    "#inema-rios .ir-sit b{display:block;font-size:1.35em;font-variant-numeric:tabular-nums;line-height:1.1}#inema-rios .ir-sit span{font-size:.78em;color:var(--tx2);line-height:1.2;display:block}" +
    "#inema-rios .ir-sit[aria-pressed=true]{background:var(--az2);border-color:var(--az);box-shadow:inset 0 0 0 1px var(--az)}" +
    "#inema-rios .ir-kpis{display:flex;flex-wrap:wrap;gap:6px 18px;margin:0 0 12px;font-size:.88em;color:var(--tx2)}#inema-rios .ir-kpis b{color:var(--tx);font-variant-numeric:tabular-nums}" +
    "#inema-rios .ir-ctl{display:flex;flex-wrap:wrap;gap:8px 10px;align-items:center;margin:0 0 12px;padding:10px;background:var(--fd);border:1px solid var(--ln);border-radius:var(--r)}" +
    "#inema-rios .ir-ctl input,#inema-rios .ir-ctl select,#inema-rios .ir-modal input,#inema-rios .ir-modal select,#inema-rios .ir-modal textarea{font:inherit;font-size:.92em;border:1px solid #9aa7b4;border-radius:10px;padding:6px 10px;min-height:38px;background:#fff;color:var(--tx)}" +
    "#inema-rios .ir-ctl input[type=search]{flex:1 1 220px;min-width:0}#inema-rios .ir-ctl select{max-width:260px;min-width:0;text-overflow:ellipsis}#inema-rios .ir-t td.rp{white-space:normal;min-width:180px;max-width:240px}#inema-rios .ir-sit span{font-size:.84em}" +
    "#inema-rios .ir-multi{position:relative;max-width:300px;min-width:0}#inema-rios .ir-multi>summary{list-style:none;cursor:pointer;font-size:.92em;border:1px solid #9aa7b4;border-radius:10px;padding:6px 30px 6px 10px;min-height:38px;box-sizing:border-box;display:flex;align-items:center;background:#fff;color:var(--tx);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;position:relative}" +
    "#inema-rios .ir-multi>summary::-webkit-details-marker{display:none}#inema-rios .ir-multi>summary::after{content:'\\25BE';position:absolute;right:10px;color:#52606d}#inema-rios .ir-multi[open]>summary{border-color:var(--az,#0b4f8a);box-shadow:0 0 0 2px rgba(11,79,138,.15)}#inema-rios .ir-multi>summary.on{background:#e8f1fb;border-color:#0b4f8a;font-weight:600}" +
    "#inema-rios .ir-mpop{position:absolute;z-index:1200;top:calc(100% + 4px);left:0;min-width:290px;max-height:60vh;overflow:auto;background:#fff;border:1px solid #9aa7b4;border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.18);padding:8px 10px}" +
    "#inema-rios .ir-mpop h4{margin:6px 0 4px;font-size:.78em;text-transform:uppercase;letter-spacing:.04em;color:#52606d}#inema-rios .ir-mpop label{display:flex;gap:8px;align-items:center;padding:5px 2px;font-size:.9em;cursor:pointer;line-height:1.25}#inema-rios .ir-mpop label input{width:18px;height:18px;min-height:0;margin:0;flex:none}#inema-rios .ir-mpop label span{color:#5f6b76;margin-left:auto;padding-left:8px;white-space:nowrap;flex:none}" +
    "#inema-rios .ir-mpop .ir-mnota{font-size:.78em;color:#52606d;margin:6px 0 2px}#inema-rios .ir-mpop .ir-mbt{display:flex;gap:8px;justify-content:space-between;border-top:1px solid var(--ln);margin-top:6px;padding-top:8px}" +
    "#inema-rios .ir-seg{display:inline-flex;border:1px solid #9aa7b4;border-radius:10px;overflow:hidden;background:#fff;max-width:100%}" +
    "#inema-rios .ir-seg button{border:0;background:none;padding:6px 12px;min-height:36px;font-size:.88em;color:var(--tx);white-space:nowrap;flex:1 1 auto}#inema-rios .ir-seg button+button{border-left:1px solid #c9d2db}" +
    "#inema-rios #ir-dias{display:flex;width:100%;max-width:420px}#inema-rios #ir-dias button{flex:1 1 0;padding:6px 4px;min-width:0}" +
    "#inema-rios .ir-dt{display:inline-flex;align-items:center;gap:4px;flex-wrap:nowrap}#inema-rios .ir-dt .ir-btn{padding:4px 0;min-width:38px;justify-content:center;font-size:1.1em}#inema-rios .ir-dt .ir-btn.ag{font-size:.9em;padding:4px 12px}#inema-rios .ir-dt input{min-width:0;width:150px}#inema-rios .ir-btn[hidden]{display:none}" +
    "#inema-rios .ir-at.pas{background:#fff6dd;border-color:#e3c46b;color:#5c4400}#inema-rios .ir-at.pas i{background:#b8860b}#inema-rios .ir-at.velho{background:#fdecea;border-color:#e0a49c;color:#7a1c12}#inema-rios .ir-at.velho i{background:#c0392b}" +
    "#inema-rios .ir-obs{background:#fff6dd;border:1px solid #e3c46b;border-radius:10px;padding:6px 10px;color:#5c4400}" +
    "#inema-rios .ir-ck[hidden]{display:none}" +
    "@media (max-width:600px){#inema-rios #ir-cor{display:flex;width:100%}#inema-rios #ir-cor button{padding:6px 7px}#inema-rios .ir-dt{width:100%}#inema-rios .ir-dt input{flex:1 1 auto;width:auto}#inema-rios .ir-ctl .ir-lab{flex:0 0 100%;margin:2px 0 -4px}}" +
    "@media (max-width:600px){#inema-rios #ir-cor{flex-wrap:wrap}#inema-rios #ir-cor button{border-top:1px solid #c9d2db;margin-top:-1px}}" +   // previsão hidrológica: o 6º botão de "Cor no mapa" quebra a linha no celular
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
    "#inema-rios .ir-leg-tg{all:unset;cursor:pointer;display:flex;gap:8px;align-items:center;justify-content:space-between;width:100%}#inema-rios .ir-leg-tg em{font-style:normal;color:#1565c0}#inema-rios .ir-leg-min .ir-leg-c{display:none}#inema-rios .ir-leg-tg:focus-visible{outline:2px solid #1565c0}" +
    "#inema-rios .ir-cls{border-collapse:collapse;width:100%;margin:6px 0 10px;font-size:13px;line-height:1.45}#inema-rios .ir-cls caption{text-align:left;font-weight:700;padding:0 0 4px}#inema-rios .ir-cls th,#inema-rios .ir-cls td{border:1px solid #d5dbe1;padding:6px 8px;text-align:left;vertical-align:top}#inema-rios .ir-cls th{background:#eef2f6}#inema-rios .ir-cls td:first-child{white-space:nowrap;font-weight:600}#inema-rios .ir-cls i{display:inline-block;width:11px;height:11px;border-radius:50%;margin-right:6px;vertical-align:-1px;border:1px solid rgba(0,0,0,.35)}@media(max-width:600px){#inema-rios .ir-cls td:first-child{white-space:normal}}" +
    "#inema-rios .ir-leg i{display:inline-block;width:11px;height:11px;border-radius:50%;margin-right:6px;vertical-align:-1px;border:1px solid rgba(0,0,0,.35)}" +
    "#inema-rios .ir-lay-tg{display:flex;align-items:center;gap:7px;width:100%;border:0;background:none;padding:0 0 6px;margin:0 0 6px;border-bottom:1px solid #dde3e9;font:inherit;font-weight:700;color:#17212b;cursor:pointer}#inema-rios .ir-lay-tg em{margin-left:auto;font-style:normal;color:#52606d}" +
    "#inema-rios .leaflet-control-layers.ir-lay-min{padding:0}#inema-rios .ir-lay-min .ir-lay-tg{width:40px;height:40px;justify-content:center;padding:0;margin:0;border:0}#inema-rios .ir-lay-min .ir-lay-tg span,#inema-rios .ir-lay-min .ir-lay-tg em,#inema-rios .ir-lay-min .leaflet-control-layers-list{display:none}" +
    "#inema-rios .ir-sit[data-s=semdado]{border-left-color:#aeb8c2}" +
    "#inema-rios .ir-busca{border-bottom:1px solid var(--ln)}#inema-rios .ir-busca input[type=search]{flex:1 1 320px;min-width:0;font:inherit;font-size:.92em;border:1px solid #9aa7b4;border-radius:10px;padding:6px 10px;min-height:38px}" +
    "#inema-rios .ir-ck{display:inline-flex;align-items:center;gap:6px;font-size:.9em}" +
    "#inema-rios .ir-per{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;margin:8px 0;padding:8px 10px;background:var(--fd);border-radius:10px}#inema-rios .ir-per[hidden]{display:none}#inema-rios .ir-per input{font:inherit;font-size:.92em;border:1px solid #9aa7b4;border-radius:8px;padding:4px 8px;min-height:36px;margin-left:4px}" +
    "#inema-rios .leaflet-control-layers{border-radius:10px}#inema-rios .leaflet-control-layers-expanded{font-size:13px;padding:8px 12px}" +
    "@media (max-width:1100px){#inema-rios .ir-sits{grid-template-columns:repeat(4,minmax(0,1fr))}}" +
    "@media (max-width:900px){#inema-rios .ir-app{grid-template-columns:minmax(0,1fr)}#inema-rios #ir-map{height:62vh;min-height:360px}#inema-rios .ir-ficha{height:auto;max-height:none}" +
    "#inema-rios .ir-sits{grid-template-columns:repeat(2,minmax(0,1fr))}#inema-rios .ir-ctl select,#inema-rios .ir-multi{max-width:none;width:100%;flex:1 1 100%}#inema-rios .ir-mpop{min-width:0;right:0}#inema-rios .leaflet-control.ir-leg{max-width:min(240px,70vw);max-height:55%;overflow:auto;font-size:12.5px}#inema-rios .ir-leg-tg{min-height:36px}}" +
    "@media (pointer:coarse){#inema-rios .leaflet-container.leaflet-touch-drag{touch-action:pan-y!important}#inema-rios .ir-t th button{min-height:44px;padding:0 6px}#inema-rios .ir-t input[type=checkbox]{width:22px;height:22px}#inema-rios .ir-t td:first-child{padding:11px}" +
    "#inema-rios .ir-mc button{width:44px;height:44px;line-height:44px}#inema-rios .leaflet-touch .leaflet-bar a{width:44px;height:44px;line-height:44px}#inema-rios .ir-nav a{padding:10px 0}}";

  // ------------------------------------------------------------------ situações (mesma lógica do boletim da Sala de Situação)
  var SIT = {
    // c: cor no mapa e no painel, nas cores do boletim da Sala de Situação (emergência roxo, alerta rosa, atenção azul,
    // normal verde-claro, estiagem laranja), as mesmas das linhas das cotas nos gráficos;
    // f: célula da tabela do Word (cores oficiais do boletim da Sala de Situação); b: texto da legenda do boletim
    emergencia: { c: "#7030a0", f: "7030A0", r: "Acima da cota de emergência", k: "Emergência", b: "Acima da cota de emergência para inundação*" },
    alerta: { c: "#ff33cc", f: "FF33CC", r: "Acima da cota de alerta", k: "Alerta", b: "Acima da cota de alerta para inundação*" },
    atencao: { c: "#00b0f0", f: "00B0F0", r: "Acima da cota de atenção", k: "Atenção", b: "Acima da cota de atenção para inundação*" },
    normal: { c: "#92d050", f: "92D050", r: "Nível normal", k: "Normal", b: "Nível normal (entre a cota de estiagem* e a de atenção*)" },
    seca: { c: "#e36c09", f: "E36C09", r: "Abaixo da cota de estiagem", k: "Estiagem", b: "Abaixo da cota de estiagem*" },
    semref: { c: "#90a4ae", f: "FFFFFF", r: "Sem cota de referência", k: "Sem referência", b: "Sem dado de referência" },
    semdado: { c: "#ffffff", f: "D9D9D9", r: "Sem dado nas últimas 48 h", k: "Sem dado", b: "Sem dado nas últimas 48 horas" }
  };
  var ORD = ["emergencia", "alerta", "atencao", "normal", "seca", "semref", "semdado"];
  var SEM_DADO_H = 48;                                                   // horas sem leitura para a estação contar como "sem dado"
  // linhas das cotas nos gráficos, nas cores oficiais do boletim da Sala de Situação (as mesmas das células da tabela do Word;
  // não usar a paleta do mapa: alerta laranja e atenção amarela ficam parecidos demais nas linhas tracejadas)
  var REFC = [["estiagem", "Estiagem", "#e36c09"], ["atencao", "Atenção", "#00b0f0"], ["alerta", "Alerta", "#ff33cc"], ["emergencia", "Emergência", "#7030a0"]];
  var TEND = { sobe: ["#1f6fb2", "subindo (≥ +5 cm em 6 h)"], estavel: ["#5e8c4a", "estável"], desce: ["#c8541c", "descendo (≤ −5 cm em 6 h)"], velho: ["#b8c2cc", "sem dado recente (6 h)"] };
  var TENDD = { sobe: ["#1f6fb2", "subiu (≥ +5 cm no dia)"], estavel: ["#5e8c4a", "estável"], desce: ["#c8541c", "desceu (≤ −5 cm no dia)"], velho: ["#b8c2cc", "sem dado no dia"] };
  var CORP = function (p) { return p == null ? "#b8c2cc" : p >= 90 ? "#08306b" : p >= 75 ? "#2171b5" : p > 25 ? "#5aae61" : p > 10 ? "#e6a23c" : "#b4471d"; };

  var S = { cor: "sit", q: "", rio: "", tipos: {}, redes: {}, rpga: "", sit: "", ord: "sit", desc: false, sel: null, dias: 7, chuva: true, refs: true, marc: {}, soMarc: false, de: "", ate: "", masc: true, vaz: false };
  var HIST = {};
  try { (JSON.parse(localStorage.getItem("inema-rios-marcadas") || "[]") || []).forEach(function (c) { S.marc[c] = 1; }); } catch (e) { /* ignora */ }
  try { S.osd = !!localStorage.getItem("inema-rios-osd"); S.osh = !!localStorage.getItem("inema-rios-osh"); S.osr = !!localStorage.getItem("inema-rios-osr"); } catch (e) { /* ignora */ }
  var INFO, EST = [], REF = {}, REFINFO = {}, L, mapa, marc = {}, SER = {}, CAMS = {}, legCtl, legMin = !!(window.matchMedia && matchMedia('(max-width: 720px)').matches), mascLy = null, lminF = null;

  // ------------------------------------------------------------------ utilidades
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function tc(s) {
    if (!s) return s;
    return String(s).toLowerCase().replace(/(^|[\s\-\/(])([a-zà-ú])/g, function (m, a, b) { return a + b.toUpperCase(); })
      .replace(/ (D[aeo]s?|E|Ou|Em|No|Na|Nos|Nas) /g, function (m) { return m.toLowerCase(); })
      .replace(/\b(Uhe|Pch|Cgh|Ute)\b/g, function (m) { return m.toUpperCase(); })
      .replace(/\b(Catole)\b/g, function (m) { return GRAFIA[m]; });             // nomes que a ANA grava sem acento
  }
  var GRAFIA = { Catole: "Catolé" };
  function json(u) { return fetch(u, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }); }
  function carregaScript(u) { return new Promise(function (ok, er) { var s = document.createElement("script"); s.src = u; s.onload = ok; s.onerror = function () { er(new Error("não carregou " + u)); }; document.head.appendChild(s); }); }
  function nb(v, c) { return v == null || isNaN(v) ? "–" : Number(v).toLocaleString("pt-BR", { minimumFractionDigits: c, maximumFractionDigits: c }); }
  function cm(v) { return v == null ? "–" : nb(v, 0) + " cm"; }
  function sinal(v) { return v == null ? "–" : (v > 0 ? "+" : v < 0 ? "−" : "") + nb(Math.abs(v), 0); }
  function vaz(v) { return v == null ? "–" : nb(v, v < 10 ? 2 : v < 100 ? 1 : 0); }
  function quando(t) { return t ? t.slice(8, 10) + "/" + t.slice(5, 7) + " " + t.slice(11, 16) : "–"; }
  function quandoAno(t) { return t ? t.slice(8, 10) + "/" + t.slice(5, 7) + "/" + t.slice(0, 4) + " " + t.slice(11, 16) : "–"; }
  function ms(t) { return new Date(t + ":00-03:00").getTime(); }
  var DATA = null, DIA = {};   // DATA: dia escolhido (AAAA-MM-DD) ou null = agora; DIA: arquivos fluvio/dia/AAAA-MM.json
  function idadeH(t) { return t ? ((DATA ? ms(DATA + "T12:00") : Date.now()) - ms(t)) / 36e5 : 1e9; }
  function situacao(e) {
    if (e.cota == null || idadeH(e.t) > SEM_DADO_H) return "semdado";
    return sitValor(e.cota, e.c);
  }
  function sitValor(v, c) {
    if (v == null) return "semdado";
    var r = REF[c]; if (!r) return "semref";
    if (r.emergencia != null && v >= r.emergencia) return "emergencia";
    if (r.alerta != null && v >= r.alerta) return "alerta";
    if (r.atencao != null && v >= r.atencao) return "atencao";
    if (r.estiagem != null && v < r.estiagem) return "seca";
    return "normal";
  }
  // dth > 6: estação de poucas leituras por dia (ex.: 7 h e 17 h), comparada à leitura anterior
  function tend(e) { return idadeH(e.t) > (e.dth > 6 ? Math.max(15, e.dth + 3) : 6) || !e.tend ? "velho" : e.tend; }
  // ---- potencial de cheia / estiagem: regras calibradas no histórico diário 2010–2026 e nas séries horárias (ver "Sobre")
  /* Potencial de cheia / estiagem - Rios da Bahia (ES5, sem dependencias).
     e: resumo da estacao (nao obrigatorio); serie: {t0:"AAAA-MM-DDTHH:MM", passo_h, cota[], chuva[]};
     ref: {estiagem, atencao, alerta, ...}; pctMes: [P10,P25,P50,P75,P90,n] (opcional);
     agoraMs (opcional): instante atual em ms (padrao: agora).
     Retorna {tipo:"cheia"|"estiagem"|null, motivo:"texto curto", horas: horas ate cruzar | null}. */
  var POT = {
    IDADE_MAX_H: 6,          // ultima leitura com no maximo 6 h
    CH_FAIXA: 0.25,          // cheia: distancia ate a cota-alvo <= 25% da faixa normal (F = atencao - estiagem)
    CH_ETA_H: 48,            //        e tempo estimado ate cruzar <= 48 h
    CH_RMIN_CMH: 0.1,        //        taxa >= max(0,1 cm/h ; 2% de F por dia)
    CH_RMIN_FRAC_DIA: 0.02,
    CH_PERTO: 0.05,          //   ou: distancia <= 5% de F e subindo
    CH_CHUVA24: 30, CH_CHUVA48: 50, CH_CHUVA_FAIXA: 0.35, // ou: chuva forte e distancia <= 35% de F, sem descer
    ES_FAIXA: 0.10,          // estiagem: distancia <= 10% de F
    ES_ETA_D: 7,             //           tempo estimado <= 7 dias
    ES_RMIN_CMD: 0.3,        //           descida >= 0,3 cm/dia (Theil-Sen de 8 medianas diarias)
    HIST: 1.5                // histerese: mantem enquanto distancia <= 1,5x a faixa de entrada e sem reverter
  };
  function potencial(e, serie, ref, pctMes, agoraMs) {
    var NULO = { tipo: null, motivo: "", horas: null };
    if (!ref || !serie || !serie.cota || !serie.cota.length) return NULO;
    var est = ref.estiagem, att = (ref.atencao != null) ? ref.atencao : ref.alerta, ale = ref.alerta;
    if (est == null || att == null || !(att > est)) return NULO;
    var F = att - est, c = serie.cota, ch = serie.chuva || [], p = serie.passo_h || 1, n = c.length;
    var iL = n - 1; while (iL >= 0 && c[iL] == null) iL--;
    if (iL < 0) return NULO;
    var m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/.exec(serie.t0 || "");
    if (!m) return NULO;
    var t0 = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]).getTime();
    var agora = agoraMs || new Date().getTime();
    if ((agora - (t0 + iL * p * 3600000)) / 3600000 > POT.IDADE_MAX_H) return NULO;   // dado velho
    var x = c[iL];                                                                     // mesma leitura do sitValor
    var sit = x < est ? "seca" : (x < att ? "normal" : (ref.atencao != null && (ale == null || x < ale) ? "atencao" : "alerta+"));
    if (sit == "seca" || sit == "alerta+") return NULO;

    function med(a) { if (!a.length) return null; a = a.slice().sort(function (u, v) { return u - v; });
      var k = a.length >> 1; return a.length % 2 ? a[k] : (a[k - 1] + a[k]) / 2; }
    function janela(k, h) { var xs = [], ys = [], j;
      for (j = Math.max(0, k - Math.round(h / p) + 1); j <= k; j++) if (c[j] != null) { xs.push(j * p); ys.push(c[j]); }
      return { x: xs, y: ys }; }
    function theilSen(xs, ys) { var s = [], i, j;   // mediana das inclinacoes entre pares (robusta a picos)
      for (i = 0; i < xs.length; i++) for (j = i + 1; j < xs.length; j++) if (xs[j] != xs[i]) s.push((ys[j] - ys[i]) / (xs[j] - xs[i]));
      return med(s); }
    function soma(a, k, h) { var s = 0, v = 0, j;
      for (j = Math.max(0, k - Math.round(h / p) + 1); j <= k; j++) if (a[j] != null) { s += a[j]; v++; }
      return v >= 0.75 * h / p ? s : null; }
    function f1(v) { return (Math.round(v * 10) / 10).toString().replace(".", ","); }
    function h(v) { return Math.round(v / p); }

    // ---------- CHEIA: alvo = atencao (estacao normal) ou alerta (estacao em atencao) ----------
    var alvo = sit == "normal" ? att : ale;
    var nomeAlvo = (sit == "normal" && ref.atencao != null) ? "atenção" : "alerta";
    function cheiaEm(k) {
      if (k < 0) return null;
      var w3 = janela(k, 3), w24 = janela(k, 24), w6 = janela(k, 6);
      if (!w3.y.length || w24.y.length < 12) return null;
      var L = med(w3.y), r = theilSen(w24.x, w24.y);                      // nivel: mediana 3 h; taxa: cm/h em 24 h
      var r6 = w6.y.length >= 4 ? theilSen(w6.x, w6.y) : null;
      if (r6 != null && r6 > r && r6 * 6 >= 5 && r >= 0) r = r6;           // subida rapida (>= 5 cm em 6 h)
      var d = Math.max(0, alvo - L), rmin = Math.max(POT.CH_RMIN_CMH, POT.CH_RMIN_FRAC_DIA * F / 24);
      var c24 = soma(ch, k, 24), c48 = soma(ch, k, 48), eta = r > 0 ? d / r : null;
      var o = { d: d, r: r, eta: eta, ok: false, mot: "" }, txt = Math.round(k === iL ? Math.max(0, alvo - x) : d) + " cm abaixo da cota de " + nomeAlvo;
      if (d <= POT.CH_FAIXA * F && r >= rmin && eta <= POT.CH_ETA_H) { o.ok = true; o.mot = txt + ", subindo " + f1(r) + " cm/h"; }
      else if (d <= POT.CH_PERTO * F && r > 0) { o.ok = true; o.mot = txt + " e subindo"; }
      else if (d <= POT.CH_CHUVA_FAIXA * F && r >= 0) {
        if (c24 != null && c24 >= POT.CH_CHUVA24) { o.ok = true; o.mot = "chuva de " + Math.round(c24) + " mm em 24 h; " + txt; }
        else if (c48 != null && c48 >= POT.CH_CHUVA48) { o.ok = true; o.mot = "chuva de " + Math.round(c48) + " mm em 48 h; " + txt; }
      }
      return o;
    }
    function entrouCheia(k) {                                              // persistencia: 3 leituras horarias
      var a = cheiaEm(k), a1 = cheiaEm(k - h(1)), a2 = cheiaEm(k - h(2));
      return !!(a && a.ok && a1 && a1.ok && a2 && a2.ok);
    }
    if (alvo != null && alvo > x) {
      var a = cheiaEm(iL);
      if (a && (entrouCheia(iL) ||                                           // entrada
          (entrouCheia(iL - h(6)) && a.d <= POT.HIST * POT.CH_FAIXA * F && a.r >= 0)))  // histerese (6 h)
        return { tipo: "cheia", motivo: a.mot || (Math.round(Math.max(0, alvo - x)) + " cm abaixo da cota de " + nomeAlvo + ", sem descer"),
                 horas: a.eta != null && a.eta <= 240 ? Math.round(a.eta) : null };
    }

    // ---------- ESTIAGEM: so estacoes em "normal"; medianas diarias e tendencia de 7 dias ----------
    if (sit != "normal") return NULO;
    function estiagemEm(k) {
      if (k < 0) return null;
      var xs = [], ys = [], j, w;
      for (j = 0; j <= 7; j++) { if (k - h(24 * j) < 0) break;
        w = janela(k - h(24 * j), 24); if (w.y.length >= 12 / p) { xs.push(-j); ys.push(med(w.y)); } }
      if (ys.length < 5 || xs[0] != 0) return null;
      var s = theilSen(xs, ys), d = ys[0] - est, eta = s < 0 ? d / -s : null;   // s em cm/dia
      return { d: d, s: s, eta: eta, ok: d >= 0 && d <= POT.ES_FAIXA * F && s <= -POT.ES_RMIN_CMD && eta <= POT.ES_ETA_D };
    }
    function entrouEst(k) { var b = estiagemEm(k), b1 = estiagemEm(k - h(24));   // persistencia: 2 dias
      return !!(b && b.ok && b1 && b1.ok); }
    var b = estiagemEm(iL);
    if (b && (entrouEst(iL) ||
        (entrouEst(iL - h(48)) && b.d <= POT.HIST * POT.ES_FAIXA * F && b.s <= 0))) {  // histerese (2 dias)
      var mot = Math.round(Math.max(0, x - est)) + " cm acima da cota de estiagem, " +
                (b.s < 0 ? "descendo " + f1(-b.s) + " cm/dia" : "sem recuperar");
      if (pctMes && pctMes[0] != null && x <= pctMes[0]) mot += "; abaixo do P10 do mês";
      return { tipo: "estiagem", motivo: mot, horas: b.eta != null && b.eta <= 30 ? Math.round(b.eta * 24) : null };
    }
    return NULO;
  }
  // anel de cheia em vermelho: o azul-escuro já é a borda das estações marcadas para exportar
  var POTC = { cheia: ["#c62828","Potencial de cheia", "\u2191"], estiagem: ["#a16207", "Potencial de estiagem", "\u2193"] };
  function calcPot() {
    var alvo = EST.filter(function (e) { return REF[e.c] && (e.sit === "normal" || e.sit === "atencao"); });
    return Promise.all(alvo.map(function (e) { return serie(e.c).then(function (sr) { var x = e._v || e, p = potencial(x, sr, REF[e.c], x.ref); x.pot = p && p.tipo ? p : null; }).catch(function () { /* sem série */ }); }))
      .then(function () { situacoes(); pinta(); legenda(); tabela(); });
  }
  function potTxt(e) { var p = e.pot; return p ? POTC[p.tipo][1] + ": " + p.motivo + (p.horas != null ? " (\u2248 " + p.horas + " h para cruzar)" : "") : ""; }
  // previsão hidrológica: estado do módulo, estações cobertas (lista completa e níveis em fluvio/previsao_config.json),
  // carga sob demanda, troca de modo (?modo=previsao) e bloco na ficha
  var PREV = null, PREVP = null, PREVERRO = false;
  // (repete as estações de previsao_config.json, para não carregar o módulo nas fichas das outras: manter as duas listas iguais)
  var PREV_COB = { "45298000": 1, "45480000": 1, "46360000": 1, "46998000": 1, "51240000": 1, "51280000": 1, "46650000": 1, "46902000": 1, "50465000": 1, "50520000": 1, "50595000": 1,
    "45960001": 1, "46870000": 1, "53880000": 1, "53950000": 1, "54945000": 1 };   // 22/12/2026: só GloFAS
  function prevCarrega() {
    if (!PREVP) {
      PREVP = (window.INEMA_RIOS_PREV ? Promise.resolve() : carregaScript(PREV_JS)).then(function () {
        var p = window.INEMA_RIOS_PREV({ RAIZ: RAIZ, CDN: CDN, S: S, json: json, esc: esc, nb: nb, ms: ms, idadeH: idadeH, serie: serie, porCod: porCod,
          situacoes: situacoes, atualiza: atualiza, pinta: pinta, legenda: legenda,
          REF: function () { return REF; }, EST: function () { return EST; }, DATA: function () { return DATA; } });
        return p.pronto.then(function () { PREV = p; PREVERRO = false; });
      });
      PREVP.catch(function () { PREVP = null; });
    }
    return PREVP;
  }
  function prevModo() {
    var on = S.cor === "prev";
    if (S.sit && (S.sit.slice(0, 5) === "prev:") !== on) { S.sit = ""; atualiza(); }      // filtro dos cartões do outro modo
    if (!on) EST.forEach(function (e) { if (marc[e.c]) marc[e.c].setStyle({ dashArray: null }); });   // tira o anel tracejado
    try { var u = new URL(location.href); if (on) u.searchParams.set("modo", "previsao"); else u.searchParams.delete("modo"); history.replaceState(null, "", u); } catch (er) { /* ignora */ }
    if (PREV) PREV.modo(on);
    situacoes();
    if (on && !PREV) prevCarrega().then(function () { if (S.cor !== "prev") return; PREV.modo(true); situacoes(); pinta(); legenda(); atualiza(); if (S.sel && PREV_COB[S.sel]) abre(S.sel, true); },
      function () { PREVERRO = true; situacoes(); });
    else if (S.sel && PREV_COB[S.sel]) abre(S.sel, true);
  }
  function prevFicha(e) {
    if (!PREV_COB[e.c] || !RAIZ.querySelector("#ir-prevf")) return;
    var vai = function () { if (S.sel === e.c) PREV.ficha(e, RAIZ.querySelector("#ir-prevf"), RAIZ.querySelector("#ir-prevs")); };
    if (PREV) vai(); else prevCarrega().then(vai, function () { /* sem previsão: a ficha fica como antes */ });
  }
  // tendência no mapa em 6, 24 ou 48 h (mesmo limiar de ±5 cm); 24 e 48 h exigem a última leitura nas últimas 26 h
  var TH = { tend: 6, tend24: 24, tend48: 48 };
  function tendDe(e) {
    if (S.cor === "tend" || DATA) return tend(e);
    var d = S.cor === "tend24" ? e.d24 : e.d48;
    return d == null || idadeH(e.t) > 26 ? "velho" : d >= 5 ? "sobe" : d <= -5 ? "desce" : "estavel";
  }
  function itensTend() {
    if (DATA) return ["sobe", "estavel", "desce", "velho"].map(function (k) { return TENDD[k]; });
    var h = TH[S.cor];
    return [[TEND.sobe[0], "subindo (≥ +5 cm em " + h + " h)"], TEND.estavel, [TEND.desce[0], "descendo (≤ −5 cm em " + h + " h)"],
      [TEND.velho[0], h === 6 ? TEND.velho[1] : "sem dado para comparar (" + h + " h)"]];
  }
  function titTend() { return DATA ? "Variação no dia " + dBR(DATA) : "Tendência (" + TH[S.cor] + " h)"; }
  function cor(e) { return S.cor === "prev" ? (PREV ? PREV.cor(e) : "#dfe5eb") /* previsão hidrológica */ : TH[S.cor] ? TEND[tendDe(e)][0] : S.cor === "hist" ? (idadeH(e.t) > SEM_DADO_H ? "#b8c2cc" : CORP(e.pct)) : SIT[e.sit].c; }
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
  // para os boletins: até 3 tentativas (falhas isoladas do CDN deixavam a estação sem gráfico e sem chuva/variação na tabela)
  function serieTenta(c, n) {
    n = n || 0;
    return serie(c).catch(function (er) {
      if (window.console) console.warn("série " + c + ": tentativa " + (n + 1) + " falhou (" + er.message + ")");
      // última tentativa: o ramo de dados (sem a fixação por commit do CDN)
      if (n >= 2) return BASE !== BASE_INFO ? json(BASE_INFO + "serie/" + c + ".json").then(function (s) { SER[c] = s; return s; }).catch(function () { return null; }) : null;
      return new Promise(function (ok) { setTimeout(ok, 1500 * (n + 1)); }).then(function () { return serieTenta(c, n + 1); }); });
  }
  function porCod(c) { return EST.filter(function (e) { return e.c === c; })[0]; }

  // ------------------------------------------------------------------ início
  RAIZ.innerHTML = "<p style='color:#52606d'>Carregando os dados dos rios…</p>";
  var css = document.createElement("style"); css.textContent = CSS; document.head.appendChild(css);
  var lk = document.createElement("link"); lk.rel = "stylesheet"; lk.href = "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css"; document.head.appendChild(lk);
  // INEMA.info compara o info.json com a cópia da faixa de 10 minutos: o jsDelivr às vezes segura o info.json antigo por horas
  var infoP = (window.INEMA && INEMA.info && !window.INEMA_RIOS_BASE ? INEMA.info("fluvio-dados", "fluvio/") : json(BASE_INFO + "info.json?t=" + Date.now())).then(function (j) {
    if (j.commit && /^[0-9a-f]{40}$/.test(j.commit) && BASE_INFO.indexOf("cdn.jsdelivr.net") >= 0) BASE = CDN + "@" + j.commit + "/fluvio/";
    return j;
  });
  Promise.all([carregaScript("https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js"), infoP, infoP.then(function () { return json(BASE + "estacoes.json"); }),
    json(REFURL).catch(function () { return json(REFURL).catch(function () { return { falhou: true }; }); }), json(CAM + "limite.json").catch(function () { return null; }), json(CAM + "rpga.json").catch(function () { return null; }),
    json(window.INEMA_RIOS_SUBBACIAS || (CAM + "subbacias.json")).catch(function () { return null; })])
    .then(function (r) {
      L = window.L; INFO = r[1]; EST = r[2]; REFINFO = r[3] || {}; REF = REFINFO.estacoes || {}; CAMS.limite = r[4]; CAMS.rpga = r[5]; CAMS.subbacias = r[6];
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
        e.sbs = CAMS.subbacias && e.la != null ? CAMS.subbacias.f.filter(function (f) { return f.g.some(function (a) { return dentro(e.lo, e.la, a); }); }).map(function (f) { return f.n; }) : [];
      });
      monta(); calcPot();
    })
    .catch(function (e) { RAIZ.innerHTML = "<div class='ir-erro' role='alert'>Não foi possível carregar os dados dos rios agora (" + esc(e.message) + "). <button type='button' class='ir-btn' onclick='location.reload()'>Tentar de novo</button></div>"; });

  // ------------------------------------------------------------------ estrutura da página
  function monta() {
    var rios = {}, rpgas = {}, redes = {};
    EST.forEach(function (e) { if (e.rio) rios[e.rio] = 1; if (e.rpga) rpgas[e.rpga] = 1; if (e.rede) redes[e.rede] = (redes[e.rede] || 0) + 1; });
    var ops = function (o) { return Object.keys(o).sort(function (a, b) { return a.localeCompare(b, "pt-BR"); }).map(function (r) { return "<option>" + esc(r) + "</option>"; }).join(""); };
    RAIZ.innerHTML =
      "<div class='ir-top'><div><h2>Rios da Bahia — nível, chuva e vazão</h2>" +
      "</div>" +
      "<div style='display:flex;flex-wrap:wrap;gap:8px;align-items:center'><span class='ir-at' id='ir-at'></span>" + (INTERNO ? "<button type='button' class='ir-btn pri' id='ir-bexp'>Boletim diário (Word)</button><button type='button' class='ir-btn' id='ir-bmes'>Boletim mensal (Word)</button>" : "") + "</div></div>" +
      "<section id='ir-perg' aria-label='Perguntas sobre os rios'></section>" +
      "<div class='ir-sits' id='ir-sits' role='group' aria-label='Situação dos rios (clique para filtrar)'></div>" +
      "<div class='ir-kpis' id='ir-kpis'></div>" +
      "<div class='ir-exc' id='ir-exc' hidden></div>" +
      "<div class='ir-ctl'><input type='search' id='ir-q' placeholder='Buscar estação, rio, município ou código' aria-label='Buscar estação, rio, município ou código'>" +
      "<select id='ir-rpga' aria-label='Filtrar por RPGA ou sub-bacia'><option value=''>Todas as RPGA e sub-bacias</option><optgroup label='RPGA'>" + ops(rpgas) + "</optgroup>" +
      (CAMS.subbacias && CAMS.subbacias.f.length ? "<optgroup label='Sub-bacias'>" + CAMS.subbacias.f.map(function (f) { return "<option value='sb:" + esc(f.n) + "'>" + esc(f.n) + "</option>"; }).join("") + "</optgroup>" : "") +
      "</select><label class='ir-ck' id='ir-mascl' hidden title='Esmaecer o mapa fora da área escolhida'><input type='checkbox' id='ir-masc' checked>Destacar a área</label>" +
      "<select id='ir-rio' aria-label='Filtrar por rio'><option value=''>Todos os rios</option>" + ops(rios) + "</select>" +
      "<details class='ir-multi' id='ir-tipo'><summary id='ir-tiposum' aria-label='Filtrar por tipo de estação e rede de monitoramento'>Todos os tipos e redes</summary><div class='ir-mpop' role='group' aria-label='Tipos de estação e redes'>" +
      "<h4>Tipo de estação</h4>" + Object.keys(TIPOS).filter(function (k) { return EST.some(function (e) { return tipoDe(e) === k; }); }).map(function (k) { return "<label><input type='checkbox' data-g='tipos' value='" + k + "'>" + TIPOS[k] + "<span>" + EST.filter(function (e) { return tipoDe(e) === k; }).length + "</span></label>"; }).join("") +
      (Object.keys(redes).length ? "<h4>Rede de monitoramento</h4>" + Object.keys(redes).sort().map(function (r) { return "<label><input type='checkbox' data-g='redes' value='" + esc(r) + "'>" + esc(NREDE[r] || r) + "<span>" + redes[r] + "</span></label>"; }).join("") : "") +
      "<p class='ir-mnota'>Marque quantos quiser. Dentro de cada grupo vale qualquer um dos marcados; entre os grupos, os dois juntos.</p>" +
      "<div class='ir-mbt'><button type='button' class='ir-btn' id='ir-tlim'>Limpar</button><button type='button' class='ir-btn pri' id='ir-tok'>Fechar</button></div></div></details>" +
      "<span class='ir-lab'>Cor no mapa</span><span class='ir-seg' id='ir-cor'><button type='button' data-c='sit'>Situação</button><button type='button' data-c='tend'>Tendência 6 h</button><button type='button' data-c='tend24' title='Variação da cota nas últimas 24 horas'>24 h</button><button type='button' data-c='tend48' title='Variação da cota nas últimas 48 horas'>48 h</button><button type='button' data-c='hist' title='Cota do dia comparada às cotas do mesmo mês em anos anteriores'>Comparado ao histórico</button>" +
      "<button type='button' data-c='prev' title='Previsão experimental de 1 a 30 dias nas estações cobertas'>Previsão</button></span>" +   // previsão hidrológica
      "<label class='ir-ck' title='Esconde do mapa e da tabela as estações sem leitura nas últimas 48 horas'><input type='checkbox' id='ir-osd'" + (S.osd ? " checked" : "") + ">Ocultar sem dado (48 h)</label>" +
      "<label class='ir-ck' id='ir-osrl' hidden title='Esconde do mapa e da tabela as estações que não têm cotas de referência'><input type='checkbox' id='ir-osr'" + (S.osr ? " checked" : "") + ">Ocultar sem cota de referência</label>" +
      "<label class='ir-ck' id='ir-oshl' hidden title='Esconde do mapa e da tabela as estações com menos de 5 anos de cotas diárias no mês (sem cor neste modo)'><input type='checkbox' id='ir-osh'" + (S.osh ? " checked" : "") + ">Ocultar sem histórico (&lt; 5 anos)</label>" +
      "<span class='ir-lab'>Situação em</span><span class='ir-dt'><button type='button' class='ir-btn' id='ir-dtm' aria-label='Dia anterior' title='Dia anterior'>‹</button>" +
      "<input type='date' id='ir-dt' aria-label='Ver a situação em outra data (média do dia)'><button type='button' class='ir-btn' id='ir-dtp' aria-label='Dia seguinte' title='Dia seguinte'>›</button>" +
      "<button type='button' class='ir-btn ag' id='ir-dta' hidden>Agora</button></span></div>" +
      "<div class='ir-app'><div class='ir-card'><div id='ir-map' role='region' aria-label='Mapa das estações fluviométricas'></div></div>" +
      "<div class='ir-card ir-ficha' id='ir-ficha' aria-live='polite'></div></div>" +
      "<div class='ir-card'><div class='ir-exp ir-busca'><input type='search' id='ir-q2' placeholder='Consultar por código, estação, rio, município ou RPGA' aria-label='Consultar estações na tabela'>" +
      "<label class='ir-ck'><input type='checkbox' id='ir-so'>Só as marcadas</label><span class='ir-nota' id='ir-nvis'></span></div>" +
      "<div class='ir-exp'><span class='ir-cnt' id='ir-cnt'></span>" +
      "<button type='button' class='ir-btn' id='ir-mvis'>Marcar as da lista</button><button type='button' class='ir-btn' id='ir-mlim'>Desmarcar todas</button>" +
      (INTERNO ? "<button type='button' class='ir-btn pri' id='ir-word'>Boletim diário (Word)</button><button type='button' class='ir-btn' id='ir-wmes'>Boletim mensal (Word)</button>" : "") + "<span class='ir-lab'>Baixar dados:</span><button type='button' class='ir-btn' id='ir-csv'>CSV da tabela</button><button type='button' class='ir-btn' id='ir-csvs'>CSV das séries</button></div>" +
      "<div class='ir-tabw'><table class='ir-t'><thead id='ir-th'></thead><tbody id='ir-tb'></tbody></table></div></div>" +
      sobre() + (INTERNO ? modal() : "");
    selo();
    situacoes(); kpis(); mapaMonta(); tabela(); fichaVazia(); contador();
    var dti = RAIZ.querySelector("#ir-dt"), h0 = hojeBA();
    dti.max = h0; dti.min = (+h0.slice(0, 4) - 1) + h0.slice(4, 8) + "01"; dti.value = h0;
    dti.onchange = function () { if (/^\d{4}-\d\d-\d\d$/.test(dti.value)) mudaData(dti.value); };
    RAIZ.querySelector("#ir-dtm").onclick = function () { mudaData(somaDia(DATA || h0, -1)); };
    RAIZ.querySelector("#ir-dtp").onclick = function () { if (DATA) mudaData(somaDia(DATA, 1)); };
    RAIZ.querySelector("#ir-dta").onclick = function () { mudaData(h0); };
    var q1 = RAIZ.querySelector("#ir-q"), q2 = RAIZ.querySelector("#ir-q2");
    q1.oninput = function () { S.q = this.value; q2.value = this.value; atualiza(); };
    q2.oninput = function () { S.q = this.value; q1.value = this.value; atualiza(); };
    RAIZ.querySelector("#ir-so").onchange = function () { S.soMarc = this.checked; atualiza(); };
    RAIZ.querySelector("#ir-rio").onchange = function () { S.rio = this.value; atualiza(true); };
    var tdet = RAIZ.querySelector("#ir-tipo"), tsum = RAIZ.querySelector("#ir-tiposum");
    var tResumo = function () {
      var ts = Object.keys(S.tipos), rs = Object.keys(S.redes), nomes = ts.map(function (k) { return TIPOS[k]; }).concat(rs.map(function (r) { return NREDE[r] || r; }));
      tsum.textContent = !nomes.length ? "Todos os tipos e redes" : nomes.length === 1 ? nomes[0] : nomes.length + " filtros: " + nomes.join(", ");
      tsum.title = nomes.join("; "); tsum.className = nomes.length ? "on" : "";
    };
    tdet.addEventListener("change", function (ev) {
      var cb = ev.target; if (!cb.getAttribute || !cb.getAttribute("data-g")) return;
      var g = S[cb.getAttribute("data-g")]; if (cb.checked) g[cb.value] = 1; else delete g[cb.value];
      tResumo(); atualiza(true);
    });
    RAIZ.querySelector("#ir-tlim").onclick = function () { S.tipos = {}; S.redes = {}; [].forEach.call(tdet.querySelectorAll("input"), function (i) { i.checked = false; }); tResumo(); atualiza(true); };
    RAIZ.querySelector("#ir-tok").onclick = function () { tdet.open = false; };
    document.addEventListener("click", function (ev) { if (tdet.open && !tdet.contains(ev.target)) tdet.open = false; });
    document.addEventListener("keydown", function (ev) { if (ev.key === "Escape" && tdet.open) { tdet.open = false; tsum.focus(); } });
    RAIZ.querySelector("#ir-rpga").onchange = function () { S.rpga = this.value; atualiza(true); mascara(true); };
    RAIZ.querySelector("#ir-masc").onchange = function () { S.masc = this.checked; mascara(true); };
    RAIZ.querySelector("#ir-osd").onchange = function () { S.osd = this.checked; try { localStorage.setItem("inema-rios-osd", S.osd ? "1" : ""); } catch (er) { /* ignora */ } atualiza(); };
    // "Ocultar sem histórico" só aparece (e só vale) no modo "Comparado ao histórico"
    // e "Ocultar sem cota de referência" só aparece (e só vale) no modo "Situação"
    var oshV = function () { RAIZ.querySelector("#ir-oshl").hidden = S.cor !== "hist"; RAIZ.querySelector("#ir-osrl").hidden = S.cor !== "sit"; };
    seg("#ir-cor", "cor", function () { oshV(); if (S.osh || S.osr) atualiza(); pinta(); legenda(); prevModo(); });   // previsão hidrológica: prevModo()
    oshV();
    RAIZ.querySelector("#ir-osr").onchange = function () { S.osr = this.checked; try { localStorage.setItem("inema-rios-osr", S.osr ? "1" : ""); } catch (er) { /* ignora */ } atualiza(); };
    RAIZ.querySelector("#ir-osh").onchange = function () { S.osh = this.checked; try { localStorage.setItem("inema-rios-osh", S.osh ? "1" : ""); } catch (er) { /* ignora */ } atualiza(); };
    RAIZ.querySelector("#ir-mvis").onclick = function () { visiveis().forEach(function (e) { S.marc[e.c] = 1; }); guarda(); tabela(); contador(); pinta(); };
    RAIZ.querySelector("#ir-mlim").onclick = function () { S.marc = {}; guarda(); tabela(); contador(); pinta(); if (S.sel) abre(S.sel, true); };
    if (INTERNO) {
      RAIZ.querySelector("#ir-word").onclick = RAIZ.querySelector("#ir-bexp").onclick = function () { abreModal("diario"); };
      RAIZ.querySelector("#ir-wmes").onclick = RAIZ.querySelector("#ir-bmes").onclick = function () { abreModal("mensal"); };
    }
    RAIZ.querySelector("#ir-csv").onclick = csvTabela;
    RAIZ.querySelector("#ir-csvs").onclick = csvSeries;
    if (INTERNO) ligaModal();
    var q = new URLSearchParams(location.search).get("estacao");
    if (q && porCod(q)) abre(q);
    montaPerguntas();
    idxPerg().then(function (j) { EXC = j; faixaExc(); if (S.sel && excDe(S.sel)) abre(S.sel, true); }).catch(function () { /* robô ainda não gerou */ });
    // página "Previsão dos rios": <div id="inema-rios" data-modo="previsao"> abre já no modo Previsão
    if (new URLSearchParams(location.search).get("modo") === "previsao" || RAIZ.getAttribute("data-modo") === "previsao") { var bpv = RAIZ.querySelector("#ir-cor [data-c=prev]"); if (bpv) bpv.click(); }   // previsão hidrológica
  }
  // ------------------------------------------------------------------ perguntas em linguagem comum (comum/perguntas.js e fluvio/perguntas.js)
  var IDXP = null;
  function idxPerg() { return IDXP = IDXP || json(BASE + "perguntas.json").catch(function (e) { IDXP = null; throw e; }); }
  // "Fora do comum": menor ou maior vazão (ou nível) em muitos anos, calculado pelo robô (fluvio/resume_perguntas.py); não vale para data passada
  var EXC = null;
  function excDe(c) { return !DATA && EXC && EXC.est[c] && EXC.est[c].exc || null; }
  function excVal(x) { return x.k === "q" ? vaz(x.v) + " m³/s" : cm(x.v); }
  function faixaExc() {
    var el = RAIZ.querySelector("#ir-exc"), V = EST.filter(function (e) { return excDe(e.c) && excDe(e.c).k === "q"; }).sort(function (a, b) { var x = excDe(a.c), y = excDe(b.c); return y.g - x.g || y.a - x.a; });   // na faixa, só pela vazão, que não depende da régua
    el.hidden = !V.length; if (!V.length) { el.innerHTML = ""; return; }
    el.innerHTML = "<b>Fora do comum agora</b><ul>" + V.slice(0, 3).map(function (e) { var x = excDe(e.c); return "<li><button type='button' data-c='" + e.c + "'>" + esc(e.n) + (semAc(e.n) === semAc(e.rio) ? "" : ", " + esc(e.rio)) + "</button>: " + esc(x.t) + " (" + excVal(x) + ")</li>"; }).join("") + "</ul>" +
      (V.length > 3 ? "<button type='button' data-todos='1'>Ver as " + V.length + " estações</button>" : "");
    el.onclick = function (ev) { var b = ev.target.closest("button"); if (!b) return; if (b.dataset.c) { abre(b.dataset.c); RAIZ.querySelector("#ir-ficha").scrollIntoView({ behavior: "smooth", block: "start" }); } else if (window.__irPerg) window.__irPerg.pergunta("O que está fora do comum agora?", true); };
  }
  // histórico diário com os últimos 30 dias da telemetria completados pela média do dia
  function histCheio(c) {
    return Promise.all([hist(c), serie(c).catch(function () { return null; })]).then(function (r) {
      var h = r[0], s = r[1]; if (!s || h.cheio) return h; h.cheio = true; h.vazao = h.vazao || {}; var t0 = ms(s.t0), a = {};
      s.cota.forEach(function (v, i) { var d = new Date(t0 + i * 36e5 - 3 * 36e5).toISOString().slice(0, 10), x = a[d] = a[d] || [0, 0, 0, 0], q = (s.vazao || [])[i]; if (v != null) { x[0] += v; x[1]++; } if (q != null) { x[2] += q; x[3]++; } });
      Object.keys(a).forEach(function (d) { var x = a[d]; if (h.diario[d] == null && x[1] >= 2) h.diario[d] = Math.round(10 * x[0] / x[1]) / 10; if (h.vazao[d] == null && x[3] >= 2) h.vazao[d] = Math.round(100 * x[2] / x[3]) / 100; });
      return h;
    });
  }
  function montaPerguntas() {
    var el = RAIZ.querySelector("#ir-perg"), base = AQUI ? AQUI[1] : CDN + "@main/"; if (!el) return;
    var clica = function (c) { var b = RAIZ.querySelector("#ir-cor [data-c=" + c + "]"); if (b && b.getAttribute("aria-pressed") !== "true") b.click(); }, rola = function (s) { RAIZ.querySelector(s).scrollIntoView({ behavior: "smooth", block: "start" }); };
    carregaScript(base + "comum/perguntas.js").then(function () { return carregaScript(base + "fluvio/perguntas.js"); }).then(function () {
      var C = window.INEMA_PERGUNTAS_RIOS({ el: el, INFO: INFO, REF: REF, SIT: SIT, EST: function () { return EST; }, idadeH: idadeH, sitValor: sitValor, idx: idxPerg, hist: histCheio, temPrev: function (c) { return !!PREV_COB[c]; },
        baixa: function (nome, linhas) { baixa(csv(linhas), nome); },
        abre: function (c) { if (S.cor === "prev") clica("sit"); abre(c); rola("#ir-ficha"); },
        prev: function (c) { clica("prev"); if (c) abre(c); rola(c ? "#ir-ficha" : "#ir-map"); },
        data: function (d) { if (S.cor === "prev") clica("sit"); mudaData(d); rola("#ir-map"); },
        filtra: function (o) {
          var $ = function (s) { return RAIZ.querySelector(s); }; S.sit = o.sit || ""; S.q = o.q || ""; $("#ir-q").value = $("#ir-q2").value = S.q;
          $("#ir-rio").value = o.rio || ""; S.rio = $("#ir-rio").value; $("#ir-rpga").value = o.rpga || ""; S.rpga = $("#ir-rpga").value;
          clica(o.cor || "sit"); situacoes(); atualiza(true); mascara(!!S.rpga); rola("#ir-map");
        },
        url: function (p) { try { var u = new URL(location.href); if (p) u.searchParams.set("pergunta", p); else u.searchParams.delete("pergunta"); history.replaceState(null, "", u); } catch (er) { /* ignora */ } } });
      window.__irPerg = C; C.doLink("pergunta", false);
    }).catch(function (e) { if (window.console) console.error(e); el.hidden = true; });
  }
  function seg(sel, chave, fn) {
    var bs = RAIZ.querySelectorAll(sel + " button");
    Array.prototype.forEach.call(bs, function (b) {
      b.setAttribute("aria-pressed", String(b.dataset.c === String(S[chave])));
      b.onclick = function () { S[chave] = isNaN(+b.dataset.c) ? b.dataset.c : +b.dataset.c; Array.prototype.forEach.call(bs, function (x) { x.setAttribute("aria-pressed", String(x === b)); }); fn(); };
    });
  }
  // ------------------------------------------------------------------ situação em outra data (média diária)
  function hojeBA() { return new Date(Date.now() - 3 * 36e5).toISOString().slice(0, 10); }
  function somaDia(d, k) { var x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + k); return x.toISOString().slice(0, 10); }
  function dBR(d) { return d.slice(8, 10) + "/" + d.slice(5, 7) + "/" + d.slice(0, 4); }
  function pctDe(v, p) {   // mesma regra do robô (percentil_de)
    var pts = [[10, p[0]], [25, p[1]], [50, p[2]], [75, p[3]], [90, p[4]]];
    if (v <= pts[0][1]) return v < pts[0][1] ? 5 : 10;
    if (v >= pts[4][1]) return v > pts[4][1] ? 95 : 90;
    for (var i = 0; i < 4; i++) if (pts[i][1] <= v && v <= pts[i + 1][1]) return Math.round(pts[i][0] + (pts[i + 1][0] - pts[i][0]) * (pts[i + 1][1] > pts[i][1] ? (v - pts[i][1]) / (pts[i + 1][1] - pts[i][1]) : .5));
    return null;
  }
  function selo() {
    var at = RAIZ.querySelector("#ir-at");
    at.className = "ir-at" + (DATA ? " pas" : "");
    var hs = idadeH(INFO.ultima_medicao), parou = !DATA && hs > 3;   // o robô pode ter rodado agora e a ANA não ter leitura nova
    at.className += parou ? " velho" : "";
    at.innerHTML = DATA ? "<i></i>Situação em " + dBR(DATA) + " (média do dia)" : "<i></i>Última medição " + quando(INFO.ultima_medicao) +
      (parou ? " · <b>a ANA não envia leituras novas há " + (hs < 48 ? Math.round(hs) + " h" : Math.floor(hs / 24) + " dias") + "</b>" : "");
    var bt = RAIZ.querySelector("#ir-cor [data-c=tend]"); if (bt) bt.textContent = DATA ? "Variação no dia" : "Tendência 6 h";
    // numa data passada só existe a variação do dia: esconde 24 e 48 h (e volta para ela se uma das duas estava escolhida)
    ["tend24", "tend48"].forEach(function (k) { var b = RAIZ.querySelector("#ir-cor [data-c=" + k + "]"); if (b) b.hidden = !!DATA; });
    if (DATA && (S.cor === "tend24" || S.cor === "tend48")) { S.cor = "tend"; Array.prototype.forEach.call(RAIZ.querySelectorAll("#ir-cor button"), function (x) { x.setAttribute("aria-pressed", String(x.dataset.c === "tend")); }); }
  }
  function arqDia(ym) {
    return DIA[ym] ? Promise.resolve(DIA[ym]) : json(BASE + "dia/" + ym + ".json").then(function (j) { DIA[ym] = j; return j; });
  }
  function mudaData(d) {
    var h0 = hojeBA(), dti = RAIZ.querySelector("#ir-dt");
    if (d > h0) d = h0;
    if (d < dti.min) d = dti.min;
    dti.value = d;
    RAIZ.querySelector("#ir-dta").hidden = d === h0;
    RAIZ.querySelector("#ir-dtp").disabled = d === h0;
    var aplica = function () { selo(); situacoes(); kpis(); faixaExc(); pinta(); legenda(); atualiza(); if (S.sel) abre(S.sel, true); };
    if (d === h0) {   // volta para a leitura mais recente
      if (DATA) { EST.forEach(function (e) { if (e._v) { var v = e._v; Object.keys(e).forEach(function (k) { delete e[k]; }); Object.keys(v).forEach(function (k) { e[k] = v[k]; }); } }); DATA = null; aplica(); }
      return;
    }
    var ym = d.slice(0, 7), ya = somaDia(ym + "-01", -1).slice(0, 7);
    RAIZ.querySelector("#ir-at").innerHTML = "<i></i>Carregando " + dBR(d) + "…";
    Promise.all([arqDia(ym), d.slice(8) === "01" ? arqDia(ya).catch(function () { return null; }) : null]).then(function (r) {
      var A = r[0].est || {}, B = r[1] && r[1].est || {}, k = +d.slice(8) - 1;
      DATA = d;
      EST.forEach(function (e) {
        if (!e._v) { e._v = {}; Object.keys(e).forEach(function (x) { if (x !== "_v") e._v[x] = e[x]; }); }
        var v = e._v, a = A[e.c], cota = a ? a.v[k] : null, ant = a ? (k ? a.v[k - 1] : (B[e.c] ? B[e.c].v[B[e.c].v.length - 1] : null)) : null;
        ["vazao", "d6", "m24", "chuva24", "nchuva24", "max30", "min30", "pot", "pct", "ref", "anos_ref"].forEach(function (x) { e[x] = null; });
        e.cota = cota == null ? null : cota; e.t = cota == null ? null : d + "T12:00";
        e.d24 = cota != null && ant != null ? Math.round((cota - ant) * 10) / 10 : null;
        e.tend = e.d24 == null ? null : e.d24 >= 5 ? "sobe" : e.d24 <= -5 ? "desce" : "estavel";
        if (a && a.p && cota != null) { e.ref = a.p.slice(0, 5); e.anos_ref = a.p[5]; e.pct = pctDe(cota, a.p); }
        e.sit = situacao(e); e.dest = dEst(e); e.c = v.c;
      });
      aplica();
    }).catch(function () {
      selo(); RAIZ.querySelector("#ir-at").insertAdjacentHTML("beforeend", " · <b>sem dados para " + dBR(d) + "</b>");
    });
  }
  function sobre() {
    return "<details class='ir-sobre'><summary>Sobre os dados e as cotas de referência</summary>" +
      "<p><b>Fonte:</b> Agência Nacional de Águas e Saneamento Básico (ANA), Hidro Webservice — estações fluviométricas telemétricas na Bahia, operadas pelo INEMA, pelo Serviço Geológico do Brasil (SGB) e por outras entidades. Dados brutos, transmitidos automaticamente e <b>sem consistência</b>: podem conter erros de sensor. Horários de Brasília. O robô consulta a ANA de hora em hora.</p>" +
      "<p><b>Cota</b> é a altura da água na régua da estação, em centímetros (não é a profundidade do rio): compare cada estação com ela mesma e com as suas cotas de referência. <b>Vazão</b> é estimada pela curva-chave e só existe onde a ANA a calcula. Estações de usinas (UHE, PCH) medem o reservatório ou um trecho controlado pela barragem.</p>" +
      "<p><b>Situação</b>: compara a última cota (de até 48 h) com as cotas de referência da Sala de Situação/INEMA — <b>estiagem</b>, <b>atenção</b> e <b>alerta</b> para inundação, e <b>emergência</b>. Conforme a estação, as cotas vêm da ANA (Hidrotelemetria), das vazões de permanência (90% para estiagem, 10% e 5% para atenção e alerta), do Sistema de Alerta do SGB (SACE, nas estações da calha do São Francisco) ou de estudos da Sala de Situação (Inema/Hydros); a origem de cada cota aparece na ficha da estação. " + esc(REFINFO.fonte ? "Fonte das cotas: " + REFINFO.fonte + "." : "") + " As cotas não estão definidas para todas as estações.</p>" +
      "<table class='ir-cls'><caption>Classificação dos níveis dos rios monitorados</caption><thead><tr><th>Classificação</th><th>Significado</th></tr></thead><tbody>" +
      [["emergencia", "Emergência para inundação", "Nível de enchente que pode causar danos e prejuízos, comprometendo parcialmente a capacidade de resposta do poder público do município atingido."],
        ["alerta", "Alerta para inundação", "Nível de enchente a partir do qual é preciso iniciar as ações de resposta ao desastre (emitir avisos, evacuar a população etc.). A cota de alerta, também chamada de cota de ação, foi definida para compatibilizar as ações iniciais da Defesa Civil com o tempo de resposta da bacia durante as cheias."],
        ["atencao", "Atenção para inundação", "Primeiro estágio do gerenciamento do evento: marca o início da cheia, quando o rio passa a escoar vazões com níveis acima dos normalmente observados, e exige mais atenção das equipes que acompanham os níveis e mantêm as estações telemétricas."],
        ["normal", "Normal", "Entre a cota de estiagem e a de atenção, que são fixas o ano todo. Para saber se está normal para a época, use “Comparado ao histórico”."],
        ["seca", "Crítica para estiagem", "Nível muito baixo, com risco de escassez hídrica e impacto no abastecimento. Adota-se a cota correspondente à vazão de permanência de 90% ou a cota de estiagem da ANA (Hidrotelemetria)."],
        ["semref", "Sem classificação", "A estação não tem cotas de referência definidas."]].map(function (x) {
        return "<tr><td><i style='background:" + SIT[x[0]].c + "'></i>" + x[1] + "</td><td>" + x[2] + "</td></tr>";
      }).join("") + "</tbody></table>" +
      "<p><b>Potencial de cheia / de estiagem</b> (anel colorido no ponto): o anel avisa que o rio está perto de uma cota e indo na direção dela. Não é previsão. Vale para as estações com cotas de referência e leitura recente (até 6 h). <b>Cheia</b>: a estação está abaixo da cota de atenção (ou, se já em atenção, abaixo da de alerta) e, nas últimas 3 horas seguidas, está a até 25% da faixa normal (cota de atenção − cota de estiagem) subindo o bastante para cruzar em até 48 h, ou a até 5% da faixa e subindo, ou choveu ao menos 30 mm em 24 h (ou 50 mm em 48 h) com o nível a até 35% da faixa e sem descer. <b>Estiagem</b>: a estação está normal, a até 10% da faixa acima da cota de estiagem e descendo (tendência das medianas diárias dos últimos 8 dias de pelo menos 0,3 cm/dia), com cruzamento estimado em até 7 dias, por dois dias seguidos. A taxa usa a mediana das inclinações (Theil-Sen), que ignora picos isolados de leitura. No histórico 2010–2026, a regra de estiagem avisou 76% dos cruzamentos com antecedência mediana de 4 dias; a de cheia avisou 82% dos que não ocorreram de um dia para o outro (cheias súbitas de rios costeiros não dão aviso na escala diária). É um indicativo, não uma previsão.</p>" +
      "<p><b>Tendência</b>: variação da cota nas últimas 6, 24 ou 48 horas (subindo: +5 cm ou mais; descendo: −5 cm ou menos); em 24 e 48 h, só para estações com leitura nas últimas 26 h. <b>Ocultar sem dado (48 h)</b> tira do mapa e da tabela as estações sem leitura nas últimas 48 horas. <b>Comparado ao histórico</b>: posição da média das últimas 24 horas (ou da média do dia escolhido) entre as cotas diárias do mesmo mês nos anos anteriores (até 30 anos, com pelo menos 5 anos de dado): muito abaixo é menor que 90% dos dias do mês no histórico; muito acima, maior que 90%. A situação e os avisos de cheia usam a leitura do momento, não a média." + (EST.some(function (e) { return e.obs; }) ? " <b>Usina, maré, captação e leitura em verificação</b>: as estações logo abaixo de usinas, as que sentem a maré ou uma captação de água e as que têm leitura de padrão incomum trazem um aviso na ficha e não contam em “nível subindo” nem em “maior subida”; o nível e os avisos de cheia delas continuam aparecendo." : "") + " <b>Situação em</b>: escolha uma data dos últimos 12 meses para ver o mapa com a média diária da cota naquele dia; a variação passa a ser a do dia anterior para o dia escolhido.</p>" +
      "<p><b>Mapa</b>: no botão de camadas (canto superior direito) escolha o mapa de fundo (claro, satélite ou topográfico) e ligue RPGA, bacias, municípios e rios principais. Ao filtrar uma RPGA ou uma sub-bacia (no mesmo seletor), o mapa enquadra a área inteira e, com <b>Destacar a área</b> marcado, esmaece o restante do estado; no boletim, a sub-bacia filtrada aparece contornada no mapa. Os botões à esquerda centralizam o mapa na Bahia, na estação escolhida ou nas estações da lista.</p>" +
      (INTERNO ? "<p><b>Exportar</b>: marque as estações na tabela (ou na ficha) e gere o <b>boletim diário</b> em Word, com mapa, tabela por RPGA e gráficos de nível e chuva, ou baixe os dados em CSV (abre no Excel). O <b>boletim mensal</b> monta o esqueleto do boletim do mês (tabelas de mínimas e máximas, mapas e gráficos por RPGA), com campos em amarelo para completar." : "<p><b>Baixar dados</b>: marque as estações na tabela (ou na ficha) e baixe os dados em CSV (abre no Excel).") + " O botão ⤓ no mapa baixa a imagem da vista atual. As marcações ficam guardadas neste navegador.</p></details>";
  }

  // ------------------------------------------------------------------ resumo
  function situacoes() {
    var bx = RAIZ.querySelector("#ir-sits");   // previsão hidrológica: no modo Previsão os cartões contam as tendências previstas
    if (S.cor === "prev") { if (PREV) PREV.cartoes(bx); else bx.innerHTML = "<p style='grid-column:1/-1;margin:0;color:#52606d'>" + (PREVERRO ? "Não foi possível carregar a previsão agora. Tente de novo mais tarde." : "Carregando a previsão…") + "</p>"; return; }
    var n = {}; ORD.forEach(function (k) { n[k] = 0; }); EST.forEach(function (e) { n[e.sit]++; });
    var box = RAIZ.querySelector("#ir-sits");
    box.innerHTML = ORD.map(function (k) { return "<button type='button' class='ir-sit' data-s='" + k + "' aria-pressed='" + (S.sit === k) + "' style='--c:" + SIT[k].c + "'><b>" + n[k] + "</b><span>" + (DATA && k === "semdado" ? "Sem dado no dia" : SIT[k].r) + "</span></button>"; }).join("") +
      ["cheia", "estiagem"].map(function (k) { var q = EST.filter(function (e) { return e.pot && e.pot.tipo === k; }).length;
        return "<button type='button' class='ir-sit' data-s='pot:" + k + "' aria-pressed='" + (S.sit === "pot:" + k) + "' style='--c:" + POTC[k][0] + "' title='" + (k === "cheia" ? "Ainda abaixo da cota de atenção (ou de alerta), mas subindo e perto dela: pode atingi-la em até 48 h, ou houve chuva forte na estação." : "Ainda normal, mas descendo há vários dias e perto da cota de estiagem: pode atingi-la em até cerca de 7 dias.") + "'><b>" + q + "</b><span>" + POTC[k][2] + " " + POTC[k][1] + "</span></button>"; }).join("");
    Array.prototype.forEach.call(box.querySelectorAll("button"), function (b) {
      b.onclick = function () { S.sit = S.sit === b.dataset.s ? "" : b.dataset.s; situacoes(); atualiza(true); var x = box.querySelector("[data-s='" + b.dataset.s + "']"); if (x) x.focus(); };
    });
  }
  function kpis() {
    var rec = EST.filter(function (e) { return idadeH(e.t) <= 6; });
    // usina, maré e leitura em verificação (e.obs, gravado pelo robô) ficam fora do destaque: sobem e descem sem ser cheia
    var sobeT = rec.filter(function (e) { return e.tend === "sobe"; }), sobe = sobeT.filter(function (e) { return !e.obs; }), fora = sobeT.length - sobe.length;
    var mx = rec.filter(function (e) { return e.d24 != null && !e.obs; }).sort(function (a, b) { return b.d24 - a.d24; })[0];
    var comRef = EST.filter(function (e) { return REF[e.c]; }).length;
    RAIZ.querySelector("#ir-kpis").innerHTML =
      (REFINFO.falhou ? "<span role='alert' style='flex-basis:100%;background:#fff4d6;border:1px solid #e0b84c;border-radius:8px;padding:8px 10px;color:#4a3500'><b style='color:inherit'>As cotas de referência não carregaram.</b> Sem elas o painel não sabe dizer quais rios estão em atenção, alerta, emergência ou estiagem: os zeros na legenda não querem dizer que está tudo normal. Recarregue a página.</span>" : "") +
      "<span><b>" + EST.length + "</b> estações · <b>" + rec.length + "</b> " + (DATA ? "com média diária em " + dBR(DATA) : "com medição nas últimas 6 h") + "</span>" +
      "<span><b style='color:#1f6fb2'>" + sobe.length + "</b> " + (DATA ? "subiram no dia" : "com o nível subindo") + (fora ? " <small title='Estações abaixo de usinas, com influência da maré ou de captação, ou com leitura em verificação'>(mais " + fora + " por usina, maré, captação ou em verificação)</small>" : "") + "</span>" +
      (mx && mx.d24 > 0 ? "<span>maior subida " + (DATA ? "no dia" : "em 24 h") + ": <b>" + sinal(mx.d24) + " cm</b> em " + esc(mx.n) + "</span>" : "") +
      "<span><b>" + comRef + "</b> com cotas de referência</span>";
  }
  // ressalva da estação: usina, maré ou leitura em verificação
  var OBSN = { usina: "Nível controlado por usina", mare: "Influência da maré", capt: "Influência de captação", verif: "Leitura em verificação" };
  function obsTxt(e) {
    if (!e.obs) return "";
    if (e.obs.k !== "verif") return OBSN[e.obs.k] + ": sobe e desce " + ({ mare: "todos os dias", capt: "com a retirada de água rio acima" }[e.obs.k] || "com a operação") + "; nem toda subida é cheia do rio.";
    return "Leitura em verificação: " + e.obs.m + ". Pode ser problema no sensor ou na régua; confirme com a operadora antes de usar" + (e.sit === "atencao" || e.sit === "alerta" || e.sit === "emergencia" ? " este aviso de cheia" : "") + ".";
  }
  // tipo de estação (gravado pelo robô; para dados antigos, deduzido do nome como no robô)
  var TIPOS = { rio: "Rio", montante: "Rio a montante de açude/barragem", jusante: "Rio a jusante de açude/barragem", reservatorio: "Nível de açude/reservatório" };
  function tipoDe(e) {
    if (e.tipo) return e.tipo;
    var n = String(e.n || "").toUpperCase();
    return /\b(MONTANTE|MONT)\b/.test(n) ? "montante" : /\b(JUSANTE|JUS)\b/.test(n) ? "jusante"
      : /^\s*(AÇUDE|ACUDE|BARRAGEM|RESERVATÓRIO|RESERVATORIO|LAGO|REPRESA)\b/.test(n) || /\b(BARRAMENTO|RESERVATÓRIO)\b/.test(n) ? "reservatorio" : "rio";
  }
  var NREDE = { "RHN": "Hidrometeorológica Nacional", "Açudes Semiárido": "Açudes do Semiárido", "Setor Elétrico": "Setor Elétrico", "CotaOnline": "Cota Online", "Setores Regulados": "Setores Regulados" };
  function visiveis() {
    var q = semAc(S.q.trim());
    return EST.filter(function (e) {
      if (S.soMarc && !S.marc[e.c]) return false;
      if (S.osd && e.sit === "semdado") return false;                                   // "Ocultar sem dado (48 h)"
      if (S.osh && S.cor === "hist" && !(e.anos_ref >= 5)) return false;                // "Ocultar sem histórico (< 5 anos)"
      if (S.osr && S.cor === "sit" && !REF[e.c]) return false;                          // "Ocultar sem cota de referência"
      if (S.rio && e.rio !== S.rio) return false;
      for (var k1 in S.tipos) { if (!S.tipos[tipoDe(e)]) return false; break; }        // tipos: qualquer um dos marcados
      for (var k2 in S.redes) { if (!S.redes[e.rede]) return false; break; }            // redes: idem; tipo E rede quando há dos dois
      if (S.rpga && (S.rpga.slice(0, 3) === "sb:" ? (e.sbs || []).indexOf(S.rpga.slice(3)) < 0 : e.rpga !== S.rpga)) return false;
      if (S.sit && (S.sit.slice(0, 5) === "prev:" ? !(PREV && PREV.filtro(e, S.sit.slice(5))) /* previsão hidrológica */ : S.sit.slice(0, 4) === "pot:" ? !(e.pot && e.pot.tipo === S.sit.slice(4)) : e.sit !== S.sit)) return false;
      if (!q) return true;
      return q.split(/\s+/).every(function (p) { return [e.n, e.rio, e.mun, e.c, e.rpga, e.sub, e.op].concat(e.sbs || []).some(function (x) { return x && semAc(String(x)).indexOf(p) >= 0; }); });
    });
  }
  function semAc(s) { return String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  function atualiza(zoom) {
    tabela(); filtraMapa(zoom);
    var nv = visiveis().length, x = RAIZ.querySelector("#ir-nvis");
    if (x) x.textContent = nv === EST.length ? "" : nv + (nv === 1 ? " estação encontrada" : " estações encontradas");
  }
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
    var esri = function (s, o) { return L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/" + s + "/MapServer/tile/{z}/{y}/{x}", L.extend({ crossOrigin: true }, o || {})); };
    var claro = L.layerGroup([esri("Canvas/World_Light_Gray_Base", { maxZoom: 16, attribution: "Mapa base © Esri · dados: ANA, INEMA" }), esri("Canvas/World_Light_Gray_Reference", { maxZoom: 16, opacity: .85 })]);
    var sat = L.layerGroup([esri("World_Imagery", { maxZoom: 18, attribution: "Imagem © Esri, Maxar, Earthstar Geographics · dados: ANA, INEMA" }), esri("Reference/World_Boundaries_and_Places", { maxZoom: 18 })]);
    var topo = esri("World_Topo_Map", { maxZoom: 18, attribution: "Mapa © Esri · dados: ANA, INEMA" });
    topo.addTo(mapa);
    var sob = {
      limite: camada("limite", { color: "#17212b", weight: 1.8 }, false),
      rpga: camada("rpga", { color: "#1565c0", weight: 1.6, dashArray: "6 4", fillColor: "#1565c0", fillOpacity: .03 }, true),
      bacias: camada("bacias", { color: "#00838f", weight: 1.3, fillColor: "#00838f", fillOpacity: .03 }, true),
      municipios: camada("municipios", { color: "#6b7785", weight: .6, fillOpacity: 0 }, true),
      rios: camadaRios(),
      subbacias: camada("subbacias", { color: "#6a1b9a", weight: 1.8, fillColor: "#6a1b9a", fillOpacity: .04 }, true),
      regioes: camada("regioes_hidro", function (f) { var c = /Francisco/.test(f.n) ? "#c25e00" : "#00796b"; return { color: c, weight: 2.6, fillColor: c, fillOpacity: .07 }; }, true)
    };
    sob.limite.addTo(mapa); sob.rpga.addTo(mapa);
    var lc = L.control.layers({ "Mapa claro": claro, "Satélite": sat, "Topográfico": topo },
      { "Limite da Bahia": sob.limite, "RPGA": sob.rpga, "Bacias hidrográficas": sob.bacias, "Municípios": sob.municipios, "Rios principais": sob.rios, "Sub-bacias": sob.subbacias, "Bacias do São Francisco e do Atlântico Leste": sob.regioes },
      { collapsed: false, position: "topright" }).addTo(mapa);
    // botão com ícone de camadas: um clique recolhe o painel só no ícone, outro clique abre de novo
    var lct = lc.getContainer(), ltg = L.DomUtil.create("button", "ir-lay-tg");
    ltg.type = "button";
    ltg.innerHTML = "<svg viewBox='0 0 24 24' width='20' height='20' aria-hidden='true'><path d='M12 3 2 8l10 5 10-5-10-5Z' fill='#1565c0'/><path d='m2 12 10 5 10-5M2 16l10 5 10-5' fill='none' stroke='#1565c0' stroke-width='1.8' stroke-linejoin='round'/></svg><span>Camadas</span><em>▴</em>";
    lct.insertBefore(ltg, lct.firstChild);
    var lmin = function (v) { lct.classList.toggle("ir-lay-min", v); ltg.setAttribute("aria-expanded", String(!v)); ltg.title = v ? "Mostrar camadas do mapa" : "Recolher camadas do mapa"; ltg.setAttribute("aria-label", ltg.title); };
    ltg.onclick = function () { lmin(!lct.classList.contains("ir-lay-min")); };
    L.DomEvent.disableClickPropagation(lct);
    lmin(true); lminF = lmin;     // começa recolhido; um clique no botão "Camadas" abre
    var Bt = L.Control.extend({
      options: { position: "topleft" },
      onAdd: function () {
        var d = L.DomUtil.create("div", "leaflet-control ir-mc");
        d.innerHTML = "<button type='button' title='Centralizar o mapa na Bahia' aria-label='Centralizar o mapa na Bahia'>⌖</button><button type='button' title='Centralizar na estação escolhida' aria-label='Centralizar na estação escolhida'>◎</button><button type='button' title='Enquadrar as estações da lista' aria-label='Enquadrar as estações da lista'>⛶</button><button type='button' title='Baixar a imagem do mapa (PNG)' aria-label='Baixar a imagem do mapa (PNG)'>⤓</button>";
        var b = d.querySelectorAll("button");
        b[0].onclick = function () { mapa.fitBounds(BA); };
        b[1].onclick = function () { var m = S.sel && marc[S.sel]; if (m) mapa.setView(m.getLatLng(), Math.max(mapa.getZoom(), 10)); else mapa.fitBounds(BA); };
        b[2].onclick = function () { filtraMapa(true); };
        b[3].onclick = function () { var bt = this; bt.disabled = true; exportaMapa().catch(function (er) { alert("Não foi possível exportar a imagem: " + er.message); }).then(function () { bt.disabled = false; }); };
        L.DomEvent.disableClickPropagation(d);
        return d;
      }
    });
    new Bt().addTo(mapa);
    var Lg = L.Control.extend({ options: { position: "bottomleft" }, onAdd: function () { var d = L.DomUtil.create("div", "leaflet-control ir-leg"); L.DomEvent.disableClickPropagation(d); L.DomEvent.disableScrollPropagation(d);
      d.addEventListener("click", function (ev) { if (ev.target.closest(".ir-leg-tg")) legRecolhe(!legMin); }); return d; } });
    legCtl = new Lg().addTo(mapa); legenda();
    L.control.scale({ imperial: false, position: "bottomright" }).addTo(mapa);
    EST.forEach(function (e) {
      if (e.la == null || e.lo == null) return;
      var m = L.circleMarker([e.la, e.lo], estilo(e)).addTo(mapa);
      m.bindTooltip(function () {
        return "<b>" + esc(e.n) + "</b> <span style='color:#52606d'>(" + e.c + ")</span><br>" + esc(e.rio || "") + (e.mun ? " · " + esc(e.mun) : "") +
          "<br>Cota <b>" + cm(e.cota) + "</b> · 24 h: " + sinal(e.d24) + " cm" + (S.cor === "tend48" && !DATA ? " &middot; 48 h: " + sinal(e.d48) + " cm" : "") + (S.cor === "hist" && !DATA && e.m24 != null ? "<br>Média de 24 h: " + cm(e.m24) : "") + (e.obs ? "<br><i>" + OBSN[e.obs.k] + "</i>" : "") + "<br><span style='color:" + (e.sit === "semdado" ? "#3e4a56'>○" : SIT[e.sit].c + "'>●") + "</span> " + SIT[e.sit].r + (e.pot ? "<br><b style='color:" + POTC[e.pot.tipo][0] + "'>" + POTC[e.pot.tipo][2] + " " + esc(potTxt(e)) + "</b>" : "") + (S.cor === "prev" && PREV ? PREV.dica(e) : "") /* previsão hidrológica */ + "<br>" + quando(e.t);
      });
      m.on("click", function () { abre(e.c); });
      m.on("mouseover", function () { abreLeque(e); });
      m.on("mouseout", saiLeque);
      marc[e.c] = m;
    });
    ordemZ();
    mapa.on("zoomstart", fechaLeque);
  }
  function camada(nome, st, interativa) {
    var g = L.layerGroup(), feito = false;
    g.on("add", function () {
      if (feito) return; feito = true;
      (CAMS[nome] ? Promise.resolve(CAMS[nome]) : nome === "municipios" && window.INEMA ? INEMA.municipios() : json(CAM + nome + ".json")).then(function (j) {
        CAMS[nome] = j;
        j.f.forEach(function (f) {
          var p = L.polygon(f.g.map(function (a) { return a.map(function (q) { return [q[1], q[0]]; }); }), L.extend({ interactive: !!interativa, fill: !!interativa }, typeof st === "function" ? st(f) : st));
          if (interativa) p.bindTooltip(esc(f.n), { sticky: true });
          g.addLayer(p);
        });
        ordemZ();
      }).catch(function () { feito = false; });
    });
    return g;
  }
  function estilo(e) {
    var m = !!S.marc[e.c], r = !!REF[e.c];
    if (S.cor === "prev") return PREV ? PREV.estilo(e, m) : { radius: 3.5, weight: 1, color: "#8a96a3", fillColor: "#dfe5eb", fillOpacity: 1 };   // previsão hidrológica
    if (e.sit === "semdado" && S.cor === "sit") return { radius: 4.5, weight: m ? 3 : 1.4, color: m ? "#0b4f8a" : "#3e4a56", fillColor: "#ffffff", fillOpacity: 1 };
    if (e.pot && S.cor === "sit" && !m) return { radius: 8.5, weight: 3.6, color: POTC[e.pot.tipo][0], fillColor: cor(e), fillOpacity: .95 };
    return { radius: r ? 8 : 6.5, weight: m ? 3.2 : r ? 1.6 : 1.1, color: m ? "#0b4f8a" : "#17212b", fillColor: cor(e), fillOpacity: .95 };
  }
  function pinta() { EST.forEach(function (e) { var m = marc[e.c]; if (m) m.setStyle(estilo(e)); }); }
  // ---- estações no mesmo ponto: as do setor elétrico ficam por baixo das demais; ao passar o mouse sobre um ponto
  // com várias, as outras se abrem em leque ao redor (ligadas ao local verdadeiro por uma linha fina)
  function setorEl(e) { return e.rede === "Setor Elétrico" || /^(uhe|pch|cgh)\b/i.test(e.n || ""); }
  function ordemZ() {
    [true, false].forEach(function (se) { EST.forEach(function (e) { var m = marc[e.c]; if (m && mapa.hasLayer(m) && setorEl(e) === se) m.bringToFront(); }); });
  }
  var LEQUE = { grupo: null, linhas: null, tm: null };
  function fechaLeque() {
    clearTimeout(LEQUE.tm);
    if (!LEQUE.grupo) return;
    LEQUE.grupo.forEach(function (e) { var m = marc[e.c]; if (m) m.setLatLng([e.la, e.lo]); });
    if (LEQUE.linhas) mapa.removeLayer(LEQUE.linhas);
    LEQUE.grupo = LEQUE.linhas = null; ordemZ();
  }
  function abreLeque(e0) {
    clearTimeout(LEQUE.tm);
    if (LEQUE.grupo && LEQUE.grupo.indexOf(e0) >= 0) return;
    fechaLeque();
    var p0 = mapa.latLngToLayerPoint([e0.la, e0.lo]);
    var outros = EST.filter(function (e) { var m = marc[e.c]; return e !== e0 && m && mapa.hasLayer(m) && mapa.latLngToLayerPoint([e.la, e.lo]).distanceTo(p0) < 9; });
    if (!outros.length) return;
    outros.sort(function (a, b) { return setorEl(a) - setorEl(b) || a.c.localeCompare(b.c); });
    var R = 22 + 3 * outros.length, ls = [];
    outros.forEach(function (e, i) {      // a estação sob o mouse fica no lugar; as outras vão para a direita e em volta
      var ang = outros.length === 1 ? 0 : -Math.PI / 2 + 2 * Math.PI * i / outros.length;
      var ll = mapa.layerPointToLatLng(L.point(p0.x + R * Math.cos(ang), p0.y + R * Math.sin(ang)));
      ls.push(L.polyline([[e.la, e.lo], ll], { color: "#17212b", weight: 1.2, opacity: .75, dashArray: "3 2", interactive: false }));
      marc[e.c].setLatLng(ll);
    });
    LEQUE.grupo = [e0].concat(outros); LEQUE.linhas = L.layerGroup(ls).addTo(mapa);
    outros.forEach(function (e) { marc[e.c].bringToFront(); });
    marc[e0.c].bringToFront();
  }
  function saiLeque() { clearTimeout(LEQUE.tm); LEQUE.tm = setTimeout(fechaLeque, 800); }
  function filtraMapa(zoom) {
    var v = {}; visiveis().forEach(function (e) { v[e.c] = 1; });
    var b = [];
    EST.forEach(function (e) { var m = marc[e.c]; if (!m) return; if (v[e.c]) { if (!mapa.hasLayer(m)) m.addTo(mapa); b.push(m.getLatLng()); } else if (mapa.hasLayer(m)) mapa.removeLayer(m); });
    if (zoom && b.length) mapa.fitBounds(L.latLngBounds(b).pad(.25), { maxZoom: 10 });
    ordemZ();
  }
  function legenda() {
    if (S.cor === "prev") { var pc = legCtl.getContainer(); pc.classList.toggle("ir-leg-min", legMin); pc.innerHTML = PREV ? PREV.legenda(legMin) : "<b>Previsão</b><br>Carregando…"; return; }   // previsão hidrológica
    var it = TH[S.cor] ? itensTend()
      : S.cor === "hist" ? [[CORP(95), "muito acima (≥ P90)"], [CORP(80), "acima (P75–P90)"], [CORP(50), "normal (P25–P75)"], [CORP(20), "abaixo (P10–P25)"], [CORP(5), "muito abaixo (< P10)"], ["#b8c2cc", DATA ? "sem histórico ou sem dado no dia" : "sem histórico (< 5 anos) ou sem dado (48 h)"]]
        : ORD.map(function (k) { return [SIT[k].c, SIT[k].r]; }).concat([[POTC.cheia[0], "anel: potencial de cheia"], [POTC.estiagem[0], "anel: potencial de estiagem"]]);
    var c = legCtl.getContainer();
    c.classList.toggle("ir-leg-min", legMin);
    c.innerHTML = "<button type='button' class='ir-leg-tg' aria-expanded='" + !legMin + "' title='" + (legMin ? "Mostrar a legenda" : "Recolher a legenda") + "'><b>" + (TH[S.cor] ? titTend() : S.cor === "hist" ? (DATA ? "Cota em " + dBR(DATA) + " × histórico" : "Cota no mês × histórico") : "Situação do nível") + "</b><em>" + (legMin ? "▸" : "▾") + "</em></button><div class='ir-leg-c'>" +
      it.map(function (x) { return "<i style='background:" + x[0] + (x[0] === "#ffffff" ? ";width:8px;height:8px;margin:0 7px 0 2px;border-color:#3e4a56" : "") + "'></i>" + x[1]; }).join("<br>") +
      "<br><span style='color:#52606d'>borda azul: marcada para exportar<br>ponto maior: tem cotas de referência</span></div>";
  }
  // imagem do mapa: mapa base, camadas, estações, rótulos, título, legenda, escala e créditos (painel e boletim mensal)
  // op: titulo, sub, rodape, itens [[cor, texto]], legT, mapa + rotulos [{la, lo, t}], z (escala do texto), k (resolução), logo
  function rasterMapa(box, op) {
    var z = op.z || 1, k = op.k || 2, cr = box.getBoundingClientRect(), W = Math.round(cr.width), H = Math.round(cr.height), TOP = 64 * z, BOT = 34 * z;
    var cv = document.createElement("canvas"); cv.width = W * k; cv.height = (H + TOP + BOT) * k;
    var ctx = cv.getContext("2d"); ctx.scale(k, k); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H + TOP + BOT);
    var F = "Calibri, Carlito, 'Segoe UI', Arial, sans-serif", TX = "#1f2933", fo = function (px, b) { return (b ? "bold " : "") + px * z + "px " + F; };
    var rel = function (el) { var r = el.getBoundingClientRect(); return [r.left - cr.left, r.top - cr.top, r.width, r.height]; };
    ctx.save(); ctx.translate(0, TOP); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
    Array.prototype.forEach.call(box.querySelectorAll(".leaflet-tile-pane .leaflet-layer"), function (ly) {
      ctx.globalAlpha = parseFloat(getComputedStyle(ly).opacity) || 1;
      Array.prototype.forEach.call(ly.querySelectorAll("img.leaflet-tile-loaded"), function (im) { var q = rel(im); try { ctx.drawImage(im, q[0], q[1], q[2], q[3]); } catch (er) { /* bloco sem CORS */ } });
    });
    ctx.globalAlpha = 1;
    var els = Array.prototype.slice.call(box.querySelectorAll(".leaflet-overlay-pane svg, .leaflet-overlay-pane canvas"));
    return els.reduce(function (pr, el) {
      return pr.then(function () {
        var q = rel(el);
        if (el.tagName.toLowerCase() === "canvas") { ctx.drawImage(el, q[0], q[1], q[2], q[3]); return; }
        var cl = el.cloneNode(true); cl.setAttribute("xmlns", "http://www.w3.org/2000/svg"); cl.setAttribute("width", q[2]); cl.setAttribute("height", q[3]); cl.removeAttribute("style");
        // data: e não blob: — a CSP do ba.gov.br (img-src 'self' data: https:) bloqueia imagens blob:
        var u = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(cl));
        return new Promise(function (ok) { var im = new Image(); im.onload = function () { ctx.drawImage(im, q[0], q[1], q[2], q[3]); ok(); }; im.onerror = function () { ok(); }; im.src = u; });
      });
    }, Promise.resolve()).then(function () {
      if (window.INEMA && INEMA.ferramentasNaImagem) INEMA.ferramentasNaImagem(ctx, box);   // marcador e régua
      var it = op.itens, lt = op.legT;
      ctx.font = fo(13); var lw = Math.max.apply(null, it.map(function (x) { return ctx.measureText(x[1]).width; }).concat([ctx.measureText(lt).width + 4 * z])) + 40 * z, lh = (24 + it.length * 18) * z;
      var lx = 10 * z, ly = H - lh - 10 * z;
      if (op.semLeg) { lw = 0; lh = 0; ly = H; }                      // legenda fora da figura (boletim mensal)
      // nomes das estações, desviando dos pontos, da legenda e uns dos outros
      if (op.rotulos && op.mapa) {
        ctx.font = fo(13);
        var a = 13 * z, d = 11 * z, R = 9 * z, ocup = [[lx, ly, lw, lh], [W - 46 * z, 0, 46 * z, 60 * z]];
        var pts = op.rotulos.map(function (r) { var p = op.mapa.latLngToContainerPoint([r.la, r.lo]); return { x: p.x, y: p.y, t: r.t }; });
        pts.forEach(function (p) { ocup.push([p.x - R, p.y - R, 2 * R, 2 * R]); });
        var livre = function (b) { return b[0] > 2 && b[0] + b[2] < W - 2 && b[1] > 2 && b[1] + b[3] < H - 2 && !ocup.some(function (o2) { return b[0] < o2[0] + o2[2] && b[0] + b[2] > o2[0] && b[1] < o2[1] + o2[3] && b[1] + b[3] > o2[1]; }); };
        pts.forEach(function (p) {
          var tw = ctx.measureText(p.t).width;
          var ops = [[p.x + d, p.y + a * .35, "left"], [p.x - d, p.y + a * .35, "right"], [p.x, p.y - d - 2 * z, "center"], [p.x, p.y + d + a, "center"],
            [p.x + d, p.y - a * .5, "left"], [p.x - d, p.y - a * .5, "right"], [p.x + d, p.y + a * 1.2, "left"], [p.x - d, p.y + a * 1.2, "right"]];
          var bb = function (o2) { var x = o2[2] === "left" ? o2[0] : o2[2] === "right" ? o2[0] - tw : o2[0] - tw / 2; return [x - 2 * z, o2[1] - a, tw + 4 * z, a * 1.3]; };
          var es = ops.filter(function (o2) { return livre(bb(o2)); })[0] || ops[0];
          ocup.push(bb(es));
          ctx.textAlign = es[2]; ctx.lineJoin = "round"; ctx.lineWidth = 3.5 * z; ctx.strokeStyle = "rgba(255,255,255,.95)"; ctx.strokeText(p.t, es[0], es[1]); ctx.fillStyle = TX; ctx.fillText(p.t, es[0], es[1]);
        });
      }
      // legenda da cor dos pontos
      if (!op.semLeg) {
      ctx.fillStyle = "rgba(255,255,255,.93)"; ctx.fillRect(lx, ly, lw, lh); ctx.strokeStyle = "#9aa7b4"; ctx.lineWidth = z; ctx.strokeRect(lx + .5, ly + .5, lw - 1, lh - 1);
      ctx.fillStyle = TX; ctx.font = fo(13, true); ctx.textAlign = "left"; ctx.fillText(lt, lx + 8 * z, ly + 18 * z);
      }
      if (!op.semLeg) it.forEach(function (x, i) { var yy = ly + (36 + i * 18) * z; ctx.beginPath(); ctx.arc(lx + 14 * z, yy - 4 * z, 5.5 * z, 0, 2 * Math.PI); ctx.fillStyle = x[0]; ctx.fill(); ctx.lineWidth = z; ctx.strokeStyle = "rgba(0,0,0,.45)"; ctx.stroke(); ctx.fillStyle = TX; ctx.font = fo(13); ctx.fillText(x[1], lx + 26 * z, yy); });
      // norte e escala
      var nx = W - 26 * z, ny = 14 * z;
      ctx.lineWidth = z;
      ctx.beginPath(); ctx.moveTo(nx, ny); ctx.lineTo(nx - 9 * z, ny + 26 * z); ctx.lineTo(nx, ny + 20 * z); ctx.closePath(); ctx.fillStyle = TX; ctx.fill();
      ctx.beginPath(); ctx.moveTo(nx, ny); ctx.lineTo(nx + 9 * z, ny + 26 * z); ctx.lineTo(nx, ny + 20 * z); ctx.closePath(); ctx.fillStyle = "#fff"; ctx.fill(); ctx.strokeStyle = TX; ctx.stroke();
      ctx.font = fo(13, true); ctx.fillStyle = TX; ctx.textAlign = "center"; ctx.fillText("N", nx, ny + 40 * z);
      var el = box.querySelector(".leaflet-control-scale-line");
      if (el) { var q = rel(el); ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.fillRect(q[0], q[1], q[2], q[3]); ctx.strokeStyle = TX; ctx.lineWidth = z; ctx.beginPath(); ctx.moveTo(q[0], q[1] + 2 * z); ctx.lineTo(q[0], q[1] + q[3]); ctx.lineTo(q[0] + q[2], q[1] + q[3]); ctx.lineTo(q[0] + q[2], q[1] + 2 * z); ctx.stroke(); ctx.font = fo(12); ctx.textAlign = "left"; ctx.fillStyle = TX; ctx.fillText(el.textContent, q[0] + 4 * z, q[1] + q[3] - 4 * z); }
      ctx.restore();
      ctx.lineWidth = z; ctx.strokeStyle = "#9aa7b4"; ctx.strokeRect(.5, TOP + .5, W - 1, H - 1);
      // título, subtítulo e créditos (o título diminui até caber)
      var ts = 20; ctx.font = fo(ts, true); while (ts > 12 && ctx.measureText(op.titulo).width > W - 8 * z) { ts--; ctx.font = fo(ts, true); }
      ctx.fillStyle = TX; ctx.textAlign = "left"; ctx.fillText(op.titulo, 4 * z, 26 * z);
      ctx.font = fo(14); ctx.fillStyle = "#52606d"; ctx.fillText(op.sub || "", 4 * z, 48 * z);
      ctx.font = fo(12); ctx.fillText(op.rodape || "", 4 * z, TOP + H + 22 * z);
      if (op.logo) { var gh = 24 * z, gw = gh * op.logo.width / op.logo.height; ctx.drawImage(op.logo, W - gw - 4 * z, TOP + H + 5 * z, gw, gh); }
      return cv;
    });
  }
  function exportaMapa() {
    var it = S.cor === "prev" && PREV ? PREV.itens() /* previsão hidrológica */ : TH[S.cor] ? itensTend()
      : S.cor === "hist" ? [[CORP(95), "muito acima (≥ P90)"], [CORP(80), "acima (P75–P90)"], [CORP(50), "normal (P25–P75)"], [CORP(20), "abaixo (P10–P25)"], [CORP(5), "muito abaixo (< P10)"], ["#b8c2cc", DATA ? "sem histórico ou sem dado no dia" : "sem histórico (< 5 anos) ou sem dado (48 h)"]]
        : ORD.map(function (x) { return [SIT[x].c, SIT[x].r]; }).concat([[POTC.cheia[0], "anel: potencial de cheia"], [POTC.estiagem[0], "anel: potencial de estiagem"]]);
    var area = !S.rpga ? "Bahia" : S.rpga.slice(0, 3) === "sb:" ? S.rpga.slice(3) : S.rpga;
    return rasterMapa(RAIZ.querySelector("#ir-map"), {
      itens: it, legT: S.cor === "prev" && PREV ? PREV.titulo() /* previsão hidrológica */ : TH[S.cor] ? titTend() : S.cor === "hist" ? (DATA ? "Cota em " + dBR(DATA) + " × histórico" : "Cota no mês × histórico") : "Situação do nível",
      titulo: "Rios da Bahia — " + area,
      sub: "Nível dos rios nas estações telemétricas · última medição " + quandoAno(INFO.ultima_medicao) + (S.rio ? " · " + S.rio : ""),
      rodape: "INEMA – Sala de Situação · dados: ANA (telemetria, sem consistência) · mapa base © Esri"
    }).then(function (cv) {
      var nome = "mapa_rios_" + semAc(area).replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") + "_" + hojeArq() + ".png";
      return blobDe(cv).then(function (b) { baixa(b, nome); });
    });
  }
  function legRecolhe(v) { legMin = !!v; legenda(); }
  // máscara: esmaece tudo fora da RPGA filtrada e enquadra a RPGA inteira
  function mascara(zoom) {
    var lab = RAIZ.querySelector("#ir-mascl"); if (lab) lab.hidden = !S.rpga;
    if (mascLy) { mapa.removeLayer(mascLy); mascLy = null; }
    if (!S.rpga) { if (zoom && legMin) legRecolhe(false); return; }
    var sb = S.rpga.slice(0, 3) === "sb:", cam = sb ? CAMS.subbacias : CAMS.rpga, nm = sb ? S.rpga.slice(3) : S.rpga;
    var f = cam && cam.f.filter(function (x) { return x.n === nm; })[0];
    if (!f) return;
    var aneis = f.g.map(function (a) { return a.map(function (q) { return [q[1], q[0]]; }); });
    if (S.masc) {
      mascLy = L.featureGroup([
        L.polygon([[[-89, -179], [-89, 179], [89, 179], [89, -179]]].concat(aneis), { interactive: false, stroke: false, fillColor: "#ffffff", fillOpacity: .62 }),
        L.polygon(aneis, { interactive: false, color: "#0b4f8a", weight: 2.4, fill: false })]).addTo(mapa);
      ordemZ();
    }
    if (zoom) {
      // recolhe legenda e camadas para não cobrirem a RPGA e enquadra o polígono inteiro
      legRecolhe(true); if (lminF) lminF(true);
      mapa.invalidateSize();
      mapa.fitBounds(L.latLngBounds([].concat.apply([], aneis)), { paddingTopLeft: [50, 20], paddingBottomRight: [20, 50] });
    }
  }
  function camadaRios() {
    var g = L.layerGroup(), feito = false;
    g.on("add", function () {
      if (feito) return; feito = true;
      json(window.INEMA_RIOS_HIDRO || (CAM + "rios_principais.json")).then(function (j) {
        var r = L.canvas({ padding: .3, tolerance: 4 });
        j.f.forEach(function (f) {
          var t = f.t || "", agua = /Barragem|Lagoa/.test(t), inter = /Intermitente/.test(t);
          var ll = f.g.map(function (a) { return a.map(function (q) { return [q[1], q[0]]; }); });
          var st = { renderer: r, color: agua ? "#1e88e5" : "#1565c0", weight: inter ? 1 : 1.7, opacity: inter ? .7 : .9, dashArray: inter ? "4 3" : null };
          var p = L.polyline(ll, st);
          if (f.n) p.bindTooltip(esc(f.n) + (t ? "<br><span style='color:#52606d'>" + esc(t.toLowerCase()) + "</span>" : ""), { sticky: true });
          g.addLayer(p);
        });
        ordemZ();
      }).catch(function () { feito = false; });
    });
    return g;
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
        "<td><span class='ir-dot' style='background:" + SIT[e.sit].c + "'></span>" + SIT[e.sit].k + (e.pot ? " <span title='" + esc(potTxt(e)) + "' style='color:" + POTC[e.pot.tipo][0] + ";font-weight:700;white-space:nowrap'>" + POTC[e.pot.tipo][2] + " potencial</span>" : "") + "</td><td><b>" + esc(e.n) + "</b> <span style='color:#5f6b76'>" + e.c + "</span></td><td>" + esc(e.rio || "–") + "</td><td>" + esc(e.mun || "–") + "</td>" +
        "<td class='rp'>" + esc((e.rpga || "–").replace(/^RPGA d[aeo]s? /, "")) + "</td><td class='n'><b>" + nb(e.cota, 0) + "</b></td>" +
        "<td class='n' style='color:" + (tend(e) === "sobe" ? "#1f6fb2" : tend(e) === "desce" ? "#c8541c" : "inherit") + "'" + (e.dth > 6 ? " title='desde a leitura anterior (" + e.dth + " h antes)'" : "") + ">" + sinal(e.d6) + (e.dth > 6 ? "<sup>*</sup>" : "") + "</td><td class='n'>" + sinal(e.d24) + "</td>" +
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
    if (S.sel === c) { var b = RAIZ.querySelector("#ir-fmarca"); if (b) { b.textContent = sim ? "✓ Marcada para o boletim" : "☐ Marcar para o boletim"; b.setAttribute("aria-pressed", String(sim)); } }
  }

  // ------------------------------------------------------------------ ficha da estação
  function fichaVazia() {
    RAIZ.querySelector("#ir-ficha").innerHTML = "<div class='ir-vazio'><b>Escolha uma estação</b><p>Clique num ponto do mapa ou numa linha da tabela para ver o nível, a chuva e as cotas de referência.</p><p>Use os quadros coloridos acima para filtrar pela situação e as caixas da tabela para marcar estações e " + (INTERNO ? "exportar o boletim" : "baixar os dados") + ".</p></div>";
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
      " · " + TIPOS[tipoDe(e)].toLowerCase().replace(/^rio$/, "estação de rio") + (e.rede ? " (rede " + esc(NREDE[e.rede] || e.rede) + ")" : "") +
      (e.cota > 5000 ? "<br>Cota informada pela ANA como altitude da água: " + nb(e.cota / 100, 2) + " m" : "") + (e.op ? " · operadora " + esc(e.op) : "") + (e.area ? " · área de drenagem " + nb(e.area, 0) + " km²" : "") + (e.rpga ? "<br>" + esc(e.rpga) : "") + ((e.sbs || []).length ? " · " + esc(e.sbs.join(", ")) : "") + "</div>" +
      "<span class='ir-badge' style='--c:" + s.c + ";" + (e.sit === "semdado" ? "color:#17212b;border:1px solid #8a96a3" : e.sit === "emergencia" || e.sit === "semref" ? "" : "color:#1a1a1a") + "'>" + s.r + "</span>" +
      (excDe(c) ? "<p class='ir-exf'><b>Fora do comum:</b> " + esc(excDe(c).t) + " (" + excVal(excDe(c)) + " na média de 24 h).</p>" : "") +
      (e.obs ? "<p class='ir-nota ir-obs'>" + esc(obsTxt(e)) + "</p>" : "") +
      "<span id='ir-prevs'></span>" +   // previsão hidrológica: selo das estações cobertas
      "<div class='ir-num'><div><b>" + cm(e.cota) + "</b><span>cota em " + quando(e.t) + "</span></div><div><b>" + sinal(e.d6) + " cm</b><span>" + (e.dth > 6 ? "desde a leitura anterior (" + e.dth + " h)" : "variação em 6 h") + "</span></div><div><b>" + sinal(e.d24) + " cm</b><span>variação em 24 h</span></div>" +
      "<div><b>" + (e.chuva24 != null ? nb(e.chuva24, 1) + " mm" : "–") + "</b><span>chuva em 24 h</span></div><div><b>" + (e.vazao != null ? vaz(e.vazao) + " m³/s" : "–") + "</b><span>vazão</span></div><div><b>" + cm(e.max30) + "</b><span>máxima em 30 dias</span></div></div>" +
      "<div id='ir-prevf'></div>" +   // previsão hidrológica: resumo (ou bloco completo no modo Previsão)
      "<div class='ir-gctl'><span class='ir-seg' id='ir-dias'><button type='button' data-c='4' aria-label='Últimas 96 horas'>96 h</button><button type='button' data-c='7' aria-label='7 dias'>7 d</button><button type='button' data-c='15' aria-label='15 dias'>15 d</button><button type='button' data-c='30' aria-label='30 dias'>30 d</button><button type='button' data-c='0' aria-label='Escolher as datas'>Datas…</button></span>" +
      "<label><input type='checkbox' id='ir-gch'" + (S.chuva ? " checked" : "") + ">Chuva em barras</label><label><input type='checkbox' id='ir-grf'" + (S.refs ? " checked" : "") + ">Cotas de referência</label><label><input type='checkbox' id='ir-gvz'" + (S.vaz ? " checked" : "") + ">Vazão</label></div>" +
      "<div class='ir-per' id='ir-per' hidden><label>De <input type='date' id='ir-de'></label><label>Até <input type='date' id='ir-ate'></label>" +
      "<button type='button' class='ir-btn pri' id='ir-pver'>Ver período</button><span class='ir-nota' id='ir-pinfo'></span></div>" +
      "<div class='ir-graf' id='ir-g'><p class='ir-nota'>Carregando a série…</p></div><p class='ir-nota' id='ir-gn'></p>" +
      (refs.length ? "<table class='ir-refs'><tbody>" + refs.map(function (x) {
        var d = e.cota != null ? e.cota - r[x[0]] : null;
        return "<tr><td><i style='background:" + x[2] + "'></i>Cota de " + (x[0] === "estiagem" ? "estiagem" : x[1].toLowerCase()) + (fonteRef(x[0], r) ? " (" + esc(fonteRef(x[0], r)) + ")" : "") + "</td><td class='n'>" + cm(r[x[0]]) + "</td><td class='n' style='color:#52606d'>" + (d == null ? "" : d >= 0 ? sinal(d) + " cm acima" : nb(-d, 0) + " cm abaixo") + "</td></tr>";
      }).join("") + "</tbody></table>" : "<p class='ir-nota'>Esta estação ainda não tem cotas de referência.</p>") +
      "<div class='ir-acoes'><button type='button' class='ir-btn' id='ir-fmarca' aria-pressed='" + !!S.marc[c] + "'>" + (S.marc[c] ? "✓ Marcada para o boletim" : "☐ Marcar para o boletim") + "</button>" +
      "<button type='button' class='ir-btn' id='ir-fmapa'>◎ Ver no mapa</button><button type='button' class='ir-btn' id='ir-fpng'>Baixar gráfico (PNG)</button><button type='button' class='ir-btn' id='ir-fcsv'>Dados do gráfico (CSV)</button></div>";
    prevFicha(e);   // previsão hidrológica
    RAIZ.querySelector("#ir-fmarca").onclick = function () { marca(c, !S.marc[c]); };
    RAIZ.querySelector("#ir-fmapa").onclick = function () { if (m) { mapa.setView(m.getLatLng(), Math.max(mapa.getZoom(), 10)); m.openTooltip(); RAIZ.querySelector("#ir-map").scrollIntoView({ block: "nearest", behavior: "smooth" }); } };
    RAIZ.querySelector("#ir-fpng").onclick = function () { dados().then(function (d) { pngGrafico(d.s, e, d.o); }); };
    RAIZ.querySelector("#ir-fcsv").onclick = function () { dados().then(function (d) { csvGrafico(d, e); }); };
    if (!S.ate) { S.ate = hojeArq(); var d0 = new Date(Date.now() - 90 * 864e5); S.de = d0.getFullYear() + "-" + ("0" + (d0.getMonth() + 1)).slice(-2) + "-" + ("0" + d0.getDate()).slice(-2); }
    var deI = RAIZ.querySelector("#ir-de"), ateI = RAIZ.querySelector("#ir-ate");
    deI.value = S.de; ateI.value = S.ate; deI.max = ateI.max = hojeArq();
    RAIZ.querySelector("#ir-pver").onclick = function () {
      var inf = RAIZ.querySelector("#ir-pinfo");
      if (!deI.value || !ateI.value || deI.value > ateI.value) { inf.textContent = "Informe as duas datas (a inicial antes da final)."; inf.style.color = "#c0392b"; return; }
      inf.textContent = ""; inf.style.color = ""; S.de = deI.value; S.ate = ateI.value; desenhaFicha();
    };
    [deI, ateI].forEach(function (x) { x.onkeydown = function (ev) { if (ev.key === "Enter") RAIZ.querySelector("#ir-pver").click(); }; });
    seg("#ir-dias", "dias", desenhaFicha);
    RAIZ.querySelector("#ir-gch").onchange = function () { S.chuva = this.checked; desenhaFicha(); };
    RAIZ.querySelector("#ir-grf").onchange = function () { S.refs = this.checked; desenhaFicha(); };
    RAIZ.querySelector("#ir-gvz").onchange = function () { S.vaz = this.checked; desenhaFicha(); };
    var vez = 0;   // antes do primeiro desenho: depois dele, zerava a vez e descartava o gráfico de 7 dias
    desenhaFicha();
    function dados() {
      if (S.dias) return serie(c).then(function (sr) { return { s: sr, o: { dias: S.dias } }; });
      return Promise.all([serie(c).catch(function () { return null; }), hist(c)]).then(function (r) {
        return { s: montaPeriodo(r[0], r[1], S.de, S.ate), o: { dias: 1e7, periodo: true }, h: r[1] };
      });
    }
    function desenhaFicha() {
      var minha = ++vez;   // resposta lenta de um período já trocado não pode desenhar por cima
      var per = RAIZ.querySelector("#ir-per"); if (per) per.hidden = !!S.dias;
      if (!S.dias) RAIZ.querySelector("#ir-g").innerHTML = "<p class='ir-nota'>Carregando o período…</p>";
      dados().then(function (d) {
        if (S.sel !== c || minha !== vez) return;
        var g = RAIZ.querySelector("#ir-g"), W = Math.max(300, Math.min(900, Math.round(g.clientWidth || 600)));
        var p = penSVG(W, 330), info = grafico(p, d.s, e, L.extend({ W: W, H: 330, chuva: S.chuva, refs: S.refs, vazao: S.vaz, fs: 12 }, d.o));
        g.innerHTML = p.fim("Nível" + (S.chuva ? ", chuva" : "") + (S.vaz ? ", vazão" : "") + " da estação " + e.n);
        var diario = d.s.ph === 24;
        if (d.h) {
          var ks = Object.keys(d.h.diario || {}).sort(), inf = RAIZ.querySelector("#ir-pinfo");
          if (ks.length) { RAIZ.querySelector("#ir-de").min = ks[0]; inf.textContent = "Histórico diário desde " + ks[0].split("-").reverse().join("/") + "." + (d.h.nfora ? " " + d.h.nfora.toLocaleString("pt-BR") + (d.h.nfora > 1 ? " dias com valor impossível (zero falso, fora de escala, sensor travado) foram retirados." : " dia com valor impossível foi retirado.") : "") +
            (d.h.nregua ? " " + d.h.nregua.toLocaleString("pt-BR") + " dias medidos com outra referência da régua não aparecem no gráfico." : ""); }
          else inf.textContent = "Sem histórico diário: só os últimos 30 dias da telemetria.";
        }
        RAIZ.querySelector("#ir-gn").textContent = (diario ? "Nível diário em cm (média do dia; antes dos últimos 30 dias, cota diária do histórico da ANA)" : "Nível horário (última leitura de cada hora) em cm" +
          (d.o.periodo ? "; antes dos últimos 30 dias aparecem as cotas diárias do histórico da ANA" : "")) +
          (S.chuva && !info.semChuva ? "; chuva horária em barras, de cima para baixo (escala à direita)" : "") +
          (S.vaz && info.comVaz ? "; vazão em linha verde, em m³/s (escala à direita)" : "") + "." +
          (S.vaz && !info.comVaz ? " Não há vazão calculada pela ANA para esta estação no período." : "") +
          (info.parcial ? " Os dias anteriores ainda estão sendo baixados da ANA e aparecem aos poucos." : "") + (info.semChuva && S.chuva && !diario ? " Esta estação não transmitiu chuva no período." : "") +
          (diario && S.chuva ? " A chuva só aparece em períodos de até 62 dias dentro dos últimos 30 dias." : "");
      }).catch(function () { var g = RAIZ.querySelector("#ir-g"); if (g) g.innerHTML = "<p class='ir-nota'>Série indisponível.</p>"; });
    }
  }

  // ------------------------------------------------------------------ gráfico (SVG na página, canvas nas exportações)
  function f1(v) { return Math.round(v * 10) / 10; }
  function penSVG(W, H, fonte, solto) {
    var o = [], FF = fonte || "Arial,Helvetica,sans-serif";
    return {
      line: function (x1, y1, x2, y2, c, w, d) { o.push("<line x1='" + f1(x1) + "' y1='" + f1(y1) + "' x2='" + f1(x2) + "' y2='" + f1(y2) + "' stroke='" + c + "' stroke-width='" + (w || 1) + "'" + (d ? " stroke-dasharray='" + d.join(" ") + "'" : "") + "/>"); },
      poly: function (p, c, w) { o.push("<polyline fill='none' stroke='" + c + "' stroke-width='" + w + "' stroke-linejoin='round' stroke-linecap='round' points='" + p.map(function (q) { return f1(q[0]) + "," + f1(q[1]); }).join(" ") + "'/>"); },
      rect: function (x, y, w, h, c, op) { o.push("<rect x='" + f1(x) + "' y='" + f1(y) + "' width='" + f1(Math.max(w, .5)) + "' height='" + f1(Math.max(h, 0)) + "' fill='" + c + "'" + (op != null ? " fill-opacity='" + op + "'" : "") + "/>"); },
      text: function (x, y, s, a, sz, c, b, halo) {
        var at = "<text x='" + f1(x) + "' y='" + f1(y) + "' text-anchor='" + (a || "start") + "' font-size='" + sz + "'" + (b ? " font-weight='700'" : "") + " font-family='" + FF + "'";
        if (halo) o.push(at + " fill='#fff' stroke='#fff' stroke-width='3.5' stroke-linejoin='round'>" + esc(s) + "</text>");
        o.push(at + " fill='" + (c || "#52606d") + "'>" + esc(s) + "</text>");
      },
      area: function (p, yb, c, borda) { o.push("<polygon fill='" + c + "' stroke='none' points='" + f1(p[0][0]) + "," + f1(yb) + " " + p.map(function (q) { return f1(q[0]) + "," + f1(q[1]); }).join(" ") + " " + f1(p[p.length - 1][0]) + "," + f1(yb) + "'/>"); },
      box: function (x, y, w, h, fill, stroke) { o.push("<rect x='" + f1(x) + "' y='" + f1(y) + "' width='" + f1(w) + "' height='" + f1(h) + "' fill='" + (fill || "none") + "'" + (stroke ? " stroke='" + stroke + "'" : "") + "/>"); },
      vtext: function (x, y, s, sz, c) { o.push("<text transform='translate(" + f1(x) + "," + f1(y) + ") rotate(-90)' text-anchor='middle' font-size='" + sz + "' fill='" + (c || "#17212b") + "' font-weight='700' font-family='" + FF + "'>" + esc(s) + "</text>"); },
      fim: function (rot) { return "<svg" + (solto ? " xmlns='http://www.w3.org/2000/svg' width='" + W + "' height='" + H + "'" : "") + " viewBox='0 0 " + W + " " + H + "' role='img' aria-label='" + esc(rot) + "'>" + o.join("") + "</svg>"; }
    };
  }
  function penCanvas(ctx) {
    return {
      line: function (x1, y1, x2, y2, c, w, d) { ctx.beginPath(); ctx.setLineDash(d || []); ctx.strokeStyle = c; ctx.lineWidth = w || 1; ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]); },
      poly: function (p, c, w) { ctx.beginPath(); ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineJoin = "round"; ctx.lineCap = "round"; p.forEach(function (q, i) { if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }); ctx.stroke(); },
      rect: function (x, y, w, h, c, op) { ctx.globalAlpha = op == null ? 1 : op; ctx.fillStyle = c; ctx.fillRect(x, y, Math.max(w, .5), Math.max(h, 0)); ctx.globalAlpha = 1; },
      text: function (x, y, s, a, sz, c, b, halo) {
        ctx.font = (b ? "bold " : "") + sz + "px Calibri, Carlito, Arial, sans-serif"; ctx.textAlign = a === "middle" ? "center" : a === "end" ? "right" : "left";
        if (halo) { ctx.lineWidth = 4; ctx.lineJoin = "round"; ctx.strokeStyle = "#fff"; ctx.strokeText(s, x, y); }
        ctx.fillStyle = c || "#52606d"; ctx.fillText(s, x, y);
      },
      area: function (p, yb, c) { ctx.beginPath(); ctx.moveTo(p[0][0], yb); p.forEach(function (q) { ctx.lineTo(q[0], q[1]); }); ctx.lineTo(p[p.length - 1][0], yb); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); },
      box: function (x, y, w, h, fill, stroke) { if (fill) { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); } if (stroke) { ctx.lineWidth = 1; ctx.strokeStyle = stroke; ctx.strokeRect(x + .5, y + .5, w - 1, h - 1); } },
      vtext: function (x, y, s, sz, c) { ctx.save(); ctx.translate(x, y); ctx.rotate(-Math.PI / 2); ctx.font = "bold " + sz + "px Calibri, Carlito, Arial, sans-serif"; ctx.textAlign = "center"; ctx.fillStyle = c || "#17212b"; ctx.fillText(s, 0, 0); ctx.restore(); }
    };
  }
  function passo(span, n) { var p = Math.pow(10, Math.floor(Math.log(span / n) / Math.LN10)), r = span / n / p; return p * (r < 1.5 ? 1 : r < 3 ? 2 : r < 7 ? 5 : 10); }
  // Hidrograma + hietograma no modelo do boletim: nível em área preenchida (eixo à esquerda) e chuva horária em
  // barras penduradas do topo, num eixo invertido à direita que ocupa a altura toda, de modo que as barras cruzam o nível.
  // origem da cota (cotas_referencia.json): fonte_estiagem / fonte_inundacao; sem ela, a cota é a de permanência (90%, 10%, 5%)
  function fonteRef(k, r) { return (k === "estiagem" ? r.fonte_estiagem : r.fonte_inundacao) || null; }
  function rotRef(x, r) {
    var v = " (" + nb(r[x[0]], 0) + " cm)", f = fonteRef(x[0], r);
    if (x[0] === "estiagem") return "Cota de estiagem" + (f ? v + " – " + f : " – 90%" + v);
    if (x[0] === "atencao") return "Cota de atenção" + (f ? v + " – " + f : " – 10%" + v);
    if (x[0] === "alerta") return "Cota de alerta" + (f ? v + " – " + f : " – 5%" + v);
    return "Cota de emergência" + v + (f ? " – " + f : "");
  }
  function grafico(P, s, e, o) {
    var W = o.W, H = o.H, fs = o.fs, len = s.cota.length, bol = !!o.boletim, ph = s.ph || 1, pdD = 24 / ph;
    var i0 = -1; s.cota.some(function (v, i) { if (v != null) { i0 = i; return true; } return false; });
    var ini = Math.max(0, len - (o.dias * pdD + 1));
    var parcial = !o.periodo && i0 > ini + pdD;
    if (i0 > ini && !o.periodo) ini = Math.max(ini, Math.min(i0, len - 3 * pdD - 1));
    // o eixo termina na última hora com dado (a série vai até a hora corrente, e a ANA entrega com algum atraso:
    // sem isso o nível "não chegava ao fim" do gráfico)
    var fimI = len; while (!o.periodo && fimI > ini + 2 && fimI > len - 24 / ph && s.cota[fimI - 1] == null && (!s.chuva || s.chuva[fimI - 1] == null)) fimI--;
    var cot = s.cota.slice(ini, fimI), chu = ph === 1 ? (s.chuva || []).slice(ini, fimI) : [], n = cot.length, t0 = ms(s.t0) + ini * 36e5 * ph;
    var r = REF[e.c] || {}, refs = o.refs ? REFC.filter(function (x) { return r[x[0]] != null; }) : [];
    var vals = cot.filter(function (v) { return v != null; });
    var semChuva = !chu.some(function (v) { return v != null; }), comChuva = o.chuva && !semChuva;
    var vz = (s.vazao || []).slice(ini, fimI), vzv = vz.filter(function (v) { return v != null; }), comVaz = !!o.vazao && vzv.length > 1;
    // cotas fora da escala (definidas já aqui: vão numa faixa própria acima do gráfico, longe das barras de chuva)
    var dmin0 = vals.length ? Math.min.apply(null, vals) : 0, dmax0 = vals.length ? Math.max.apply(null, vals) : 0, ext0 = Math.max(dmax0 - dmin0, 40) * 2.5;
    var acima = refs.filter(function (x) { return r[x[0]] >= dmax0; }).sort(function (a, b) { return r[a[0]] - r[b[0]]; })[0],
      abaixo = refs.filter(function (x) { return r[x[0]] <= dmin0; }).sort(function (a, b) { return r[b[0]] - r[a[0]]; })[0];
    var fora = vals.length ? refs.filter(function (x) { return x !== acima && x !== abaixo && (r[x[0]] > dmax0 + ext0 || r[x[0]] < dmin0 - ext0); }) : [];
    if (bol) P.box(0, 0, W, H, "#f2f2f2", "#a6a6a6");
    // títulos (duas linhas centralizadas no boletim)
    var tit = o.titulo ? [].concat(o.titulo) : [], tt = tit.length ? fs * .6 + tit.length * fs * 1.35 : 0;
    tit.forEach(function (t, k) { P.text(W / 2, fs * 1.45 + k * fs * 1.35, t, "middle", fs * (bol ? 1.2 : 1.1), "#000", true); });
    // legenda: calcula as linhas antes para reservar o espaço embaixo
    var it = [];
    if (o.legenda !== false) {
      it.push(["a", "", "Nível adotado"]);
      var s96 = 0; (o.periodo ? chu : chu.slice(-96)).forEach(function (v) { if (v) s96 += v; });
      if (comChuva) it.push(["b", "#5b9bd5", "Chuva horária – total " + (o.periodo ? "no período" : "96 h") + ": " + nb(s96, 1) + " mm"]);
      if (comVaz) it.push(["v", "#2e7d32", "Vazão (m³/s)"]);
      refs.slice().reverse().forEach(function (x) { it.push(["l", x[2], bol ? rotRef(x, r) : "Cota de " + (x[0] === "estiagem" ? "estiagem" : x[1].toLowerCase())]); });
    }
    var lfs = fs * (bol ? .78 : .9), lcol = bol ? 2 : 0, lrow = lfs * 1.55, lin = [];
    if (bol && it.some(function (q) { return q[2].length * lfs * .52 + lfs * 3.4 > (W - fs * 1.6) / 2; })) lcol = 1;
    if (it.length) {
      if (lcol) { for (var a = 0; a < it.length; a += lcol) lin.push(it.slice(a, a + lcol)); }
      else { var cur = [], lw = 0; it.forEach(function (q) { var w = q[2].length * lfs * .55 + lfs * 3; if (cur.length && lw + w > W - fs * 2) { lin.push(cur); cur = []; lw = 0; } cur.push(q); lw += w; }); lin.push(cur); }
    }
    var pt0 = tt + fs * (bol ? .9 : 1.4), fl = fs * .8 * 1.3, pt = pt0 + (fora.length ? fora.length * fl + fs * .2 : 0), pb = fs * 1.9 + (lin.length ? fs * .5 + lin.length * lrow : 0);
    var pdC = comChuva ? fs * 4.2 : 0, pdV = comVaz ? fs * 4.8 : 0;
    var pe = fs * 4.6, pd = pdC + pdV || fs * 1.5;
    var x = function (i) { return pe + (W - pe - pd) * i / Math.max(1, n - 1); };
    var yB = H - pb;
    P.box(pe, pt, W - pe - pd, yB - pt, "#fff");
    if (!vals.length) { P.text((pe + W - pd) / 2, (pt + yB) / 2, "Sem medições de nível no período", "middle", fs, "#52606d"); return { parcial: parcial, semChuva: semChuva }; }
    var lo = dmin0, hi = dmax0, dmin = dmin0, dmax = dmax0;
    // cotas na escala: as próximas acima e abaixo do nível e as que estão perto dele; as distantes ficam na faixa acima do gráfico
    var naEsc = refs.filter(function (x) { return fora.indexOf(x) < 0; });
    naEsc.forEach(function (x) { lo = Math.min(lo, r[x[0]]); hi = Math.max(hi, r[x[0]]); });
    if (hi - lo < 20) { var mm = (hi + lo) / 2; lo = mm - 10; hi = mm + 10; }
    var st = passo(hi - lo, 5); lo = Math.floor((lo - (hi - lo) * .03) / st) * st; hi = Math.ceil((hi + (hi - lo) * .05) / st) * st;
    if (lo < 0 && dmin >= 0) lo = 0;
    if (bol && lo > 0 && lo <= (hi - lo) * .6) lo = 0;                 // como nos gráficos do boletim, parte do zero quando ele está perto
    var y = function (v) { return pt + (yB - pt) * (1 - (v - lo) / (hi - lo)); };
    // grade pontilhada e eixo do nível
    for (var v = lo; v <= hi + 1e-6; v += st) { P.line(pe, y(v), W - pd, y(v), "#c9ced4", 1, [2, 3]); P.text(pe - 6, y(v) + fs * .35, nb(v, 0), "end", fs * .9, "#17212b"); }
    P.vtext(fs * 1.2, (pt + yB) / 2, "Nível (cm)", fs * .92);
    // marcas dos dias
    // horário de Brasília fixo (UTC−3), independentemente do fuso do navegador
    var dias = n / pdD, h0 = ph === 1 ? (new Date(t0).getUTCHours() + 21) % 24 : 0, cont = 0;
    var marca = function (i, rot) { P.line(x(i), pt, x(i), yB, "#e3e7eb", 1, [2, 3]); P.line(x(i), yB, x(i), yB + 5, "#7f8b97", 1); P.text(x(i), yB + fs * 1.3, rot, "middle", fs * .9, "#17212b"); };
    var dia = function (i) { return new Date(t0 + i * 36e5 * ph - 3 * 36e5); };
    if (dias <= 45) {
      var pd2 = dias <= 5 ? 1 : dias <= 12 ? 2 : dias <= 31 ? 5 : 7;
      if (dias <= 5 && ph === 1) for (var i6 = (6 - h0 % 6) % 6; i6 < n; i6 += 6) P.line(x(i6), yB, x(i6), yB + 3, "#b4bcc5", 1);
      var ddmm = function (dd) { return ("0" + dd.getUTCDate()).slice(-2) + "/" + ("0" + (dd.getUTCMonth() + 1)).slice(-2); };
      var i1 = Math.round(((24 - h0) % 24) / ph);
      if (i1 > 0) marca(0, ddmm(dia(0)));                       // rótulo já na primeira data do gráfico
      for (var i = i1; i < n; i += pdD) {
        if (cont++ % pd2) continue;
        if (i1 > 0 && i < pdD * pd2 * .55) continue;             // perto demais do primeiro rótulo
        marca(i, ddmm(dia(i)));
      }
    } else {
      // períodos longos: marcas no primeiro dia do mês (de 1, 2, 3 ou 6 em 6 meses) ou do ano
      var meses = dias / 30.4, mp = [1, 2, 3, 6, 12, 24, 60, 120].filter(function (q) { return meses / q <= 9; })[0] || 240;
      var MS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
      var d0 = dia(0), passoI = mp * 30.4 * pdD, rot = function (dj) { return mp >= 12 ? String(dj.getUTCFullYear()) : MS[dj.getUTCMonth()] + "/" + String(dj.getUTCFullYear()).slice(2); };
      var ini0 = d0.getUTCDate() !== 1 || (d0.getUTCMonth() + d0.getUTCFullYear() * 12) % mp;
      if (ini0) marca(0, ("0" + d0.getUTCDate()).slice(-2) + "/" + ("0" + (d0.getUTCMonth() + 1)).slice(-2) + "/" + String(d0.getUTCFullYear()).slice(2));
      for (var j = 0; j < n; j += (ph === 1 ? 24 : 1)) {
        var dj = dia(j); if (dj.getUTCDate() !== 1 || (dj.getUTCHours() !== 0 && ph === 1)) continue;
        var mi = dj.getUTCFullYear() * 12 + dj.getUTCMonth(); if (mi % mp) continue;
        if (ini0 && j < passoI * .55) continue;
        marca(j, rot(dj));
      }
    }
    // nível: área preenchida (fica por baixo de tudo)
    var sg = [], pts = [], ult = -1, gmax = vals.length < n * .25 ? 30 : 6;      // estação de leitura esparsa: liga até 30 h
    cot.forEach(function (v, i) { if (v == null) return; if (ult >= 0 && i - ult > gmax) { sg.push(pts); pts = []; } pts.push([x(i), y(v)]); ult = i; });
    if (pts.length) sg.push(pts);
    sg.forEach(function (p) { if (p.length > 1) P.area(p, yB, "#d6dce5"); });
    // cotas de referência
    naEsc.forEach(function (x) { var yy = y(r[x[0]]); P.line(pe, yy, W - pd, yy, x[2], bol ? 1.8 : 1.8, bol ? null : [7, 4]); });
    // chuva: eixo invertido (0 no topo) com a altura toda do gráfico
    if (comChuva) {
      var mc = Math.max.apply(null, chu.map(function (v) { return v || 0; }));
      var cmin = bol ? 10 : 5, pc = passo(Math.max(mc * 1.6, cmin), 4), top = Math.max(cmin, Math.ceil(mc * 1.6 / pc) * pc);
      var yc = function (c) { return pt + (yB - pt) * c / top; }, bw = Math.max(1.2, (W - pe - pd) / n * .85);
      chu.forEach(function (c, i) { if (c) P.rect(x(i) - bw / 2, pt, bw, yc(c) - pt, "#5b9bd5", .85); });
      for (var c = 0; c <= top + 1e-6; c += pc) { P.line(W - pd, yc(c), W - pd + 4, yc(c), "#7f8b97", 1); P.text(W - pd + 7, yc(c) + fs * .35, nb(c, c % 1 ? 1 : 0), "start", fs * .9, "#17212b"); }
      P.line(W - pd, pt, W - pd, yB, "#7f8b97", 1);
      P.vtext(W - pd + fs * 3.5, (pt + yB) / 2, "Chuva (mm)", fs * .92);
    }
    // contorno do nível por cima das barras
    sg.forEach(function (p) { if (p.length === 1) P.rect(p[0][0] - 2, p[0][1] - 2, 4, 4, "#000"); else P.poly(p, "#000", Math.max(1.6, fs * .13)); });
    // vazão: linha verde com escala própria à direita (depois da escala da chuva, se houver)
    if (comVaz) {
      var qa = Math.min.apply(null, vzv), qb = Math.max.apply(null, vzv);
      if (qb - qa < 1e-6) { qa = Math.max(0, qa - 1); qb += 1; }
      var qs = passo(qb - qa, 4); qa = Math.floor((qa - (qb - qa) * .03) / qs) * qs; qb = Math.ceil((qb + (qb - qa) * .05) / qs) * qs;
      if (qa < 0 || qa <= (qb - qa) * .6) qa = 0;
      var yq = function (q) { return pt + (yB - pt) * (1 - (q - qa) / (qb - qa)); }, xv = W - pd + pdC;
      var qd = qs < 1 ? (qs < .1 ? 2 : 1) : 0, sq = [], pq = [], uq = -1;
      vz.forEach(function (q, i) { if (q == null) return; if (uq >= 0 && i - uq > gmax) { sq.push(pq); pq = []; } pq.push([x(i), yq(q)]); uq = i; });
      if (pq.length) sq.push(pq);
      sq.forEach(function (p) { if (p.length === 1) P.rect(p[0][0] - 2, p[0][1] - 2, 4, 4, "#2e7d32"); else P.poly(p, "#2e7d32", Math.max(1.4, fs * .11)); });
      for (var q = qa; q <= qb + 1e-6; q += qs) { P.line(xv, yq(q), xv + 4, yq(q), "#2e7d32", 1); P.text(xv + 7, yq(q) + fs * .35, nb(q, qd), "start", fs * .9, "#2e7d32"); }
      P.line(xv, pt, xv, yB, "#2e7d32", 1);
      P.vtext(xv + fs * 4.1, (pt + yB) / 2, "Vazão (m³/s)", fs * .92, "#2e7d32");
    }
    // eixos
    P.line(pe, pt, pe, yB, "#7f8b97", 1); P.line(pe, yB, W - pd, yB, "#7f8b97", 1);
    // rótulos das cotas sobre as linhas (só no painel; no boletim vão na legenda)
    if (!bol) {
      var ultY = -1e9;
      naEsc.slice().sort(function (a, b) { return r[b[0]] - r[a[0]]; }).forEach(function (x) {
        var yy = y(r[x[0]]), ty = yy - 4;
        if (ty - ultY < fs * 1.05) ty = yy + fs * .95;
        var tx = x[1] + " " + nb(r[x[0]], 0) + " cm";
        P.rect(pe + 3, ty - fs * .85 * .95, tx.length * fs * .85 * .58 + 6, fs * .85 * 1.3, "#fff", .92);
        P.text(pe + 6, ty, tx, "start", fs * .85, x[2], true); ultY = ty;
      });
    }
    // cotas fora da escala: na faixa reservada acima da área do gráfico (fora do alcance das barras de chuva)
    fora.sort(function (a, b) { return r[b[0]] - r[a[0]]; }).forEach(function (x, k) {
      var em = r[x[0]] > dmax, tx = x[1] + " " + nb(r[x[0]], 0) + " cm " + (em ? "↑ acima" : "↓ abaixo") + " da escala";
      P.text(W - pd, pt0 + (k + 1) * fl - fs * .3, tx, "end", fs * .8, x[2], true);
    });
    // legenda
    var ly = yB + fs * 2.2 + lfs * .9;
    lin.forEach(function (row) {
      row.forEach(function (q, k) {
        var lx = lcol ? fs * .8 + k * (W - fs * 1.6) / 2 : (k ? row.lx : fs * .8);
        var sw = lfs * 2.6;
        if (q[0] === "a") { P.box(lx, ly - lfs * .8, sw, lfs * .75, "#d6dce5"); P.line(lx, ly - lfs * .8, lx + sw, ly - lfs * .8, "#000", 1.6); P.line(lx, ly - lfs * .05, lx + sw, ly - lfs * .05, "#000", 1.2); P.line(lx, ly - lfs * .8, lx, ly - lfs * .05, "#000", 1.2); P.line(lx + sw, ly - lfs * .8, lx + sw, ly - lfs * .05, "#000", 1.2); }
        else if (q[0] === "b") P.rect(lx, ly - lfs * .8, sw, lfs * .75, q[1], .85);
        else if (q[0] === "v") P.line(lx, ly - lfs * .4, lx + sw, ly - lfs * .4, q[1], 2);
        else P.line(lx, ly - lfs * .4, lx + sw, ly - lfs * .4, q[1], 1.6, bol ? null : [6, 3]);
        P.text(lx + sw + lfs * .5, ly, q[2], "start", lfs, "#17212b");
        if (!lcol) row.lx = lx + q[2].length * lfs * .55 + lfs * 3;
      });
      ly += lrow;
    });
    return { parcial: parcial, semChuva: semChuva, comVaz: comVaz };
  }
  function canvasGrafico(s, e, o) {
    var k = 2, cv = document.createElement("canvas"); cv.width = o.W * k; cv.height = o.H * k;
    var ctx = cv.getContext("2d"); ctx.scale(k, k); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, o.W, o.H);
    grafico(penCanvas(ctx), s, e, o); return cv;
  }
  function blobDe(cv) { return new Promise(function (ok, er) { cv.toBlob(function (b) { if (b) ok(b); else er(new Error("imagem")); }, "image/png"); }); }
  function pngGrafico(s, e, ox) {
    var o = L.extend({ W: 1100, H: 480, dias: S.dias, chuva: S.chuva, refs: S.refs, vazao: S.vaz, fs: 17, titulo: e.c + " – " + e.n.toUpperCase() + " · " + (e.rio || "").toUpperCase() + (e.mun ? " / " + e.mun.toUpperCase() : "") }, ox || {});
    blobDe(canvasGrafico(s, e, o)).then(function (b) { baixa(b, "nivel_" + e.c + "_" + hojeArq() + ".png"); });
  }

  function csvGrafico(d, e) {
    var s = d.s, ph = s.ph || 1, len = s.cota.length, ini = d.o.periodo ? 0 : Math.max(0, len - (d.o.dias * 24 / ph + 1)), t0 = ms(s.t0);
    var L2 = ["data;hora;cota_cm;vazao_m3s" + (ph === 1 ? ";chuva_mm" : "")];
    for (var i = ini; i < len; i++) {
      var dd = new Date(t0 + i * 36e5 * ph - 3 * 36e5), iso = dd.toISOString();
      var v = [s.cota[i], (s.vazao || [])[i], ph === 1 ? (s.chuva || [])[i] : undefined];
      if (v[0] == null && v[1] == null && v[2] == null) continue;
      L2.push(iso.slice(8, 10) + "/" + iso.slice(5, 7) + "/" + iso.slice(0, 4) + ";" + (ph === 1 ? iso.slice(11, 16) : "") + ";" +
        [0, 1].concat(ph === 1 ? [2] : []).map(function (k) { return v[k] == null ? "" : String(v[k]).replace(".", ","); }).join(";"));
    }
    baixa(new Blob(["\ufeff" + L2.join("\r\n")], { type: "text/csv;charset=utf-8" }), "dados_" + e.c + "_" + (d.o.periodo ? S.de + "_a_" + S.ate : S.dias + "dias") + ".csv");
  }
  // séries diárias do histórico: blocos de dias seguidos [["AAAA-MM-DD",[v,v,…]],…] (formato compacto, fluvio/historico.py)
  // ou, no formato antigo, {dia: valor}
  function abreDias(x) {
    if (!Array.isArray(x)) return x || {};
    var o = {};
    x.forEach(function (b) { var t = Date.parse(b[0] + "T12:00:00Z"); b[1].forEach(function (v, i) { if (v != null) o[new Date(t + i * 864e5).toISOString().slice(0, 10)] = v; }); });
    return o;
  }
  function hist(c) {
    return HIST[c] ? Promise.resolve(HIST[c]) : json(BASE + "hist/" + c + ".json").then(function (h) {
      h.diario = abreDias(h.diario); h.vazao = abreDias(h.vazao); h.nfora = 0; h.nregua = 0;
      Object.keys(h.fora || {}).forEach(function (k) { if (k !== "metros") h.fora[k].forEach(function (b) { b[1].forEach(function (v) { if (v != null) h[k === "regua" ? "nregua" : "nfora"]++; }); }); });
      HIST[c] = h; return h;
    }).catch(function () { HIST[c] = { diario: {} }; return HIST[c]; });
  }
  // série de um período livre: horária quando cabe em 62 dias (telemetria + cota diária do histórico ao meio-dia), senão diária
  function montaPeriodo(sr, h, de, ate) {
    var t0 = ms(de + "T00:00"), t1 = ms(ate + "T23:00"), nh = Math.round((t1 - t0) / 36e5) + 1, s0 = sr ? ms(sr.t0) : 0, ns = sr ? sr.cota.length : 0;
    var dia = function (tms) { return new Date(tms - 3 * 36e5).toISOString().slice(0, 10); };
    var hd = (h && h.diario) || {}, hv = (h && h.vazao) || {};
    if (nh <= 62 * 24 + 1) {
      var o = { t0: de + "T00:00", ph: 1, cota: [], chuva: [], vazao: [] };
      for (var i = 0; i < nh; i++) {
        var tt = t0 + i * 36e5, j = sr ? Math.round((tt - s0) / 36e5) : -1, ok = j >= 0 && j < ns;
        var cv = ok ? sr.cota[j] : null, dk = dia(tt);
        if (cv == null && i % 24 === 12 && hd[dk] != null) cv = hd[dk];
        o.cota.push(cv); o.chuva.push(ok ? sr.chuva[j] : null); o.vazao.push(ok ? (sr.vazao || [])[j] : (i % 24 === 12 && hv[dk] != null ? hv[dk] : null));
      }
      return o;
    }
    var nd = Math.round(nh / 24), dd = { t0: de + "T00:00", ph: 24, cota: [], vazao: [] }, soma = {};
    for (var k = 0; sr && k < ns; k++) { var v = sr.cota[k], q = sr.vazao ? sr.vazao[k] : null, dk2 = dia(s0 + k * 36e5); var a = soma[dk2] || (soma[dk2] = [0, 0, 0, 0]); if (v != null) { a[0] += v; a[1]++; } if (q != null) { a[2] += q; a[3]++; } }
    for (var m = 0; m < nd; m++) {
      var dk3 = dia(t0 + m * 864e5 + 12 * 36e5), sm = soma[dk3];
      dd.cota.push(sm && sm[1] ? Math.round(sm[0] / sm[1] * 10) / 10 : hd[dk3] != null ? hd[dk3] : null);
      dd.vazao.push(sm && sm[3] ? Math.round(sm[2] / sm[3] * 100) / 100 : hv[dk3] != null ? hv[dk3] : null);
    }
    return dd;
  }

  // ------------------------------------------------------------------ resumo numérico de uma série (tabela do boletim)
  function resumoSerie(s) {
    var c = s.cota, n = c.length, u = -1;
    for (var i = n - 1; i >= 0; i--) if (c[i] != null) { u = i; break; }
    var antes = function (h) { if (u < 0) return null; for (var d = 0; d <= 3; d++) { if (c[u - h - d] != null) return c[u - h - d]; if (d && c[u - h + d] != null) return c[u - h + d]; } return null; };
    var hora = function (i) { return i < 0 ? null : new Date(ms(s.t0) + i * 36e5 - 3 * 36e5).toISOString().slice(0, 16); };
    var uc = -1; for (var j = n - 1; j >= 0; j--) if (s.chuva[j] != null) { uc = j; break; }
    // acumulados terminando no último dado de chuva; n = horas com dado (completude da janela)
    var soma = function (h) { var t = 0, k = 0; if (uc < 0) return { v: null, n: 0 }; for (var i = Math.max(0, uc - h + 1); i <= uc; i++) if (s.chuva[i] != null) { t += s.chuva[i]; k++; } return { v: k ? Math.round(t * 10) / 10 : null, n: k }; };
    var a24 = soma(24), a96 = soma(96), th = hora(u);
    var t = s.tu && th && s.tu.slice(0, 13) === th.slice(0, 13) ? s.tu : th;      // hora exata da leitura, quando o robô a grava
    return { t: t, tch: hora(uc), cota: u < 0 ? null : c[u], c24: antes(24), c96: antes(96), ch24: a24.v, n24: a24.n, ch96: a96.v, n96: a96.n };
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
    Promise.all(v.map(function (e) { return serieTenta(e.c); })).then(function (ss) {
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

  // ------------------------------------------------------------------ boletim em Word (uso interno: pede usuário e senha)
  // O acesso é conferido no navegador contra fluvio/acesso.json (usuário + hash PBKDF2-SHA256 da senha, com sal).
  // É uma barreira simples para uso interno: a página é pública e não há servidor para validar a senha.
  var LIBERADO = false;
  try { LIBERADO = sessionStorage.getItem("inema-rios-boletim") === "ok"; } catch (er) { /* ignora */ }
  function hexDe(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ("0" + b.toString(16)).slice(-2); }).join(""); }
  function confere(usuario, senha) {
    if (!window.crypto || !crypto.subtle) return Promise.reject(new Error("navegador sem suporte a criptografia"));
    return json(ACESSO).catch(function () { throw new Error("acesso ainda não configurado"); }).then(function (a) {
      var u = (a.usuarios || [a]).filter(function (x) { return x.usuario && x.usuario.toLowerCase() === usuario.trim().toLowerCase(); })[0];
      var enc = new TextEncoder();
      var alvo = u || (a.usuarios || [a])[0] || {};        // calcula mesmo sem usuário, para não revelar quais existem
      return crypto.subtle.importKey("raw", enc.encode(senha), "PBKDF2", false, ["deriveBits"]).then(function (k) {
        return crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(alvo.sal || "x"), iterations: alvo.iteracoes || 200000 }, k, 256);
      }).then(function (bits) { return !!u && hexDe(bits) === String(u.hash).toLowerCase(); });
    });
  }
  function modal() {
    return "<div class='ir-modal' id='ir-modal' role='dialog' aria-modal='true' aria-labelledby='ir-mt' hidden><div class='ir-mbox'>" +
      "<h3 id='ir-mt'>Boletim diário (Word)</h3>" +
      "<form id='ir-login' autocomplete='on'><p class='ir-nota'>Uso interno da Sala de Situação. Informe usuário e senha.</p>" +
      "<label>Usuário<input id='ir-l-u' name='username' autocomplete='username' required></label>" +
      "<label>Senha<input id='ir-l-s' name='password' type='password' autocomplete='current-password' required></label>" +
      "<div class='ir-mbt'><button type='button' class='ir-btn' data-fecha>Cancelar</button><button type='submit' class='ir-btn pri' id='ir-l-ok'>Entrar</button></div>" +
      "<p class='ir-nota' id='ir-l-st' aria-live='polite'></p></form>" +
      "<div id='ir-opc' hidden><p class='ir-nota' id='ir-mn'></p>" +
      "<div style='display:flex;gap:10px'><label style='flex:1'>Boletim nº<input id='ir-x-num' inputmode='numeric' placeholder='ex.: 221'></label>" +
      "<label style='flex:1'>Data<input id='ir-x-data' type='date'></label></div>" +
      "<label>Responsável<input id='ir-x-resp' value='SALA DE SITUAÇÃO/DIRAM/INEMA/ANA'></label>" +
      "<fieldset class='ir-val' style='border:0;padding:0;margin:0 0 8px'><legend style='font-weight:600;padding:0;margin-bottom:4px'>Validade da previsão</legend>" + [24, 48, 72, 96].map(function (h) { return "<label class='ck' style='display:inline-flex;margin-right:14px'><input type='radio' name='ir-x-val' value='" + h + "'" + (h === 24 ? " checked" : "") + ">" + h + " h</label>"; }).join("") + "</fieldset>" +
      "<label>Previsão meteorológica para as próximas <span id='ir-x-valt'>24</span> horas (opcional)<textarea id='ir-x-obs' rows='4' placeholder='Texto do quadro de previsão'></textarea></label>" +
      "<label>Período dos gráficos<select id='ir-x-dias'><option value='4'>últimas 96 horas</option><option value='7'>7 dias</option><option value='15'>15 dias</option><option value='30'>30 dias</option></select></label>" +
      "<label class='ck'><input type='checkbox' id='ir-x-chuva' checked>Chuva horária em barras nos gráficos</label>" +
      "<label class='ck'><input type='checkbox' id='ir-x-refs' checked>Cotas de referência nos gráficos</label>" +
      "<label class='ck'><input type='checkbox' id='ir-x-vaz'>Vazão nos gráficos (onde houver)</label>" +
      "<label class='ck'><input type='checkbox' id='ir-x-rpga' checked>Agrupar por RPGA</label>" +
      "<label class='ck'><input type='checkbox' id='ir-x-mapa' checked>Mapa de localização das estações</label>" +
      "<div class='ir-mbt'><button type='button' class='ir-btn' data-fecha>Cancelar</button><button type='button' class='ir-btn pri' id='ir-x-ok'>Gerar boletim diário</button></div>" +
      "<p class='ir-nota' id='ir-x-st' aria-live='polite'></p></div>" +
      "<div id='ir-opcm' hidden><p class='ir-nota'>Esqueleto do boletim mensal no modelo da Sala de Situação: textos fixos, campos a completar destacados em amarelo e, já prontos, tabelas de mínimas e máximas, mapas e gráficos do mês por RPGA. O arquivo é montado no seu navegador.</p>" +
      "<div style='display:flex;gap:10px'><label style='flex:1'>Mês<input id='ir-m-mes' type='month'></label><label style='flex:1'>Boletim nº<input id='ir-m-num' placeholder='ex.: 011/2026'></label></div>" +
      "<label>Responsável<input id='ir-m-resp' value='SALA DE SITUAÇÃO/DIRAM/INEMA/ANA'></label>" +
      "<label>Estações<select id='ir-m-est'><option value='ref'>Todas com cotas de referência</option><option value='marc'>As marcadas na tabela</option></select></label>" +
      "<label class='ck'><input type='checkbox' id='ir-m-chuva' checked>Chuva horária em barras nos gráficos</label>" +
      "<label class='ck'><input type='checkbox' id='ir-m-vaz'>Vazão nos gráficos (onde houver)</label>" +
      "<label class='ck'><input type='checkbox' id='ir-m-mapas' checked>Mapas da situação mínima e máxima por RPGA</label>" +
      "<label class='ck'><input type='checkbox' id='ir-m-capa' checked>Capa (arte com o mês) e página das instituições e equipe técnica</label>" +
      "<div class='ir-mbt'><button type='button' class='ir-btn' data-fecha>Cancelar</button><button type='button' class='ir-btn pri' id='ir-m-ok'>Gerar boletim mensal</button></div>" +
      "<p class='ir-nota' id='ir-m-st' aria-live='polite'></p></div></div></div>";
  }
  var focoAntes, MODO = "diario";
  function mostraPasso() {
    RAIZ.querySelector("#ir-login").hidden = LIBERADO; RAIZ.querySelector("#ir-opc").hidden = !LIBERADO || MODO !== "diario"; RAIZ.querySelector("#ir-opcm").hidden = !LIBERADO || MODO !== "mensal";
    var f = RAIZ.querySelector(!LIBERADO ? "#ir-l-u" : MODO === "mensal" ? "#ir-m-mes" : "#ir-x-num"); if (f) f.focus();
  }
  function abreModal(modo) {
    MODO = modo === "mensal" ? "mensal" : "diario";
    RAIZ.querySelector("#ir-mt").textContent = MODO === "mensal" ? "Boletim mensal (Word)" : "Boletim diário (Word)";
    if (MODO === "mensal") {
      focoAntes = document.activeElement;
      var mi = RAIZ.querySelector("#ir-m-mes"); if (!mi.value) mi.value = mesAnterior(); mi.max = hojeArq().slice(0, 7);
      RAIZ.querySelector("#ir-m-st").textContent = ""; RAIZ.querySelector("#ir-l-st").textContent = "";
      RAIZ.querySelector("#ir-modal").hidden = false; mostraPasso(); return;
    }
    var n = Object.keys(S.marc).length;
    if (!n) { var cn = RAIZ.querySelector("#ir-cnt"); cn.textContent = "Marque ao menos uma estação na tabela (caixa à esquerda) para gerar o boletim diário"; cn.style.color = "#c0392b"; RAIZ.querySelector(".ir-tabw").scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    focoAntes = document.activeElement;
    RAIZ.querySelector("#ir-mn").textContent = n + (n > 1 ? " estações marcadas." : " estação marcada.") + " O arquivo é montado no seu navegador.";
    RAIZ.querySelector("#ir-x-st").textContent = ""; RAIZ.querySelector("#ir-l-st").textContent = "";
    var dt = RAIZ.querySelector("#ir-x-data"); if (!dt.value) dt.value = hojeArq();
    RAIZ.querySelector("#ir-modal").hidden = false; mostraPasso();
  }
  function fechaModal() { RAIZ.querySelector("#ir-modal").hidden = true; RAIZ.querySelector("#ir-l-s").value = ""; if (focoAntes && focoAntes.focus) focoAntes.focus(); }
  function ligaModal() {
    var md = RAIZ.querySelector("#ir-modal");
    Array.prototype.forEach.call(md.querySelectorAll("[data-fecha]"), function (b) { b.onclick = fechaModal; });
    md.addEventListener("click", function (ev) { if (ev.target === md) fechaModal(); });
    md.addEventListener("keydown", function (ev) { if (ev.key === "Escape") fechaModal(); });
    var tent = 0;
    RAIZ.querySelector("#ir-login").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var b = RAIZ.querySelector("#ir-l-ok"), st = RAIZ.querySelector("#ir-l-st"), su = RAIZ.querySelector("#ir-l-s");
      b.disabled = true; st.textContent = "Conferindo…"; st.style.color = "";
      confere(RAIZ.querySelector("#ir-l-u").value, su.value).then(function (ok) {
        su.value = "";
        if (!ok) { tent++; st.textContent = "Usuário ou senha incorretos."; st.style.color = "#c0392b"; return new Promise(function (r) { setTimeout(r, Math.min(8000, 600 * tent)); }); }
        LIBERADO = true; try { sessionStorage.setItem("inema-rios-boletim", "ok"); } catch (er) { /* ignora */ }
        mostraPasso();
      }).catch(function (e) { st.textContent = "Não foi possível conferir: " + e.message; st.style.color = "#c0392b"; })
        .then(function () { b.disabled = false; });
    });
    Array.prototype.forEach.call(RAIZ.querySelectorAll("input[name='ir-x-val']"), function (r) { r.onchange = function () { RAIZ.querySelector("#ir-x-valt").textContent = this.value; }; });
    RAIZ.querySelector("#ir-x-ok").onclick = function () {
      if (!LIBERADO) { mostraPasso(); return; }
      var b = this, st = RAIZ.querySelector("#ir-x-st"), v = function (id) { return RAIZ.querySelector(id).value.trim(); };
      var vs = RAIZ.querySelector("input[name='ir-x-val']:checked");
      var o = { num: v("#ir-x-num"), data: v("#ir-x-data"), resp: v("#ir-x-resp"), obs: v("#ir-x-obs"), val: vs ? +vs.value : 24,
        dias: +v("#ir-x-dias"), chuva: RAIZ.querySelector("#ir-x-chuva").checked, refs: RAIZ.querySelector("#ir-x-refs").checked, vazao: RAIZ.querySelector("#ir-x-vaz").checked,
        rpga: RAIZ.querySelector("#ir-x-rpga").checked, mapa: RAIZ.querySelector("#ir-x-mapa").checked };
      b.disabled = true; st.textContent = "Preparando o boletim…";
      geraWord(o, function (m) { st.textContent = m; }).then(function () { st.textContent = "Boletim diário baixado."; setTimeout(fechaModal, 900); })
        .catch(function (e) { st.textContent = "Não foi possível gerar o arquivo: " + e.message; })
        .then(function () { b.disabled = false; });
    };
    RAIZ.querySelector("#ir-m-ok").onclick = function () {
      if (!LIBERADO) { mostraPasso(); return; }
      var b = this, st = RAIZ.querySelector("#ir-m-st"), v = function (id) { return RAIZ.querySelector(id).value.trim(); }, ck = function (id) { return RAIZ.querySelector(id).checked; };
      var mes = v("#ir-m-mes");
      if (!/^\d{4}-\d\d$/.test(mes)) { st.textContent = "Escolha o mês."; return; }
      var o = { mes: mes, num: v("#ir-m-num"), resp: v("#ir-m-resp"), est: v("#ir-m-est"), chuva: ck("#ir-m-chuva"), vazao: ck("#ir-m-vaz"), mapas: ck("#ir-m-mapas"), capa: ck("#ir-m-capa") };
      b.disabled = true; st.textContent = "Preparando o boletim mensal…";
      geraMensal(o, function (m) { st.textContent = m; }).then(function () { st.textContent = "Boletim mensal baixado."; setTimeout(fechaModal, 1200); })
        .catch(function (e) { st.textContent = "Não foi possível gerar o arquivo: " + e.message; })
        .then(function () { b.disabled = false; });
    };
  }
  // Mapa de localização no padrão do boletim: RPGA coloridas e numeradas, grade, norte, escala, legenda, lista das RPGA e logo.
  var RPGA_NUM = [["Riacho Doce", "I"], ["Mucuri", "II"], ["Peruípe", "III"], ["Frades", "IV"], ["Jequitinhonha", "V"], ["Pardo", "VI"], ["Leste", "VII"],
    ["Contas", "VIII"], ["Recôncavo Sul", "IX"], ["Paraguaçu", "X"], ["Recôncavo Norte", "XI"], ["Itapicuru", "XII"], ["Real", "XIII"], ["Vaza-Barris", "XIV"],
    ["Tará", "XV"], ["Macururé", "XVI"], ["Salitre", "XVII"], ["Verde e Jacaré", "XVIII"], ["Sobradinho", "XIX"], ["Paramirim", "XX"], ["Rio Grande", "XXI"],
    ["Carnaíba", "XXII"], ["Corrente", "XXIII"], ["Carinhanha", "XXIV"], ["Verde Grande", "XXV"]];
  var ROM = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV", "XVI", "XVII", "XVIII", "XIX", "XX", "XXI", "XXII", "XXIII", "XXIV", "XXV"];
  function numRpga(nome) { var x = RPGA_NUM.filter(function (p) { return nome.indexOf(p[0]) >= 0; })[0]; return x ? x[1] : ""; }
  // regiões hidrográficas: RPGA I a XIV no Atlântico Leste, XV a XXV no São Francisco; a calha do São Francisco à parte
  var BACIA_N = { sf: "Bacia do Rio São Francisco", al: "Bacias do Atlântico, Trecho Leste", ou: "Outras" };
  function baciaDe(nome) { var i = ROM.indexOf(numRpga(nome || "")); return i < 0 ? "ou" : i >= 14 ? "sf" : "al"; }
  function calhaSF(e) { return /^rio s[aã]o francisco$/i.test(String(e.rio || "").trim()); }
  function mapaCanvas(sel, logo) {
    sel = sel.filter(function (e) { return e.sit !== "semdado"; });          // sem dado (> 48 h): fora do mapa e da legenda
    var W = 1400, H = 1100, k = 1.5, cv = document.createElement("canvas"); cv.width = W * k; cv.height = H * k;
    var ctx = cv.getContext("2d"); ctx.scale(k, k);
    var F = "Calibri, 'Segoe UI', Arial, sans-serif", TX = "#1f2933";
    // moldura geral
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H);
    var MX = 18, MY = 18, MW = 900, MH = H - 36;                         // quadro do mapa
    var x0 = -47, x1 = -37, y0 = -18.6, y1 = -8.3, cx = Math.cos(13.4 * Math.PI / 180);
    var sc = Math.min((MW - 70) / ((x1 - x0) * cx), (MH - 60) / (y1 - y0));
    var ox = MX + 40 + ((MW - 70) - (x1 - x0) * cx * sc) / 2, oy = MY + 30 + ((MH - 60) - (y1 - y0) * sc) / 2;
    var px = function (lo) { return ox + (lo - x0) * cx * sc; }, py = function (la) { return oy + (y1 - la) * sc; };
    ctx.save(); ctx.beginPath(); ctx.rect(MX, MY, MW, MH); ctx.clip();
    ctx.fillStyle = "#eef2f5"; ctx.fillRect(MX, MY, MW, MH);              // fora da Bahia
    var anel = function (a) { ctx.beginPath(); a.forEach(function (q, i) { if (i) ctx.lineTo(px(q[0]), py(q[1])); else ctx.moveTo(px(q[0]), py(q[1])); }); ctx.closePath(); };
    // oceano: tudo a leste do litoral, aproximado pelo polígono da Bahia estendido até a borda direita
    anel([[-37.35, -11.45], [-36.95, -11.0], [-30, -11.0], [-30, -25], [-39.8, -25], [-39.7, -18.35], [-39.4, -12.9]]); ctx.fillStyle = "#dceefa"; ctx.fill();
    var tons = ["#fcf0f3", "#eef4fb", "#fefaef", "#f2f8ef", "#f6f1fa", "#fdf4ec"];        // tons bem suaves (pedido da Sala de Situação)
    if (CAMS.limite) CAMS.limite.f.forEach(function (f) { f.g.forEach(function (a) { anel(a); ctx.fillStyle = "#ffffff"; ctx.fill(); }); });
    var cents = [];
    if (CAMS.rpga) CAMS.rpga.f.forEach(function (f) {
      var n = numRpga(f.n || ""), i = ROM.indexOf(n), maior = null, amax = 0;
      f.g.forEach(function (a) {
        anel(a); ctx.fillStyle = tons[(i < 0 ? 0 : i) % tons.length]; ctx.fill(); ctx.strokeStyle = "#b7c4d1"; ctx.lineWidth = .9; ctx.stroke();
        var ar = 0, sx = 0, sy = 0; for (var j = 0, m = a.length; j < m; j++) { var p = a[j], q = a[(j + 1) % m], c = p[0] * q[1] - q[0] * p[1]; ar += c; sx += (p[0] + q[0]) * c; sy += (p[1] + q[1]) * c; }
        if (Math.abs(ar) > amax) { amax = Math.abs(ar); maior = [sx / (3 * ar), sy / (3 * ar), a]; }
      });
      if (maior && n) cents.push([n, maior[0], maior[1], maior[2]]);
    });
    if (CAMS.riosP) {
      ctx.lineJoin = "round"; ctx.lineCap = "round";
      CAMS.riosP.f.forEach(function (f) {
        var t2 = f.t || "", inter = /Intermitente/.test(t2);
        ctx.strokeStyle = inter ? "rgba(90,150,205,.28)" : "rgba(70,140,205,.55)"; ctx.lineWidth = inter ? .5 : .8;
        f.g.forEach(function (l) { ctx.beginPath(); l.forEach(function (q, j) { if (j) ctx.lineTo(px(q[0]), py(q[1])); else ctx.moveTo(px(q[0]), py(q[1])); }); ctx.stroke(); });
      });
    }
    // contorno das duas regiões hidrográficas (São Francisco e Atlântico Leste), por baixo do limite do estado
    if (CAMS.regioes_hidro) { ctx.lineJoin = "round"; CAMS.regioes_hidro.f.forEach(function (f) { f.g.forEach(function (a) { anel(a); ctx.strokeStyle = COR_BACIA(f.n, .8); ctx.lineWidth = 4.5; ctx.stroke(); }); }); }
    if (CAMS.limite) CAMS.limite.f.forEach(function (f) { f.g.forEach(function (a) { anel(a); ctx.strokeStyle = "#39434d"; ctx.lineWidth = 1.8; ctx.stroke(); }); });
    if (S.rpga.slice(0, 3) === "sb:" && CAMS.subbacias) CAMS.subbacias.f.forEach(function (f) {
      if (f.n !== S.rpga.slice(3)) return;
      f.g.forEach(function (a) { anel(a); ctx.fillStyle = "rgba(106,27,154,.12)"; ctx.fill(); ctx.strokeStyle = "#6a1b9a"; ctx.lineWidth = 2.4; ctx.stroke(); });
    });
    // grade de coordenadas
    ctx.setLineDash([4, 5]); ctx.strokeStyle = "rgba(90,105,120,.45)"; ctx.lineWidth = .8;
    [-46, -44, -42, -40, -38].forEach(function (lo) { ctx.beginPath(); ctx.moveTo(px(lo), MY); ctx.lineTo(px(lo), MY + MH); ctx.stroke(); });
    [-10, -12, -14, -16, -18].forEach(function (la) { ctx.beginPath(); ctx.moveTo(MX, py(la)); ctx.lineTo(MX + MW, py(la)); ctx.stroke(); });
    ctx.setLineDash([]);
    // posição dos rótulos das estações (antes dos números das RPGA, para que estes desviem deles)
    var ocup = [], rot = [];
    var livre = function (x, y, w, h) { return x > MX + 4 && x + w < MX + MW - 4 && y > MY + 4 && y + h < MY + MH - 4 && !ocup.some(function (b) { return x < b[0] + b[2] && x + w > b[0] && y < b[1] + b[3] && y + h > b[1]; }); };
    sel.forEach(function (e) { if (e.la == null) return; ocup.push([px(e.lo) - 9, py(e.la) - 9, 18, 18]); });
    if (sel.length <= 60) sel.forEach(function (e) {
      if (e.la == null) return;
      ctx.font = "16px " + F; var tw = ctx.measureText(e.n).width, x = px(e.lo), y = py(e.la);
      var ops = [[x + 11, y + 5, "left"], [x - 11, y + 5, "right"], [x, y - 13, "center"], [x, y + 24, "center"], [x + 11, y - 9, "left"], [x - 11, y - 9, "right"], [x + 11, y + 19, "left"], [x - 11, y + 19, "right"]];
      var bxDe = function (o2) { return o2[2] === "left" ? o2[0] : o2[2] === "right" ? o2[0] - tw : o2[0] - tw / 2; };
      var esc2 = ops.filter(function (o2) { return livre(bxDe(o2) - 2, o2[1] - 13, tw + 4, 17); })[0];
      if (!esc2) return;                                   // sem espaço livre: omite o nome (o ponto continua no mapa e a estação está na tabela)
      ocup.push([bxDe(esc2) - 2, esc2[1] - 13, tw + 4, 17]); rot.push([e.n, esc2]);
    });
    // números das RPGA (romanos), em itálico serifado como no boletim, desviando dos rótulos
    cents.forEach(function (c) {
      ctx.font = "italic 600 16px Georgia, 'Times New Roman', serif";
      var nw = ctx.measureText(c[0]).width, cxp = px(c[1]), cyp = py(c[2]);
      var des = [[0, 0], [0, 20], [0, -20], [26, 0], [-26, 0], [0, 40], [0, -40]].filter(function (d) { return livre(cxp + d[0] - nw / 2, cyp + d[1] - 9, nw, 18); })[0] || [0, 0];
      c[4] = [c[1] + des[0] / (cx * sc), c[2] - des[1] / sc];
    });
    cents.forEach(function (c) {
      if (!dentro(c[1], c[2], c[3])) {                                   // polígono côncavo: meio do maior trecho interno na latitude do centroide
        var xs = []; for (var j = 0, m = c[3].length; j < m; j++) { var p = c[3][j], q = c[3][(j + 1) % m]; if ((p[1] > c[2]) !== (q[1] > c[2])) xs.push(p[0] + (c[2] - p[1]) * (q[0] - p[0]) / (q[1] - p[1])); }
        xs.sort(function (a, b) { return a - b; }); var mel = 0;
        for (j = 0; j + 1 < xs.length; j += 2) if (xs[j + 1] - xs[j] > mel) { mel = xs[j + 1] - xs[j]; c[1] = (xs[j] + xs[j + 1]) / 2; }
      }
      ctx.font = "italic 600 16px Georgia, 'Times New Roman', serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      var qx = px(c[4] ? c[4][0] : c[1]), qy = py(c[4] ? c[4][1] : c[2]);
      ctx.lineWidth = 3; ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.strokeText(c[0], qx, qy);
      ctx.fillStyle = "#6b7885"; ctx.fillText(c[0], qx, qy);
    });
    ctx.textBaseline = "alphabetic";
    // estados vizinhos e oceano
    ctx.font = "600 17px " + F; ctx.fillStyle = "#7b8794"; ctx.textAlign = "center";
    [["PI", -42.6, -8.9], ["PE", -39.2, -8.55], ["AL", -37.0 - .25, -9.4], ["SE", -37.55, -10.75], ["TO", -46.75, -11.2], ["GO", -46.6, -14.6], ["MG", -43.5, -17.4], ["ES", -40.2, -18.45]].forEach(function (s) {
      if (px(s[1]) > MX + 10 && px(s[1]) < MX + MW - 10) ctx.fillText(s[0], px(s[1]), py(s[2]));
    });
    ctx.save(); ctx.translate(px(-37.75), py(-15.2)); ctx.rotate(-Math.PI / 2.6); ctx.font = "italic 22px " + F; ctx.fillStyle = "#5b8db8"; ctx.fillText("O C E A N O   A T L Â N T I C O", 0, 0); ctx.restore();
    // estações (pontos com contorno) e rótulos nas posições já escolhidas
    sel.forEach(function (e) {
      if (e.la == null) return;
      ctx.beginPath(); ctx.arc(px(e.lo), py(e.la), e.sit === "semdado" ? 5.5 : 8, 0, 2 * Math.PI); ctx.fillStyle = SIT[e.sit].c; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = "#1f2933"; ctx.stroke();
    });
    rot.forEach(function (q) {
      ctx.font = "16px " + F; ctx.textAlign = q[1][2]; ctx.lineWidth = 3.5; ctx.strokeStyle = "rgba(255,255,255,.95)"; ctx.strokeText(q[0], q[1][0], q[1][1]); ctx.fillStyle = TX; ctx.fillText(q[0], q[1][0], q[1][1]);
    });
    ctx.restore();
    // rótulos da grade na borda e moldura do mapa
    ctx.font = "13px " + F; ctx.fillStyle = "#52606d"; ctx.textAlign = "center";
    [-46, -44, -42, -40, -38].forEach(function (lo) { var x = px(lo); if (x > MX + 20 && x < MX + MW - 20) { ctx.fillText(Math.abs(lo) + "°W", x, MY + 14); ctx.fillText(Math.abs(lo) + "°W", x, MY + MH - 5); } });
    ctx.save(); [-10, -12, -14, -16, -18].forEach(function (la) { var y = py(la); if (y > MY + 20 && y < MY + MH - 20) { ctx.save(); ctx.translate(MX + 12, y); ctx.rotate(-Math.PI / 2); ctx.fillText(Math.abs(la) + "°S", 0, 0); ctx.restore(); } }); ctx.restore();
    ctx.strokeStyle = "#39434d"; ctx.lineWidth = 1.5; ctx.strokeRect(MX + .5, MY + .5, MW, MH);
    // caixa de título no canto superior esquerdo do mapa
    var caixa = function (x, y, w, h, fundo) { ctx.fillStyle = fundo || "rgba(255,255,255,.95)"; ctx.fillRect(x, y, w, h); ctx.strokeStyle = "#7f8b97"; ctx.lineWidth = 1; ctx.strokeRect(x + .5, y + .5, w - 1, h - 1); };
    caixa(MX + 30, MY + 28, 300, 62); ctx.fillStyle = TX; ctx.textAlign = "center"; ctx.font = "bold 20px " + F; ctx.fillText("LOCALIZAÇÃO DAS ESTAÇÕES", MX + 180, MY + 54); ctx.font = "17px " + F; ctx.fillText("BAHIA", MX + 180, MY + 78);
    // seta do norte
    var nx = MX + MW - 50, ny = MY + 40;
    ctx.beginPath(); ctx.moveTo(nx, ny); ctx.lineTo(nx - 13, ny + 38); ctx.lineTo(nx, ny + 29); ctx.closePath(); ctx.fillStyle = "#1f2933"; ctx.fill();
    ctx.beginPath(); ctx.moveTo(nx, ny); ctx.lineTo(nx + 13, ny + 38); ctx.lineTo(nx, ny + 29); ctx.closePath(); ctx.fillStyle = "#fff"; ctx.fill(); ctx.strokeStyle = "#1f2933"; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.font = "bold 18px " + F; ctx.fillStyle = "#1f2933"; ctx.textAlign = "center"; ctx.fillText("N", nx, ny + 58);
    // escala gráfica (km): 1° de latitude ≈ 111,2 km
    var kmpx = sc / 111.2, sx0 = MX + 40, sy0 = MY + MH - 34, passos = [0, 50, 100, 150, 200];
    ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.fillRect(sx0 - 12, sy0 - 26, 200 * kmpx + 60, 46);
    passos.forEach(function (km, i) { if (i < passos.length - 1) { ctx.fillStyle = i % 2 ? "#fff" : "#1f2933"; ctx.fillRect(sx0 + km * kmpx, sy0, 50 * kmpx, 7); } });
    ctx.strokeStyle = "#1f2933"; ctx.lineWidth = 1; ctx.strokeRect(sx0 + .5, sy0 + .5, 200 * kmpx, 7);
    ctx.font = "13px " + F; ctx.textAlign = "center"; ctx.fillStyle = "#1f2933";
    passos.forEach(function (km) { ctx.fillText(String(km), sx0 + km * kmpx, sy0 - 6); }); ctx.textAlign = "left"; ctx.fillText("km", sx0 + 200 * kmpx + 8, sy0 + 8);
    // legenda das bacias (canto inferior direito do mapa, sobre o oceano)
    if (CAMS.regioes_hidro) {
      var bw = 330, bx = MX + MW - bw - 16, by = MY + MH - 112;
      caixa(bx, by, bw, 96); ctx.textAlign = "left"; ctx.fillStyle = TX; ctx.font = "bold 16px " + F; ctx.fillText("REGIÕES HIDROGRÁFICAS", bx + 14, by + 24);
      [["Bacia do Rio São Francisco", "Francisco"], ["Bacias do Atlântico, Trecho Leste", "Atl"]].forEach(function (b, i) {
        var yy = by + 52 + i * 26; ctx.strokeStyle = COR_BACIA(b[1], .8); ctx.lineWidth = 4.5; ctx.beginPath(); ctx.moveTo(bx + 14, yy - 5); ctx.lineTo(bx + 46, yy - 5); ctx.stroke();
        ctx.fillStyle = TX; ctx.font = "16px " + F; ctx.fillText(b[0], bx + 56, yy);
      });
    }

    // ---- painel lateral: situação, lista das RPGA e créditos
    var PX = MX + MW + 18, PW = W - PX - 18, y = MY;
    var ORDM = ORD.filter(function (k2) { return k2 !== "semdado"; });
    caixa(PX, y, PW, 56 + ORDM.length * 29);
    ctx.textAlign = "left"; ctx.fillStyle = TX; ctx.font = "bold 20px " + F; ctx.fillText("SITUAÇÃO DAS ESTAÇÕES", PX + 16, y + 32);
    var cont = {}; sel.forEach(function (e) { cont[e.sit] = (cont[e.sit] || 0) + 1; });
    ORDM.forEach(function (k2, i) {
      var yy = y + 66 + i * 29;
      ctx.beginPath(); ctx.arc(PX + 27, yy - 6, k2 === "semdado" ? 6 : 8.5, 0, 2 * Math.PI); ctx.fillStyle = SIT[k2].c; ctx.fill(); ctx.lineWidth = 1.3; ctx.strokeStyle = "#1f2933"; ctx.stroke();
      ctx.fillStyle = TX; ctx.font = "17px " + F; ctx.fillText(SIT[k2].k === "Estiagem" ? "Crítica para estiagem" : SIT[k2].r.replace("Acima da cota de ", "").replace(/^./, function (c) { return c.toUpperCase(); }).replace(/^(Emergência|Alerta|Atenção)$/, "$1 para inundação"), PX + 46, yy);
      ctx.textAlign = "right"; ctx.font = "bold 17px " + F; ctx.fillText(String(cont[k2] || 0), PX + PW - 16, yy); ctx.textAlign = "left";
    });
    y += 72 + ORDM.length * 29;
    var nomes = {}; if (CAMS.rpga) CAMS.rpga.f.forEach(function (f) { var n = numRpga(f.n || ""); if (n) nomes[n] = (f.n || "").replace(/^RPGA d[aeo]s?\s+/i, ""); });
    var lh = 21.5, hR = 56 + ROM.length * lh;
    caixa(PX, y, PW, hR);
    ctx.fillStyle = TX; ctx.font = "bold 17px " + F; ctx.fillText("RPGA – REGIÃO DE PLANEJAMENTO", PX + 16, y + 26); ctx.fillText("E GESTÃO DAS ÁGUAS", PX + 16, y + 46);
    ROM.forEach(function (r, i) {
      var yy = y + 72 + i * lh, nm = nomes[r] || "";
      ctx.font = "italic 600 15px Georgia, serif"; ctx.fillStyle = "#5d6b78"; ctx.textAlign = "right"; ctx.fillText(r, PX + 62, yy);
      ctx.font = "15.5px " + F; ctx.fillStyle = TX; ctx.textAlign = "left";
      while (nm.length > 3 && ctx.measureText(nm).width > PW - 90) nm = nm.slice(0, -2);
      if (nm !== (nomes[r] || "")) nm = nm.replace(/[\s,]+$/, "") + "…";
      ctx.fillText(nm, PX + 74, yy);
    });
    y += hR + 16;
    var hC = H - MY - y; caixa(PX, y, PW, hC);
    if (logo) { var lw = Math.min(PW - 40, 230), lhh = lw * logo.height / logo.width; ctx.drawImage(logo, PX + (PW - lw) / 2, y + 14, lw, lhh); var ty = y + 14 + lhh + 22; }
    else { ctx.font = "bold 34px " + F; ctx.fillStyle = "#0b6b3a"; ctx.textAlign = "center"; ctx.fillText("inema", PX + PW / 2, y + 46); ty = y + 74; }
    ctx.textAlign = "center"; ctx.fillStyle = TX; ctx.font = "15px " + F;
    ["Sala de Situação · DIRAM / INEMA", "Datum horizontal: SIRGAS 2000", "Base cartográfica: IBGE; RPGA: INEMA", "Estações telemétricas: ANA"].forEach(function (t, i) { if (ty + i * 19 < y + hC - 6) ctx.fillText(t, PX + PW / 2, ty + i * 19); });
    return cv;
  }
  function COR_BACIA(n, a) { return /Francisco/.test(n) ? "rgba(194,94,0," + a + ")" : "rgba(0,121,107," + a + ")"; }
  function binario(u) {
    return fetch(u).then(function (r) { return r.ok ? r.arrayBuffer() : null; }).then(function (a) { return a ? new Uint8Array(a) : null; }).catch(function () { return null; });
  }
  // ---- recursos comuns dos boletins: símbolos e cores de texto acessíveis, gravidade, links, QR e imagens leves
  var ES = "  ";                                                       // espaço entre o símbolo e o texto (pedido da Sala de Situação)
  var SIMB = { emergencia: "\u25B2", alerta: "\u25B2", atencao: "\u25B2", normal: "\u25CF", seca: "\u25BC", semref: "\u25CB", semdado: "\u2013" };
  var GRAV = { emergencia: 0, alerta: 1, atencao: 2, seca: 3, normal: 4, semref: 5, semdado: 6 };
  function txtSit(k) { return k === "emergencia" ? "FFFFFF" : "1A1A1A"; }
  var PAINEL_URL = "https://www.ba.gov.br/inema/tempo-e-clima/rios";
  function linkEst(c) { return PAINEL_URL + "?estacao=" + encodeURIComponent(c); }
  var QRLIB = "https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js";
  function qrPng(u) {
    return (window.qrcode ? Promise.resolve() : carregaScript(QRLIB)).then(function () {
      var q = window.qrcode(0, "M"); q.addData(u); q.make();
      var n = q.getModuleCount(), m = 8, b = 4, cv = document.createElement("canvas"); cv.width = cv.height = (n + 2 * b) * m;
      var g = cv.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height); g.fillStyle = "#000";
      for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) g.fillRect((c + b) * m, (r + b) * m, m, m);
      return pngDe(cv);
    }).catch(function () { return null; });
  }
  function jpgDe(cv, q) { return new Promise(function (ok, er) { cv.toBlob(function (b) { if (b) ok(b); else er(new Error("imagem")); }, "image/jpeg", q || .82); }).then(function (b) { return b.arrayBuffer(); }).then(function (a) { return new Uint8Array(a); }); }
  // próxima cota de referência acima do nível (a que o rio atinge se subir) e distância até a cota de estiagem
  function proxCota(v, c) {
    var r = REF[c] || {}, ac = [["atencao", "Atenção"], ["alerta", "Alerta"], ["emergencia", "Emergência"]].filter(function (x) { return r[x[0]] != null && r[x[0]] > v; })[0];
    return { ac: ac ? { n: ac[1], v: r[ac[0]], d: r[ac[0]] - v } : null, est: r.estiagem != null ? { v: r.estiagem, d: v - r.estiagem } : null };
  }
  function sinal(v) { return v == null ? "\u2013" : (v > 0 ? "+" : v < 0 ? "\u2212" : "") + nb(Math.abs(v), 0); }
  function setaV(v) { return v == null ? "" : v >= 5 ? " \u25B2" : v <= -5 ? " \u25BC" : ""; }
  // cartões de contagem (células coloridas, número grande) da página-resumo
  function cartoes(D, itens, LARG, fonte) {
    var w = Math.floor(LARG / itens.length), ws = itens.map(function (x, i) { return i < itens.length - 1 ? w : LARG - w * (itens.length - 1); });
    var br = { style: D.BorderStyle.SINGLE, size: 24, color: "FFFFFF" };
    return new D.Table({ width: { size: LARG, type: D.WidthType.DXA }, columnWidths: ws, layout: D.TableLayoutType.FIXED, rows: [new D.TableRow({ cantSplit: true, children: itens.map(function (x, i) {
      return new D.TableCell({ width: { size: ws[i], type: D.WidthType.DXA }, shading: { fill: x.f, type: D.ShadingType.CLEAR, color: "auto" }, borders: { top: br, bottom: br, left: br, right: br },
        margins: { top: 80, bottom: 80, left: 60, right: 60 }, verticalAlign: D.VerticalAlign.CENTER,
        children: [new D.Paragraph({ alignment: D.AlignmentType.CENTER, children: [new D.TextRun({ text: String(x.n), bold: true, size: 48, color: x.t, font: fonte })] }),
          new D.Paragraph({ alignment: D.AlignmentType.CENTER, children: [new D.TextRun({ text: x.r, size: 17, bold: true, color: x.t, font: fonte })] })] });
    }) })] });
  }
  // bloco com o QR do painel e o texto de acesso aos dados
  function blocoAcesso(D, qr, LARG, fonte, extra) {
    var T2 = function (t, op) { return new D.TextRun(L.extend({ text: t, font: fonte, size: 19 }, op || {})); }, nada2 = { style: D.BorderStyle.NONE, size: 0, color: "FFFFFF" };
    var tx = [new D.Paragraph({ spacing: { after: 40 }, children: [T2("Acesse os dados: ", { bold: true, color: "1F3864", size: 21 }), new D.ExternalHyperlink({ link: PAINEL_URL, children: [T2("www.ba.gov.br/inema/tempo-e-clima/rios", { color: "0563C1", underline: {}, size: 21 })] })] }),
      new D.Paragraph({ children: [T2("Painel Rios da Bahia: nível, chuva e vazão atualizados de hora em hora, gráficos por estação e download em CSV. Cada código de estação neste boletim é um link que abre a estação no painel. " + (extra || ""), { color: "404040" })] })];
    var cl = function (ch, w) { return new D.TableCell({ width: { size: w, type: D.WidthType.DXA }, borders: { top: nada2, bottom: nada2, left: nada2, right: nada2 }, verticalAlign: D.VerticalAlign.CENTER, margins: { top: 40, bottom: 40, left: 60, right: 60 }, children: ch }); };
    var q = qr ? [new D.Paragraph({ alignment: D.AlignmentType.CENTER, children: [new D.ImageRun({ type: "png", data: qr, transformation: { width: 84, height: 84 }, altText: { name: "QR", title: "QR code do painel", description: "QR code que abre o painel Rios da Bahia em www.ba.gov.br/inema/tempo-e-clima/rios" } })] })] : [new D.Paragraph({ children: [] })];
    return new D.Table({ width: { size: LARG, type: D.WidthType.DXA }, columnWidths: [1500, LARG - 1500], layout: D.TableLayoutType.FIXED, rows: [new D.TableRow({ cantSplit: true, children: [cl(q, 1500), cl(tx, LARG - 1500)] })] });
  }
  function geraWord(o, aviso) {
    var sel = EST.filter(function (e) { return S.marc[e.c]; });
    sel.sort(function (a, b) { return (o.rpga ? (a.rpga || "~").localeCompare(b.rpga || "~", "pt-BR") : 0) || a.c.localeCompare(b.c); });
    aviso("Carregando a biblioteca do Word e as séries…");
    var logoP = fetch(LOGO).then(function (r) { return r.ok ? r.blob() : null; }).then(function (b) { return b && window.createImageBitmap ? createImageBitmap(b) : null; }).catch(function () { return null; });
    return Promise.all([window.docx ? Promise.resolve() : carregaScript(DOCX), binario(CAB), Promise.all(sel.map(function (e) { return serieTenta(e.c); })), logoP, qrPng(PAINEL_URL), o.mapa ? riosP() : null, o.mapa ? camJ("regioes_hidro") : null])
      .then(function (r) {
        var D = window.docx; if (!D || !D.Document) throw new Error("biblioteca do Word indisponível");
        var cab = r[1], ss = r[2], imgs = [], qr = r[4];
        aviso("Desenhando " + sel.length + (sel.length > 1 ? " gráficos…" : " gráfico…"));
        return Promise.all(sel.map(function (e, k) {
          if (!ss[k]) return null;
          var tit = [e.c + " - " + e.n.toUpperCase(), ((e.rio || "").toUpperCase() + (e.mun ? "/" + e.mun.toUpperCase() : ""))];
          var og = { W: 640, H: 520, dias: o.dias, chuva: o.chuva, refs: o.refs, vazao: o.vazao, fs: 15, titulo: tit, boletim: true };
          var pv = penSVG(640, 520, "Calibri, Carlito, Arial, sans-serif", true); grafico(pv, ss[k], e, og);
          var svg = new TextEncoder().encode(pv.fim("Nível e chuva da estação " + e.n));
          return blobDe(canvasGrafico(ss[k], e, og)).then(function (b) { return b.arrayBuffer(); }).then(function (a) { imgs[k] = { png: new Uint8Array(a), svg: svg }; });
        })).then(function () { return o.mapa ? jpgDe(mapaCanvas(sel, r[3]), .85) : null; })
          .then(function (mp) { aviso("Montando o documento…"); return documento(D, cab, ss, imgs, mp, qr); });
      });

    function documento(D, cab, ss, imgs, mp, qr) {
      var P = D.Paragraph, T = D.TextRun, A = D.AlignmentType, AZ = "0070C0", FONTE = "Calibri";
      var MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
      var dt = /^\d{4}-\d\d-\d\d$/.test(o.data) ? o.data : hojeArq();
      var dataTxt = dt.slice(8, 10) + " de " + MESES[+dt.slice(5, 7) - 1] + " de " + dt.slice(0, 4);
      var txt = function (s, op) { return new T(L.extend({ text: String(s), font: FONTE, size: 22 }, op || {})); };
      var par = function (s, op, pop) { return new P(L.extend({ children: [txt(s, op)], spacing: { after: 120, line: 276 } }, pop || {})); };
      var LARG = 10206;                                                           // largura útil (A4, margens de 1,5 cm)
      var linha = function (cor, sz) { return { style: D.BorderStyle.SINGLE, size: sz || 4, color: cor || "000000" }; };
      var nada = { style: D.BorderStyle.NONE, size: 0, color: "FFFFFF" };
      var todas = function (b) { return { top: b, bottom: b, left: b, right: b }; };
      // nota das cotas de referência (texto do usuário, 22/12/2026), em parágrafos do docx; o link do SACE fica clicável
      var notaRefDocx = function (sz) {
        var cor = "404040", t = function (x) { return txt(x, { size: sz, color: cor }); }, U = "https://sace.sgb.gov.br/index_bacias_monitoradas.php?getbacia=bsaofrancisco";
        return [
          new P({ alignment: A.LEFT, keepLines: true, children: [t("(*) As cotas acima não estão definidas para todas as estações. Anel colorido no painel e coluna “Potencial”: estação perto de atingir a cota de atenção/alerta ou de estiagem.")] }),
          new P({ alignment: A.LEFT, keepLines: true, children: [
            t("Os valores das referências para a Calha do São Francisco são as definidas pela SGB no sistema SACE/São Francisco ("),
            new D.ExternalHyperlink({ link: U, children: [txt(U, { size: sz, color: "0563C1", underline: {} })] }),
            t("). Para as estações Usina Altamira e Ferradas foram obtidas no Estudo de cota de referência de inundações contratado pelo INEMA, e para as demais estações foram determinados com as séries históricas de vazões consistidas até o ano de 2023 para a bacia 5 e até 1996 para bacia 4, disponíveis no Hidro Webservice (ANA), sendo Q10 (Atenção), Q05 (Alerta) e para estiagem a Q90, fazendo a conversão em cota (h) utilizando a curva-chave atualizada da estação.")] })
        ];
      };
      var cel = function (conteudo, op) {
        op = op || {};
        var filhos = [].concat(conteudo).map(function (c) {
          return c instanceof P || c instanceof D.Table ? c : new P({ alignment: op.al || A.CENTER, keepNext: !!op.kn, keepLines: true, children: [txt(c == null ? "–" : c, { size: op.sz || 18, bold: !!op.b, color: op.cor })] });
        });
        var c = { borders: op.bordas || todas(linha("000000", 4)), verticalAlign: D.VerticalAlign.CENTER, margins: op.margens || { top: 30, bottom: 30, left: 40, right: 40 }, children: filhos };
        if (op.fundo) c.shading = { fill: op.fundo, type: D.ShadingType.CLEAR, color: "auto" };
        if (op.span) c.columnSpan = op.span;
        if (op.rows) c.rowSpan = op.rows;
        if (op.w) c.width = { size: op.w, type: D.WidthType.DXA };
        return new D.TableCell(c);
      };
      // quadro de seção no estilo do boletim: faixa azul com o título e corpo azul-claro
      var quadro = function (titulo, corpo) {
        var linhas = [new D.TableRow({ children: [cel(titulo, { b: true, sz: 28, fundo: "8DB3E2", bordas: todas(nada), margens: { top: 60, bottom: 60, left: 120, right: 120 } })] })];
        if (corpo && corpo.length) linhas.push(new D.TableRow({ children: [cel(corpo.map(function (t) { return new P({ alignment: A.JUSTIFIED, spacing: { after: 40, line: 252 }, children: [txt(t, { size: 24 })] }); }), { fundo: "DBE5F1", bordas: todas(nada), margens: { top: 60, bottom: 80, left: 160, right: 160 } })] }));
        return new D.Table({ rows: linhas, width: { size: LARG, type: D.WidthType.DXA }, columnWidths: [LARG] });
      };
      var esp = function (pt) { return new P({ spacing: { before: 0, after: pt || 120 }, children: [] }); };
      var filhos = [];
      var LN = linha("D0D5DD", 4), hor = { top: LN, bottom: LN, left: nada, right: nada }, CINZA = "595959";
      var dtC = dt.slice(8, 10) + "/" + dt.slice(5, 7) + "/" + dt.slice(0, 4);
      // dados de cada estação usados no resumo, na tabela e na planilha
      var R = sel.map(function (e, k) {
        var s = ss[k], rs = s ? resumoSerie(s) : { cota: e.cota, t: e.t }, cota = rs.cota != null ? rs.cota : e.cota;
        var velho = idadeH(rs.t || e.t) > SEM_DADO_H, s1 = velho ? "semdado" : sitValor(cota, e.c);
        return { e: e, k: k, rs: rs, cota: cota, s1: s1, velho: velho, d24: cota != null && rs.c24 != null ? cota - rs.c24 : null, d96: cota != null && rs.c96 != null ? cota - rs.c96 : null,
          pc: cota != null ? proxCota(cota, e.c) : { ac: null, est: null }, td: velho ? "velho" : tend(e), pot: e.pot && !velho ? e.pot : null };
      });
      var nomeR = function (x) { return x.e.n + (x.e.rio ? " (" + x.e.rio + ")" : ""); };
      // grupos (RPGA) com as estações em ordem de gravidade
      var grupos = [], porG = {};
      // por RPGA: primeiro a Bacia do São Francisco (a calha do rio numa tabela própria, depois as RPGA), depois as do Atlântico Leste,
      // cada bacia na ordem decrescente da numeração das RPGA (pedido da Sala de Situação)
      R.forEach(function (x) {
        var cal = o.rpga && calhaSF(x.e);
        var g = !o.rpga ? "Estações selecionadas" : cal ? "Calha do Rio São Francisco" : x.e.rpga ? "RPGA " + x.e.rpga.replace(/^RPGA\s+/i, "") : "Fora das RPGA mapeadas";
        if (!porG[g]) { porG[g] = { n: g, it: [], id: "rpga" + (grupos.length + 1), bacia: !o.rpga ? null : cal ? "sf" : baciaDe(x.e.rpga), ord: cal ? 99 : ROM.indexOf(numRpga(x.e.rpga || "")) }; grupos.push(porG[g]); }
        porG[g].it.push(x);
      });
      if (o.rpga) grupos.sort(function (a, b) { var ob = { sf: 0, al: 1, ou: 2 }; return ob[a.bacia] - ob[b.bacia] || b.ord - a.ord || a.n.localeCompare(b.n, "pt-BR"); });
      // dentro de cada grupo: código crescente, que segue o sentido do rio (de montante para jusante); a pior situação à parte
      grupos.forEach(function (g) { g.it.sort(function (a, b) { return a.e.c.localeCompare(b.e.c); }); g.pior = g.it.reduce(function (p, x) { return GRAV[x.s1] < GRAV[p] ? x.s1 : p; }, g.it[0].s1); });
      var bul = function (a, b) { return new P({ bullet: { level: 0 }, spacing: { after: 50 }, children: [txt(a, { bold: true, size: 20 }), txt(b, { size: 20 })] }); };

      // ---- página 1: resumo
      filhos.push(new P({ alignment: A.RIGHT, spacing: { before: 60, after: 40 }, children: [txt("Boletim Diário " + (o.num ? "nº " + o.num + " – " : "– ") + dataTxt, { size: 28, bold: true, color: "1F3864" })] }));
      filhos.push(new P({ alignment: A.RIGHT, spacing: { after: 160 }, children: [txt(o.resp || "SALA DE SITUAÇÃO/DIRAM/INEMA/ANA", { size: 22, bold: true, color: "1F3864" })] }));
      filhos.push(par("Monitoramento das chuvas e dos níveis dos rios nas estações telemétricas da Bahia: situação na última leitura, variação nas últimas 24 e 96 horas e chuva acumulada.", { size: 20, color: "404040" }, { alignment: A.JUSTIFIED, spacing: { after: 120, line: 252 } }));
      filhos.push(new P({ heading: D.HeadingLevel.HEADING_1, children: [txt("Resumo da situação")] }));
      var cont = {}; R.forEach(function (x) { cont[x.s1] = (cont[x.s1] || 0) + 1; });
      filhos.push(cartoes(D, ["emergencia", "alerta", "atencao", "normal", "seca"].map(function (k) { return { n: cont[k] || 0, r: SIMB[k] + ES + SIT[k].k, f: SIT[k].f, t: txtSit(k) }; })
        .concat([{ n: (cont.semref || 0) + (cont.semdado || 0), r: "Sem referência / sem dado", f: "D9D9D9", t: "1A1A1A" }]), LARG, FONTE));
      filhos.push(new P({ spacing: { before: 60, after: 140 }, children: [txt(R.length + (R.length > 1 ? " estações" : " estação") + " neste boletim · última medição recebida: " + quandoAno(INFO.ultima_medicao), { size: 18, color: CINZA })] }));
      filhos.push(new P({ keepNext: true, spacing: { after: 60 }, children: [txt("Destaques", { bold: true, size: 22, color: "1F3864" })] }));
      var dest = [];
      // com mais de 3 estações abaixo da cota de estiagem, uma linha só, com as 3 mais distantes da cota (a lista completa está nas tabelas)
      var secas = R.filter(function (x) { return x.s1 === "seca" && x.pc.est; }).sort(function (a, b) { return a.pc.est.d - b.pc.est.d; }), resumeSeca = secas.length > 3;
      R.filter(function (x) { return GRAV[x.s1] <= 3 && !(resumeSeca && x.s1 === "seca"); }).sort(function (a, b) { return GRAV[a.s1] - GRAV[b.s1]; }).forEach(function (x) {
        if (x.s1 === "seca") dest.push([SIMB.seca + ES + nomeR(x) + ": ", nb(x.cota, 0) + " cm, " + nb(-x.pc.est.d, 0) + " cm abaixo da cota de estiagem" + (x.d24 != null ? " (" + sinal(x.d24) + " cm em 24 h)" : "") + "."]);
        else dest.push([SIMB[x.s1] + ES + nomeR(x) + ": ", nb(x.cota, 0) + " cm, " + SIT[x.s1].r.toLowerCase() + (x.pc.ac ? "; faltam " + nb(x.pc.ac.d, 0) + " cm para a de " + x.pc.ac.n.toLowerCase() : "") + (x.d24 != null ? " (" + sinal(x.d24) + " cm em 24 h)" : "") + "."]);
      });
      if (resumeSeca) dest.push([SIMB.seca + ES + secas.length + " estações abaixo da cota de estiagem", "; as mais distantes da cota: " + secas.slice(0, 3).map(function (x, i) { return nomeR(x) + ", " + nb(-x.pc.est.d, 0) + " cm" + (i ? "" : " abaixo"); }).join("; ") + "."]);
      R.filter(function (x) { return x.pot; }).forEach(function (x) { dest.push([POTC[x.pot.tipo][2] + ES + POTC[x.pot.tipo][1] + " – " + nomeR(x) + ": ", x.pot.motivo + (x.pot.horas != null ? " (\u2248 " + x.pot.horas + " h para cruzar a cota)" : "") + "."]); });
      if (!dest.length) dest.push(["", "Nenhuma estação deste boletim está acima da cota de atenção, abaixo da cota de estiagem ou com potencial de cheia ou de estiagem."]);
      var sub = R.filter(function (x) { return x.d24 != null && !x.velho && !x.e.obs; }).sort(function (a, b) { return b.d24 - a.d24; })[0];
      if (sub && sub.d24 >= 5) dest.push(["Maior subida em 24 h: ", nomeR(sub) + ", " + sinal(sub.d24) + " cm."]);
      var chx = R.filter(function (x) { return x.rs.ch24 != null; }).sort(function (a, b) { return b.rs.ch24 - a.rs.ch24; })[0];
      dest.push(["Maior chuva em 24 h: ", chx && chx.rs.ch24 > 0 ? chx.e.n + ", " + nb(chx.rs.ch24, 1) + " mm." : "sem chuva registrada nas estações deste boletim."]);
      var semD = R.filter(function (x) { return x.s1 === "semdado"; });
      if (semD.length) dest.push(["Sem dado nas últimas 48 h (fora do mapa): ", semD.map(function (x) { return x.e.n; }).join(", ") + "."]);
      dest.forEach(function (d) { filhos.push(bul(d[0], d[1])); });
      // situação por RPGA, com link para a tabela de cada uma
      if (grupos.length > 1) {
        var comB = !!o.rpga, RW = comB ? [1700, 4300, 2100, 1000, LARG - 9100] : [5200, 2600, 1100, LARG - 8900], rh = function (t2) { return cel(t2, { b: true, sz: 17, fundo: "1F3864", cor: "FFFFFF", bordas: hor, kn: true }); };
        var rr = [new D.TableRow({ tableHeader: true, cantSplit: true, children: (comB ? [rh("BACIAS")] : []).concat([rh("RPGA (clique para ir à tabela)"), rh("PIOR SITUAÇÃO"), rh("ESTAÇÕES"), rh("FORA DO NORMAL")]) })];
        var nB = {}; grupos.forEach(function (g) { nB[g.bacia] = (nB[g.bacia] || 0) + 1; });
        grupos.forEach(function (g, i) {
          var fora = g.it.filter(function (x) { return GRAV[x.s1] <= 3; }).length, z = i % 2 ? "F7F9FB" : undefined;
          // 1ª coluna: a bacia, mesclada nas linhas das suas RPGA
          var cb = comB && (i === 0 || grupos[i - 1].bacia !== g.bacia) ? [cel(BACIA_N[g.bacia], { b: true, sz: 18, cor: "1F3864", fundo: "DBE5F1", rows: nB[g.bacia], bordas: todas(linha("FFFFFF", 8)), margens: { top: 30, bottom: 30, left: 60, right: 60 } })] : [];
          rr.push(new D.TableRow({ cantSplit: true, children: cb.concat([
            cel(new P({ children: [new D.InternalHyperlink({ anchor: g.id, children: [txt(g.n, { size: 18, color: "0563C1", underline: {} })] })] }), { bordas: hor, fundo: z, margens: { top: 30, bottom: 30, left: 80, right: 40 } }),
            cel(SIMB[g.pior] + ES + SIT[g.pior].k, { sz: 18, b: true, fundo: SIT[g.pior].f !== "FFFFFF" ? SIT[g.pior].f : z, cor: txtSit(g.pior), bordas: hor }),
            cel(String(g.it.length), { sz: 18, bordas: hor, fundo: z }), cel(String(fora), { sz: 18, bordas: hor, fundo: z, b: fora > 0 })]) }));
        });
        filhos.push(new P({ keepNext: true, spacing: { before: 160, after: 60 }, children: [txt("Situação", { bold: true, size: 22, color: "1F3864" })] }));
        filhos.push(new D.Table({ rows: rr, width: { size: LARG, type: D.WidthType.DXA }, columnWidths: RW, layout: D.TableLayoutType.FIXED }));
      }
      filhos.push(esp(160));
      filhos.push(blocoAcesso(D, qr, LARG, FONTE, "A planilha (CSV) com os números deste boletim é baixada junto com este arquivo."));

      // ---- página 2: previsão (como no boletim da Sala de Situação, antes do monitoramento), mapa e legenda
      filhos.push(new P({ pageBreakBefore: true, children: [] }));
      if (o.obs) { filhos.push(quadro("PREVISÃO METEOROLÓGICA PARA AS PRÓXIMAS " + (o.val || 24) + " HORAS", o.obs.split(/\n+/))); filhos.push(esp(140)); }
      filhos.push(quadro("MONITORAMENTO DOS RIOS", ["Situação atual dos níveis dos rios nas estações deste boletim" + (mp ? ", com a localização no mapa abaixo." : ".")]));
      var mW = o.obs ? 640 : 680;                                                 // largura útil da página: 680 px
      if (mp) filhos.push(new P({ alignment: A.CENTER, spacing: { before: 120, after: 120 }, children: [new D.ImageRun({ type: "jpg", data: mp, transformation: { width: mW, height: Math.round(mW * 471 / 600) },
        altText: { name: "Mapa", title: "Localização das estações do boletim", description: "Mapa da Bahia com as RPGA, o contorno da Bacia do Rio São Francisco e das Bacias do Atlântico, Trecho Leste, e as " + (sel.length - (cont.semdado || 0)) + " estações deste boletim com dado, coloridas pela situação do nível: " + ORD.filter(function (k) { return cont[k] && k !== "semdado"; }).map(function (k) { return cont[k] + " " + SIT[k].k.toLowerCase(); }).join(", ") + "." } })] }));
      // legenda da situação: bordas só no contorno do bloco (o Word usa a borda da célula, não a da tabela)
      var MOLD = linha("000000", 8);
      var contorno = function (topo, base, esq2, dir2) { return { top: topo ? MOLD : nada, bottom: base ? MOLD : nada, left: esq2 ? MOLD : nada, right: dir2 ? MOLD : nada }; };
      var LW = [380, 3700, 380, LARG - 4460];
      var legCel = function (k, lado, base) {
        if (!k) return [cel("", { bordas: contorno(false, base, lado === 0, false), w: LW[lado * 2] }), cel("", { bordas: contorno(false, base, false, lado === 1), w: LW[lado * 2 + 1] })];
        return [cel(new P({ alignment: A.CENTER, children: [txt("\u00A0\u00A0\u00A0\u00A0", { size: 20, shading: { fill: SIT[k].f, type: D.ShadingType.CLEAR, color: "auto" }, border: { style: D.BorderStyle.SINGLE, size: 6, color: "000000" } })] }), { bordas: contorno(false, base, lado === 0, false), w: LW[lado * 2], margens: { top: 40, bottom: 40, left: 80, right: 0 } }),
          cel(SIMB[k] + ES + SIT[k].b, { al: A.LEFT, sz: 19, bordas: contorno(false, base, false, lado === 1), w: LW[lado * 2 + 1] })];
      };
      var esq = ["emergencia", "alerta", "atencao"], dir = ["normal", "seca", "semref"];
      var legRows = [new D.TableRow({ children: [cel("SITUAÇÃO DO NÍVEL DOS RIOS", { b: true, sz: 24, span: 4, fundo: "DBE5F1", bordas: contorno(true, false, true, true), margens: { top: 70, bottom: 70, left: 60, right: 60 } })] })];
      esq.forEach(function (k, i) { legRows.push(new D.TableRow({ children: legCel(k, 0, false).concat(legCel(dir[i], 1, false)) })); });
      // nota das cotas de referência: texto definido pelo usuário em 22/12/2026
      legRows.push(new D.TableRow({ children: [cel(notaRefDocx(16), { al: A.LEFT, sz: 16, span: 4, bordas: contorno(false, true, true, true), cor: "404040", margens: { top: 40, bottom: 60, left: 120, right: 60 } })] }));
      filhos.push(new D.Table({ rows: legRows, width: { size: LARG, type: D.WidthType.DXA }, columnWidths: LW }));

      // ---- uma tabela e um quadro de gráficos por RPGA
      var CW = [780, 1750, 900, 900, 950, 650, 650, 1250, 1050, LARG - 8880];          // potencial/tendência um pouco mais larga
      var CM = { top: 30, bottom: 30, left: 30, right: 30 };
      var l2 = function (a, b, op) {
        op = op || {};
        var r2 = [new P({ alignment: op.al || A.CENTER, keepLines: true, keepNext: true, children: [].concat(a).map(function (z) { return typeof z === "string" ? txt(z, { size: 16, bold: !!op.b, color: op.cor }) : z; }) })];
        if (b) r2.push(new P({ alignment: op.al || A.CENTER, keepLines: true, keepNext: true, children: [txt(b, { size: 14, color: op.cor2 || op.cor || CINZA })] }));
        return r2;
      };
      // KN: "manter com o próximo" nas linhas da tabela. Em RPGA com muitas estações só nas últimas linhas: uma corrente maior que a página
      // faz o Word empurrar a tabela inteira para a página seguinte e deixa uma página em branco
      var KN = true;
      var dd = function (c, op) { return cel(c, L.extend({ sz: 16, margens: CM, bordas: hor, kn: KN }, op || {})); };
      var hc = function (t2) { return cel(t2, { b: true, sz: 14, fundo: "1F3864", cor: "FFFFFF", margens: CM, kn: true, bordas: hor }); };
      var parc = function (v, nn, tot) { return v == null ? "-" : nb(v, 1) + (nn < tot * .9 ? "*" : ""); };
      grupos.forEach(function (g, gi) {
        var faixa = new D.TableRow({ tableHeader: true, cantSplit: true, children: [cel(new P({ alignment: A.LEFT, keepNext: true, children: [new D.Bookmark({ id: g.id, children: [txt(g.n, { bold: true, size: 24, color: "1F3864" })] })] }), { span: 10, fundo: "DBE5F1", bordas: todas(nada), margens: { top: 80, bottom: 80, left: 100, right: 60 } })] });
        var cab1 = new D.TableRow({ tableHeader: true, cantSplit: true, children: ["CÓDIGO", "ESTAÇÃO", "CHUVA 24 h / 96 h (mm)", "ÚLTIMA LEITURA", "NÍVEL ATUAL (cm)", "\u0394 24 h (cm)", "\u0394 96 h (cm)", "REFERÊNCIA PARA COTA DE CHEIA (cm)", "REFERÊNCIA PARA COTA DE ESTIAGEM (cm)", "POTENCIAL / TENDÊNCIA"].map(hc) });
        var linhas = [faixa, cab1];
        g.it.forEach(function (x, i) {
          KN = g.it.length <= 12 || i >= g.it.length - 2;
          var e = x.e, rs = x.rs, z = i % 2 ? "F7F9FB" : undefined, ac = x.pc.ac, est = x.pc.est, temChuva = rs.ch24 != null || rs.ch96 != null;
          var potC = x.pot ? l2(POTC[x.pot.tipo][2] + ES + POTC[x.pot.tipo][1], x.pot.motivo.replace(/;.*$/, "") + (x.pot.horas != null ? " (\u2248 " + x.pot.horas + " h)" : ""), { b: true, cor: "1A1A1A" })
            : l2(x.td === "sobe" ? "\u25B2" + ES + "subindo" : x.td === "desce" ? "\u25BC" + ES + "descendo" : x.td === "estavel" ? "estável" : "sem dado recente", x.td === "velho" ? null : e.dth > 6 ? "desde a leitura anterior (" + e.dth + " h)" : "nas últimas 6 h");
          linhas.push(new D.TableRow({ cantSplit: true, children: [
            dd(new P({ alignment: A.CENTER, keepNext: true, children: [new D.ExternalHyperlink({ link: linkEst(e.c), children: [txt(e.c, { size: 16, color: "0563C1", underline: {} })] })] }), { fundo: z }),
            dd(l2(e.n, [e.mun, e.rio].filter(Boolean).join(" · "), { al: A.LEFT, b: true }), { fundo: z }),
            dd(temChuva ? parc(rs.ch24, rs.n24, 24) + " / " + parc(rs.ch96, rs.n96, 96) : "-", { fundo: z }),
            dd(quandoAno(rs.t || e.t), L.extend({ fundo: z }, idadeH(rs.t || e.t) > 6 ? { cor: "C55A11", b: true } : {})),
            dd(l2(x.cota == null ? "\u2013" : nb(x.cota, 1), SIMB[x.s1] + ES + SIT[x.s1].k, { b: true, cor: txtSit(x.s1) }), { fundo: SIT[x.s1].f !== "FFFFFF" ? SIT[x.s1].f : z }),
            dd(sinal(x.d24) + setaV(x.d24), { fundo: z }), dd(sinal(x.d96) + setaV(x.d96), { fundo: z }),
            dd(!REF[e.c] ? "sem referência" : ac ? l2(ac.n + " " + nb(ac.v, 0), "faltam " + nb(ac.d, 0) + " cm", { cor2: ac.d <= 20 ? "C00000" : CINZA }) : semCheia(REF[e.c]) ? "sem cota de cheia" : x.cota == null ? "\u2013" : "acima de todas", { fundo: z }),
            dd(!est ? "\u2013" : l2(nb(est.v, 0), est.d < 0 ? "\u25BC" + ES + nb(-est.d, 0) + " cm abaixo" : nb(est.d, 0) + " cm acima", { cor2: est.d < 0 ? "C00000" : CINZA }), { fundo: z }),
            dd(potC, { fundo: x.pot ? "FDECC8" : z })] }));
        });
        var novaB = o.rpga && (gi === 0 || grupos[gi - 1].bacia !== g.bacia);
        // página nova só ao mudar de bacia: quebrar a cada RPGA deixava páginas quase vazias (1 ou 2 gráficos que sobravam)
        if (gi && novaB) filhos.push(new P({ pageBreakBefore: true, spacing: { before: 0, after: 0 }, children: [txt("", { size: 2 })] }));
        else filhos.push(esp(gi ? 280 : 200));
        // faixa com o nome da bacia antes da primeira tabela de cada uma
        if (novaB) { filhos.push(new D.Table({ width: { size: LARG, type: D.WidthType.DXA }, columnWidths: [LARG], rows: [new D.TableRow({ cantSplit: true, children: [cel(BACIA_N[g.bacia].toUpperCase(), { b: true, sz: 26, cor: "FFFFFF", fundo: "1F3864", kn: true, bordas: todas(nada), margens: { top: 70, bottom: 70, left: 120, right: 120 } })] })] }));
          filhos.push(new P({ keepNext: true, spacing: { before: 0, after: 80 }, children: [txt("", { size: 8 })] })); }
        filhos.push(new D.Table({ rows: linhas, width: { size: LARG, type: D.WidthType.DXA }, columnWidths: CW, layout: D.TableLayoutType.FIXED }));
        // tabela e gráficos na mesma página: todas as linhas da tabela "mantêm com o próximo" até a 1ª linha de gráficos; pequeno espaço entre os dois
        filhos.push(new P({ keepNext: true, spacing: { before: 0, after: 100 }, children: [txt("", { size: 8 })] }));
        // gráficos dois a dois, numa grade sem bordas internas
        // linha de título que o Word repete no alto de cada página quando os gráficos da RPGA continuam na seguinte
        var gl = [new D.TableRow({ tableHeader: true, cantSplit: true, children: [cel(new P({ alignment: A.LEFT, keepNext: true, children: [txt(g.n + " – gráficos", { bold: true, size: 20, color: "1F3864" })] }), { span: 2, fundo: "DBE5F1", bordas: todas(nada), margens: { top: 50, bottom: 50, left: 100, right: 60 } })] })],
          par2 = [], nLin = Math.ceil(g.it.length / 2);
        var celG = function (x, span, lin, col) {
          var w = 318, h = Math.round(w * 520 / 640), base = lin === nLin - 1, k = x.k;
          var cont2 = imgs[k] ? new P({ alignment: A.CENTER, children: [new D.ImageRun({ type: "svg", data: imgs[k].svg, fallback: { type: "png", data: imgs[k].png }, transformation: { width: w, height: h },
            altText: { name: "Gráfico " + x.e.c, title: "Nível e chuva – " + x.e.n, description: "Gráfico do nível e da chuva horária em " + x.e.n + ": nível atual " + (x.cota == null ? "sem dado" : nb(x.cota, 0) + " cm") + ", " + SIT[x.s1].r.toLowerCase() + (x.d96 != null ? ", variação de " + sinal(x.d96) + " cm em 96 h" : "") + "." } })] })
            : new P({ alignment: A.CENTER, children: [txt(x.e.c + " – " + x.e.n + ": série indisponível no momento.", { italics: true, size: 18, color: "52606D" })] });
          return cel(cont2, { bordas: todas(nada), span: span ? 2 : undefined, margens: { top: 100, bottom: 100, left: 60, right: 60 } });
        };
        g.it.forEach(function (x) { par2.push(x); if (par2.length === 2) { gl.push(new D.TableRow({ cantSplit: true, children: [celG(par2[0], false, gl.length, 0), celG(par2[1], false, gl.length, 1)] })); par2 = []; } });
        if (par2.length) gl.push(new D.TableRow({ cantSplit: true, children: [celG(par2[0], true, gl.length, 0)] }));
        filhos.push(new D.Table({ rows: gl, width: { size: LARG, type: D.WidthType.DXA }, columnWidths: [LARG / 2, LARG / 2],
          borders: { top: nada, bottom: nada, left: nada, right: nada, insideHorizontal: nada, insideVertical: nada } }));
      });

      // ---- como ler este boletim (notas técnicas) e fecho
      var agora = new Date(), hh = function (n2) { return ("0" + n2).slice(-2); };
      var notas = [
        "Dados telemétricos da ANA (Hidro Webservice), brutos e sem consistência, sujeitos a revisão. Horários de Brasília.",
        "A situação considera o último dado recebido nas 48 horas anteriores (sem dado: fora do mapa); sem dado nesse período, a estação aparece como \u201csem dado\u201d. Este boletim não substitui os alertas oficiais da Defesa Civil, do SGB/SACE e do Cemaden.",
        "Símbolos: \u25B2" + ES + "atenção, alerta ou emergência para inundação; \u25CF" + ES + "normal; \u25BC" + ES + "abaixo da cota de estiagem; \u25CB" + ES + "sem cota de referência; \u2013" + ES + "sem dado. A cor da célula repete a situação.",
        "Chuva: acumulados até o último dado de chuva da estação (pluviômetro da própria estação). * = acumulado parcial (menos de 90% das horas com dado); \u201c-\u201d = estação sem dado de chuva.",
        "\u0394 24 h e \u0394 96 h: diferença entre o nível atual e o de 24 e 96 horas antes (\u25B2/\u25BC quando passa de 5 cm). Tendência: subida ou descida de pelo menos 5 cm nas últimas 6 horas (nas estações lidas poucas vezes ao dia, como os açudes lidos às 7 h e às 17 h, em relação à leitura anterior).Cota é o nível lido na régua, não a profundidade do rio.",
        "Referência para cota de cheia: a primeira cota de referência (atenção, alerta ou emergência) acima do nível atual e quanto falta para atingi-la. Referência para cota de estiagem: a cota de estiagem da estação, com a distância do nível atual. A origem das cotas está na nota abaixo da legenda “Situação do nível dos rios”.",
        "Potencial de cheia / de estiagem: aviso antecipado calculado pelo painel quando o nível está perto da cota e subindo (ou descendo) de forma consistente, ou após chuva forte. É um indicativo, não uma previsão.",
        "Estações a jusante de barragens refletem a operação do reservatório. Cotas de referência: " + (REFINFO.fonte || "Sala de Situação/INEMA") + ".",
        "Gerado em " + hh(agora.getDate()) + "/" + hh(agora.getMonth() + 1) + "/" + agora.getFullYear() + " às " + hh(agora.getHours()) + ":" + hh(agora.getMinutes()) + ", com dados até " + quandoAno(INFO.ultima_medicao) + "."
      ];
      filhos.push(new P({ heading: D.HeadingLevel.HEADING_1, spacing: { before: 360 }, children: [txt("Como ler este boletim")] }));
      filhos.push(new D.Table({ width: { size: LARG, type: D.WidthType.DXA }, columnWidths: [LARG], rows: [new D.TableRow({ children: [cel(
        notas.map(function (nt) { return new P({ bullet: { level: 0 }, spacing: { after: 30 }, children: [txt(nt, { size: 17, color: "404040" })] }); }),
        { bordas: todas(linha("D0D5DD", 4)), fundo: "F7F9FB", margens: { top: 80, bottom: 80, left: 140, right: 140 } })] })] }));
      filhos.push(new P({ alignment: A.RIGHT, spacing: { before: 240, after: 20 }, children: [txt("Sala de Situação de Monitoramento Ambiental da Bahia", { bold: true, italics: true, color: "404040", size: 22 })] }));
      filhos.push(new P({ alignment: A.RIGHT, children: [txt("Contatos: (71) 3118-4160 · ", { italics: true, color: "404040", size: 22 }), new D.ExternalHyperlink({ link: PAINEL_URL, children: [txt("www.ba.gov.br/inema/tempo-e-clima/rios", { color: "0563C1", underline: {}, size: 22 })] })] }));

      // faixa de fotos só na primeira página; nas demais, um cabeçalho fino em texto
      var cabec = cab ? new P({ alignment: A.CENTER, indent: { left: -850, right: -850 }, children: [new D.ImageRun({ type: "jpg", data: cab, transformation: { width: 794, height: 126 }, altText: { name: "Cabeçalho", title: "Boletim de Monitoramento Hidrometeorológico do Estado da Bahia", description: "Faixa com fotos de rios da Bahia e o título do boletim" } })] })
        : new P({ alignment: A.CENTER, children: [txt("Boletim de Monitoramento Hidrometeorológico do Estado da Bahia", { size: 36, bold: true, italics: true })] });
      var fino = new D.Header({ children: [new P({ tabStops: [{ type: D.TabStopType.RIGHT, position: LARG }], spacing: { before: 380 }, border: { bottom: { style: D.BorderStyle.SINGLE, size: 6, color: "0070C0", space: 4 } },
        children: [txt("Boletim Diário " + (o.num ? "nº " + o.num + " · " : "· ") + dtC, { size: 18, bold: true, color: "1F3864" }), txt("\tINEMA · Sala de Situação", { size: 18, color: "1F3864" })] })] });
      var cinza = { size: 16, color: "7F7F7F", font: FONTE };
      var rod = "Boletim Diário " + (o.num ? "nº " + o.num + " – " : "– ") + dtC + "   |   página ";
      var rodape = function () { return new D.Footer({ children: [new P({ tabStops: [{ type: D.TabStopType.RIGHT, position: LARG }], border: { top: { style: D.BorderStyle.SINGLE, size: 4, color: "BFBFBF", space: 4 } }, children: [new T(L.extend({ text: "INEMA – Sala de Situação de Monitoramento Ambiental da Bahia\t" }, cinza)), new T(L.extend({ text: rod }, cinza)), new T(L.extend({ children: [D.PageNumber.CURRENT] }, cinza)), new T(L.extend({ text: " de " }, cinza)), new T(L.extend({ children: [D.PageNumber.TOTAL_PAGES] }, cinza))] })] }); };
      var doc = new D.Document({
        creator: "INEMA – Sala de Situação", title: "Boletim Diário de Monitoramento Hidrometeorológico do Estado da Bahia" + (o.num ? " nº " + o.num : "") + " – " + dtC,
        description: "Boletim diário gerado no painel Rios da Bahia", subject: "Nível dos rios e chuva nas estações telemétricas da Bahia",
        styles: {
          default: { document: { run: { font: FONTE, size: 22, language: { value: "pt-BR" } } } },
          paragraphStyles: [{ id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: FONTE, size: 28, bold: true, color: "1F3864" }, paragraph: { spacing: { before: 160, after: 120 }, keepNext: true } }]
        },
        sections: [{
          properties: { titlePage: true, page: { size: { width: 11906, height: 16838 }, margin: { top: 1150, bottom: 1000, left: 850, right: 850, header: 0, footer: 400 } } },
          headers: { first: new D.Header({ children: [cabec] }), default: fino },
          footers: { first: rodape(), default: rodape() },
          children: filhos
        }]
      });
      var nomeArq = (o.num ? (/^\d+$/.test(o.num) ? ("00" + o.num).slice(-Math.max(3, o.num.length)) : o.num.replace(/[\\/:*?"<>|]+/g, "-")) + "_" : "") + "Boletim_de_Monitoramento_Hidrometeorológico_" + dt.slice(8, 10) + "-" + dt.slice(5, 7) + "-" + dt.slice(0, 4);
      // planilha com os números do boletim (baixada junto)
      var lc = [["codigo", "estacao", "rio", "municipio", "bacia", "rpga", "situacao", "data_hora_leitura", "cota_cm", "variacao_24h_cm", "variacao_96h_cm", "chuva_24h_mm", "chuva_96h_mm", "proxima_cota", "proxima_cota_cm", "falta_cm",
        "cota_estiagem_cm", "distancia_estiagem_cm", "potencial", "tendencia_6h", "painel"]];
      grupos.forEach(function (g) { g.it.forEach(function (x) {
        var e = x.e, rs = x.rs;
        lc.push([e.c, e.n, e.rio, e.mun, BACIA_N[calhaSF(e) ? "sf" : baciaDe(e.rpga)] + (calhaSF(e) ? " (calha)" : ""), e.rpga, SIT[x.s1].r, (rs.t || e.t || "").replace("T", " "), x.cota, x.d24, x.d96, rs.ch24, rs.ch96, x.pc.ac ? x.pc.ac.n : "", x.pc.ac ? x.pc.ac.v : null, x.pc.ac ? x.pc.ac.d : null,
          x.pc.est ? x.pc.est.v : null, x.pc.est ? x.pc.est.d : null, x.pot ? potTxt({ pot: x.pot }) : "", x.td === "velho" ? "sem dado recente" : x.td, linkEst(e.c)]);
      }); });
      return D.Packer.toBlob(doc).then(function (b) { baixa(b, nomeArq + ".docx"); setTimeout(function () { baixa(csv(lc), nomeArq + ".csv"); }, 1200); });
    }
  }

  // ================================================================== BOLETIM MENSAL (esqueleto em Word)
  // Monta o boletim mensal no modelo da Sala de Situação: textos fixos, campos a completar (em amarelo) e, já prontos,
  // a tabela de mínimas e máximas por RPGA, os mapas da situação mínima e máxima e os gráficos do mês de cada estação.
  var MESN = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  var CLM = { emergencia: "Emergência para Inundação", alerta: "Alerta para Inundação", atencao: "Atenção para Inundação", normal: "Normal", seca: "Crítica para Estiagem", semref: "Sem Classificação", semdado: "Sem dados no mês" };
  function mesAnterior() { var d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2); }
  function riosP() { return CAMS.riosP ? Promise.resolve(CAMS.riosP) : json(window.INEMA_RIOS_HIDRO || (CAM + "rios_principais.json")).then(function (j) { CAMS.riosP = j; return j; }).catch(function () { return null; }); }
  // série horária do mês: arquivo mensal do robô + série dos últimos 30 dias + cota diária do histórico (ao meio-dia) onde faltar
  function serieMes(c, ym) {
    var a = +ym.slice(0, 4), m = +ym.slice(5, 7), ult = new Date(Date.UTC(a, m, 0)).getUTCDate();
    var de = ym + "-01", ate = ym + "-" + ("0" + ult).slice(-2);
    // pelo commit do info.json; se o jsDelivr ainda servir um info.json antigo (sem o arquivo), tenta pelo nome do ramo
    var mp = "mensal/" + ym + "/" + c + ".json";
    return Promise.all([json(BASE + mp).catch(function () { return BASE !== BASE_INFO ? json(BASE_INFO + mp) : null; }).catch(function () { return null; }), serieTenta(c), hist(c)]).then(function (r) {
      var s = montaPeriodo(r[1], r[2], de, ate), mm = r[0], n = s.cota.length, hor = 0;
      s.hora = s.cota.map(function () { return false; });
      if (r[1]) { var o1 = Math.round((ms(r[1].t0) - ms(s.t0)) / 36e5); r[1].cota.forEach(function (v, j) { var i = j + o1; if (i >= 0 && i < n && v != null) s.hora[i] = true; }); }
      if (mm) {
        var off = Math.round((ms(mm.t0) - ms(s.t0)) / 36e5);
        mm.cota.forEach(function (v, j) {
          var i = j + off; if (i < 0 || i >= n) return;
          if (v != null) { s.cota[i] = v; s.hora[i] = true; }
          if (mm.chuva && mm.chuva[j] != null) s.chuva[i] = mm.chuva[j];
          if (mm.vazao && mm.vazao[j] != null) s.vazao[i] = mm.vazao[j];
        });
      }
      // dia com leitura horária: descarta a cota diária do histórico posta ao meio-dia (evita misturar média com leitura)
      for (var d = 0; d * 24 < n; d++) {
        var tem = false; for (var h = 0; h < 24; h++) if (s.hora[d * 24 + h]) { tem = true; break; }
        if (tem && !s.hora[d * 24 + 12]) s.cota[d * 24 + 12] = null;
      }
      s.hora.forEach(function (x) { if (x) hor++; });
      s.horas = hor; s.nh = n;
      return s;
    });
  }
  function estatMes(s, c) {
    var mi = null, ma = null, iMi = -1, iMa = -1, ch = 0, nch = 0, r = REF[c] || {}, lim = r.atencao != null ? r.atencao : r.alerta, dE = {}, dA = {};
    s.cota.forEach(function (v, i) {
      if (v == null) return;
      if (mi == null || v < mi) { mi = v; iMi = i; }
      if (ma == null || v > ma) { ma = v; iMa = i; }
      if (r.estiagem != null && v < r.estiagem) dE[Math.floor(i / 24)] = 1;          // dias com alguma leitura abaixo da estiagem
      if (lim != null && v >= lim) dA[Math.floor(i / 24)] = 1;                       // dias com alguma leitura na cota de atenção (ou alerta) ou acima
    });
    (s.chuva || []).forEach(function (v) { if (v != null) { ch += v; nch++; } });
    var quando = function (i) { return i < 0 ? null : new Date(ms(s.t0) + i * 36e5 - 3 * 36e5).toISOString().slice(0, 16); };
    return { min: mi, max: ma, tMin: quando(iMi), tMax: quando(iMa), dEst: r.estiagem != null ? Object.keys(dE).length : null, dAte: lim != null ? Object.keys(dA).length : null,
      sMin: sitValor(mi, c), sMax: sitValor(ma, c), ch: nch ? Math.round(ch * 10) / 10 : null, parcial: nch < s.nh * .9, diario: s.horas < s.nh * .5 };
  }
  function semCheia(r) { return !!r && r.atencao == null && r.alerta == null && r.emergencia == null; }   // só cota de estiagem definida
  // texto-base de cada RPGA (o técnico revisa e completa)
  function fraseRpga(lst, campo) {
    var nome = campo === "sMin" ? "mínima" : "máxima", grupos = {};
    lst.forEach(function (x) { (grupos[x.st[campo]] = grupos[x.st[campo]] || []).push(x.e.n); });
    var ks = Object.keys(grupos).sort(function (a, b) { return grupos[b].length - grupos[a].length; });
    var junta = function (v) { return v.length > 1 ? v.slice(0, -1).join(", ") + " e " + v[v.length - 1] : v[0]; };
    if (lst.length === 1) return "a estação " + lst[0].e.n + " teve a sua cota " + nome + " mensal classificada como " + CLM[lst[0].st[campo]];
    if (ks.length === 1) return "todas as estações registraram cotas " + nome + "s mensais classificadas como " + CLM[ks[0]];
    if (grupos[ks[0]].length * 2 <= lst.length) return "as cotas " + nome + "s mensais ficaram divididas: " + ks.map(function (k) { return junta(grupos[k]) + " (" + CLM[k] + ")"; }).join("; ");
    return "a maioria das estações registrou cotas " + nome + "s mensais classificadas como " + CLM[ks[0]] + ", exceto " +
      ks.slice(1).map(function (k) { return junta(grupos[k]) + " (" + CLM[k] + ")"; }).join("; ");
  }
  // mapas do boletim mensal no mesmo layout do painel: um mapa Leaflet fora da tela (mapa topográfico, RPGA, limite,
  // rios principais, máscara e pontos no estilo do painel), exportado pela mesma rotina do botão ⤓, em escala dobrada (z = 2)
  function camJ(n) { return CAMS[n] ? Promise.resolve(CAMS[n]) : (n === "municipios" && window.INEMA ? INEMA.municipios() : json(CAM + n + ".json")).then(function (j) { CAMS[n] = j; return j; }).catch(function () { return null; }); }
  function mapaOff(W, H, rios) {
    var z = 2, d = document.createElement("div");
    d.style.cssText = "position:fixed;left:-30000px;top:0;width:" + W + "px;height:" + H + "px;background:#fff";
    document.body.appendChild(d);
    var m = L.map(d, { zoomControl: false, attributionControl: false, zoomSnap: .1, fadeAnimation: false, zoomAnimation: false, markerZoomAnimation: false, inertia: false });
    var base = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}", { crossOrigin: true, maxZoom: 18 }).addTo(m);
    L.control.scale({ imperial: false, position: "bottomright", maxWidth: 100 * z }).addTo(m);
    var anel = function (f) { return f.g.map(function (a) { return a.map(function (q) { return [q[1], q[0]]; }); }); };
    if (CAMS.rpga) CAMS.rpga.f.forEach(function (f) { L.polygon(anel(f), { interactive: false, color: "#1565c0", weight: 1.6 * z, dashArray: 6 * z + " " + 4 * z, fillColor: "#1565c0", fillOpacity: .03 }).addTo(m); });
    if (CAMS.regioes_hidro) CAMS.regioes_hidro.f.forEach(function (f) { L.polygon(anel(f), { interactive: false, color: COR_BACIA(f.n, .8), weight: 4 * z, fill: false }).addTo(m); });
    if (CAMS.limite) CAMS.limite.f.forEach(function (f) { L.polygon(anel(f), { interactive: false, color: "#17212b", weight: 1.8 * z, fill: false }).addTo(m); });
    if (rios) {
      var r = L.canvas({ padding: .05 });
      rios.f.forEach(function (f) {
        var t = f.t || "", agua = /Barragem|Lagoa/.test(t), inter = /Intermitente/.test(t);
        L.polyline(anel(f), { renderer: r, interactive: false, color: agua ? "#1e88e5" : "#1565c0", weight: (inter ? 1 : 1.7) * z, opacity: inter ? .7 : .9, dashArray: inter ? 4 * z + " " + 3 * z : null }).addTo(m);
      });
    }
    var o2 = { d: d, m: m, base: base, z: z, anel: anel, fim: function () { m.remove(); d.remove(); } };
    return o2;
  }
  // op: f (polígono da RPGA, ou nada para a Bahia inteira), lst [{e, st}], campo (sMin/sMax), titulo, sub, rot (nomes), logo
  function figuraOff(o2, op) {
    var m = o2.m, z = o2.z;
    if (o2.tmp) m.removeLayer(o2.tmp);
    var g = o2.tmp = L.featureGroup().addTo(m), aneis = op.f ? o2.anel(op.f) : null;
    if (aneis) {
      L.polygon([[[-89, -179], [-89, 179], [89, 179], [89, -179]]].concat(aneis), { interactive: false, stroke: false, fillColor: "#ffffff", fillOpacity: .62 }).addTo(g);
      L.polygon(aneis, { interactive: false, color: "#0b4f8a", weight: 2.4 * z, fill: false }).addTo(g);
    }
    var tem = {};
    if (op.loc) {   // só a localização: todas as estações iguais, sem a situação
      var nloc = 0;
      (op.todos || []).forEach(function (e) { if (e.la == null || e.lo == null) return; nloc++;
        L.circleMarker([e.la, e.lo], { interactive: false, radius: 6.5 * z, weight: 1.3 * z, color: "#ffffff", fillColor: "#0b4f8a", fillOpacity: 1 }).addTo(g); });
      var bbL = L.latLngBounds([[-18.4, -46.7], [-8.5, -37.3]]);
      if (!o2.bb || !o2.bb.equals(bbL)) { m.fitBounds(bbL, { padding: [22 * z, 22 * z] }); o2.bb = bbL; }
      return new Promise(function (ok) {
        var t = setTimeout(ok, 15000), fim = function () { clearTimeout(t); setTimeout(ok, 200); };
        if (!o2.base.isLoading()) fim(); else o2.base.once("load", fim);
      }).then(function () {
        return rasterMapa(o2.d, { z: z, k: 1, mapa: m, itens: [["#0b4f8a", "Estação fluviométrica telemétrica (" + nloc + ")"]], legT: "Rede de monitoramento", titulo: op.titulo, sub: op.sub, logo: op.logo,
          rodape: "INEMA – Sala de Situação · dados: ANA · mapa base © Esri" });
      });
    }
    // demais estações da área, como no painel: cinza (sem cota de referência) ou branca (sem leitura no mês)
    (op.todos || []).forEach(function (e) { if (e.la == null || e.lo == null) return; var sd = !e.t || e.t < op.ini; if (sd) return; tem.semref = 1;
      L.circleMarker([e.la, e.lo], sd ? { interactive: false, radius: 4.5 * z, weight: 1.4 * z, color: "#3e4a56", fillColor: "#ffffff", fillOpacity: 1 } : { interactive: false, radius: 6.5 * z, weight: 1.1 * z, color: "#17212b", fillColor: SIT.semref.c, fillOpacity: .95 }).addTo(g); });
    op.lst.forEach(function (x) {
      if (x.e.la == null || x.e.lo == null) return;
      var k2 = x.st[op.campo]; if (k2 === "semdado") return; tem[k2] = 1;
      L.circleMarker([x.e.la, x.e.lo], k2 === "semdado" ? { interactive: false, radius: 5 * z, weight: 1.4 * z, color: "#3e4a56", fillColor: "#ffffff", fillOpacity: 1 }
        : { interactive: false, radius: 8 * z, weight: 1.6 * z, color: "#17212b", fillColor: SIT[k2].c, fillOpacity: .95 }).addTo(g);
    });
    var bb = aneis ? L.latLngBounds([].concat.apply([], aneis)) : L.latLngBounds([[-18.4, -46.7], [-8.5, -37.3]]);
    if (!o2.bb || !o2.bb.equals(bb)) { m.fitBounds(bb, { padding: [22 * z, 22 * z] }); o2.bb = bb; }
    var itens = ["emergencia", "alerta", "atencao", "normal", "seca", "semref"].map(function (k2) { return [SIT[k2].c, CLM[k2]]; });
    return new Promise(function (ok) {
      var t = setTimeout(ok, 15000), fim = function () { clearTimeout(t); setTimeout(ok, 200); };
      if (!o2.base.isLoading()) fim(); else o2.base.once("load", fim);
    }).then(function () {
      return rasterMapa(o2.d, { z: z, k: 1, mapa: m, itens: itens, semLeg: !!op.f, legT: "Situação das estações", titulo: op.titulo, sub: op.sub, logo: op.logo,
        rotulos: op.rot ? op.lst.filter(function (x) { return x.e.la != null && x.e.lo != null; }).map(function (x) { return { la: x.e.la, lo: x.e.lo, t: x.e.n }; }) : null,
        rodape: "INEMA – Sala de Situação · dados: ANA (telemetria, sem consistência) · mapa base © Esri" });
    });
  }
  function pngR(cv) { return new Promise(function (ok, er) { cv.toBlob(function (b) { if (b) ok(b); else er(new Error("imagem")); }, "image/jpeg", .78); }).then(function (b) { return b.arrayBuffer(); }).then(function (a) { return { p: new Uint8Array(a), r: cv.height / cv.width }; }); }
  function pngDe(cv) { return blobDe(cv).then(function (b) { return b.arrayBuffer(); }).then(function (a) { return new Uint8Array(a); }); }

  function geraMensal(o, aviso) {
    var ym = o.mes, ano = +ym.slice(0, 4), mesI = +ym.slice(5, 7) - 1, mesN = MESN[mesI], mesC = mesN.charAt(0).toUpperCase() + mesN.slice(1);
    var sel = EST.filter(function (e) { return o.est === "marc" ? S.marc[e.c] : !!REF[e.c]; }).sort(function (a, b) { return a.c.localeCompare(b.c); });
    if (!sel.length) return Promise.reject(new Error(o.est === "marc" ? "nenhuma estação marcada" : "nenhuma estação com cotas de referência"));
    var logoP = fetch(LOGO).then(function (r) { return r.ok ? r.blob() : null; }).then(function (b) { return b && window.createImageBitmap ? createImageBitmap(b) : null; }).catch(function () { return null; });
    aviso("Carregando as séries de " + mesN + " de " + ano + " (" + sel.length + " estações)…");
    return Promise.all([window.docx ? Promise.resolve() : carregaScript(DOCX), Promise.all(sel.map(function (e) { return serieMes(e.c, ym).catch(function () { return null; }); })), logoP, riosP(), camJ("rpga"), camJ("limite"), o.capa ? capaP() : null, qrPng(PAINEL_URL), camJ("regioes_hidro")])
      .then(function (r) {
        var D = window.docx; if (!D || !D.Document) throw new Error("biblioteca do Word indisponível");
        var ss = r[1], logo = r[2], rios = r[3], capa = r[6], qr = r[7];
        var it = sel.map(function (e, k) { return { e: e, s: ss[k], st: ss[k] ? estatMes(ss[k], e.c) : { sMin: "semdado", sMax: "semdado", ch: null } }; });
        // grupos como no boletim diário: Bacia do São Francisco (a calha do rio numa seção própria, depois as RPGA) e Bacias do
        // Atlântico, Trecho Leste, cada bacia na ordem decrescente da numeração das RPGA
        var grupos = [], porN = {};
        it.forEach(function (x) {
          var cal = calhaSF(x.e), n = cal ? "Calha do Rio São Francisco" : x.e.rpga || "Fora das RPGA mapeadas";
          if (!porN[n]) { porN[n] = { n: n, it: [], calha: cal, bacia: cal ? "sf" : baciaDe(x.e.rpga), ord: cal ? 99 : ROM.indexOf(numRpga(x.e.rpga || "")) }; grupos.push(porN[n]); }
          porN[n].it.push(x);
        });
        grupos.sort(function (a, b) { var ob = { sf: 0, al: 1, ou: 2 }; return ob[a.bacia] - ob[b.bacia] || b.ord - a.ord || a.n.localeCompare(b.n, "pt-BR"); });
        aviso("Desenhando os gráficos do mês…");
        var tit = function (e) { return [e.c + " - " + e.n.toUpperCase(), ((e.rio || "").toUpperCase() + (e.mun ? "/" + e.mun.toUpperCase() : ""))]; };
        return Promise.all(it.map(function (x) {
          if (!x.s) return null;
          var og = { W: 640, H: 520, dias: 1e7, periodo: true, chuva: o.chuva, refs: true, vazao: o.vazao, fs: 15, titulo: tit(x.e), boletim: true };
          var pv = penSVG(640, 520, "Calibri, Carlito, Arial, sans-serif", true); grafico(pv, x.s, x.e, og);
          x.svg = new TextEncoder().encode(pv.fim("Nível e chuva da estação " + x.e.n + " em " + mesN + " de " + ano));
          return jpgDe(canvasGrafico(x.s, x.e, og), .85).then(function (p) { x.png = p; });
        })).then(function () {
          // mapas no layout do painel, um de cada vez no mesmo mapa fora da tela
          var ini = ym + "-01", noBol = {}; it.forEach(function (x) { noBol[x.e.c] = 1; });
          var off = mapaOff(1120, 1000, null), cad = Promise.resolve(), nG = grupos.length;
          if (o.mapas) grupos.forEach(function (g, gi) {
            var f = g.calha ? CAMS.regioes_hidro && CAMS.regioes_hidro.f.filter(function (z2) { return /Francisco/.test(z2.n); })[0] : CAMS.rpga && CAMS.rpga.f.filter(function (z2) { return z2.n === g.n; })[0];
            if (!f) return;
            var fig = function (campo) { return figuraOff(off, { f: f, lst: g.it, ini: ini, todos: EST.filter(function (e) { return (g.calha ? calhaSF(e) : e.rpga === g.n && !calhaSF(e)) && !noBol[e.c]; }), campo: campo, rot: true, logo: logo, titulo: g.n, sub: (campo === "sMin" ? "Nível mínimo mensal" : "Nível máximo mensal") + " · " + mesN + " de " + ano }).then(pngR); };
            cad = cad.then(function () { aviso("Desenhando os mapas das RPGA (" + (gi + 1) + " de " + nG + ")…"); return fig("sMin"); })
              .then(function (a) { g.mapas = [a]; return fig("sMax"); }).then(function (b) { g.mapas.push(b); });
          });
          return cad.then(function () {
            aviso("Desenhando o mapa da rede de monitoramento…");
            return figuraOff(off, { loc: true, lst: it, ini: ini, todos: EST.filter(function (e) { return !noBol[e.c]; }), logo: logo, titulo: "Rede de monitoramento dos rios da Bahia", sub: "Localização das estações · " + mesN + " de " + ano }).then(pngR);
          }).then(function (mg) { off.fim(); return mg; }, function (er) { off.fim(); throw er; });
        }).then(function (mapaGeral) { aviso("Montando o documento…"); return docMensal(D, grupos, it, mapaGeral, capa, qr); });
      });

    // capa: arte do modelo com o mês e o ano escritos na faixa azul de baixo
    function capaP() {
      return fetch(CAPA).then(function (r) { if (!r.ok) throw new Error("capa"); return r.blob(); }).then(function (b) { return createImageBitmap(b); }).then(function (bm) {
        var cv = document.createElement("canvas"); cv.width = bm.width; cv.height = bm.height;
        var g = cv.getContext("2d"), k = bm.width / 2068, t = mesN.toUpperCase() + " – " + ano, fs = Math.round(92 * k);
        g.drawImage(bm, 0, 0);
        g.fillStyle = "#ffffff"; g.textAlign = "center"; g.textBaseline = "middle";
        do { g.font = "bold " + fs + "px Calibri, Carlito, Arial, sans-serif"; fs -= 2; } while (g.measureText(t).width > 1600 * k && fs > 20);
        g.fillText(t, 1034 * k, 2661 * k);
        var c2 = document.createElement("canvas"); c2.width = 1240; c2.height = Math.round(1240 * cv.height / cv.width);   // arquivo mais leve
        c2.getContext("2d").drawImage(cv, 0, 0, c2.width, c2.height);
        return pngR(c2);
      }).catch(function () { return null; });
    }

    function docMensal(D, grupos, it, mapaGeral, capa, qr) {
      var P = D.Paragraph, T = D.TextRun, A = D.AlignmentType, FONTE = "Calibri", LARG = 9638;
      var txt = function (s, op) { return new T(L.extend({ text: String(s), font: FONTE, size: 22 }, op || {})); };
      var par = function (s, op, pop) { return new P(L.extend({ alignment: A.JUSTIFIED, spacing: { after: 140, line: 300 }, children: [].concat(s).map(function (x) { return typeof x === "string" ? txt(x, op) : x; }) }, pop || {})); };
      var amarelo = function (s) { return new P({ alignment: A.JUSTIFIED, spacing: { after: 140, line: 300 }, children: [txt(s, { highlight: "yellow", italics: true })] }); };
      var h = function (n, s) { return new P({ heading: [D.HeadingLevel.HEADING_1, D.HeadingLevel.HEADING_2, D.HeadingLevel.HEADING_3][n - 1], keepNext: true, children: [txt(s)] }); };
      var nfig = 0, ntab = 0;
      var leg = function (s) { return new P({ alignment: A.CENTER, keepLines: true, spacing: { before: 60, after: 200 }, children: [txt(s, { bold: true, size: 20 })] }); };
      var legAcima = function (s) { return new P({ alignment: A.CENTER, keepNext: true, spacing: { before: 120, after: 60 }, children: [txt(s, { bold: true, size: 20 })] }); };
      var linha = function (cor, sz) { return { style: D.BorderStyle.SINGLE, size: sz || 4, color: cor || "000000" }; };
      var nada = { style: D.BorderStyle.NONE, size: 0, color: "FFFFFF" };
      var todas = function (b) { return { top: b, bottom: b, left: b, right: b }; };
      var cel = function (c, op) {
        op = op || {};
        var filhos = [].concat(c).map(function (x) { return x instanceof P || x instanceof D.Table ? x : new P({ alignment: op.al || A.CENTER, keepNext: !!op.kn, children: [txt(x == null ? "-" : x, { size: op.sz || 17, bold: !!op.b, color: op.cor })] }); });
        var cc = { borders: op.bordas || todas(linha("000000", 4)), verticalAlign: D.VerticalAlign.CENTER, margins: op.m || { top: 30, bottom: 30, left: 40, right: 40 }, children: filhos };
        if (op.fundo) cc.shading = { fill: op.fundo, type: D.ShadingType.CLEAR, color: "auto" };
        if (op.span) cc.columnSpan = op.span;
        if (op.w) cc.width = { size: op.w, type: D.WidthType.DXA };
        return new D.TableCell(cc);
      };
      var tabela = function (rows, cw) { return new D.Table({ rows: rows, width: { size: LARG, type: D.WidthType.DXA }, columnWidths: cw, layout: D.TableLayoutType.FIXED }); };
      var img = function (dados, w, hh, svg, alt) {
        var tp = dados[0] === 0xFF ? "jpg" : "png", at = alt ? { altText: { name: alt[0], title: alt[0], description: alt[1] } } : {};
        return new P({ alignment: A.CENTER, children: [svg ? new D.ImageRun(L.extend({ type: "svg", data: svg, fallback: { type: tp, data: dados }, transformation: { width: w, height: hh } }, at)) : new D.ImageRun(L.extend({ type: tp, data: dados, transformation: { width: w, height: hh } }, at))] });
      };
      var vago = function (s, hh) { return cel(new P({ alignment: A.CENTER, spacing: { before: hh || 600, after: hh || 600 }, children: [txt(s, { italics: true, size: 18, color: "7F7F7F", highlight: "yellow" })] }), { bordas: todas(linha("BFBFBF", 4)) }); };
      var mesSeg = function (k) { var i = (mesI + k) % 12; return { n: MESN[i], a: ano + Math.floor((mesI + k) / 12) }; };
      var m1 = mesSeg(1), m2 = mesSeg(2), m3 = mesSeg(3), mAnt = MESN[(mesI + 11) % 12];
      var sigla = (m1.n[0] + m2.n[0] + m3.n[0]).toUpperCase();
      var triTxt = m1.a === m3.a ? (m1.n + ", " + m2.n + " e " + m3.n + "/" + m3.a) : m2.a === m1.a ? (m1.n + " e " + m2.n + "/" + m1.a + " e " + m3.n + "/" + m3.a) : (m1.n + "/" + m1.a + ", " + m2.n + " e " + m3.n + "/" + m3.a);
      var aa = String(ano).slice(2), num = o.num || "___/" + ano, f = [];

      // ---- capa: instituições e equipe (texto do modelo; ajuste quando mudar)
      if (o.capa) {
        [["SEMA - Secretaria do Meio Ambiente", "Secretário do Meio Ambiente", "Eduardo Mendonça Sodré Martins"],
          ["INEMA - Instituto do Meio Ambiente e Recursos Hídricos", "Diretoria-Geral – DIREG", "Eduardo Farias Topázio"],
          ["Diretoria de Recursos Hídricos e Monitoramento Ambiental – DIRAM", "Welton Luiz Costa Rocha"],
          ["Coordenação de Estudos de Clima e Projetos Especiais – COCEP", "Aldírio Diego Lima de Almeida"]].forEach(function (b, i) {
          b.forEach(function (t, j) { f.push(new P({ alignment: A.CENTER, spacing: { before: i && !j ? 280 : 0, after: 20 }, children: [txt(t, { size: 24, bold: !j })] })); });
        });
        f.push(new P({ alignment: A.CENTER, spacing: { before: 560, after: 200 }, children: [txt("Equipe Técnica", { size: 24, bold: true })] }));
        ["ADMA TANAJURA ELBACHA – Especialista em Meio Ambiente e Recursos Hídricos, Enga Civil e Sanitarista.", "HENRIQUE MENDONÇA – Meteorologista.",
          "JEANE MACEDO DE JESUS BARBOSA – Técnica em Meio Ambiente e Recursos Hídricos, Administradora.", "JORGE ROSA DOS SANTOS – Engenheiro Sanitarista e Ambiental.",
          "MARYFRANCE CASSIA SANTOS DINIZ – Especialista em Meio Ambiente e Recursos Hídricos, Meteorologista.", "RAIANE ALVES NASCIMENTO – Apoio Administrativo.",
          "ROSANE FERREIRA DE AQUINO – Especialista em Meio Ambiente e Recursos Hídricos, Enga Sanitarista.", "THIAGO DA SILVA BARROS – Meteorologista."
        ].forEach(function (t) { f.push(new P({ alignment: A.CENTER, spacing: { after: 60 }, children: [txt(t, { size: 20, bold: true })] })); });
        f.push(new P({ pageBreakBefore: true, children: [] }));
      }
      f.push(new P({ alignment: A.RIGHT, spacing: { after: 20 }, children: [txt("Boletim Mensal nº " + num + " – " + mesC + " de " + ano, { size: 24, bold: true })] }));
      f.push(new P({ alignment: A.RIGHT, spacing: { after: 240 }, children: [txt(o.resp || "SALA DE SITUAÇÃO/DIRAM/INEMA/ANA", { size: 24, bold: true })] }));
      // ---- resumo do mês (página de abertura), situação por RPGA, acesso aos dados e sumário
      var GMIN = ["seca", "emergencia", "alerta", "atencao", "normal", "semref", "semdado"];
      var piorDe = function (lst, campo) { var ordem = campo === "sMin" ? GMIN : ORD; return lst.map(function (x) { return x.st[campo]; }).sort(function (a, b) { return ordem.indexOf(a) - ordem.indexOf(b); })[0]; };
      var cardsDe = function (campo) {
        var c = {}; it.forEach(function (x) { c[x.st[campo]] = (c[x.st[campo]] || 0) + 1; });
        return cartoes(D, ["emergencia", "alerta", "atencao", "normal", "seca"].map(function (k) { return { n: c[k] || 0, r: SIMB[k] + ES + SIT[k].k, f: SIT[k].f, t: txtSit(k) }; })
          .concat([{ n: (c.semref || 0) + (c.semdado || 0), r: "Sem dados / sem ref.", f: "D9D9D9", t: "1A1A1A" }]), LARG, FONTE);
      };
      var dm = function (t) { return t ? t.slice(8, 10) + "/" + t.slice(5, 7) : "\u2013"; };
      var nomeX = function (x) { return x.e.n + (x.e.rio ? " (" + x.e.rio + ")" : ""); };
      var sub2 = function (t) { return new P({ keepNext: true, spacing: { before: 160, after: 60 }, children: [txt(t, { bold: true, size: 22, color: "1F3864" })] }); };
      f.push(h(1, "RESUMO DO MÊS"));
      f.push(par(it.length + " estações neste boletim. Situação das cotas máxima e mínima registradas em " + mesN + " de " + ano + ":", { size: 20, color: "404040" }));
      f.push(sub2("Cota máxima do mês (risco de inundação)"));
      f.push(cardsDe("sMax"));
      f.push(sub2("Cota mínima do mês (risco de estiagem)"));
      f.push(cardsDe("sMin"));
      f.push(sub2("Destaques"));
      var dst = [];
      it.filter(function (x) { return ["emergencia", "alerta", "atencao"].indexOf(x.st.sMax) >= 0; }).sort(function (a, b) { return GRAV[a.st.sMax] - GRAV[b.st.sMax] || b.st.max - a.st.max; }).forEach(function (x) {
        dst.push([SIMB[x.st.sMax] + ES + nomeX(x) + ": ", "máxima de " + nb(x.st.max, 0) + " cm em " + dm(x.st.tMax) + ", " + CLM[x.st.sMax].toLowerCase() + (x.st.dAte ? "; " + x.st.dAte + (x.st.dAte > 1 ? " dias" : " dia") + " na cota de atenção ou acima." : ".")]);
      });
      var secas = it.filter(function (x) { return x.st.sMin === "seca"; }).sort(function (a, b) { return (b.st.dEst || 0) - (a.st.dEst || 0); });
      secas.slice(0, 8).forEach(function (x) { dst.push([SIMB.seca + ES + nomeX(x) + ": ", (x.st.dEst || 0) + (x.st.dEst === 1 ? " dia" : " dias") + " abaixo da cota de estiagem; mínima de " + nb(x.st.min, 0) + " cm em " + dm(x.st.tMin) + "."]); });
      if (secas.length > 8) dst.push(["", "e mais " + (secas.length - 8) + " estações abaixo da cota de estiagem em algum momento do mês (ver as tabelas por bacia e RPGA)."]);
      if (!dst.length) dst.push(["", "Nenhuma estação atingiu a cota de atenção ou ficou abaixo da cota de estiagem no mês."]);
      var ch3 = it.filter(function (x) { return x.st.ch != null; }).sort(function (a, b) { return b.st.ch - a.st.ch; }).slice(0, 3);
      if (ch3.length) dst.push(["Maiores chuvas do mês: ", ch3.map(function (x) { return x.e.n + " " + nb(x.st.ch, 0) + " mm" + (x.st.parcial ? "*" : ""); }).join("; ") + (ch3.some(function (x) { return x.st.parcial; }) ? " (* parcial)." : ".")]);
      var semM = it.filter(function (x) { return x.st.min == null; });
      if (semM.length) dst.push(["Sem medições no mês: ", semM.map(function (x) { return x.e.n; }).join(", ") + "."]);
      dst.forEach(function (d) { f.push(new P({ bullet: { level: 0 }, spacing: { after: 50 }, children: [txt(d[0], { bold: true, size: 20 }), txt(d[1], { size: 20 })] })); });
      var LNm = linha("D0D5DD", 4), horM = { top: LNm, bottom: LNm, left: nada, right: nada };
      var rhM = function (t2) { return cel(t2, { b: true, sz: 16, fundo: "1F3864", cor: "FFFFFF", bordas: horM, kn: true }); };
      var rrM = [new D.TableRow({ tableHeader: true, cantSplit: true, children: [rhM("BACIAS"), rhM("RPGA (clique para ir à seção)"), rhM("PIOR MÍNIMA"), rhM("PIOR MÁXIMA"), rhM("ESTAÇÕES")] })];
      var nBm = {}; grupos.forEach(function (g) { nBm[g.bacia] = (nBm[g.bacia] || 0) + 1; });
      grupos.forEach(function (g, gi) {
        var cbM = gi === 0 || grupos[gi - 1].bacia !== g.bacia ? [new D.TableCell({ rowSpan: nBm[g.bacia], verticalAlign: D.VerticalAlign.CENTER, shading: { fill: "DBE5F1", type: D.ShadingType.CLEAR, color: "auto" },
          borders: todas(linha("FFFFFF", 8)), margins: { top: 30, bottom: 30, left: 60, right: 60 }, children: [new P({ alignment: A.CENTER, children: [txt(BACIA_N[g.bacia], { size: 17, bold: true, color: "1F3864" })] })] })] : [];
        var pm = piorDe(g.it, "sMin"), px2 = piorDe(g.it, "sMax"), z = gi % 2 ? "F7F9FB" : undefined, nr = numRpga(g.n);
        var sc = function (k2) { return cel(SIMB[k2] + ES + (k2 === "semdado" ? "Sem dados" : SIT[k2].k), { sz: 17, b: true, fundo: SIT[k2].f !== "FFFFFF" ? SIT[k2].f : z, cor: txtSit(k2), bordas: horM }); };
        rrM.push(new D.TableRow({ cantSplit: true, children: cbM.concat([cel(new P({ children: [new D.InternalHyperlink({ anchor: "rpga" + gi, children: [txt((nr ? nr + " – " : "") + g.n.replace(/^RPGA d[aeo]s?\s+/i, ""), { size: 18, color: "0563C1", underline: {} })] })] }), { bordas: horM, fundo: z, m: { top: 30, bottom: 30, left: 80, right: 40 } }),
          sc(pm), sc(px2), cel(String(g.it.length), { sz: 17, bordas: horM, fundo: z })]) }));
      });
      f.push(sub2("Situação"));
      f.push(tabela(rrM, [1500, 3900, 1500, 1500, LARG - 8400]));
      f.push(new P({ spacing: { after: 120 }, children: [] }));
      f.push(blocoAcesso(D, qr, LARG, FONTE, "A planilha (CSV) com os números deste boletim é baixada junto com este arquivo."));
      f.push(new P({ pageBreakBefore: true, spacing: { after: 120 }, children: [txt("SUMÁRIO", { bold: true, size: 26, color: "1F3864" })] }));
      f.push(new D.TableOfContents("Sumário", { hyperlink: true, headingStyleRange: "1-4" }));
      f.push(new P({ spacing: { before: 120 }, children: [txt("(Se o sumário aparecer vazio, clique nele com o botão direito e escolha \u201cAtualizar campo\u201d.)", { size: 16, italics: true, color: "7F7F7F" })] }));
      f.push(new P({ pageBreakBefore: true, children: [] }));
      // ---- 1. introdução
      f.push(h(1, "1. INTRODUÇÃO"));
      f.push(par("A Sala de Situação foi inaugurada em dezembro de 2012 nas dependências do Instituto do Meio Ambiente e Recursos Hídricos (INEMA), no âmbito de um acordo de cooperação técnica entre este Instituto e a ANA, sendo operacionalizada pela Coordenação de Estudos de Clima e Projetos Especiais (COCEP)."));
      f.push(par("Um dos objetivos da Sala de Situação é elaborar avisos meteorológicos e hidrológicos para auxiliar os órgãos de Proteção e Defesa Civil, responsáveis pelas ações de prevenção e mitigação dos efeitos causados pelos eventos críticos, como secas e inundações, o que é realizado através da emissão de boletins diários e mensais, assim como, pelos avisos de atenção, alerta e emergência."));
      f.push(par("Desta forma, o Boletim Hidrometeorológico Mensal visa apresentar uma análise das condições climáticas e hidrológicas verificadas no mês vigente, para as principais estações instaladas no Estado da Bahia, com a finalidade de obter uma tendência do comportamento das chuvas e variação do nível dos rios e assim entender os eventos de enchentes e secas para futuras análises. Publicação no endereço eletrônico: https://www.ba.gov.br/inema/tempo-e-clima/sala-de-situacao."));
      // ---- 2. chuvas
      f.push(h(1, "2. COMPORTAMENTO DAS CHUVAS OCORRIDAS EM " + mesN.toUpperCase() + " DE " + ano));
      nfig++;
      f.push(tabela([new D.TableRow({ children: [vago("(A) Inserir mapa da climatologia (1991-2020)"), vago("(B) Inserir mapa da chuva observada"), vago("(C) Inserir mapa da anomalia")] })], [LARG / 3, LARG / 3, LARG / 3]));
      f.push(leg("Figura " + nfig + " - (A) Climatologia (1991-2020); (B) Chuva observada em " + mesN + " de " + ano + "; (C) Anomalia de chuva"));
      f.push(amarelo("[Descrever a climatologia do mês (Figura 1A), os maiores acumulados observados (Figura 1B) e as áreas acima e abaixo da média (Figura 1C).]"));
      var chs = it.filter(function (x) { return x.st.ch != null; }).sort(function (a, b) { return b.st.ch - a.st.ch; }).slice(0, 5);
      if (chs.length) f.push(amarelo("[Apoio – maiores acumulados do mês nas estações fluviométricas telemétricas deste boletim: " + chs.map(function (x) { return x.e.n + " (" + (x.e.mun || "") + "), " + nb(x.st.ch, 1) + " mm" + (x.st.parcial ? "*" : ""); }).join("; ") + ". * acumulado parcial.]"));
      // ---- 3. tendência climática
      f.push(h(1, "3. TENDÊNCIA CLIMÁTICA PARA O TRIMESTRE " + triTxt.toUpperCase() + " (" + sigla + ")"));
      f.push(par("Mensalmente, as instituições estaduais do Nordeste Brasileiro (NEB) realizam a Reunião Climática do NEB, com o objetivo de elaborar a previsão climática sazonal para o trimestre seguinte na região Nordeste do Brasil. Participam do encontro os Centros Estaduais de Meteorologia da região, incluindo: UEMA/MA, SEMARH/PI, FUNCEME/CE, EMPARN/RN, AESA/PB, APAC/PE, SPDEN/SEMARH/AL, SEMAC/SE e INEMA/BA."));
      f.push(amarelo("[Descrever a previsão climática de precipitação para " + triTxt + " (Figura " + (nfig + 1) + ") e a contribuição do trimestre para o total anual (Figura " + (nfig + 2) + ").]"));
      f.push(tabela([new D.TableRow({ children: [vago("Inserir mapa da previsão climática " + sigla), vago("Inserir mapa da contribuição percentual do trimestre")] }),
        new D.TableRow({ children: [cel("Figura " + (nfig + 1) + " - Previsão climática para o trimestre " + sigla + " para a Bahia", { b: true, sz: 18, bordas: todas(nada) }), cel("Figura " + (nfig + 2) + " - Contribuição percentual do trimestre " + sigla + " no total anual", { b: true, sz: 18, bordas: todas(nada) })] })], [LARG / 2, LARG / 2]));
      nfig += 2;
      f.push(amarelo("[Descrever as condições oceânicas (Pacífico e Atlântico) e a previsão de temperatura para o trimestre.]"));
      // ---- 4. rios
      f.push(h(1, "4. COMPORTAMENTO DOS RIOS"));
      f.push(h(2, "4.1 REDE DE MONITORAMENTO DOS RIOS"));
      nfig++;
      f.push(par("A rede de monitoramento de alerta adotada pela Sala de Situação é composta por estações equipadas com Plataformas de Coleta de Dados (PCD`s) que transmitem os dados de chuva e nível (cotas), via satélite a cada hora. Estas estações são operadas pela ANA/SGB (RHN), Setor Elétrico (RES. ANA/ANEEL N. 03/2010), e Inema (RHN e açudes do semiárido). Os dados estão disponibilizados nos seguintes Sistemas: HIDRO – Telemetria (https://www.snirh.gov.br/hidrotelemetria), operado pela Agência Nacional de Águas e Saneamento Básico – ANA e SEIA Monitoramento (http://monitoramento.seia.ba.gov.br/login.xhtml) operado pelo Inema. A Figura " + nfig + " apresenta a localização das estações que compõem a rede de monitoramento dos rios no estado da Bahia."));
      f.push(img(mapaGeral.p, 430, Math.round(430 * mapaGeral.r)));
      f.push(leg("Figura " + nfig + " – Localização das estações hidrológicas da rede de monitoramento dos rios" + (CAMS.regioes_hidro ? ", com o contorno da Bacia do Rio São Francisco (laranja) e das Bacias do Atlântico, Trecho Leste (verde)" : "")));
      f.push(h(2, "4.2 COTAS DE REFERÊNCIA"));
      ntab++;
      f.push(par("As cotas de referência dos níveis d’água nos rios monitorados são classificadas conforme o risco potencial de inundação ou de estiagem. Os valores das referências para a Calha do São Francisco são as definidas pela SGB no sistema SACE/São Francisco (https://sace.sgb.gov.br/index_bacias_monitoradas.php?getbacia=bsaofrancisco). Para as estações Usina Altamira e Ferradas foram obtidas no Estudo de cota de referência de inundações contratado pelo INEMA, e para as demais estações foram determinados com as séries históricas de vazões consistidas até o ano de 2023 para a bacia 5 e até 1996 para bacia 4, disponíveis no Hidro Webservice (ANA), sendo Q10 (Atenção), Q05 (Alerta) e para estiagem a Q90, fazendo a conversão em cota (h) utilizando a curva-chave atualizada da estação. As cotas não estão definidas para todas as estações. A Tabela " + ntab + " apresenta as classificações utilizadas, com seus respectivos significados e códigos de cor."));
      f.push(legAcima("Tabela " + ntab + " - Classificação dos Níveis dos Rios Monitorados e seus Significados"));
      var CLT = [["emergencia", "O nível da enchente que pode causar danos e prejuízos, comprometendo parcialmente a capacidade de resposta do poder público do ente atingido."],
        ["alerta", "Caracteriza o nível de enchente, a partir do qual, é necessário dar início às ações de resposta ao desastre (emitir avisos, evacuar a população etc.). A Cota de Alerta, também denominada de Cota de Ação foi estabelecida de modo a compatibilizar a programação de ações iniciais de Defesa Civil com o tempo de resposta da bacia hidrográfica durante eventos de cheia."],
        ["atencao", "Representa o primeiro estágio do processo de gerenciamento do evento, o qual caracteriza o início do evento de cheia, momento quando o rio passa a escoar vazões com níveis acima daqueles normalmente observados, exigindo maior atenção das equipes responsáveis pelo monitoramento dos níveis e manutenção das estações telemétricas."],
        ["normal", "Níveis dentro da faixa de normalidade para o período, com valores acima da cota de estiagem e abaixo da cota de atenção."],
        ["seca", "Níveis muito baixos, com risco de escassez hídrica e impacto no abastecimento, foi adotada a cota correspondente à Q90 (vazão de permanência de 90%), convertida pela curva-chave da estação."],
        ["semref", "Sem dado de referência"]];
      f.push(tabela([new D.TableRow({ tableHeader: true, children: [cel("CLASSIFICAÇÃO", { b: true, sz: 18, fundo: "D9D9D9" }), cel("DESCRIÇÃO / SIGNIFICADO", { b: true, sz: 18, fundo: "D9D9D9" })] })].concat(CLT.map(function (x) {
        var fd = x[0] === "semref" ? "808080" : SIT[x[0]].f;
        return new D.TableRow({ cantSplit: true, children: [cel(CLM[x[0]], { b: true, sz: 18, fundo: fd, cor: x[0] === "emergencia" || x[0] === "semref" ? "FFFFFF" : "000000" }), cel(x[1], { sz: 18, al: A.JUSTIFIED })] });
      })), [2600, LARG - 2600]));
      // ---- 4.3 resultados
      f.push(h(2, "4.3 RESULTADOS DO COMPORTAMENTO MENSAL DOS NÍVEIS - " + mesN.toUpperCase() + " " + ano));
      var conta = function (campo) { var c = {}; it.forEach(function (x) { c[x.st[campo]] = (c[x.st[campo]] || 0) + 1; }); return ORD.filter(function (k) { return c[k]; }).map(function (k) { return c[k] + " " + CLM[k].toLowerCase(); }).join(", "); };
      f.push(amarelo("[Análise geral do mês. Apoio: das " + it.length + " estações, as cotas mínimas mensais ficaram assim: " + conta("sMin") + "; e as máximas: " + conta("sMax") + ".]"));
      f.push(par("Os mapas referentes à Cota Máxima Mensal e à Cota Mínima Mensal revelam a distribuição espacial das áreas em que os rios monitorados atingiram seus maiores e menores volumes ao longo do mês de " + mesN + "."));
      f.push(par("A seguir, apresenta-se a análise da variação do nível da água nos rios monitorados e da precipitação observada em cada uma das Regiões de Planejamento e Gestão das Águas - RPGAs, além de informações adicionais sobre as estações hidrológicas utilizadas."));
      var CW = [760, 1250, 1400, 600, 600, 600, 600, 800, 860, 860, 654, LARG - 8984];
      var LNt = linha("D0D5DD", 4), horT = { top: LNt, bottom: LNt, left: nada, right: nada };
      var hc = function (t2) { return cel(t2, { b: true, sz: 14, fundo: "1F3864", cor: "FFFFFF", kn: true, bordas: horT }); };
      var nota = "Nota: cotas de referência – " + (REFINFO.fonte || "Sala de Situação/INEMA") + ". Mínimas e máximas a partir das leituras horárias da telemetria da ANA (dados brutos, sem consistência), com a data de ocorrência. Dias: dias do mês com alguma leitura abaixo da cota de estiagem ou na cota de atenção (ou de alerta, quando não há a de atenção) ou acima. * Acumulado parcial (menos de 90% das horas com dado de chuva). † Parte do mês só com a cota diária do histórico. O código da estação abre a estação no painel.";
      var l2m = function (a, b, op) { op = op || {}; var r2 = [new P({ alignment: A.CENTER, children: [txt(a, { size: 16, bold: !!op.b, color: op.cor })] })]; if (b) r2.push(new P({ alignment: A.CENTER, children: [txt(b, { size: 13, color: op.cor2 || op.cor || "595959" })] })); return r2; };
      grupos.forEach(function (g, gi) {
        var nr = numRpga(g.n), nomeR = g.n.replace(/^RPGA d[aeo]s?\s+/i, "");
        var novaBm = gi === 0 || grupos[gi - 1].bacia !== g.bacia;
        if (novaBm) f.push(new P({ heading: D.HeadingLevel.HEADING_3, pageBreakBefore: gi > 0, keepNext: true, children: [txt(BACIA_N[g.bacia].toUpperCase())] }));
        // RPGA seguem na mesma página (só a bacia abre página nova): quebrar a cada RPGA deixava páginas quase vazias;
        // título, texto e tabela ficam juntos ("manter com o próximo")
        f.push(new P({ heading: D.HeadingLevel.HEADING_4, keepNext: true, spacing: { before: novaBm ? 120 : 360, after: 120 }, children: [new D.Bookmark({ id: "rpga" + gi, children: [txt((nr && !g.calha ? nr + " - " : "") + nomeR)] })] }));
        var fA = nfig + 1, fB = nfig + 2, tb = ++ntab; nfig += 2;
        f.push(par((g.calha ? "Nas estações da calha do Rio São Francisco, " : "Na " + g.n + (g.bacia === "sf" ? " (fora da calha do Rio São Francisco)" : "") + ", ") + fraseRpga(g.it, "sMin") + ". Já em relação às cotas máximas, " + fraseRpga(g.it, "sMax") + " (Figura " + fA + "). A Figura " + fB + " apresenta o comportamento das estações ao longo do mês de " + mesN + " de " + ano + " e as suas cotas de referência.", undefined, { keepNext: true }));
        f.push(new P({ alignment: A.JUSTIFIED, keepNext: true, spacing: { after: 140, line: 300 }, children: [txt("[Complementar: picos, eventos de chuva e observações sobre as estações " + (g.calha ? "da calha do Rio São Francisco" : "desta RPGA") + ".]", { highlight: "yellow", italics: true })] }));
        f.push(legAcima("Tabela " + tb + " - Resultados dos níveis mínimos e máximos registrados no mês de " + mesN + "/" + aa));
        var rows = [new D.TableRow({ tableHeader: true, cantSplit: true, children: ["Código", "Estação", "Rio / Município", "Emergência (cm)", "Alerta (cm)", "Atenção (cm)", "Estiagem (cm)", "Chuva no mês (mm)", "Cota mínima (cm)", "Cota máxima (cm)", "Dias abaixo da estiagem", "Dias na atenção ou acima"].map(hc) })];
        g.it.slice().sort(function (a, b) { return a.e.c.localeCompare(b.e.c); }).forEach(function (x, i) {   // código crescente = sentido do rio
          var e = x.e, rf = REF[e.c] || {}, z = i % 2 ? "F7F9FB" : undefined, v = function (k2) { return cel(rf[k2] == null ? "-" : nb(rf[k2], 0), { sz: 16, bordas: horT, fundo: z }); };
          var cc = function (val, k2, t) { var fd = k2 && SIT[k2] && SIT[k2].f !== "FFFFFF" && k2 !== "semdado" ? SIT[k2].f : z;
            return cel(val == null ? "-" : l2m(nb(val, 1) + (x.st.diario ? "†" : ""), SIMB[k2] + ES + dm(t), { b: true, cor: txtSit(k2) }), { bordas: horT, fundo: fd }); };
          var dias = function (n, ruim) { return cel(n == null ? "-" : String(n), { sz: 16, b: !!(n && ruim), cor: n && ruim ? "C00000" : undefined, bordas: horT, fundo: z }); };
          rows.push(new D.TableRow({ cantSplit: true, children: [
            cel(new P({ alignment: A.CENTER, children: [new D.ExternalHyperlink({ link: linkEst(e.c), children: [txt(e.c, { size: 15, color: "0563C1", underline: {} })] })] }), { bordas: horT, fundo: z }),
            cel(l2m(e.n.toUpperCase(), null, { b: true }), { bordas: horT, fundo: z }), cel(l2m((e.rio || "-").replace(/^Rio /i, "Rio "), e.mun || null), { bordas: horT, fundo: z }),
            v("emergencia"), v("alerta"), v("atencao"), v("estiagem"),
            cel(x.st.ch == null ? "-" : nb(x.st.ch, 1) + (x.st.parcial ? "*" : ""), { sz: 16, bordas: horT, fundo: z }), cc(x.st.min, x.st.sMin, x.st.tMin), cc(x.st.max, x.st.sMax, x.st.tMax),
            dias(x.st.dEst, true), dias(x.st.dAte, true)] }));
        });
        f.push(tabela(rows, CW));
        f.push(new P({ spacing: { before: 40, after: 160 }, children: [txt(nota, { size: 14 })] }));
        var altM = function (campo) { return ["Mapa " + g.n, "Mapa da " + g.n + " com a situação da cota " + (campo === "sMin" ? "mínima" : "máxima") + " do mês em cada estação: " + g.it.map(function (x) { return x.e.n + " – " + CLM[x.st[campo]].toLowerCase(); }).join("; ") + "."]; };
        if (g.mapas) {
          f.push(tabela([new D.TableRow({ cantSplit: true, children: [cel(img(g.mapas[0].p, 318, Math.round(318 * g.mapas[0].r), null, altM("sMin")), { bordas: todas(nada), m: { top: 0, bottom: 0, left: 20, right: 20 } }), cel(img(g.mapas[1].p, 318, Math.round(318 * g.mapas[1].r), null, altM("sMax")), { bordas: todas(nada), m: { top: 0, bottom: 0, left: 20, right: 20 } })] }),
            // legenda única dos dois mapas, fora das figuras
            new D.TableRow({ cantSplit: true, children: [cel(new P({ alignment: A.CENTER, keepLines: true, children: [txt("Situação das estações:  ", { size: 16, bold: true })].concat(
              ["emergencia", "alerta", "atencao", "normal", "seca", "semref"].map(function (k2) { return [new T({ text: k2 === "semdado" ? "○" : "●", font: FONTE, size: 22, color: k2 === "semdado" ? "3E4A56" : SIT[k2].c.slice(1).toUpperCase() }), txt(" " + CLM[k2] + "   ", { size: 16 })]; }).reduce(function (a, b) { return a.concat(b); }, [])) }),
              { span: 2, bordas: { top: nada, bottom: linha("D0D5DD", 4), left: nada, right: nada }, m: { top: 40, bottom: 60, left: 40, right: 40 } })] })], [LARG / 2, LARG / 2]));
        } else f.push(tabela([new D.TableRow({ children: [vago("Inserir mapa – Nível Mínimo Mensal"), vago("Inserir mapa – Nível Máximo Mensal")] })], [LARG / 2, LARG / 2]));
        f.push(leg("Figura " + fA + " – Situação do nível " + (g.calha ? "nas estações da calha do Rio São Francisco" : "na " + g.n) + " ao longo do mês de " + mesN + " de " + ano + "."));
        // gráficos dois a dois, só das estações com medição; as demais vão numa linha de texto
        var comD = g.it.filter(function (x) { return x.png && x.st.min != null; }), semDg = g.it.filter(function (x) { return !(x.png && x.st.min != null); });
        if (comD.length) {
          var gl = [new D.TableRow({ tableHeader: true, children: [cel(g.n, { b: true, sz: 20, span: 2, fundo: "DBE5F1", kn: true, bordas: horT })] })], par2 = [];
          var cg = function (x, span) {
            var alt = ["Gráfico " + x.e.c, "Nível e chuva horária em " + x.e.n + " em " + mesN + " de " + ano + ": mínima de " + nb(x.st.min, 0) + " cm em " + dm(x.st.tMin) + " e máxima de " + nb(x.st.max, 0) + " cm em " + dm(x.st.tMax) + (x.st.ch != null ? "; chuva de " + nb(x.st.ch, 1) + " mm no mês" : "") + "."];
            return cel(img(x.png, 300, 244, x.svg, alt), { span: span ? 2 : undefined, bordas: todas(linha("D0D5DD", 4)), m: { top: 60, bottom: 60, left: 40, right: 40 } });
          };
          comD.forEach(function (x) { par2.push(x); if (par2.length === 2) { gl.push(new D.TableRow({ cantSplit: true, children: [cg(par2[0]), cg(par2[1])] })); par2 = []; } });
          if (par2.length) gl.push(new D.TableRow({ cantSplit: true, children: [cg(par2[0], true)] }));
          f.push(tabela(gl, [LARG / 2, LARG / 2]));
        }
        if (semDg.length) f.push(new P({ alignment: A.CENTER, spacing: { before: 80 }, children: [txt("Sem medições de nível no mês: " + semDg.map(function (x) { return x.e.c + " – " + x.e.n; }).join("; ") + ".", { italics: true, size: 18, color: "52606D" })] }));
        f.push(leg("Figura " + fB + " – Gráficos com o comportamento do nível " + (g.calha ? "nas estações da calha do Rio São Francisco" : "na " + g.n) + " ao longo do mês de " + mesN + " de " + ano + "."));
      });
      // ---- 5. monitor de secas
      nfig++;
      f.push(new P({ heading: D.HeadingLevel.HEADING_1, pageBreakBefore: true, keepNext: true, children: [txt("5. MONITOR DE SECAS")] }));
      f.push(par("O Monitor de Secas é uma iniciativa com o objetivo de acompanhar regularmente a situação da seca no Brasil, cujos resultados consolidados são divulgados por meio do Mapa do Monitor de Secas. A Bahia, por meio do INEMA, participa ativamente da elaboração e validação das análises que compõem esse monitoramento na região Nordeste."));
      f.push(amarelo("[A Figura " + nfig + " compara as condições de seca na Bahia em " + mAnt + " e " + mesN + " de " + ano + ". Descrever as mudanças de categoria (S0 a S4) e os impactos (C, L, CL).]"));
      f.push(tabela([new D.TableRow({ children: [vago("Inserir mapa do Monitor de Secas – " + mAnt.toUpperCase()), vago("Inserir mapa do Monitor de Secas – " + mesN.toUpperCase())] })], [LARG / 2, LARG / 2]));
      f.push(leg("Figura " + nfig + " – Monitoramento das secas no estado da Bahia referente a " + mAnt + " e " + mesN + " de " + ano));
      [["Maiores informações sobre o monitoramento da seca no Estado, acesse:"], ["Site: https://monitordesecas.ana.gov.br/"], ["E-mail: saladesituacao@inema.ba.gov.br"]].forEach(function (t, i) {
        f.push(new P({ alignment: A.CENTER, spacing: { before: i ? 0 : 240, after: 40 }, children: [txt(t[0], { bold: true })] }));
      });

      var cinza = { size: 16, color: "7F7F7F", font: FONTE };
      var cab = new D.Header({ children: [new P({ alignment: A.RIGHT, border: { bottom: { style: D.BorderStyle.SINGLE, size: 6, color: "0070C0", space: 4 } }, children: [txt("Boletim Mensal de Monitoramento Hidrometeorológico do Estado da Bahia", { size: 18, italics: true, color: "1F3864" })] })] });
      var rod = new D.Footer({ children: [new P({ alignment: A.RIGHT, children: [new T(L.extend({ text: "Boletim Mensal nº " + num + " – " + mesC + "/" + ano + "   |   " }, cinza)), new T(L.extend({ children: [D.PageNumber.CURRENT] }, cinza))] })] });
      var doc = new D.Document({
        creator: "INEMA – Sala de Situação", title: "Boletim Mensal de Monitoramento Hidrometeorológico – " + mesC + " de " + ano,
        description: "Esqueleto do boletim mensal gerado no painel Rios da Bahia",
        features: { updateFields: true },
        styles: {
          default: { document: { run: { font: FONTE, size: 22, language: { value: "pt-BR" } } } },
          paragraphStyles: [
            { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: FONTE, size: 26, bold: true, color: "1F3864" }, paragraph: { spacing: { before: 360, after: 160 }, keepNext: true } },
            { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: FONTE, size: 24, bold: true, color: "1F3864" }, paragraph: { spacing: { before: 240, after: 120 }, keepNext: true } },
            { id: "Heading3", name: "Heading 3", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: FONTE, size: 24, bold: true, color: "1F3864" }, paragraph: { spacing: { before: 120, after: 120 }, keepNext: true } },
            { id: "Heading4", name: "Heading 4", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: FONTE, size: 24, bold: true, color: "2E74B5" }, paragraph: { spacing: { before: 120, after: 120 }, keepNext: true } }]
        },
        sections: (capa ? [{
          // página da capa: a arte ocupa a folha inteira, atrás do texto, sem cabeçalho nem rodapé
          properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 0, bottom: 0, left: 0, right: 0, header: 0, footer: 0 } } },
          children: [new P({ children: [new D.ImageRun({ type: "jpg", data: capa.p, transformation: { width: 794, height: 1123 },
            floating: { horizontalPosition: { relative: D.HorizontalPositionRelativeFrom.PAGE, offset: 0 }, verticalPosition: { relative: D.VerticalPositionRelativeFrom.PAGE, offset: 0 }, behindDocument: true, allowOverlap: true } })] })]
        }] : []).concat([{
          properties: { titlePage: !!o.capa, page: { size: { width: 11906, height: 16838 }, margin: { top: 1300, bottom: 1100, left: 1134, right: 1134, header: 500, footer: 450 } } },
          headers: { default: cab, first: new D.Header({ children: [new P({ children: [] })] }) },
          footers: { default: rod, first: new D.Footer({ children: [new P({ children: [] })] }) },
          children: f
        }])
      });
      var nomeM = ym.slice(5, 7) + " - " + ym.slice(0, 4) + " - Monitoramento Mensal";
      var lm = [["codigo", "estacao", "rio", "municipio", "bacia", "rpga", "cota_min_cm", "data_min", "situacao_min", "cota_max_cm", "data_max", "situacao_max", "dias_abaixo_estiagem", "dias_atencao_ou_acima",
        "chuva_mes_mm", "chuva_parcial", "cota_estiagem_cm", "cota_atencao_cm", "cota_alerta_cm", "cota_emergencia_cm", "painel"]];
      it.forEach(function (x) { var e = x.e, rf = REF[e.c] || {};
        lm.push([e.c, e.n, e.rio, e.mun, BACIA_N[calhaSF(e) ? "sf" : baciaDe(e.rpga)] + (calhaSF(e) ? " (calha)" : ""), e.rpga, x.st.min, (x.st.tMin || "").replace("T", " "), CLM[x.st.sMin], x.st.max, (x.st.tMax || "").replace("T", " "), CLM[x.st.sMax], x.st.dEst, x.st.dAte,
          x.st.ch, x.st.ch == null ? "" : x.st.parcial ? "sim" : "nao", rf.estiagem, rf.atencao, rf.alerta, rf.emergencia, linkEst(e.c)]); });
      return D.Packer.toBlob(doc).then(function (b) { baixa(b, nomeM + ".docx"); setTimeout(function () { baixa(csv(lm), nomeM + ".csv"); }, 1200); });
    }
  }
})();
