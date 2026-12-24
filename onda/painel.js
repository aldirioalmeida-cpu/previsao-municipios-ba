/* INEMA · Tempo e Clima — Onda do São Francisco
   Acompanha a subida ou a descida do rio de Pirapora (MG) a Barra (BA). Dados: onda/onda.json (ramo dados-onda), robô onda/gerar_onda.py. */
(function () {
  "use strict";
  var EL = document.getElementById("inema-onda");
  if (!EL || EL.getAttribute("data-ok")) return;
  EL.setAttribute("data-ok", "1");
  var TC = "/inema/tempo-e-clima/", D = null, POR = {}, SEL = null;
  var CSS = [
    "#inema-onda{font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:#1d2733;font-size:16px;line-height:1.45}#inema-onda *{box-sizing:border-box}#inema-onda a{color:#0b4f8a}",
    "#inema-onda h2{font-size:1.45rem;margin:0 0 2px;line-height:1.2}#inema-onda h3{font-size:1.1rem;margin:22px 0 6px;color:#0b4f8a}#inema-onda .on-at{color:#5b6773;font-size:.9rem;margin:0 0 12px}#inema-onda p{margin:0 0 8px}",
    "#inema-onda .on-r{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:8px}#inema-onda .on-r li{margin:0;border:1px solid #d7dee6;border-left:6px solid #1f6fb2;border-radius:8px;padding:9px 12px;background:#fff}",
    "#inema-onda .on-r li.s{border-left-color:#c0392b}",
    "#inema-onda .on-l{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:0;margin:6px 0 0}",
    "#inema-onda .on-e{position:relative;padding:30px 6px 0 0}#inema-onda .on-e:before{content:'';position:absolute;left:0;right:0;top:12px;height:6px;background:#8fbbe0}#inema-onda .on-e:last-child:before{right:60%}",
    "#inema-onda .on-e:after{content:'';position:absolute;left:0;top:6px;width:18px;height:18px;border-radius:50%;background:var(--c,#5b6773);border:3px solid #fff;box-shadow:0 0 0 1px #5b6773}",
    "#inema-onda .on-e .v{position:absolute;top:-10px;right:8px;font-size:.8rem;color:#44505c;background:#fff;padding:0 3px}",
    "#inema-onda .on-e b{display:block;line-height:1.2}#inema-onda .on-e .n{font-size:1.25rem;font-weight:700}#inema-onda .on-e small{display:block;color:#5b6773;font-size:.86rem}",
    "#inema-onda .on-c{border:1px solid #d7dee6;border-radius:12px;padding:12px 14px;background:#fff}#inema-onda .on-w{overflow-x:auto}",
    "#inema-onda .on-w svg{width:100%;min-width:640px;height:auto;display:block}",
    "#inema-onda table{border-collapse:collapse;width:100%;min-width:760px;font-size:.92rem}#inema-onda th,#inema-onda td{padding:7px 8px;border-bottom:1px solid #e3e8ed;text-align:left;vertical-align:top}#inema-onda th{color:#44505c;font-weight:600;background:#f5f7fa}",
    "#inema-onda td.x{background:#eaf3fb;color:#0b4f8a}#inema-onda td small{display:block;color:#5b6773}#inema-onda td.x small{color:#0b4f8a}",
    "#inema-onda .on-b{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}#inema-onda button{font:inherit;font-size:.94rem;border:1px solid #9aa7b4;background:#fff;color:#1d2733;border-radius:999px;padding:5px 14px;cursor:pointer}#inema-onda button[aria-pressed=true]{background:#0b4f8a;border-color:#0b4f8a;color:#fff}",
    "#inema-onda details{margin-top:16px;background:#f5f7fa;border:1px solid #d7dee6;border-radius:12px;padding:10px 14px}#inema-onda summary{cursor:pointer;font-weight:600;color:#0b4f8a}#inema-onda li{margin:4px 0}",
    "#inema-onda .on-p{color:#5b6773;font-size:.88rem}",
    "@media (max-width:760px){#inema-onda .on-l{grid-template-columns:1fr}#inema-onda .on-e{padding:4px 0 16px 34px;min-height:74px}#inema-onda .on-e:before{left:6px;right:auto;top:8px;bottom:-8px;width:6px;height:auto}#inema-onda .on-e:last-child:before{display:none}#inema-onda .on-e .v{top:6px;right:0}}"
  ].join("\n");
  var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function nb(x, c) { return x == null || isNaN(x) ? "–" : Number(x).toLocaleString("pt-BR", { minimumFractionDigits: c || 0, maximumFractionDigits: c || 0 }); }
  function m(cm) { return nb(cm / 100, 2) + " m"; }
  function var_(x) { var r = Math.round(x); return (r > 0 ? "+" : r < 0 ? "−" : "") + nb(Math.abs(r)) + " cm"; }
  function T(s) { return Date.parse(s + ":00-03:00"); }
  function dia(ms) { return new Date(ms - 3 * 36e5).toISOString(); }
  function dm(ms) { var s = dia(ms); return s.slice(8, 10) + "/" + s.slice(5, 7); }
  function dh(ms) { return dm(ms) + " " + dia(ms).slice(11, 13) + "h"; }
  function dma(d) { return d.slice(8, 10) + "/" + d.slice(5, 7) + "/" + d.slice(0, 4); }
  var SEM = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
  function sem(ms) { return SEM[new Date(ms - 3 * 36e5).getUTCDay()]; }
  function dur(h) { return h < 48 ? Math.round(h) + " h" : nb(h / 24, 1) + " dias"; }
  function rumo(e) { return e.d1 == null ? ["sem dado", "#8a96a3", "·"] : e.d1 >= 3 ? ["subindo", "#c0392b", "↑"] : e.d1 <= -3 ? ["descendo", "#1f6fb2", "↓"] : ["estável", "#4a7339", "→"]; }
  function sit(e) {
    var c = e.cotas, v = e.m; if (v == null || !Object.keys(c).length) return "";
    return c.emergencia != null && v >= c.emergencia ? "acima da cota de emergência" : c.alerta != null && v >= c.alerta ? "acima da cota de alerta" : c.atencao != null && v >= c.atencao ? "acima da cota de atenção" : c.estiagem != null && v < c.estiagem ? "abaixo da cota de estiagem" : "nível normal";
  }

  // ---------- o que vem aí ----------
  function avisos() {
    var L = [], ag = Date.now();
    D.est.forEach(function (e) {
      if (!e.prev || !e.prev.h.length) return;
      // maior mudança prevista em relação a hoje, só entre os dias em que a faixa inteira fica do mesmo lado (sobe ou desce)
      var b = null, t0 = T(e.prev.t); e.prev.h.forEach(function (h) { if (h[2] * h[3] > 0 && (!b || Math.abs(h[1]) > Math.abs(b[1]))) b = h; });
      if (!b || Math.abs(b[1]) < 5) { L.push([0, "<li style='border-left-color:#5e8c4a'><b>" + esc(e.n) + ": sem mudança clara.</b> A previsão não aponta subida nem descida certa de 5 cm ou mais até " + dm(t0 + e.prev.h[e.prev.h.length - 1][0] * 864e5) + ".</li>"]); return; }
      var q = t0 + b[0] * 864e5, c = e.cotas, pass = ""; if (q < ag - 432e5) return;   // previsão vencida (robô parado): não mostra como se fosse adiante
      ["emergencia", "alerta", "atencao"].some(function (k) { if (c[k] != null && e.prev.n0 < c[k] && e.prev.n0 + b[1] >= c[k]) { pass = " Passa da cota de " + { emergencia: "emergência", alerta: "alerta", atencao: "atenção" }[k] + " (" + m(c[k]) + ")."; return true; } return false; });
      L.push([Math.abs(b[1]), "<li class='" + (b[1] > 0 ? "s" : "") + "'><b>" + esc(e.n) + " deve " + (b[1] > 0 ? "subir" : "descer") + " " + nb(Math.abs(b[1])) + " cm até " + sem(q) + ", " + dm(q) + ".</b> De " + m(e.prev.n0) + " para cerca de " + m(e.prev.n0 + b[1]) + " (entre " + m(e.prev.n0 + b[2]) + " e " + m(e.prev.n0 + b[3]) + ")." + pass + "</li>"]);
    });
    return L.length ? "<h3>Próximos dias nas cidades da Bahia</h3><ul class='on-r'>" + L.map(function (x) { return x[1]; }).join("") + "</ul>" : "<p>A previsão está indisponível agora: falta leitura recente de alguma estação rio acima.</p>";
  }
  function linha() {
    return "<h3>O rio agora, de Minas para a Bahia</h3><div class='on-l'>" + D.est.map(function (e, i) {
      var r = rumo(e), prox = D.est[i + 1], velho = !e.t || Date.now() - T(e.t) > 12 * 36e5;
      return "<div class='on-e' style='--c:" + (velho ? "#b9c0c8" : r[1]) + "'>" + (prox ? "<span class='v'>" + dur(prox.atraso) + " ›</span>" : "") + "<b>" + (e.uf === "BA" ? "<a href='" + TC + "rios?estacao=" + e.c + "'>" + esc(e.n) + "</a>" : esc(e.n)) + " <small style='display:inline'>" + e.uf + "</small></b>" +
        (e.m == null ? "<small>sem leitura</small>" : "<span class='n'>" + m(e.m) + "</span><small style='color:" + r[1] + ";font-weight:600'>" + r[2] + " " + r[0] + (e.d1 != null ? ", " + var_(e.d1) + " em 24 h" : "") + "</small>" + (e.d7 != null ? "<small>" + var_(e.d7) + " em 7 dias</small>" : "") + (sit(e) ? "<small>" + sit(e) + "</small>" : "") + (velho ? "<small>última leitura " + dh(T(e.t)) + "</small>" : "")) + "</div>";
    }).join("") + "</div><p class='on-p' style='margin-top:8px'>Nível médio das últimas 24 horas. Entre as cidades, o tempo que a onda costuma levar.</p>";
  }

  // ---------- gráfico: uma faixa por cidade ----------
  function grafico() {
    var W = 1000, ml = 128, mr = 14, HF = 84, mt = 6, t1 = T(D.est[0].s.t0), fim = Date.now(), n = D.est.length, H = mt + HF * n + 26, h = "", F = {};
    D.est.forEach(function (e) { if (e.prev && e.prev.h.length) fim = Math.max(fim, T(e.prev.t) + e.prev.h[e.prev.h.length - 1][0] * 864e5); });
    var X = function (t) { return ml + (t - t1) / (fim - t1) * (W - ml - mr); };
    for (var d = Math.ceil((t1 - 3 * 36e5) / 864e5) * 864e5 + 3 * 36e5, k = 0; d < fim; d += 864e5, k++) if (k % 7 === 0) h += "<line x1='" + X(d).toFixed(1) + "' x2='" + X(d).toFixed(1) + "' y1='" + mt + "' y2='" + (H - 24) + "' stroke='#dfe5ea'/><text x='" + X(d).toFixed(1) + "' y='" + (H - 8) + "' font-size='12' fill='#44505c' text-anchor='middle'>" + dm(d) + "</text>";
    var ag = X(Date.now());
    if (fim > Date.now() + 36e5) h += "<rect x='" + ag.toFixed(1) + "' y='" + mt + "' width='" + (W - mr - ag).toFixed(1) + "' height='" + (H - 24 - mt) + "' fill='#eaf3fb'/><text x='" + (ag + 4).toFixed(1) + "' y='" + (mt + 12) + "' font-size='12' fill='#0b4f8a'>previsão</text>";
    D.est.forEach(function (e, i) {
      var y0 = mt + i * HF + 10, y1 = mt + (i + 1) * HF - 8, v = e.s.v, q = v.filter(function (x) { return x != null; });
      if (e.prev) e.prev.h.forEach(function (z) { q.push(e.prev.n0 + z[2], e.prev.n0 + z[3]); });
      var a = Math.min.apply(null, q), b = Math.max.apply(null, q); if (b - a < 40) { var md = (a + b) / 2; a = md - 20; b = md + 20; }
      var Y = function (x) { return y1 - (x - a) / (b - a) * (y1 - y0); }; F[e.c] = Y;
      h += (i ? "<line x1='0' x2='" + (W - mr) + "' y1='" + (mt + i * HF) + "' y2='" + (mt + i * HF) + "' stroke='#c9d2da'/>" : "") + "<text x='0' y='" + (y0 + 16) + "' font-size='14' font-weight='700' fill='#1d2733'>" + esc(e.n.replace("Bom Jesus da Lapa", "B. J. da Lapa")) + "</text><text x='0' y='" + (y0 + 33) + "' font-size='12' fill='#5b6773'>" + e.uf + " · " + (e.m == null ? "sem leitura" : m(e.m)) + "</text>" +
        "<text x='" + (ml - 6) + "' y='" + (y0 + 5) + "' font-size='12' fill='#5b6773' text-anchor='end'>" + nb(b / 100, 1) + "</text><text x='" + (ml - 6) + "' y='" + (y1 + 3) + "' font-size='12' fill='#5b6773' text-anchor='end'>" + nb(a / 100, 1) + "</text>";
      var t0 = T(e.s.t0), p = "", novo = true; v.forEach(function (x, j) { if (x == null) { novo = true; return; } p += (novo ? "M" : "L") + X(t0 + j * e.s.p * 36e5).toFixed(1) + " " + Y(x).toFixed(1); novo = false; });
      h += "<path d='" + p + "' fill='none' stroke='#0b4f8a' stroke-width='2' stroke-linejoin='round'/>";
      if (e.prev && e.prev.h.length) {
        var tp = T(e.prev.t), P = [[0, 0, 0, 0]].concat(e.prev.h), xy = function (z, c) { return X(tp + z[0] * 864e5).toFixed(1) + " " + Y(e.prev.n0 + z[c]).toFixed(1); };
        h += "<path d='M" + P.map(function (z) { return xy(z, 3); }).join("L") + "L" + P.slice().reverse().map(function (z) { return xy(z, 2); }).join("L") + "Z' fill='#0b4f8a' opacity='.18'/><path d='M" + P.map(function (z) { return xy(z, 1); }).join("L") + "' fill='none' stroke='#0b4f8a' stroke-width='2' stroke-dasharray='5 4'/>" +
          e.prev.h.map(function (z) { return "<circle cx='" + X(tp + z[0] * 864e5).toFixed(1) + "' cy='" + Y(e.prev.n0 + z[1]).toFixed(1) + "' r='3' fill='#fff' stroke='#0b4f8a' stroke-width='1.5'><title>" + esc(e.n) + ", " + dm(tp + z[0] * 864e5) + ": " + m(e.prev.n0 + z[1]) + " (de " + m(e.prev.n0 + z[2]) + " a " + m(e.prev.n0 + z[3]) + ")</title></circle>"; }).join("");
      }
    });
    // liga a mesma virada de uma cidade à outra (só picos, para não encher)
    D.ondas.forEach(function (o) {
      var a = null; o.p.forEach(function (s) {
        if (s[3] !== "medido") return;
        var i = D.est.map(function (e) { return e.c; }).indexOf(s[0]), x = X(T(s[1])), y = F[s[0]](s[2]);
        if (o.tipo === "p") { if (a && i === a[2] + 1) h += "<line x1='" + a[0].toFixed(1) + "' y1='" + (a[1] + 5).toFixed(1) + "' x2='" + x.toFixed(1) + "' y2='" + (y - 5).toFixed(1) + "' stroke='#c0392b' stroke-width='1.3' stroke-dasharray='2 3'/>"; a = [x, y, i]; }
        h += "<circle cx='" + x.toFixed(1) + "' cy='" + y.toFixed(1) + "' r='4' fill='" + (o.tipo === "p" ? "#c0392b" : "#fff") + "' stroke='#c0392b' stroke-width='1.5'><title>" + (o.tipo === "p" ? "Pico" : "Fundo") + " em " + esc(D.est[i].n) + ": " + dh(T(s[1])) + ", " + m(s[2]) + "</title></circle>";
      });
    });
    return "<h3>A onda descendo o rio</h3><div class='on-c'><div class='on-w'><svg viewBox='0 0 " + W + " " + H + "' role='img' aria-label='Nível dos últimos 60 dias em sete cidades, de Pirapora a Barra, com a previsão das cidades da Bahia'>" + h + "</svg></div>" +
      "<p class='on-p' style='margin:6px 0 0'>● pico · ○ fundo · linha pontilhada: o mesmo pico na cidade seguinte. Cada faixa tem a sua escala, em metros. Faixa azul: previsão, com 8 em cada 10 casos dentro dela.</p></div>";
  }

  // ---------- tabela das ondas ----------
  function tabela() {
    var C = D.est.slice(1), L = D.ondas.filter(function (o) { return o.p.some(function (s) { return s[3] === "esperado"; }) || Date.now() - T(o.p[0][1]) < 25 * 864e5; }).slice(0, 8);
    if (!L.length) return "";
    return "<h3>Quando cada onda passa</h3><div class='on-w'><table><thead><tr><th>Onda</th>" + C.map(function (e) { return "<th>" + esc(e.n) + "</th>"; }).join("") + "</tr></thead><tbody>" + L.map(function (o) {
      var P = {}; o.p.forEach(function (s) { P[s[0]] = s; });
      return "<tr><th scope='row'>" + (o.tipo === "p" ? "▲ Pico" : "▼ Fundo") + "</th>" + C.map(function (e) {
        var s = P[e.c]; if (!s) return "<td>–</td>"; if (s[3] === "sem") return "<td><small>não formou " + (o.tipo === "p" ? "pico" : "fundo") + "</small></td>";
        return s[3] === "medido" ? "<td><b>" + dm(T(s[1])) + "</b> " + dia(T(s[1]) - 0).slice(11, 13) + "h<small>" + m(s[2]) + "</small></td>" : "<td class='x'><b>" + dm(T(s[1])) + "</b> esperado<small>± " + dur(s[2]) + "</small></td>";
      }).join("") + "</tr>";
    }).join("") + "</tbody></table></div><p class='on-p' style='margin-top:6px'>Uma virada só é confirmada depois que o nível volta 12 cm. Em azul, a data esperada pelo tempo de viagem. Ondas pequenas se desfazem no caminho e podem não formar pico rio abaixo.</p>";
  }
  function acerto() {
    var h = [1, 2, 3, 4, 5, 6, 7, 8];
    return "<div class='on-w'><table><thead><tr><th>Erro médio da previsão (cm)</th>" + h.map(function (x) { return "<th>" + x + (x > 1 ? " dias" : " dia") + "</th>"; }).join("") + "</tr></thead><tbody>" + D.est.filter(function (e) { return D.teste[e.c]; }).map(function (e) {
      return "<tr><th scope='row'>" + esc(e.n) + "</th>" + h.map(function (x) { var t = D.teste[e.c][x]; return "<td>" + (t ? "<b>" + nb(t.erro, 1) + "</b><small>repetir hoje: " + nb(t.repetir, 1) + "</small>" : "–") + "</td>"; }).join("") + "</tr>";
    }).join("") + "</tbody></table></div>";
  }

  function monta() {
    var at = (Date.now() - T(D.dado_ate)) / 36e5;
    EL.innerHTML = "<h2>Onda do São Francisco</h2><p class='on-at'>Quando a cheia ou a vazante que vem de Minas chega às cidades da Bahia. Última leitura: " + dh(T(D.dado_ate)) + (at > 6 ? " <b>(atrasada)</b>" : "") + (D.falhas.length ? ". Sem leitura recente: " + D.falhas.map(esc).join(", ") : "") + "</p>" +
      avisos() + linha() + grafico() + tabela() +
      "<details><summary>Como a previsão é feita e quanto ela erra</summary><p style='margin-top:8px'>A água que passa em São Romão leva cerca de 8 a 9 dias para chegar a Barra. A previsão usa só o que já foi medido rio acima, sem chuva prevista. Por isso ela não enxerga chuva forte que caia depois, nem a água dos afluentes da Bahia (Corrente e Grande) que ainda vai entrar.</p>" +
      "<p>Teste com os dados de " + dma(D.teste_desde) + " até hoje, que não entraram no ajuste. “Repetir hoje” é o erro de supor que o nível não muda. Só aparecem os dias em que a previsão erra pelo menos 40% menos.</p>" + acerto() +
      "<p style='margin-top:8px'>O nível depende da régua de cada cidade: não compare o número de uma com o de outra. Depois de Barra começa o lago de Sobradinho, e a onda se desfaz.</p></details>" +
      "<p class='on-p' style='margin-top:12px'>Fonte: ANA, estações telemétricas, dados sem consistência. Produto experimental do INEMA: não substitui os avisos da <a href='" + TC + "sala-de-situacao'>Sala de Situação</a>. Veja também <a href='" + TC + "rios'>Rios</a> e <a href='" + TC + "previsao-dos-rios'>Previsão dos rios</a>.</p>";
  }
  function carrega() {
    EL.innerHTML = "<div class='inema-carregando'>Carregando a onda do São Francisco…</div>";
    INEMA.dados("dados-onda", "onda/onda.json").then(function (j) { D = j; monta(); }).catch(function () {
      EL.innerHTML = "<div class='inema-erro'>Não foi possível carregar os dados agora. <button type='button'>Tentar de novo</button></div>"; EL.querySelector("button").addEventListener("click", carrega);
    });
  }
  carrega();
})();
