/* INEMA · Tempo e Clima — Mapas dos modelos (ECMWF × GFS × ICON).
   Três abas:
     Curto prazo  0 a 72 h: Bahia e vizinhança de 3 em 3 h (chuva 3/6/12 h, índices de instabilidade, umidade, rajada)
                  e América do Sul de 6 em 6 h (850, 700, 500 e 200 hPa). Barra de tempo, animação, situações prontas,
                  atalhos de teclado e estado no endereço (#...) para compartilhar.   -> mapas/gerar_curto.py
     Dia a dia    5 dias, chuva acumulada 5/10/15 dias, consenso e incerteza.        -> mapas/gerar_mapas.py
     Chance de chuva  10 dias: chance (%) de pelo menos 1, 10 e 50 mm no dia, previsão por conjunto do ECMWF (51 previsões), e a
                  tabela de um município.   -> mapas/gerar_chance.py, ramo próprio "dados-chance" (figuras e chance.json)
   Os mapas são PNG publicados no ramo "mapas"; os índices (info.json, curto.json) vêm pelo jsDelivr.
   Uso no site:  <div id="inema-mod"></div><script src="…/modelos/painel.js"></script>              */
(function () {
  var raiz = document.getElementById("inema-mod");
  if (!raiz) return;
  var REPO = "aldirioalmeida-cpu/previsao-municipios-ba";
  // info.json e curto.json vêm do ramo pequeno "mapas-dados" (o ramo "mapas" passa de 100 MB com as figuras)
  var URL_DADOS = window.INEMA_MOD_DADOS || "https://cdn.jsdelivr.net/gh/" + REPO + "@mapas-dados/";
  var URL_RESERVA = window.INEMA_MOD_DADOS ? null : "https://cdn.jsdelivr.net/gh/" + REPO + "@mapas/";
  var URL_IMG = window.INEMA_MOD_IMG || "https://raw.githubusercontent.com/" + REPO + "/mapas/";
  var MODELOS = [["ecmwf", "ECMWF"], ["gfs", "GFS"], ["icon", "ICON"]];
  var DSEM = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

  var css = [
    "#inema-mod{--az:#0b4f8a;--az2:#e8f0f8;--tx:#1d2733;--tx2:#5b6773;--ln:#d7dee6;--bg:#fff;--vd:#2e6b4f;font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:var(--tx);font-size:15px;line-height:1.4;max-width:1400px;margin:0 auto}",
    "#inema-mod *{box-sizing:border-box}",
    "#inema-mod h2{font-size:1.45rem;margin:0 0 .25rem;color:var(--az)}",
    "#inema-mod .im-nav{display:flex;flex-wrap:wrap;gap:.3rem 1rem;font-size:.875rem;margin:0 0 .8rem}",
    "#inema-mod .im-nav a{color:var(--az)}",
    "#inema-mod .im-meta{color:var(--tx2);font-size:.875rem;margin-bottom:.6rem}",
    "#inema-mod .im-meta b{color:var(--tx)}",
    "#inema-mod .im-status{padding:.8rem 1rem;border-radius:6px;background:var(--az2);margin:1rem 0}",
    "#inema-mod .im-status.err{background:#fdecea;color:#8a1c12}",
    "#inema-mod .im-aviso{padding:.5rem .8rem;border-radius:6px;background:#fff4e5;color:#7a4b00;font-size:.875rem;margin:.4rem 0}",
    "#inema-mod .im-rod{padding:.55rem .8rem;border-radius:6px;background:#fff4e5;border-left:4px solid #b36b00;color:#5c3800;font-size:.9rem;margin:.6rem 0}",
    "#inema-mod .im-dica{font-size:.9rem;color:var(--tx);background:#eef4fa;border-left:4px solid var(--az);border-radius:6px;padding:.45rem .7rem;margin:.5rem 0 0;max-width:920px}",
    "#inema-mod .im-rot{font-size:.8rem;font-weight:600;color:var(--tx2);text-transform:uppercase;letter-spacing:.03em;margin:.6rem 0 .25rem}",
    "#inema-mod .im-bts{display:flex;flex-wrap:wrap;gap:.35rem}",
    "#inema-mod button{font:inherit}",
    "#inema-mod .im-abas{flex-wrap:wrap}#inema-mod #im-ch-m{font:inherit;border:1px solid #9aa7b4;border-radius:8px;padding:.45rem .7rem;min-height:38px;width:100%;max-width:320px;background:#fff;color:var(--tx)}",
    "#inema-mod .im-ch-t{border-collapse:collapse;margin:.6rem 0;font-size:.9rem;font-variant-numeric:tabular-nums}#inema-mod .im-ch-t caption{text-align:left;font-weight:600;padding:0 0 .3rem;caption-side:top;color:var(--tx)}",
    "#inema-mod .im-ch-t th,#inema-mod .im-ch-t td{border:1px solid var(--ln);padding:.35rem .55rem;text-align:center;white-space:nowrap}#inema-mod .im-ch-t th{background:#f4f7fa;font-weight:600}#inema-mod .im-ch-t th[scope=row]{text-align:left}",
    "#inema-mod .im-bts button{border:1px solid var(--ln);background:var(--bg);color:var(--tx);padding:.42rem .8rem;min-height:34px;border-radius:999px;cursor:pointer;font-size:.9rem}",
    "#inema-mod .im-bts button[aria-pressed=true]{background:var(--az);border-color:var(--az);color:#fff}",
    "#inema-mod .im-bts.vis button[aria-pressed=true]{background:var(--vd);border-color:var(--vd)}",
    "#inema-mod .im-bts.sit button{border-radius:6px}",
    "#inema-mod .im-bts.sit button[aria-pressed=true]{background:#5b2c83;border-color:#5b2c83}",
    "#inema-mod button:focus-visible,#inema-mod select:focus-visible,#inema-mod input:focus-visible,#inema-mod a:focus-visible{outline:3px solid #ffd400;outline-offset:2px;box-shadow:0 0 0 5px #1d2733}",
    "#inema-mod .im-abas{display:flex;gap:.25rem;border-bottom:2px solid var(--ln);margin:.6rem 0 .4rem}",
    "#inema-mod .im-abas button{border:0;background:none;padding:.55rem 1rem;min-height:40px;font-size:1rem;font-weight:600;color:var(--tx2);cursor:pointer;border-bottom:3px solid transparent;margin-bottom:-2px}",
    "#inema-mod .im-abas button[aria-selected=true]{color:var(--az);border-bottom-color:var(--az)}",
    "#inema-mod .im-ctl{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:.2rem 1.2rem;align-items:end}",
    "#inema-mod select{font:inherit;font-size:.95rem;padding:.4rem .5rem;min-height:36px;border:1px solid #9aa7b4;border-radius:6px;background:#fff;color:var(--tx);width:100%}",
    "#inema-mod .im-tempo{position:sticky;top:0;z-index:5;background:#fff;border:1px solid var(--ln);border-radius:8px;padding:.5rem .7rem;margin:.8rem 0 .2rem;display:flex;flex-wrap:wrap;gap:.4rem .7rem;align-items:center;box-shadow:0 2px 6px rgba(0,0,0,.06)}",
    "#inema-mod .im-tempo input[type=range]{flex:1 1 260px;min-width:180px;accent-color:var(--az);height:32px}",
    "#inema-mod .im-tempo .im-hora{font-weight:600;min-width:15.5rem;font-size:.95rem}",
    "#inema-mod .im-tempo .im-hora span{display:block;font-weight:400;font-size:.8rem;color:var(--tx2)}",
    "#inema-mod .im-pq{border:1px solid var(--ln);background:#fff;border-radius:6px;min-width:36px;min-height:36px;cursor:pointer;font-size:1rem;color:var(--tx)}",
    "#inema-mod .im-pq[aria-disabled=true]{opacity:.35;cursor:default}",
    "#inema-mod .im-play{border:1px solid var(--vd);background:#fff;color:var(--vd);padding:.42rem .9rem;min-height:36px;border-radius:999px;cursor:pointer;font-size:.9rem;font-weight:600}",
    "#inema-mod .im-play[aria-pressed=true]{background:var(--vd);color:#fff}",
    "#inema-mod .im-play:disabled{opacity:.4;cursor:default}",
    "#inema-mod .im-tempo select{width:auto;min-height:36px;font-size:.875rem}",
    "#inema-mod .im-grade{display:grid;gap:.8rem;margin-top:.8rem}",
    "#inema-mod .im-grade.c3{grid-template-columns:repeat(3,minmax(0,1fr))}",
    "#inema-mod .im-grade.c1{grid-template-columns:minmax(0,1fr);max-width:920px}",
    "#inema-mod .im-grade.c2{grid-template-columns:repeat(2,minmax(0,1fr))}",
    "#inema-mod .im-grade.c5{grid-template-columns:repeat(3,minmax(0,1fr))}",
    "#inema-mod figure{margin:0;border:1px solid var(--ln);border-radius:8px;overflow:hidden;background:#fff}",
    "#inema-mod figcaption{padding:.4rem .7rem;font-size:.875rem;font-weight:600;background:#f3f6f9;border-bottom:1px solid var(--ln);display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    "#inema-mod figcaption span{display:block;font-weight:400;font-size:.8rem;color:var(--tx2);overflow:hidden;text-overflow:ellipsis}",
    "#inema-mod figure a{display:block}",
    "#inema-mod figure img{display:block;width:100%;height:auto}",
    "#inema-mod .im-falta{padding:3rem 1rem;text-align:center;color:var(--tx2);font-size:.9rem}",
    "#inema-mod .im-nota{color:var(--tx2);font-size:.875rem;margin-top:.8rem}",
    "#inema-mod .im-linha{display:flex;flex-wrap:wrap;gap:.35rem .8rem;align-items:center}",
    "#inema-mod .im-expl{font-size:.875rem;color:var(--tx2);margin:.6rem 0 0;padding:.5rem .8rem;background:#f3f6f9;border-radius:6px}",
    "#inema-mod .im-sitexp{font-size:.875rem;color:#3d2a52;background:#f4eff9;border-radius:6px;padding:.45rem .7rem;margin:.5rem 0 0}",
    "#inema-mod details.im-atalhos{margin-top:.8rem;font-size:.875rem;color:var(--tx2)}",
    "#inema-mod details.im-atalhos summary{cursor:pointer;font-weight:600;color:var(--az);min-height:32px;display:inline-flex;align-items:center}",
    "#inema-mod kbd{font:inherit;font-size:.8rem;border:1px solid #b9c3cd;border-bottom-width:2px;border-radius:4px;padding:0 .3rem;background:#f7f9fb;color:var(--tx)}",
    "#inema-mod .im-copiar{border:1px solid var(--ln);background:#fff;border-radius:6px;padding:.35rem .7rem;min-height:34px;cursor:pointer;font-size:.875rem;color:var(--az)}",
    "#inema-mod .im-ctit{font-size:1.05rem;margin:.9rem 0 0;color:var(--tx)}",
    "#inema-mod .im-ctit span{display:block;font-size:.875rem;font-weight:400;color:var(--tx2);margin-top:.1rem}",
    "#inema-mod .im-leg{margin:.7rem 0 0;max-width:920px}",
    "#inema-mod .im-leg-bar{display:flex;height:16px;border:1px solid #8a96a3;border-radius:3px;overflow:hidden}",
    "#inema-mod .im-leg-bar i{flex:1 1 0;display:block}",
    "#inema-mod .im-leg-bar i.ab{clip-path:polygon(12px 0,100% 0,100% 100%,12px 100%,0 50%)}",
    "#inema-mod .im-leg-bar i.ac{clip-path:polygon(0 0,calc(100% - 12px) 0,100% 50%,calc(100% - 12px) 100%,0 100%)}",
    "#inema-mod .im-leg-num{position:relative;height:1.1rem;font-size:.75rem;color:var(--tx);margin:.1rem 0 0}",
    "#inema-mod .im-leg-num span{position:absolute;transform:translateX(-50%);white-space:nowrap}",
    "#inema-mod .im-leg-txt{font-size:.85rem;color:var(--tx2);margin:.2rem 0 0}",
    "@media (max-width:760px){#inema-mod .im-curto-ctl .im-bts{flex-wrap:nowrap;overflow-x:auto;padding-bottom:.25rem;scrollbar-width:thin}#inema-mod .im-curto-ctl .im-bts button{flex:0 0 auto}#inema-mod .im-curto-ctl .im-rot{margin:.35rem 0 .15rem}#inema-mod .im-curto-ctl .im-ctl{gap:0 .8rem}#inema-mod .im-leg-num .im-impar{display:none}}",
    "@media (max-width:1000px){#inema-mod .im-grade.c3,#inema-mod .im-grade.c5,#inema-mod .im-grade.c2{grid-template-columns:minmax(0,1fr)}}",
    "@media (max-width:760px){#inema-mod .im-tempo{padding:.35rem .5rem;gap:.25rem .5rem;margin:.6rem -.25rem .2rem}#inema-mod .im-tempo .im-hora{min-width:0;flex:1 1 100%;order:-1;font-size:.9rem}#inema-mod .im-tempo .im-hora span{display:inline;margin-left:.4rem}#inema-mod .im-tempo label.im-nota{display:none}#inema-mod .im-tempo input[type=range]{min-width:0;flex:1 1 120px}}"
  ].join("\n");
  var st = document.createElement("style"); st.textContent = css + "\n#inema-mod:focus{outline:none}"; document.head.appendChild(st);
  raiz.tabIndex = -1;   // um clique em qualquer parte do painel põe o foco nele e liga os atalhos de teclado

  raiz.innerHTML =
    "<h2>Mapas dos modelos</h2>" +
    "<div class='im-nav'><b>Meteorologia:</b><a href='/inema/tempo-e-clima/previsao-por-municipio'>Previsão por município</a>" +
    "<a href='/inema/tempo-e-clima/satelite-e-radar'>Satélite e radar</a></div>" +
    "<div class='im-meta' id='im-meta'></div>" +
    "<p class='im-nota' style='margin:0 0 .5rem'><b>Mapa de modelo não é aviso oficial.</b> É apoio para a análise do previsor.</p>" +
    "<div class='im-status' id='im-status'>Buscando os mapas…</div>" +
    "<div id='im-conteudo' hidden>" +
      "<div id='im-avisos'></div>" +
      "<div class='im-abas' role='tablist' aria-label='Escala da previsão'>" +
        "<button type='button' role='tab' id='im-aba-curto' aria-controls='im-curto' aria-selected='true'>Curto prazo · 0 a 72 h</button>" +
        "<button type='button' role='tab' id='im-aba-dia' aria-controls='im-dia' aria-selected='false'>Dia a dia · 5 dias</button>" +
        "<button type='button' role='tab' id='im-aba-chance' aria-controls='im-chance' aria-selected='false'>Chance de chuva · 10 dias</button>" +
      "</div>" +
      "<div class='im-rod' id='im-rod' role='note' hidden></div>" +
      "<section id='im-curto' role='tabpanel' aria-labelledby='im-aba-curto'></section>" +
      "<section id='im-dia' role='tabpanel' aria-labelledby='im-aba-dia' hidden></section>" +
      "<section id='im-chance' role='tabpanel' aria-labelledby='im-aba-chance' hidden></section>" +
    "</div>";

  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function rodada(r) { if (!r) return "–"; var m = r.match(/^(\d{4})-(\d\d)-(\d\d)T(\d\d)Z$/); return m ? m[3] + "/" + m[2] + " " + m[4] + " UTC" : r; }
  function dataRod(r) { var m = r && r.match(/^(\d{4})-(\d\d)-(\d\d)T(\d\d)Z$/); return m ? new Date(Date.UTC(+m[1], m[2] - 1, +m[3], +m[4])) : null; }
  function pad(n) { return ("0" + n).slice(-2); }
  function botoes(id, itens, atual, attr) {
    // os botões são recriados a cada desenho: guarda qual tinha o foco para devolvê-lo (antes o foco caía para o início da página)
    var cx = $(id), ae = document.activeElement, foco = ae && cx.contains(ae) ? ae.getAttribute("data-" + attr) : null;
    cx.innerHTML = itens.map(function (it) {
      return "<button type='button' data-" + attr + "='" + esc(it[0]) + "' aria-pressed='" + (String(it[0]) === String(atual)) + "'" +
        (it[2] ? " title='" + esc(it[2]) + "'" : "") + ">" + esc(it[1]) + "</button>";
    }).join("");
    if (foco !== null) { var b = cx.querySelector("[data-" + attr + "='" + foco.replace(/'/g, "") + "']"); if (b) b.focus(); }
  }
  function caixa(cap, url, alt) {
    return "<figure>" + (cap || "") + "<a href='" + url + "' target='_blank' rel='noopener' title='" + esc(alt) + " — abrir em tamanho cheio'>" +
      "<img alt='" + esc(alt) + "' src='" + url + "' " +
      "onerror=\"this.parentNode.outerHTML='<div class=&quot;im-falta&quot;>Mapa indisponível.</div>'\"></a></figure>";
  }

  var aba = "curto", info = null, curto = null, CH = { d: null, lim: "dia", mun: "", base: "", j: null, prom: null };

  // ====================================================================== CURTO PRAZO
  // no celular, um modelo por vez (os três empilhados ocupavam 3 telas)
  var C = { r: "ne", v: "chuva3", h: 3, m: window.innerWidth < 760 ? "ecmwf" : "todos", sit: "" }, hashH = false;
  var GRUPOS_NE = ["Chuva", "Convecção", "Umidade e temperatura", "Vento"];
  var VARS_AS = [["pnmm850", "Pressão e vento em 850 hPa"], ["sl850", "Linhas de corrente e convergência em 850 hPa"],
                 ["vo700", "Linhas de corrente e vorticidade em 700 hPa"],
                 ["z500", "500 hPa: altura geopotencial e vorticidade"], ["vo200", "200 hPa: linhas de corrente e vorticidade"], ["j200", "200 hPa: jato e divergência"],
                 ["pw", "Água precipitável + vento em 850 hPa"], ["te850", "θe (temperatura potencial equivalente) + vento em 850 hPa"],["chuva6", "Chuva em 6 h + pressão"]];
  var NOMES_NE = { chuva3: "Chuva em 3 h", chuva6: "Chuva em 6 h", chuva12: "Chuva em 12 h", chuva24: "Chuva em 24 h (9h a 9h)", cape: "CAPE", cin: "CIN (só GFS)",
                   li: "Índice de levantamento (LI)", k: "Índice K", tt: "Total Totals", gdi: "Índice de Gálvez-Davison (GDI)", cis: "Cisalhamento 10 m–500 hPa",
                   pw: "Água precipitável", ur850: "Umidade em 850 hPa", te850: "Temperatura potencial equivalente (θe) em 850 hPa",ur700: "Umidade em 700 hPa", ur2: "Umidade a 2 m",
                   t2: "Temperatura a 2 m", rajada: "Rajada a 10 m" };
  var FALTA = { cin: "Este modelo não publica a CIN nos dados abertos; ela está disponível só no GFS." };
  // o que lembrar ao ler a variável (aparece embaixo da legenda de cores)
  var DICAS = {
    k: "Índice K alto não garante chuva. Ele mede o ar entre 850 e 500 hPa: com o ar seco perto do chão, a nuvem não se forma ou a chuva evapora antes de chegar. Confira a água precipitável e a umidade a 2 m.",
    tt: "Total Totals foi criado para latitudes médias. No interior da Bahia, passa de 44 em muitas tardes sem chuva. Use junto com água precipitável, umidade e CAPE.",
    gdi: "Criado para os trópicos: mostra se o ar favorece trovoadas, não se elas vão ocorrer. 45 ou mais: trovoadas espalhadas a generalizadas. 35 a 45: trovoadas espalhadas e pancadas. 25 a 35: trovoadas isoladas a espalhadas. 15 a 25: trovoadas isoladas. 5 a 15: só pancadas isoladas. Menos de 5: inversão forte, no máximo chuva fraca. Nas áreas altas, como a Chapada, é menos confiável. Confira com a chuva prevista.",
    cin: "Sem cor: a inibição é menor que 10 J/kg ou o ponto não tem CAPE. Confira a CAPE antes de concluir que nada segura a convecção.",
    rajada: "Cada modelo publica a rajada de um jeito. ECMWF: a maior da última hora. ICON: a maior das últimas 3 horas. GFS: o maior valor entre a rajada e o vento a 10 m em até três horários, um por hora; costuma ser menor. Parte da diferença entre os mapas vem daí."
  };
  // Situações de previsão: trocam recorte, variável e horário de uma vez. hora = hora UTC preferida (null = mantém)
  // alt = variável usada enquanto a principal não existir na publicação
  var SITS = [
    ["conv", "Convecção", { r: "ne", v: "cape", hora: 18 }, "Abre no mapa das 15h. CAPE é a energia disponível para formar temporais; valor alto não garante chuva. Veja também GDI, LI, índice K, CIN e cisalhamento, e confira se há umidade (água precipitável)."],
    ["chuva", "Chuva", { r: "ne", v: "chuva3", hora: null }, "Chuva em 3 h. Troque para 6 ou 12 h na lista de variáveis."],
    ["zcas", "ZCAS", { r: "as", v: "sl850", hora: 12 }, "Zona de Convergência do Atlântico Sul. Procure uma faixa de convergência (verde) da Amazônia ao Atlântico, parada por 3 a 4 dias ou mais. Confira também água precipitável, chuva em 6 h, 500 hPa e a divergência em 200 hPa. Estes mapas vão só até 72 h: para saber se a faixa persiste, acompanhe as próximas rodadas."],
    ["vcan", "VCAN", { r: "as", v: "vo200", alt: "j200", hora: 12 }, "Vórtice ciclônico de altos níveis: um giro fechado de ventos a cerca de 12 km de altura (200 hPa), no sentido horário e em azul. Azul sem giro fechado não é VCAN. No centro, o tempo costuma ficar seco; nas bordas, pode chover. Veja se ele também aparece em 500 hPa e confira a água precipitável."],
    ["frente", "Frente fria", { r: "as", v: "pnmm850", hora: 12 }, "Procure pressão mais baixa em forma de calha (linhas vermelhas) e a virada do vento: ele vinha de norte ou nordeste e passa a vir de sul ou sudeste. Confira a θe em 850 hPa, que cai atrás da frente, e a chuva em 6 h."],
    ["leste", "Onda de leste", { r: "as", v: "vo700", alt: "sl850", hora: 12 }, "Procure uma ondulação no vento de leste, em azul, em 700 hPa, vindo do Atlântico para a costa. É mais comum do outono ao inverno. Confira 850 hPa, água precipitável e chuva em 6 h."],
    ["vento", "Vento", { r: "ne", v: "rajada", hora: 18 }, "Abre na rajada das 15h. Para a alta subtropical e os alísios, veja pressão e vento em 850 hPa no recorte América do Sul."],
    ["umid", "Umidade disponível", { r: "ne", v: "pw", hora: 18 }, "Água precipitável com vento em 850 hPa: onde há umidade para chuva volumosa."],
    ["seco", "Ar seco e queimadas", { r: "ne", v: "ur2", hora: 18 }, "Abre na umidade a 2 m das 15h. Valores abaixo de 30 % favorecem incêndios."],
    ["calor", "Calor", { r: "ne", v: "t2", hora: 18 }, "Abre na temperatura a 2 m das 15h, com vento a 10 m."]
  ];

  function lerHash() {
    var q = {}; (location.hash || "").replace(/^#/, "").split("&").forEach(function (p) { var kv = p.split("="); if (!kv[0]) return; try { q[kv[0]] = decodeURIComponent(kv[1] || ""); } catch (e) { /* link cortado no meio: ignora o pedaço */ } });
    if (q.aba === "dia" || q.aba === "chance") aba = q.aba; else if (q.r || q.v) aba = "curto";
    if (q.mun) CH.mun = q.mun;
    if (q.r === "ne" || q.r === "as") C.r = q.r;
    if (q.v) C.v = q.v;
    if (q.h && !isNaN(+q.h)) { C.h = +q.h; hashH = true; }
    C.t = null;
    if (/^\d{4}-\d\d-\d\dT\d\d$/.test(q.t || "")) { C.t = Date.parse(q.t + ":00:00Z"); hashH = true; }
    if (q.m === "todos" || MODELOS.some(function (m) { return m[0] === q.m; })) C.m = q.m;
  }
  // o link guarda a data e a hora do mapa (UTC): com "+24 h", o mesmo link abria outro horário depois de uma rodada nova
  function aplicaT() { var r = dataRod(rodRef()); if (C.t && r) C.h = Math.round((C.t - r) / 36e5); C.t = null; }
  function validoUTC() { var r = dataRod(rodRef()); return r ? new Date(r.getTime() + C.h * 36e5).toISOString().slice(0, 13) : ""; }
  function gravaHash() {
    var h = aba === "chance" ? "aba=chance" + (CH.mun ? "&mun=" + encodeURIComponent(CH.mun) : "") : aba === "dia" ? "aba=dia" : "r=" + C.r + "&v=" + C.v + (curto && validoUTC() ? "&t=" + validoUTC() : "&h=" + C.h) + "&m=" + C.m;
    try { history.replaceState(null, "", location.pathname + location.search + "#" + h); } catch (e) {}
  }

  function modsCurto() { return MODELOS.filter(function (m) { return curto && curto.modelos[m[0]]; }); }
  // cada modelo vem na sua rodada mais nova; a referência do horário é a rodada mais nova entre eles
  function rodRef() { var r = null; modsCurto().forEach(function (m) { var x = curto.modelos[m[0]].rodada; if (!r || x > r) r = x; }); return r; }
  function desloc(m) {   // horas a somar ao passo da referência para achar o mesmo horário na rodada deste modelo
    var a = dataRod(rodRef()), b = curto.modelos[m] && dataRod(curto.modelos[m].rodada);
    return a && b ? Math.round((a - b) / 36e5) : 0;
  }
  function passoRec() { return C.r === "as" ? 6 : 3; }
  function horasDisp() {   // passos com mapa da variável em algum modelo
    var s = {};
    modsCurto().forEach(function (m) { var d = desloc(m[0]); ((curto.modelos[m[0]].mapas[C.r] || {})[C.v] || []).forEach(function (h) { if (h - d >= 0) s[h - d] = 1; }); });
    return Object.keys(s).map(Number).sort(function (a, b) { return a - b; });
  }
  function varsRec() {
    var s = {};
    modsCurto().forEach(function (m) { Object.keys(curto.modelos[m[0]].mapas[C.r] || {}).forEach(function (v) { s[v] = 1; }); });
    return s;
  }
  function horaTxt(h) {
    var r = dataRod(rodRef()); if (!r) return "+" + h + " h";
    var v = new Date(r.getTime() + h * 36e5), l = new Date(v.getTime() - 3 * 36e5);
    return { loc: DSEM[l.getUTCDay()] + " " + pad(l.getUTCDate()) + "/" + pad(l.getUTCMonth() + 1) + " " + pad(l.getUTCHours()) + "h",
             utc: pad(v.getUTCHours()) + " UTC" };
  }
  // passos que ainda não passaram (a rodada sai com algumas horas de atraso: o passo +3 h quase sempre já é passado)
  function futuro(h) { var r = dataRod(rodRef()); return r && r.getTime() + h * 36e5 >= Date.now() - 36e5 * 1.5; }
  function horaPara(utc) {   // próximo passo com hora UTC = utc que ainda não passou (antes levava à tarde de ontem)
    var r = dataRod(rodRef()), hs = horasDisp(), velho = null;
    if (!r || utc === null) return null;
    for (var i = 0; i < hs.length; i++) if (hs[i] >= 3 && (r.getUTCHours() + hs[i]) % 24 === utc) { if (futuro(hs[i])) return hs[i]; if (velho === null) velho = hs[i]; }
    return velho;
  }
  function horaAgora() {   // primeiro passo que ainda não passou
    var hs = horasDisp();
    for (var i = 0; i < hs.length; i++) if (futuro(hs[i])) return hs[i];
    return hs.length ? hs[hs.length - 1] : C.h;
  }
  function ajustaHora() {
    var hs = horasDisp();
    if (!hs.length) return;
    if (hs.indexOf(C.h) < 0) {   // vai para o passo disponível mais próximo
      var melhor = hs[0];
      hs.forEach(function (h) { if (Math.abs(h - C.h) < Math.abs(melhor - C.h)) melhor = h; });
      C.h = melhor;
    }
  }

  function montaCurto() {
    $("im-curto").innerHTML =
      "<div class='im-curto-ctl'>" +
      "<div class='im-rot'>Situação de previsão</div><div class='im-bts sit' id='im-sits'></div>" +
      "<p class='im-sitexp' id='im-sitexp' hidden></p>" +
      "<div class='im-ctl'>" +
        "<div><div class='im-rot'>Recorte</div><div class='im-bts' id='im-rec'></div></div>" +
        "<div><div class='im-rot'><label for='im-var'>Variável</label></div><select id='im-var'></select></div>" +
        "<div><div class='im-rot'>Modelos</div><div class='im-bts vis' id='im-mods'></div></div>" +
      "</div></div>" +
      "<div class='im-tempo' role='group' aria-label='Horário da previsão'>" +
        "<button type='button' class='im-pq' id='im-ant' aria-label='Horário anterior' title='Anterior (←)'>◀</button>" +
        "<input type='range' id='im-slider' min='0' max='0' step='1' value='0' aria-label='Horário da previsão'>" +
        "<button type='button' class='im-pq' id='im-prox' aria-label='Próximo horário' title='Próximo (→)'>▶</button>" +
        "<div class='im-hora' id='im-hora' aria-live='polite'></div>" +
        "<button type='button' class='im-play' id='im-cplay' aria-pressed='false' title='Animar (barra de espaço)'>▶ Animar</button>" +
        "<label class='im-nota' style='margin:0'>Velocidade <select id='im-vel'><option value='1400'>lenta</option><option value='800' selected>média</option><option value='450'>rápida</option></select></label>" +
      "</div>" +
      "<h3 class='im-ctit' id='im-ctit'></h3>" +
      "<div class='im-leg' id='im-cleg'></div><p class='im-dica' id='im-dica' hidden></p>" +
      "<div class='im-grade' id='im-cgrade'></div>" +
      "<div class='im-linha' style='margin-top:.6rem'><button type='button' class='im-copiar' id='im-copiar'>Copiar link desta tela</button><span class='im-nota' id='im-copiado' style='margin:0'></span></div>" +
      "<details class='im-atalhos'><summary>Atalhos de teclado</summary><p>Valem quando o foco está no painel (clique num botão ou num mapa antes). " +
        "<kbd>←</kbd> <kbd>→</kbd> horário anterior/próximo · <kbd>Shift</kbd>+<kbd>←</kbd> <kbd>→</kbd> 24 horas · " +
        "<kbd>↑</kbd> <kbd>↓</kbd> variável anterior/próxima · <kbd>espaço</kbd> animar · <kbd>1</kbd> ECMWF · <kbd>2</kbd> GFS · <kbd>3</kbd> ICON · " +
        "<kbd>0</kbd> os três lado a lado · <kbd>R</kbd> troca o recorte · <kbd>P</kbd> próxima situação</p></details>" +
      "<p class='im-nota'>Bahia e vizinhança: de 3 em 3 horas, até 72 h. América do Sul: de 6 em 6 horas. " +
      "Horários na hora da Bahia (UTC−3). Chuva em 3, 6 e 12 h: acumulado que termina no horário escolhido; chuva em 24 h: de 12 a 12 UTC (9h a 9h, o dia pluviométrico). " +
      "Cada modelo mostra a sua rodada mais nova; os mapas lado a lado são sempre do mesmo horário (o \"+ h\" de cada um pode diferir). " +
      "Nos mapas de 850 hPa e de 700 hPa fica sem cor onde o terreno está acima do nível (nos Andes, por exemplo). " +
      "LI calculado com a parcela de superfície (2 m) até 500 hPa; K e Total Totals com 850, 700 e 500 hPa; GDI (Gálvez e Davison, NOAA) com 950, 850, 700 e 500 hPa e a pressão na superfície (no ECMWF, o nível de 950 hPa é estimado entre 1000 e 925); cisalhamento entre o vento a 10 m e em 500 hPa (≈ 0–6 km). " +
      "O ECMWF publica a CAPE mais instável (MUCAPE), o GFS a CAPE de superfície e o ICON a CAPE de camada de mistura: compare tendências, não só valores. " +
      "Fontes: ECMWF Open Data (CC-BY-4.0), NOAA/NCEP GFS e DWD ICON.</p>";
    botoes("im-sits", SITS.map(function (s) { return [s[0], s[1], s[3]]; }), C.sit, "s");
    $("im-sits").onclick = function (e) { var b = e.target.closest("button"); if (b) aplicaSit(b.getAttribute("data-s")); };
    $("im-rec").onclick = function (e) { var b = e.target.closest("button"); if (b) trocaRec(b.getAttribute("data-r")); };
    $("im-var").onchange = function () { C.v = this.value; C.sit = ""; ajustaHora(); desenhaCurto(); };
    $("im-mods").onclick = function (e) { var b = e.target.closest("button"); if (b) { C.m = b.getAttribute("data-m"); desenhaCurto(); } };
    $("im-slider").oninput = function () { var hs = horasDisp(); C.h = hs[+this.value]; paraCurto(); desenhaCurto(); };
    $("im-ant").onclick = function () { paraCurto(); passo(-1); };
    $("im-prox").onclick = function () { paraCurto(); passo(1); };
    $("im-cplay").onclick = function () { if (animC) paraCurto(); else animaCurto(); };
    $("im-vel").onchange = function () { if (animC) { paraCurto(); animaCurto(); } };
    $("im-copiar").onclick = function () {
      gravaHash();
      var ok = function () { $("im-copiado").textContent = "Link copiado."; setTimeout(function () { $("im-copiado").textContent = ""; }, 2500); };
      if (navigator.clipboard) navigator.clipboard.writeText(location.href).then(ok, function () { $("im-copiado").textContent = location.href; });
      else $("im-copiado").textContent = location.href;
    };
  }

  function aplicaSit(id) {
    var s = SITS.filter(function (x) { return x[0] === id; })[0]; if (!s) return;
    paraCurto();
    C.sit = id; C.r = s[2].r; C.v = s[2].v;
    if (s[2].alt && !varsRec()[C.v]) C.v = s[2].alt;
    var h = horaPara(s[2].hora); if (h !== null) C.h = h;
    ajustaHora(); desenhaCurto();
  }
  function trocaRec(r) {
    if (r === C.r) return;
    C.r = r; C.sit = "";
    if (!varsRec()[C.v]) C.v = r === "as" ? "pnmm850" : "chuva3";
    if (C.h % passoRec()) C.h -= C.h % passoRec();
    ajustaHora(); desenhaCurto();
  }
  function passo(n) {
    var hs = horasDisp(), i = hs.indexOf(C.h);
    if (i < 0) return;
    i = Math.max(0, Math.min(hs.length - 1, i + n));
    C.h = hs[i]; desenhaCurto();
  }
  function listaVars() {
    var vs = varsRec(), h = "";
    if (C.r === "as") {
      h = VARS_AS.filter(function (v) { return vs[v[0]]; }).map(function (v) { return "<option value='" + v[0] + "'>" + esc(v[1]) + "</option>"; }).join("");
    } else {
      GRUPOS_NE.forEach(function (g) {
        var ops = Object.keys(NOMES_NE).filter(function (k) { return vs[k] && curto.variaveis[k] && curto.variaveis[k].grupo === g; });
        if (ops.length) h += "<optgroup label='" + esc(g) + "'>" + ops.map(function (k) { return "<option value='" + k + "'>" + esc(NOMES_NE[k]) + "</option>"; }).join("") + "</optgroup>";
      });
    }
    return h;
  }
  function ordemVars() { var o = []; Array.prototype.forEach.call($("im-var").options, function (x) { o.push(x.value); }); return o; }

  function arqCurto(m, h) { return m + "_" + C.r + "_" + C.v + "_" + ("00" + h).slice(-3) + ".png"; }
  // figuras lidas pelo commit gravado no índice: índice velho em cache do jsDelivr não mostra mais a figura de outra rodada com o rótulo errado
  function baseFig(j) { return !window.INEMA_MOD_IMG && j && /^[0-9a-f]{40}$/.test(j.figuras || "") ? "https://raw.githubusercontent.com/" + REPO + "/" + j.figuras + "/" : URL_IMG; }
  function urlCurto(m, h) { return baseFig(curto) + arqCurto(m, h) + "?v=" + encodeURIComponent(curto.gerado_em || ""); }
  function figCurto(m, nome) {
    var x = curto.modelos[m], hm = C.h + desloc(m), tem = x && ((x.mapas[C.r] || {})[C.v] || []).indexOf(hm) >= 0;
    if (!x) return "<figure><figcaption>" + esc(nome) + "</figcaption><div class='im-falta'>" + esc(nome) + " indisponível nesta atualização" + (curto.erros[m] ? " (" + esc(curto.erros[m]) + ")" : "") + ".</div></figure>";
    if (!tem) {
      var temVar = ((x.mapas[C.r] || {})[C.v] || []).length > 0;
      return "<figure><figcaption>" + esc(nome) + "<span>rodada " + esc(rodada(x.rodada)) + "</span></figcaption><div class='im-falta'>" +
        (!temVar ? esc(FALTA[C.v] || "Esta variável não está disponível para o " + nome + ".") : (hm === 0 ? "Sem mapa: a hora 0 da rodada não tem chuva nem rajada." : "A rodada deste modelo (" + esc(rodada(x.rodada)) + ") não tem mapa para este horário.")) + "</div></figure>";
    }
    return caixa("<figcaption>" + esc(nome) + "<span>rodada " + esc(rodada(x.rodada)) + " · +" + hm + " h</span></figcaption>", urlCurto(m, hm),
      nome + " · " + nomeVar() + " · " + (typeof horaTxt(C.h) === "string" ? "" : horaTxt(C.h).loc) + " · +" + hm + " h da rodada " + rodada(x.rodada));
  }
  function nomeVar() { return C.r === "as" ? (VARS_AS.filter(function (v) { return v[0] === C.v; })[0] || [0, C.v])[1] : (NOMES_NE[C.v] || C.v); }
  function legCurto() {   // escala de cores em HTML (o robô manda limites e cores no curto.json desde 16/12/2026)
    var L = (C.r === "as" && curto.variaveis_as && curto.variaveis_as[C.v]) || (curto.variaveis || {})[C.v];
    if (!L || !L.cores) return "";
    var seg = [], ab = L.abaixo ? 1 : 0, tot = L.cores.length + ab + (L.acima ? 1 : 0);
    if (L.abaixo) seg.push("<i class='ab' style='background:" + L.abaixo + "'></i>");
    L.cores.forEach(function (c) { seg.push("<i style='background:" + c + "'></i>"); });
    if (L.acima) seg.push("<i class='ac' style='background:" + L.acima + "'></i>");
    var muitos = L.niveis.length > 11;
    var num = L.niveis.map(function (v, i) {
      return "<span" + (muitos && i % 2 ? " class='im-impar'" : "") + " style='left:" + ((i + ab) / tot * 100).toFixed(2) + "%'>" + String(v).replace(".", ",") + "</span>";
    }).join("");
    return "<div class='im-leg-bar' role='img' aria-label='Escala de cores: " + esc(L.rot) + ", de " + L.niveis[0] + " a " + L.niveis[L.niveis.length - 1] + "'>" + seg.join("") + "</div>" +
      "<div class='im-leg-num' aria-hidden='true'>" + num + "</div>" +
      "<p class='im-leg-txt'>" + esc(L.rot) + (L.barbelas || (C.r === "as" && C.v === "pw") ? " · barbelas: vento em nós (meia pena = 5, pena = 10, flâmula = 50)" : "") +
      (L.mascara850 || (C.r === "as" && /850/.test(C.v)) ? " · sem cor onde o terreno fica acima de 850 hPa" : L.mascara700 ? " · sem cor onde o terreno fica acima de 700 hPa" : "") + "</p>";
  }
  function titCurto() {
    var t = horaTxt(C.h), L = (curto.variaveis || {})[C.v] || {}, jan = L.janela, s = "";
    if (typeof t !== "string") {
      s = esc(t.loc) + " (" + esc(t.utc) + ")";
      if (jan) {
        var r = dataRod(rodRef()), fim = new Date(r.getTime() + (C.h - 3) * 36e5), ini = new Date(fim.getTime() - jan * 36e5);
        var dd = function (d) { return DSEM[d.getUTCDay()] + " " + pad(d.getUTCDate()) + "/" + pad(d.getUTCMonth() + 1); };
        s = "Chuva acumulada das " + pad(ini.getUTCHours()) + "h" + (dd(ini) !== dd(fim) ? " de " + dd(ini) : "") + " às " + pad(fim.getUTCHours()) + "h de " + dd(fim) + " (hora da Bahia)";
      }
    }
    return esc(nomeVar()) + "<span>" + s + "</span>";
  }

  function desenhaCurto() {
    if (!curto) return;
    botoes("im-sits", SITS.map(function (s) { return [s[0], s[1], s[3]]; }), C.sit, "s");
    var sx = SITS.filter(function (s) { return s[0] === C.sit; })[0];
    $("im-sitexp").hidden = !sx; 
    botoes("im-rec", [["ne", "Bahia e vizinhança"], ["as", "América do Sul"]], C.r, "r");
    var vs = varsRec(); if (!vs[C.v]) { var o0 = Object.keys(vs); C.v = C.r === "as" ? (vs.pnmm850 ? "pnmm850" : o0[0]) : (vs.chuva3 ? "chuva3" : o0[0]); }
    var lv = listaVars(); if ($("im-var").getAttribute("data-l") !== lv) { $("im-var").innerHTML = lv; $("im-var").setAttribute("data-l", lv); }   // só refaz a lista quando muda (mantém o foco)
    $("im-var").value = C.v;
    if (sx) $("im-sitexp").textContent = sx[3] + (C.v !== sx[2].v ? " Atenção: o mapa indicado não saiu nesta atualização; este é outro, \"" + nomeVar() + "\"." : "");
    botoes("im-mods", [["todos", "Os três lado a lado"]].concat(MODELOS), C.m, "m");
    ajustaHora();
    var hs = horasDisp(), i = hs.indexOf(C.h);
    $("im-slider").max = Math.max(0, hs.length - 1); $("im-slider").value = Math.max(0, i);
    $("im-ant").setAttribute("aria-disabled", String(i <= 0)); $("im-prox").setAttribute("aria-disabled", String(i >= hs.length - 1));   // aria-disabled: com disabled o foco do teclado se perdia no fim
    var t = horaTxt(C.h);
    $("im-hora").innerHTML = (typeof t === "string" ? esc(t) : esc(t.loc) + " <span>" + esc(t.utc) + " · +" + C.h + " h da rodada " + esc(rodada(rodRef())) + "</span>");
    $("im-slider").setAttribute("aria-valuetext", typeof t === "string" ? t : t.loc + ", mais " + C.h + " horas");
    var g = $("im-cgrade"), h = "";
    $("im-ctit").innerHTML = titCurto(); $("im-cleg").innerHTML = legCurto();
    $("im-dica").hidden = !DICAS[C.v]; $("im-dica").textContent = DICAS[C.v] || "";
    if (!hs.length) { g.className = "im-grade c1"; g.innerHTML = "<div class='im-falta'>Esta variável não foi gerada nesta atualização.</div>"; gravaHash(); return; }
    if (C.m === "todos") { g.className = "im-grade c3"; MODELOS.forEach(function (m) { h += figCurto(m[0], m[1]); }); }
    else { g.className = "im-grade c1"; var mm = MODELOS.filter(function (m) { return m[0] === C.m; })[0] || MODELOS[0]; h = figCurto(mm[0], mm[1]); }
    g.innerHTML = h;
    gravaHash();
  }

  var animC = null;
  function paraCurto() { if (animC) { clearInterval(animC); animC = null; } var b = $("im-cplay"); if (b) { b.setAttribute("aria-pressed", "false"); b.textContent = "▶ Animar"; $("im-hora").setAttribute("aria-live", "polite"); } }
  function animaCurto() {
    var hs = horasDisp(); if (hs.length < 2) return;
    var ms = C.m === "todos" ? MODELOS.map(function (m) { return m[0]; }) : [C.m];
    hs.forEach(function (h) { ms.forEach(function (m) { if (curto.modelos[m]) { var im = new Image(); im.src = urlCurto(m, h + desloc(m)); } }); });
    var b = $("im-cplay"); b.setAttribute("aria-pressed", "true"); b.textContent = "❚❚ Pausar";
    $("im-hora").setAttribute("aria-live", "off");
    animC = setInterval(function () {
      var hs2 = horasDisp(), i = hs2.indexOf(C.h);
      C.h = hs2[(i + 1) % hs2.length]; desenhaCurto();
    }, +$("im-vel").value || 800);
  }

  // ====================================================================== DIA A DIA (painel anterior)
  var VARS = [["chuva", "Chuva"], ["chuva5", "Chuva 5 dias"], ["chuva10", "Chuva 10 dias"], ["chuva15", "Chuva 15 dias"],
              ["tmax", "Temp. máxima"], ["tmin", "Temp. mínima"], ["urmin", "Umidade mínima"],
              ["vento", "Vento a 10 m"], ["pnmm850", "Pressão + 850 hPa"], ["v200", "200 hPa"]];
  var ACUM = { chuva5: 5, chuva10: 10, chuva15: 15 };
  var CONSENSO = { chuva: 1, tmax: 1, chuva5: 1 };
  var SINOTICAS = { pnmm850: 1, v200: 1 };
  var dias = [], sel = { v: "chuva", d: 0, vis: "comparar" };
  try { var gd = JSON.parse(localStorage.getItem("inemaModelos") || "{}"); if (gd.v) sel.v = gd.v; if (gd.vis) sel.vis = gd.vis; } catch (e) {}
  function rotDia(iso) { var p = iso.split("-"), d = new Date(+p[0], p[1] - 1, +p[2]); return DSEM[d.getDay()] + " " + p[2] + "/" + p[1]; }
  function img(arq) { return baseFig(info) + arq + "?v=" + encodeURIComponent(info.gerado_em || ""); }
  function guarda() { try { localStorage.setItem("inemaModelos", JSON.stringify({ v: sel.v, vis: sel.vis })); } catch (e) {} }
  // todos os dias que algum modelo tem; abre no primeiro que todos têm (de hoje em diante, se houver). Antes usava os dias do ECMWF e,
  // com GFS e ICON já na rodada das 12 UTC, abria num dia que os dois não tinham.
  function achaDias() {
    var s = {}, ms = Object.keys(info.modelos), hoje = diaBA();
    ms.forEach(function (m) { (info.modelos[m].dias || []).forEach(function (d) { s[d] = (s[d] || 0) + 1; }); });
    dias = Object.keys(s).sort();
    var com = dias.filter(function (d) { return s[d] === ms.length; }), d0 = com.filter(function (d) { return d >= hoje; })[0] || com[0] || dias[0];
    sel.d = Math.max(0, dias.indexOf(d0));
  }
  function rotK(k) { return k === "an" ? "Análise" : rotDia(dias[k]); }
  function caixaDia(cap, arq, alt) { return caixa(cap && cap.charAt(0) !== "<" ? "<figcaption>" + esc(cap) + "</figcaption>" : cap, img(arq), alt); }
  function nomeVarDia(v) { return (VARS.filter(function (x) { return x[0] === v; })[0] || [0, v])[1]; }
  function periodoAc(a) {
    if (!a) return "";
    var de = a.de.slice(8, 10) + "/" + a.de.slice(5, 7), h = +a.ate.slice(11, 13), d = new Date(a.ate.slice(0, 10) + "T12:00");
    if (h === 0) d.setDate(d.getDate() - 1);
    return de + " a " + pad(d.getDate()) + "/" + pad(d.getMonth() + 1) + (h === 0 ? " 24h" : " " + pad(h) + "h");
  }
  // cada modelo pode estar numa rodada diferente (a mais nova de cada um): o dia é casado pela DATA, não pela posição
  function kDo(ok, k) { return typeof k === "number" && ok && ok.dias ? ok.dias.indexOf(dias[k]) : k; }
  function figura(modelo, nomeMod, k, legenda, v, kProprio) {
    v = v || sel.v;
    var ok = info.modelos[modelo], n = ACUM[v], kk = kProprio != null ? kProprio : kDo(ok, k);
    if (ok && !n && kk === -1) return "<figure><figcaption>" + esc(legenda) + "<span>rodada " + esc(rodada(ok.rodada)) + "</span></figcaption><div class='im-falta'>" + esc(nomeMod) + ": este dia não está na rodada " + esc(rodada(ok.rodada)) + ".</div></figure>";
    var arq = modelo + "_" + v + (n ? "" : (kk === "an" ? "_an" : "_d" + kk)) + ".png";
    var ac = n && ok && ok.acumulados ? ok.acumulados[String(n)] : null;
    var cap = "<figcaption>" + esc(legenda) + "<span>" + (ok ? (ac ? esc(periodoAc(ac)) + " · " : "") + "rodada " + esc(rodada(ok.rodada)) : "") + "</span></figcaption>";
    if (!ok) return "<figure>" + cap + "<div class='im-falta'>" + esc(nomeMod) + " indisponível nesta atualização.</div></figure>";
    if (n && !ac)
      return "<figure>" + cap + "<div class='im-falta'>" + (modelo === "icon" && n > 7 ? "O ICON vai só até 7 dias (180 h): não há acumulado de " + n + " dias." : "Acumulado de " + n + " dias indisponível nesta atualização.") + "</div></figure>";
    if (k === "an" && !n && (!SINOTICAS[v] || ok.analise === false))
      return "<figure>" + cap + "<div class='im-falta'>A análise (hora 0) está disponível para <b>Pressão + 850 hPa</b> e <b>200 hPa</b>. " +
        "As variáveis da Bahia (chuva, máxima, mínima, umidade e vento) são totais/extremos do dia e só existem como previsão.</div></figure>";
    return caixaDia(cap, arq, nomeVarDia(v) + ", " + legenda + (ok ? ", rodada " + rodada(ok.rodada) : ""));
  }
  function consenso() {
    var c = info.consenso, h = "";
    if (!c) return "<div class='im-falta'>O consenso entre os modelos ainda não foi gerado nesta atualização.</div>";
    var nomes = c.modelos.map(function (m) { return m.toUpperCase(); }).join(", ");
    if (!CONSENSO[sel.v]) return "<div class='im-falta'>O consenso está disponível para <b>Chuva</b>, <b>Chuva 5 dias</b> e <b>Temp. máxima</b>.</div>";
    if (sel.v === "chuva5") {
      if (!c.chuva5) return "<div class='im-falta'>Consenso da chuva de 5 dias indisponível nesta atualização.</div>";
      var p5 = c.periodo5, t5 = p5 ? "chuva de " + rotDia(p5.de) + " a " + rotDia(p5.ate) : "chuva em 5 dias";
      return (p5 && p5.n < 5 ? "<p class='im-dica' style='grid-column:1/-1;margin:0'>Soma de " + p5.n + " dias, de " + rotDia(p5.de) + " a " + rotDia(p5.ate) + ": só os dias que todos os modelos têm. As rodadas começam em horários diferentes.</p>" : "") +
        caixaDia("Média dos modelos", "media_chuva5.png", "Média dos modelos, " + t5) + (c.maximo ? caixaDia("Maior valor entre os modelos", "max_chuva5.png", "Maior valor entre os modelos, " + t5) : "") + caixaDia("Diferença: maior − menor", "dif_chuva5.png", "Diferença entre os modelos, " + t5);
    }
    var k = sel.d === "an" ? -1 : c.dias.indexOf(dias[sel.d]);
    if (k < 0) return "<div class='im-falta'>" + (sel.d === "an" ? "Não há consenso para a análise. Escolha um dia de previsão." : "Não há consenso para este dia: nem todos os modelos o têm. Escolha outro dia.") + "</div>";
    var rv = sel.v === "chuva" ? "chuva no dia" : "temperatura máxima";
    h += caixaDia("Média dos modelos", "media_" + sel.v + "_d" + k + ".png", "Média " + rv + " (" + nomes + ")");
    if (c.maximo && sel.v === "chuva") h += caixaDia("Maior valor entre os modelos", "max_chuva_d" + k + ".png", "Maior valor entre os modelos, " + rv + " (" + nomes + ")");
    h += caixaDia("Diferença: maior − menor", "dif_" + sel.v + "_d" + k + ".png", "Diferença " + rv);
    return h;
  }
  function montaDia() {
    $("im-dia").innerHTML =
      "<div class='im-rot'>Variável</div><div class='im-bts' id='im-vars'></div>" +
      "<div class='im-rot'>Dia</div><div class='im-linha'><div class='im-bts' id='im-dias'></div>" +
      "<button type='button' class='im-play' id='im-play' aria-pressed='false' title='Passa os dias automaticamente'>▶ Animar</button></div>" +
      "<div class='im-rot'>Visualização</div><div class='im-bts vis' id='im-vis'></div>" +
      "<div class='im-grade' id='im-grade'></div>" +
      "<p class='im-nota'>Dica: use as setas ← → do teclado para trocar o dia. Clique num mapa para abrir em tamanho cheio. " +
      "Dia = 00h às 24h no horário da Bahia. Máxima e mínima: extremas calculadas por cada modelo. Umidade mínima e vento: saídas de 3 em 3 horas. " +
      "Chuva de 5, 10 e 15 dias: acumulado a partir das 00h do 1º dia completo da rodada de cada modelo (no consenso, só os dias que todos têm); o ICON vai só até 7 dias e o ECMWF, após 144 h, tem saídas de 6 em 6 h (o fim exato aparece no título). " +
      "Pressão/850 hPa e 200 hPa são para as 12 UTC (09h) de cada dia; a Análise é a hora 0 da rodada (condição inicial de cada modelo). Fontes: ECMWF Open Data (CC-BY-4.0), NOAA/NCEP GFS e DWD ICON.</p>";
    if (!info.consenso && sel.vis === "consenso") sel.vis = "comparar";
    $("im-vars").onclick = function (e) { var b = e.target.closest("button"); if (b) { sel.v = b.getAttribute("data-v"); guarda(); desenhaDia(); } };
    $("im-dias").onclick = function (e) {
      var b = e.target.closest("button"); if (!b) return;
      paraDia();
      var d = b.getAttribute("data-d"); sel.d = d === "an" ? "an" : +d;
      if (sel.d === "an" && !SINOTICAS[sel.v]) sel.v = "pnmm850";
      if (ACUM[sel.v]) sel.v = "chuva";
      if (sel.vis !== "comparar" && sel.vis !== "consenso") sel.vis = "comparar";
      desenhaDia();
    };
    $("im-vis").onclick = function (e) { var b = e.target.closest("button"); if (b) { paraDia(); sel.vis = b.getAttribute("data-vis"); guarda(); desenhaDia(); } };
    $("im-play").onclick = function () { if (animD) paraDia(); else animaDia(); };
  }
  function desenhaDia() {
    if (!info) return;
    var n = ACUM[sel.v];
    botoes("im-vars", VARS, sel.v, "v");
    botoes("im-dias", [["an", "Análise (hora 0)"]].concat(dias.map(function (d, k) { return [k, rotDia(d)]; })), sel.d, "d");
    var vis = [["comparar", "Comparar ECMWF × GFS × ICON"]].concat(info.consenso ? [["consenso", "Consenso e incerteza"]] : [])
      .concat(MODELOS.map(function (m) { return [m[0], m[1] + ": todos os dias"]; }));
    botoes("im-vis", vis, sel.vis, "vis");
    var g = $("im-grade"), h = "", usaDia = !n && (sel.vis === "comparar" || sel.vis === "consenso");
    $("im-dias").style.opacity = usaDia ? "1" : ".75";
    $("im-play").disabled = !usaDia;
    if (!usaDia) paraDia();
    if (sel.vis === "consenso") {
      var c3 = info.consenso && info.consenso.maximo && sel.v !== "tmax";
      g.className = "im-grade " + (c3 ? "c3" : "c2"); h = consenso();
      if (h.indexOf("<img") >= 0) h += "<p class='im-expl' style='grid-column:1/-1'>" + (c3 ? "O primeiro mapa é a média dos modelos. O segundo é o maior valor entre eles em cada ponto, porque a média pode esconder o pico. O terceiro é a diferença entre o maior e o menor valor. "
        : "O primeiro mapa é a média dos modelos. O segundo é a diferença entre o maior e o menor valor em cada ponto. ") +
        "Diferença pequena quer dizer que os modelos concordam, o que costuma indicar mais confiança, mas eles podem errar juntos. Diferença grande: previsão incerta, acompanhe as próximas rodadas.</p>";
    } else if (sel.vis === "comparar") {
      g.className = "im-grade c3";
      MODELOS.forEach(function (m) { h += figura(m[0], m[1], sel.d, m[1] + " · " + (n ? "chuva em " + n + " dias" : rotK(sel.d))); });
    } else {
      g.className = "im-grade c5";
      var nm = MODELOS.filter(function (m) { return m[0] === sel.vis; })[0][1];
      if (n) [5, 10, 15].forEach(function (x) { h += figura(sel.vis, nm, 0, nm + " · chuva em " + x + " dias", "chuva" + x); });
      else {
        if (SINOTICAS[sel.v]) h += figura(sel.vis, nm, "an", nm + " · Análise");
        ((info.modelos[sel.vis] || {}).dias || dias).forEach(function (d, k) { h += figura(sel.vis, nm, k, nm + " · " + rotDia(d), null, k); });
      }
    }
    g.innerHTML = h;
  }
  var animD = null;
  function paraDia() { if (animD) { clearInterval(animD); animD = null; } var b = $("im-play"); if (b) { b.setAttribute("aria-pressed", "false"); b.textContent = "▶ Animar"; } }
  function animaDia() {
    if (sel.d === "an") achaDias();
    dias.forEach(function (d, k) {
      var arqs = sel.vis === "consenso" ? (info.consenso && info.consenso.dias.indexOf(d) >= 0 ? ["media_" + sel.v + "_d" + info.consenso.dias.indexOf(d), "dif_" + sel.v + "_d" + info.consenso.dias.indexOf(d)] : [])
        : MODELOS.map(function (m) { return m[0] + "_" + sel.v + "_d" + kDo(info.modelos[m[0]], k); });
      if (sel.vis === "consenso" && arqs.length && info.consenso.maximo && sel.v === "chuva") arqs.push("max_chuva_d" + info.consenso.dias.indexOf(d));
      arqs.forEach(function (a) { if (!/_d-1$/.test(a)) { var im = new Image(); im.src = img(a + ".png"); } });
    });
    var b = $("im-play"); b.setAttribute("aria-pressed", "true"); b.textContent = "❚❚ Pausar";
    animD = setInterval(function () { sel.d = (typeof sel.d === "number" ? sel.d + 1 : 0) % dias.length; desenhaDia(); $("im-play").setAttribute("aria-pressed", "true"); $("im-play").textContent = "❚❚ Pausar"; }, 1500);
  }

  // ====================================================================== CHANCE DE CHUVA (conjunto do ECMWF)
  function carregaChance() {
    if (CH.prom) return CH.prom;
    var cdn = "https://cdn.jsdelivr.net/gh/" + REPO + "@";
    CH.prom = (window.INEMA_MOD_CHANCE ? Promise.resolve(window.INEMA_MOD_CHANCE)
      : window.INEMA && window.INEMA.base ? window.INEMA.base("dados-chance").then(function (b) { return b + "chance/"; })
      : fetch(cdn + "dados-chance/info.json?t=" + Math.floor(Date.now() / 6e4), { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }).then(function (i) { return cdn + i.commit + "/chance/"; }))
      .then(function (b) { CH.base = b; return fetch(b + "chance.json").then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }); })
      .then(function (j) { CH.j = j; return j; });
    CH.prom.catch(function () { CH.prom = null; });
    return CH.prom;
  }
  function diaBA() { return new Date(Date.now() - 3 * 36e5).toISOString().slice(0, 10); }
  function semAc(t) { return String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim(); }
  function chuvaDe(mm) { return "pelo menos " + mm + " mm"; }
  function figChance(mm, k, cap) {
    var d = rotDia(CH.j.dias[k]);
    return caixa("<figcaption>" + esc(cap) + "</figcaption>", CH.base + "chance_" + mm + "_" + (k + 1) + ".png", "Chance de chover " + chuvaDe(mm) + " em " + d);
  }
  function tabChance() {
    var j = CH.j, i = j.mun.map(semAc).indexOf(semAc(CH.mun)), cx = $("im-ch-tab");
    if (i < 0) { cx.innerHTML = CH.mun ? "<p class='im-nota'>Município não encontrado na Bahia.</p>" : "<p class='im-nota'>Escolha um município para ver a chance de chuva dia a dia.</p>"; return; }
    var L = j.legenda, cor = function (v) { if (v == null || v < L.niveis[0]) return ["#fff", "#1d2733"]; var q = 0; while (q < L.niveis.length && v >= L.niveis[q]) q++; return [q > L.cores.length ? L.acima : L.cores[q - 1], q >= 4 ? "#fff" : "#1d2733"]; };
    cx.innerHTML = "<p style='margin:.6rem 0 0'><b>" + esc(j.mun[i]) + ": chance de chuva em 24 h (média da área do município)</b></p><div style='overflow-x:auto'><table class='im-ch-t' aria-label='Chance de chuva em " + esc(j.mun[i]) + "'><thead><tr><th scope='col'>Chuva no dia</th>" +
      j.dias.map(function (d) { return "<th scope='col'>" + rotDia(d) + "</th>"; }).join("") + "</tr></thead><tbody>" +
      j.limiares.map(function (mm) { return "<tr><th scope='row'>" + chuvaDe(mm) + "</th>" + j.p[mm][i].map(function (v) { var c = cor(v); return "<td style='background:" + c[0] + ";color:" + c[1] + "'>" + (v == null ? "–" : v + "%") + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div>";
  }
  function desenhaChance() {
    var sc = $("im-chance");
    if (!CH.j) {
      sc.innerHTML = "<div class='im-status'>Buscando a chance de chuva…</div>";
      carregaChance().then(function () { if (aba === "chance") { cabecalho(); desenhaChance(); } }, function (e) { sc.innerHTML = "<div class='im-status err'>Não foi possível carregar a chance de chuva agora (" + esc(e.message) + "). Tente de novo em alguns minutos.</div>"; });
      return;
    }
    var j = CH.j, hoje = diaBA(), L = j.legenda;
    if (CH.d == null) { CH.d = 0; j.dias.forEach(function (d, k) { if (d === hoje) CH.d = k; }); }
    if (!$("im-ch-dias")) {
      sc.innerHTML = "<p class='im-expl'>O ECMWF faz 51 previsões para cada dia. Exemplo: 70% em \"pelo menos 10 mm\" quer dizer que cerca de 36 das 51 previsões dão 10 mm ou mais. É a contagem direta das previsões, sem correção com a chuva medida.</p>" +
        "<div class='im-rot'>Ver</div><div class='im-bts vis' id='im-ch-vis'></div><div id='im-ch-dw'><div class='im-rot'>Dia</div><div class='im-bts' id='im-ch-dias'></div></div>" +
        "<div class='im-leg-bar' style='margin-top:.7rem;max-width:560px' role='img' aria-label='Escala de cores da chance, de 10 a 90 por cento'><i style='background:#f4f3ee'></i>" + L.cores.map(function (c) { return "<i style='background:" + c + "'></i>"; }).join("") + "<i class='ac' style='background:" + L.acima + "'></i></div>" +
        "<div class='im-leg-num' style='max-width:560px' aria-hidden='true'>" + L.niveis.map(function (v, i) { return "<span style='left:" + ((i + 1) / (L.niveis.length + 1) * 100).toFixed(2) + "%'>" + v + "%</span>"; }).join("") + "</div>" +
        "<div class='im-grade' id='im-ch-g'></div><div class='im-rot'><label for='im-ch-m'>No seu município</label></div><input id='im-ch-m' list='im-ch-l' placeholder='Digite o município…' autocomplete='off'><datalist id='im-ch-l'>" +
        j.mun.slice().sort(function (a, b) { return a.localeCompare(b, "pt-BR"); }).map(function (n) { return "<option value='" + esc(n) + "'></option>"; }).join("") + "</datalist><div id='im-ch-tab'></div>" +
        "<p class='im-nota'>Cada dia vai das 21h do dia anterior às 21h (hora da Bahia). Quanto mais longe o dia, menos certa é a previsão: depois do 5º ou 6º dia, use como tendência. A grade é de cerca de 28 km: pancadas isoladas e fortes costumam ter chance maior do que a mostrada para 50 mm. Fonte: ECMWF Open Data (CC-BY-4.0), previsão por conjunto; rodada de " + rodada(j.rodada) + ".</p>";
      $("im-ch-m").value = CH.mun;
      $("im-ch-m").addEventListener("change", function () { CH.mun = this.value.trim(); tabChance(); gravaHash(); });
      $("im-ch-vis").onclick = function (e) { var b = e.target.closest("button"); if (b) { CH.lim = b.getAttribute("data-l"); desenhaChance(); } };
      $("im-ch-dias").onclick = function (e) { var b = e.target.closest("button"); if (b) { CH.d = +b.getAttribute("data-d"); desenhaChance(); } };
      tabChance();
    }
    botoes("im-ch-vis", [["dia", "Um dia: 1, 10 e 50 mm"]].concat(j.limiares.map(function (mm) { return [mm, "Todos os dias: " + chuvaDe(mm)]; })), CH.lim, "l");
    botoes("im-ch-dias", j.dias.map(function (d, k) { return [k, (d === hoje ? "Hoje · " : "") + rotDia(d)]; }), CH.d, "d");
    $("im-ch-dw").hidden = CH.lim !== "dia";
    var g = $("im-ch-g"); g.className = "im-grade c3";
    g.innerHTML = CH.lim === "dia" ? j.limiares.map(function (mm) { return figChance(mm, CH.d, "Chance de " + chuvaDe(mm) + " · " + rotDia(j.dias[CH.d])); }).join("")
      : j.dias.map(function (d, k) { return figChance(CH.lim, k, rotDia(d) + " · " + chuvaDe(CH.lim)); }).join("");
  }

  // ====================================================================== abas, teclado e carga
  function cabecalho() {   // hora e rodadas da aba aberta
    var f = aba === "curto" ? curto : aba === "dia" ? info : CH.j;
    if (!f) { $("im-meta").innerHTML = ""; return; }
    var meta = ["Mapas gerados em <b>" + (f.gerado_em ? new Date(f.gerado_em).toLocaleString("pt-BR", { timeZone: "America/Bahia", dateStyle: "short", timeStyle: "short" }) : "–") + "</b>"];
    if (aba === "chance") meta.push("ECMWF, conjunto: <b>" + esc(rodada(f.rodada)) + "</b>");
    else MODELOS.forEach(function (m) { var x = f.modelos[m[0]]; meta.push(m[1] + ": <b>" + (x ? esc(rodada(x.rodada)) : "indisponível") + "</b>"); });
    $("im-meta").innerHTML = meta.join(" · ");
  }
  // aviso visível quando os modelos desta aba estão em rodadas diferentes
  function avisoRodadas() {
    var M = aba === "curto" ? curto && curto.modelos : aba === "dia" ? info && info.modelos : null, cx = $("im-rod"), por = {};
    if (M) MODELOS.forEach(function (m) { var x = M[m[0]]; if (x && x.rodada) (por[x.rodada] = por[x.rodada] || []).push(m[1]); });
    var rs = Object.keys(por).sort().reverse();
    cx.hidden = rs.length < 2; if (rs.length < 2) return;
    cx.innerHTML = "<b>Os modelos não começaram do mesmo horário.</b> " + rs.map(function (r) { return esc(por[r].join(" e ")) + ": " + esc(rodada(r)); }).join("; ") +
      ". Os mapas mostram o mesmo " + (aba === "dia" ? "dia" : "horário") + ", mas o modelo mais antigo usou dados de antes. Parte da diferença pode vir daí.";
  }
  function mostraAba(a) {
    if (a === "curto" && !curto) a = "dia";
    if (a === "dia" && !info) a = "curto";
    aba = a;
    ["curto", "dia", "chance"].forEach(function (x) { var b = $("im-aba-" + x); b.setAttribute("aria-selected", String(a === x)); b.tabIndex = a === x ? 0 : -1; $("im-" + x).hidden = a !== x; });
    paraCurto(); paraDia(); avisoRodadas(); cabecalho();
    if (a === "curto") desenhaCurto(); else { if (a === "dia") desenhaDia(); else desenhaChance(); gravaHash(); }
  }
  $("im-aba-curto").onclick = function () { mostraAba("curto"); };
  $("im-aba-dia").onclick = function () { mostraAba("dia"); };
  $("im-aba-chance").onclick = function () { mostraAba("chance"); };
  document.querySelector("#inema-mod .im-abas").addEventListener("keydown", function (e) {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); e.stopPropagation(); var A = ["curto", "dia", "chance"].filter(function (x) { return !$("im-aba-" + x).disabled; }), i = A.indexOf(aba) + (e.key === "ArrowRight" ? 1 : -1); mostraAba(A[(i + A.length) % A.length]); $("im-aba-" + aba).focus(); }
  });

  document.addEventListener("keydown", function (e) {
    var t = e.target || {}, tag = t.tagName || "";
    if (e.ctrlKey || e.altKey || e.metaKey || /TEXTAREA|SELECT/.test(tag) || (tag === "INPUT" && t.type !== "range") || t.isContentEditable) return;
    if ($("im-conteudo").hidden) return;
    if (!raiz.contains(t)) return;   // atalhos só valem com o foco dentro do painel: fora dele, as setas rolam a página normalmente
    if (aba === "dia") {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      paraDia();
      var ordem = (SINOTICAS[sel.v] ? ["an"] : []).concat(dias.map(function (d, k) { return k; }));
      var i = ordem.indexOf(sel.d);
      if (e.key === "ArrowRight" && i < ordem.length - 1) { sel.d = ordem[i + 1]; desenhaDia(); }
      if (e.key === "ArrowLeft" && i > 0) { sel.d = ordem[i - 1]; desenhaDia(); }
      return;
    }
    if (aba === "chance") {
      if (!CH.j || CH.lim !== "dia" || (e.key !== "ArrowRight" && e.key !== "ArrowLeft") || tag === "INPUT") return;
      CH.d = Math.max(0, Math.min(CH.j.dias.length - 1, CH.d + (e.key === "ArrowRight" ? 1 : -1))); desenhaChance(); return;
    }
    if (!curto) return;
    var k = e.key, feito = true;
    if (t.type === "range" && (k === "ArrowRight" || k === "ArrowLeft" || k === "ArrowUp" || k === "ArrowDown") && !e.shiftKey) return;   // o próprio controle trata
    if (k === "ArrowRight" || k === "ArrowLeft") { paraCurto(); passo((k === "ArrowRight" ? 1 : -1) * (e.shiftKey ? 24 / passoRec() : 1)); }
    else if (k === "ArrowUp" || k === "ArrowDown") {
      var o = ordemVars(), i2 = o.indexOf(C.v);
      if (i2 >= 0) { C.v = o[Math.max(0, Math.min(o.length - 1, i2 + (k === "ArrowDown" ? 1 : -1)))]; C.sit = ""; desenhaCurto(); }
    }
    else if (k === " " || k === "Spacebar") { if (/BUTTON|A/.test(tag)) return; if (animC) paraCurto(); else animaCurto(); }
    else if (k === "1" || k === "2" || k === "3") { C.m = MODELOS[+k - 1][0]; desenhaCurto(); }
    else if (k === "0") { C.m = "todos"; desenhaCurto(); }
    else if (k === "r" || k === "R") trocaRec(C.r === "ne" ? "as" : "ne");
    else if (k === "p" || k === "P") { var j = SITS.map(function (s) { return s[0]; }).indexOf(C.sit); aplicaSit(SITS[(j + 1) % SITS.length][0]); }
    else feito = false;
    if (feito) e.preventDefault();
  });

  function json(arq) {
    function ler(base) {
      return fetch(base + arq + "?t=" + Date.now(), { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); });
    }
    if (!URL_RESERVA) return ler(URL_DADOS);
    // O jsDelivr pode entregar o índice de um ramo com horas de atraso. "dados-mapas" é lido pelo commit (INEMA.base, sempre atual); os outros dois
    // são reserva. Vale o mais novo. O ramo "mapas" é grande (com as figuras) e às vezes é recusado (acima de 50 MB).
    var nada = function () { return null; }, I = window.INEMA;
    return Promise.all([I && I.base ? I.base("dados-mapas").then(function (b) { return ler(b + "indices/"); }).catch(nada) : null, ler(URL_DADOS).catch(nada), ler(URL_RESERVA).catch(nada)]).then(function (v) {
      v = v.filter(Boolean); if (!v.length) throw new Error("índice indisponível");
      return v.reduce(function (a, b) { return new Date(b.gerado_em) > new Date(a.gerado_em) ? b : a; });
    });
  }
  lerHash();
  Promise.all([json("info.json").catch(function () { return null; }), json("curto.json").catch(function () { return null; })]).then(function (res) {
    info = res[0]; curto = res[1];
    if (info && !Object.keys(info.modelos || {}).length) info = null;
    if (curto && !Object.keys(curto.modelos || {}).length) curto = null;
    if (!info && !curto) throw new Error("nenhum mapa nesta atualização");
    var av = "", ger = (curto && curto.gerado_em) || (info && info.gerado_em), g = ger ? new Date(ger) : null;
    if (g && (Date.now() - g) / 36e5 > 14) av += "<div class='im-aviso'>Atenção: estes mapas têm mais de " + Math.floor((Date.now() - g) / 36e5) + " horas. A atualização automática pode ter atrasado; os mapas mostram a última rodada disponível.</div>";
    if (info) Object.keys(info.erros || {}).forEach(function (m) { av += "<div class='im-aviso'>Dia a dia: " + esc(m.toUpperCase()) + " não foi gerado nesta atualização (" + esc(info.erros[m]) + ").</div>"; });
    if (curto) Object.keys(curto.erros || {}).forEach(function (m) { av += "<div class='im-aviso'>Curto prazo: " + esc(m.toUpperCase()) + " não foi gerado nesta atualização (" + esc(curto.erros[m]) + ").</div>"; });
    if (!curto) av += "<div class='im-aviso'>Os mapas de curto prazo (0 a 72 h) ainda não foram gerados; aparecem na próxima rodada dos modelos.</div>";
    $("im-avisos").innerHTML = av;
    if (info) { achaDias(); montaDia(); }
    else $("im-aba-dia").disabled = true;
    if (curto) { montaCurto(); if (!hashH) C.h = horaAgora(); else aplicaT(); } else $("im-aba-curto").disabled = true;
    $("im-status").hidden = true; $("im-conteudo").hidden = false;
    mostraAba(aba);
    window.addEventListener("hashchange", function () { lerHash(); if (curto) aplicaT(); C.sit = ""; mostraAba(aba); });   // link colado na mesma página
  }).catch(function (e) {
    var s = $("im-status"); s.className = "im-status err";
    s.textContent = "Não foi possível carregar os mapas (" + e.message + "). Tente recarregar a página.";
  });
})();
