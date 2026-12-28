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
      ["meu-municipio", "Meu município", "Previsão, avisos, rios, chuva, seca, fogo e campo da sua cidade em uma só página."],
      ["previsao-por-municipio", "Previsão por município", "Hoje e os próximos 5 dias em cada um dos 417 municípios."],
      ["boletim-de-previsao", "Boletim de previsão do tempo", "Boletim diário dos meteorologistas do INEMA."],
      ["mapas-dos-modelos", "Mapas dos modelos", "ECMWF, GFS e ICON lado a lado, dia a dia."],
      ["radiacao-ultravioleta", "Radiação ultravioleta", "Índice UV e cuidados com o sol."],
      ["ondas-e-mares", "Ondas e marés", "Ondas, vento no mar e marés no litoral."]] },
    { id: "avisos", nome: "Avisos e riscos", cor: "#b42318", ic: "M12 3 2 20h20L12 3zm0 6v5m0 3v.01", perg: "Há algum perigo para a minha cidade?", itens: [
      ["alertas", "Alertas automáticos e extremos", "Chuva forte, vento e calor previstos por município."],
      ["focos-de-calor", "Focos de calor e risco de incêndio", "Focos por satélite e risco de fogo por município."],
      ["area-queimada", "Área queimada", "Quantos hectares queimaram em cada município, território e unidade de conservação, mês a mês e desde 1985."]] },
    { id: "agora", nome: "Agora", cor: "#0f766e", ic: "M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z", perg: "O que está acontecendo neste momento?", itens: [
      ["satelite-e-radar", "Satélite e radar", "Imagens em tempo quase real."],
      ["tempo-nas-estacoes", "Tempo nas estações", "Chuva das últimas horas, temperatura, umidade e vento medidos nas estações, com o histórico."],
      ["chuva-nas-estacoes", "Chuva nas estações", "Chuva de cada dia, fechada às 9h, nas estações automáticas."],
      ["boletins-de-chuva", "Boletins de chuva", "Chuva acumulada nos municípios."],
      ["qualidade-do-ar", "Qualidade do ar", "Índice de qualidade do ar nas estações de Salvador e do Polo de Camaçari."]] },
    { id: "rios", nome: "Rios e bacias", cor: "#1d4ed8", ic: "M3 15c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 3 2M3 19c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 3 2M12 3s-4 4.5-4 7a4 4 0 0 0 8 0c0-2.5-4-7-4-7z", perg: "Como estão os rios?", itens: [
      ["rios", "Rios: nível e vazão", "Nível e vazão nas estações, com tendência."],
      ["previsao-dos-rios", "Previsão dos rios", "Nível previsto de 1 a 30 dias nas estações cobertas (experimental)."],
      ["onda-do-sao-francisco", "Onda do São Francisco", "Quando a cheia ou a vazante que vem de Minas chega às cidades da Bahia (experimental)."],
      ["reservatorios", "Reservatórios", "Volume dos açudes e barragens, comparado aos anos anteriores."],
      ["ficha-por-rpga", "Ficha por bacia (RPGA)", "Previsão, chuva, rios, seca, fogo e tendência em cada região hidrográfica."],
      ["sala-de-situacao", "Sala de Situação", "Monitoramento hidrometeorológico do INEMA."],
      ["uso-interno", "Uso interno", "Ferramentas da Sala de Situação (com senha).", "interno"]] },   // "interno": só na barra, não na página inicial
    { id: "seca", nome: "Chuva, seca e campo", cor: "#a16207", ic: "M12 21V11m0 0c0-4 3-7 7-7 0 4-3 7-7 7zm0 4C12 11 9 8 5 8c0 4 3 7 7 7", perg: "Está chovendo menos que o normal? Como está a lavoura?", itens: [
      ["chuva-por-satelite", "Chuva por satélite (CHIRPS)", "Chuva observada e comparação com a média."],
      ["monitor-de-secas", "Monitor de Secas", "Situação da seca nos municípios."],
      ["umidade-do-solo", "Umidade do solo e água subterrânea", "Quanto o solo e o subsolo estão mais secos ou úmidos que o normal (NASA)."],
      ["vegetacao", "Monitoramento da vegetação", "Saúde da vegetação por satélite."],
      ["agrometeorologia", "Agrometeorologia", "Boletim semanal, zoneamento e clima para a agricultura."]] },
    { id: "clima", nome: "Clima", cor: "#6d28d9", ic: "M4 19h16M6 16l4-5 3 3 5-7", perg: "Qual é o clima normal da minha região e o que esperar nos próximos meses?", itens: [
      ["normais-climatologicas", "Normais climatológicas", "Médias de 30 anos do INMET (1931-1960 a 1991-2020): mapas, gráficos e planilhas."],
      ["tendencia-climatica", "Tendência climática", "Chance de chuva e temperatura acima ou abaixo do normal."],
      ["oceanos-el-nino", "Oceanos, El Niño e La Niña", "Temperatura do mar e influência no clima da Bahia."]] }
  ];
  var CADEADO = "<svg viewBox='0 0 24 24' width='14' height='14' aria-hidden='true' fill='none' stroke='currentColor' stroke-width='2.2' stroke-linecap='round' style='margin-right:.3rem'><rect x='5' y='11' width='14' height='10' rx='2'/><path d='M8 11V7a4 4 0 0 1 8 0v4'/></svg>";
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
    ".tc-nav-barra a.tc-nav-int{margin-left:auto;color:var(--tc-txt2);font-size:.92em}.tc-nav-barra a.tc-nav-int[aria-current=page]{color:#fff}",
    "#inema-tc{font-family:var(--tc-fonte);color:var(--tc-txt);font-size:16px;line-height:1.5;max-width:1200px;margin:0 auto}",
    "#inema-tc *{box-sizing:border-box}",
    "#inema-tc .tc-hero{background:linear-gradient(135deg,#0b4f8a 0%,#0f6fa8 55%,#1593b8 100%);color:#fff;border-radius:16px;padding:1.6rem 1.6rem 1.4rem;margin:0 0 1.2rem;position:relative;overflow:hidden}",
    "#inema-tc .tc-hero h2{color:#fff;font-size:1.7rem;margin:0 0 .35rem;line-height:1.2}",
    "#inema-tc .tc-hero p{margin:0 0 1rem;max-width:760px;opacity:.95}",
    "#inema-tc .tc-busca{display:flex;gap:.5rem;flex-wrap:wrap;max-width:620px}",
    "#inema-tc .tc-busca input{flex:1 1 260px;min-height:46px!important;border:0;border-radius:10px;padding:0 .9rem;font-size:16px;color:var(--tc-txt)}",
    "#inema-tc .tc-busca button{min-height:46px!important;border:0;border-radius:10px;padding:0 1.1rem;font-size:16px;font-weight:600;background:#ffd166;color:#1d2733;cursor:pointer}",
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
    "#inema-tc .inema-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}",
    "#inema-tc .tc-cb{position:relative;flex:1 1 260px;display:flex}",
    "#inema-tc .tc-cb input{width:100%}",
    "#inema-tc #tc-lista{position:absolute;top:100%;left:0;right:0;z-index:20;margin:.25rem 0 0;padding:.25rem 0;list-style:none;background:#fff;color:var(--tc-txt);border:1px solid var(--tc-borda);border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.18);max-height:320px;overflow:auto}",
    "#inema-tc #tc-lista li{padding:.6rem .9rem;cursor:pointer;min-height:44px}",
    "#inema-tc #tc-lista li:hover,#inema-tc #tc-lista li[aria-selected=true]{background:#e6eef7}",
    "#inema-tc .tc-hero .tc-geo-l{margin:.5rem 0 0;display:flex;flex-wrap:wrap;gap:.4rem .8rem;align-items:center}",
    "#inema-tc .tc-hero .tc-geo-l:has(.tc-msg:empty){display:none}",
    "#inema-tc .tc-geo{background:transparent;color:#fff;border:1px solid rgba(255,255,255,.7);border-radius:999px;padding:.35rem .9rem;font-size:.95rem;cursor:pointer;min-height:44px!important}",
    "#inema-tc .tc-geo:hover,#inema-tc .tc-geo:focus-visible{background:rgba(255,255,255,.15);outline:2px solid #ffd166}",
    "#inema-tc .tc-msg{font-size:.95rem}",
    "#inema-tc .tc-meu{background:#fff;color:var(--tc-txt);border-radius:12px;padding:.6rem .8rem .55rem;margin:.8rem 0 0;max-width:760px;box-shadow:0 4px 14px rgba(0,0,0,.15)}",
    "#inema-tc .tc-meu-esp{min-height:13rem;display:flex;align-items:center;justify-content:center}#inema-tc .tc-hero .tc-meu-esp p{margin:0;color:var(--tc-txt2)}",
    "#inema-tc .tc-meu-cab{display:flex;justify-content:space-between;align-items:center;gap:.2rem .6rem;flex-wrap:wrap}",
    "#inema-tc .tc-meu h3{margin:0;font-size:1.1rem;color:var(--tc-txt);line-height:1.3}",
    "#inema-tc .tc-meu h3 small{display:inline;margin:0;opacity:1;font-size:.8rem;font-weight:400;color:var(--tc-txt2)}",
    "#inema-tc .tc-meu-a{display:flex;align-items:center;gap:.2rem .8rem;flex-wrap:wrap;font-size:.92rem}",
    "#inema-tc .tc-meu-a a{color:var(--tc-pri);font-weight:600}",
    "#inema-tc .tc-meu .tc-trocar{min-height:44px!important;padding:0;font-size:.92rem}",
    "#inema-tc .tc-mp{display:grid;grid-template-columns:1fr 1fr;gap:.5rem;margin:.35rem 0 0}",
    "#inema-tc .tc-mp-d{display:grid;grid-template-columns:auto 1fr;column-gap:.5rem;align-items:center;background:var(--tc-fundo);border-radius:9px;padding:.4rem .6rem;font-size:.88rem;line-height:1.3;min-width:0}",
    "#inema-tc .tc-mp-ic{grid-row:span 2;font-size:1.7rem;line-height:1}",
    "#inema-tc .tc-mp-r{font-weight:600;color:var(--tc-txt2);font-size:.78rem;text-transform:uppercase;letter-spacing:.02em}",
    "#inema-tc .tc-mp-t{font-size:1.05rem;color:var(--tc-txt);white-space:nowrap}",
    ".tc-nav-barra .tc-nav-mais{display:none}",
    ".tc-nav-barra .tc-perg-b{font:inherit;font-weight:700;display:inline-flex;align-items:center;gap:.4rem;border:1px solid #d9a400;background:#ffd166;color:#1d2733;border-radius:999px;padding:.3rem .85rem;min-height:36px;cursor:pointer;white-space:nowrap}",
    ".tc-nav-barra .tc-perg-b:hover{background:#ffc53d}.tc-nav-barra .tc-perg-b:focus-visible,.tc-perg-p .tc-perg-x:focus-visible{outline:3px solid var(--tc-pri);outline-offset:2px}",
    ".tc-perg-p{font-family:var(--tc-fonte);font-size:16px;margin:0 0 1rem}.tc-perg-p[hidden]{display:none}.tc-perg-p .pq{margin:0}",
    ".tc-perg-cab{display:flex;justify-content:space-between;align-items:center;gap:.6rem;margin:0 0 .5rem}.tc-perg-cab b{font-size:1.05rem;color:var(--tc-txt)}",
    ".tc-perg-p .tc-perg-x{font:inherit;border:1px solid var(--tc-borda);background:#fff;color:var(--tc-pri);border-radius:999px;padding:.35rem 1rem;min-height:44px;font-weight:600;cursor:pointer}",
    "@media (pointer:coarse){.tc-nav-barra .tc-perg-b{min-height:44px!important}}@media (max-width:700px){.tc-nav-barra .tc-perg-b{position:sticky;left:0;z-index:2;min-height:38px;box-shadow:0 0 0 .3rem var(--tc-fundo)}.tc-perg-p{position:fixed;inset:0;z-index:100000;background:#fff;overflow:auto;padding:.7rem .7rem 2rem;margin:0;overscroll-behavior:contain}.tc-perg-cab{position:sticky;top:-.7rem;z-index:3;background:#fff;margin:-.7rem -.7rem .5rem;padding:.5rem .7rem;border-bottom:1px solid var(--tc-borda)}html.tc-perg-on,html.tc-perg-on body{overflow:hidden}}",
    "#inema-tc .tc-pq{border:1px solid #bcd3e8;background:#f3f8fd;border-radius:14px;padding:14px 16px;margin:0 0 1.2rem}#inema-tc .tc-pq form{display:flex;flex-wrap:wrap;gap:8px;margin:0}#inema-tc .tc-pq label{flex:1 1 100%;font-weight:700;font-size:1.08rem;color:var(--tc-pri)}",
    "#inema-tc .tc-pq input{font:inherit;flex:1 1 280px;min-width:0;border:1px solid #8aa3ba;border-radius:10px;padding:10px 12px;background:#fff;color:inherit}#inema-tc .tc-pq form button{font:inherit;border:1px solid var(--tc-pri);background:var(--tc-pri);color:#fff;border-radius:10px;padding:10px 18px;font-weight:600;cursor:pointer}",
    "#inema-tc .tc-pq div{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 0}#inema-tc .tc-pq div button{font:inherit;font-size:.92rem;border:1px solid #b5c9dc;background:#fff;color:var(--tc-pri);border-radius:999px;padding:5px 12px;cursor:pointer;text-align:left}#inema-tc .tc-pq p{margin:.6rem 0 0;color:var(--tc-txt2);font-size:.92rem}",
    "@media (pointer:coarse){#inema-tc .tc-pq div button{min-height:44px}}@media (max-width:700px){#inema-tc .tc-pq{padding:12px}#inema-tc .tc-pq div{flex-wrap:nowrap;overflow-x:auto;padding-bottom:4px}#inema-tc .tc-pq div button{flex:none}#inema-tc .tc-pq form button{flex:1 1 100%}}",
    "@media (max-width:700px){.tc-nav-barra{flex-wrap:nowrap;overflow-x:auto;padding:.35rem .5rem;margin-bottom:.7rem;scrollbar-width:none;position:relative}.tc-nav-barra::-webkit-scrollbar{display:none}.tc-nav-barra a,.tc-nav-barra span{flex:none;white-space:nowrap}.tc-nav-barra .tc-nav-grupo{display:none}.tc-nav-barra a.tc-nav-int{margin-left:0}.tc-nav-barra .tc-nav-mais{display:inline-flex;border:1px solid var(--tc-borda);background:#fff}" +
      ".tc-fig main article img,.tc-fig main article figure,.tc-fig main article .align-center{max-width:100%!important}.tc-fig main article img{height:auto!important}.tc-fig main article [style*='width']{max-width:100%!important}}",
    "@media (max-width:600px){#inema-tc .tc-hero{padding:1.1rem 1rem 1rem}#inema-tc .tc-hero h2{font-size:1.4rem}#inema-tc .tc-hero p{margin-bottom:.7rem}#inema-tc .tc-cb{flex-basis:140px}#inema-tc .tc-busca input{flex-basis:140px}#inema-tc .tc-meu{padding:.5rem .6rem}#inema-tc .tc-mp{gap:.4rem}#inema-tc .tc-mp-d{padding:.35rem .45rem;column-gap:.35rem}#inema-tc .tc-mp-ic{font-size:1.35rem}}",
    "#inema-tc .tc-mp-t b{color:#c0392b}",
    "#inema-tc .tc-mp-t i{font-style:normal;color:#0b4f8a;font-size:.85em}",
    "#inema-tc .tc-mp-t b{font-size:1.15em}",
    "#inema-tc .tc-mp-x{grid-column:1/-1;color:var(--tc-txt2);margin-top:.15rem}",
    "#inema-tc .tc-mp-d .tc-al-m{grid-column:1/-1;margin-top:.2rem}",
    "#inema-tc .tc-mp-d .tc-chip-n{font-size:.75rem;padding:.05rem .45rem}",
    "#inema-tc .tc-meu-geo{background:var(--tc-pri);color:#fff;border:0;border-radius:999px;padding:.3rem .8rem;font-size:.88rem;cursor:pointer;min-height:44px!important}",
    "#inema-tc .tc-meu-geo:focus-visible{outline:3px solid #ffd166;outline-offset:2px}",
    "#inema-tc .tc-trocar{background:none;border:0;color:var(--tc-pri);text-decoration:underline;cursor:pointer;font-size:.95rem;min-height:44px!important}",
    "#inema-tc .tc-meu-dias{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:.8rem;margin:.6rem 0}",
    "#inema-tc .tc-meu-d{display:flex;flex-direction:column;gap:.15rem;background:var(--tc-fundo);border-radius:10px;padding:.7rem .9rem}",
    "#inema-tc .tc-meu-d small{font-weight:400;color:var(--tc-txt2)}",
    "#inema-tc .tc-meu-d .tc-t{font-size:1.5rem;font-weight:700;color:var(--tc-pri)}",
    "#inema-tc .tc-al-m{display:flex;flex-wrap:wrap;gap:.3rem;margin-top:.3rem}",
    "#inema-tc .tc-chip-n{display:inline-block;border-radius:999px;padding:.1rem .6rem;font-size:.85rem;font-weight:600}",
    "#inema-tc .tc-meu-l{margin:0;display:flex;flex-wrap:wrap;gap:.4rem 1.2rem}",
    "#inema-tc .tc-meu-l a{color:var(--tc-pri);font-weight:600}",
    "#inema-tc .tc-sec-cab{display:flex;justify-content:space-between;align-items:flex-end;gap:.6rem;flex-wrap:wrap}",
    "#inema-tc .tc-dias{display:inline-flex;border:1px solid var(--tc-pri);border-radius:999px;overflow:hidden}",
    "#inema-tc .tc-dias button{background:#fff;color:var(--tc-pri);border:0;padding:.4rem 1rem;font-size:.95rem;cursor:pointer;min-height:44px!important}",
    "#inema-tc .tc-dias button[aria-pressed=true]{background:var(--tc-pri);color:#fff;font-weight:600}",
    "#inema-tc .tc-dias button:focus-visible{outline:3px solid #ffd166;outline-offset:-3px}",
    "#inema-tc ul.tc-al{list-style:none;margin:.6rem 0 0;padding:0;display:flex;flex-direction:column;gap:.45rem}",
    "#inema-tc ul.tc-al a{display:flex;gap:.7rem;align-items:flex-start;background:#fff;border:1px solid var(--tc-borda);border-radius:10px;padding:.6rem .8rem;text-decoration:none;color:inherit}",
    "#inema-tc ul.tc-al a:hover,#inema-tc ul.tc-al a:focus-visible{box-shadow:0 4px 14px rgba(11,79,138,.14);outline:2px solid var(--tc-pri);outline-offset:1px}",
    "#inema-tc .tc-al-n{flex:0 0 auto;border-radius:6px;padding:.15rem .5rem;font-size:.82rem;font-weight:700;min-width:7.2em;text-align:center}",
    "#inema-tc .tc-al-t small{color:var(--tc-txt2)}",
    "#inema-tc .tc-al-top{display:block;color:var(--tc-txt2);font-size:.9rem}",
    "#inema-tc .tc-ok{margin:.6rem 0 0;padding:.7rem .9rem;background:#edf7ee;border-radius:10px;color:#1b5e20}",
    "#inema-tc .tc-vazio{margin:.6rem 0 0;color:var(--tc-txt2)}",
    "#inema-tc .tc-nota{font-size:.88rem;color:var(--tc-txt2);margin:.5rem 0 0}",
    "#inema-tc .tc-ind-al{border-color:#ff8c00;border-left:5px solid #ff8c00}",
    "#inema-tc .tc-barra{display:flex;height:10px;border-radius:5px;overflow:hidden;margin-top:.45rem;border:1px solid var(--tc-borda)}",
    "#inema-tc .tc-barra i{display:block;height:100%}",
    "#inema-tc .tc-enos{display:block;position:relative;margin:.35rem 0 .55rem}",
    "#inema-tc .tc-enos .tc-enos-b{height:12px;margin-top:0}",
    "#inema-tc .tc-enos-m{position:absolute;top:-4px;width:4px;height:20px;margin-left:-2px;background:#1d2733;border:1px solid #fff;border-radius:2px}",
    "#inema-tc .tc-enos-l{display:flex;justify-content:space-between;font-size:.78rem;color:var(--tc-txt2);margin-top:.2rem}",
    "#inema-tc .tc-leg{display:flex;flex-wrap:wrap;gap:.1rem .6rem;font-size:.78rem;color:var(--tc-txt2);margin-top:.3rem}",
    "#inema-tc .tc-leg .tc-leg-0{color:#6b7480}#inema-tc .tc-leg .tc-leg-0 i{opacity:.45}",
    "#inema-tc .tc-barra i+i{border-left:2px solid #fff}",
    "#inema-tc .tc-regua{display:block;position:relative;margin:.35rem 0 .2rem}",
    "#inema-tc .tc-regua .tc-barra{height:12px;margin-top:0}",
    "#inema-tc .tc-regua-l{display:flex;justify-content:space-between;font-size:.74rem;color:var(--tc-txt2);margin-top:.2rem;gap:.3rem}",
    "#inema-tc .tc-sub-al{color:var(--tc-txt2);font-size:.9rem;margin:.1rem 0 0}",
    "#inema-tc .tc-al-o{display:block;font-size:.86rem;color:#374151;margin-top:.15rem}",
    "#inema-tc .tc-al-o::before{content:'→ ';color:var(--tc-txt2)}",
    "#inema-tc .tc-emerg{margin:.5rem 0 0;padding:.55rem .8rem;background:#fdecea;border-left:5px solid #d7191c;border-radius:8px;color:#7f1d1d;font-weight:600}",
    "#inema-tc .tc-aviso{display:block;margin-top:.3rem;padding:.3rem .5rem;background:#fff4e5;color:#7a4100;border-radius:6px;font-size:.84rem}",
    "#inema-tc .tc-loc{margin:.45rem 0 0;padding:.4rem .6rem;border-top:1px solid #e5e8ec;font-size:.86rem;line-height:1.45;color:var(--tc-txt2);display:flex;flex-wrap:wrap;gap:.15rem 1rem}",
    "#inema-tc .tc-loc b{color:var(--tc-txt);font-weight:600}",
    "#inema-tc .tc-loc .tc-loc-t{width:100%;font-weight:700;color:var(--tc-txt);font-size:.8rem;text-transform:uppercase;letter-spacing:.02em}",
    "#inema-tc .tc-mares{display:inline-flex;flex-wrap:wrap;gap:.1rem .7rem}",
    "#inema-tc .tc-mares .p{color:#0b4f8a}#inema-tc .tc-mares .b{color:#7a5b00}",
    "#inema-tc .tc-atalhos{display:flex;flex-wrap:wrap;gap:.4rem;margin:.9rem 0 0;padding:0;list-style:none}",
    "#inema-tc .tc-atalhos a{display:inline-flex;align-items:center;min-height:40px;padding:.3rem .8rem;border-radius:999px;background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.55);color:#fff;text-decoration:none;font-size:.92rem}",
    "#inema-tc .tc-atalhos a:hover,#inema-tc .tc-atalhos a:focus-visible{background:rgba(255,255,255,.3);outline:2px solid #ffd166}",
    "#inema-tc .tc-mp-x span{display:block}",
    "#inema-tc .tc-tend{display:flex;flex-wrap:wrap;gap:.15rem .8rem;margin-top:.45rem;font-size:.9rem}",
    "#inema-tc .tc-tend-t{color:var(--tc-txt2)}",
    "#inema-tc .tc-leg i{display:inline-block;width:.75rem;height:.75rem;border-radius:2px;margin-right:.25rem;vertical-align:-1px;border:1px solid rgba(0,0,0,.2)}",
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
      g.itens.forEach(function (it) { if (/^https?:/.test(it[0])) return; if (it[3] === "interno" && it[0] !== slug) return; h += "<a href='" + href(it[0]) + "'" + (it[0] === slug ? " aria-current='page'" : "") + (it[3] === "interno" ? " class='tc-nav-int' title='Acesso com senha'" : "") + ">" + (it[3] === "interno" ? CADEADO : "") + esc(it[1]) + "</a>"; });
      h += "<a class='tc-nav-mais' href='" + RAIZ + "'>Outros temas</a>";
    }
    var nav = document.createElement("nav"); nav.className = "tc-nav-barra"; nav.setAttribute("aria-label", "Navegação de Tempo e Clima"); nav.innerHTML = h;
    // o primeiro seletor que existir, nesta ordem (uma lista só devolvia o "main", fora da coluna do texto)
    var alvo = null; [".field--name-body", ".field--name-field-body-iniciativa", "article .node__content", "main article", "main"].some(function (s) { return (alvo = document.querySelector(s)); });
    if (alvo) alvo.insertBefore(nav, alvo.firstChild);
    if (alvo && slug !== "uso-interno") botaoPergunte(nav, slug);
    // no celular a barra fica em uma linha que rola de lado: deixa o painel atual à vista
    var at = nav.querySelector("[aria-current=page]"); if (at && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = Math.max(0, at.offsetLeft - (nav.querySelector(".tc-perg-b") ? nav.querySelector(".tc-perg-b").offsetWidth + 26 : 90));
    if (slug === "boletim-de-previsao") altBoletim();
  }

  // ---------- campo "Pergunte" (perguntas/campo.js): só baixa os arquivos quando alguém abre ----------
  var ASS = { "meu-municipio": "cidade", "previsao-por-municipio": "previsao", "boletim-de-previsao": "previsao", "mapas-dos-modelos": "previsao", "radiacao-ultravioleta": "previsao", "ondas-e-mares": "mar", alertas: "alertas", "focos-de-calor": "focos", "area-queimada": "queimadas", "chuva-nas-estacoes": "estacoes", "tempo-nas-estacoes": "medido", "boletins-de-chuva": "estacoes",
    "qualidade-do-ar": "ar", rios: "rios", "previsao-dos-rios": "rios", "onda-do-sao-francisco": "onda", reservatorios: "reserv", "chuva-por-satelite": "satelite", "monitor-de-secas": "seca", "umidade-do-solo": "solo", vegetacao: "vegetacao", agrometeorologia: "campo", "normais-climatologicas": "normais", "tendencia-climatica": "tendencia", "oceanos-el-nino": "enos" };
  function botaoPergunte(nav, slug) {
    if (!window.INEMA || !INEMA.pergunte) return;
    var b = document.createElement("button"), p = document.createElement("div"), cx = null, pronto = null; b.type = "button"; b.className = "tc-perg-b"; b.setAttribute("aria-expanded", "false"); b.setAttribute("aria-controls", "tc-perg-p");
    b.innerHTML = "<svg viewBox='0 0 24 24' width='17' height='17' aria-hidden='true' fill='none' stroke='currentColor' stroke-width='2.4' stroke-linecap='round'><circle cx='10.5' cy='10.5' r='6.5'/><path d='m15.5 15.5 5 5'/></svg>Pergunte"; nav.insertBefore(b, nav.firstChild);
    p.id = "tc-perg-p"; p.className = "tc-perg-p"; p.hidden = true; p.setAttribute("role", "dialog"); p.setAttribute("aria-label", "Pergunte sobre tempo, chuva, rios, seca e fogo");
    p.innerHTML = "<div class='tc-perg-cab'><b>Pergunte</b><button type='button' class='tc-perg-x'>Fechar</button></div><div class='tc-perg-c'></div>"; nav.parentNode.insertBefore(p, nav.nextSibling);
    function celular() { return window.matchMedia("(max-width:700px)").matches; }
    function fecha() { p.hidden = true; b.setAttribute("aria-expanded", "false"); document.documentElement.classList.remove("tc-perg-on"); b.focus(); }
    function foca() { var i = p.querySelector("input"); if (i) i.focus({ preventScroll: true }); }
    function abre() {
      // Rios e Chuva nas estações já têm a caixa no painel: o botão leva até ela
      var cp = [].filter.call(document.querySelectorAll(".pq"), function (x) { return !p.contains(x) && x.offsetParent; })[0]; if (cp) { cp.scrollIntoView({ behavior: "smooth", block: "start" }); var i = cp.querySelector("input"); if (i) i.focus({ preventScroll: true }); return; }
      p.hidden = false; b.setAttribute("aria-expanded", "true"); p.setAttribute("aria-modal", celular() ? "true" : "false"); if (celular()) document.documentElement.classList.add("tc-perg-on");
      if (pronto) return foca(); cx = p.querySelector(".tc-perg-c"); cx.innerHTML = "<p>Abrindo…</p>";
      pronto = INEMA.pergunte(cx, { pagina: ASS[slug] }).then(foca, function () { pronto = null; cx.innerHTML = "<p>Não consegui abrir agora. Verifique a conexão e toque em Pergunte de novo.</p>"; });
    }
    b.addEventListener("click", function () { if (p.hidden) abre(); else fecha(); }); p.querySelector(".tc-perg-x").addEventListener("click", fecha);
    p.tabIndex = -1; document.addEventListener("keydown", function (e) {
      if (p.hidden) return; if (e.key === "Escape") { e.stopPropagation(); fecha(); return; }
      if (e.key !== "Tab" || !celular()) return; var f = [].filter.call(p.querySelectorAll("button,input,a[href],summary"), function (x) { return x.offsetParent; }), a = f[0], z = f[f.length - 1];   // em tela cheia, o Tab não sai do diálogo
      if (!p.contains(document.activeElement)) { e.preventDefault(); a.focus(); } else if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    });
  }
  // na página inicial o campo já aparece aberto; os arquivos só vêm com a primeira pergunta (ou com ?q= no endereço)
  function campoInicio(el) {
    if (!el || !window.INEMA || !INEMA.pergunte) return; var EX = ["Vai chover amanhã em Jequié?", "Quanto choveu ontem em Barreiras?", "Irecê está em seca?", "Como está o açude de Mirorós?", "Quais rios estão abaixo da cota de estiagem?"], indo = false;
    el.innerHTML = "<div class='tc-pq' style='display:block'><form role='search'><label for='tc-pq-i'>Pergunte sobre tempo, chuva, rios, seca e fogo</label><input id='tc-pq-i' type='text' maxlength='200' autocomplete='off' enterkeyhint='search' placeholder='Ex.: quanto choveu em Barreiras ontem?'><button type='submit'>Perguntar</button></form><div aria-label='Exemplos'>" + EX.map(function (q) { return "<button type='button'>" + esc(q) + "</button>"; }).join("") + "</div><p role='status'></p></div>";
    var url = function (t) { try { history.replaceState(null, "", location.pathname + (t ? "?q=" + encodeURIComponent(t) : "") + location.hash); } catch (e) { /* sem histórico */ } }, inp = el.querySelector("input"), av = el.querySelector("p");
    function vai(t, link) { t = String(t || "").trim(); if (!t || indo) return; indo = true; inp.value = t; av.textContent = "Procurando nos dados…"; var cx = document.createElement("div"); INEMA.pergunte(cx, { url: url }).then(function (c) { el.innerHTML = ""; el.appendChild(cx); return link && c.doLink ? c.doLink("q", true) : c.pergunta(t, true); }).catch(function () { indo = false; av.textContent = "Não consegui carregar agora. Tente de novo."; }); }
    el.querySelector("form").addEventListener("submit", function (e) { e.preventDefault(); vai(inp.value); }); el.querySelector("[aria-label=Exemplos]").addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) vai(b.textContent); });
    inp.addEventListener("focus", function () { INEMA.pergunte(null).catch(function () { /* tenta de novo ao perguntar */ }); }, { once: true });
    try { var q = new URLSearchParams(location.search).get("q"); if (q) vai(q.slice(0, 200), true); } catch (e) { /* navegador antigo */ }
  }

  // Boletim de previsão: a equipe sobe as figuras todo dia e o texto alternativo fica com o nome do arquivo
  // ("Figura de Previsão 16122026", "temperaturas"). Aqui ele passa a dizer o que a figura mostra.
  function altBoletim() {
    document.documentElement.classList.add("tc-fig");   // no celular, as figuras do boletim cabem na tela
    var dia = null, tits = document.querySelectorAll("main h1, main h2, main h3, main h4, main h5, main h6");   // o título com a data ("PREVISÃO DO TEMPO PARA O DIA 16/12/2026", hoje um h5)
    for (var k = 0; k < tits.length && !dia; k++) dia = (tits[k].textContent.match(/\d{1,2}\/\d{1,2}\/\d{4}/) || [])[0];
    var sufixo = dia ? " para " + dia : "";
    var imgs = document.querySelectorAll("main article img");
    for (var i = 0; i < imgs.length; i++) {
      var im = imgs[i], a = (im.getAttribute("alt") || "").trim(), arq = decodeURIComponent((im.getAttribute("src") || "").split("/").pop() || "");
      var pareceArquivo = !a || /^figura de previs/i.test(a) || /^temperatura/i.test(a) || /\d{6,8}/.test(a) || a.replace(/\.\w+$/, "") === arq.replace(/\.\w+$/, "");
      if (!pareceArquivo) continue;
      if (/temperatura|previsaum/i.test(a + " " + arq)) im.setAttribute("alt", "Tabela das temperaturas mínimas e máximas previstas nas cidades da Bahia" + sufixo + ".");
      else im.setAttribute("alt", "Mapa da previsão do tempo nas regiões da Bahia" + sufixo + ".");
    }
  }

  // ---------- página inicial ----------
  // Tudo vem de um arquivo pequeno (inicio/resumo.json, ramo dados-inicio), gerado a cada hora por inicio/gerar_inicio.py.
  // O último resumo fica guardado no aparelho: a página aparece na hora e depois se atualiza.
  var NIVC = [null, { n: "Atenção", c: "#ffd400", t: "#3a3000" }, { n: "Alerta", c: "#ff8c00", t: "#3a1f00" }, { n: "Alerta máximo", c: "#d7191c", t: "#fff" }];
  var TIPON = { chuva: "chuva forte", tempestade: "tempestade", calor: "calor", indcalor: "índice de calor", umidade: "umidade baixa", vento: "vento forte", fogo: "chance de foco de calor" };
  var SITN = { emergencia: "acima da cota de emergência", alerta: "acima da cota de alerta", atencao: "acima da cota de atenção" };
  function chave(s) { return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, ""); }
  function nb(x, c) { if (x != null && Math.abs(x) < .5 * Math.pow(10, -(c || 0))) x = 0; return x == null || isNaN(x) ? "–" : Number(x).toLocaleString("pt-BR", { minimumFractionDigits: c || 0, maximumFractionDigits: c || 0 }); }
  function dm(iso) { return iso ? iso.slice(8, 10) + "/" + iso.slice(5, 7) : ""; }
  function hm(iso) { return iso ? iso.slice(11, 13) + "h" + iso.slice(14, 16) : ""; }
  var COR_SECA = ["#dfeee0", "#ffff00", "#fcd37f", "#ffaa00", "#e60000", "#730000"];
  // o que fazer em cada tipo de alerta (orientações usuais da Defesa Civil)
  var ACAO = {
    chuva: "Evite áreas alagáveis e encostas; não atravesse ruas alagadas.",
    tempestade: "Abrigue-se em local fechado; fique longe de árvores, postes e estruturas metálicas.",
    calor: "Beba água, evite o sol das 10h às 16h e cuide de idosos e crianças.",
    indcalor: "Sensação de calor perigosa: beba água, procure sombra e ambientes ventilados.",
    umidade: "Beba água, evite exercícios ao ar livre à tarde e umidifique os ambientes.",
    vento: "Cuidado com queda de árvores, telhas e objetos soltos.",
    fogo: "Não queime lixo nem faça queimadas; viu fogo, ligue 193."
  };
  // ondas (altura significativa, m) — mesmas faixas do painel Ondas e marés
  var MARCAT = [[0.5, "Calmo", "#a8d8f0"], [1.25, "Pouco agitado", "#5aa9de"], [2.5, "Moderado", "#1f6fb2"], [4, "Agitado", "#f2a541"], [6, "Muito agitado", "#e4572e"], [99, "Mar grosso", "#9b1d20"]];
  function catMar(h) { for (var i = 0; i < MARCAT.length; i++) if (h < MARCAT[i][0]) return MARCAT[i]; return MARCAT[MARCAT.length - 1]; }
  // idade (h) de uma data ISO do resumo (horário da Bahia, com ou sem fuso)
  function idadeH(iso) { if (!iso) return 1e9; var t = new Date(/[zZ]|[+-]\d\d:\d\d$/.test(iso) ? iso : iso.slice(0, 16) + ":00-03:00").getTime(); return isNaN(t) ? 1e9 : (Date.now() - t) / 36e5; }
  function hojeBA(n) { return new Date(Date.now() - 3 * 36e5 + (n || 0) * 864e5).toISOString().slice(0, 10); }
  // régua com faixas de largura igual e marcador (pos 0–100 %)
  function regua(cores, pos, rotulos, aria) {
    var w = (100 / cores.length).toFixed(3);
    return "<span class='tc-regua tc-enos' role='img' aria-label='" + esc(aria) + "'><span class='tc-barra'>" + cores.map(function (c) { return "<i style='width:" + w + "%;background:" + c + "'></i>"; }).join("") +
      "</span><b class='tc-enos-m' style='left:" + Math.max(1, Math.min(99, pos)).toFixed(1) + "%'></b>" +
      "<span class='tc-regua-l' aria-hidden='true'>" + rotulos.map(function (r) { return "<span>" + esc(r) + "</span>"; }).join("") + "</span></span>";
  }
  // categorias de UV da OMS
  function catUV(v) { return v < 3 ? "baixo" : v < 6 ? "moderado" : v < 8 ? "alto" : v < 11 ? "muito alto" : "extremo"; }
  var MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  function tempoTxt(c) {
    c = +c;
    return c === 0 ? "Céu limpo" : c <= 2 ? "Poucas nuvens" : c === 3 ? "Nublado" : c === 45 || c === 48 ? "Nevoeiro" : c >= 51 && c <= 57 ? "Garoa" :
      c === 61 || c === 80 ? "Chuva fraca" : c === 63 || c === 81 ? "Chuva moderada" : c === 65 || c === 82 ? "Chuva forte" : c >= 95 ? "Trovoadas" : c >= 61 && c <= 67 ? "Chuva" : "";
  }
  // risco de fogo: as classes do índice (alto, muito alto, extremo), não os nomes dos alertas automáticos
  // é a chance de o satélite detectar foco no município, não o perigo do tempo (esse está na página de Focos)
  var NIVFOGO = [null, "Chance alta", "Chance muito alta", "Chance extrema"];
  var CHFOGO = [null, "Chance alta de foco de calor", "Chance muito alta de foco de calor", "Chance extrema de foco de calor"];
  function chip(n, txt) { var v = NIVC[n]; return v ? "<span class='tc-chip-n' style='background:" + v.c + ";color:" + v.t + "'>" + esc(txt || v.n) + "</span>" : ""; }

  function inicio(raiz) {
    var h = "";
    h += "<div class='tc-hero'><h2>Tempo e Clima na Bahia</h2><p>Previsão, alertas, chuva, rios, seca e clima — INEMA.</p>";
    h += "<form class='tc-busca' role='search' autocomplete='off'><div class='tc-cb'><label for='tc-mun' class='inema-sr'>Município</label>" +
      "<input id='tc-mun' role='combobox' aria-autocomplete='list' aria-expanded='false' aria-controls='tc-lista' placeholder='Digite seu município…'>" +
      "<ul id='tc-lista' role='listbox' hidden></ul></div><button type='submit'>Ver previsão</button></form>";
    h += "<p class='tc-geo-l'><button type='button' class='tc-geo' hidden>Usar minha localização</button><span class='tc-msg' role='status'></span></p>";
    h += "<div id='tc-meu'></div>";
    // atalhos para os painéis mais procurados, logo abaixo da previsão (no celular, a lista completa fica 4 telas abaixo)
    h += "<nav aria-label='Atalhos'><ul class='tc-atalhos'>" + [["previsao-por-municipio", "Previsão 6 dias"], ["alertas", "Alertas"], ["chuva-nas-estacoes", "Chuva"], ["rios", "Rios"],
      ["monitor-de-secas", "Seca"], ["ondas-e-mares", "Mar"], ["/inema/boletins", "Boletins"]].map(function (a) { return "<li><a href='" + (a[0].charAt(0) === "/" ? a[0] : RAIZ + "/" + a[0]) + "'>" + a[1] + "</a></li>"; }).join("") + "</ul></nav></div>";
    h += "<div id='tc-perg'></div>";
    h += "<section class='tc-sec' aria-labelledby='tc-h-al'><div class='tc-sec-cab'><div><h3 class='tc-tit' id='tc-h-al'>Alertas automáticos</h3>" +
      "<p class='tc-sub-al'>Calculados por computador a partir da previsão — não são avisos oficiais. Avisos do INEMA: <a href='" + RAIZ + "/sala-de-situacao'>Sala de Situação ›</a></p></div>" +
      "<div class='tc-dias' role='group' aria-label='Dia'><button type='button' data-d='0' aria-pressed='true'>Hoje</button><button type='button' data-d='1' aria-pressed='false'>Amanhã</button></div></div>" +
      "<div id='tc-al' aria-live='polite'><div class='tc-ind tc-esq' aria-hidden='true'></div></div></section>";
    h += "<h3 class='tc-tit'>Agora na Bahia</h3><p class='tc-sub' id='tc-atual'>Carregando…</p>";
    h += "<div class='tc-agora' id='tc-agora'>" + [1, 2, 3, 4].map(function () { return "<div class='tc-ind tc-esq' aria-hidden='true'></div>"; }).join("") + "</div>";
    h += "<h3 class='tc-tit'>Próximos meses</h3><div class='tc-agora' id='tc-clima'><div class='tc-ind tc-esq' aria-hidden='true'></div></div>";
    h += "<h3 class='tc-tit'>O que você procura?</h3><ul class='tc-chips'>" + G.map(function (g) { return "<li><a href='#" + g.id + "'>" + svg(g.ic, g.cor) + esc(g.nome) + "</a></li>"; }).join("") + "</ul>";
    h += "<div class='tc-grupos' style='margin-top:1rem'>";
    G.forEach(function (g) {
      h += "<section class='tc-g' id='" + g.id + "' style='--c:" + g.cor + "' aria-labelledby='tc-h-" + g.id + "'><h4 id='tc-h-" + g.id + "'>" + svg(g.ic, g.cor) + esc(g.nome) + "</h4><p class='p'>" + esc(g.perg) + "</p><ul>";
      g.itens.forEach(function (it) {
        if (it[3] === "interno") return;
        var ext = /^https?:/.test(it[0]);
        h += "<li><a href='" + href(it[0]) + "'" + (ext ? " target='_blank' rel='noopener'" : "") + "><b class='" + (ext ? "tc-ext" : "") + "'>" + esc(it[1]) + "</b><span>" + esc(it[2]) + (ext ? " (site externo)" : "") + "</span></a></li>";
      });
      h += "</ul></section>";
    });
    h += "</div>";
    h += "<div class='tc-rod'><p><b>Boletins e publicações:</b> <a href='/inema/boletins'>todos os boletins do INEMA</a> (boletim agrometeorológico semanal, monitoramento mensal das TSMs e outros).</p>";
    h += "<p>Os alertas desta página são calculados automaticamente a partir dos modelos; os alertas do INEMA são emitidos pela <a href='" + RAIZ + "/sala-de-situacao'>Sala de Situação</a>. As previsões indicam probabilidades e podem mudar a cada atualização. Em emergências, ligue <b>199</b> (Defesa Civil) ou <b>193</b> (Corpo de Bombeiros).</p>";
    h += "<p>Fontes: INEMA (estações e Sala de Situação), ECMWF, NOAA (GFS, NMME, CPC), INPE, CHIRPS, ANA, Monitor de Secas e Open-Meteo. Horários no fuso da Bahia.</p></div>";
    raiz.innerHTML = h; campoInicio(document.getElementById("tc-perg"));
    if (location.hash) { var a = document.getElementById(location.hash.slice(1)); if (a) a.scrollIntoView(); }

    var R = null, DIA = new Date(Date.now() - 3 * 36e5).getUTCHours() >= 15 ? 1 : 0, DIA_AUTO = DIA === 1, LISTA = [], ATIVO = -1;
    // posição de "hoje" (relógio do aparelho, horário da Bahia) nas datas do resumo: 0 normalmente; 1 se o resumo é de ontem
    // (logo após a meia-noite ou cache antigo); -1 se não serve para hoje nem amanhã
    function iDia(rel) { if (!R) return -1; var i = R.datas.indexOf(hojeBA(rel)); return i; }
    var $ = function (s) { return raiz.querySelector(s); };
    var inp = $("#tc-mun"), lst = $("#tc-lista"), msg = $(".tc-msg");
    function guarda(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* modo privado */ } }
    function pega(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

    // ---- município: busca tolerante (sem acento, maiúsculas), localização opcional, último escolhido guardado no aparelho
    function acha(txt) {
      var k = chave(txt); if (!k || !R) return [];
      var ini = [], meio = [];
      R.mun.forEach(function (m) { var c = chave(m[0]); if (c.indexOf(k) === 0) ini.push(m); else if (c.indexOf(k) > 0) meio.push(m); });
      return ini.concat(meio).slice(0, 8);
    }
    function mostraLista() {
      LISTA = acha(inp.value); ATIVO = -1;
      lst.innerHTML = LISTA.map(function (m, i) { return "<li role='option' id='tc-op" + i + "' data-i='" + i + "'>" + esc(m[0]) + "</li>"; }).join("");
      var vis = LISTA.length > 0 && inp.value.length > 1;
      lst.hidden = !vis; inp.setAttribute("aria-expanded", vis ? "true" : "false"); inp.removeAttribute("aria-activedescendant");
    }
    function marca(i) {
      ATIVO = i;
      [].forEach.call(lst.children, function (li, j) { li.setAttribute("aria-selected", j === i ? "true" : "false"); });
      if (i >= 0) inp.setAttribute("aria-activedescendant", "tc-op" + i);
    }
    function escolhe(m) {
      if (!m) return;
      inp.value = m[0]; lst.hidden = true; inp.setAttribute("aria-expanded", "false");
      ESCOLHEU = m[0]; guarda("inema-tc-mun", m[0]); meu(m, "salvo"); msg.textContent = "";
      var c = $("#tc-meu"); if (c.scrollIntoView) c.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
    inp.addEventListener("input", mostraLista);
    inp.addEventListener("keydown", function (e) {
      if (lst.hidden) return;
      if (e.key === "ArrowDown") { e.preventDefault(); marca(Math.min(ATIVO + 1, LISTA.length - 1)); }
      else if (e.key === "ArrowUp") { e.preventDefault(); marca(Math.max(ATIVO - 1, 0)); }
      else if (e.key === "Escape") { lst.hidden = true; inp.setAttribute("aria-expanded", "false"); }
      else if (e.key === "Enter" && ATIVO >= 0) { e.preventDefault(); escolhe(LISTA[ATIVO]); }
    });
    lst.addEventListener("mousedown", function (e) { var li = e.target.closest("li"); if (li) { e.preventDefault(); escolhe(LISTA[+li.getAttribute("data-i")]); } });
    $(".tc-busca").addEventListener("submit", function (e) {
      e.preventDefault();
      var r = acha(inp.value);
      if (!R) { location.href = RAIZ + "/previsao-por-municipio?municipio=" + encodeURIComponent(inp.value); return; }
      var exato = r.filter(function (m) { return chave(m[0]) === chave(inp.value); })[0];
      if (exato || r.length === 1) escolhe(exato || r[0]);
      else msg.textContent = r.length ? "Escolha um dos municípios da lista." : "Município não encontrado. Confira o nome (são os 417 municípios da Bahia).";
    });
    // ---- localização: ao entrar, a faixa abre na cidade onde a pessoa está (o navegador pergunta na primeira vez). A última pesquisada, ou
    // Salvador como exemplo, só aparece se a localização for negada, falhar, der fora da Bahia ou demorar mais de 3 segundos
    var GEO = !!navigator.geolocation && window.isSecureContext !== false, ORIG = "", ESPERA = false, TENTOU = false, ESCOLHEU = null;   // ESCOLHEU: cidade que a pessoa buscou nesta visita
    function proximo(la, lo) {
      var best = null, dmin = 1e9;
      (R ? R.mun : []).forEach(function (m) { if (!m[1]) return; var d = Math.pow(m[1][0] - la, 2) + Math.pow((m[1][1] - lo) * Math.cos(la * Math.PI / 180), 2); if (d < dmin) { dmin = d; best = m; } });
      return best && dmin <= 1 ? best : null;
    }
    function localiza(silencioso) {
      if (!GEO) return;
      if (!silencioso) msg.textContent = "Procurando sua localização…";
      navigator.geolocation.getCurrentPosition(function (p) {
        var m = proximo(p.coords.latitude, p.coords.longitude);
        if (!m) { if (!silencioso) msg.textContent = "Sua localização parece estar fora da Bahia. Digite o município."; return; }
        ESCOLHEU = null; meu(m, "geo"); msg.textContent = "";
      }, function () { if (!silencioso) msg.textContent = "Não foi possível obter a localização. Digite o município."; }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 3600000 });
    }
    function autoLocaliza() {
      if (TENTOU || !GEO) return;
      TENTOU = ESPERA = true;
      var desiste = function () { if (ESPERA) { ESPERA = false; cidade(); } };
      setTimeout(desiste, 3000);   // a resposta que chegar depois ainda vale, se a pessoa não tiver escolhido outra cidade
      navigator.geolocation.getCurrentPosition(function (p) {
        var m = proximo(p.coords.latitude, p.coords.longitude); if (!m) return desiste();
        ESPERA = false; if (!ESCOLHEU) meu(m, "geo");
      }, desiste, { enableHighAccuracy: false, timeout: 10000, maximumAge: 6e5 });
    }
    // cidade da faixa: a escolhida nesta visita > a localização > a última pesquisada > Salvador como exemplo
    function cidade() {
      var acha1 = function (n) { return n && R.mun.filter(function (x) { return x[0] === n; })[0]; }, h = $("#tc-h-meu"), m = acha1(ESCOLHEU);
      if (m) return meu(m, "salvo");
      if (ORIG === "geo" && h && (m = acha1(h.getAttribute("data-n")))) return meu(m, "geo");
      if (ESPERA) { $("#tc-meu").innerHTML = "<section class='tc-meu tc-meu-esp'><p role='status'>📍 Procurando a sua cidade…</p></section>"; return; }
      m = acha1(pega("inema-tc-mun")); meu(m || acha1("Salvador") || R.mun[0], m ? "ultima" : "padrao");
    }

    function icone(c) {
      c = +c;
      return c === 0 ? "☀️" : c <= 2 ? "🌤️" : c === 3 ? "☁️" : c === 45 || c === 48 ? "🌫️" : c >= 95 ? "⛈️" : c === 65 || c === 82 ? "🌧️" : c >= 51 && c <= 82 ? "🌦️" : "🌡️";
    }
    function diaCard(d, rot, data) {
      if (!d) return "<div class='tc-mp-d'><span class='tc-mp-ic' aria-hidden='true'>–</span><span class='tc-mp-r'>" + rot + "</span><span class='tc-mp-t'>sem previsão</span></div>";
      // chuva só conta a partir de 1 mm no dia (limite usual de "dia com chuva"): abaixo disso, código de chuva/garoa/trovoada
      // do modelo vira "poucas nuvens" no ícone e no texto, para não anunciar chuva por causa de 0,1 mm
      // céu pela nebulosidade média do modelo (d[8], %), com os mesmos cortes da página Previsão por município
      var LIM = 1, mm = +d[2] || 0, cod = +d[3], tipos = d[7] || {}, nv = d[8];
      var molhado = (cod >= 51 && cod <= 67) || (cod >= 80 && cod <= 82) || cod >= 95;
      if (molhado && mm < LIM) { molhado = false; cod = -1; if (nv == null) nv = 55; }
      var nevoa = cod === 45 || cod === 48;
      if (nv == null && !molhado && !nevoa) nv = { 0: 10, 1: 30, 2: 55, 3: 85 }[cod];
      var tt = molhado || nevoa || nv == null ? tempoTxt(cod) : nv <= 20 ? "Céu claro" : nv <= 40 ? "Poucas nuvens" : nv <= 70 ? "Parcialmente nublado" : "Nublado";
      var ic = molhado || nevoa || nv == null ? icone(cod) : nv <= 20 ? "☀️" : nv <= 40 ? "🌤️" : nv <= 70 ? "⛅" : "☁️";
      var chv = mm >= LIM ? nb(mm, mm < 10 ? 1 : 0) + " mm" : mm > 0 ? "menos de 1 mm" : "sem chuva";
      var al = Object.keys(tipos).sort(function (a, b) { return tipos[b] - tipos[a]; }).map(function (k) {
        // o cartão mostra a previsão da sede; o alerta vale para o município inteiro. Se a sede não atinge o limiar, dizer isso
        var pv = (d[9] || {})[k], pt = pv == null ? "" : " em parte do município (" + (k === "umidade" ? "mín. " + nb(pv) + "%" : "até " + nb(pv) + " °C") + ")";
        return chip(tipos[k], k === "fogo" ? CHFOGO[tipos[k]] : NIVC[tipos[k]].n + ": " + TIPON[k] + pt);
      }).join(" ");
      var uv = d[5] != null ? Math.round(d[5]) : null;
      return "<div class='tc-mp-d'><span class='tc-mp-ic' aria-hidden='true'>" + ic + "</span><span class='tc-mp-r'>" + rot + " " + dm(data) + "</span>" +
        "<span class='tc-mp-t'><span aria-hidden='true'><i>" + nb(d[0]) + "°</i> / <b>" + nb(d[1]) + "°</b></span><span class='inema-sr'>mínima " + nb(d[0]) + " graus, máxima " + nb(d[1]) + " graus</span></span>" +
        "<span class='tc-mp-x'><span>" + esc(tt) + (tt && chv ? " · " : "") + chv + "</span><span>Umidade mín. " + nb(d[4]) + "%" +
        (uv != null ? " · UV " + uv + " (" + catUV(uv) + (uv >= 3 ? ": use protetor" : "") + ")" : "") + "</span></span>" +
        (al ? "<span class='tc-al-m'>" + al + "</span>" : "") + "</div>";
    }
    // "Em <município>": focos, chuva medida, rio e, no litoral, ondas e próximas marés
    function local(m) {
      var k = chave(m[0]), it = [], F = R.focos, C = R.chuva, V = R.rios, M = R.mar;
      var dd = iDia(0) >= 0 ? m[2 + iDia(0)] : null, tipos = dd && dd[7] || {};
      if (F && F.por_mun) { var nf = F.por_mun[k] || 0; it.push("<span>🔥 <b>" + nf + "</b> foco" + (nf === 1 ? "" : "s") + " em 24 h" + (tipos.fogo ? " · chance de novo foco hoje: " + NIVFOGO[tipos.fogo].replace("Chance ", "") : "") + "</span>"); }
      // dia pluviométrico (9h a 9h): "até 9h" basta quando é de hoje; a data só aparece se o dado for de outro dia
      if (C && C.por_mun && C.por_mun[k] != null) {
        var cf = String(C.fim || "").slice(0, 10), cd = cf && cf !== hojeBA() ? " de " + dm(C.fim) : "";
        it.push("<span title='Chuva medida nas estações nas 24 horas até 9h" + cd + " (dia pluviométrico)'>🌧️ chuva 24 h até 9h" + cd + ": <b>" +
          nb(C.por_mun[k], C.por_mun[k] < 10 && C.por_mun[k] > 0 ? 1 : 0) + " mm</b></span>");
      }
      if (V && V.por_mun && V.por_mun[k]) {
        var r = V.por_mun[k], sn = { emergencia: "acima da cota de emergência", alerta: "acima da cota de alerta", atencao: "acima da cota de atenção", seca: "abaixo da cota de estiagem", normal: "nível normal" }[r[0]];
        it.push("<span>🌊 " + esc(r[1]) + ": <b>" + sn + "</b>" + (r[2] === "sobe" ? " ↑ subindo" : r[2] === "desce" ? " ↓ descendo" : "") + "</span>");
      }
      var mr = M && M.por_mun && M.por_mun[k];
      if (mr && idadeH(M.gerado_em) < 48) {
        var i0m = iDia(0), hs = i0m >= 0 ? mr.hs[i0m] : null, agora = Date.now();   // hs[d] segue as datas do resumo: com resumo de ontem, hoje é d = 1 (antes mostrava o mar de ontem)
        var prox = mr.m.filter(function (e) { return new Date(e[0] + ":00-03:00").getTime() > agora; }).slice(0, 4);
        if (hs != null) it.push("<span>🏖️ mar hoje: <b>" + nb(hs, 1) + " m</b> (" + catMar(hs)[1].toLowerCase() + ")" + (mr.agua ? " · água " + nb(mr.agua, 0) + " °C" : "") + "</span>");
        if (prox.length) it.push("<span>Maré (" + esc(mr.n) + "): <span class='tc-mares'>" + prox.map(function (e) {
          return "<span class='" + (e[2] === "P" ? "p'>▲ alta " : "b'>▼ baixa ") + (e[0].slice(0, 10) !== hojeBA() ? "amanhã " : "") + e[0].slice(11, 13) + "h" + e[0].slice(14, 16) + " (" + nb(e[1], 1) + " m)</span>";
        }).join("") + "</span> <a href='" + RAIZ + "/ondas-e-mares'>tábua ›</a></span>");
      }
      return it.length ? "<div class='tc-loc'><span class='tc-loc-t'>Em " + esc(m[0]) + " agora</span>" + it.join("") + "</div>" : "";
    }
    function meu(m, orig) {
      var c = $("#tc-meu");
      if (!m) { c.innerHTML = ""; ORIG = ""; return; }
      ORIG = orig || "salvo";
      var u = RAIZ + "/previsao-por-municipio?municipio=" + encodeURIComponent(m[0]);
      var sub = ORIG === "geo" ? "perto de você" : ORIG === "ultima" ? "última pesquisada" : ORIG === "padrao" ? "exemplo" : "";
      // previsão velha: o resumo é refeito toda hora, mas a rodada da previsão pode ter parado
      var i0 = iDia(0), i1 = iDia(1), ip = idadeH(R.previsao_em), aviso = "";
      if (i0 < 0 && i1 < 0) aviso = "Previsão desatualizada: abra a previsão de 6 dias.";
      else if (ip > 30 && ip < 1e8) aviso = "Previsão de " + dm(R.previsao_em) + " às " + hm(R.previsao_em) + ": a atualização automática está atrasada.";
      c.innerHTML = "<section class='tc-meu' aria-labelledby='tc-h-meu'><div class='tc-meu-cab'><h3 id='tc-h-meu' data-n='" + esc(m[0]) + "'>📍 " + esc(m[0]) + (sub ? " <small>(" + sub + ")</small>" : "") + "</h3>" +
        "<span class='tc-meu-a'>" + (GEO && ORIG !== "geo" ? "<button type='button' class='tc-meu-geo'>Minha localização</button>" : "") +
        "<a href='" + RAIZ + "/meu-municipio?municipio=" + encodeURIComponent(m[0]) + "'>Tudo do município ›</a><a href='" + u + "'>6 dias ›</a><button type='button' class='tc-trocar'>Trocar</button></span></div>" +
        "<div class='tc-mp'>" + diaCard(i0 >= 0 ? m[2 + i0] : null, "Hoje", hojeBA()) + diaCard(i1 >= 0 ? m[2 + i1] : null, "Amanhã", hojeBA(1)) + "</div>" +
        (aviso ? "<span class='tc-aviso'>" + aviso + "</span>" : "") + local(m) + "</section>";
      c.querySelector(".tc-trocar").addEventListener("click", function () { inp.value = ""; inp.focus(); });
      var g = c.querySelector(".tc-meu-geo"); if (g) g.addEventListener("click", function () { localiza(false); });
    }

    // ---- alertas automáticos de hoje ou amanhã
    function alertas() {
      // DIA é relativo (0 = hoje, 1 = amanhã pelo relógio do aparelho); j é a posição no resumo
      var j = iDia(DIA), el = $("#tc-al"), A = R.alertas, F = R.fogo, d = j >= 0 && A ? A.dias[j] : null, f = j >= 0 && F ? F.dias[j] : null, linhas = [], maximo = false;
      var dia = DIA ? "amanhã" : "hoje", dataDia = hojeBA(DIA);
      if (!d && !f) { el.innerHTML = "<p class='tc-vazio'>Alertas de " + dia + " indisponíveis no momento. <a href='" + RAIZ + "/alertas'>Abrir o painel de alertas ›</a></p>"; return; }
      function linha(tipo, nome, cont, top, un, link) {
        var tot = cont[0] + cont[1] + cont[2]; if (!tot) return;
        var max = cont[2] ? 3 : cont[1] ? 2 : 1, fogo = tipo === "fogo", NOM = fogo ? NIVFOGO : NIVC.map(function (x) { return x && x.n; });
        if (max === 3 && !fogo) maximo = true;   // risco de fogo extremo não é emergência de Defesa Civil
        linhas.push([max, tot, "<li><a href='" + link + "'><span class='tc-al-n' style='background:" + NIVC[max].c + ";color:" + NIVC[max].t + "'>" + NOM[max] + "</span>" +
          "<span class='tc-al-t'><b>" + esc(nome) + "</b> em " + tot + " município" + (tot > 1 ? "s" : "") +
          " <small>(" + [3, 2, 1].filter(function (n) { return cont[n - 1]; }).map(function (n) { return cont[n - 1] + " " + NOM[n].toLowerCase(); }).join(", ") + ")</small>" +
          // risco de fogo: barra com a parte dos 417 municípios em cada classe (o cinza são os demais)
          (fogo ? "<span class='tc-barra' role='img' title='Parte dos 417 municípios em cada classe' aria-label='De 417 municípios: " + [3, 2, 1].map(function (n) { return cont[n - 1] + " em " + NOM[n].toLowerCase(); }).join(", ") + "; " + Math.max(0, 417 - tot) + " abaixo de chance alta'>" +
            [3, 2, 1].map(function (n) { return cont[n - 1] ? "<i style='width:" + (100 * cont[n - 1] / 417).toFixed(1) + "%;background:" + NIVC[n].c + "'></i>" : ""; }).join("") + "<i style='flex:1;background:#e3e8ed'></i></span>" : "") +
          "<span class='tc-al-top'>" + top.map(function (t) {
            return esc(t[0]) + (t[1] != null && un ? " (" + nb(t[1]) + " " + esc(t[3] || un) + ")" : typeof t[1] === "string" ? " (chance " + esc(t[1].toLowerCase().replace(/o$/, "a")) + ")" : "");
          }).join(" · ") + "</span>" + (ACAO[tipo] ? "<span class='tc-al-o'>" + ACAO[tipo] + "</span>" : "") + "</span></a></li>"]);
      }
      if (d) Object.keys(d.tipos).forEach(function (k) { var t = d.tipos[k]; var vv = { chuva: "chuva24", tempestade: "trov", calor: "temp", indcalor: "ic", umidade: "umid", vento: "vento" }[k];
        linha(k, t.nome, t.cont, t.top, t.un, RAIZ + "/alertas?dia=" + DIA + (vv ? "&var=" + vv : "")); });
      if (f) linha("fogo", "Chance de foco de calor", f.cont, f.top, "", RAIZ + "/focos-de-calor?aba=risco#risco");
      linhas.sort(function (a, b) { return b[0] - a[0] || b[1] - a[1]; });
      var semModelo = !d ? "<p class='tc-vazio'>Alertas de chuva, calor, umidade e vento indisponíveis no momento (modelo atrasado). <a href='" + RAIZ + "/alertas'>Abrir o painel ›</a></p>" : "";
      var velho = A && idadeH(A.gerado_em) > 30 && idadeH(A.gerado_em) < 1e8 ? "<span class='tc-aviso'>Alertas calculados com a previsão de " + dm(A.gerado_em) + ": a atualização automática está atrasada.</span>" : "";
      el.innerHTML = (DIA_AUTO && DIA === 1 ? "<p class='tc-nota' style='margin-top:.3rem'>Mostrando amanhã (já passa das 15h).</p>" : "") + semModelo + velho +
        (linhas.length ? "<ul class='tc-al'>" + linhas.map(function (l) { return l[2]; }).join("") + "</ul>"
          : d ? "<p class='tc-ok'>Nenhum alerta automático para " + dia + " (" + dm(dataDia) + ").</p>" : "") +
        (maximo ? "<p class='tc-emerg'>Em emergência, ligue 199 (Defesa Civil) ou 193 (Corpo de Bombeiros).</p>" : "") +
        "<p class='tc-nota'>Modelo ECMWF" + (A && A.rodada ? " (rodada de " + dm(A.rodada.slice(0, 10)) + ", " + A.rodada.slice(11, 13) + " UTC)" : "") +
        " e índice de risco de incêndio. <a href='" + RAIZ + "/alertas?dia=" + DIA + "'>Ver o mapa de alertas ›</a></p>";
    }
    [].forEach.call(raiz.querySelectorAll(".tc-dias button"), function (b) {
      b.setAttribute("aria-pressed", +b.getAttribute("data-d") === DIA ? "true" : "false");
      b.addEventListener("click", function () {
        DIA = +b.getAttribute("data-d"); DIA_AUTO = false;
        [].forEach.call(raiz.querySelectorAll(".tc-dias button"), function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
        if (R) alertas();
      });
    });

    // ---- cartões
    function card(link, rot, val, det, extra) {
      return "<a class='tc-ind" + (extra || "") + "' href='" + link + "'><span class='r'>" + esc(rot) + "</span><span class='v'>" + val + "</span><span class='d'>" + det + "</span></a>";
    }
    function indisp(link, rot) { return card(link, rot, "—", "Dado indisponível no momento. Abra o painel."); }
    // ENOS: fase em texto + régua de −3 a +3 °C (La Niña em azul, neutro em cinza, El Niño em vermelho) com marcador no índice
    function cartaoEnos(K) {
      var EI = K.enos_idx, sit = K.enos_sit || (K.enos === "Neutro" ? "neutro" : "em_curso"), ref = K.enos_ref;
      var val = sit === "em_curso" ? K.enos + (K.enos_int ? " " + K.enos_int : "") : "Neutro";
      var cor = sit === "em_curso" ? (K.enos === "El Niño" ? "#b2182b" : "#2166ac") : "#4b5563";
      var det = sit === "em_curso" ? (K.enos === "El Niño" ? "Costuma trazer chuvas irregulares e mais calor na Bahia." : "Costuma trazer mais chuva no norte e no semiárido da Bahia.")
        : sit === "vigilancia" ? "Sem El Niño nem La Niña no momento, mas a NOAA está em vigilância: " + ref + " pode se formar nos próximos meses."
        : sit === "encerrado" ? "O " + ref + " terminou; o Pacífico voltou à neutralidade."
        : "Sem El Niño nem La Niña no momento.";
      var regua = "";
      if (EI) {
        var v = Math.max(-3, Math.min(3, EI.v)), pos = (v + 3) / 6 * 100, sv = (EI.v > 0 ? "+" : "") + nb(EI.v, 2) + " °C";
        // 12 trechos de 0,5 °C de −3 a +3: muito forte (|x| ≥ 2), forte, moderado, fraco e neutro (−0,5 a +0,5, os dois do meio)
        var cores = ["#2166ac", "#2166ac", "#4393c3", "#92c5de", "#d1e5f0", "#e0e0e0", "#e0e0e0", "#fddbc7", "#f4a582", "#d6604d", "#b2182b", "#b2182b"];
        var segs = ""; for (var j = 0; j < 12; j++) segs += "<i style='width:" + (100 / 12).toFixed(3) + "%;background:" + cores[j] + "'></i>";
        regua = "<span class='tc-enos' role='img' aria-label='Índice " + EI.nome + " " + sv + ": de La Niña (azul, à esquerda) a El Niño (vermelho, à direita)'>" +
          "<span class='tc-barra tc-enos-b'>" + segs + "</span><b class='tc-enos-m' style='left:" + pos.toFixed(1) + "%'></b>" +
          "<span class='tc-enos-l' aria-hidden='true'><span>La Niña</span><span>Neutro</span><span>El Niño</span></span></span>" +
          "Índice " + EI.nome + (EI.nome === "RONI" ? ", que já desconta o aquecimento geral dos oceanos" : "") + ": " + sv + " em " + esc(EI.per) + ". ";
      }
      return "<a class='tc-ind' href='" + RAIZ + "/oceanos-el-nino'><span class='r'>Oceano Pacífico · El Niño / La Niña</span><span class='v' style='color:" + cor + "'>" + esc(val) + "</span>" +
        "<span class='d'>" + regua + esc(det) + "</span></a>";
    }
    function agora() {
      var c = [], F = R.focos, C = R.chuva, V = R.rios, S = R.seca, K = R.clima;
      // focos de calor nas últimas 24 h
      if (F) {
        var dif = F.ant ? Math.round(100 * (F.n - F.ant) / F.ant) : null;
        var compara = F.ant == null ? "" : F.ant >= 10 ? "Nas 24 h anteriores: " + nb(F.ant) + " (" + (dif > 0 ? "+" : "") + dif + "%). "
          : F.n >= 3 * Math.max(F.ant, 1) && F.n >= 10 ? "Muito acima das 24 h anteriores (" + nb(F.ant) + "). " : "Nas 24 h anteriores: " + nb(F.ant) + ". ";
        // focos do mês x mesmo período dos anos anteriores: régua por percentis da série de referência
        var Fm = F.mes, rm = "";
        if (Fm && Fm.p) {
          var P = Fm.p, cls = Fm.n > P[3] ? 4 : Fm.n > P[2] ? 3 : Fm.n > P[1] ? 2 : Fm.n >= P[0] ? 1 : 0;
          var nomeF = ["abaixo do normal", "normal", "acima do normal", "muito acima do normal", "recorde"][cls];
          // posição: cada faixa ocupa 1/5 da régua; dentro da faixa, interpolação linear
          var lim = [0, P[0], P[1], P[2], P[3], P[3] * 1.5 || 1], a = lim[cls], b = lim[cls + 1], pos = 20 * cls + 20 * Math.min(1, (Fm.n - a) / ((b - a) || 1));
          rm = regua(["#2e7d32", "#9ccc65", "#ffd400", "#ff8c00", "#b71c1c"], pos, ["Abaixo", "Normal", "Acima", "Muito acima", "Recorde"],
            "Focos no mês: " + Fm.n + ", " + nomeF + " (média " + Fm.media + ")") +
            "No mês (até dia " + +Fm.ate.slice(8, 10) + "): <b>" + nb(Fm.n) + "</b> focos, " + nomeF + " — média de " + nb(Fm.media) + " no mesmo período em " + Fm.anos[0] + "–" + Fm.anos[1] + ". ";
        }
        c.push(card(RAIZ + "/focos-de-calor", "Focos de calor · 24 h", nb(F.n), (F.n ? "em " + F.mun + " município" + (F.mun > 1 ? "s" : "") + (F.top.length ? "; mais em " + F.top.map(function (t) { return esc(t[0]) + " (" + t[1] + ")"; }).join(", ") : "") + ". " : "") +
          compara + rm + "Satélite de referência do INPE, até " + dm(F.ate) + " às " + hm(F.ate) + "." +
          (idadeH(F.ate) > 30 && idadeH(F.ate) < 1e8 ? "<span class='tc-aviso'>Dados de focos atrasados.</span>" : "")));
      } else c.push(indisp(RAIZ + "/focos-de-calor", "Focos de calor · 24 h"));
      // chuva medida nas estações do SEIA no último dia pluviométrico completo (9h a 9h; só a partir de 5 mm)
      var EST = RAIZ + "/chuva-nas-estacoes";
      if (C && C.fim) {
        var dmC = function (s) { return s.slice(8, 10) + "/" + s.slice(5, 7); };
        var per = "das 9h de " + dmC(C.ini) + " às 9h de " + dmC(C.fim);
        c.push(C.top.length
          ? card(EST, "Chuva medida · 24 h", nb(C.top[0][2], 1) + " mm", "em " + esc(C.top[0][1] || C.top[0][0]) + " (estação " + esc(C.top[0][0]) + "), " + per + "." +
            (C.top.length > 1 ? " Depois: " + C.top.slice(1, 3).map(function (t) { return esc(t[1] || t[0]) + " " + nb(t[2], 1) + " mm"; }).join(", ") + "." : "") +
            " " + C.n_acima + " de " + C.n_est + " estações do SEIA com " + nb(C.limiar) + " mm ou mais" +
            (C.n_mun_acima ? ", em " + C.n_mun_acima + " município" + (C.n_mun_acima > 1 ? "s" : "") : "") + ".")
          : card(EST, "Chuva medida · 24 h", "Sem chuva significativa", "nas estações do SEIA " + per + ": nenhuma das " + C.n_est + " estações registrou " + nb(C.limiar) + " mm ou mais" +
            (C.max ? " (maior valor: " + nb(C.max, 1) + " mm)." : ".")));
      } else c.push(indisp(EST, "Chuva medida · 24 h"));
      // rios
      if (V) {
        // régua da situação (estiagem → normal → atenção → alerta → emergência), só com estações que têm leitura e cotas de referência,
        // e a tendência das últimas horas (subindo / estável / descendo)
        var k = V.cont, cheia = k.emergencia + k.alerta + k.atencao;
        // estiagem em areia (não marrom) para não confundir com o verde do normal em daltonismo vermelho-verde
        var RS = [["seca", "Estiagem", "#d8a43a"], ["normal", "Normal", "#2e7d32"], ["atencao", "Atenção", "#ffd400"], ["alerta", "Alerta", "#ff8c00"], ["emergencia", "Emergência", "#d7191c"]];
        var aval = RS.reduce(function (s, r) { return s + (k[r[0]] || 0); }, 0);
        var val = cheia ? cheia + " estaç" + (cheia > 1 ? "ões" : "ão") + " em cheia" : k.seca ? k.seca + " estaç" + (k.seca > 1 ? "ões" : "ão") + " em estiagem" : aval ? "Níveis normais" : "Sem dados suficientes";
        var det = cheia ? V.destaque.slice(0, 3).map(function (d) { return esc(d[1] || d[0]) + (d[2] ? " em " + esc(d[2]) : "") + ": " + SITN[d[3]]; }).join("; ") + "." : "";
        if (aval) {
          det += "<span class='tc-barra' role='img' aria-label='" + RS.map(function (r) { return r[1] + " " + (k[r[0]] || 0); }).join(", ") + "'>" +
            RS.map(function (r) { var x = k[r[0]] || 0; return x ? "<i style='width:" + (100 * x / aval).toFixed(1) + "%;background:" + r[2] + "'></i>" : ""; }).join("") + "</span>" +
            "<span class='tc-leg' aria-hidden='true'>" + RS.map(function (r) { var x = k[r[0]] || 0; return "<span" + (x ? "" : " class='tc-leg-0'") + "><i style='background:" + r[2] + "'></i>" + r[1] + " <b>" + x + "</b></span>"; }).join("") + "</span>" +
            "<small style='display:block;margin-top:.2rem'>Entre as " + aval + " estações com leitura nas últimas 24 h e cotas de referência.</small>";
        }
        var T = V.tend || (V.subindo != null ? { sobe: V.subindo } : null);
        if (T) det += "<span class='tc-tend'><span class='tc-tend-t'>Últimas " + (V.tend_h || 6) + " h:</span>" +
          [["sobe", "↑", "subindo", "#c0392b"], ["estavel", "→", "estáveis", "#4a7339"], ["desce", "↓", "descendo", "#1f6fb2"]].filter(function (t) { return T[t[0]] != null; })
            .map(function (t) { return "<span><b style='color:" + t[3] + "'>" + t[1] + " " + T[t[0]] + "</b> " + t[2] + "</span>"; }).join("") + "</span>";
        if (V.exc && V.exc.length) { var x0 = V.exc[0], cap = function (s) { return String(s || "").toLowerCase().replace(/(^|[\s-])([a-zà-ú])/g, function (a, b, d) { return b + d.toUpperCase(); }).replace(/ (D[aeo]s?|E|Ou) /g, function (q) { return q.toLowerCase(); }); };
          det += "<small style='display:block;margin-top:.35rem;color:#6b4500'><b>Fora do comum:</b> " + esc(cap(x0[0])) + " (" + esc(cap(x0[1])) + ") com a " + esc(x0[3]) + (V.n_exc > 1 ? ". Mais " + (V.n_exc - 1) + " estaç" + (V.n_exc > 2 ? "ões" : "ão") + " no painel." : ".") + "</small>"; }
        c.push(card(RAIZ + "/rios", "Rios", val, det, cheia ? " tc-ind-al" : ""));
      } else c.push(indisp(RAIZ + "/rios", "Rios"));
      // seca
      if (S) {
        var p = S.pct, grave = (p[3] || 0) + (p[4] || 0) + (p[5] || 0), alguma = 100 - (p[0] || 0), mes = MESES[+S.mes.slice(5, 7) - 1] + " de " + S.mes.slice(0, 4);
        var corS = grave >= 50 ? "#b42318" : grave >= 20 ? "#c2410c" : alguma >= 20 ? "#a16207" : "";
        c.push(card(RAIZ + "/monitor-de-secas", "Seca · " + mes, corS ? "<span style='color:" + corS + "'>" + nb(grave) + "% da Bahia</span>" : nb(grave) + "% da Bahia", "em seca grave ou pior; " + nb(alguma) + "% com alguma seca. Monitor de Secas" + (S.pub ? ", publicado em " + dm(S.pub) : "") + "." +
          "<span class='tc-barra' role='img' aria-label='" + S.classes.map(function (n, i) { return n + " " + nb(p[i]) + "%"; }).join(", ") + "'>" +
          p.map(function (x, i) { return x > 0 ? "<i style='width:" + x + "%;background:" + COR_SECA[i] + "'></i>" : ""; }).join("") + "</span>" +
          "<span class='tc-leg' aria-hidden='true'>" + S.classes.map(function (n, i) { return "<span><i style='background:" + COR_SECA[i] + "'></i>" + esc(n) + "</span>"; }).join("") + "</span>"));
      } else c.push(indisp(RAIZ + "/monitor-de-secas", "Seca"));
      // vegetação (VHI, satélite): % da área com estresse — régua em 3 trechos coerentes com o número
      var VG = R.vegetacao;
      if (VG && VG.est != null) {
        var sev = VG.sev || 0, lev = Math.max(0, VG.est - sev), ok = Math.max(0, 100 - VG.est);
        var d4 = VG.est4 != null ? VG.est - VG.est4 : null;
        c.push(card(RAIZ + "/vegetacao", "Vegetação · semana " + VG.sem[1], nb(VG.est) + "% da Bahia", "com a vegetação estressada (índice VHI abaixo de 40); " + nb(sev) + "% em estresse severo." +
          "<span class='tc-barra' role='img' aria-label='Estresse severo " + nb(sev) + "%, estresse " + nb(lev) + "%, normal ou favorável " + nb(ok) + "%'>" +
          [[sev, "#c0392b"], [lev, "#f6a04d"], [ok, "#7cb86b"]].map(function (x) { return x[0] > 0 ? "<i style='width:" + x[0] + "%;background:" + x[1] + "'></i>" : ""; }).join("") + "</span>" +
          "<span class='tc-leg' aria-hidden='true'><span><i style='background:#c0392b'></i>Severo</span><span><i style='background:#f6a04d'></i>Estresse</span><span><i style='background:#7cb86b'></i>Normal ou favorável</span></span>" +
          (d4 != null ? "<small style='display:block;margin-top:.2rem'>" + (Math.abs(d4) < 2 ? "Estável em relação a 4 semanas atrás." : (d4 > 0 ? "Piorou " : "Melhorou ") + Math.abs(d4) + " pontos em 4 semanas.") +
            (VG.est52 != null ? " Há um ano: " + VG.est52 + "%." : "") + " Satélite NOAA, semana até " + dm(VG.data) + ".</small>" : "")));
      }
      // mar: maior onda prevista nas próximas 72 h e indicativo de ressaca
      var MR = R.mar;
      if (MR && MR.max && idadeH(MR.gerado_em) < 48) {
        var cm = catMar(MR.max.hs), ic = MARCAT.indexOf(cm), lo = ic ? MARCAT[ic - 1][0] : 0, hi = ic < 5 ? cm[0] : 9;
        var pm = (ic + Math.min(1, (MR.max.hs - lo) / (hi - lo))) / MARCAT.length * 100, res = MR.ressaca && MR.ressaca.length;
        c.push(card(RAIZ + "/ondas-e-mares", "Mar · próximas " + MR.h + " h", (res ? "<span style='color:#b42318'>Risco de ressaca</span>" : "Ondas até " + nb(MR.max.hs, 1) + " m"),
          (res ? "Ondas de 2,5 m ou mais com vento forte em " + MR.ressaca.map(esc).join(", ") + " a partir de " + dm(MR.ressaca_t) + " às " + hm(MR.ressaca_t) + ". Ondas até " + nb(MR.max.hs, 1) + " m. "
            : "Mar " + cm[1].toLowerCase() + " no pior ponto do litoral (" + esc(MR.max.mun) + ", " + dm(MR.max.t) + " às " + hm(MR.max.t) + "). ") +
          regua(MARCAT.map(function (x) { return x[2]; }), pm, ["Calmo", "Moderado", "Mar grosso"], "Maior onda prevista " + nb(MR.max.hs, 1) + " metros, mar " + cm[1].toLowerCase()) +
          "Previsão por modelo; não substitui os avisos da Marinha.", res ? " tc-ind-al" : ""));
      }
      $("#tc-agora").innerHTML = c.join("");
      // próximos meses
      var cl = [];
      if (K && K.tend && K.tend.dom) {
        // o valor grande é o cenário (não o percentual, que se lia como "chance de chuva")
        var T = K.tend, cen = { b: "Abaixo do normal", a: "Acima do normal", n: "Perto do normal", s: "Incerto" }[T.dom];
        if (T.sinal === false) cen = "Sem sinal confiável";
        var frase = T.sinal === false ? "Não há prova de que os modelos acertem mais que a sorte para " + T.mes.toLowerCase() + " na Bahia. Use a média histórica."
          : T.dom === "s" ? "Os modelos não indicam se " + T.mes.toLowerCase() + " terá mais ou menos chuva que o normal em " + nb(T.pct) + "% da Bahia."
          : "É o cenário mais provável para a chuva em " + nb(T.pct) + "% da área da Bahia.";
        cl.push(card(RAIZ + "/tendencia-climatica", "Chuva em " + T.mes.toLowerCase(), cen, esc(frase) + " Veja os mapas e a confiabilidade no painel."));
      } else cl.push(indisp(RAIZ + "/tendencia-climatica", "Tendência climática"));
      cl.push(K && K.enos ? cartaoEnos(K) : indisp(RAIZ + "/oceanos-el-nino", "Oceano Pacífico"));
      $("#tc-clima").innerHTML = cl.join("");
    }

    function mostra(r, doCache) {
      if (!r || r.v !== 1 || !r.mun) return false;
      R = r;
      var g = r.gerado_em, velho = (Date.now() - new Date(g).getTime()) / 36e5;
      $("#tc-atual").textContent = "Atualizado em " + dm(g) + " às " + hm(g) + (velho > 3 ? " (dados antigos: a atualização automática está atrasada)" : "") + (doCache ? " · atualizando…" : "") + ".";
      alertas(); agora();
      autoLocaliza(); cidade();
      return true;
    }
    var cache = null; try { cache = JSON.parse(pega("inema-tc-resumo") || "null"); } catch (e) { cache = null; }
    if (cache) mostra(cache, true);
    var LOCAL = raiz.getAttribute("data-dados");
    // lê pela versão do info.json; só se vier com mais de 75 min (info.json parado no cache do jsDelivr) lê também direto do ramo
    // e fica com o mais novo — assim, normalmente, o resumo é baixado uma vez só
    var direto = function () { return json(CDN.replace("@main/", "@dados-inicio/") + "inicio/resumo.json"); };
    var novo = function (a, b) { return !a ? b : !b ? a : new Date(b.gerado_em) > new Date(a.gerado_em) ? b : a; };
    var prom = LOCAL ? json(LOCAL) : !window.INEMA ? direto() :
      INEMA.dados("dados-inicio", "inicio/resumo.json").catch(function () { return null; }).then(function (a) {
        if (a && idadeH(a.gerado_em) <= 1.25) return a;     // o robô roda de hora em hora
        return direto().catch(function () { return null; }).then(function (b) { var r = novo(a, b); if (!r) throw new Error("sem dados"); return r; });
      });
    prom.then(function (r) {
      // nunca troca o que está na tela por um resumo mais velho (cache do aparelho mais novo que o da CDN)
      r = LOCAL ? r : novo(cache, r);
      if (cache && r === cache) { $("#tc-atual").textContent = $("#tc-atual").textContent.replace(" · atualizando…", ""); return; }
      if (cache && r.gerado_em === cache.gerado_em) { $("#tc-atual").textContent = $("#tc-atual").textContent.replace(" · atualizando…", ""); return; }
      if (mostra(r, false)) guarda("inema-tc-resumo", JSON.stringify(r));
    }).catch(function () {
      if (R) { $("#tc-atual").textContent = "Mostrando os dados de " + dm(R.gerado_em) + " às " + hm(R.gerado_em) + " (sem conexão com o servidor de dados)."; return; }
      $("#tc-atual").textContent = "Não foi possível carregar os indicadores agora. Os painéis abaixo continuam disponíveis.";
      $("#tc-al").innerHTML = "<p class='tc-vazio'>Alertas indisponíveis no momento. <a href='" + RAIZ + "/alertas'>Abrir o painel de alertas ›</a></p>";
      $("#tc-agora").innerHTML = [["/focos-de-calor", "Focos de calor"], ["/chuva-nas-estacoes", "Chuva medida"], ["/rios", "Rios"], ["/monitor-de-secas", "Seca"]].map(function (x) { return indisp(RAIZ + x[0], x[1]); }).join("");
      $("#tc-clima").innerHTML = indisp(RAIZ + "/tendencia-climatica", "Tendência climática");
    });
  }

  function iniciar() {
    var raiz = document.getElementById("inema-tc");
    if (raiz) inicio(raiz); else barra();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar); else iniciar();
})();
