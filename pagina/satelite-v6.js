/* INEMA · Meteorologia — Satélite e Radar (página /inema/tempo-e-clima/satelite-e-radar). Carregado pela página do portal. Gerado a partir de satelite-inema.html. */
(function () { if (document.getElementById('inema-sat-css')) return; var s = document.createElement('style'); s.id = 'inema-sat-css'; s.textContent = "#inema-sat{--az:#0b4f8a;--az2:#e8f0f8;--tx:#1d2733;--tx2:#5b6773;--ln:#d7dee6;--bg:#fff;font-family:system-ui,-apple-system,\"Segoe UI\",Roboto,Arial,sans-serif;color:var(--tx);font-size:15px;line-height:1.4;max-width:1400px;margin:0 auto}\n#inema-sat *{box-sizing:border-box}\n#inema-sat h2{font-size:1.45rem;margin:0 0 .25rem;color:var(--az)}\n#inema-sat .is-nav{display:flex;flex-wrap:wrap;gap:.3rem 1rem;font-size:.85rem;margin:0 0 .8rem}\n#inema-sat .is-nav a{color:var(--az)}\n#inema-sat .is-nav b{color:var(--tx)}\n#inema-sat .is-status{padding:.8rem 1rem;border-radius:6px;background:var(--az2);margin:1rem 0}\n#inema-sat .is-rot{font-size:.78rem;font-weight:600;color:var(--tx2);text-transform:uppercase;letter-spacing:.03em;margin:.6rem 0 .25rem}\n#inema-sat .is-bts{display:flex;flex-wrap:wrap;gap:.35rem;align-items:center}\n#inema-sat .is-bts button{border:1px solid var(--ln);background:var(--bg);color:var(--tx);padding:.42rem .8rem;border-radius:999px;cursor:pointer;font:inherit;font-size:.88rem}\n#inema-sat .is-bts button[aria-pressed=true]{background:var(--az);border-color:var(--az);color:#fff}\n#inema-sat .is-bts.modo button[aria-pressed=true]{background:#2e6b4f;border-color:#2e6b4f}\n#inema-sat .is-bts.fonte button[aria-pressed=true]{background:#7a4b00;border-color:#7a4b00}\n#inema-sat .is-bts.passo button[aria-pressed=true]{background:#4b5563;border-color:#4b5563}\n#inema-sat .is-bts button:disabled{opacity:.4;cursor:not-allowed}\n#inema-sat .is-camadas{display:flex;flex-wrap:wrap;gap:.35rem}\n#inema-sat .is-camadas label{display:inline-flex;align-items:center;gap:.35rem;border:1px solid var(--ln);border-radius:999px;padding:.32rem .75rem;font-size:.86rem;cursor:pointer;background:var(--bg);user-select:none}\n#inema-sat .is-camadas label.on{border-color:var(--az);background:var(--az2)}\n#inema-sat .is-camadas label.off{opacity:.45;cursor:not-allowed}\n#inema-sat .is-camadas input{margin:0;accent-color:var(--az)}\n#inema-sat .is-camadas i{display:inline-block;width:14px;height:3px;border-radius:2px}\n#inema-sat figure{margin:.8rem 0 0;border:1px solid var(--ln);border-radius:8px;overflow:hidden;background:#111}\n#inema-sat figcaption{padding:.45rem .7rem;font-size:.85rem;background:#f3f6f9;color:var(--tx);border-bottom:1px solid var(--ln);display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.4rem .8rem}\n#inema-sat figcaption span{color:var(--tx2)}\n#inema-sat .is-cab-dir{display:flex;align-items:center;gap:.6rem;flex-wrap:wrap}\n#inema-sat button.is-max{border:1px solid var(--ln);background:#fff;color:var(--tx);border-radius:6px;padding:.3rem .6rem;font:inherit;font-size:.82rem;cursor:pointer;display:inline-flex;align-items:center;gap:.35rem}\n#inema-sat button.is-max:hover{background:var(--az2)}\n#inema-sat button.is-max svg{width:15px;height:15px}\n#inema-sat figure img{display:block;width:100%;height:auto}\n#inema-sat .is-desc{color:var(--tx2);font-size:.85rem;margin:.4rem 0 0}\n#inema-sat .is-palco{background:#000}\n#inema-sat .is-mosaico{position:relative;background:#000;line-height:0;max-width:1100px;margin:0 auto}\n#inema-sat .is-quadro{position:absolute;inset:0;display:grid}\n#inema-sat .is-quadro.oculto{visibility:hidden}\n#inema-sat .is-cel{position:relative;width:100%;height:100%;overflow:hidden}\n#inema-sat .is-cel img{position:absolute;inset:0;width:100%;height:100%;display:block}\n#inema-sat svg.is-grade{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible}\n#inema-sat .is-ref{pointer-events:none}\n#inema-sat svg.is-vetor{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}\n#inema-sat svg.is-base{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}\n#inema-sat svg.is-radar{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;opacity:.85}\n#inema-sat .is-leg-radar{display:flex;flex-wrap:wrap;align-items:center;gap:.3rem .7rem;font-size:.8rem;color:var(--tx2);margin-top:.5rem}\n#inema-sat .is-leg-radar .barra{width:220px;height:10px;border-radius:3px;border:1px solid var(--ln)}\n#inema-sat .is-leg-radar .escala{display:flex;flex-direction:column;gap:1px}\n#inema-sat .is-leg-radar .marcas{display:flex;justify-content:space-between;width:220px;font-size:.72rem}\n#inema-sat .is-leg-radar .fontes{flex-basis:100%;font-size:.75rem}\n#inema-sat svg.is-vetor path{fill:none;pointer-events:fill;vector-effect:non-scaling-stroke;stroke-linejoin:round}\n#inema-sat svg.is-vetor path.hl{stroke-width:3;stroke-opacity:1;fill:rgba(255,255,255,.08)}\n#inema-sat svg.is-vetor .l-barragens path{fill:rgba(59,130,246,.55)}\n#inema-sat svg.is-vetor .l-barragens circle{fill:#60a5fa;stroke:#fff;stroke-width:1;vector-effect:non-scaling-stroke;pointer-events:all}\n#inema-sat svg.is-vetor .l-barragens .hl{fill:#facc15;stroke:#fff}\n#inema-sat .is-etiq{position:absolute;z-index:6;background:rgba(15,23,32,.9);color:#fff;padding:.45rem .65rem;border-radius:8px;font-size:.82rem;line-height:1.45;pointer-events:none;max-width:320px;box-shadow:0 4px 14px rgba(0,0,0,.35)}\n#inema-sat .is-etiq[hidden]{display:none}\n#inema-sat .is-etiq i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:.35rem;vertical-align:-1px}\n#inema-sat .is-etiq span{color:#cbd5e1}\n#inema-sat .is-player{display:flex;flex-wrap:wrap;align-items:center;gap:.5rem .8rem;padding:.5rem .7rem;background:#f3f6f9;border-top:1px solid var(--ln);font-size:.85rem}\n#inema-sat .is-player[hidden]{display:none}\n#inema-sat .is-player button{border:1px solid var(--ln);background:#fff;border-radius:6px;padding:.3rem .55rem;cursor:pointer;font:inherit;font-size:.85rem;min-width:2.2rem}\n#inema-sat .is-player input[type=range]{flex:1;min-width:140px;accent-color:var(--az)}\n#inema-sat .is-player .vel{display:inline-flex;align-items:center;gap:.3rem;color:var(--tx2)}\n#inema-sat .is-player .vel input{flex:none;width:90px;min-width:0}\n#inema-sat .is-carga{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:rgba(0,0,0,.7);color:#fff;padding:.6rem 1rem;border-radius:8px;font-size:.9rem;line-height:1.3;z-index:5;text-align:center}\n#inema-sat .is-falta{padding:3rem 1rem;text-align:center;color:var(--tx2);background:#fff;line-height:1.4}\n#inema-sat .is-nota{color:var(--tx2);font-size:.8rem;margin-top:.8rem}\n#inema-sat .is-nota a{color:var(--az)}\n/* tela cheia */\n#inema-sat figure:fullscreen,#inema-sat figure.is-cheia{display:flex;flex-direction:column;border-radius:0;border:0;width:100vw;height:100vh;max-width:none}\n#inema-sat figure.is-cheia{position:fixed;inset:0;z-index:2147483000}\n#inema-sat figure:fullscreen .is-palco,#inema-sat figure.is-cheia .is-palco{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;overflow:hidden}\n#inema-sat figure:fullscreen #is-area,#inema-sat figure.is-cheia #is-area{width:100%;height:100%;display:flex;align-items:center;justify-content:center}\n#inema-sat figure:fullscreen .is-mosaico,#inema-sat figure.is-cheia .is-mosaico{max-width:none;max-height:none;height:auto;width:min(100vw,calc(100vh * var(--ar,1)))}\n#inema-sat figure:fullscreen #is-area \u003e a img,#inema-sat figure.is-cheia #is-area \u003e a img{max-height:100%;width:auto;max-width:100%;margin:0 auto}\n/* tela cheia: título e controles flutuam sobre a imagem e somem quando o mouse para */\n#inema-sat figure:fullscreen{position:relative}\n#inema-sat figure:fullscreen figcaption,#inema-sat figure.is-cheia figcaption{position:absolute;top:0;left:0;right:0;z-index:10;background:rgba(243,246,249,.9);transition:opacity .35s}\n#inema-sat figure:fullscreen .is-player,#inema-sat figure.is-cheia .is-player{position:absolute;bottom:0;left:0;right:0;z-index:10;background:rgba(243,246,249,.9);transition:opacity .35s}\n#inema-sat figure.is-ocioso figcaption,#inema-sat figure.is-ocioso .is-player{opacity:0;pointer-events:none}\n#inema-sat figure.is-ocioso .is-palco{cursor:none}\n/* logo do INEMA no canto inferior direito da imagem (oceano nos recortes da Bahia e do Nordeste) */\n#inema-sat .is-logo{position:absolute;right:1.6%;bottom:1.6%;width:14%;min-width:78px;max-width:170px;z-index:4;pointer-events:none;\n  background:rgba(255,255,255,.62);border-radius:8px;padding:.45% .7%;line-height:0;opacity:.82}\n#inema-sat .is-logo img{width:100%;height:auto;display:block}\n#inema-sat figure:fullscreen .is-logo,#inema-sat figure.is-cheia .is-logo{transition:bottom .35s}\n#inema-sat figure:fullscreen:not(.is-ocioso) .is-logo,#inema-sat figure.is-cheia:not(.is-ocioso) .is-logo{bottom:calc(1.6% + 46px)}\n@media (max-width:640px){#inema-sat .is-player .vel{display:none}}\n/* painel de controles em blocos */\n#inema-sat .is-sub{color:var(--tx2);font-size:.9rem;margin:0 0 .8rem}\n#inema-sat .is-painel{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.8rem}\n#inema-sat .is-grupo{border:1px solid var(--ln);border-radius:10px;padding:.55rem .8rem .7rem;background:#fbfcfd;min-width:0}\n#inema-sat .is-grupo h3{margin:0 0 .2rem;font-size:.95rem;color:var(--az);display:flex;align-items:center;justify-content:space-between;gap:.6rem}\n#inema-sat .is-grupo.desl .is-corpo{opacity:.45;pointer-events:none}\n#inema-sat .is-liga{display:inline-flex;align-items:center;gap:.4rem;font-size:.82rem;font-weight:600;color:var(--tx);cursor:pointer;user-select:none}\n#inema-sat .is-liga input{width:2.1rem;height:1.15rem;appearance:none;-webkit-appearance:none;background:#cbd5e1;border-radius:999px;position:relative;cursor:pointer;margin:0;transition:background .2s}\n#inema-sat .is-liga input::after{content:\"\";position:absolute;top:2px;left:2px;width:calc(1.15rem - 4px);height:calc(1.15rem - 4px);border-radius:50%;background:#fff;transition:left .2s}\n#inema-sat .is-liga input:checked{background:#2e6b4f}\n#inema-sat .is-liga input:checked::after{left:calc(100% - 1.15rem + 2px)}\n#inema-sat .is-bts.radar button[aria-pressed=true]{background:#7a1f5c;border-color:#7a1f5c}\n#inema-sat .is-desc-radar{color:var(--tx2);font-size:.8rem;margin:.35rem 0 0}\n@media (max-width:900px){#inema-sat .is-painel{grid-template-columns:minmax(0,1fr)}}\n/* zoom */\n#inema-sat .is-zoom{position:absolute;inset:0;transform-origin:0 0;will-change:transform}\n#inema-sat .is-mosaico{overflow:hidden;touch-action:none}\n#inema-sat .is-mosaico.sem-sat{background:#eceee8}\n#inema-sat .is-mosaico.zoom-on{cursor:grab}\n#inema-sat .is-mosaico.arrastando{cursor:grabbing}\n#inema-sat .is-zbt{position:absolute;left:10px;top:10px;z-index:7;display:flex;flex-direction:column;border-radius:8px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,.35);transition:opacity .35s}\n#inema-sat .is-zbt button{width:34px;height:32px;border:0;border-bottom:1px solid #d7dee6;background:rgba(255,255,255,.92);font:700 18px/1 system-ui,sans-serif;color:#1d2733;cursor:pointer;padding:0}\n#inema-sat .is-zbt button:last-child{border-bottom:0;font-size:13px}\n#inema-sat .is-zbt button:hover{background:#fff}\n#inema-sat .is-zbt button:disabled{opacity:.4;cursor:default}\n#inema-sat .is-znivel{position:absolute;left:52px;top:14px;z-index:7;background:rgba(15,23,32,.75);color:#fff;font-size:.75rem;padding:.15rem .45rem;border-radius:6px;pointer-events:none}\n#inema-sat .is-znivel[hidden]{display:none}\n#inema-sat figure.is-ocioso .is-zbt,#inema-sat figure.is-ocioso .is-znivel{opacity:0;pointer-events:none}\n#inema-sat figure:fullscreen .is-zbt,#inema-sat figure.is-cheia .is-zbt{top:56px}\n#inema-sat figure:fullscreen .is-znivel,#inema-sat figure.is-cheia .is-znivel{top:60px}\n/* celular: a imagem e a legenda logo abaixo do título; os controles (1.400 px de altura) vêm depois */\n@media (max-width:760px){#inema-sat{display:flex;flex-direction:column}#inema-sat > *{order:5}#inema-sat > h2,#inema-sat > .inema-tit,#inema-sat > .inema-cab,#inema-sat > .is-sub{order:0}#inema-sat > #is-fig{order:1}#inema-sat > #is-leg{order:2}#inema-sat > .is-painel{order:3}}"; document.head.appendChild(s); })();
/* INEMA · Meteorologia — Satélite GOES-19.
   Fontes: CPTEC/INPE — DISSM (satelite.cptec.inpe.br; imagens retangulares em latitude/longitude, recortadas pelo
   servidor de mapas maps.cptec.inpe.br) e NOAA/NESDIS/STAR (imagens prontas). Até 17/12/2026 usava os blocos do DSAT,
   que pararam em 16/12/2026 03:10 UTC.
   O site só permite carregar IMAGENS de fora (não dados): a hora da imagem mais recente do CPTEC é descoberta
   pedindo um recorte minúsculo e recuando de 10 em 10 minutos (arquivo inexistente: o servidor responde texto, não imagem).
   Camadas da Bahia: desenhadas por cima numa projeção linear (EPSG:4326), a mesma das imagens.
   A estrutura é montada por este script porque o editor do site apaga elementos vazios. */
(function () {
  var STAR = "https://cdn.star.nesdis.noaa.gov/GOES19/ABI/";
  var DADOS = "https://cdn.jsdelivr.net/gh/aldirioalmeida-cpu/previsao-municipios-ba@";
  var FONTES = [["cptec", "CPTEC/INPE"], ["noaa", "NOAA/STAR"]];
  var REC = {
    noaa: [["nsa", "Bahia e Norte/Nordeste"], ["ssa", "Sul da América do Sul"], ["fd", "Disco completo"]],
    // [id, nome, oeste, sul, leste, norte] — graus (as imagens do CPTEC cobrem 100°W–25°W e 56°S–12°N)
    cptec: [["ba", "Bahia", -47, -18.7, -37, -8.3], ["bal", "Bahia – tela larga", -51.5, -18.9, -32.5, -8.1], ["ne", "Nordeste e Bahia", -49, -18.9, -34, -1],
            ["nel", "Nordeste – tela larga", -56, -19, -27, -1], ["br", "Brasil", -75, -34.5, -33, 6], ["as", "América do Sul", -84, -55.5, -32, 12.5]]
  };
  var CANAIS = {
    noaa: [
      ["GEOCOLOR", "GeoColor", "Cor real de dia e infravermelho à noite. Visão geral, nevoeiro e nuvens baixas."],
      ["13", "Infravermelho (banda 13)", "Temperatura do topo das nuvens, dia e noite. Realça convecção profunda."],
      ["08", "Vapor d'água (banda 8)", "Umidade em altos níveis (~300 hPa): cavados, VCAN e jatos."],
      ["Sandwich", "Sanduíche", "Visível + infravermelho: topos convectivos e overshooting de dia."],
      ["AirMass", "Massa de ar", "Massas de ar quentes/frias e secas/úmidas; frentes e ciclogênese."]],
    // [id do produto no CPTEC, nome, descrição, pasta do arquivo] — "alta" = 2 km por pixel; "baixa" = 4 km
    cptec: [
      ["1222", "Infravermelho realçado", "Canal 13 (10,3 µm) em alta resolução (2 km), com realce de cores nos topos frios: azul, rosa e vermelho indicam nuvens de chuva forte. Dia e noite.", "ams_realcada_alta"],
      ["1223", "Infravermelho colorido", "Canal 13 em alta resolução (2 km), com o continente em verde, o oceano em azul e as nuvens em branco. Dia e noite.", "ams_col_alta"],
      ["1102", "Visível", "Canal 2 (0,64 µm) em alta resolução (2 km): nuvens baixas, nevoeiro e detalhes da superfície. Só de dia.", "ams_ret_ch02_alta"],
      ["1220", "Cor natural", "Composição colorida próxima das cores reais (2 km). Só de dia.", "ams_rgb_natcolor"],
      ["1208", "Vapor d'água 6,2 µm", "Vapor d'água em altos níveis: VCAN, cavados e jatos (4 km).", "ams_ret_ch08_baixa"],
      ["1209", "Vapor d'água 6,9 µm", "Vapor d'água em níveis médios-altos (4 km).", "ams_ret_ch09_baixa"]]
  };
  // camadas: [id, nome, tipo, cor] — "borda" = países e estados do CPTEC; "nomes"/"grade" = desenhadas aqui;
  // "raios" = GLM (muda com a hora); "vetor" = limites da Bahia
  var CAMADAS = [
    ["countries", "Países e estados", "borda", "#fff"],
    ["labels", "Nomes", "nomes", "#fff"],
    ["grid", "Latitude/longitude", "grade", "#cbd5e1"],
    ["glm", "Raios (GLM)", "raios", "#ffd60a"],
    ["regioes", "Regiões climáticas", "vetor", "#00e676", "main/mapas/regioes_ba.geojson", "Região climática"],
    ["rpga", "RPGAs", "vetor", "#38bdf8", "main/mapas/rpga_ba.geojson", "RPGA"],
    ["ti", "Territórios de Identidade", "vetor", "#ff9f43", "main/focos/ti_ba.geojson", "Território de Identidade"],
    ["mun", "Municípios", "vetor", "#e2e8f0", "main/extremos/municipios_ba.geojson", "Município"],
    ["barragens", "Barragens", "vetor", "#3b82f6", "main/mapas/barragens_ba.geojson", "Barragem"]
  ];
  var ORDEM_VETOR = ["mun", "ti", "rpga", "regioes", "barragens"];        // ordem de desenho (de baixo para cima)
  var ORDEM_ETIQ = ["barragens", "mun", "ti", "rpga", "regioes"];         // ordem na etiqueta (do menor para o maior)
  var LOGO = "<div class='is-logo'><img alt='INEMA' src='https://cdn.jsdelivr.net/gh/aldirioalmeida-cpu/previsao-municipios-ba@main/pagina/logo-inema.png'></div>";
  var raiz = document.getElementById("inema-sat");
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
  })("inema-sat", false);
  if (!raiz) return;
  var ICO_MAX = "<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2.2' stroke-linecap='round'><path d='M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'/></svg>";
  var ICO_MIN = "<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2.2' stroke-linecap='round'><path d='M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5'/></svg>";
  raiz.innerHTML =
    "<h2>Satélite e Radar</h2>" +
    "<p class='is-sub'>Imagens do satélite GOES-19 e dos radares meteorológicos que cobrem a Bahia, a cada 10 minutos, com as divisões do estado.</p>" +
    "<div class='is-painel'>" +
      "<div class='is-grupo' id='is-g-sat'><h3>Satélite <label class='is-liga'><input type='checkbox' id='is-sat-on'>mostrar</label></h3><div class='is-corpo'>" +
        "<div class='is-rot'>Fonte</div><div class='is-bts fonte' id='is-fonte'></div>" +
        "<div class='is-rot'>Canal</div><div class='is-bts' id='is-canal'></div><p class='is-desc' id='is-desc'></p></div></div>" +
      "<div class='is-grupo' id='is-g-rad'><h3>Radar <label class='is-liga'><input type='checkbox' id='is-rad-on'>mostrar</label></h3><div class='is-corpo'>" +
        "<div class='is-rot'>Produto</div><div class='is-bts radar' id='is-rprod'></div><p class='is-desc-radar' id='is-rdesc'></p></div></div>" +
      "<div class='is-grupo'><h3>Área e camadas</h3>" +
        "<div class='is-rot'>Recorte</div><div class='is-bts' id='is-setor'></div>" +
        "<div class='is-rot'>Camadas</div><div class='is-camadas' id='is-camadas'></div></div>" +
      "<div class='is-grupo'><h3>Exibição</h3>" +
        "<div class='is-bts modo' id='is-modo'></div>" +
        "<div id='is-passo-bloco'><div class='is-rot'>Intervalo entre imagens</div><div class='is-bts passo' id='is-passo'></div></div>" +
        "<p class='is-desc'>Zoom: role o mouse sobre a imagem, use os botões + e − ou o gesto de pinça; arraste para mover.</p></div>" +
    "</div>" +
    "<figure id='is-fig'><figcaption><b id='is-tit'></b><span class='is-cab-dir'><span id='is-hora'></span>" +
      "<button type='button' class='is-max' id='is-max' title='Maximizar a imagem (Esc para sair)'>" + ICO_MAX + "<span>Maximizar</span></button></span></figcaption>" +
      "<div class='is-palco'><div id='is-area'></div></div>" +
      "<div class='is-player' id='is-player' hidden><button type='button' id='is-play' title='Pausar / continuar'>❚❚</button>" +
      "<button type='button' id='is-ant' title='Imagem anterior'>◀</button><button type='button' id='is-prox' title='Próxima imagem'>▶</button>" +
      "<input type='range' id='is-barra' min='0' max='0' value='0' aria-label='Imagem da animação'>" +
      "<span class='vel'>velocidade <input type='range' id='is-vel' min='1' max='10' value='5' aria-label='Velocidade da animação'></span></div></figure>" +
    "<div id='is-leg'></div><p class='is-nota' id='is-nota'></p>" +
    "<p class='is-nota'><a href='https://satelite.cptec.inpe.br/home/' target='_blank' rel='noopener'>CPTEC/INPE — Divisão de Satélites e Sensores Ambientais (todas as imagens e produtos)</a></p>";

  var $ = function (id) { return document.getElementById(id); };
  var sel = { f: "cptec", s: { noaa: "nsa", cptec: "ba" }, c: { noaa: "GEOCOLOR", cptec: "1222" }, m: "atual", p: 10,
              sat: true, rad: true, rp: "cappi~cappi3km",
              cam: { countries: true, labels: true, grid: false, glm: false, regioes: false, ti: false, mun: false } };
  try {
    var g = JSON.parse(localStorage.getItem("inemaSatRadar2") || "{}");
    if (g.f) { for (var k in g) if (k !== "cam") sel[k] = g[k]; for (var k2 in g.cam || {}) sel.cam[k2] = g.cam[k2]; }
    if (g.cam && g.cam.radar && g.rad === undefined) sel.rad = true;   // versão anterior: radar era uma camada
    delete sel.cam.radar;
  } catch (e) {}
  function salva() { try { localStorage.setItem("inemaSatRadar2", JSON.stringify(sel)); } catch (e) {} }
  var geracao = 0, animTimer = null, horaCache = {}, vetores = {}, anim = null;

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function dois(n) { return ("0" + n).slice(-2); }
  function botoes(id, itens, atual, attr, desab) {
    $(id).innerHTML = itens.map(function (it) {
      return "<button type='button' data-" + attr + "='" + esc(it[0]) + "' aria-pressed='" + (String(it[0]) === String(atual)) + "'" +
        (desab && desab(it[0]) ? " disabled" : "") + ">" + esc(it[1]) + "</button>";
    }).join("");
  }
  function rotHora(t) {
    var l = new Date(t.getTime() - 3 * 36e5);
    return dois(t.getUTCDate()) + "/" + dois(t.getUTCMonth() + 1) + " " + dois(t.getUTCHours()) + ":" + dois(t.getUTCMinutes()) +
      " UTC (" + dois(l.getUTCHours()) + ":" + dois(l.getUTCMinutes()) + " na Bahia)";
  }

  // ---------- zoom (roda do mouse, arrastar, pinça, duplo clique e botões) — até 4×
  var ZMAX = 4, zoom = { s: 1, x: 0, y: 0, rec: null };
  var ZOOM_BTS = "<div class='is-zbt'><button type='button' data-z='mais' title='Aproximar'>+</button><button type='button' data-z='menos' title='Afastar'>−</button>" +
    "<button type='button' data-z='zero' title='Voltar ao tamanho original'>⟲</button></div><div class='is-znivel' id='is-znivel' hidden></div>";
  function mosaico() { return $("is-area").querySelector(".is-mosaico"); }
  function aplicaZoom() {
    var m = mosaico(); if (!m) return;
    var w = m.clientWidth, h = m.clientHeight;
    zoom.s = Math.min(ZMAX, Math.max(1, zoom.s));
    zoom.x = Math.min(0, Math.max(w - w * zoom.s, zoom.x)); zoom.y = Math.min(0, Math.max(h - h * zoom.s, zoom.y));
    var z = m.querySelector(".is-zoom"); if (z) z.style.transform = "translate(" + zoom.x.toFixed(1) + "px," + zoom.y.toFixed(1) + "px) scale(" + zoom.s.toFixed(3) + ")";
    m.classList.toggle("zoom-on", zoom.s > 1.001);
    var nv = $("is-znivel"); if (nv) { nv.hidden = zoom.s <= 1.001; nv.textContent = zoom.s.toFixed(1).replace(".", ",") + "×"; }
    var b = m.querySelectorAll(".is-zbt button"); if (b.length) { b[0].disabled = zoom.s >= ZMAX - .001; b[1].disabled = b[2].disabled = zoom.s <= 1.001; }
  }
  function zoomEm(novo, cx, cy) {   // muda a escala mantendo parado o ponto (cx, cy) do mosaico
    var m = mosaico(); if (!m) return;
    if (cx == null) { cx = m.clientWidth / 2; cy = m.clientHeight / 2; }
    novo = Math.min(ZMAX, Math.max(1, novo));
    var px = (cx - zoom.x) / zoom.s, py = (cy - zoom.y) / zoom.s;
    zoom.s = novo; zoom.x = cx - px * novo; zoom.y = cy - py * novo; aplicaZoom();
  }
  (function ligaZoom() {
    var area = $("is-area"), toques = {}, arr = null, pinca = null;
    function local(ev) { var r = mosaico().getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; }
    area.addEventListener("click", function (e) {
      var b = e.target.closest(".is-zbt button"); if (!b) return;
      var a = b.getAttribute("data-z");
      if (a === "mais") zoomEm(zoom.s * 1.5); else if (a === "menos") zoomEm(zoom.s / 1.5); else { zoom.s = 1; zoom.x = zoom.y = 0; aplicaZoom(); }
    });
    area.addEventListener("wheel", function (e) {
      if (!e.target.closest(".is-mosaico") || e.target.closest(".is-zbt")) return;
      e.preventDefault();
      var p = local(e); zoomEm(zoom.s * Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0018)), p[0], p[1]);
    }, { passive: false });
    area.addEventListener("dblclick", function (e) {
      if (!e.target.closest(".is-mosaico") || e.target.closest(".is-zbt")) return;
      var p = local(e); zoomEm(zoom.s >= ZMAX - .01 ? 1 : zoom.s * 2, p[0], p[1]);
    });
    area.addEventListener("pointerdown", function (e) {
      if (!e.target.closest(".is-mosaico") || e.target.closest(".is-zbt")) return;
      toques[e.pointerId] = local(e);
      var ids = Object.keys(toques);
      if (ids.length === 2) { var a = toques[ids[0]], b = toques[ids[1]]; pinca = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), s: zoom.s }; arr = null; }
      else if (zoom.s > 1.001) { arr = { x: e.clientX, y: e.clientY, zx: zoom.x, zy: zoom.y }; mosaico().classList.add("arrastando"); }
      try { area.setPointerCapture(e.pointerId); } catch (er) {}
    });
    area.addEventListener("pointermove", function (e) {
      if (!toques[e.pointerId]) return;
      toques[e.pointerId] = local(e);
      var ids = Object.keys(toques);
      if (pinca && ids.length === 2) {
        var a = toques[ids[0]], b = toques[ids[1]], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        zoomEm(pinca.s * d / pinca.d, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      } else if (arr) { zoom.x = arr.zx + e.clientX - arr.x; zoom.y = arr.zy + e.clientY - arr.y; aplicaZoom(); }
    });
    function solta(e) { delete toques[e.pointerId]; if (Object.keys(toques).length < 2) pinca = null; if (!Object.keys(toques).length) { arr = null; var m = mosaico(); if (m) m.classList.remove("arrastando"); } }
    area.addEventListener("pointerup", solta); area.addEventListener("pointercancel", solta);
    window.addEventListener("resize", aplicaZoom); document.addEventListener("fullscreenchange", function () { setTimeout(aplicaZoom, 50); });
  })();

  // ---------- projeção: as imagens do CPTEC são retangulares em latitude/longitude (EPSG:4326), então
  // longitude e latitude viram pixels por regra de três. Todas as sobreposições usam um quadro de FW px de largura.
  var FW = 1100;
  function dimR(r) { return [FW, Math.round(FW * (r[5] - r[3]) / (r[4] - r[2]))]; }
  function projeta(lon, lat, r) { var d = dimR(r); return [(lon - r[2]) / (r[4] - r[2]) * d[0], (r[5] - lat) / (r[5] - r[3]) * d[1]]; }
  function carregaVetor(id) {
    if (vetores[id]) return vetores[id];
    var cam = CAMADAS.filter(function (c) { return c[0] === id; })[0];
    vetores[id] = id === "mun" && window.INEMA ? INEMA.municipiosGeo() : fetch(DADOS + cam[4]).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
    return vetores[id];
  }
  function caminhoFeicao(ft, r) {   // um caminho SVG por feição (para identificar ao passar o mouse)
    var out = "", gm = ft.geometry; if (!gm) return "";
    var polys = gm.type === "Polygon" ? [gm.coordinates] : gm.type === "MultiPolygon" ? gm.coordinates : [];
    polys.forEach(function (poly) {
      poly.forEach(function (anel) {
        for (var i = 0; i < anel.length; i++) { var p = projeta(anel[i][0], anel[i][1], r); out += (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1); }
        out += "Z";
      });
    });
    return out;
  }
  // mapa de fundo quando o satélite está desligado: oceano, continente e divisas dos estados (IBGE)
  var BASE = { uf: "main/mapas/uf_br.geojson", oceano: "main/mapas/oceano.geojson" }, baseCache = {};
  function carregaBase(id) { return baseCache[id] || (baseCache[id] = fetch(DADOS + BASE[id]).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })); }
  function desenhaBase(r, minha) {
    if (sel.sat) return;
    var d = dimR(r), w = d[0], h = d[1];
    Promise.all([carregaBase("oceano"), carregaBase("uf")]).then(function (gs) {
      if (minha !== geracao) return;
      var z = $("is-area").querySelector(".is-mosaico .is-zoom"); if (!z || z.querySelector("svg.is-base")) return;
      var oc = gs[0].features.map(function (ft) { return caminhoFeicao(ft, r); }).join("");
      var uf = gs[1].features.map(function (ft) { return caminhoFeicao(ft, r); }).join("");
      z.insertAdjacentHTML("afterbegin", "<svg class='is-base' viewBox='0 0 " + w + " " + h + "' preserveAspectRatio='none' aria-hidden='true'>" +
        "<rect width='" + w + "' height='" + h + "' fill='#eceee8'/>" +
        "<path d='" + uf + "' fill='#f6f6f1' stroke='none'/>" +
        "<path d='" + oc + "' fill='#c4d8ea' stroke='#9db7cf' stroke-width='0.8' vector-effect='non-scaling-stroke'/>" +
        "<path d='" + uf + "' fill='none' stroke='#8a96a3' stroke-width='0.9' vector-effect='non-scaling-stroke' stroke-linejoin='round'/></svg>");
    }).catch(function () {});
  }
  function nomeFeicao(id, pr) {
    if (id === "rpga") return (pr.codigo ? pr.codigo + " – " : "") + pr.nome;
    if (id === "barragens") return pr.nome || "Barragem sem nome cadastrado";
    return pr.nome || pr.NOME || "";
  }
  function desenhaVetores(r, minha) {
    var area = $("is-area").querySelector(".is-mosaico"); if (!area) return;
    var velho = area.querySelector("svg.is-vetor"); if (velho) velho.remove();
    var etq = area.querySelector(".is-etiq"); if (etq) etq.remove();
    var ativos = CAMADAS.filter(function (c) { return c[2] === "vetor" && sel.cam[c[0]]; });
    if (!ativos.length) return;
    var d0 = dimR(r), w = d0[0], h = d0[1];
    Promise.all(ativos.map(function (c) { return carregaVetor(c[0]).then(function (gj) { return [c, gj]; }, function () { return [c, null]; }); })).then(function (lst) {
      if (minha !== geracao) return;
      var area2 = $("is-area").querySelector(".is-mosaico"); if (!area2) return;
      var s = "<svg class='is-vetor' viewBox='0 0 " + w + " " + h + "' preserveAspectRatio='none' aria-hidden='true'>";
      ORDEM_VETOR.forEach(function (id) {
        lst.forEach(function (it) {
          if (it[0][0] !== id || !it[1]) return;
          var larg = id === "mun" ? 0.6 : id === "ti" ? 1.1 : id === "rpga" ? 1.3 : id === "barragens" ? 0.8 : 1.7;
          s += "<g data-l='" + id + "' class='l-" + id + "' stroke='" + it[0][3] + "' stroke-width='" + larg + "' stroke-opacity='" + (id === "mun" ? .6 : .95) + "'>";
          var fz = Math.min(1.3, Math.max(.6, FW / (r[4] - r[2]) / 110));   // 1 no recorte da Bahia (110 px por grau)
          it[1].features.forEach(function (ft) {
            var pr = ft.properties || {}, nome = esc(nomeFeicao(id, pr)), d = caminhoFeicao(ft, r);
            if (d) s += "<path d='" + d + "' data-n='" + nome + "'/>";
            if (id === "barragens" && pr.c) {   // marcador: deixa ver e apontar até as represas pequenas
              var p = projeta(pr.c[0], pr.c[1], r);
              s += "<circle cx='" + p[0].toFixed(1) + "' cy='" + p[1].toFixed(1) + "' r='" + (2.6 * fz).toFixed(1) + "' data-n='" + nome + "'/>";
            }
          });
          s += "</g>";
        });
      });
      (area2.querySelector(".is-zoom") || area2).insertAdjacentHTML("beforeend", s + "</svg>");
      area2.insertAdjacentHTML("beforeend", "<div class='is-etiq' id='is-etiq' hidden></div>");
      ligaEtiqueta(area2);
    });
  }
  // ao passar o mouse (ou tocar), mostra o município, território, RPGA e região do ponto
  function ligaEtiqueta(area) {
    if (area.getAttribute("data-etiq")) return;
    area.setAttribute("data-etiq", "1");
    var ultimo = [];
    function mostra(ev) {
      var et = $("is-etiq"); if (!et) return;
      var pt = ev.touches ? ev.touches[0] : ev, achados = {};
      ultimo.forEach(function (p) { p.classList.remove("hl"); }); ultimo = [];
      document.elementsFromPoint(pt.clientX, pt.clientY).forEach(function (el) {
        if ((el.tagName !== "path" && el.tagName !== "circle") || !el.getAttribute("data-n")) return;
        var id = el.parentNode.getAttribute("data-l");
        if (!achados[id]) { achados[id] = el.getAttribute("data-n"); el.classList.add("hl"); ultimo.push(el); }
      });
      var linhas = ORDEM_ETIQ.filter(function (id) { return achados[id]; }).map(function (id) {
        var c = CAMADAS.filter(function (x) { return x[0] === id; })[0];
        return "<div><i style='background:" + c[3] + "'></i><span>" + esc(c[5]) + ":</span> <b>" + esc(achados[id]) + "</b></div>";
      });
      if (!linhas.length) { et.hidden = true; return; }
      et.innerHTML = linhas.join(""); et.hidden = false;
      var caixa = area.getBoundingClientRect(), x = pt.clientX - caixa.left, y = pt.clientY - caixa.top;
      var dir = x > caixa.width * 0.6, baixo = y < 70;
      et.style.left = (dir ? "auto" : (x + 14) + "px"); et.style.right = (dir ? (caixa.width - x + 14) + "px" : "auto");
      et.style.top = (baixo ? y + 16 : y - 12) + "px"; et.style.transform = baixo ? "none" : "translateY(-100%)";
    }
    function some() { var et = $("is-etiq"); if (et) et.hidden = true; ultimo.forEach(function (p) { p.classList.remove("hl"); }); ultimo = []; }
    area.addEventListener("mousemove", mostra);
    area.addEventListener("mouseleave", some);
    area.addEventListener("touchstart", mostra, { passive: true });
  }

  // ---------- CPTEC/INPE (DISSM): uma imagem por quadro, recortada pelo servidor de mapas do CPTEC
  // Os arquivos ficam em /oper/share/goes/goes19/goes19_web/<pasta>/AAAA/MM/S1116<produto>_AAAAMMDDhhmm.jpg (um a cada 10 min,
  // guardados por mais de um dia); o servidor de mapas recorta a área pedida (mapext, em graus) no tamanho pedido (mapsize).
  var MS = "https://maps.cptec.inpe.br/mapserv?map=/oper/share/webdsa/webservice/anima_cpt.map&mode=map&srs=epsg4326";
  var GLM = ["2305", "Raios (GLM)", "", "glm_densidade_grupos", true];   // densidade de grupos de raios, PNG transparente
  function hora12(t) { return t.getUTCFullYear() + dois(t.getUTCMonth() + 1) + dois(t.getUTCDate()) + dois(t.getUTCHours()) + dois(t.getUTCMinutes()); }
  function arquivo(c, t) {
    return "/oper/share/" + (c[4] ? "raio/goes19/dg_eletrica/" : "goes/goes19/goes19_web/") + c[3] + "/" + t.getUTCFullYear() + "/" + dois(t.getUTCMonth() + 1) +
      "/S1116" + c[0] + "_" + hora12(t) + (c[4] ? ".png" : ".jpg");
  }
  function extensao(r) { return r[2] + "+" + r[3] + "+" + r[4] + "+" + r[5]; }
  function imagem(c, t, r, w) {   // c = canal (ou GLM); w = largura pedida em pixels
    var h = Math.max(1, Math.round(w * (r[5] - r[3]) / (r[4] - r[2])));
    return MS + "&mapsize=" + w + "+" + h + "&mapext=" + extensao(r) + "&layers=%20img_" + c[0] + "%20&img_" + c[0] + "=" + arquivo(c, t) +
      (c[4] ? "&map_imagetype=png&map.transparent=on" : "");
  }
  function bordas(r) {   // países e estados do próprio CPTEC, em PNG transparente
    var d = dimR(r);
    return MS + "&mapsize=" + d[0] + "+" + d[1] + "&mapext=" + extensao(r) + "&layers=estados%20paises_branco&map_imagetype=png&map.transparent=on";
  }
  // tamanho pedido ao servidor: na imagem única, ~1,5× a resolução de 2 km no recorte da Bahia (para o zoom);
  // na animação, menor (são até 37 imagens)
  function largura(r, anima) { return anima ? 900 : Math.min(1600, Math.max(1100, Math.round((r[4] - r[2]) * 75))); }
  function canalCptec() { return CANAIS.cptec.filter(function (x) { return x[0] === sel.c.cptec; })[0] || CANAIS.cptec[0]; }
  // Procura a imagem mais recente: de 10 em 10 min nas últimas 2 h; depois, de 30 em 30 min até 12 h atrás,
  // refinando de 10 em 10 quando acha. Para testar se existe, pede um recorte de 8 px (o servidor responde texto se não houver arquivo).
  // O visível e a cor natural costumam sair 10–20 min depois do infravermelho.
  function acharHora(c, r, cb) {
    var chave = c[0] + r[0];
    if (horaCache[chave] && Date.now() - horaCache[chave].quando < 5 * 6e4) return cb(horaCache[chave].t);
    var base = new Date(Math.floor(Date.now() / 6e5) * 6e5);
    var lista = [], i;
    for (i = 1; i <= 12; i++) lista.push(i * 10);          // minutos atrás
    for (i = 150; i <= 720; i += 30) lista.push(i);
    function existe(min, sim, nao) { var im = new Image(); im.onload = sim; im.onerror = nao; im.src = imagem(c, new Date(base.getTime() - min * 6e4), r, 8); }
    function achou(min) { var t = new Date(base.getTime() - min * 6e4); horaCache[chave] = { t: t, quando: Date.now() }; cb(t); }
    var k = 0;
    (function tenta() {
      if (k >= lista.length) return cb(null);
      var min = lista[k];
      existe(min, function () {
        if (min <= 120) return achou(min);
        // achou no passo de 30 min: as duas horas mais novas (min-20, min-10) ainda não foram testadas
        existe(min - 20, function () { achou(min - 20); }, function () { existe(min - 10, function () { achou(min - 10); }, function () { achou(min); }); });
      }, function () { k++; tenta(); });
    })();
  }
  // atraso do satélite (ms) e deslocamento do radar: com o satélite atrasado, o radar continua mostrando a chuva atual
  var desvioRadar = 0;
  function atrasoTxt(ms) { var m = Math.round(ms / 6e4), h = Math.floor(m / 60); return (h ? h + " h" + (m % 60 ? " " + (m % 60) + " min" : "") : m + " min"); }
  var GRADE1 = "grid-template-columns:1fr;grid-template-rows:1fr";
  function quadro(c, t, r, oculto, k, w) {
    return "<div class='is-quadro" + (oculto ? " oculto" : "") + "' data-k='" + k + "' style='" + GRADE1 + "'><div class='is-cel'>" +
      (sel.sat ? "<img alt='' class='base' src='" + imagem(c, t, r, w) + "'>" : "") +
      (sel.cam.glm ? "<img alt='' class='raios' src='" + imagem(GLM, t, r, w) + "' onerror=\"this.style.display='none'\">" : "") + "</div>" +
      (sel.rad ? radarSvg(new Date(t.getTime() + desvioRadar), r) : "") + "</div>";
  }
  // ---------- radares meteorológicos (Nowcasting CPTEC/INPE): refletividade CAPPI 3 km, a cada 10 min
  // Cada imagem cobre um retângulo de latitude/longitude; é encaixada na projeção do satélite pelos cantos.
  var NOWCAST = "https://nowcasting.cptec.inpe.br/api/v1/paths/frames/radar/";
  var RADARES = [   // [radar, nome, lat sul, lat norte, lon oeste, lon leste]
    ["cemaden~saofrancisco", "São Francisco (MG) – CEMADEN", -18.24, -13.74, -47.01, -42.33],
    ["decea~gama", "Gama (DF) – DECEA", -18.21, -13.71, -50.37, -45.66],
    ["cemaden~santatereza", "Santa Teresa (ES) – CEMADEN", -22.22, -17.72, -42.94, -38.16],
    ["cemaden~maceio", "Maceió – CEMADEN", -11.79, -7.29, -38.04, -33.48],
    ["cemaden~petrolina", "Petrolina – CEMADEN", -11.6040, -7.1087, -42.8416, -38.2817],
    ["cemaden~salvador", "Salvador – CEMADEN", -15.1355, -10.6403, -40.6184, -36.0027]
  ];
  // produtos dos radares: [caminho, nome, descrição, unidade, legenda "valor|cor ..."]
  var RPRODUTOS = [
    ["cappi~cappi3km", "Chuva agora (refletividade)", "Refletividade a 3 km de altura (CAPPI): quanto mais forte a cor, mais intensa a chuva. Acima de 45 dBZ: chuva muito forte; acima de 55 dBZ, possível granizo.", "dBZ",
      "5|#c6cccc 10|#00f3f8 15|#006cbc 20|#23ff00 25|#00b400 30|#007600 35|#ffff00 40|#ffc900 45|#ff9c00 50|#f30000 55|#b70000 60|#7b0000 65|#dd22b8 70|#a522dd"],
    ["chuva~chuva24h", "Chuva 24 h", "Chuva acumulada nas últimas 24 horas estimada pelo radar (mm). Estimativa: pode diferir dos pluviômetros.", "mm",
      "1|#ffffff 5|#adadff 10|#8f8fff 15|#6666ff 20|#3d3dff 30|#079e2c 40|#50c90b 50|#b7e904 60|#ffe000 70|#ffad00 80|#ff7a00 90|#ff1400 100|#810000 120|#ffbbff 140|#ff86ff 160|#ff50ff 180|#bb00bb 200|#500050"],
    ["chuva~chuva48h", "Chuva 48 h", "Chuva acumulada nas últimas 48 horas estimada pelo radar (mm).", "mm",
      "1|#ffffff 5|#adadff 10|#8f8fff 15|#6666ff 20|#3d3dff 30|#079e2c 40|#50c90b 50|#b7e904 60|#ffe000 70|#ffad00 80|#ff7a00 90|#ff1400 100|#810000 120|#ffbbff 140|#ff86ff 160|#ff50ff 180|#bb00bb 200|#500050"],
    ["chuva~chuva72h", "Chuva 72 h", "Chuva acumulada nas últimas 72 horas estimada pelo radar (mm).", "mm",
      "1|#ffffff 5|#adadff 10|#8f8fff 15|#6666ff 20|#3d3dff 30|#079e2c 40|#50c90b 50|#b7e904 60|#ffe000 70|#ffad00 80|#ff7a00 90|#ff1400 100|#810000 120|#ffbbff 140|#ff86ff 160|#ff50ff 180|#bb00bb 200|#500050"],
    ["echotop~echotop35dbz", "Altura da chuva forte", "Altura máxima do eco de 35 dBZ (km): torres altas indicam tempestades mais intensas.", "km",
      "1|#190cf3 2|#505df7 3|#6fe9b3 4|#50aa28 5|#73c31d 6|#f9fe29 7|#e3c221 8|#ca601a 9|#bd0317 10|#71023c 11|#2c045e"],
    ["agua_liquida~vil", "Água na nuvem (VIL)", "Líquido integrado verticalmente (mm): valores altos indicam tempestades fortes e risco de granizo.", "mm",
      "1|#00bfff 2|#00b2ee 3|#009acd 4|#00688b 5|#00ff7f 6|#00d266 7|#00b955 8|#008b45 9|#ffff00 10|#cdcd00 11|#d7b400 12|#c88700 13|#e13c00 14|#960000 15|#bf3eff 16|#b23aee 17|#9a32cd 18|#68228b"],
    ["echotop~waldvogel", "Granizo (Waldvogel)", "Indicador de granizo pelo método de Waldvogel: diferença entre a altura do eco de 45 dBZ e a do nível de congelamento. Quanto maior, mais provável o granizo.", "",
      "1|#99f0b2 2|#53bd9f 3|#32a696 4|#3296b4 5|#05508c 6|#0a1f96 7|#2c0246 8|#642c5a"],
    ["ppi~ppivr", "Vento Doppler", "Velocidade radial (m/s) na 1ª elevação: verde = vento se aproximando do radar, vermelho = se afastando. Útil para rajadas e rotação.", "m/s",
      "-50|#299b29 -40|#56b056 -30|#83c583 -20|#b0dab0 -10|#ddefdd 0|#faf4f4 10|#e5c7c7 20|#d09a9a 30|#bb6d6d 40|#a64040 50|#9b2929"]
  ];
  function rprod() { return RPRODUTOS.filter(function (p) { return p[0] === sel.rp; })[0] || RPRODUTOS[0]; }
  function horaRadar(t) { return t.getUTCFullYear() + dois(t.getUTCMonth() + 1) + dois(t.getUTCDate()) + dois(t.getUTCHours()) + dois(t.getUTCMinutes()); }
  function radarSvg(t, r) {
    var d = dimR(r), w = d[0], h = d[1], s = "", p = rprod()[0];
    RADARES.forEach(function (rd) {
      var nw = projeta(rd[4], rd[3], r), ne = projeta(rd[5], rd[3], r), sw = projeta(rd[4], rd[2], r);
      var m = [ne[0] - nw[0], ne[1] - nw[1], sw[0] - nw[0], sw[1] - nw[1], nw[0], nw[1]].map(function (v) { return v.toFixed(2); }).join(" ");
      // radar sem imagem: em vez de sumir (e parecer "sem chuva"), mostra a área do radar hachurada em cinza e o nome
      // dele entra na lista "sem imagem" da legenda
      s += "<image href='" + NOWCAST + rd[0] + "~" + p + "/" + horaRadar(t) + "/full' x='0' y='0' width='1' height='1' preserveAspectRatio='none' transform='matrix(" + m + ")'" +
        " onload=\"window.__isRadar&&__isRadar('" + rd[0] + "',1)\" onerror=\"this.style.display='none';this.nextSibling.style.display='';window.__isRadar&&__isRadar('" + rd[0] + "',0)\"><title>Radar " + esc(rd[1]) + "</title></image>" +
        "<rect x='0' y='0' width='1' height='1' transform='matrix(" + m + ")' fill='url(#is-rd-hach)' stroke='#6b7580' stroke-width='1.5' stroke-dasharray='6 4' vector-effect='non-scaling-stroke' style='display:none'><title>Radar " + esc(rd[1]) + ": sem imagem neste horário</title></rect>";
    });
    return "<svg class='is-radar' viewBox='0 0 " + w + " " + h + "' preserveAspectRatio='none' aria-hidden='true'>" +
      "<defs><pattern id='is-rd-hach' width='10' height='10' patternUnits='userSpaceOnUse' patternTransform='rotate(45)'><rect width='10' height='10' fill='rgba(120,130,140,.12)'/><line x1='0' y1='0' x2='0' y2='10' stroke='rgba(90,100,110,.45)' stroke-width='3'/></pattern></defs>" + s + "</svg>";
  }
  // radares sem imagem no quadro mais recente que tentou carregar
  var RADAR_FALTA = {};
  window.__isRadar = function (id, ok) {
    if (ok) delete RADAR_FALTA[id]; else RADAR_FALTA[id] = 1;
    var el = document.getElementById("is-rfalta"); if (!el) return;
    el.textContent = textoFalta();
  };
  function textoFalta() {
    var nomes = RADARES.filter(function (rd) { return RADAR_FALTA[rd[0]]; }).map(function (rd) { return rd[1].replace(/ – .*$/, ""); });
    return nomes.length ? "Sem imagem agora (área hachurada): " + nomes.join(", ") + ". Isso não significa ausência de chuva." : "";
  }
  function legendaRadar() {
    var p = rprod(), itens = p[4].split(" ").map(function (x) { return x.split("|"); }), n = itens.length;
    var marcas = [0, Math.round((n - 1) / 3), Math.round(2 * (n - 1) / 3), n - 1].map(function (i) { return "<span>" + itens[i][0] + (i === n - 1 ? "+" : "") + "</span>"; }).join("");
    return "<div class='is-leg-radar'><span>Radar · " + esc(p[1]) + (p[3] ? " (" + p[3] + ")" : "") + "</span><div class='escala'><div class='barra' style='background:linear-gradient(90deg," +
      itens.map(function (x) { return x[1]; }).join(",") + ")'></div><div class='marcas'>" + marcas + "</div></div>" +
      "<span class='fontes'>Radares CEMADEN e DECEA via Nowcasting CPTEC/INPE: Salvador, Petrolina, Maceió, São Francisco (MG), Santa Teresa (ES) e Gama (DF). Os radares guardam cerca de 3 horas de imagens.</span><span class='fontes' id='is-rfalta' role='status' style='color:#8a1c12'>" + esc(textoFalta()) + "</span></div>";
  }
  // cidades para a camada "Nomes": [nome, longitude, latitude, 1 = capital (sempre) | 2 = Bahia (só nos recortes regionais)]
  var CIDADES = [
    ["Salvador", -38.50, -12.97, 1], ["Aracaju", -37.07, -10.91, 1], ["Maceió", -35.73, -9.67, 1], ["Recife", -34.88, -8.05, 1], ["João Pessoa", -34.86, -7.12, 1],
    ["Natal", -35.21, -5.79, 1], ["Fortaleza", -38.54, -3.72, 1], ["Teresina", -42.80, -5.09, 1], ["São Luís", -44.30, -2.53, 1], ["Palmas", -48.33, -10.18, 1],
    ["Brasília", -47.88, -15.79, 1], ["Goiânia", -49.25, -16.68, 1], ["Belo Horizonte", -43.94, -19.92, 1], ["Vitória", -40.31, -20.32, 1], ["Belém", -48.50, -1.46, 1],
    ["Manaus", -60.02, -3.12, 1], ["Rio de Janeiro", -43.20, -22.91, 1], ["São Paulo", -46.63, -23.55, 1], ["Curitiba", -49.27, -25.43, 1], ["Florianópolis", -48.55, -27.60, 1],
    ["Porto Alegre", -51.23, -30.03, 1], ["Campo Grande", -54.62, -20.47, 1], ["Cuiabá", -56.10, -15.60, 1], ["Porto Velho", -63.90, -8.76, 1], ["Rio Branco", -67.81, -9.97, 1],
    ["Boa Vista", -60.67, 2.82, 1], ["Macapá", -51.07, 0.03, 1],
    ["Feira de Santana", -38.97, -12.27, 2], ["Vitória da Conquista", -40.84, -14.86, 2], ["Juazeiro", -40.50, -9.43, 2], ["Barreiras", -45.00, -12.15, 2],
    ["Ilhéus", -39.05, -14.79, 2], ["Teixeira de Freitas", -39.74, -17.54, 2], ["Irecê", -41.86, -11.30, 2], ["Bom Jesus da Lapa", -43.42, -13.25, 2],
    ["Paulo Afonso", -38.21, -9.41, 2], ["Jequié", -40.08, -13.86, 2], ["Guanambi", -42.78, -14.22, 2], ["Porto Seguro", -39.06, -16.45, 2],
    ["Senhor do Bonfim", -40.19, -10.46, 2], ["Santa Maria da Vitória", -44.20, -13.39, 2], ["Itaberaba", -40.31, -12.53, 2]
  ];
  function referencias(r) {   // camadas fixas (não mudam com a hora): uma vez só, por cima das imagens
    var h = "", d = dimR(r), larg = r[4] - r[2];
    // países e estados do CPTEC; sem satélite, as divisas vêm do mapa de fundo (as linhas brancas sumiriam no fundo claro)
    if (sel.cam.countries && sel.sat) h += "<div class='is-quadro is-ref' style='" + GRADE1 + "'><div class='is-cel'><img alt='' src='" + bordas(r) + "'></div></div>";
    if (!sel.cam.grid && !sel.cam.labels) return h;
    var s = "<svg class='is-grade' viewBox='0 0 " + d[0] + " " + d[1] + "' preserveAspectRatio='none' aria-hidden='true'>", fs = 13;
    var halo = sel.sat ? "#0f1720" : "#fff", tinta = sel.sat ? "#fff" : "#1d2733";
    if (sel.cam.grid) {
      var passo = larg <= 12 ? 2 : larg <= 30 ? 5 : 10, g = "", t = "", v;
      for (v = Math.ceil(r[2] / passo) * passo; v <= r[4]; v += passo) {
        var x = projeta(v, 0, r)[0].toFixed(1);
        g += "M" + x + " 0V" + d[1];
        t += "<text x='" + (+x + 3) + "' y='" + (d[1] - 5) + "'>" + Math.abs(v) + "°" + (v < 0 ? "O" : v > 0 ? "L" : "") + "</text>";
      }
      for (v = Math.ceil(r[3] / passo) * passo; v <= r[5]; v += passo) {
        var y = projeta(0, v, r)[1].toFixed(1);
        g += "M0 " + y + "H" + d[0];
        t += "<text x='4' y='" + (+y - 4) + "'>" + Math.abs(v) + "°" + (v < 0 ? "S" : v > 0 ? "N" : "") + "</text>";
      }
      s += "<path d='" + g + "' fill='none' stroke='" + (sel.sat ? "#cbd5e1" : "#64748b") + "' stroke-opacity='.55' stroke-width='.8' stroke-dasharray='4 4' vector-effect='non-scaling-stroke'/>" +
        "<g font-size='" + (fs - 2) + "' fill='" + tinta + "' stroke='" + halo + "' stroke-width='3' paint-order='stroke' font-family='system-ui,sans-serif'>" + t + "</g>";
    }
    if (sel.cam.labels) {
      s += "<g font-size='" + fs + "' fill='" + tinta + "' stroke='" + halo + "' stroke-width='3' paint-order='stroke' stroke-linejoin='round' font-family='system-ui,sans-serif'>";
      CIDADES.forEach(function (c) {
        if (c[3] === 2 && larg > 30) return;
        if (c[1] < r[2] || c[1] > r[4] || c[2] < r[3] || c[2] > r[5]) return;
        var p = projeta(c[1], c[2], r), dir = p[0] > d[0] - 150;
        s += "<circle cx='" + p[0].toFixed(1) + "' cy='" + p[1].toFixed(1) + "' r='" + (c[3] === 1 ? 3 : 2.3) + "' stroke-width='1.2'/>" +
          "<text x='" + (p[0] + (dir ? -6 : 6)).toFixed(1) + "' y='" + (p[1] + 4).toFixed(1) + "'" + (dir ? " text-anchor='end'" : "") + (c[3] === 1 ? " font-weight='600'" : "") + ">" + esc(c[0]) + "</text>";
      });
      s += "</g>";
    }
    return h + s + "</svg>";
  }
  function paraAnim() { if (animTimer) { clearTimeout(animTimer); animTimer = null; } anim = null; $("is-player").hidden = true; }
  function mostraCptec(minha) {
    var r = REC.cptec.filter(function (x) { return x[0] === sel.s.cptec; })[0] || REC.cptec[0];
    var prod = canalCptec(), dr = dimR(r);
    $("is-area").innerHTML = "<div class='is-falta'>Procurando a imagem mais recente do CPTEC…</div>";
    acharHora(prod, r, function (t) {
      if (minha !== geracao) return;
      if (!t) { $("is-area").innerHTML = "<div class='is-falta'>Imagens do CPTEC indisponíveis no momento (nada nas últimas 12 horas). Tente a fonte NOAA.</div>"; return; }
      var atraso = Date.now() - t.getTime();
      desvioRadar = atraso > 75 * 6e4 ? Math.floor((atraso - 15 * 6e4) / 6e5) * 6e5 : 0;   // radar: hora atual, menos ~15 min de processamento
      var aviso = desvioRadar ? " · o CPTEC está com atraso de " + atrasoTxt(atraso) + " no satélite" + (sel.rad ? "; o radar mostra " + rotHora(new Date(t.getTime() + desvioRadar)).replace(/^\S+ /, "") : "") : "";
      var proporcao = "aspect-ratio:" + dr[0] + "/" + dr[1] + ";--ar:" + (dr[0] / dr[1]).toFixed(4);
      var abre = "<div class='is-mosaico" + (sel.sat ? "" : " sem-sat") + "' style='" + proporcao + "'><div class='is-zoom'>";
      var fecha = "</div>" + LOGO + ZOOM_BTS + "</div>";
      if (zoom.rec !== r[0]) { zoom.s = 1; zoom.x = 0; zoom.y = 0; zoom.rec = r[0]; }
      if (sel.m === "atual") {
        $("is-area").innerHTML = abre + quadro(prod, t, r, false, 0, largura(r)) + referencias(r) + fecha;
        $("is-hora").textContent = rotHora(t) + aviso;
        aplicaZoom();
        desenhaBase(r, minha);
        desenhaVetores(r, minha);
        return;
      }
      // animação: últimas 3 ou 6 h, de 10, 20 ou 30 em 30 min
      var horas = sel.m === "a6" ? 6 : 3, passo = sel.p, n = horas * 60 / passo + 1, quadros = [];
      for (var i = n - 1; i >= 0; i--) quadros.push(new Date(t.getTime() - i * passo * 6e4));
      var h = abre;
      quadros.forEach(function (q, k) { h += quadro(prod, q, r, k !== quadros.length - 1, k, largura(r, true)); });
      h += referencias(r) + "</div>" + LOGO + ZOOM_BTS + "<div class='is-carga' id='is-carga'>Carregando as imagens… 0/" + n + "</div></div>";
      $("is-area").innerHTML = h;
      aplicaZoom();
      desenhaBase(r, minha);
      desenhaVetores(r, minha);
      var els = [].slice.call($("is-area").querySelectorAll(".is-quadro:not(.is-ref)")), ok = [], prontos = 0;
      els.forEach(function (el, k) {
        // com o satélite desligado, o quadro espera as imagens do radar (as que existirem)
        var imgs = el.querySelectorAll(sel.sat ? "img.base" : "svg.is-radar image"), faltam = imgs.length, falhou = false;
        if (!faltam) { faltam = 1; setTimeout(function () { fim(); }, 0); }
        var fim = function () {
          if (--faltam > 0) return;
          prontos++; if (!falhou) ok[k] = true;
          if (minha !== geracao) return;
          var c = $("is-carga"); if (c) c.textContent = "Carregando as imagens… " + prontos + "/" + n;
          if (prontos === n) inicia();
        };
        var bons = 0;
        [].forEach.call(imgs, function (im) {
          if (im.complete && im.naturalWidth) { bons++; return fim(); }
          im.addEventListener("load", function () { bons++; fim(); });
          im.addEventListener("error", function () { if (sel.sat) falhou = true; fim(); });
        });
        if (!sel.sat && imgs.length) { var fim0 = fim; fim = function () { if (faltam === 1 && !bons) falhou = true; fim0(); }; }   // só radar: vale se algum radar respondeu
      });
      function inicia() {
        var c = $("is-carga"); if (c) c.remove();
        var lista = []; els.forEach(function (el, k) { if (ok[k]) lista.push(k); else el.remove(); });
        if (!lista.length) { $("is-area").innerHTML = "<div class='is-falta'>Não foi possível carregar a animação agora.</div>"; return; }
        anim = { els: els, quadros: quadros, lista: lista, i: lista.length - 1, tocando: true };
        $("is-player").hidden = false; $("is-barra").max = lista.length - 1; mostraQuadro(lista.length - 1);
        $("is-play").textContent = "❚❚";
        agenda();
      }
    });
  }
  function mostraQuadro(i) {
    if (!anim) return;
    var a = anim; a.els[a.lista[a.i]].classList.add("oculto");
    a.i = (i + a.lista.length) % a.lista.length;
    a.els[a.lista[a.i]].classList.remove("oculto");
    $("is-barra").value = a.i;
    $("is-hora").textContent = (a.i + 1) + "/" + a.lista.length + " · " + rotHora(a.quadros[a.lista[a.i]]) + (desvioRadar ? " · satélite com atraso do CPTEC; radar " + atrasoTxt(desvioRadar) + " depois" : "");
  }
  function agenda() {
    if (animTimer) clearTimeout(animTimer);
    if (!anim || !anim.tocando) return;
    var v = +$("is-vel").value, ms = Math.round(1400 / v);   // velocidade 1 a 10
    animTimer = setTimeout(function () { mostraQuadro(anim.i + 1); agenda(); }, anim.i === anim.lista.length - 1 ? ms * 3 : ms);
  }
  $("is-play").onclick = function () { if (!anim) return; anim.tocando = !anim.tocando; this.textContent = anim.tocando ? "❚❚" : "▶"; agenda(); };
  $("is-ant").onclick = function () { if (!anim) return; anim.tocando = false; $("is-play").textContent = "▶"; mostraQuadro(anim.i - 1); };
  $("is-prox").onclick = function () { if (!anim) return; anim.tocando = false; $("is-play").textContent = "▶"; mostraQuadro(anim.i + 1); };
  $("is-barra").oninput = function () { if (!anim) return; anim.tocando = false; $("is-play").textContent = "▶"; mostraQuadro(+this.value); };
  $("is-vel").oninput = function () { agenda(); };

  // ---------- NOAA STAR: imagens prontas
  function mostraNoaa() {
    var s = sel.s.noaa, c = sel.c.noaa, t = Math.floor(Date.now() / 6e5), u;
    if (s === "fd") u = STAR + "FD/" + c + "/1808x1808.jpg?t=" + t;
    else if (sel.m === "atual") u = STAR + "SECTOR/" + s + "/" + c + "/1800x1080.jpg?t=" + t;
    else u = STAR + "SECTOR/" + s + "/" + c + "/GOES19-" + s.toUpperCase() + "-" + c + "-900x540.gif?t=" + t;
    $("is-area").innerHTML = "<div style='position:relative;line-height:0'><a href='" + u.split("?")[0] + "' target='_blank' rel='noopener'><img alt='Imagem de satélite GOES-19' src='" + u + "'></a>" + LOGO + "</div>";
    $("is-area").querySelector("img").onerror = function () { $("is-hora").textContent = "imagem indisponível no momento"; };
    $("is-hora").textContent = s === "fd" || sel.m === "atual" ? "data e hora (UTC) no rodapé da imagem" : "animação — pode levar alguns segundos para carregar";
  }

  // ---------- maximizar (tela cheia; se o navegador não permitir, ocupa a janela)
  function cheia() { return document.fullscreenElement === $("is-fig") || $("is-fig").classList.contains("is-cheia"); }
  function botaoMax() { var c = cheia(); $("is-max").innerHTML = (c ? ICO_MIN : ICO_MAX) + "<span>" + (c ? "Sair da tela cheia" : "Maximizar") + "</span>"; }
  $("is-max").onclick = function () {
    var fig = $("is-fig");
    if (cheia()) {
      if (document.fullscreenElement) document.exitFullscreen(); else { fig.classList.remove("is-cheia"); document.body.style.overflow = document.documentElement.style.overflow = ""; botaoMax(); acorda(); }
      return;
    }
    if (fig.requestFullscreen) fig.requestFullscreen().catch(function () { fig.classList.add("is-cheia"); document.body.style.overflow = document.documentElement.style.overflow = "hidden"; botaoMax(); acorda(); });
    else { fig.classList.add("is-cheia"); document.body.style.overflow = document.documentElement.style.overflow = "hidden"; botaoMax(); acorda(); }
  };
  document.addEventListener("fullscreenchange", function () { botaoMax(); acorda(); });
  // na tela cheia, título e controles somem 2,5 s depois que o mouse para (e voltam ao mexer ou tocar)
  var tmOcioso = null;
  function acorda() {
    var fig = $("is-fig"); fig.classList.remove("is-ocioso"); clearTimeout(tmOcioso);
    if (!cheia()) return;
    tmOcioso = setTimeout(function () {
      if (cheia() && !fig.querySelector("figcaption:hover, .is-player:hover")) fig.classList.add("is-ocioso");
    }, 2500);
  }
  ["mousemove", "mousedown", "touchstart", "keydown", "wheel"].forEach(function (ev) { $("is-fig").addEventListener(ev, acorda, { passive: true }); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && $("is-fig").classList.contains("is-cheia")) { $("is-fig").classList.remove("is-cheia"); document.body.style.overflow = document.documentElement.style.overflow = ""; botaoMax(); acorda(); } });

  function desenhaCamadas() {
    var f = sel.f;
    $("is-camadas").innerHTML = CAMADAS.map(function (c) {
      var off = f !== "cptec", on = !off && sel.cam[c[0]];
      return "<label class='" + (off ? "off" : on ? "on" : "") + "' title='" + (off ? "Camadas disponíveis só na fonte CPTEC" : "") + "'><input type='checkbox' data-cam='" + c[0] + "'" + (on ? " checked" : "") + (off ? " disabled" : "") + ">" +
        "<i style='background:" + c[3] + ";box-shadow:0 0 0 1px rgba(0,0,0,.25)'></i>" + esc(c[1]) + "</label>";
    }).join("");
  }
  function desenha() {
    geracao++; paraAnim();
    var f = sel.f;
    if (f === "noaa" && sel.s.noaa === "fd" && sel.m !== "atual") sel.m = "atual";
    if (f === "noaa" && (sel.m === "a3" || sel.m === "a6")) sel.m = "anim";
    if (f === "cptec" && sel.m === "anim") sel.m = "a3";
    botoes("is-fonte", FONTES, f, "f");
    botoes("is-setor", REC[f].map(function (r) { return [r[0], r[1]]; }), sel.s[f], "s");
    if (!CANAIS[f].some(function (c) { return c[0] === sel.c[f]; })) sel.c[f] = CANAIS[f][0][0];
    botoes("is-canal", CANAIS[f], sel.c[f], "c");
    botoes("is-modo", f === "cptec" ? [["atual", "Imagem mais recente"], ["a3", "Animação 3 h"], ["a6", "Animação 6 h"]]
                                    : [["atual", "Imagem mais recente"], ["anim", "Animação (últimas horas)"]], sel.m, "m",
      function (m) { return m === "anim" && f === "noaa" && sel.s.noaa === "fd"; });
    $("is-passo-bloco").hidden = !(f === "cptec" && sel.m !== "atual");
    botoes("is-passo", [[10, "10 min"], [20, "20 min"], [30, "30 min"]], sel.p, "p");
    desenhaCamadas();
    // satélite e radar (o radar e o "só radar" funcionam com a fonte CPTEC, que tem a projeção usada nas sobreposições)
    if (f === "noaa") sel.sat = true;
    $("is-sat-on").checked = sel.sat; $("is-sat-on").disabled = f === "noaa";
    $("is-rad-on").checked = sel.rad && f === "cptec"; $("is-rad-on").disabled = f === "noaa";
    $("is-g-sat").classList.toggle("desl", !sel.sat);
    $("is-g-rad").classList.toggle("desl", !(sel.rad && f === "cptec"));
    botoes("is-rprod", RPRODUTOS.map(function (p) { return [p[0], p[1]]; }), sel.rp, "rp");
    $("is-rdesc").textContent = f === "noaa" ? "O radar fica disponível com a fonte CPTEC/INPE." : rprod()[2];
    $("is-leg").innerHTML = f === "cptec" && sel.rad ? legendaRadar() : "";
    var c = CANAIS[f].filter(function (x) { return x[0] === sel.c[f]; })[0] || CANAIS[f][0];
    var r = REC[f].filter(function (x) { return x[0] === sel.s[f]; })[0] || REC[f][0];
    $("is-desc").textContent = c[2];
    var partes = [];
    if (sel.sat) partes.push((f === "cptec" ? "CPTEC/INPE · " : "NOAA · ") + "GOES-19 · " + c[1] + (f === "cptec" && sel.cam.glm ? " + raios" : ""));
    if (f === "cptec" && sel.rad) partes.push("Radar · " + rprod()[1]);
    if (!partes.length) partes.push("Mapa");
    $("is-tit").textContent = partes.join(" + ") + " · " + r[1];
    $("is-hora").textContent = "";
    var nImg = sel.m === "atual" ? 0 : (sel.m === "a6" ? 6 : 3) * 60 / sel.p + 1;
    $("is-nota").textContent = f === "cptec"
      ? "Fonte: CPTEC/INPE — Divisão de Satélites e Sensores Ambientais (GOES-19), imagens retangulares em latitude/longitude recortadas pelo servidor de mapas do CPTEC. O satélite gera uma imagem a cada 10 minutos; a mais recente costuma ter 10–20 min de atraso (o visível e a cor natural, um pouco mais)." +
        (nImg ? " Animação com " + nImg + " imagens de " + sel.p + " em " + sel.p + " minutos." : "") +
        (sel.cam.glm ? " Raios: densidade de grupos do GLM (GOES-19), do CPTEC." : "")
      : "Fonte: NOAA/NESDIS/STAR — GOES-19 (GOES-Leste), domínio público. A animação dos recortes cobre as últimas horas (~10 MB). O disco completo não tem animação. As camadas só estão disponíveis na fonte CPTEC.";
    salva();
    if (f === "cptec") mostraCptec(geracao); else mostraNoaa();
  }
  $("is-sat-on").onchange = function () { sel.sat = this.checked; desenha(); };
  $("is-rad-on").onchange = function () { sel.rad = this.checked; desenha(); };
  $("is-rprod").onclick = function (e) { var b = e.target.closest("button"); if (b) { sel.rp = b.getAttribute("data-rp"); sel.rad = true; desenha(); } };
  // atalhos de teclado (como no Nowcasting): espaço/K = tocar/pausar, J/← = anterior, L/→ = próxima, F = tela cheia, + e − = zoom, 0 = zoom original
  document.addEventListener("keydown", function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey || /input|textarea|select/i.test((e.target.tagName || "")) || e.target.isContentEditable) return;
    var f = $("is-fig"), visivel = f.getBoundingClientRect().bottom > 0 && f.getBoundingClientRect().top < innerHeight;
    if (!visivel && !cheia()) return;
    var k = e.key.toLowerCase(), feito = true;
    if ((k === " " || k === "k") && anim) $("is-play").click();
    else if ((k === "j" || k === "arrowleft") && anim) $("is-ant").click();
    else if ((k === "l" || k === "arrowright") && anim) $("is-prox").click();
    else if (k === "f") $("is-max").click();
    else if (k === "+" || k === "=") zoomEm(zoom.s * 1.5);
    else if (k === "-") zoomEm(zoom.s / 1.5);
    else if (k === "0") { zoom.s = 1; zoom.x = zoom.y = 0; aplicaZoom(); }
    else feito = false;
    if (feito) e.preventDefault();
  });
  $("is-fonte").onclick = function (e) { var b = e.target.closest("button"); if (b) { sel.f = b.getAttribute("data-f"); desenha(); } };
  $("is-setor").onclick = function (e) { var b = e.target.closest("button"); if (b) { sel.s[sel.f] = b.getAttribute("data-s"); desenha(); } };
  $("is-canal").onclick = function (e) { var b = e.target.closest("button"); if (b) { sel.c[sel.f] = b.getAttribute("data-c"); desenha(); } };
  $("is-modo").onclick = function (e) { var b = e.target.closest("button"); if (b && !b.disabled) { sel.m = b.getAttribute("data-m"); desenha(); } };
  $("is-passo").onclick = function (e) { var b = e.target.closest("button"); if (b) { sel.p = +b.getAttribute("data-p"); desenha(); } };
  $("is-camadas").onchange = function (e) {
    var cb = e.target.closest("input[data-cam]"); if (!cb) return;
    sel.cam[cb.getAttribute("data-cam")] = cb.checked;
    var tipo = CAMADAS.filter(function (c) { return c[0] === cb.getAttribute("data-cam"); })[0][2];
    if (tipo === "vetor" && sel.f === "cptec" && $("is-area").querySelector(".is-mosaico")) {   // só redesenha a sobreposição
      desenhaCamadas(); salva();
      var r = REC.cptec.filter(function (x) { return x[0] === sel.s.cptec; })[0] || REC.cptec[0];
      desenhaVetores(r, geracao); return;
    }
    desenha();
  };
  desenha();
  setInterval(function () { if (sel.m === "atual" && !document.hidden) desenha(); }, 6e5);   // atualiza a cada 10 min
})();
