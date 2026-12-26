/* INEMA — Cadastro Estadual de Usuários de Recursos Hídricos (CEURH): painel de ba.gov.br/inema/ceurh.
   Monta o painel dentro de <div id="inema-ceurh"></div>.
   Dados: ramo dados-ceurh (robô ceurh/gerar_ceurh.py, dados abertos do CNARH 40 da ANA): ceurh/usuarios.json (todos os pontos,
   por colunas) e ceurh/detalhe/NN.json (detalhes da ficha e uso mês a mês; NN = posição % nped, lido só ao abrir a ficha).
   Nomes e CPF/CNPJ já chegam parcialmente ocultos (o robô não publica o documento completo).
   Link direto: ?usuario=<id> (ex.: ?usuario=s1076250) e filtros em ?mun=, ?origem=sub|est|fed, ?fin=<grupo>, ?rio=
   (repetir o parâmetro para marcar mais de um: ?mun=Barreiras&mun=Correntina).
   Teste local: window.INEMA_CEURH_BASE = pasta com ceurh/usuarios.json. */
(function () {
  "use strict";
  var RAIZ = document.getElementById("inema-ceurh");
  if (!RAIZ || RAIZ.getAttribute("data-montado")) return;
  RAIZ.setAttribute("data-montado", "1");
  var REPO = "aldirioalmeida-cpu/previsao-municipios-ba", CDN = "https://cdn.jsdelivr.net/gh/" + REPO;
  var TESTE = window.INEMA_CEURH_BASE || null;
  var CAM = window.INEMA_CEURH_CAMADAS || (CDN + "@main/estacoes/camadas/");
  var RAMO = "dados-ceurh";
  var P = "#inema-ceurh ";

  // ------------------------------------------------------------------ categorias e cores
  // finalidade: 7 matizes na ordem fixa da paleta validada + cinza neutro para "Outras" (nunca cores de nível/alerta)
  var FG = {
    irr: { n: "Irrigação", c: "#257de0" },
    abs: { n: "Abastecimento público", c: "#f47230" },
    hum: { n: "Consumo humano", c: "#00b894" },
    ind: { n: "Indústria e mineração", c: "#f2a600" },
    ani: { n: "Criação animal e aquicultura", c: "#ee7fac" },
    bar: { n: "Barragens e obras hidráulicas", c: "#008a17" },
    esg: { n: "Esgotamento sanitário", c: "#6a4ce2" },
    out: { n: "Outras finalidades", c: "#8a949e" }
  };
  var ORD_FG = ["irr", "abs", "hum", "ind", "ani", "bar", "esg", "out"];
  var ORIG = {
    sub: { n: "Subterrânea (INEMA)", c: "#1b64be", curto: "Poço" },
    est: { n: "Superficial estadual (INEMA)", c: "#6aabf1", curto: "Superficial" },
    fed: { n: "Superficial federal (ANA)", c: "#0e3d7e", curto: "Federal" }
  };
  var ORD_ORIG = ["sub", "est", "fed"];
  var SIT = {
    vig: { n: "Vigente", c: "#0aac23", t: "#fff", d: "ato com validade em curso" },
    pro: { n: "Prorrogado", c: "#0a7d6c", t: "#fff", d: "a data final passou, mas o cadastro da ANA informa validade prorrogada: conta como em vigor" },
    pre: { n: "Outorga preventiva", c: "#7d5bb5", t: "#fff", d: "só reserva a vazão, não dá direito de uso: fica fora dos totais" },
    ven: { n: "Vencido", c: "#f18a59", t: "#17212b", d: "a data final do ato já passou" },
    anu: { n: "Indeferido, revogado ou cancelado", c: "#6b7785", t: "#fff", d: "pedido negado ou ato sem efeito, mesmo com data futura" },
    sd: { n: "Sem validade informada", c: "#dfe5eb", t: "#17212b", d: "o cadastro não traz a data final" }
  };
  var ORD_SIT = ["vig", "pro", "pre", "ven", "anu", "sd"];
  var SEQ = ["#cce3fd", "#84b9f3", "#338ced", "#1b64be", "#0e3d7e"];   // magnitude: um matiz, claro → escuro

  // ------------------------------------------------------------------ estilos
  var CSS =
    "#inema-ceurh{--az:#0b4f8a;--az2:#e8f1fa;--tx:#17212b;--tx2:#52606d;--ln:#dde3ea;--fd:#f4f7fa;--r:14px;font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:var(--tx);font-size:15px;line-height:1.45;max-width:1440px;margin:0 auto}" +
    P + "*{box-sizing:border-box}" + P + ":focus-visible{outline:3px solid #0b2f55!important;outline-offset:2px!important;box-shadow:0 0 0 5px #fff!important}" +
    P + "button{font:inherit;cursor:pointer}" + P + "[hidden]{display:none!important}" + P + "a{color:var(--az)}" +
    P + ".cr-sr{position:absolute!important;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}" +
    P + ".cr-top{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:10px 20px;margin:0 0 12px}" +
    P + "h2{margin:0;color:var(--az);font-size:1.35em;line-height:1.15}" + P + ".cr-sub{font-size:.9em;color:var(--tx2);margin:4px 0 0;max-width:820px}" +
    P + ".cr-at{display:inline-flex;align-items:center;gap:6px;font-size:.86em;color:var(--tx2);background:var(--fd);border:1px solid var(--ln);border-radius:999px;padding:5px 12px}" +
    P + ".cr-at i{width:8px;height:8px;border-radius:50%;background:#2e7d32;display:inline-block;flex:none}" +
    P + ".cr-priv{display:flex;gap:8px;align-items:flex-start;font-size:.86em;color:#33414e;background:#f1f5f9;border:1px solid var(--ln);border-radius:12px;padding:8px 12px;margin:0 0 12px}" +
    P + ".cr-kpis{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px;margin:0 0 12px}" +
    P + ".cr-kpi{background:#fff;border:1px solid var(--ln);border-radius:12px;padding:9px 12px;min-height:70px}" +
    P + ".cr-kpi b{display:block;font-size:1.45em;line-height:1.1;font-variant-numeric:tabular-nums;color:var(--tx)}" + P + ".cr-kpi span{font-size:.84em;color:var(--tx2);display:block;line-height:1.25}" +
    P + ".cr-ctl{display:flex;flex-wrap:wrap;gap:8px 10px;align-items:center;margin:0 0 10px;padding:10px;background:var(--fd);border:1px solid var(--ln);border-radius:var(--r)}" +
    P + ".cr-ctl input," + P + ".cr-ctl select{font:inherit;font-size:.92em;border:1px solid #9aa7b4;border-radius:10px;padding:6px 10px;min-height:38px;background:#fff;color:var(--tx);min-width:0}" +
    P + ".cr-ctl input[type=search]{flex:1 1 280px}" + P + ".cr-ctl select{max-width:250px;flex:0 1 auto}" + P + ".cr-ctl input[type=number]{width:92px}" +
    P + ".cr-lab{font-size:.86em;color:var(--tx2);display:inline-flex;align-items:center;gap:6px}" +
    P + ".cr-seg{display:inline-flex;border:1px solid #9aa7b4;border-radius:10px;overflow:hidden;background:#fff;max-width:100%;flex-wrap:wrap}" +
    P + ".cr-seg button{border:0;background:none;padding:6px 12px;min-height:36px;font-size:.88em;color:var(--tx);white-space:nowrap}" + P + ".cr-seg button+button{border-left:1px solid #c9d2db}" +
    P + ".cr-seg button[aria-pressed=true]{background:var(--az);color:#fff}" +
    P + ".cr-btn{border:1px solid #9aa7b4;background:#fff;color:var(--tx);border-radius:10px;padding:6px 12px;min-height:38px;font-size:.88em;display:inline-flex;align-items:center;gap:6px;text-decoration:none}" +
    P + ".cr-btn:hover{background:var(--fd)}" + P + ".cr-btn.pri{background:var(--az);border-color:var(--az);color:#fff}" +
    P + ".cr-chips{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px;font-size:.86em}" + P + ".cr-chip{display:inline-flex;align-items:center;gap:6px;background:var(--az2);border:1px solid #b9d0e8;border-radius:999px;padding:3px 6px 3px 10px;color:var(--tx)}" +
    P + ".cr-chip button{border:0;background:none;padding:0 4px;min-height:24px;font-weight:700;color:var(--az)}" +
    P + ".cr-chips .g{display:inline-flex;flex-wrap:wrap;align-items:center;gap:4px 6px;margin-right:6px}" + P + ".cr-chips .g>span:first-child{color:var(--tx2)}" +
    P + ".cr-chips .lk{border:0;background:none;color:var(--az);text-decoration:underline;text-underline-offset:2px;min-height:26px;padding:0 4px}" +
    // filtro com várias marcações: botão que abre uma lista com caixas de seleção
    P + ".cr-ms{position:relative;display:inline-flex;max-width:270px;min-width:0}" +
    P + ".cr-msb{border:1px solid #9aa7b4;background:#fff;color:var(--tx);border-radius:10px;padding:6px 10px;min-height:38px;font-size:.92em;display:flex;align-items:center;gap:8px;max-width:100%;width:100%;text-align:left}" +
    P + ".cr-msb .t{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1 1 auto}" + P + ".cr-msb .s{flex:none;font-size:.75em;color:var(--tx2)}" +
    P + ".cr-msb .k{flex:none;background:var(--az);color:#fff;border-radius:999px;min-width:22px;text-align:center;padding:1px 6px;font-size:.85em;font-weight:700}" +
    P + ".cr-msb.on{border-color:var(--az);background:var(--az2)}" + P + ".cr-msb[aria-expanded=true]{border-color:var(--az);box-shadow:0 0 0 1px var(--az)}" +
    P + ".cr-msp{position:absolute;z-index:1200;top:calc(100% + 4px);left:0;width:350px;max-width:calc(100vw - 24px);background:#fff;border:1px solid #9aa7b4;border-radius:12px;box-shadow:0 8px 24px rgba(16,24,40,.22);display:flex;flex-direction:column;overflow:hidden}" +
    P + ".cr-msp.dir{left:auto;right:0}" + P + ".cr-msp .h{display:flex;align-items:center;gap:8px;padding:8px 8px 0 12px;font-weight:700;font-size:.92em}" + P + ".cr-msp .h span{flex:1}" +
    P + ".cr-msp .h button{border:0;background:none;font-size:1.3em;line-height:1;width:34px;height:34px;color:var(--tx2)}" +
    P + ".cr-msp .b{padding:4px 12px 8px}" + P + ".cr-msp .b input{width:100%;flex:none}" +
    P + ".cr-msl{overflow:auto;max-height:290px;border-top:1px solid var(--ln);padding:4px 0}" +
    P + ".cr-mso{display:flex!important;align-items:center;gap:9px;padding:6px 12px;margin:0!important;font-size:.9em;font-weight:400!important;line-height:1.3;cursor:pointer;color:var(--tx)}" + P + ".cr-mso:hover{background:var(--fd)}" + P + ".cr-mso.m{background:var(--az2)}" + P + ".cr-mso.sub{padding-left:34px}" + P + ".cr-mso.sep{border-bottom:1px solid var(--ln)}" +
    P + ".cr-mso input{appearance:auto;flex:none;width:18px;height:18px;min-height:0;margin:0;padding:0;accent-color:var(--az);position:static;opacity:1}" + P + ".cr-mso span{flex:1;min-width:0}" + P + ".cr-mso i{flex:none;font-style:normal;color:var(--tx2);font-variant-numeric:tabular-nums}" + P + ".cr-mso.z span{color:var(--tx2)}" +
    P + ".cr-msp .f{display:flex;gap:8px;justify-content:space-between;padding:8px 12px;border-top:1px solid var(--ln);background:var(--fd)}" + P + ".cr-msp .f button:disabled{opacity:.45;cursor:default}" +
    P + ".cr-graf svg g.b.off path.m{opacity:.3}" + P + ".cr-graf svg g.b.off text{opacity:.72}" + P + ".cr-graf svg g.b.on text{font-weight:700}" +
    P + ".cr-app{display:grid;grid-template-columns:minmax(0,1.45fr) minmax(0,1fr);gap:14px;align-items:stretch;margin:0 0 14px}" + P + ".cr-app>div{min-width:0}" +
    P + ".cr-card{background:#fff;border:1px solid var(--ln);border-radius:var(--r);box-shadow:0 1px 2px rgba(16,24,40,.05)}" +
    P + ".cr-mapw{position:relative}" + P + "#cr-map{height:620px;border-radius:var(--r);background:#e9eef3;z-index:0}" + P + ".leaflet-container{font:inherit}" +
    P + ".cr-mapbar{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;margin:0 0 8px}" +
    P + ".cr-ficha{padding:14px 16px;height:666px;overflow:auto}" +
    P + ".cr-ficha h3{margin:0;font-size:1.2em;line-height:1.25;color:var(--tx);word-break:break-word}" + P + ".cr-meta{font-size:.86em;color:var(--tx2);margin:3px 0 8px}" +
    P + ".cr-badge{display:inline-flex;align-items:center;gap:6px;padding:3px 10px;border-radius:999px;font-size:.82em;font-weight:600;margin:0 4px 4px 0;border:1px solid rgba(0,0,0,.12)}" +
    P + ".cr-badge i{width:10px;height:10px;border-radius:50%;display:inline-block}" +
    P + ".cr-num{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:8px 0}" +
    P + ".cr-num div{background:var(--fd);border-radius:10px;padding:6px 9px}" + P + ".cr-num b{display:block;font-size:1.05em;font-variant-numeric:tabular-nums}" + P + ".cr-num span{font-size:.8em;color:var(--tx2);display:block;line-height:1.25}" +
    P + "dl.cr-dl{display:grid;grid-template-columns:minmax(120px,38%) 1fr;gap:3px 10px;margin:8px 0;font-size:.9em}" + P + "dl.cr-dl dt{color:var(--tx2)}" + P + "dl.cr-dl dd{margin:0;word-break:break-word}" +
    P + ".cr-h4{font-size:.95em;margin:12px 0 4px;color:var(--tx)}" +
    P + ".cr-nota{font-size:.84em;color:var(--tx2);margin:6px 0 0}" +
    P + ".cr-vazio{color:var(--tx2);padding:6px 0}" + P + ".cr-vazio b{color:var(--tx)}" +
    P + ".cr-rank{width:100%;border-collapse:collapse;font-size:.88em;margin:6px 0}" + P + ".cr-rank td{padding:4px 4px;border-bottom:1px solid #edf1f5}" + P + ".cr-rank td.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}" +
    P + ".cr-rank button{all:unset;cursor:pointer;color:var(--az);text-decoration:underline;text-underline-offset:2px}" + P + ".cr-rank button:focus-visible{outline:2px solid #0b2f55}" +
    P + ".cr-grafs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin:0 0 14px}" + P + ".cr-graf{padding:12px 14px;min-width:0}" +
    P + ".cr-graf h3{font-size:1em;margin:0 0 2px}" + P + ".cr-graf .cr-gsub{font-size:.84em;color:var(--tx2);margin:0 0 6px}" +
    P + ".cr-graf svg{display:block;width:100%;height:auto;overflow:visible}" + P + ".cr-graf svg text{font-size:12px;fill:#33414e}" + P + ".cr-graf svg .v{fill:#17212b;font-variant-numeric:tabular-nums}" +
    P + ".cr-graf svg rect.h{fill:transparent}" + P + ".cr-graf svg g.b:hover rect.m{opacity:.85}" + P + ".cr-graf svg g.b{cursor:pointer}" +
    P + ".cr-leg{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:.84em;color:var(--tx2);margin:4px 0 0}" + P + ".cr-leg i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:5px;vertical-align:-1px}" +
    P + ".cr-tip{position:fixed;z-index:10000;pointer-events:none;background:#17212b;color:#fff;font-size:13px;line-height:1.35;padding:6px 9px;border-radius:8px;max-width:300px;box-shadow:0 2px 8px rgba(0,0,0,.25)}" +
    P + ".cr-exp{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid var(--ln)}" + P + ".cr-exp .cr-cnt{font-weight:700;margin-right:auto}" +
    P + ".cr-tabw{overflow:auto;max-height:640px}" +
    P + "table.cr-t{width:100%;border-collapse:collapse;font-size:.86em}" + P + ".cr-t th," + P + ".cr-t td{padding:7px 8px;border-bottom:1px solid #edf1f5;text-align:left;vertical-align:top}" +
    P + ".cr-t thead th{position:sticky;top:0;background:var(--fd);z-index:2;white-space:nowrap}" + P + ".cr-t th button{background:none;border:0;padding:0;font-weight:700;color:var(--tx);text-align:left}" +
    // o tema do portal quebra palavras no meio ("Irrigaçã-o"); na tabela, só quebra entre palavras
    P + ".cr-t td,"+ P + ".cr-t th{word-break:normal!important;overflow-wrap:normal!important;hyphens:manual!important}" + P + ".cr-t td.fi{min-width:9.5em}" +
    P + ".cr-t td.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}" + P + ".cr-t tbody tr:hover{background:#f6f9fc}" + P + ".cr-t tr.sel{background:var(--az2)}" +
    P + ".cr-t .nm{font:inherit;font-weight:700;color:var(--az);background:none;border:0;padding:0;text-align:left;text-decoration:underline;text-underline-offset:2px}" +
    P + ".cr-t small{display:block;color:var(--tx2);font-size:.92em}" + P + ".cr-dot{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:6px;vertical-align:0}" +
    P + ".cr-pag{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:flex-end;padding:10px 12px;font-size:.88em;color:var(--tx2)}" +
    P + ".cr-perg{border:1px solid #bcd3e8;background:#f3f8fd;border-radius:12px;padding:9px 14px;margin:0 0 12px}" + P + ".cr-perg summary{cursor:pointer;font-weight:700;color:var(--az)}" + P + ".cr-perg .pq{border:0;background:none;padding:0;margin:0}" +
    P + ".cr-int{margin:0 0 12px;font-size:.95em;line-height:1.55}" + P + ".cr-int p{margin:0 0 8px;max-width:1100px}" + P + ".cr-int summary{cursor:pointer;font-weight:600;color:var(--az);margin:0 0 6px}" +
    P + "details.cr-sobre{background:var(--fd);border:1px solid var(--ln);border-radius:var(--r);padding:10px 16px;margin:14px 0}" + P + "details.cr-sobre summary{cursor:pointer;font-weight:700;color:var(--az)}" +
    P + "details.cr-sobre li{margin:4px 0}" + P + "details.cr-sobre table{border-collapse:collapse;font-size:.88em;margin:6px 0}" + P + "details.cr-sobre td," + P + "details.cr-sobre th{border:1px solid var(--ln);padding:3px 8px;text-align:left}" +
    P + ".leaflet-control.cr-lmap{background:rgba(255,255,255,.96);border-radius:10px;padding:6px 10px;font-size:12px;line-height:1.5;box-shadow:0 1px 5px rgba(0,0,0,.25);max-width:240px}" +
    P + ".cr-lmap button{all:unset;cursor:pointer;display:flex;align-items:center;gap:6px;width:100%;border-radius:4px;padding:1px 2px}" + P + ".cr-lmap button:focus-visible{outline:2px solid #0b2f55}" +
    P + ".cr-lmap button[aria-pressed=false]{opacity:.38;text-decoration:line-through}" + P + ".cr-lmap i{display:inline-block;width:11px;height:11px;border-radius:50%;flex:none;border:1px solid rgba(255,255,255,.9);box-shadow:0 0 0 1px rgba(0,0,0,.35)}" +
    P + ".cr-lmap i.q{border-radius:2px}" + P + ".cr-lmap .t{font-weight:700;display:flex;justify-content:space-between;gap:8px}" + P + ".cr-lmap small{color:var(--tx2);display:block;line-height:1.3;margin-top:3px}" + P + ".cr-lmap span.c{margin-left:auto;color:var(--tx2);font-variant-numeric:tabular-nums;padding-left:6px}" +
    P + ".cr-lmap.min .cr-lc{display:none}" +
    P + ".cr-mes svg{display:block;width:100%;height:auto}" + P + ".cr-mes text{font-size:11.5px;fill:#33414e}" +
    "@media (max-width:1100px){" + P + ".cr-kpis{grid-template-columns:repeat(3,minmax(0,1fr))}}" +
    "@media (max-width:900px){" + P + ".cr-app," + P + ".cr-grafs{grid-template-columns:minmax(0,1fr)}" + P + "#cr-map{height:60vh;min-height:360px}" + P + ".cr-ficha{height:auto;max-height:none}" +
    P + ".cr-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}" + P + ".cr-ctl select," + P + ".cr-ms{max-width:none;flex:1 1 45%}" + P + ".cr-num{grid-template-columns:repeat(2,minmax(0,1fr))}}" +
    "@media (max-width:640px){" + P + ".cr-t .ocm{display:none}" + P + ".cr-msp," + P + ".cr-msp.dir{position:fixed;top:auto;left:8px;right:8px;bottom:8px;width:auto;max-width:none;z-index:10001}" + P + ".cr-msl{max-height:46vh}" + P + ".cr-mso{padding-top:9px;padding-bottom:9px}}";

  // ------------------------------------------------------------------ utilitários
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function fmt(x, c) { return x == null || isNaN(x) ? "–" : Number(x).toLocaleString("pt-BR", { minimumFractionDigits: c || 0, maximumFractionDigits: c || 0 }); }
  function fmtA(x) {   // número com casas conforme a grandeza
    if (x == null || isNaN(x)) return "–";
    var a = Math.abs(x); return fmt(x, a >= 100 ? 0 : a >= 10 ? 1 : a >= 1 ? 2 : 3);
  }
  function curto(x) { return x == null ? "–" : x >= 1e6 ? fmtA(x / 1e6) + " mi" : x >= 1e4 ? fmtA(x / 1e3) + " mil" : fmtA(x); }
  function norm(s) { return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); }
  function dataBR(n) { if (!n) return "–"; var s = String(n); return s.slice(6, 8) + "/" + s.slice(4, 6) + "/" + s.slice(0, 4); }
  function json(u) { return fetch(u, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }); }
  function carregaScript(u) { return new Promise(function (ok, erro) { var s = document.createElement("script"); s.src = u; s.onload = ok; s.onerror = function () { erro(new Error("não carregou " + u)); }; document.head.appendChild(s); }); }
  function carregaCss(u) { var l = document.createElement("link"); l.rel = "stylesheet"; l.href = u; document.head.appendChild(l); }
  function hojeN() {   // data de hoje no horário da Bahia, como AAAAMMDD
    var d = new Date(Date.now() - 3 * 3600e3); return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
  }
  var BASE_DADOS = null;
  function baseDados() {
    if (BASE_DADOS) return BASE_DADOS;
    if (TESTE) return (BASE_DADOS = Promise.resolve(TESTE));
    if (window.INEMA && INEMA.base) return (BASE_DADOS = INEMA.base(RAMO));
    return (BASE_DADOS = json(CDN + "@" + RAMO + "/info.json?t=" + Math.floor(Date.now() / 60000)).then(function (j) {
      return CDN + "@" + (/^[0-9a-f]{40}$/.test(j.commit || "") ? j.commit : RAMO) + "/";
    }).catch(function () { return CDN + "@" + RAMO + "/"; }));
  }
  var TIP = null;
  function tip(html, ev) {
    if (!TIP) { TIP = document.createElement("div"); TIP.className = "cr-tip"; TIP.setAttribute("role", "tooltip"); RAIZ.appendChild(TIP); }
    if (!html) { TIP.hidden = true; return; }
    TIP.innerHTML = html; TIP.hidden = false;
    var x = ev.clientX + 14, y = ev.clientY + 14, w = TIP.offsetWidth, h = TIP.offsetHeight;
    if (x + w > window.innerWidth - 8) x = ev.clientX - w - 14;
    if (y + h > window.innerHeight - 8) y = ev.clientY - h - 14;
    TIP.style.left = Math.max(4, x) + "px"; TIP.style.top = Math.max(4, y) + "px";
  }

  // ------------------------------------------------------------------ estado
  var D, N = 0, C, DIC, HOJE = hojeN(), SITV, BUSCA = null, ANOS = null;
  // c, sit, fi, in, at, m, rp, te e co aceitam várias marcações ({valor: 1}): dentro do mesmo filtro elas se somam ("ou"),
  // entre filtros diferentes elas se combinam ("e"). Clicar de novo num item marcado desmarca.
  var MULTI = [
    { k: "sit", id: "cr-sit", n: "Situação", todos: "Qualquer situação" }, { k: "fi", id: "cr-fi", n: "Finalidade", todos: "Todas as finalidades" },
    { k: "in", id: "cr-in", n: "Interferência", todos: "Todas as interferências" }, { k: "at", id: "cr-atp", n: "Tipo de ato", todos: "Todos os tipos de ato" },
    { k: "m", id: "cr-m", n: "Município", todos: "Todos os municípios" }, { k: "rp", id: "cr-rp", n: "RPGA", todos: "Todas as RPGA" },
    { k: "te", id: "cr-te", n: "Território", todos: "Todos os territórios" }, { k: "co", id: "cr-co", n: "Corpo hídrico", todos: "Todos os corpos hídricos" }
  ];
  var MK = {}; MULTI.forEach(function (x) { MK[x.k] = x; }); MK.c = { k: "c", n: "Origem" };
  function vazio() { return { q: "", tp: "", a0: "", a1: "", c: {}, sit: {}, fi: {}, in: {}, at: {}, m: {}, rp: {}, te: {}, co: {} }; }
  var F = vazio(), OPC = {}, FGFI = {}, FALHA = [], DIM = { c: 1, sit: 2, fi: 3, in: 4, at: 5, m: 6, rp: 7, te: 8, co: 9, tp: 10, ano: 11, q: 12 };
  function marcados(k) { return Object.keys(F[k]); }
  function alterna(k, v) { if (F[k][v]) delete F[k][v]; else F[k][v] = 1; }
  function grupoTodo(g) { return FGFI[g] && FGFI[g].every(function (x) { return F.fi[x]; }); }      // grupo de finalidades inteiro marcado
  function grupoAtivo(g) { return !marcados("fi").length || (FGFI[g] || []).some(function (x) { return F.fi[x]; }); }
  function alternaGrupo(g) { var tira = grupoTodo(g); (FGFI[g] || []).forEach(function (x) { if (tira) delete F.fi[x]; else F.fi[x] = 1; }); }
  var FILT = [], ORDEM = { k: "qx", d: -1 }, PAG = 0, POR_PAG = 50, SEL = -1;
  var mapa = null, camPts = null, camMun = null, MODO_MAPA = "pts", MET_MUN = "n", MKS = [], REND = null, LEGM = null, MUNGEO = null, IDX_ID = {};
  var GRAF_FIN = "n";

  var IX_PRO = -1, IX_PRE = -1;   // posições de "Validade outorga prorrogada" e "Preventiva" nos dicionários
  function sitDe(i) {
    if (C.an[i]) return "anu";
    if (IX_PRO >= 0 && C.si[i] === IX_PRO) return "pro";
    var f = C.df[i], s = !f ? (C.sp && C.sp[i] ? "vig" : "sd") /* dispensa sem data final: vale sem prazo */ : f >= HOJE ? "vig" : "ven";
    return s === "vig" && IX_PRE >= 0 && C.to[i] === IX_PRE ? "pre" : s;
  }
  function emVigor(i) { return SITV[i] === "vig" || SITV[i] === "pro"; }
  // vazões e volumes: só atos em vigor (sem preventivas, vencidos e sem efeito), a não ser que a pessoa marque as situações
  function soma(i) { return C.in[i] !== IN_LANC && (marcados("sit").length ? true : emVigor(i)); }
  function txtSoma() { return marcados("sit").length ? "nas situações marcadas" : "só atos em vigor, sem as preventivas"; }
  // "ch" (trecho na base hidrográfica da ANA) usa o mesmo dicionário de "co" (corpo hídrico informado no cadastro)
  function nomeD(k, i) { var col = C[k]; if (!col) return null; var v = col[i]; return v == null ? null : DIC[k === "ch" ? "co" : k][v]; }
  var GENERICO = /sem nome/i;
  // filtro de corpo hídrico: nome exato de uma opção da lista (no informado ou na base) ou, senão, parte do nome
  function filtroCorpo(txt) {
    var t = norm(txt).trim(); if (!t) return null;
    var ex = {}, tem = false;
    DIC.co.forEach(function (n, k) { if (norm(n) === t) { ex[k] = 1; tem = true; } });
    if (tem) return function (i) { return ex[C.co[i]] === 1 || (C.ch && ex[C.ch[i]] === 1); };
    var contem = DIC.co.map(function (n) { return norm(n).indexOf(t) >= 0; });
    return function (i) { return (C.co[i] != null && contem[C.co[i]]) || (C.ch && C.ch[i] != null && contem[C.ch[i]]); };
  }
  function listaCorpos() {
    var c = {};
    for (var i = 0; i < N; i++) {
      var a = C.co[i], b = C.ch ? C.ch[i] : null;
      if (a != null) c[a] = (c[a] || 0) + 1;
      if (b != null && b !== a) c[b] = (c[b] || 0) + 1;
    }
    var L = Object.keys(c).filter(function (k) { return !GENERICO.test(DIC.co[k]); }).map(function (k) { return [DIC.co[k], DIC.co[k], c[k]]; });
    L.sort(function (x, y) { return y[2] - x[2] || x[0].localeCompare(y[0], "pt-BR"); });
    OPC.co = L.map(function (p) { return [p[0], p[1]]; });
  }
  function ano(i) { var d = C.di[i]; return d ? Math.floor(d / 10000) : null; }
  function vazao(i) { return C.qx[i] != null ? C.qx[i] : C.qm[i]; }   // m³/h

  function textoBusca(i) {
    return norm([C.rs[i], C.em[i], C.dc[i], C.na[i], C.id[i], nomeD("m", i), nomeD("co", i), nomeD("ch", i)].join(" "));
  }

  // ------------------------------------------------------------------ montagem
  function monta() {
    var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
    RAIZ.innerHTML =
      "<div class='cr-top'><div><h2>Cadastro Estadual de Usuários de Recursos Hídricos</h2>" +
      "<p class='cr-sub'>Captações, lançamentos, barragens e poços cadastrados na Bahia, com outorgas, dispensas e declarações emitidas pelo INEMA (rios e aquíferos estaduais) e pela ANA (rios da União). Use os filtros para consultar por município, finalidade, origem da água ou situação do ato.</p></div>" +
      "<div style='display:flex;flex-wrap:wrap;gap:8px;align-items:center'><span class='cr-at' id='cr-at'><i></i>Carregando…</span>" +
      "<button type='button' class='cr-btn' id='cr-csv'>⤓ Baixar CSV (seleção atual)</button></div></div>" +
      // texto institucional enviado pelo INEMA em 23/12/2026
      "<div class='cr-int'><p>O Cadastro de Usuários de Recursos Hídricos é um registro que toda pessoa física ou jurídica, pública ou privada, precisa fazer quando realiza uso ou interferência nos recursos hídricos. Consideram-se como usos a captação de água superficial ou subterrânea, o lançamento de efluentes nos corpos hídricos, a implantação e operação de barragens e as intervenções capazes de alterar o regime, a quantidade ou a qualidade das águas.</p>" +
      "<details><summary>Saiba mais sobre o cadastro</summary>" +
      "<p>Este registro permite ao Poder Público e à sociedade saber quem usa água, quanto usa e para que faz esse uso. Em outras palavras, o Cadastro é uma ferramenta estratégica para a gestão dos recursos hídricos, uma vez que possibilita o conhecimento das quantidades captadas nos mananciais, bem como das interferências realizadas nos regimes hídricos. Além disso, permite identificar as finalidades destes usos, sua distribuição espacial e sua temporalidade.</p>" +
      "<p>Ele é obrigatório, nos termos da Política Estadual de Recursos Hídricos e de Resoluções do Conselho Nacional de Recursos Hídricos (CNRH) e da Agência Nacional de Águas e Saneamento Básico (ANA), de forma que todo usuário tem de se cadastrar nos sistemas disponíveis ou através das campanhas de campo realizadas pelo Estado ou por Entidades Parceiras.</p>" +
      "<p>O painel Cadastro Estadual de Usuários de Recursos Hídricos (CEURH) apresenta os dados de usuários no Estado da Bahia, extraídos do sistema CNARH40.</p>" +
      "<p>A partir das informações disponibilizadas podem ser elaboradas e implementadas ações relacionadas aos instrumentos de gestão dos recursos hídricos, tais como regularização de usos, fiscalização, cobrança pelo uso da água e demais atividades correlatas.</p></details></div>" +
      "<p class='cr-priv'><span aria-hidden='true'>🔒</span><span>Para proteger os dados pessoais (LGPD), CPF, CNPJ e nomes de pessoas físicas aparecem só em parte; o restante é substituído por asteriscos. Empresas e órgãos públicos aparecem com o nome completo. As informações vêm do Cadastro Nacional de Usuários de Recursos Hídricos (CNARH 40, dados abertos da ANA).</span></p>" +
      "<details class='cr-perg' id='cr-perg'><summary>Pergunte sobre o cadastro</summary><div style='margin-top:10px'></div></details>" +
      "<div id='cr-msg'></div>" +
      "<div id='cr-corpo' hidden>" +
      "<div class='cr-kpis' id='cr-kpis' aria-live='polite'></div>" +
      "<div class='cr-ctl' role='search' aria-label='Filtros do cadastro'>" +
      "<label class='cr-sr' for='cr-q'>Buscar</label><input type='search' id='cr-q' placeholder='Buscar por usuário, empreendimento, CPF/CNPJ parcial, nº do ato, município ou rio…' autocomplete='off'>" +
      "<div class='cr-seg' id='cr-orig' role='group' aria-label='Origem da água'></div>" +
      MULTI.map(function (x) { return "<div class='cr-ms' data-ms='" + x.k + "'><button type='button' class='cr-msb' id='" + x.id + "' aria-haspopup='dialog' aria-expanded='false'></button></div>"; }).join("") +
      "<select id='cr-tp' aria-label='Tipo de usuário'><option value=''>Pessoa física e jurídica</option><option value='PF'>Pessoa física (CPF)</option><option value='PJ'>Pessoa jurídica (CNPJ)</option></select>" +
      "<span class='cr-lab'>Ano do ato <label class='cr-sr' for='cr-a0'>de</label><input type='number' id='cr-a0' inputmode='numeric' placeholder='de'> <label class='cr-sr' for='cr-a1'>até</label><input type='number' id='cr-a1' inputmode='numeric' placeholder='até'></span>" +
      "<button type='button' class='cr-btn' id='cr-limpa'>Limpar filtros</button></div>" +
      "<div class='cr-chips' id='cr-chips'></div>" +
      "<div class='cr-app'><div><div class='cr-mapbar'><div class='cr-seg' role='group' aria-label='Forma do mapa'><button type='button' data-mm='pts' aria-pressed='true'>Pontos</button><button type='button' data-mm='mun' aria-pressed='false'>Por município</button></div>" +
      "<span class='cr-lab' id='cr-metw' hidden><label for='cr-met'>Medida</label><select id='cr-met'><option value='n'>Número de interferências</option><option value='q'>Vazão máxima somada (m³/h)</option><option value='v'>Volume anual somado (m³)</option></select></span>" +
      "<span class='cr-lab' id='cr-mapn'></span></div>" +
      "<div class='cr-card cr-mapw'><a class='cr-sr' href='#cr-tab'>Pular o mapa e ir para a tabela</a><div id='cr-map' role='region' aria-label='Mapa dos usos de água cadastrados; as mesmas informações estão na tabela abaixo'></div></div></div>" +
      "<div class='cr-card cr-ficha' id='cr-ficha' tabindex='-1' aria-live='polite'></div></div>" +
      "<div class='cr-grafs'>" +
      "<div class='cr-card cr-graf'><h3>Por finalidade</h3><p class='cr-gsub' id='cr-gfin-s'></p><div class='cr-seg' role='group' aria-label='Medida do gráfico de finalidades' style='margin:0 0 6px'><button type='button' data-gf='n' aria-pressed='true'>Interferências</button><button type='button' data-gf='q' aria-pressed='false'>Vazão máxima</button><button type='button' data-gf='v' aria-pressed='false'>Volume anual</button></div><div id='cr-gfin'></div></div>" +
      "<div class='cr-card cr-graf'><h3>Atos emitidos por ano</h3><p class='cr-gsub'>Data de início do ato, por origem da água (filtros aplicados). Clique numa coluna para filtrar o ano; clique de novo para desmarcar.</p><div id='cr-gano'></div><div class='cr-leg' id='cr-gano-l'></div></div>" +
      "<div class='cr-card cr-graf'><h3>Municípios com mais interferências</h3><p class='cr-gsub'>Os 15 primeiros. Clique para marcar um ou mais; clique de novo para desmarcar.</p><div id='cr-gmun'></div></div>" +
      "<div class='cr-card cr-graf'><h3>Situação dos atos</h3><p class='cr-gsub'>Vigente, vencido ou sem efeito, na data de hoje; preventivas e prorrogadas à parte. Clique para marcar uma ou mais; clique de novo para desmarcar.</p><div id='cr-gsit'></div></div>" +
      "</div>" +
      "<div class='cr-card' id='cr-tab'><div class='cr-exp'><span class='cr-cnt' id='cr-cnt'></span><label class='cr-lab'>Por página <select id='cr-pp'><option>25</option><option selected>50</option><option>100</option></select></label></div>" +
      "<div class='cr-tabw'><table class='cr-t'><caption class='cr-sr'>Usos de água cadastrados (seleção atual)</caption><thead><tr>" +
      th("rs", "Usuário") + th("m", "Município") + th("co", "Corpo hídrico", "ocm") + th("fi", "Finalidade") + th("in", "Interferência", "ocm") + th("at", "Ato", "ocm") + th("df", "Validade") + th("qx", "Vazão máx. (m³/h)", "", 1) + th("va", "Volume (m³/ano)", "ocm", 1) +
      "</tr></thead><tbody id='cr-tb'></tbody></table></div><div class='cr-pag' id='cr-pag'></div></div>" +
      "<details class='cr-sobre' id='cr-sobre'><summary>Sobre os dados, mascaramento e qualidade</summary><div id='cr-sobre-c'></div></details>" +
      "</div>";
    // campo de perguntas só sobre o cadastro (o CEURH é de outro setor: nada de tempo e clima aqui); só baixa quando alguém abre
    var pg = document.getElementById("cr-perg"), pgOk = false, pgQ = null; try { pgQ = new URLSearchParams(location.search).get("pergunta"); } catch (e) { /* navegador antigo */ }
    if (!window.INEMA || !INEMA.pergunte) pg.hidden = true;
    pg.addEventListener("toggle", function () {
      if (!pg.open || pgOk) return; pgOk = true; var cx = pg.querySelector("div"); cx.innerHTML = "<p>Abrindo…</p>";
      INEMA.pergunte(cx, { so: "ceurh" }).then(function (c) { if (pgQ) { if (c.doLink) c.doLink("pergunta", true); else c.pergunta(pgQ.slice(0, 200), true); pgQ = null; return; } var i = cx.querySelector("input"); if (i) i.focus({ preventScroll: true }); }, function () { pgOk = false; cx.innerHTML = "<p>Não consegui abrir agora. Feche e abra de novo.</p>"; });
    });
    if (pgQ && !pg.hidden) pg.open = true;
    function th(k, t, cl, n) { return "<th scope='col' class='" + (cl || "") + (n ? " n" : "") + "'><button type='button' data-ord='" + k + "'>" + t + " <span aria-hidden='true'></span></button></th>"; }
  }

  // ------------------------------------------------------------------ filtros
  function conta(k) {
    var c = {}; for (var i = 0; i < N; i++) { var v = C[k][i]; if (v != null) c[v] = (c[v] || 0) + 1; } return c;
  }
  function preencheFiltros() {
    document.getElementById("cr-orig").innerHTML = "<button type='button' data-o='' aria-pressed='true'>Todas</button>" +
      ORD_ORIG.map(function (o) { return "<button type='button' data-o='" + o + "' aria-pressed='false' title='Pode marcar mais de uma; clique de novo para desmarcar'>" + esc(ORIG[o].n) + "</button>"; }).join("");
    OPC.sit = ORD_SIT.map(function (s) { return [s, SIT[s].n]; });
    ["fi", "in", "at", "m", "rp", "te"].forEach(function (k) {
      var c = conta(k);
      OPC[k] = DIC[k].map(function (n, i) { return [String(i), n]; }).filter(function (p) { return c[p[0]]; });
      OPC[k].sort(function (a, b) { return a[1].localeCompare(b[1], "pt-BR"); });
    });
    // cada finalidade do cadastro pertence a um só grupo (cores do mapa e do gráfico)
    var visto = {}; ORD_FG.forEach(function (g) { FGFI[g] = []; });
    for (var i = 0; i < N; i++) { var f = C.fi[i]; if (f != null && !visto[f]) { visto[f] = 1; (FGFI[C.fg[i]] || FGFI.out).push(String(f)); } }
    listaCorpos();
  }
  function aplica() {
    var q = norm(F.q).trim(), termos = q ? q.split(/\s+/) : [];
    if (termos.length && !BUSCA) { BUSCA = new Array(N); for (var j = 0; j < N; j++) BUSCA[j] = textoBusca(j); }
    var a0 = +F.a0 || 0, a1 = +F.a1 || 9999, T = [];
    ["c", "fi", "in", "at", "m", "rp", "te"].forEach(function (k) { if (marcados(k).length) { var o = F[k], col = C[k]; T.push([DIM[k], function (i) { return o[col[i]] === 1; }]); } });
    if (marcados("sit").length) T.push([DIM.sit, function (i) { return F.sit[SITV[i]] === 1; }]);
    if (F.tp) T.push([DIM.tp, function (i) { return C.tp[i] === F.tp; }]);
    if (F.a0 || F.a1) T.push([DIM.ano, function (i) { var a = ano(i); return a != null && a >= a0 && a <= a1; }]);
    var fco = marcados("co").map(filtroCorpo).filter(Boolean);
    if (fco.length) T.push([DIM.co, function (i) { return fco.some(function (f) { return f(i); }); }]);
    if (termos.length) T.push([DIM.q, function (i) { return termos.every(function (x) { return BUSCA[i].indexOf(x) >= 0; }); }]);
    FILT = []; FALHA = new Array(N);
    // FALHA: 0 = passa em todos os filtros; n = só não passa no filtro n (conta como "o que haveria se eu marcasse este item"); -1 = mais de um
    for (var i = 0; i < N; i++) {
      var fa = 0;
      for (var k = 0; k < T.length; k++) if (!T[k][1](i)) { if (fa) { fa = -1; break; } fa = T[k][0]; }
      FALHA[i] = fa; if (!fa) FILT.push(i);
    }
    ordena(); PAG = 0;
    desenhaTudo();
    enquadra();
    urlFiltros();
  }
  // registros que passam em todos os outros filtros, sem contar o próprio filtro k (para os itens não marcados continuarem à vista)
  function semFiltro(k) { var d = DIM[k], L = []; for (var i = 0; i < N; i++) if (FALHA[i] === 0 || FALHA[i] === d) L.push(i); return L; }
  // filtro de lugar (município, RPGA, território) ou busca: o mapa vai para os pontos da seleção
  var LUGAR_ANT = "";
  function enquadra() {
    if (!mapa) return;
    var lugar = [marcados("m"), marcados("rp"), marcados("te"), F.q, marcados("co")].join("|");
    if (lugar === LUGAR_ANT) return;
    LUGAR_ANT = lugar;
    if (!FILT.length) return;
    if (lugar === "||||") { mapa.fitBounds([[-18.4, -46.6], [-8.5, -37.3]]); return; }
    var b = L.latLngBounds(FILT.slice(0, 5000).map(function (i) { return [C.la[i], C.lo[i]]; }));
    if (b.isValid()) mapa.fitBounds(b.pad(.1), { maxZoom: 12 });
  }
  var tAplica = null;
  function aplicaDepois() { clearTimeout(tAplica); tAplica = setTimeout(aplica, 220); }

  function nomeOp(k, v) {
    if (k === "c") return ORIG[v].n; if (k === "sit") return SIT[v].n;
    if (k === "co") return DIC.co.indexOf(v) >= 0 ? v : "com “" + v + "” no nome";
    return DIC[k][+v];
  }
  // etiquetas de um filtro: [chave para tirar, texto]; um grupo de finalidades inteiro vira uma etiqueta só
  function etiquetas(k) {
    var L = [], m = marcados(k);
    if (k === "fi") {
      ORD_FG.forEach(function (g) {
        if (FGFI[g].length > 1 && grupoTodo(g)) { L.push(["fg:" + g, FG[g].n]); m = m.filter(function (x) { return FGFI[g].indexOf(x) < 0; }); }
      });
    }
    return L.concat(m.map(function (v) { return [k + ":" + v, nomeOp(k, v)]; }).sort(function (a, b) { return a[1].localeCompare(b[1], "pt-BR"); }));
  }
  function chips() {
    var h = "", MAX = 8;
    function et(c) { return "<span class='cr-chip'>" + esc(c[1]) + "<button type='button' data-tira='" + esc(c[0]) + "' aria-label='Desmarcar " + esc(c[1]) + "' title='Desmarcar'>×</button></span>"; }
    if (F.q) h += et(["q", "Busca: “" + F.q + "”"]);
    ["c", "sit", "fi", "in", "at", "m", "rp", "te", "co"].forEach(function (k) {
      var L = etiquetas(k); if (!L.length) return;
      h += "<span class='g'><span>" + esc(MK[k].n) + ":</span>" + L.slice(0, MAX).map(et).join("") +
        (L.length > MAX ? "<button type='button' class='lk' data-abre='" + k + "'>e mais " + (L.length - MAX) + "</button>" : "") +
        (L.length > 1 ? "<button type='button' class='lk' data-tira='" + k + ":*' aria-label='Desmarcar todos: " + esc(MK[k].n) + "'>desmarcar todos</button>" : "") + "</span>";
    });
    if (F.tp) h += et(["tp", F.tp === "PF" ? "Pessoa física" : "Pessoa jurídica"]);
    if (F.a0 || F.a1) h += et(["a", "Ano " + (F.a0 || "…") + "–" + (F.a1 || "…")]);
    document.getElementById("cr-chips").innerHTML = h;
  }
  function tira(x) {
    var p = x.indexOf(":"), k = p < 0 ? x : x.slice(0, p), v = p < 0 ? "" : x.slice(p + 1);
    if (k === "a") F.a0 = F.a1 = "";
    else if (k === "fg") FGFI[v].forEach(function (y) { delete F.fi[y]; });
    else if (v === "*") F[k] = {};
    else if (p >= 0) delete F[k][v];
    else F[k] = "";
    sincronizaControles(); aplica();
  }
  function sincronizaControles() {
    document.getElementById("cr-q").value = F.q;
    [["cr-tp", "tp"], ["cr-a0", "a0"], ["cr-a1", "a1"]].forEach(function (x) { document.getElementById(x[0]).value = F[x[1]]; });
    // tudo marcado é o mesmo que nada marcado: volta para "Todas"
    if (marcados("c").length === ORD_ORIG.length) F.c = {};
    var nc = marcados("c").length;
    Array.prototype.forEach.call(document.querySelectorAll(P + "#cr-orig button"), function (b) { var o = b.getAttribute("data-o"); b.setAttribute("aria-pressed", String(o ? !!F.c[o] : !nc)); });
    MULTI.forEach(function (x) {
      var b = document.getElementById(x.id), L = etiquetas(x.k), n = marcados(x.k).length;
      b.classList.toggle("on", n > 0);
      b.title = n ? x.n + ": " + L.slice(0, 20).map(function (l) { return l[1]; }).join("; ") + (L.length > 20 ? "…" : "") : "Pode marcar mais de um";
      b.innerHTML = "<span class='t'>" + esc(!n ? x.todos : L.length === 1 ? L[0][1] : x.n) + "</span>" + (L.length > 1 ? "<span class='k'>" + L.length + "</span>" : "") + "<span class='s' aria-hidden='true'>▼</span>";
      b.setAttribute("aria-label", x.n + ": " + (!n ? x.todos : L.length === 1 ? L[0][1] : L.length + " itens marcados"));
    });
    if (MS) msMarcas();
  }

  // ---- lista com caixas de seleção (uma aberta por vez)
  var MS = null, MS_MAX = 450;   // cabem todos os municípios; só os corpos hídricos passam disso
  function abreMs(k, voltar) {
    if (MS) fechaMs();
    var x = MK[k], w = document.querySelector(P + "[data-ms='" + k + "']"), bt = document.getElementById(x.id), d = document.createElement("div");
    d.className = "cr-msp"; d.setAttribute("role", "dialog"); d.setAttribute("aria-label", "Filtro: " + x.n);
    var busca = OPC[k].length > 12;
    d.innerHTML = "<div class='h'><span>" + esc(x.n) + "</span><button type='button' data-msx='1' aria-label='Fechar a lista'>×</button></div>" +
      "<div class='b'>" + (busca ? "<input type='search' aria-label='Procurar na lista' placeholder='" + (k === "co" ? "Digite o nome ou parte dele…" : "Procurar na lista…") + "' autocomplete='off'>" : "<small style='color:#52606d'>Pode marcar mais de um.</small>") + "</div>" +
      "<div class='cr-msl' role='group' aria-label='" + esc(x.n) + "'></div>" +
      "<div class='f'><button type='button' class='cr-btn' data-msl='1'>Desmarcar todos</button><button type='button' class='cr-btn pri' data-msx='1'>Pronto</button></div>";
    w.appendChild(d); bt.setAttribute("aria-expanded", "true");
    // os já marcados vêm no topo; a ordem não muda enquanto a lista está aberta
    var fora = k === "co" ? marcados("co").filter(function (v) { return DIC.co.indexOf(v) < 0; }).map(function (v) { return [v, nomeOp("co", v)]; }) : [];
    MS = { k: k, el: d, bt: voltar || bt, ord: fora.concat(OPC[k].filter(function (o) { return F[k][o[0]]; }), OPC[k].filter(function (o) { return !F[k][o[0]]; })) };
    if (d.getBoundingClientRect().right > document.documentElement.clientWidth - 8) d.classList.add("dir");
    msLista("");
    var inp = d.querySelector(".b input");
    if (inp) inp.addEventListener("input", function () { msLista(inp.value); });
    (inp && window.innerWidth > 640 ? inp : d.querySelector("[data-msx]")).focus({ preventScroll: true });
    d.addEventListener("change", function (e) {
      var c = e.target; if (c.type !== "checkbox") return;
      var g = c.getAttribute("data-g"), v = c.getAttribute("data-v");
      if (g) alternaGrupo(g); else if (c.checked) F[k][v] = 1; else delete F[k][v];
      sincronizaControles(); chips(); aplicaDepois();
    });
    d.addEventListener("click", function (e) {
      if (e.target.closest("[data-msx]")) { fechaMs(true); return; }
      if (e.target.closest("[data-msl]")) { F[k] = {}; sincronizaControles(); chips(); aplicaDepois(); }
    });
  }
  function fechaMs(foco) {
    if (!MS) return; var m = MS; MS = null;
    m.el.remove(); document.getElementById(MK[m.k].id).setAttribute("aria-expanded", "false");
    if (foco && document.contains(m.bt)) m.bt.focus({ preventScroll: true });
  }
  function msLinha(v, nome, cl, g) {
    return "<label class='cr-mso" + (cl || "") + "'><input type='checkbox' data-" + (g ? "g" : "v") + "='" + esc(g || v) + "'><span>" + esc(nome) + "</span><i></i></label>";
  }
  function msLista(txt) {
    var k = MS.k, t = norm(txt).trim(), h = "", L;
    if (k === "fi" && !t) {   // finalidades por grupo: marcar o grupo marca todas as dele
      h = ORD_FG.filter(function (g) { return FGFI[g].length; }).map(function (g) {
        if (FGFI[g].length === 1) return msLinha(FGFI[g][0], DIC.fi[+FGFI[g][0]]);
        return msLinha("", FG[g].n + " (todas)", "", g) + FGFI[g].slice().sort(function (a, b) { return DIC.fi[+a].localeCompare(DIC.fi[+b], "pt-BR"); }).map(function (f) { return msLinha(f, DIC.fi[+f], " sub"); }).join("");
      }).join("");
    } else {
      L = MS.ord.filter(function (o) { return !t || norm(o[1]).indexOf(t) >= 0; });
      if (k === "co" && t.length >= 3 && L.length > 1 && !F.co[txt.trim()]) h += msLinha(txt.trim(), "Todos com “" + txt.trim() + "” no nome", " sep");
      h += L.slice(0, MS_MAX).map(function (o) { return msLinha(o[0], o[1]); }).join("");
      if (L.length > MS_MAX) h += "<p class='cr-nota' style='padding:4px 12px'>Mostrando " + MS_MAX + " de " + fmt(L.length) + ". Digite o nome para achar os demais.</p>";
      if (!L.length) h = "<p class='cr-nota' style='padding:4px 12px'>Nada encontrado com esse nome.</p>";
    }
    MS.el.querySelector(".cr-msl").innerHTML = h; MS.el.querySelector(".cr-msl").scrollTop = 0;
    msMarcas(); msContas();
  }
  function msMarcas() {
    Array.prototype.forEach.call(MS.el.querySelectorAll(".cr-mso input"), function (c) {
      var g = c.getAttribute("data-g"), on = g ? grupoTodo(g) : !!F[MS.k][c.getAttribute("data-v")];
      c.checked = on; c.indeterminate = !!g && !on && FGFI[g].some(function (x) { return F.fi[x]; });
      c.parentNode.classList.toggle("m", on);
    });
    MS.el.querySelector("[data-msl]").disabled = !marcados(MS.k).length;
  }
  // quantos registros cada item tem, com os outros filtros aplicados
  function msContas() {
    if (!MS) return;
    var k = MS.k, R = semFiltro(k), c = {};
    R.forEach(function (i) {
      if (k === "co") { var a = C.co[i], b = C.ch ? C.ch[i] : null; if (a != null) { a = DIC.co[a]; c[a] = (c[a] || 0) + 1; } if (b != null) { b = DIC.co[b]; if (b !== a) c[b] = (c[b] || 0) + 1; } return; }
      var v = k === "sit" ? SITV[i] : C[k][i]; if (v != null) c[v] = (c[v] || 0) + 1;
    });
    Array.prototype.forEach.call(MS.el.querySelectorAll(".cr-mso input"), function (e) {
      var g = e.getAttribute("data-g"), v = e.getAttribute("data-v"), n;
      if (g) n = FGFI[g].reduce(function (s, x) { return s + (c[x] || 0); }, 0);
      else if (k === "co" && DIC.co.indexOf(v) < 0) { var f = filtroCorpo(v); n = R.filter(function (i) { return f(i); }).length; }
      else n = c[v] || 0;
      e.parentNode.querySelector("i").textContent = fmt(n); e.parentNode.classList.toggle("z", !n);
    });
  }
  function urlFiltros() {
    if (!window.history || !history.replaceState) return;
    var u = new URL(location.href);
    ["mun", "origem", "fin", "usuario", "rio"].forEach(function (k) { u.searchParams.delete(k); });
    marcados("m").slice(0, 40).forEach(function (v) { u.searchParams.append("mun", DIC.m[+v]); });
    marcados("co").slice(0, 40).forEach(function (v) { u.searchParams.append("rio", v); });
    marcados("c").forEach(function (v) { u.searchParams.append("origem", v); });
    ORD_FG.forEach(function (g) { if (FGFI[g].length && grupoTodo(g)) u.searchParams.append("fin", g); });
    if (SEL >= 0) u.searchParams.set("usuario", C.id[SEL]);
    history.replaceState(null, "", u.toString());
  }
  function leUrl() {
    var u = new URL(location.href), S = u.searchParams, nm = DIC.m.map(norm);
    S.getAll("mun").forEach(function (m) { var k = nm.indexOf(norm(m)); if (k >= 0) F.m[k] = 1; });
    S.getAll("origem").forEach(function (o) { if (ORIG[o]) F.c[o] = 1; });
    S.getAll("rio").forEach(function (r) { r = r.trim(); if (!r) return; var e = DIC.co.filter(function (n) { return norm(n) === norm(r); })[0]; F.co[e || r] = 1; });
    S.getAll("fin").forEach(function (g) { if (FG[g]) (FGFI[g] || []).forEach(function (x) { F.fi[x] = 1; }); });
    return S.get("usuario");
  }

  // ------------------------------------------------------------------ indicadores
  function kpis() {
    var vig = 0, q = 0, v = 0, pv = 0, np = 0, mun = {}, n = FILT.length, ms = marcados("sit").length;
    for (var k = 0; k < n; k++) {
      var i = FILT[k];
      mun[C.m[i]] = 1;
      if (emVigor(i)) vig++;
      if (soma(i)) { var z = vazao(i); if (z != null) q += z; if (C.va[i] != null) v += C.va[i]; }
      if (SITV[i] === "pre") { np++; if (C.va[i] != null) pv += C.va[i]; }
    }
    var K = [
      [fmt(n), "interferências cadastradas na seleção"],
      [fmt(vig) + " <small style='font-size:.6em;color:#52606d'>(" + (n ? fmt(100 * vig / n) : 0) + "%)</small>", "com ato em vigor hoje" + (np && !ms ? "; à parte, " + fmt(np) + " outorga" + (np > 1 ? "s preventivas" : " preventiva") : "")],
      [fmtA(v / 1e6), ms ? "milhões de m³/ano nas situações marcadas (sem lançamentos)" : "milhões de m³/ano outorgados ou dispensados (captações em vigor)" + (pv ? ". Fora do total: " + fmtA(pv / 1e6) + " milhões só reservados por outorga preventiva" : "")],
      [fmtA(v / 31536000), "m³/s em média (esse volume distribuído no ano; a soma das vazões máximas é " + fmtA(q / 3600) + " m³/s)"],
      [fmt(Object.keys(mun).length), "municípios"]
    ];
    document.getElementById("cr-kpis").innerHTML = K.map(function (x) { return "<div class='cr-kpi'><b>" + x[0] + "</b><span>" + x[1] + "</span></div>"; }).join("");
  }
  var IN_LANC = -1;

  // ------------------------------------------------------------------ mapa
  function iniciaMapa() {
    var el = document.getElementById("cr-map");
    if (!window.L) { el.innerHTML = "<p style='padding:12px'>O mapa não carregou; as mesmas informações estão na tabela abaixo.</p>"; return; }
    // um único canvas para pontos, anel de seleção e municípios: um segundo canvas por cima captura o mouse
    // e os pontos de baixo deixam de responder ao clique e ao passar o mouse
    REND = L.canvas({ padding: .4, tolerance: 4 });
    mapa = L.map(el, { zoomSnap: .25, minZoom: 5, maxZoom: 17, scrollWheelZoom: false, preferCanvas: true, renderer: REND });
    mapa.on("click", function () { if (SEL >= 0) fecha(); });   // clique no fundo do mapa desmarca
    var liga = function () { mapa.scrollWheelZoom.enable(); };
    mapa.on("focus", liga); el.addEventListener("mousedown", liga, true);
    mapa.on("mouseout blur", function () { mapa.scrollWheelZoom.disable(); });
    var esri = function (s, o) { return L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/" + s + "/MapServer/tile/{z}/{y}/{x}", L.extend({ crossOrigin: true }, o || {})); };
    var fundos = {
      "Mapa claro": L.layerGroup([esri("Canvas/World_Light_Gray_Base", { maxZoom: 16, attribution: "Mapa base © Esri" }), esri("Canvas/World_Light_Gray_Reference", { maxZoom: 16, pane: "shadowPane", opacity: .85 })]),
      "Topográfico": esri("World_Topo_Map", { maxZoom: 18, attribution: "Mapa © Esri" }),
      "Satélite": esri("World_Imagery", { maxZoom: 18, attribution: "Imagem © Esri" })
    };
    fundos["Mapa claro"].addTo(mapa);
    mapa.createPane("crLim"); mapa.getPane("crLim").style.zIndex = 390; mapa.getPane("crLim").style.pointerEvents = "none";
    // padrão (pedido do usuário em 22/12/2026): mapa claro + contorno da Bahia + RPGA; municípios e bacias opcionais
    var lim = L.layerGroup().addTo(mapa), rp = L.layerGroup().addTo(mapa), mu = L.layerGroup(), ba = L.layerGroup(), ri = L.layerGroup();
    var LIMR = L.canvas({ pane: "crLim", padding: .4 });   // contornos num canvas próprio, sem capturar o mouse (pane sem pointer-events)
    var IDXC = [];   // feições com nome de cada camada, para mostrar o nome sob o mouse (o canvas das camadas não recebe o mouse)
    function compacto(c, cam, est) {
      var ix = { cam: cam, rot: est.rot, ordem: est.ordem, linha: !!est.linha, fs: [] };
      if (est.rot != null) IDXC.push(ix);
      var sty = L.extend({}, est); delete sty.rot; delete sty.ordem; delete sty.linha;
      (c.f || []).forEach(function (f) {
        var ll = f.g.map(function (a) { return a.map(function (p) { return [p[1], p[0]]; }); });
        if (f.n && est.rot != null) {
          var b = [90, 180, -90, -180];
          ll.forEach(function (a) { a.forEach(function (p) { if (p[0] < b[0]) b[0] = p[0]; if (p[1] < b[1]) b[1] = p[1]; if (p[0] > b[2]) b[2] = p[0]; if (p[1] > b[3]) b[3] = p[1]; }); });
          ix.fs.push({ n: f.n, t: f.t || "", g: ll, b: b });
        }
        if (est.linha) {   // rios: linhas (permanentes cheias, intermitentes tracejadas), sem capturar o mouse
          var inter = /Intermitente/.test(f.t || "");
          cam.addLayer(L.polyline(ll, { pane: "crLim", renderer: LIMR, interactive: false, color: est.color, weight: inter ? .8 : 1.4, opacity: inter ? .6 : .85, dashArray: inter ? "4 3" : null }));
          return;
        }
        cam.addLayer(L.polygon(ll, L.extend({ pane: "crLim", renderer: LIMR, interactive: false, fill: false }, sty)));
      });
    }
    // ponto dentro do polígono (par-ímpar em todos os anéis: vale para ilhas e buracos)
    function dentro(g, y, x) {
      var c = false;
      g.forEach(function (a) { for (var i = 0, j = a.length - 1; i < a.length; j = i++) { var yi = a[i][0], xi = a[i][1], yj = a[j][0], xj = a[j][1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } });
      return c;
    }
    // rio mais perto do mouse, até 7 px
    function rioPerto(ix, px, ll) {
      var q = mapa.containerPointToLatLng(px.add([7, 7])), dy = Math.abs(q.lat - ll.lat), dx = Math.abs(q.lng - ll.lng), best = null, bd = 7.01;
      ix.fs.forEach(function (f) {
        var b = f.b; if (ll.lat < b[0] - dy || ll.lat > b[2] + dy || ll.lng < b[1] - dx || ll.lng > b[3] + dx) return;
        f.g.forEach(function (a) {
          var p0 = null;
          a.forEach(function (p) {
            var p1 = mapa.latLngToContainerPoint(p);
            if (p0) { var d = L.LineUtil.pointToSegmentDistance(px, p0, p1); if (d < bd) { bd = d; best = f; } }
            p0 = p1;
          });
        });
      });
      return best;
    }
    var TIPCAM = false, pend = null;
    function nomesSob(e) {
      if (REND._hoveredLayer) { TIPCAM = false; return; }   // ponto (ou município do mapa por município) já mostra a sua dica
      var ll = e.latlng, lin = [];
      IDXC.forEach(function (ix) {
        if (!mapa.hasLayer(ix.cam) || !ix.fs.length) return;
        if (ix.linha) {
          var r = rioPerto(ix, e.containerPoint, ll);
          if (r) lin.push([ix.ordem, "<b>" + esc(r.n) + "</b>" + (r.t ? " <span style='opacity:.8'>· " + esc(r.t.toLowerCase()) + "</span>" : "")]);
          return;
        }
        for (var k = 0; k < ix.fs.length; k++) {
          var f = ix.fs[k], b = f.b;
          if (ll.lat < b[0] || ll.lat > b[2] || ll.lng < b[1] || ll.lng > b[3] || !dentro(f.g, ll.lat, ll.lng)) continue;
          lin.push([ix.ordem, (ix.rot ? "<span style='opacity:.8'>" + ix.rot + ":</span> " : "") + esc(f.n)]);
          break;
        }
      });
      if (lin.length) { lin.sort(function (a, b) { return a[0] - b[0]; }); tip(lin.map(function (x) { return x[1]; }).join("<br>"), e.originalEvent); TIPCAM = true; }
      else if (TIPCAM) { tip(null); TIPCAM = false; }
    }
    mapa.on("mousemove", function (e) {
      if (!pend) requestAnimationFrame(function () { var ev = pend; pend = null; if (ev) nomesSob(ev); });
      pend = e;
    });
    mapa.on("mouseout", function () { pend = null; if (TIPCAM) { tip(null); TIPCAM = false; } });
    // carrega na hora em que a camada é ligada (municípios e bacias são arquivos maiores)
    function sobDemanda(cam, arq, est) {
      var feito = false;
      function carrega() { if (feito) return; feito = true; json(CAM + arq).then(function (c) { compacto(c, cam, est); }).catch(function () { feito = false; }); }
      if (mapa.hasLayer(cam)) carrega();
      cam.on("add", carrega);
    }
    sobDemanda(lim, "limite.json", { color: "#17212b", weight: 1.6, opacity: .8 });
    sobDemanda(rp, "rpga.json", { color: "#4a5a6a", weight: 1.1, opacity: .75, dashArray: "4 3", rot: "", ordem: 4 });   // nomes já começam com "RPGA"
    sobDemanda(mu, "municipios.json", { color: "#8a949e", weight: .6, opacity: .8, rot: "Município", ordem: 2 });
    sobDemanda(ba, "bacias.json", { color: "#1b64be", weight: .9, opacity: .7, rot: "Bacia", ordem: 3 });
    sobDemanda(ri, "rios_principais.json", { linha: true, color: "#1565c0", rot: "", ordem: 1 });   // ~1,2 MB: só ao ligar
    L.control.layers(fundos, { "Limite da Bahia": lim, "RPGA (regiões de gestão das águas)": rp, "Municípios": mu, "Bacias hidrográficas": ba, "Rios": ri }, { collapsed: true, position: "topright" }).addTo(mapa);
    L.control.scale({ imperial: false, position: "bottomright" }).addTo(mapa);
    mapa.fitBounds([[-18.4, -46.6], [-8.5, -37.3]]);
    camPts = L.layerGroup().addTo(mapa);
    camMun = L.layerGroup();
    LEGM = L.control({ position: "bottomleft" });
    LEGM.onAdd = function () { var d = L.DomUtil.create("div", "cr-lmap leaflet-control"); L.DomEvent.disableClickPropagation(d); L.DomEvent.disableScrollPropagation(d); return d; };
    LEGM.addTo(mapa);
    mapa.on("zoomend", function () { if (MODO_MAPA === "pts") estiloPts(); });
    if (window.INEMA && INEMA.ferramentasMapa) try { INEMA.ferramentasMapa(mapa); } catch (e) { /* opcional */ }
  }
  function raio() { var z = mapa.getZoom(); return z < 7 ? 3.2 : z < 9 ? 4 : z < 11 ? 5 : 6.5; }
  function marcador(i) {
    if (MKS[i]) return MKS[i];
    var g = FG[C.fg[i]] || FG.out;
    var mk = L.circleMarker([C.la[i], C.lo[i]], { renderer: REND, radius: raio(), color: "#fff", weight: .8, fillColor: g.c, fillOpacity: .9, opacity: .9 });
    mk._ix = i;
    mk.on("click", function (e) { L.DomEvent.stopPropagation(e); if (SEL === i) fecha(); else abre(i, false); });   // clicar de novo desmarca
    mk.on("mouseover", function (e) { tip(resumoTip(i), e.originalEvent); });
    mk.on("mouseout", function () { tip(null); });
    MKS[i] = mk; return mk;
  }
  function resumoTip(i) {
    var z = vazao(i);
    return "<b>" + esc(C.rs[i] || "Usuário não informado") + "</b><br>" + esc(nomeD("fi", i) || "") + " · " + esc(nomeD("in", i) || "") +
      "<br>" + esc(nomeD("m", i) || "") + (z != null ? " · " + fmtA(z) + " m³/h" : "") + "<br><span style='opacity:.8'>" + esc(SIT[SITV[i]].n) + "</span>";
  }
  function estiloPts() { var r = raio(); camPts.eachLayer(function (m) { m.setRadius(r); }); }
  var SELMK = null;
  function desenhaMapa() {
    if (!mapa) return;
    document.getElementById("cr-mapn").textContent = MODO_MAPA === "pts" ? fmt(FILT.length) + " pontos no mapa" : "";
    // o ponto sob o mouse pode sair do mapa com o filtro: limpa a dica e o "ponto em foco" do canvas
    tip(null);
    if (REND && REND._hoveredLayer) { REND._hoveredLayer = null; if (REND._container) L.DomUtil.removeClass(REND._container, "leaflet-interactive"); }
    if (MODO_MAPA === "pts") {
      if (mapa.hasLayer(camMun)) mapa.removeLayer(camMun);
      if (!mapa.hasLayer(camPts)) camPts.addTo(mapa);
      camPts.clearLayers();
      // ordem de desenho: maiores vazões por cima
      var ord = FILT.slice().sort(function (a, b) { return (vazao(a) || 0) - (vazao(b) || 0); });
      var r = raio();
      for (var k = 0; k < ord.length; k++) { var m = marcador(ord[k]); m.setRadius(r); camPts.addLayer(m); }
      legendaPts();
    } else {
      if (mapa.hasLayer(camPts)) mapa.removeLayer(camPts);
      if (!mapa.hasLayer(camMun)) camMun.addTo(mapa);
      desenhaMun();
    }
    marcaSel();
  }
  function marcaSel() {
    if (SELMK) { mapa.removeLayer(SELMK); SELMK = null; }
    if (SEL < 0 || !mapa) return;
    SELMK = L.circleMarker([C.la[SEL], C.lo[SEL]], { renderer: REND, radius: 11, color: "#0b2f55", weight: 3, fill: false, interactive: false }).addTo(mapa);
  }
  function legendaPts() {
    var c = {}; semFiltro("fi").forEach(function (i) { c[C.fg[i]] = (c[C.fg[i]] || 0) + 1; });
    var d = LEGM.getContainer(), min = d.classList.contains("min");
    d.innerHTML = "<div class='t'><span>Finalidade</span><button type='button' style='all:unset;cursor:pointer;color:#0b4f8a' id='cr-lmin' aria-expanded='" + !min + "'>" + (min ? "mostrar" : "ocultar") + "</button></div><div class='cr-lc'>" +
      ORD_FG.map(function (g) {
        return "<button type='button' data-lfg='" + g + "' aria-pressed='" + grupoAtivo(g) + "' title='Marcar ou desmarcar esta finalidade'><i style='background:" + FG[g].c + "'></i>" + esc(FG[g].n) + "<span class='c'>" + fmt(c[g] || 0) + "</span></button>";
      }).join("") + "<small>Clique para marcar uma ou mais; clique de novo para desmarcar. Pontos maiores por cima conforme a vazão. Clique num ponto para ver a ficha.</small></div>";
  }
  function desenhaMun() {
    camMun.clearLayers();
    if (!MUNGEO) { carregaMun().then(desenhaMun).catch(function () { /* sem malha */ }); return; }
    var agg = {}, k, i, R = semFiltro("m"), temM = marcados("m").length, selM = {}; marcados("m").forEach(function (v) { selM[norm(DIC.m[+v])] = 1; });
    for (k = 0; k < R.length; k++) {
      i = R[k]; var nm = norm(DIC.m[C.m[i]]); var a = agg[nm] || (agg[nm] = { n: 0, q: 0, v: 0 });
      a.n++; if (soma(i)) { var z = vazao(i); if (z != null) a.q += z; if (C.va[i] != null) a.v += C.va[i]; }
    }
    var vals = Object.keys(agg).map(function (x) { return agg[x][MET_MUN]; }).filter(function (x) { return x > 0; }).sort(function (a, b) { return a - b; });
    var cortes = [.2, .4, .6, .8].map(function (p) { return vals.length ? vals[Math.floor(p * (vals.length - 1))] : 0; });
    function cor(x) { if (!x) return null; for (var j = 0; j < 4; j++) if (x <= cortes[j]) return SEQ[j]; return SEQ[4]; }
    var SELP = [];
    MUNGEO.forEach(function (f) {
      var a = agg[norm(f.n)], x = a ? a[MET_MUN] : 0, c = cor(x), mk = selM[norm(f.n)], bd = mk ? { weight: 2.5, color: "#0b2f55" } : { weight: .7, color: "#fff" };
      var dica = "<b>" + esc(f.n) + "</b><br>" + (a ? fmt(a.n) + " interferências<br>" + fmtA(a.q) + " m³/h de vazão máxima<br>" + fmt(a.v) + " m³/ano" : "nenhuma com os outros filtros") + (a ? "<br><i>" + (mk ? "clique para desmarcar" : "clique para marcar") + "</i>" : "");
      var pg = L.polygon(f.g.map(function (an) { return an.map(function (p) { return [p[1], p[0]]; }); }), { renderer: REND, color: bd.color, weight: bd.weight, fillColor: c || "#f4f6f8", fillOpacity: temM && !mk ? .3 : c ? .9 : .6 });
      pg.on("mouseover", function (e) { pg.setStyle({ weight: 2, color: "#17212b" }); tip(dica, e.originalEvent); });
      pg.on("mousemove", function (e) { tip(dica, e.originalEvent); });
      pg.on("mouseout", function () { pg.setStyle(bd); tip(null); });
      pg.on("click", function (e) { L.DomEvent.stopPropagation(e); var j = DIC.m.map(norm).indexOf(norm(f.n)); if (j >= 0 && (a || mk)) { alterna("m", String(j)); sincronizaControles(); aplica(); } });
      camMun.addLayer(pg); if (mk) SELP.push(pg);
    });
    SELP.forEach(function (p) { p.bringToFront(); });
    var un = MET_MUN === "n" ? "" : MET_MUN === "q" ? " m³/h" : " m³/ano";
    function lg(x) { return MET_MUN === "n" ? fmt(x) : curto(x); }
    var d = LEGM.getContainer();
    d.innerHTML = "<div class='t'><span>" + (MET_MUN === "n" ? "Interferências" : MET_MUN === "q" ? "Vazão máxima (m³/h)" : "Volume anual (m³)") + "</span></div><div class='cr-lc'>" +
      SEQ.map(function (c, j) { return "<div style='display:flex;align-items:center;gap:6px'><i class='q' style='background:" + c + "'></i>" + (j < 4 ? "até " + lg(cortes[j]) : "acima de " + lg(cortes[3])) + un + "</div>"; }).join("") +
      "<div style='display:flex;align-items:center;gap:6px'><i class='q' style='background:#f4f6f8'></i>nenhuma</div><small>" + (MET_MUN === "n" ? "" : txtSoma().charAt(0).toUpperCase() + txtSoma().slice(1) + ". ") + "Faixas pelos quintis da seleção. Clique num município para marcar um ou mais; clique de novo para desmarcar.</small></div>";
  }
  function carregaMun() {
    var p = window.INEMA && INEMA.municipios ? INEMA.municipios() : json(CDN + "@main/comum/municipios.json");
    return p.then(function (c) { MUNGEO = c.f; });
  }

  // ------------------------------------------------------------------ ficha
  var DET = {}, DETP = {};
  function detalhe(i) {
    var k = i % (D.nped || 16), nome = (k < 10 ? "0" : "") + k + ".json";
    if (DET[k]) return Promise.resolve(DET[k]);
    if (!DETP[k]) DETP[k] = baseDados().then(function (b) { return json(b + "ceurh/detalhe/" + nome); }).then(function (j) { DET[k] = j; return j; }, function (e) { DETP[k] = null; throw e; });
    return DETP[k];
  }
  function abre(i, centra) {
    SEL = i;
    fichaHtml(i, null);
    detalhe(i).then(function (j) { if (SEL === i) fichaHtml(i, j); }).catch(function () { /* fica sem os detalhes */ });
    if (mapa) {
      marcaSel();
      if (centra) mapa.setView([C.la[i], C.lo[i]], Math.max(mapa.getZoom(), 11));
    }
    desenhaTabela();
    urlFiltros();
  }
  function fichaHtml(i, det) {
    var el = document.getElementById("cr-ficha"), g = FG[C.fg[i]] || FG.out, s = SIT[SITV[i]], o = ORIG[C.c[i]];
    var dd = {}; if (det) { var v = det.r[C.id[i]] || []; det.campos.forEach(function (c, j) { dd[c] = v[j]; }); }
    var df = C.df[i], indet = df && df >= 21000101;
    var linhas = [
      ["Empreendimento", C.em[i] || C.rs[i]],
      ["CPF/CNPJ", (C.dc[i] || "–") + (C.tp[i] ? " · " + (C.tp[i] === "PF" ? "pessoa física" : "pessoa jurídica") : "")],
      ["Município", (nomeD("m", i) || "–") + (nomeD("te", i) ? " · Território " + nomeD("te", i) : "")],
      ["RPGA", nomeD("rp", i)],
      ["Comitê de bacia", dd.cb != null ? DIC.cb[dd.cb] : null],
      [nomeD("ch", i) ? "Corpo hídrico (informado no cadastro)" : "Corpo hídrico", nomeD("co", i)],
      ["Trecho na base hidrográfica da ANA", nomeD("ch", i)],
      ["Coordenadas", fmt(C.la[i], 5) + "; " + fmt(C.lo[i], 5)],
      ["Finalidade", nomeD("fi", i)],
      ["Interferência", nomeD("in", i)],
      ["Tipo de outorga", nomeD("to", i)],
      ["Situação no cadastro", nomeD("si", i)],
      ["Ato", (nomeD("at", i) || "–") + (C.na[i] ? " nº " + C.na[i] : "")],
      ["Processo", dd.pr],
      ["Emitido por", nomeD("or", i)],
      ["Validade", C.di[i] || df ? dataBR(C.di[i]) + " a " + (indet ? "prazo indeterminado" : df ? dataBR(df) : C.sp && C.sp[i] ? "sem prazo" : "não informada") + (SITV[i] === "pro" ? " (prorrogada, segundo o cadastro da ANA, que não informa a nova data)" : "") : null],
      ["Operação", dd.op != null ? DIC.op[dd.op] : null],
      ["Nº no CNARH", dd.nc],
      ["Código da interferência", C.id[i]]
    ];
    var poco = C.c[i] === "sub" ? [
      ["Tipo de poço", dd.pt != null ? DIC.pt[dd.pt] : null], ["Profundidade", dd.pf != null ? fmtA(dd.pf) + " m" : null],
      ["Vazão no teste de bombeamento", dd.qt != null ? fmtA(dd.qt) + " m³/h" : null], ["Nível estático", dd.ne != null ? fmtA(dd.ne) + " m" : null],
      ["Nível dinâmico", dd.nd != null ? fmtA(dd.nd) + " m" : null], ["Aquífero", dd.aq != null ? DIC.aq[dd.aq] : null]
    ].filter(function (l) { return l[1] != null; }) : [];
    el.innerHTML = "<h3>" + esc(C.rs[i] || "Usuário não informado") + "</h3>" +
      "<p class='cr-meta'>" + esc(o.n) + "</p>" +
      "<span class='cr-badge' style='background:" + s.c + ";color:" + s.t + "'>" + esc(s.n) + "</span>" +
      (SITV[i] === "pre" || SITV[i] === "pro" ? "<p class='cr-nota' style='margin:2px 0 6px'>" + esc(s.d.charAt(0).toUpperCase() + s.d.slice(1)) + ".</p>" : "") +
      "<span class='cr-badge' style='background:#fff'><i style='background:" + g.c + "'></i>" + esc(g.n) + "</span>" +
      (C.va[i] != null && vazao(i) != null && C.va[i] < vazao(i) ? "<p class='cr-priv' style='background:#fff6dd;border-color:#e3c46b;color:#5c4400;margin:6px 0'>Valores possivelmente incoerentes no cadastro: o volume anual é menor que uma hora da vazão declarada (a vazão pode ter sido preenchida com o volume).</p>" : "") +
      "<div class='cr-num'><div><b>" + fmtA(C.qx[i]) + "</b><span>vazão máxima (m³/h)</span></div><div><b>" + fmtA(C.qm[i]) + "</b><span>vazão média (m³/h)</span></div><div><b>" + fmt(C.va[i]) + "</b><span>volume anual (m³)</span></div></div>" +
      "<dl class='cr-dl'>" + linhas.filter(function (l) { return l[1] != null && l[1] !== ""; }).map(function (l) { return "<dt>" + esc(l[0]) + "</dt><dd>" + esc(l[1]) + "</dd>"; }).join("") + "</dl>" +
      (poco.length ? "<h4 class='cr-h4'>Poço</h4><dl class='cr-dl'>" + poco.map(function (l) { return "<dt>" + esc(l[0]) + "</dt><dd>" + esc(l[1]) + "</dd>"; }).join("") + "</dl>" : "") +
      (dd.mensal ? "<h4 class='cr-h4'>Uso declarado mês a mês (m³)</h4><div class='cr-mes'>" + graficoMes(dd.mensal) + "</div>" : (det ? "" : "<p class='cr-nota'>Carregando os detalhes…</p>")) +
      "<div style='display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 0'><button type='button' class='cr-btn' id='cr-vermapa'>Ver no mapa</button><button type='button' class='cr-btn' id='cr-link'>Copiar link desta ficha</button><button type='button' class='cr-btn' id='cr-fecha'>Fechar</button></div>" +
      "<p class='cr-nota'>Dados como declarados no CNARH. Vazões em m³/h; volume anual é a soma dos meses declarados.</p>";
    document.getElementById("cr-vermapa").onclick = function () { if (mapa) { mapa.setView([C.la[i], C.lo[i]], Math.max(mapa.getZoom(), 12)); document.getElementById("cr-map").scrollIntoView({ block: "center", behavior: "smooth" }); } };
    document.getElementById("cr-link").onclick = function (e) {
      var u = new URL(location.href); u.search = "?usuario=" + C.id[i];
      var b = e.currentTarget;
      (navigator.clipboard ? navigator.clipboard.writeText(u.toString()) : Promise.reject()).then(function () { b.textContent = "Link copiado"; }, function () { b.textContent = u.toString(); });
    };
    document.getElementById("cr-fecha").onclick = fecha;
  }
  function fecha() { SEL = -1; tip(null); resumoLateral(); marcaSel(); desenhaTabela(); urlFiltros(); }
  function graficoMes(v) {
    var M = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"], NM = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
    var mx = Math.max.apply(null, v.map(function (x) { return x || 0; })) || 1, W = 360, H = 120, b = (W - 10) / 12;
    var s = "<svg viewBox='0 0 " + W + " " + (H + 18) + "' role='img' aria-label='Uso declarado por mês: " + v.map(function (x, j) { return NM[j] + " " + fmt(x || 0) + " m³"; }).join("; ") + "'>";
    s += "<line x1='0' x2='" + W + "' y1='" + H + "' y2='" + H + "' stroke='#c9d2db'/>";
    v.forEach(function (x, j) {
      var h = (x || 0) / mx * (H - 16), xx = 5 + j * b;
      if (h > 0) s += "<path d='M" + (xx + 3) + "," + H + "v" + (-Math.max(h - 3, 0)) + "q0,-3 3,-3h" + (b - 12) + "q3,0 3,3v" + Math.max(h - 3, 0) + "z' fill='#257de0'><title>" + NM[j] + ": " + fmt(x || 0) + " m³</title></path>";
      s += "<text x='" + (xx + b / 2) + "' y='" + (H + 14) + "' text-anchor='middle'>" + M[j] + "</text>";
    });
    var jm = v.indexOf(Math.max.apply(null, v));
    s += "<text x='" + (5 + jm * b + b / 2) + "' y='" + (H - (v[jm] || 0) / mx * (H - 16) - 4) + "' text-anchor='middle' style='fill:#17212b'>" + fmtA((v[jm] || 0) / 1000) + " mil</text>";
    return s + "</svg>";
  }
  function resumoLateral() {
    var el = document.getElementById("cr-ficha");
    var agg = {}; FILT.forEach(function (i) { var m = C.m[i]; var a = agg[m] || (agg[m] = { n: 0, q: 0 }); a.n++; var z = vazao(i); if (z != null && soma(i)) a.q += z; });
    var top = Object.keys(agg).map(function (m) { return [+m, agg[m]]; }).sort(function (a, b) { return b[1].q - a[1].q; }).slice(0, 12);
    var porO = {}; FILT.forEach(function (i) { porO[C.c[i]] = (porO[C.c[i]] || 0) + 1; });
    el.innerHTML = "<p class='cr-vazio'><b>Clique num ponto do mapa ou numa linha da tabela</b> para ver a ficha do usuário: finalidade, ato, validade, vazões e uso mês a mês.</p>" +
      "<h4 class='cr-h4'>Na seleção atual</h4><table class='cr-rank'><tbody>" + ORD_ORIG.map(function (o) { return "<tr><td><span class='cr-dot' style='background:" + ORIG[o].c + "'></span>" + esc(ORIG[o].n) + "</td><td class='n'>" + fmt(porO[o] || 0) + "</td></tr>"; }).join("") + "</tbody></table>" +
      "<h4 class='cr-h4'>Municípios com maior vazão (m³/h)</h4><table class='cr-rank'><tbody>" +
      (top.length ? top.map(function (t) { return "<tr><td><button type='button' data-fm='" + t[0] + "' aria-pressed='" + !!F.m[t[0]] + "' title='" + (F.m[t[0]] ? "Desmarcar" : "Marcar") + " este município'>" + (F.m[t[0]] ? "✓ " : "") + esc(DIC.m[t[0]]) + "</button></td><td class='n'>" + fmtA(t[1].q) + "</td><td class='n'>" + fmt(t[1].n) + " int.</td></tr>"; }).join("") : "<tr><td>Nenhum registro na seleção.</td></tr>") +
      "</tbody></table><p class='cr-nota'>Vazão máxima somada das captações, " + txtSoma() + " (não inclui lançamentos).</p>";
  }

  // ------------------------------------------------------------------ gráficos (SVG)
  function barrasH(id, itens, opc) {
    // itens: [{k, n, v, c, rot}] — barras horizontais finas, valor à direita, clique filtra
    var el = document.getElementById(id); opc = opc || {};
    if (!itens.length) { el.innerHTML = "<p class='cr-vazio'>Nenhum registro na seleção.</p>"; return; }
    var W = 560, LW = opc.lw || 200, h = 22, g = 6, H = itens.length * (h + g), mx = Math.max.apply(null, itens.map(function (x) { return x.v; })) || 1, VW = 86;
    var s = "<svg viewBox='0 0 " + W + " " + H + "' role='img' aria-label='" + esc(opc.aria || "") + "'>";
    itens.forEach(function (x, j) {
      var y = j * (h + g), bw = Math.max(2, (W - LW - VW - 8) * x.v / mx);
      s += "<g class='b" + (opc.sel ? opc.sel(x.k) ? " on" : " off" : "") + "' data-k='" + esc(x.k) + "' tabindex='0' role='button' aria-pressed='" + !!(opc.sel && opc.sel(x.k)) + "' aria-label='" + esc(x.rot + ": " + x.txt) + "'>" +
        "<rect class='h' x='0' y='" + (y - 2) + "' width='" + W + "' height='" + (h + g) + "'/>" +
        "<text x='" + (LW - 8) + "' y='" + (y + h / 2 + 4) + "' text-anchor='end'>" + esc(x.rot.length > 30 ? x.rot.slice(0, 29) + "…" : x.rot) + "</text>" +
        "<path class='m' d='M" + LW + "," + y + "h" + Math.max(bw - 4, 0) + "q4,0 4,4v" + (h - 8) + "q0,4 -4,4h" + (-Math.max(bw - 4, 0)) + "z' fill='" + (x.c || "#257de0") + "'/>" +
        "<text class='v' x='" + (LW + bw + 6) + "' y='" + (y + h / 2 + 4) + "'>" + esc(x.txt) + "</text><title>" + esc(x.rot + ": " + x.txt + (x.extra ? " · " + x.extra : "")) + "</title></g>";
    });
    el.innerHTML = s + "</svg>";
    Array.prototype.forEach.call(el.querySelectorAll("g.b"), function (b) {
      var f = function () { if (opc.clique) opc.clique(b.getAttribute("data-k")); };
      b.addEventListener("click", f); b.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); f(); } });
      b.addEventListener("mousemove", function (e) { var t = b.querySelector("title"); tip(esc(t.textContent), e); });
      b.addEventListener("mouseleave", function () { tip(null); });
    });
  }
  function graficos() {
    // finalidade
    var a = {}; ORD_FG.forEach(function (g) { a[g] = { n: 0, q: 0, v: 0 }; });
    var porSit = {}; ORD_SIT.forEach(function (s) { porSit[s] = 0; });
    var porMun = {}, porAno = {};
    // cada gráfico mostra também os itens não marcados do próprio filtro (mais claros), para poder marcar outro
    var totSit = 0;
    semFiltro("fi").forEach(function (i) {
      var x = a[C.fg[i]] || a.out; x.n++;
      if (soma(i)) { var z = vazao(i); if (z != null) x.q += z; if (C.va[i] != null) x.v += C.va[i]; }
    });
    semFiltro("sit").forEach(function (i) { porSit[SITV[i]]++; totSit++; });
    semFiltro("m").forEach(function (i) { porMun[C.m[i]] = (porMun[C.m[i]] || 0) + 1; });
    FILT.forEach(function (i) {
      var an = ano(i); if (an && an >= 1990) { var pa = porAno[an] || (porAno[an] = { sub: 0, est: 0, fed: 0 }); pa[C.c[i]]++; }
    });
    var un = GRAF_FIN === "n" ? "" : GRAF_FIN === "q" ? " m³/h" : " m³/ano";
    document.getElementById("cr-gfin-s").textContent = (GRAF_FIN === "n" ? "Número de interferências." : GRAF_FIN === "q" ? "Soma da vazão máxima declarada (m³/h), sem lançamentos; " + txtSoma() + "." : "Soma do volume anual declarado (m³/ano), sem lançamentos; " + txtSoma() + ".") + " Clique para marcar uma ou mais; clique de novo para desmarcar.";
    var itf = ORD_FG.filter(function (g) { return a[g].n; }).map(function (g) { var v = a[g][GRAF_FIN]; return { k: g, v: v, c: FG[g].c, rot: FG[g].n, txt: (GRAF_FIN === "v" ? fmtA(v / 1e6) + " mi m³" : (GRAF_FIN === "n" ? fmt(v) : fmtA(v)) + un), extra: fmt(a[g].n) + " interferências" }; });
    itf.sort(function (x, y) { return y.v - x.v; });
    barrasH("cr-gfin", itf, { aria: "Interferências por finalidade", lw: 210, sel: marcados("fi").length ? grupoAtivo : null, clique: function (k) { alternaGrupo(k); sincronizaControles(); aplica(); } });
    // situação
    barrasH("cr-gsit", ORD_SIT.filter(function (s) { return porSit[s]; }).map(function (s) { return { k: s, v: porSit[s], c: SIT[s].c === "#dfe5eb" ? "#b8c2cc" : SIT[s].c, rot: SIT[s].n, txt: fmt(porSit[s]) + " (" + fmt(100 * porSit[s] / totSit) + "%)", extra: SIT[s].d }; }),
      { aria: "Interferências por situação do ato", lw: 230, sel: marcados("sit").length ? function (k) { return F.sit[k]; } : null, clique: function (k) { alterna("sit", k); sincronizaControles(); aplica(); } });
    // municípios
    var tm = Object.keys(porMun).map(function (m) { return [+m, porMun[m]]; }).sort(function (x, y) { return y[1] - x[1]; });
    tm = tm.filter(function (t, j) { return j < 15 || F.m[t[0]]; }).slice(0, 25);   // os marcados aparecem mesmo fora dos 15 primeiros
    barrasH("cr-gmun", tm.map(function (t) { return { k: String(t[0]), v: t[1], c: "#257de0", rot: DIC.m[t[0]], txt: fmt(t[1]) }; }), { aria: "Municípios com mais interferências", lw: 190, sel: marcados("m").length ? function (k) { return F.m[k]; } : null, clique: function (k) { alterna("m", k); sincronizaControles(); aplica(); } });
    graficoAnos(porAno);
  }
  function graficoAnos(porAno) {
    var el = document.getElementById("cr-gano"), anos = Object.keys(porAno).map(Number).sort();
    document.getElementById("cr-gano-l").innerHTML = ORD_ORIG.map(function (o) { return "<span><i style='background:" + ORIG[o].c + "'></i>" + esc(ORIG[o].n) + "</span>"; }).join("");
    if (!anos.length) { el.innerHTML = "<p class='cr-vazio'>Nenhum ato com data na seleção.</p>"; return; }
    var a0 = anos[0], a1 = Math.max(anos[anos.length - 1], a0), n = a1 - a0 + 1, W = 560, H = 230, ML = 44, MB = 24, w = (W - ML - 4) / n;
    var mx = 0; anos.forEach(function (x) { var p = porAno[x]; mx = Math.max(mx, p.sub + p.est + p.fed); });
    var passo = Math.pow(10, Math.floor(Math.log10(mx || 1))), top = Math.ceil((mx || 1) / passo) * passo; if (top / passo > 6) passo *= 2;
    var y = function (v) { return H - MB - v / top * (H - MB - 10); };
    var s = "<svg viewBox='0 0 " + W + " " + H + "' role='img' aria-label='Atos emitidos por ano, de " + a0 + " a " + a1 + "'>";
    for (var t = 0; t <= top; t += passo) s += "<line x1='" + ML + "' x2='" + W + "' y1='" + y(t) + "' y2='" + y(t) + "' stroke='#edf1f5'/><text x='" + (ML - 6) + "' y='" + (y(t) + 4) + "' text-anchor='end'>" + fmt(t) + "</text>";
    var marca = n > 24 ? 5 : n > 12 ? 2 : 1;
    for (var k = 0; k < n; k++) {
      var an = a0 + k, p = porAno[an] || { sub: 0, est: 0, fed: 0 }, x = ML + 2 + k * w, base = 0, tot = p.sub + p.est + p.fed, segs = ORD_ORIG.filter(function (o) { return p[o]; });
      s += "<g class='b' data-k='" + an + "' tabindex='0' role='button' aria-label='" + an + ": " + fmt(tot) + " atos'><rect class='h' x='" + x + "' y='0' width='" + w + "' height='" + (H - MB) + "'/>";
      segs.forEach(function (o, j) {
        var y0 = y(base), y1 = y(base + p[o]), hh = Math.max(y0 - y1 - (j < segs.length - 1 ? 2 : 0), .5), bw = Math.max(w - 2, 1);
        var last = j === segs.length - 1, r = last ? Math.min(3, bw / 2, hh) : 0;
        s += last && r > 0 ? "<path class='m' d='M" + (x + 1) + "," + (y1 + hh) + "v" + (-(hh - r)) + "q0,-" + r + " " + r + ",-" + r + "h" + (bw - 2 * r) + "q" + r + ",0 " + r + "," + r + "v" + (hh - r) + "z' fill='" + ORIG[o].c + "'/>"
          : "<rect class='m' x='" + (x + 1) + "' y='" + y1 + "' width='" + bw + "' height='" + hh + "' fill='" + ORIG[o].c + "'/>";
        base += p[o];
      });
      s += "<title>" + an + ": " + fmt(tot) + " atos — " + ORD_ORIG.map(function (o) { return ORIG[o].curto + " " + fmt(p[o]); }).join(", ") + "</title></g>";
      if (an % marca === 0) s += "<text x='" + (x + w / 2) + "' y='" + (H - 8) + "' text-anchor='middle'>" + an + "</text>";
    }
    el.innerHTML = s + "</svg>";
    Array.prototype.forEach.call(el.querySelectorAll("g.b"), function (b) {
      var f = function () { var a = b.getAttribute("data-k"); F.a0 = F.a1 = F.a0 === a && F.a1 === a ? "" : a; sincronizaControles(); aplica(); };
      b.addEventListener("click", f); b.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); f(); } });
      b.addEventListener("mousemove", function (e) { tip(esc(b.querySelector("title").textContent), e); });
      b.addEventListener("mouseleave", function () { tip(null); });
    });
  }

  // ------------------------------------------------------------------ tabela
  function chave(i, k) {
    switch (k) {
      case "rs": return norm(C.rs[i]);
      case "m": case "co": case "fi": case "in": case "at": return norm(nomeD(k, i));
      case "qx": return vazao(i);
      default: return C[k][i];
    }
  }
  function ordena() {
    var k = ORDEM.k, d = ORDEM.d;
    FILT.sort(function (a, b) {
      var x = chave(a, k), y = chave(b, k);
      if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1;
      return (x < y ? -1 : x > y ? 1 : 0) * d;
    });
  }
  function desenhaTabela() {
    var n = FILT.length, np = Math.max(1, Math.ceil(n / POR_PAG)); if (PAG >= np) PAG = np - 1;
    document.getElementById("cr-cnt").textContent = fmt(n) + " interferências" + (n !== N ? " (de " + fmt(N) + ")" : "");
    var L = FILT.slice(PAG * POR_PAG, (PAG + 1) * POR_PAG);
    document.getElementById("cr-tb").innerHTML = L.length ? L.map(function (i) {
      var s = SIT[SITV[i]], g = FG[C.fg[i]] || FG.out, df = C.df[i];
      return "<tr" + (i === SEL ? " class='sel'" : "") + "><td><button type='button' class='nm' data-i='" + i + "'>" + esc(C.rs[i] || "Não informado") + "</button><small>" + esc(C.dc[i] || "") + (C.em[i] ? " · " + esc(C.em[i]) : "") + "</small></td>" +
        "<td>" + esc(nomeD("m", i) || "–") + "<small>" + esc(ORIG[C.c[i]].curto) + "</small></td>" +
        "<td class='ocm'>" + esc(nomeD("co", i) || (C.c[i] === "sub" ? "Poço" : "–")) + (nomeD("ch", i) ? "<small>base ANA: " + esc(nomeD("ch", i)) + "</small>" : "") + "</td>" +
        "<td class='fi'><span style='display:flex;align-items:baseline'><span class='cr-dot' style='background:" + g.c + ";flex:none'></span><span>" + esc(nomeD("fi", i) || "–") + "</span></span></td>" +
        "<td class='ocm'>" + esc(nomeD("in", i) || "–") + "</td>" +
        "<td class='ocm'>" + esc(nomeD("at", i) || "–") + (C.na[i] ? "<small>nº " + esc(C.na[i]) + "</small>" : "") + "</td>" +
        "<td>" + (df ? (df >= 21000101 ? "indeterminada" : dataBR(df)) : C.sp && C.sp[i] ? "sem prazo" : "–") + "<small style='color:" + ({ vig: "#1d6b2a", pro: "#0a6b5d", pre: "#5f4096", ven: "#a14a1c" }[SITV[i]] || "#52606d") + "'>" + esc(s.n) + "</small></td>" +
        "<td class='n'>" + fmtA(vazao(i)) + "</td><td class='n ocm'>" + fmt(C.va[i]) + "</td></tr>";
    }).join("") : "<tr><td colspan='9'>Nenhuma interferência com estes filtros. <button type='button' class='cr-btn' data-limpa='1'>Limpar filtros</button></td></tr>";
    document.getElementById("cr-pag").innerHTML = n > POR_PAG ? "<span>Página " + (PAG + 1) + " de " + fmt(np) + "</span>" +
      "<button type='button' class='cr-btn' data-pg='0'" + (PAG ? "" : " disabled") + ">« Primeira</button><button type='button' class='cr-btn' data-pg='" + (PAG - 1) + "'" + (PAG ? "" : " disabled") + ">‹ Anterior</button>" +
      "<button type='button' class='cr-btn' data-pg='" + (PAG + 1) + "'" + (PAG < np - 1 ? "" : " disabled") + ">Próxima ›</button><button type='button' class='cr-btn' data-pg='" + (np - 1) + "'" + (PAG < np - 1 ? "" : " disabled") + ">Última »</button>" : "";
    Array.prototype.forEach.call(document.querySelectorAll(P + ".cr-t th button"), function (b) {
      var k = b.getAttribute("data-ord"); b.querySelector("span").textContent = k === ORDEM.k ? (ORDEM.d > 0 ? "▲" : "▼") : "";
      b.parentNode.setAttribute("aria-sort", k === ORDEM.k ? (ORDEM.d > 0 ? "ascending" : "descending") : "none");
    });
  }

  // ------------------------------------------------------------------ CSV e "sobre"
  function baixaCsv() {
    var cab = ["codigo", "origem", "usuario (parcial)", "cpf_cnpj (parcial)", "tipo", "empreendimento (parcial)", "municipio", "rpga", "territorio", "latitude", "longitude", "corpo_hidrico", "corpo_hidrico_base_ana",
      "finalidade", "interferencia", "tipo_outorga", "situacao_cadastro", "tipo_ato", "numero_ato", "inicio", "fim", "situacao_hoje", "emitido_por", "vazao_media_m3h", "vazao_maxima_m3h", "volume_anual_m3"];
    var L = [cab].concat(FILT.map(function (i) {
      return [C.id[i], ORIG[C.c[i]].n, C.rs[i], C.dc[i], C.tp[i], C.em[i] || C.rs[i], nomeD("m", i), nomeD("rp", i), nomeD("te", i), C.la[i], C.lo[i], nomeD("co", i), nomeD("ch", i), nomeD("fi", i), nomeD("in", i), nomeD("to", i),
        nomeD("si", i), nomeD("at", i), C.na[i], C.di[i] ? dataBR(C.di[i]) : "", C.df[i] ? dataBR(C.df[i]) : "", SIT[SITV[i]].n, nomeD("or", i), C.qm[i], C.qx[i], C.va[i]];
    }));
    var nome = "cadastro_usuarios_agua_bahia_" + HOJE + ".csv";
    if (window.INEMA && INEMA.csv) { INEMA.csv(nome, L); return; }
    var t = L.map(function (l) { return l.map(function (v) { if (v == null) return ""; if (typeof v === "number") return String(v).replace(".", ","); v = String(v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(";"); }).join("\r\n");
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + t], { type: "text/csv;charset=utf-8" })); a.download = nome; document.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); }, 1500);
  }
  function sobre() {
    var q = D.qualidade || {}, cb = D.camadas_baixadas || {};
    document.getElementById("cr-sobre-c").innerHTML =
      "<ul><li><b>Fonte:</b> Cadastro Nacional de Usuários de Recursos Hídricos (CNARH 40), dados abertos da ANA publicados no SNIRH, filtrados para os municípios da Bahia. O cadastro estadual do INEMA alimenta o CNARH; as outorgas em rios da União (como o São Francisco) são da ANA.</li>" +
      "<li><b>Camadas:</b> água subterrânea estadual (" + fmt(cb.sub) + " registros), água superficial estadual (" + fmt(cb.est) + ") e água superficial federal (" + fmt(cb.fed) + "). Cada registro é uma interferência (ponto de captação, lançamento, barragem ou poço); um mesmo usuário pode ter várias.</li>" +
      "<li><b>Atualização:</b> o robô lê os dados abertos da ANA uma vez por semana. Dados de " + esc(dataBR(String(D.data_ref || "").replace(/-/g, ""))) + ".</li>" +
      "<li><b>Privacidade (LGPD):</b> o arquivo publicado já sai com os dados parcialmente ocultos — CPF no formato ***.456.789-** (como a ANA divulga), CNPJ no formato **.411.864/****-**, e nomes de pessoas físicas com a primeira palavra inteira e só a inicial das demais (ex.: JOSÉ S*** DA C***). Empresas e órgãos públicos (CNPJ) aparecem com a razão social completa, que é pública; a exceção são os microempreendedores individuais cujo nome traz o CPF ou o CNPJ do titular, que ficam ocultos como pessoa física. Números dentro de nomes de pessoas são sempre ocultados.</li>" +
      "<li><b>Situação hoje:</b> calculada na data de hoje pela data final do ato (vigente ou vencido). Pedidos indeferidos ou não outorgáveis e atos revogados, cancelados ou suspensos aparecem como “indeferido, revogado ou cancelado”, mesmo que a data final ainda não tenha passado. No CNARH, “inválido” quase sempre indica outorga já vencida ou substituída por outra: com data passada fica como vencido. <b>Prorrogado</b>: a data final passou, mas o cadastro da ANA informa “validade outorga prorrogada”; conta como em vigor. <b>Outorga preventiva</b>: só reserva a vazão para um empreendimento futuro e não dá direito de uso (Lei 9.984/2000, art. 6º); aparece à parte e não entra nos totais de vazão e volume. Dispensas (uso insignificante) sem data final valem sem prazo. Datas finais depois de 2100 são tratadas como prazo indeterminado.</li>" +
      "<li><b>Corpo hídrico:</b> o CNARH traz dois nomes nas captações superficiais: o informado no cadastro e o do trecho de rio na base hidrográfica da ANA, achado pela coordenada. Quando diferem (em geral, captação num afluente sem nome que a base atribui ao rio maior), a ficha e a tabela mostram os dois, e o filtro e a busca valem para qualquer um deles. Poços não têm corpo hídrico (ver aquífero na ficha).</li>" +
      "<li><b>Filtros:</b> dá para marcar mais de um item em cada filtro. As marcações do mesmo filtro se somam (Barreiras <i>ou</i> Correntina); filtros diferentes se combinam (esses municípios <i>e</i> água subterrânea). O número ao lado de cada item já considera os outros filtros. Para desmarcar, clique de novo no item, no × da etiqueta ou em “Limpar filtros”.</li>" +
      "<li><b>Unidades:</b> vazões em m³/h, como no CNARH (1 m³/s = 3.600 m³/h); volume anual em m³. Os totais de vazão e volume contam só atos em vigor (ou as situações que você marcar no filtro) e não incluem lançamentos de efluentes. Barragens e pontos de referência em geral não têm vazão.</li>" +
      "<li><b>Tipos de ato:</b> o cadastro traz " + fmt(q.tipos_de_ato_originais) + " grafias diferentes (ex.: “Declaração de Dispen”, “declaração de dipens”, “Dispensa”); o painel as agrupa em categorias como Portaria, Declaração de dispensa, Resolução (ANA), Notificação.</li></ul>" +
      "<p><b>Conferência dos dados</b> (o que o robô encontrou ao gerar o arquivo):</p><table><tbody>" +
      [["Registros fora da Bahia (descartados)", q.fora_da_bahia], ["Sem coordenadas (descartados)", q.sem_coordenada], ["Sem vazão informada", q.sem_vazao], ["Sem data final do ato", q.sem_data_fim],
        ["Com prazo indeterminado (fim depois de 2100)", q.fim_indeterminado], ["Vazão média maior que a máxima", q.vazao_media_maior_que_maxima], ["Volume anual menor que 1 hora de vazão (vazão provavelmente preenchida com o volume)", q.volume_menor_que_uma_hora_de_vazao || 0],["Volume anual diferente da soma dos meses (> 5%)", q.volume_incoerente],
        ["Pessoas físicas", q.pf], ["Pessoas jurídicas", q.pj]].map(function (l) { return "<tr><td>" + esc(l[0]) + "</td><td style='text-align:right'>" + fmt(l[1]) + "</td></tr>"; }).join("") +
      "</tbody></table><p class='cr-nota'>Os dados são os declarados pelos usuários e registrados pelos órgãos gestores; podem ter erros de cadastro (coordenadas, vazões, datas). Para corrigir um cadastro, procure o INEMA (água estadual) ou a ANA (rios federais). Fontes: <a href='https://www.snirh.gov.br/' rel='noopener'>SNIRH</a> · <a href='https://www.gov.br/ana/pt-br/assuntos/regulacao-e-fiscalizacao/cadastro-nacional-de-usuarios-recursos-hidricos-cnarh' rel='noopener'>CNARH (ANA)</a>.</p>";
  }

  // ------------------------------------------------------------------ desenho geral e eventos
  function desenhaTudo() {
    kpis(); chips(); desenhaMapa(); graficos(); desenhaTabela(); msContas();
    if (SEL < 0) resumoLateral();
  }
  function eventos() {
    var q = document.getElementById("cr-q");
    q.addEventListener("input", function () { F.q = q.value; aplicaDepois(); });
    document.getElementById("cr-orig").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; var o = b.getAttribute("data-o"); if (o) alterna("c", o); else F.c = {}; sincronizaControles(); aplica(); });
    document.getElementById("cr-tp").addEventListener("change", function (e) { F.tp = e.target.value; aplica(); });
    MULTI.forEach(function (x) { document.getElementById(x.id).addEventListener("click", function () { if (MS && MS.k === x.k) fechaMs(true); else abreMs(x.k); }); });
    document.addEventListener("mousedown", function (e) { if (MS && !MS.el.contains(e.target) && !e.target.closest(P + ".cr-msb")) fechaMs(); });
    RAIZ.addEventListener("keydown", function (e) { if (e.key === "Escape" && MS) { e.stopPropagation(); fechaMs(true); } });
    ["cr-a0", "cr-a1"].forEach(function (id) { document.getElementById(id).addEventListener("input", function (e) { F[id === "cr-a0" ? "a0" : "a1"] = e.target.value; aplicaDepois(); }); });
    document.getElementById("cr-limpa").addEventListener("click", limpa);
    document.getElementById("cr-chips").addEventListener("click", function (e) { var b = e.target.closest("[data-tira],[data-abre]"); if (!b) return; if (b.hasAttribute("data-abre")) abreMs(b.getAttribute("data-abre")); else tira(b.getAttribute("data-tira")); });
    document.getElementById("cr-csv").addEventListener("click", baixaCsv);
    RAIZ.addEventListener("click", function (e) {
      var t = e.target.closest("[data-i],[data-pg],[data-ord],[data-mm],[data-gf],[data-lfg],[data-fm],[data-limpa],#cr-lmin");
      if (!t) return;
      if (t.hasAttribute("data-i")) { abre(+t.getAttribute("data-i"), true); document.getElementById("cr-ficha").focus({ preventScroll: true }); if (window.innerWidth < 900) document.getElementById("cr-ficha").scrollIntoView({ behavior: "smooth" }); }
      else if (t.hasAttribute("data-pg")) { PAG = +t.getAttribute("data-pg"); desenhaTabela(); document.getElementById("cr-tab").scrollIntoView({ block: "start", behavior: "smooth" }); }
      else if (t.hasAttribute("data-ord")) { var k = t.getAttribute("data-ord"); ORDEM = ORDEM.k === k ? { k: k, d: -ORDEM.d } : { k: k, d: k === "qx" || k === "va" || k === "df" ? -1 : 1 }; ordena(); PAG = 0; desenhaTabela(); }
      else if (t.hasAttribute("data-mm")) { MODO_MAPA = t.getAttribute("data-mm"); Array.prototype.forEach.call(document.querySelectorAll(P + "[data-mm]"), function (b) { b.setAttribute("aria-pressed", String(b === t)); }); document.getElementById("cr-metw").hidden = MODO_MAPA !== "mun"; desenhaMapa(); }
      else if (t.hasAttribute("data-gf")) { GRAF_FIN = t.getAttribute("data-gf"); Array.prototype.forEach.call(document.querySelectorAll(P + "[data-gf]"), function (b) { b.setAttribute("aria-pressed", String(b === t)); }); graficos(); }
      else if (t.hasAttribute("data-lfg")) { var g = t.getAttribute("data-lfg"); alternaGrupo(g); sincronizaControles(); aplica(); }
      else if (t.hasAttribute("data-fm")) { alterna("m", t.getAttribute("data-fm")); sincronizaControles(); aplica(); }
      else if (t.hasAttribute("data-limpa")) limpa();
      else if (t.id === "cr-lmin") { var d = LEGM.getContainer(); d.classList.toggle("min"); legendaPts(); }
    });
    document.getElementById("cr-met").addEventListener("change", function (e) { MET_MUN = e.target.value; desenhaMapa(); });
    document.getElementById("cr-pp").addEventListener("change", function (e) { POR_PAG = +e.target.value; PAG = 0; desenhaTabela(); });
  }
  function limpa() { F = vazio(); sincronizaControles(); aplica(); }

  function inicia() {
    monta();
    var msg = document.getElementById("cr-msg");
    if (window.INEMA && INEMA.carregando) INEMA.carregando(msg, "Carregando o cadastro de usuários de água (cerca de 30 mil registros)…");
    else msg.innerHTML = "<p>Carregando o cadastro…</p>";
    carregaCss("https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css");
    var pl = window.L ? Promise.resolve() : carregaScript("https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js").catch(function () { /* segue sem mapa */ });
    Promise.all([baseDados().then(function (b) { return json(b + "ceurh/usuarios.json"); }), pl]).then(function (r) {
      D = r[0]; C = D.colunas; DIC = D.dic; N = D.n;
      IN_LANC = DIC["in"].indexOf("Lançamento");
      IX_PRO = DIC.si.indexOf("Validade outorga prorrogada"); IX_PRE = DIC.to.indexOf("Preventiva");
      SITV = new Array(N); for (var i = 0; i < N; i++) { SITV[i] = sitDe(i); IDX_ID[C.id[i]] = i; }
      msg.innerHTML = ""; document.getElementById("cr-corpo").hidden = false;
      var g = D.gerado_em ? new Date(D.gerado_em) : null;
      document.getElementById("cr-at").innerHTML = "<i></i>Dados da ANA lidos em " + (g ? g.toLocaleDateString("pt-BR", { timeZone: "America/Bahia" }) : "–");
      preencheFiltros();
      var uid = leUrl(); sincronizaControles();
      iniciaMapa(); eventos(); sobre();
      aplica();
      if (uid && IDX_ID[uid] != null) abre(IDX_ID[uid], true);
    }).catch(function (e) {
      if (window.INEMA && INEMA.erro) INEMA.erro(msg, "Não foi possível carregar o cadastro agora (" + (e && e.message || e) + ").", function () { location.reload(); });
      else msg.innerHTML = "<p>Não foi possível carregar o cadastro agora. Tente novamente em alguns minutos.</p>";
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", inicia); else inicia();
})();
