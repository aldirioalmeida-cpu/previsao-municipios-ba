/* Boletins de chuva (diário, decendial e mensal) — INEMA / Meteorologia
   Histórico: boletins/boletins.json (extraído das revisões da página). Boletins novos: a equipe continua colocando
   os links dos PDFs na página (lista no fim do texto); o painel lê esses links, classifica pelo nome do arquivo e
   junta ao histórico. Nome esperado dos arquivos: "Boletim Diário das Precipitações (DD-MM-AAAA).pdf",
   "Primeiro|Segundo|Terceiro Decêndio de <Mês> de <AAAA>.pdf" e "<MM>. <Mês> de <AAAA>.pdf". */
(function () {
  "use strict";
  var REPO = "aldirioalmeida-cpu/previsao-municipios-ba";
  var BASE = window.INEMA_BOL_BASE || ("https://cdn.jsdelivr.net/gh/" + REPO + "@main/");
  var RAIZ = document.getElementById("inema-boletins");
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
  })("inema-boletins", false);
  if (!RAIZ) return;
  var MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  var MSA = ["janeiro", "fevereiro", "marco", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  var DS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
  var TIPO = { d: { nome: "Boletim diário", cor: "#0b4f8a" }, x: { nome: "Boletim decendial", cor: "#127a6b" }, m: { nome: "Boletim mensal", cor: "#7a4b00" } };
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function sa(s) { return String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); }
  function dBR(d) { return d.slice(8) + "/" + d.slice(5, 7) + "/" + d.slice(0, 4); }
  function dia(d) { return DS[new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8))).getUTCDay()]; }
  function decTxt(d) { var n = +d.slice(8) <= 10 ? 1 : +d.slice(8) <= 20 ? 2 : 3; return ["1º", "2º", "3º"][n - 1] + " decêndio de " + MESES[+d.slice(5, 7) - 1] + " de " + d.slice(0, 4); }
  function titulo(b) { return b.t === "d" ? "Boletim diário de " + dBR(b.d) : b.t === "x" ? "Boletim do " + decTxt(b.d) : "Boletim de " + MESES[+b.d.slice(5, 7) - 1] + " de " + b.d.slice(0, 4); }

  // classifica um PDF pelo nome do arquivo (mesmas regras usadas para montar o histórico)
  function classifica(url) {
    var p = decodeURIComponent(url.split("?")[0]), f = sa(p.split("/").pop()), pasta = p.match(/files\/(\d{4})-(\d{2})\//) || [], m;
    if (/focos/.test(f)) return null;
    if ((m = f.match(/boletim[ ._-]*diario[ ._-]*das[ ._-]*precipitacoes[ ._(-]*(\d\d)-(\d\d)-(\d{4})/))) return { t: "d", d: m[3] + "-" + m[2] + "-" + m[1] };
    if ((m = f.match(/(primeiro|primerio|segundo|terceiro)[ ._-]*decendio[ ._-]*(?:de[ ._-]*)?([a-z]+?)[ ._-]*(?:de[ ._-]*)?(\d{4})/))) {
      var n = m[1].indexOf("seg") === 0 ? 2 : m[1].indexOf("ter") === 0 ? 3 : 1, mi = MSA.indexOf(m[2]);
      if (mi >= 0) return { t: "x", d: m[3] + "-" + ("0" + (mi + 1)).slice(-2) + "-" + (n === 1 ? "10" : n === 2 ? "20" : "28") };
    }
    if (!/decendio|diario/.test(f) && (m = f.match(/(?:^|[^a-z])(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)(?:[ ._-]+de[ ._-]+(\d{4}))?/))) {
      var mi2 = MSA.indexOf(m[1]), a = m[2] ? +m[2] : +pasta[1];
      if (!m[2] && pasta[2] && mi2 + 1 > +pasta[2]) a--;
      if (a) return { t: "m", d: a + "-" + ("0" + (mi2 + 1)).slice(-2) + "-01" };
    }
    return null;
  }

  var CSS = "#inema-boletins{--az:#0b4f8a;--az2:#e8f0f8;--tx:#1d2733;--tx2:#5b6773;--ln:#d7dee6;color-scheme:light;font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:var(--tx);max-width:1280px;margin:0 auto;line-height:1.45}" +
    "#inema-boletins *{box-sizing:border-box}#inema-boletins h2{font-size:1.45rem;margin:0 0 .2rem;color:var(--az)}#inema-boletins h3{font-size:1.1rem;margin:0 0 .6rem;color:var(--az)}" +
    ".bo-nav{display:flex;flex-wrap:wrap;gap:.3rem 1rem;font-size:.85rem;margin:.3rem 0 .8rem}.bo-nav a{color:var(--az)}.bo-int{font-size:.92rem;color:var(--tx2);margin:0 0 1rem}" +
    ".bo-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1rem;margin:0 0 1.4rem}" +
    ".bo-card{border:1px solid var(--ln);border-radius:12px;overflow:hidden;background:#fff;display:flex;flex-direction:column}.bo-card h4{margin:0;padding:.55rem .85rem;color:#fff;font-size:.95rem}" +
    ".bo-card .c{padding:.8rem .85rem;display:flex;flex-direction:column;gap:.55rem;flex:1}.bo-card .ult{font-size:1.3rem;font-weight:700;line-height:1.2}.bo-card .sub{font-size:.82rem;color:var(--tx2)}" +
    ".bo-abrir{display:inline-flex;align-items:center;gap:.4rem;align-self:flex-start;text-decoration:none;color:#fff;border-radius:8px;padding:.5rem .9rem;font-weight:600;font-size:.92rem}" +
    ".bo-ant{display:flex;flex-wrap:wrap;gap:.35rem}.bo-ant a{font-size:.8rem;border:1px solid var(--ln);border-radius:999px;padding:.25rem .6rem;color:var(--tx);text-decoration:none}.bo-ant a:hover{border-color:var(--az)}" +
    ".bo-box{border:1px solid var(--ln);border-radius:12px;padding:1rem;background:#fff}" +
    ".bo-fil{display:flex;flex-wrap:wrap;gap:.6rem 1.2rem;align-items:center;margin:0 0 .8rem}.bo-rot{font-size:.74rem;font-weight:600;letter-spacing:.03em;color:var(--tx2);text-transform:uppercase;margin-right:.3rem}" +
    ".bo-chips{display:inline-flex;flex-wrap:wrap;gap:.35rem}.bo-chips button{font:inherit;font-size:.86rem;border:1px solid var(--ln);background:#fff;color:var(--tx);border-radius:999px;padding:.35rem .75rem;cursor:pointer;min-height:34px}.bo-chips button[aria-pressed=true]{background:var(--az);border-color:var(--az);color:#fff}" +
    ".bo-fil input{font:inherit;font-size:.9rem;border:1px solid var(--ln);border-radius:8px;padding:.35rem .5rem}" +
    ".bo-tabw{overflow-x:auto}.bo-tab{border-collapse:collapse;width:100%;font-size:.88rem}.bo-tab th{font-size:.76rem;color:var(--tx2);font-weight:600;text-align:left;padding:.4rem .5rem;border-bottom:2px solid var(--ln);white-space:nowrap}" +
    ".bo-tab td{padding:.45rem .5rem;border-bottom:1px solid #eef1f4;vertical-align:middle;white-space:nowrap}.bo-tab td.mes{font-weight:600}.bo-tab a{color:var(--az)}.bo-tab .nd{color:#b8c0c8}" +
    ".bo-tab button{font:inherit;font-size:.82rem;border:1px solid var(--ln);background:#fff;border-radius:8px;padding:.25rem .55rem;cursor:pointer;color:var(--az)}.bo-tab tr.ab td{background:var(--az2)}" +
    ".bo-cal{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;margin:.4rem 0 .2rem;max-width:520px}.bo-cal .h{font-size:.72rem;color:var(--tx2);text-align:center}" +
    ".bo-cal a,.bo-cal span{display:block;text-align:center;border-radius:6px;padding:.35rem 0;font-size:.86rem;text-decoration:none}.bo-cal a{background:var(--az);color:#fff;font-weight:600}.bo-cal a:hover{background:#08385f}.bo-cal span.v{background:#f1f3f5;color:#aab3bc}" +
    ".bo-nota{font-size:.8rem;color:var(--tx2);margin:.5rem 0 0}.bo-res{margin:.4rem 0 0}.bo-res a{display:inline-block;margin:.2rem .5rem .2rem 0}" +
    "#inema-boletins a:focus-visible,#inema-boletins button:focus-visible,#inema-boletins input:focus-visible{outline:3px solid #f2b705;outline-offset:2px}" +
    "@media(max-width:900px){.bo-cards{grid-template-columns:1fr}}";
  var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);

  // links dos PDFs que a equipe coloca na página (fora do painel)
  var art = RAIZ.closest("article") || document.body, locais = [];
  Array.prototype.forEach.call(art.querySelectorAll("a[href]"), function (a) {
    if (RAIZ.contains(a)) return;
    var h = a.getAttribute("href"); if (!/\.pdf($|\?)/i.test(h)) return;
    var c = classifica(h); if (c) { c.u = h; locais.push(c); }
  });
  var lista = $("boletins-lista"); if (lista) lista.hidden = true;   // a lista da equipe fica escondida; o painel mostra tudo

  RAIZ.innerHTML = "<p class='bo-int'>Carregando os boletins…</p>";
  fetch(BASE + "boletins/boletins.json", { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
    .catch(function () { return { base: "/inema/sites/site-inema/files/", boletins: [], falhou: true }; })
    .then(function (j) {
      try { monta(j); }
      catch (e) { erro(j && j.falhou); }
    });
  // sem índice e sem PDFs na página (ou erro ao montar): avisa em vez de ficar em "Carregando…"
  function erro(falhou) {
    RAIZ.innerHTML = "<h2>Boletins de chuva — Bahia</h2><div class='bo-box' role='alert'><p class='bo-int'>" +
      (falhou ? "Não foi possível carregar a lista de boletins agora." : "Nenhum boletim encontrado.") +
      " Tente de novo em alguns minutos.</p><p><button type='button' id='bo-de-novo'>Tentar de novo</button></p></div>";
    $("bo-de-novo").onclick = function () { location.reload(); };
  }

  var B = [], S = { tipo: "todos", ano: null, aberto: null };
  function monta(j) {
    var por = {};
    if (!(j.boletins || []).length && !locais.length) { erro(j.falhou); return; }
    (j.boletins || []).forEach(function (r) { por[r[0] + r[1]] = { t: r[0], d: r[1], u: j.base + r[2].split("/").map(encodeURIComponent).join("/") }; });
    locais.forEach(function (c) { por[c.t + c.d] = c; });   // o link da página vale mais que o do histórico
    B = Object.keys(por).map(function (k) { return por[k]; }).sort(function (a, b) { return a.d < b.d ? 1 : a.d > b.d ? -1 : 0; });
    var anos = {}; B.forEach(function (b) { anos[b.d.slice(0, 4)] = 1; });
    S.anos = Object.keys(anos).sort().reverse(); S.ano = S.anos[0];
    RAIZ.innerHTML = "<h2>Boletins de chuva — Bahia</h2>" +
      "<p class='bo-nav'><b>Meteorologia:</b><a href='/inema/meteorologia'>Ferramentas</a><a href='/inema/meteorologia/chuva-nas-estacoes'>Chuva nas estações</a><a href='/inema/meteorologia/monitor-de-secas'>Monitor de Secas</a><a href='http://monitoramento.seia.ba.gov.br/login.xhtml' target='_blank' rel='noopener'>SEIA Monitoramento</a></p>" +
      "<p class='bo-int'>Boletins elaborados pelo INEMA com a chuva registrada na rede de estações do estado (INEMA, INMET, CEMADEN, ANA e Defesa Civil), armazenada no SEIA Monitoramento. Os mais recentes estão em destaque; abaixo, todo o histórico publicado.</p>" +
      "<div class='bo-cards'>" + ["d", "x", "m"].map(card).join("") + "</div>" +
      "<div class='bo-box'><h3>Histórico</h3><div class='bo-fil'><div><span class='bo-rot'>Ano</span><span class='bo-chips' id='bo-anos'></span></div>" +
      "<div><span class='bo-rot'>Mostrar</span><span class='bo-chips' id='bo-tipos'><button type='button' data-t='todos'>Todos</button><button type='button' data-t='d'>Diários</button><button type='button' data-t='x'>Decendiais</button><button type='button' data-t='m'>Mensais</button></span></div>" +
      "<div><span class='bo-rot'>Ir para o dia</span><input type='date' id='bo-data' aria-label='Ir para o boletim diário de uma data'></div></div>" +
      "<div id='bo-res' class='bo-res'></div><div class='bo-tabw'><table class='bo-tab' id='bo-tab'></table></div>" +
      "<p class='bo-nota'>" + B.length + " boletins publicados desde " + dBR(B[B.length - 1].d).slice(3) + ". Clique em “ver os dias” para abrir o calendário dos boletins diários do mês.</p></div>";
    $("bo-anos").onclick = function (e) { var b = e.target.closest("button"); if (!b) return; S.ano = b.dataset.a; S.aberto = null; historico(); };
    $("bo-tipos").onclick = function (e) { var b = e.target.closest("button"); if (!b) return; S.tipo = b.dataset.t; historico(); };
    $("bo-tab").onclick = function (e) { var b = e.target.closest("button[data-m]"); if (!b) return; S.aberto = S.aberto === b.dataset.m ? null : b.dataset.m; historico(); };
    $("bo-data").onchange = function () {
      var d = this.value, b = B.filter(function (x) { return x.t === "d" && x.d === d; })[0];
      $("bo-res").innerHTML = !d ? "" : b ? "<a href='" + esc(b.u) + "' target='_blank' rel='noopener'>📄 " + titulo(b) + "</a>" : "<span class='bo-nota'>Não há boletim diário publicado em " + dBR(d) + ".</span>";
      if (d && b) { S.ano = d.slice(0, 4); S.aberto = d.slice(0, 7); historico(); }
    };
    historico();
  }
  function card(t) {
    var l = B.filter(function (b) { return b.t === t; }), u = l[0], T = TIPO[t];
    if (!u) return "<div class='bo-card'><h4 style='background:" + T.cor + "'>" + T.nome + "</h4><div class='c'><span class='sub'>Nenhum boletim publicado.</span></div></div>";
    var quando = t === "d" ? dia(u.d) + ", " + dBR(u.d) : t === "x" ? decTxt(u.d) : MESES[+u.d.slice(5, 7) - 1] + " de " + u.d.slice(0, 4);
    var ant = l.slice(1, t === "d" ? 7 : 4).map(function (b) { return "<a href='" + esc(b.u) + "' target='_blank' rel='noopener' title='" + esc(titulo(b)) + "'>" + (t === "d" ? b.d.slice(8) + "/" + b.d.slice(5, 7) : t === "x" ? decTxt(b.d).replace(/ de \d{4}$/, "").replace(" decêndio de ", "º dec. ").replace("ºº", "º") : MESES[+b.d.slice(5, 7) - 1].slice(0, 3) + "/" + b.d.slice(2, 4)) + "</a>"; }).join("");
    return "<div class='bo-card'><h4 style='background:" + T.cor + "'>" + T.nome + (t === "d" ? " — chuva das últimas 24 h" : t === "x" ? " — chuva em 10 dias" : " — chuva do mês") + "</h4><div class='c'>" +
      "<div><div class='sub'>Mais recente</div><div class='ult'>" + quando + "</div></div>" +
      "<a class='bo-abrir' style='background:" + T.cor + "' href='" + esc(u.u) + "' target='_blank' rel='noopener'>📄 Abrir o boletim (PDF)</a>" +
      (ant ? "<div><div class='sub' style='margin-bottom:.3rem'>Anteriores</div><div class='bo-ant'>" + ant + "</div></div>" : "") + "</div></div>";
  }
  function historico() {
    $("bo-anos").innerHTML = S.anos.map(function (a) { return "<button type='button' data-a='" + a + "' aria-pressed='" + (a === S.ano) + "'>" + a + "</button>"; }).join("");
    Array.prototype.forEach.call($("bo-tipos").children, function (b) { b.setAttribute("aria-pressed", b.dataset.t === S.tipo); });
    var doAno = B.filter(function (b) { return b.d.slice(0, 4) === S.ano; }), meses = {};
    doAno.forEach(function (b) { (meses[b.d.slice(0, 7)] = meses[b.d.slice(0, 7)] || []).push(b); });
    var ver = function (t) { return S.tipo === "todos" || S.tipo === t; };
    var cab = "<tr><th>Mês</th>" + (ver("m") ? "<th>Mensal</th>" : "") + (ver("x") ? "<th>1º decêndio</th><th>2º decêndio</th><th>3º decêndio</th>" : "") + (ver("d") ? "<th>Diários</th>" : "") + "</tr>";
    var lin = Object.keys(meses).sort().reverse().map(function (mm) {
      var l = meses[mm], m = l.filter(function (b) { return b.t === "m"; })[0], ds = l.filter(function (b) { return b.t === "d"; });
      var dec = [1, 2, 3].map(function (n) { return l.filter(function (b) { return b.t === "x" && (n === 1 ? +b.d.slice(8) <= 10 : n === 2 ? +b.d.slice(8) > 10 && +b.d.slice(8) <= 20 : +b.d.slice(8) > 20); })[0]; });
      var lk = function (b, txt) { return b ? "<a href='" + esc(b.u) + "' target='_blank' rel='noopener'>📄 " + txt + "</a>" : "<span class='nd'>—</span>"; };
      var h = "<tr" + (S.aberto === mm ? " class='ab'" : "") + "><td class='mes'>" + MESES[+mm.slice(5) - 1] + "</td>" +
        (ver("m") ? "<td>" + lk(m, "Mensal") + "</td>" : "") +
        (ver("x") ? dec.map(function (b, i) { return "<td>" + lk(b, (i + 1) + "º dec.") + "</td>"; }).join("") : "") +
        (ver("d") ? "<td>" + (ds.length ? "<button type='button' data-m='" + mm + "'>" + (S.aberto === mm ? "▾ " : "▸ ") + ds.length + " boletins — ver os dias</button>" : "<span class='nd'>—</span>") + "</td>" : "") + "</tr>";
      if (S.aberto === mm && ver("d")) h += "<tr class='ab'><td colspan='6'>" + calendario(mm, ds) + "</td></tr>";
      return h;
    }).join("");
    $("bo-tab").innerHTML = cab + (lin || "<tr><td colspan='6' class='nd'>Nenhum boletim neste ano.</td></tr>");
  }
  function calendario(mm, ds) {
    var a = +mm.slice(0, 4), m = +mm.slice(5), n = new Date(Date.UTC(a, m, 0)).getUTCDate(), ini = new Date(Date.UTC(a, m - 1, 1)).getUTCDay(), por = {};
    ds.forEach(function (b) { por[+b.d.slice(8)] = b; });
    var h = "<div class='bo-cal'>" + DS.map(function (d) { return "<div class='h'>" + d + "</div>"; }).join("");
    for (var i = 0; i < ini; i++) h += "<span></span>";
    for (var d = 1; d <= n; d++) h += por[d] ? "<a href='" + esc(por[d].u) + "' target='_blank' rel='noopener' title='" + esc(titulo(por[d])) + "'>" + d + "</a>" : "<span class='v' title='sem boletim'>" + d + "</span>";
    return h + "</div><div class='bo-nota'>Dias em azul têm boletim diário (clique para abrir o PDF).</div>";
  }
})();
