/* Saúde dos dados — INEMA (Uso interno)
   Idade da última publicação de cada robô (info.json/meta.json do ramo de dados, via jsDelivr) comparada à
   frequência esperada. Verde: em dia; amarelo: atrasado; vermelho: parado (o disparador já deveria ter avisado
   por e-mail). Os limites seguem a tabela ROBOS do disparador (Apps Script) e os horários dos workflows. */
(function () {
  "use strict";
  var RAIZ = document.getElementById("inema-saude");
  if (!RAIZ || RAIZ.getAttribute("data-ok")) return;
  RAIZ.setAttribute("data-ok", "1");
  var REPO = "aldirioalmeida-cpu/previsao-municipios-ba", CDN = "https://cdn.jsdelivr.net/gh/" + REPO + "@";
  var GH = "https://github.com/" + REPO + "/actions/workflows/";

  // [nome, painéis, ramo, arquivo, workflow, frequência (texto), atrasado após (h), parado após (h), hora da medição]
  // hora da medição (opcional): {c: campo do info.json com a última medição da fonte, at, pa: horas}. Com a fonte fora do ar o
  // robô publica no horário, mas essa hora não anda: a situação passa a ser a pior das duas.
  var ROBOS = [
    ["Previsão (cards, extremos, alertas, mar, IUV, agro)", "Previsão por município, Alertas, Ondas e marés, Radiação UV, Agrometeorologia", "dados-previsao", "info.json", "atualizar-previsao.yml", "2 vezes por dia (~5h e ~17h)", 15, 24],   // só publica com rodada 00Z/12Z nova: 10–13 h entre a da manhã e a da tarde
    ["Resumo da página inicial", "Página inicial", "dados-inicio", "info.json", "resumo-inicio.yml", "de hora em hora", 2, 6],
    ["Rios (ANA)", "Rios, boletins dos rios, Ficha por RPGA", "fluvio-dados", "fluvio/info.json", "fluvio.yml", "de hora em hora", 3, 12, { c: "ultima_medicao", at: 4, pa: 12 }],
    ["Focos de calor (INPE)", "Focos de calor", "focos", "meta.json", "focos-de-calor.yml", "a cada 3 horas", 4, 7],
    ["Chuva nas estações (SEIA)", "Chuva nas estações, Boletins de chuva", "estacoes-dados", "estacoes/info.json", "chuva-estacoes.yml", "4 vezes por dia (00h, 09h, 10h e 12h)", 13, 30],
    ["Rede telemétrica (PCDs)", "Uso interno: Rede telemétrica", "dados-telemetria", "info.json", "telemetria.yml", "de hora em hora", 2, 4],
    ["Tempo nas estações (INEMA, INMET, Cemaden, ANA e aeroportos)", "Tempo nas estações", "dados-tempo", "info.json", "telemetria.yml", "de hora em hora", 2, 4],
    ["Qualidade do ar (MonitorAr)", "Qualidade do ar", "dados-ar", "info.json", "qualidade-ar.yml", "de hora em hora", 2, 4, { c: "dado_ate", at: 6, pa: 12 }],
    ["Previsão dos rios (GloFAS)", "Rios (modo Previsão)", "dados-previsao-rios", "info.json", "previsao-rios.yml", "uma vez por dia (por volta das 08h40)", 26, 30],
    ["Reservatórios (SAR/ANA e ONS)", "Reservatórios", "dados-reservatorios", "info.json", "reservatorios.yml", "1 a 2 vezes por dia (09h40; 08h30 e 16h30 quando estiver no disparador)", 26, 36],
    ["Mapas dos modelos", "Mapas dos modelos, Mapa de aviso", "mapas-dados", "info.json", "mapas-modelos.yml", "a cada rodada (4 por dia)", 9, 16],
    ["Chance de chuva (conjunto do ECMWF)", "Mapas dos modelos (aba Chance de chuva)", "dados-chance", "info.json", "chance-chuva.yml", "a cada rodada (2 por dia)", 16, 28],
    ["Risco de incêndio", "Focos de calor (aba Risco), página inicial", "dados-risco", "info.json", "risco.yml", "uma vez por dia (05h20)", 26, 30],
    ["Chuva por satélite (CHIRPS)", "Chuva por satélite, Vegetação, Ficha por RPGA", "dados-chuva", "info.json", "chuva.yml", "uma vez por dia (10h17)", 26, 30],
    ["Chuva diária (MERGE)", "Chuva por satélite (chuva recente)", "dados-merge", "info.json", "chuva-merge.yml", "4 vezes por dia; o dia novo chega no começo da tarde", 15, 26, { c: "dado_ate", at: 34, pa: 58 }],
    ["ENOS e oceanos", "Oceanos, El Niño e La Niña", "dados-enos", "info.json", "enos.yml", "uma vez por dia (07h41)", 26, 30],
    ["Saúde da vegetação", "Vegetação, Ficha por RPGA", "dados-vegetacao", "info.json", "vegetacao.yml", "uma vez por dia (11h43)", 26, 30],
    ["Tendência climática (NMME/SEAS5)", "Tendência climática", "dados-clima", "info.json", "clima.yml", "quando sai rodada nova (mensal)", 24 * 35, 24 * 45],
    ["Monitor de Secas (ANA)", "Monitor de secas, Ficha por RPGA", "dados-secas", "info.json", "monitor-secas.yml", "mensal (mapa novo da ANA)", 24 * 40, 24 * 50],
    ["Área queimada (MapBiomas)", "Área queimada", "dados-queimadas", "info.json", "area-queimada.yml", "mensal (mês novo do MapBiomas)", 24 * 45, 24 * 60],
    ["Calendário de plantio (ZARC)", "Agrometeorologia", "dados-zarc", "info.json", "zarc.yml", "mensal (dia 5)", 24 * 35, 24 * 45]
  ];

  var CSS = "#inema-saude{font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:#17212b;font-size:15px;line-height:1.45}" +
    "#inema-saude h2{margin:0 0 4px;color:#0b4f8a;font-size:1.25em}#inema-saude .sd-sub{color:#52606d;margin:0 0 12px;font-size:.92em}" +
    "#inema-saude .sd-res{display:flex;flex-wrap:wrap;gap:10px;margin:0 0 12px}" +
    "#inema-saude .sd-res div{border:1px solid #dde3ea;border-radius:10px;padding:8px 14px;background:#fff;min-width:120px}" +
    "#inema-saude .sd-res b{display:block;font-size:1.5em;line-height:1.1}" +
    "#inema-saude table{border-collapse:collapse;width:100%;background:#fff;font-size:.93em}" +
    "#inema-saude th,#inema-saude td{border-bottom:1px solid #dde3ea;padding:7px 8px;text-align:left;vertical-align:top}" +
    "#inema-saude th{background:#f4f7fa;font-weight:600}#inema-saude td.n{white-space:nowrap}" +
    "#inema-saude .sd-st{display:inline-block;border-radius:999px;padding:2px 10px;font-weight:600;font-size:.88em;white-space:nowrap}" +
    "#inema-saude .ok{background:#dff2e3;color:#1b5e20}#inema-saude .at{background:#fff3cd;color:#6b4e00}#inema-saude .pa{background:#fdecea;color:#8a1c12}#inema-saude .er{background:#eceff1;color:#37474f}" +
    "#inema-saude .sd-p{color:#52606d;font-size:.88em}#inema-saude a{color:#0b4f8a}" +
    "#inema-saude .sd-bt{font:inherit;cursor:pointer;border:1px solid #9aa7b4;background:#fff;border-radius:10px;padding:6px 12px;min-height:38px;margin-left:8px}" +
    "#inema-saude :focus-visible{outline:3px solid #0b4f8a;outline-offset:2px}" +
    "@media (max-width:700px){#inema-saude .sd-p,#inema-saude th.sd-p{display:none}}";

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function quando(t) { return new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Bahia", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(t)).replace(",", " às"); }
  function idade(h) { return h < 1 ? Math.round(h * 60) + " min" : h < 48 ? (h < 10 ? h.toFixed(1).replace(".", ",") : Math.round(h)) + " h" : Math.floor(h / 24) + " dias"; }
  function le(r) {
    var url = CDN + r[2] + "/" + r[3] + "?t=" + Math.floor(Date.now() / 60000);
    var ctl = window.AbortController ? new AbortController() : null, to = setTimeout(function () { if (ctl) ctl.abort(); }, 20000);
    return fetch(url, ctl ? { cache: "no-cache", signal: ctl.signal } : { cache: "no-cache" }).then(function (x) {
      clearTimeout(to); if (!x.ok) throw new Error("HTTP " + x.status); return x.json();
    }).then(function (j) {
      function data(g) { return Date.parse(/[zZ]|[+-]\d\d:\d\d$/.test(g || "") ? g : String(g || "").slice(0, 16) + ":00-03:00"); }
      var t = data(j.gerado_em), m = r[8] && j[r[8].c] ? data(j[r[8].c]) : NaN;
      if (isNaN(t)) throw new Error("sem data");
      return [t, isNaN(m) ? null : m];
    });
  }

  function desenha() {
    RAIZ.innerHTML = "<style>" + CSS + "</style><h2>Saúde dos dados</h2><p class='sd-sub'>Idade da última publicação de cada robô comparada à frequência esperada. " +
      "Amarelo: atrasado; vermelho: parado (o disparador manda e-mail e tenta rodar de novo sozinho). Conferido em " + quando(Date.now()) +
      ". <button type='button' class='sd-bt' id='sd-de-novo'>Conferir de novo</button></p><div class='sd-res' id='sd-res' role='status'>Conferindo…</div>" +
      "<div style='overflow-x:auto'><table><caption class='inema-sr' style='position:absolute;left:-9999px'>Situação de cada robô de dados</caption><thead><tr><th>Robô</th><th>Situação</th><th>Última publicação</th><th>Esperado</th><th class='sd-p'>Painéis afetados</th></tr></thead><tbody id='sd-tb'></tbody></table></div>" +
      "<p class='sd-sub' style='margin-top:10px'>A data é a da publicação do robô no ramo de dados. Em Rios e Qualidade do ar aparece também a hora da última medição recebida da fonte: se o robô roda no horário e a fonte não manda leitura nova, a situação passa a “fonte atrasada” ou “fonte parada”. Nos demais, um robô pode publicar no horário com dado velho da fonte; nesse caso o próprio painel mostra o aviso.</p>";
    RAIZ.querySelector("#sd-de-novo").onclick = desenha;
    var tb = RAIZ.querySelector("#sd-tb"), cont = { ok: 0, at: 0, pa: 0, er: 0 };
    tb.innerHTML = ROBOS.map(function (r, i) {
      return "<tr id='sd-l" + i + "'><td><a href='" + GH + r[4] + "' target='_blank' rel='noopener'>" + esc(r[0]) + "</a></td><td><span class='sd-st er'>conferindo…</span></td><td class='n'>–</td><td>" + esc(r[5]) + "</td><td class='sd-p'>" + esc(r[1]) + "</td></tr>";
    }).join("");
    var feitos = 0;
    ROBOS.forEach(function (r, i) {
      le(r).then(function (tt) {
        var t = tt[0], h = (Date.now() - t) / 3600e3, k = h > r[7] ? "pa" : h > r[6] ? "at" : "ok", txt = k === "ok" ? "em dia" : k === "at" ? "atrasado" : "parado", x = "";
        if (tt[1] != null) {
          var hm = (Date.now() - tt[1]) / 3600e3, km = hm > r[8].pa ? "pa" : hm > r[8].at ? "at" : "ok";
          if (km === "pa" && k !== "pa" || km === "at" && k === "ok") { k = km; txt = km === "pa" ? "fonte parada" : "fonte atrasada"; }
          x = "<br><span class='sd-p' style='display:inline'>última medição: " + quando(tt[1]) + " (há " + idade(hm) + ")</span>";
        }
        return [k, txt, quando(t) + " (há " + idade(h) + ")" + x];
      }, function (e) {
        return ["er", "sem resposta", "não foi possível ler (" + esc(e.message || e) + ")"];
      }).then(function (s) {
        cont[s[0]]++; feitos++;
        var tr = RAIZ.querySelector("#sd-l" + i); if (!tr) return;
        tr.children[1].innerHTML = "<span class='sd-st " + s[0] + "'>" + s[1] + "</span>";
        tr.children[2].innerHTML = s[2];
        if (feitos === ROBOS.length) {
          RAIZ.querySelector("#sd-res").innerHTML = [["ok", "em dia"], ["at", "atrasados"], ["pa", "parados"], ["er", "sem resposta"]].map(function (x) {
            return "<div><b class='" + (cont[x[0]] && x[0] !== "ok" ? "" : "") + "' style='color:" + { ok: "#1b5e20", at: "#6b4e00", pa: "#8a1c12", er: "#37474f" }[x[0]] + "'>" + cont[x[0]] + "</b>" + x[1] + "</div>";
          }).join("");
        }
      });
    });
  }
  desenha();
})();
