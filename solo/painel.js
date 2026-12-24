/* INEMA · Tempo e Clima — Umidade do solo e água subterrânea (NASA GRACE-FO)
   Dados: solo/atual.json (últimas 9 semanas) e solo/serie.json (desde 2011), ramo dados-solo, robô solo/gerar_solo.py.
   Endereço: ?municipio=Nome&camada=sub|raiz|sup */
(function () {
  "use strict";
  var EL = document.getElementById("inema-solo");
  if (!EL || EL.getAttribute("data-ok")) return;
  EL.setAttribute("data-ok", "1");
  var TC = "/inema/tempo-e-clima/", D = null, SERIE = null, G = {}, S = { v: "sub", t: 0, m: null, r: null };
  var VAR = {
    sub: ["Água subterrânea", "Água guardada no subsolo. Muda devagar: mostra secas longas."],
    raiz: ["Zona das raízes", "Umidade do primeiro metro do solo, onde a maioria das plantas busca água."],
    sup: ["Superfície", "Umidade dos primeiros 2 cm. Responde a cada chuva."]
  };
  // percentil: [limite superior, nome, cor, texto sobre a cor, descrição]
  var CL = [[2, "Excepcionalmente seco", "#7a0000", "até 2"], [5, "Extremamente seco", "#c22f1a", "2 a 5"], [10, "Muito seco", "#e8743b", "5 a 10"], [20, "Seco", "#f5b169", "10 a 20"],
    [30, "Um pouco seco", "#fbe2ae", "20 a 30"], [70, "Perto do normal", "#e9edf0", "30 a 70"], [90, "Úmido", "#9cc7e6", "70 a 90"], [101, "Muito úmido", "#2a78bd", "90 ou mais"]];

  var CSS = [
    "#inema-solo{font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:#1d2733;font-size:16px;line-height:1.45}#inema-solo *{box-sizing:border-box}",
    "#inema-solo h2{font-size:1.45rem;margin:0 0 2px;line-height:1.2}#inema-solo h3{font-size:1.05rem;margin:0 0 8px;color:#0b4f8a}#inema-solo .so-at{color:#5b6773;font-size:.9rem;margin:0 0 12px}",
    "#inema-solo a{color:#0b4f8a}",
    "#inema-solo .so-ctl{display:flex;flex-wrap:wrap;gap:8px 18px;align-items:center;background:#f5f7fa;border:1px solid #d7dee6;border-radius:12px;padding:10px 12px;margin:0 0 6px}",
    "#inema-solo .so-ctl div{display:flex;flex-wrap:wrap;gap:4px;align-items:center}#inema-solo .so-ctl span{color:#5b6773;font-size:.88rem;margin-right:4px}",
    "#inema-solo button{font:inherit;font-size:.93rem;border:1px solid #9aa7b4;background:#fff;color:#1d2733;border-radius:999px;padding:5px 13px;cursor:pointer}#inema-solo button[aria-pressed=true]{background:#0b4f8a;border-color:#0b4f8a;color:#fff}",
    "#inema-solo input[list]{font:inherit;font-size:.95rem;border:1px solid #9aa7b4;border-radius:8px;padding:6px 10px;width:230px;max-width:100%;background:#fff;color:inherit}",
    "#inema-solo .so-d{margin:0 0 12px;font-size:.93rem;color:#44505c}",
    "#inema-solo .so-g{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:14px}",
    "#inema-solo .so-c{border:1px solid #d7dee6;border-radius:12px;padding:12px 14px;background:#fff;min-width:0}",
    "#inema-solo .so-mp{position:relative}#inema-solo .so-mp svg{width:100%;height:auto;max-height:600px;display:block}",
    "#inema-solo .so-mp path{stroke:#fff;stroke-width:.5;cursor:pointer}#inema-solo .so-mp path:hover{stroke:#111;stroke-width:1.4}#inema-solo .so-mp path.on{stroke:#000;stroke-width:2.2}#inema-solo .so-mp path.fora{opacity:.25}",
    "#inema-solo .so-tip{position:absolute;pointer-events:none;background:rgba(20,28,38,.94);color:#fff;border-radius:8px;padding:6px 9px;font-size:.88rem;display:none;max-width:250px;z-index:2}",
    "#inema-solo .so-lg{display:flex;flex-wrap:wrap;gap:3px 12px;font-size:.86rem;color:#44505c;margin-top:8px}#inema-solo .so-lg i{display:inline-block;width:14px;height:11px;border:1px solid rgba(0,0,0,.18);border-radius:2px;margin-right:4px}",
    "#inema-solo .so-n{font-size:1.5rem;font-weight:700;line-height:1.2}#inema-solo .so-c p{margin:0 0 8px;font-size:.94rem}",
    "#inema-solo .so-b{display:flex;height:16px;border-radius:4px;overflow:hidden;background:#eef2f5}#inema-solo .so-b i{display:block}",
    "#inema-solo .so-rg{display:grid;grid-template-columns:auto 1fr 3em;gap:6px 8px;align-items:center;font-size:.92rem}#inema-solo .so-rg button{border:0;background:none;padding:2px 0;text-align:left;border-radius:4px;color:#0b4f8a}#inema-solo .so-rg button[aria-pressed=true]{font-weight:700;color:#0b4f8a;background:#e8f0f8}",
    "#inema-solo .so-rg b{text-align:right;font-variant-numeric:tabular-nums}",
    "#inema-solo .so-det{margin-top:14px}#inema-solo .so-3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:0 0 12px}#inema-solo .so-3 div{border:1px solid #d7dee6;border-left:7px solid var(--c);border-radius:8px;padding:8px 10px}",
    "#inema-solo .so-3 small{display:block;color:#5b6773;font-size:.86rem}#inema-solo .so-3 b{display:block;font-size:1.05rem}#inema-solo .so-3 span{font-size:.9rem;color:#44505c}",
    "#inema-solo .so-gf{overflow-x:auto}#inema-solo .so-gf svg{width:100%;min-width:620px;height:auto;display:block}",
    "#inema-solo details{margin-top:14px;background:#f5f7fa;border:1px solid #d7dee6;border-radius:12px;padding:10px 14px}#inema-solo summary{cursor:pointer;font-weight:600;color:#0b4f8a}#inema-solo li{margin:4px 0}",
    "#inema-solo .so-f{font-size:.86rem;color:#5b6773;margin:12px 0 0}",
    "@media (max-width:860px){#inema-solo .so-g,#inema-solo .so-3{grid-template-columns:1fr}}"
  ].join("\n");
  var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function nb(x, c) { return x == null || isNaN(x) ? "–" : Number(x).toLocaleString("pt-BR", { minimumFractionDigits: c || 0, maximumFractionDigits: c || 0 }); }
  function norm(s) { return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, ""); }
  function dm(d) { return d.slice(8, 10) + "/" + d.slice(5, 7); }
  function dma(d) { return dm(d) + "/" + d.slice(0, 4); }
  function cls(x) { if (x == null) return -1; for (var i = 0; i < CL.length; i++) if (x < CL[i][0]) return i; return CL.length - 1; }
  function cor(x) { var i = cls(x); return i < 0 ? "#cfd5dc" : CL[i][2]; }
  function perc(x) { return x == null ? "sem dado" : x < 1 ? "menos de 1" : nb(x); }
  function frase(x) {   // o percentil em palavras
    if (x == null) return "Sem dado nesta célula do modelo.";
    return x <= 50 ? "Só em " + perc(x) + "% das vezes, nesta época do ano, esteve mais seco que isto." : "Só em " + perc(100 - x) + "% das vezes, nesta época do ano, esteve mais úmido que isto.";
  }
  function $(q) { return EL.querySelector(q); }

  // ---------- mapa ----------
  var K = Math.cos(13 * Math.PI / 180), E = 64, VB = [0, 0, 1, 1], MAPA = "";
  function malha(c) {
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, P = c.f.map(function (m) { return { k: norm(m.n), n: m.n, a: m.g.map(function (an) { return an.map(function (p) { var x = p[0] * K * E, y = -p[1] * E; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); return [x, y]; }); }) }; });
    VB = [0, 0, Math.ceil(x1 - x0 + 8), Math.ceil(y1 - y0 + 8)];
    MAPA = "<svg viewBox='" + VB.join(" ") + "' role='img' aria-label='Mapa dos municípios'>" + P.map(function (m) { return "<path data-k='" + m.k + "' d='" + m.a.map(function (an) { return "M" + an.map(function (q) { return (q[0] - x0 + 4).toFixed(1) + " " + (q[1] - y0 + 4).toFixed(1); }).join("L") + "Z"; }).join("") + "'/>"; }).join("") + "</svg>";
  }
  function valor(i, v, t) { return D.v[v || S.v][i][t == null ? S.t : t]; }
  function pinta() {
    [].forEach.call(EL.querySelectorAll(".so-mp path"), function (p) {
      var i = G[p.getAttribute("data-k")]; p.setAttribute("fill", i == null ? "#cfd5dc" : cor(valor(i)));
      p.classList.toggle("on", i != null && i === S.m); p.classList.toggle("fora", S.r != null && D.reg[i] !== S.r);
    });
    var on = $(".so-mp path.on"); if (on) on.parentNode.appendChild(on);
    [].forEach.call(EL.querySelectorAll("[data-v]"), function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-v") === S.v ? "true" : "false"); });
    [].forEach.call(EL.querySelectorAll("[data-t]"), function (b) { b.setAttribute("aria-pressed", +b.getAttribute("data-t") === S.t ? "true" : "false"); });
    $(".so-d").textContent = VAR[S.v][1];
    $("#so-tm").textContent = VAR[S.v][0] + " · semana de " + dma(D.datas[S.t]);
    lado(); detalhe();
  }
  function parcela(f) {   // % da área em cada classe
    var a = CL.map(function () { return 0; }), tot = 0; D.mun.forEach(function (_n, i) { if (f && !f(i)) return; var c = cls(valor(i)); if (c < 0) return; a[c] += D.area[i]; tot += D.area[i]; });
    return a.map(function (x) { return tot ? 100 * x / tot : 0; });
  }
  function barra(p) { return "<div class='so-b' role='img' aria-label='" + CL.map(function (c, i) { return c[1] + " " + nb(p[i]) + "%"; }).join(", ") + "'>" + p.map(function (x, i) { return x > 0 ? "<i style='width:" + x.toFixed(2) + "%;background:" + CL[i][2] + "' title='" + CL[i][1] + ": " + nb(x) + "% da área'></i>" : ""; }).join("") + "</div>"; }
  function lado() {
    var p = parcela(), seco = p[0] + p[1] + p[2] + p[3], muito = p[0] + p[1] + p[2], e = D.estado[S.v][S.t], ant = S.t >= 4 ? D.estado[S.v][S.t - 4] : null;
    $("#so-est").innerHTML = "<h3>Bahia</h3><div class='so-n'>" + nb(seco) + "% da área seca</div><p>Percentil abaixo de 20. Em " + nb(muito) + "% da área está muito seco ou pior (abaixo de 10).</p>" + barra(p) +
      "<p style='margin-top:8px'>Percentil médio do estado: <b>" + nb(e) + "</b>" + (ant == null ? "" : ". Quatro semanas antes: " + nb(ant)) + ".</p>";
    var R = {}; D.reg.forEach(function (r) { if (r) R[r] = 1; });
    var L = Object.keys(R).map(function (r) { var q = parcela(function (i) { return D.reg[i] === r; }); return [r, q, q[0] + q[1] + q[2] + q[3]]; }).sort(function (a, b) { return b[2] - a[2]; });
    $("#so-reg").innerHTML = L.map(function (x) { return "<button type='button' data-r='" + esc(x[0]) + "' aria-pressed='" + (S.r === x[0]) + "'>" + esc(x[0]) + "</button>" + barra(x[1]) + "<b>" + nb(x[2]) + "%</b>"; }).join("");
  }

  // ---------- município ----------
  function detalhe() {
    var el = $(".so-det"), i = S.m;
    var nome = i == null ? "Bahia" : D.mun[i];
    el.innerHTML = "<h3 style='font-size:1.25rem;color:#1d2733'>" + esc(nome) + (i == null ? " <small style='font-weight:400;color:#5b6773'>clique em um município no mapa ou use a busca</small>" : "") + "</h3><div class='so-3'>" +
      Object.keys(VAR).map(function (v) { var x = i == null ? D.estado[v][S.t] : valor(i, v), c = cls(x); return "<div style='--c:" + cor(x) + "'><small>" + VAR[v][0] + "</small><b>" + (c < 0 ? "Sem dado" : CL[c][1]) + "</b><span>Percentil " + perc(x) + ". " + (i == null ? "" : frase(x)) + "</span></div>"; }).join("") + "</div>" +
      "<h3>" + VAR[S.v][0] + " desde 2011</h3><div class='so-gf'>" + (SERIE ? grafico(i) : "<p>Carregando a série…</p>") + "</div>";
    if (!SERIE) carregaSerie();
  }
  var pedindo = false;
  function carregaSerie() {
    if (pedindo) return; pedindo = true;
    INEMA.dados("dados-solo", "solo/serie.json").then(function (j) {
      SERIE = { d: j.datas, e: j.estado, p: Object.keys(j.pastas).sort().map(function (k) { return j.pastas[k][1]; }) }; detalhe();
    }).catch(function () { pedindo = false; var g = $(".so-gf"); if (g) g.innerHTML = "<p>A série não carregou. Clique em outro município para tentar de novo.</p>"; });
  }
  function serieDe(i) { return i == null ? SERIE.e[S.v] : SERIE.p.map(function (q) { return q[S.v][i]; }); }
  function grafico(i) {
    var W = 1000, H = 270, ml = 40, mr = 12, mt = 8, mb = 26, t0 = Date.parse("2011-01-01"), t1 = Date.parse(SERIE.d[SERIE.d.length - 1]) + 20 * 864e5;
    var X = function (d) { return ml + (Date.parse(d) - t0) / (t1 - t0) * (W - ml - mr); }, Y = function (v) { return mt + (100 - v) / 100 * (H - mt - mb); }, y = serieDe(i), h = "", ult = 0;
    CL.forEach(function (c) { var b = Math.min(100, c[0]); h += "<rect x='" + ml + "' width='" + (W - ml - mr) + "' y='" + Y(b).toFixed(1) + "' height='" + (Y(ult) - Y(b)).toFixed(1) + "' fill='" + c[2] + "' opacity='" + (ult >= 30 && b <= 70 ? .55 : .5) + "'/>"; ult = b; });
    [0, 10, 20, 30, 50, 70, 90, 100].forEach(function (v) { if (v === 10) return; h += "<text x='" + (ml - 6) + "' y='" + (Y(v) + 4).toFixed(1) + "' text-anchor='end' font-size='12' fill='#44505c'>" + v + "</text>"; });
    for (var a = 2011; a <= +SERIE.d[SERIE.d.length - 1].slice(0, 4); a++) { var x = X(a + "-01-01"); h += "<line x1='" + x.toFixed(1) + "' x2='" + x.toFixed(1) + "' y1='" + mt + "' y2='" + (H - mb) + "' stroke='#1d2733' stroke-opacity='.13'/><text x='" + (x + 3).toFixed(1) + "' y='" + (H - 8) + "' font-size='12' fill='#44505c'>" + a + "</text>"; }
    var p = "", m = true; SERIE.d.forEach(function (d, j) { if (y[j] == null) { m = true; return; } p += (m ? "M" : "L") + X(d).toFixed(1) + " " + Y(y[j]).toFixed(1); m = false; });
    h += "<path d='" + p + "' fill='none' stroke='#14202c' stroke-width='1.8' stroke-linejoin='round'/>";
    var n = SERIE.d.length - 1; if (y[n] != null) h += "<circle cx='" + X(SERIE.d[n]).toFixed(1) + "' cy='" + Y(y[n]).toFixed(1) + "' r='4.5' fill='#14202c' stroke='#fff' stroke-width='1.5'/>";
    h += SERIE.d.map(function (d, j) { return y[j] == null ? "" : "<rect x='" + (X(d) - 3).toFixed(1) + "' y='" + mt + "' width='6' height='" + (H - mt - mb) + "' fill='transparent'><title>" + dma(d) + ": percentil " + perc(y[j]) + " (" + CL[cls(y[j])][1].toLowerCase() + ")</title></rect>"; }).join("");
    return "<svg viewBox='0 0 " + W + " " + H + "' role='img' aria-label='Percentil de " + VAR[S.v][0].toLowerCase() + " desde 2011. Último valor: " + perc(y[n]) + "'>" + h + "</svg><p style='margin:4px 0 0;font-size:.88rem;color:#5b6773'>Percentil de 0 (mais seco) a 100 (mais úmido). Um valor por mês até 2 anos atrás; depois, um por semana.</p>";
  }

  // ---------- montagem ----------
  function escolhe(i) {
    S.m = i; try { var u = new URL(location.href); if (i == null) u.searchParams.delete("municipio"); else u.searchParams.set("municipio", D.mun[i]); u.searchParams.set("camada", S.v); history.replaceState(null, "", u.toString()); } catch (e) { /* ignora */ }
    pinta();
  }
  function baixar() {
    var L = [["municipio", "regiao", "semana", "agua_subterranea_percentil", "zona_das_raizes_percentil", "superficie_percentil", "classe_agua_subterranea"]];
    D.mun.forEach(function (n, i) { var s = valor(i, "sub"); L.push([n, D.reg[i], dma(D.datas[S.t]), s, valor(i, "raiz"), valor(i, "sup"), s == null ? "" : CL[cls(s)][1]]); });
    INEMA.csv("umidade_do_solo_" + D.datas[S.t] + ".csv", L);
  }
  function monta() {
    D.mun.forEach(function (n, i) { G[norm(n)] = i; }); S.t = D.datas.length - 1;
    var q = new URLSearchParams(location.search); if (Object.prototype.hasOwnProperty.call(VAR, q.get("camada"))) S.v = q.get("camada"); var m0 = G[norm(q.get("municipio"))]; if (m0 != null) S.m = m0;
    var u = D.datas[S.t], id = (Date.now() - Date.parse(u + "T12:00:00Z")) / 864e5;
    EL.innerHTML = "<h2>Umidade do solo e água subterrânea</h2><p class='so-at'>Semana de " + dma(u) + (id > 21 ? " <b>(sem semana nova há " + Math.round(id) + " dias)</b>" : "") + ". Compara com a mesma época do ano na série de 1948 a 2014.</p>" +
      "<div class='so-ctl'><div role='group' aria-label='Camada'><span>Camada</span>" + Object.keys(VAR).map(function (v) { return "<button type='button' data-v='" + v + "'>" + VAR[v][0] + "</button>"; }).join("") + "</div>" +
      "<div role='group' aria-label='Semana'><span>Semana</span>" + D.datas.map(function (d, i) { return "<button type='button' data-t='" + i + "'>" + dm(d) + "</button>"; }).join("") + "</div>" +
      "<div><label for='so-i' class='inema-sr'>Município</label><input id='so-i' list='so-l' placeholder='Buscar município' autocomplete='off'><datalist id='so-l'>" + D.mun.slice().sort(function (a, b) { return a.localeCompare(b, "pt-BR"); }).map(function (n) { return "<option value='" + esc(n) + "'>"; }).join("") + "</datalist></div>" +
      "<div style='margin-left:auto'><button type='button' id='so-csv'>Baixar planilha</button></div></div><p class='so-d'></p>" +
      "<div class='so-g'><div class='so-c'><h3 id='so-tm'></h3><div class='so-mp'>" + MAPA + "<div class='so-tip'></div></div><div class='so-lg'>" + CL.map(function (c) { return "<span><i style='background:" + c[2] + "'></i>" + c[1] + " (" + c[3] + ")</span>"; }).join("") + "<span><i style='background:#cfd5dc'></i>sem dado</span></div></div>" +
      "<div style='display:flex;flex-direction:column;gap:14px'><div class='so-c' id='so-est'></div><div class='so-c'><h3>Área seca por região</h3><div class='so-rg' id='so-reg'></div></div></div></div>" +
      "<div class='so-c so-det'></div>" +
      "<details><summary>Como ler este painel</summary><ul><li><b>Percentil</b> é a posição da semana entre as mesmas épocas do ano de 1948 a 2014. Percentil 5 quer dizer que só em 5% das vezes esteve mais seco.</li>" +
      "<li><b>Não é medição de poço.</b> É um modelo da NASA que usa a gravidade medida pelos satélites GRACE e GRACE-FO, a chuva e a temperatura. Mostra a tendência de uma região, não o nível de um poço.</li>" +
      "<li><b>Valores perto de zero por anos,</b> como a água subterrânea no Oeste desde 2015, querem dizer que quase todo mês está abaixo do que havia na série de 1948 a 2014. Ali o mapa já não mostra melhora ou piora pequenas: use o gráfico.</li>" +
      "<li><b>Resolução:</b> cada célula tem cerca de 27 km. Municípios pequenos recebem o valor da vizinhança. Itaparica e Vera Cruz ficam sem dado.</li>" +
      "<li><b>Uso:</b> a superfície seca e umedece em dias; a zona das raízes, em semanas; a água subterrânea, em meses. Quando as três estão secas, a seca é longa e profunda.</li></ul></details>" +
      "<p class='so-f'>Fonte: NASA GRACE-FO, modelo Catchment com assimilação de dados (NASA GSFC; Li e outros, 2019), distribuído pela Universidade de Nebraska-Lincoln. Um arquivo por semana. Veja também o <a href='" + TC + "monitor-de-secas'>Monitor de Secas</a> e a <a href='" + TC + "vegetacao'>vegetação</a>.</p>";
    EL.addEventListener("click", function (e) {
      var b = e.target.closest("[data-v],[data-t],[data-r],path[data-k],#so-csv"); if (!b || !EL.contains(b)) return;
      if (b.id === "so-csv") return baixar();
      if (b.hasAttribute("data-v")) { S.v = b.getAttribute("data-v"); escolhe(S.m); } else if (b.hasAttribute("data-t")) { S.t = +b.getAttribute("data-t"); pinta(); }
      else if (b.hasAttribute("data-r")) { var r = b.getAttribute("data-r"); S.r = S.r === r ? null : r; pinta(); }
      else { var i = G[b.getAttribute("data-k")]; if (i != null) escolhe(S.m === i ? null : i); }
    });
    var inp = $("#so-i"), mp = $(".so-mp"), tip = $(".so-tip");
    inp.addEventListener("change", function () { var i = G[norm(inp.value)]; if (i != null) { escolhe(i); inp.value = ""; $(".so-det").scrollIntoView({ behavior: "smooth", block: "nearest" }); } });
    mp.addEventListener("mousemove", function (e) {
      var p = e.target.closest("path"), i = p && G[p.getAttribute("data-k")]; if (i == null) { tip.style.display = "none"; return; }
      var x = valor(i), c = cls(x), r = mp.getBoundingClientRect(); tip.innerHTML = "<b>" + esc(D.mun[i]) + "</b><br>" + (c < 0 ? "sem dado" : CL[c][1] + " · percentil " + perc(x)); tip.style.display = "block";
      tip.style.left = Math.min(e.clientX - r.left + 14, r.width - tip.offsetWidth - 4) + "px"; tip.style.top = Math.max(0, e.clientY - r.top - tip.offsetHeight - 10) + "px";
    });
    mp.addEventListener("mouseleave", function () { tip.style.display = "none"; });
    pinta();
  }
  function carrega() {
    EL.innerHTML = "<div class='inema-carregando'>Carregando a umidade do solo…</div>";
    Promise.all([INEMA.dados("dados-solo", "solo/atual.json"), INEMA.municipios()]).then(function (r) { D = r[0]; malha(r[1]); monta(); }).catch(function () {
      EL.innerHTML = "<div class='inema-erro'>Não foi possível carregar os dados agora. <button type='button'>Tentar de novo</button></div>"; $("button").addEventListener("click", carrega);
    });
  }
  carrega();
})();
