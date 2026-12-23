/* INEMA · Tempo e Clima — Modo TV da Sala de Situação (ferramenta do Uso interno)
   Uma tela 16:9 que se atualiza sozinha: satélite + raios + radar (últimas 2 h), rios, chuva de 24 h, alertas automáticos e um resumo.
   Monta dentro de #inema-tv. Tudo usa em: o tamanho da letra acompanha a largura da tela.
   Dados: dados-inicio (inicio/resumo.json), fluvio-dados (estacoes.json), dados-ar, dados-reservatorios; imagens do CPTEC/INPE. */
(function () {
  "use strict";
  var EL = document.getElementById("inema-tv");
  if (!EL || EL.getAttribute("data-ok")) return;
  EL.setAttribute("data-ok", "1");
  var EU = (document.currentScript && document.currentScript.src) || "", BASE = EU ? EU.replace(/tv\/painel\.js(\?.*)?$/, "") : "https://cdn.jsdelivr.net/gh/aldirioalmeida-cpu/previsao-municipios-ba@main/";

  // font-size em calc(): a biblioteca comum aumenta letras "pequenas" para 14 px, mas aqui o tamanho acompanha a tela
  var CSS = [
    "#inema-tv .tv{position:relative;width:100%;aspect-ratio:16/9;background:#0b141d;color:#e8eef4;font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;overflow:hidden;line-height:1.25;border-radius:6px}",
    "#inema-tv .tv *{box-sizing:border-box;margin:0}",
    "#inema-tv .tv.cheia{position:fixed;inset:0;z-index:2147483000;width:100vw;height:100vh;aspect-ratio:auto;border-radius:0}",
    "#inema-tv .tv-b{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;margin:0 0 10px;font-size:15px}",
    "#inema-tv .tv-b button{font:inherit;border:1px solid #0b4f8a;background:#0b4f8a;color:#fff;border-radius:8px;padding:8px 14px;cursor:pointer}",
    "#inema-tv .tv-g{position:absolute;inset:0;display:grid;grid-template-columns:40fr 30fr 30fr;grid-template-rows:auto 1fr 1fr;gap:.6em;padding:.6em}",
    "#inema-tv .tv-h{grid-column:1/-1;display:flex;align-items:center;gap:1em;height:2.9em}",
    "#inema-tv .tv-h b{font-size:calc(1.5em)}#inema-tv .tv-h .d{margin-left:auto;font-size:calc(1.1em);color:#b9c7d4}#inema-tv .tv-h .r{font-size:calc(2.1em);font-weight:700;font-variant-numeric:tabular-nums}",
    "#inema-tv .tv-t{background:#14212d;border-radius:.5em;position:relative;overflow:hidden;display:flex;flex-direction:column;min-width:0;min-height:0}",
    "#inema-tv .tv-t.s{grid-row:2/4}",
    "#inema-tv .tv-c{display:flex;align-items:baseline;gap:.6em;padding:.45em .7em .35em;font-size:calc(1em)}#inema-tv .tv-c b{font-size:calc(1.1em)}#inema-tv .tv-c span{margin-left:auto;color:#a9b8c6;font-size:calc(.85em);white-space:nowrap}",
    "#inema-tv .tv-c span.v{color:#ffb347;font-weight:700}",
    "#inema-tv .tv-sat{position:relative;flex:1;min-height:0;background:#0b141d;overflow:hidden}",
    "#inema-tv .tv-q{position:absolute;inset:0;opacity:0}#inema-tv .tv-q.on{opacity:1}#inema-tv .tv-q img,#inema-tv .tv-q svg,#inema-tv .tv-sat>svg{position:absolute;inset:0;width:100%;height:100%;display:block;max-width:none}",
    "#inema-tv .tv-hr{position:absolute;left:.5em;top:.4em;background:rgba(6,12,18,.82);border-radius:.3em;padding:.15em .5em;font-size:calc(1.15em);font-weight:700;font-variant-numeric:tabular-nums}",
    "#inema-tv .tv-lg{position:absolute;left:.5em;right:.5em;bottom:.4em;background:rgba(6,12,18,.82);border-radius:.3em;padding:.25em .6em;font-size:calc(.78em);display:flex;flex-wrap:wrap;gap:.1em 1em;align-items:center}",
    "#inema-tv .tv-lg i,#inema-tv .tv-l i{display:inline-block;width:.75em;height:.75em;border-radius:50%;margin-right:.35em;vertical-align:-.05em}",
    "#inema-tv .tv-m{flex:1;min-height:0;display:grid;grid-template-columns:57% 1fr;gap:.4em;padding:0 .6em .5em}",
    "#inema-tv .tv-m svg{width:100%;height:100%;display:block;min-height:0}#inema-tv .tv-m>div{min-width:0;min-height:0;overflow:hidden}",
    "#inema-tv .tv-l{list-style:none;padding:0;font-size:calc(.92em)}#inema-tv .tv-l li{padding:.22em 0;border-top:1px solid #243444;display:flex;gap:.4em;justify-content:space-between;align-items:baseline}#inema-tv .tv-l li:first-child{border:0}",
    "#inema-tv .tv-l li span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#inema-tv .tv-l li b{white-space:nowrap}#inema-tv .tv-l li.q{display:block}#inema-tv .tv-l li.q span{display:block}#inema-tv .tv-l li.q small{color:#a9b8c6;font-size:calc(.88em)}",
    "#inema-tv .tv-p{font-size:calc(.86em);color:#a9b8c6;margin:.2em 0 .3em}",
    "#inema-tv .tv-k{flex:1;min-height:0;display:grid;grid-template-columns:1fr 1fr;grid-auto-rows:1fr;gap:.45em;padding:0 .6em .6em}",
    "#inema-tv .tv-k div{background:#1b2b39;border-radius:.4em;padding:.35em .6em;border-left:.3em solid var(--c,#3f8fd0);min-width:0;overflow:hidden}",
    "#inema-tv .tv-k small{display:block;color:#a9b8c6;font-size:calc(.8em)}#inema-tv .tv-k b{display:block;font-size:calc(1.3em);line-height:1.15}#inema-tv .tv-k span{display:block;font-size:calc(.8em);color:#d3dde6}"
  ].join("\n");
  var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);

  // ---------- utilidades ----------
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function nb(x, c) { return x == null || isNaN(x) ? "–" : Number(x).toLocaleString("pt-BR", { minimumFractionDigits: c || 0, maximumFractionDigits: c || 0 }); }
  function nome(s) { return esc(String(s || "").replace(/ (D[aeo]s?|E) /g, function (x) { return x.toLowerCase(); }).replace(/\b(Pch|Uhe|Iv|Iii|Ii)\b/g, function (x) { return x.toUpperCase(); })); }   // "Formosa Do Rio Preto" -> "do"
  function dois(n) { return ("0" + n).slice(-2); }
  function ba(t) { return new Date(t.getTime() - 3 * 36e5); }           // relógio da Bahia nos campos UTC
  function hoje(n) { return new Date(Date.now() - 3 * 36e5 + (n || 0) * 864e5).toISOString().slice(0, 10); }
  function hms(t) { var b = ba(t); return dois(b.getUTCHours()) + "h" + dois(b.getUTCMinutes()); }
  function quando(iso) { return new Date(/[zZ]|[+-]\d\d:\d\d$/.test(iso) ? iso : iso.slice(0, 16) + ":00-03:00"); }
  function norm(s) { return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, ""); }
  function $(s) { return EL.querySelector(s); }
  function hora(sel, iso, lim) {   // hora do dado; laranja quando passa do limite (h)
    var e = $(sel); if (!e) return; if (!iso) { e.textContent = "sem dado"; e.className = "v"; return; }
    var t = quando(iso), h = (Date.now() - t.getTime()) / 36e5, b = ba(t);
    e.textContent = (b.toISOString().slice(0, 10) === hoje() ? "" : dois(b.getUTCDate()) + "/" + dois(b.getUTCMonth() + 1) + " ") + hms(t) + (h > lim ? " · atrasado" : ""); e.className = h > lim ? "v" : "";
  }

  // versão atual do ramo a cada chamada: INEMA.dados guarda o commit enquanto a página está aberta, e aqui ela fica aberta por dias
  function fresco(ramo, arq, pasta) {
    return INEMA.info(ramo, pasta).then(function (j) { return INEMA.json(INEMA.CDN + j.commit + "/" + arq); });
  }

  // ---------- tela ----------
  EL.innerHTML = "<div class='tv-b'><button type='button'>Abrir em tela cheia</button><span>Esc sai da tela cheia. A tela se atualiza sozinha; deixe o navegador aberto nesta página.</span></div>" +
    "<div class='tv'><div class='tv-g'>" +
    "<div class='tv-h'><b>Sala de Situação · Tempo e Clima</b><span class='d'></span><span class='r'></span></div>" +
    "<section class='tv-t s'><div class='tv-c'><b>Satélite, raios e radar</b><span>GOES-19 e radares · CPTEC/INPE, CEMADEN e DECEA</span></div><div class='tv-sat'></div></section>" +
    "<section class='tv-t'><div class='tv-c'><b>Rios</b><span id='tv-h-r'></span></div><div class='tv-m' id='tv-r'></div></section>" +
    "<section class='tv-t'><div class='tv-c'><b id='tv-t-a'>Alertas automáticos</b><span id='tv-h-a'></span></div><div class='tv-m' id='tv-a'></div></section>" +
    "<section class='tv-t'><div class='tv-c'><b>Chuva em 24 horas</b><span id='tv-h-c'></span></div><div class='tv-m' id='tv-c'></div></section>" +
    "<section class='tv-t'><div class='tv-c'><b>Resumo</b><span id='tv-h-k'></span></div><div class='tv-k' id='tv-k'></div></section>" +
    "</div></div>";
  var TV = $(".tv");
  function mede() { TV.style.fontSize = Math.min(TV.clientWidth / 100, TV.clientHeight * 16 / 9 / 100) + "px"; }
  mede(); if (window.ResizeObserver) new ResizeObserver(mede).observe(TV); window.addEventListener("resize", mede);
  var trava = null;
  function acende() { if (navigator.wakeLock && TV.classList.contains("cheia")) navigator.wakeLock.request("screen").then(function (w) { trava = w; }).catch(function () { /* sem suporte */ }); }
  function cheia(sim) {
    TV.classList.toggle("cheia", sim); document.documentElement.style.overflow = sim ? "hidden" : ""; mede();
    if (sim) { if (TV.requestFullscreen) TV.requestFullscreen().catch(function () { /* fica ocupando a janela */ }); acende(); }
    else { if (document.fullscreenElement) document.exitFullscreen(); if (trava) { trava.release(); trava = null; } }
  }
  $(".tv-b button").addEventListener("click", function () { cheia(true); });
  document.addEventListener("fullscreenchange", function () { if (!document.fullscreenElement && TV.classList.contains("cheia")) cheia(false); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && TV.classList.contains("cheia")) cheia(false); });
  document.addEventListener("visibilitychange", function () { if (!document.hidden) acende(); });
  function relogio() {
    var b = ba(new Date()), S = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
    $(".tv-h .r").textContent = dois(b.getUTCHours()) + ":" + dois(b.getUTCMinutes()); $(".tv-h .d").textContent = S[b.getUTCDay()] + ", " + dois(b.getUTCDate()) + "/" + dois(b.getUTCMonth() + 1) + "/" + b.getUTCFullYear();
  }
  relogio(); setInterval(relogio, 1000);

  // ---------- mapa dos municípios ----------
  var K = Math.cos(13 * Math.PI / 180), X0 = -46.65, Y0 = -8.5, E = 60, VB = "0 0 562 598", MALHA = null;   // Bahia inteira, 60 px por grau
  function px(lo, la) { return [(lo - X0) * K * E, (Y0 - la) * E]; }
  function caminho(g, f) { return g.map(function (an) { return "M" + an.map(function (p) { var q = f(p[0], p[1]); return q[0].toFixed(1) + " " + q[1].toFixed(1); }).join("L") + "Z"; }).join(""); }
  function malha() {
    if (MALHA) return Promise.resolve(MALHA);
    return INEMA.municipios().then(function (c) {
      MALHA = c.f.map(function (m) { return { k: norm(m.n), n: m.n, g: m.g, d: caminho(m.g, px) }; });
      return MALHA;
    });
  }
  function fundo() { return "<path d='" + MALHA.map(function (m) { return m.d; }).join("") + "' fill='#22384b' stroke='#35506a' stroke-width='.7'/>"; }
  function ponto(lo, la, r, cor) { var q = px(lo, la); return "<circle cx='" + q[0].toFixed(1) + "' cy='" + q[1].toFixed(1) + "' r='" + r + "' fill='" + cor + "' stroke='#0b141d' stroke-width='1.2'/>"; }
  function svgMapa(d, rot) { return "<svg viewBox='" + VB + "' role='img' aria-label='" + rot + "'>" + d + "</svg>"; }

  // ---------- satélite, raios e radar ----------
  // mesmos endereços do painel Satélite e radar: o servidor de mapas do CPTEC recorta a área pedida, em latitude e longitude
  var MS = "https://maps.cptec.inpe.br/mapserv?map=/oper/share/webdsa/webservice/anima_cpt.map&mode=map&srs=epsg4326", W = 900;
  var SAT = ["1222", "goes/goes19/goes19_web/ams_realcada_alta", ".jpg"], GLM = ["2305", "raio/goes19/dg_eletrica/glm_densidade_grupos", ".png"];
  var RAD = [["cemaden~saofrancisco", -18.24, -13.74, -47.01, -42.33], ["cemaden~petrolina", -11.6040, -7.1087, -42.8416, -38.2817], ["cemaden~salvador", -15.1355, -10.6403, -40.6184, -36.0027]];
  var R = null, H = 0, Q = {}, atual = 0, ERA = 0;    // R = [oeste, sul, leste, norte]; Q = quadros por hora
  function carimbo(t) { return t.getUTCFullYear() + dois(t.getUTCMonth() + 1) + dois(t.getUTCDate()) + dois(t.getUTCHours()) + dois(t.getUTCMinutes()); }
  function urlSat(c, t, w) {
    return MS + "&mapsize=" + w + "+" + Math.max(1, Math.round(w * H / W)) + "&mapext=" + R.join("+") + "&layers=%20img_" + c[0] + "%20&img_" + c[0] + "=/oper/share/" + c[1] + "/" + t.getUTCFullYear() + "/" + dois(t.getUTCMonth() + 1) +
      "/S1116" + c[0] + "_" + carimbo(t) + c[2] + (c[2] === ".png" ? "&map_imagetype=png&map.transparent=on" : "");
  }
  function sx(lo, la) { return [(lo - R[0]) / (R[2] - R[0]) * W, (R[3] - la) / (R[3] - R[1]) * H]; }
  function area() {   // a área do mapa segue o formato do quadro, sempre com a Bahia inteira
    var c = $(".tv-sat"), f = (c.clientWidth || 640) / (c.clientHeight || 800), w = 9.7, h = w / f, m = 10.4;
    if (h < m) { h = m; w = h * f; }
    var r = [-41.95 - w / 2, -13.4 - h / 2, -41.95 + w / 2, -13.4 + h / 2].map(function (x) { return Math.round(x * 1000) / 1000; });
    if (!R || Math.abs(R[0] - r[0]) + Math.abs(R[1] - r[1]) > .15) { R = r; H = Math.round(W * h / w); return true; }
    return false;
  }
  var CID = [["Salvador", -38.5, -12.97], ["Barreiras", -45, -12.14], ["Juazeiro", -40.5, -9.42, -1], ["Irecê", -41.86, -11.3], ["Feira de Santana", -38.97, -12.26, -1], ["Vitória da Conquista", -40.84, -14.86, -1], ["Ilhéus", -39.04, -14.79], ["Porto Seguro", -39.06, -16.45], ["B. J. da Lapa", -43.42, -13.25], ["Paulo Afonso", -38.21, -9.4, -1]];
  function linhas() {
    return "<svg viewBox='0 0 " + W + " " + H + "' preserveAspectRatio='none' aria-hidden='true'><path d='" + MALHA.map(function (m) { return caminho(m.g, sx); }).join("") + "' fill='none' stroke='#fff' stroke-opacity='.38' stroke-width='.8'/>" +
      CID.map(function (c) { var q = sx(c[1], c[2]); return "<circle cx='" + q[0].toFixed(0) + "' cy='" + q[1].toFixed(0) + "' r='4' fill='#fff' stroke='#000'/><text x='" + (q[0] + (c[3] ? -8 : 8)).toFixed(0) + "'" + (c[3] ? " text-anchor='end'" : "") + " y='" + (q[1] + 6).toFixed(0) + "' font-size='19' font-weight='600' fill='#fff' stroke='#000' stroke-width='3.5' paint-order='stroke' font-family='system-ui,sans-serif'>" + c[0] + "</text>"; }).join("") + "</svg>";
  }
  function radar(t) {
    return "<svg viewBox='0 0 " + W + " " + H + "' preserveAspectRatio='none' aria-hidden='true'>" + RAD.map(function (r) {
      var a = sx(r[3], r[2]), b = sx(r[4], r[1]);
      return "<image href='https://nowcasting.cptec.inpe.br/api/v1/paths/frames/radar/" + r[0] + "~cappi~cappi3km/" + carimbo(t) + "/full' x='" + a[0].toFixed(1) + "' y='" + a[1].toFixed(1) + "' width='" + (b[0] - a[0]).toFixed(1) + "' height='" + (b[1] - a[1]).toFixed(1) + "' preserveAspectRatio='none' onerror=\"this.style.display='none'\"/>";
    }).join("") + "</svg>";
  }
  function satelite() {
    var c = $(".tv-sat");
    if (area() || !c.querySelector(".tv-hr")) {   // primeira vez ou mudou o formato da tela: recomeça
      ERA++; Q = {};
      c.innerHTML = "<div class='tv-qs'></div>" + linhas() + "<div class='tv-hr'>carregando…</div><div class='tv-lg'><span><i style='background:#8a1fb5'></i>raios (manchas roxas e rosa)</span><span>cores do satélite: topos frios (azul, rosa e vermelho = nuvem de chuva forte)</span><span>radar: verde fraca, amarelo moderada, vermelho forte</span></div>";
    }
    var base = Math.floor(Date.now() / 6e5) * 6e5, qs = c.querySelector(".tv-qs"), era = ERA, i;
    for (i = 13; i >= 1; i--) (function (ms) {
      if (Q[ms]) return;
      var t = new Date(ms), im = new Image();
      im.onload = function () {
        if (era !== ERA || Q[ms]) return;
        var d = document.createElement("div"); d.className = "tv-q";
        d.innerHTML = "<img alt='' class='g' src='" + urlSat(GLM, t, W) + "' onerror=\"this.style.display='none'\">" + radar(t);
        d.insertBefore(im, d.firstChild); qs.appendChild(d); Q[ms] = d;
      };
      im.alt = ""; im.src = urlSat(SAT, t, W);
    })(base - i * 6e5);
    Object.keys(Q).forEach(function (k) { if (+k < base - 13 * 6e5) { Q[k].remove(); delete Q[k]; } });
  }
  function anda() {
    var L = Object.keys(Q).map(Number).sort(function (a, b) { return a - b; }), h = $(".tv-hr");
    if (!L.length) { if (h) h.textContent = "sem imagem do CPTEC no momento"; return setTimeout(anda, 3000); }
    atual = (atual + 1) % L.length;
    L.forEach(function (k, i) { Q[k].classList.toggle("on", i === atual); });
    var at = Math.round((Date.now() - L[L.length - 1]) / 6e4);
    h.textContent = hms(new Date(L[atual])) + (atual === L.length - 1 ? " · última" : "") + (at > 60 ? " · CPTEC atrasado " + at + " min" : ""); h.style.color = at > 60 ? "#ffb347" : "";
    setTimeout(anda, atual === L.length - 1 ? 3500 : 550);
  }

  // ---------- rios e chuva ----------
  var SIT = [["emergencia", "Emergência", "#b14cff"], ["alerta", "Alerta", "#ff3b30"], ["atencao", "Atenção", "#ffcc00"], ["normal", "Normal", "#34c759"], ["seca", "Estiagem", "#c98b3f"], ["semref", "Sem cota", "#8aa0b4"]], REF = null;
  var CH = [[0.2, "#5b7186", "sem chuva"], [5, "#8fd3ff", "até 5"], [20, "#2f9bff", "5 a 20"], [40, "#2dd36f", "20 a 40"], [80, "#ffcc00", "40 a 80"], [1e9, "#ff3b30", "80 ou mais"]];
  function situacao(s) {
    var c = REF[s.c], v = s.cota; if (!c) return "semref";
    return c.emergencia != null && v >= c.emergencia ? "emergencia" : c.alerta != null && v >= c.alerta ? "alerta" : c.atencao != null && v >= c.atencao ? "atencao" : c.estiagem != null && v < c.estiagem ? "seca" : "normal";
  }
  function rios() {
    return Promise.all([fresco("fluvio-dados", "fluvio/estacoes.json", "fluvio/"), REF ? null : INEMA.json(BASE + "fluvio/cotas_referencia.json").then(function (j) { REF = j.estacoes; }), malha()]).then(function (r) {
      var E0 = r[0], max = "", n = {}, L = [];
      E0.forEach(function (s) {
        if (!s.t) return; if (s.t > max && quando(s.t) <= Date.now() + 36e5) max = s.t;
        if (s.cota == null || Date.now() - quando(s.t) > 864e5) return;
        s.sit = situacao(s); n[s.sit] = (n[s.sit] || 0) + 1; L.push(s);
      });
      var ord = SIT.map(function (x) { return x[0]; }), mapa = L.slice().sort(function (a, b) { return ord.indexOf(b.sit) - ord.indexOf(a.sit); }).map(function (s) {
        var i = ord.indexOf(s.sit); return ponto(s.lo, s.la, i < 3 ? 12 : i === 5 ? 5 : 7, SIT[i][2]);
      }).join("");
      var cheia = L.filter(function (s) { return ord.indexOf(s.sit) < 3; }).sort(function (a, b) { return ord.indexOf(a.sit) - ord.indexOf(b.sit); });
      // sem cheia: mostra quem mais subiu em 24 h, fora as estações com usina, maré, captação ou leitura em verificação
      var sobe = L.filter(function (s) { return !s.obs && s.d24 >= 5; }).sort(function (a, b) { return b.d24 - a.d24; });
      var li = function (s, v) { return "<li class='q'><span><b>" + v + "</b> " + nome(s.n) + "</span><small>" + nome(s.rio) + " · " + nome(s.mun) + "</small></li>"; };
      $("#tv-r").innerHTML = "<div>" + svgMapa(fundo() + mapa, "Situação das estações dos rios") + "</div><div><ul class='tv-l'>" + SIT.slice(0, 5).map(function (x) { return "<li><span><i style='background:" + x[2] + "'></i>" + x[1] + "</span><b>" + (n[x[0]] || 0) + "</b></li>"; }).join("") + "</ul>" +
        "<p class='tv-p'>" + (cheia.length ? "Acima da cota:" : sobe.length ? "Nenhum rio acima da cota de atenção. Mais subiram em 24 h:" : "Nenhum rio acima da cota de atenção nem subindo 5 cm ou mais em 24 h.") + "</p><ul class='tv-l'>" +
        (cheia.length ? cheia : sobe).slice(0, 3).map(function (s) { return li(s, cheia.length ? nb(s.cota / 100, 2) + " m" + (s.tend === "sobe" ? " ↑" : s.tend === "desce" ? " ↓" : "") : "+" + nb(s.d24) + " cm"); }).join("") + "</ul></div>";
      hora("#tv-h-r", max, 3);
      // chuva das estações telemétricas da ANA: 24 h até a última leitura; só quem tem pelo menos 20 horas com dado
      var C = E0.filter(function (s) { return s.chuva24 != null && (s.nchuva24 == null || s.nchuva24 >= 20) && s.t && Date.now() - quando(s.t) < 6 * 36e5 && s.chuva24 < 500; }).sort(function (a, b) { return a.chuva24 - b.chuva24; });
      var cor = function (v) { for (var i = 0; i < CH.length; i++) if (v < CH[i][0]) return i; return 5; }, top = C.slice().reverse().filter(function (s) { return s.chuva24 >= 1; }).slice(0, 6);
      $("#tv-c").innerHTML = "<div>" + svgMapa(fundo() + C.map(function (s) { var i = cor(s.chuva24); return ponto(s.lo, s.la, i ? 5 + 1.6 * i : 3.5, CH[i][1]); }).join(""), "Chuva em 24 horas nas estações") + "</div><div><ul class='tv-l'>" +
        (top.length ? top.map(function (s) { return "<li class='q'><span><b style='color:" + CH[cor(s.chuva24)][1] + "'>" + nb(s.chuva24, s.chuva24 < 10 ? 1 : 0) + " mm</b> " + nome(s.n) + "</span><small>" + nome(s.mun) + "</small></li>"; }).join("") : "<li>Nenhuma estação com 1 mm ou mais.</li>") + "</ul>" +
        "<p class='tv-p'>" + CH.map(function (x) { return "<i style='display:inline-block;width:.7em;height:.7em;border-radius:50%;background:" + x[1] + ";margin:0 .3em 0 .1em'></i>" + x[2]; }).join(" ") + " mm · " + C.length + " estações da ANA</p></div>";
      hora("#tv-h-c", max, 3);
    });
  }

  // ---------- alertas e resumo ----------
  var INI = null, dia = 0, NIV = [null, ["Atenção", "#ffd400"], ["Alerta", "#ff8c00"], ["Alerta máximo", "#e5252a"]];
  function alertas() {
    if (!INI || !MALHA) return;
    var d = hoje(dia), i = INI.datas.indexOf(d), A = INI.alertas && INI.alertas.dias && INI.alertas.dias[i], N = {}, n = [0, 0, 0, 0];
    $("#tv-t-a").textContent = "Alertas automáticos · " + (dia ? "amanhã" : "hoje"); hora("#tv-h-a", INI.alertas && INI.alertas.gerado_em, 20);
    if (i < 0 || !A) { $("#tv-a").innerHTML = "<div>Sem alertas calculados para este dia.</div>"; return; }
    INI.mun.forEach(function (m) {   // o nível do mapa não conta o fogo, que tem o quadro próprio
      var t = m[2 + i] && m[2 + i][7] || {}, x = 0; Object.keys(t).forEach(function (k) { if (k !== "fogo" && t[k] > x) x = t[k]; }); N[norm(m[0])] = x; n[x]++;
    });
    var g = ["", "", "", ""]; MALHA.forEach(function (m) { g[N[m.k] || 0] += m.d; });
    var tipos = Object.keys(A.tipos).map(function (k) { return [A.tipos[k], A.tipos[k].cont.reduce(function (a, b) { return a + b; }, 0)]; }).filter(function (x) { return x[1]; }).sort(function (a, b) { return (b[0].cont[2] - a[0].cont[2]) || (b[0].cont[1] - a[0].cont[1]) || b[1] - a[1]; });
    $("#tv-a").innerHTML = "<div>" + svgMapa(g.map(function (p, j) { return p ? "<path d='" + p + "' fill='" + (j ? NIV[j][1] : "#22384b") + "' stroke='#0b141d' stroke-width='.5'/>" : ""; }).join(""), "Maior nível de alerta automático por município") + "</div><div><ul class='tv-l'>" +
      [3, 2, 1].map(function (j) { return "<li><span><i style='background:" + NIV[j][1] + "'></i>" + NIV[j][0] + "</span><b>" + n[j] + "</b></li>"; }).join("") + "</ul><p class='tv-p'>" + (tipos.length ? "Municípios por tipo:" : "Nenhum município com alerta.") + "</p><ul class='tv-l'>" +
      tipos.slice(0, 4).map(function (x) { var j = x[0].cont[2] ? 3 : x[0].cont[1] ? 2 : 1; return "<li><span><i style='background:" + NIV[j][1] + "'></i>" + esc(x[0].nome) + "</span><b>" + x[1] + "</b></li>"; }).join("") + "</ul></div>";
  }
  function cartao(r, v, d, cor) { return "<div" + (cor ? " style='--c:" + cor + "'" : "") + "><small>" + r + "</small><b>" + v + "</b><span>" + d + "</span></div>"; }
  function resumo() {
    var pega = function (r, a) { return fresco(r, a).catch(function () { return null; }); };
    return Promise.all([pega("dados-inicio", "inicio/resumo.json"), pega("dados-reservatorios", "reservatorios/atual.json"), pega("dados-ar", "ar/status.json"), malha()]).then(function (r) {
      if (r[0]) INI = r[0];
      alertas(); if (!INI) return;
      var F = INI.focos, G = INI.fogo && INI.fogo.dias && INI.fogo.dias[INI.datas.indexOf(hoje())], S = INI.seca, M = INI.mar, V = r[1], A = r[2], h = "";
      h += F ? cartao("Focos de calor em 24 h", nb(F.n), F.n ? "em " + F.mun + " municípios. " + F.top.slice(0, 2).map(function (t) { return esc(t[0]) + " (" + t[1] + ")"; }).join(", ") : "nenhum foco", F.n >= 50 ? "#e5252a" : F.n ? "#ff8c00" : "#34c759") : cartao("Focos de calor em 24 h", "–", "sem dado");
      h += G ? cartao("Chance de foco hoje", nb(G.cont[2] + G.cont[1]) + " municípios", "em muito alta ou extrema; " + G.cont[2] + " em extrema", G.cont[2] ? "#e5252a" : G.cont[1] ? "#ff8c00" : "#34c759") : cartao("Chance de foco hoje", "–", "sem dado");
      if (V && V.totais) { var e = V.totais.estado; h += cartao("Reservatórios", nb(e.pct, 1) + "%", nb(e.vol) + " de " + nb(e.cap) + " hm³ em " + (e.n - (e.fora || 0)) + " açudes", e.pct < 30 ? "#e5252a" : e.pct < 50 ? "#ff8c00" : "#3f8fd0"); } else h += cartao("Reservatórios", "–", "sem dado");
      if (S) { var g = S.pct.slice(3).reduce(function (a, b) { return a + b; }, 0), sm = S.pct.slice(1).reduce(function (a, b) { return a + b; }, 0); h += cartao("Seca · " + ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"][+S.mes.slice(5, 7) - 1], nb(sm) + "% da Bahia", nb(g) + "% em seca grave ou pior", g >= 25 ? "#ff8c00" : "#c98b3f"); } else h += cartao("Seca", "–", "sem dado");
      if (A) {
        var P = A.estacoes.filter(function (s) { return s.pior && s.ultima && Date.now() - quando(s.ultima.replace(" ", "T")) < 12 * 36e5; }).sort(function (a, b) { return b.pior.iqar - a.pior.iqar; }), p = P[0], CA = { "Boa": "#34c759", "Moderada": "#ffd400", "Ruim": "#ff8c00", "Muito ruim": "#e5252a", "Péssima": "#b14cff" };
        h += p ? cartao("Qualidade do ar (pior)", esc(p.pior.classe), esc(p.nome) + ", " + esc(p.municipio) + ": índice " + nb(p.pior.iqar), CA[p.pior.classe]) : cartao("Qualidade do ar", "–", "sem leitura em 12 h");
      } else h += cartao("Qualidade do ar", "–", "sem dado");
      h += M && M.max ? cartao("Mar · próximos 3 dias", "ondas de " + nb(M.max.hs, 1) + " m", esc(M.max.n) + ", " + esc(M.max.mun), M.max.hs >= 2.5 ? "#ff8c00" : "#3f8fd0") : cartao("Mar", "–", "sem dado");
      $("#tv-k").innerHTML = h; hora("#tv-h-k", INI.gerado_em, 4);
    });
  }

  // ---------- partida e atualização ----------
  function avisa(sel) { return function () { var e = $(sel); if (e && !e.innerHTML) e.innerHTML = "<div>Sem conexão com os dados. Nova tentativa em 5 minutos.</div>"; }; }   // com dado na tela, mantém o último
  function tudo() { malha().then(satelite).catch(function () { /* tenta de novo em 5 min */ }); rios().catch(avisa("#tv-r")); resumo().catch(avisa("#tv-a")); }
  function parte() { tudo(); setTimeout(anda, 3000); setInterval(tudo, 5 * 6e4); setInterval(function () { dia = 1 - dia; alertas(); }, 20000); var tm; window.addEventListener("resize", function () { clearTimeout(tm); tm = setTimeout(function () { if (MALHA) satelite(); }, 1200); }); }
  if (window.INEMA) parte(); else { var s = document.createElement("script"); s.src = BASE + "comum/inema.js"; s.onload = parte; document.body.appendChild(s); }
})();
