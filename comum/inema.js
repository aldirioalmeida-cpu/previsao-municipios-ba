/* INEMA · Tempo e Clima — biblioteca comum dos painéis (comum/inema.js)
   Carregada antes dos painéis em todas as páginas de /inema/tempo-e-clima. Reúne:
   1. Guia de estilo: paleta única (inclusive os níveis ok / atenção / alerta / perigo), texto corrido com no mínimo 14 px
      (dados compactos em cartões, chips, tabelas densas e rótulos de mapa: no mínimo 12 px — nada mais de 9 a 11 px),
      cabeçalho padrão (título, "Atualizado em…", downloads), mensagens de carregamento e de erro iguais.
   2. Acessibilidade: foco visível no teclado, alvos de toque de no mínimo 32 px, descrição dos mapas para leitores de tela.
   3. Utilitários usados por vários painéis: carregar JSON, achar a versão atual dos dados (info.json do ramo de dados),
      baixar CSV, baixar PNG de um SVG ou canvas, escapar HTML, formatar números e datas no horário da Bahia.
   Uma correção aqui vale para todos os painéis. Sem dependências; funciona mesmo se carregada depois do painel. */
(function () {
  if (window.INEMA && window.INEMA.versao) return;
  var REPO = "aldirioalmeida-cpu/previsao-municipios-ba";
  var CDN = "https://cdn.jsdelivr.net/gh/" + REPO + "@";

  // ------------------------------------------------------------------ 1. paleta (fonte única das cores)
  var COR = {
    pri: "#0b4f8a", pri2: "#083b68", priClaro: "#e8f0f8",
    txt: "#1d2733", txt2: "#5b6773", borda: "#d7dee6", fundo: "#f5f7fa", branco: "#ffffff",
    foco: "#0b2f55",
    // níveis — os mesmos em todos os painéis (mapa, legenda, cartões)
    ok: "#2e7d32", atencao: "#ffd400", alerta: "#ff8c00", perigo: "#d7191c", semdado: "#eef2f5",
    // texto legível sobre cada nível
    okTxt: "#ffffff", atencaoTxt: "#3a3000", alertaTxt: "#3a1f00", perigoTxt: "#ffffff", semdadoTxt: "#5b6773"
  };
  var NIVEIS = [
    { id: "ok", nome: "Normal", c: COR.ok, t: COR.okTxt },
    { id: "atencao", nome: "Atenção", c: COR.atencao, t: COR.atencaoTxt },
    { id: "alerta", nome: "Alerta", c: COR.alerta, t: COR.alertaTxt },
    { id: "perigo", nome: "Perigo", c: COR.perigo, t: COR.perigoTxt }
  ];
  // raízes dos painéis de Tempo e Clima (o guia vale só dentro delas: o resto do portal não é tocado)
  var RAIZES = ["inema-tc", "inema-prev", "inema-alertas", "inema-boletins", "inema-est", "inema-rios", "inema-fc", "inema-mar",
    "inema-agro", "inema-chuva", "inema-enos", "inema-risco", "inema-sat", "inema-veg", "inema-secas", "inema-clima", "inema-rpga",
    "inema-mod", "inema-iuv", "inema-uv", "inema-normais", "inema-reserv", "inema-ceurh", "inema-mun", "inema-solo", "inema-onda", "inema-queimadas", "inema-tempo"];
  var SEL = RAIZES.map(function (r) { return "#" + r; });
  function em(sufixo) { return SEL.map(function (s) { return "html body " + s + " " + sufixo; }).join(","); }

  var CSS = [
    ":root{--inema-pri:" + COR.pri + ";--inema-pri2:" + COR.pri2 + ";--inema-pri-claro:" + COR.priClaro + ";--inema-txt:" + COR.txt +
      ";--inema-txt2:" + COR.txt2 + ";--inema-borda:" + COR.borda + ";--inema-fundo:" + COR.fundo + ";--inema-foco:" + COR.foco +
      ";--inema-ok:" + COR.ok + ";--inema-atencao:" + COR.atencao + ";--inema-alerta:" + COR.alerta + ";--inema-perigo:" + COR.perigo +
      ";--inema-semdado:" + COR.semdado + ";--inema-r1:6px;--inema-r2:12px}",
    // acessibilidade: foco visível só no teclado; alvos de toque
    // anel escuro com halo branco: visível tanto sobre fundo branco quanto sobre faixas coloridas (o âmbar sozinho dava 1,6:1 no branco)
    em(":focus-visible") + "{outline:3px solid var(--inema-foco)!important;outline-offset:2px;box-shadow:0 0 0 5px #fff!important;border-radius:4px}",
    em("button:not(.leaflet-control *)") + "," + em("select") + "," + em("input:not([type=checkbox]):not([type=radio]):not([type=range])") + "{min-height:32px}",
    em("input[type=checkbox]") + "," + em("input[type=radio]") + "{width:18px;height:18px;accent-color:var(--inema-pri)}",
    em(".inema-sr") + ",.inema-sr{position:absolute!important;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}",
    // o portal manda quebrar palavras em qualquer letra (.field--name-body{word-break:break-word}); no celular as colunas das tabelas
    // encolhiam até uma letra por linha. Dentro das tabelas dos painéis vale a quebra normal (a tabela rola de lado)
    "@media (max-width:900px){" + em("th") + "," + em("td") + "," + em("th *") + "," + em("td *") + "{word-break:normal;overflow-wrap:normal}}",
    // cabeçalho padrão
    em(".inema-cab") + "{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:8px 16px;margin:0 0 14px;padding:0 0 10px;border-bottom:1px solid var(--inema-borda)}",
    em(".inema-tit") + "{font-size:1.45rem!important;line-height:1.2;margin:0 0 4px!important;color:var(--inema-txt)!important;font-weight:700}",
    em(".inema-atual") + "{font-size:14px!important;color:var(--inema-txt2)!important;margin:0!important}",
    em(".inema-dl") + "{display:flex;flex-wrap:wrap;gap:6px}",
    em(".inema-bt-dl") + "{display:inline-flex;align-items:center;gap:6px;min-height:34px;padding:6px 12px!important;border:1px solid var(--inema-pri)!important;border-radius:999px!important;background:#fff!important;color:var(--inema-pri)!important;font-size:14px!important;font-weight:600;cursor:pointer;text-decoration:none}",
    em(".inema-bt-dl:hover") + "{background:var(--inema-pri-claro)!important}",
    // mensagens de carregamento e de erro (iguais em todos os painéis)
    // sem !important no display: o painel continua podendo esconder a caixa quando termina de carregar
    em(".inema-carregando") + "{display:flex;align-items:center;gap:10px;padding:18px 16px!important;margin:8px 0;background:var(--inema-fundo)!important;border:1px solid var(--inema-borda)!important;border-radius:var(--inema-r2)!important;color:var(--inema-txt2)!important;font-size:15px!important;text-align:left!important}",
    em(".inema-carregando[hidden]") + "{display:none}",
    em(".inema-carregando::before") + "{content:'';flex:none;width:18px;height:18px;border-radius:50%;border:3px solid #c9d6e3;border-top-color:var(--inema-pri);animation:inema-gira 1s linear infinite}",
    em(".inema-erro") + "{display:block;padding:12px 16px!important;margin:8px 0;background:#fdecea!important;border:1px solid #f5b5ad!important;border-left:5px solid var(--inema-perigo)!important;border-radius:var(--inema-r1)!important;color:#7f1d14!important;font-size:15px!important}",
    em(".inema-erro button") + "{margin-left:8px}",
    "@keyframes inema-gira{to{transform:rotate(360deg)}}",
    // ferramentas dos mapas (maximizar e ir para uma coordenada) — valem em qualquer mapa Leaflet dos painéis
    ".inema-mf a{display:flex!important;align-items:center;justify-content:center;width:30px;height:30px;color:#1d2733!important;background:#fff;cursor:pointer}",
    ".inema-mf a:hover{background:#f0f4f8}",
    ".inema-mf-coord{display:flex;align-items:stretch}",
    ".inema-mf-caixa{display:none;align-items:center;gap:4px;padding:4px 6px;background:#fff;border-left:1px solid #ccc;border-radius:0 4px 4px 0;font:14px system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif}",
    ".inema-mf-coord.aberto .inema-mf-caixa{display:flex}",
    ".inema-mf-caixa input{width:190px;min-height:28px!important;padding:2px 6px;border:1px solid #9aa7b4;border-radius:4px;font:inherit}",
    ".inema-mf-caixa button{min-height:28px!important;padding:2px 8px;border:1px solid #0b4f8a;border-radius:4px;background:#0b4f8a;color:#fff;font:inherit;cursor:pointer}",
    ".inema-mf-caixa button.x{background:#fff;color:#1d2733;border-color:#9aa7b4;padding:2px 7px}",
    ".inema-mf-msg{position:absolute;left:0;top:100%;margin-top:3px;max-width:290px;padding:3px 6px;background:#fff;border-radius:4px;box-shadow:0 1px 4px rgba(0,0,0,.3);font-size:13px;color:#7f1d14}",
    ".inema-mf-msg:empty{display:none}",
    ".inema-mf-pop{font:14px system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif}.inema-mf-pop button{margin-top:6px;padding:2px 8px;border:1px solid #9aa7b4;border-radius:4px;background:#fff;cursor:pointer;font:inherit}",
    ".leaflet-container.inema-mf-cheia{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;max-width:none!important;max-height:none!important;margin:0!important;border-radius:0!important;z-index:100000!important}",
    ".leaflet-container:fullscreen{width:100%!important;height:100%!important;border-radius:0!important}",
    ".leaflet-container.inema-mf-toque{touch-action:pan-x pan-y!important}",
    ".inema-mf-dois{position:absolute;inset:0;z-index:1500;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(20,30,40,.45);color:#fff;font:600 17px system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;text-align:center;opacity:0;pointer-events:none;transition:opacity .25s}.inema-mf-dois.ve{opacity:1}",
    ".inema-rola{overflow-x:auto;-webkit-overflow-scrolling:touch;max-width:100%}",
    ".inema-mf a.ativo{background:#0b4f8a!important;color:#fff!important}",
    ".leaflet-container.inema-mf-medindo,.leaflet-container.inema-mf-medindo .leaflet-interactive{cursor:crosshair!important}",
    ".inema-mf-dica{position:absolute;left:50%;top:8px;transform:translateX(-50%);z-index:1000;padding:4px 10px;background:rgba(255,255,255,.95);border-radius:6px;box-shadow:0 1px 4px rgba(0,0,0,.3);font:13px system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:#1d2733;pointer-events:none;white-space:nowrap}",
    ".inema-mf-rot{background:#fff;border:1px solid #0b4f8a;border-radius:4px;padding:1px 6px;font:600 13px system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:#0b4f8a;box-shadow:none}",
    ".inema-mf-rot:before{display:none}",
    "@media (prefers-reduced-motion:reduce){" + em(".inema-carregando::before") + "{animation:none}}"
  ].join("\n");

  function injetaCss() {
    if (document.getElementById("inema-comum-css")) return;
    var s = document.createElement("style"); s.id = "inema-comum-css"; s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }

  // ------------------------------------------------------------------ 2. utilitários
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function num(x, casas) { return x == null || isNaN(x) ? "–" : Number(x).toLocaleString("pt-BR", { minimumFractionDigits: casas || 0, maximumFractionDigits: casas || 0 }); }
  var FMT_DH = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Bahia", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  var FMT_D = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bahia", year: "numeric", month: "2-digit", day: "2-digit" });
  function dataHora(d) { d = d instanceof Date ? d : new Date(d); return isNaN(d) ? "" : FMT_DH.format(d).replace(",", " às"); }
  function hoje() { return FMT_D.format(new Date()); }   // AAAA-MM-DD no horário da Bahia

  function json(url, opc) {
    opc = opc || {};
    var ctl = window.AbortController ? new AbortController() : null, t = setTimeout(function () { if (ctl) ctl.abort(); }, opc.tempo || 45000);
    return fetch(url, ctl ? { signal: ctl.signal, cache: opc.cache || "default" } : {}).then(function (r) {
      clearTimeout(t);
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }, function (e) { clearTimeout(t); throw new Error(e && e.name === "AbortError" ? "tempo esgotado" : "sem conexão com o servidor de dados"); });
  }

  /* Versão atual dos dados de um robô.
     Cada robô publica num ramo próprio ("dados-chuva", "dados-previsao"…) que é substituído a cada atualização, com um
     info.json na raiz apontando para o commit dos dados ({"commit": "<sha>", "gerado_em": …}). Só o info.json precisa de
     limpeza de cache; os arquivos são lidos pelo commit (endereço imutável, sempre atual). Se o ramo ainda não existir
     ou falhar, lê direto do ramo. Devolve a URL-base terminada em "/". */
  // info.json mais novo do ramo. O jsDelivr limita os pedidos de limpeza de cache e às vezes fica horas com o info.json antigo; por isso o
  // robô grava também cópias por faixa de 10 minutos do dia (i/0.json a i/143.json), que ainda não estão em cache. Vale a mais nova das duas.
  // "no-cache" na segunda: o jsDelivr deixa o navegador guardar por 7 dias, e quem abria no mesmo horário de outro dia recebia a cópia velha.
  function info(ramo, pasta) {
    var b = CDN + ramo + "/" + (pasta || ""), nada = function () { return null; };
    return Promise.all([json(b + "info.json?t=" + Math.floor(Date.now() / 60000), { tempo: 15000 }).catch(nada),
      json(b + "i/" + Math.floor(Date.now() % 864e5 / 6e5) + ".json", { tempo: 15000, cache: "no-cache" }).catch(nada)]).then(function (r) {
      var a = r[0], n = r[1]; if (!a && !n) throw new Error("sem info.json");
      return !n ? a : !a ? n : new Date(n.gerado_em) > new Date(a.gerado_em) ? n : a;
    });
  }
  var BASES = {};
  function base(ramo) {
    if (!ramo) return Promise.resolve(CDN + "main/");
    if (BASES[ramo]) return BASES[ramo];
    BASES[ramo] = info(ramo).then(function (j) {
      return j && /^[0-9a-f]{40}$/.test(j.commit || "") ? CDN + j.commit + "/" : CDN + ramo + "/";
    }).catch(function () { return CDN + ramo + "/"; });   // sem o info.json: o próprio ramo (os dados não ficam mais no main)
    return BASES[ramo];
  }
  // {fresco: true}: relê o info.json (página que fica aberta e quer o dado novo sem recarregar)
  function dados(ramo, arquivo, o) { if (o && o.fresco) delete BASES[ramo]; return base(ramo).then(function (b) { return json(b + arquivo, { cache: "no-cache" }); }); }

  // malha única dos municípios (comum/municipios.json, mesma versão desta biblioteca): formato compacto
  // {f:[{n, cod, ter, reg, rpga, g:[anéis]}]} e, para os painéis que usam GeoJSON, a mesma malha convertida
  var SRC = (document.currentScript && document.currentScript.src) || "";
  var BASE_LIB = /comum\/inema\.js/.test(SRC) ? SRC.replace(/comum\/inema\.js.*$/, "") : CDN + "main/";
  var MUN = null, MUNG = null;
  function municipios() { return MUN || (MUN = json(BASE_LIB + "comum/municipios.json").catch(function (e) { MUN = null; throw e; })); }
  function municipiosGeo() {
    return MUNG || (MUNG = municipios().then(function (c) {
      return { type: "FeatureCollection", features: c.f.map(function (f) {
        return { type: "Feature", properties: { nome: f.n, cod: f.cod, ter: f.ter, reg: f.reg, rpga: f.rpga },
          geometry: { type: "MultiPolygon", coordinates: f.g.map(function (anel) { return [anel]; }) } };
      }) };
    }, function (e) { MUNG = null; throw e; }));
  }

  // campo "Pergunte" (perguntas/campo.js): só baixa quando alguém abre. Devolve a caixa montada em el
  var PSCR = null;
  function pergunte(el, opc) {
    PSCR = PSCR || new Promise(function (ok, er) { if (window.INEMA_PERG) return ok(); var s = document.createElement("script"); s.src = BASE_LIB + "comum/perguntas.js"; s.onload = ok; s.onerror = function () { PSCR = null; er(new Error("perguntas")); }; document.head.appendChild(s); });
    return PSCR.then(function () { return window.INEMA_PERG.campo(); }).then(function (C) { return el ? C.monta(el, opc || {}) : null; });
  }

  function baixa(nome, conteudo, tipo) {
    var url, blob = conteudo instanceof Blob ? conteudo : new Blob([conteudo], { type: tipo || "application/octet-stream" });
    if (typeof conteudo === "string" && /^data:/.test(conteudo)) url = conteudo;
    else url = URL.createObjectURL(blob);
    var a = document.createElement("a"); a.href = url; a.download = nome; document.body.appendChild(a); a.click();
    setTimeout(function () { a.remove(); if (!/^data:/.test(url)) URL.revokeObjectURL(url); }, 1500);
  }
  // CSV no padrão brasileiro (ponto e vírgula, vírgula decimal, BOM para o Excel)
  function csv(nome, linhas) {
    var t = linhas.map(function (l) {
      return l.map(function (v) {
        if (v == null) return "";
        if (typeof v === "number") return String(v).replace(".", ",");
        v = String(v); if (/^([=@\t\r]|[+-](?![\d.,\s]*%?$))/.test(v)) v = "'" + v; return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
      }).join(";");
    }).join("\r\n");
    baixa(nome, "﻿" + t, "text/csv;charset=utf-8");
  }
  // PNG de um <svg> ou <canvas> (a imagem do SVG vai por data: — o CSP do portal bloqueia blob: em img-src)
  function png(nome, el, opc) {
    opc = opc || {};
    if (el.tagName === "CANVAS") { baixa(nome, el.toDataURL("image/png")); return Promise.resolve(); }
    var xml = new XMLSerializer().serializeToString(el), vb = el.viewBox && el.viewBox.baseVal;
    var w = opc.largura || (vb && vb.width) || el.clientWidth || 800, h = opc.altura || (vb && vb.height) || el.clientHeight || 600, k = opc.escala || 2;
    if (!/xmlns=/.test(xml)) xml = xml.replace("<svg", "<svg xmlns='http://www.w3.org/2000/svg'");
    return new Promise(function (ok, erro) {
      var img = new Image();
      img.onload = function () {
        var c = document.createElement("canvas"); c.width = w * k; c.height = h * k;
        var g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        baixa(nome, c.toDataURL("image/png")); ok();
      };
      img.onerror = function () { erro(new Error("não foi possível gerar a imagem")); };
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(xml);
    });
  }

  // mensagens padrão
  function carregando(el, texto) {
    if (!el) return;
    el.innerHTML = "<div class='inema-carregando' role='status' aria-live='polite'>" + esc(texto || "Carregando os dados…") + "</div>";
  }
  function erro(el, texto, tentar) {
    if (!el) return;
    el.innerHTML = "<div class='inema-erro' role='alert'>" + esc(texto || "Não foi possível carregar os dados agora.") +
      " Tente novamente em alguns minutos." + (tentar ? " <button type='button' class='inema-bt-dl'>Tentar de novo</button>" : "") + "</div>";
    if (tentar) el.querySelector("button").addEventListener("click", tentar);
  }
  // cabeçalho padrão: título, "Atualizado em…" e downloads sempre no mesmo lugar
  function cabecalho(o) {
    return "<div class='inema-cab'><div><h2 class='inema-tit'>" + esc(o.titulo) + "</h2>" +
      (o.atualizado ? "<p class='inema-atual'>" + o.atualizado + "</p>" : "") + "</div>" +
      (o.downloads && o.downloads.length ? "<div class='inema-dl'>" + o.downloads.map(function (d) {
        return "<button type='button' class='inema-bt-dl' id='" + esc(d.id) + "'>⤓ " + esc(d.rotulo) + "</button>";
      }).join("") + "</div>" : "") + "</div>";
  }

  // ------------------------------------------------------------------ 3. aplicação do guia aos painéis já existentes
  // a) texto com no mínimo 14 px (rótulos de mapa e de gráfico: 12 px), ajustando as regras CSS dos próprios painéis
  var PX_BASE = 15;
  function px(v) {
    var m = /^([0-9.]+)(px|em|rem)$/.exec(String(v || "").trim()); if (!m) return null;
    var n = parseFloat(m[1]); return m[2] === "px" ? n : n * (m[2] === "rem" ? 16 : PX_BASE);
  }
  var GRAF = /(^|[\s>+~,])(svg|text|tspan|canvas)\b|leaflet|tick|eixo|axis|graf|::?(before|after)/i;
  var CORRIDO = /(^|[\s>+~,])(p|li|label|summary|details|figcaption|dd|dt)\b|aviso|nota|fonte|ajuda|expl|como|metod|sobre|desc|msg|resumo|intro|rodape|info\b/i;
  function ajustaRegras(lista) {
    for (var i = 0; i < lista.length; i++) {
      var r = lista[i];
      if (r.cssRules && !r.selectorText) { ajustaRegras(r.cssRules); continue; }
      if (!r.selectorText || r.selectorText.indexOf("#inema-") < 0 || !r.style) continue;
      var fs = r.style.getPropertyValue("font-size"), v = px(fs);
      if (v == null) continue;
      // texto corrido (parágrafos, notas, ajuda, rótulos de formulário): 14 px; dados compactos em grades, chips e mapas: 12 px
      var min = GRAF.test(r.selectorText) ? 12 : CORRIDO.test(r.selectorText) ? 14 : 12;
      if (v < min - 0.2) r.style.setProperty("font-size", min + "px", r.style.getPropertyPriority("font-size"));
    }
  }
  var vistos = typeof WeakSet === "function" ? new WeakSet() : null;
  function ajustaFolhas() {
    for (var i = 0; i < document.styleSheets.length; i++) {
      var f = document.styleSheets[i], no = f.ownerNode;
      if (!no || no.tagName !== "STYLE" || no.id === "inema-comum-css") continue;
      if (vistos && vistos.has(no)) continue;
      if ((no.textContent || "").indexOf("#inema-") < 0) continue;
      try { ajustaRegras(f.cssRules); if (vistos) vistos.add(no); } catch (e) { /* folha de outro domínio */ }
    }
  }
  // b) estilos em linha com fonte pequena, cabeçalhos, mensagens, downloads e mapas (descrição para leitores de tela)
  var RX_CARR = /^\s*(carregando|buscando|baixando|aguarde|processando)\b/i;
  var RX_ERRO = /^\s*(não foi possível|erro|falha|indisponível|sem conexão)/i;
  var RX_DL = /^\s*(⤓|⬇|baixar|exportar|download)|\b(PNG|CSV|GeoJSON|XLSX|DOCX|PDF)\b/;
  var RX_ATUAL = /(atualizad|rodada|gerad[oa] em|processad|última atualização|dados de)/i;
  function ajustaRaiz(R) {
    // fontes em linha
    var els = R.querySelectorAll("[style*='font-size']");
    for (var i = 0; i < els.length; i++) {
      var e = els[i]; if (e.closest("svg,canvas,.leaflet-container")) continue;
      var v = parseFloat(getComputedStyle(e).fontSize), min = /^(P|LI|SMALL|SPAN)$/.test(e.tagName) && (e.textContent || "").length > 60 ? 14 : 12;
      if (v && v < min - 0.2) e.style.fontSize = min + "px";
    }
    // cabeçalho: primeiro título do painel e a linha de atualização logo abaixo
    var h = R.querySelector("h2");
    if (h && !h.classList.contains("inema-tit") && !h.closest("#inema-tc, .tc-hero, [data-sem-cab]")) {
      h.classList.add("inema-tit");
      var p = h.nextElementSibling, n = 0;
      while (p && n < 3) { if (p.textContent.length < 260 && RX_ATUAL.test(p.textContent)) { p.classList.add("inema-atual"); break; } p = p.nextElementSibling; n++; }
    }
    // mensagens de carregamento / erro. A marca de "carregando" posta aqui sai quando o painel troca o texto da mesma
    // caixa (ex.: "Carregando…" vira o resumo do mapa); senão o indicador girava para sempre ao lado do texto novo
    var ja = R.querySelectorAll(".inema-carregando[data-inema-auto]");
    for (var q = 0; q < ja.length; q++) {
      if (!RX_CARR.test(ja[q].textContent || "")) { ja[q].classList.remove("inema-carregando"); ja[q].removeAttribute("data-inema-auto"); }
    }
    var cand = R.querySelectorAll("[role=status],[role=alert],[class*=carr],[class*=status],[class*=erro],[class*=aviso-erro],p,div");
    for (var j = 0; j < cand.length; j++) {
      var c = cand[j];
      if (c.children.length > 2 || c.classList.contains("inema-carregando") || c.classList.contains("inema-erro")) continue;
      if (c.hidden || c.getAttribute("role") === "tabpanel" || c.closest("[hidden]")) continue;   // abas escondidas ficam como estão
      var t = c.textContent || ""; if (t.length > 220 || t.length < 4) continue;
      if (RX_CARR.test(t) && (/carr|status/.test(c.className) || c.getAttribute("role") === "status" || c.parentNode === R)) { c.classList.add("inema-carregando"); c.setAttribute("data-inema-auto", "1"); }
      else if (RX_ERRO.test(t) && (/erro|alert/.test(c.className + (c.getAttribute("role") || "")))) c.classList.add("inema-erro");
    }
    // botões de download
    var bs = R.querySelectorAll("button, a[download]");
    for (var k = 0; k < bs.length; k++) { var b = bs[k]; if (!b.classList.contains("inema-bt-dl") && RX_DL.test(b.textContent || "") && (b.textContent || "").length < 70 && !b.closest("svg")) b.classList.add("inema-bt-dl"); }
    // celular: tabela mais larga que a caixa e sem rolagem lateral em volta ficava cortada
    if (window.innerWidth <= 760) {
      var tb = R.querySelectorAll("table");
      for (var w = 0; w < tb.length; w++) {
        var T = tb[w], pai = T.parentNode; if (!pai || T.closest(".leaflet-container, .inema-rola") || !T.offsetWidth || T.offsetWidth <= pai.clientWidth + 3) continue;
        var rola = false; for (var u = pai; u && u !== R; u = u.parentNode) { var ox = getComputedStyle(u).overflowX; if (ox === "auto" || ox === "scroll") { rola = true; break; } }
        if (rola) continue;
        var cx = document.createElement("div"); cx.className = "inema-rola"; pai.insertBefore(cx, T); cx.appendChild(T);
      }
    }
    // mapas: descrição para leitores de tela
    var mapas = R.querySelectorAll("svg, canvas, .leaflet-container");
    for (var m = 0; m < mapas.length; m++) {
      var g = mapas[m];
      if (g.getAttribute("aria-label") || g.getAttribute("aria-labelledby") || g.closest("button") || g.getAttribute("aria-hidden") === "true") continue;
      var bb = g.getBoundingClientRect(); if (bb.width < 160 || bb.height < 120) continue;   // ícones e minigráficos
      // o cartão mais próximo dá o nome do gráfico (sem "card", todos os gráficos do Focos ficavam com o título do painel)
      var caixa = g.closest("section, figure, [class*=card], [class*=cx], [class*=box], [class*=sec]") || R, tit = caixa.querySelector("h3, h2, figcaption");
      var nome = tit ? tit.textContent.trim().slice(0, 140) : (R.querySelector("h2") || {}).textContent || "Painel";
      var leaf = g.classList.contains("leaflet-container");
      g.setAttribute("role", leaf ? "region" : "img");
      g.setAttribute("aria-label", (leaf ? "Mapa interativo: " : (g.tagName === "CANVAS" ? "Gráfico ou mapa: " : "Mapa ou gráfico: ")) + nome +
        ". Os mesmos dados estão na lista ou na tabela do painel" + (leaf ? "; use as teclas de seta para mover o mapa e + e − para aproximar." : "."));
    }
  }
  var pend = null;
  function passa() {
    pend = null;
    ajustaFolhas();
    for (var i = 0; i < RAIZES.length; i++) { var R = document.getElementById(RAIZES[i]); if (R) try { ajustaRaiz(R); } catch (e) { /* nunca quebra o painel */ } }
  }
  function agenda() { if (!pend) pend = setTimeout(passa, 250); }
  function liga() {
    injetaCss(); passa();
    if (!window.MutationObserver) return;
    var ob = new MutationObserver(function (lst) {
      for (var i = 0; i < lst.length; i++) {
        var alvo = lst[i].target;
        if (alvo === document.head || (alvo.closest && alvo.closest(SEL.join(",")))) { agenda(); return; }
        for (var k = 0; k < lst[i].addedNodes.length; k++) { var n = lst[i].addedNodes[k]; if (n.nodeType === 1 && (n.tagName === "STYLE" || (n.id && RAIZES.indexOf(n.id) >= 0))) { agenda(); return; } }
      }
    });
    ob.observe(document.documentElement, { childList: true, subtree: true });
  }

  // ------------------------------------------------------------------ 4. ferramentas dos mapas Leaflet
  // Em todo mapa grande dos painéis (botões no canto superior esquerdo, abaixo dos do próprio painel):
  //  · maximizar (tela cheia; se o navegador não deixar, ocupa a janela) · Esc sai
  //  · ir para uma coordenada: ícone de alfinete que abre um campo recolhível; põe um marcador no ponto
  //  · régua: clique no mapa para marcar pontos e ver a distância acumulada; duplo clique termina; Esc apaga
  // Entram sozinhas (gancho no L.Map); um mapa pode recusar com a opção { inemaFerramentas: false }.
  var ICO = {
    max: "<svg viewBox='0 0 24 24' width='18' height='18' aria-hidden='true' fill='none' stroke='currentColor' stroke-width='2.2' stroke-linecap='round'><path d='M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'/></svg>",
    min: "<svg viewBox='0 0 24 24' width='18' height='18' aria-hidden='true' fill='none' stroke='currentColor' stroke-width='2.2' stroke-linecap='round'><path d='M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5'/></svg>",
    pin: "<svg viewBox='0 0 24 24' width='18' height='18' aria-hidden='true'><path d='M12 22s7-7.2 7-12.5A7 7 0 0 0 5 9.5C5 14.8 12 22 12 22z' fill='currentColor'/><circle cx='12' cy='9.5' r='2.6' fill='#fff'/></svg>",
    regua: "<svg viewBox='0 0 24 24' width='18' height='18' aria-hidden='true' fill='none' stroke='currentColor' stroke-width='1.9' stroke-linejoin='round'><path d='M3 16.5 16.5 3 21 7.5 7.5 21z'/><path d='M7 12.5l2 2M10 9.5l1.5 1.5M13 6.5l2 2M5.5 15.5 7 17' stroke-linecap='round'/></svg>"
  };
  function nfx(v, c) { return Number(v).toLocaleString("pt-BR", { minimumFractionDigits: c, maximumFractionDigits: c }); }
  // aceita "-12,97, -38,50" · "-12.97 -38.5" · "12°58'30\"S 38°30'O" · "12,97 S 38,5 W" (lat, lon; se vier invertido, troca)
  function lerCoord(s) {
    s = String(s || "").replace(/[−–]/g, "-").replace(/’|′/g, "'").replace(/”|″|''/g, '"').replace(/º/g, "°");
    var tok = s.match(/-?\d+(?:[.,]\d+)?\s*[°'"]?|[NSLOEW]/gi); if (!tok) return null;
    var gs = [], cur = null, letras = /[NSLOEW]/i.test(s.replace(/[°'"\d\s.,-]/g, "") ) ;
    tok.forEach(function (t) {
      if (/^[NSLOEW]$/i.test(t)) { var alvo = cur || gs[gs.length - 1]; if (alvo && !alvo.h) alvo.h = t.toUpperCase(); if (cur) { gs.push(cur); cur = null; } return; }
      var u = t.slice(-1), v = parseFloat(t.replace(/[°'"\s]/g, "").replace(",", "."));
      if ((u === "'" || u === '"') && cur) { if (u === "'") cur.m = Math.abs(v); else cur.s = Math.abs(v); return; }
      if (cur) gs.push(cur);
      cur = { d: Math.abs(v), m: 0, s: 0, neg: /^-/.test(t) };
    });
    if (cur) gs.push(cur);
    if (gs.length !== 2) return null;
    var val = gs.map(function (g) { var x = g.d + g.m / 60 + g.s / 3600; return (g.neg || /[SOW]/.test(g.h || "")) ? -x : x; });
    var lat = val[0], lon = val[1], aviso = "";
    if (Math.abs(lat) > 90 && Math.abs(lon) <= 90) { var tmp = lat; lat = lon; lon = tmp; }
    if (!letras && !/-/.test(s) && lat > 0 && lon > 30) { lat = -lat; lon = -lon; aviso = "Sem sinal: considerei sul e oeste."; }
    if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) return null;
    return { lat: lat, lon: lon, aviso: aviso };
  }
  function distTxt(m) { return m < 1000 ? nfx(m, 0) + " m" : nfx(m / 1000, m < 10000 ? 2 : m < 100000 ? 1 : 0) + " km"; }

  // ---- celular: com um dedo a página rola; com dois, o mapa se move e aproxima. O touch-action dos painéis não bastava, porque o
  // próprio Leaflet cancela o gesto enquanto o arraste com um dedo está ligado. Em tela cheia o arraste volta.
  function ehToque() { return window.INEMA_TOQUE || !!(window.matchMedia && matchMedia("(hover: none) and (pointer: coarse)").matches); }
  function toqueMapa(mapa, cont) {
    if (window.ResizeObserver) { var tm = null; new ResizeObserver(function () { clearTimeout(tm); tm = setTimeout(function () { try { mapa.invalidateSize({ pan: false }); } catch (e) { /* mapa removido */ } }, 120); }).observe(cont); }
    if (!ehToque() || !mapa.dragging || mapa.options.dragging === false) return;
    function cheia() { return document.fullscreenElement === cont || cont.classList.contains("inema-mf-cheia"); }
    function ajusta() { if (cheia()) { mapa.dragging.enable(); cont.classList.remove("inema-mf-toque"); } else { mapa.dragging.disable(); cont.classList.add("inema-mf-toque"); } }
    ajusta(); document.addEventListener("fullscreenchange", ajusta); mapa.on("unload", function () { document.removeEventListener("fullscreenchange", ajusta); });
    if (window.MutationObserver) { var ant = cheia(); new MutationObserver(function () { var c = cheia(); if (c !== ant) { ant = c; ajusta(); } }).observe(cont, { attributes: true, attributeFilter: ["class"] }); }
    // dica curta quando alguém tenta arrastar com um dedo
    var dica = null, y0 = null, some = null;
    cont.addEventListener("touchstart", function (e) { y0 = e.touches.length === 1 && !(e.target.closest && e.target.closest(".leaflet-control, .leaflet-popup")) ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
    cont.addEventListener("touchmove", function (e) {
      if (!y0 || cheia() || e.touches.length !== 1) return; if (Math.abs(e.touches[0].clientX - y0[0]) + Math.abs(e.touches[0].clientY - y0[1]) < 24) return; y0 = null;
      if (!dica) { dica = document.createElement("div"); dica.className = "inema-mf-dois"; dica.setAttribute("aria-hidden", "true"); dica.textContent = "Use dois dedos para mover o mapa"; cont.appendChild(dica); }
      dica.classList.add("ve"); clearTimeout(some); some = setTimeout(function () { dica.classList.remove("ve"); }, 1100);
    }, { passive: true });
  }
  // listas que filtram e cabeçalhos que ordenam só respondiam ao mouse: aqui ganham foco e aceitam Enter e espaço
  (function () {
    var CLICA = "#inema-est tr.cl, #fc-rank .nome, #ic-rank li[data-id], #iv-rank li[data-id], #ia-rank li[data-k], #ms-tab th[data-k], #nm-tab th[data-k]", tm = null;
    function marca() { tm = null; document.querySelectorAll(CLICA).forEach(function (e) { if (!e.hasAttribute("tabindex") && !e.querySelector("button, a")) { e.setAttribute("tabindex", "0"); if (e.tagName === "SPAN") e.setAttribute("role", "button"); } }); }
    function liga() {
      if (!window.MutationObserver || !document.body) return; marca(); new MutationObserver(function () { if (!tm) tm = setTimeout(marca, 250); }).observe(document.body, { childList: true, subtree: true });
      document.addEventListener("keydown", function (ev) {
        if (ev.key !== "Enter" && ev.key !== " ") return; var e = ev.target; if (!e.matches || !e.matches(CLICA)) return; ev.preventDefault();
        var cx = e.closest("[id]"), at = ["data-k", "data-id", "data-c"].filter(function (a) { return e.hasAttribute(a); })[0], v = at && e.getAttribute(at), id = cx && cx.id; e.click();
        // a lista é refeita depois do clique: devolve o foco ao mesmo item
        setTimeout(function () { if (document.activeElement && document.activeElement !== document.body || !id || !at) return; var c = document.getElementById(id), n = c && [].filter.call(c.querySelectorAll("[" + at + "]"), function (x) { return x.getAttribute(at) === v; })[0]; if (n) { n.setAttribute("tabindex", "0"); n.focus({ preventScroll: true }); } }, 400);
      });
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", liga); else liga();
  })();
  function ferramentasMapa(mapa) {
    var L = window.L; if (!L || !mapa || mapa.__inemaMf) return; mapa.__inemaMf = 1;
    var cont = mapa.getContainer();
    // no canto em que o painel pôs o zoom (em Alertas e Ondas ele fica à direita, porque o título do mapa fica à esquerda)
    var zm = cont.querySelector(".leaflet-control-zoom"), cz = zm && zm.parentNode ? zm.parentNode.className : "", CANTO = (/leaflet-bottom/.test(cz) ? "bottom" : "top") + (/leaflet-right/.test(cz) ? "right" : "left");
    toqueMapa(mapa, cont);
    // ---- maximizar
    var CtlMax = L.Control.extend({ options: { position: CANTO }, onAdd: function () {
      var d = L.DomUtil.create("div", "leaflet-bar inema-mf");
      d.innerHTML = "<a href='#' role='button' title='Maximizar o mapa' aria-label='Maximizar o mapa'>" + ICO.max + "</a>";
      L.DomEvent.disableClickPropagation(d);
      var a = d.firstChild;
      function cheia() { return document.fullscreenElement === cont || cont.classList.contains("inema-mf-cheia"); }
      function marca() { if (document.fullscreenElement === cont && cont.classList.contains("inema-mf-cheia")) { cont.classList.remove("inema-mf-cheia"); document.documentElement.style.overflow = ""; }
        var c = cheia(); a.innerHTML = c ? ICO.min : ICO.max; a.title = c ? "Sair da tela cheia (Esc)" : "Maximizar o mapa"; a.setAttribute("aria-label", a.title); setTimeout(function () { mapa.invalidateSize(); }, 80); }
      function sai() { if (document.fullscreenElement === cont) document.exitFullscreen(); if (cont.classList.contains("inema-mf-cheia")) { cont.classList.remove("inema-mf-cheia"); document.documentElement.style.overflow = ""; marca(); } }
      function janela() { cont.classList.add("inema-mf-cheia"); document.documentElement.style.overflow = "hidden"; marca(); }
      a.onclick = function (e) {
        e.preventDefault();
        if (cheia()) return sai();
        // se o navegador recusar (ou sair logo em seguida, como em janelas embutidas), o mapa ocupa a janela
        // (há janelas em que o pedido nem responde: depois de 0,7 s sem tela cheia, vale a janela)
        if (!cont.requestFullscreen) return janela();
        try { cont.requestFullscreen().catch(function () {}); } catch (er) { /* sem suporte */ }
        setTimeout(function () { if (document.fullscreenElement !== cont && !cont.classList.contains("inema-mf-cheia")) janela(); }, 700);
      };
      var esc_ = function (e) { if (e.key === "Escape" && cont.classList.contains("inema-mf-cheia")) sai(); };
      document.addEventListener("fullscreenchange", marca); document.addEventListener("keydown", esc_);
      mapa.on("unload", function () { document.removeEventListener("fullscreenchange", marca); document.removeEventListener("keydown", esc_); });
      return d; } });
    // ---- ir para coordenada (recolhível)
    var marcador = null;
    var CtlCoord = L.Control.extend({ options: { position: CANTO }, onAdd: function () {
      var d = L.DomUtil.create("div", "leaflet-bar inema-mf inema-mf-coord");
      d.style.position = "relative";
      d.innerHTML = "<a href='#' role='button' aria-expanded='false' title='Ir para uma coordenada' aria-label='Ir para uma coordenada'>" + ICO.pin + "</a>" +
        "<form class='inema-mf-caixa' novalidate><input type='text' inputmode='decimal' autocomplete='off' aria-label='Coordenada: latitude, longitude' placeholder='-12,97, -38,50'>" +
        "<button type='submit'>Ir</button><button type='button' class='x' title='Fechar' aria-label='Fechar'>×</button></form><div class='inema-mf-msg' role='status'></div>";
      L.DomEvent.disableClickPropagation(d); L.DomEvent.disableScrollPropagation(d);
      var a = d.firstChild, f = d.querySelector("form"), inp = f.querySelector("input"), msg = d.querySelector(".inema-mf-msg");
      inp.title = "Latitude e longitude em graus decimais (ex.: -12,97, -38,50) ou em graus, minutos e segundos (ex.: 12°58'S 38°30'O)";
      function abre(sim) { d.classList.toggle("aberto", sim); a.setAttribute("aria-expanded", sim); msg.textContent = ""; if (sim) setTimeout(function () { inp.focus(); inp.select(); }, 0); }
      a.onclick = function (e) { e.preventDefault(); abre(!d.classList.contains("aberto")); };
      f.querySelector(".x").onclick = function () { abre(false); a.focus(); };
      inp.addEventListener("keydown", function (e) { if (e.key === "Escape") { e.stopPropagation(); abre(false); a.focus(); } });
      f.onsubmit = function (e) {
        e.preventDefault();
        var c = lerCoord(inp.value);
        if (!c) { msg.textContent = "Coordenada não reconhecida. Ex.: -12,97, -38,50 ou 12°58'S 38°30'O"; return; }
        msg.textContent = c.aviso;
        var ll = L.latLng(c.lat, c.lon), z = Math.min(Math.max(mapa.getZoom(), 12), mapa.getMaxZoom() || 18);
        if (marcador) mapa.removeLayer(marcador);
        marcador = L.marker(ll, { keyboard: false, zIndexOffset: 2000, icon: L.divIcon({ className: "inema-mf-alvo", iconSize: [28, 38], iconAnchor: [14, 37], popupAnchor: [0, -34],
          html: "<svg viewBox='0 0 24 32' width='28' height='38' aria-hidden='true'><path d='M12 31s10-10.4 10-18A10 10 0 0 0 2 13c0 7.6 10 18 10 18z' fill='#d7191c' stroke='#fff' stroke-width='1.6'/><circle cx='12' cy='12.5' r='3.6' fill='#fff'/></svg>" }) }).addTo(mapa);
        var txt = nfx(c.lat, 5) + ", " + nfx(c.lon, 5);
        var pop = L.DomUtil.create("div", "inema-mf-pop");
        pop.innerHTML = "<b>Coordenada</b><br>" + txt + (c.aviso ? "<br><small>" + c.aviso + "</small>" : "") + "<br><button type='button'>Remover marcador</button>";
        pop.querySelector("button").onclick = function () { mapa.removeLayer(marcador); marcador = null; };
        marcador.bindPopup(pop);
        mapa.setView(ll, z);
        setTimeout(function () { if (marcador) marcador.openPopup(); }, 300);
        if (!c.aviso) abre(false);
      };
      return d; } });
    // ---- régua
    var CtlRegua = L.Control.extend({ options: { position: CANTO }, onAdd: function () {
      var d = L.DomUtil.create("div", "leaflet-bar inema-mf");
      d.innerHTML = "<a href='#' role='button' aria-pressed='false' title='Medir distância' aria-label='Medir distância'>" + ICO.regua + "</a>";
      L.DomEvent.disableClickPropagation(d);
      var a = d.firstChild, ativo = false, pts = [], cam = L.layerGroup(), linha = null, guia = null, rot = null, fim = false, dica = null, desce = null;
      function total(extra) { var t = 0, p = pts.concat(extra ? [extra] : []); for (var i = 1; i < p.length; i++) t += mapa.distance(p[i - 1], p[i]); return t; }
      function desenha(mouse) {
        if (!linha) linha = L.polyline([], { color: "#0b4f8a", weight: 3, interactive: false }).addTo(cam);
        linha.setLatLngs(pts);
        if (guia) { cam.removeLayer(guia); guia = null; }
        if (mouse && pts.length && !fim) guia = L.polyline([pts[pts.length - 1], mouse], { color: "#0b4f8a", weight: 2, dashArray: "6 5", interactive: false }).addTo(cam);
        var ult = mouse && !fim ? mouse : pts[pts.length - 1];
        if (!ult) return;
        var txt = pts.length + (mouse && !fim ? 1 : 0) < 2 ? "clique no próximo ponto" : distTxt(total(mouse && !fim ? mouse : null));
        if (!rot) rot = L.tooltip({ permanent: true, direction: "right", offset: [10, 0], className: "inema-mf-rot", interactive: false });
        rot.setLatLng(ult).setContent(txt); if (!mapa.hasLayer(rot)) rot.addTo(mapa);
      }
      function limpa() { cam.clearLayers(); linha = guia = null; if (rot) { mapa.removeLayer(rot); rot = null; } pts = []; fim = false; }
      function fora(e) { return e.target.closest && e.target.closest(".leaflet-control, .leaflet-popup"); }
      function clique(e) {
        if (!ativo || fora(e)) return;
        e.stopPropagation(); e.preventDefault();
        if (desce && Math.abs(e.clientX - desce[0]) + Math.abs(e.clientY - desce[1]) > 6) return;   // foi arrasto do mapa
        if (fim) limpa();
        pts.push(mapa.mouseEventToLatLng(e));
        cam.addLayer(L.circleMarker(pts[pts.length - 1], { radius: 4, color: "#0b4f8a", weight: 2, fillColor: "#fff", fillOpacity: 1, interactive: false }));
        desenha();
      }
      function duplo(e) { if (!ativo || fora(e)) return; e.stopPropagation(); e.preventDefault(); if (pts.length > 1) { pts.pop(); fim = true; cam.clearLayers(); linha = null; pts.forEach(function (p) { cam.addLayer(L.circleMarker(p, { radius: 4, color: "#0b4f8a", weight: 2, fillColor: "#fff", fillOpacity: 1, interactive: false })); }); desenha(); } }
      function anda(e) { if (ativo && pts.length && !fim) desenha(mapa.mouseEventToLatLng(e)); }
      function baixa(e) { desce = [e.clientX, e.clientY]; }
      function tecla(e) { if (e.key === "Escape" && ativo) { if (pts.length) limpa(); else liga(false); } }
      var par = cont.parentNode;
      function liga(sim) {
        ativo = sim; a.classList.toggle("ativo", sim); a.setAttribute("aria-pressed", sim);
        a.title = sim ? "Parar de medir (apaga a medição)" : "Medir distância"; a.setAttribute("aria-label", a.title);
        cont.classList.toggle("inema-mf-medindo", sim);
        if (sim) {
          cam.addTo(mapa); mapa.doubleClickZoom.disable();
          dica = L.DomUtil.create("div", "inema-mf-dica", cont); dica.textContent = "Clique para marcar pontos · duplo clique termina · Esc apaga";
          // em captura, no elemento acima do mapa: chega antes do Leaflet e dos cliques dos próprios painéis
          par.addEventListener("click", clique, true); par.addEventListener("dblclick", duplo, true);
          par.addEventListener("mousedown", baixa, true); cont.addEventListener("mousemove", anda); document.addEventListener("keydown", tecla);
        } else {
          limpa(); mapa.removeLayer(cam); mapa.doubleClickZoom.enable(); if (dica) { dica.remove(); dica = null; }
          par.removeEventListener("click", clique, true); par.removeEventListener("dblclick", duplo, true);
          par.removeEventListener("mousedown", baixa, true); cont.removeEventListener("mousemove", anda); document.removeEventListener("keydown", tecla);
        }
      }
      a.onclick = function (e) { e.preventDefault(); liga(!ativo); };
      return d; } });
    new CtlMax().addTo(mapa); new CtlCoord().addTo(mapa); new CtlRegua().addTo(mapa);
  }
  // na imagem exportada do mapa (PNG): o marcador da coordenada e o rótulo da régua (as linhas da régua já vão no SVG do mapa).
  // ctx já posicionado na origem do mapa; box: o elemento cujo canto é essa origem.
  function ferramentasNaImagem(ctx, box) {
    if (!ctx || !box) return;
    var cr = box.getBoundingClientRect();
    var rel = function (el) { var r = el.getBoundingClientRect(); return [r.left - cr.left, r.top - cr.top, r.width, r.height]; };
    ctx.save();
    Array.prototype.forEach.call(box.querySelectorAll(".inema-mf-rot"), function (el) {
      var q = rel(el); if (!q[2]) return;
      ctx.fillStyle = "#fff"; ctx.strokeStyle = "#0b4f8a"; ctx.lineWidth = 1;
      ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(q[0] + .5, q[1] + .5, q[2] - 1, q[3] - 1, 4); else ctx.rect(q[0] + .5, q[1] + .5, q[2] - 1, q[3] - 1); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#0b4f8a"; ctx.font = "600 13px 'Segoe UI', Roboto, Arial, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(el.textContent, q[0] + q[2] / 2, q[1] + q[3] / 2 + .5);
    });
    Array.prototype.forEach.call(box.querySelectorAll(".inema-mf-alvo"), function (el) {
      var q = rel(el); if (!q[2]) return;
      ctx.save(); ctx.translate(q[0], q[1]); ctx.scale(q[2] / 24, q[3] / 32);
      var p = new Path2D("M12 31s10-10.4 10-18A10 10 0 0 0 2 13c0 7.6 10 18 10 18z");
      ctx.fillStyle = "#d7191c"; ctx.fill(p); ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.6; ctx.stroke(p);
      ctx.beginPath(); ctx.arc(12, 12.5, 3.6, 0, 2 * Math.PI); ctx.fillStyle = "#fff"; ctx.fill();
      ctx.restore();
    });
    ctx.restore();
  }
  // gancho: todo L.Map criado depois que o Leaflet carregar ganha as ferramentas (os painéis carregam o Leaflet sob demanda)
  function ganchoLeaflet() {
    var L = window.L; if (!L || !L.Map || L.Map.__inemaMf) return; L.Map.__inemaMf = 1;
    L.Map.addInitHook(function () {
      var m = this, o = m.options || {};
      if (o.inemaFerramentas === false || (o.zoomControl === false && o.attributionControl === false)) return;   // minimapas
      var c = m.getContainer(); if (!c.closest || !c.closest("[id^='inema-']")) return;
      setTimeout(function () { try { ferramentasMapa(m); } catch (e) { /* nunca quebra o mapa */ } }, 0);   // depois dos botões do próprio painel
    });
  }
  if (window.L) ganchoLeaflet();
  else try {
    var _L;
    Object.defineProperty(window, "L", { configurable: true, enumerable: true, get: function () { return _L; }, set: function (v) { _L = v; try { ganchoLeaflet(); } catch (e) {} } });
  } catch (e) { /* navegador antigo: sem as ferramentas */ }

  window.INEMA = {
    versao: "1", ferramentasMapa: ferramentasMapa, ferramentasNaImagem: ferramentasNaImagem, lerCoord: lerCoord, REPO: REPO, CDN: CDN, COR: COR, NIVEIS: NIVEIS, RAIZES: RAIZES,
    pergunte: pergunte, esc: esc, num: num, dataHora: dataHora, hoje: hoje, json: json, info: info, base: base, dados: dados, municipios: municipios, municipiosGeo: municipiosGeo,
    baixa: baixa, csv: csv, png: png, carregando: carregando, erro: erro, cabecalho: cabecalho, aplicaGuia: passa
  };
  injetaCss();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", liga); else liga();
})();
