/* INEMA · Tempo e Clima — Modo TV da Sala de Situação (ferramenta do Uso interno)
   Uma tela 16:9 que se atualiza sozinha: satélite + raios + radar (últimas 2 h), rios, estações (chuva de 1 a 48 h, temperatura, umidade e
   vento máximo), alertas automáticos por tipo e um resumo. As escolhas de quem usa ficam guardadas no navegador (localStorage "inema-tv").
   Monta dentro de #inema-tv. Tudo usa em: o tamanho da letra acompanha a largura da tela; em tela estreita, vira uma coluna só (classe "est").
   Dados: dados-inicio (inicio/resumo.json), fluvio-dados (estacoes.json), dados-tempo (telemetria/tempo/agora.json: INEMA, INMET, Cemaden,
   ANA e aeroportos; e telemetria/tempo/particulares.json: Davis e outras, pela Sigma, com botão para tirar), dados-ar, dados-reservatorios; imagens do CPTEC/INPE. */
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
    "#inema-tv .tv-sat{position:relative;flex:1;min-height:0;background:#0b141d;overflow:hidden;cursor:crosshair}#inema-tv .tv-mu{fill:rgba(255,255,255,.14);stroke:#fff;stroke-width:3;stroke-linejoin:round;filter:drop-shadow(0 0 1.5px #000)}",
    "#inema-tv .tv-q{position:absolute;inset:0;opacity:0}#inema-tv .tv-q.on{opacity:1}#inema-tv .tv-q img,#inema-tv .tv-q svg,#inema-tv .tv-ln svg{position:absolute;inset:0;width:100%;height:100%;display:block;max-width:none}",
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
    "#inema-tv .tv-k small{display:block;color:#a9b8c6;font-size:calc(.8em)}#inema-tv .tv-k b{display:block;font-size:calc(1.3em);line-height:1.15}#inema-tv .tv-k span{display:block;font-size:calc(.8em);color:#d3dde6}",
    "#inema-tv .tv-f{display:flex;flex-wrap:wrap;gap:.3em;padding:.05em .7em .45em}#inema-tv .tv-f+.tv-f{margin-top:-.1em}#inema-tv .tv-f em{flex:0 0 .3em}",
    "#inema-tv .tv .tv-f button,#inema-tv .tv .tv-l button{font:inherit;line-height:1.3;min-height:0;min-width:0;width:auto;margin:0;letter-spacing:normal;text-transform:none;box-shadow:none;cursor:pointer;color:#d3dde6}",
    "#inema-tv .tv .tv-f button{font-size:calc(.84em);background:#1b2b39;border:1px solid #41607c;border-radius:.4em;padding:.16em .6em}#inema-tv .tv .tv-f button:hover{border-color:#8fc1ee}#inema-tv .tv .tv-f button[aria-pressed=true]{background:#1f6fb5;border-color:#5aa6e6;color:#fff;font-weight:600}",
    "#inema-tv .tv .tv-l li.b{padding:0}#inema-tv .tv .tv-l button{display:flex;width:100%;gap:.4em;justify-content:space-between;align-items:baseline;background:none;border:0;border-radius:.3em;padding:.2em .35em;text-align:left}#inema-tv .tv .tv-l button:hover{background:#1b2b39}#inema-tv .tv .tv-l button[aria-pressed=true]{background:#1f6fb5;color:#fff;font-weight:600}#inema-tv .tv .tv-l button.z{opacity:.6}",
    "#inema-tv .tv button:focus-visible{outline:2px solid #ffd60a;outline-offset:1px}",
    "#inema-tv .tv-m svg[data-p],#inema-tv .tv-m [data-mun]{cursor:pointer}#inema-tv .tv-m [data-mun]:hover{stroke:#fff;stroke-width:2.5}#inema-tv .tv-anel{fill:none;stroke:#fff;stroke-width:3;pointer-events:none}",
    "#inema-tv .tv-dica{position:absolute;z-index:5;max-width:24em;background:rgba(6,12,18,.96);border:1px solid #5b7893;border-radius:.4em;padding:.4em .65em;font-size:calc(.95em);pointer-events:none}#inema-tv .tv-dica[hidden]{display:none}#inema-tv .tv-dica b,#inema-tv .tv-dica span{display:block}#inema-tv .tv-dica span{color:#c9d5df}#inema-tv .tv-dica span.f{color:#fff;font-weight:600}#inema-tv .tv-dica span.v{color:#ffb347}",
    "#inema-tv .tv-sat.sem-raio .tv-q img.g,#inema-tv .tv-sat.sem-raio .lr,#inema-tv .tv-sat.sem-r0 .r0,#inema-tv .tv-sat.sem-r1 .r1,#inema-tv .tv-sat.sem-r2 .r2,#inema-tv .tv-sat.sem-r0.sem-r1.sem-r2 .ld{display:none}",
    "#inema-tv .tv.est{aspect-ratio:auto;overflow:visible}#inema-tv .tv.est.cheia{overflow:auto}#inema-tv .tv.est .tv-g{position:static;display:flex;flex-direction:column}#inema-tv .tv.est .tv-h{flex-wrap:wrap;height:auto;gap:.1em .8em}#inema-tv .tv.est .tv-h .d{margin-left:0}#inema-tv .tv.est .tv-c{flex-wrap:wrap}#inema-tv .tv.est .tv-c span{white-space:normal}",
    "#inema-tv .tv.est .tv-sat{flex:none;height:120vw;max-height:620px}#inema-tv .tv.est .tv-m{grid-template-columns:1fr}#inema-tv .tv.est .tv-m svg{height:auto;max-height:430px}#inema-tv .tv.est .tv .tv-f,#inema-tv .tv.est .tv-f{gap:.45em}#inema-tv .tv.est .tv-f button{min-height:40px;padding:.3em .8em;font-size:calc(1em)}#inema-tv .tv.est .tv-l button{min-height:40px;align-items:center}"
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
  // escolhas de quem usa a tela: ficam no navegador e voltam quando a página é aberta de novo
  var OP = { raio: 1, rad: [1, 1, 1], v: "chuva", p: { chuva: "24", raj: "24", temp: "t", umid: "ur" }, tipo: "todos", dia: "alterna", part: 1 };
  try { var g0 = JSON.parse(localStorage.getItem("inema-tv") || "null"); if (g0 && g0.rad && g0.p) Object.keys(OP).forEach(function (k) { if (g0[k] != null) OP[k] = g0[k]; }); } catch (e) { /* navegador sem armazenamento */ }
  function guarda() { try { localStorage.setItem("inema-tv", JSON.stringify(OP)); } catch (e) { /* segue só nesta sessão */ } }
  function bt(f, v, rot, on, dica) { return "<button type='button' data-f='" + f + "' data-v='" + v + "' aria-pressed='" + !!on + "'" + (dica ? " title='" + dica + "'" : "") + ">" + rot + "</button>"; }
  function poe(sel, h) {   // troca o conteúdo sem tirar o foco do botão que a pessoa acabou de usar
    var e = $(sel), a = document.activeElement, f = a && e.contains(a) && a.getAttribute("data-f"), v = f && a.getAttribute("data-v"); e.innerHTML = h;
    if (f) { var n = e.querySelector("button[data-f='" + f + "'][data-v='" + v + "']"); if (n) n.focus({ preventScroll: true }); }
  }

  function fresco(ramo, arq, pasta) {
    return INEMA.info(ramo, pasta).then(function (j) { return INEMA.json(INEMA.CDN + j.commit + "/" + arq); });
  }

  // ---------- tela ----------
  EL.innerHTML = "<div class='tv-b'><button type='button'>Abrir em tela cheia</button><span>Esc sai da tela cheia. A tela se atualiza sozinha; deixe o navegador aberto nesta página. Passe o mouse ou toque nos mapas para ver a estação ou o município.</span></div>" +
    "<div class='tv'><div class='tv-g'>" +
    "<div class='tv-h'><b>Sala de Situação · Tempo e Clima</b><span class='d'></span><span class='r'></span></div>" +
    "<section class='tv-t s'><div class='tv-c'><b>Satélite, raios e radar</b><span>GOES-19 e radares · CPTEC/INPE, CEMADEN e DECEA</span></div><div class='tv-f' id='tv-f-s' role='group' aria-label='Camadas do satélite'></div><div class='tv-sat'></div></section>" +
    "<section class='tv-t'><div class='tv-c'><b>Rios</b><span id='tv-h-r'></span></div><div class='tv-m' id='tv-r'></div></section>" +
    "<section class='tv-t'><div class='tv-c'><b id='tv-t-a'>Alertas automáticos</b><span id='tv-h-a'></span></div><div class='tv-f' id='tv-f-a' role='group' aria-label='Dia dos alertas'></div><div class='tv-m' id='tv-a'></div></section>" +
    "<section class='tv-t'><div class='tv-c'><b id='tv-t-c'>Chuva em 24 horas</b><span id='tv-h-c'></span></div><div class='tv-f' id='tv-f-v' role='group' aria-label='O que mostrar'></div><div class='tv-f' id='tv-f-p' role='group' aria-label='Período'></div><div class='tv-m' id='tv-c'></div></section>" +
    "<section class='tv-t'><div class='tv-c'><b>Resumo</b><span id='tv-h-k'></span></div><div class='tv-k' id='tv-k'></div></section>" +
    "</div><div class='tv-dica' role='status' hidden></div></div>";
  var TV = $(".tv");
  function mede() { var est = TV.clientWidth < 700; TV.classList.toggle("est", est); if (est) { TV.style.fontSize = "15px"; return; } TV.style.fontSize = Math.min(TV.clientWidth / 100, TV.clientHeight * 16 / 9 / 100) + "px"; }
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
  function svgMapa(d, rot, p) { return "<svg viewBox='" + VB + "'" + (p ? " data-p='" + p + "'" : "") + " role='img' aria-label='" + rot + "'>" + d + "</svg>"; }

  // ---------- estação ou município sob o cursor ----------
  var PT = { r: [], c: [] }, SOBRE = false;   // PT: pontos de cada mapa, [x, y, raio, linhas do balão]
  function balao(L, x, y) {   // L = [[texto, classe]]; o primeiro é o nome
    var b = $(".tv-dica"), q = TV.getBoundingClientRect(); if (!L) { b.hidden = true; return; }
    b.innerHTML = L.filter(function (l) { return l && l[0]; }).map(function (l, i) { return i ? "<span class='" + (l[1] || "") + "'>" + l[0] + "</span>" : "<b>" + l[0] + "</b>"; }).join(""); b.hidden = false;
    x -= q.left - TV.scrollLeft; y -= q.top - TV.scrollTop;
    b.style.left = Math.max(4, Math.min(x + 14, TV.clientWidth - b.offsetWidth - 4)) + "px"; b.style.top = (y + 16 + b.offsetHeight > TV.scrollTop + TV.clientHeight ? Math.max(4, y - b.offsetHeight - 12) : y + 16) + "px";
  }
  function anel(svg, p) {
    TV.querySelectorAll(".tv-anel").forEach(function (a) { a.remove(); }); if (!p) return;
    var c = document.createElementNS("http://www.w3.org/2000/svg", "circle"); c.setAttribute("class", "tv-anel"); c.setAttribute("cx", p[0]); c.setAttribute("cy", p[1]); c.setAttribute("r", p[2] + 5); svg.appendChild(c);
  }
  // satélite: município sob o cursor (ou sob o toque), pela latitude e longitude do ponto
  function munEm(lo, la) {
    for (var i = 0; MALHA && i < MALHA.length; i++) {
      var m = MALHA[i], b = m.b, d = false;
      if (!b) { b = m.b = [180, 90, -180, -90]; m.g.forEach(function (an) { an.forEach(function (p) { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); }); }); }
      if (lo < b[0] || lo > b[2] || la < b[1] || la > b[3]) continue;
      m.g.forEach(function (an) { for (var j = 0, k = an.length - 1; j < an.length; k = j++) if ((an[j][1] > la) !== (an[k][1] > la) && lo < (an[k][0] - an[j][0]) * (la - an[j][1]) / (an[k][1] - an[j][1]) + an[j][0]) d = !d; });
      if (d) return m;
    }
    return null;
  }
  function realca(m) {   // contorno do município no satélite
    var a = $(".tv-mu"); if (a && m && a.getAttribute("data-k") === m.k) return; if (a) a.remove(); if (!m) return;
    var c = document.createElementNS("http://www.w3.org/2000/svg", "path"); c.setAttribute("class", "tv-mu"); c.setAttribute("data-k", m.k); c.setAttribute("d", caminho(m.g, sx)); $(".tv-ln svg").appendChild(c);
  }
  function aponta(ev) {
    var s = ev.target.closest && ev.target.closest("svg[data-p]"), m = ev.target.closest && ev.target.closest("[data-mun]"), z = ev.target.closest && ev.target.closest(".tv-sat");
    if (z && R && $(".tv-ln svg")) {
      var q = $(".tv-ln").parentNode.getBoundingClientRect(), u = null;
      if (!ev.target.closest(".tv-lg,.tv-hr")) [[0, 0], [-6, 0], [6, 0], [0, -6], [0, 6]].some(function (o) {   // folga de 6 px na costa e na divisa
        return (u = munEm(R[0] + (ev.clientX + o[0] - q.left) / q.width * (R[2] - R[0]), R[3] - (ev.clientY + o[1] - q.top) / q.height * (R[3] - R[1])));
      });
      anel(); realca(u); return balao(u && [[esc(u.n)]], ev.clientX, ev.clientY);
    }
    realca();
    if (m) { anel(); return balao(linhasMun(+m.getAttribute("data-mun")), ev.clientX, ev.clientY); }
    var melhor = null, d0 = 1e9;
    if (s && s.getScreenCTM()) {   // a estação mais próxima do cursor, até 14 px (26 px no toque): os pontos são pequenos
      var c = s.getScreenCTM().inverse(), x = ev.clientX * c.a + c.e, y = ev.clientY * c.d + c.f, lim = (ev.pointerType === "touch" ? 26 : 14) * c.a;
      PT[s.getAttribute("data-p")].forEach(function (p) { var d = Math.hypot(p[0] - x, p[1] - y); if (d <= Math.max(lim, p[2]) && d < d0) { d0 = d; melhor = p; } });
    }
    anel(s, melhor); balao(melhor && melhor[3], ev.clientX, ev.clientY);
  }
  TV.addEventListener("pointermove", function (ev) { if (ev.pointerType !== "touch") { SOBRE = !!ev.target.closest("#tv-a,#tv-f-a"); aponta(ev); } });
  TV.addEventListener("click", aponta);
  TV.addEventListener("pointerleave", function (ev) { if (ev.pointerType !== "touch") { SOBRE = false; anel(); realca(); balao(); } });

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
  // divisas dos outros estados (IBGE) e siglas; a da Bahia já sai do contorno deles
  var UF = null, SIG = [["MA", -46.45, -7.95], ["PI", -43.2, -8.45], ["PE", -38.9, -8.35], ["AL", -37.3, -9.75], ["SE", -37.45, -10.65], ["TO", -46.55, -11.2], ["GO", -46.45, -14.75], ["MG", -43.3, -16.7], ["ES", -40.55, -18.65]];
  function estados() {
    if (UF) return Promise.resolve();
    return INEMA.json(BASE + "mapas/uf_br.geojson").then(function (j) {
      UF = []; j.features.forEach(function (f) { if (f.properties.nome !== "Bahia") (f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates).forEach(function (p) { UF.push(p[0]); }); });
    }).catch(function () { /* sem as divisas agora: tenta na próxima */ });
  }
  function divisas() {
    return "<path d='" + (UF || []).filter(function (an) { return an.some(function (p) { return p[0] > R[0] && p[0] < R[2] && p[1] > R[1] && p[1] < R[3]; }); }).map(function (an) { return caminho([an], sx); }).join("") + "' fill='none' stroke='#ffe08a' stroke-opacity='.85' stroke-width='1.8' stroke-linejoin='round'/>" +
      SIG.filter(function (s) { return s[1] > R[0] + .15 && s[1] < R[2] - .15 && s[2] > R[1] + .15 && s[2] < R[3] - .15; }).map(function (s) { var q = sx(s[1], s[2]); return "<text x='" + q[0].toFixed(0) + "' y='" + q[1].toFixed(0) + "' text-anchor='middle' font-size='20' font-weight='700' fill='#ffe08a' stroke='#000' stroke-width='3.5' paint-order='stroke' font-family='system-ui,sans-serif'>" + s[0] + "</text>"; }).join("");
  }
  function linhas() {
    return "<svg class='" + (UF ? "uf" : "") + "' viewBox='0 0 " + W + " " + H + "' preserveAspectRatio='none' aria-hidden='true'><path d='" + MALHA.map(function (m) { return caminho(m.g, sx); }).join("") + "' fill='none' stroke='#fff' stroke-opacity='.38' stroke-width='.8'/>" + divisas() +
      CID.map(function (c) { var q = sx(c[1], c[2]); return "<circle cx='" + q[0].toFixed(0) + "' cy='" + q[1].toFixed(0) + "' r='4' fill='#fff' stroke='#000'/><text x='" + (q[0] + (c[3] ? -8 : 8)).toFixed(0) + "'" + (c[3] ? " text-anchor='end'" : "") + " y='" + (q[1] + 6).toFixed(0) + "' font-size='19' font-weight='600' fill='#fff' stroke='#000' stroke-width='3.5' paint-order='stroke' font-family='system-ui,sans-serif'>" + c[0] + "</text>"; }).join("") + "</svg>";
  }
  function radar(t) {
    return "<svg viewBox='0 0 " + W + " " + H + "' preserveAspectRatio='none' aria-hidden='true'>" + RAD.map(function (r, k) {
      var a = sx(r[3], r[2]), b = sx(r[4], r[1]);
      return "<image class='r" + k + "' href='https://nowcasting.cptec.inpe.br/api/v1/paths/frames/radar/" + r[0] + "~cappi~cappi3km/" + carimbo(t) + "/full' x='" + a[0].toFixed(1) + "' y='" + a[1].toFixed(1) + "' width='" + (b[0] - a[0]).toFixed(1) + "' height='" + (b[1] - a[1]).toFixed(1) + "' preserveAspectRatio='none' onerror=\"this.style.display='none'\"/>";
    }).join("") + "</svg>";
  }
  function camadas() {
    var c = $(".tv-sat"), N = ["São Francisco (MG)", "Petrolina", "Salvador"], algum = OP.rad.some(Boolean);
    c.classList.toggle("sem-raio", !OP.raio); OP.rad.forEach(function (x, k) { c.classList.toggle("sem-r" + k, !x); });
    poe("#tv-f-s", bt("raio", 1, "Raios", OP.raio) + "<em></em>" + bt("rad", "t", "Radares", algum, "liga ou desliga todos os radares") + [2, 1, 0].map(function (k) { return bt("rad", k, N[k], OP.rad[k], "radar de " + N[k]); }).join(""));
  }
  function satelite() {
    var c = $(".tv-sat");
    if (area() || !c.querySelector(".tv-hr")) {   // primeira vez ou mudou o formato da tela: recomeça
      ERA++; Q = {};
      c.innerHTML = "<div class='tv-qs'></div>" + "<div class='tv-ln'></div><div class='tv-hr'>carregando…</div><div class='tv-lg'><span class='lr'><i style='background:#8a1fb5'></i>raios (manchas roxas e rosa)</span><span>cores do satélite: topos frios (azul, rosa e vermelho = nuvem de chuva forte)</span><span class='ld'>radar: verde fraca, amarelo moderada, vermelho forte</span></div>";
    }
    if (!c.querySelector(".tv-ln svg.uf")) c.querySelector(".tv-ln").innerHTML = linhas();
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

  // ---------- rios ----------
  var SIT = [["emergencia", "Emergência", "#b14cff"], ["alerta", "Alerta", "#ff3b30"], ["atencao", "Atenção", "#ffcc00"], ["normal", "Normal", "#34c759"], ["seca", "Estiagem", "#c98b3f"], ["semref", "Sem cota", "#8aa0b4"]], REF = null;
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
      var PR = [], ord = SIT.map(function (x) { return x[0]; }), mapa = L.slice().sort(function (a, b) { return ord.indexOf(b.sit) - ord.indexOf(a.sit); }).map(function (s) {
        var i = ord.indexOf(s.sit), q = px(s.lo, s.la), r = i < 3 ? 12 : i === 5 ? 5 : 7;
        PR.push([q[0], q[1], r, [[nome(s.n)], [nome(s.rio) + " · " + nome(s.mun)], ["Nível: " + nb(s.cota / 100, 2) + " m · " + (i === 5 ? "sem cota de referência" : SIT[i][1]), "f"], [(s.tend === "sobe" ? "subindo" : s.tend === "desce" ? "descendo" : s.tend ? "estável" : "") + (s.d24 != null ? (s.tend ? " · " : "") + (s.d24 > 0 ? "+" : s.d24 < 0 ? "−" : "") + nb(Math.abs(s.d24)) + " cm em 24 h" : "")], ["leitura das " + hms(quando(s.t))]]]);
        return ponto(s.lo, s.la, r, SIT[i][2]);
      }).join("");
      var cheia = L.filter(function (s) { return ord.indexOf(s.sit) < 3; }).sort(function (a, b) { return ord.indexOf(a.sit) - ord.indexOf(b.sit); });
      // sem cheia: mostra quem mais subiu em 24 h, fora as estações com usina, maré, captação ou leitura em verificação
      var sobe = L.filter(function (s) { return !s.obs && s.d24 >= 5; }).sort(function (a, b) { return b.d24 - a.d24; });
      var li = function (s, v) { return "<li class='q'><span><b>" + v + "</b> " + nome(s.n) + "</span><small>" + nome(s.rio) + " · " + nome(s.mun) + "</small></li>"; };
      PT.r = PR; $("#tv-r").innerHTML = "<div>" + svgMapa(fundo() + mapa, "Situação das estações dos rios", "r") + "</div><div><ul class='tv-l'>" + SIT.slice(0, 5).map(function (x) { return "<li><span><i style='background:" + x[2] + "'></i>" + x[1] + "</span><b>" + (n[x[0]] || 0) + "</b></li>"; }).join("") + "</ul>" +
        "<p class='tv-p'>" + (cheia.length ? "Acima da cota:" : sobe.length ? "Nenhum rio acima da cota de atenção. Mais subiram em 24 h:" : "Nenhum rio acima da cota de atenção nem subindo 5 cm ou mais em 24 h.") + "</p><ul class='tv-l'>" +
        (cheia.length ? cheia : sobe).slice(0, 3).map(function (s) { return li(s, cheia.length ? nb(s.cota / 100, 2) + " m" + (s.tend === "sobe" ? " ↑" : s.tend === "desce" ? " ↓" : "") : "+" + nb(s.d24) + " cm"); }).join("") + "</ul></div>";
      hora("#tv-h-r", max, 3);
    });
  }

  // ---------- estações: chuva, temperatura, umidade e vento ----------
  // Leitura por hora de gera_tempo.py, com as marcas de conferência dele (o que é suspeito aparece tracejado e fora da lista).
  var CHU = ["#5b7186", "#8fd3ff", "#2f9bff", "#2dd36f", "#ffcc00", "#ff3b30"], ESC = {
    curta: { c: CHU, q: [.2, 5, 15, 30, 60], t: ["sem chuva", "até 5", "5 a 15", "15 a 30", "30 a 60", "60 ou mais"] },
    longa: { c: CHU, q: [.2, 5, 20, 40, 80], t: ["sem chuva", "até 5", "5 a 20", "20 a 40", "40 a 80", "80 ou mais"] },
    temp: { c: ["#7f8cff", "#6fb1f0", "#a9d8e6", "#e9f0c0", "#fbd76a", "#f79a3c", "#ea4f2c", "#e0309a"], q: [14, 18, 22, 26, 30, 34, 38], t: ["abaixo de 14", "14 a 18", "18 a 22", "22 a 26", "26 a 30", "30 a 34", "34 a 38", "38 ou mais"] },
    umid: { c: ["#ff4b3a", "#f7a23c", "#f2d675", "#cfe3d8", "#6cc3b0", "#2f9bd0"], q: [20, 30, 40, 60, 80], t: ["abaixo de 20", "20 a 30", "30 a 40", "40 a 60", "60 a 80", "80 ou mais"] },
    raj: { c: ["#8aa0b4", "#8fd36b", "#ffcc00", "#ff7a1a", "#ff2f6a"], q: [20, 40, 60, 80], t: ["abaixo de 20", "20 a 40", "40 a 60", "60 a 80", "80 ou mais"] }
  };
  var HS = [["1", "1 h"], ["3", "3 h"], ["6", "6 h"], ["12", "12 h"], ["24", "24 h"], ["48", "48 h"]];
  // [chave, botão, unidade, casas, letra e bit da marca de conferência, períodos: chave, botão, título, dia, campo, hora do campo, menor primeiro]
  var VAR = {
    chuva: ["Chuva", "mm", 1, "c", 0, HS], temp: ["Temperatura", "°C", 1, "t", 1, [["t", "Agora", "Temperatura agora"], ["tx", "Máx. hoje", "Temperatura máxima de hoje", "hoje", "t_max", "hora_t_max"], ["tn", "Mín. hoje", "Temperatura mínima de hoje", "hoje", "t_min", "hora_t_min", 1], ["txo", "Máx. ontem", "Temperatura máxima de ontem", "ontem", "t_max", "hora_t_max"], ["tno", "Mín. ontem", "Temperatura mínima de ontem", "ontem", "t_min", "hora_t_min", 1]]],
    umid: ["Umidade", "%", 0, "u", 2, [["ur", "Agora", "Umidade do ar agora", null, null, null, 1], ["un", "Menor hoje", "Menor umidade de hoje", "hoje", "ur_min", "hora_ur_min", 1], ["uno", "Menor ontem", "Menor umidade de ontem", "ontem", "ur_min", "hora_ur_min", 1]]],
    raj: ["Vento máximo", "km/h", 0, "v", 4, HS]
  }, AG = null, PAR = null, CI = {}, REDE = { CEMADEN: "Cemaden", AEROPORTO: "aeroporto", PARTICULAR: "particular" };
  if (!VAR[OP.v]) OP.v = "chuva"; if (OP.rad.length !== 3) OP.rad = [1, 1, 1];
  function chaveH(k) { return new Date(Date.UTC(+k.slice(0, 4), +k.slice(4, 6) - 1, +k.slice(6, 8), +k.slice(8, 10))); }   // AAAAMMDDHH em UTC, fim da hora
  function horaDe(k) { var b = ba(chaveH(k)); return b.getUTCHours() + "h" + (b.toISOString().slice(0, 10) === hoje() ? "" : " de " + dois(b.getUTCDate()) + "/" + dois(b.getUTCMonth() + 1)); }
  function ultima(a) { for (var i = a ? a.length - 1 : -1; a && i >= a.length - 4 && i >= 0; i--) if (a[i] != null) return i; return -1; }   // leitura de até 3 h atrás
  function periodo() { var L = VAR[OP.v][5], p = L.filter(function (x) { return x[0] === OP.p[OP.v]; })[0]; return p || (OP.v === "chuva" || OP.v === "raj" ? HS[4] : L[0]); }
  function valor(o, P) {   // {v, q: quando, n e de: horas com leitura e esperadas, s: em conferência}
    var susp = (o.susp || "").indexOf(VAR[OP.v][3]) >= 0, i, a;
    if (OP.v === "chuva") {
      i = AG.chuva.janelas.indexOf(+P[0]); a = o.ch && i >= 0 && o.ch.a[i]; if (!a) return null;
      return { v: a[0], q: "até " + horaDe(o.ch.u), n: a[1], de: +P[0], s: susp };
    }
    if (OP.v === "raj") {
      i = ultima(o.r); if (i < 0 || !o.r.slice(-25).some(function (x) { return x > 0; })) return null;   // zero por 24 h: anemômetro parado
      var ini = Math.max(0, i - P[0] + 1), k = -1, n = 0; for (var j = ini; j <= i; j++) if (o.r[j] != null) { n++; if (k < 0 || o.r[j] > o.r[k]) k = j; }
      return { v: o.r[k] * 3.6, q: "às " + horaDe(AG.horas[k]), n: n, de: +P[0], s: susp };
    }
    if (!P[3]) { a = o[P[0]]; i = ultima(a); return i < 0 ? null : { v: a[i], q: "às " + horaDe(AG.horas[i]), s: susp }; }
    var r = o[P[3]]; if (!r || r[CI[P[4]]] == null) return null;
    var h = r[CI[P[5]]], de = P[3] === "ontem" ? 24 : ba(chaveH(AG.horas[AG.horas.length - 1])).getUTCHours() || 24;
    return { v: r[CI[P[4]]], q: "às " + h + "h", n: r[CI[OP.v === "umid" ? "horas_ur" : "horas_t"]], de: de, s: !!(r[CI.suspeito] & VAR[OP.v][4]) || P[3] === "hoje" && susp };
  }
  function estacoes() {
    var V = VAR[OP.v], P = periodo(), C = V[5], chuva = OP.v === "chuva", hs = chuva || OP.v === "raj";
    if (AG && chuva && AG.chuva.janelas) C = C.filter(function (x) { return AG.chuva.janelas.indexOf(+x[0]) >= 0; });
    if (hs && C.indexOf(P) < 0) P = HS[4];
    poe("#tv-f-v", Object.keys(VAR).map(function (k) { return bt("v", k, VAR[k][0], k === OP.v); }).join("")); poe("#tv-f-p", C.map(function (x) { return bt("p", x[0], x[1], x === P); }).join("") + (PAR ? "<em></em>" + bt("part", 1, "Particulares", OP.part, "mostra ou tira as estações particulares (Davis e outras, pela Sigma Meteorologia)") : ""));
    $("#tv-t-c").textContent = hs ? V[0] + (P[0] === "1" ? " na última hora" : " em " + P[0] + " horas") : P[2]; if (!AG || !MALHA) return;
    var E = chuva ? ESC[+P[0] <= 6 ? "curta" : "longa"] : ESC[OP.v], menor = P[6] === 1, cor = function (v) { var i = 0; v = +v.toFixed(V[2]); while (i < E.q.length && v >= E.q[i]) i++; return i; };
    var todas = PAR && OP.part ? [AG, PAR] : [AG], L = [].concat.apply([], todas.map(function (F) { return Object.keys(F.est).map(function (k) { return [F.cad[k], F.est[k]]; }); })).map(function (y) {
      var c = y[0], x = c && valor(y[1], P); if (!x) return null; x.c = c; x.o = y[1]; x.par = x.de && x.n < x.de * .75;
      return x.par && (chuva ? x.v < .2 : P[4] === "t_min") ? null : x;   // zero com poucas horas não é "sem chuva"; mínima sem a madrugada não é a mínima
    }).filter(Boolean).sort(function (a, b) { return menor ? b.v - a.v : a.v - b.v; });
    var num = function (x) { return nb(x.v, V[2]) + (V[1] === "%" ? "" : " ") + V[1]; };
    PT.c = []; var mapa = L.map(function (x) {
      var i = cor(x.v), q = px(x.c.lon, x.c.lat), r = chuva ? (i ? 5 + 1.6 * i : 3.5) : 8;
      PT.c.push([q[0], q[1], r, [[nome(x.c.nome)], [nome(x.c.mun) + " · " + (REDE[x.c.rede] || x.c.rede) + (x.c.rede === "PARTICULAR" ? ", rede " + x.c.op : "")], [num(x) + " " + x.q, "f"], [x.de && x.n < x.de ? x.n + " de " + x.de + " horas com leitura" : ""],
        [chuva && x.o.ch ? AG.chuva.janelas.map(function (j, n) { var a = x.o.ch.a[n]; return a && j !== +P[0] ? j + " h: " + nb(a[0], 1) : ""; }).filter(Boolean).join(" · ") : ""], [x.s ? "valor em conferência" : "", "v"]]]);
      return x.s ? "<circle cx='" + q[0].toFixed(1) + "' cy='" + q[1].toFixed(1) + "' r='" + Math.max(r, 7) + "' fill='none' stroke='" + E.c[i] + "' stroke-width='2' stroke-dasharray='4 3'/>" : ponto(x.c.lon, x.c.lat, r, E.c[i]);
    }).join("");
    var top = L.filter(function (x) { return !x.s && (!chuva || x.v >= .2); }).reverse().slice(0, 5), er = chuva ? Object.keys(AG.chuva.erros || {}) : [];
    poe("#tv-c", "<div>" + svgMapa(fundo() + mapa, $("#tv-t-c").textContent + " nas estações", "c") + "</div><div><ul class='tv-l'>" +
      (top.length ? top.map(function (x) { return "<li class='q'><span><b style='color:" + E.c[cor(x.v)] + "'>" + num(x) + "</b> " + nome(x.c.mun) + "</span><small>" + (x.c.rede === "PARTICULAR" ? x.c.nome.slice(x.c.mun.length + 2) : norm(x.c.nome) === norm(x.c.mun) ? REDE[x.c.rede] || x.c.rede : nome(x.c.nome)) + (chuva ? "" : " · " + x.q) + "</small></li>"; }).join("") : "<li>" + (chuva ? "Nenhuma estação com chuva." : "Sem leitura no período.") + "</li>") + "</ul>" +
      "<p class='tv-p'>" + E.t.map(function (x, i) { return "<span style='white-space:nowrap'><i style='display:inline-block;width:.7em;height:.7em;border-radius:50%;background:" + E.c[i] + ";margin:0 .3em 0 .1em'></i>" + x + "</span>"; }).join(" ") + " " + V[1] + " · " + L.length + " estações" + (er.length ? " · sem " + er.map(function (r) { return REDE[r] || r; }).join(" e ") : "") + "</p></div>");
    var cx = $("#tv-c"), lg = cx.querySelector(".tv-p"), li;   // lista com nomes compridos: tira as últimas para a legenda não ser cortada
    while (!EL.querySelector(".est") && lg.getBoundingClientRect().bottom > cx.getBoundingClientRect().bottom && (li = cx.querySelectorAll(".tv-l li")).length > 3) li[li.length - 1].parentNode.removeChild(li[li.length - 1]);
    hora("#tv-h-c", chuva && AG.chuva.gerado_em || AG.gerado_em, 3);
  }
  function leEstacoes() { return Promise.all([fresco("dados-tempo", "telemetria/tempo/agora.json"), malha(), fresco("dados-tempo", "telemetria/tempo/particulares.json").catch(function () { return null; })]).then(function (r) { AG = r[0]; PAR = r[2] && r[2].gerado_em === AG.gerado_em && Object.keys(r[2].est).length ? r[2] : null; AG.campos_dia.forEach(function (c, i) { CI[c] = i; }); estacoes(); }); }

  // ---------- alertas e resumo ----------
  var INI = null, dia = 0, NIV = [null, ["Atenção", "#ffd400"], ["Alerta", "#ff8c00"], ["Alerta máximo", "#e5252a"]];
  var TIPO = [["chuva", "Chuva forte"], ["tempestade", "Tempestade"], ["vento", "Vento forte"], ["calor", "Calor"], ["indcalor", "Índice de calor"], ["umidade", "Umidade baixa"], ["fogo", "Chance de foco"]], NFOGO = ["", "Alta", "Muito alta", "Extrema"], MUN = [];
  function niveis(t) { var x = 0; if (OP.tipo !== "todos") return t[OP.tipo] || 0; Object.keys(t).forEach(function (k) { if (k !== "fogo" && t[k] > x) x = t[k]; }); return x; }   // "todos" não conta o fogo, que tem o quadro próprio
  function linhasMun(i) {
    var m = MUN[i]; if (!m) return null;
    var L = TIPO.filter(function (x) { return m.t[x[0]]; }).map(function (x) { return [x[1] + ": " + (x[0] === "fogo" ? NFOGO : ["", "Atenção", "Alerta", "Alerta máximo"])[m.t[x[0]]].toLowerCase(), x[0] === OP.tipo ? "f" : ""]; });
    return [[esc(m.n)]].concat(L.length ? L : [["sem alerta automático"]]);
  }
  function alertas() {
    if (OP.dia !== "alterna") dia = +OP.dia;
    poe("#tv-f-a", bt("dia", 0, "Hoje", OP.dia === "0") + bt("dia", 1, "Amanhã", OP.dia === "1") + bt("dia", "alterna", "Alternar", OP.dia === "alterna", "troca entre hoje e amanhã a cada 20 segundos"));
    if (!INI || !MALHA) return;
    var d = hoje(dia), i = INI.datas.indexOf(d), A = INI.alertas && INI.alertas.dias && INI.alertas.dias[i], T = {}, n = [0, 0, 0, 0], q = {}, tem = 0;
    $("#tv-t-a").textContent = "Alertas automáticos · " + (dia ? "amanhã" : "hoje"); hora("#tv-h-a", INI.alertas && INI.alertas.gerado_em, 20); balao(); MUN = [];
    if (i < 0 || !A) { $("#tv-a").innerHTML = "<div>Sem alertas calculados para este dia.</div>"; return; }
    INI.mun.forEach(function (m) {
      var t = m[2 + i] && m[2 + i][7] || {}, algum = 0; T[norm(m[0])] = t; n[niveis(t)]++;
      Object.keys(t).forEach(function (k) { if (!t[k]) return; q[k] = q[k] || [0, 0]; q[k][0]++; q[k][1] = Math.max(q[k][1], t[k]); if (k !== "fogo") algum = 1; }); tem += algum;
    });
    MUN = MALHA.map(function (m) { return { n: m.n, t: T[m.k] || {} }; });
    var linha = function (k, rot, tot, niv) { return "<li class='b'><button type='button' data-f='tipo' data-v='" + k + "' aria-pressed='" + (OP.tipo === k) + "'" + (tot ? "" : " class='z'") + "><span><i style='background:" + (niv ? NIV[niv][1] : "#41607c") + "'></i>" + rot + "</span><b>" + tot + "</b></button></li>"; };
    poe("#tv-a", "<div>" + svgMapa(MALHA.map(function (m, j) { var x = niveis(MUN[j].t); return "<path data-mun='" + j + "' d='" + m.d + "' fill='" + (x ? NIV[x][1] : "#22384b") + "' stroke='#0b141d' stroke-width='.5'/>"; }).join(""), "Nível de alerta automático por município") + "</div><div><ul class='tv-l'>" +
      [3, 2, 1].map(function (j) { return "<li><span><i style='background:" + NIV[j][1] + "'></i>" + (OP.tipo === "fogo" ? NFOGO : [0, NIV[1][0], NIV[2][0], NIV[3][0]])[j] + "</span><b>" + n[j] + "</b></li>"; }).join("") + "</ul><p class='tv-p'>Municípios por tipo:</p><ul class='tv-l'>" +
      linha("todos", "Todos, menos foco", tem, 0) + TIPO.map(function (x) { return linha(x[0], x[1], (q[x[0]] || [0])[0], (q[x[0]] || [0, 0])[1]); }).join("") + "</ul></div>");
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
  TV.addEventListener("click", function (ev) {
    var b = ev.target.closest("button[data-f]"); if (!b) return; var f = b.getAttribute("data-f"), v = b.getAttribute("data-v");
    if (f === "raio") OP.raio = OP.raio ? 0 : 1;
    else if (f === "rad") { if (v === "t") { var liga = OP.rad.some(Boolean) ? 0 : 1; OP.rad = [liga, liga, liga]; } else OP.rad[+v] = OP.rad[+v] ? 0 : 1; }
    else if (f === "v") OP.v = v; else if (f === "p") OP.p[OP.v] = v; else if (f === "tipo") OP.tipo = v; else if (f === "dia") OP.dia = v; else if (f === "part") OP.part = OP.part ? 0 : 1;
    guarda(); if (f === "raio" || f === "rad") camadas(); else if (f === "v" || f === "p" || f === "part") { anel(); balao(); estacoes(); } else alertas();
  });
  function tudo() { Promise.all([malha(), estados()]).then(satelite).catch(function () { /* tenta de novo em 5 min */ }); rios().catch(avisa("#tv-r")); leEstacoes().catch(avisa("#tv-c")); resumo().catch(avisa("#tv-a")); }
  function parte() { camadas(); estacoes(); alertas(); tudo(); setTimeout(anda, 3000); setInterval(tudo, 5 * 6e4); setInterval(function () { if (OP.dia === "alterna" && !SOBRE) { dia = 1 - dia; alertas(); } }, 20000);   // com o cursor nos alertas, espera
     var tm; window.addEventListener("resize", function () { clearTimeout(tm); tm = setTimeout(function () { if (MALHA) satelite(); }, 1200); }); }
  if (window.INEMA) parte(); else { var s = document.createElement("script"); s.src = BASE + "comum/inema.js"; s.onload = parte; document.body.appendChild(s); }
})();
