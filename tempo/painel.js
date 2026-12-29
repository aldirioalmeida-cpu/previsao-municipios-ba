/* Painel Tempo nas estações — INEMA / Meteorologia.
   Chuva das últimas horas (INEMA, INMET, Cemaden, ANA, particulares), temperatura, umidade e vento (INEMA, INMET, aeroportos, particulares) e o histórico mês a mês.
   Dados: ramo dados-tempo, gerado de hora em hora por telemetria/gera_tempo.py: telemetria/tempo/agora.json, particulares.json (Sigma), estado.json, hist/<cod>.json,
   ano/AAAA.json (todas as estações, mês a mês) e dia/AAAA-MM.json (dia a dia, últimos 400 dias).
   As particulares têm hist, dia e ano à parte, em telemetria/tempo/particulares/: nunca entram nos extremos (estado.json) nem nos arquivos para baixar.
   A chuva daqui vale só para as últimas horas: a do dia é a do SEIA, com fechamento às 9h (painel Chuva nas estações). Só a das particulares, que não estão no SEIA, tem histórico aqui.
   Endereço: ?ver=<variável> &estacao=<código> &aba=historico &municipio=<nome> &vis=valores &periodo=AAAA|AAAA-MM|AAAA-MM-DD &medida=<medida> &particulares=nao */
(function () {
  "use strict";
  var RAIZ = document.getElementById("inema-tempo"); if (!RAIZ || !window.INEMA || RAIZ.getAttribute("data-ok")) return; RAIZ.setAttribute("data-ok", "1");
  var I = window.INEMA, esc = I.esc, TESTE = window.INEMA_TN_BASE, BASE = null, D = null, E = [], POR = {}, EST = null, HIST = {}, L = null, MA = null, MH = null, seq = 0, seqH = 0, ARQ = {};
  var BA = [[-18.4, -46.7], [-8.5, -37.3]], MES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"], M3 = MES.map(function (m) { return m.slice(0, 3); });
  var S = { aba: "agora", v: "c24", redes: { INEMA: 1, INMET: 1, CEMADEN: 1, ANA: 1, AEROPORTO: 1, PARTICULAR: 1 }, sel: null, h: null, hs: null, ord: { k: null, desc: true }, hv: "tm", mes: null, vis: "pontos", fundo: "claro", cam: { mun: 1 }, hm: null, pt: "mes", pm: null, pa: null, pd: null, med: "tm", hord: null, todas: false, tt: false };
  var CI = {}, ATRASO = 3, REDE = { CEMADEN: "Cemaden", AEROPORTO: "Aeroporto", PARTICULAR: "Particular" }, SO_CHUVA = { CEMADEN: 1, ANA: 1 };
  function rn(e) { return REDE[e.rede] || e.rede; }

  // ---------- variáveis do mapa ----------
  var FX = {
    chuva: { c: ["#f4f6f8", "#cfe3f5", "#93c0e6", "#4a90cc", "#1f5fa8", "#6a2c91"], q: [.1, 5, 15, 30, 60], t: ["sem chuva", "até 5", "5 a 15", "15 a 30", "30 a 60", "60 ou mais"] },
    dia: { c: ["#f4f6f8", "#cfe3f5", "#93c0e6", "#4a90cc", "#1f5fa8", "#6a2c91"], q: [.1, 10, 30, 50, 100], t: ["sem chuva", "até 10", "10 a 30", "30 a 50", "50 a 100", "100 ou mais"] },   // 12 h, 24 h e desde as 9h
    chmes: { c: ["#f4f6f8", "#cfe3f5", "#93c0e6", "#4a90cc", "#1f5fa8", "#6a2c91"], q: [.1, 25, 50, 100, 200], t: ["sem chuva", "até 25", "25 a 50", "50 a 100", "100 a 200", "200 ou mais"] },
    chano: { c: ["#f4f6f8", "#cfe3f5", "#93c0e6", "#4a90cc", "#1f5fa8", "#6a2c91"], q: [.1, 300, 600, 900, 1300], t: ["sem chuva", "até 300", "300 a 600", "600 a 900", "900 a 1.300", "1.300 ou mais"] },
    temp: { c: ["#27306e", "#3b5fa8", "#7fa9d6", "#c9dcec", "#fbe9b0", "#f7bd6a", "#ee8f45", "#d4532a", "#a31d1d", "#560b2e"], q: [10, 14, 18, 22, 26, 30, 34, 38, 41], t: ["abaixo de 10", "10 a 14", "14 a 18", "18 a 22", "22 a 26", "26 a 30", "30 a 34", "34 a 38", "38 a 41", "41 ou mais"] },
    umid: { c: ["#7a3d0c", "#b9722d", "#e2b877", "#dfe9e6", "#7dbab0", "#1f7a6e"], q: [20, 30, 40, 60, 80], t: ["abaixo de 20", "20 a 30", "30 a 40", "40 a 60", "60 a 80", "80 ou mais"] },
    vento: { c: ["#eef2f5", "#cdd9c4", "#94b77d", "#d9a514", "#cf5a17", "#7d1a4b"], q: [10, 20, 40, 60, 80], t: ["abaixo de 10", "10 a 20", "20 a 40", "40 a 60", "60 a 80", "80 ou mais"] },
    vmed: { c: ["#f3f1f7", "#d9cfe8", "#b39fd3", "#8a6dba", "#63439a", "#3a1f6b"], q: [4, 8, 12, 16, 20], t: ["abaixo de 4", "4 a 8", "8 a 12", "12 a 16", "16 a 20", "20 ou mais"] }   // vento médio: cores próprias, porque os valores são bem menores que os da rajada
  };
  var G = [["chuva", "Chuva", "mm"], ["temp", "Temperatura", "°C"], ["umid", "Umidade", "%"], ["vento", "Vento", "km/h"]];
  // chave: [grupo, rótulo do botão, título do mapa, casas, menor primeiro na lista]
  var V = {
    c1: ["chuva", "1 hora", "Chuva na última hora", 1], c3: ["chuva", "3 h", "Chuva nas últimas 3 horas", 1], c6: ["chuva", "6 h", "Chuva nas últimas 6 horas", 1], c12: ["chuva", "12 h", "Chuva nas últimas 12 horas", 1],
    c24: ["chuva", "24 h", "Chuva nas últimas 24 horas", 1], c9: ["chuva", "Desde as 9h", "Chuva desde o fechamento das 9h (parcial)", 1],
    t: ["temp", "Agora", "Temperatura na última leitura", 1], tx: ["temp", "Máxima de hoje", "Maior temperatura de hoje, até agora", 1], tn: ["temp", "Mínima de hoje", "Menor temperatura de hoje, até agora", 1, 1],
    txo: ["temp", "Máxima de ontem", "Maior temperatura de ontem", 1], tno: ["temp", "Mínima de ontem", "Menor temperatura de ontem", 1, 1],
    ur: ["umid", "Agora", "Umidade do ar na última leitura", 0, 1], un: ["umid", "Menor de hoje", "Menor umidade de hoje, até agora", 0, 1], uno: ["umid", "Menor de ontem", "Menor umidade de ontem", 0, 1],
    v: ["vento", "Agora", "Vento médio na última leitura", 0], raj: ["vento", "Rajada de hoje", "Maior rajada de hoje, até agora", 0], rajo: ["vento", "Rajada de ontem", "Maior rajada de ontem", 0]
  };
  var DIAK = { tx: ["hoje", "t_max", "hora_t_max"], tn: ["hoje", "t_min", "hora_t_min"], txo: ["ontem", "t_max", "hora_t_max"], tno: ["ontem", "t_min", "hora_t_min"], un: ["hoje", "ur_min", "hora_ur_min"], uno: ["ontem", "ur_min", "hora_ur_min"], raj: ["hoje", "rajada", "hora_rajada"], rajo: ["ontem", "rajada", "hora_rajada"] };
  var HV = { tm: ["Temperatura média", "temperatura média do mês", 1, "°C", "temp", 1], tx: ["Temperatura máxima", "maior temperatura do mês", 4, "°C", "temp", 2], tn: ["Temperatura mínima", "menor temperatura do mês", 6, "°C", "temp", 4], ur: ["Umidade média", "umidade média do mês", 9, "%", "umid", 8], un: ["Menor umidade", "menor umidade do mês", 10, "%", "umid", 8], raj: ["Maior rajada", "maior rajada do mês", 14, "km/h", "vento", 16], ch: ["Chuva", "chuva do mês", 19, "mm", "chmes", 32] };
  // mapa do histórico: [nome, posição do valor em CAMPOS_MES, posição do dia do extremo, posição dos dias com leitura, marca de incompleto, grupo, unidade, casas, menor primeiro, série diária, nome no dia, é soma]
  var MD = {
    tm: ["Temperatura média", 1, 0, 0, 1, "temp", "°C", 1, 0, "tm"], tx: ["Maior temperatura", 4, 5, 16, 2, "temp", "°C", 1, 0, "tx", "Temperatura máxima"], txm: ["Média das máximas", 2, 0, 16, 2, "temp", "°C", 1, 0],
    tn: ["Menor temperatura", 6, 7, 17, 4, "temp", "°C", 1, 1, "tn", "Temperatura mínima"], tnm: ["Média das mínimas", 3, 0, 17, 4, "temp", "°C", 1, 1],
    ur: ["Umidade média", 9, 0, 8, 8, "umid", "%", 0, 1, "ur"], un: ["Menor umidade", 10, 11, 8, 8, "umid", "%", 0, 1, "un"], v: ["Vento médio", 13, 0, 12, 0, "vmed", "km/h", 0, 0], raj: ["Maior rajada", 14, 15, null, 16, "vento", "km/h", 0, 0, "raj"],
    ch: ["Chuva total (só particulares)", 19, 0, 22, 32, "chmes", "mm", 1, 0, "ch", "Chuva do dia (só particulares)", 1], chx: ["Maior chuva em um dia (só particulares)", 20, 21, 22, 32, "dia", "mm", 1, 0]
  };
  function fxM(q) { return FX[q[11] ? { mes: "chmes", ano: "chano", dia: "dia" }[S.pt] : q[5]]; }
  function oculta(e) { return !!e && e.rede === "PARTICULAR" && !S.redes.PARTICULAR; }

  var EXP = { ch: "Estas estações não são oficiais: a chuva que vale é a do SEIA, em Chuva nas estações.", chx: "Estas estações não são oficiais: a chuva que vale é a do SEIA, em Chuva nas estações.", tx: "É a maior temperatura medida, e em que dia foi.", txm: "Média das máximas: a média do ponto mais quente de cada dia.", tn: "É a menor temperatura medida, e em que dia foi.", tnm: "Média das mínimas: a média do ponto mais frio de cada dia.", raj: "Rajada: vento forte de poucos segundos.", v: "Vento médio: a média de todas as horas; as rajadas passam bem disso." };

  // ---------- utilidades ----------
  function $(id) { return document.getElementById(id); }
  var NF = {}; function nb(v, c) { c = c || 0; return v == null || isNaN(v) ? "–" : (NF[c] = NF[c] || new Intl.NumberFormat("pt-BR", { minimumFractionDigits: c, maximumFractionDigits: c })).format(+v); }
  function tem(o, k) { return k != null && Object.prototype.hasOwnProperty.call(o, k); }
  function norm(s) { return String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); }
  function kmh(v) { return v == null ? null : v * 3.6; }
  function un(k) { var g = V[k][0]; return G.filter(function (x) { return x[0] === g; })[0][2]; }
  function dataH(k) { return new Date(Date.UTC(+k.slice(0, 4), +k.slice(4, 6) - 1, +k.slice(6, 8), +k.slice(8, 10))); }   // chave AAAAMMDDHH em UTC
  function loc(d) { var x = new Date(d.getTime() - 108e5); return { h: x.getUTCHours(), d: x.getUTCDate(), m: x.getUTCMonth(), a: x.getUTCFullYear(), s: x.getUTCDay() }; }   // Bahia: UTC-3, sem horário de verão
  function p2(n) { return (n < 10 ? "0" : "") + n; }
  function hTxt(k) { var x = loc(dataH(k)); return x.h + "h"; }
  function hdTxt(k) { var x = loc(dataH(k)); return x.h + "h de " + p2(x.d) + "/" + p2(x.m + 1); }
  function dBR(s) { return s.slice(8, 10) + "/" + s.slice(5, 7) + "/" + s.slice(0, 4); }
  function plural(n, a, b) { return nb(n) + " " + (n === 1 ? a : b); }
  var RUMO = ["norte", "nordeste", "leste", "sudeste", "sul", "sudoeste", "oeste", "noroeste"];
  function fx(k) { return FX[k === "c12" || k === "c24" || k === "c9" ? "dia" : k === "v" ? "vmed" : V[k][0]]; }
  function hm(iso) { return iso ? iso.slice(11, 16).replace(":", "h") : ""; }          // as datas dos arquivos já vêm no horário da Bahia
  function rumo(g) { return g == null ? "" : RUMO[Math.round(g / 45) % 8]; }
  function ultimo(a) { if (!a) return -1; for (var i = a.length - 1; i >= a.length - 1 - ATRASO; i--) if (a[i] != null) return i; return -1; }

  // valor da variável k na estação: {v, h: hora, n: horas com leitura, de: horas esperadas, susp, parc}
  function valor(k, e) {
    var o = e.o, sp = e.o ? e.o.susp || "" : ""; if (!o) return null;
    if (V[k][0] === "chuva") {
      if (k === "c9") { if (o.d9 == null) return null; var esp = horas9(); return { v: o.d9, n: o.n9, de: esp, parc: o.n9 < esp * .75, ate: hm(D.chuva.gerado_em), susp: /c/.test(sp) }; }
      if (!o.ch) return null; var j = D.chuva.janelas.indexOf(+k.slice(1)), a = o.ch.a[j]; if (!a) return null;
      return { v: a[0], n: a[1], de: D.chuva.janelas[j], parc: a[1] < D.chuva.janelas[j] * .75, u: o.ch.u, susp: /c/.test(sp) };
    }
    if (DIAK[k]) { var q = DIAK[k], r = o[q[0]]; if (!r || r[CI[q[1]]] == null) return null; var x = r[CI[q[1]]], g = V[k][0], nh = r[CI[g === "umid" ? "horas_ur" : "horas_t"]], hh = q[0] === "ontem" ? 24 : loc(dataH(D.horas[D.horas.length - 1])).h || 1; return { v: g === "vento" ? kmh(x) : x, hd: r[CI[q[2]]], n: nh, de: g === "vento" ? 0 : hh, susp: suspeita(k, o, r), parc: g !== "vento" && nh < hh * .75 }; }
    var s = o[k], i = ultimo(s); if (i < 0) return null;
    return { v: k === "v" ? kmh(s[i]) : s[i], u: D.horas[i], susp: (k === "t" ? /t/ : k === "ur" ? /u/ : /m/).test(sp), dir: k === "v" && o.d ? o.d[i] : null };
  }
  function suspeita(k, o, r) {
    var g = V[k][0]; return !!(r[CI.suspeito] & { temp: 1, umid: 2, vento: 4 }[g]) || (DIAK[k][0] === "hoje" && g !== "vento" && (g === "temp" ? /t/ : /u/).test(o.susp || ""));   // marcas postas por gera_tempo.py
  }
  function horas9() { var f = new Date(D.chuva.fechamento), u = dataH(D.chuva.horas[D.chuva.horas.length - 1]); return Math.max(0, Math.round((u - f) / 36e5) - 1); }
  function vazioSeco(k, x) { return x.parc && (V[k][0] === "chuva" ? x.v < .1 : k === "tn" || k === "tno"); }   // zero com poucas horas não é "sem chuva"; mínima sem a madrugada não é a mínima
  function curso(e) { var h = e.o && e.o.h, i = h ? h.length - 1 : -1; return i >= 0 && h[i] >= .1 ? "Na hora em curso, desde as " + (loc(dataH(D.chuva.horas[i])).h + 23) % 24 + "h: " + nb(h[i], 1) + " mm" : ""; }
  function cor(k, x) { if (!x || vazioSeco(k, x)) return null; return corDe(fx(k), x.v, V[k][3]); }
  function quando(k, x) { return x.hd ? "às " + (x.hd === 24 ? "24h" : x.hd + "h") : x.ate ? "até " + x.ate : x.u ? "até " + hTxt(x.u) : ""; }
  function faltaTxt(k, x) { return x.de && x.n < x.de && (V[k][0] === "chuva" || x.parc) ? " (" + x.n + " de " + x.de + " h com leitura)" : ""; }

  // ---------- estilo ----------
  var CSS = "#inema-tempo{--az:#0b4f8a;--az2:#e8f0f8;--tx:#1d2733;--tx2:#55606b;--ln:#d7dee6;color-scheme:light;font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:var(--tx);max-width:1400px;margin:0 auto;line-height:1.45;font-size:16px}#inema-tempo *{box-sizing:border-box}#inema-tempo [hidden]{display:none!important}#inema-tempo a{color:var(--az)}" +
    "#inema-tempo h2{font-size:1.45rem;margin:0 0 .2rem;color:var(--az)}#inema-tempo h3{font-size:1.1rem;margin:0 0 .5rem}#inema-tempo h4{font-size:.95rem;margin:.9rem 0 .3rem}.tn-sub{font-size:.9rem;color:var(--tx2);margin:0 0 .7rem}" +
    ".tn-abas{display:flex;flex-wrap:wrap;gap:.4rem;margin:0 0 .9rem;border-bottom:2px solid var(--ln)}.tn-abas button{font:inherit;border:0;background:none;padding:.55rem .8rem;min-height:44px;cursor:pointer;color:var(--tx2);border-bottom:3px solid transparent;margin-bottom:-2px}.tn-abas button[aria-selected=true]{color:var(--az);font-weight:700;border-color:var(--az)}" +
    ".tn-dest{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:.6rem;margin:0 0 1rem}.tn-dest>div{border:1px solid var(--ln);border-radius:12px;padding:.65rem .85rem;min-width:0}.tn-dest .r{font-size:.88rem;color:var(--tx2)}.tn-dest .n{font-size:1.65rem;font-weight:700;line-height:1.2;display:block}.tn-dest .p{font-size:.88rem;margin:0}" +
    ".tn-ctl{display:flex;flex-wrap:wrap;gap:.6rem 1.1rem;align-items:flex-end;margin:0 0 .8rem}.tn-ctl label,.tn-g{display:flex;flex-direction:column;gap:.2rem;font-size:.88rem;font-weight:600;color:var(--tx2);min-width:0}.tn-seg{display:flex;flex-wrap:wrap;gap:.3rem}.tn-seg button,.tn-bt{font:inherit;font-size:.92rem;font-weight:400;border:1px solid #9aa6b2;background:#fff;color:var(--tx);border-radius:8px;padding:.4rem .75rem;min-height:42px;cursor:pointer}.tn-seg button[aria-pressed=true]{background:var(--az);border-color:var(--az);color:#fff}.tn-bt:hover,.tn-seg button:hover{border-color:var(--az)}" +
    "#inema-tempo select,#inema-tempo input[type=search],#inema-tempo input[type=date]{font:inherit;font-size:1rem;font-weight:400;padding:.4rem .55rem;min-height:42px;border:1px solid #9aa6b2;border-radius:8px;background:#fff;color:var(--tx);max-width:100%}.tn-busca{position:relative}.tn-sug{position:absolute;left:0;top:100%;min-width:280px;z-index:1200;background:#fff;border:1px solid var(--ln);border-radius:8px;box-shadow:0 4px 12px rgba(0,0,0,.15);max-height:290px;overflow:auto}.tn-sug button{display:block;width:100%;text-align:left;border:0;background:none;padding:.55rem .7rem;font:inherit;font-size:.94rem;font-weight:400;color:var(--tx);cursor:pointer}.tn-sug button:hover,.tn-sug button:focus{background:var(--az2)}.tn-sug small{color:var(--tx2)}" +
    ".tn-ck{display:flex;flex-wrap:wrap;gap:.2rem .9rem}.tn-ck label{flex-direction:row;align-items:center;gap:.35rem;font-weight:400;color:var(--tx);min-height:42px;font-size:.92rem}" +
    ".tn-grade{display:grid;grid-template-columns:minmax(0,1fr) 400px;gap:1rem;align-items:start}.tn-tit{font-weight:700;margin:0 0 .4rem}.tn-mapa{position:relative;border:1px solid var(--ln);border-radius:12px;overflow:hidden;background:#eef3f7}.tn-mp{height:600px}.tn-leg{display:flex;flex-wrap:wrap;gap:.3rem .9rem;font-size:.88rem;margin:.5rem 0}.tn-leg span{display:inline-flex;align-items:center;gap:.35rem}.tn-leg i{width:15px;height:15px;border-radius:50%;border:1px solid #44505c;display:inline-block}.tn-leg i.p{background:#fff;border:2px dashed #44505c}.tn-leg i.x{background:#fff;border:1.5px dashed #7a8693}.tn-leg i.s{background:#fff;border:2.5px solid #b42318}" +
    ".tn-lado{min-width:0}.tn-box{border:1px solid var(--ln);border-radius:12px;padding:.9rem 1rem;background:#fff;min-width:0}.tn-sec{margin-top:1rem}.tn-nota{font-size:.88rem;color:var(--tx2);margin:.4rem 0 0}.tn-fic{display:flex;justify-content:space-between;gap:.6rem;align-items:flex-start}.tn-fic h3{margin:0}.tn-fic .tn-bt{white-space:nowrap;flex:none}.tn-num{display:grid;grid-template-columns:1fr 1fr;gap:.5rem;margin:.6rem 0}.tn-num div{background:#f3f6f9;border-radius:8px;padding:.45rem .6rem;min-width:0}.tn-num b{display:block;font-size:1.25rem;line-height:1.2}.tn-num span{font-size:.88rem;color:var(--tx2);display:block}.tn-sus{color:#8a1c12;font-weight:600}" +
    ".tn-svg{width:100%;height:auto;display:block}.tn-svg text{font-family:inherit}.tn-rol{overflow-x:auto}.tn-lis{list-style:none;margin:0;padding:0}.tn-lis li{display:grid;grid-template-columns:1.6rem minmax(0,1fr) auto;gap:.5rem;padding:.4rem 0;border-top:1px solid #edf0f3;margin:0;align-items:baseline}.tn-lis li:first-child{border:0}.tn-lis .tn-lk,.tn-tab .tn-lk,.tn-dest .tn-lk{padding:.45rem 0}.tn-lis small{color:var(--tx2);display:block;font-size:.88rem}.tn-lk{font:inherit;text-align:left;color:var(--az);background:none;border:0;padding:0;cursor:pointer;text-decoration:underline;min-height:0!important}" +
    ".tn-tabw{max-height:520px;overflow:auto;border:1px solid var(--ln);border-radius:10px}.tn-tab{border-collapse:separate;border-spacing:0;width:100%;font-size:.92rem;font-variant-numeric:tabular-nums}.tn-tab th{position:sticky;top:0;background:var(--az);color:#fff;padding:0;text-align:right;z-index:2}.tn-tab th button{white-space:nowrap;word-break:normal;font:inherit;font-weight:600;color:#fff;background:none;border:0;padding:.5rem;cursor:pointer;width:100%;text-align:inherit}.tn-tab td{padding:.4rem .5rem;border-bottom:1px solid #eef1f4;text-align:right;white-space:nowrap}.tn-tab .e{text-align:left}.tn-tab tr.s td{background:var(--az2);font-weight:600}.tn-tab td.e:first-child{white-space:normal;min-width:150px}" +
    ".tn-cal{border-collapse:separate;border-spacing:2px;font-size:.86rem;font-variant-numeric:tabular-nums;width:100%}.tn-cal th{font-weight:600;color:var(--tx2);padding:.2rem .3rem;text-align:center}.tn-cal td{text-align:center;padding:.3rem .2rem;border-radius:4px;min-width:40px}.tn-cal td.v{background:repeating-linear-gradient(135deg,#f3f5f7 0 4px,#fff 4px 8px)}.tn-cal td.p{font-style:italic;outline:1px dashed #7a8693;outline-offset:-2px}.tn-calw{max-height:560px;overflow:auto;border:1px solid var(--ln);border-radius:10px;padding:4px}.tn-cal thead th{position:sticky;top:-4px;background:#fff;z-index:1}" +
    ".tn-4{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1rem}.tn-ac{display:flex;flex-wrap:wrap;gap:.5rem;margin:.7rem 0 0;align-items:center}.tn-met summary{cursor:pointer;font-weight:600;color:var(--az);padding:.4rem 0;min-height:40px}.tn-met p,.tn-met li{font-size:.95rem}.tn-av{background:#fff7e0;border-left:4px solid #c98a00;border-radius:6px;padding:.55rem .8rem;margin:0 0 .8rem;font-size:.93rem}.tn-er{background:#fdecea;color:#8a1c12;border-radius:8px;padding:.7rem .9rem}" +
    "#inema-tempo .leaflet-container{font:inherit}#inema-tempo .leaflet-control-attribution{font-size:12px;line-height:1.4}" +
    ".tn-cab{display:flex;flex-wrap:wrap;gap:.4rem .8rem;align-items:center;justify-content:space-between;margin:0 0 .5rem}.tn-cab .tn-tit{margin:0;flex:1 1 210px}.tn-val{background:none!important;border:0!important}.tn-val b{position:absolute;transform:translate(-50%,-50%);padding:1px 5px;border:1px solid rgba(29,39,51,.6);border-radius:5px;font:700 13px/18px system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;white-space:nowrap;cursor:pointer}.tn-val b:after{content:'';position:absolute;inset:-5px}.tn-val b.q{border:2.5px solid #b42318;background:#fff!important;color:#8a1c12!important}.tn-val b.p{border:1.5px dashed currentColor}.tn-val b.s{outline:3px solid #0b2f55}.tn-sat .tn-val b.s{outline-color:#ffd60a}" +
    "#inema-tempo .tn-lay{border-radius:8px;font-size:.92rem;color:#1d2733}#inema-tempo .tn-lay-bt{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:7px;min-height:44px;padding:0 4px;width:100%;font-weight:700;cursor:pointer}.tn-lay-bt em{margin-left:auto;font-style:normal;color:#55606b}#inema-tempo .tn-lay.min{padding:0}#inema-tempo .tn-lay.min .tn-lay-bt{width:44px;justify-content:center;padding:0}.tn-lay.min .tn-lay-bt span,.tn-lay.min .tn-lay-bt em,.tn-lay.min .leaflet-control-layers-list,.tn-lay.min .tn-lay-av{display:none}#inema-tempo .tn-lay .leaflet-control-layers-list{height:auto!important;overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain;padding-right:14px}.tn-lay label>span{display:flex;align-items:center;gap:6px;min-height:34px;cursor:pointer}.tn-lay input{margin:0;width:18px;height:18px;flex:none}.tn-lay-av{margin:.3rem 0 0;max-width:200px;color:#8a1c12;font-size:.88rem}.tn-lay-av:empty{display:none}@media(pointer:coarse),(max-width:600px){.tn-lay label>span{min-height:44px}}" +
    ".tn-tip{white-space:normal!important;width:max-content;max-width:280px}.tn-area{position:absolute;left:8px;right:8px;bottom:46px;z-index:900;padding:4px 9px;background:rgba(255,255,255,.95);border-radius:6px;box-shadow:0 1px 4px rgba(0,0,0,.35);font-size:.88rem;line-height:1.35;color:#1d2733;pointer-events:none}.tn-area.sel{z-index:1001}.tn-area button{pointer-events:auto;font:inherit;font-weight:600;display:block;margin:4px 0 2px;min-height:40px;padding:.3rem .8rem;border:1px solid var(--az);border-radius:8px;background:var(--az);color:#fff;cursor:pointer}.tn-nv{display:none}.tn-vv .tn-nv{display:block}.tn-pq{display:flex;gap:.3rem;align-items:center}.tn-pq .tn-bt{min-width:44px;padding:.4rem;font-size:1.2rem;line-height:1}.tn-pq .tn-bt:disabled{opacity:.4;cursor:default}.tn-pq select,.tn-pq input{min-width:0;flex:1 1 auto}#tn-hcard{scroll-margin-top:12px}.tn-leg i{flex:none}#inema-tempo #tn-hlis li{align-items:start}#tn-hlis li>span:first-child,#tn-hlis li>b{padding-top:.45rem}.tn-lis.t{max-height:640px;overflow:auto}#inema-tempo #tn-hlis li.h{display:block;border:0;font-weight:700;font-size:.92rem;padding:.7rem 0 .2rem}html body #inema-tempo .tn-pq button[type=button],html body #inema-tempo input#tn-pd{min-height:44px}@media(max-width:600px){.tn-ctl .tn-gl{flex:1 1 100%}.tn-gl select{width:100%}.tn-pq select,.tn-pq input{flex:1 1 0}#inema-tempo .tn-pq select{padding-left:.4rem;padding-right:.1rem}#tn-pm{flex-grow:1.6}#tn-historico>.tn-box{padding:.8rem .75rem}}" +
    "html body #inema-tempo .tn-abas button[role=tab],html body #inema-tempo .tn-seg button[type=button],html body #inema-tempo .tn-bt[type=button],html body #inema-tempo .tn-tab th button[type=button],html body #inema-tempo .tn-sug button[type=button],html body #inema-tempo select[id],html body #inema-tempo input#tn-bus{min-height:44px}" +
    "#inema-tempo .tn-tab th:first-child,#inema-tempo .tn-tab td:first-child{position:sticky;left:0}#inema-tempo .tn-tab td:first-child{background:#fff;z-index:1}#inema-tempo .tn-tab th:first-child{z-index:3}#inema-tempo .tn-tab tr.s td:first-child{background:#e8f0f8}.tn-fic h3:focus{outline:none}.tn-lado .tn-svg{max-width:460px}" +
    "@media(pointer:coarse){#inema-tempo .leaflet-bar a{width:40px!important;height:40px!important;line-height:40px!important}#inema-tempo .tn-ck label,#inema-tempo .tn-lk{min-height:44px!important;min-width:44px}}" +
    "@media(max-width:1000px){.tn-grade{grid-template-columns:1fr}.tn-mp{height:480px}.tn-dest{grid-template-columns:1fr 1fr}.tn-4{grid-template-columns:1fr 1fr}}@media(max-width:600px){#tn-agora{display:flex;flex-direction:column}#tn-agora>*{min-width:0}#tn-agora>.tn-grade{display:contents}#tn-agora .tn-dest{order:1;margin:1rem 0}#tn-agora .tn-lado{order:2}#tn-agora>.tn-sec{order:3}.tn-mp{height:410px}.tn-dest .n{font-size:1.35rem}.tn-4{grid-template-columns:1fr}.tn-abas button{flex:1}.tn-busca,.tn-busca input{width:100%}.tn-sug{right:0;min-width:0}#inema-tempo .tn-lado .tn-svg text{font-size:13.5px}}";
  var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
  var lc = document.createElement("link"); lc.rel = "stylesheet"; lc.href = "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css"; document.head.appendChild(lc);

  RAIZ.innerHTML = "<h2>Tempo nas estações</h2><p class='tn-sub' id='tn-atual'>Carregando…</p>" +
    "<div class='tn-abas' role='tablist' aria-label='O que mostrar'><button type='button' role='tab' id='tn-a-agora' aria-controls='tn-agora' data-a='agora'>Agora</button><button type='button' role='tab' id='tn-a-historico' aria-controls='tn-historico' data-a='historico'>Histórico</button></div><div id='tn-msg' role='status'></div>" +
    "<div id='tn-agora' role='tabpanel' aria-labelledby='tn-a-agora'><div class='tn-dest' id='tn-dest'></div>" +
    "<div class='tn-ctl'><label class='tn-busca'>Veja o tempo na sua cidade<input type='search' id='tn-bus' placeholder='Município ou estação' autocomplete='off'><span class='tn-sug' id='tn-sug' hidden></span></label><div class='tn-g'>Mostrar<span class='tn-seg' id='tn-gr' role='group' aria-label='Variável'></span></div><div class='tn-g'><span id='tn-vt'>Período</span><span class='tn-seg' id='tn-va' role='group' aria-labelledby='tn-vt'></span></div></div>" +
    "<div class='tn-grade'><div style='min-width:0'><div class='tn-cab'><p class='tn-tit' id='tn-tit' aria-live='polite'></p>" + visBt() + "</div><div class='tn-mapa'><div id='tn-map' class='tn-mp' role='region' aria-label='Mapa das estações'></div></div><div class='tn-leg' id='tn-leg'></div><p class='tn-nota tn-nv'>Ponto pequeno: o número não coube. Aproxime o mapa para ver.</p>" +
    "<div class='tn-ctl' style='margin:.4rem 0 0'><div class='tn-g'>Redes<span class='tn-ck' id='tn-redes'></span></div></div><p class='tn-nota' id='tn-mnota'></p></div>" +
    "<div class='tn-lado'><div class='tn-box' id='tn-ficha'></div></div></div>" +
    "<div class='tn-box tn-sec'><h3>Todas as estações</h3><p class='tn-nota' style='margin:0 0 .5rem'>Toque no nome de uma coluna para pôr em ordem.</p><div class='tn-tabw'><table class='tn-tab' id='tn-tab'></table></div><div class='tn-ac'><button type='button' class='tn-bt' data-tt='1' id='tn-tt'></button><button type='button' class='tn-bt' id='tn-csv'>Baixar esta tabela (CSV)</button></div></div></div>" +
    "<div id='tn-historico' role='tabpanel' aria-labelledby='tn-a-historico' hidden><div class='tn-box'><h3>Mapa do histórico</h3><div class='tn-ctl'><div class='tn-g'>Período<span class='tn-seg' id='tn-pt' role='group' aria-label='Tipo de período'>" + [["mes", "Mês"], ["ano", "Ano"], ["dia", "Dia"]].map(function (x) { return "<button type='button' data-pt='" + x[0] + "'>" + x[1] + "</button>"; }).join("") + "</span></div>" +
    "<div class='tn-g tn-gl'>Quando<span class='tn-pq'><button type='button' class='tn-bt' data-pp='-1'>‹</button><select id='tn-pm' aria-label='Mês'></select><select id='tn-pa' aria-label='Ano'></select><input type='date' id='tn-pd' aria-label='Dia'><button type='button' class='tn-bt' data-pp='1'>›</button></span></div><label class='tn-gl'>Medida<select id='tn-med'></select></label></div>" +
    "<div class='tn-grade'><div style='min-width:0'><div class='tn-cab'><p class='tn-tit' id='tn-htit' aria-live='polite'></p>" + visBt() + "</div><div class='tn-mapa'><div id='tn-hmap' class='tn-mp' role='region' aria-label='Mapa do histórico das estações'></div></div><div class='tn-leg' id='tn-hleg'></div><p class='tn-nota tn-nv'>Ponto pequeno: o número não coube. Aproxime o mapa para ver.</p><div class='tn-ck' id='tn-hck'><label><input type='checkbox' id='tn-hpart'>Mostrar as estações particulares</label></div><p class='tn-nota' id='tn-hnota'></p></div><div class='tn-lado' id='tn-hlis'></div></div></div>" +
    "<div class='tn-box tn-sec' id='tn-hcard'><h3>Histórico de uma estação</h3><div class='tn-ctl'><label>Estação<select id='tn-hest'></select></label><div class='tn-g'>Mostrar<span class='tn-seg' id='tn-hv' role='group' aria-label='O que mostrar no histórico'></span></div></div><div id='tn-hsem'></div><div id='tn-hcorpo'></div></div>" +
    "<div class='tn-box tn-sec'><h3>Os extremos de cada mês na Bahia</h3><div class='tn-ctl'><label>Mês<select id='tn-emes'></select></label><label>Ano<select id='tn-eano'></select></label></div><div id='tn-ext'></div></div></div>" +
    "<section class='tn-box tn-sec tn-met' id='metodologia'></section>";

  // ---------- carga ----------
  function script(u) { return new Promise(function (ok, er) { if (window.L) return ok(); var s = document.createElement("script"); s.src = u; s.onload = ok; s.onerror = function () { er(new Error("mapa")); }; document.head.appendChild(s); }); }
  function arq(a) { return I.json(BASE + "telemetria/tempo/" + a, { cache: "no-cache" }); }
  // as particulares vêm num arquivo à parte: se ele faltar, ou for de outra rodada, o painel segue só com as redes oficiais
  function agora() {
    var p = arq("particulares.json").catch(function () { return null; });
    return arq("agora.json").then(function (j) { return p.then(function (x) { if (x && x.gerado_em === j.gerado_em) { junta(j.cad, x.cad); junta(j.est, x.est); } return j; }); });
  }
  function junta(a, b) { Object.keys(b || {}).forEach(function (k) { if (!tem(a, k)) a[k] = b[k]; }); }
  function abre() {
    var LJ = script("https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js"); LJ.catch(function () {});          // pedido junto com os dados
    (TESTE ? Promise.resolve(TESTE) : I.base("dados-tempo")).then(function (b) { BASE = b; return agora(); }).then(function (j) {
      prepara(j); endereco(); liga(); pinta();
      return LJ.then(function () { L = window.L; if (S.aba === "agora") pintaMapa(); else pintaHM(); })
        .catch(function () { $("tn-map").innerHTML = $("tn-hmap").innerHTML = "<p class='tn-er' style='margin:1rem'>O mapa não carregou. Os números e a tabela continuam valendo.</p>"; });
    }).catch(function (e) {
      $("tn-atual").textContent = ""; $("tn-msg").innerHTML = "<p class='tn-er' role='alert'>Não foi possível carregar os dados agora (" + esc(e.message) + "). <button type='button' class='tn-bt' id='tn-denovo'>Tentar de novo</button></p>";
      $("tn-agora").hidden = true; $("tn-denovo").onclick = function () { $("tn-msg").innerHTML = ""; $("tn-agora").hidden = false; abre(); };
    });
  }
  function prepara(j) {
    D = j; j.campos_dia.forEach(function (c, i) { CI[c] = i; }); E = []; POR = {};
    Object.keys(j.cad).forEach(function (c) { var x = j.cad[c], e = { c: c, n: x.nome, mun: x.mun, rede: x.rede, op: x.op, lat: x.lat, lon: x.lon, conv: x.conv, fechada: x.fechada, baixando: x.baixando, hist: x.hist, o: j.est[c] || null }; e.nome = e.rede === "AEROPORTO" || e.rede === "PARTICULAR" || norm(e.n).indexOf(norm(e.mun)) === 0 ? e.n : e.n + " (" + e.mun + ")"; E.push(e); POR[c] = e; });
    E.sort(function (a, b) { return a.nome.localeCompare(b.nome, "pt-BR"); });
    // nome repetido (o Cemaden tem várias por cidade): acrescenta o código
    var q = {}; E.forEach(function (e) { (q[e.nome] = q[e.nome] || []).push(e); }); Object.keys(q).forEach(function (n) { if (q[n].length > 1) q[n].forEach(function (e) { e.nome += " · " + rn(e) + (q[n].filter(function (z) { return z.rede === e.rede; }).length > 1 ? " " + e.c : ""); }); });
  }
  function endereco() {
    var q = new URLSearchParams(location.search), v = q.get("ver"), c = q.get("estacao"), m = q.get("municipio"); if (tem(V, v)) S.v = v; if (q.get("vis") === "valores") { S.vis = "valores"; marcaVis(); } if (tem(MD, q.get("medida"))) S.med = q.get("medida");
    if (tem(NOMEF, q.get("fundo"))) S.fundo = q.get("fundo"); if (q.has("contornos")) { S.cam = {}; q.get("contornos").split(",").forEach(function (x) { if (CAM.some(function (y) { return y[0] === x; })) S.cam[x] = 1; }); }
    if (q.get("particulares") === "nao") S.redes.PARTICULAR = 0; var p = q.get("periodo") || "", pi = p + "2000-01-01".slice(p.length), pd = new Date(pi + "T00:00:00Z"); if (!/^\d{4}(-\d\d){0,2}$/.test(p) || isNaN(pd) || pd.toISOString().slice(0, 10) !== pi) p = ""; if (p) { S.pt = p.length === 4 ? "ano" : p.length === 7 ? "mes" : "dia"; S[{ ano: "pa", mes: "pm", dia: "pd" }[S.pt]] = p; } if (q.get("aba") === "historico" || p) S.aba = "historico";
    if (tem(POR, c)) { S.sel = POR[c]; S.redes[S.sel.rede] = 1; } else if (m) { var z = visiveis().filter(function (e) { return norm(e.mun) === norm(m); }); z.sort(function (a, b) { return (a.rede === "PARTICULAR" ? 1 : 0) - (b.rede === "PARTICULAR" ? 1 : 0) || (b.o.t ? 1 : 0) - (a.o.t ? 1 : 0); }); if (z[0]) S.sel = z[0]; }
  }
  // guarda a escolha no endereço, para compartilhar ou recarregar
  function grava() {
    try {
      var q = new URLSearchParams(location.search), h = S.aba === "historico", e = h ? S.hm : S.sel, p = function (k, v) { if (v) q.set(k, v); else q.delete(k); };
      p("aba", h && "historico"); p("ver", !h && S.v !== "c24" && S.v); p("estacao", e && e.c); p("vis", S.vis === "valores" && S.vis); p("fundo", S.fundo !== "claro" && S.fundo); var cm = CAM.filter(function (x) { return S.cam[x[0]]; }).map(function (x) { return x[0]; }).join(","); p("contornos", cm !== "mun" && (cm || "nenhum")); p("periodo", h && S[{ ano: "pa", mes: "pm", dia: "pd" }[S.pt]]); p("medida", h && S.med !== "tm" && S.med); p("particulares", !S.redes.PARTICULAR && "nao"); q.delete("municipio");
      q = q.toString(); history.replaceState(history.state, "", location.pathname + (q ? "?" + q : "") + location.hash);
    } catch (e) { /* sem isso o painel funciona igual */ }
  }
  function velho(iso, h) { return !iso || Date.now() - new Date(iso) > h * 36e5; }
  function avisos() {
    var a = [], er = D.chuva.erros || {}, ks = Object.keys(er);
    if (velho(D.gerado_em, 3)) a.push("Os dados estão atrasados: a última atualização foi em " + I.dataHora(D.gerado_em) + ".");
    if (ks.length) a.push("Sem leitura nova de chuva " + ks.map(function (k) { return k === "CEMADEN" ? "do Cemaden" : k === "ANA" ? "da ANA" : "do " + k; }).join(" e ") + " nesta atualização.");
    $("tn-msg").innerHTML = a.length ? "<p class='tn-av'>" + a.map(esc).join(" ") + "</p>" : "";
  }

  // ---------- tela ----------
  function visiveis() { return E.filter(function (e) { return e.o && S.redes[e.rede]; }); }
  function pinta() {
    $("tn-atual").textContent = "Atualizado em " + I.dataHora(D.gerado_em) + " · " + plural(E.filter(function (e) { return e.o; }).length, "estação", "estações") + " com leitura nas últimas horas · INEMA, INMET, Cemaden, ANA" + (E.some(function (e) { return e.rede === "PARTICULAR"; }) ? ", aeroportos e particulares" : " e aeroportos");
    avisos(); aba(); metodo();
  }
  function aba() {
    ["agora", "historico"].forEach(function (a) { var s = S.aba === a; $("tn-" + a).hidden = !s; var b = $("tn-a-" + a); b.setAttribute("aria-selected", s); b.tabIndex = s ? 0 : -1; });
    if (S.aba === "agora") { destaques(); botoes(); redes(); pintaMapa(); ficha(); tabela(); } else historico();
  }
  function melhor(k) { var lis = visiveis().map(function (e) { return { e: e, x: valor(k, e) }; }).filter(function (r) { return r.x && !r.x.susp && !vazioSeco(k, r.x); }); lis.sort(function (a, b) { return V[k][4] ? a.x.v - b.x.v : b.x.v - a.x.v; }); return lis; }
  function destaques() {
    var h = loc(new Date(D.gerado_em)).h, on = h < 17, hj = on ? "ontem" : "hoje, até agora", c = [["c24", "Mais chuva em 24 horas"], [on ? "txo" : "tx", "Maior temperatura de " + hj], [on ? "uno" : "un", "Menor umidade de " + hj], [on ? "rajo" : "raj", "Maior rajada de " + hj]];
    $("tn-dest").innerHTML = c.map(function (q) {
      var r = melhor(q[0]).filter(function (y) { return y.e.rede !== "PARTICULAR"; })[0]; if (!r) return "<div><span class='r'>" + q[1] + "</span><span class='n'>–</span><p class='p'>sem leitura</p></div>";
      if (q[0] === "c24" && r.x.v < .1) return "<div><span class='r'>" + q[1] + "</span><span class='n'>Sem chuva</span><p class='p'>nas estações com leitura</p></div>";
      return "<div><span class='r'>" + q[1] + "</span><span class='n'>" + nb(r.x.v, V[q[0]][3]) + " " + un(q[0]) + "</span><p class='p'><button type='button' class='tn-lk' data-e='" + esc(r.e.c) + "' data-v='" + q[0] + "'>" + esc(r.e.nome) + "</button> " + esc(quando(q[0], r.x)) + "</p></div>";
    }).join("");
  }
  function botoes() {
    var g = V[S.v][0]; $("tn-gr").innerHTML = G.map(function (x) { return "<button type='button' data-g='" + x[0] + "' aria-pressed='" + (x[0] === g) + "'>" + x[1] + "</button>"; }).join("");
    $("tn-vt").textContent = g === "chuva" ? "Período" : "Quando"; $("tn-va").innerHTML = Object.keys(V).filter(function (k) { return V[k][0] === g; }).map(function (k) { return "<button type='button' data-v='" + k + "' aria-pressed='" + (k === S.v) + "'>" + V[k][1] + "</button>"; }).join("");
  }
  function redes() {
    var g = V[S.v][0]; $("tn-redes").innerHTML = [["INEMA", "INEMA"], ["INMET", "INMET"], ["CEMADEN", "Cemaden (só chuva)"], ["ANA", "ANA (só chuva)"], ["AEROPORTO", "Aeroportos (sem chuva)"], ["PARTICULAR", "Particulares"]].filter(function (r) { return r[0] !== "PARTICULAR" || E.some(function (e) { return e.rede === r[0]; }); }).map(function (r) { var n = E.filter(function (e) { return e.rede === r[0] && e.o && valor(S.v, e); }).length; return "<label><input type='checkbox' data-r='" + r[0] + "'" + (S.redes[r[0]] ? " checked" : "") + ((g === "chuva" ? r[0] === "AEROPORTO" : SO_CHUVA[r[0]]) ? " disabled" : "") + "> " + r[1] + " · " + n + "</label>"; }).join("");
  }

  // ---------- mapa (o mesmo nas duas abas: fundo, contornos e modo de ver valem para os dois) ----------
  var FUNDO = [["claro", "Mapa claro"], ["satelite", "Satélite"], ["topo", "Topográfico"], ["relevo", "Relevo"]], NOMEF = { satelite: 1, topo: 1, relevo: 1 };
  // contornos: [chave, nome, arquivo do repositório, cor e espessura, cor no satélite, o que vem antes do nome da área]
  var CAM = [["mun", "Municípios", null, "#9aa6b2", .6, "#ffffff", ""], ["rpga", "RPGA", "mapas/rpga_ba.geojson", "#0b6fa8", 1.6, "#38bdf8", ""], ["reg", "Regiões climáticas", "mapas/regioes_ba.geojson", "#2e6b4f", 1.8, "#00e676", "Região climática: "], ["ti", "Territórios de Identidade", "focos/ti_ba.geojson", "#8a4fb3", 1.4, "#ff9f43", "Território: "], ["rios", "Rios principais", "estacoes/camadas/rios_principais.json", "#1565c0", 1.3, "#7cc4ff", ""]];
  var GEOP = {}, GEOF = {};
  function geo(k) {   // cada arquivo só é baixado quando alguém liga a camada; serve aos dois mapas
    if (GEOP[k]) return GEOP[k]; var arqv = CAM.filter(function (c) { return c[0] === k; })[0][2];
    GEOP[k] = (k === "mun" ? I.municipiosGeo() : I.base().then(function (b) { return I.json(b + arqv); })).then(function (g) {
      if (g.f) g = { type: "FeatureCollection", features: g.f.map(function (f) { return { type: "Feature", properties: { nome: f.n }, geometry: { type: "MultiLineString", coordinates: f.g } }; }) };
      GEOF[k] = g.features.filter(function (f) { return f.properties.nome; }).map(function (f) {
        var a = f.geometry.type === "MultiPolygon" ? [].concat.apply([], f.geometry.coordinates) : f.geometry.coordinates, b = [180, 90, -180, -90]; a.forEach(function (l) { l.forEach(function (p) { if (p[0] < b[0]) b[0] = p[0]; if (p[1] < b[1]) b[1] = p[1]; if (p[0] > b[2]) b[2] = p[0]; if (p[1] > b[3]) b[3] = p[1]; }); }); return { n: f.properties.nome, a: a, b: b };
      }); return g;
    });
    GEOP[k].catch(function () { delete GEOP[k]; }); return GEOP[k];
  }
  function dentro(a, x, y) { var d = false; a.forEach(function (l) { for (var i = 0, j = l.length - 1; i < l.length; j = i++) if ((l[i][1] > y) !== (l[j][1] > y) && x < (l[j][0] - l[i][0]) * (y - l[i][1]) / (l[j][1] - l[i][1]) + l[i][0]) d = !d; }); return d; }
  function encosta(a, x, y, t) { return a.some(function (l) { for (var i = 1; i < l.length; i++) { var p = l[i - 1], dx = l[i][0] - p[0], dy = l[i][1] - p[1], q = dx * dx + dy * dy, s = q ? Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / q)) : 0, u = p[0] + s * dx - x, w = p[1] + s * dy - y; if (u * u + w * w < t * t) return true; } return false; }); }
  function areas(M, p) {   // nomes das áreas ligadas naquele ponto
    var x = p.lng, y = p.lat, t = 5 * 360 / (256 * Math.pow(2, M.m.getZoom()));
    return CAM.map(function (c) { if (!S.cam[c[0]] || !GEOF[c[0]]) return ""; var r = GEOF[c[0]].filter(function (f) { return x > f.b[0] - t && x < f.b[2] + t && y > f.b[1] - t && y < f.b[3] + t && (c[0] === "rios" ? encosta(f.a, x, y, t) : dentro(f.a, x, y)); })[0]; return r ? c[6] + r.n : ""; }).filter(Boolean);
  }
  // tela estreita ou mapa em tela cheia: o balão seria cortado e a ficha fica fora da vista; a estação marcada aparece na faixa de baixo
  function estreito(M) { return innerWidth < 1000 || M.el.clientWidth < 600 || document.fullscreenElement === M.el || M.el.classList.contains("inema-mf-cheia"); }
  function some(M) { M.m.closeTooltip(M.tip); if (M.sel && M.seld && estreito(M)) { var fh = M.seld() + "<button type='button'>" + (M === MH ? "Ver o histórico dela" : "Ver a ficha") + "</button>"; if (M.fh !== fh) M.faixa.innerHTML = M.fh = fh; M.faixa.classList.add("sel"); M.faixa.hidden = false; } else M.faixa.hidden = true; }
  function mostraArea(M, ev) {   // em tela estreita, numa faixa embaixo do mapa: ao lado do dedo cobriria as estações
    var n = areas(M, ev.latlng); if (!n.length) { some(M); return; } if (M.sel && estreito(M)) { some(M); return; } if (M.el.clientWidth < 600) { M.fh = null; M.faixa.classList.remove("sel"); M.faixa.textContent = n.join(" · "); M.faixa.hidden = false; return; }
    M.tip.setLatLng(ev.latlng).setContent(n.map(esc).join("<br>")); if (!M.m.hasLayer(M.tip)) M.m.openTooltip(M.tip);
  }
  function estCam(c) { return { color: S.fundo === "satelite" ? c[5] : c[0] === "mun" && S.fundo !== "claro" ? "#6b7785" : c[3], weight: c[4], opacity: .9, fill: false }; }
  function visBt() { return "<span class='tn-seg' role='group' aria-label='Como mostrar as estações'>" + [["pontos", "Pontos"], ["valores", "Valores"]].map(function (x) { return "<button type='button' data-vis='" + x[0] + "' aria-pressed='" + (S.vis === x[0]) + "'>" + x[1] + "</button>"; }).join("") + "</span>"; }
  function marcaVis() { [].forEach.call(RAIZ.querySelectorAll("[data-vis]"), function (x) { x.setAttribute("aria-pressed", x.getAttribute("data-vis") === S.vis); }); RAIZ.classList.toggle("tn-vv", S.vis === "valores"); }

  function folga() { return { paddingTopLeft: [innerWidth < 600 ? 46 : 0, 0] }; }   // no celular, os botões da esquerda cobriam o oeste
  function montaMapa(id, clica) {
    var el = $(id); el.innerHTML = ""; var m = L.map(el, { preferCanvas: true, zoomControl: false, zoomSnap: .25, zoomDelta: .5, wheelPxPerZoomLevel: 160, minZoom: 5, maxZoom: 14, scrollWheelZoom: false }).fitBounds(BA, folga()), M = { m: m, el: el, clica: clica, lis: [], sel: null, o: {}, cam: {}, fd: {}, sobre: false, tip: L.tooltip({ direction: "top", offset: [0, -8], opacity: .95, className: "tn-tip" }) };
    L.control.zoom({ zoomInTitle: "Aproximar", zoomOutTitle: "Afastar" }).addTo(m); camadas(M); M.pts = L.layerGroup().addTo(m); M.faixa = L.DomUtil.create("div", "tn-area", el); M.faixa.hidden = true; L.DomEvent.disableClickPropagation(M.faixa);
    M.faixa.addEventListener("click", function (ev) {
      if (!ev.target.closest("button")) return; if (document.fullscreenElement) document.exitFullscreen(); if (el.classList.contains("inema-mf-cheia")) document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      setTimeout(function () { $(M === MH ? "tn-hcard" : "tn-ficha").scrollIntoView({ behavior: "smooth", block: "start" }); }, 250);
    });
    var Rec = L.Control.extend({ options: { position: "topleft" }, onAdd: function () {
      var d = L.DomUtil.create("div", "leaflet-bar inema-mf"); d.innerHTML = "<a href='#' role='button' title='Mostrar a Bahia inteira' aria-label='Mostrar a Bahia inteira'><svg viewBox='0 0 24 24' width='19' height='19' aria-hidden='true' fill='none' stroke='currentColor' stroke-width='2'><circle cx='12' cy='12' r='6'/><path d='M12 1.5v5M12 17.5v5M1.5 12h5M17.5 12h5'/></svg></a>";
      L.DomEvent.disableClickPropagation(d); d.firstChild.onclick = function (ev) { ev.preventDefault(); m.invalidateSize(false); m.fitBounds(BA, folga()); }; return d; } });
    m.addControl(new Rec());
    m.on("click", function (ev) {
      if (ev.originalEvent && ev.originalEvent.__lugar) return; if (M.menu(false)) return;          // com as camadas abertas, o primeiro toque só fecha
      var r = maisPerto(M, ev.containerPoint); if (r) { clica(r.e); return; } if (M.sel) clica(null); mostraArea(M, ev);
    });
    m.on("mousemove", function (ev) { var t = ev.originalEvent && ev.originalEvent.target; if (M.sobre || (m.dragging && m.dragging.moving()) || (t && t.closest && t.closest(".leaflet-control")) || el.classList.contains("inema-mf-medindo")) some(M); else mostraArea(M, ev); });
    m.on("mouseout movestart zoomstart", function () { some(M); }); m.on("moveend", function () { if (S.vis === "valores") redesenha(M); });
    el.addEventListener("mousedown", function () { m.scrollWheelZoom.enable(); }, true); m.on("focus", function () { m.scrollWheelZoom.enable(); }); m.on("mouseout blur", function () { m.scrollWheelZoom.disable(); });   // a roda do mouse só aproxima depois de um clique no mapa, como nos outros painéis
    var mexeu = false; m.on("dragstart zoomstart", function () { mexeu = true; }); setTimeout(function () { m.invalidateSize({ pan: false }); if (!mexeu && !M.sel) m.fitBounds(BA, folga()); }, 300);
    return M;
  }
  function camadas(M) {
    var m = M.m, esri = function (s, z, o) { return L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/" + s + "/MapServer/tile/{z}/{y}/{x}", L.extend({ maxZoom: z }, o || {})); }, dd = " · Dados: INEMA, INMET, Cemaden, ANA, Aeronáutica (NOAA) e Sigma Meteorologia (particulares)", nf = {}, nc = {};
    m.createPane("nomes").style.zIndex = 340; m.getPane("nomes").style.pointerEvents = "none";
    M.fd.claro = L.layerGroup([esri("Canvas/World_Light_Gray_Base", 16, { attribution: "Mapa base © Esri" + dd }), esri("Canvas/World_Light_Gray_Reference", 16, { pane: "nomes", opacity: .85 })]);
    M.fd.satelite = L.layerGroup([esri("World_Imagery", 18, { attribution: "Imagem © Esri, Maxar, Earthstar Geographics" + dd }), esri("Reference/World_Boundaries_and_Places", 18, { pane: "nomes", opacity: .9 })]);
    M.fd.topo = esri("World_Topo_Map", 18, { attribution: "Mapa © Esri" + dd });
    M.fd.relevo = L.layerGroup([esri("Elevation/World_Hillshade", 16, { attribution: "Relevo © Esri" + dd }), esri("Canvas/World_Light_Gray_Reference", 16, { pane: "nomes", opacity: .9 })]);
    FUNDO.forEach(function (f) { nf[f[1]] = M.fd[f[0]]; });
    CAM.forEach(function (c, i) { var p = "c_" + c[0]; m.createPane(p).style.zIndex = 350 + i; m.getPane(p).style.pointerEvents = "none"; M.cam[c[0]] = nc[c[1]] = L.layerGroup(); });
    m.on("baselayerchange", function (ev) { FUNDO.forEach(function (f) { if (M.fd[f[0]] === ev.layer) S.fundo = f[0]; }); M.el.classList.toggle("tn-sat", S.fundo === "satelite"); CAM.forEach(function (c) { M.cam[c[0]].eachLayer(function (l) { l.setStyle(estCam(c)); }); }); if (M.pts) redesenha(M); setTimeout(grava, 0); });
    m.on("overlayadd overlayremove", function (ev) { CAM.forEach(function (c) { if (M.cam[c[0]] !== ev.layer) return; S.cam[c[0]] = ev.type === "overlayadd" ? 1 : 0; if (S.cam[c[0]]) poeCam(M, c); }); setTimeout(grava, 0); });
    var lc = L.control.layers(nf, nc, { collapsed: false, position: "topright" }).addTo(m), d = lc.getContainer(), b = L.DomUtil.create("button", "tn-lay-bt"), lista = d.querySelector(".leaflet-control-layers-list");
    M.av = L.DomUtil.create("p", "tn-lay-av", d); M.av.setAttribute("role", "status"); d.classList.add("tn-lay"); b.type = "button"; d.insertBefore(b, d.firstChild);
    b.innerHTML = "<svg viewBox='0 0 24 24' width='22' height='22' aria-hidden='true'><path d='M12 3 2 8l10 5 10-5-10-5Z' fill='#0b4f8a'/><path d='m2 12 10 5 10-5M2 16l10 5 10-5' fill='none' stroke='#0b4f8a' stroke-width='1.8' stroke-linejoin='round'/></svg><span>Camadas</span><em aria-hidden='true'>▴</em>";
    M.menu = function (abre) { var era = !d.classList.contains("min"); d.classList.toggle("min", !abre); b.setAttribute("aria-expanded", !!abre); b.title = abre ? "Recolher as camadas do mapa" : "Mostrar as camadas do mapa"; b.setAttribute("aria-label", b.title); lista.style.maxHeight = Math.max(150, m.getSize().y - 100) + "px"; return era; };
    b.onclick = function () { M.menu(d.classList.contains("min")); }; d.addEventListener("keydown", function (ev) { if (ev.key === "Escape" && M.menu(false)) { ev.stopPropagation(); b.focus(); } }); M.menu(false); iguala(M);
  }
  function poeCam(M, c) {
    var g = M.cam[c[0]], p = "c_" + c[0]; if (g.ok) return; g.ok = true; M.av.textContent = "";
    geo(c[0]).then(function (j) { g.addLayer(L.geoJSON(j, { pane: p, interactive: false, renderer: L.canvas({ pane: p, padding: .3 }), style: estCam(c) })); })
      .catch(function () { g.ok = false; M.m.removeLayer(g); M.av.textContent = c[1] + ": não carregou agora. Marque de novo para tentar."; });
  }
  function iguala(M) {   // o que foi ligado num mapa aparece também no outro
    var f = S.fundo, ca = L.extend({}, S.cam), p = function (l, sim) { if (sim !== M.m.hasLayer(l)) { if (sim) M.m.addLayer(l); else M.m.removeLayer(l); } };
    FUNDO.forEach(function (x) { if (x[0] !== f) p(M.fd[x[0]], false); }); p(M.fd[f], true); CAM.forEach(function (c) { p(M.cam[c[0]], !!ca[c[0]]); });
  }
  // desenho das estações. lis: [{e, v: valor, c: cor da faixa (null = sem número), susp, parc: período incompleto, dica: função}], a última por cima; o: {casas, inv: menor primeiro, chuva, semDica}
  function desenha(M, lis, sel, o) { M.lis = lis; M.sel = sel; M.o = o; redesenha(M); }
  function redesenha(M) {
    var num = S.vis === "valores" ? cabem(M) : null, sat = S.fundo === "satelite", achou = false; M.pts.clearLayers(); M.sobre = false;
    var poe = function (r) {
      var s = M.sel === r.e, ll = [r.e.lat, r.e.lon], t = num && num[r.e.c], x;
      if (t) x = L.marker(ll, { keyboard: false, zIndexOffset: s ? 9000 : 0, icon: L.divIcon({ className: "tn-val", iconSize: [0, 0], html: "<b class='" + (s ? "s " : "") + (r.susp ? "q" : r.parc ? "p" : "") + "' style='background:" + r.c + ";color:" + (escuro(r.c) ? "#fff" : "#111") + "'>" + t + (r.susp ? "?" : "") + "</b>" }) });
      else x = L.circleMarker(ll, { radius: s ? 11 : num ? 3.5 : innerWidth < 600 ? 6 : 7.5, weight: s ? 3.5 : r.susp ? (num ? 2 : 2.5) : r.parc && !num ? 1.6 : 1, color: s ? (sat ? "#ffd60a" : "#0b2f55") : r.susp ? "#b42318" : sat ? (r.c ? "#1d2733" : "#fff") : r.c ? "#44505c" : "#7a8693", dashArray: s || num || (r.c && !r.parc) ? null : r.c ? "3,2" : "2,2", fillColor: r.c || "#fff", fillOpacity: r.c ? .95 : sat ? .15 : .6 });
      x.on("click", function (ev) { if (ev.originalEvent) ev.originalEvent.__lugar = 1; M.menu(false); some(M); M.clica(s ? null : r.e); }); x.on("mouseover", function () { M.sobre = true; some(M); }); x.on("mouseout", function () { M.sobre = false; });
      if (!estreito(M)) x.bindTooltip(r.dica, { direction: "top", offset: t ? [0, -10] : [0, 0] }); M.pts.addLayer(x);
    };
    M.lis.forEach(function (r) { if (r.e === M.sel) achou = r; else poe(r); }); M.seld = null; if (M.sel) { poe(achou || { e: M.sel, dica: M.o.semDica }); M.seld = achou ? achou.dica : M.o.semDica; } some(M);
  }
  function cabem(M) {   // quais números cabem sem encostar um no outro neste zoom; os outros ficam como ponto pequeno
    var z = M.m.getZoom(), b = M.m.getBounds().pad(.15), o = M.o, pos = [], ok = {};
    M.lis.filter(function (r) { return r.c && b.contains([r.e.lat, r.e.lon]); }).sort(function (p, q) { return (q.e === M.sel) - (p.e === M.sel) || (p.parc || p.susp ? 1 : 0) - (q.parc || q.susp ? 1 : 0) || (o.inv ? 1 : -1) * (p.v - q.v); }).forEach(function (r) {
      var t = nb(r.v, o.casas && (z >= 8.5 || (o.chuva && r.v > 0 && r.v < 1) || corDe(o.f, Math.round(r.v)) !== r.c) ? o.casas : 0), w = (t.length + (r.susp ? 1 : 0)) * 7.6 + 14, p = M.m.latLngToLayerPoint([r.e.lat, r.e.lon]);
      if (pos.some(function (q) { return Math.abs(q.x - p.x) < (q.w + w) / 2 + 2 && Math.abs(q.y - p.y) < 23; })) return; p.w = w; pos.push(p); ok[r.e.c] = t;
    }); return ok;
  }
  function maisPerto(M, p) { var lim = window.matchMedia && matchMedia("(pointer:coarse)").matches ? 18 : 9, m = null; M.lis.forEach(function (r) { var q = M.m.latLngToContainerPoint([r.e.lat, r.e.lon]), d = Math.sqrt((q.x - p.x) * (q.x - p.x) + (q.y - p.y) * (q.y - p.y)); if (d < lim) { lim = d; m = r; } }); return m; }   // dedo grosso: vale a estação mais próxima
  function volta(M) { iguala(M); setTimeout(function () { M.m.invalidateSize({ pan: false }); }, 50); }

  function cedo() { return DIAK[S.v] && DIAK[S.v][0] === "hoje" && !E.some(function (e) { return e.o && e.o.hoje; }); }   // logo depois da meia-noite
  var CEDO = "O dia acabou de começar e ainda não há leitura de hoje. Escolha o valor de ontem.";
  function dica(e) { var x = valor(S.v, e); return "<b>" + esc(e.nome) + "</b><br>" + (x ? (vazioSeco(S.v, x) ? "Leitura incompleta: " + x.n + " de " + x.de + " h" : nb(x.v, V[S.v][3]) + " " + un(S.v) + " " + esc(quando(S.v, x)) + faltaTxt(S.v, x)) + (x.susp ? "<br><b>Leitura em conferência</b>" : "") : "Sem leitura recente") + (V[S.v][0] === "chuva" && curso(e) ? "<br>" + curso(e) : "") + "<br>" + rn(e); }
  function legenda(f) { return f.c.map(function (c, i) { return "<span><i style='background:" + c + "'></i>" + f.t[i] + "</span>"; }).join(""); }
  function pintaMapa() {
    var f = fx(S.v), u = un(S.v), lis = visiveis().map(function (e) { return { e: e, x: valor(S.v, e) }; }), com = lis.filter(function (r) { return r.x; }), susp = com.some(function (r) { return r.x.susp; }), vaz = com.some(function (r) { return vazioSeco(S.v, r.x); });
    $("tn-tit").textContent = V[S.v][2] + " (" + u + ")";
    $("tn-leg").innerHTML = legenda(f) + (vaz ? "<span><i class='x'></i>leitura incompleta</span>" : "") + (susp ? "<span><i class='s'></i>em conferência</span>" : "");
    $("tn-mnota").textContent = cedo() ? CEDO : plural(com.length, "estação mostrada", "estações mostradas") + ". " + (V[S.v][0] === "chuva" ? (S.v === "c9" ? "Soma parcial desde as 9h de " + dBR(D.chuva.fechamento || "").slice(0, 5) + ". " : "") + "A chuva do dia, fechada às 9h, é a do SEIA, no painel Chuva nas estações." : S.sel ? "Toque fora das estações para desmarcar." : "Toque numa estação para ver os números dela.");
    if (!L) return; var novo = !MA; if (novo) MA = montaMapa("tn-map", function (e) { escolhe(e, true); }); else volta(MA);
    // as de maior valor por cima das outras (na umidade e nas mínimas, as de menor valor)
    desenha(MA, com.sort(function (a, b) { return (V[S.v][4] ? -1 : 1) * (a.x.v - b.x.v); }).map(function (r) { return { e: r.e, v: r.x.v, c: cor(S.v, r.x), susp: r.x.susp, dica: function () { return dica(r.e); } }; }), S.sel, { f: f, casas: V[S.v][3], inv: V[S.v][4], chuva: V[S.v][0] === "chuva", semDica: function () { return S.sel ? dica(S.sel) : ""; } });
    if (novo) foca(true);
  }
  function foca(ja) { if (MA && S.sel) MA.m.setView([S.sel.lat, S.sel.lon], Math.max(MA.m.getZoom(), 8.5), { animate: !ja }); }
  // rola: traz a ficha para a tela se ela estiver fora; foco: leva o teclado e o leitor de tela para a ficha
  function escolhe(e, rola, foco) {
    if (S.aba !== "agora") {
      S.hm = e; marcaHM(); grava(); if (!e) return; S.h = e; estacao().then(function () { if (S.hm === e && (foco || innerWidth >= 1000)) $("tn-hcard").scrollIntoView({ behavior: "smooth", block: "start" }); }); if (foco) $("tn-hest").focus({ preventScroll: true }); return;   // rola só depois de desenhar: a troca do conteúdo cortava a rolagem
    }
    S.sel = e; if (!e) $("tn-bus").value = ""; pintaMapa(); ficha(); marcaLinha(); grava(); if (!e) return;
    if (foco && $("tn-fn")) $("tn-fn").focus({ preventScroll: true });
    if (rola && (foco || innerWidth >= 1000)) { var r = $("tn-ficha").getBoundingClientRect(); if (r.top < 0 || r.top > innerHeight - 120) $("tn-ficha").scrollIntoView({ behavior: "smooth", block: innerWidth < 1000 ? "nearest" : "start" }); }
  }

  // ---------- ficha da estação ----------
  function linha(rot, k, e) { var x = valor(k, e); return x ? "<div><b>" + (vazioSeco(k, x) ? "–" : nb(x.v, V[k][3]) + " " + un(k)) + "</b><span>" + rot + (x.hd ? ", às " + x.hd + "h" : x.ate ? ", até " + x.ate : x.u && /^(t|ur|v)$/.test(k) && x.u !== D.horas[D.horas.length - 1] ? ", leitura das " + hTxt(x.u) : "") + faltaTxt(k, x) + (x.dir != null ? (Math.round(x.v) ? ", vindo de " + rumo(x.dir) : ": sem vento") : "") + "</span>" + (x.susp ? "<span class='tn-sus'>em conferência</span>" : "") + "</div>" : ""; }
  function ficha() {
    var e = S.sel, F = $("tn-ficha");
    if (!e) {
      var lis = melhor(S.v).slice(0, 10), seca = V[S.v][0] === "chuva"; if (seca) lis = lis.filter(function (r) { return r.x.v >= .1; });
      F.innerHTML = "<h3>" + (V[S.v][4] ? "Os menores valores" : seca ? "Onde mais choveu" : "Os maiores valores") + "</h3><p class='tn-nota' style='margin:0 0 .4rem'>" + V[S.v][2] + ". Toque numa estação para ver a ficha.</p>" + (lis.length ? "<ol class='tn-lis'>" + lis.map(function (r, i) { return "<li><span>" + (i + 1) + "</span><span><button type='button' class='tn-lk' data-e='" + esc(r.e.c) + "'>" + esc(r.e.nome) + "</button><small>" + esc(quando(S.v, r.x)) + faltaTxt(S.v, r.x) + "</small></span><b>" + nb(r.x.v, V[S.v][3]) + " " + un(S.v) + "</b></li>"; }).join("") + "</ol>" : "<p>" + (seca ? "Nenhuma estação registrou chuva neste período." : cedo() ? CEDO : "Sem leitura.") + "</p>"); return;
    }
    var o = e.o || {}, h = "<div class='tn-fic'><div><h3 id='tn-fn' tabindex='-1'>" + esc(e.nome) + "</h3><p class='tn-nota' style='margin:0'>" + (norm(e.n) === norm(e.mun) ? "" : esc(e.mun) + " · ") + rn(e) + (e.op && e.rede === "ANA" ? ", operada por " + esc(e.op) : "") + (e.rede === "PARTICULAR" ? ", rede " + esc(e.op) + ", pela Sigma Meteorologia" : "") + (e.conv ? ", convencional" : "") + " · código " + esc(e.c) + "</p></div><button type='button' class='tn-bt' id='tn-fx'>Fechar</button></div>";
    if (!e.o) h += "<p>" + (e.fechada ? "Esta estação está fora de operação." : e.conv ? "Estação com observador: aparece só no histórico." : "Esta estação não transmitiu nas últimas horas.") + "</p>"; else if (V[S.v][0] === "chuva" && e.rede === "AEROPORTO") h += "<p class='tn-av' style='margin:.6rem 0 0'>O aeroporto não informa a chuva em milímetros.</p>"; else if (V[S.v][0] !== "chuva" && SO_CHUVA[e.rede]) h += "<p class='tn-av' style='margin:.6rem 0 0'>Esta estação mede só chuva.</p>"; else if (!valor(S.v, e)) h += "<p class='tn-av' style='margin:.6rem 0 0'>Esta estação não tem leitura recente de " + { chuva: "chuva", temp: "temperatura", umid: "umidade", vento: "vento" }[V[S.v][0]] + ".</p>";
    if (e.rede === "PARTICULAR") h += "<p class='tn-nota'>Estação de particular: não segue o padrão de instalação das redes oficiais. A posição no mapa é aproximada (cerca de 1 km).</p>"; var num = linha("agora", "t", e) + linha("umidade agora", "ur", e) + linha("máxima de hoje", "tx", e) + linha("mínima de hoje", "tn", e) + linha("vento médio agora", "v", e) + linha("maior rajada de hoje", "raj", e);
    if (num) h += "<div class='tn-num'>" + num + "</div>"; if (/[tuvmc]/.test(o.susp || "")) h += "<p class='tn-av'>Há leitura em conferência nesta estação: o valor foge muito do esperado e pode ser defeito do sensor.</p>";
    if (o.h) {
      h += "<h4>Chuva nas últimas 24 horas (mm por hora)</h4>" + (o.h.some(function (v) { return v != null; }) ? barras(o.h) : ""); h += "<div class='tn-num'>" + linha("na última hora", "c1", e) + linha("em 3 horas", "c3", e) + linha("em 24 horas", "c24", e) + linha("desde as 9h, parcial", "c9", e) + "</div>" + (curso(e) ? "<p class='tn-nota'><b>" + curso(e) + ".</b></p>" : "") + (o.ch ? "" : "<p class='tn-nota'>Sem leitura de chuva nas últimas 3 horas.</p>");
    }
    if (o.seia != null && D.seia_dia) h += "<p class='tn-nota'><b>Chuva do dia " + dBR(D.seia_dia).slice(0, 5) + " (SEIA): " + nb(o.seia, 1) + " mm,</b> das 9h de " + dBR(new Date(Date.parse(D.seia_dia + "T00:00:00Z") - 864e5).toISOString()).slice(0, 5) + " às 9h de " + dBR(D.seia_dia).slice(0, 5) + ". É o valor que vale para o dia.</p>";
    if (o.t) h += "<h4>Temperatura nos últimos 3 dias (°C)</h4>" + linhas(o.t, "#b8481b", "°C", 1); if (o.ur) h += "<h4>Umidade nos últimos 3 dias (%)</h4>" + linhas(o.ur, "#1f7a6e", "%", 0); if (o.v) h += "<h4>Vento médio nos últimos 3 dias (km/h)</h4>" + linhas(o.v.map(kmh), "#4d5f7a", "km/h", 0);
    var viz = E.filter(function (z) { return z !== e && z.o && (S.redes[z.rede] || z.rede !== "PARTICULAR") && norm(z.mun) === norm(e.mun) && valor(S.v, z); }).sort(function (a, b) { return (V[S.v][4] ? 1 : -1) * (valor(S.v, a).v - valor(S.v, b).v); }).slice(0, 8);
    if (viz.length) h += "<h4>Outras estações em " + esc(e.mun) + "</h4><p class='tn-nota' style='margin:0'>" + V[S.v][2] + "</p><ul class='tn-lis'>" + viz.map(function (z) { var x = valor(S.v, z); return "<li style='grid-template-columns:minmax(0,1fr) auto'><span><button type='button' class='tn-lk' data-e='" + esc(z.c) + "'>" + esc(z.nome) + "</button></span><b>" + (vazioSeco(S.v, x) ? "incompleta" : nb(x.v, V[S.v][3]) + " " + un(S.v)) + (x.susp ? " <span class='tn-sus'>?</span>" : "") + "</b></li>"; }).join("") + "</ul>";
    if (e.hist) h += "<div class='tn-ac'><button type='button' class='tn-bt' id='tn-fh'>Ver o histórico desta estação</button></div>";
    F.innerHTML = h; $("tn-fx").onclick = function () { escolhe(null); var b = F.querySelector("button"); if (b) b.focus({ preventScroll: true }); }; if ($("tn-fh")) $("tn-fh").onclick = function () { S.h = S.hs = S.sel; S.hm = S.h; S.rola = true; S.aba = "historico"; aba(); grava(); $("tn-hest").focus({ preventScroll: true }); };
  }
  function escala(mx) { if (!(mx > 0)) return 1; var b = Math.pow(10, Math.floor(Math.log(mx) / Math.LN10)), q = [1, 2, 5, 10]; for (var i = 0; i < 4; i++) if (mx / (q[i] * b) <= 4) return q[i] * b; return 10 * b; }
  function barras(v) {
    var W = 370, H = 150, l = 30, t = 8, b = 24, n = v.length, w = (W - l - 4) / n, mx = Math.max.apply(null, v.map(function (x) { return x || 0; })), p = escala(Math.max(mx, 2)), top = Math.ceil(Math.max(mx, 2) / p) * p, y = function (x) { return H - b - (H - b - t) * x / top; }, h = "";
    for (var g = 0; g <= top + 1e-9; g += p) h += "<line x1='" + l + "' x2='" + (W - 4) + "' y1='" + y(g) + "' y2='" + y(g) + "' stroke='#e3e8ed'/><text x='" + (l - 4) + "' y='" + (y(g) + 4) + "' text-anchor='end' font-size='12' fill='#55606b'>" + nb(g, p < 1 ? 1 : 0) + "</text>";
    v.forEach(function (x, i) { var k = D.chuva.horas[i], X = l + i * w, tt = "<title>" + hdTxt(k) + ": " + (x == null ? "sem leitura" : nb(x, 1) + " mm") + "</title>"; h += x == null ? "<rect x='" + (X + 1) + "' y='" + (H - b - 4) + "' width='" + (w - 2) + "' height='4' fill='#c5ccd3'>" + tt + "</rect>" : "<rect x='" + X + "' y='" + t + "' width='" + w + "' height='" + (H - b - t) + "' fill='transparent'>" + tt + "</rect>" + (x > 0 ? "<rect x='" + (X + 1) + "' y='" + y(x) + "' width='" + (w - 2) + "' height='" + (H - b - y(x)) + "' rx='2' fill='#1f5fa8' pointer-events='none'/>" : ""); if (loc(dataH(k)).h % 6 === 0) h += "<text x='" + (X + w / 2) + "' y='" + (H - 7) + "' text-anchor='middle' font-size='12' fill='#55606b'>" + hTxt(k) + "</text>"; });
    return "<svg class='tn-svg' viewBox='0 0 " + W + " " + H + "' role='img' aria-label='Chuva por hora nas últimas 24 horas; maior valor: " + nb(mx, 1) + " milímetros'>" + h + "</svg>" + (v.some(function (x) { return x == null; }) ? "<p class='tn-nota'>Traço cinza: hora sem leitura.</p>" : "");
  }
  function linhas(v, c, u, casas) {
    var W = 370, H = 140, l = 30, t = 10, b = 24, n = v.length, z = v.filter(function (x) { return x != null; }); if (!z.length) return ""; var mn = Math.min.apply(null, z), mx = Math.max.apply(null, z), p = escala(Math.max(mx - mn, 4)), lo = Math.floor(mn / p) * p, hi = Math.max(lo + p, Math.ceil(mx / p) * p), X = function (i) { return l + (W - l - 6) * i / (n - 1); }, y = function (x) { return H - b - (H - b - t) * (x - lo) / (hi - lo); }, h = "", d = "", ab = false;
    for (var g = lo; g <= hi + 1e-9; g += p) h += "<line x1='" + l + "' x2='" + (W - 6) + "' y1='" + y(g) + "' y2='" + y(g) + "' stroke='#e3e8ed'/><text x='" + (l - 4) + "' y='" + (y(g) + 4) + "' text-anchor='end' font-size='12' fill='#55606b'>" + nb(g) + "</text>";
    v.forEach(function (x, i) { var q = loc(dataH(D.horas[i])); if (q.h === 0) h += "<line x1='" + X(i) + "' x2='" + X(i) + "' y1='" + t + "' y2='" + (H - b) + "' stroke='#cfd6dd'/>"; if (q.h === 12) h += "<text x='" + X(i) + "' y='" + (H - 7) + "' text-anchor='middle' font-size='12' fill='#55606b'>" + p2(q.d) + "/" + p2(q.m + 1) + "</text>"; if (x == null) { ab = false; return; } d += (ab ? "L" : "M") + X(i).toFixed(1) + " " + y(x).toFixed(1) + (ab ? "" : "h.1"); ab = true; });
    h += "<path d='" + d + "' fill='none' stroke='" + c + "' stroke-width='2.4' stroke-linejoin='round' stroke-linecap='round'/>"; v.forEach(function (x, i) { if (x != null) h += "<circle cx='" + X(i).toFixed(1) + "' cy='" + y(x).toFixed(1) + "' r='4' fill='transparent'><title>" + hdTxt(D.horas[i]) + ": " + nb(x, casas) + " " + u + "</title></circle>"; });
    return "<svg class='tn-svg' viewBox='0 0 " + W + " " + H + "' role='img' aria-label='De " + nb(mn, casas) + " a " + nb(mx, casas) + " " + u + " nos últimos 3 dias'>" + h + "</svg>";
  }

  // ---------- tabela ----------
  var COL = [["nome", "Estação", "e"], ["rede", "Rede", "e"], ["c1", "Chuva 1 h"], ["c6", "Chuva 6 h"], ["c24", "Chuva 24 h"], ["c9", "Desde as 9h"], ["t", "Temp. agora"], ["tx", "Máx. hoje"], ["tn", "Mín. hoje"], ["ur", "Umidade"], ["raj", "Rajada hoje"]];
  function colunas() { var g = V[S.v][0], c = COL.slice(2); if (!c.some(function (x) { return x[0] === S.v; })) c.unshift([S.v, V[S.v][1]]); return [COL[0]].concat(c.filter(function (x) { return V[x[0]][0] === g; }), c.filter(function (x) { return V[x[0]][0] !== g; }), [COL[1]]); }   // as da variável escolhida vêm primeiro
  function linhasTab() {
    var k = S.ord.k || (colunas().some(function (c) { return c[0] === S.v; }) ? S.v : "c24"), T = visiveis().map(function (e) { return { e: e, x: V[k] ? valor(k, e) : null }; });
    T.sort(function (a, b) { if (!V[k]) return (S.ord.desc ? -1 : 1) * a.e[k].localeCompare(b.e[k], "pt-BR"); var A = a.x && !vazioSeco(k, a.x), B = b.x && !vazioSeco(k, b.x); if (!A || !B) return A ? -1 : B ? 1 : a.e.nome.localeCompare(b.e.nome, "pt-BR"); return (S.ord.desc ? -1 : 1) * (a.x.v - b.x.v) || a.e.nome.localeCompare(b.e.nome, "pt-BR"); }); T.k = k; return T;
  }
  function tabela() {
    var T = linhasTab(), CO = colunas(), nt = T.length, kt = T.k; if (!S.tt) T = T.slice(0, 20); T.k = kt; $("tn-tt").hidden = nt <= 20; $("tn-tt").textContent = S.tt ? "Mostrar só 20" : "Mostrar todas (" + nt + ")"; $("tn-tt").setAttribute("aria-expanded", S.tt); $("tn-tab").innerHTML = "<caption class='inema-sr'>Leituras de cada estação</caption><thead><tr>" + CO.map(function (c) { var s = c[0] === T.k; return "<th scope='col' class='" + (c[2] || "") + "' aria-sort='" + (s ? (S.ord.desc ? "descending" : "ascending") : "none") + "'><button type='button' data-k='" + c[0] + "'>" + c[1] + (V[c[0]] ? " <small>(" + un(c[0]) + ")</small>" : "") + (s ? (S.ord.desc ? " ▼" : " ▲") : "") + "</button></th>"; }).join("") + "</tr></thead><tbody>" + T.map(function (r) {
      return "<tr data-c='" + esc(r.e.c) + "'" + (S.sel === r.e ? " class='s'" : "") + ">" + CO.map(function (c) { if (c[0] === "nome") return "<td class='e'><button type='button' class='tn-lk' data-e='" + esc(r.e.c) + "'>" + esc(r.e.nome) + "</button></td>"; if (c[0] === "rede") return "<td class='e'>" + rn(r.e) + "</td>"; var x = valor(c[0], r.e); return "<td>" + (!x || vazioSeco(c[0], x) ? "–" : nb(x.v, V[c[0]][3]) + (x.susp ? " <span class='tn-sus' title='em conferência'>?</span>" : x.parc ? "*" : "")) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody>";
  }
  function marcaLinha() { [].forEach.call($("tn-tab").querySelectorAll("tr[data-c]"), function (t) { t.className = S.sel && t.getAttribute("data-c") === S.sel.c ? "s" : ""; }); }
  function baixaTab() {
    var T = linhasTab(), L1 = [["Tempo nas estações, atualizado em " + I.dataHora(D.gerado_em) + ". Chuva das últimas horas, sem consistência; a chuva do dia é a do SEIA. As estações particulares não vão neste arquivo."], ["codigo", "estacao", "municipio", "rede", "latitude", "longitude"].concat(Object.keys(V).map(function (k) { return V[k][2] + " (" + un(k) + ")"; }), ["em conferencia"])];
    T.forEach(function (r) { if (r.e.rede === "PARTICULAR") return; L1.push([r.e.c, r.e.n, r.e.mun, rn(r.e), r.e.lat, r.e.lon].concat(Object.keys(V).map(function (k) { var x = valor(k, r.e); return x && !vazioSeco(k, x) ? Math.round(x.v * 10) / 10 : null; }), [r.e.o.susp ? (/t/.test(r.e.o.susp) ? "temperatura " : "") + (/u/.test(r.e.o.susp) ? "umidade " : "") + (/[vm]/.test(r.e.o.susp) ? "vento " : "") + (/c/.test(r.e.o.susp) ? "chuva" : "") : ""])); }); I.csv("tempo_nas_estacoes.csv", L1);
  }

  // ---------- histórico ----------
  function comHist() { return E.filter(function (e) { return e.hist && !oculta(e); }); }
  function partHist() { return E.filter(function (e) { return e.rede === "PARTICULAR" && e.hist; }); }
  function estado() { if (!EST) { var p = EST = arq("estado.json").then(function (j) { p.j = j; return j; }); p.catch(function () { if (EST === p) EST = null; }); } return EST; }
  function historico() {
    $("tn-hck").hidden = !partHist().length; $("tn-hpart").checked = !!S.redes.PARTICULAR;
    var lis = comHist(); if (!lis.length) { $("tn-hcorpo").innerHTML = "<p>O histórico ainda está sendo montado.</p>"; return; }
    if (S.sel !== S.hs) { S.hs = S.sel; if (S.sel && S.sel.hist) S.h = S.hm = S.sel; }          // escolhida em Agora depois da última visita
    if (oculta(S.hm)) S.hm = null; if (!S.h || !S.h.hist || oculta(S.h)) { var z = lis.slice().sort(function (a, b) { return b.hist[2] - a.hist[2]; }); S.h = z.filter(function (e) { return e.c === "A401"; })[0] || z[0]; }
    controlesHM(mesesDisp()); if (!$("tn-hlis").innerHTML) I.carregando($("tn-hlis"), "Carregando o mapa…"); Promise.all([estado().then(pintaHM, pintaHM), estacao()]).then(function () { if (S.rola) { S.rola = false; $("tn-hcard").scrollIntoView({ block: "start" }); } }); extremos();   // veio de "Ver o histórico desta estação": desce até ele depois que o mapa e a lista ocuparam o lugar
  }
  function estacao() {
    var lis = comHist(), s = $("tn-hest");
    $("tn-hsem").innerHTML = S.sel && !S.sel.hist && !S.hm ? "<p class='tn-av'>" + esc(S.sel.nome) + " não tem histórico aqui" + (SO_CHUVA[S.sel.rede] ? ", porque mede só chuva" : S.sel.rede === "PARTICULAR" ? ", porque começou a ser lida há pouco" : "") + ". Mostrando " + esc(S.h.nome) + ".</p>" : "";
    var grupo = function (t, f) { var q = lis.filter(f); return q.length ? "<optgroup label='" + t + "'>" + q.map(function (e) { return "<option value='" + esc(e.c) + "'" + (e === S.h ? " selected" : "") + ">" + esc(e.nome) + " · desde " + (e.baixando || e.hist[0].slice(0, 4)) + "</option>"; }).join("") + "</optgroup>" : ""; };
    s.innerHTML = grupo("INEMA", function (e) { return e.rede === "INEMA"; }) + grupo("INMET, automáticas", function (e) { return e.rede === "INMET" && !e.conv; }) + grupo("INMET, convencionais", function (e) { return e.conv; }) + grupo("Aeroportos", function (e) { return e.rede === "AEROPORTO"; }) + grupo("Particulares", function (e) { return e.rede === "PARTICULAR"; });
    var c = S.h.c, m = ++seq; if (!HIST[c]) { I.carregando($("tn-hcorpo"), "Carregando o histórico…"); }
    return (HIST[c] ? Promise.resolve(HIST[c]) : arq((S.h.rede === "PARTICULAR" ? "particulares/" : "") + "hist/" + encodeURIComponent(c.replace("@", "_")) + ".json")).then(function (j) { HIST[c] = j; if (m === seq) desenhaHist(j); }).catch(function () { if (m === seq) I.erro($("tn-hcorpo"), "O histórico desta estação não carregou agora.", estacao); });
  }

  // ---------- mapa do histórico: todas as estações num mês, ano ou dia ----------
  function diaMais(d, n) { return new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10); }
  function noMes(am) { return new Date(Date.UTC(+am.slice(0, 4), +am.slice(5), 0)).getUTCDate(); }
  function mesPadrao(ks) { return ks[ks.length - (ks.length > 1 && emCurso(ks[ks.length - 1]) && +D.gerado_em.slice(8, 10) <= 3 ? 2 : 1)]; }   // nos 3 primeiros dias, abre no mês que fechou
  function mesesDisp() {   // meses com leitura em alguma estação; sem o estado.json, do primeiro ao último mês do cadastro
    if (EST && EST.j) return Object.keys(EST.j.meses); var a = "9999", b = "", r = []; comHist().forEach(function (e) { if (e.hist[0] < a) a = e.hist[0]; if (e.hist[1] > b) b = e.hist[1]; });
    for (var y = +a.slice(0, 4), m = +a.slice(5); b && y + "-" + p2(m) <= b; m === 12 ? (y++, m = 1) : m++) r.push(y + "-" + p2(m)); return r;
  }
  function anosDisp(ks) { var o = {}; ks.forEach(function (k) { o[k.slice(0, 4)] = 1; }); return Object.keys(o).sort(); }
  function med() { return S.pt === "dia" ? { txm: "tx", tnm: "tn", v: "raj", chx: "ch" }[S.med] || S.med : S.med; }   // o dia não tem média das máximas nem vento médio
  function nomeMed(k) { return S.pt === "dia" && MD[k][10] || MD[k][0]; }
  function guardado(a) { if (!ARQ[a]) {   // com as particulares junto, se já havia alguma no período
      var t = a.slice(4, -5), p = partHist().some(function (e) { return e.hist[0].slice(0, t.length) <= t; }) ? arq("particulares/" + a).catch(function () { return null; }) : null;
      ARQ[a] = Promise.all([arq(a), p]).then(function (r) { if (r[1]) junta(r[0].est, r[1].est); return r[0]; }); ARQ[a].catch(function () { delete ARQ[a]; }); } return ARQ[a]; }
  function limitesDia(ks) { var u = D.gerado_em.slice(0, 10), a = diaMais(u, -399), p = ks[0] + "-01"; return [p > a ? p : a, u]; }
  function listaPer(ks) { return S.pt === "mes" ? ks : anosDisp(ks); }
  function trocaTipo(t) {   // muda de mês para ano ou dia sem sair da época que estava na tela
    var ks = mesesDisp(), a = S.pt === "ano" ? S.pa : S.pt === "mes" ? S.pm : S.pd, l = limitesDia(ks); S.pt = t; S.todas = false;
    if (t === "ano") S.pa = a.slice(0, 4); else if (t === "mes") { var q = ks.filter(function (k) { return k.slice(0, a.length > 4 ? 7 : 4) === a.slice(0, 7); }); if (a.length !== 4 || !S.pm || S.pm.slice(0, 4) !== a) S.pm = q.pop() || S.pm; }
    else if (!S.pd || S.pd.slice(0, a.length) !== a) { var f = a.length === 7 ? a + "-" + p2(noMes(a)) : a + "-12-31"; S.pd = f >= l[1] ? diaMais(l[1], -1) : f; }
  }
  // mês em curso: conta só os dias que já terminaram, e fica à parte quem tem menos de 80% deles
  function doMes(r, q, am) { if (!r || r[q[1]] == null) return null; var ec = emCurso(am), n = q[3] == null ? null : r[q[3]], dm = ec ? Math.max(+D.gerado_em.slice(8, 10) - 1, n || 1) : noMes(am); return { v: r[q[1]], d: q[2] && r[q[2]] ? am + "-" + p2(r[q[2]]) : null, n: n, de: dm, parc: ec ? n != null && n < .8 * dm : q[4] ? !!(r[18] & q[4]) : n < dm - 10 }; }
  function doAno(ms, q, ano) {   // extremo dos meses, ou média dos meses pesada pelos dias com leitura; completo: os 12 meses completos ou, no ano em curso, 80% dos dias até ontem
    var ec = ano === D.gerado_em.slice(0, 4), dias = ec ? Math.max(1, Math.round((Date.parse(D.gerado_em.slice(0, 10)) - Date.parse(ano + "-01-01")) / 864e5)) : 0, b = null, soma = 0, tot = 0, n = 0, m = 0, ok = 0; Object.keys(ms).forEach(function (mm) { var x = doMes(ms[mm], q, ano + "-" + mm); if (!x || (q === MD.raj && !(x.v > 0))) return; m++; n += x.n || 0; tot += x.v; if (!x.parc) ok++; if (q[2]) { if (!b || (q[8] ? x.v < b.v : x.v > b.v)) b = x; } else soma += x.v * x.n; });
    return !m || (!q[2] && !q[11] && !n) ? null : { v: q[11] ? tot : q[2] ? b.v : soma / n, d: q[2] ? b.d : null, n: q[3] == null ? null : n, m: m, parc: ec ? (q[3] == null ? m < .8 * +D.gerado_em.slice(5, 7) : n < .8 * dias) : ok < 12 };
  }
  function doPeriodo(j) {
    var q = MD[med()], out = []; Object.keys(j.est).forEach(function (c) {
      var e = POR[c], x = j.est[c], r = null, a = S.pt === "dia" && x[q[9]]; if (!e || oculta(e)) return;
      if (S.pt === "ano") r = doAno(x, q, S.pa); else if (S.pt === "mes") r = doMes(x[S.pm.slice(5)], q, S.pm); else if (a && a[+S.pd.slice(8) - 1] != null) { var pq = q[11] ? x.pc : q[5] === "temp" && x.p, hd = pq ? pq[+S.pd.slice(8)] : null; r = { v: a[+S.pd.slice(8) - 1], h: hd, parc: S.pd === D.gerado_em.slice(0, 10) || hd != null }; }
      if (!r || (q === MD.raj && !(r.v > 0))) return; r.e = e; if (q[6] === "km/h") r.v = kmh(r.v); r.v = Math.round(r.v * 10) / 10; out.push(r);
    }); return out;
  }
  function emCurPer() { return S.pt === "ano" ? S.pa === D.gerado_em.slice(0, 4) : S.pt === "mes" ? emCurso(S.pm) : S.pd === D.gerado_em.slice(0, 10); }
  function perTxt() { return S.pt === "ano" ? S.pa : S.pt === "mes" ? mesAno(S.pm) : dBR(S.pd); }
  function lidos(r) { return r.m ? plural(r.m, "mês", "meses") + (r.n ? " (" + plural(r.n, "dia", "dias") + ")" : "") + " com leitura" : r.h != null ? r.h + " de 24 h com leitura" : r.n != null ? r.n + " de " + r.de + " dias com leitura" : ""; }
  function tipoEst(e) { return rn(e) + (e.conv ? ", convencional" : "") + (e.fechada ? ", fora de operação" : ""); }
  function dicaHM(r) { var q = MD[med()]; return "<b>" + esc(r.e.nome) + "</b><br>" + nb(r.v, q[7]) + " " + q[6] + (r.d ? " em " + dBR(r.d) : "") + (lidos(r) ? "<br>" + lidos(r) : "") + (r.parc ? "<br><b>" + (emCurPer() && S.pt !== "dia" ? "Poucos dias com leitura" : { mes: "Mês", ano: "Ano", dia: "Dia" }[S.pt] + " incompleto") + "</b>" : "") + "<br>" + tipoEst(r.e); }
  function marcaHM() { if (MH) { MH.sel = S.hm; redesenha(MH); } }
  function controlesHM(ks) {
    if (/^ch/.test(S.med) && !(S.redes.PARTICULAR && partHist().length)) S.med = "tm"; var l = limitesDia(ks), an = anosDisp(ks); if (ks.indexOf(S.pm) < 0) S.pm = mesPadrao(ks); if (an.indexOf(S.pa) < 0) S.pa = S.pm.slice(0, 4); if (!S.pd || !(S.pd >= l[0] && S.pd <= l[1])) S.pd = diaMais(l[1], -1);
    [].forEach.call($("tn-pt").children, function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-pt") === S.pt); });
    var a = S.pt === "ano" ? S.pa : S.pm.slice(0, 4); $("tn-pm").hidden = S.pt !== "mes"; $("tn-pa").hidden = S.pt === "dia"; $("tn-pd").hidden = S.pt !== "dia";
    $("tn-pm").innerHTML = MES.map(function (x, i) { var k = a + "-" + p2(i + 1); return "<option value='" + p2(i + 1) + "'" + (k === S.pm ? " selected" : "") + (ks.indexOf(k) < 0 ? " disabled" : "") + ">" + x + "</option>"; }).join("");
    $("tn-pa").innerHTML = an.slice().reverse().map(function (x) { return "<option" + (x === a ? " selected" : "") + ">" + x + "</option>"; }).join(""); $("tn-pd").min = l[0]; $("tn-pd").max = l[1]; $("tn-pd").value = S.pd;
    var i = listaPer(ks).indexOf(S.pt === "mes" ? S.pm : S.pa), n = listaPer(ks).length, no = { mes: ["Mês anterior", "Mês seguinte"], ano: ["Ano anterior", "Ano seguinte"], dia: ["Dia anterior", "Dia seguinte"] }[S.pt];
    ["-1", "1"].forEach(function (s, k) { var b = RAIZ.querySelector("[data-pp='" + s + "']"); b.title = no[k]; b.setAttribute("aria-label", no[k]); b.disabled = S.pt === "dia" ? S.pd === l[k] : k ? i >= n - 1 : i <= 0; });
    $("tn-med").innerHTML = [["Temperatura", /^t/], ["Umidade", /^u/], ["Vento", /^(v|raj)$/]].concat(S.redes.PARTICULAR && partHist().length ? [["Chuva", /^ch/]] : []).map(function (g) { return "<optgroup label='" + g[0] + "'>" + Object.keys(MD).filter(function (k) { return g[1].test(k) && (S.pt !== "dia" || MD[k][9]); }).map(function (k) { return "<option value='" + k + "'" + (k === med() ? " selected" : "") + ">" + nomeMed(k) + "</option>"; }).join("") + "</optgroup>"; }).join("");
  }
  function pintaHM() {
    var ks = mesesDisp(); if (!ks.length || S.aba !== "historico") return; controlesHM(ks); var m = ++seqH, a = S.pt === "dia" ? "dia/" + S.pd.slice(0, 7) : "ano/" + (S.pt === "ano" ? S.pa : S.pm.slice(0, 4));
    if (!ARQ[a + ".json"]) I.carregando($("tn-hlis"), "Carregando o mapa…");
    return guardado(a + ".json").then(function (j) { if (m === seqH && S.aba === "historico") mostraHM(doPeriodo(j)); }, function (er) { if (m === seqH && S.aba === "historico") mostraHM([], er); });
  }
  function mostraHM(lis, er) {
    var k = med(), q = MD[k], f = fxM(q), np = lis.filter(function (r) { return r.parc; }).length, curso = emCurPer(), oq = { mes: "mês", ano: "ano", dia: "dia" }[S.pt];
    $("tn-htit").textContent = nomeMed(k) + (S.pt === "dia" ? " em " : " de ") + perTxt() + (curso ? ", até agora" : "") + " (" + q[6] + ")";
    $("tn-hleg").innerHTML = lis.length ? legenda(f) + (np ? "<span><i class='p'></i>" + (curso ? (S.pt === "dia" ? "dia em andamento" : "menos de 80% dos dias com leitura até agora") : { mes: "mês incompleto: mais de 10 dias sem leitura ou 5 seguidos", ano: "ano incompleto: com mês faltando ou incompleto", dia: "dia com menos de 18 horas de leitura" }[S.pt]) + "</span>" : "") : "";
    $("tn-hnota").textContent = !lis.length ? "" : (EXP[k] && !(S.pt === "dia" && k !== "raj") ? EXP[k] + " " : "") + (/^ch/.test(k) ? "O dia vai das 9h do dia anterior às 9h. " : "O dia vai da 0h às 24h. ") + plural(lis.length, "estação mostrada", "estações mostradas") + ". " + (np && S.pt === "dia" && !curso ? plural(np, "tem", "têm") + " menos de 18 horas de leitura no dia: o valor real pode ter sido mais alto. " : "") + (np && S.pt !== "dia" ? (np === lis.length ? (curso ? "Todas têm poucos dias de leitura até agora" : "Nenhuma tem o " + oq + " completo") : plural(np, "tem", "têm") + (curso ? " poucos dias de leitura até agora" : " o " + oq + " incompleto")) + (q[2] ? ": o extremo do " + oq + " inteiro pode ser outro. " : q[11] ? ": o total real pode ser maior. " : ": não compare essas médias como se fossem do " + oq + " inteiro. ") : "") + "Toque numa estação para abrir o histórico dela.";
    var inv = S.hord == null ? !!q[8] : S.hord; HML = lis.sort(function (a, b) { return (q[2] || S.pt === "dia" ? 0 : (a.parc ? 1 : 0) - (b.parc ? 1 : 0)) || (inv ? 1 : -1) * (a.v - b.v) || a.e.nome.localeCompare(b.e.nome, "pt-BR"); });   // médias de período incompleto ficam à parte; extremo aconteceu, então entra junto
    if (er && !/HTTP 404/.test(er.message)) I.erro($("tn-hlis"), "Os dados deste período não carregaram agora.", pintaHM); else listaHM(inv);
    if (!L) return; if (!MH) MH = montaMapa("tn-hmap", function (e) { escolhe(e, true); }); else volta(MH);
    desenha(MH, lis.slice().sort(function (a, b) { return (q[8] ? -1 : 1) * (a.v - b.v); }).map(function (r) { return { e: r.e, v: r.v, c: corDe(f, r.v, q[7]), parc: r.parc, dica: function () { return dicaHM(r); } }; }), S.hm, { f: f, casas: q[7], inv: q[8], semDica: function () { return S.hm ? "<b>" + esc(S.hm.nome) + "</b><br>Sem esta medida neste período" : ""; } });
  }
  function corDe(f, v, casas) { if (casas === 0) v = Math.round(v); for (var i = 0; i < f.q.length; i++) if (v < f.q[i]) return f.c[i]; return f.c[f.c.length - 1]; }
  var HML = [];
  function listaHM(inv) {
    var q = MD[med()], sep = !q[2] && S.pt !== "dia", n = 0, ant = null, T = S.todas ? HML : HML.slice(0, 10);
    if (!HML.length) { $("tn-hlis").innerHTML = "<p class='tn-av'>Nenhuma estação tem " + nomeMed(med()).toLowerCase() + " guardada " + (S.pt === "dia" ? "no dia " : "em ") + perTxt() + ". Escolha outro período ou outra medida.</p>"; return; }
    $("tn-hlis").innerHTML = "<span class='tn-seg' role='group' aria-label='Ordem da lista'><button type='button' data-ho='0' aria-pressed='" + !inv + "'>Maiores</button><button type='button' data-ho='1' aria-pressed='" + inv + "'>Menores</button></span><ol class='tn-lis" + (S.todas ? " t' tabindex='0" : "") + "'>" + T.map(function (r) {
      var h = ""; if (sep && r.parc !== ant) { if (r.parc) h = "<li class='h'>" + (emCurPer() ? "Com poucos dias de leitura" : "Com o " + (S.pt === "ano" ? "ano" : "mês") + " incompleto") + "</li>"; ant = r.parc; n = 0; } n++;
      return h + "<li><span>" + n + "</span><span><button type='button' class='tn-lk' data-e='" + esc(r.e.c) + "'>" + esc(r.e.nome) + "</button><small>" + [r.d ? "em " + dBR(r.d).slice(0, 5) : "", lidos(r), tipoEst(r.e)].filter(Boolean).join(" · ") + (!sep && r.parc && S.pt !== "dia" ? (emCurPer() ? " · poucos dias" : " · incompleto") : "") + "</small></span><b>" + nb(r.v, q[7]) + " " + q[6] + "</b></li>";
    }).join("") + "</ol><div class='tn-ac'>" + (HML.length > 10 ? "<button type='button' class='tn-bt' data-todas='1' aria-expanded='" + S.todas + "'>" + (S.todas ? "Mostrar só 10" : "Mostrar todas (" + HML.length + ")") + "</button>" : "") + (HML.some(function (r) { return r.e.rede !== "PARTICULAR"; }) ? "<button type='button' class='tn-bt' data-hcsv='1'>Baixar a lista (CSV)</button>" : "") + "</div>";
  }
  function baixaHM() {
    var q = MD[med()]; I.csv("historico_" + med() + "_" + S[{ ano: "pa", mes: "pm", dia: "pd" }[S.pt]] + ".csv", [[$("tn-htit").textContent + ". Incompleto = o período não tem leitura suficiente para comparar. As estações particulares não vão neste arquivo."], ["codigo", "estacao", "municipio", "rede", "latitude", "longitude", nomeMed(med()) + " (" + q[6] + ")", "dia do extremo", "dias com leitura", "meses com leitura", "periodo incompleto"]].concat(HML.filter(function (r) { return r.e.rede !== "PARTICULAR"; }).map(function (r) { return [r.e.c, r.e.n, r.e.mun, tipoEst(r.e), r.e.lat, r.e.lon, r.v, r.d, r.n, r.m, r.parc ? "sim" : "não"]; })));
  }
  function emCurso(am) { return am === D.gerado_em.slice(0, 7); }
  function completo(r, k, am) { return !emCurso(am) && !(r[18] & HV[k][5]); }            // regra da OMM, calculada em gera_tempo.py
  function vh(k, r) { var x = r[HV[k][2]]; return k === "raj" ? kmh(x) : x; }
  function mesAno(am) { return MES[+am.slice(5) - 1] + " de " + am.slice(0, 4); }
  function desenhaHist(j) {
    var e = S.h, ks = Object.keys(j.meses), tem = Object.keys(HV).filter(function (k) { return ks.some(function (m) { return j.meses[m][HV[k][2]] != null; }); }); if (tem.indexOf(S.hv) < 0) S.hv = tem[0]; var k = S.hv, q = HV[k], cs = k === "ur" || k === "un" || k === "raj" ? 0 : 1;
    $("tn-hv").innerHTML = tem.map(function (x) { return "<button type='button' data-h='" + x + "' aria-pressed='" + (x === k) + "'>" + HV[x][0] + "</button>"; }).join("");
    var ok = ks.filter(function (m) { return j.meses[m][q[2]] != null; }), cheios = ok.filter(function (m) { return completo(j.meses[m], k, m); }), maior = function (i, inv, lista) { var b = null; (lista || ks).forEach(function (m) { var x = j.meses[m][i]; if (x != null && (b == null || (inv ? x < b.v : x > b.v))) b = { v: x, m: m, d: j.meses[m][i + 1] }; }); return b; };
    var mq = maior(1, false, ks.filter(function (m) { return completo(j.meses[m], "tm", m); })), mf = maior(1, true, ks.filter(function (m) { return completo(j.meses[m], "tm", m); })), tx = maior(4), tn = maior(6, true), ur = maior(10, true), rj = maior(14), mc = maior(20), dia = function (b) { return p2(b.d) + "/" + b.m.slice(5) + "/" + b.m.slice(0, 4); }, cx = function (t, v, s) { return "<div><b>" + v + "</b><span>" + t + "</span><span>" + s + "</span></div>"; };
    var h = "<p class='tn-nota' style='margin:0 0 .5rem'>" + rn(e) + (e.conv ? " (estação convencional, com leitura feita por observador)" : "") + (e.rede === "PARTICULAR" ? ", rede " + esc(e.op) + ", pela Sigma Meteorologia" : "") + (e.fechada ? " · estação fora de operação" : "") + " · dados de " + mesAno(ks[0]) + " a " + mesAno(ks[ks.length - 1]) + " · " + plural(ks.length, "mês com leitura", "meses com leitura") + "</p><div class='tn-num' style='grid-template-columns:repeat(auto-fit,minmax(135px,1fr))'>" +
      (tx ? cx("Maior temperatura", nb(tx.v, 1) + " °C", "em " + dia(tx)) : "") + (tn ? cx("Menor temperatura", nb(tn.v, 1) + " °C", "em " + dia(tn)) : "") + (mq && mf && mq.m !== mf.m && !e.baixando ? cx("Mês mais quente, na média", nb(mq.v, 1) + " °C", mesAno(mq.m)) + cx("Mês menos quente, na média", nb(mf.v, 1) + " °C", mesAno(mf.m)) : "") + (ur ? cx("Menor umidade", nb(ur.v) + "%", "em " + dia(ur)) : "") + (rj && rj.v > 0 ? cx("Maior rajada", nb(kmh(rj.v)) + " km/h", "em " + dia(rj)) : "") + (mc && mc.v > 0 ? cx("Maior chuva em um dia", nb(mc.v, 1) + " mm", "em " + dia(mc)) : "") + "</div>";
    if (e.rede === "PARTICULAR") h += "<p class='tn-nota'>Estação de particular: não segue o padrão de instalação das redes oficiais e não entra nos extremos da Bahia. A chuva do dia vai das 9h do dia anterior às 9h, soma as leituras de cada hora e não é oficial: a que vale é a do SEIA.</p>";
    if (e.baixando) h += "<p class='tn-av'>O histórico desta estação ainda está sendo baixado (ela funciona desde " + e.baixando + "). Os maiores e menores valores podem mudar.</p>"; else if (ks.length < 24) h += "<p class='tn-av'>Esta estação ainda tem pouco histórico aqui. Os valores acima são os maiores e menores do período disponível, não recordes.</p>";
    // tabela ano x mês, com a cor da faixa
    var anos = {}; ok.forEach(function (m) { anos[m.slice(0, 4)] = 1; }); var A = Object.keys(anos).sort().reverse(), f = FX[q[4]], cr = function (v) { return corDe(f, v, cs); };
    h += "<h4>" + q[1].charAt(0).toUpperCase() + q[1].slice(1) + " (" + q[3] + ")</h4><div class='tn-calw'><table class='tn-cal'><thead><tr><th scope='col'>Ano</th>" + M3.map(function (m) { return "<th scope='col'>" + m + "</th>"; }).join("") + "</tr></thead><tbody>" + A.map(function (a) { return "<tr><th scope='row'>" + a + "</th>" + M3.map(function (_, i) { var m = a + "-" + p2(i + 1), r = j.meses[m], v = r && vh(k, r); if (v == null) return "<td class='v' title='sem leitura'></td>"; var c = cr(v), cp = completo(r, k, m), esc2 = escuro(c); return "<td" + (cp ? "" : " class='p'") + " style='background:" + c + ";color:" + (esc2 ? "#fff" : "#111") + "' title='" + MES[i] + " de " + a + (cp ? "" : emCurso(m) ? ": mês em andamento" : ": mês incompleto") + "'>" + nb(v, cs) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div><p class='tn-nota'>Em itálico e com borda tracejada: mês em andamento, com mais de 10 dias sem leitura ou com 5 dias seguidos sem leitura. Ele não entra na escolha do mês mais quente nem nas médias.</p>";
    // média de cada mês do ano
    if (cheios.length >= 60 && !e.baixando) { var med = M3.map(function (_, i) { var x = cheios.filter(function (m) { return +m.slice(5) === i + 1; }).map(function (m) { return vh(k, j.meses[m]); }); return x.length ? { v: x.reduce(function (a, b) { return a + b; }, 0) / x.length, n: x.length } : null; }); if (med.every(function (x) { return x && x.n >= 5; })) h += "<h4>" + (k === "tx" || k === "tn" || k === "un" || k === "raj" ? "Média dos extremos" : "Média") + " de cada mês do ano (" + q[3] + ")</h4><p class='tn-nota' style='margin:0'>Média de " + Math.min.apply(null, med.map(function (x) { return x.n; })) + " a " + Math.max.apply(null, med.map(function (x) { return x.n; })) + " anos, conforme o mês. Não é a normal climatológica.</p>" + mesesSvg(med, f, q[3], cs); }
    var se = { tm: "tm", tx: "tx", tn: "tn", ur: "ur", un: "un", raj: "raj", ch: "ch" }[k]; if (j.dias[se]) h += "<h4>Dia a dia, nos últimos " + j.dias[se].length + " dias (" + q[3] + ")</h4><div class='tn-rol tn-fim'>" + diario(j, se, q[3], cs) + "</div>";
    if (e.rede !== "PARTICULAR") h += "<div class='tn-ac'><button type='button' class='tn-bt' id='tn-hc1'>Baixar mês a mês (CSV)</button><button type='button' class='tn-bt' id='tn-hc2'>Baixar os últimos 400 dias (CSV)</button></div>"; $("tn-hcorpo").innerHTML = h; var fim = $("tn-hcorpo").querySelector(".tn-fim"); if (fim) fim.scrollLeft = fim.scrollWidth;          // abre nos dias mais recentes
    if (e.rede === "PARTICULAR") return;
    $("tn-hc1").onclick = function () { I.csv("historico_mensal_" + e.c + ".csv", [[e.nome + " (" + rn(e) + "). Vento em m/s. incompleto = 0: mês completo."], ["mes"].concat(j.campos)].concat(ks.map(function (m) { return [m].concat(j.meses[m]); }))); };
    $("tn-hc2").onclick = function () { var c = Object.keys(j.dias), d0 = Date.parse(j.de + "T00:00:00Z"), n = c.length ? j.dias[c[0]].length : 0, l = [[e.nome + " (" + rn(e) + "). tx, tn, tm = máxima, mínima e média (°C); ur, un = umidade média e mínima (%); raj = maior rajada (m/s)."], ["dia"].concat(c)]; for (var i = 0; i < n; i++) l.push([new Date(d0 + i * 864e5).toISOString().slice(0, 10)].concat(c.map(function (x) { return j.dias[x][i]; }))); I.csv("historico_diario_" + e.c + ".csv", l); };
  }
  function escuro(c) { var r = parseInt(c.slice(1, 3), 16), g = parseInt(c.slice(3, 5), 16), b = parseInt(c.slice(5, 7), 16); return r * .299 + g * .587 + b * .114 < 115; }
  function mesesSvg(med, f, u, cs) {
    var W = 720, H = 190, l = 36, t = 20, b = 24, w = (W - l) / 12, vs = med.map(function (x) { return x.v; }), mn = Math.min.apply(null, vs), mx = Math.max.apply(null, vs), p = escala(Math.max(mx - mn, 2)), lo = u === "km/h" ? 0 : Math.floor(mn / p) * p - p, hi = Math.max(lo + p, Math.ceil(mx / p) * p); if (lo === 0) p = escala(hi); var y = function (v) { return H - b - (H - b - t) * (v - lo) / (hi - lo); }, h = "";
    for (var g = lo; g <= hi + 1e-9; g += p) h += "<line x1='" + l + "' x2='" + W + "' y1='" + y(g) + "' y2='" + y(g) + "' stroke='#e3e8ed'/><text x='" + (l - 5) + "' y='" + (y(g) + 4) + "' text-anchor='end' font-size='12' fill='#55606b'>" + nb(g, p < 1 ? 1 : 0) + "</text>";
    h += "<path d='" + med.map(function (x, i) { return (i ? "L" : "M") + (l + w * (i + .5)) + " " + y(x.v); }).join("") + "' fill='none' stroke='#0b4f8a' stroke-width='2'/>" + med.map(function (x, i) { var X = l + w * (i + .5); return "<circle cx='" + X + "' cy='" + y(x.v) + "' r='5' fill='#0b4f8a' stroke='#fff' stroke-width='2'><title>" + MES[i] + ": " + nb(x.v, 1) + " " + u + ", média de " + plural(x.n, "ano", "anos") + "</title></circle><text x='" + X + "' y='" + (y(x.v) - 9) + "' text-anchor='middle' font-size='12' fill='#1d2733'>" + nb(x.v, cs) + "</text><text x='" + X + "' y='" + (H - 6) + "' text-anchor='middle' font-size='12' fill='#55606b'>" + M3[i] + "</text>"; }).join("");
    return "<div class='tn-rol'><svg class='tn-svg' style='min-width:720px' viewBox='0 0 " + W + " " + H + "' role='img' aria-label='Média por mês do ano, de " + nb(mn, 1) + " a " + nb(mx, 1) + " " + u + "'>" + h + "</svg></div>";
  }
  function diario(j, c, u, cs) {
    var v = j.dias[c].map(function (x) { return c === "raj" ? kmh(x) : x; }), n = v.length, W = 900, H = 210, l = 36, t = 10, b = 24, z = v.filter(function (x) { return x != null; }); if (!z.length) return ""; var mn = Math.min.apply(null, z), mx = Math.max.apply(null, z), p = escala(Math.max(mx - mn, 4)), lo = c === "ch" ? 0 : Math.floor(mn / p) * p, hi = Math.max(lo + p, Math.ceil(mx / p) * p), X = function (i) { return l + (W - l - 6) * i / (n - 1); }, y = function (x) { return H - b - (H - b - t) * (x - lo) / (hi - lo); }, h = "", d = "", ab = false, d0 = Date.parse(j.de + "T00:00:00Z");
    for (var g = lo; g <= hi + 1e-9; g += p) h += "<line x1='" + l + "' x2='" + (W - 6) + "' y1='" + y(g) + "' y2='" + y(g) + "' stroke='#e3e8ed'/><text x='" + (l - 5) + "' y='" + (y(g) + 4) + "' text-anchor='end' font-size='12' fill='#55606b'>" + nb(g) + "</text>";
    v.forEach(function (x, i) { var q = new Date(d0 + i * 864e5); if (q.getUTCDate() === 1) h += "<line x1='" + X(i) + "' x2='" + X(i) + "' y1='" + (H - b) + "' y2='" + (H - b + 5) + "' stroke='#7a8693'/>" + (i < n - 15 ? "<text x='" + (X(i) + 3) + "' y='" + (H - 7) + "' font-size='12' fill='#55606b'>" + M3[q.getUTCMonth()] + (q.getUTCMonth() === 0 ? " " + q.getUTCFullYear() : "") + "</text>" : ""); if (x == null) { ab = false; return; } if (c === "ch") { d += "M" + X(i).toFixed(1) + " " + y(0) + "V" + Math.min(y(x), y(0) - 1).toFixed(1); return; } d += (ab ? "L" : "M") + X(i).toFixed(1) + " " + y(x).toFixed(1) + (ab ? "" : "h.1"); ab = true; });
    h += "<path d='" + d + "' fill='none' stroke='#0b4f8a' stroke-width='1.6' stroke-linejoin='round' stroke-linecap='round'/>"; v.forEach(function (x, i) { if (x != null) { var q = new Date(d0 + i * 864e5); h += "<rect x='" + (X(i) - 1.1).toFixed(1) + "' y='" + t + "' width='2.2' height='" + (H - b - t) + "' fill='transparent'><title>" + p2(q.getUTCDate()) + "/" + p2(q.getUTCMonth() + 1) + "/" + q.getUTCFullYear() + ": " + nb(x, cs) + " " + u + "</title></rect>"; } });
    return "<svg class='tn-svg' style='min-width:900px' viewBox='0 0 " + W + " " + H + "' role='img' aria-label='Valores diários, de " + nb(mn, cs) + " a " + nb(mx, cs) + " " + u + "'>" + h + "</svg>";
  }
  function extremos() {
    if (!EST || !EST.j) { I.carregando($("tn-ext"), "Carregando…"); estado().then(extremos, function () { I.erro($("tn-ext"), "Os extremos não carregaram agora.", extremos); }); return; }
    var M = EST.j.meses, ks = Object.keys(M); if (!ks.length) { $("tn-ext").innerHTML = "<p>Ainda sem meses.</p>"; return; } if (!M[S.mes]) S.mes = mesPadrao(ks);
    var a = S.mes.slice(0, 4), m = +S.mes.slice(5), an = {}; ks.forEach(function (k) { an[k.slice(0, 4)] = 1; }); $("tn-eano").innerHTML = Object.keys(an).sort().reverse().map(function (x) { return "<option" + (x === a ? " selected" : "") + ">" + x + "</option>"; }).join(""); $("tn-emes").innerHTML = MES.map(function (x, i) { return "<option value='" + (i + 1) + "'" + (i + 1 === m ? " selected" : "") + (M[a + "-" + p2(i + 1)] ? "" : " disabled") + ">" + x + "</option>"; }).join("");
    var r = M[S.mes]; $("tn-ext").innerHTML = "<div class='tn-4'>" + [["tx", "Maiores temperaturas", "°C", 1], ["tn", "Menores temperaturas", "°C", 1], ["ur", "Menores umidades", "%", 0], ["raj", "Maiores rajadas", "km/h", 0]].map(function (q) { return "<div><h4 style='margin-top:0'>" + q[1] + "</h4>" + (r[q[0]].length ? "<ol class='tn-lis'>" + r[q[0]].slice(0, 5).map(function (x, i) { var e = POR[x[1]]; return "<li><span>" + (i + 1) + "</span><span><button type='button' class='tn-lk' data-e='" + esc(x[1]) + "'>" + esc(e ? e.nome : x[1]) + "</button><small>dia " + x[2] + (e ? " · " + rn(e) + (e.conv ? ", convencional" : "") : "") + "</small></span><b>" + nb(q[0] === "raj" ? kmh(x[0]) : x[0], q[3]) + " " + q[2] + "</b></li>"; }).join("") + "</ol><p class='tn-nota'>Entre " + plural(r.n[q[0]], "estação", "estações") + " com leitura.</p>" : "<p class='tn-nota'>Sem leitura neste mês.</p>") + "</div>"; }).join("") + "</div>" + (S.mes === I.hoje().slice(0, 7) ? "<p class='tn-nota'>O mês ainda não terminou.</p>" : "") + "<p class='tn-nota'>O número de estações muda ao longo dos anos. Por isso, não compare a lista de um ano com a de outro para dizer que esquentou ou esfriou." + (partHist().length ? " As estações particulares não entram aqui." : "") + "</p>";
  }

  // ---------- método ----------
  function metodo() {
    var n = function (r) { return E.filter(function (e) { return e.rede === r && e.o; }).length; }, f = D.inmet && D.inmet.faltam;
    $("metodologia").innerHTML = "<details><summary>De onde vêm os dados e como ler</summary><ul>" +
      "<li><b>Redes:</b> INEMA (" + n("INEMA") + " estações com leitura agora), INMET (" + n("INMET") + "), Cemaden (" + n("CEMADEN") + "), ANA (" + n("ANA") + ") e aeroportos (" + n("AEROPORTO") + "). As do Cemaden e da ANA medem só chuva.</li>" +
      "<li><b>ANA:</b> são estações de rio, de vários operadores, que também medem chuva. Costumam chegar uma ou duas horas depois das outras. As que não marcam nenhuma chuva em 30 dias, enquanto as vizinhas marcam, ficam de fora.</li>" +
      "<li><b>Aeroportos:</b> observação de hora em hora da Aeronáutica (METAR), recebida pela NOAA. A temperatura vem em graus inteiros e a umidade é calculada a partir dela e do ponto de orvalho. A chuva em milímetros e as rajadas fracas não são informadas.</li>" +
      (n("PARTICULAR") || partHist().length ? "<li><b>Particulares (" + n("PARTICULAR") + "):</b> estações de casas, fazendas e empresas, das redes Davis, Weather Underground, Ambient Weather, WS Clima e WeatherFlow, recebidas pela Sigma Meteorologia. O INEMA não cuida delas nem conhece a instalação. Têm histórico próprio, desde o fim de dezembro de 2026, com as mesmas regras das outras. Não entram nos destaques do alto da página, nos extremos da Bahia, no Pergunte nem nos arquivos para baixar, e a posição é aproximada. Para tirá-las do mapa, da lista e da tabela, desmarque “Particulares”, abaixo do mapa.</li>" : "") +
      "<li><b>Chuva:</b> serve para acompanhar as últimas 24 horas e depois é descartada. A chuva do dia, fechada às 9h, é a do SEIA e está em <a href='/inema/tempo-e-clima/chuva-nas-estacoes'>Chuva nas estações</a>." + (partHist().length ? " Só a das particulares, que não estão no SEIA, fica guardada aqui, no histórico delas, das 9h às 9h." : "") + "</li>" +
      "<li><b>Hora:</b> horário da Bahia. “Até 15h” quer dizer que a soma terminou às 15h. Cada estação transmite num minuto diferente, por isso a última hora pode não ser a mesma para todas.</li>" +
      "<li><b>Leitura incompleta (*):</b> faltou mais de um quarto das horas do período. A chuva real pode ter sido maior. Mínima de temperatura com poucas horas não é mostrada.</li>" +
      "<li><b>Em conferência (?):</b> temperatura ou umidade muito diferente das estações vizinhas ou fora do possível, temperatura que salta de uma hora para outra, rajadas de 100 km/h ou mais, ou muito acima do vento médio, e mais de 80 mm de chuva em uma hora. O valor aparece com a marca, mas fica fora dos destaques e do histórico.</li>" +
      "<li><b>Dia:</b> no histórico de temperatura, umidade e vento, vai da 0h às 24h. Nas convencionais, é o dia do observador, com leitura em horários fixos. A média do mês usa só dias com 18 horas ou mais de leitura. A do ano é a média dos meses, cada um com o peso dos dias que tem.</li>" +
      "<li><b>Histórico das estações do INEMA:</b> 43 das que transmitem por celular têm temperatura e umidade de antes de novembro de 2026; as mais antigas começam em 2017 e 2018, com falhas em alguns períodos. As que transmitem por satélite começam em novembro de 2026, assim como o vento. Nos dados antigos, os valores suspeitos foram retirados.</li>" +
      "<li><b>Estações convencionais do INMET:</b> a leitura é feita por um observador, com outros aparelhos. Por isso ficam separadas das automáticas.</li>" +
      (f ? "<li><b>O histórico ainda está sendo baixado</b> do INMET, do ano mais recente para trás. Os maiores e menores valores podem mudar até terminar.</li>" : "") + "</ul><p>Os dados chegam direto das estações e não passaram por revisão completa.</p></details>";
  }

  // ---------- eventos ----------
  function sugere() {
    var nq = function (t) { return norm(t).replace(/[^a-z0-9]+/g, " ").trim(); }, q = nq($("tn-bus").value), s = $("tn-sug"); if (q.length < 2) { s.hidden = true; return; }
    var r = E.filter(function (e) { return (e.o || !e.fechada && !e.conv) && (S.redes[e.rede] || e.rede !== "PARTICULAR") && (nq(e.nome).indexOf(q) >= 0 || nq(e.mun).indexOf(q) >= 0 || nq(e.c).indexOf(q) >= 0); }).sort(function (a, b) { return (nq(a.mun).indexOf(q) === 0 ? 0 : 1) - (nq(b.mun).indexOf(q) === 0 ? 0 : 1) || (a.rede === "PARTICULAR" ? 1 : 0) - (b.rede === "PARTICULAR" ? 1 : 0) || (b.o ? 1 : 0) - (a.o ? 1 : 0) || (b.o && b.o.t ? 1 : 0) - (a.o && a.o.t ? 1 : 0); }).slice(0, 12);
    s.innerHTML = r.length ? r.map(function (e) { return "<button type='button' data-e='" + esc(e.c) + "'>" + esc(e.nome) + "<br><small>" + rn(e) + (!e.o ? " · sem leitura nas últimas horas" : (e.o.h ? " · chuva" : "") + (e.o.t ? " · temperatura" : "") + (e.o.ur ? " · umidade" : "")) + "</small></button>"; }).join("") : "<button type='button' disabled>Nenhuma estação com esse nome</button>"; s.hidden = false;
  }
  var ligado = false;
  function liga() {
    if (ligado) return; ligado = true;
    RAIZ.addEventListener("click", function (ev) {
      var b = ev.target.closest("button"); if (!b) return; var a = function (n) { return b.getAttribute(n); };
      setTimeout(grava, 0); if (a("data-a")) { S.aba = a("data-a"); aba(); return; }
      if (a("data-vis")) { S.vis = a("data-vis"); marcaVis(); var MM = S.aba === "agora" ? MA : MH; if (MM) redesenha(MM); return; }
      if (a("data-pt")) { if (a("data-pt") !== S.pt) { trocaTipo(a("data-pt")); mudaPer(); } return; }
      if (a("data-pp")) { if (S.pt === "dia") S.pd = diaMais(S.pd, +a("data-pp")); else { var lp = listaPer(mesesDisp()), ip = lp[lp.indexOf(S.pt === "mes" ? S.pm : S.pa) + +a("data-pp")]; if (ip) S[S.pt === "mes" ? "pm" : "pa"] = ip; } mudaPer(); if (b.disabled) { var ob = RAIZ.querySelector("[data-pp='" + (a("data-pp") === "1" ? "-1" : "1") + "']"); if (!ob.disabled) ob.focus(); } return; }
      if (a("data-ho") || a("data-todas")) { var qb = a("data-ho") ? "[data-ho='" + a("data-ho") + "']" : "[data-todas]"; if (a("data-ho")) S.hord = a("data-ho") === "1"; else S.todas = !S.todas; pintaHM(); setTimeout(function () { var x = $("tn-hlis").querySelector(qb); if (x) x.focus({ preventScroll: true }); }, 60); return; }
      if (a("data-tt")) { S.tt = !S.tt; tabela(); return; }
      if (a("data-hcsv")) { baixaHM(); return; }
      if (a("data-g")) { S.v = { chuva: "c24", temp: "t", umid: "ur", vento: E.some(function (e) { return e.o && e.o.hoje; }) && +D.gerado_em.slice(11, 13) >= 6 ? "raj" : "rajo" }[a("data-g")]; S.ord.k = null; S.ord.desc = !V[S.v][4]; muda("[data-g='" + a("data-g") + "']"); return; }
      if (a("data-h")) { S.hv = a("data-h"); if (HIST[S.h.c]) desenhaHist(HIST[S.h.c]); var hb = $("tn-hv").querySelector("[data-h='" + S.hv + "']"); if (hb) hb.focus(); return; }
      if (a("data-k")) { var k = a("data-k"), at = linhasTab().k; S.ord = { k: k, desc: at === k ? !S.ord.desc : !!V[k] }; tabela(); var tb = $("tn-tab").querySelector("[data-k='" + k + "']"); if (tb) tb.focus(); return; }
      if (a("data-e")) { var e = POR[a("data-e")]; if (!e) return; var bus = !!b.closest("#tn-sug"), v = a("data-v"); if (v) { S.v = v; S.ord.k = null; S.ord.desc = !V[v][4]; } if (!S.redes[e.rede]) { S.redes[e.rede] = 1; destaques(); } if (bus && !valor(S.v, e) && e.o) { S.v = V[S.v][0] === "chuva" ? (e.o.t ? "t" : S.v) : e.o.h ? "c24" : S.v; S.ord.k = null; S.ord.desc = !V[S.v][4]; } if (v || bus) { botoes(); redes(); tabela(); } $("tn-sug").hidden = true; escolhe(e, true, true); if (bus) $("tn-bus").value = e.nome; if (S.aba === "agora") foca(); return; }
      if (a("data-v")) { S.v = a("data-v"); S.ord.k = null; S.ord.desc = !V[S.v][4]; muda("[data-v='" + S.v + "']"); }
    });
    function muda(sel) { botoes(); redes(); pintaMapa(); ficha(); tabela(); var b = RAIZ.querySelector(".tn-ctl " + sel); if (b) b.focus({ preventScroll: true }); }
    RAIZ.querySelector(".tn-abas").addEventListener("keydown", function (ev) { if (ev.key !== "ArrowRight" && ev.key !== "ArrowLeft") return; S.aba = S.aba === "agora" ? "historico" : "agora"; aba(); grava(); $("tn-a-" + S.aba).focus(); });
    $("tn-redes").addEventListener("change", function (ev) { var r = ev.target.getAttribute("data-r"); S.redes[r] = ev.target.checked ? 1 : 0; if (S.sel && !S.redes[S.sel.rede]) S.sel = null; destaques(); pintaMapa(); ficha(); tabela(); grava(); });
    $("tn-hpart").addEventListener("change", function () { S.redes.PARTICULAR = this.checked ? 1 : 0; if (oculta(S.sel)) S.sel = null; historico(); grava(); });
    $("tn-bus").addEventListener("input", sugere); $("tn-bus").addEventListener("keydown", function (ev) { if (ev.key === "Escape") $("tn-sug").hidden = true; if (ev.key === "Enter") { var b = $("tn-sug").querySelector("button[data-e]"); if (b && !$("tn-sug").hidden) { ev.preventDefault(); b.click(); } } });
    document.addEventListener("click", function (ev) { if (!ev.target.closest || !ev.target.closest(".tn-busca")) $("tn-sug").hidden = true; });
    $("tn-csv").onclick = baixaTab; $("tn-hest").onchange = function () { S.h = S.hm = POR[this.value]; marcaHM(); estacao(); grava(); };
    function mudaPer() { pintaHM(); if (S.pt === "mes" && S.mes !== S.pm) { S.mes = S.pm; extremos(); } grava(); }          // os extremos do mês acompanham o mês do mapa
    $("tn-pm").onchange = function () { S.pm = $("tn-pa").value + "-" + this.value; mudaPer(); };
    $("tn-pa").onchange = function () { var a = this.value, k = a + S.pm.slice(4), ks = mesesDisp(); if (S.pt === "ano") S.pa = a; else S.pm = ks.indexOf(k) >= 0 ? k : ks.filter(function (x) { return x.slice(0, 4) === a; }).pop(); mudaPer(); };
    $("tn-pd").onchange = function () { if (!this.value) { this.value = S.pd; return; } if (+this.value.slice(0, 4) < 1000) return; var l = limitesDia(mesesDisp()); S.pd = this.value < l[0] ? l[0] : this.value > l[1] ? l[1] : this.value; mudaPer(); };
    $("tn-med").onchange = function () { S.med = this.value; S.hord = null; pintaHM(); grava(); };
    $("tn-emes").onchange = $("tn-eano").onchange = function () { var a = $("tn-eano").value, m = a + "-" + p2(+$("tn-emes").value), M = EST.j.meses; S.mes = M[m] ? m : Object.keys(M).filter(function (x) { return x.slice(0, 4) === a; }).pop(); extremos(); };
    // página aberta: relê os dados a cada 10 minutos
    if (!TESTE) setInterval(function () { if (document.hidden) return; I.dados("dados-tempo", "telemetria/tempo/agora.json", { fresco: true }).then(function (j) { if (j.gerado_em === D.gerado_em) { avisos(); return; } return I.base("dados-tempo").then(function (b) { BASE = b; return agora(); }).then(function (j) { var c = S.sel && S.sel.c, h = S.h && S.h.c, s = S.hs && S.hs.c; prepara(j); S.sel = POR[c] || null; S.h = POR[h] || null; S.hs = POR[s] || null; S.hm = S.hm && POR[S.hm.c] || null; HIST = {}; ARQ = {}; EST = null; pinta(); }); }).catch(function () { avisos(); }); }, 6e5);
  }
  abre();
})();
