/* INEMA · Tempo e Clima — Uso interno: figura da previsão do tempo (boletim diário).
   Monta dentro de #inema-figura. O previsor escolhe a condição por região (ou por ponto) e a data; o fundo é colorido
   sozinho e a figura sai em PNG (1600 x 1500, já com 10,7 cm de largura no Word).
   Arquivos: figura/regioes.json (regiões climáticas, do shapefile da COCEP), figura/logo-climatempo.png, pagina/logo-inema.png.
   Coloração: cada lugar recebe a cor do ponto mais próximo DENTRO da sua região e as cores são suavizadas (~20 km).
   Misturam-se as cores, e não os códigos: entre "2" e "8" não aparece o tom de uma condição que ninguém previu. */
(function () {
  "use strict";
  var RAIZ = document.getElementById("inema-figura");
  if (!RAIZ || RAIZ.getAttribute("data-pronto")) return;
  RAIZ.setAttribute("data-pronto", "1");
  var EU = (document.currentScript && document.currentScript.src) || "";
  var BASE = EU ? EU.replace(/figura\/painel\.js(\?.*)?$/, "") : "https://cdn.jsdelivr.net/gh/aldirioalmeida-cpu/previsao-municipios-ba@main/";
  var GUARDA = "inema-figura-previsao", ULTIMA = "inema-figura-ultima";

  // ------------------------------------------------------------ condições (códigos e cores do projeto do QGIS)
  var COND = {
    1: { n: "Ensolarado", l: ["Ensolarado"], c: [253, 236, 101] },
    2: { n: "Parcialmente nublado", l: ["Parcialmente", "nublado"], c: [211, 226, 126] },
    3: { n: "Parcialmente nublado com chuvas pela manhã", l: ["Parc. nublado, chuva", "pela manhã"], c: [183, 217, 164] },
    4: { n: "Parcialmente nublado com chuvas pela tarde", l: ["Parc. nublado, chuva", "pela tarde"], c: [160, 207, 177] },
    5: { n: "Parcialmente nublado com chuvas a qualquer momento", l: ["Parc. nublado, chuva", "a qualquer momento"], c: [145, 198, 188] },
    6: { n: "Nublado", l: ["Nublado"], c: [180, 207, 198] },
    7: { n: "Nublado com chuva fraca", l: ["Nublado,", "chuva fraca"], c: [143, 198, 218] },
    8: { n: "Nublado com chuva moderada", l: ["Nublado,", "chuva moderada"], c: [88, 163, 207] },
    9: { n: "Nublado com chuva forte", l: ["Nublado,", "chuva forte"], c: [42, 113, 176] },
    10: { n: "Trovoada", l: ["Trovoada"], c: [17, 70, 125] }
  };
  var CODS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

  // ------------------------------------------------------------ regiões, pontos fixos dos ícones e cidades
  // cod = campo "Codigo" do shapefile; rot = lugar do nome da região na figura [lat, lon]; u = lugar do ícone único, quando a região toda tem a mesma condição (ut: com as 21 cidades); rotu = nome da região nesse caso; p = [nome, lat, lon e, se o ícone fica fora do ponto que colore o fundo, lat e lon do ícone]
  var REG = [
    { id: "oeste", u: [-13.1, -45.5], rotu: [-13.78, -45.55], cod: "5", n: "Oeste", rot: [-13.62, -45.55], p: [["norte", -11.72, -45.72], ["centro", -12.95, -45.62], ["sul", -14.35, -45.45]] },
    { id: "sf", u: [-12.2, -43.45], ut: [-12.5, -43.95], rotu: [-11.53, -43.72], cod: "4", n: "São Francisco", rot: [-11.72, -43.72], p: [["norte", -10.62, -43.55], ["centro", -12.5, -43.95], ["sul", -14.02, -43.28]] },
    { id: "norte", u: [-10.06, -41.07], cod: "3", n: "Norte", rot: [-11.04, -41.75], p: [["oeste", -10.42, -41.75], ["leste", -10.08, -40.66]] },
    { id: "nordeste", u: [-10.75, -38.75], rotu: [-11.42, -39.0], cod: "2", n: "Nordeste", rot: [-10.35, -38.85], p: [["norte", -9.45, -39.3], ["centro", -11.28, -39.55], ["litoral norte", -11.52, -38.2]] },
    { id: "chapada", u: [-12.9, -41.35], ut: [-12.0, -41.78], rotu: [-11.85, -41.6], cod: "6", n: "Chapada Diamantina", rot: [-12.62, -41.97], p: [["norte", -12.0, -41.78], ["sudeste", -13.36, -40.85, -12.98, -40.83]] },
    { id: "reconcavo", u: [-12.29, -38.43], cod: "1", n: "Recôncavo", rot: [-13.0, -39.28], p: [["Salvador e RMS", -12.33, -38.48], ["Baixo Sul", -13.6, -39.35]] },
    { id: "sudoeste", u: [-15.22, -40.29], cod: "7", n: "Sudoeste", rot: [-15.12, -40.37], rotu: [-15.27, -41.26], p: [["norte", -14.1, -41.15], ["sul", -15.3, -41.34]] },
    { id: "sul", u: [-15.85, -39.35], cod: "8", n: "Sul", rot: [-15.4, -39.42], p: [["Ilhéus", -14.6, -39.52], ["Eunápolis", -15.92, -39.35], ["extremo sul", -17.02, -39.75]] }
  ];
  // nome, lat, lon da sede, lado do nome (L = à direita, O = à esquerda, N = acima, S = abaixo)
  var CID = [
    ["Salvador", -12.972, -38.501, "L"], ["Feira de Santana", -12.266, -38.966, "O"], ["Conde", -11.818, -37.613, "S"],
    ["Senhor do Bonfim", -10.459, -40.187, "S"], ["Paulo Afonso", -9.398, -38.222, "L"], ["Ilhéus", -14.793, -39.046, "L"],
    ["Eunápolis", -16.372, -39.582, "O"], ["Teixeira de Freitas", -17.54, -39.74, "S"], ["Juazeiro", -9.416, -40.503, "N"],
    ["Remanso", -9.619, -42.085, "S"], ["Morro do Chapéu", -11.549, -41.157, "N"], ["Piatã", -13.146, -41.77, "S"],
    ["Itaberaba", -12.524, -40.306, "L"], ["Jequié", -13.851, -40.088, "N"], ["Vitória da Conquista", -14.861, -40.844, "N", -40],
    ["Barra", -11.086, -43.146, "L"], ["Ibotirama", -12.178, -43.217, "N"], ["Bom Jesus da Lapa", -13.251, -43.411, "N"],
    ["Formosa do Rio Preto", -11.033, -45.193, "N"], ["Barreiras", -12.144, -44.997, "S"], ["Cocos", -14.181, -44.535, "S"]
  ];
  // versão reduzida: as que situam o leitor em cada parte do estado
  var CID11 = ["Salvador", "Feira de Santana", "Paulo Afonso", "Juazeiro", "Morro do Chapéu", "Barra", "Bom Jesus da Lapa", "Barreiras", "Vitória da Conquista", "Ilhéus", "Teixeira de Freitas"];
  var PONTOS = [];
  REG.forEach(function (r) { r.p.forEach(function (p, i) { PONTOS.push({ id: r.id + "-" + i, r: r.id, n: p[0], la: p[1], lo: p[2], ia: p[3] || p[1], io: p[4] || p[2] }); }); });

  // ------------------------------------------------------------ prancheta e projeção
  var W = 1600, H = 1500, FAIXA = 104, IC = 114, IC1 = 132;
  var LON0 = -46.63, LAT0 = -8.527, ESC = 1366 / (18.349 - 8.527), KX = Math.cos(13.4 * Math.PI / 180), X0 = 18, Y0 = 122;
  function px(la, lo) { return [X0 + (lo - LON0) * KX * ESC, Y0 + (LAT0 - la) * ESC]; }

  // ------------------------------------------------------------ ícones (viewBox 0 0 100 100)
  // sol à direita, com raios = manhã; sol à esquerda, laranja com anel = tarde; sol no centro = qualquer momento
  var TR = "#0f2e47";
  var DEFS = "<defs>" + [["sol", "#ffe45c", "#ffb400"], ["tarde", "#ff9a2e", "#e05a00"], ["claro", "#ffffff", "#d3e0ea"], ["medio", "#b9c8d3", "#8599a8"], ["escuro", "#647a8b", "#344858"]].map(function (g) {
    return "<linearGradient id='pf-" + g[0] + "' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='" + g[1] + "'/><stop offset='1' stop-color='" + g[2] + "'/></linearGradient>"; }).join("") + "</defs>";
  function halo(d) { return "<path d='" + d + "' fill='#fff' stroke='#fff' stroke-width='10'/>"; }
  function forma(d, f) { return "<path d='" + d + "' fill='" + f + "' stroke='" + TR + "' stroke-width='3.5'/>"; }
  function traco(d, a, b, c, cor) { return "<path d='" + d + "' fill='none' stroke='#fff' stroke-width='" + a + "'/><path d='" + d + "' fill='none' stroke='" + TR + "' stroke-width='" + b + "'/><path d='" + d + "' fill='none' stroke='" + cor + "' stroke-width='" + c + "'/>"; }
  function sol(x, y, r, raios, g) {
    return "<circle cx='" + x + "' cy='" + y + "' r='" + (r + 5) + "' fill='#fff'/>" + (g ? traco(raios, 13, 9.5, 5.5, "#ffc31f") : traco(raios, 10, 7.5, 4, "#ffc31f")) +
      "<circle cx='" + x + "' cy='" + y + "' r='" + r + "' fill='url(#pf-sol)' stroke='" + TR + "' stroke-width='3.5'/>";
  }
  function gotas(l) { return l.map(function (q) { return "M" + q[0] + " " + q[1] + "c-4 5-5.5 8-5.5 11a5.5 5.5 0 0 0 11 0c0-3-1.5-6-5.5-11z"; }).join(""); }
  function chuva(nuvem, cor, g) { return halo(nuvem + g) + forma(nuvem, cor) + forma(g, "#1f7fd0"); }
  var NUV = "M26 60A15.5 15.5 0 0 1 24 30A21 21 0 0 1 62 22A12 12 0 0 1 78 32A14.5 14.5 0 0 1 76 60Z";
  var RAIO = "M55 48L35 75H47L41 97L67 67H54L62 48Z", RISCOS = "M29 68L22 91M43 68L36 91M57 68L50 91M71 68L64 91M85 68L78 91";
  var N2 = "M39 88A14 14 0 0 1 36 61A18.5 18.5 0 0 1 70 56A17.5 17.5 0 0 1 80 88Z";
  var N6A = "M44 56A15 15 0 0 1 43 27A16 16 0 0 1 72 24A16.5 16.5 0 0 1 84 56Z", N6B = "M22 84A15 15 0 0 1 20 55A20 20 0 0 1 56 48A12 12 0 0 1 71 57A14 14 0 0 1 70 84Z";
  var ICO = {
    1: sol(50, 50, 22, "M50 19V10M50 81V90M19 50H10M81 50H90M28.1 28.1L21.7 21.7M71.9 28.1L78.3 21.7M28.1 71.9L21.7 78.3M71.9 71.9L78.3 78.3", 1),
    2: sol(36, 36, 19, "M36 11V6M11 36H6M61 36H66M18.3 18.3L14.8 14.8M53.7 18.3L57.2 14.8M18.3 53.7L14.8 57.2") + halo(N2) + forma(N2, "url(#pf-claro)"),
    3: sol(67, 29, 14, "M67 9.5V5.5M86.5 29H90.5M80.8 15.2L83.6 12.4M53.2 15.2L50.4 12.4M80.8 42.8L83.6 45.6") +
      chuva("M24 68A13.5 13.5 0 0 1 22 42A16 16 0 0 1 52 37A11 11 0 0 1 69 44A12.5 12.5 0 0 1 70 68Z", "url(#pf-claro)", gotas([[28, 74], [47, 74], [66, 74]])),
    4: "<circle cx='33' cy='29' r='25.5' fill='#fff'/><circle cx='33' cy='29' r='20.5' fill='none' stroke='" + TR + "' stroke-width='7.5'/><circle cx='33' cy='29' r='20.5' fill='none' stroke='#f07a12' stroke-width='4'/>" +
      "<circle cx='33' cy='29' r='12' fill='url(#pf-tarde)' stroke='" + TR + "' stroke-width='3.5'/>" +
      chuva("M76 68A13.5 13.5 0 0 0 78 42A16 16 0 0 0 48 37A11 11 0 0 0 31 44A12.5 12.5 0 0 0 30 68Z", "url(#pf-claro)", gotas([[34, 74], [53, 74], [72, 74]])),
    5: sol(50, 27, 14, "M50 7.5V5.5M69.5 27H73.5M30.5 27H26.5M63.8 13.2L66.6 10.4M36.2 13.2L33.4 10.4") +
      chuva("M24 70A12.5 12.5 0 0 1 23 46A10 10 0 0 1 39 41A14 14 0 0 1 61 41A10 10 0 0 1 77 46A12.5 12.5 0 0 1 76 70Z", "url(#pf-claro)", gotas([[31, 75], [50, 75], [69, 75]])),
    6: halo(N6A + N6B) + forma(N6A, "url(#pf-medio)") + forma(N6B, "url(#pf-claro)"),
    7: chuva(NUV, "url(#pf-claro)", gotas([[39, 67], [63, 67]])),
    8: chuva(NUV, "url(#pf-medio)", gotas([[25, 66], [42, 75], [59, 66], [76, 75]])),
    9: halo(NUV) + "<path d='" + RISCOS + "' fill='none' stroke='#fff' stroke-width='11'/>" + forma(NUV, "url(#pf-escuro)") + traco(RISCOS, 0, 8, 4.5, "#4fb0f5"),
    10: halo(NUV + RAIO) + "<path d='M27 69L21 89M80 69L74 89' fill='none' stroke='#fff' stroke-width='11'/>" + forma(NUV, "url(#pf-escuro)") + traco("M27 69L21 89M80 69L74 89", 0, 8, 4.5, "#4fb0f5") + forma(RAIO, "#ffd21f")
  };
  function icone(c, x, y, t) { return "<svg x='" + x + "' y='" + y + "' width='" + t + "' height='" + t + "' viewBox='0 0 100 100' overflow='visible'><g stroke-linecap='round' stroke-linejoin='round'>" + ICO[c] + "</g></svg>"; }
  function icoHtml(c, t) { return "<svg width='" + t + "' height='" + t + "' viewBox='0 0 100 100' aria-hidden='true'><g stroke-linecap='round' stroke-linejoin='round'>" + ICO[c] + "</g></svg>"; }

  // ------------------------------------------------------------ utilitários
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function rgb(c) { return "rgb(" + c.join(",") + ")"; }
  function hojeMais(n) { var f = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bahia", year: "numeric", month: "2-digit", day: "2-digit" }); return f.format(new Date(Date.now() + n * 864e5)); }
  function dBR(s) { return s ? s.slice(8, 10) + "/" + s.slice(5, 7) + "/" + s.slice(0, 4) : ""; }
  function valida(s) { return /^20\d\d-\d\d-\d\d$/.test(s || "") && !isNaN(new Date(s + "T12:00:00Z")); }
  function le(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function grava(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignora */ } }
  function ache(l, id) { return l.filter(function (x) { return x.id === id; })[0]; }
  function pontosDe(r) { return PONTOS.filter(function (p) { return p.r === r; }); }

  // ------------------------------------------------------------ estado
  // reg: condição de cada região; pt: só os pontos ajustados à parte
  // nr: nomes das regiões; tc: todas as cidades; ui: um ícone por região igual; lg: legenda só com o que foi usado
  var OPS = ["ct", "nr", "tc", "ui", "lg"];
  var S = { data: hojeMais(1), reg: {}, pt: {}, ct: true, nr: false, tc: false, ui: false, lg: true, v: 2 }, ABERTA = null, POP = null, ANTIGA = null;
  var g0 = le(GUARDA);
  if (g0 && g0.reg) {
    OPS.forEach(function (k) { if (typeof g0[k] === "boolean" && (k !== "ui" || g0.v === 2)) S[k] = g0[k]; });   // v 2: agrupar ícones passou a vir desligado; a escolha guardada antes disso não vale
    if (g0.data >= hojeMais(0)) { S.data = g0.data; S.reg = g0.reg; S.pt = g0.pt || {}; }
    else if (Object.keys(g0.reg).length) ANTIGA = g0;    // de outro dia: só entra se o previsor pedir
  }
  function cond(p) { return S.pt[p.id] || S.reg[p.r] || null; }
  // ícones que aparecem: um só na região de condição única, senão os 2 ou 3 pontos
  function unica(r) { var ps = pontosDe(r.id), c = cond(ps[0]); return S.ui && c && ps.every(function (p) { return cond(p) === c; }) ? c : 0; }
  function lugar(r) { return S.tc && r.ut ? r.ut : r.u; }
  function icones() {
    var l = []; REG.forEach(function (r) { var c = unica(r), ps = pontosDe(r.id);
      if (c) l.push({ p: ps[0], u: true, c: c, k: px(lugar(r)[0], lugar(r)[1]), t: IC1, n: r.n }); else ps.forEach(function (p) { l.push({ p: p, u: false, c: cond(p), k: px(p.ia, p.io), t: IC, n: r.n + " – " + p.n }); }); });
    return l;
  }
  function salva() { grava(GUARDA, S); }

  // ------------------------------------------------------------ fundo colorido
  var GEO = null, PATHS = {}, TODAS = "", TRACO = "", CEL = 4, GW = Math.ceil(1330 / CEL), GH = Math.ceil((H - FAIXA) / CEL), DONO = null, FUNDO = { ch: "", url: "" };
  function preparaGeo() {
    REG.forEach(function (r) {
      var f = GEO.f.filter(function (x) { return x.a.Codigo === r.cod; })[0];
      PATHS[r.id] = f.g.map(function (a) {
        var q = a.map(function (z) { return px(z[1], z[0]); }), d = "M" + q.map(function (k) { return k[0].toFixed(1) + " " + k[1].toFixed(1); }).join("L") + "Z", s = 0;
        q.forEach(function (k, i) { var m = q[(i + 1) % q.length]; s += k[0] * m[1] - m[0] * k[1]; });
        if (Math.abs(s / 2) >= 400) TRACO += d;
        return d; }).join("");
      TODAS += PATHS[r.id];
    });
    // a que ponto pertence cada célula: o mais próximo entre os da própria região
    DONO = new Int8Array(GW * GH).fill(-1);
    var c = document.createElement("canvas"); c.width = GW; c.height = GH; var x = c.getContext("2d", { willReadFrequently: true });
    REG.forEach(function (r) {
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, GW, GH); x.setTransform(1 / CEL, 0, 0, 1 / CEL, 0, -FAIXA / CEL); x.fill(new Path2D(PATHS[r.id]));
      var d = x.getImageData(0, 0, GW, GH).data, ps = [];
      PONTOS.forEach(function (p, i) { if (p.r === r.id) { var k = px(p.la, p.lo); ps.push([i, k[0] / CEL, (k[1] - FAIXA) / CEL]); } });
      for (var j = 0; j < GH; j++) for (var i = 0; i < GW; i++) if (d[(j * GW + i) * 4 + 3] > 100) {
        var m = 1e9, q = -1; ps.forEach(function (p) { var e = (p[1] - i) * (p[1] - i) + (p[2] - j) * (p[2] - j); if (e < m) { m = e; q = p[0]; } }); DONO[j * GW + i] = q;
      }
    });
  }
  function borra(a, raio) {   // média móvel nas duas direções; três passadas ≈ gaussiana
    var b = new Float32Array(a.length), n = 2 * raio + 1;
    function passa(o, d, qt, tam, sal, pul) { for (var l = 0; l < qt; l++) { var s = 0, base = l * pul; for (var k = 0; k <= raio; k++) s += o[base + k * sal];
      for (k = 0; k < tam; k++) { d[base + k * sal] = s / n; if (k + raio + 1 < tam) s += o[base + (k + raio + 1) * sal]; if (k - raio >= 0) s -= o[base + (k - raio) * sal]; } } }
    for (var v = 0; v < 3; v++) { passa(a, b, GH, GW, 1, GW); passa(b, a, GW, GH, GW, 1); }
  }
  function fundo() {
    var cs = PONTOS.map(cond), ch = cs.join();
    if (FUNDO.ch === ch) return FUNDO.url;
    var n = GW * GH, R = new Float32Array(n), G = new Float32Array(n), B = new Float32Array(n), P = new Float32Array(n);
    for (var i = 0; i < n; i++) if (DONO[i] >= 0) { var k = cs[DONO[i]], c = k ? COND[k].c : [238, 241, 244]; R[i] = c[0]; G[i] = c[1]; B[i] = c[2]; P[i] = 1; }
    [R, G, B, P].forEach(function (a) { borra(a, 5); });   // 3 passadas de raio 5 células de 4 px ≈ desvio de 20 km
    var cv = document.createElement("canvas"); cv.width = GW; cv.height = GH; var x = cv.getContext("2d"), im = x.createImageData(GW, GH), d = im.data;
    for (i = 0; i < n; i++) if (P[i] > 1e-4) { d[i * 4] = R[i] / P[i]; d[i * 4 + 1] = G[i] / P[i]; d[i * 4 + 2] = B[i] / P[i]; d[i * 4 + 3] = 255; }
    x.putImageData(im, 0, 0);
    FUNDO = { ch: ch, url: cv.toDataURL("image/png") };
    return FUNDO.url;
  }

  // ------------------------------------------------------------ a figura (SVG único: prévia e exportação são a mesma coisa)
  var LOGO = {}, FT = "font-family=\"'Segoe UI',system-ui,Roboto,Arial,sans-serif\"";
  function txt(x, y, s, t, peso, cor, anc, extra) { return "<text x='" + x.toFixed(1) + "' y='" + y.toFixed(1) + "' font-size='" + t + "' font-weight='" + peso + "' fill='" + cor + "' text-anchor='" + anc + "' " + (extra || "") + ">" + esc(s) + "</text>"; }
  var HALO = "stroke='#fff' stroke-width='6' stroke-linejoin='round' paint-order='stroke'";
  function logo(l, x, cy, w) { return l ? "<image href='" + l.u + "' x='" + x + "' y='" + (cy - w * l.h / l.w / 2) + "' width='" + w + "' height='" + (w * l.h / l.w) + "'/>" : ""; }
  function figura(edita) {
    var h = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 " + W + " " + H + "' width='" + W + "' height='" + H + "' " + FT + (edita ? " role='img' aria-label='Prévia da figura da previsão do tempo'" : "") + ">" + DEFS;
    h += "<clipPath id='pf-ba'><path d='" + TODAS + "'/></clipPath><rect width='" + W + "' height='" + H + "' fill='#fff'/>";
    h += "<path d='" + TRACO + "' fill='none' stroke='" + TR + "' stroke-width='7' stroke-linejoin='round'/>";
    h += "<g clip-path='url(#pf-ba)'><image href='" + fundo() + "' x='0' y='" + FAIXA + "' width='" + GW * CEL + "' height='" + GH * CEL + "' preserveAspectRatio='none'/></g>";
    h += "<path d='" + TRACO + "' fill='none' stroke='#6f8792' stroke-width='2' stroke-linejoin='round'/>";
    h += "<rect width='" + W + "' height='" + FAIXA + "' fill='#1072b7'/>" + txt(W / 2, 76, "PREVISÃO DO TEMPO " + (valida(S.data) ? dBR(S.data) : "__/__/____"), 68, 700, "#fff", "middle");
    if (S.nr) REG.forEach(function (r) { var o = r.rotu && unica(r) && !(S.tc && r.ut) ? r.rotu : r.rot, k = px(o[0], o[1]), pal = r.n === "Chapada Diamantina" ? ["CHAPADA", "DIAMANTINA"] : [r.n.toUpperCase()];
      pal.forEach(function (s, i) { h += txt(k[0], k[1] + i * 30, s, 27, 500, "#3d5a6b", "middle", HALO + " letter-spacing='1.5' data-t='r'"); }); });
    var cids = S.tc ? CID : CID.filter(function (c) { return CID11.indexOf(c[0]) >= 0; }), tam = S.tc ? 32 : 36;
    cids.forEach(function (c) { var k = px(c[1], c[2]); h += "<circle cx='" + k[0].toFixed(1) + "' cy='" + k[1].toFixed(1) + "' r='7.5' fill='" + TR + "' stroke='#fff' stroke-width='2.5'/>"; });
    icones().forEach(function (i) { var k = i.k;
      if (i.c) h += "<g data-t='i'>" + icone(i.c, (k[0] - i.t / 2).toFixed(1), (k[1] - i.t / 2).toFixed(1), i.t) + "</g>";
      else h += "<circle cx='" + k[0].toFixed(1) + "' cy='" + k[1].toFixed(1) + "' r='44' fill='#fff' stroke='#8a99a6' stroke-width='4' stroke-dasharray='10 8'/>" + txt(k[0], k[1] + 19, "?", 54, 700, "#5b6773", "middle"); });
    cids.forEach(function (c) { var k = px(c[1], c[2]), l = c[3], sal = c[0] === "Salvador";
      h += txt(k[0] + (l === "L" ? 15 : l === "O" ? -15 : c[4] || 0), k[1] + (l === "N" ? -16 : l === "S" ? tam + 7 : 11), c[0], sal ? (S.tc ? 37 : 42) : tam, sal ? 700 : 600, "#12303f", l === "L" ? "start" : l === "O" ? "end" : "middle", HALO + " data-t='c'"); });
    // legenda: o quadro atrás do ícone é a cor do fundo do mapa
    var us = CODS.filter(function (c) { return PONTOS.some(function (p) { return cond(p) === c; }); }); if (!S.lg || !us.length) us = CODS;
    var G = us.length <= 6, lx = G ? 1180 : 1212, ly = G ? 800 : 772, ps = G ? 84 : 71, q = G ? 76 : 66, tl = G ? 32 : 30, tx = G ? 1270 : 1296;
    us.forEach(function (c, i) { var y = ly + i * ps, l = COND[c].l;
      h += "<rect x='" + lx + "' y='" + y + "' width='" + (G ? 78 : 72) + "' height='" + q + "' rx='7' fill='" + rgb(COND[c].c) + "'/>" + icone(c, lx + (G ? 3 : 5), y + 2, q - 4);
      l.forEach(function (s, j) { h += txt(tx, y + (l.length === 1 ? q / 2 + 10 : q / 2 - 6 + j * (tl + 1)), s, tl, 500, "#12303f", "start", "data-t='l'"); }); });
    h += logo(LOGO.inema, 40, 1362, 290);
    if (S.ct && LOGO.ct) h += "<path d='M366 1296V1428' stroke='#c5d0d8' stroke-width='2'/>" + logo(LOGO.ct, 400, 1362, 280);
    if (edita) icones().forEach(function (i) { h += "<circle class='fg-hit' data-p='" + i.p.id + "'" + (i.u ? " data-u='1'" : "") + " cx='" + i.k[0].toFixed(1) + "' cy='" + i.k[1].toFixed(1) + "' r='" + (i.u ? 76 : 66) + "'><title>" + esc(i.n) + ": " + esc(i.c ? COND[i.c].n : "escolher") + "</title></circle>"; });
    return h + "</svg>";
  }

  // ------------------------------------------------------------ exportação
  function crc(b) { var c = -1; for (var i = 0; i < b.length; i++) { c ^= b[i]; for (var k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; } return (c ^ -1) >>> 0; }
  function comTamanho(buf) {   // pHYs: o Word insere a figura com 10,7 cm de largura, sem precisar redimensionar
    var a = new Uint8Array(buf), ch = new Uint8Array(21), v = new DataView(ch.buffer), ppm = Math.round(W / 0.107);
    v.setUint32(0, 9); ch.set([112, 72, 89, 115], 4); v.setUint32(8, ppm); v.setUint32(12, ppm); ch[16] = 1; v.setUint32(17, crc(ch.subarray(4, 17)));
    var o = new Uint8Array(a.length + 21); o.set(a.subarray(0, 33)); o.set(ch, 33); o.set(a.subarray(33), 54); return new Blob([o], { type: "image/png" });
  }
  function png() {
    return new Promise(function (ok, erro) {
      var im = new Image();
      im.onload = function () { var c = document.createElement("canvas"); c.width = W; c.height = H; c.getContext("2d").drawImage(im, 0, 0, W, H);
        c.toBlob(function (b) { if (!b) return erro(new Error("o navegador não gerou a imagem")); b.arrayBuffer().then(comTamanho).then(ok, erro); }, "image/png"); };
      im.onerror = function () { erro(new Error("não foi possível desenhar a figura")); };
      im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(figura(false));
    });
  }
  function faltam() { return REG.filter(function (r) { return pontosDe(r.id).some(function (p) { return !cond(p); }); }).map(function (r) { return r.n; }); }
  function impede() { if (!valida(S.data)) return "Informe a data da previsão."; var f = faltam(); return f.length ? "Falta escolher: " + f.join(", ") + "." : ""; }
  function avisos() {
    var a = [], cs = PONTOS.map(cond), u = le(ULTIMA);
    if (valida(S.data) && S.data !== hojeMais(1)) a.push("A data é " + (S.data < hojeMais(0) ? "de um dia que já passou" : S.data === hojeMais(0) ? "a de hoje" : "posterior a amanhã") + " (" + dBR(S.data) + "). Confira.");
    if (u && u.data !== S.data && u.cs === cs.join()) a.push("A previsão está igual à da última figura exportada (" + dBR(u.data) + ").");
    if (cs.some(function (c) { return c >= 8; })) a.push("Há chuva moderada, forte ou trovoada: confira se o texto do boletim cita e se há aviso.");
    return a;
  }
  function exporta(copia) {
    var st = $("fg-st"); if (impede()) return;
    st.textContent = "Gerando a figura…"; st.className = "fg-nota";
    var nome = "previsao_" + S.data + ".png", p = png(), reg = function () { grava(ULTIMA, { data: S.data, cs: PONTOS.map(cond).join() }); };
    if (copia) {
      if (!window.ClipboardItem || !navigator.clipboard) { st.textContent = "Este navegador não copia imagens. Use Baixar figura."; return; }
      navigator.clipboard.write([new ClipboardItem({ "image/png": p })]).then(function () { reg(); st.textContent = "Figura copiada. No Word, use Ctrl+V."; }, function (e) { st.textContent = "Não foi possível copiar (" + e.message + "). Use Baixar figura."; st.className = "fg-nota fg-erro"; });
      return;
    }
    p.then(function (b) { var u = URL.createObjectURL(b), a = document.createElement("a"); a.href = u; a.download = nome; document.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); URL.revokeObjectURL(u); }, 2000);
      reg(); st.textContent = "Figura gerada: " + nome; }).catch(function (e) { st.textContent = "Erro: " + e.message; st.className = "fg-nota fg-erro"; });
  }

  // ------------------------------------------------------------ tela
  var st = document.createElement("style"); st.textContent =
    "#inema-figura{--az:#0b4f8a;--ln:#dde3ea;--tx2:#52606d;font-size:15px}#inema-figura .fg-grade{display:grid;grid-template-columns:minmax(330px,410px) minmax(0,1fr);gap:18px;align-items:start}" +
    "#inema-figura h3{margin:0 0 4px;font-size:1.25em;color:var(--az)}#inema-figura h4{margin:0 0 6px;font-size:1em;color:#17212b}" +
    "#inema-figura .fg-bl{border:1px solid var(--ln);border-radius:12px;padding:12px 14px;margin:0 0 12px;background:#fff}" +
    "#inema-figura .fg-nota{color:var(--tx2);font-size:14px;margin:4px 0}#inema-figura .fg-erro{color:#a5281b}" +
    "#inema-figura .fg-av{background:#fff6e0;border:1px solid #f0d28a;border-radius:8px;padding:6px 10px;margin:6px 0;font-size:14px;color:#5d4300}" +
    "#inema-figura input[type=date]{font:inherit;min-height:42px;padding:6px 10px;border:1px solid #9aa7b4;border-radius:10px}" +
    "#inema-figura .fg-bt{font:inherit;cursor:pointer;border:1px solid #9aa7b4;background:#fff;color:#17212b;border-radius:10px;padding:8px 14px;min-height:42px}" +
    "#inema-figura .fg-bt.pri{background:var(--az);border-color:var(--az);color:#fff;font-weight:600}#inema-figura .fg-bt:disabled{opacity:.5;cursor:not-allowed}" +
    "#inema-figura .fg-op{display:flex;gap:9px;align-items:center;margin:8px 0;cursor:pointer}#inema-figura .fg-op input{width:20px;height:20px;accent-color:var(--az);flex:none}" +
    "#inema-figura .fg-lin{display:flex;flex-wrap:wrap;gap:8px;align-items:center}" +
    "#inema-figura .fg-r{border-top:1px solid var(--ln)}#inema-figura .fg-r:first-of-type{border-top:0}" +
    "#inema-figura .fg-rb{display:flex;width:100%;align-items:center;gap:10px;text-align:left;font:inherit;background:none;border:0;padding:6px 2px;min-height:52px;cursor:pointer;color:inherit}" +
    "#inema-figura .fg-rb:hover{background:#f4f7fa}#inema-figura .fg-rb b{display:block}#inema-figura .fg-rb span span{color:var(--tx2);font-size:14px}#inema-figura .fg-rb svg{flex:none}" +
    "#inema-figura .fg-vz{flex:none;width:38px;height:38px;border:2px dashed #9aa7b4;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:700;color:#5b6773}" +
    "#inema-figura .fg-aj{background:#e8f1fb;color:var(--az);border-radius:99px;padding:1px 8px;font-size:12.5px;font-weight:600}" +
    "#inema-figura .fg-pal{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin:4px 0 10px}" +
    "#inema-figura .fg-pal button{font:inherit;font-size:12px;line-height:1.15;cursor:pointer;border:2px solid transparent;border-radius:10px;padding:5px 2px;display:flex;flex-direction:column;align-items:center;gap:3px;color:#12303f;min-height:92px}" +
    "#inema-figura .fg-pal button:hover{border-color:#7c93a6}#inema-figura .fg-pal button[aria-pressed=true]{border-color:var(--az);box-shadow:0 0 0 2px #fff inset}" +
    "#inema-figura .fg-pal button.esc{color:#fff}" +
    "#inema-figura .fg-pt{display:grid;grid-template-columns:110px 1fr;gap:6px;align-items:center;margin:0 0 6px;font-size:14px}#inema-figura .fg-pt select{font:inherit;min-height:38px;width:100%;border:1px solid #9aa7b4;border-radius:8px;padding:3px 6px;background:#fff}" +
    "#inema-figura .fg-prev{position:sticky;top:12px}#inema-figura .fg-fig{position:relative;border:1px solid var(--ln);border-radius:12px;background:#fff}#inema-figura .fg-fig>svg{border-radius:11px;display:block;width:100%;height:auto}" +
    "#inema-figura .fg-hit{fill:transparent;cursor:pointer}#inema-figura .fg-hit:hover{stroke:var(--az);stroke-width:5}#inema-figura .fg-hit.sel{stroke:var(--az);stroke-width:7}" +
    "#inema-figura .fg-pop{position:absolute;z-index:5;width:min(440px,96%);background:#fff;border:1px solid #9aa7b4;border-radius:12px;box-shadow:0 8px 28px rgba(0,0,0,.25);padding:10px 12px}" +
    "#inema-figura .fg-res{margin:0;padding:0;list-style:none;columns:2;column-gap:22px;font-size:14px}#inema-figura .fg-res li{break-inside:avoid;margin:0 0 5px}" +
    "@media(max-width:860px){#inema-figura .fg-grade{grid-template-columns:minmax(0,1fr)}#inema-figura .fg-prev{position:static;order:-1}#inema-figura .fg-res{columns:1}#inema-figura .fg-pop{position:fixed;left:8px!important;right:8px;top:auto!important;bottom:8px;width:auto;max-height:80vh;overflow:auto;z-index:1000}}";
  document.head.appendChild(st);
  function $(id) { return document.getElementById(id); }
  function paleta(atual) {
    return "<div class='fg-pal' role='group' aria-label='Condições'>" + CODS.map(function (c) {
      return "<button type='button' data-c='" + c + "' class='" + (c >= 9 ? "esc" : "") + "' style='background:" + rgb(COND[c].c) + "' aria-pressed='" + (atual === c) + "' title='" + esc(COND[c].n) + "' aria-label='" + esc(COND[c].n) + "'>" + icoHtml(c, 42) + "<span>" + esc(COND[c].l.join(" ")) + "</span></button>"; }).join("") + "</div>";
  }
  // escolher na região vale para ela inteira: os pontos ajustados antes voltam a seguir a região
  function poeRegiao(r, c) { S.reg[r] = c; pontosDe(r).forEach(function (p) { delete S.pt[p.id]; }); }
  function poePonto(p, c) { if (!c || c === S.reg[p.r]) delete S.pt[p.id]; else S.pt[p.id] = c; }

  function monta() {
    RAIZ.innerHTML = "<svg width='0' height='0' style='position:absolute' aria-hidden='true'>" + DEFS + "</svg>" +
      "<h3>Figura da previsão do tempo</h3><p class='fg-nota' style='margin-bottom:12px'>Escolha a condição de cada região. O fundo é colorido sozinho. Para mudar a região ou só um ponto dela, clique no ícone na figura.</p>" +
      "<div class='fg-grade'><div><div class='fg-bl'><h4><label for='fg-data'>Data da previsão</label></h4><div class='fg-lin'><input type='date' id='fg-data'><button type='button' class='fg-bt' data-d='0'>Hoje</button><button type='button' class='fg-bt' data-d='1'>Amanhã</button></div></div>" +
      "<div id='fg-ant'></div><div class='fg-bl'><h4>Tempo por região</h4><div id='fg-regs'></div></div>" +
      "<div class='fg-bl'><h4>O que aparece na figura</h4>" + [["nr", "Nomes das regiões"], ["tc", "Todas as cidades (21 em vez de 11)"], ["ui", "Um ícone só quando a região toda tem a mesma condição"], ["lg", "Legenda só com as condições usadas"], ["ct", "Logo da Climatempo"]].map(function (o) {
        return "<label class='fg-op'><input type='checkbox' data-op='" + o[0] + "'" + (S[o[0]] ? " checked" : "") + "> " + o[1] + "</label>"; }).join("") + "</div></div>" +
      "<div class='fg-prev'><div class='fg-fig' id='fg-fig'></div><div id='fg-av' style='margin-top:10px'></div><div class='fg-lin' style='margin:10px 0 4px'><button type='button' class='fg-bt pri' id='fg-bx'>⤓ Baixar figura (PNG)</button><button type='button' class='fg-bt' id='fg-cp'>Copiar figura</button><button type='button' class='fg-bt' id='fg-lp'>Limpar</button></div>" +
      "<p class='fg-nota' id='fg-st' role='status'></p><div class='fg-bl' style='margin-top:8px'><h4>Resumo para conferir com o texto do boletim</h4><ul class='fg-res' id='fg-res'></ul></div></div></div>";
    $("fg-data").value = S.data;
    $("fg-data").onchange = function () { S.data = this.value; muda(); };
    Array.prototype.forEach.call(RAIZ.querySelectorAll("[data-d]"), function (b) { b.onclick = function () { S.data = hojeMais(+b.getAttribute("data-d")); $("fg-data").value = S.data; muda(); }; });
    Array.prototype.forEach.call(RAIZ.querySelectorAll("[data-op]"), function (b) { b.onchange = function () { S[b.getAttribute("data-op")] = b.checked; POP = null; muda(); }; });
    $("fg-bx").onclick = function () { exporta(false); }; $("fg-cp").onclick = function () { exporta(true); };
    $("fg-lp").onclick = function () { if (!window.confirm("Limpar todas as escolhas?")) return; S.reg = {}; S.pt = {}; ABERTA = null; POP = null; muda(); };
    $("fg-regs").onclick = function (ev) {
      var b = ev.target.closest("button"); if (!b) return;
      if (b.classList.contains("fg-rb")) { var r = b.getAttribute("data-r"); ABERTA = ABERTA === r ? null : r; regioes(); foca("[data-r='" + r + "']"); return; }
      if (b.hasAttribute("data-c")) { var c = +b.getAttribute("data-c"), al = ABERTA; if (al === "todas") REG.forEach(function (x) { poeRegiao(x.id, c); }); else poeRegiao(al, c); muda(); foca("[data-c='" + c + "']"); }
    };
    $("fg-regs").onchange = function (ev) { var p = ache(PONTOS, ev.target.getAttribute("data-pt")); if (p) { poePonto(p, +ev.target.value); muda(); foca("[data-pt='" + p.id + "']"); } };
    $("fg-fig").onclick = function (ev) {
      var hit = ev.target.closest(".fg-hit"), b = ev.target.closest("button");
      if (hit) { POP = { p: hit.getAttribute("data-p"), so: !hit.hasAttribute("data-u") }; popup(); return; }
      if (!POP) return;
      if (b && b.hasAttribute("data-c")) { var p = ache(PONTOS, POP.p), c = +b.getAttribute("data-c"); if (POP.so) poePonto(p, c); else poeRegiao(p.r, c); POP = null; muda(); return; }
      if (b && b.className.indexOf("fg-fx") >= 0) { POP = null; popup(); return; }
      if (!ev.target.closest(".fg-pop")) { POP = null; popup(); }
    };
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && POP) { POP = null; popup(); } });
    if (ANTIGA) {
      $("fg-ant").innerHTML = "<div class='fg-av'>Há uma seleção de " + dBR(ANTIGA.data) + " guardada neste navegador. <button type='button' class='fg-bt' style='margin-top:6px'>Usar como ponto de partida</button></div>";
      $("fg-ant").querySelector("button").onclick = function () { S.reg = ANTIGA.reg; S.pt = ANTIGA.pt || {}; ANTIGA = null; $("fg-ant").innerHTML = ""; muda(); };
    }
    muda(true);
  }
  function foca(sel) { var e = $("fg-regs").querySelector(sel); if (e) e.focus({ preventScroll: true }); }
  function linha(id, nome, c, det, aj) {
    return "<div class='fg-r'><button type='button' class='fg-rb' data-r='" + id + "' aria-expanded='" + (ABERTA === id) + "'>" + (c ? icoHtml(c, 42) : "<span class='fg-vz' aria-hidden='true'>" + (id === "todas" ? "⋯" : "?") + "</span>") +
      "<span style='flex:1'><b>" + esc(nome) + (aj ? " <span class='fg-aj'>" + aj + " ajustado" + (aj > 1 ? "s" : "") + "</span>" : "") + "</b><span>" + esc(det) + "</span></span><span aria-hidden='true'>" + (ABERTA === id ? "▴" : "▾") + "</span></button>";
  }
  function regioes() {
    var h = linha("todas", "Todas as regiões", null, "Aplicar a mesma condição ao estado todo") + (ABERTA === "todas" ? paleta(0) : "") + "</div>";
    REG.forEach(function (r) {
      var c = S.reg[r.id], ps = pontosDe(r.id), aj = ps.filter(function (p) { return S.pt[p.id]; }).length;
      h += linha(r.id, r.n, c, c ? COND[c].n : "Escolher", aj);
      if (ABERTA === r.id) {
        h += paleta(c);
        if (ps.length > 1) h += ps.map(function (p) { return "<label class='fg-pt'><span>" + esc(p.n.charAt(0).toUpperCase() + p.n.slice(1)) + "</span><select data-pt='" + p.id + "'><option value='0'>Igual à região</option>" + CODS.map(function (k) { return "<option value='" + k + "'" + (S.pt[p.id] === k ? " selected" : "") + ">" + esc(COND[k].n) + "</option>"; }).join("") + "</select></label>"; }).join("");
      }
      h += "</div>";
    });
    $("fg-regs").innerHTML = h;
  }
  function popup() {
    var a = $("fg-fig").querySelector(".fg-pop"); if (a) a.remove();
    Array.prototype.forEach.call($("fg-fig").querySelectorAll(".fg-hit"), function (e) { e.classList.toggle("sel", !!POP && (e.getAttribute("data-p") === POP.p || (e.hasAttribute("data-u") && ache(PONTOS, POP.p).r === ache(PONTOS, e.getAttribute("data-p")).r))); });
    if (!POP) return;
    var p = ache(PONTOS, POP.p), r = ache(REG, p.r), k = unica(r) ? px(lugar(r)[0], lugar(r)[1]) : px(p.la, p.lo), d = document.createElement("div"), cx = $("fg-fig").clientWidth, e = cx / W;
    d.className = "fg-pop"; d.setAttribute("role", "dialog"); d.setAttribute("aria-label", "Condição em " + r.n);
    d.innerHTML = "<div class='fg-lin' style='justify-content:space-between;margin-bottom:6px'><b>" + esc(r.n) + "</b><button type='button' class='fg-bt fg-fx' aria-label='Fechar' style='min-height:34px;padding:2px 11px'>×</button></div>" +
      "<div class='fg-lin' style='margin-bottom:6px;gap:4px 12px'>" + [["", "Região toda"]].concat(pontosDe(r.id).map(function (q) { return [q.id, "Só " + q.n]; })).map(function (o) { return "<label><input type='radio' name='fg-so' value='" + o[0] + "'" + ((POP.so ? POP.p : "") === o[0] ? " checked" : "") + "> " + esc(o[1]) + "</label>"; }).join("") + "</div>" + paleta(cond(p));
    $("fg-fig").appendChild(d);
    Array.prototype.forEach.call(d.querySelectorAll("[name=fg-so]"), function (x) { x.onchange = function () {
      // "Região toda" já leva a condição do ponto para a região; a janela fica aberta para trocar
      var c = cond(p); POP.so = !!x.value; if (x.value) { POP.p = x.value; popup(); } else if (c && !unica(r)) { poeRegiao(p.r, c); muda(); } else popup();
      var o = $("fg-fig").querySelector("[name=fg-so]:checked"); if (o) o.focus({ preventScroll: true }); }; });
    var dw = d.offsetWidth, dh = d.offsetHeight, fh = $("fg-fig").clientHeight, y = k[1] * e + 70 * e;
    if (y + dh > fh) y = Math.max(4, k[1] * e - 70 * e - dh);
    d.style.left = Math.max(4, Math.min(cx - dw - 4, k[0] * e - dw / 2)) + "px"; d.style.top = y + "px";
    d.querySelector(".fg-pal button").focus({ preventScroll: true });
  }
  function muda(inicio) {
    if (!inicio) salva();
    regioes();
    $("fg-fig").innerHTML = figura(true); popup();
    var im = impede(), av = im ? [] : avisos();
    $("fg-bx").disabled = $("fg-cp").disabled = !!im;
    $("fg-st").textContent = im; $("fg-st").className = "fg-nota";
    $("fg-av").innerHTML = av.map(function (a) { return "<div class='fg-av'>" + esc(a) + "</div>"; }).join("");
    $("fg-res").innerHTML = REG.map(function (r) {
      var ps = pontosDe(r.id), g = {}; ps.forEach(function (p) { var c = cond(p) || 0; (g[c] = g[c] || []).push(p.n); });
      var ks = Object.keys(g);
      return "<li><b>" + esc(r.n) + ":</b> " + ks.map(function (c) { return (+c ? COND[c].n.toLowerCase() : "falta escolher") + (ks.length > 1 ? " (" + g[c].join(", ") + ")" : ""); }).map(esc).join("; ") + "</li>"; }).join("");
  }

  // ------------------------------------------------------------ carga
  function imagem(url) {
    return fetch(url).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.blob(); }).then(function (b) {
      return new Promise(function (ok, erro) { var f = new FileReader(); f.onload = function () { var i = new Image(); i.onload = function () { ok({ u: f.result, w: i.naturalWidth, h: i.naturalHeight }); }; i.onerror = erro; i.src = f.result; }; f.onerror = erro; f.readAsDataURL(b); }); });
  }
  RAIZ.innerHTML = "<p class='fg-nota' role='status'>Carregando a figura da previsão…</p>";
  Promise.all([fetch(BASE + "figura/regioes.json").then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }), imagem(BASE + "pagina/logo-inema.png"), imagem(BASE + "figura/logo-climatempo.png")])
    .then(function (v) { GEO = v[0]; LOGO = { inema: v[1], ct: v[2] }; preparaGeo(); monta(); })
    .catch(function (e) { RAIZ.innerHTML = "<p class='fg-nota fg-erro' role='alert'>Não foi possível carregar a ferramenta (" + esc(e.message) + "). Recarregue a página.</p>"; });
})();
