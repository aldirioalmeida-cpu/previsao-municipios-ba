/* INEMA · Tempo e Clima — Uso interno: mapa de aviso meteorológico.
   Monta dentro de #inema-aviso. O previsor marca municípios em Atenção, Alerta e Alerta Máximo (um município pode estar
   em mais de um nível), com imagem do GOES ou de modelo por baixo como apoio; exporta a figura (PNG 2480 x 2657, 21 cm no
   Word) e gera a lista agrupada por nível.
   Arquivos: comum/municipios.json (417 municípios), mapas/uf_br.geojson, mapas/oceano.geojson, figura/logo-climatempo.png, pagina/logo-inema.png.
   Projeção: lat/lon simples (1° de lat = 1° de lon), como no projeto do QGIS; por isso as imagens do CPTEC e dos modelos,
   que também são lineares em lat/lon, encaixam só com esticamento.
   Mais de um nível: faixas diagonais com a cor de cada um. As cores nunca são somadas por transparência
   (amarelo com vermelho pareceria laranja, que é Alerta). */
(function () {
  "use strict";
  var RAIZ = document.getElementById("inema-aviso");
  if (!RAIZ || RAIZ.getAttribute("data-pronto")) return;
  RAIZ.setAttribute("data-pronto", "1");
  var EU = (document.currentScript && document.currentScript.src) || "";
  var CDN = "https://cdn.jsdelivr.net/gh/aldirioalmeida-cpu/previsao-municipios-ba@";
  var BASE = EU ? EU.replace(/aviso\/painel\.js(\?.*)?$/, "") : CDN + "main/";
  var URL_MOD = CDN + "mapas-dados/curto.json", URL_IMG = "https://raw.githubusercontent.com/aldirioalmeida-cpu/previsao-municipios-ba/mapas/";
  var GUARDA = "inema-aviso-rascunho", ULTIMO = "inema-aviso-ultimo";

  // ------------------------------------------------------------ níveis (bit, nome, cor) — do menos ao mais grave
  var NIV = [
    { b: 1, id: "a", n: "Atenção", c: "#fbf194" },
    { b: 2, id: "l", n: "Alerta", c: "#ffae67" },
    { b: 4, id: "m", n: "Alerta Máximo", c: "#ff4d50" }
  ];
  function niv(b) { return NIV.filter(function (x) { return x.b === b; })[0]; }
  function nomes(mask) { return NIV.filter(function (x) { return mask & x.b; }).map(function (x) { return x.n; }); }
  function junta(l) { return l.length < 2 ? l.join("") : l.slice(0, -1).join(", ") + " e " + l[l.length - 1]; }

  // ------------------------------------------------------------ prancheta e projeção
  var W = 2480, H = 2657, MX = 38, MY = 36, MW = 2404, MH = 2575, ESC = MW / 10.17, LON0 = -46.97, LAT0 = -7.72;
  var LON1 = LON0 + MW / ESC, LAT1 = LAT0 - MH / ESC;
  function px(lo, la) { return [MX + (lo - LON0) * ESC, MY + (LAT0 - la) * ESC]; }

  // ------------------------------------------------------------ utilitários
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function d2(n) { return ("0" + n).slice(-2); }
  function plural(n, a, b) { return n + " " + (n === 1 ? a : b); }
  function le(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function grava(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignora */ } }
  function norm(s) { return String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]/g, ""); }
  // datas "AAAA-MM-DDTHH:MM" na hora da Bahia (UTC-3, sem horário de verão)
  function ms(s) { return /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(s || "") ? Date.parse(s + ":00-03:00") : NaN; }
  function loc(t) { return new Date(t - 3 * 36e5).toISOString().slice(0, 16); }
  function dBR(s) { return s.slice(8, 10) + "/" + s.slice(5, 7) + "/" + s.slice(0, 4); }
  function hBR(s) { return s.slice(11, 13) + "h" + (s.slice(14, 16) === "00" ? "" : s.slice(14, 16)); }
  function agoraCheia() { return loc(Math.round(Date.now() / 36e5) * 36e5); }

  // ------------------------------------------------------------ estado
  function vazio() {
    var e = agoraCheia(), f = loc(ms(e) + 24 * 36e5);
    return { num: "", em: e, val: { a: { de: "", ate: f }, l: { de: "", ate: f }, m: { de: "", ate: f } }, tit: "", mun: {}, ct: true, lim: true, base: true, cid: false };
  }
  var S = vazio(), ANT = null, DESF = [], REF = [], EXPO = "";
  (function () {
    var g = le(GUARDA); if (!g || !g.mun) return;
    ["ct", "lim", "base", "cid"].forEach(function (k) { if (typeof g[k] === "boolean") S[k] = g[k]; });
    if ((g.em || "").slice(0, 10) === loc(Date.now()).slice(0, 10) && g.val && g.val.a && g.val.l && g.val.m) S = Object.assign(vazio(), g);
    else if (Object.keys(g.mun).length) ANT = { mun: g.mun, em: g.em };           // de outro dia: só os municípios, e só se pedir
  })();
  if (!ANT && !Object.keys(S.mun).length) { var u0 = le(ULTIMO); if (u0 && u0.mun) ANT = u0; }
  var ATIVO = 2, APAGA = false, FERR = "clique", SOMA = true, FMT = "tabela";
  var MUN = [], PORCOD = {}, UFS = [], LOGO = {}, D_BA = "", D_UF = "", D_MAR = "";

  function conj(b) { return MUN.filter(function (m) { return (S.mun[m.cod] || 0) & b; }); }   // MUN já está em ordem alfabética
  function usados() { return NIV.filter(function (x) { return conj(x.b).length; }); }
  function marcados() { return MUN.filter(function (m) { return S.mun[m.cod]; }); }
  function duplos() { return MUN.filter(function (m) { var k = S.mun[m.cod] || 0; return k && (k & (k - 1)); }); }
  function assina() { return JSON.stringify([S.num, S.em, S.val, S.tit, S.mun, S.ct, S.lim, S.base, S.cid]); }

  // ------------------------------------------------------------ marcação, com desfazer
  function guarda() { DESF.push(JSON.stringify(S.mun)); if (DESF.length > 60) DESF.shift(); REF = []; }
  function poe(cod, bit, liga) {
    var k = S.mun[cod] || 0;
    k = liga ? (SOMA ? k | bit : bit) : k & ~bit;
    if (k) S.mun[cod] = k; else delete S.mun[cod];
  }
  function lote(cods, liga, bit) {
    bit = bit || ATIVO; guarda();
    var a = JSON.stringify(S.mun); cods.forEach(function (c) { poe(c, bit, liga); });
    if (JSON.stringify(S.mun) === a) DESF.pop();
    muda();
    diz(plural(cods.length, "município", "municípios") + (liga ? " em " : " fora de ") + niv(bit).n + ".");
  }
  function volta(de, para) { if (!de.length) return; para.push(JSON.stringify(S.mun)); S.mun = JSON.parse(de.pop()); muda(); }
  function diz(t, erro) { var e = $("av-st"); if (e) { e.textContent = t; e.className = "av-nota" + (erro ? " av-erro" : ""); } }

  // ------------------------------------------------------------ textos: título, emissão e validades
  function tituloAuto() {
    var u = usados();
    if (!u.length) return "ÁREAS EM AVISO METEOROLÓGICO";
    return "ÁREAS EM " + (u.length === 1 ? "ESTADO DE " : "") + junta(u.map(function (x) { return x.n; })).toUpperCase();
  }
  function valTxt(x, curto) {
    var v = S.val[x.id], t = "";
    if (v.de && v.de !== S.em) t = "das " + hBR(v.de) + " de " + (curto && v.de.slice(0, 4) === v.ate.slice(0, 4) ? dBR(v.de).slice(0, 5) : dBR(v.de)) + " ";
    return t + "até as " + hBR(v.ate) + " de " + dBR(v.ate);
  }
  function linhas() {
    var u = usados().filter(function (x) { return S.val[x.id].ate; }), l = [S.tit.trim() || tituloAuto()];
    var em = S.em ? "Emitido em " + dBR(S.em) + ", às " + hBR(S.em) : "Emitido em __/__/____";
    var ts = u.map(function (x) { return valTxt(x, true); });
    if (u.length && ts.every(function (t) { return t === ts[0]; })) l.push(em, "Válido " + ts[0]);
    else { l.push(em); if (u.length) l.push(u.map(function (x, i) { return x.n + ": " + ts[i]; }).join("  |  ")); }
    return l;
  }

  // ------------------------------------------------------------ figura (SVG): partes fixas + municípios
  var FT = "font-family=\"'Segoe UI',system-ui,Roboto,Arial,sans-serif\"";
  var medidor = document.createElement("canvas").getContext("2d");
  function cabe(s, t, peso, larg) { medidor.font = peso + " " + t + "px 'Segoe UI',system-ui,Roboto,Arial,sans-serif"; var w = medidor.measureText(s).width; return w > larg ? Math.floor(t * larg / w) : t; }
  function txt(x, y, s, t, peso, cor, anc, extra) { return "<text x='" + x + "' y='" + y + "' font-size='" + t + "' font-weight='" + peso + "' fill='" + cor + "' text-anchor='" + (anc || "start") + "' " + (extra || "") + ">" + esc(s) + "</text>"; }
  function padrao(mask) {   // faixas a 45° em coordenadas da figura: continuam de um município para o outro
    var cs = NIV.filter(function (x) { return mask & x.b; }), L = 15, h = "";
    cs.forEach(function (x, i) { h += "<rect x='" + i * L + "' y='0' width='" + (L + .5) + "' height='40' fill='" + x.c + "'/><path d='M" + i * L + " 0V40' stroke='#5a4a3a' stroke-width='1.6'/>"; });
    return "<pattern id='av-p" + mask + "' patternUnits='userSpaceOnUse' width='" + cs.length * L + "' height='40' patternTransform='rotate(45)'>" + h + "</pattern>";
  }
  function cor(mask) { return !mask ? "none" : niv(mask) ? niv(mask).c : "url(#av-p" + mask + ")"; }
  var DEFS = "<defs>" + [3, 5, 6, 7].map(padrao).join("") + "<clipPath id='av-cl'><rect x='" + MX + "' y='" + MY + "' width='" + MW + "' height='" + MH + "'/></clipPath><clipPath id='av-cb'><rect x='" + px(-39.25, 0)[0] + "' y='" + px(0, -12.55)[1] + "' width='" + .9 * ESC + "' height='" + 1.6 * ESC + "'/></clipPath></defs>";
  var SIG = [["MA", -46.2, -8.85], ["PI", -43.8, -9.05], ["AL", -37.42, -9.55], ["SE", -37.5, -10.62], ["TO", -46.6, -11.15], ["GO", -46.57, -14.15], ["MG", -43.2, -16.4], ["ES", -40.42, -18.42]];
  var CID = [["Salvador", -12.972, -38.501, 1], ["Feira de Santana", -12.266, -38.966, -1], ["Juazeiro", -9.416, -40.503, -1], ["Paulo Afonso", -9.398, -38.222, -1], ["Irecê", -11.304, -41.856, 1],
    ["Barreiras", -12.144, -44.997, 1], ["Bom Jesus da Lapa", -13.251, -43.411, 1], ["Vitória da Conquista", -14.861, -40.844, -1], ["Jequié", -13.851, -40.088, -1], ["Ilhéus", -14.793, -39.046, 1], ["Porto Seguro", -16.449, -39.065, 1], ["Teixeira de Freitas", -17.54, -39.74, 1]];
  function logo(l, cx, cy, w) { var h = w * l.h / l.w; return "<image href='" + l.u + "' x='" + (cx - w / 2) + "' y='" + (cy - h / 2) + "' width='" + w + "' height='" + h + "'/>"; }
  // moldura, título, legenda, logos: tudo que fica por cima do mapa
  function cima(fonte) {
    var l = linhas(), h = "", t1 = cabe(l[0], 58, 700, 2280), t2 = l[2] ? cabe(l[2], 44, 600, 2280) : 0, alt = l[2] ? 186 : 140;
    if (S.base || S.cid) {
      h += "<g clip-path='url(#av-cl)'>";
      if (S.cid) CID.forEach(function (c) { var k = px(c[2], c[1]);
        h += "<circle cx='" + k[0] + "' cy='" + k[1] + "' r='8' fill='#16242e' stroke='#fff' stroke-width='3'/>" + txt(k[0] + 16 * c[3], k[1] + 11, c[0], 32, 600, "#16242e", c[3] > 0 ? "start" : "end", "stroke='#fff' stroke-width='8' stroke-linejoin='round' paint-order='stroke'"); });
      h += "</g>";
    }
    h += "<rect x='" + MX + "' y='" + MY + "' width='" + MW + "' height='" + MH + "' fill='none' stroke='#222' stroke-width='2.5'/>";
    h += "<rect x='" + MX + "' y='" + MY + "' width='" + MW + "' height='" + alt + "' fill='#fff' fill-opacity='.96' stroke='#222' stroke-width='2.5'/>";
    h += txt(W / 2, MY + 62, l[0], t1, 700, "#000", "middle") + txt(W / 2, MY + (l[2] ? 116 : 118), l[1], 46, 600, "#000", "middle") + (l[2] ? txt(W / 2, MY + 168, l[2], t2, 600, "#000", "middle") : "");
    // legenda: os quatro níveis e, se houver, as combinações usadas
    var comb = {}; duplos().forEach(function (m) { comb[S.mun[m.cod]] = 1; });
    var it = [["#fff", "Sem aviso vigente"]].concat(NIV.map(function (x) { return [x.c, x.n]; }), Object.keys(comb).map(function (k) { return [cor(+k), junta(nomes(+k))]; }));
    var lh = 62, ah = 96 + it.length * lh + 18 + 2 * lh + 62, y0 = MY + MH - 14 - ah, y = y0 + 58;
    h += "<rect x='56' y='" + y0 + "' width='712' height='" + ah + "' fill='#fff' stroke='#222' stroke-width='2'/>" + txt(82, y, "Níveis de Situação", 42, 700, "#000");
    y += 26; it.forEach(function (i) { h += "<rect x='84' y='" + y + "' width='88' height='44' fill='" + i[0] + "' stroke='#8a8a8a' stroke-width='1.5'/>" + txt(200, y + 35, i[1], cabe(i[1], 38, 400, 545), 400, "#000"); y += lh; });
    y += 44; h += txt(82, y, "Limites", 42, 700, "#000"); y += 22;
    h += "<rect x='84' y='" + y + "' width='88' height='44' fill='#fff' stroke='#222' stroke-width='" + (S.lim ? 2.5 : 6) + "'/>" + txt(200, y + 35, S.lim ? "Limites municipais (BA)" : "Limite estadual (BA)", 38, 400, "#000"); y += lh;
    h += "<rect x='84' y='" + y + "' width='88' height='44' fill='#dbdbdb' stroke='#8a8a8a' stroke-width='1.5'/>" + txt(200, y + 35, "Estados do Brasil", 38, 400, "#000");
    // logos e créditos
    var qh = S.base ? 330 : 236, qy = MY + MH - 14 - qh;
    h += "<rect x='784' y='" + qy + "' width='704' height='" + qh + "' fill='#fff' stroke='#222' stroke-width='2'/>";
    if (S.ct && LOGO.ct) h += logo(LOGO.inema, 960, qy + 72, 280) + logo(LOGO.ct, 1310, qy + 72, 290); else h += logo(LOGO.inema, 1136, qy + 72, 300);
    h += txt(1136, qy + 170, "Diretoria de Recursos Hídricos e", 27, 400, "#000", "middle") + txt(1136, qy + 204, "Monitoramento Ambiental - DIRAM", 27, 400, "#000", "middle");
    if (S.base) h += txt(1136, qy + 264, "Datum horizontal: Sirgas 2000", 26, 400, "#000", "middle") + txt(1136, qy + 298, "Base cartográfica: IBGE (2014); SEI (2019)", 26, 400, "#000", "middle");
    if (S.base) {   // escala (a 13,5° S) e norte
      var u = ESC / (111.32 * Math.cos(13.5 * Math.PI / 180)) * 50, ex = 1960, ey = 2560;
      if (fonte) h += "<rect x='" + (ex - 50) + "' y='" + (ey - 72) + "' width='" + (3 * u + 150) + "' height='90' fill='#fff' fill-opacity='.9'/>";
      h += "<path d='M" + ex + " " + (ey - 18) + "V" + ey + "H" + (ex + 3 * u) + "V" + (ey - 18) + "M" + (ex + u) + " " + (ey - 18) + "V" + ey + "M" + (ex + 2 * u) + " " + (ey - 18) + "V" + ey + "' fill='none' stroke='#000' stroke-width='3'/>";
      [["50", 0], ["0", 1], ["50", 2], ["100 km", 3]].forEach(function (e) { h += txt(ex + e[1] * u, ey - 32, e[0], 32, 400, "#000", "middle"); });
      h += "<g transform='translate(2360 " + (MY + alt + 96) + ")'><circle r='34' fill='#fff' fill-opacity='.7' stroke='#222' stroke-width='3'/><path d='M0-52L26 34L0 16L-26 34Z' fill='#777' stroke='#111' stroke-width='3'/><path d='M0-52L0 16L-26 34Z' fill='#ddd'/></g>" + txt(2360, MY + alt + 36, "N", 30, 600, "#333", "middle");
    }
    if (fonte) { var ft = cabe(fonte, 25, 400, 1000) ; h += "<rect x='1500' y='" + (MY + MH - 44) + "' width='" + (MX + MW - 1500) + "' height='44' fill='#fff' fill-opacity='.9'/>" + txt(MX + MW - 12, MY + MH - 13, fonte, Math.min(ft, 25), 400, "#222", "end"); }
    return h;
  }
  // municípios agrupados por combinação de níveis: cada grupo tem contorno próprio, e o mais grave fica por cima.
  // A máscara deixa só a parte de fora do contorno (a malha não casa vértice a vértice, então não dá para somar os polígonos).
  function fora(id, d, traco) { return "<mask id='" + id + "' maskUnits='userSpaceOnUse' x='0' y='0' width='" + W + "' height='" + H + "'><rect width='" + W + "' height='" + H + "' fill='#fff'/><path d='" + d + "' fill='#000' stroke='#000' stroke-width='2'/></mask><g mask='url(#" + id + ")'>" + traco + "</g>"; }
  function grupos(img, op) {
    var g = {}, h = ""; marcados().forEach(function (m) { var k = S.mun[m.cod]; g[k] = (g[k] || "") + m.d; });
    if (img) h += fora("av-mb", D_BA, "<path d='" + D_BA + "' fill='none' stroke='#fff' stroke-width='15'/><path d='" + D_BA + "' fill='none' stroke='#111' stroke-width='8'/>");
    [1, 2, 3, 4, 5, 6, 7].forEach(function (k) { if (!g[k]) return; var c = cor(k);
      h += "<path d='" + g[k] + "' fill='" + c + "' stroke='" + c + "' stroke-width='1.6'" + (img ? " opacity='" + op + "'" : "") + "/>" + fora("av-m" + k, g[k], (img ? "<path d='" + g[k] + "' fill='none' stroke='#fff' stroke-width='17' stroke-linejoin='round'/>" : "") + "<path d='" + g[k] + "' fill='none' stroke='#222' stroke-width='9' stroke-linejoin='round'/>"); });
    return h;
  }
  // a malha municipal inclui as águas das baías de Todos os Santos e de Camamu: aqui elas voltam a ser mar
  function baias(img) { return "<g clip-path='url(#av-cb)'><path d='" + D_MAR + "' fill='" + (img ? "none" : "#a6cee3") + "' stroke='#222' stroke-width='" + (img ? 2 : 3) + "' stroke-linejoin='round'/></g>"; }
  function limites(img) {
    var a = "<path d='" + D_BA + "' fill='none' stroke-linejoin='round' ";
    return img ? a + "stroke='#fff' stroke-width='4' stroke-opacity='.45'/>" + a + "stroke='#222' stroke-width='1.3' stroke-opacity='.75'/>" : S.lim ? a + "stroke='#6b7680' stroke-width='1.6'/>" : "";
  }
  // baixo: mar, estados e Bahia em branco. Com imagem de fundo, só as linhas.
  function baixo(img) {
    var h = "<g clip-path='url(#av-cl)'>";
    if (img) return h + "<image href='" + img + "' x='" + MX + "' y='" + MY + "' width='" + MW + "' height='" + MH + "' preserveAspectRatio='none'/><path d='" + D_UF + "' fill='none' stroke='#fff' stroke-width='6' stroke-opacity='.7'/><path d='" + D_UF + "' fill='none' stroke='#222' stroke-width='2.5'/></g>";
    h += "<rect x='" + MX + "' y='" + MY + "' width='" + MW + "' height='" + MH + "' fill='#a6cee3'/><rect x='" + MX + "' y='" + MY + "' width='" + (px(-41.6, 0)[0] - MX) + "' height='" + MH + "' fill='#dbdbdb'/><path d='" + D_UF + "' fill='#dbdbdb' stroke='#222' stroke-width='2.5' stroke-linejoin='round'/>";
    h += SIG.map(function (s) { var k = px(s[1], s[2]); return txt(k[0].toFixed(0), k[1].toFixed(0), s[0], 40, 400, "#8a8a8a", "middle"); }).join("");
    var o = px(-37.52, -14.2); h += txt(0, 0, "OCEANO ATLÂNTICO", 30, 400, "#1b2a6b", "middle", "letter-spacing='7' transform='translate(" + o[0].toFixed(0) + " " + o[1].toFixed(0) + ") rotate(-72)'");
    return h + "<path d='" + D_BA + "' fill='#fff' stroke='#1a1a1a' stroke-width='9' stroke-linejoin='round'/><path d='" + D_BA + "' fill='#fff' stroke='#fff' stroke-width='1.5'/></g>";
  }
  function figura(img, fonte, op) {   // versão completa, para exportar
    var h = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 " + W + " " + H + "' width='" + W + "' height='" + H + "' " + FT + ">" + DEFS + "<rect width='" + W + "' height='" + H + "' fill='#fff'/>" + baixo(img) + "<g clip-path='url(#av-cl)'>";
    h += grupos(img, op) + limites(img) + baias(img);
    return h + "</g>" + cima(fonte) + "</svg>";
  }

  // ------------------------------------------------------------ imagem de fundo: GOES (CPTEC/INPE) e modelos
  var CAN = [["1222", "Infravermelho realçado", "ams_realcada_alta", "Topos frios em azul, rosa e vermelho. Dia e noite."], ["1223", "Infravermelho colorido", "ams_col_alta", "Nuvens em branco sobre o continente verde. Dia e noite."],
    ["1102", "Visível", "ams_ret_ch02_alta", "Nuvens baixas e detalhes. Só de dia."], ["1208", "Vapor d'água 6,2 µm", "ams_ret_ch08_baixa", "Umidade em altos níveis: cavados e VCAN."], ["1209", "Vapor d'água 6,9 µm", "ams_ret_ch09_baixa", "Umidade em níveis médios e altos."]];
  var VARS = [["chuva24", "Chuva em 24 h (9h a 9h)"], ["chuva12", "Chuva em 12 h"], ["chuva6", "Chuva em 6 h"], ["chuva3", "Chuva em 3 h"], ["pw", "Água precipitável"], ["ur850", "Umidade em 850 hPa"], ["ur700", "Umidade em 700 hPa"], ["te850", "θe em 850 hPa"],
    ["cape", "CAPE"], ["li", "Índice de levantamento (LI)"], ["k", "Índice K"], ["tt", "Total Totals"], ["cis", "Cisalhamento"], ["cin", "CIN (só GFS)"], ["rajada", "Rajada a 10 m"], ["ur2", "Umidade a 2 m"], ["t2", "Temperatura a 2 m"]];
  var JAN = { chuva3: 3, chuva6: 6, chuva12: 12, chuva24: 24 }, MODS = [["ecmwf", "ECMWF"], ["gfs", "GFS"], ["icon", "ICON"]];
  var F = { t: "nada", can: "1222", hora: null, recente: null, mod: "ecmwf", v: "chuva24", vt: null, op: .5, inc: false, img: null, txt: "" }, CURTO = null, pedido = 0;
  function urlGoes(c, t, w) {
    var h = Math.round(w * (LAT0 - LAT1) / (LON1 - LON0)), d = new Date(t), dia = d.getUTCFullYear() + "/" + d2(d.getUTCMonth() + 1), arq = d.toISOString().replace(/\D/g, "").slice(0, 12);
    return "https://maps.cptec.inpe.br/mapserv?map=/oper/share/webdsa/webservice/anima_cpt.map&mode=map&srs=epsg4326&mapsize=" + w + "+" + h + "&mapext=" + [LON0, LAT1, LON1, LAT0].map(function (x) { return x.toFixed(4); }).join("+") +
      "&layers=%20img_" + c[0] + "%20&img_" + c[0] + "=/oper/share/goes/goes19/goes19_web/" + c[2] + "/" + dia + "/S1116" + c[0] + "_" + arq + ".jpg";
  }
  function pega(url) { return new Promise(function (ok, erro) { var i = new Image(), t = setTimeout(function () { erro(new Error("sem resposta")); i.src = ""; }, 30000); i.crossOrigin = "anonymous"; i.onload = function () { clearTimeout(t); ok(i); }; i.onerror = function () { clearTimeout(t); erro(new Error("indisponível")); }; i.src = url; }); }
  function horaLoc(t) { var s = loc(t); return dBR(s).slice(0, 5) + " " + s.slice(11, 16); }
  function utc(t) { return new Date(t).toISOString().slice(11, 16) + " UTC"; }
  function poeFundo(im, texto, aviso) {   // recorta na extensão da figura e guarda como data: (também serve para exportar)
    var c = document.createElement("canvas"); c.width = 1600; c.height = Math.round(1600 * MH / MW); var g = c.getContext("2d");
    g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
    if (im.rec) { var e = im.ext, kx = c.width / (LON1 - LON0), ky = c.height / (LAT0 - LAT1); g.drawImage(im.i, im.rec[0], im.rec[1], im.rec[2], im.rec[3], (e[0] - LON0) * kx, (LAT0 - e[3]) * ky, (e[1] - e[0]) * kx, (e[3] - e[2]) * ky); }
    else g.drawImage(im.i, 0, 0, c.width, c.height);
    F.img = c.toDataURL("image/jpeg", .9); F.txt = texto; fundoTela(); fundoInfo(texto, aviso);
  }
  function semFundo(m) { F.img = null; F.txt = ""; fundoTela(); fundoInfo("", m); }
  function fundoInfo(t, aviso) { $("av-ftxt").innerHTML = (t ? "<b>" + esc(t) + "</b>" : "") + (aviso ? "<span class='av-av' style='display:block'>" + esc(aviso) + "</span>" : ""); }
  function canal() { return CAN.filter(function (c) { return c[0] === F.can; })[0]; }
  function goes(acha) {   // acha = procura a mais recente, de 10 em 10 min, nas últimas 4 h
    var n = ++pedido, c = canal(); fundoInfo("Buscando a imagem do GOES…");
    function mostra(t) { return pega(urlGoes(c, t, 1500)).then(function (i) { if (n !== pedido) return; F.hora = t; if (acha) F.recente = t;
      var at = Math.round((Date.now() - t) / 6e4), av = acha && at > 60 ? "A imagem mais recente tem " + at + " min. O CPTEC está atrasado." : "";
      poeFundo({ i: i }, "GOES-19 " + c[1] + ", " + horaLoc(t) + " (hora da Bahia, " + utc(t) + ")", av); botoesFundo(); }); }
    if (!acha) return mostra(F.hora).catch(function () { if (n === pedido) { semFundo("Sem imagem às " + horaLoc(F.hora) + ". Tente outro horário; você pode continuar marcando."); botoesFundo(); } });
    var b = Math.floor(Date.now() / 6e5) * 6e5, k = 1;
    (function tenta() { if (n !== pedido) return; if (k > 24) { semFundo("O CPTEC não devolveu imagem das últimas 4 h neste canal. Você pode continuar marcando."); return; }
      var t = b - k * 6e5; pega(urlGoes(c, t, 8)).then(function () { return mostra(t); }).catch(function () { k++; tenta(); }); })();
  }
  function rod(m) { var r = CURTO && CURTO.modelos[m] && CURTO.modelos[m].rodada, k = r && r.match(/^(\d{4})-(\d\d)-(\d\d)T(\d\d)Z$/); return k ? Date.UTC(+k[1], k[2] - 1, +k[3], +k[4]) : NaN; }
  function horasMod() { var x = CURTO && CURTO.modelos[F.mod], l = (x && x.mapas.ne && x.mapas.ne[F.v]) || [], r = rod(F.mod); return l.map(function (h) { return r + h * 36e5; }); }
  function modelo() {
    var n = ++pedido;
    if (!CURTO) { fundoInfo("Buscando a lista dos mapas…"); fetch(URL_MOD, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }).then(function (j) { CURTO = j; if (n === pedido) { botoesFundo(); modelo(); } }).catch(function (e) { if (n === pedido) semFundo("Não foi possível buscar os mapas dos modelos (" + e.message + ")."); }); return; }
    var hs = horasMod(); if (!hs.length) { semFundo("Este modelo não tem esta variável na rodada atual."); botoesFundo(); return; }
    if (F.vt === null) F.vt = hs.filter(function (t) { return t >= Date.now(); })[0] || hs[hs.length - 1];
    F.vt = hs.reduce(function (a, t) { return Math.abs(t - F.vt) < Math.abs(a - F.vt) ? t : a; });
    botoesFundo();
    var r = rod(F.mod), p = Math.round((F.vt - r) / 36e5), nome = MODS.filter(function (m) { return m[0] === F.mod; })[0][1], j = JAN[F.v], vn = VARS.filter(function (v) { return v[0] === F.v; })[0][1].replace(" (9h a 9h)", "").replace(" (só GFS)", "");
    fundoInfo("Buscando o mapa do " + nome + "…");
    pega(URL_IMG + F.mod + "_ne_" + F.v + "_" + ("00" + p).slice(-3) + ".png?v=" + encodeURIComponent(CURTO.gerado_em || "")).then(function (i) {
      if (n !== pedido) return;
      // mapas/gerar_curto.py: figura 814x770, eixo com margem de 0,5 % e proporção de 14° S, de -50 a -33,5 e de -21,5 a -6,5
      var kx = i.naturalWidth / 814, ky = i.naturalHeight / 770, lw = 814 * .99, lh = lw * 15 / Math.cos(14 * Math.PI / 180) / 16.5;
      poeFundo({ i: i, rec: [4.07 * kx, (770 - lh) / 2 * ky, lw * kx, lh * ky], ext: [-50, -33.5, -21.5, -6.5] },
        nome + ", " + vn + (j ? ", de " + horaLoc(F.vt - j * 36e5) + " a " + horaLoc(F.vt) : ", " + horaLoc(F.vt)) + " (hora da Bahia). Rodada " + dBR(new Date(r).toISOString()).slice(0, 5) + " " + utc(r).replace(":00", ""));
    }).catch(function () { if (n === pedido) semFundo("Mapa indisponível neste horário. Você pode continuar marcando."); });
  }
  function chama(l, at, attr) { return l.map(function (x) { return "<button type='button' class='av-ch' data-" + attr + "='" + x[0] + "' aria-pressed='" + (x[0] === at) + "'" + (x[3] ? " title='" + esc(x[3]) + "'" : "") + ">" + esc(x[1]) + "</button>"; }).join(""); }
  function botoesFundo() {
    var h = "", hs;
    if (F.t === "goes") h = "<label class='av-cp'>Canal<select data-f='can'>" + CAN.map(function (c) { return "<option value='" + c[0] + "'" + (c[0] === F.can ? " selected" : "") + ">" + esc(c[1]) + "</option>"; }).join("") + "</select></label><p class='av-nota'>" + esc(canal()[3]) + "</p>" +
      "<div class='av-lin'><button type='button' class='av-bt' data-g='-6' title='1 hora antes'>−1 h</button><button type='button' class='av-bt' data-g='-1' title='10 minutos antes'>◀ 10 min</button><button type='button' class='av-bt' data-g='1'" + (F.hora && F.recente && F.hora >= F.recente ? " disabled" : "") + " title='10 minutos depois'>10 min ▶</button><button type='button' class='av-bt' data-g='0'>Mais recente</button></div>";
    if (F.t === "modelo") { hs = horasMod(); var i = hs.indexOf(F.vt);
      h = "<div class='av-lin' style='margin-bottom:8px'>" + chama(MODS, F.mod, "m") + "</div><label class='av-cp'>Variável<select data-f='v'>" + VARS.map(function (v) { return "<option value='" + v[0] + "'" + (v[0] === F.v ? " selected" : "") + ">" + esc(v[1]) + "</option>"; }).join("") + "</select></label>" +
        "<div class='av-lin' style='flex-wrap:nowrap'><button type='button' class='av-bt' data-h='-1' aria-label='Horário anterior'" + (i <= 0 ? " disabled" : "") + ">◀</button><input type='range' data-f='h' min='0' max='" + Math.max(0, hs.length - 1) + "' value='" + Math.max(0, i) + "' aria-label='Horário do mapa' style='flex:1;min-width:0'><button type='button' class='av-bt' data-h='1' aria-label='Próximo horário'" + (i < 0 || i >= hs.length - 1 ? " disabled" : "") + ">▶</button></div>" + legMod(); }
    $("av-fctl").innerHTML = h; $("av-fop").hidden = F.t === "nada"; $("av-ftxt").hidden = F.t === "nada";
    Array.prototype.forEach.call(RAIZ.querySelectorAll("[data-t]"), function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-t") === F.t); });
  }
  function legMod() {
    var L = CURTO && (CURTO.variaveis || {})[F.v]; if (!L || !L.cores) return "";
    var cs = (L.abaixo ? [L.abaixo] : []).concat(L.cores, L.acima ? [L.acima] : []), n = cs.length, a = L.abaixo ? 1 : 0;
    return "<div class='av-leg' aria-hidden='true'><div>" + cs.map(function (c) { return "<i style='background:" + c + "'></i>"; }).join("") + "</div><p>" + L.niveis.map(function (v, i) { return L.niveis.length > 9 && i % 2 ? "" : "<span style='left:" + ((i + a) / n * 100).toFixed(1) + "%'>" + String(v).replace(".", ",") + "</span>"; }).join("") + "</p></div><p class='av-nota'>" + esc(L.rot) + "</p>";
  }
  function trocaFundo() { pedido++; botoesFundo(); if (F.t === "goes") goes(true); else if (F.t === "modelo") modelo(); else semFundo(""); }

  // ------------------------------------------------------------ mapa na tela
  var SVG, EL = {}, VB = [0, 0, W, H], tick = 0;
  function fundoTela() {
    SVG.querySelector("#av-g0").innerHTML = baixo(F.img); SVG.classList.toggle("comimg", !!F.img); pinta(); cimaTela();
  }
  function cimaTela() { SVG.querySelector("#av-g3").innerHTML = cima(F.img && F.inc ? F.txt : ""); }
  function pinta() {
    SVG.querySelector("#av-g1").innerHTML = grupos(F.img, F.op) + limites(F.img) + baias(F.img);
  }
  function vista(x, y, w) { w = Math.max(W / 10, Math.min(W, w)); var h = w * H / W; VB = [Math.max(0, Math.min(W - w, x)), Math.max(0, Math.min(H - h, y)), w, h]; SVG.setAttribute("viewBox", VB.map(function (v) { return v.toFixed(1); }).join(" ")); $("av-zt").disabled = w >= W - 1; }
  function zoom(f, p) { p = p || [VB[0] + VB[2] / 2, VB[1] + VB[3] / 2]; var w = Math.max(W / 10, Math.min(W, VB[2] * f)), k = w / VB[2]; vista(p[0] - (p[0] - VB[0]) * k, p[1] - (p[1] - VB[1]) * k, w); }
  function ponto(ev) { var m = SVG.getScreenCTM().inverse(), p = SVG.createSVGPoint(); p.x = ev.clientX; p.y = ev.clientY; p = p.matrixTransform(m); return [p.x, p.y]; }
  function sob(ev) { var e = document.elementFromPoint(ev.clientX, ev.clientY); return e && e.getAttribute && RAIZ.contains(e) ? e.getAttribute("data-m") : null; }
  function dentro(p, l) { var c = false; for (var i = 0, j = l.length - 1; i < l.length; j = i++) if ((l[i][1] > p[1]) !== (l[j][1] > p[1]) && p[0] < (l[j][0] - l[i][0]) * (p[1] - l[i][1]) / (l[j][1] - l[i][1]) + l[i][0]) c = !c; return c; }
  function amostra(m) {   // pontos dentro do município, para medir quanto dele o desenho cobre
    if (m.am) return m.am; var b = m.bb, r = [], n = 9;
    for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) { var p = [b[0] + (i + .5) / n * (b[2] - b[0]), b[1] + (j + .5) / n * (b[3] - b[1])], c = false; m.an.forEach(function (a) { if (dentro(p, a)) c = !c; }); if (c) r.push(p); }
    return (m.am = r.length ? r : [m.an[0][0]]);
  }
  function noLaco(l) {
    var x = l.map(function (p) { return p[0]; }), y = l.map(function (p) { return p[1]; }), b = [Math.min.apply(0, x), Math.min.apply(0, y), Math.max.apply(0, x), Math.max.apply(0, y)];
    return MUN.filter(function (m) { if (m.bb[2] < b[0] || m.bb[0] > b[2] || m.bb[3] < b[1] || m.bb[1] > b[3]) return false; var a = amostra(m); return a.filter(function (p) { return dentro(p, l); }).length >= a.length * .3; }).map(function (m) { return m.cod; });
  }
  function ligaMapa() {
    var g = null, tip = $("av-tip"), cx = $("av-map"), LA = SVG.querySelector("#av-laco");
    SVG.addEventListener("pointerdown", function (ev) {
      fechaFicha(); if (ev.button === 2) return;
      var mover = FERR === "mover" || ev.button === 1, cod = sob(ev);
      if (mover) { g = { t: "m", x: ev.clientX, y: ev.clientY, v: VB.slice() }; ev.preventDefault(); }
      else if (FERR === "area") { g = { t: "a", l: [ponto(ev)] }; ev.preventDefault(); }
      else if (cod) { var liga = APAGA ? false : !((S.mun[cod] || 0) & ATIVO); g = { t: "c", liga: liga, v: {}, tq: ev.pointerType === "touch", cod: cod }; if (!g.tq) { guarda(); passa(cod); } }
      if (g && !(g.t === "c" && g.tq)) try { SVG.setPointerCapture(ev.pointerId); } catch (e) { /* ignora */ }
    });
    function passa(cod) { if (!cod || g.v[cod]) return; g.v[cod] = 1; poe(cod, ATIVO, g.liga); if (!tick) tick = requestAnimationFrame(function () { tick = 0; pinta(); }); }
    SVG.addEventListener("pointermove", function (ev) {
      var cod = sob(ev), m = PORCOD[cod];
      if (m && ev.pointerType !== "touch") { var r = cx.getBoundingClientRect(), k = S.mun[cod]; tip.hidden = false; tip.innerHTML = "<b>" + esc(m.n) + "</b><br>" + esc(m.reg) + (k ? "<br>" + esc(nomes(k).join(" + ")) : ""); var x = ev.clientX - r.left; tip.style.left = (x > r.width - 200 ? x - 14 - tip.offsetWidth : x + 14) + "px"; tip.style.top = Math.max(2, ev.clientY - r.top - 20 - tip.offsetHeight / 2) + "px"; } else tip.hidden = true;
      if (!g) return;
      if (g.t === "m") { var e = VB[2] / SVG.getBoundingClientRect().width; vista(g.v[0] - (ev.clientX - g.x) * e, g.v[1] - (ev.clientY - g.y) * e, VB[2]); }
      else if (g.t === "a") { g.l.push(ponto(ev)); LA.setAttribute("d", "M" + g.l.map(function (p) { return p[0].toFixed(0) + " " + p[1].toFixed(0); }).join("L") + "Z"); LA.style.stroke = APAGA ? "#333" : niv(ATIVO).c; }
      else if (g.t === "c" && !g.tq) passa(cod);
    });
    function fim(ev) {
      var a = g; g = null; if (!a) return;
      if (a.t === "a") { LA.setAttribute("d", ""); if (a.l.length > 5) { var c = noLaco(a.l); if (c.length) lote(c, !APAGA); else diz("Nenhum município dentro do desenho."); } }
      if (a.t === "c") { if (a.tq) { if (ev.type === "pointerup") lote([a.cod], a.liga); return; }
        muda(); var n = Object.keys(a.v); diz((n.length === 1 ? PORCOD[n[0]].n : n.length + " municípios") + (a.liga ? " em " : " fora de ") + niv(ATIVO).n + "."); }
    }
    SVG.addEventListener("pointerup", fim); SVG.addEventListener("pointercancel", function (ev) { if (g && g.t === "c" && g.tq) g = null; else fim(ev); });
    SVG.addEventListener("pointerleave", function () { tip.hidden = true; });
    SVG.addEventListener("wheel", function (ev) { if (!ev.ctrlKey && VB[2] >= W - 1 && ev.deltaY > 0) return; ev.preventDefault(); zoom(Math.exp(ev.deltaY * (ev.deltaMode ? .05 : .0016)), ponto(ev)); }, { passive: false });
    SVG.addEventListener("contextmenu", function (ev) { var c = sob(ev); if (!c) return; ev.preventDefault(); ficha(c, ev); });
  }
  function fechaFicha() { var f = $("av-ficha"); if (f) f.remove(); }
  function ficha(cod, ev) {   // botão direito: os três níveis de um município, de uma vez
    fechaFicha(); var m = PORCOD[cod], cx = $("av-map"), r = cx.getBoundingClientRect(), d = document.createElement("div");
    d.id = "av-ficha"; d.className = "av-pop"; d.setAttribute("role", "dialog"); d.setAttribute("aria-label", "Níveis de " + m.n);
    d.innerHTML = "<b>" + esc(m.n) + "</b>" + NIV.map(function (x) { return "<label><input type='checkbox' value='" + x.b + "'" + ((S.mun[cod] || 0) & x.b ? " checked" : "") + "><i style='background:" + x.c + "'></i>" + x.n + "</label>"; }).join("") + "<button type='button' class='av-bt'>Fechar</button>";
    cx.appendChild(d); d.style.left = Math.max(4, Math.min(r.width - d.offsetWidth - 4, ev.clientX - r.left)) + "px"; d.style.top = Math.max(4, Math.min(r.height - d.offsetHeight - 4, ev.clientY - r.top)) + "px";
    d.onchange = function (e) { var s = SOMA; SOMA = true; lote([cod], e.target.checked, +e.target.value); SOMA = s; }; d.querySelector("button").onclick = fechaFicha; d.querySelector("input").focus();
  }

  // ------------------------------------------------------------ lista agrupada
  function rotVal(x) { return S.val[x.id].ate ? "válido " + valTxt(x) : "sem validade"; }
  function colunas(l, n) { var q = Math.ceil(l.length / n), r = []; for (var i = 0; i < q; i++) { var a = []; for (var j = 0; j < n; j++) a.push(l[i + j * q] ? l[i + j * q].n : ""); r.push(a); } return r; }
  function porReg(l) { var g = {}; l.forEach(function (m) { (g[m.reg] = g[m.reg] || []).push(m.n); }); return Object.keys(g).sort(function (a, b) { return a.localeCompare(b, "pt-BR"); }).map(function (r) { return [r, g[r]]; }); }
  function listaTxt(so) {
    return NIV.slice().reverse().filter(function (x) { return (!so || so === x.b) && conj(x.b).length; }).map(function (x) {
      var l = conj(x.b), t = "MUNICÍPIOS EM ESTADO DE " + x.n.toUpperCase() + " (" + l.length + "), " + rotVal(x) + ":\r\n";
      return t + (FMT === "regiao" ? porReg(l).map(function (r) { return r[0] + ": " + junta(r[1]) + "."; }).join("\r\n") : junta(l.map(function (m) { return m.n; })) + ".");
    }).join("\r\n\r\n");
  }
  function listaHtml(so) {
    var f = "font-family:Calibri,Arial,sans-serif;font-size:11pt;";
    return NIV.slice().reverse().filter(function (x) { return (!so || so === x.b) && conj(x.b).length; }).map(function (x) {
      var l = conj(x.b), tit = "MUNICÍPIOS EM ESTADO DE " + x.n.toUpperCase();
      if (FMT === "tabela") return "<table border='1' cellspacing='0' cellpadding='3' style='border-collapse:collapse;width:100%;" + f + "'><tr><td colspan='4' align='center' bgcolor='" + x.c + "' style='background:" + x.c + "'><b>" + tit + "</b><br>" + esc(plural(l.length, "município", "municípios") + ", " + rotVal(x)) + "</td></tr>" +
        colunas(l, 4).map(function (r) { return "<tr>" + r.map(function (c) { return "<td width='25%'>" + (esc(c) || "&nbsp;") + "</td>"; }).join("") + "</tr>"; }).join("") + "</table><p>&nbsp;</p>";
      return "<p style='" + f + "'><b>" + tit + " (" + l.length + "), " + esc(rotVal(x)) + ":</b><br>" + (FMT === "regiao" ? porReg(l).map(function (r) { return "<b>" + esc(r[0]) + ":</b> " + esc(junta(r[1])) + "."; }).join("<br>") : esc(junta(l.map(function (m) { return m.n; }))) + ".") + "</p>";
    }).join("");
  }
  function copiaLista(so) {
    var h = listaHtml(so), t = listaTxt(so), st = $("av-lst");
    function ok() { st.textContent = "Lista copiada. No Word, use Ctrl+V."; } function ruim() { st.textContent = "Não foi possível copiar. Use Baixar .txt."; }
    if (window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([h], { type: "text/html" }), "text/plain": new Blob([t], { type: "text/plain" }) })]).then(ok, ruim);
    else if (navigator.clipboard) navigator.clipboard.writeText(t).then(ok, ruim); else ruim();
  }
  function lista() {
    var d = duplos(), n = marcados().length;
    $("av-lres").textContent = n ? plural(n, "município marcado", "municípios marcados") + (d.length ? "; " + d.length + " em mais de um nível" + (d.length <= 6 ? " (" + d.map(function (m) { return m.n; }).join(", ") + ")" : "") : "") + "." : "Nenhum município marcado ainda.";
    $("av-lista").innerHTML = NIV.slice().reverse().map(function (x) {
      var l = conj(x.b), nome = function (m) { var o = nomes((S.mun[m.cod] || 0) & ~x.b); return "<span class='av-mu' data-ver='" + m.cod + "'>" + esc(m.n) + (o.length ? " <small>+ " + esc(o.join(" + ")) + "</small>" : "") + "<button type='button' data-tira='" + m.cod + "' data-b='" + x.b + "' aria-label='Tirar " + esc(m.n) + " de " + x.n + "' title='Tirar de " + x.n + "'>×</button></span>"; };
      return "<div class='av-ca' style='border-top-color:" + x.c + "'><div class='av-lin' style='justify-content:space-between'><h5>" + x.n + " (" + l.length + ")</h5>" + (l.length ? "<button type='button' class='av-bt peq' data-cop='" + x.b + "'>Copiar</button>" : "") + "</div>" + (l.length ? "<p class='av-nota'>" + esc(rotVal(x).replace(/^./, function (c) { return c.toUpperCase(); })) + "</p>" +
        (FMT === "regiao" ? porReg(l).map(function (r) { return "<p class='av-rg'>" + esc(r[0]) + "</p><div>" + l.filter(function (m) { return m.reg === r[0]; }).map(nome).join("") + "</div>"; }).join("") : "<div>" + l.map(nome).join("") + "</div>") : "<p class='av-nota'>Nenhum município.</p>") + "</div>";
    }).join("");
    $("av-lc").disabled = $("av-lt").disabled = !n;
  }

  // ------------------------------------------------------------ busca / colar lista
  function dist(a, b) { var p = [], i, j; for (j = 0; j <= b.length; j++) p[j] = j; for (i = 1; i <= a.length; i++) { var q = p[0]; p[0] = i; for (j = 1; j <= b.length; j++) { var t = p[j]; p[j] = Math.min(p[j] + 1, p[j - 1] + 1, q + (a[i - 1] === b[j - 1] ? 0 : 1)); q = t; } } return p[b.length]; }
  function acha(s) {
    var k = norm(s); if (!k) return null;
    var e = MUN.filter(function (m) { return m.k === k; })[0]; if (e) return { m: e };
    if (k.length < 5) return null;
    var c = MUN.map(function (m) { return [dist(k, m.k), m]; }).filter(function (x) { return x[0] <= (k.length > 8 ? 2 : 1); }).sort(function (a, b) { return a[0] - b[0]; });
    return c.length && (c.length === 1 || c[0][0] < c[1][0]) ? { m: c[0][1], ap: s.trim() } : null;
  }
  function leLista(t) {
    var r = { cods: [], ap: [], nao: [] };
    function um(s) { s = s.replace(/^[\s.;]+|[\s.;]+$/g, ""); if (!s) return; var a = acha(s), p; if (!a && (p = s.lastIndexOf(" e ")) > 0) { um(s.slice(0, p)); um(s.slice(p + 3)); return; }
      if (!a) { r.nao.push(s); return; } if (a.ap) r.ap.push(a.ap + " = " + a.m.n); if (r.cods.indexOf(a.m.cod) < 0) r.cods.push(a.m.cod); }
    t.split(/[,;|\t\r\n]+/).forEach(um); return r;
  }

  // ------------------------------------------------------------ conferências e exportação
  function impede() {
    if (isNaN(ms(S.em))) return "Informe a data e a hora de emissão.";
    var u = usados(); if (!u.length) return "Marque pelo menos um município.";
    for (var i = 0; i < u.length; i++) { var v = S.val[u[i].id]; if (isNaN(ms(v.ate))) return "Informe a validade de " + u[i].n + "."; if (ms(v.ate) <= Math.max(ms(S.em), v.de ? ms(v.de) : 0)) return "A validade de " + u[i].n + " termina antes de começar."; }
    return "";
  }
  function per(x) { var v = S.val[x.id]; return [v.de ? ms(v.de) : ms(S.em), ms(v.ate)]; }
  function avisos() {
    var a = [], u = usados(), at = (Date.now() - ms(S.em)) / 36e5, d = duplos();
    if (Math.abs(at) > 1.5) a.push("A emissão está em " + dBR(S.em) + ", " + hBR(S.em) + ", longe da hora atual. Confira.");
    u.forEach(function (x) { if (per(x)[1] - per(x)[0] > 72 * 36e5) a.push("A validade de " + x.n + " passa de 72 h. Confira."); });
    var cruza = {}; d.forEach(function (m) { var l = NIV.filter(function (x) { return S.mun[m.cod] & x.b; }); for (var i = 0; i < l.length; i++) for (var j = i + 1; j < l.length; j++) { var p = per(l[i]), q = per(l[j]); if (p[0] < q[1] && q[0] < p[1]) cruza[m.cod] = 1; } });
    var nc = Object.keys(cruza).length; if (nc) a.push(plural(nc, "município está", "municípios estão") + " em mais de um nível no mesmo período. Se são períodos diferentes, ajuste as validades; se não, vale o nível mais alto.");
    var mx = conj(4).length; if (mx) a.push("Alerta Máximo em " + plural(mx, "município", "municípios") + ". Confira antes de divulgar.");
    if (S.tit.trim() && S.tit.trim().toUpperCase() !== tituloAuto()) a.push("O título foi editado. Confira se combina com os níveis marcados: " + junta(u.map(function (x) { return x.n; })) + ".");
    if (F.img && F.inc) a.push("A imagem de fundo vai sair na figura.");
    return a;
  }
  function crc(b) { var c = -1; for (var i = 0; i < b.length; i++) { c ^= b[i]; for (var k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; } return (c ^ -1) >>> 0; }
  function comTamanho(buf) {   // pHYs 300 dpi: 21 cm de largura no Word
    var a = new Uint8Array(buf), ch = new Uint8Array(21), v = new DataView(ch.buffer), ppm = 11811;
    v.setUint32(0, 9); ch.set([112, 72, 89, 115], 4); v.setUint32(8, ppm); v.setUint32(12, ppm); ch[16] = 1; v.setUint32(17, crc(ch.subarray(4, 17)));
    var o = new Uint8Array(a.length + 21); o.set(a.subarray(0, 33)); o.set(ch, 33); o.set(a.subarray(33), 54); return new Blob([o], { type: "image/png" });
  }
  function png() {
    return new Promise(function (ok, erro) {
      var im = new Image(), usa = F.img && F.inc;
      im.onload = function () { var c = document.createElement("canvas"); c.width = W; c.height = H; c.getContext("2d").drawImage(im, 0, 0, W, H); c.toBlob(function (b) { if (!b) return erro(new Error("o navegador não gerou a imagem")); b.arrayBuffer().then(comTamanho).then(ok, erro); }, "image/png"); };
      im.onerror = function () { erro(new Error("não foi possível desenhar a figura")); };
      im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(figura(usa ? F.img : null, usa ? F.txt : "", F.op));
    });
  }
  function nomeArq(ext) { return "aviso_" + (S.num.trim() ? S.num.trim().replace(/[^\w-]+/g, "-") + "_" : "") + S.em.slice(0, 10) + "_" + S.em.slice(11, 13) + "h" + S.em.slice(14, 16) + ext; }
  function baixa(b, nome) { var u = URL.createObjectURL(b), a = document.createElement("a"); a.href = u; a.download = nome; document.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); URL.revokeObjectURL(u); }, 2000); }
  function exporta(copia) {
    if (impede()) return; diz("Gerando a figura…");
    var nome = nomeArq(".png"), ass = assina(), p = png();
    function reg() { EXPO = ass; grava(ULTIMO, { mun: S.mun, em: S.em }); situacao(); }
    if (copia) {
      if (!window.ClipboardItem || !navigator.clipboard) { diz("Este navegador não copia imagens. Use Baixar figura."); return; }
      navigator.clipboard.write([new ClipboardItem({ "image/png": p })]).then(function () { reg(); diz("Figura copiada. No Word, use Ctrl+V."); }, function (e) { diz("Não foi possível copiar (" + e.message + "). Use Baixar figura.", 1); }); return;
    }
    p.then(function (b) { baixa(b, nome); reg(); diz("Figura gerada: " + nome); }).catch(function (e) { diz("Erro: " + e.message, 1); });
  }

  // ------------------------------------------------------------ tela
  var st = document.createElement("style"); st.textContent =
    "#inema-aviso{--az:#0b4f8a;--ln:#dde3ea;--tx2:#52606d;font-size:15px;color:#17212b}#inema-aviso *{box-sizing:border-box}#inema-aviso .av-grade{display:grid;grid-template-columns:minmax(320px,380px) minmax(0,1fr);gap:18px;align-items:start}" +
    "#inema-aviso h3{margin:0 0 4px;font-size:1.25em;color:var(--az)}#inema-aviso h4{margin:0 0 8px;font-size:1em}#inema-aviso h5{margin:0;font-size:1em}" +
    "#inema-aviso .av-bl{border:1px solid var(--ln);border-radius:12px;padding:12px 14px;margin:0 0 12px;background:#fff}#inema-aviso .av-nota{color:var(--tx2);font-size:14px;margin:4px 0}#inema-aviso .av-erro{color:#a5281b}" +
    "#inema-aviso .av-av{background:#fff6e0;border:1px solid #f0d28a;border-radius:8px;padding:6px 10px;margin:6px 0;font-size:14px;color:#5d4300}" +
    "#inema-aviso input:not([type=checkbox]):not([type=radio]):not([type=range]),#inema-aviso select,#inema-aviso textarea{font:inherit;width:100%;min-height:40px;padding:6px 9px;border:1px solid #9aa7b4;border-radius:10px;background:#fff;color:inherit}" +
    "#inema-aviso input[type=checkbox],#inema-aviso input[type=radio]{width:18px;height:18px;accent-color:var(--az);flex:none}#inema-aviso input[type=range]{accent-color:var(--az)}" +
    "#inema-aviso .av-cp{display:block;font-size:14px;font-weight:600;margin:0 0 8px}#inema-aviso .av-cp>*{font-weight:400;margin-top:3px}#inema-aviso .av-op{display:flex;gap:8px;align-items:center;margin:7px 0;cursor:pointer}" +
    "#inema-aviso .av-bt,#inema-aviso .av-ch{font:inherit;cursor:pointer;border:1px solid #9aa7b4;background:#fff;color:#17212b;border-radius:10px;padding:7px 12px;min-height:40px}#inema-aviso .av-bt.peq{min-height:32px;padding:3px 10px;font-size:14px}" +
    "#inema-aviso .av-bt.pri,#inema-aviso .av-ch[aria-pressed=true]{background:var(--az);border-color:var(--az);color:#fff;font-weight:600}#inema-aviso .av-bt:disabled{opacity:.45;cursor:not-allowed}" +
    "#inema-aviso :focus-visible{outline:3px solid var(--az);outline-offset:2px}#inema-aviso .av-lin{display:flex;flex-wrap:wrap;gap:7px;align-items:center}" +
    "#inema-aviso .av-nv{display:grid;grid-template-columns:repeat(3,1fr);gap:7px}#inema-aviso .av-nv button{font:inherit;font-weight:600;color:#111;cursor:pointer;min-height:54px;border:3px solid transparent;border-radius:10px;padding:4px 6px;line-height:1.15}#inema-aviso .av-nv button[aria-pressed=true]{border-color:#17212b;box-shadow:inset 0 0 0 2px #fff}#inema-aviso .av-nv small{display:block;font-weight:400;font-size:13px}" +
    "#inema-aviso .av-vl{border-left:6px solid;padding:2px 0 2px 9px;margin:9px 0}#inema-aviso .av-vl>b{display:block;font-size:14px}#inema-aviso .av-vl .av-2{display:grid;grid-template-columns:1fr;gap:4px}#inema-aviso .av-vl label{display:grid;grid-template-columns:34px 1fr;align-items:center;font-size:14px}" +
    "#inema-aviso .av-map{position:relative;border:1px solid var(--ln);border-radius:12px;overflow:hidden;background:#fff}#inema-aviso .av-map>svg{display:block;width:100%;height:auto;user-select:none;-webkit-user-select:none}#inema-aviso .av-map.area>svg,#inema-aviso .av-map.mover>svg{touch-action:none}#inema-aviso .av-map.area>svg{cursor:crosshair}#inema-aviso .av-map.mover>svg{cursor:move}#inema-aviso .av-map.clique [data-m]{cursor:pointer}" +
    "#inema-aviso [data-m]:hover{stroke:#0b4f8a;stroke-width:7}#inema-aviso #av-g3{pointer-events:none}#inema-aviso #av-laco{fill:#0b4f8a;fill-opacity:.12;stroke-width:9;stroke-dasharray:22 12;pointer-events:none;paint-order:stroke}" +
    "#inema-aviso .av-fx{display:flex;align-items:center;gap:8px;padding:7px 12px;font-weight:700;color:#111;border-radius:10px;margin:0 0 8px;min-height:40px}#inema-aviso .av-tip{position:absolute;pointer-events:none;background:#17212b;color:#fff;border-radius:8px;padding:5px 9px;font-size:13.5px;line-height:1.3;z-index:4;max-width:220px}" +
    "#inema-aviso .av-pop{position:absolute;z-index:5;background:#fff;border:1px solid #9aa7b4;border-radius:12px;box-shadow:0 8px 28px rgba(0,0,0,.25);padding:10px 14px;min-width:190px}#inema-aviso .av-pop label{display:flex;gap:8px;align-items:center;margin:8px 0;cursor:pointer}#inema-aviso .av-pop i{width:22px;height:16px;border:1px solid #888}" +
    "#inema-aviso .av-zm{position:absolute;right:14px;top:38%;display:flex;flex-direction:column;gap:5px;z-index:3}#inema-aviso .av-zm button{min-width:40px;padding:4px;font-weight:700}" +
    "#inema-aviso .av-cas{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-top:10px}#inema-aviso .av-ca{border:1px solid var(--ln);border-top:6px solid;border-radius:10px;padding:10px 12px}#inema-aviso .av-mu{display:inline-flex;align-items:center;gap:3px;background:#f2f5f8;border-radius:8px;padding:1px 2px 1px 8px;margin:0 5px 5px 0;font-size:14px}#inema-aviso .av-mu small{color:var(--tx2)}#inema-aviso .av-mu button{font:inherit;border:0;background:none;cursor:pointer;min-width:26px;min-height:26px;color:#52606d;border-radius:6px}#inema-aviso .av-mu button:hover{background:#dbe3ea;color:#a5281b}#inema-aviso .av-rg{font-weight:600;font-size:14px;margin:8px 0 4px}" +
    "#inema-aviso .av-leg div{display:flex;height:12px;border:1px solid #8a96a3;margin-top:8px}#inema-aviso .av-leg i{flex:1}#inema-aviso .av-leg p{position:relative;height:1.2em;margin:0;font-size:12px}#inema-aviso .av-leg span{position:absolute;transform:translateX(-50%)}" +
    "@media(max-width:900px){#inema-aviso .av-grade{grid-template-columns:minmax(0,1fr)}#inema-aviso .av-dir{order:-1}#inema-aviso .av-cas{grid-template-columns:minmax(0,1fr)}}";
  document.head.appendChild(st);

  function monta() {
    var regs = MUN.map(function (m) { return m.reg; }).filter(function (r, i, a) { return a.indexOf(r) === i; }).sort(function (a, b) { return a.localeCompare(b, "pt-BR"); }), ters = MUN.map(function (m) { return m.ter; }).filter(function (r, i, a) { return r && a.indexOf(r) === i; }).sort(function (a, b) { return a.localeCompare(b, "pt-BR"); });
    function chk(id, r, v) { return "<label class='av-op'><input type='checkbox' id='" + id + "'" + (v ? " checked" : "") + "> " + r + "</label>"; }
    RAIZ.innerHTML = "<h3>Mapa de aviso meteorológico</h3><p class='av-nota' style='margin-bottom:12px'>Escolha o nível e marque os municípios no mapa. A figura e a lista saem sempre da mesma marcação.</p>" +
      "<div id='av-ant'></div><div class='av-grade'><div>" +
      "<div class='av-bl'><h4>1. Nível e municípios</h4><div class='av-nv' id='av-nv' role='group' aria-label='Nível'></div>" +
      "<div class='av-lin' style='margin:10px 0 6px' id='av-ac'><button type='button' class='av-ch' data-a='0'>Marcar</button><button type='button' class='av-ch' data-a='1'>Apagar</button></div>" +
      chk("av-soma", "Manter o município nos outros níveis", SOMA) + "<p class='av-nota'>Desmarque para trocar de nível em vez de somar. Com o botão direito no mapa, você vê os três níveis de um município.</p>" +
      "<label class='av-cp'>Região climática ou território<select id='av-rg'><option value=''>Escolher…</option><optgroup label='Regiões climáticas'>" + regs.map(function (r) { return "<option value='r|" + esc(r) + "'>" + esc(r) + "</option>"; }).join("") + "</optgroup><optgroup label='Territórios de identidade'>" + ters.map(function (r) { return "<option value='t|" + esc(r) + "'>" + esc(r) + "</option>"; }).join("") + "</optgroup><option value='x'>Bahia inteira</option></select></label>" +
      "<label class='av-cp'>Nomes (um ou uma lista colada)<textarea id='av-bu' rows='2' placeholder='Ex.: Ilhéus, Itabuna, Una'></textarea></label><button type='button' class='av-bt' id='av-bb'>Aplicar nomes</button><div id='av-br' class='av-nota' role='status'></div></div>" +
      "<div class='av-bl'><h4>2. Imagem de apoio</h4><div class='av-lin' style='margin-bottom:8px'>" + chama([["nada", "Nenhuma"], ["goes", "Satélite GOES"], ["modelo", "Modelos"]], F.t, "t") + "</div><div id='av-fctl'></div><p class='av-nota' id='av-ftxt' role='status' hidden></p>" +
      "<div id='av-fop' hidden><label class='av-cp'>Cor das marcações sobre a imagem<input type='range' id='av-op' min='0' max='100' step='5' value='" + F.op * 100 + "' style='width:100%'></label>" + chk("av-inc", "Incluir a imagem na figura", F.inc) + "<p class='av-nota'>Sem marcar, a imagem é só para apoio e não sai na figura. No GOES, topos de nuvem altos aparecem deslocados alguns quilômetros da posição real: deixe uma margem.</p></div></div>" +
      "<div class='av-bl'><h4>3. Emissão e validade</h4><label class='av-cp'>Número do aviso (opcional)<input id='av-num' placeholder='Ex.: 077/2026' autocomplete='off'></label><label class='av-cp'>Emitido em<input type='datetime-local' id='av-em'></label><div id='av-val'></div>" +
      "<div class='av-lin' style='margin-top:6px'><span class='av-nota'>Validade de todos:</span><button type='button' class='av-bt peq' data-v='24'>24 h</button><button type='button' class='av-bt peq' data-v='48'>48 h</button><button type='button' class='av-bt peq' data-v='11'>até 11h de amanhã</button></div></div>" +
      "<div class='av-bl'><h4>4. Figura</h4><label class='av-cp'>Título (vazio = automático)<input id='av-tit' autocomplete='off'></label>" + chk("av-ct", "Logo da Climatempo", S.ct) + chk("av-lim", "Limites dos municípios", S.lim) + chk("av-cid", "Principais cidades", S.cid) + chk("av-base", "Escala, norte e base cartográfica (Sirgas)", S.base) + "</div></div>" +
      "<div class='av-dir'><div class='av-fx' id='av-fx' role='status'></div><div class='av-lin' style='margin-bottom:8px'>" + chama([["clique", "Clicar ou arrastar", 0, "Cada município clicado liga ou desliga o nível; arraste para marcar vários"], ["area", "Desenhar área", 0, "Contorne a área: entram os municípios com pelo menos 30 % dentro"], ["mover", "Mover mapa", 0, "Arraste para mover o mapa ampliado"]], FERR, "ferr") +
      "<button type='button' class='av-bt' id='av-un' title='Ctrl+Z'>↶ Desfazer</button><button type='button' class='av-bt' id='av-re' title='Ctrl+Y'>↷ Refazer</button><button type='button' class='av-bt' id='av-lp'>Limpar</button></div>" +
      "<div class='av-map clique' id='av-map'><svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 " + W + " " + H + "' " + FT + " role='img' aria-label='Mapa da Bahia com os municípios em aviso'>" + DEFS + "<rect width='" + W + "' height='" + H + "' fill='#fff'/><g id='av-g0'></g><g clip-path='url(#av-cl)'><g id='av-g1' pointer-events='none'></g><g id='av-gm'>" + MUN.map(function (m) { return "<path data-m='" + m.cod + "' d='" + m.d + "' fill='transparent' fill-rule='evenodd'/>"; }).join("") + "</g></g><path id='av-laco' d=''/><g id='av-g3'></g></svg>" +
      "<div class='av-zm'><button type='button' class='av-bt' data-z='.6' aria-label='Aproximar'>+</button><button type='button' class='av-bt' data-z='1.7' aria-label='Afastar'>−</button><button type='button' class='av-bt' id='av-zt' aria-label='Ver tudo' title='Ver tudo' disabled>⟲</button></div><div class='av-tip' id='av-tip' hidden></div></div>" +
      "<div id='av-avs' style='margin-top:8px'></div><div class='av-lin' style='margin:10px 0 4px'><button type='button' class='av-bt pri' id='av-bx'>⤓ Baixar figura (PNG)</button><button type='button' class='av-bt' id='av-cpf'>Copiar figura</button></div><p class='av-nota' id='av-st' role='status'></p></div></div>" +
      "<div class='av-bl' style='margin-top:14px'><div class='av-lin' style='justify-content:space-between'><h4 style='margin:0'>Lista de municípios por nível</h4><div class='av-lin' id='av-fmt'></div></div><p class='av-nota' id='av-lres' role='status'></p><div class='av-lin'><button type='button' class='av-bt pri' id='av-lc'>Copiar lista para o Word</button><button type='button' class='av-bt' id='av-lt'>Baixar .txt</button><span class='av-nota' id='av-lst' role='status'></span></div><div class='av-cas' id='av-lista'></div></div>";
    SVG = RAIZ.querySelector("#av-map>svg"); Array.prototype.forEach.call(SVG.querySelectorAll("[data-m]"), function (e) { EL[e.getAttribute("data-m")] = e; });
    $("av-val").innerHTML = NIV.map(function (x) { return "<div class='av-vl' data-vl='" + x.id + "' style='border-color:" + x.c + "'><b>" + x.n + "</b><div class='av-2'><label>até<input type='datetime-local' data-ate='" + x.id + "' aria-label='" + x.n + ": válido até'></label><label>de<input type='datetime-local' data-de='" + x.id + "' aria-label='" + x.n + ": válido a partir de (vazio = emissão)' title='Vazio = desde a emissão'></label></div></div>"; }).join("");
    campos(); liga(); ligaMapa(); botoesFundo();
    if (ANT) { $("av-ant").innerHTML = "<div class='av-av'>Há uma marcação anterior neste navegador (" + (ANT.em ? dBR(ANT.em) + ", " : "") + plural(Object.keys(ANT.mun).length, "município", "municípios") + "). <button type='button' class='av-bt peq'>Usar os municípios</button> <span>A data e as validades não são copiadas.</span></div>";
      $("av-ant").querySelector("button").onclick = function () { guarda(); S.mun = {}; Object.keys(ANT.mun).forEach(function (c) { if (PORCOD[c]) S.mun[c] = ANT.mun[c] & 7; }); $("av-ant").innerHTML = ""; muda(); }; }
    fundoTela(); muda(true);
  }
  function campos() { $("av-num").value = S.num; $("av-em").value = S.em; $("av-tit").value = S.tit; NIV.forEach(function (x) { RAIZ.querySelector("[data-ate='" + x.id + "']").value = S.val[x.id].ate; RAIZ.querySelector("[data-de='" + x.id + "']").value = S.val[x.id].de; }); }
  function nivel() {
    $("av-nv").innerHTML = NIV.map(function (x, i) { return "<button type='button' data-n='" + x.b + "' aria-pressed='" + (ATIVO === x.b) + "' style='background:" + x.c + "' title='Tecla " + (i + 1) + "'>" + (ATIVO === x.b ? "✓ " : "") + x.n + "<small>" + plural(conj(x.b).length, "município", "municípios") + "</small></button>"; }).join("");
    Array.prototype.forEach.call(RAIZ.querySelectorAll("[data-a]"), function (b) { b.setAttribute("aria-pressed", (b.getAttribute("data-a") === "1") === APAGA); });
    var f = $("av-fx"); f.style.background = APAGA ? "#e3e8ed" : niv(ATIVO).c; f.textContent = FERR === "mover" ? "Movendo o mapa" : (APAGA ? "Apagando: " : "Marcando: ") + niv(ATIVO).n;
  }
  function liga() {
    var on = function (id, ev, f) { $(id)["on" + ev] = f; };
    on("av-nv", "click", function (e) { var b = e.target.closest("[data-n]"); if (b) { ATIVO = +b.getAttribute("data-n"); nivel(); RAIZ.querySelector("[data-n='" + ATIVO + "']").focus({ preventScroll: true }); } });
    on("av-ac", "click", function (e) { var b = e.target.closest("[data-a]"); if (b) { APAGA = b.getAttribute("data-a") === "1"; nivel(); } });
    on("av-soma", "change", function () { SOMA = this.checked; });
    on("av-rg", "change", function () { var v = this.value; if (!v) return; var l = MUN.filter(function (m) { return v === "x" || (v[0] === "r" ? m.reg : m.ter) === v.slice(2); }); lote(l.map(function (m) { return m.cod; }), !APAGA); this.value = ""; });
    on("av-bb", "click", function () { var r = leLista($("av-bu").value); if (!r.cods.length && !r.nao.length) return; if (r.cods.length) lote(r.cods, !APAGA);
      $("av-br").innerHTML = esc(plural(r.cods.length, "município ", "municípios ") + (APAGA ? "apagado(s) de " : "em ") + niv(ATIVO).n + ".") + (r.ap.length ? "<br>Conferir a grafia: " + esc(r.ap.join("; ")) + "." : "") + (r.nao.length ? "<br><span class='av-erro'>Não encontrados: " + esc(r.nao.join("; ")) + ".</span>" : ""); if (!r.nao.length) $("av-bu").value = ""; });
    Array.prototype.forEach.call(RAIZ.querySelectorAll("[data-t]"), function (b) { b.onclick = function () { F.t = b.getAttribute("data-t"); trocaFundo(); }; });
    on("av-fctl", "change", function (e) { var f = e.target.getAttribute("data-f"); if (f === "can") { F.can = e.target.value; if (F.hora && F.hora !== F.recente) goes(false); else goes(true); botoesFundo(); } if (f === "v") { F.v = e.target.value; modelo(); } if (f === "h") { F.vt = horasMod()[+e.target.value]; modelo(); } });
    on("av-fctl", "click", function (e) { var b = e.target.closest("button"); if (!b) return; if (b.hasAttribute("data-m")) { F.mod = b.getAttribute("data-m"); modelo(); }
      if (b.hasAttribute("data-h")) { var hs = horasMod(); F.vt = hs[Math.max(0, Math.min(hs.length - 1, hs.indexOf(F.vt) + +b.getAttribute("data-h")))]; modelo(); }
      if (b.hasAttribute("data-g")) { var g = +b.getAttribute("data-g"); if (!g || !F.hora) goes(true); else { F.hora = Math.min(F.recente || Infinity, F.hora + g * 6e5); goes(false); } } });
    on("av-op", "input", function () { F.op = this.value / 100; pinta(); }); on("av-inc", "change", function () { F.inc = this.checked; cimaTela(); situacao(); });
    on("av-num", "input", function () { S.num = this.value; muda(); }); on("av-em", "change", function () { S.em = this.value; muda(); }); on("av-tit", "input", function () { S.tit = this.value; muda(); });
    on("av-val", "change", function (e) { var a = e.target.getAttribute("data-ate"), d = e.target.getAttribute("data-de"); if (a) S.val[a].ate = e.target.value; if (d) S.val[d].de = e.target.value; muda(); });
    Array.prototype.forEach.call(RAIZ.querySelectorAll("[data-v]"), function (b) { b.onclick = function () { var v = +b.getAttribute("data-v"), t = isNaN(ms(S.em)) ? Date.now() : ms(S.em), f = v === 11 ? loc(t + 864e5).slice(0, 10) + "T11:00" : loc(t + v * 36e5); NIV.forEach(function (x) { S.val[x.id] = { de: "", ate: f }; }); campos(); muda(); }; });
    ["ct", "lim", "cid", "base"].forEach(function (k) { on("av-" + k, "change", function () { S[k] = this.checked; muda(); }); });
    Array.prototype.forEach.call(RAIZ.querySelectorAll("[data-ferr]"), function (b) { b.onclick = function () { FERR = b.getAttribute("data-ferr"); $("av-map").className = "av-map " + FERR; Array.prototype.forEach.call(RAIZ.querySelectorAll("[data-ferr]"), function (x) { x.setAttribute("aria-pressed", x === b); }); nivel(); }; });
    on("av-un", "click", function () { volta(DESF, REF); }); on("av-re", "click", function () { volta(REF, DESF); }); on("av-lp", "click", function () { if (!marcados().length) return; guarda(); S.mun = {}; muda(); diz("Marcação limpa. Use Desfazer para voltar."); });
    Array.prototype.forEach.call(RAIZ.querySelectorAll("[data-z]"), function (b) { b.onclick = function () { zoom(+b.getAttribute("data-z")); }; }); on("av-zt", "click", function () { vista(0, 0, W); });
    on("av-bx", "click", function () { exporta(false); }); on("av-cpf", "click", function () { exporta(true); }); on("av-lc", "click", function () { copiaLista(); });
    on("av-lt", "click", function () { baixa(new Blob(["\ufeff" + linhas().join("\r\n") + "\r\n\r\n" + listaTxt() + "\r\n"], { type: "text/plain;charset=utf-8" }), nomeArq(".txt")); });
    on("av-fmt", "click", function (e) { var b = e.target.closest("[data-fm]"); if (b) { FMT = b.getAttribute("data-fm"); formato(); lista(); } });
    on("av-lista", "click", function (e) { var b = e.target.closest("button"); if (!b) return; if (b.hasAttribute("data-tira")) lote([b.getAttribute("data-tira")], false, +b.getAttribute("data-b")); if (b.hasAttribute("data-cop")) copiaLista(+b.getAttribute("data-cop")); });
    on("av-lista", "mouseover", function (e) { var m = e.target.closest("[data-ver]"); realca(m && m.getAttribute("data-ver")); }); on("av-lista", "mouseleave", function () { realca(null); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") fechaFicha();
      if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target.tagName || "")) || !RAIZ.isConnected) return;
      if ((e.ctrlKey || e.metaKey) && /^z$/i.test(e.key)) { e.preventDefault(); if (e.shiftKey) volta(REF, DESF); else volta(DESF, REF); } else if ((e.ctrlKey || e.metaKey) && /^y$/i.test(e.key)) { e.preventDefault(); volta(REF, DESF); }
      else if (!e.ctrlKey && !e.altKey && !e.metaKey && /^[123]$/.test(e.key)) { ATIVO = [1, 2, 4][e.key - 1]; nivel(); }
    });
    formato();
  }
  function realca(c) { Array.prototype.forEach.call(SVG.querySelectorAll(".rlc"), function (e) { e.classList.remove("rlc"); e.removeAttribute("stroke"); e.removeAttribute("stroke-width"); }); if (c && EL[c]) { EL[c].classList.add("rlc"); EL[c].setAttribute("stroke", "#0b4f8a"); EL[c].setAttribute("stroke-width", 14); } }
  function formato() { $("av-fmt").innerHTML = chama([["tabela", "Tabela"], ["corrida", "Lista corrida"], ["regiao", "Por região"]], FMT, "fm"); }
  function situacao() {
    var im = impede(); $("av-bx").disabled = $("av-cpf").disabled = !!im;
    var a = im ? [] : avisos(); if (EXPO && EXPO !== assina()) a.unshift("A figura já exportada está desatualizada: houve mudança depois dela. Exporte de novo e copie a lista outra vez.");
    $("av-avs").innerHTML = a.map(function (x) { return "<div class='av-av'>" + esc(x) + "</div>"; }).join(""); return im;
  }
  function muda(inicio) {
    if (!inicio) grava(GUARDA, S);
    nivel(); pinta(); cimaTela(); lista(); var u = usados();
    NIV.forEach(function (x) { RAIZ.querySelector("[data-vl='" + x.id + "']").hidden = u.length > 0 && u.indexOf(x) < 0; });
    $("av-tit").placeholder = tituloAuto(); $("av-un").disabled = !DESF.length; $("av-re").disabled = !REF.length; diz(situacao());
  }

  // ------------------------------------------------------------ carga
  function imagem(url) {
    return fetch(url).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.blob(); }).then(function (b) {
      return new Promise(function (ok, erro) { var f = new FileReader(); f.onload = function () { var i = new Image(); i.onload = function () { ok({ u: f.result, w: i.naturalWidth, h: i.naturalHeight }); }; i.onerror = erro; i.src = f.result; }; f.onerror = erro; f.readAsDataURL(b); }); });
  }
  function json(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }); }
  function traco(a) { return "M" + a.map(function (q) { return q[0].toFixed(1) + " " + q[1].toFixed(1); }).join("L") + "Z"; }
  RAIZ.innerHTML = "<p class='av-nota' role='status'>Carregando o mapa de aviso…</p>";
  Promise.all([json(BASE + "comum/municipios.json"), json(BASE + "mapas/uf_br.geojson"), imagem(BASE + "pagina/logo-inema.png"), imagem(BASE + "figura/logo-climatempo.png"), json(BASE + "mapas/oceano.geojson")]).then(function (v) {
    MUN = v[0].f.map(function (f) {
      var an = f.g.map(function (a) { return a.map(function (q) { return px(q[0], q[1]); }); }), b = [1e9, 1e9, -1e9, -1e9];
      an.forEach(function (a) { a.forEach(function (p) { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); }); });
      return { cod: String(f.cod), n: f.n, reg: f.reg, ter: f.ter, k: norm(f.n), an: an, bb: b, d: an.map(traco).join("") };
    }).sort(function (a, b) { return a.n.localeCompare(b.n, "pt-BR"); });
    MUN.forEach(function (m) { PORCOD[m.cod] = m; D_BA += m.d; });
    v[1].features.forEach(function (f) {
      if (f.properties.nome === "Bahia") return;
      (f.geometry.type === "MultiPolygon" ? f.geometry.coordinates : [f.geometry.coordinates]).forEach(function (p) { p.forEach(function (a) {
        if (a.some(function (q) { return q[0] > LON0 - 1 && q[0] < LON1 + 1 && q[1] < LAT0 + 1 && q[1] > LAT1 - 1; })) D_UF += traco(a.map(function (q) { return px(q[0], q[1]); })); }); });
    });
    v[4].features.forEach(function (f) { (f.geometry.type === "MultiPolygon" ? f.geometry.coordinates : [f.geometry.coordinates]).forEach(function (p) { D_MAR += p.map(function (a) { return traco(a.map(function (q) { return px(q[0], q[1]); })); }).join(""); }); });
    LOGO = { inema: v[2], ct: v[3] }; monta();
  }).catch(function (e) { RAIZ.innerHTML = "<p class='av-nota av-erro' role='alert'>Não foi possível carregar a ferramenta (" + esc(e.message) + "). Recarregue a página.</p>"; });
})();
