/* INEMA · Uso interno — Desempenho da rede telemétrica (PCDs GOES e celulares).
   Monta o painel dentro de #inema-telemetria (aberto pela área "Uso interno", interno/interno.js).
   Dados: telemetria/status.json no ramo dados-telemetria (robô telemetria/gerar_telemetria.py).
   Teste local: window.INEMA_TELEM_DADOS = URL do status.json. Botão "Atualizar agora": window.INEMA_TELEM_DISPARO
   (URL do Apps Script que dispara o robô; sem ela o botão não aparece).
   16/12/2026: revisão de UX — ordem por gravidade, selos curtos, cabeçalho agrupado, 1ª coluna fixa, cartões no celular,
   linhas abríveis por teclado com detalhe logo abaixo, gráficos com escala e legenda. */
(function () {
  "use strict";
  var RAIZ = document.getElementById("inema-telemetria");
  if (!RAIZ) return;
  var REPO = "aldirioalmeida-cpu/previsao-municipios-ba", CDN = "https://cdn.jsdelivr.net/gh/" + REPO;
  var DISPARO = window.INEMA_TELEM_DISPARO || "";
  var P = "#inema-telemetria ";

  var CSS =
    "#inema-telemetria{--az:#0b4f8a;--tx:#17212b;--tx2:#52606d;--ln:#dde3ea;--fd:#f4f7fa;--ok:#2e7d32;--av:#8a5a00;--avb:#c58a00;--al:#b3261e;font-family:inherit;color:var(--tx);font-size:1rem;line-height:1.45;margin:14px 0 0}" +
    P + "*{box-sizing:border-box}" + P + ":focus-visible{outline:3px solid #0b4f8a!important;outline-offset:2px}" +
    P + "h3{margin:0;color:var(--az);font-size:1.2em}" +
    P + ".it-sr{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}" +
    P + ".it-top{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:8px 16px;margin:0 0 12px}" +
    P + ".it-sub{font-size:.86em;color:var(--tx2)}" +
    P + ".it-btn{font:inherit;font-size:.9em;cursor:pointer;border:1px solid #9aa7b4;background:#fff;color:var(--tx);border-radius:10px;padding:6px 12px;min-height:40px}" +
    P + ".it-btn.pri{background:var(--az);border-color:var(--az);color:#fff}" + P + ".it-btn:disabled{opacity:.6;cursor:wait}" +
    P + ".it-avs{margin:0 0 10px}" + P + ".it-avs summary{cursor:pointer;font-size:.9em;font-weight:600;color:var(--av);padding:4px 0}" +
    P + ".it-aviso{background:#fff7e0;border:1px solid #e9cf86;border-left:5px solid var(--avb);border-radius:8px;padding:8px 12px;margin:6px 0 0;font-size:.9em}" +
    P + ".it-kpis{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px;margin:0 0 12px}" +
    P + ".it-kpi{font:inherit;text-align:left;cursor:pointer;background:#fff;border:1px solid var(--ln);border-left:6px solid var(--c);border-radius:12px;padding:8px 10px;color:var(--tx);min-height:44px}" +
    P + ".it-kpi[aria-pressed=true]{background:#e8f1fb;border-color:var(--az);box-shadow:0 0 0 2px var(--az)}" +
    P + ".it-kpi b{display:block;font-size:1.45em;line-height:1.1;font-variant-numeric:tabular-nums}" + P + ".it-kpi span{display:block;font-size:.8em;color:var(--tx2)}" +
    P + ".it-kpi small{font-size:.6em;font-weight:400;color:var(--tx2)}" + P + ".it-kpi em{font-style:normal;font-size:.75em;font-weight:600;color:var(--az)}" +
    P + ".it-fil{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;margin:0 0 8px;font-size:.9em}" +
    P + ".it-fil select," + P + ".it-fil input[type=search]{font:inherit;border:1px solid #9aa7b4;border-radius:8px;padding:5px 8px;min-height:40px}" +
    P + ".it-limpa{font:inherit;font-size:.95em;border:1px solid var(--az);background:#e8f1fb;color:var(--az);border-radius:14px;padding:2px 10px;margin-left:4px;cursor:pointer;min-height:30px}" +
    P + ".it-dica{font-size:.82em;color:var(--tx2);margin:0 0 4px}" +
    P + ".it-tab{overflow:auto;border:1px solid var(--ln);border-radius:12px;max-height:75vh}" +
    P + "table{border-collapse:separate;border-spacing:0;width:100%;font-size:.875em}" +
    P + "th{position:sticky;top:0;background:var(--fd);text-align:left;font-weight:600;padding:6px 8px;border-bottom:1px solid var(--ln);white-space:nowrap;z-index:2;vertical-align:bottom}" +
    P + "th.grp{text-align:center;border-bottom:1px solid #c9d2dc;color:var(--tx2)}" + P + "th.num{text-align:right}" +
    P + ".it-ord{font:inherit;font-weight:600;color:inherit;background:none;border:0;padding:2px 0;cursor:pointer;text-align:inherit;white-space:nowrap}" +
    P + "th[aria-sort=ascending] .it-ord::after{content:' ▲'}" + P + "th[aria-sort=descending] .it-ord::after{content:' ▼'}" +
    P + "td{padding:6px 8px;border-bottom:1px solid #edf0f3;vertical-align:top;background:#fff}" + P + "td.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}" +
    P + ".it-tab>table>thead th:first-child," + P + ".it-tab>table>tbody>tr>td:first-child{position:sticky;left:0;z-index:1}" +
    P + ".it-tab>table>thead th:first-child{z-index:3}" +
    P + ".it-tab>table>tbody>tr>td:first-child{min-width:220px;max-width:280px;box-shadow:1px 0 0 var(--ln)}" +
    P + "tbody tr[data-id]{cursor:pointer}" + P + "tbody tr[data-id]:hover td{background:#f6f9fc}" + P + "tr.sel td{background:#e8f1fb!important}" +
    P + "tr.k-al td:first-child{box-shadow:inset 4px 0 var(--al),1px 0 0 var(--ln)!important}" + P + "tr.k-av td:first-child{box-shadow:inset 4px 0 var(--avb),1px 0 0 var(--ln)!important}" +
    P + ".it-lnk{font:inherit;font-weight:700;color:var(--tx);background:none;border:0;padding:0;text-align:left;cursor:pointer;text-decoration:underline;text-decoration-color:#b8c3ce;text-underline-offset:2px}" +
    P + ".it-st{display:inline-flex;align-items:center;gap:5px;font-weight:600;white-space:nowrap}" + P + ".it-st i{font-style:normal;display:inline-grid;place-items:center;width:18px;height:18px;border-radius:50%;color:#fff;font-size:11px}" +
    P + ".p-ok{color:var(--ok)}" + P + ".p-av{color:var(--av)}" + P + ".p-al{color:var(--al)}" +
    P + ".it-cod{color:var(--tx2);font-size:.86em}" +
    P + ".it-tags{display:flex;flex-wrap:wrap;gap:3px;margin-top:3px}" +
    P + ".it-tag{font-size:.78em;font-weight:600;border:1px solid currentColor;border-radius:9px;padding:0 6px;line-height:1.5;white-space:nowrap}" +
    P + ".it-det{border:1px solid var(--ln);border-radius:12px;padding:12px 14px;background:#fff;position:sticky;left:0;font-size:1.06em}" +
    P + "tr.it-detrow>td{padding:6px;background:#f4f7fa!important;position:static!important;max-width:none!important;min-width:0!important;box-shadow:none!important}" +
    P + ".it-dettop{display:flex;justify-content:space-between;gap:10px;align-items:flex-start}" +
    P + ".it-graf{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:14px;margin-top:8px}" + P + ".it-graf>div{max-width:480px}" + P + ".it-hh{margin-top:14px;max-width:940px}" + P + ".it-hh h4{margin:0 0 4px;font-size:.88em;color:var(--tx2);font-weight:600}" +
    P + ".it-graf h4{margin:0 0 4px;font-size:.88em;color:var(--tx2);font-weight:600}" + P + "svg{width:100%;height:auto;display:block}" +
    P + ".it-leg{font-size:.78em;color:var(--tx2);margin-top:2px}" + P + ".it-leg i{display:inline-block;width:18px;border-top:2px dashed var(--al);vertical-align:middle;margin-right:4px}" +
    P + ".it-det table th{position:static;cursor:default}" +
    P + ".it-nota{font-size:.84em;color:var(--tx2);margin:12px 0 0}" + P + ".it-nota summary{cursor:pointer;font-weight:600;color:var(--az)}" + P + ".it-nota ul{margin:6px 0 0;padding-left:1.2em}" + P + ".it-nota li{margin:3px 0}" +
    "@media (max-width:1100px){" + P + ".it-kpis{grid-template-columns:repeat(4,minmax(0,1fr))}}" +
    // celular: cartões no lugar das linhas, KPIs em faixa deslizante, sem rolagem dentro de rolagem
    "@media (max-width:600px){" +
    P + ".it-kpis{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:4px}" + P + ".it-kpi{flex:0 0 44%;scroll-snap-align:start}" +
    P + ".it-tab{max-height:none;overflow:visible;border:0;border-radius:0}" +
    P + ".it-tab>table," + P + ".it-tab>table>tbody," + P + ".it-tab>table>tbody>tr," + P + ".it-tab>table>tbody>tr>td{display:block;width:100%}" +
    P + ".it-tab>table>thead{position:absolute;left:-9999px}" +
    P + ".it-tab>table>tbody>tr[data-id]{border:1px solid var(--ln);border-radius:10px;margin:0 0 8px;padding:6px 10px;background:#fff}" +
    P + ".it-tab>table>tbody>tr.k-al{border-left:5px solid var(--al)}" + P + ".it-tab>table>tbody>tr.k-av{border-left:5px solid var(--avb)}" +
    P + ".it-tab>table>tbody>tr>td{border:0;padding:3px 0;display:flex;justify-content:space-between;gap:12px;text-align:right;position:static!important;min-width:0!important;max-width:none!important;box-shadow:none!important;background:transparent!important;white-space:normal}" +
    P + ".it-tab>table>tbody>tr>td::before{content:attr(data-label);color:var(--tx2);font-weight:600;text-align:left;flex:0 0 auto}" +
    P + ".it-tab>table>tbody>tr[class]>td:first-child," + P + ".it-tab>table>tbody>tr>td:first-child{display:block;text-align:left;box-shadow:none!important;border:0}" + P + ".it-tab>table>tbody>tr>td:first-child::before{content:none}" +
    P + "tr.it-detrow>td{display:block!important;padding:0!important}" + P + "tr.it-detrow>td::before{content:none!important}" +
    P + ".it-det{position:static;width:auto!important}" + P + ".it-dica{display:none}}";
  var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function n1(v) { return v == null ? "–" : (+v).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
  function hora(iso) {
    if (!iso) return "–";
    var d = new Date(new Date(iso).getTime() - 3 * 36e5);
    return ("0" + d.getUTCDate()).slice(-2) + "/" + ("0" + (d.getUTCMonth() + 1)).slice(-2) + " " + ("0" + d.getUTCHours()).slice(-2) + "h";
  }
  function ha(h) { return h == null ? "" : h < 1 ? "há menos de 1 h" : h < 48 ? "há " + Math.round(h) + " h" : "há " + Math.round(h / 24) + " dias"; }
  function dm(d) { return d.slice(8, 10) + "/" + d.slice(5, 7); }
  function json(u) { return fetch(u, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }); }
  function carrega() {
    if (window.INEMA_TELEM_DADOS) return json(window.INEMA_TELEM_DADOS + (window.INEMA_TELEM_DADOS.indexOf("?") < 0 ? "?t=" : "&t=") + Date.now());
    if (window.INEMA && INEMA.dados) return INEMA.dados("dados-telemetria", "telemetria/status.json");
    return json(CDN + "@dados-telemetria/info.json").then(function (i) { return json(CDN + "@" + i.commit + "/telemetria/status.json"); });
  }

  // situação de cada estação: ok / atenção / alerta, com ícone e texto (nunca só a cor). g = ordem de gravidade
  function situ(e) {
    if (!e.ultima || e.atraso_h > 24) return { k: "al", t: e.ultima ? "Sem transmissão" : "Sem dados", i: "×", g: 0 };
    if (e.atraso_h > 3 * e.intervalo_h) return { k: "av", t: "Atrasada", i: "!", g: 1 };
    if (e.alertas.length) return { k: "av", t: "Atenção", i: "!", g: 2 };
    return { k: "ok", t: "Em dia", i: "✓", g: 3 };
  }
  var COR = { ok: "#2e7d32", av: "#8a5a00", al: "#b3261e" };      // fundo dos ícones (contraste ≥ 4,5:1 com o branco)
  var BORDA = { ok: "#2e7d32", av: "#c58a00", al: "#b3261e" };
  function pctCls(p) { return p >= 90 ? "p-ok" : p >= 80 ? "p-av" : "p-al"; }

  function BAIXA() { return (D && D.limites && D.limites.bateria_baixa_v) || 11.8; }
  function batBaixa(e) { return (e.volt != null && e.volt < BAIXA()) || (e.volt_min48 != null && e.volt_min48 < BAIXA()); }
  function faixa(s) {   // texto curto do problema de um sensor: "Temperatura interna: 78,4 °C (acima de 65)"
    var fx = ((D.limites && D.limites.faixas) || {})[s.tipo] || null;
    if (s.motivo === "nan") return s.sensor + ": sem leitura (" + s.valor + ")";
    return s.sensor + ": " + n1(s.valor) + (fx ? " " + fx.un + (s.motivo === "alto" ? " (acima de " + fx.max + ")" : " (abaixo de " + fx.min + ")") : (s.motivo === "alto" ? " (alto)" : " (baixo)"));
  }
  var D, S = { rede: "", tipo: "", busca: "", kpi: "", ord: "grav", dir: 1, sel: null };
  var KPIS = [
    { id: "", nome: "Estações", c: "#0b4f8a", f: function () { return true; } },
    { id: "ar", nome: "Em dia (transmitindo no prazo)", c: BORDA.ok, f: function (e) { return e.ultima && e.atraso_h <= 3 * e.intervalo_h; } },
    { id: "atr", nome: "Atrasadas (até 24 h)", c: BORDA.av, f: function (e) { return e.ultima && e.atraso_h > 3 * e.intervalo_h && e.atraso_h <= 24; } },
    { id: "sem", nome: "Sem transmissão há mais de 24 h", c: BORDA.al, f: function (e) { return !e.ultima || e.atraso_h > 24; } },
    { id: "pct", nome: "Menos de 80% em 7 dias", c: BORDA.av, f: function (e) { return e.ultima && e.pct7 < 80; } },
    { id: "bat", nome: "Bateria baixa", c: BORDA.av, f: batBaixa },
    { id: "sen", nome: "Sensor sem leitura ou fora do padrão", c: BORDA.av, f: function (e) { return e.n_sensor > 0; } }
  ];

  // estações que passam nos filtros de rede, tipo e busca (os cards contam sobre este conjunto)
  function base() {
    var q = S.busca.toLowerCase();
    return D.estacoes.filter(function (e) {
      if (S.rede && e.rede !== S.rede) return false;
      if (S.tipo && e.tipo !== S.tipo) return false;
      if (q && (e.nome + " " + e.municipio + " " + e.cod + " " + e.id).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }
  function filtradas() {
    var kf = KPIS.filter(function (k) { return k.id === S.kpi; })[0];
    return base().filter(function (e) { return !kf || kf.f(e); }).sort(function (a, b) {
      if (S.ord === "grav") {        // mais grave primeiro; dentro do mesmo grupo, o maior atraso
        var d = situ(a).g - situ(b).g;
        if (!d) d = (b.atraso_h == null ? 1e9 : b.atraso_h) - (a.atraso_h == null ? 1e9 : a.atraso_h);
        return d * S.dir;
      }
      if (S.ord === "sinal") {       // GOES (dBm) e celulares (qualidade) em grupos separados; vazios no fim
        var ga = a.sinal == null ? 2 : a.rede === "goes" ? 0 : 1, gb = b.sinal == null ? 2 : b.rede === "goes" ? 0 : 1;
        if (ga !== gb) return ga - gb;
        if (ga === 2) return 0;
        return (ga ? QSINAL(a.sinal) - QSINAL(b.sinal) : a.sinal - b.sinal) * S.dir;
      }
      var x = a[S.ord], y = b[S.ord];
      if (x == null) return 1; if (y == null) return -1;
      return (typeof x === "string" ? x.localeCompare(y, "pt-BR") : x - y) * S.dir;
    });
  }

  // qualidade do sinal celular (comandos AT do modem), da pior para a melhor
  var QS = ["sem sinal", "fraco", "regular", "bom", "excelente"];
  function QSINAL(s) { return QS.indexOf(String(s || "").toLowerCase()); }
  function sinalHTML(e) {
    if (e.sinal == null) return "–";
    if (e.rede === "goes") return esc(String(e.sinal));
    var q = QSINAL(e.sinal), cls = q < 0 ? "" : q <= 1 ? " class='p-al'" : q === 2 ? " class='p-av'" : " class='p-ok'";
    return "<span" + cls + " title='Qualidade do sinal no último registro que a informou" + (e.sinal_em ? " (" + esc(hora(e.sinal_em)) + ")" : "") + "'>" + esc(e.sinal) + "</span>";
  }

  // colunas: [chave de ordenação, rótulo curto, rótulo completo (celular e leitor de tela), numérica]
  var COLS = [
    ["nome", "Estação", "Estação"], ["tipo", "Rede / tipo", "Rede / tipo"], ["grav", "Situação", "Situação"],
    ["pct24", "24 h", "Transmissões 24 h", 1], ["pct7", "7 dias", "Transmissões 7 dias", 1], ["pct30", "30 dias", "Transmissões 30 dias", 1],
    ["sinal", "Sinal", "Sinal (GOES: dBm; celular: qualidade)", 1], ["volt", "Bateria (V)", "Bateria (V)", 1],
    ["chuva24", "24 h", "Chuva 24 h (mm)", 1], ["chuva7", "7 dias", "Chuva 7 dias (mm)", 1], ["chuva30", "30 dias", "Chuva 30 dias (mm)", 1],
    ["n_sensor", "Sensores (24 h)", "Sensores (24 h)"]
  ];
  function th(c, rs) {
    return "<th scope='col'" + (rs ? " rowspan='2'" : "") + (c[3] ? " class='num'" : "") + " aria-sort='none'><button type='button' class='it-ord' data-c='" + c[0] + "'" +
      (c[2] !== c[1] ? " aria-label='" + esc(c[2]) + "'" : "") + ">" + c[1] + "</button></th>";
  }
  function cabecalho() {
    return "<thead><tr>" + th(COLS[0], 1) + th(COLS[1], 1) + th(COLS[2], 1) + "<th scope='colgroup' colspan='3' class='grp'>Transmissões (%)</th>" +
      th(COLS[6], 1) + th(COLS[7], 1) + "<th scope='colgroup' colspan='3' class='grp'>Chuva (mm)</th>" + th(COLS[11], 1) + "</tr><tr>" +
      [3, 4, 5, 8, 9, 10].map(function (i) { return th(COLS[i]); }).join("") + "</tr></thead>";
  }

  function monta() {
    var redes = { goes: "GOES (satélite)", celular: "Celular (FTP)" };
    var tipos = D.estacoes.map(function (e) { return e.tipo; }).filter(function (t, i, a) { return t && a.indexOf(t) === i; }).sort();
    var avs = [];
    if (D.teste) avs.push("<b>Dados de teste</b> (simulados) — só para conferir o painel.");
    Object.keys(D.erros || {}).forEach(function (k) { avs.push("<b>" + (k === "goes" ? "PCDs GOES" : "PCDs celulares") + ":</b> " + esc(D.erros[k])); });
    var av = avs.length ? "<details class='it-avs'" + (window.innerWidth > 600 ? " open" : "") + "><summary>Avisos do robô (" + avs.length + ")</summary>" +
      avs.map(function (a) { return "<div class='it-aviso'>" + a + "</div>"; }).join("") + "</details>" : "";
    RAIZ.innerHTML =
      "<div class='it-top'><div><h3>Desempenho da rede telemétrica</h3><div class='it-sub'>Atualizado em " + esc(hora(D.gerado_em)) +
      " (hora da Bahia) · " + D.estacoes.length + " PCDs · atualiza de hora em hora</div></div>" +
      "<div style='display:flex;gap:8px;flex-wrap:wrap'>" + (DISPARO ? "<button type='button' class='it-btn pri' id='it-atu'>Atualizar agora</button>" : "") +
      "<button type='button' class='it-btn' id='it-csv'>Baixar tabela (CSV)</button></div></div>" + av +
      "<div class='it-kpis' role='group' aria-label='Resumo (clique para filtrar a tabela)' id='it-kpis'></div>" +
      "<div class='it-fil'><label>Rede <select id='it-rede'><option value=''>Todas</option>" + Object.keys(redes).map(function (k) { return "<option value='" + k + "'>" + redes[k] + "</option>"; }).join("") + "</select></label>" +
      "<label>Tipo <select id='it-tipo'><option value=''>Todos</option>" + tipos.map(function (t) { return "<option>" + esc(t) + "</option>"; }).join("") + "</select></label>" +
      "<label>Buscar <input type='search' id='it-busca' placeholder='estação, município ou código'></label><span class='it-sub' id='it-cont' aria-live='polite'></span></div>" +
      "<p class='it-dica' id='it-dica' hidden>Deslize a tabela para o lado para ver todas as colunas →</p>" +
      "<div class='it-tab' id='it-tab'><table>" + cabecalho() + "<tbody id='it-corpo'></tbody></table></div>" +
      "<details class='it-nota'><summary>Como ler este painel</summary><ul>" +
      "<li><b>Ordem:</b> primeiro as estações sem transmissão, depois as atrasadas e as que pedem atenção (bateria, sensor ou menos de 80% em 7 dias). Clique no nome de uma coluna para ordenar por ela.</li>" +
      "<li><b>Transmissões:</b> % das horas (ou do intervalo da PCD, quando ela transmite de 3 em 3 h, por exemplo) com ao menos uma mensagem boa.</li>" +
      "<li><b>Sinal:</b> nas GOES, força do sinal (dBm) da última mensagem; nas celulares, a qualidade (Sem sinal, Fraco, Regular, Bom, Excelente) do último registro que a trouxe. No programa novo das celulares ela é medida uma vez por dia (00:35 UTC).</li>" +
      "<li><b>Bateria:</b> em destaque a última medição; embaixo, “mín. 48 h”, a menor tensão das últimas 48 h. ▼ = abaixo de " + n1(BAIXA()) + " V.</li>" +
      "<li><b>Sensores (últimas 24 h):</b> <b>sem leitura</b> quando o valor vem NaN, -9999 ou vazio; <b>fora do padrão</b> quando sai da faixa aceita (" + faixas() + "). Faixas conferidas nas meteorológicas Hobeco e Campbell, pluviométricas Campbell e da Ativa (Porto Sul) e celulares; nas hidrológicas só NaN. Temperatura, umidade e orvalho da mesma sonda contam como um sensor só (o mesmo para o solo). Ficam em telemetria/limites.json.</li>" +
      "<li><b>Chuva:</b> soma das leituras da própria estação (mm); leituras negativas ou acima do limite por hora ficam fora da soma e aparecem em Sensores.</li>" +
      "<li>Clique numa estação (ou Tab até o nome e Enter) para ver os gráficos dos últimos 30 dias.</li></ul></details>";
    var $ = function (id) { return RAIZ.querySelector("#" + id); };
    $("it-rede").onchange = function () {   // o menu de tipos mostra só os tipos da rede escolhida
      S.rede = this.value;
      var ts = D.estacoes.filter(function (e) { return !S.rede || e.rede === S.rede; }).map(function (e) { return e.tipo; })
        .filter(function (t, i, a) { return t && a.indexOf(t) === i; }).sort();
      if (S.tipo && ts.indexOf(S.tipo) < 0) S.tipo = "";
      $("it-tipo").innerHTML = "<option value=''>Todos</option>" + ts.map(function (t) { return "<option>" + esc(t) + "</option>"; }).join("");
      $("it-tipo").value = S.tipo; tabela();
    };
    $("it-tipo").onchange = function () { S.tipo = this.value; tabela(); };
    $("it-busca").oninput = function () { S.busca = this.value; tabela(); };
    $("it-csv").onclick = csv;
    if ($("it-atu")) $("it-atu").onclick = atualizaAgora;
    Array.prototype.forEach.call(RAIZ.querySelectorAll(".it-ord"), function (b) {
      b.onclick = function () { var c = b.getAttribute("data-c"); if (S.ord === c) S.dir = -S.dir; else { S.ord = c; S.dir = /^(nome|tipo|grav)$/.test(c) ? 1 : -1; } tabela(); };
    });
    $("it-rede").value = S.rede; $("it-tipo").value = S.tipo; $("it-busca").value = S.busca;
    tabela();
    if (!monta.ouvindo) { monta.ouvindo = 1; window.addEventListener("resize", ajusta); }
  }

  function faixas() {
    var L = (D.limites && D.limites.faixas) || {};
    return Object.keys(L).map(function (k) { return esc(L[k].nome) + " " + L[k].min + " a " + L[k].max + " " + esc(L[k].un); }).join("; ");
  }

  // selos curtos no lugar do texto longo dos alertas (o texto completo fica no title)
  function selos(e) {
    var t = [];
    if (e.ultima && e.pct7 < 80) t.push(["p-al", "<80% 7 d"]);
    if (batBaixa(e)) t.push(["p-al", "bateria"]);
    if (e.n_sensor > 0) t.push(["p-av", "sensor"]);
    if (!t.length) return "";
    return "<div class='it-tags' title='" + esc(e.alertas.join(" · ")) + "'>" + t.map(function (x) { return "<span class='it-tag " + x[0] + "'>" + x[1] + "</span>"; }).join("") +
      "<span class='it-sr'>: " + esc(e.alertas.join("; ")) + "</span></div>";
  }
  function local(e) { return [e.municipio && e.municipio.toLowerCase() !== String(e.nome).toLowerCase() ? e.municipio : "", e.cod || e.id].filter(Boolean).map(esc).join(" · "); }

  function linha(e) {
    var s = situ(e), ag = (e.sensores || []).filter(function (x) { return x.agora; }), L = function (i) { return " data-label='" + esc(COLS[i][2]) + "'"; };
    var aberta = S.sel === e.id;
    return "<tr data-id='" + esc(e.id) + "' class='k-" + s.k + (aberta ? " sel" : "") + "'>" +
      "<td><button type='button' class='it-lnk' aria-expanded='" + aberta + "'>" + esc(e.nome) + "</button><br><span class='it-cod'>" + local(e) + "</span>" + selos(e) + "</td>" +
      "<td" + L(1) + ">" + (e.rede === "goes" ? "GOES" : "Celular") + "<br><span class='it-cod'>" + esc(e.tipo || "") + "</span></td>" +
      "<td" + L(2) + "><span><span class='it-st p-" + s.k + "'><i style='background:" + COR[s.k] + "' aria-hidden='true'>" + s.i + "</i>" + s.t + "</span><br><span class='it-cod'>" +
      hora(e.ultima) + (e.ultima ? " · " + ha(e.atraso_h) : "") + "</span></span></td>" +
      [3, 4, 5].map(function (i) { var v = e[COLS[i][0]]; return "<td class='n " + (e.ultima ? pctCls(v) : "") + "'" + L(i) + ">" + (e.ultima ? (v < 80 ? "▼ " : "") + v + "%" : "–") + "</td>"; }).join("") +
      "<td class='n'" + L(6) + ">" + sinalHTML(e) + "</td>" +
      "<td class='n'" + L(7) + "><span><span" + (e.volt != null && e.volt < BAIXA() ? " class='p-al'" : "") + " title='Última medição'><b>" + (e.volt != null && e.volt < BAIXA() ? "▼ " : "") + n1(e.volt) + "</b>" +
      (e.volt != null && e.volt < BAIXA() ? "<span class='it-sr'> (baixa)</span>" : "") + "</span>" +
      (e.volt_min48 != null ? "<br><span class='" + (e.volt_min48 < BAIXA() ? "p-al" : "it-cod") + "' title='Menor tensão nas últimas 48 h'>mín. 48 h: " + (e.volt_min48 < BAIXA() ? "▼ " : "") + n1(e.volt_min48) + "</span>" : "") + "</span></td>" +
      [8, 9, 10].map(function (i) { return "<td class='n'" + L(i) + ">" + (e.mede_chuva ? n1(e[COLS[i][0]]) : "<span class='it-cod'>não mede</span>") + "</td>"; }).join("") +
      "<td" + L(11) + ">" + (ag.length ? "<span class='p-al'>" + ag.map(function (x) { return esc(faixa(x)); }).join("<br>") + "</span>" : (e.ultima ? "<span class='p-ok'>✓ OK</span>" : "–")) + "</td></tr>" +
      (aberta ? "<tr class='it-detrow'><td colspan='12'>" + detalheHTML(e) + "</td></tr>" : "");
  }

  function tabela(foco) {
    var k = RAIZ.querySelector("#it-kpis");
    var B = base();
    k.innerHTML = KPIS.map(function (x) {
      var n = B.filter(x.f).length, pc = B.length ? Math.round(100 * n / B.length) : 0, on = S.kpi === x.id && x.id;
      return "<button type='button' class='it-kpi' style='--c:" + x.c + "' data-k='" + x.id + "' aria-pressed='" + (S.kpi === x.id) + "'><b>" + n +
        (x.id ? " <small title='% das estações que passam nos filtros de rede, tipo e busca'>" + pc + "%</small>" : "") + "</b><span>" + x.nome + "</span>" + (on ? "<em>✓ filtro ativo</em>" : "") + "</button>";
    }).join("");
    Array.prototype.forEach.call(k.querySelectorAll("[data-k]"), function (b) { b.onclick = function () { S.kpi = b.getAttribute("data-k"); tabela(); }; });
    var L = filtradas(), kf = KPIS.filter(function (x) { return x.id && x.id === S.kpi; })[0];
    var cont = RAIZ.querySelector("#it-cont");
    cont.innerHTML = L.length + " de " + D.estacoes.length + " estações" + (kf ? " · filtrando: " + esc(kf.nome) + " <button type='button' class='it-limpa' id='it-limpa' aria-label='Limpar o filtro " + esc(kf.nome) + "'>× limpar</button>" : "");
    if (kf) RAIZ.querySelector("#it-limpa").onclick = function () { S.kpi = ""; tabela(); };
    Array.prototype.forEach.call(RAIZ.querySelectorAll(".it-tab>table>thead .it-ord"), function (b) {
      b.parentNode.setAttribute("aria-sort", b.getAttribute("data-c") === S.ord ? (S.dir > 0 ? "ascending" : "descending") : "none");
    });
    RAIZ.querySelector("#it-corpo").innerHTML = L.map(linha).join("") || "<tr><td colspan='12'>Nenhuma estação com esses filtros.</td></tr>";
    Array.prototype.forEach.call(RAIZ.querySelectorAll("#it-corpo tr[data-id]"), function (tr) {
      tr.onclick = function (ev) {
        if (ev.target.closest && ev.target.closest("a")) return;
        var id = tr.getAttribute("data-id");
        S.sel = S.sel === id ? null : id;
        tabela(S.sel ? "det" : id);
      };
    });
    var fe = RAIZ.querySelector("#it-fecha");
    if (fe) fe.onclick = function (ev) { ev.stopPropagation(); var id = S.sel; S.sel = null; tabela(id); };
    ajusta();
    if (foco === "det") {
      var h = RAIZ.querySelector("#it-dettit");
      if (h) { h.focus({ preventScroll: true }); RAIZ.querySelector(".it-detrow").scrollIntoView({ block: "nearest", behavior: "smooth" }); }
    } else if (foco) {
      var tr = RAIZ.querySelector("#it-corpo tr[data-id='" + foco.replace(/'/g, "") + "'] .it-lnk");
      if (tr) tr.focus();
    }
  }

  // segunda linha do cabeçalho logo abaixo da primeira; detalhe da largura visível da tabela; dica de rolagem lateral
  function ajusta() {
    var tab = RAIZ.querySelector("#it-tab"); if (!tab) return;
    var tr = tab.querySelectorAll("thead tr");
    if (tr.length > 1) Array.prototype.forEach.call(tr[1].children, function (c) { c.style.top = tr[0].children[3].offsetHeight + "px"; });
    var det = tab.querySelector(".it-det");
    if (det) det.style.width = window.innerWidth > 600 ? (tab.clientWidth - 14) + "px" : "";
    var dica = RAIZ.querySelector("#it-dica");
    if (dica) dica.hidden = !(tab.scrollWidth > tab.clientWidth + 4);
  }

  // gráfico com eixo Y (mínimo e máximo), linha de limite com legenda e nome acessível
  function grafico(o) {
    var W = 320, H = 92, E = 34, T = 6, n = o.vals.length, bw = (W - E) / n;
    var y = function (v) { return T + H * (1 - (Math.min(Math.max(v, o.min), o.max) - o.min) / (o.max - o.min)); };
    var ok = o.vals.map(function (v, i) { return [v, i]; }).filter(function (x) { return x[0] != null; });
    var resumo = ok.length ? (function () {
      var m = ok.reduce(function (a, x) { return a + x[0]; }, 0) / ok.length, lo = ok.reduce(function (a, x) { return x[0] < a[0] ? x : a; });
      return o.titulo + ": média " + o.fmt(m) + o.un + ", mínimo " + o.fmt(lo[0]) + o.un + " em " + dm(o.dias[lo[1]]) + ", último " + o.fmt(ok[ok.length - 1][0]) + o.un + ".";
    })() : o.titulo + ": sem dados nos últimos 30 dias.";
    var s = "<svg viewBox='0 0 " + W + " " + (H + T + 16) + "' role='img' aria-label='" + esc(resumo) + "'>" +
      "<line x1='" + E + "' x2='" + W + "' y1='" + (T + H) + "' y2='" + (T + H) + "' stroke='#c3ccd5'/><line x1='" + E + "' x2='" + W + "' y1='" + T + "' y2='" + T + "' stroke='#edf0f3'/>" +
      "<text x='" + (E - 4) + "' y='" + (T + 4) + "' font-size='10' fill='#52606d' text-anchor='end'>" + o.fmt(o.max) + "</text>" +
      "<text x='" + (E - 4) + "' y='" + (T + H) + "' font-size='10' fill='#52606d' text-anchor='end'>" + o.fmt(o.min) + "</text>";
    if (o.lim != null) s += "<line x1='" + E + "' x2='" + W + "' y1='" + y(o.lim) + "' y2='" + y(o.lim) + "' stroke='#b3261e' stroke-width='1.5' stroke-dasharray='5 3'/>" +
      "<text x='" + (E - 4) + "' y='" + (y(o.lim) + 3) + "' font-size='10' fill='#b3261e' text-anchor='end'>" + o.fmt(o.lim) + "</text>";
    if (o.tipo === "linha") {
      var seg = "", pts = "";
      o.vals.forEach(function (v, i) {
        var x = E + i * bw + bw / 2;
        if (v == null) { if (seg) pts += "<polyline points='" + seg + "' fill='none' stroke='" + o.cor + "' stroke-width='2'/>"; seg = ""; return; }
        seg += x + "," + y(v) + " ";
        pts += "<circle cx='" + x + "' cy='" + y(v) + "' r='2.6' fill='" + (o.lim != null && v < o.lim ? "#b3261e" : o.cor) + "'><title>" + dm(o.dias[i]) + ": " + o.fmt(v) + o.un + "</title></circle>";
      });
      if (seg) pts = "<polyline points='" + seg + "' fill='none' stroke='" + o.cor + "' stroke-width='2'/>" + pts;
      s += pts;
    } else {
      o.vals.forEach(function (v, i) {
        var h = v == null ? 0 : Math.max(1, y(o.min) - y(v));
        s += "<rect x='" + (E + i * bw + 1) + "' y='" + (T + H - h) + "' width='" + Math.max(1, bw - 2) + "' height='" + h + "' rx='2' fill='" + o.cor + "'><title>" + dm(o.dias[i]) + ": " + (v == null ? "sem dado" : o.fmt(v) + o.un) + "</title></rect>";
      });
    }
    s += "<text x='" + E + "' y='" + (T + H + 13) + "' font-size='10' fill='#52606d'>" + dm(o.dias[0]) + "</text><text x='" + W + "' y='" + (T + H + 13) + "' font-size='10' fill='#52606d' text-anchor='end'>" + dm(o.dias[n - 1]) + "</text></svg>";
    return s + (o.limTxt ? "<div class='it-leg'><i></i>" + o.limTxt + "</div>" : "");
  }

  // bateria hora a hora (últimas 72 h): marcas em 00h, 06h, 12h e 18h (hora da Bahia), noite sombreada (18h–06h),
  // linha interrompida onde não houve leitura e traços vermelhos embaixo nas horas sem transmissão
  function graficoHoras(e) {
    var vs = e.serie.volt_h, tx = e.serie.tx_h || "", n = vs.length, iv = e.intervalo_h || 1;
    var ok = vs.filter(function (v) { return v != null; });
    if (!ok.length && tx.indexOf("1") < 0) return "<p class='it-cod'>Sem transmissões nas últimas " + n + " h.</p>";
    var lo = Math.min.apply(null, ok.concat([BAIXA()])), hi = Math.max.apply(null, ok.concat([BAIXA() + 0.5]));
    var mn = Math.floor((lo - 0.3) * 2) / 2, mx = Math.ceil((hi + 0.3) * 2) / 2;
    var raiz = document.getElementById("inema-telemetria");                                    // largura real: texto legível no celular
    var W = Math.max(300, Math.min(900, (raiz && raiz.clientWidth ? raiz.clientWidth : 640) - 40)), H = W < 500 ? 110 : 130, E = 34, T = 6, B = 34, bw = (W - E - 12) / n, t0 = new Date(D.horas_ini).getTime();
    var x = function (i) { return E + i * bw + bw / 2; }, y = function (v) { return T + H * (1 - (Math.min(Math.max(v, mn), mx) - mn) / (mx - mn)); };
    var hl = function (i) { return (new Date(t0 + i * 36e5).getUTCHours() + 21) % 24; };        // hora da Bahia (UTC−3)
    var dl = function (i) { var d = new Date(t0 + i * 36e5 - 3 * 36e5); return ("0" + d.getUTCDate()).slice(-2) + "/" + ("0" + (d.getUTCMonth() + 1)).slice(-2); };
    var s = "", noite = -1;
    for (var i = 0; i <= n; i++) {                                                             // faixas de noite
      var nt = i < n && (hl(i) >= 18 || hl(i) < 6);
      if (nt && noite < 0) noite = i;
      if (!nt && noite >= 0) { s += "<rect x='" + (E + noite * bw) + "' y='" + T + "' width='" + ((i - noite) * bw) + "' height='" + H + "' fill='#eef1f5'/>"; noite = -1; }
    }
    for (i = 0; i < n; i++) {                                                                  // grade e rótulos de hora
      var h = hl(i);
      if (h % 6) continue;
      s += "<line x1='" + (E + i * bw) + "' x2='" + (E + i * bw) + "' y1='" + T + "' y2='" + (T + H + 4) + "' stroke='" + (h ? "#d5dce3" : "#8d99a6") + "'" + (h ? " stroke-dasharray='2 2'" : "") + "/>" +
        "<text x='" + (E + i * bw) + "' y='" + (T + H + 15) + "' font-size='10' fill='#52606d' text-anchor='middle'" + (h ? "" : " font-weight='700'") + ">" + ("0" + h).slice(-2) + "h</text>" +
        (h ? "" : "<text x='" + (E + i * bw) + "' y='" + (T + H + 28) + "' font-size='10' fill='#17212b' text-anchor='middle' font-weight='700'>" + dl(i) + "</text>");
    }
    s += "<line x1='" + E + "' x2='" + (W - 12) + "' y1='" + (T + H) + "' y2='" + (T + H) + "' stroke='#c3ccd5'/>" +
      "<text x='" + (E - 4) + "' y='" + (T + 4) + "' font-size='10' fill='#52606d' text-anchor='end'>" + n1(mx) + "</text>" +
      "<text x='" + (E - 4) + "' y='" + (T + H) + "' font-size='10' fill='#52606d' text-anchor='end'>" + n1(mn) + "</text>" +
      "<line x1='" + E + "' x2='" + (W - 12) + "' y1='" + y(BAIXA()) + "' y2='" + y(BAIXA()) + "' stroke='#b3261e' stroke-width='1.5' stroke-dasharray='5 3'/>" +
      "<text x='" + (E - 4) + "' y='" + (y(BAIXA()) + 3) + "' font-size='10' fill='#b3261e' text-anchor='end'>" + n1(BAIXA()) + "</text>";
    var falta = 0;
    for (i = 0; i < n; i++) {                                                                  // horas sem transmissão (respeita o intervalo da PCD)
      if (tx.charAt(i) === "1") continue;
      var perto = false;
      for (var k = Math.max(0, i - iv + 1); k <= Math.min(n - 1, i + iv - 1); k++) if (tx.charAt(k) === "1") { perto = true; break; }
      if (perto) continue;
      falta++;
      s += "<rect x='" + (E + i * bw) + "' y='" + (T + H - 5) + "' width='" + Math.max(1, bw - 0.5) + "' height='5' fill='#b3261e'><title>" + dl(i) + " " + ("0" + hl(i)).slice(-2) + "h: sem transmissão</title></rect>";
    }
    var seg = "", pts = "";
    vs.forEach(function (v, i) {
      if (v == null) { if (seg.split(" ").length > 2) pts += "<polyline points='" + seg + "' fill='none' stroke='#3d4b5c' stroke-width='1.6'/>"; seg = ""; return; }
      seg += x(i) + "," + y(v) + " ";
      pts += "<circle cx='" + x(i) + "' cy='" + y(v) + "' r='2.2' fill='" + (v < BAIXA() ? "#b3261e" : "#3d4b5c") + "'><title>" + dl(i) + " " + ("0" + hl(i)).slice(-2) + "h: " + n1(v) + " V</title></circle>";
    });
    if (seg.split(" ").length > 2) pts += "<polyline points='" + seg + "' fill='none' stroke='#3d4b5c' stroke-width='1.6'/>";
    var lo2 = ok.length ? Math.min.apply(null, ok) : null, ilo = lo2 == null ? -1 : vs.indexOf(lo2);
    var resumo = "Bateria hora a hora nas últimas " + n + " h: " + (ok.length ? "mínimo " + n1(lo2) + " V em " + dl(ilo) + " às " + ("0" + hl(ilo)).slice(-2) + "h, último " + n1(ok[ok.length - 1]) + " V" : "sem leitura de tensão") +
      (falta ? "; " + falta + " h sem transmissão" : "; transmissões sem falhas") + ".";
    return "<svg viewBox='0 0 " + W + " " + (T + H + B) + "' role='img' aria-label='" + esc(resumo) + "'>" + s + pts + "</svg>" +
      "<div class='it-leg'><i></i>bateria baixa: abaixo de " + n1(BAIXA()) + " V · <span style='display:inline-block;width:12px;height:6px;background:#eef1f5;border:1px solid #d5dce3;vertical-align:middle'></span> noite (18h–06h) · " +
      "<span style='display:inline-block;width:12px;height:5px;background:#b3261e;vertical-align:middle'></span> sem transmissão" + (falta ? " (" + falta + " h)" : "") + " · eixo não começa em zero</div>";
  }

  function detalheHTML(e) {
    var vs = e.serie.volt.filter(function (v) { return v != null; }), int = function (v) { return String(Math.round(v)); };
    var hs = e.serie.sensor.filter(function (v) { return v != null; });
    var gv = "<p class='it-cod'>Sem leitura de tensão.</p>";
    if (vs.length) {
      var lo = Math.min.apply(null, vs.concat([BAIXA()])), hi = Math.max.apply(null, vs);
      gv = grafico({ vals: e.serie.volt, dias: D.dias, min: Math.floor((lo - 0.3) * 2) / 2, max: Math.ceil((hi + 0.3) * 2) / 2, cor: "#3d4b5c", un: " V", fmt: n1, tipo: "linha",
                     lim: BAIXA(), limTxt: "bateria baixa: abaixo de " + n1(BAIXA()) + " V (eixo não começa em zero)", titulo: "Menor tensão do dia" });
    }
    return "<div class='it-det'><div class='it-dettop'><div><h3 id='it-dettit' tabindex='-1'>" + esc(e.nome) + " <span class='it-cod'>· " + local(e) + "</span></h3>" +
      "<div class='it-sub'>" + esc(e.tipo || "") + " · transmite de " + e.intervalo_h + " em " + e.intervalo_h + " h · mensagens com erro em 7 dias: " + e.ruins7 + "</div></div>" +
      "<button type='button' class='it-btn' id='it-fecha'>Fechar ×</button></div>" +
      "<div class='it-graf'><div><h4>Transmissões por dia (%)</h4>" + grafico({ vals: e.serie.tx, dias: D.dias, min: 0, max: 100, cor: "#0b4f8a", un: "%", fmt: int, lim: 80, limTxt: "meta: 80% das transmissões", titulo: "Transmissões por dia" }) + "</div>" +
      "<div><h4>Horas com sensor sem leitura ou fora do padrão</h4>" + grafico({ vals: e.serie.sensor, dias: D.dias, min: 0, max: Math.max(4, Math.ceil(Math.max.apply(null, hs.concat([0])))), cor: "#8a5a00", un: " h", fmt: int, titulo: "Horas com problema de sensor" }) + "</div>" +
      "<div><h4>Bateria: menor tensão do dia (V)</h4>" + gv + "</div></div>" +
      (e.serie.volt_h && D.horas_ini ? "<div class='it-hh'><h4>Bateria hora a hora (V) e transmissões — últimas " + e.serie.volt_h.length + " h, hora da Bahia</h4>" + graficoHoras(e) + "</div>" : "") +
      sensoresTab(e) + "</div>";
  }

  function sensoresTab(e) {
    var L = e.sensores || [];
    if (!L.length) return "<p class='it-nota'>Nenhum sensor sem leitura ou fora do padrão nos últimos 7 dias.</p>";
    return "<h4 style='margin:12px 0 4px;font-size:.88em;color:#52606d'>Sensores com problema nos últimos 7 dias</h4><div style='overflow:auto'><table><thead><tr><th scope='col'>Sensor</th><th scope='col'>Problema</th><th scope='col' class='num'>Último valor</th><th scope='col' class='num'>Horas em 7 dias</th><th scope='col' class='num'>Última vez</th></tr></thead><tbody>" +
      L.map(function (s) {
        return "<tr><td>" + esc(s.sensor) + "</td><td class='" + (s.agora ? "p-al" : "it-cod") + "'>" + (s.motivo === "nan" ? "sem leitura" : s.motivo === "alto" ? "acima da faixa" : "abaixo da faixa") + (s.agora ? "" : " (já normalizou)") + "</td><td class='n'>" + esc(typeof s.valor === "number" ? n1(s.valor) : s.valor) + "</td><td class='n'>" + s.horas7 + "</td><td class='n'>" + hora(s.ultimo) + "</td></tr>";
      }).join("") + "</tbody></table></div>";
  }

  function csv() {
    var cab = ["rede", "id", "codigo", "estacao", "municipio", "tipo", "situacao", "ultima_transmissao_bahia", "atraso_h", "pct24", "pct7", "pct30", "sinal", "bateria_v", "bateria_min48h_v", "bateria_min7_v", "chuva24_mm", "chuva7_mm", "chuva30_mm", "sensores_24h", "alertas"];
    var linhas = filtradas().map(function (e) {
      return [e.rede, e.id, e.cod, e.nome, e.municipio, e.tipo, situ(e).t, hora(e.ultima), e.atraso_h, e.pct24, e.pct7, e.pct30, e.sinal, e.volt, e.volt_min48, e.volt_min7, e.chuva24, e.chuva7, e.chuva30, (e.sensores || []).filter(function (x) { return x.agora; }).map(faixa).join(" | "), e.alertas.join(" | ")]
        .map(function (v) { v = v == null ? "" : typeof v === "number" ? String(v).replace(".", ",") : String(v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(";");
    });
    var b = new Blob(["﻿" + cab.join(";") + "\n" + linhas.join("\n")], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "rede_telemetrica_" + (D.gerado_em || "").slice(0, 10) + ".csv"; a.click();
  }

  function atualizaAgora() {
    var b = RAIZ.querySelector("#it-atu"); b.disabled = true; b.textContent = "Pedido enviado…";
    fetch(DISPARO, { method: "POST", mode: "no-cors", body: "telemetria" }).then(function () {
      b.textContent = "Atualizando (uns 5 min)…";
      var t0 = D.gerado_em, n = 0;
      var iv = setInterval(function () {
        n++; carrega().then(function (j) { if (j.gerado_em !== t0 || n > 20) { clearInterval(iv); D = j; monta(); } });
      }, 30000);
    }).catch(function () { b.disabled = false; b.textContent = "Atualizar agora"; alert("Não foi possível pedir a atualização agora. Tente de novo em alguns minutos."); });
  }

  RAIZ.innerHTML = "<p class='it-sub'>Carregando o desempenho da rede…</p>";
  function ciclo() { return carrega().then(function (j) { D = j; monta(); }); }
  ciclo().catch(function (e) {
    RAIZ.innerHTML = "<div class='it-aviso'>Não foi possível carregar os dados da rede telemétrica agora. Tente de novo em alguns minutos." +
      "<br><small class='it-cod'>Detalhe técnico: " + esc(e.message || e) + "</small></div>";
  });
  setInterval(function () { if (!document.hidden) ciclo().catch(function () { /* mantém o que está na tela */ }); }, 60 * 60 * 1000);   // o robô roda de hora em hora (~:57)
})();
