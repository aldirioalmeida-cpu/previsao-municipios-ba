/* INEMA · Tempo e Clima — Meu município
   Uma página por cidade com o que os outros painéis já publicam. Dados: municipio/resumo.json (ramo dados-municipio),
   gerado a cada hora por municipio/gerar_municipio.py. Endereço: ?municipio=Nome */
(function () {
  "use strict";
  var EL = document.getElementById("inema-mun");
  if (!EL || EL.getAttribute("data-ok")) return;
  EL.setAttribute("data-ok", "1");
  var TC = "/inema/tempo-e-clima/", CH = "inema-tc-mun";   // mesma cidade guardada na página inicial de Tempo e Clima
  var D = null, POR = {}, ATUAL = null, PROV = false;   // PROV: cidade provisória, enquanto a localização não chega

  var CSS = [
    "#inema-mun{font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:#1d2733;font-size:16px;line-height:1.45}",
    "#inema-mun *{box-sizing:border-box}#inema-mun a{color:#0b4f8a}",
    "#inema-mun h2{font-size:1.45rem;margin:0 0 2px;line-height:1.2}#inema-mun h3{font-size:1.1rem;margin:22px 0 8px;color:#0b4f8a}#inema-mun h4{font-size:.95rem;margin:0 0 6px;color:#0b4f8a}",
    "#inema-mun .mm-at{color:#5b6773;font-size:.9rem;margin:0 0 12px}",
    "#inema-mun .mm-bus{display:flex;flex-wrap:wrap;gap:8px;align-items:center;background:#f5f7fa;border:1px solid #d7dee6;border-radius:12px;padding:10px 12px;margin:0 0 16px}",
    "#inema-mun .mm-bus label{font-weight:600}",
    "#inema-mun .mm-bus input{font:inherit;flex:1 1 220px;min-width:0;max-width:380px;border:1px solid #9aa7b4;border-radius:8px;padding:8px 10px;background:#fff;color:inherit}",
    "#inema-mun .mm-bus button{font:inherit;border:1px solid #0b4f8a;background:#0b4f8a;color:#fff;border-radius:8px;padding:8px 14px;cursor:pointer}",
    "#inema-mun .mm-bus button.s{background:#fff;color:#0b4f8a}",
    "#inema-mun .mm-msg{flex:1 1 100%;color:#7f1d14;font-size:.9rem}#inema-mun .mm-msg:empty{display:none}",
    "#inema-mun .mm-nome{display:flex;flex-wrap:wrap;gap:4px 14px;align-items:baseline;margin:0 0 10px}",
    "#inema-mun .mm-nome b{font-size:1.7rem;line-height:1.15}#inema-mun .mm-nome span{color:#5b6773;font-size:.92rem}",
    "#inema-mun ul.mm-res{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:8px}",
    "#inema-mun ul.mm-res li{border:1px solid #d7dee6;border-left:6px solid var(--c,#0b4f8a);border-radius:8px;padding:8px 10px;background:#fff;margin:0}",
    "#inema-mun .mm-dias{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px}",
    "#inema-mun .mm-dia{border:1px solid #d7dee6;border-radius:10px;padding:10px 8px;text-align:center;background:#fff;font-size:.9rem;display:flex;flex-direction:column;gap:2px}",
    "#inema-mun .mm-dia .r{font-weight:700}#inema-mun .mm-dia .ic{font-size:1.9rem;line-height:1.2}#inema-mun .mm-dia .t b{font-size:1.15rem}#inema-mun .mm-dia .t i{font-style:normal;color:#5b6773}",
    "#inema-mun .mm-dia .x{color:#44505c;font-size:.86rem}",
    "#inema-mun .mm-ch{display:block;height:6px;border-radius:3px;background:#e6ebf0;overflow:hidden;margin:3px 0 1px}#inema-mun .mm-ch i{display:block;height:100%;background:#1f5fae}",
    "#inema-mun .mm-av{display:flex;flex-direction:column;gap:3px;margin-top:4px}",
    "#inema-mun .mm-n{display:inline-block;border-radius:6px;padding:2px 7px;font-size:.82rem;font-weight:600;line-height:1.3}",
    "#inema-mun .mm-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:12px}",
    "#inema-mun .mm-c{border:1px solid #d7dee6;border-radius:12px;padding:12px 14px;background:#fff;display:flex;flex-direction:column}",
    "#inema-mun .mm-c .v{font-size:1.3rem;font-weight:700;line-height:1.2;margin:0 0 4px}#inema-mun .mm-c p{margin:0 0 6px;font-size:.93rem}",
    "#inema-mun .mm-c .p{color:#5b6773;font-size:.86rem}#inema-mun .mm-c>a{margin-top:auto;padding-top:6px;color:#0b4f8a;font-weight:600;font-size:.92rem}",
    "#inema-mun .mm-l{list-style:none;margin:0 0 6px;padding:0;font-size:.92rem}#inema-mun .mm-l li{padding:5px 0;border-top:1px solid #edf0f3;margin:0}#inema-mun .mm-l li:first-child{border:0}",
    "#inema-mun .mm-l small{color:#5b6773}",
    "#inema-mun .mm-bar{display:flex;height:12px;border-radius:4px;overflow:hidden;background:#eef2f5;margin:4px 0}#inema-mun .mm-bar i{display:block}",
    "#inema-mun details{margin:6px 0 0;font-size:.92rem}#inema-mun summary{cursor:pointer;color:#0b4f8a;font-weight:600}",
    "#inema-mun .mm-f{font-size:.86rem;color:#5b6773;margin:16px 0 0}",
    "@media (max-width:900px){#inema-mun .mm-dias{grid-template-columns:repeat(4,minmax(0,1fr))}}",
    "@media (max-width:560px){#inema-mun .mm-dias{grid-template-columns:1fr}#inema-mun .mm-dia{display:grid;grid-template-columns:78px 40px 86px 1fr;gap:2px 8px;align-items:center;text-align:left}#inema-mun .mm-dia .ic{font-size:1.5rem}#inema-mun .mm-dia .x{text-align:right}#inema-mun .mm-dia .mm-ch{display:none}#inema-mun .mm-av{grid-column:1/-1;flex-direction:row;flex-wrap:wrap}}",
    "#inema-mun .mm-ac{display:flex;gap:8px;margin-left:auto}#inema-mun .mm-ac button{font:inherit;font-size:.92rem;border:1px solid #0b4f8a;background:#fff;color:#0b4f8a;border-radius:8px;padding:6px 12px;cursor:pointer;min-height:38px}#inema-mun .mm-ac button:hover{background:#eef5fb}",
    "#inema-mun .mm-so{display:grid;grid-template-columns:auto 1fr;gap:4px 10px;font-size:.92rem;margin:0 0 6px}#inema-mun .mm-so i{display:inline-block;width:12px;height:12px;border-radius:3px;border:1px solid rgba(0,0,0,.2);margin-right:6px;vertical-align:-1px}",
    "#inema-mun .mm-imp{display:none}",
    "@media (max-width:560px){#inema-mun .mm-ac{margin-left:0;width:100%}#inema-mun .mm-ac button{flex:1}}",
    // no papel: só este painel (o resto da página do portal recebe .mm-fora), 7 dias numa linha e cartões em 3 colunas. O comum/inema.js não deixa letra pequena na folha de estilo; por isso a redução é por zoom
    "@media print{@page{margin:11mm}.mm-fora{display:none!important}#inema-mun{zoom:.78;font-size:11.5px!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}#inema-mun *{-webkit-print-color-adjust:exact;print-color-adjust:exact}#inema-mun a{color:inherit;text-decoration:none}#inema-mun a:after{content:none!important}",
    "#inema-mun .mm-bus,#inema-mun .mm-ac,#inema-mun .mm-lk,#inema-mun .mm-c>a,#inema-mun .mm-c>br,#inema-mun summary{display:none!important}#inema-mun .mm-imp{display:block;margin:0 0 6px;color:#44505c}#inema-mun h3{margin:10px 0 5px;break-after:avoid}",
    "#inema-mun .mm-dias{grid-template-columns:repeat(7,minmax(0,1fr))!important;gap:5px}#inema-mun .mm-dia{display:flex!important;text-align:center!important;padding:5px 4px;font-size:10px!important;break-inside:avoid}#inema-mun .mm-dia .x{text-align:center!important}#inema-mun .mm-n{font-size:9px!important;padding:1px 4px}",
    "#inema-mun .mm-g{display:block;columns:3;column-gap:8px}#inema-mun .mm-c{display:block;break-inside:avoid;padding:7px 9px;margin:0 0 8px}#inema-mun .mm-c .v{font-size:1.15rem!important}#inema-mun ul.mm-res{grid-template-columns:1fr 1fr;gap:5px}#inema-mun ul.mm-res li{padding:5px 8px;break-inside:avoid}#inema-mun .mm-f{margin-top:6px;font-size:9px!important}",
    "#inema-mun h2{font-size:15px!important}#inema-mun h3{font-size:13px!important}#inema-mun .mm-at,#inema-mun .mm-imp,#inema-mun .mm-nome span{font-size:10px!important;margin-bottom:4px}#inema-mun .mm-nome{margin-bottom:4px}#inema-mun .mm-nome b{font-size:19px!important}#inema-mun h4{font-size:11.5px!important;margin-bottom:3px}#inema-mun .mm-c .v{font-size:13.5px!important}#inema-mun ul.mm-res li{font-size:10.5px!important}",
    "#inema-mun .mm-c p,#inema-mun .mm-c .p,#inema-mun .mm-l,#inema-mun .mm-so,#inema-mun details{font-size:10px!important;line-height:1.35;margin-bottom:3px}#inema-mun .mm-l li{padding:3px 0}#inema-mun .mm-so{gap:2px 3px;white-space:nowrap}#inema-mun .mm-so i{width:8px;height:8px;margin-right:2px}#inema-mun .mm-dia .ic{font-size:18px!important}#inema-mun .mm-dia .t b{font-size:13px!important}#inema-mun .mm-dia .x{font-size:9.5px!important;line-height:1.3}}"
  ].join("\n");
  var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);

  // ---------- utilidades ----------
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function nb(x, c) { return x == null || isNaN(x) ? "–" : (Number(Number(x).toFixed(c || 0)) || 0).toLocaleString("pt-BR", { minimumFractionDigits: c || 0, maximumFractionDigits: c || 0 }); }
  function chave(s) { return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, ""); }
  function hoje(n) { return new Date(Date.now() - 3 * 36e5 + (n || 0) * 864e5).toISOString().slice(0, 10); }
  function dm(s) { return s ? s.slice(8, 10) + "/" + s.slice(5, 7) : ""; }
  function hm(s) { return s ? s.slice(11, 13) + "h" + (s.slice(14, 16) === "00" ? "" : s.slice(14, 16)) : ""; }
  var SEM = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"], MES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  function rot(d) { return d === hoje() ? "Hoje" : d === hoje(1) ? "Amanhã" : SEM[new Date(d + "T12:00:00Z").getUTCDay()]; }
  function mesDe(s) { return MES[+s.slice(5, 7) - 1]; }
  function pega() { try { return localStorage.getItem(CH); } catch (e) { return null; } }
  function guarda(v) { try { localStorage.setItem(CH, v); } catch (e) { /* modo privado */ } }
  var NIV = [null, ["Atenção", "#ffd400", "#3a3000"], ["Alerta", "#ff8c00", "#3a1f00"], ["Alerta máximo", "#d7191c", "#fff"]];
  function chip(n, t) { return "<span class='mm-n' style='background:" + NIV[n][1] + ";color:" + NIV[n][2] + "'>" + t + "</span>"; }
  function link(p, txt) { return "<a href='" + TC + p + "'>" + txt + " ›</a>"; }
  function card(tit, corpo, lk) { return "<section class='mm-c'><h4>" + tit + "</h4>" + corpo + (lk || "") + "</section>"; }
  function semDado(tit, lk) { return card(tit, "<p class='p'>Sem dado no momento.</p>", lk); }

  // ---------- tempo ----------
  // céu pela nebulosidade média e chuva a partir de 1 mm no dia: as mesmas regras da Previsão por município
  function ceu(d) {
    var mm = +d[2] || 0, c = +d[3], nv = d[7], molh = ((c >= 51 && c <= 67) || (c >= 80 && c <= 82) || c >= 95) && mm >= 1;
    if (molh) return c >= 95 ? ["⛈️", "Chuva com trovoadas"] : mm >= 20 ? ["🌧️", "Chuva"] : ["🌦️", "Pancadas de chuva"];
    if (c === 45 || c === 48) return ["🌫️", "Névoa"];
    if (nv == null) return ["🌤️", ""];
    return nv <= 20 ? ["☀️", "Céu claro"] : nv <= 40 ? ["🌤️", "Poucas nuvens"] : nv <= 70 ? ["⛅", "Parcialmente nublado"] : ["☁️", "Nublado"];
  }
  function txtAlerta(k, a) {
    var T = D.t.alertas.tipos[k], v = a[1];
    return T[0] + (v == null || !T[1] ? "" : k === "umidade" ? ": mín. " + nb(v) + "%" : k === "vento" ? ": " + nb(v) + " km/h" : k === "chuva" ? ": " + nb(v) + " mm" + (a[2] ? " " + a[2] : "") : ": " + nb(v) + " °C");
  }
  function alDia(m, d) {
    var i = D.t.alertas ? D.t.alertas.datas.indexOf(d) : -1, x = i >= 0 && m.al ? m.al[i] || {} : {};
    return Object.keys(x).sort(function (a, b) { return x[b][0] - x[a][0]; }).map(function (k) { return [k, x[k]]; });
  }
  function dias(m) {
    return "<div class='mm-dias'>" + D.t.prev.datas.map(function (d, i) {
      if (d < hoje()) return "";
      var x = m.d[i], c = ceu(x), j = D.t.chance ? D.t.chance.datas.indexOf(d) : -1, p = j >= 0 && m.ch ? m.ch["1"][j] : null, al = alDia(m, d);
      return "<div class='mm-dia'><span class='r'>" + rot(d) + " " + dm(d) + "</span><span class='ic' title='" + c[1] + "' aria-hidden='true'>" + c[0] + "</span><span class='inema-sr'>" + c[1] + "</span>" +
        "<span class='t'><i>" + nb(x[0]) + "°</i> / <b>" + nb(x[1]) + "°</b></span>" +
        "<span class='x'>" + (x[2] >= 1 ? nb(x[2], x[2] < 10 ? 1 : 0) + " mm" : x[2] > 0 ? "menos de 1 mm" : "sem chuva") +
        (p == null ? "" : "<span class='mm-ch' aria-hidden='true'><i style='width:" + p + "%'></i></span><span style='display:block'>chance de chuva " + p + "%</span>") + "</span>" +
        (al.length ? "<span class='mm-av'>" + al.map(function (a) { return chip(a[1][0], txtAlerta(a[0], a[1])); }).join("") + "</span>" : "") + "</div>";
    }).join("") + "</div>";
  }

  // ---------- onda do São Francisco (réguas de Carinhanha a Barra) ----------
  function metro(cm) { return nb(cm / 100, 2) + " m"; }
  function noDia(ms) { var d = new Date(ms - 3 * 36e5).toISOString().slice(0, 10); return (d === hoje() ? "hoje" : d === hoje(1) ? "amanhã" : ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"][new Date(d + "T12:00:00Z").getUTCDay()]) + ", " + dm(d); }
  // maior mudança prevista, só entre os dias em que a faixa inteira fica do mesmo lado (a mesma regra do painel da Onda)
  function mudanca(e) {
    if (!e.h.length || !e.t0) return null; var b = null, t0 = Date.parse(e.t0 + ":00-03:00"), fim = t0 + e.h[e.h.length - 1][0] * 864e5; if (fim < Date.now()) return null;
    e.h.forEach(function (h) { if (t0 + h[0] * 864e5 > Date.now() - 432e5 && h[2] * h[3] > 0 && (!b || Math.abs(h[1]) > Math.abs(b[1]))) b = h; });
    if (!b || Math.abs(b[1]) < 5) return { fim: fim };
    var c = e.cotas, v = e.n0 + b[1], k = ["emergencia", "alerta", "atencao"].filter(function (x) { return c[x] != null && e.n0 < c[x] && v >= c[x]; })[0];
    return { fim: fim, q: t0 + b[0] * 864e5, d: b[1], v: v, a: e.n0 + b[2], b: e.n0 + b[3], cota: k };
  }
  var COTA = { emergencia: "emergência", alerta: "alerta", atencao: "atenção" };

  // ---------- o que chama atenção ----------
  var SIT = { emergencia: ["acima da cota de emergência", 3], alerta: ["acima da cota de alerta", 2], atencao: ["acima da cota de atenção", 1], seca: ["abaixo da cota de estiagem", 1], normal: ["nível normal", 0], semref: ["sem cota de referência", 0] };
  var CS = ["Sem seca", "Seca fraca", "Seca moderada", "Seca grave", "Seca extrema", "Seca excepcional"], CC = ["#e8eef2", "#ffff00", "#fcd37f", "#ffaa00", "#e60000", "#730000"];
  var FG = ["#2e7d32", "#f6c700", "#f08c00", "#d7191c", "#7a0c12"];
  var FN = ["baixa", "moderada", "alta", "muito alta", "extrema"];   // "chance" pede o feminino
  function resumo(m) {
    var L = [], h = hoje(), am = hoje(1), li = function (n, t) { L.push([n, "<li style='--c:" + (n ? NIV[n][1] : "#2e7d32") + "'>" + t + "</li>"]); };
    [[h, "hoje"], [am, "amanhã"]].forEach(function (q) {
      var al = alDia(m, q[0]); if (!al.length) return;
      li(al[0][1][0], "<b>" + NIV[al[0][1][0]][0] + " " + q[1] + ".</b> " + al.map(function (a) { return txtAlerta(a[0], a[1]); }).join("; ") + ".");
    });
    var i = D.t.fogo ? D.t.fogo.datas.indexOf(h) : -1, f = i >= 0 && m.fg ? m.fg[i] : null;
    if (f >= 3) li(f === 4 ? 3 : 2, "<b>Chance de foco de calor " + FN[f] + " hoje.</b> Não use fogo no mato, no lixo nem na roça.");
    if (m.fo) li(2, "<b>" + m.fo + (m.fo > 1 ? " focos" : " foco") + " de calor</b> nas últimas 24 horas.");
    (m.ri || []).filter(function (r) { return SIT[r[5]][1] && r[5] !== "seca"; }).forEach(function (r) { li(SIT[r[5]][1], "<b>" + esc(r[2] || r[1]) + " " + SIT[r[5]][0] + "</b> em " + esc(r[1]) + (r[6] === "sobe" ? ", subindo" : "") + "."); });
    var sc = (m.ri || []).filter(function (r) { return r[5] === "seca"; });
    if (sc.length) li(1, "<b>Rio baixo:</b> " + sc.map(function (r) { return esc(r[2] || r[1]) + " em " + esc(r[1]); }).join("; ") + ", abaixo da cota de estiagem.");
    (m.on || []).forEach(function (c) { var e = D.t.onda.est[c], x = mudanca(e); if (x && x.cota) li(x.cota === "emergencia" ? 3 : x.cota === "alerta" ? 2 : 1, "<b>Rio São Francisco pode passar da cota de " + COTA[x.cota] + "</b> em " + esc(e.n) + " até " + noDia(x.q) + "."); });
    if (m.se && m.se[0] >= 2) li(m.se[0] >= 4 ? 3 : m.se[0] === 3 ? 2 : 1, "<b>" + CS[m.se[0]] + (m.se[0] < 5 ? " ou pior" : "") + "</b> em " + nb(m.se[1].slice(m.se[0]).reduce(function (a, b) { return a + b; }, 0)) + "% do município, em " + mesDe(D.t.seca.mes) + ".");
    (m.ar || []).filter(function (a) { return a[2] !== "Boa"; }).forEach(function (a) { li(a[2] === "Moderada" ? 1 : a[2] === "Ruim" ? 2 : 3, "<b>Ar com qualidade " + a[2].toLowerCase() + "</b> em " + esc(a[0]) + "."); });
    if (!L.length) li(0, "<b>Nenhum aviso</b> automático para hoje e amanhã neste município.");
    return "<ul class='mm-res'>" + L.sort(function (a, b) { return b[0] - a[0]; }).map(function (x) { return x[1]; }).join("") + "</ul>";
  }

  // ---------- cartões ----------
  function cChuva(m, q) {
    if (!m.cm) return semDado("Chuva", link("chuva-por-satelite?" + q, "Ver a chuva por satélite"));
    var f = D.t.chuva.fim, mes = mesDe(f), p = m.nm ? Math.round(100 * m.cm[0] / m.nm) : null;
    return card("Chuva", "<div class='v'>" + nb(m.cm[0]) + " mm em " + mes + "</div><p>De 1º a " + dm(f) + ", por satélite e pluviômetros." +
      (m.nm ? " A média do mês inteiro é de " + nb(m.nm) + " mm" + (m.nm >= 10 ? ": choveu cerca de " + p + "% dela até agora. É uma comparação aproximada, porque as fontes são diferentes." : ".") : "") + "</p>" +
      "<p>" + (m.cm[2] >= 1 ? "<b>" + m.cm[2] + (m.cm[3] ? " dias ou mais" : m.cm[2] > 1 ? " dias" : " dia") + " sem chuva</b> de 1 mm ou mais." : "<b>Choveu</b> no último dia com dado.") +
      (m.e24 != null && D.t.est ? " Nas estações, a maior chuva de 24 h até " + dm(D.t.est.fim) + " às 9h foi de <b>" + nb(m.e24, m.e24 > 0 && m.e24 < 10 ? 1 : 0) + " mm</b>." : "") + "</p>",
      link("chuva-por-satelite?" + q, "Ver a chuva por satélite") + (m.e24 != null ? "<br>" + link("tempo-nas-estacoes?" + q, "Ver chuva, temperatura e vento agora") : ""));
  }
  var MARCA = { usina: "nível controlado por usina", mare: "sob influência da maré", capt: "oscila com captação de água", verif: "leitura em verificação" };
  function cRios(m) {
    if (!m.ri) return card("Rios", "<p class='p'>Não há estação de rio com leitura nas últimas 24 horas neste município.</p>", link("rios", "Ver todas as estações"));
    var ord = ["emergencia", "alerta", "atencao", "seca", "normal", "semref"], L = m.ri.slice().sort(function (a, b) { return ord.indexOf(a[5]) - ord.indexOf(b[5]); });
    var li = function (r) {
      return "<li><a href='" + TC + "rios?estacao=" + encodeURIComponent(r[0]) + "'>" + esc(r[1]) + "</a>" + (r[2] ? " <small>" + esc(r[2]) + "</small>" : "") + "<br><b>" + nb(r[3] / 100, 2) + " m</b> · " + SIT[r[5]][0] +
        (r[6] === "sobe" ? " · ↑ subindo" : r[6] === "desce" ? " · ↓ descendo" : r[6] ? " · estável" : "") + (MARCA[r[8]] ? " <small>(" + MARCA[r[8]] + ")</small>" : "") + "</li>";
    };
    return card("Rios", "<ul class='mm-l'>" + L.slice(0, 4).map(li).join("") + "</ul>" + (L.length > 4 ? "<details><summary>Mais " + (L.length - 4) + " estaç" + (L.length > 5 ? "ões" : "ão") + "</summary><ul class='mm-l'>" + L.slice(4).map(li).join("") + "</ul></details>" : ""), link("rios", "Ver o painel dos rios"));
  }
  function cOnda(m) {
    if (!m.on || !D.t.onda) return "";
    var viz = m.on.length > 1 || chave(D.t.onda.est[m.on[0]].n) !== chave(m.n);
    return card("Onda do São Francisco", (viz ? "<p class='p'>Não há régua com previsão no município. " + (m.on.length > 1 ? "Valem as vizinhas, rio acima e rio abaixo:" : "Vale a mais próxima:") + "</p>" : "") + "<ul class='mm-l'>" + m.on.map(function (c) {
      var e = D.t.onda.est[c], x = mudanca(e), r = e.d1 == null ? "" : Math.round(Math.abs(e.d1)) < 3 ? ", estável em 24 h" : (e.d1 > 0 ? ", subiu " : ", desceu ") + nb(Math.abs(e.d1)) + " cm em 24 h";
      return "<li><b>" + esc(e.n) + ": " + metro(e.m) + "</b>" + r + "<br>" + (!x ? "Sem previsão no momento." : x.d == null ? "Sem mudança clara prevista até " + dm(new Date(x.fim - 3 * 36e5).toISOString()) + "." :
        "Deve <b>" + (x.d > 0 ? "subir" : "descer") + " cerca de " + nb(Math.abs(x.d)) + " cm</b> até " + noDia(x.q) + " (entre " + metro(x.a) + " e " + metro(x.b) + ")." + (x.cota ? " Passa da cota de " + COTA[x.cota] + "." : "")) + "</li>";
    }).join("") + "</ul><p class='p'>Pela água já medida rio acima, sem contar a chuva que ainda vai cair.</p>", link("onda-do-sao-francisco", "Ver a onda do São Francisco"));
  }
  function cRes(m) {
    if (!m.re) return "";
    return card("Reservatórios", "<ul class='mm-l'>" + m.re.map(function (r) {
      return "<li><a href='" + TC + "reservatorios?reservatorio=" + encodeURIComponent(r[0]) + "'>" + esc(r[1]) + "</a><br><b>" + nb(r[2], 1) + "%</b> do volume" + (r[7] ? " útil" : "") + " · " + esc((r[4] || "").toLowerCase()) + " <small>em " + dm(r[3]) + (r[3].slice(0, 4) !== hoje().slice(0, 4) ? "/" + r[3].slice(0, 4) : "") + "</small>" +
        (r[5] != null ? "<br><small>" + (r[5] > 0 ? "+" : "") + nb(r[5], 1) + " pontos em 30 dias</small>" : "") + "</li>";
    }).join("") + "</ul>", link("reservatorios", "Ver os reservatórios"));
  }
  function cSeca(m, q) {
    if (!m.se) return semDado("Seca", link("monitor-de-secas?" + q, "Ver o Monitor de Secas"));
    var c = m.se[0], ant = m.se[2], p = m.se[1];
    return card("Seca · " + mesDe(D.t.seca.mes), "<div class='v'>" + (function () { var s = 0, k; for (k = 5; k > 0; k--) { s += p[k]; if (s >= 50) return CS[k] + (k < 5 && s > p[k] ? " ou pior" : ""); } return c ? "Seca em parte da área" : CS[0]; })() + "</div>" + (c ? "<p>Pior ponto: <b>" + CS[c].toLowerCase() + "</b>, em " + (p[c] || "menos de 1") + "% da área.</p>" : "") +
      "<div class='mm-bar' role='img' aria-label='" + CS.map(function (n, i) { return n + " " + p[i] + "%"; }).join(", ") + "'>" + p.map(function (x, i) { return x ? "<i style='width:" + x + "%;background:" + CC[i] + "' title='" + CS[i] + ": " + x + "%'></i>" : ""; }).join("") + "</div>" +
      "<p>" + p.map(function (x, i) { return x ? CS[i] + " em " + x + "%" : ""; }).filter(Boolean).join("; ") + " da área.</p>" +
      "<p class='p'>" + (c === ant ? "O pior ponto está na mesma classe do mês anterior." : c > ant ? "O pior ponto piorou em relação ao mês anterior." : "O pior ponto melhorou em relação ao mês anterior.") + "</p>", link("monitor-de-secas?" + q, "Ver o Monitor de Secas"));
  }
  // as mesmas classes do painel Umidade do solo
  var CLS = [[2, "Excepcionalmente seco", "#7a0000"], [5, "Extremamente seco", "#c22f1a"], [10, "Muito seco", "#e8743b"], [20, "Seco", "#f5b169"], [30, "Um pouco seco", "#fbe2ae"], [70, "Perto do normal", "#e9edf0"], [90, "Úmido", "#9cc7e6"], [101, "Muito úmido", "#2a78bd"]];
  function clSolo(x) { return CLS.filter(function (c) { return x < c[0]; })[0]; }
  function cSolo(m, q) {
    var lk = link("umidade-do-solo?" + q, "Ver a umidade do solo"), T = D.t.solo; if (!T) return "";
    if (!m.so) return card("Umidade do solo", "<p class='p'>O modelo não tem dado para este município.</p>", lk);
    var s = m.so, d = s[1] == null || s[4] == null ? null : s[1] - s[4];
    return card("Umidade do solo · semana de " + dm(T.data), (s[1] == null ? "" : "<div class='v'>" + clSolo(s[1])[1] + "</div><p>Na zona das raízes, só em <b>" + (s[1] <= 50 ? (s[1] < 1 ? "menos de 1" : nb(s[1])) + "%</b> das vezes, nesta época do ano, esteve mais seco." : (100 - s[1] < 1 ? "menos de 1" : nb(100 - s[1])) + "%</b> das vezes, nesta época do ano, esteve mais úmido.") +
        (d == null ? "" : Math.abs(d) < 5 ? " Está parecido com 4 semanas atrás." : d > 0 ? " Está mais úmido que há 4 semanas." : " Está mais seco que há 4 semanas.") + "</p>") +
      "<div class='mm-so'>" + ["Superfície", "Zona das raízes", "Água subterrânea"].map(function (n, i) { var x = s[i]; return "<span>" + n + "</span><span>" + (x == null ? "sem dado" : "<i style='background:" + clSolo(x)[2] + "'></i>" + clSolo(x)[1].toLowerCase()) + "</span>"; }).join("") + "</div>" +
      "<p class='p'>Modelo da NASA com satélite, comparado com 1948 a 2014. Não é medição no solo nem em poço.</p>", lk);
  }
  function ha(x) { return x < .05 ? "0 ha" : nb(x, x < 10 ? 1 : 0) + " ha"; }
  function cQueima(m, q) {
    var T = D.t.queima, a = m.aq; if (!T || !a) return "";
    var ano = T.mes.slice(0, 4), n = +T.mes.slice(5), per = n === 12 ? "Em " + ano : n === 1 ? "Em janeiro de " + ano : "De janeiro a " + MES[n - 1] + " de " + ano, p = a[0] / a[3];   // ha / (km² x 100) x 100
    return card("Área queimada", (a[0] < .05 ? "<div class='v'>Nenhuma detectada</div><p>" + per + "." : "<div class='v'>" + ha(a[0]) + "</div><p>" + per + ": <b>" + (p < .1 ? "menos de 0,1" : nb(p, p < 10 ? 1 : 0)) + "%</b> do município." + (n > 1 ? " Só em " + MES[n - 1] + ": " + ha(a[1]) + "." : "")) +
      " " + (a[2] < .05 ? "Na maior parte dos anos de " + T.ref[0] + " a " + T.ref[1] + ", " + (a[0] < .05 ? "também " : "") + "não houve área queimada " + (n === 1 ? "nesse mês." : "nesses meses.") : "O habitual " + (n === 1 ? "nesse mês" : "nesses meses") + " é perto de " + ha(a[2]) + " (valor do meio, " + T.ref[0] + " a " + T.ref[1] + ").") + "</p>" +
      (a[4] ? "<p>O que mais queimou: " + esc((T.grupos[a[4]] || "").toLowerCase()) + " (" + a[5] + "%).</p>" : "") +
      (a[7] ? "<p class='p'>Em outra série, de " + T.hist[0] + " a " + T.hist[1] + ", o ano com mais área queimada foi " + a[7] + ": " + ha(a[8]) + ". As duas séries usam satélites diferentes e não se comparam.</p>" : ""), link("area-queimada?" + q, "Ver a área queimada"));
  }
  function cVeg(m, q) {
    if (!m.vg) return semDado("Vegetação", link("vegetacao?" + q, "Ver a vegetação"));
    var v = m.vg[0], n = v < 10 ? "Estresse extremo" : v < 20 ? "Estresse grave" : v < 30 ? "Estresse moderado" : v < 40 ? "Estresse leve" : v < 60 ? "Normal" : "Boa";
    return card("Vegetação · semana de " + dm(D.t.veg.data), "<div class='v'>" + n + "</div><p>Índice de saúde da vegetação: <b>" + v + "</b> de 100. " + m.vg[1] + "% da área com estresse.</p>" +
      (m.vg[2] == null ? "" : "<p class='p'>Há 4 semanas: " + m.vg[2] + ".</p>"), link("vegetacao?" + q, "Ver a vegetação"));
  }
  function cFogo(m, q) {
    var lk = link("focos-de-calor?aba=risco&" + q + "#risco", "Ver focos e risco") + (m.aq ? "" : "<br>" + link("area-queimada?" + q, "Ver a área queimada")), T = D.t.fogo;
    if (!T || !m.fg) return semDado("Fogo", lk);
    var i0 = T.datas.indexOf(hoje());
    return card("Fogo", (i0 >= 0 && m.fg[i0] != null ? "<div class='v'>Chance de foco hoje: " + FN[m.fg[i0]] + "</div>" : "") +
      "<div class='mm-bar' style='gap:2px;height:16px'>" + T.datas.map(function (d, i) { return d < hoje() || m.fg[i] == null ? "" : "<i style='flex:1;background:" + FG[m.fg[i]] + "' title='" + rot(d) + " " + dm(d) + ": " + FN[m.fg[i]] + "'></i>"; }).join("") + "</div>" +
      "<p class='p'>Próximos 7 dias, de hoje até " + dm(T.datas[T.datas.length - 1]) + ". É a chance de o satélite ver um foco, não o perigo do tempo para o fogo.</p>" +
      "<p>" + (m.fo ? "<b>" + m.fo + (m.fo > 1 ? " focos" : " foco") + "</b> nas últimas 24 horas." : "Nenhum foco nas últimas 24 horas.") + "</p>", lk);
  }
  var PL = ["Favorável", "Atenção", "Desfavorável", "Fora da estação chuvosa"], PRINC = ["Milho 1ª Safra", "Milho 2ª Safra", "Feijão", "Feijão 2ª Safra", "Feijão Caupi", "Mandioca (aipim, macaxeira)", "Soja", "Algodão Herbáceo", "Sorgo Granífero", "Palma Forrageira", "Melancia"];
  function cCampo(m, q) {
    var c = m.ca, lk = link("agrometeorologia?" + q, "Ver o painel do campo"); if (!c) return semDado("Campo", lk);
    var i = D.t.campo.datas.indexOf(hoje()), h = "";
    if (c.pl != null) h += "<div class='v'>Plantio de sequeiro: " + PL[c.pl].toLowerCase() + "</div><p class='p'>" + (c.pl === 3 ? "A chuva média de " + MES[+hoje().slice(5, 7) - 1] + " é de menos de 50 mm." : "Pela chuva prevista, a água no solo e a evaporação dos próximos 7 dias.") + "</p>";
    if (i >= 0) {
      h += "<p>Pulverização hoje: <b>" + (c.h[i] ? c.h[i] + " h boa" + (c.h[i] > 1 ? "s" : "") : "nenhuma hora boa") + "</b>" + (c.jan[i] ? ", das " + c.jan[i].replace("–", " às ") : "") + ".</p>";
      if (c.it && c.it[i] != null) h += "<p>Calor no rebanho hoje: <b>" + (c.it[i] < 75 ? "sem alerta" : c.it[i] < 79 ? "alerta" : c.it[i] < 84 ? "perigo" : "emergência") + "</b> (ITU " + c.it[i] + ", " + c.ih[i] + " h em perigo).</p>";
    }
    if (m.za && m.za.length) {
      var L = m.za.slice().sort(function (a, b) { var x = PRINC.indexOf(a[0]), y = PRINC.indexOf(b[0]); return (x < 0 ? 99 : x) - (y < 0 ? 99 : y); }), f = function (z) { return esc(z[0].replace(/\s+/g, " ")) + " <small>(" + z[1] + "%)</small>"; };
      h += "<p>Época de plantio agora (ZARC, risco de perda): " + L.slice(0, 5).map(f).join(", ") + ".</p>" + (L.length > 5 ? "<details><summary>Mais " + (L.length - 5) + " culturas</summary><p>" + L.slice(5).map(f).join(", ") + ".</p></details>" : "") + "<p class='p'>Vale para o melhor tipo de solo do município. Confira o seu solo no zoneamento.</p>";
    } else if (m.za) h += "<p>Nenhuma cultura de sequeiro com plantio indicado agora (ZARC).</p>";
    return card("Campo", h, lk);
  }
  function cMar(m) {
    var x = m.ma; if (!x) return "";
    var i = D.t.mar.datas.indexOf(hoje()), ag = Date.now(), pr = x.m.filter(function (e) { return new Date(e[0] + ":00-03:00").getTime() > ag; }).slice(0, 4);
    return card("Mar · " + esc(x.n), (i >= 0 && x.hs[i] != null ? "<div class='v'>Ondas de até " + nb(x.hs[i], 1) + " m hoje</div>" : "") + (x.agua ? "<p>Água a " + nb(x.agua) + " °C.</p>" : "") +
      (pr.length ? "<ul class='mm-l'>" + pr.map(function (e) { return "<li>" + (e[2] === "P" ? "▲ Maré alta" : "▼ Maré baixa") + ": <b>" + (e[0].slice(0, 10) === hoje() ? "" : "amanhã, ") + hm(e[0]) + "</b> (" + nb(e[1], 1) + " m)</li>"; }).join("") + "</ul>" : ""), link("ondas-e-mares", "Ver ondas e marés"));
  }
  function cAr(m) {
    if (!m.ar) return "";
    return card("Qualidade do ar", "<ul class='mm-l'>" + m.ar.map(function (a) { return "<li>" + esc(a[0]) + ": <b>" + esc(a[2].toLowerCase()) + "</b> <small>(índice " + a[1] + ", " + hm(a[4]) + ")</small></li>"; }).join("") + "</ul>", link("qualidade-do-ar", "Ver a qualidade do ar"));
  }

  // ---------- compartilhar e imprimir ----------
  function endereco(m) { return location.origin + location.pathname + "?municipio=" + encodeURIComponent(m.n); }
  function compartilha(m, b) {
    var u = endereco(m), t = b.textContent, volta = function () { setTimeout(function () { b.textContent = t; }, 2500); };
    if (navigator.share) { navigator.share({ title: "Meu município: " + m.n + " (INEMA)", text: "Tempo, rios, seca e fogo em " + m.n, url: u }).catch(function () { /* a pessoa desistiu */ }); return; }
    (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(function () { b.textContent = "Link copiado"; volta(); }, function () { window.prompt("Copie o link:", u); });
  }
  function imprime() {
    var e = EL, F = [], A = [];
    while (e && e !== document.body && e.parentNode) { [].forEach.call(e.parentNode.children, function (x) { if (x !== e && !x.classList.contains("mm-fora")) { x.classList.add("mm-fora"); F.push(x); } }); e = e.parentNode; }
    [].forEach.call(EL.querySelectorAll("details:not([open])"), function (d) { d.open = true; A.push(d); });
    var fim = function () { window.removeEventListener("afterprint", fim); F.forEach(function (x) { x.classList.remove("mm-fora"); }); A.forEach(function (d) { d.open = false; }); };
    window.addEventListener("afterprint", fim); window.print();
  }

  // ---------- montagem ----------
  function mostra(m, grava) {
    var q = "municipio=" + encodeURIComponent(m.n), alvo = EL.querySelector(".mm-corpo");
    ATUAL = m.n; PROV = false; if (grava) guarda(m.n);
    try { var u = new URL(location.href); if (u.searchParams.get("municipio") !== m.n) { u.searchParams.set("municipio", m.n); history.replaceState(null, "", u.toString()); } } catch (e) { /* ignora */ }
    EL.querySelector("input").value = m.n;
    var temPrev = D.t.prev.datas.some(function (d) { return d >= hoje(); });
    alvo.innerHTML = "<div class='mm-nome'><b>" + esc(m.n) + "</b><span>" + [m.reg && "Região " + m.reg, m.ter && "Território " + m.ter, m.rpga].filter(Boolean).map(esc).join(" · ") + "</span><div class='mm-ac'><button type='button' data-a='c'>Compartilhar</button>" + (window.print ? "<button type='button' data-a='i'>Imprimir</button>" : "") + "</div></div>" +
      "<p class='mm-imp'>INEMA · Tempo e Clima. Página impressa em " + dm(hoje()) + "/" + hoje().slice(0, 4) + ". Versão atualizada: " + esc(endereco(m).replace(/^https?:\/\//, "")) + "</p>" +
      "<h3 style='margin-top:0'>O que chama atenção</h3>" + resumo(m) +
      "<h3>Previsão</h3>" + (temPrev ? dias(m) : "<p>Previsão desatualizada no momento.</p>") +
      "<p class='mm-lk' style='margin:8px 0 0'>" + link("previsao-por-municipio?" + q, "Previsão por período do dia") + " &nbsp; " + link("alertas?" + q, "Mapa de alertas") + "</p>" +
      "<h3>Água, seca, fogo e campo</h3><div class='mm-g'>" + cChuva(m, q) + cRios(m) + cOnda(m) + cRes(m) + cSeca(m, q) + cSolo(m, q) + cVeg(m, q) + cFogo(m, q) + cQueima(m, q) + cCampo(m, q) + cMar(m) + cAr(m) + "</div>" +
      "<p class='mm-f'>Os avisos desta página são calculados por computador e não são avisos oficiais. Os do INEMA são emitidos pela <a href='" + TC + "sala-de-situacao'>Sala de Situação</a>. " +
      "Previsão da sede do município: ECMWF, via Open-Meteo. Alertas: pior ponto do município, por isso podem passar da previsão da sede. Chance de chuva: conjunto do ECMWF. Rios: ANA e INEMA. Reservatórios: SAR/ANA e ONS. Chuva: MERGE (INPE) e média CHIRPS 1991–2020. Seca: Monitor de Secas (ANA). Umidade do solo: NASA GRACE-FO. Vegetação: NOAA. Focos: INPE. Área queimada: MapBiomas. Zoneamento: MAPA.</p>";
  }
  function procura(txt) {
    var k = chave(txt); if (!k) return null;
    if (POR[k]) return POR[k];
    var L = D.mun.filter(function (m) { return chave(m.n).indexOf(k) === 0; });
    if (!L.length) L = D.mun.filter(function (m) { return chave(m.n).indexOf(k) > 0; });
    return L.length === 1 ? L[0] : null;
  }
  function monta() {
    D.mun.forEach(function (m) { POR[chave(m.n)] = m; });
    var id = (Date.now() - new Date(D.gerado_em).getTime()) / 36e5, ger = D.gerado_em;
    EL.innerHTML = "<h2>Meu município</h2><p class='mm-at'>Previsão, avisos, rios, chuva, seca, solo, fogo e campo em uma só página. Atualizado em " + dm(ger) + " às " + hm(ger) + (id > 6 ? " <b>(atualização atrasada)</b>" : "") + "</p>" +
      "<form class='mm-bus' role='search'><label for='mm-i'>Município</label><input id='mm-i' list='mm-lst' autocomplete='off' placeholder='Digite o nome'><datalist id='mm-lst'>" + D.mun.map(function (m) { return "<option value='" + esc(m.n) + "'>"; }).join("") + "</datalist>" +
      "<button type='submit'>Ver</button>" + (navigator.geolocation ? "<button type='button' class='s mm-geo'>Usar minha localização</button>" : "") + "<span class='mm-msg' role='status'></span></form><div class='mm-corpo'></div>";
    var inp = EL.querySelector("input"), msg = EL.querySelector(".mm-msg");
    EL.querySelector(".mm-corpo").addEventListener("click", function (e) { var b = e.target.closest("[data-a]"), m = POR[chave(ATUAL)]; if (b && m) { if (b.getAttribute("data-a") === "c") compartilha(m, b); else imprime(); } });
    var vai = function () { var m = procura(inp.value); msg.textContent = m ? "" : "Não encontrei esse município. Escolha um nome da lista."; if (m) mostra(m, true); };
    EL.querySelector("form").addEventListener("submit", function (e) { e.preventDefault(); vai(); });
    inp.addEventListener("change", function () { if (POR[chave(inp.value)]) vai(); });
    inp.addEventListener("focus", function () { inp.select(); });
    var g = EL.querySelector(".mm-geo");
    var perto = function (semSaida) {   // semSaida: abertura da página, sem avisos de erro
      if (!semSaida) msg.textContent = "Obtendo a localização…";
      navigator.geolocation.getCurrentPosition(function (p) {
        if (semSaida && ATUAL && !PROV) return;   // a pessoa já escolheu uma cidade
        var la = p.coords.latitude, lo = p.coords.longitude, b = null, dmin = 1e9;
        D.mun.forEach(function (m) { var d = Math.pow(m.ll[0] - la, 2) + Math.pow((m.ll[1] - lo) * Math.cos(la * Math.PI / 180), 2); if (d < dmin) { dmin = d; b = m; } });
        if (dmin > 1) { if (semSaida) return semSaida(); msg.textContent = "Você parece estar fora da Bahia. Digite o município."; return; }
        msg.textContent = "Mostrando a sede de município mais próxima de você."; mostra(b, false);
      }, function () { if (semSaida) return semSaida(); msg.textContent = "Não foi possível obter a localização. Digite o município."; }, { timeout: 10000, maximumAge: 6e5 });
    };
    if (g) g.addEventListener("click", function () { perto(); });
    var ini = new URLSearchParams(location.search).get("municipio"), m0 = ini && procura(ini);
    if (ini && !m0) msg.textContent = "Não encontrei “" + ini + "”. Escolha um nome da lista.";
    // sem cidade no endereço: a cidade onde a pessoa está; a última pesquisada só se a localização falhar ou demorar mais de 3 segundos
    var ultima = function () { if (ATUAL) return; var m = procura(pega() || ""); PROV = true; if (m) { mostra(m, false); PROV = true; } else EL.querySelector(".mm-corpo").innerHTML = "<p>Digite o nome do município para ver o resumo.</p>"; };
    if (m0) mostra(m0, false);
    else if (ini || !g || window.isSecureContext === false) ultima();
    else { EL.querySelector(".mm-corpo").innerHTML = "<p role='status'>Procurando a sua cidade…</p>"; setTimeout(ultima, 3000); perto(ultima); }
  }
  EL.innerHTML = "<div class='inema-carregando'>Carregando os dados do município…</div>";
  function carrega() {
    INEMA.dados("dados-municipio", "municipio/resumo.json").then(function (j) { D = j; monta(); }).catch(function () {
      EL.innerHTML = "<div class='inema-erro'>Não foi possível carregar os dados agora. <button type='button'>Tentar de novo</button></div>";
      EL.querySelector("button").addEventListener("click", carrega);
    });
  }
  carrega();
})();
