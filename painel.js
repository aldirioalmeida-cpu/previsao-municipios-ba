/* INEMA — Painel de focos de calor (carregado pela página /inema/tempo-e-clima/focos-de-calor). Gerado a partir de focos-de-calor-inema.html. */
(function () { if (document.getElementById('inema-fc-css')) return; var s = document.createElement('style'); s.id = 'inema-fc-css'; s.textContent = "#inema-fc{--az:#0b4f8a;--az2:#e8f0f8;--tx:#1d2733;--tx2:#5b6773;--ln:#e1e6ec;--bg:#fff;--fundo:#f5f7fa;--fogo:#e4572e;--fogo2:#fdeee9;--ok:#2e7d4f;--ruim:#c0392b;\n  font-family:system-ui,-apple-system,\"Segoe UI\",Roboto,Arial,sans-serif;color:var(--tx);font-size:15px;line-height:1.45;max-width:1400px;margin:0 auto}\n#inema-fc *{box-sizing:border-box}\n#inema-fc .fc-topo{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:.5rem 1.5rem;margin-bottom:.4rem}\n#inema-fc h2{font-size:1.6rem;margin:0;color:var(--tx);letter-spacing:-.01em}\n#inema-fc h2 span{color:var(--fogo)}\n#inema-fc .fc-atual{font-size:.82rem;color:var(--tx2)}\n#inema-fc .fc-atual b{color:var(--tx)}\n#inema-fc .fc-nav{display:flex;flex-wrap:wrap;gap:.3rem 1rem;font-size:.85rem;margin:.2rem 0 1rem}\n#inema-fc .fc-nav a{color:var(--az)}\n#inema-fc .fc-nav b{color:var(--tx)}\n/* boletins */\n#inema-fc .fc-bol{background:var(--bg);border:1px solid var(--ln);border-radius:14px;padding:1rem 1.1rem;margin:0 0 1.4rem;box-shadow:0 2px 10px rgba(20,40,70,.06)}\n#inema-fc .fc-bol-cab{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:.4rem 1rem}\n#inema-fc .fc-bol-busca{display:flex;flex-wrap:wrap;gap:.5rem .9rem;align-items:center;font-size:.82rem;color:var(--tx2)}\n#inema-fc .fc-bol-busca label{display:flex;align-items:center;gap:.4rem;margin:0;font-weight:600}\n#inema-fc .fc-bol-busca input,#inema-fc .fc-bol-busca select{font:inherit;font-size:.86rem;font-weight:400;padding:.32rem .6rem;border:1px solid var(--ln);border-radius:8px;background:var(--bg);color:var(--tx)}\n#inema-fc .fc-bol h3{font-size:1.05rem;margin:0 0 .15rem}\n#inema-fc .fc-bol .sub{font-size:.78rem;color:var(--tx2);margin:0 0 .8rem}\n#inema-fc .fc-bol-grade{display:grid;grid-template-columns:minmax(220px,280px) minmax(0,1fr);gap:1rem;align-items:start}\n#inema-fc .fc-bol-ult{display:flex;flex-direction:column;gap:.15rem;padding:1rem 1.1rem;border-radius:12px;text-decoration:none;color:var(--tx);background:linear-gradient(135deg,#fff 0%,var(--fogo2) 100%);border:1px solid #f6c9bb;transition:box-shadow .15s,transform .15s}\n#inema-fc .fc-bol-ult:hover{box-shadow:0 4px 14px rgba(228,87,46,.18);transform:translateY(-1px)}\n#inema-fc .fc-bol-ult .etq{font-size:.7rem;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--fogo)}\n#inema-fc .fc-bol-ult .dt{font-size:1.6rem;font-weight:700;letter-spacing:-.02em;font-variant-numeric:tabular-nums}\n#inema-fc .fc-bol-ult .sem{font-size:.82rem;color:var(--tx2)}\n#inema-fc .fc-bol-ult .bt{align-self:flex-start;margin-top:.6rem;background:var(--fogo);color:#fff;font-weight:600;font-size:.86rem;padding:.4rem .9rem;border-radius:999px}\n#inema-fc .fc-bol-ant{font-size:.72rem;font-weight:700;color:var(--tx2);text-transform:uppercase;letter-spacing:.05em;margin:0 0 .4rem}\n#inema-fc .fc-bol-lista{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:.5rem}\n#inema-fc .fc-bol-lista li{margin:0}\n#inema-fc .fc-bol-lista li.oculto{display:none}\n#inema-fc .fc-bol.todos .fc-bol-lista li.oculto{display:block}\n#inema-fc .fc-bol-lista a{display:flex;align-items:center;gap:.6rem;padding:.55rem .7rem;border:1px solid var(--ln);border-radius:10px;text-decoration:none;color:var(--tx);background:var(--bg);transition:border-color .15s,background .15s}\n#inema-fc .fc-bol-lista a:hover{border-color:var(--az);background:var(--az2)}\n#inema-fc .fc-bol-lista .ic{flex:none;font-size:.62rem;font-weight:700;color:#fff;background:var(--ruim);border-radius:4px;padding:.2rem .3rem;letter-spacing:.03em}\n#inema-fc .fc-bol-lista .tx{display:flex;flex-direction:column;font-size:.88rem;font-weight:600;line-height:1.25}\n#inema-fc .fc-bol-lista small{font-weight:400;font-size:.74rem;color:var(--tx2)}\n#inema-fc .fc-bol-mais{margin-top:.6rem;border:1px solid var(--ln);background:var(--fundo);border-radius:999px;padding:.35rem .9rem;font:inherit;font-size:.84rem;color:var(--az);cursor:pointer}\n@media (max-width:700px){#inema-fc .fc-bol-grade{grid-template-columns:1fr}}\n#inema-fc .fc-carregando,#inema-fc .fc-erro{padding:1rem;border-radius:10px;background:var(--az2)}\n#inema-fc .fc-erro{background:#fdecea;color:#8a1c12}\n/* filtros */\n#inema-fc .fc-filtros{position:relative;z-index:20;background:var(--bg);border:1px solid var(--ln);border-radius:14px;padding:.8rem 1rem;box-shadow:0 2px 10px rgba(20,40,70,.06);display:grid;grid-template-columns:auto 1fr;gap:.55rem 1rem;align-items:center}\n#inema-fc .fc-rot{font-size:.72rem;font-weight:700;color:var(--tx2);text-transform:uppercase;letter-spacing:.05em;white-space:nowrap}\n#inema-fc .fc-linha{display:flex;flex-wrap:wrap;gap:.35rem;align-items:center}\n#inema-fc .fc-seg{display:inline-flex;background:var(--fundo);border:1px solid var(--ln);border-radius:999px;padding:3px}\n/* celular: os 8 botões de período quebram em linhas, em vez de sair da tela */\n@media (max-width:640px){#inema-fc .fc-seg{display:flex;flex-wrap:wrap;border-radius:14px;max-width:100%}#inema-fc .fc-filtros > *{min-width:0}}\n#inema-fc .fc-seg button{border:0;background:transparent;padding:.35rem .85rem;border-radius:999px;font:inherit;font-size:.86rem;color:var(--tx2);cursor:pointer}\n#inema-fc .fc-seg button[aria-pressed=true]{background:var(--bg);color:var(--tx);font-weight:600;box-shadow:0 1px 3px rgba(0,0,0,.12)}\n#inema-fc .fc-chip{border:1px solid var(--ln);background:var(--bg);padding:.32rem .75rem;border-radius:999px;font:inherit;font-size:.84rem;cursor:pointer;color:var(--tx)}\n#inema-fc .fc-chip[aria-pressed=true]{background:var(--tx);border-color:var(--tx);color:#fff}\n#inema-fc .fc-chip .bola{display:inline-block;width:.6rem;height:.6rem;border-radius:50%;margin-right:.35rem;vertical-align:baseline}\n#inema-fc select,#inema-fc input[type=date],#inema-fc input[type=text]{font:inherit;font-size:.86rem;padding:.32rem .6rem;border:1px solid var(--ln);border-radius:8px;background:var(--bg);color:var(--tx)}\n#inema-fc .fc-datas{display:none;gap:.35rem;align-items:center;font-size:.84rem;color:var(--tx2)}\n#inema-fc .fc-datas.vis{display:inline-flex}\n#inema-fc .fc-dica{font-size:.78rem;color:var(--tx2)}\n/* indicadores */\n#inema-fc .fc-kpis{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:.8rem;margin:1rem 0}\n#inema-fc .fc-kpi{background:var(--bg);border:1px solid var(--ln);border-radius:14px;padding:.85rem 1rem}\n#inema-fc .fc-kpi .t{font-size:.76rem;color:var(--tx2);font-weight:600}\n#inema-fc .fc-kpi .v{font-size:1.75rem;font-weight:700;letter-spacing:-.02em;margin-top:.15rem;font-variant-numeric:tabular-nums}\n#inema-fc .fc-kpi .s{font-size:.78rem;color:var(--tx2);margin-top:.1rem}\n#inema-fc .fc-kpi.destaque{background:linear-gradient(135deg,#fff 0%,var(--fogo2) 100%);border-color:#f6c9bb}\n#inema-fc .fc-kpi.destaque .v{color:var(--fogo)}\n#inema-fc .sobe{color:var(--ruim);font-weight:700}\n#inema-fc .desce{color:var(--ok);font-weight:700}\n/* cartões */\n#inema-fc .fc-grade{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:1rem}\n#inema-fc .fc-card{background:var(--bg);border:1px solid var(--ln);border-radius:14px;padding:1rem;min-width:0}\n#inema-fc .fc-card h3{font-size:1rem;margin:0 0 .15rem}\n#inema-fc .fc-card .sub{font-size:.78rem;color:var(--tx2);margin:0 0 .6rem}\n#inema-fc .fc-leg{display:inline-flex;align-items:center;gap:.3rem;margin:0 .7rem 0 .35rem;white-space:nowrap;color:var(--tx)}\n#inema-fc .fc-leg i{display:inline-block;width:.8rem;height:.8rem;border-radius:50%;border:1px solid rgba(0,0,0,.15)}\n#inema-fc .c12{grid-column:span 12}#inema-fc .c8{grid-column:span 8}#inema-fc .c7{grid-column:span 7}#inema-fc .c6{grid-column:span 6}#inema-fc .c5{grid-column:span 5}#inema-fc .c4{grid-column:span 4}\n#inema-fc .fc-graf{position:relative;height:260px}\n#inema-fc .fc-anos{display:flex;flex-wrap:wrap;gap:.3rem;align-items:center;margin-top:.6rem}\n#inema-fc .fc-anos .fc-rot{margin-right:.2rem}\n#inema-fc .fc-anos .fc-chip{padding:.2rem .55rem;font-size:.78rem}\n#inema-fc .fc-anos .fc-chip[aria-pressed=true]{background:var(--bg);color:var(--tx);border-color:var(--tx);font-weight:600}\n#inema-fc .fc-anos .fc-limpa{border-style:dashed;color:var(--tx2)}\n#inema-fc .fc-graf.alto{height:320px}\n#inema-fc #fc-mapa{height:520px;border-radius:10px;overflow:hidden;background:#e9eef3}\n#inema-fc .fc-mapa-topo{display:flex;flex-wrap:wrap;justify-content:space-between;gap:.5rem;align-items:center;margin-bottom:.5rem}\n#inema-fc .fc-aviso{font-size:.82rem;color:#7a4b00;background:#fff4e5;border-radius:8px;padding:.45rem .7rem;margin-bottom:.5rem}\n/* rankings */\n#inema-fc .fc-abas{display:flex;gap:.3rem;margin-bottom:.6rem;flex-wrap:wrap}\n#inema-fc .fc-rank{display:flex;flex-direction:column;gap:.3rem;max-height:420px;overflow:auto;padding-right:.3rem}\n#inema-fc .fc-item{display:grid;grid-template-columns:1.6rem minmax(0,1fr) auto;gap:.5rem;align-items:center;font-size:.86rem}\n#inema-fc .fc-item .p{color:var(--tx2);text-align:right;font-variant-numeric:tabular-nums}\n#inema-fc .fc-item .nome{position:relative;padding:.28rem .5rem;border-radius:6px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;cursor:pointer}\n#inema-fc .fc-item .nome i{position:absolute;inset:0 auto 0 0;background:var(--fogo2);z-index:0;border-radius:6px}\n#inema-fc .fc-item .nome span{position:relative;z-index:1}\n#inema-fc .fc-item .n{font-weight:700;font-variant-numeric:tabular-nums;text-align:right;min-width:3.2rem}\n#inema-fc .fc-item .n small{display:block;font-weight:400;color:var(--tx2);font-size:.72rem}\n#inema-fc .fc-vazio{color:var(--tx2);font-size:.88rem;padding:1rem 0}\n#inema-fc .fc-acoes{display:flex;gap:.5rem;flex-wrap:wrap}\n#inema-fc .fc-bt{border:1px solid var(--az);background:var(--bg);color:var(--az);padding:.4rem .9rem;border-radius:8px;font:inherit;font-size:.86rem;cursor:pointer}\n#inema-fc .fc-bt:hover{background:var(--az2)}\n#inema-fc .fc-rodape{font-size:.78rem;color:var(--tx2);margin-top:1rem;line-height:1.5}\n#inema-fc .leaflet-container{font:inherit}\n/* unidades de conservação */\n#inema-fc .fc-uc{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);gap:1.2rem}\n#inema-fc .fc-uc-kpis{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.6rem;margin-bottom:.8rem}\n#inema-fc .fc-uc-kpis .fc-kpi{padding:.65rem .8rem}\n#inema-fc .fc-uc-kpis .fc-kpi .v{font-size:1.4rem}\n#inema-fc .fc-uc-tab{width:100%;border-collapse:collapse;font-size:.84rem}\n#inema-fc .fc-uc-tab th{text-align:left;font-size:.72rem;color:var(--tx2);font-weight:700;text-transform:uppercase;letter-spacing:.04em;padding:.3rem .4rem;border:0;border-bottom:1px solid var(--ln);background:none;position:sticky;top:0;background:var(--bg)}\n#inema-fc .fc-uc-tab td{padding:.32rem .4rem;border:0;border-bottom:1px solid #f0f2f5;vertical-align:middle}\n#inema-fc .fc-uc-tab td.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}\n#inema-fc .fc-uc-tab tr.lin{cursor:pointer}\n#inema-fc .fc-uc-tab tr.lin:hover td{background:#f7f9fb}\n#inema-fc .fc-uc-rol{max-height:430px;overflow:auto}\n#inema-fc .fc-tag{display:inline-block;font-size:.68rem;padding:.05rem .4rem;border-radius:999px;margin-left:.3rem;vertical-align:1px;white-space:nowrap}\n#inema-fc .fc-tag.Federal{background:#e3ecf7;color:#0b4f8a}#inema-fc .fc-tag.Estadual{background:#e3f3e9;color:#1f6b40}#inema-fc .fc-tag.Municipal{background:#f3ece0;color:#7a5418}\n#inema-fc .fc-tag.pi{background:#fde8e4;color:#9a2a17}#inema-fc .fc-tag.us{background:#eef0f3;color:#4b5563}\n@media (max-width:1100px){#inema-fc .fc-uc{grid-template-columns:1fr}}\n@media (min-height:1000px) and (min-width:1100px){#inema-fc .fc-filtros{position:sticky;top:0}}\n@media (max-width:1100px){#inema-fc .fc-kpis{grid-template-columns:repeat(3,minmax(0,1fr))}#inema-fc .c8,#inema-fc .c7,#inema-fc .c6,#inema-fc .c5,#inema-fc .c4{grid-column:span 12}}\n@media (max-width:640px){#inema-fc .fc-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}#inema-fc .fc-filtros{grid-template-columns:1fr;position:static}#inema-fc #fc-mapa{height:380px}}"; document.head.appendChild(s); })();
/* INEMA · Meteorologia — Painel de focos de calor da Bahia (dados abertos INPE / Programa Queimadas).
   Dados preparados pelo robô do GitHub (focos/gerar_focos.py) e publicados no ramo "focos".
   Bibliotecas: Chart.js (gráficos), Leaflet (mapa) e SheetJS (planilha), carregadas do jsDelivr.
   A estrutura é montada por este script porque o editor do site apaga elementos vazios. */
(function () {
  var REPO = "aldirioalmeida-cpu/previsao-municipios-ba";
  var DADOS = "https://cdn.jsdelivr.net/gh/" + REPO + "@focos/";
  // arquivos de código e mapas fixos: mesma versão (commit) deste painel
  var EU = (document.currentScript && document.currentScript.src) || "";
  var CODIGO = /focos\/painel\.js/.test(EU) ? EU.replace(/focos\/painel\.js.*$/, "") : "https://cdn.jsdelivr.net/gh/" + REPO + "@main/";
  var BA_LIM = [[-18.35, -46.62], [-8.53, -37.34]];   // retângulo da Bahia (usado até o contorno carregar)
  var CORES_BIOMA = { "Caatinga": "#d4a017", "Cerrado": "#c4572e", "Mata Atlântica": "#2e8b57", "Não informado": "#8a8f98" };
  // cores das linhas de "outros anos" no acumulado (distintas da cor do ano atual, do ano anterior e da média)
  var CORES_ANOS = ["#7b3294", "#1b9e77", "#e7298a", "#66a61e", "#1f78b4", "#bf9000", "#17becf", "#6a3d9a", "#c51b7d", "#4d9221", "#5e6b8a", "#0f6e56"];
  var MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  var raiz = document.getElementById("inema-fc");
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
  })("inema-fc", true);
  if (!raiz) return;
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function fmt(n) { return Math.round(n).toLocaleString("pt-BR"); }
  function carregaScript(src) { return new Promise(function (ok, erro) { var s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = erro; document.head.appendChild(s); }); }
  function carregaCss(href) { var l = document.createElement("link"); l.rel = "stylesheet"; l.href = href; document.head.appendChild(l); }
  function json(arq) { return fetch(DADOS + arq + "?t=" + Math.floor(Date.now() / 6e5), { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error(arq + ": HTTP " + r.status); return r.json(); }); }

  // ---------- datas (UTC, padrão do INPE)
  function d2n(s) { var p = s.split("-"); return Date.UTC(+p[0], p[1] - 1, +p[2]) / 864e5; }   // dias desde 1970
  function n2d(n) { return new Date(n * 864e5).toISOString().slice(0, 10); }
  function br(s) { var p = s.split("-"); return p[2] + "/" + p[1] + "/" + p[0]; }
  function anoDe(n) { return new Date(n * 864e5).getUTCFullYear(); }

  var META, REF, TODOS, MUN, HOJE, D0REF, D0TODOS;
  var UC = null, UCREF = null, UCTODOS = null, camadaUC = null, ucLayers = {}, ucDestaque = null;
  // Ao abrir: últimos 7 dias e mapa colorido pela intensidade (FRP), para todos.
  // Do navegador só se lembra a série de satélites e a aba do ranking.
  var sel = { serie: "ref", periodo: "7d", de: null, ate: null, biomas: {}, tipo: "estado", valor: "", sats: {}, rank: "mun", corMapa: "frp", ucGrupo: "-1", mapaUC: "todos", anosAcum: {}, modoMapa: "pontos", comp: { med: 1, media: 0 } };
  try { var g = JSON.parse(localStorage.getItem("inemaFocos") || "{}"); ["serie", "rank"].forEach(function (k) { if (g[k]) sel[k] = g[k]; }); if (g.comp) sel.comp = { med: g.comp.med ? 1 : 0, media: g.comp.media ? 1 : 0 }; } catch (e) {}
  var graficos = {}, mapa = null, camadaPontos = null, camadasRef = {}, cachePontos = {};

  raiz.innerHTML =
    "<div class='fc-topo'><h2>Painel de focos de calor <span>· Bahia</span></h2><div class='fc-atual' id='fc-atual'>Carregando dados do INPE…</div></div>" +
    "<nav aria-label='Painéis de fogo' style='display:flex;flex-wrap:wrap;gap:.2rem .9rem;font-size:.95rem;margin:0 0 .8rem;padding:.55rem .8rem;background:#f5f7fa;border-radius:10px'><b>Fogo:</b><span><b>Focos e risco</b> (pontos quentes e previsão)</span><span><a href='/inema/tempo-e-clima/area-queimada'>Área queimada</a> (hectares, depois do fogo)</span></nav>" +
    "<div id='fc-corpo' style='margin-top:.6rem'><div class='fc-carregando'>Carregando o histórico de focos (2003 até hoje)…</div></div>";
  boletins();

  // ---------- boletins
  // Os boletins continuam sendo editados no site como parágrafos com link, acima do painel
  // (ex.: "Clique Aqui para acessar o Boletim de Focos de Calor do dia 16/11/2026").
  // Aqui eles são lidos e reapresentados num cartão no estilo do painel; o mais recente fica em destaque.
  function boletins() {
    var SEM = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
    var titulo = "Boletins diários de focos de calor", itens = [], remover = [], ruins = [];
    for (var el = raiz.previousElementSibling; el; el = el.previousElementSibling) {
      var tag = el.tagName;
      if (tag === "SCRIPT" || tag === "STYLE") continue;
      var a = el.querySelector && el.querySelector("a[href]");
      if (/^H[1-6]$/.test(tag)) { if (/bolet/i.test(el.textContent)) { titulo = el.textContent.trim(); remover.push(el); } continue; }
      if (tag === "P" && !a && !el.textContent.trim()) { remover.push(el); continue; }
      if (!a) continue;
      var txt = el.textContent.replace(/\s+/g, " ").trim(), m = txt.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
      var d = m ? new Date(+m[3], m[2] - 1, +m[1]) : null;
      remover.push(el);
      // endereço colado errado no editor (ex.: "https://Clique Aqui para acessar…"): não vira botão quebrado
      var hr = (a.getAttribute("href") || "").trim();
      if (!/^(https?:\/\/[^\s\/%]+\.[^\s\/%]+\/|\/)\S+$/i.test(hr)) { ruins.push(txt); continue; }
      itens.push({ href: hr, d: d, txt: txt, ordem: itens.length });
    }
    if (ruins.length && window.console) console.warn("Boletins com endereço inválido na página: " + ruins.join(" | "));
    if (!itens.length) return;
    itens.sort(function (x, y) { return (y.d ? y.d.getTime() : 0) - (x.d ? x.d.getTime() : 0) || x.ordem - y.ordem; });
    remover.forEach(function (e) { e.parentNode.removeChild(e); });
    function data(i) { return i.d ? ("0" + i.d.getDate()).slice(-2) + "/" + ("0" + (i.d.getMonth() + 1)).slice(-2) + "/" + i.d.getFullYear() : ""; }
    function rot(i) { return i.d ? "Boletim de " + data(i) : i.txt; }
    var MAX = 2, u = itens[0], resto = itens.slice(1);
    var MES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
    function iso(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
    function li(i) {
      return "<li><a href='" + esc(i.href) + "' target='_blank' rel='noopener'><span class='ic'>PDF</span>" +
        "<span class='tx'>" + esc(rot(i)) + (i.d ? "<small>" + SEM[i.d.getDay()] + "</small>" : "") + "</span></a></li>";
    }
    // meses que têm boletim (para navegar no acervo)
    var meses = [], vistoMes = {};
    itens.forEach(function (i) { if (!i.d) return; var k = iso(i.d).slice(0, 7); if (!vistoMes[k]) { vistoMes[k] = 1; meses.push(k); } });
    var datas = itens.filter(function (i) { return i.d; });
    var card = document.createElement("div");
    card.className = "fc-bol";
    card.innerHTML =
      "<div class='fc-bol-cab'><div><h3>" + esc(titulo) + "</h3><p class='sub'>Registros de focos de calor na Bahia em 24 horas, publicados pelo INEMA · " + fmt(itens.length) + " boletins em PDF</p></div>" +
        (datas.length > 1 ? "<div class='fc-bol-busca'><label>Buscar por data <input type='date' id='fc-bol-data' min='" + iso(datas[datas.length - 1].d) + "' max='" + iso(datas[0].d) + "'></label>" +
          (meses.length > 1 ? "<label>ou mês <select id='fc-bol-mes'><option value=''>Mais recentes</option>" + meses.map(function (k) { return "<option value='" + k + "'>" + MES[+k.slice(5) - 1] + " de " + k.slice(0, 4) + "</option>"; }).join("") + "</select></label>" : "") +
        "</div>" : "") +
      "</div>" +
      "<div class='fc-bol-grade'>" +
        "<a class='fc-bol-ult' href='" + esc(u.href) + "' target='_blank' rel='noopener'>" +
          "<span class='etq'>Mais recente</span><span class='dt'>" + esc(u.d ? data(u) : u.txt) + "</span>" +
          (u.d ? "<span class='sem'>" + SEM[u.d.getDay()] + "</span>" : "") + "<span class='bt'>Abrir boletim ↗</span></a>" +
        (resto.length ? "<div><div class='fc-bol-ant' id='fc-bol-rot'>Anteriores</div><ul class='fc-bol-lista' id='fc-bol-lista'></ul>" +
          "<button type='button' class='fc-bol-mais' id='fc-bol-mais' hidden></button></div>" : "") +
      "</div>";
    raiz.insertBefore(card, raiz.firstChild);
    if (!resto.length) return;
    var lista = card.querySelector("#fc-bol-lista"), rotulo = card.querySelector("#fc-bol-rot"), mais = card.querySelector("#fc-bol-mais");
    var inData = card.querySelector("#fc-bol-data"), inMes = card.querySelector("#fc-bol-mes"), aberto = false;
    function mostra() {
      var dSel = inData && inData.value, mSel = inMes && inMes.value, sel;
      mais.hidden = true;
      if (dSel) {
        sel = itens.filter(function (i) { return i.d && iso(i.d) === dSel; });
        var p = dSel.split("-"), txt = p[2] + "/" + p[1] + "/" + p[0];
        if (sel.length) { rotulo.textContent = "Boletim de " + txt; lista.innerHTML = sel.map(li).join(""); return; }
        // sem boletim nesse dia: mostra os mais próximos (antes e depois)
        var alvo = new Date(+p[0], p[1] - 1, +p[2]).getTime();
        sel = datas.slice().sort(function (a, b) { return Math.abs(a.d - alvo) - Math.abs(b.d - alvo); }).slice(0, 4)
          .sort(function (a, b) { return b.d - a.d; });
        rotulo.textContent = "Não há boletim em " + txt + " · datas mais próximas";
        lista.innerHTML = sel.map(li).join(""); return;
      }
      if (mSel) {
        sel = itens.filter(function (i) { return i.d && iso(i.d).slice(0, 7) === mSel; });
        rotulo.textContent = MES[+mSel.slice(5) - 1].replace(/^./, function (c) { return c.toUpperCase(); }) + " de " + mSel.slice(0, 4) + " · " + sel.length + (sel.length > 1 ? " boletins" : " boletim");
        lista.innerHTML = sel.map(li).join(""); return;
      }
      rotulo.textContent = "Anteriores";
      sel = aberto ? resto.slice(0, 60) : resto.slice(0, MAX);
      lista.innerHTML = sel.map(li).join("");
      if (resto.length > MAX) {
        mais.hidden = false;
        mais.textContent = aberto ? "Mostrar menos" : "Ver mais boletins";
      }
    }
    mais.onclick = function () { aberto = !aberto; mostra(); };
    if (inData) inData.onchange = function () { if (inMes) inMes.value = ""; mostra(); };
    if (inMes) inMes.onchange = function () { if (inData) inData.value = ""; mostra(); };
    mostra();
  }

  function montaEstrutura() {
    $("fc-corpo").innerHTML =
      "<div class='fc-filtros'>" +
        "<div class='fc-rot'>Satélites</div><div class='fc-linha'><div class='fc-seg' id='fc-serie'></div><span class='fc-dica' id='fc-dica-serie'></span></div>" +
    "<div class='fc-rot' id='fc-comp-r'>Comparar com</div><div class='fc-linha' id='fc-comp'></div>" +
        "<div class='fc-rot'>Período</div><div class='fc-linha'><div class='fc-seg' id='fc-periodo'></div>" +
          "<span class='fc-datas' id='fc-datas'><input type='date' id='fc-de'> até <input type='date' id='fc-ate'></span></div>" +
        "<div class='fc-rot'>Bioma</div><div class='fc-linha' id='fc-biomas'></div>" +
        "<div class='fc-rot'>Recorte</div><div class='fc-linha'><select id='fc-tipo' aria-label='Recorte'><option value='estado'>Bahia inteira</option><option value='reg'>Região climática</option><option value='ti'>Território de Identidade</option><option value='mun'>Município</option></select>" +
          "<select id='fc-valor' hidden></select><input type='text' id='fc-busca' list='fc-lista-mun' placeholder='Digite o município…' hidden><datalist id='fc-lista-mun'></datalist></div>" +
        "<div class='fc-rot' id='fc-rot-sat' hidden>Satélite</div><div class='fc-linha' id='fc-sats' hidden></div>" +
      "</div>" +
      "<div class='fc-kpis' id='fc-kpis'></div>" +
      "<div class='fc-grade'>" +
        "<div class='fc-card c8'><h3 id='fc-t-serie'>Focos no período</h3><p class='sub' id='fc-s-serie'></p><div class='fc-graf'><canvas id='g-serie'></canvas></div></div>" +
        "<div class='fc-card c4'><h3>Por bioma</h3><p class='sub'>Participação no período</p><div class='fc-graf'><canvas id='g-bioma'></canvas></div></div>" +
        "<div class='fc-card c6'><h3 id='fc-t-acum'>Acumulado no ano</h3><p class='sub' id='fc-s-acum'></p><div class='fc-graf'><canvas id='g-acum'></canvas></div><div class='fc-anos' id='fc-acum-anos'></div></div>" +
        "<div class='fc-card c6'><h3 id='fc-t-mes'>Focos por mês</h3><p class='sub' id='fc-s-mes'></p><div class='fc-graf'><canvas id='g-mes'></canvas></div></div>" +
        "<div class='fc-card c7'><div class='fc-mapa-topo'><div><h3>Mapa dos focos</h3><p class='sub' id='fc-s-mapa' style='margin:0'></p></div>" +
          "<div class='fc-linha'><div class='fc-seg' id='fc-modo-mapa'></div><div class='fc-seg' id='fc-mapa-uc'></div><div class='fc-seg' id='fc-cor-mapa'></div><button type='button' class='fc-bt' id='fc-png' title='Baixar a imagem do mapa como está na tela, com título e legenda'>Baixar mapa (PNG)</button></div></div><div id='fc-aviso-mapa'></div><div id='fc-mapa'></div></div>" +
        "<div class='fc-card c5'><h3 id='fc-t-rank'>Municípios com o maior número de registros</h3><p class='sub'>Ranking do período — clique para filtrar</p><div class='fc-abas fc-seg' id='fc-abas'></div><div class='fc-rank' id='fc-rank'></div></div>" +
        "<div class='fc-card c12' id='fc-card-uc'><div class='fc-mapa-topo'><div><h3>Focos em unidades de conservação</h3><p class='sub' id='fc-s-uc' style='margin:0'>Carregando…</p></div>" +
          "<div class='fc-seg' id='fc-uc-grupo'></div></div><div id='fc-aviso-uc'></div><div class='fc-uc'><div><div class='fc-uc-kpis' id='fc-uc-kpis'></div>" +
          "<div class='fc-graf' style='height:220px'><canvas id='g-uc'></canvas></div></div><div class='fc-uc-rol' id='fc-uc-rank'></div></div></div>" +
        "<div class='fc-card c12' id='fc-card-sat' hidden><h3>Por satélite</h3><p class='sub'>Focos detectados por cada satélite no período (um mesmo fogo pode ser detectado por vários)</p><div class='fc-graf'><canvas id='g-sat'></canvas></div></div>" +
      "</div>" +
      "<div class='fc-card' style='margin-top:1rem'><div class='fc-acoes'><button type='button' class='fc-bt' id='fc-xls'>Baixar focos do período (XLS)</button>" +
        "<button type='button' class='fc-bt' id='fc-xls-mun'>Baixar totais por município (XLS)</button>" +
        "<button type='button' class='fc-bt' id='fc-xls-uc'>Baixar totais por unidade de conservação (XLS)</button></div></div>" +
      "<p class='fc-rodape' id='fc-rodape'></p>";
  }

  // ---------- índices dos dados
  function prepara(tab, temSat) {
    var L = tab.linhas, n = L.length, o = { dia: new Int32Array(n), mun: new Int16Array(n), bio: new Int8Array(n), q: new Int32Array(n) };
    if (temSat) { o.sat = new Int8Array(n); o.frp = new Float32Array(n); }
    for (var i = 0; i < n; i++) {
      var r = L[i]; o.dia[i] = r[0]; o.mun[i] = r[1]; o.bio[i] = r[2];
      if (temSat) { o.sat[i] = r[3]; o.q[i] = r[4]; o.frp[i] = r[5]; } else o.q[i] = r[3];
    }
    o.n = n; o.d0 = d2n(tab.d0); return o;
  }

  // ---------- janelas de horas (24, 48 e 72 h)
  // As tabelas agregadas são diárias; para as janelas em horas usamos os pontos (cada foco tem data e hora UTC).
  // A janela termina na última atualização dos dados (meta.gerado_em) e é comparada com as N horas anteriores.
  var HORAS = { "24h": 24, "48h": 48, "72h": 72 }, JAN = null, carregandoJan = null;
  function minDe(d, hhmm) { return d * 1440 + Math.floor(hhmm / 100) * 60 + hhmm % 100; }   // minutos UTC desde 1970
  function janela() {
    var n = HORAS[sel.periodo]; if (!n) return null;
    var g = META.gerado_em ? Date.parse(META.gerado_em) : NaN, t1 = Math.floor((isNaN(g) ? Date.now() : g) / 60000);
    return { n: n, t0: t1 - n * 60, t1: t1 };
  }
  function chaveJan(J) { return sel.serie + ":" + J.n + ":" + J.t1; }
  function horaBA(m) {   // minutos UTC -> "dd/mm às HHhMM" no horário da Bahia (UTC-3)
    var d = new Date((m - 180) * 60000), z = function (x) { return String(x).padStart(2, "0"); };
    return z(d.getUTCDate()) + "/" + z(d.getUTCMonth() + 1) + " às " + z(d.getUTCHours()) + "h" + z(d.getUTCMinutes());
  }
  function preparaJanela(J) {
    var chave = chaveJan(J);
    if (carregandoJan === chave) return;
    carregandoJan = chave;
    var dA = Math.floor((J.t0 - J.n * 60) / 1440), dB = Math.floor(J.t1 / 1440), prom, ref = sel.serie === "ref";
    if (ref) {
      var anos = []; for (var y = anoDe(dA); y <= anoDe(dB); y++) anos.push(y);
      prom = pontosRef(anos).then(function (lst) { var out = []; lst.forEach(function (arr) { arr.forEach(function (p) { out.push([D0REF + p[2], p[3], p[4], p[5], -1, p.length > 6 ? p[6] : null]); }); }); return out; });
    } else {
      pontosTodos();
      prom = cachePontos.todos.then(function (arr) { return arr.map(function (p) { return [D0TODOS + p[2], p[3], p[5], p[6], p[4], p[7]]; }); });
    }
    prom.then(function (pts) {
      function monta(a, b) {   // mesma estrutura de prepara(): um registro por foco (q = 1), com o minuto do foco
        var sel2 = pts.filter(function (p) { var m = minDe(p[0], p[1]); return m > a && m <= b; }), n = sel2.length;
        var o = { dia: new Int32Array(n), mun: new Int16Array(n), bio: new Int8Array(n), q: new Int32Array(n), min: new Float64Array(n), frp: new Float32Array(n), n: n, d0: 0 };
        if (!ref) o.sat = new Int8Array(n);
        sel2.forEach(function (p, i) { o.dia[i] = p[0]; o.min[i] = minDe(p[0], p[1]); o.mun[i] = p[2]; o.bio[i] = p[3]; o.q[i] = 1; o.frp[i] = p[5] || 0; if (o.sat) o.sat[i] = p[4]; });
        return o;
      }
      JAN = { chave: chave, cur: monta(J.t0, J.t1), ant: monta(J.t0 - J.n * 60, J.t0) };
      carregandoJan = null; atualiza();
    }).catch(function (e) {
      carregandoJan = null;
      $("fc-kpis").innerHTML = "<div class='fc-vazio inema-erro'>Não foi possível carregar os focos das últimas " + J.n + " horas (" + esc(e.message) + "). Escolha outro período ou recarregue a página.</div>";
    });
  }

  // ---------- filtros
  function intervalo() {
    var J = janela();
    if (J) { var a = Math.floor(J.t0 / 1440), b = Math.min(Math.floor(J.t1 / 1440), HOJE); return [a, Math.max(a, b)]; }
    var h = HOJE, de, ate = h;
    if (sel.periodo === "hoje") de = h;
    else if (sel.periodo === "7d") de = h - 6;
    else if (sel.periodo === "30d") de = h - 29;
    else if (sel.periodo === "mes") de = d2n(n2d(h).slice(0, 8) + "01");
    else if (sel.periodo === "ano") de = d2n(n2d(h).slice(0, 4) + "-01-01");
    else { de = sel.de != null ? sel.de : h - 29; ate = sel.ate != null ? sel.ate : h; }
    var min = sel.serie === "ref" ? D0REF : D0TODOS;
    if (de < min) de = min; if (ate > h) ate = h; if (ate < de) ate = de;
    return [de, ate];
  }
  function filtroMun() {
    var t = sel.tipo, v = sel.valor;
    if (t === "estado" || v === "") return null;
    var ok = new Uint8Array(MUN.length);
    MUN.forEach(function (m, i) { ok[i] = (t === "reg" ? m[1] == v : t === "ti" ? m[2] == v : i == v) ? 1 : 0; });
    return ok;
  }
  function algumBioma() { for (var k in sel.biomas) return true; return false; }
  function algumSat() { for (var k in sel.sats) return true; return false; }
  // percorre os dados aplicando bioma/recorte/satélite; cb(diaAbsoluto, i)
  function percorre(D, de, ate, cb) {
    var fm = filtroMun(), fb = algumBioma(), fs = D.sat && algumSat();
    for (var i = 0; i < D.n; i++) {
      var d = D.d0 + D.dia[i];
      if (d < de || d > ate) continue;
      if (fb && !sel.biomas[D.bio[i]]) continue;
      if (fm && !fm[D.mun[i]]) continue;
      if (fs && !sel.sats[D.sat[i]]) continue;
      cb(d, i);
    }
  }
  function soma(D, de, ate) { var t = 0; percorre(D, de, ate, function (d, i) { t += D.q[i]; }); return t; }
  function base() { return sel.serie === "ref" ? REF : TODOS; }   // tabelas diárias
  function dados() { var J = janela(); return J && JAN && JAN.chave === chaveJan(J) ? JAN.cur : base(); }
  function descRecorte() {
    if (sel.tipo === "estado" || sel.valor === "") return "Bahia";
    if (sel.tipo === "reg") return "Região " + META.regioes[sel.valor];
    if (sel.tipo === "ti") return "TI " + META.territorios[sel.valor];
    return MUN[sel.valor][0];
  }

  // ---------- desenho dos filtros
  function seg(id, itens, atual, cb) {
    $(id).innerHTML = itens.map(function (it) { return "<button type='button' data-v='" + esc(it[0]) + "' aria-pressed='" + (String(it[0]) === String(atual)) + "'" + (it[2] ? " title='" + esc(it[2]) + "'" : "") + ">" + esc(it[1]) + "</button>"; }).join("");
    $(id).onclick = function (e) { var b = e.target.closest("button"); if (b) cb(b.getAttribute("data-v")); };
  }
  function txtComp(ini) { return sel.comp.med && sel.comp.media ? ini + "mediana e a média dos anos anteriores" : sel.comp.med ? ini + "mediana dos anos anteriores (ano típico)" : sel.comp.media ? ini + "média dos anos anteriores" : ""; }
  function desenhaFiltros() {
    var cp = $("fc-comp"); cp.style.display = $("fc-comp-r").style.display = sel.serie !== "ref" ? "none" : "";
    cp.innerHTML = [["med", "Mediana (ano típico)"], ["media", "Média"]].map(function (x) {
      return "<button type='button' class='fc-chip' data-comp='" + x[0] + "' aria-pressed='" + !!sel.comp[x[0]] + "'>" + x[1] + "</button>"; }).join("") +
      "<span class='fc-dica'>a média é puxada para cima por poucos anos de muito fogo; a mediana é o ano do meio</span>";
    cp.onclick = function (e) { var b = e.target.closest("[data-comp]"); if (!b) return; var k = b.getAttribute("data-comp"); sel.comp[k] = sel.comp[k] ? 0 : 1; atualiza(); };
    seg("fc-serie", [["ref", "Satélite de referência", "AQUA (tarde) — mesma série desde 2003, a usada para comparar anos"], ["todos", "Todos os satélites", "Todos os satélites desde " + br(META.todos_desde)]], sel.serie, function (v) {
      sel.serie = v; if (v === "todos" && !TODOS) return carregaTodos(); atualiza();
    });
    $("fc-dica-serie").textContent = sel.serie === "ref" ? "AQUA_M-T · série comparável desde 2003" : "desde " + br(META.todos_desde) + " · inclui satélites geoestacionários (GOES)";
    seg("fc-periodo", [["24h", "24 h", "Últimas 24 horas até a última atualização"], ["48h", "48 h", "Últimas 48 horas"], ["72h", "72 h", "Últimas 72 horas"], ["7d", "7 dias"], ["30d", "30 dias"], ["mes", "Este mês"], ["ano", "Este ano"], ["outro", "Escolher datas"]], sel.periodo, function (v) {
      sel.periodo = v;
      if (v === "outro") { var iv = intervalo(); sel.de = iv[0]; sel.ate = iv[1]; }
      atualiza();
    });
    $("fc-datas").className = "fc-datas" + (sel.periodo === "outro" ? " vis" : "");
    var iv = intervalo(); $("fc-de").value = n2d(iv[0]); $("fc-ate").value = n2d(iv[1]);
    $("fc-de").min = $("fc-ate").min = n2d(sel.serie === "ref" ? D0REF : D0TODOS); $("fc-de").max = $("fc-ate").max = n2d(HOJE);
    $("fc-biomas").innerHTML = "<button type='button' class='fc-chip' data-b='todos' aria-pressed='" + !algumBioma() + "'>Todos</button>" +
      META.biomas.map(function (b, i) { return b === "Não informado" ? "" : "<button type='button' class='fc-chip' data-b='" + i + "' aria-pressed='" + !!sel.biomas[i] + "'><span class='bola' style='background:" + (CORES_BIOMA[b] || "#999") + "'></span>" + esc(b) + "</button>"; }).join("");
    var mostraSat = sel.serie === "todos";
    $("fc-rot-sat").hidden = $("fc-sats").hidden = !mostraSat;
    if (mostraSat) $("fc-sats").innerHTML = "<button type='button' class='fc-chip' data-s='todos' aria-pressed='" + !algumSat() + "'>Todos</button>" +
      META.satelites.map(function (s, i) { return "<button type='button' class='fc-chip' data-s='" + i + "' aria-pressed='" + !!sel.sats[i] + "'>" + esc(s) + "</button>"; }).join("");
    $("fc-tipo").value = sel.tipo;
    var v = $("fc-valor"), b = $("fc-busca");
    v.hidden = !(sel.tipo === "reg" || sel.tipo === "ti"); b.hidden = sel.tipo !== "mun";
    if (sel.tipo === "reg" || sel.tipo === "ti") {
      var lista = sel.tipo === "reg" ? META.regioes : META.territorios;
      v.innerHTML = "<option value=''>Escolha…</option>" + lista.map(function (n, i) { return [n, i]; }).sort(function (a, c) { return a[0].localeCompare(c[0], "pt"); })
        .map(function (p) { return "<option value='" + p[1] + "'" + (String(p[1]) === String(sel.valor) ? " selected" : "") + ">" + esc(p[0]) + "</option>"; }).join("");
    }
    if (sel.tipo === "mun") b.value = sel.valor !== "" ? MUN[sel.valor][0] : "";
  }

  // ---------- indicadores
  function kpi(t, v, s, cls) { return "<div class='fc-kpi" + (cls ? " " + cls : "") + "'><div class='t'>" + t + "</div><div class='v'>" + v + "</div><div class='s'>" + (s || "") + "</div></div>"; }
  function delta(a, b) {
    if (!b) return a ? "sem focos no período de comparação" : "—";
    var p = (a - b) / b * 100;
    return "<span class='" + (p > 0 ? "sobe" : p < 0 ? "desce" : "") + "'>" + (p > 0 ? "▲ +" : p < 0 ? "▼ " : "") + p.toFixed(0) + "%</span>";
  }
  function mediana(l) { if (!l.length) return null; var s = Array.prototype.slice.call(l).sort(function (a, b) { return a - b; }), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
  // comparação com os anos anteriores (só referência): a mediana é o ano típico; a média é puxada para cima por poucos anos de muito fogo
  function historico(de, ate) {   // mesmo intervalo do calendário nos anos anteriores: {media, med, n}
    var a = anoDe(ate), L = [];
    for (var y = META.anos_ref[0]; y < a; y++) {
      var off = d2n(y + n2d(de).slice(4)) - de;
      if (anoDe(de) !== a) continue;
      L.push(soma(REF, de + off, ate + off));
    }
    return L.length ? { media: L.reduce(function (x, y) { return x + y; }, 0) / L.length, med: mediana(L), n: L.length } : null;
  }

  // ---------- gráficos
  // Se o gráfico foi criado com a caixa ainda estreita (carregando ou aba em segundo plano),
  // o Chart.js às vezes não se reajusta e as barras ficam espremidas à esquerda: confere e corrige.
  function confereLargura(ch) {
    var p = ch && ch.canvas && ch.canvas.parentNode;
    if (p && p.clientWidth > 0 && Math.abs(p.clientWidth - ch.width) > 2) ch.resize();
  }
  function confereTodos() { for (var k in graficos) confereLargura(graficos[k]); }
  function grafico(id, cfg) {
    var ch = graficos[id];
    if (ch) { ch.data = cfg.data; ch.options = cfg.options; ch.update("none"); confereLargura(ch); return; }
    ch = graficos[id] = new Chart($(id), cfg);
    if (window.ResizeObserver) new ResizeObserver(function () { confereLargura(ch); }).observe(ch.canvas.parentNode);
    setTimeout(function () { confereLargura(ch); }, 600);
    setTimeout(function () { confereLargura(ch); }, 2500);
  }
  window.addEventListener("pageshow", confereTodos);
  window.addEventListener("load", confereTodos);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) setTimeout(confereTodos, 100); });
  var baseOpc = function (extra) {
    var o = { responsive: true, maintainAspectRatio: false, animation: { duration: 250 }, interaction: { mode: "index", intersect: false },
      plugins: { legend: { labels: { boxWidth: 12, usePointStyle: true, font: { size: 11 } } }, tooltip: { callbacks: {} } },
      scales: { x: { grid: { display: false }, ticks: { font: { size: 11 }, maxRotation: 0, autoSkip: true } }, y: { beginAtZero: true, grid: { color: "#eef1f4" }, ticks: { font: { size: 11 } } } } };
    for (var k in extra) o[k] = extra[k];
    return o;
  };

  function atualiza() {
    try { localStorage.setItem("inemaFocos", JSON.stringify({ serie: sel.serie, periodo: sel.periodo, rank: sel.rank, comp: sel.comp })); } catch (e) {}
    if (sel.periodo === "hoje") sel.periodo = "24h";
    desenhaFiltros();
    var J = janela();
    if (J && (!JAN || JAN.chave !== chaveJan(J))) {
      $("fc-kpis").innerHTML = "<div class='fc-vazio inema-carregando'>Carregando os focos das últimas " + J.n + " horas…</div>";
      preparaJanela(J); return;
    }
    var D = dados(), DB = base(), iv = intervalo(), de = iv[0], ate = iv[1], nd = ate - de + 1;
    var porDia = new Float64Array(nd), porBio = {}, porMun = new Float64Array(MUN.length), porSat = {}, frp = 0, total = 0;
    percorre(D, de, ate, function (d, i) {
      var q = D.q[i]; total += q; porDia[d - de] += q; porBio[D.bio[i]] = (porBio[D.bio[i]] || 0) + q; porMun[D.mun[i]] += q;
      if (D.sat) porSat[D.sat[i]] = (porSat[D.sat[i]] || 0) + q;
      if (D.frp) frp += D.frp[i] || 0;
    });
    var desc = descRecorte(), txtPer = J ? "de " + horaBA(J.t0) + " a " + horaBA(J.t1) + " (horário da Bahia)" : de === ate ? br(n2d(de)) : br(n2d(de)) + " a " + br(n2d(ate));
    // KPIs
    if (J) {
      var antJ = soma(JAN.ant, -1e9, 1e9), munsJ = 0, u = META.ultimo_foco_utc;
      for (var mj = 0; mj < porMun.length; mj++) if (porMun[mj] > 0) munsJ++;
      $("fc-kpis").innerHTML =
        kpi("Focos nas últimas " + J.n + " h", fmt(total), esc(desc) + " · " + txtPer, "destaque") +
        kpi("Vs. as " + J.n + " h anteriores", delta(total, antJ), fmt(antJ) + " focos de " + horaBA(J.t0 - J.n * 60) + " a " + horaBA(J.t0)) +
        kpi("FRP total", frp ? fmt(frp) + " <small style='font-size:.9rem'>MW</small>" : "—", "potência radiativa somada dos focos") +
        kpi("Municípios com focos", fmt(munsJ), "de 417 municípios da Bahia") +
        kpi("Último foco registrado", u ? horaBA(minDe(d2n(u.slice(0, 10)), +u.slice(11, 15))) : "—", "horário da Bahia");
    } else {
    var antes = J ? 0 : soma(D, d2n((anoDe(de) - 1) + n2d(de).slice(4)), d2n((anoDe(ate) - 1) + n2d(ate).slice(4)));
    var hst = !J && sel.serie === "ref" && (sel.comp.med || sel.comp.media) ? historico(de, ate) : null, perH = " (" + META.anos_ref[0] + "–" + (anoDe(ate) - 1) + ")";
    var munsAf = 0, maxDia = 0, diaMax = de, k; for (var m = 0; m < porMun.length; m++) if (porMun[m] > 0) munsAf++;
    for (k = 0; k < nd; k++) if (porDia[k] > maxDia) { maxDia = porDia[k]; diaMax = de + k; }
    $("fc-kpis").innerHTML =
      kpi("Focos no período", fmt(total), esc(desc) + " · " + txtPer, "destaque") +
      kpi("Vs. mesmo período do ano anterior", delta(total, antes), fmt(antes) + " focos em " + (anoDe(de) - 1)) +
      (hst ? (sel.comp.med ? kpi("Vs. ano típico (mediana)", delta(total, hst.med), "mediana de " + fmt(hst.med) + " focos" + perH + (sel.comp.media ? "<br>média de " + fmt(hst.media) + ": " + delta(total, hst.media) : ""))
                           : kpi("Vs. média histórica", delta(total, hst.media), "média de " + fmt(hst.media) + " focos" + perH))
             : kpi("FRP total", frp ? fmt(frp) + " <small style='font-size:.9rem'>MW</small>" : "—", "potência radiativa somada dos focos")) +
      kpi("Municípios com focos", fmt(munsAf), "de 417 municípios da Bahia") +
      kpi("Dia com mais focos", maxDia ? fmt(maxDia) : "—", maxDia ? br(n2d(diaMax)) : "nenhum foco no período");
    }

    // Série do período (diária, semanal ou mensal)
    var rot = [], val = [], agr = J ? (J.n === 24 ? "hora" : J.n === 48 ? "2 horas" : "3 horas") : nd <= 92 ? "dia" : nd <= 730 ? "semana" : "mes";
    if (J) {
      var passo = (J.n / 24) * 60, nb = J.n * 60 / passo, cx = new Float64Array(nb);
      percorre(D, -1e9, 1e9, function (d, i) { var b = Math.floor((D.min[i] - J.t0 - 1) / passo); if (b >= 0 && b < nb) cx[b] += D.q[i]; });
      for (k = 0; k < nb; k++) { var hb = horaBA(J.t0 + k * passo); rot.push(k === 0 || hb.slice(9, 11) === "00" || hb.slice(9, 11) === "01" || hb.slice(9, 11) === "02" ? hb.slice(0, 5) + " " + hb.slice(9, 11) + "h" : hb.slice(9, 11) + "h"); val.push(cx[k]); }
    } else if (agr === "dia") { for (k = 0; k < nd; k++) { var s = n2d(de + k); rot.push(s.slice(8) + "/" + s.slice(5, 7)); val.push(porDia[k]); } }
    else if (agr === "semana") { for (k = 0; k < nd; k += 7) { var t = 0; for (var j = k; j < Math.min(k + 7, nd); j++) t += porDia[j]; s = n2d(de + k); rot.push(s.slice(8) + "/" + s.slice(5, 7) + "/" + s.slice(2, 4)); val.push(t); } }
    else { var mm = {}; for (k = 0; k < nd; k++) { var c = n2d(de + k).slice(0, 7); mm[c] = (mm[c] || 0) + porDia[k]; } Object.keys(mm).forEach(function (c) { rot.push(MESES[+c.slice(5) - 1] + "/" + c.slice(2, 4)); val.push(mm[c]); }); }
    $("fc-t-serie").textContent = "Focos por " + agr;
    $("fc-s-serie").textContent = desc + " · " + txtPer;
    grafico("g-serie", { type: "bar", data: { labels: rot, datasets: [{ label: "Focos", data: val, backgroundColor: "#e4572e", borderRadius: 3, maxBarThickness: 26 }] }, options: baseOpc({ plugins: { legend: { display: false } } }) });

    // Bioma
    var bl = [], bv = [], bc = [];
    META.biomas.forEach(function (b, i) { if (porBio[i]) { bl.push(b); bv.push(porBio[i]); bc.push(CORES_BIOMA[b] || "#999"); } });
    grafico("g-bioma", { type: "doughnut", data: { labels: bl, datasets: [{ data: bv, backgroundColor: bc, borderWidth: 2, borderColor: "#fff" }] },
      options: { responsive: true, maintainAspectRatio: false, cutout: "62%", plugins: { legend: { position: "bottom", labels: { usePointStyle: true, boxWidth: 10 } },
        tooltip: { callbacks: { label: function (c) { var t = c.dataset.data.reduce(function (a, b) { return a + b; }, 0); return c.label + ": " + fmt(c.raw) + " (" + (c.raw / t * 100).toFixed(0) + "%)"; } } } } } });

    // Acumulado no ano: ano do fim do período × ano anterior × média (referência)
    var A = anoDe(ate), ini = d2n(A + "-01-01"), fim = Math.min(d2n(A + "-12-31"), HOJE);
    function acum(y) { var i0 = d2n(y + "-01-01"), i1 = d2n(y + "-12-31"), arr = new Float64Array(i1 - i0 + 1); percorre(DB, i0, i1, function (d, i) { arr[d - i0] += DB.q[i]; }); for (var x = 1; x < arr.length; x++) arr[x] += arr[x - 1]; return arr; }
    var cur = acum(A), prev = acum(A - 1), rotA = [], dsA = [];
    for (k = 0; k < 365; k++) { s = n2d(d2n("2001-01-01") + k); rotA.push(s.slice(8) === "01" ? MESES[+s.slice(5, 7) - 1] : ""); }
    var corte = fim - ini + 1;
    dsA.push({ label: String(A), data: Array.prototype.slice.call(cur, 0, 365).map(function (v, x) { return x < corte ? v : null; }), borderColor: "#e4572e", backgroundColor: "rgba(228,87,46,.08)", fill: true, pointRadius: 0, borderWidth: 2.5, tension: .2 });
    if (A - 1 >= (sel.serie === "ref" ? META.anos_ref[0] : anoDe(D0TODOS))) dsA.push({ label: String(A - 1), data: Array.prototype.slice.call(prev, 0, 365), borderColor: "#6b7a8f", pointRadius: 0, borderWidth: 1.6, borderDash: [5, 4], tension: .2 });
    if (sel.serie === "ref" && A - 1 > META.anos_ref[0]) {
      var AC = [], vM = [], vD = [];
      for (var y = META.anos_ref[0]; y < A; y++) AC.push(acum(y));
      for (k = 0; k < 365; k++) { var col = AC.map(function (z) { return z[k]; }); vM.push(col.reduce(function (p, q) { return p + q; }, 0) / col.length); vD.push(mediana(col)); }
      if (sel.comp.med) dsA.push({ label: "Mediana " + META.anos_ref[0] + "–" + (A - 1), data: vD, borderColor: "#0b4f8a", pointRadius: 0, borderWidth: 2, tension: .2 });
      if (sel.comp.media) dsA.push({ label: "Média " + META.anos_ref[0] + "–" + (A - 1), data: vM, borderColor: "#2a9d8f", pointRadius: 0, borderWidth: 1.6, borderDash: [2, 3], tension: .2 });
    }
    // Outros anos (marcados pelo usuário; por padrão nenhum): só existem na série de referência
    var y0 = sel.serie === "ref" ? META.anos_ref[0] : anoDe(D0TODOS), extras = [];
    for (y = A - 2; y >= y0; y--) extras.push(y);
    extras.forEach(function (yy, ix) {
      if (!sel.anosAcum[yy]) return;
      var a = acum(yy);
      dsA.push({ label: String(yy), data: Array.prototype.slice.call(a, 0, 365), borderColor: CORES_ANOS[ix % CORES_ANOS.length], pointRadius: 0, borderWidth: 1.4, tension: .2 });
    });
    $("fc-acum-anos").innerHTML = extras.length
      ? "<span class='fc-rot'>Outros anos</span>" + extras.map(function (yy, ix) {
          var on = !!sel.anosAcum[yy];
          return "<button type='button' class='fc-chip' data-ano='" + yy + "' aria-pressed='" + on + "'>" +
            (on ? "<span class='bola' style='background:" + CORES_ANOS[ix % CORES_ANOS.length] + "'></span>" : "") + yy + "</button>";
        }).join("") + (Object.keys(sel.anosAcum).length ? "<button type='button' class='fc-chip fc-limpa' data-ano='limpa'>limpar</button>" : "")
      : "";
    $("fc-acum-anos").onclick = function (e) {
      var b = e.target.closest && e.target.closest("[data-ano]"); if (!b) return;
      var v = b.getAttribute("data-ano");
      if (v === "limpa") sel.anosAcum = {}; else if (sel.anosAcum[v]) delete sel.anosAcum[v]; else sel.anosAcum[v] = 1;
      atualiza();
    };
    $("fc-t-acum").textContent = "Acumulado em " + A;
    $("fc-s-acum").textContent = desc + " · comparação com " + (A - 1) + (sel.serie === "ref" ? txtComp(" e com a ") : "");
    grafico("g-acum", { type: "line", data: { labels: rotA, datasets: dsA }, options: baseOpc({ scales: { x: { grid: { display: false }, ticks: { autoSkip: false, font: { size: 11 } } }, y: { beginAtZero: true, grid: { color: "#eef1f4" } } } }) });

    // Por mês: ano × média
    var mA = new Float64Array(12), mP = new Float64Array(12), nM = 0;
    percorre(DB, d2n(A + "-01-01"), d2n(A + "-12-31"), function (d, i) { mA[+n2d(d).slice(5, 7) - 1] += DB.q[i]; });
    percorre(DB, d2n((A - 1) + "-01-01"), d2n((A - 1) + "-12-31"), function (d, i) { mP[+n2d(d).slice(5, 7) - 1] += DB.q[i]; });
    var dsM = [{ label: String(A), data: Array.prototype.slice.call(mA), backgroundColor: "#e4572e", borderRadius: 3 }, { label: String(A - 1), data: Array.prototype.slice.call(mP), backgroundColor: "#c5ccd6", borderRadius: 3 }];
    if (sel.serie === "ref") {
      nM = A - META.anos_ref[0];
      var mY = MESES.map(function () { return new Float64Array(Math.max(nM, 0)); });   // mês × ano
      percorre(REF, d2n(META.anos_ref[0] + "-01-01"), d2n((A - 1) + "-12-31"), function (d, i) { var t = n2d(d); mY[+t.slice(5, 7) - 1][+t.slice(0, 4) - META.anos_ref[0]] += REF.q[i]; });
      if (nM > 0 && sel.comp.med) dsM.push({ type: "line", label: "Mediana " + META.anos_ref[0] + "–" + (A - 1), data: mY.map(mediana), borderColor: "#0b4f8a", backgroundColor: "#0b4f8a", pointRadius: 3, borderWidth: 2, tension: .3 });
      if (nM > 0 && sel.comp.media) dsM.push({ type: "line", label: "Média " + META.anos_ref[0] + "–" + (A - 1), data: mY.map(function (l) { return Array.prototype.reduce.call(l, function (p, q) { return p + q; }, 0) / nM; }), borderColor: "#2a9d8f", backgroundColor: "#2a9d8f", pointRadius: 3, borderWidth: 1.6, borderDash: [2, 3], tension: .3 });
    }
    $("fc-t-mes").textContent = "Focos por mês em " + A;
    $("fc-s-mes").textContent = desc + (sel.serie === "ref" ? " · barras: " + A + " e " + (A - 1) + txtComp(" · linha: ") : " · " + A + " × " + (A - 1));
    grafico("g-mes", { type: "bar", data: { labels: MESES, datasets: dsM }, options: baseOpc({}) });

    // Satélites
    $("fc-card-sat").hidden = sel.serie !== "todos";
    if (sel.serie === "todos") {
      var sl = [], sv = []; META.satelites.forEach(function (s2, i) { if (porSat[i]) { sl.push(s2); sv.push(porSat[i]); } });
      var ord = sl.map(function (l, i) { return [l, sv[i]]; }).sort(function (a, b) { return b[1] - a[1]; });
      grafico("g-sat", { type: "bar", data: { labels: ord.map(function (x) { return x[0]; }), datasets: [{ label: "Focos", data: ord.map(function (x) { return x[1]; }), backgroundColor: "#0b4f8a", borderRadius: 3 }] },
        options: baseOpc({ indexAxis: "y", plugins: { legend: { display: false } } }) });
    }

    // Rankings
    seg("fc-abas", [["mun", "Municípios"], ["reg", "Regiões climáticas"], ["ti", "Territórios"]], sel.rank, function (v) { sel.rank = v; atualiza(); });
    $("fc-t-rank").textContent = (sel.rank === "mun" ? "Municípios" : sel.rank === "reg" ? "Regiões climáticas" : "Territórios de Identidade") + " com o maior número de registros";
    var grupos = {};
    MUN.forEach(function (mu, i) { if (!porMun[i]) return; var kk = sel.rank === "mun" ? i : sel.rank === "reg" ? mu[1] : mu[2]; grupos[kk] = (grupos[kk] || 0) + porMun[i]; });
    var lista = Object.keys(grupos).map(function (kk) { return [kk, grupos[kk]]; }).sort(function (a, b) { return b[1] - a[1]; });
    var maxR = lista.length ? lista[0][1] : 1;
    $("fc-rank").innerHTML = lista.length ? lista.slice(0, 40).map(function (it, p) {
      var nome = sel.rank === "mun" ? MUN[it[0]][0] : sel.rank === "reg" ? META.regioes[it[0]] : META.territorios[it[0]];
      return "<div class='fc-item'><span class='p'>" + (p + 1) + "º</span><span class='nome' data-k='" + it[0] + "' title='Filtrar por " + esc(nome) + "'><i style='width:" + (it[1] / maxR * 100).toFixed(1) + "%'></i><span>" + esc(nome) + "</span></span>" +
        "<span class='n'>" + fmt(it[1]) + "<small>" + (it[1] / total * 100).toFixed(1) + "%</small></span></div>";
    }).join("") : "<div class='fc-vazio'>Nenhum foco no período e filtros escolhidos.</div>";

    $("fc-rodape").innerHTML = "Fonte: INPE — Programa Queimadas (dados abertos). Satélite de referência: AQUA_M-T (passagem da tarde), série usada pelo INPE para comparar anos desde 2003. " +
      "\"Todos os satélites\" soma as detecções de todos os sensores, inclusive geoestacionários (GOES), e por isso um mesmo fogo pode aparecer várias vezes; use-o para monitoramento, não para comparar anos. " +
      "Datas em UTC, como no INPE. Região climática e Território de Identidade atribuídos pelo município do foco. " +
      "Unidades de conservação: 113 UCs federais, estaduais e municipais da Bahia (base do INEMA); o foco é atribuído pela sua localização dentro do limite da UC. " +
      "Como há UCs sobrepostas (ex.: parque dentro de APA), um foco pode contar em mais de uma UC na tabela; os totais \"em UCs\" contam cada foco uma vez.";
    desenhaUC(de, ate, total);
    desenhaMapa(de, ate);
  }

  // ---------- unidades de conservação
  // uc.json: contagem por dia e UC (um foco conta em cada UC que o contém; as uniões, índices negativos, contam cada foco uma vez)
  function preparaUC(tab, temSat) {
    var L = tab.linhas, n = L.length, o = { dia: new Int32Array(n), uc: new Int16Array(n), q: new Int32Array(n) };
    if (temSat) { o.sat = new Int8Array(n); o.frp = new Float32Array(n); }
    for (var i = 0; i < n; i++) { var r = L[i]; o.dia[i] = r[0]; o.uc[i] = r[1]; if (temSat) { o.sat[i] = r[2]; o.q[i] = r[3]; o.frp[i] = r[4]; } else o.q[i] = r[2]; }
    o.n = n; o.d0 = d2n(tab.d0); return o;
  }
  var GRUPOS_UC = [["-1", "Todas"], ["-2", "Federais"], ["-3", "Estaduais"], ["-4", "Municipais"], ["-5", "Proteção Integral"], ["-6", "Uso Sustentável"]];
  function ucNoGrupo(u, g) {   // a UC u pertence à união g (-1..-6)?
    var p = UC.ucs[u]; g = +g;
    return g === -1 || (g === -2 && p[1] === "Federal") || (g === -3 && p[1] === "Estadual") || (g === -4 && p[1] === "Municipal") ||
      (g === -5 && p[2] === "Proteção Integral") || (g === -6 && p[2] === "Uso Sustentável");
  }
  function somaUC(de, ate) {   // {u: focos} no período, respeitando o filtro de satélite
    var D = sel.serie === "ref" ? UCREF : UCTODOS, fs = D.sat && algumSat(), out = {};
    for (var i = 0; i < D.n; i++) {
      var d = D.d0 + D.dia[i];
      if (d < de || d > ate || (fs && !sel.sats[D.sat[i]])) continue;
      out[D.uc[i]] = (out[D.uc[i]] || 0) + D.q[i];
    }
    return out;
  }
  function totalBahia(de, ate) {   // total do estado (só filtro de satélite), para o percentual em UC
    var D = base(), fs = D.sat && algumSat(), t = 0;
    for (var i = 0; i < D.n; i++) { var d = D.d0 + D.dia[i]; if (d >= de && d <= ate && !(fs && !sel.sats[D.sat[i]])) t += D.q[i]; }
    return t;
  }
  function tagsUC(p) { return "<span class='fc-tag " + esc(p[1]) + "'>" + esc(p[1]) + "</span><span class='fc-tag " + (p[2] === "Proteção Integral" ? "pi" : "us") + "'>" + (p[2] === "Proteção Integral" ? "Prot. Integral" : "Uso Sust.") + "</span>"; }
  function desenhaUC(de, ate) {
    if (!UC || (sel.serie === "todos" && !UCTODOS)) { $("fc-s-uc").textContent = UC === false ? "Dados das unidades de conservação indisponíveis no momento." : "Carregando…"; return; }
    seg("fc-uc-grupo", GRUPOS_UC, sel.ucGrupo, function (v) { sel.ucGrupo = v; atualiza(); });
    var g = sel.ucGrupo, nomeG = GRUPOS_UC.filter(function (x) { return x[0] === g; })[0][1];
    var atual = somaUC(de, ate), antes = somaUC(d2n((anoDe(de) - 1) + n2d(de).slice(4)), d2n((anoDe(ate) - 1) + n2d(ate).slice(4)));
    var tot = totalBahia(de, ate), emUC = atual[g] || 0, emUCant = antes[g] || 0, pi = atual[-5] || 0, us = atual[-6] || 0;
    var txtPer = de === ate ? br(n2d(de)) : br(n2d(de)) + " a " + br(n2d(ate));
    $("fc-s-uc").textContent = (g === "-1" ? "113 UCs federais, estaduais e municipais" : "UCs: " + nomeG) + " · Bahia · " + txtPer + (janela() ? " (dias inteiros, UTC, que a janela de " + janela().n + " h abrange)" : "") + " · clique numa UC para vê-la no mapa";
    $("fc-aviso-uc").innerHTML = (algumBioma() || (sel.tipo !== "estado" && sel.valor !== "")) ? "<div class='fc-aviso'>Esta seção considera a Bahia inteira e todos os biomas (os filtros de bioma e recorte não se aplicam às UCs).</div>" : "";
    $("fc-uc-kpis").innerHTML =
      kpi("Focos em UCs" + (g === "-1" ? "" : " · " + nomeG), fmt(emUC), tot ? (emUC / tot * 100).toFixed(1).replace(".", ",") + "% dos " + fmt(tot) + " focos da Bahia" : "nenhum foco na Bahia no período", "destaque") +
      kpi("Vs. mesmo período de " + (anoDe(de) - 1), delta(emUC, emUCant), fmt(emUCant) + " focos em UCs") +
      kpi("Proteção Integral", fmt(pi), "parques, estações ecológicas, refúgios, monumentos e reservas biológicas") +
      kpi("Uso Sustentável", fmt(us), "APAs, florestas, reservas extrativistas, RPPNs e outras");
    var esf = [["Federais", atual[-2] || 0, "#0b4f8a"], ["Estaduais", atual[-3] || 0, "#2e8b57"], ["Municipais", atual[-4] || 0, "#b7791f"]];
    grafico("g-uc", { type: "bar", data: { labels: esf.map(function (x) { return x[0]; }), datasets: [{ label: "Focos", data: esf.map(function (x) { return x[1]; }), backgroundColor: esf.map(function (x) { return x[2]; }), borderRadius: 4, maxBarThickness: 46 }] },
      options: baseOpc({ indexAxis: "y", plugins: { legend: { display: false }, title: { display: true, text: "Focos por esfera de gestão", font: { size: 12 } } } }) });
    var lista = [];
    UC.ucs.forEach(function (p, u) { if (atual[u] && ucNoGrupo(u, g)) lista.push([u, atual[u], antes[u] || 0]); });
    lista.sort(function (a, b) { return b[1] - a[1]; });
    var T = "t" + "able", R = "t" + "r", H = "t" + "h", C = "t" + "d";   // o editor do site altera essas marcas se escritas por extenso
    $("fc-uc-rank").innerHTML = lista.length ? "<" + T + " class='fc-uc-tab'><thead><" + R + "><" + H + ">Unidade de conservação</" + H + "><" + H + " style='text-align:right'>Focos</" + H + "><" + H + " style='text-align:right' title='Focos por 100 km² da UC'>/100 km²</" + H + "><" + H + " style='text-align:right'>" + (anoDe(de) - 1) + "</" + H + "></" + R + "></thead><tbody>" +
      lista.map(function (it) {
        var p = UC.ucs[it[0]];
        return "<" + R + " class='lin' data-u='" + it[0] + "' title='Ver no mapa'><" + C + ">" + esc(p[0]) + " " + tagsUC(p) + "</" + C + "><" + C + " class='n'><b>" + fmt(it[1]) + "</b></" + C + "><" + C + " class='n'>" + (p[3] ? (function (x) { return x.toFixed(x < 1 ? 2 : 1).replace(".", ","); })(it[1] / p[3] * 100) : "–") + "</" + C + "><" + C + " class='n' style='color:var(--tx2)'>" + fmt(it[2]) + "</" + C + "></" + R + ">";
      }).join("") + "</tbody></" + T + ">" : "<div class='fc-vazio'>Nenhum foco em unidades de conservação neste período.</div>";
  }
  function mostraUCnoMapa(u) {
    var nome = UC.ucs[u][0], lay = ucLayers[nome];
    if (!mapa || !lay) return;
    if (camadaUC && !mapa.hasLayer(camadaUC)) camadaUC.addTo(mapa);
    if (ucDestaque) camadaUC.resetStyle(ucDestaque);
    ucDestaque = lay; lay.setStyle({ color: "#0f5132", weight: 3, fillOpacity: .18 }); lay.bringToFront();
    mapa.fitBounds(lay.getBounds(), { padding: [20, 20], maxZoom: 11 });
    $("fc-mapa").scrollIntoView({ behavior: "smooth", block: "center" });
  }
  function baixaUC() {
    if (!UC) return alert("Dados das unidades de conservação ainda não carregados.");
    var iv = intervalo(), at = somaUC(iv[0], iv[1]), an = somaUC(d2n((anoDe(iv[0]) - 1) + n2d(iv[0]).slice(4)), d2n((anoDe(iv[1]) - 1) + n2d(iv[1]).slice(4)));
    var linhas = [["Unidade de conservação", "Esfera", "Grupo", "Área (km²)", "Focos", "Focos por 100 km²", "Focos no mesmo período de " + (anoDe(iv[0]) - 1)]];
    UC.ucs.map(function (p, u) { return [p[0], p[1], p[2], p[3], at[u] || 0, p[3] ? +((at[u] || 0) / p[3] * 100).toFixed(2) : "", an[u] || 0]; })
      .sort(function (a, b) { return b[4] - a[4]; }).forEach(function (r) { linhas.push(r); });
    linhas.push([]); UC.unioes.forEach(function (n, j) { linhas.push(["Total sem duplicidade — " + n, "", "", "", at[-1 - j] || 0, "", an[-1 - j] || 0]); });
    linhas.push([]); linhas.push([UC.nota]);
    xls("focos-por-uc-" + n2d(iv[0]) + "-a-" + n2d(iv[1]) + ".xls", [["Unidades de conservação", linhas]]);
  }

  // ---------- mapa
  function iniciaMapa() {
    mapa = L.map("fc-mapa", { preferCanvas: true, zoomSnap: .25, attributionControl: true }).setView([-12.6, -41.7], 6);
    // Se o mapa nasce escondido ou estreito (outra aba aberta, página em segundo plano, layout ainda montando), o Leaflet
    // guarda o tamanho errado: o fundo fica só numa faixa, a Bahia aparece minúscula e o zoom "some" com o mapa.
    // Por isso acompanha o tamanho da caixa e, na primeira vez em que ela tem tamanho de verdade, enquadra a Bahia.
    var caixa = document.getElementById("fc-mapa"), enquadrado = false;
    var enquadra = function () {
      var lim = camadasRef.ba || camadasRef.reg;
      if (!lim || caixa.clientWidth < 100 || caixa.clientHeight < 100) return;
      mapa.invalidateSize(false); mapa.fitBounds(lim.getBounds(), { padding: [10, 10] }); enquadrado = true;
    };
    var ajusta = function () { if (!caixa.clientWidth) return; mapa.invalidateSize(false); if (!enquadrado) enquadra(); };
    if (window.ResizeObserver) new ResizeObserver(ajusta).observe(caixa);
    window.addEventListener("resize", ajusta);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) setTimeout(ajusta, 50); });
    // mapas de fundo: claro (padrão) ou imagem de satélite (Esri World Imagery), escolhidos no botão de camadas
    var fundoClaro = L.layerGroup([
      L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}", { maxZoom: 16, attribution: "Mapa base © Esri", crossOrigin: true }),
      L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}", { maxZoom: 16, pane: "overlayPane", opacity: .9, crossOrigin: true })]).addTo(mapa);
    var fundoSat = L.layerGroup([
      L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom: 17, attribution: "Imagens de satélite © Esri", crossOrigin: true }),
      L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}", { maxZoom: 17, pane: "overlayPane", opacity: .85, crossOrigin: true })]);
    var fundos = { "Mapa claro": fundoClaro, "Satélite": fundoSat };
    // botão para voltar a ver a Bahia inteira (abaixo do + e −)
    var Centro = L.Control.extend({ options: { position: "topleft" }, onAdd: function () {
      var d = L.DomUtil.create("div", "leaflet-bar fc-centro");
      d.innerHTML = "<a href='#' role='button' title='Centralizar o mapa na Bahia' aria-label='Centralizar o mapa na Bahia' style='font-size:18px;line-height:30px'>⌖</a>";
      L.DomEvent.disableClickPropagation(d);
      d.firstChild.onclick = function (e) { e.preventDefault(); mapa.invalidateSize(false); mapa.fitBounds(camadasRef.ba ? camadasRef.ba.getBounds() : BA_LIM, { padding: [10, 10] }); };
      return d; } });
    new Centro().addTo(mapa);
    var contorno = fetch(CODIGO + "mapas/contorno_ba.json").then(function (r) { if (!r.ok) throw new Error(); return r.json(); }).catch(function () { return null; });
    Promise.all([json("regioes_ba.geojson"), json("ti_ba.geojson"), json("uc_ba_mapa.geojson").catch(function () { return null; }), contorno]).then(function (g) {
      camadasRef.reg = L.geoJSON(g[0], { style: { color: "#0b4f8a", weight: 1.4, fill: false }, interactive: false }).addTo(mapa);
      if (g[3]) camadasRef.ba = L.geoJSON(g[3], { style: { color: "#1d2733", weight: 2.4, opacity: .9, fill: false }, interactive: false }).addTo(mapa);
      camadasRef.ti = L.geoJSON(g[1], { style: { color: "#6b7a8f", weight: .8, dashArray: "3 3", fill: false }, interactive: false });
      // Limites municipais (IBGE 2024, ~0,9 MB): só baixa quando a camada é ligada.
      camadasRef.mun = L.geoJSON(null, { style: { color: "#8a6d3b", weight: .6, opacity: .8, fill: false }, interactive: false });
      var camadas = {};
      if (camadasRef.ba) camadas["Contorno da Bahia"] = camadasRef.ba;
      camadas["Regiões climáticas"] = camadasRef.reg; Object.assign(camadas, { "Territórios de Identidade": camadasRef.ti, "Municípios": camadasRef.mun });
      mapa.on("overlayadd", function (e) {
        if (e.layer !== camadasRef.mun || camadasRef.munCarregado) return;
        camadasRef.munCarregado = true;
        (window.INEMA ? INEMA.municipiosGeo() : fetch("https://cdn.jsdelivr.net/gh/" + REPO + "@main/extremos/municipios_ba.geojson")
          .then(function (r) { if (!r.ok) throw new Error(); return r.json(); }))
          .then(function (gj) { camadasRef.mun.addData(gj); })
          .catch(function () { camadasRef.munCarregado = false; alert("Não foi possível carregar os limites dos municípios. Tente de novo."); });
      });
      if (g[2]) {
        mapa.createPane("ucs"); mapa.getPane("ucs").style.zIndex = 390;   // abaixo dos focos
        camadaUC = L.geoJSON(g[2], { pane: "ucs", style: function (f) { var c = f.properties.dominio === "Federal" ? "#0b4f8a" : f.properties.dominio === "Estadual" ? "#2e8b57" : "#b7791f"; return { color: c, weight: 1.1, fillColor: c, fillOpacity: .07 }; },
          onEachFeature: function (f, l) { ucLayers[f.properties.nome] = l; l.bindTooltip("<b>" + esc(f.properties.nome) + "</b><br>UC " + esc(f.properties.dominio).toLowerCase() + " · " + esc(f.properties.grupo) + "<br>" + fmt(f.properties.area_km2) + " km²", { sticky: true }); } }).addTo(mapa);
        camadas["Unidades de conservação"] = camadaUC;
      }
      L.control.layers(fundos, camadas, { collapsed: true, position: "topright" }).addTo(mapa);
      enquadra();
    }).catch(function () {});
  }
  function controlesMapa() {
    seg("fc-modo-mapa", [["pontos", "Pontos"], ["densidade", "Densidade (mapa de calor)"]], sel.modoMapa, function (v) { sel.modoMapa = v; atualiza(); });
    seg("fc-cor-mapa", [["bioma", "Cor por bioma"], ["frp", "Cor por intensidade"]], sel.corMapa, function (v) { sel.corMapa = v; atualiza(); });
    $("fc-cor-mapa").style.display = sel.modoMapa === "densidade" ? "none" : "";
    seg("fc-mapa-uc", [["todos", "Todos os focos"], ["uc", "Só em UCs"]], sel.mapaUC, function (v) { sel.mapaUC = v; atualiza(); });
  }
  // a falha de rede não fica guardada: a próxima troca de período tenta de novo
  function pontosTodos() { return cachePontos.todos || (cachePontos.todos = json("pontos_todos.json").catch(function (e) { delete cachePontos.todos; throw e; })); }
  function pontosRef(anos) {
    return Promise.all(anos.map(function (y) { if (!cachePontos["r" + y]) cachePontos["r" + y] = json("pontos_ref_" + y + ".json").catch(function (e) { delete cachePontos["r" + y]; throw e; }); return cachePontos["r" + y]; }));
  }
  // Classes de intensidade pelo FRP (potência radiativa do fogo, MW): cores bem separadas em claridade e matiz
  var CLASSES_FRP = [
    { max: 10, cor: "#ffd60a", nome: "Baixa", faixa: "< 10 MW" },
    { max: 50, cor: "#ff7b00", nome: "Moderada", faixa: "10–50 MW" },
    { max: 150, cor: "#d00000", nome: "Alta", faixa: "50–150 MW" },
    { max: Infinity, cor: "#3c0040", nome: "Muito alta", faixa: "≥ 150 MW" }];
  function classeFrp(f) { if (f == null) return { cor: "#9aa0a8", nome: "Sem FRP", faixa: "não informado" }; for (var i = 0; i < CLASSES_FRP.length; i++) if (f < CLASSES_FRP[i].max) return CLASSES_FRP[i]; }
  function corFrp(f) { return classeFrp(f).cor; }
  var geracaoMapa = 0, carregaHeat = null;
  function desenhaMapa(de, ate) {
    if (!window.L) return;
    if (!mapa) iniciaMapa();
    var minha = ++geracaoMapa, fm = filtroMun(), fb = algumBioma(), aviso = $("fc-aviso-mapa"); aviso.innerHTML = "";
    controlesMapa();
    var prom, anos = [];
    if (sel.serie === "ref") {
      for (var y = anoDe(de); y <= anoDe(ate); y++) anos.push(y);
      if (anos.length > 3) { anos = anos.slice(-3); aviso.innerHTML = "<div class='fc-aviso'>Período longo: o mapa mostra só os últimos 3 anos do intervalo.</div>"; }
      prom = pontosRef(anos).then(function (lst) { var out = []; lst.forEach(function (arr) { arr.forEach(function (p) { var d = D0REF + p[2]; out.push({ la: p[0], lo: p[1], d: d, h: p[3], m: p[4], b: p[5], s: META.sat_ref, f: p.length > 6 ? p[6] : null, u: p.length > 7 ? p[7] : -1 }); }); }); return out; });
    } else {
      if (de < HOJE - META.dias_pontos_todos + 1) aviso.innerHTML = "<div class='fc-aviso'>O mapa de todos os satélites cobre só os últimos " + META.dias_pontos_todos + " dias; períodos anteriores aparecem nas estatísticas.</div>";
      pontosTodos();
      prom = cachePontos.todos.then(function (arr) { return arr.map(function (p) { return { la: p[0], lo: p[1], d: D0TODOS + p[2], h: p[3], s: META.satelites[p[4]], si: p[4], m: p[5], b: p[6], f: p[7], u: p.length > 8 ? p[8] : -1 }; }); });
    }
    $("fc-s-mapa").textContent = "Carregando focos…";
    var dens = sel.modoMapa === "densidade";
    if (dens && !window.L.heatLayer && !carregaHeat) carregaHeat = carregaScript("https://cdn.jsdelivr.net/npm/leaflet.heat@0.2.0/dist/leaflet-heat.js");
    Promise.all([prom, dens ? carregaHeat : null]).then(function (r) {
      var pts = r[0];
      if (minha !== geracaoMapa) return;
      if (camadaPontos) mapa.removeLayer(camadaPontos);
      var fs = sel.serie === "todos" && algumSat(), grupo = [], n = 0, calor = [], Jm = janela();
      pts.forEach(function (p) {
        if (p.d < de || p.d > ate) return;
        if (Jm) { var mm = minDe(p.d, p.h); if (mm <= Jm.t0 || mm > Jm.t1) return; }
        if (fb && !sel.biomas[p.b]) return;
        if (fm && !fm[p.m]) return;
        if (fs && !sel.sats[p.si]) return;
        if (sel.mapaUC === "uc" && !(p.u >= 0)) return;
        n++;
        if (dens) { calor.push([p.la, p.lo, 1]); return; }
        var cor = sel.corMapa === "frp" ? corFrp(p.f) : (CORES_BIOMA[META.biomas[p.b]] || "#999");
        grupo.push(L.circleMarker([p.la, p.lo], { radius: n > 20000 ? 2 : 3.5, color: "#fff", weight: n > 20000 ? 0 : .6, fillColor: cor, fillOpacity: .85 })
          .bindTooltip("<b>" + esc(MUN[p.m][0]) + "</b><br>" + br(n2d(p.d)) + " " + String(p.h).padStart(4, "0").replace(/(\d\d)(\d\d)/, "$1:$2") + " UTC<br>" + esc(p.s) +
            (p.f != null ? "<br>Intensidade " + classeFrp(p.f).nome.toLowerCase() + " · FRP " + p.f + " MW" : "") + "<br>" + esc(META.biomas[p.b]) +
            (p.u >= 0 && UC ? "<br><span style='color:#1f6b40'>UC: " + esc(UC.ucs[p.u][0]) + "</span>" : ""), { sticky: true }));
      });
      var leg = function (cor, txt) { return "<span class='fc-leg'><i style='background:" + cor + "'></i>" + txt + "</span>"; };
      if (dens) {
        // Mapa de calor: cada foco soma 1; o raio acompanha o zoom (no estado inteiro, ~25 km)
        if (!mapa.getPane("calor")) { mapa.createPane("calor"); mapa.getPane("calor").style.zIndex = 395; mapa.getPane("calor").style.pointerEvents = "none"; }
        camadaPontos = L.heatLayer(calor, { pane: "calor", radius: 14, blur: 16, maxZoom: 9, minOpacity: .3, max: Math.max(3, Math.min(40, n / 400)),
          gradient: { .15: "#ffe066", .35: "#ffb000", .55: "#ff6a00", .75: "#d00000", .95: "#4a0040" } }).addTo(mapa);
        $("fc-s-mapa").innerHTML = fmt(n) + " focos no mapa · densidade (quanto mais escuro, mais focos próximos): " +
          "<span class='fc-leg'><i style='width:110px;background:linear-gradient(90deg,#ffe066,#ffb000,#ff6a00,#d00000,#4a0040)'></i>baixa → alta</span>" +
          " <span style='color:#5b6773'>Aproxime o mapa para ver os focos separados; use “Pontos” para detalhes de cada foco.</span>";
        return;
      }
      camadaPontos = L.layerGroup(grupo).addTo(mapa);
      $("fc-s-mapa").innerHTML = fmt(n) + " focos no mapa · " + (sel.corMapa === "frp"
        ? "intensidade do fogo (FRP): " + CLASSES_FRP.map(function (c) { return leg(c.cor, "<b>" + c.nome + "</b> " + esc(c.faixa)); }).join("") + leg(classeFrp(null).cor, "Sem FRP")
        : "bioma: " + META.biomas.map(function (b) { return leg(CORES_BIOMA[b] || "#999", esc(b)); }).join(""));
    }).catch(function (e) { $("fc-s-mapa").textContent = "Não foi possível carregar o mapa (" + e.message + ")."; });
  }

  // ---------- imagem do mapa (PNG): fundo, camadas e focos como estão na tela, com título, legenda (fora do mapa),
  // norte, escala e créditos. Imagens SVG entram por data: (a CSP do site bloqueia blob:).
  function baixaMapaPng() {
    if (!mapa) return;
    var bt = $("fc-png"), box = $("fc-mapa"), cr = box.getBoundingClientRect(), W = Math.round(cr.width), H = Math.round(cr.height), k = 2, M = 16, TOP = 78;
    var F = "'Segoe UI', Roboto, Arial, sans-serif", TX = "#1d2733";
    bt.disabled = true; bt.textContent = "Preparando…";
    var fim = function () { bt.disabled = false; bt.textContent = "Baixar mapa (PNG)"; };
    var dens = sel.modoMapa === "densidade";
    var itens = dens ? null : sel.corMapa === "frp" ? CLASSES_FRP.map(function (c) { return [c.cor, c.nome + " (" + c.faixa + ")"]; }).concat([[classeFrp(null).cor, "Sem FRP"]])
      : META.biomas.map(function (b) { return [CORES_BIOMA[b] || "#999", b]; });
    // camadas na ordem de desenho do Leaflet (z-index do painel, depois a ordem no documento)
    var zDe = function (el) { var z = 0, p = el.parentElement; while (p && p !== box) { if (p.classList.contains("leaflet-pane")) { var v = parseInt(getComputedStyle(p).zIndex, 10); if (!isNaN(v)) z = v; } p = p.parentElement; } return z; };
    var els = Array.prototype.slice.call(box.querySelectorAll(".leaflet-map-pane img.leaflet-tile-loaded, .leaflet-map-pane canvas, .leaflet-map-pane svg"))
      .map(function (el, i) { return { el: el, z: zDe(el), i: i }; }).sort(function (a, b) { return a.z - b.z || a.i - b.i; });
    var cv = document.createElement("canvas"), ctx = cv.getContext("2d");
    ctx.font = "13px " + F;
    var linhas = [], cur = [], lw = 0;
    if (itens) itens.forEach(function (x) { var w = 22 + ctx.measureText(x[1]).width + 18; if (cur.length && lw + w > W - 2 * M) { linhas.push([cur, lw]); cur = []; lw = 0; } cur.push(x); lw += w; });
    if (cur.length) linhas.push([cur, lw]);
    var LEG = (dens ? 1 : linhas.length) * 22 + 30, HT = TOP + H + LEG + 30;
    cv.width = W * k; cv.height = HT * k; ctx = cv.getContext("2d"); ctx.scale(k, k);
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, HT);
    var rel = function (el) { var r = el.getBoundingClientRect(); return [r.left - cr.left, r.top - cr.top, r.width, r.height]; };
    ctx.save(); ctx.translate(0, TOP); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
    ctx.fillStyle = getComputedStyle(box).backgroundColor || "#e9eef3"; ctx.fillRect(0, 0, W, H);
    var op = function (el) { var o = 1, p = el; while (p && p !== box) { var v = parseFloat(getComputedStyle(p).opacity); if (!isNaN(v)) o *= v; p = p.parentElement; } return o; };
    els.reduce(function (pr, x) {
      return pr.then(function () {
        var el = x.el, q = rel(el), t = el.tagName.toLowerCase();
        ctx.globalAlpha = op(el);
        if (t !== "svg") { ctx.drawImage(el, q[0], q[1], q[2], q[3]); return; }
        var c2 = el.cloneNode(true); c2.setAttribute("xmlns", "http://www.w3.org/2000/svg"); c2.setAttribute("width", q[2]); c2.setAttribute("height", q[3]); c2.removeAttribute("style");
        return new Promise(function (ok) { var im = new Image(); im.onload = function () { ctx.drawImage(im, q[0], q[1], q[2], q[3]); ok(); }; im.onerror = function () { ok(); };
          im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(c2)); });
      });
    }, Promise.resolve()).then(function () {
      ctx.globalAlpha = 1;
      if (window.INEMA && INEMA.ferramentasNaImagem) INEMA.ferramentasNaImagem(ctx, box);   // marcador e régua
      // norte
      var nx = W - 28, ny = 14;
      ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(nx, ny); ctx.lineTo(nx - 9, ny + 26); ctx.lineTo(nx, ny + 20); ctx.closePath(); ctx.fillStyle = TX; ctx.fill();
      ctx.beginPath(); ctx.moveTo(nx, ny); ctx.lineTo(nx + 9, ny + 26); ctx.lineTo(nx, ny + 20); ctx.closePath(); ctx.fillStyle = "#fff"; ctx.fill(); ctx.strokeStyle = TX; ctx.stroke();
      ctx.font = "bold 13px " + F; ctx.fillStyle = TX; ctx.textAlign = "center"; ctx.fillText("N", nx, ny + 40);
      // escala (no centro do mapa)
      var c0 = mapa.getCenter(), mpp = 40075016.686 * Math.cos(c0.lat * Math.PI / 180) / Math.pow(2, mapa.getZoom() + 8), alvo = 120 * mpp / 1000;
      var km = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500].filter(function (v) { return v <= alvo; }).pop() || 1, px = km * 1000 / mpp, sx = W - px - 16, sy = H - 14;
      ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.fillRect(sx - 6, sy - 18, px + 12, 24);
      ctx.strokeStyle = TX; ctx.beginPath(); ctx.moveTo(sx, sy - 6); ctx.lineTo(sx, sy); ctx.lineTo(sx + px, sy); ctx.lineTo(sx + px, sy - 6); ctx.stroke();
      ctx.font = "12px " + F; ctx.fillStyle = TX; ctx.textAlign = "center"; ctx.fillText(km + " km", sx + px / 2, sy - 5);
      ctx.restore();
      ctx.strokeStyle = "#c9d1da"; ctx.lineWidth = 1; ctx.strokeRect(.5, TOP + .5, W - 1, H - 1);
      // título e subtítulo
      var iv = intervalo(), per = iv[0] === iv[1] ? br(n2d(iv[0])) : br(n2d(iv[0])) + " a " + br(n2d(iv[1]));
      var tit = "Focos de calor na Bahia — " + per, ts = 22;
      ctx.textAlign = "left"; ctx.fillStyle = TX;
      do { ctx.font = "bold " + ts + "px " + F; ts--; } while (ctx.measureText(tit).width > W - 2 * M && ts > 13);
      ctx.fillText(tit, M, 32);
      var cont = ($("fc-s-mapa").textContent.split(" · ")[0] || "").trim();
      ctx.font = "14px " + F; ctx.fillStyle = "#5b6773";
      ctx.fillText(cont + " · " + (sel.serie === "ref" ? "satélite de referência (" + META.sat_ref + ")" : "todos os satélites") + " · " + (dens ? "densidade de focos" : sel.corMapa === "frp" ? "cor pela intensidade do fogo (FRP)" : "cor pelo bioma") + (sel.mapaUC === "uc" ? " · só em unidades de conservação" : ""), M, 58);
      // legenda fora do mapa
      var y = TOP + H + 26;
      ctx.font = "13px " + F;
      if (dens) {
        var gw = 180, gx = M + ctx.measureText("Densidade de focos:  baixa ").width, gr = ctx.createLinearGradient(gx, 0, gx + gw, 0);
        ["#ffe066", "#ffb000", "#ff6a00", "#d00000", "#4a0040"].forEach(function (c, i) { gr.addColorStop(i / 4, c); });
        ctx.fillStyle = TX; ctx.fillText("Densidade de focos:  baixa", M, y); ctx.fillStyle = gr; ctx.fillRect(gx + 4, y - 11, gw, 12);
        ctx.fillStyle = TX; ctx.fillText("alta  (quanto mais escuro, mais focos próximos)", gx + gw + 12, y);
      } else linhas.forEach(function (ln) {
        var x = M;
        ln[0].forEach(function (it) { ctx.beginPath(); ctx.arc(x + 7, y - 5, 6, 0, 2 * Math.PI); ctx.fillStyle = it[0]; ctx.fill(); ctx.strokeStyle = "rgba(0,0,0,.35)"; ctx.lineWidth = 1; ctx.stroke();
          ctx.fillStyle = TX; ctx.fillText(it[1], x + 20, y); x += 22 + ctx.measureText(it[1]).width + 18; });
        y += 22;
      });
      ctx.font = "12px " + F; ctx.fillStyle = "#5b6773";
      ctx.fillText("INEMA · Focos: INPE (Programa Queimadas), horários em UTC · Mapa base © Esri", M, HT - 12);
      cv.toBlob(function (b) {
        fim(); if (!b) { alert("Não foi possível gerar a imagem do mapa."); return; }
        var a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "mapa-focos-bahia-" + n2d(iv[0]) + "-a-" + n2d(iv[1]) + ".png";
        document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      }, "image/png");
    }).catch(function () { fim(); alert("Não foi possível gerar a imagem do mapa (recarregue a página e tente de novo)."); });
  }

  // ---------- planilhas
  function xls(nomeArq, abas) {
    var carregar = window.XLSX ? Promise.resolve() : carregaScript("https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js");
    carregar.then(function () {
      var wb = XLSX.utils.book_new();
      abas.forEach(function (a) { var ws = XLSX.utils.aoa_to_sheet(a[1]); ws["!cols"] = a[1][0].map(function () { return { wch: 16 }; }); XLSX.utils.book_append_sheet(wb, ws, a[0]); });
      XLSX.writeFile(wb, nomeArq, { bookType: "biff8" });
    }).catch(function () { alert("Não foi possível gerar a planilha."); });
  }
  function baixaFocos() {
    var iv = intervalo(), de = iv[0], ate = iv[1], fm = filtroMun(), fb = algumBioma();
    var prom = sel.serie === "ref"
      ? (function () { var anos = []; for (var y = anoDe(de); y <= anoDe(ate); y++) anos.push(y); return pontosRef(anos).then(function (l) { var o = []; l.forEach(function (a) { a.forEach(function (p) { o.push([p[0], p[1], D0REF + p[2], p[3], META.sat_ref, p[4], p[5], p.length > 6 && p[6] != null ? p[6] : null, p.length > 7 ? p[7] : -1]); }); }); return o; }); })()
      : pontosTodos().then(function (a) { return a.map(function (p) { return [p[0], p[1], D0TODOS + p[2], p[3], META.satelites[p[4]], p[5], p[6], p[7], p.length > 8 ? p[8] : -1]; }); });
    prom.then(function (pts) {
      var linhas = [["Data (UTC)", "Hora (UTC)", "Latitude", "Longitude", "Satélite", "Município", "Região climática", "Território de Identidade", "Bioma", "FRP (MW)", "Unidade de conservação"]];
      var fs = sel.serie === "todos" && algumSat();
      pts.forEach(function (p) {
        if (p[2] < de || p[2] > ate || (fb && !sel.biomas[p[6]]) || (fm && !fm[p[5]])) return;
        if (fs && !sel.sats[META.satelites.indexOf(p[4])]) return;
        var mu = MUN[p[5]];
        linhas.push([br(n2d(p[2])), String(p[3]).padStart(4, "0").replace(/(\d\d)(\d\d)/, "$1:$2"), p[0], p[1], p[4], mu[0], META.regioes[mu[1]], META.territorios[mu[2]], META.biomas[p[6]], p[7] === null ? "" : p[7], p[8] >= 0 && UC ? UC.ucs[p[8]][0] : ""]);
      });
      xls("focos-bahia-" + n2d(de) + "-a-" + n2d(ate) + ".xls", [["Focos", linhas]]);
    });
  }
  function baixaMunicipios() {
    var D = dados(), iv = intervalo(), porMun = new Float64Array(MUN.length);
    percorre(D, iv[0], iv[1], function (d, i) { porMun[D.mun[i]] += D.q[i]; });
    var linhas = [["Município", "Região climática", "Território de Identidade", "Focos"]];
    MUN.map(function (m, i) { return [m[0], META.regioes[m[1]], META.territorios[m[2]], porMun[i]]; }).sort(function (a, b) { return b[3] - a[3]; }).forEach(function (r) { linhas.push(r); });
    xls("focos-por-municipio-" + n2d(iv[0]) + "-a-" + n2d(iv[1]) + ".xls", [["Municípios", linhas]]);
  }

  // ---------- eventos
  function ligaEventos() {
    $("fc-de").onchange = $("fc-ate").onchange = function () { sel.periodo = "outro"; sel.de = d2n($("fc-de").value); sel.ate = d2n($("fc-ate").value); atualiza(); };
    $("fc-biomas").onclick = function (e) { var b = e.target.closest("button"); if (!b) return; var v = b.getAttribute("data-b"); if (v === "todos") sel.biomas = {}; else if (sel.biomas[v]) delete sel.biomas[v]; else sel.biomas[v] = 1; atualiza(); };
    $("fc-sats").onclick = function (e) { var b = e.target.closest("button"); if (!b) return; var v = b.getAttribute("data-s"); if (v === "todos") sel.sats = {}; else if (sel.sats[v]) delete sel.sats[v]; else sel.sats[v] = 1; atualiza(); };
    $("fc-tipo").onchange = function () { sel.tipo = this.value; sel.valor = ""; atualiza(); };
    $("fc-valor").onchange = function () { sel.valor = this.value; atualiza(); };
    $("fc-busca").onchange = function () { var v = this.value.trim().toLowerCase(), i = MUN.findIndex(function (m) { return m[0].toLowerCase() === v; }); if (i >= 0) { sel.valor = i; atualiza(); } };
    $("fc-rank").onclick = function (e) { var n = e.target.closest(".nome"); if (!n) return; sel.tipo = sel.rank; sel.valor = n.getAttribute("data-k"); atualiza(); window.scrollTo({ top: raiz.getBoundingClientRect().top + window.scrollY - 10, behavior: "smooth" }); };
    $("fc-png").onclick = baixaMapaPng;
    $("fc-xls").onclick = baixaFocos; $("fc-xls-mun").onclick = baixaMunicipios; $("fc-xls-uc").onclick = baixaUC;
    $("fc-uc-rank").onclick = function (e) { var r = e.target.closest("tr[data-u]"); if (r) mostraUCnoMapa(+r.getAttribute("data-u")); };
    $("fc-lista-mun").innerHTML = MUN.map(function (m) { return "<option value='" + esc(m[0]) + "'>"; }).join("");
  }

  function carregaTodos() {
    $("fc-kpis").innerHTML = "<div class='fc-carregando' style='grid-column:1/-1'>Carregando dados de todos os satélites…</div>";
    json("todos.json").then(function (t) { TODOS = prepara(t, true); D0TODOS = TODOS.d0; atualiza(); })
      .catch(function (e) { sel.serie = "ref"; alert("Não foi possível carregar todos os satélites (" + e.message + ")."); atualiza(); });
  }

  // ---------- início

  // Aviso de dado antigo (22/12/2026): se o robô parar, o painel continua mostrando o último arquivo, mas avisa.
  function avisoIdade(g, limH, freq) {
    var t = Date.parse(g || ""), h = (Date.now() - t) / 3600e3;
    if (!(h > limH)) return "";
    var q = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Bahia", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(t)).replace(",", " às");
    return "<div class='inema-idade' role='status' style='margin:8px 0;padding:9px 12px;border-left:4px solid #b3261e;background:#fdecea;color:#5c1a13;border-radius:6px;font-size:.92rem;line-height:1.4'>" +
      "<b>Atenção: dados desatualizados.</b> A última atualização foi em " + q + " (há " + (h < 48 ? Math.round(h) + " horas" : Math.floor(h / 24) + " dias") +
      "); o normal é " + freq + ". Os valores podem não refletir a previsão mais recente.</div>";
  }
  carregaCss("https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css");
  Promise.all([json("meta.json"), json("ref.json"),
    carregaScript("https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js"),
    carregaScript("https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js")])
    .then(function (r) {
      META = r[0]; MUN = META.municipios; HOJE = d2n(META.hoje_utc);
      REF = prepara(r[1], false); D0REF = REF.d0; D0TODOS = d2n(META.todos_desde);
      var g = META.gerado_em ? new Date(META.gerado_em) : null, u = META.ultimo_foco_utc;
      $("fc-atual").innerHTML = "Atualizado em <b>" + (g ? g.toLocaleString("pt-BR", { timeZone: "America/Bahia", dateStyle: "short", timeStyle: "short" }) : "–") + "</b>" +
        (u ? " · último foco: <b>" + br(u.slice(0, 10)) + " " + u.slice(11, 13) + ":" + u.slice(13, 15) + " UTC</b>" : "") + avisoIdade(META.gerado_em, 8, "a cada 3 horas").replace("a previsão mais recente", "os focos mais recentes do INPE");
      if (window.Chart) { Chart.defaults.font.family = getComputedStyle(raiz).fontFamily; Chart.defaults.color = "#5b6773"; }
      montaEstrutura(); ligaEventos();
      if (sel.serie === "todos") carregaTodos(); else atualiza();
      json("uc.json").then(function (u) { UC = u; UCREF = preparaUC(u.ref, false); UCTODOS = preparaUC(u.todos, true); atualiza(); })
        .catch(function () { UC = false; atualiza(); });
    })
    .catch(function (e) { $("fc-corpo").innerHTML = "<div class='fc-erro'>Não foi possível carregar os dados (" + esc(e.message) + "). Tente recarregar a página.</div>"; });
})();
