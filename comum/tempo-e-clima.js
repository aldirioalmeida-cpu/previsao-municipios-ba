/* INEMA · Tempo e Clima — página inicial da área (/inema/tempo-e-clima) e barra de navegação comum dos painéis.
   Uso no Drupal:
     página inicial:  <div id="inema-tc"></div><script src="https://cdn.jsdelivr.net/gh/aldirioalmeida-cpu/previsao-municipios-ba@<commit>/comum/tempo-e-clima.js"></script>
     demais páginas:  <script src="…/comum/tempo-e-clima.js"></script>  (mostra a barra "Tempo e Clima › grupo" no topo)
   Guia de estilo: as cores e tamanhos ficam nas variáveis --tc-* abaixo; os painéis podem usá-las. */
(function () {
  if (window.INEMA_TC_OK) return;
  window.INEMA_TC_OK = true;

  var REPO = "aldirioalmeida-cpu/previsao-municipios-ba";
  var CDN = "https://cdn.jsdelivr.net/gh/" + REPO + "@main/";
  var RAIZ = "/inema/tempo-e-clima";
  // nota: nx da grade não é mais usado (as matrizes do tendencia.json são vetores linha a linha)

  // ---------- estrutura da área (fonte única para a página inicial e a barra) ----------
  var G = [
    { id: "previsao", nome: "Previsão", cor: "#0b4f8a", ic: "M12 3v2M5.6 5.6l1.4 1.4M3 12h2m11-7a5 5 0 0 0-9.9 1A4.5 4.5 0 0 0 7 15h10a4 4 0 0 0 0-8h-.3", perg: "Vai chover? Vai fazer calor? Como estará o mar?", itens: [
      ["previsao-por-municipio", "Previsão por município", "Os próximos 7 dias em cada um dos 417 municípios."],
      ["boletim-de-previsao", "Boletim de previsão do tempo", "Boletim diário dos meteorologistas do INEMA."],
      ["mapas-dos-modelos", "Mapas dos modelos", "ECMWF, GFS e ICON lado a lado, dia a dia."],
      ["radiacao-ultravioleta", "Radiação ultravioleta", "Índice UV e cuidados com o sol."],
      ["ondas-e-mares", "Ondas e marés", "Ondas, vento no mar e marés no litoral."]] },
    { id: "avisos", nome: "Avisos e riscos", cor: "#b42318", ic: "M12 3 2 20h20L12 3zm0 6v5m0 3v.01", perg: "Há algum perigo para a minha cidade?", itens: [
      ["alertas", "Alertas automáticos e extremos", "Chuva forte, vento e calor previstos por município."],
      ["focos-de-calor", "Focos de calor e risco de incêndio", "Focos por satélite e risco de fogo por município."],
      ["https://portal.inmet.gov.br/", "INMET — avisos oficiais", "Avisos meteorológicos oficiais do país."],
      ["https://www.gov.br/cemaden/pt-br", "Cemaden", "Alertas de risco de desastres naturais."],
      ["https://www.ba.gov.br/sudec", "Defesa Civil da Bahia", "Orientações em situações de emergência."]] },
    { id: "agora", nome: "Agora", cor: "#0f766e", ic: "M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z", perg: "O que está acontecendo neste momento?", itens: [
      ["satelite-e-radar", "Satélite e radar", "Imagens em tempo quase real."],
      ["chuva-nas-estacoes", "Chuva nas estações", "Chuva medida nas estações automáticas."],
      ["boletins-de-chuva", "Boletins de chuva", "Chuva acumulada nos municípios."]] },
    { id: "rios", nome: "Rios e bacias", cor: "#1d4ed8", ic: "M3 15c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 3 2M3 19c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 3 2M12 3s-4 4.5-4 7a4 4 0 0 0 8 0c0-2.5-4-7-4-7z", perg: "Como estão os rios?", itens: [
      ["rios", "Rios: nível e vazão", "Nível e vazão nas estações, com tendência."],
      ["ficha-por-rpga", "Ficha por bacia (RPGA)", "Previsão, chuva, rios, seca, fogo e tendência em cada região hidrográfica."],
      ["sala-de-situacao", "Sala de Situação", "Monitoramento hidrometeorológico do INEMA."]] },
    { id: "seca", nome: "Chuva, seca e campo", cor: "#a16207", ic: "M12 21V11m0 0c0-4 3-7 7-7 0 4-3 7-7 7zm0 4C12 11 9 8 5 8c0 4 3 7 7 7", perg: "Está chovendo menos que o normal? Como está a lavoura?", itens: [
      ["chuva-por-satelite", "Chuva por satélite (CHIRPS)", "Chuva observada e comparação com a média."],
      ["monitor-de-secas", "Monitor de Secas", "Situação da seca nos municípios."],
      ["vegetacao", "Monitoramento da vegetação", "Saúde da vegetação por satélite."],
      ["agrometeorologia", "Agrometeorologia", "Boletim semanal, zoneamento e clima para a agricultura."]] },
    { id: "clima", nome: "Clima: próximos meses", cor: "#6d28d9", ic: "M4 19h16M6 16l4-5 3 3 5-7", perg: "Como devem ser os próximos 1 a 3 meses?", itens: [
      ["tendencia-climatica", "Tendência climática", "Chance de chuva e temperatura acima ou abaixo do normal."],
      ["oceanos-el-nino", "Oceanos, El Niño e La Niña", "Temperatura do mar e influência no clima da Bahia."]] }
  ];
  function href(s) { return /^https?:/.test(s) ? s : RAIZ + "/" + s; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function svg(d, cor) { return "<svg viewBox='0 0 24 24' width='22' height='22' aria-hidden='true' fill='none' stroke='" + cor + "' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'><path d='" + d + "'/></svg>"; }
  function json(u) { return fetch(u, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }

  // ---------- guia de estilo (tokens) ----------
  var CSS = [
    ":root{--tc-pri:#0b4f8a;--tc-txt:#1d2733;--tc-txt2:#5b6773;--tc-borda:#d9dde2;--tc-fundo:#f5f7fa;--tc-ok:#2e7d32;--tc-atencao:#8a6d00;--tc-alerta:#c25e00;--tc-perigo:#d7191c;--tc-r1:6px;--tc-r2:12px;--tc-fonte:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif}",
    ".tc-nav-barra{font-family:var(--tc-fonte);display:flex;flex-wrap:wrap;align-items:center;gap:.35rem .5rem;margin:0 0 1rem;padding:.55rem .8rem;background:var(--tc-fundo);border:1px solid var(--tc-borda);border-radius:var(--tc-r2);font-size:15px;line-height:1.4}",
    ".tc-nav-barra a{color:var(--tc-pri);text-decoration:none;padding:.3rem .55rem;border-radius:999px;min-height:36px;display:inline-flex;align-items:center}",
    ".tc-nav-barra a:hover,.tc-nav-barra a:focus-visible{background:#e6eef7;outline:2px solid var(--tc-pri);outline-offset:1px}",
    ".tc-nav-barra .tc-nav-casa{font-weight:700}.tc-nav-barra .tc-nav-sep{color:var(--tc-txt2)}",
    ".tc-nav-barra .tc-nav-grupo{font-weight:600;color:var(--tc-txt)}",
    ".tc-nav-barra a[aria-current=page]{background:var(--tc-pri);color:#fff}",
    "#inema-tc{font-family:var(--tc-fonte);color:var(--tc-txt);font-size:16px;line-height:1.5;max-width:1200px;margin:0 auto}",
    "#inema-tc *{box-sizing:border-box}",
    "#inema-tc .tc-hero{background:linear-gradient(135deg,#0b4f8a 0%,#0f6fa8 55%,#1593b8 100%);color:#fff;border-radius:16px;padding:1.6rem 1.6rem 1.4rem;margin:0 0 1.2rem;position:relative;overflow:hidden}",
    "#inema-tc .tc-hero h2{color:#fff;font-size:1.7rem;margin:0 0 .35rem;line-height:1.2}",
    "#inema-tc .tc-hero p{margin:0 0 1rem;max-width:760px;opacity:.95}",
    "#inema-tc .tc-busca{display:flex;gap:.5rem;flex-wrap:wrap;max-width:620px}",
    "#inema-tc .tc-busca input{flex:1 1 260px;min-height:46px;border:0;border-radius:10px;padding:0 .9rem;font-size:16px;color:var(--tc-txt)}",
    "#inema-tc .tc-busca button{min-height:46px;border:0;border-radius:10px;padding:0 1.1rem;font-size:16px;font-weight:600;background:#ffd166;color:#1d2733;cursor:pointer}",
    "#inema-tc .tc-busca button:focus-visible,#inema-tc .tc-busca input:focus-visible{outline:3px solid #ffd166;outline-offset:2px}",
    "#inema-tc .tc-hero small{display:block;margin-top:.6rem;opacity:.85}",
    "#inema-tc h3.tc-tit{font-size:1.25rem;margin:1.6rem 0 .2rem;color:var(--tc-txt)}",
    "#inema-tc .tc-sub{color:var(--tc-txt2);margin:0 0 .8rem;font-size:.95rem}",
    "#inema-tc .tc-agora{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr));gap:.8rem}",
    "#inema-tc .tc-ind{background:#fff;border:1px solid var(--tc-borda);border-radius:var(--tc-r2);padding:.9rem 1rem;display:flex;flex-direction:column;gap:.2rem;min-height:132px;text-decoration:none;color:inherit}",
    "#inema-tc a.tc-ind:hover,#inema-tc a.tc-ind:focus-visible{box-shadow:0 4px 14px rgba(11,79,138,.16);outline:none}",
    "#inema-tc a.tc-ind:focus-visible{outline:2px solid var(--tc-pri);outline-offset:2px}",
    "#inema-tc .tc-ind .r{font-size:.82rem;text-transform:uppercase;letter-spacing:.03em;color:var(--tc-txt2);font-weight:600}",
    "#inema-tc .tc-ind .v{font-size:1.55rem;font-weight:700;line-height:1.15;color:var(--tc-pri)}",
    "#inema-tc .tc-ind .d{font-size:.92rem;color:var(--tc-txt2)}",
    "#inema-tc .tc-ind.tc-esq{background:linear-gradient(90deg,#f1f3f5 25%,#e7eaee 50%,#f1f3f5 75%);background-size:200% 100%;animation:tcesq 1.2s infinite}",
    "@keyframes tcesq{to{background-position:-200% 0}}",
    "#inema-tc .tc-chips{display:flex;flex-wrap:wrap;gap:.5rem;margin:.2rem 0 0;padding:0;list-style:none}",
    "#inema-tc .tc-chips a{display:inline-flex;align-items:center;gap:.35rem;padding:.4rem .85rem;border:1px solid var(--tc-borda);border-radius:999px;color:var(--tc-pri);text-decoration:none;font-size:.95rem;min-height:44px;background:#fff}",
    "#inema-tc .tc-chips a:hover,#inema-tc .tc-chips a:focus-visible{background:#eef4fa;outline:2px solid var(--tc-pri);outline-offset:1px}",
    "#inema-tc .tc-grupos{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,350px),1fr));gap:1rem}",
    "#inema-tc section.tc-g{background:#fff;border:1px solid var(--tc-borda);border-top:4px solid var(--c);border-radius:var(--tc-r2);padding:1rem 1.1rem;scroll-margin-top:100px}",
    "#inema-tc section.tc-g h4{display:flex;align-items:center;gap:.55rem;font-size:1.15rem;margin:0 0 .1rem;color:var(--tc-txt)}",
    "#inema-tc section.tc-g .p{color:var(--tc-txt2);font-size:.92rem;margin:0 0 .6rem}",
    "#inema-tc section.tc-g ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:.15rem}",
    "#inema-tc section.tc-g li a{display:block;padding:.45rem .55rem;border-radius:8px;text-decoration:none;color:inherit}",
    "#inema-tc section.tc-g li a:hover,#inema-tc section.tc-g li a:focus-visible{background:#f1f5fa;outline:2px solid var(--c);outline-offset:0}",
    "#inema-tc section.tc-g li b{display:block;color:var(--tc-pri);font-size:1rem}",
    "#inema-tc section.tc-g li span{display:block;color:var(--tc-txt2);font-size:.9rem}",
    "#inema-tc .tc-ext::after{content:' ↗';font-weight:400}",
    "#inema-tc .tc-rod{margin-top:1.6rem;padding-top:.9rem;border-top:1px solid var(--tc-borda);color:var(--tc-txt2);font-size:.9rem}",
    "#inema-tc .tc-rod b{color:var(--tc-txt)}",
    "@media (prefers-reduced-motion:reduce){#inema-tc .tc-ind.tc-esq{animation:none}}"
  ].join("\n");
  var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);

  // ---------- barra de navegação comum (páginas de /tempo-e-clima/<produto>) ----------
  function barra() {
    var p = location.pathname.replace(/\/+$/, "");
    if (p.indexOf(RAIZ + "/") !== 0) return;
    var slug = p.slice(RAIZ.length + 1).split("/")[0], g = null;
    G.forEach(function (x) { x.itens.forEach(function (it) { if (it[0] === slug) g = x; }); });
    var h = "<a class='tc-nav-casa' href='" + RAIZ + "'>Tempo e Clima</a>";
    if (g) {
      h += "<span class='tc-nav-sep' aria-hidden='true'>›</span><span class='tc-nav-grupo'>" + esc(g.nome) + ":</span>";
      g.itens.forEach(function (it) { if (/^https?:/.test(it[0])) return; h += "<a href='" + href(it[0]) + "'" + (it[0] === slug ? " aria-current='page'" : "") + ">" + esc(it[1]) + "</a>"; });
    }
    var nav = document.createElement("nav"); nav.className = "tc-nav-barra"; nav.setAttribute("aria-label", "Navegação de Tempo e Clima"); nav.innerHTML = h;
    var alvo = document.querySelector(".field--name-body, .field--name-field-body-iniciativa, article .node__content, main article, main");
    if (alvo) alvo.insertBefore(nav, alvo.firstChild);
  }

  // ---------- página inicial ----------
  function inicio(raiz) {
    var h = "";
    h += "<div class='tc-hero'><h2>Tempo e Clima na Bahia</h2><p>Previsão do tempo, avisos, chuva, rios, seca e tendência para os próximos meses — produzidos pelo INEMA a partir de estações, satélites e modelos meteorológicos.</p>";
    h += "<form class='tc-busca' role='search' action='" + RAIZ + "/previsao-por-municipio'><label for='tc-mun' class='visually-hidden' style='position:absolute;left:-9999px'>Município</label><input id='tc-mun' name='municipio' list='tc-muns' placeholder='Digite seu município…' autocomplete='off'><datalist id='tc-muns'></datalist><button type='submit'>Ver previsão</button></form>";
    h += "<small>Previsão para os próximos 7 dias em qualquer um dos 417 municípios.</small></div>";
    h += "<h3 class='tc-tit'>Agora na Bahia</h3><p class='tc-sub' id='tc-agora-sub'>Indicadores atualizados automaticamente.</p>";
    h += "<div class='tc-agora' id='tc-agora' aria-live='polite'>" + [1, 2, 3, 4].map(function () { return "<div class='tc-ind tc-esq' aria-hidden='true'></div>"; }).join("") + "</div>";
    h += "<h3 class='tc-tit'>O que você procura?</h3><ul class='tc-chips'>" + G.map(function (g) { return "<li><a href='#" + g.id + "'>" + svg(g.ic, g.cor) + esc(g.nome) + "</a></li>"; }).join("") + "</ul>";
    h += "<div class='tc-grupos' style='margin-top:1rem'>";
    G.forEach(function (g) {
      h += "<section class='tc-g' id='" + g.id + "' style='--c:" + g.cor + "' aria-labelledby='tc-h-" + g.id + "'><h4 id='tc-h-" + g.id + "'>" + svg(g.ic, g.cor) + esc(g.nome) + "</h4><p class='p'>" + esc(g.perg) + "</p><ul>";
      g.itens.forEach(function (it) {
        var ext = /^https?:/.test(it[0]);
        h += "<li><a href='" + href(it[0]) + "'" + (ext ? " target='_blank' rel='noopener'" : "") + "><b class='" + (ext ? "tc-ext" : "") + "'>" + esc(it[1]) + "</b><span>" + esc(it[2]) + (ext ? " (site externo)" : "") + "</span></a></li>";
      });
      h += "</ul></section>";
    });
    h += "</div>";
    h += "<div class='tc-rod'><p><b>Boletins e publicações:</b> <a href='/inema/boletins'>todos os boletins do INEMA</a> (boletim agrometeorológico semanal, monitoramento mensal das TSMs e outros).</p>";
    h += "<p>As previsões indicam probabilidades e podem mudar a cada atualização. Elas não substituem os avisos oficiais da Defesa Civil. Em emergências, ligue <b>199</b> (Defesa Civil) ou <b>193</b> (Corpo de Bombeiros).</p>";
    h += "<p>Fontes: INEMA (estações e Sala de Situação), ECMWF, NOAA (GFS, NMME, CPC), DWD (ICON), INPE, CHIRPS, ANA e Open-Meteo. Horários no fuso da Bahia.</p></div>";
    raiz.innerHTML = h;
    if (location.hash) { var a = document.getElementById(location.hash.slice(1)); if (a) a.scrollIntoView(); }

    var cards = [null, null, null, null];
    function pinta() {
      RAIZ_AG.innerHTML = cards.map(function (c) { return c || "<div class='tc-ind tc-esq' aria-hidden='true'></div>"; }).join("");
    }
    var RAIZ_AG = raiz.querySelector("#tc-agora");
    function card(i, link, rot, val, det) { cards[i] = "<a class='tc-ind' href='" + link + "'><span class='r'>" + esc(rot) + "</span><span class='v'>" + val + "</span><span class='d'>" + det + "</span></a>"; pinta(); }
    function falha(i, link, rot) { card(i, link, rot, "—", "Dado indisponível no momento. Abra o painel."); }

    // 1 e 2: previsão de hoje (ECMWF) — maior máxima e maior chuva; lista de municípios para a busca
    (window.INEMA ? INEMA.dados("dados-previsao", "extremos.json") : json(CDN + "extremos.json")).then(function (j) {
      var m = j.modelos && j.modelos.ecmwf && j.modelos.ecmwf.municipios; if (!m) throw new Error("sem dados");
      var nomes = Object.keys(m).sort(function (a, b) { return a.localeCompare(b, "pt"); });
      raiz.querySelector("#tc-muns").innerHTML = nomes.map(function (n) { return "<option value='" + esc(n) + "'>"; }).join("");
      var tmx = null, chv = null, n50 = 0;
      nomes.forEach(function (n) {
        var x = m[n]; if (!x) return;
        if (x.max && x.max[0] != null && (!tmx || x.max[0] > tmx[1])) tmx = [n, x.max[0]];
        if (x.mm && x.mm[0] != null && (!chv || x.mm[0] > chv[1])) chv = [n, x.mm[0]];
        var s3 = (x.mm || []).slice(0, 3).reduce(function (a, b) { return a + (b || 0); }, 0); if (s3 >= 50) n50++;
      });
      var dia = (j.datas && j.datas[0]) ? j.datas[0].split("-").reverse().join("/") : "hoje";
      card(0, RAIZ + "/previsao-por-municipio" + (tmx ? "?municipio=" + encodeURIComponent(tmx[0]) : ""), "Calor previsto hoje", tmx ? tmx[1] + " °C" : "—", tmx ? "Maior máxima prevista em " + dia + ": " + esc(tmx[0]) + " (ECMWF)." : "");
      card(1, RAIZ + "/alertas", "Chuva prevista", chv && chv[1] >= 1 ? Math.round(chv[1]) + " mm" : "Pouca chuva", (chv && chv[1] >= 1 ? "Maior chuva prevista hoje: " + esc(chv[0]) + ". " : "") + (n50 ? n50 + " município(s) com 50 mm ou mais em 3 dias." : "Nenhum município com 50 mm ou mais em 3 dias."));
    }).catch(function () { falha(0, RAIZ + "/previsao-por-municipio", "Calor previsto hoje"); falha(1, RAIZ + "/alertas", "Chuva prevista"); });

    // 3: El Niño / La Niña
    (window.INEMA ? INEMA.dados("dados-enos", "enos.json") : json(CDN + "enos.json")).then(function (e) {
      var s = e.situacao || {}, w = (e.semanal || [])[e.semanal.length - 1] || [], oni = (e.oni || [])[e.oni.length - 1] || [];
      var fase = /El Ni/i.test(s.status || "") ? "El Niño" : /La Ni/i.test(s.status || "") ? "La Niña" : "Neutro";
      var ci = (e.campos_semanal || []).indexOf("anom_3.4"), n34 = ci >= 0 && w.length > ci ? w[ci] : null;
      card(2, RAIZ + "/oceanos-el-nino", "Oceano Pacífico", fase, (n34 != null ? "Niño 3.4: " + (n34 > 0 ? "+" : "") + String(n34).replace(".", ",") + " °C na semana de " + String(w[0]).split("-").reverse().join("/") + ". " : "") + (oni.length ? "ONI " + oni[0] + "/" + oni[1] + ": " + String(oni[2]).replace(".", ",") + "." : ""));
    }).catch(function () { falha(2, RAIZ + "/oceanos-el-nino", "Oceano Pacífico"); });

    // 4: tendência do próximo mês (NMME)
    Promise.all([(window.INEMA ? INEMA.dados("dados-clima", "clima/tendencia.json") : json(CDN + "clima/tendencia.json")), json(CDN + "clima/pesos.json")]).then(function (r) {
      var t = r[0], fr = (r[1].n || {}).frac || [], nx = ((t.grades || {}).n || {}).nx || 11;
      var H = (t.horizontes || []).filter(function (x) { return x.id === "m2"; })[0] || (t.horizontes || [])[0];
      var N = t.nmme && t.nmme.prate && t.nmme.prate[H.id]; if (!N) throw new Error("sem nmme");
      var cnt = { b: 0, n: 0, a: 0, s: 0 }, tot = 0;   // ponderado pela fração de cada célula dentro da Bahia
      (N.pb || []).forEach(function (pb, c) { var w = fr[c] || 0, pa = N.pa[c], pn = N.pn ? N.pn[c] : 100 - pb - pa; if (!w || pb == null || pa == null) return; tot += w; var mx = Math.max(pb, pn, pa); if (mx < 40) cnt.s += w; else if (mx === pb) cnt.b += w; else if (mx === pa) cnt.a += w; else cnt.n += w; });
      var dom = tot ? [["b", "com chuva abaixo do normal como cenário mais provável"], ["a", "com chuva acima do normal como cenário mais provável"], ["n", "com chuva perto do normal como cenário mais provável"], ["s", "sem tendência definida (nenhum cenário passa de 40%)"]].sort(function (x, y) { return cnt[y[0]] - cnt[x[0]]; })[0] : null;
      card(3, RAIZ + "/tendencia-climatica", "Chuva em " + (H.nome || "").replace(/ \(.*\)$/, "").toLowerCase(), dom ? Math.round(100 * cnt[dom[0]] / tot) + "% da Bahia" : "—", dom ? esc(dom[1]) + ", segundo o NMME. Veja mapas e confiabilidade no painel." : "");
    }).catch(function () { falha(3, RAIZ + "/tendencia-climatica", "Tendência climática"); });
  }

  function iniciar() {
    var raiz = document.getElementById("inema-tc");
    if (raiz) inicio(raiz); else barra();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar); else iniciar();
})();
