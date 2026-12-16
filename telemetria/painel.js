/* INEMA · Uso interno — Desempenho da rede telemétrica (PCDs GOES e celulares).
   Monta o painel dentro de #inema-telemetria (aberto pela área "Uso interno", interno/interno.js).
   Dados: telemetria/status.json no ramo dados-telemetria (robô telemetria/gerar_telemetria.py).
   Teste local: window.INEMA_TELEM_DADOS = URL do status.json. Botão "Atualizar agora": window.INEMA_TELEM_DISPARO
   (URL do Apps Script que dispara o robô; sem ela o botão não aparece). */
(function () {
  "use strict";
  var RAIZ = document.getElementById("inema-telemetria");
  if (!RAIZ) return;
  var REPO = "aldirioalmeida-cpu/previsao-municipios-ba", CDN = "https://cdn.jsdelivr.net/gh/" + REPO;
  var DISPARO = window.INEMA_TELEM_DISPARO || "";

  var CSS =
    "#inema-telemetria{--az:#0b4f8a;--tx:#17212b;--tx2:#52606d;--ln:#dde3ea;--fd:#f4f7fa;--ok:#2e7d32;--av:#8a5a00;--al:#b3261e;font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:var(--tx);font-size:15px;line-height:1.45;margin:14px 0 0}" +
    "#inema-telemetria *{box-sizing:border-box}#inema-telemetria :focus-visible{outline:3px solid #0b4f8a!important;outline-offset:2px}" +
    "#inema-telemetria h3{margin:0;color:var(--az);font-size:1.2em}" +
    "#inema-telemetria .it-top{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:8px 16px;margin:0 0 12px}" +
    "#inema-telemetria .it-sub{font-size:.86em;color:var(--tx2)}" +
    "#inema-telemetria .it-btn{font:inherit;font-size:.9em;cursor:pointer;border:1px solid #9aa7b4;background:#fff;color:var(--tx);border-radius:10px;padding:6px 12px;min-height:38px}" +
    "#inema-telemetria .it-btn.pri{background:var(--az);border-color:var(--az);color:#fff}#inema-telemetria .it-btn:disabled{opacity:.6;cursor:wait}" +
    "#inema-telemetria .it-aviso{background:#fff7e0;border:1px solid #e9cf86;border-left:5px solid #c58a00;border-radius:8px;padding:8px 12px;margin:0 0 10px;font-size:.9em}" +
    "#inema-telemetria .it-kpis{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px;margin:0 0 12px}" +
    "#inema-telemetria .it-kpi{font:inherit;text-align:left;cursor:pointer;background:#fff;border:1px solid var(--ln);border-left:6px solid var(--c);border-radius:12px;padding:8px 10px;color:var(--tx)}" +
    "#inema-telemetria .it-kpi[aria-pressed=true]{background:#e8f1fb;border-color:var(--az)}" +
    "#inema-telemetria .it-kpi b{display:block;font-size:1.45em;line-height:1.1;font-variant-numeric:tabular-nums}#inema-telemetria .it-kpi span{font-size:.8em;color:var(--tx2)}#inema-telemetria .it-kpi small{font-size:.62em;font-weight:600;color:var(--tx2)}" +
    "#inema-telemetria .it-fil{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;margin:0 0 8px;font-size:.9em}" +
    "#inema-telemetria .it-fil select,#inema-telemetria .it-fil input[type=search]{font:inherit;border:1px solid #9aa7b4;border-radius:8px;padding:5px 8px;min-height:36px}" +
    "#inema-telemetria .it-tab{overflow:auto;border:1px solid var(--ln);border-radius:12px;max-height:70vh}" +
    "#inema-telemetria table{border-collapse:collapse;width:100%;font-size:.86em}" +
    "#inema-telemetria th{position:sticky;top:0;background:var(--fd);text-align:left;font-weight:600;padding:7px 8px;border-bottom:1px solid var(--ln);white-space:nowrap;cursor:pointer;z-index:1}" +
    "#inema-telemetria th[aria-sort=ascending]::after{content:' ▲'}#inema-telemetria th[aria-sort=descending]::after{content:' ▼'}" +
    "#inema-telemetria td{padding:6px 8px;border-bottom:1px solid #edf0f3;vertical-align:top}#inema-telemetria td.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}" +
    "#inema-telemetria tbody tr{cursor:pointer}#inema-telemetria tbody tr:hover{background:#f6f9fc}#inema-telemetria tr.sel{background:#e8f1fb}" +
    "#inema-telemetria .it-st{display:inline-flex;align-items:center;gap:5px;font-weight:600;white-space:nowrap}#inema-telemetria .it-st i{font-style:normal;display:inline-grid;place-items:center;width:18px;height:18px;border-radius:50%;color:#fff;font-size:11px}" +
    "#inema-telemetria .p-ok{color:var(--ok)}#inema-telemetria .p-av{color:var(--av)}#inema-telemetria .p-al{color:var(--al)}" +
    "#inema-telemetria .it-al{font-size:.85em;color:var(--al)}#inema-telemetria .it-cod{color:var(--tx2);font-size:.88em}" +
    "#inema-telemetria .it-det{border:1px solid var(--ln);border-radius:12px;padding:12px 14px;margin:12px 0 0;background:#fff}" +
    "#inema-telemetria .it-graf{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-top:8px}" +
    "#inema-telemetria .it-graf h4{margin:0 0 4px;font-size:.88em;color:var(--tx2);font-weight:600}#inema-telemetria svg{width:100%;height:auto;display:block}" +
    "#inema-telemetria .it-nota{font-size:.82em;color:var(--tx2);margin:10px 0 0}" +
    "@media (max-width:900px){#inema-telemetria .it-kpis{grid-template-columns:repeat(3,minmax(0,1fr))}#inema-telemetria .it-graf{grid-template-columns:1fr}}" +
    "@media (max-width:520px){#inema-telemetria .it-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}}";
  var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function n0(v) { return v == null ? "–" : Math.round(v).toLocaleString("pt-BR"); }
  function n1(v) { return v == null ? "–" : (+v).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
  function hora(iso) {
    if (!iso) return "–";
    var d = new Date(new Date(iso).getTime() - 3 * 36e5);
    return ("0" + d.getUTCDate()).slice(-2) + "/" + ("0" + (d.getUTCMonth() + 1)).slice(-2) + " " + ("0" + d.getUTCHours()).slice(-2) + "h";
  }
  function ha(h) { return h == null ? "" : h < 1 ? "há menos de 1 h" : h < 48 ? "há " + Math.round(h) + " h" : "há " + Math.round(h / 24) + " dias"; }
  function json(u) { return fetch(u, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }); }
  function carrega() {
    if (window.INEMA_TELEM_DADOS) return json(window.INEMA_TELEM_DADOS + (window.INEMA_TELEM_DADOS.indexOf("?") < 0 ? "?t=" : "&t=") + Date.now());
    if (window.INEMA && INEMA.dados) return INEMA.dados("dados-telemetria", "telemetria/status.json");
    return json(CDN + "@dados-telemetria/info.json").then(function (i) { return json(CDN + "@" + i.commit + "/telemetria/status.json"); });
  }

  // situação de cada estação: ok / atenção / alerta, com ícone e texto (nunca só a cor)
  function situ(e) {
    if (!e.ultima || e.atraso_h > 24) return { k: "al", t: e.ultima ? "Sem transmissão" : "Sem dados", i: "×" };
    if (e.atraso_h > 3 * e.intervalo_h) return { k: "av", t: "Atrasada", i: "!" };
    if (e.alertas.length) return { k: "av", t: "Atenção", i: "!" };
    return { k: "ok", t: "No ar", i: "✓" };
  }
  var COR = { ok: "#2e7d32", av: "#c58a00", al: "#b3261e" };
  function pctCls(p) { return p >= 90 ? "p-ok" : p >= 80 ? "p-av" : "p-al"; }

  function BAIXA() { return (D && D.limites && D.limites.bateria_baixa_v) || 11.8; }
  function faixa(s) {   // texto curto do problema de um sensor: "Temperatura interna: 78,4 °C (acima de 65)"
    var fx = ((D.limites && D.limites.faixas) || {})[s.tipo] || null;
    if (s.motivo === "nan") return s.sensor + ": sem leitura (" + s.valor + ")";
    return s.sensor + ": " + n1(s.valor) + (fx ? " " + fx.un + (s.motivo === "alto" ? " (acima de " + fx.max + ")" : " (abaixo de " + fx.min + ")") : (s.motivo === "alto" ? " (alto)" : " (baixo)"));
  }
  var D, S = { rede: "", tipo: "", busca: "", kpi: "", ord: "atraso_h", dir: -1, sel: null };
  var KPIS = [
    { id: "", nome: "Estações", c: "#0b4f8a", f: function () { return true; } },
    { id: "ar", nome: "No ar (transmitindo em dia)", c: COR.ok, f: function (e) { return e.ultima && e.atraso_h <= 3 * e.intervalo_h; } },
    { id: "sem", nome: "Atrasadas ou sem transmissão", c: COR.al, f: function (e) { return !e.ultima || e.atraso_h > 3 * e.intervalo_h; } },
    { id: "pct", nome: "Menos de 80% em 7 dias", c: COR.av, f: function (e) { return e.ultima && e.pct7 < 80; } },
    { id: "bat", nome: "Bateria baixa", c: COR.av, f: function (e) { return (e.volt != null && e.volt < BAIXA()) || (e.volt_min48 != null && e.volt_min48 < BAIXA()); } },
    { id: "sen", nome: "Sensor sem leitura ou fora do padrão", c: COR.av, f: function (e) { return e.n_sensor > 0; } }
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
      var x = a[S.ord], y = b[S.ord];
      if (S.ord === "atraso_h") { x = x == null ? 1e9 : x; y = y == null ? 1e9 : y; }
      if (x == null) return 1; if (y == null) return -1;
      return (typeof x === "string" ? x.localeCompare(y, "pt-BR") : x - y) * S.dir;
    });
  }

  var COLS = [
    ["nome", "Estação"], ["tipo", "Rede / tipo"], ["atraso_h", "Última transmissão"], ["pct24", "24 h"], ["pct7", "7 dias"], ["pct30", "30 dias"],
    ["sinal", "Sinal"], ["volt", "Bateria (V)"], ["chuva24", "Chuva 24 h"], ["chuva7", "7 dias"], ["chuva30", "30 dias"], ["n_sensor", "Sensores"]
  ];

  function monta() {
    var redes = { goes: "GOES (satélite)", celular: "Celular (FTP)" };
    var tipos = D.estacoes.map(function (e) { return e.tipo; }).filter(function (t, i, a) { return t && a.indexOf(t) === i; }).sort();
    var av = "";
    Object.keys(D.erros || {}).forEach(function (k) { av += "<div class='it-aviso'><b>" + (k === "goes" ? "PCDs GOES" : "PCDs celulares") + ":</b> " + esc(D.erros[k]) + "</div>"; });
    if (D.teste) av = "<div class='it-aviso'><b>Dados de teste</b> (simulados) — só para conferir o painel.</div>" + av;
    RAIZ.innerHTML =
      "<div class='it-top'><div><h3>Desempenho da rede telemétrica</h3><div class='it-sub'>Atualizado em " + esc(hora(D.gerado_em)) +
      " (hora da Bahia) · " + D.estacoes.length + " PCDs · atualiza de hora em hora</div></div>" +
      "<div style='display:flex;gap:8px;flex-wrap:wrap'>" + (DISPARO ? "<button type='button' class='it-btn pri' id='it-atu'>Atualizar agora</button>" : "") +
      "<button type='button' class='it-btn' id='it-csv'>Baixar tabela (CSV)</button></div></div>" + av +
      "<div class='it-kpis' role='group' aria-label='Resumo (clique para filtrar)' id='it-kpis'></div>" +
      "<div class='it-fil'><label>Rede <select id='it-rede'><option value=''>Todas</option>" + Object.keys(redes).map(function (k) { return "<option value='" + k + "'>" + redes[k] + "</option>"; }).join("") + "</select></label>" +
      "<label>Tipo <select id='it-tipo'><option value=''>Todos</option>" + tipos.map(function (t) { return "<option>" + esc(t) + "</option>"; }).join("") + "</select></label>" +
      "<label>Buscar <input type='search' id='it-busca' placeholder='estação, município ou código'></label><span class='it-sub' id='it-cont'></span></div>" +
      "<div class='it-tab'><table><thead><tr>" + COLS.map(function (c) { return "<th scope='col' data-c='" + c[0] + "' tabindex='0'>" + c[1] + "</th>"; }).join("") + "</tr></thead><tbody id='it-corpo'></tbody></table></div>" +
      "<div id='it-det'></div>" +
      "<p class='it-nota'>Transmissões: % das horas (ou do intervalo da PCD, quando ela transmite de 3 em 3 h, por exemplo) com ao menos uma mensagem boa. " +
      "Sinal: força do sinal GOES (dBm) da última mensagem. Bateria baixa: abaixo de " + n1(BAIXA()) + " V agora ou em algum momento nas últimas 48 h (na coluna Bateria: em destaque a última medição; embaixo, “mín. 48 h”, a menor tensão das últimas 48 h). " +
      "Sensores (últimas 24 h): <b>sem leitura</b> quando o valor vem NaN, -9999 ou vazio; <b>fora do padrão</b> quando sai da faixa aceita — " + faixas() +
      ". Chuva: soma das leituras da própria estação (mm), sem comparação com satélite. Faixas conferidas nas meteorológicas Hobeco e Campbell, pluviométricas Campbell e celulares; nos demais formatos só NaN. As faixas ficam em telemetria/limites.json.</p>";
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
    Array.prototype.forEach.call(RAIZ.querySelectorAll("th[data-c]"), function (th) {
      var f = function () { var c = th.getAttribute("data-c"); if (S.ord === c) S.dir = -S.dir; else { S.ord = c; S.dir = /^(nome|tipo)$/.test(c) ? 1 : -1; } tabela(); };
      th.onclick = f; th.onkeydown = function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); f(); } };
    });
    $("it-rede").value = S.rede; $("it-tipo").value = S.tipo; $("it-busca").value = S.busca;
    tabela();
  }

  function faixas() {
    var L = (D.limites && D.limites.faixas) || {};
    return Object.keys(L).map(function (k) { return esc(L[k].nome) + " " + L[k].min + " a " + L[k].max + " " + esc(L[k].un); }).join("; ");
  }

  function tabela() {
    var k = RAIZ.querySelector("#it-kpis");
    var B = base();
    k.innerHTML = KPIS.map(function (x) {
      var n = B.filter(x.f).length, pc = B.length ? Math.round(100 * n / B.length) : 0;
      return "<button type='button' class='it-kpi' style='--c:" + x.c + "' data-k='" + x.id + "' aria-pressed='" + (S.kpi === x.id) + "'><b>" + n +
        (x.id ? " <small>" + pc + "%</small>" : "") + "</b><span>" + x.nome + "</span></button>";
    }).join("");
    Array.prototype.forEach.call(k.querySelectorAll("[data-k]"), function (b) { b.onclick = function () { S.kpi = b.getAttribute("data-k"); tabela(); }; });
    var L = filtradas();
    RAIZ.querySelector("#it-cont").textContent = L.length + " de " + D.estacoes.length + " estações";
    Array.prototype.forEach.call(RAIZ.querySelectorAll("th[data-c]"), function (th) {
      th.setAttribute("aria-sort", th.getAttribute("data-c") === S.ord ? (S.dir > 0 ? "ascending" : "descending") : "none");
    });
    RAIZ.querySelector("#it-corpo").innerHTML = L.map(function (e) {
      var s = situ(e), ag = (e.sensores || []).filter(function (x) { return x.agora; });
      return "<tr data-id='" + esc(e.id) + "'" + (S.sel === e.id ? " class='sel'" : "") + ">" +
        "<td><b>" + esc(e.nome) + "</b><br><span class='it-cod'>" + esc(e.municipio) + " · " + esc(e.cod || e.id) + "</span>" +
        (e.alertas.length ? "<br><span class='it-al'>" + e.alertas.map(esc).join(" · ") + "</span>" : "") + "</td>" +
        "<td>" + (e.rede === "goes" ? "GOES" : "Celular") + "<br><span class='it-cod'>" + esc(e.tipo || "") + "</span></td>" +
        "<td><span class='it-st p-" + s.k + "'><i style='background:" + COR[s.k] + "' aria-hidden='true'>" + s.i + "</i>" + s.t + "</span><br><span class='it-cod'>" + hora(e.ultima) + " " + ha(e.atraso_h) + "</span></td>" +
        ["pct24", "pct7", "pct30"].map(function (c) { return "<td class='n " + (e.ultima ? pctCls(e[c]) : "") + "'>" + (e.ultima ? e[c] + "%" : "–") + "</td>"; }).join("") +
        "<td class='n'>" + (e.sinal == null ? "–" : e.sinal + " dBm") + "</td>" +
        "<td class='n'><span" + (e.volt != null && e.volt < BAIXA() ? " class='p-al'" : "") + " title='Última medição'><b>" + n1(e.volt) + "</b></span>" +
        (e.volt_min48 != null ? "<br><span class='" + (e.volt_min48 < BAIXA() ? "p-al" : "it-cod") + "' title='Menor tensão nas últimas 48 h'>mín. 48 h: " + n1(e.volt_min48) + "</span>" : "") + "</td>" +
        ["chuva24", "chuva7", "chuva30"].map(function (c) { return "<td class='n'>" + (e.mede_chuva ? n1(e[c]) : "<span class='it-cod'>não mede</span>") + "</td>"; }).join("") +
        "<td>" + (ag.length ? "<span class='p-al'>" + ag.map(function (x) { return esc(faixa(x)); }).join("<br>") + "</span>" : (e.ultima ? "<span class='p-ok'>ok</span>" : "–")) + "</td></tr>";
    }).join("") || "<tr><td colspan='12'>Nenhuma estação com esses filtros.</td></tr>";
    Array.prototype.forEach.call(RAIZ.querySelectorAll("#it-corpo tr[data-id]"), function (tr) {
      tr.onclick = function () { S.sel = tr.getAttribute("data-id"); tabela(); detalhe(); };
    });
  }

  // barras simples (30 dias) com rótulo de leitura em cada barra (title)
  function barras(vals, max, cor, un, dias, linha) {
    var W = 300, H = 90, n = vals.length, bw = W / n, m = max || Math.max.apply(null, vals.map(function (v) { return v || 0; }).concat([1]));
    var s = "<svg viewBox='0 0 " + W + " " + (H + 16) + "' role='img'><line x1='0' x2='" + W + "' y1='" + H + "' y2='" + H + "' stroke='#c3ccd5'/>";
    if (linha != null) { var yl = H - H * linha / m; s += "<line x1='0' x2='" + W + "' y1='" + yl + "' y2='" + yl + "' stroke='#b3261e' stroke-dasharray='4 3'/>"; }
    vals.forEach(function (v, i) {
      var h = v == null ? 0 : Math.max(1, H * Math.min(v, m) / m);
      s += "<rect x='" + (i * bw + 1) + "' y='" + (H - h) + "' width='" + Math.max(1, bw - 2) + "' height='" + h + "' rx='2' fill='" + (v == null ? "#e3e8ee" : cor) + "'><title>" + dias[i].slice(8, 10) + "/" + dias[i].slice(5, 7) + ": " + (v == null ? "sem dado" : n1(v) + un) + "</title></rect>";
    });
    s += "<text x='0' y='" + (H + 13) + "' font-size='10' fill='#52606d'>" + dias[0].slice(8, 10) + "/" + dias[0].slice(5, 7) + "</text><text x='" + W + "' y='" + (H + 13) + "' font-size='10' fill='#52606d' text-anchor='end'>" + dias[n - 1].slice(8, 10) + "/" + dias[n - 1].slice(5, 7) + "</text></svg>";
    return s;
  }
  function detalhe() {
    var e = D.estacoes.filter(function (x) { return x.id === S.sel; })[0], box = RAIZ.querySelector("#it-det");
    if (!e) { box.innerHTML = ""; return; }
    var vs = e.serie.volt.filter(function (v) { return v != null; });
    box.innerHTML = "<div class='it-det'><h3>" + esc(e.nome) + " <span class='it-cod'>· " + esc(e.municipio) + " · " + esc(e.cod || "") + " · " + esc(e.id) + "</span></h3>" +
      "<div class='it-sub'>" + esc(e.tipo || "") + " · transmite de " + e.intervalo_h + " em " + e.intervalo_h + " h · mensagens com erro em 7 dias: " + e.ruins7 +
"</div>" +
      "<div class='it-graf'><div><h4>Transmissões por dia (%)</h4>" + barras(e.serie.tx, 100, "#0b4f8a", "%", D.dias, 80) + "</div>" +
      "<div><h4>Horas com sensor sem leitura ou fora do padrão</h4>" + barras(e.serie.sensor, null, "#c58a00", " h", D.dias) + "</div>" +
      "<div><h4>Bateria: menor tensão do dia (V)</h4>" + (vs.length ? barras(e.serie.volt.map(function (v) { return v == null ? null : Math.max(0, v - 10); }), Math.max.apply(null, vs) - 10 + 0.3, "#5f6b7a", " V acima de 10 V", D.dias, BAIXA() - 10) : "<p class='it-cod'>Sem leitura de tensão.</p>") + "</div></div>" + sensoresTab(e) + "</div>";
    box.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  function sensoresTab(e) {
    var L = e.sensores || [];
    if (!L.length) return "<p class='it-nota'>Nenhum sensor sem leitura ou fora do padrão nos últimos 7 dias.</p>";
    return "<h4 style='margin:12px 0 4px;font-size:.88em;color:#52606d'>Sensores com problema nos últimos 7 dias</h4><div class='it-tab'><table><thead><tr><th>Sensor</th><th>Problema</th><th>Último valor</th><th>Horas em 7 dias</th><th>Última vez</th></tr></thead><tbody>" +
      L.map(function (s) {
        return "<tr><td>" + esc(s.sensor) + "</td><td class='" + (s.agora ? "p-al" : "it-cod") + "'>" + (s.motivo === "nan" ? "sem leitura" : s.motivo === "alto" ? "acima da faixa" : "abaixo da faixa") + (s.agora ? "" : " (já normalizou)") + "</td><td class='n'>" + esc(typeof s.valor === "number" ? n1(s.valor) : s.valor) + "</td><td class='n'>" + s.horas7 + "</td><td class='n'>" + hora(s.ultimo) + "</td></tr>";
      }).join("") + "</tbody></table></div>";
  }

  function csv() {
    var cab = ["rede", "id", "codigo", "estacao", "municipio", "tipo", "situacao", "ultima_transmissao_bahia", "atraso_h", "pct24", "pct7", "pct30", "sinal_dbm", "bateria_v", "bateria_min48h_v", "bateria_min7_v", "chuva24_mm", "chuva7_mm", "chuva30_mm", "sensores_24h", "alertas"];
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
        n++; carrega().then(function (j) { if (j.gerado_em !== t0 || n > 20) { clearInterval(iv); D = j; monta(); detalhe(); } });
      }, 30000);
    }).catch(function () { b.disabled = false; b.textContent = "Atualizar agora"; alert("Não foi possível pedir a atualização agora."); });
  }

  RAIZ.innerHTML = "<p class='it-sub'>Carregando o desempenho da rede…</p>";
  function ciclo() { return carrega().then(function (j) { D = j; monta(); detalhe(); }); }
  ciclo().catch(function (e) { RAIZ.innerHTML = "<div class='it-aviso'>Ainda não há dados da rede telemétrica (" + esc(e.message || e) + "). O robô precisa das credenciais do DDS e do FTP para a primeira rodada.</div>"; });
  setInterval(function () { if (!document.hidden) ciclo().catch(function () { /* mantém o que está na tela */ }); }, 60 * 60 * 1000);   // o robô roda de hora em hora (~:57)
})();
