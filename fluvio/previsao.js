/* INEMA · Rios da Bahia — modo "Previsão" (previsão hidrológica experimental).
   Carregado só quando o usuário escolhe "Previsão" em "Cor no mapa" ou abre a ficha de uma estação coberta
   (fluvio/painel.js, função prevCarrega). Não funciona sozinho: recebe do painel o contexto (estações, séries, estado).
   Fontes:
   - 1 a 3 dias: regressão montante->jusante calculada AQUI, no navegador, com as leituras horárias do próprio painel
     (fluvio/serie/<cod>.json) e os coeficientes estáticos de fluvio/previsao_config.json; acompanha a atualização horária.
   - 2 semanas e 16 a 30 dias: GloFAS (Open-Meteo), resumida pelo robô diário fluvio/gerar_previsao.py no ramo
     dados-previsao-rios (previsao.json): só a direção (a posição na climatologia está suspensa, ver comClasse); nunca vazão nem cota.
   - placar dos últimos 90 dias: previsões gravadas pelo robô e conferidas com o que foi medido.
   Regras: faixa sempre (nível A em cm, P10–P90 e P25–P75; nível B só tendência hachurada, sem linha central e sem cm);
   sem previsão se a última leitura tiver mais de 6 h; rodada da GloFAS com aviso até 72 h e oculta depois. */
(function () {
  "use strict";
  var SRC = (document.currentScript && document.currentScript.src) || "";
  window.INEMA_RIOS_PREV = function (ctx) {
    var BASEJS = SRC ? SRC.replace(/[^\/]*([?#].*)?$/, "") : ctx.CDN + "@main/fluvio/";
    var CFG_URL = window.INEMA_RIOS_PREV_CONFIG || (BASEJS + "previsao_config.json");
    var RAMO = "dados-previsao-rios";
    var CFG = null, DAD = null, REG = {}, HZ = 3;
    var esc = ctx.esc, nb = ctx.nb, S = ctx.S;
    var AZ = "#0b4f8a", COR = { sobe: "#1f6fb2", estavel: "#5e8c4a", desce: "#c8541c", ref: "#7030a0" };   // azul: mais água; laranja: secando
    var SETA = { sobe: "↑", estavel: "→", desce: "↓", ref: "!" };
    var NOME = { sobe: "Subida provável", estavel: "Estável", desce: "Descida provável", ref: "Faixa alcança cota de inundação" };
    var CLS = { muito_abaixo: "muito abaixo do normal", abaixo: "abaixo do normal", normal: "dentro do normal", acima: "acima do normal", muito_acima: "muito acima do normal" };
    // a climatologia de referência (previsao_clima.json) é da versão 4 da GloFAS e a previsão passou à versão nova por volta de
    // 10/12/2026: comparar as duas dá classe errada. Só volta com glofas_classe: true em previsao_config.json (referência refeita).
    function comClasse() { return CFG.regras.glofas_classe === true; }
    var AVISO = "Previsão experimental, não substitui os avisos da Sala de Situação, ANA, ONS e operadores.";

    // ---------------------------------------------------------------- estilos (só deste módulo)
    var css = document.createElement("style");
    css.textContent =
      "#inema-rios .ir-pvselo{display:inline-flex;align-items:center;gap:5px;margin:0 0 0 6px;padding:2px 9px;border-radius:999px;font-size:.78em;font-weight:600;color:" + AZ + ";background:#e8f1fa;border:1.5px solid " + AZ + ";vertical-align:middle}" +
      "#inema-rios .ir-pvselo.ind{border-style:dashed}#inema-rios .ir-pvselo span{letter-spacing:1px;font-size:.9em}" +
      "#inema-rios .ir-pv{border:1px solid #c9d7e6;border-radius:12px;padding:10px 12px;background:#fbfdff;margin:8px 0}" +
      "#inema-rios .ir-pv h4{margin:0 0 2px;color:" + AZ + ";font-size:1em}#inema-rios .ir-pv p{margin:5px 0;font-size:.9em}" +
      "#inema-rios .ir-pv .ir-pvav{background:#fff;border-left:4px solid " + AZ + ";padding:6px 8px;font-size:.8em;color:#3e4a56}" +
      "#inema-rios .ir-pv .ir-pvold{background:#fff6dd;border:1px solid #e3c46b;border-radius:8px;padding:5px 8px;font-size:.82em;color:#5c4400}" +
      "#inema-rios .ir-pv figure{margin:6px 0}#inema-rios .ir-pv svg{display:block;width:100%;height:auto}#inema-rios .ir-pv figcaption{font-size:.78em;color:#52606d}" +
      "#inema-rios .ir-pv details{font-size:.82em;color:#3e4a56;margin:6px 0}#inema-rios .ir-pv summary{cursor:pointer;font-weight:700;color:" + AZ + ";min-height:28px}" +
      "#inema-rios .ir-pvl{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin:8px 0;padding:8px 10px;border:1px solid #c9d7e6;border-radius:10px;background:#fbfdff;font-size:.88em}" +
      "#inema-rios .ir-pvt{display:grid;grid-template-columns:auto 1fr;gap:3px 10px;margin:6px 0;font-size:.88em}#inema-rios .ir-pvt b{white-space:nowrap}" +
      "#inema-rios #ir-phz[hidden],#inema-rios #ir-phzl[hidden]{display:none}" +
      "#inema-rios .ir-sits .ir-pvmsg{grid-column:1/-1;margin:0;color:#52606d;font-size:.9em}";
    document.head.appendChild(css);

    // ---------------------------------------------------------------- utilidades
    function dm(ms) { var d = new Date(ms - 108e5).toISOString(); return d.slice(8, 10) + "/" + d.slice(5, 7); }
    function dmh(ms) { var d = new Date(ms - 108e5).toISOString(); return d.slice(8, 10) + "/" + d.slice(5, 7) + " " + d.slice(11, 16); }
    function rodadaBR(r) { return r ? r.slice(8, 10) + "/" + r.slice(5, 7) : "–"; }
    function cmT(v) { return nb(Math.round(v), 0) + " cm"; }
    function cfgE(c) { return CFG && CFG.estacoes[c]; }
    function refCota(c) {   // primeira cota de inundação definida (atenção; nas estações do São Francisco, alerta)
      var r = ctx.REF()[c] || {};
      return r.atencao != null ? ["atenção", r.atencao] : r.alerta != null ? ["alerta", r.alerta] : null;
    }
    function idadeGlofas() { return DAD && DAD.gerado_em ? (Date.now() - Date.parse(DAD.gerado_em)) / 36e5 : 1e9; }
    function glofasDe(c) {    // resumo da GloFAS da estação, se a rodada ainda vale (até 72 h)
      if (!DAD || idadeGlofas() > CFG.regras.rodada_oculta_h) return null;
      var x = DAD.estacoes && DAD.estacoes[c];
      return x && x.glofas || null;
    }
    function recente(e) { return e && e.cota != null && ctx.idadeH(e.t) <= CFG.regras.idade_max_leitura_h; }

    // ---------------------------------------------------------------- regressão (mesma conta de gerar_previsao.py)
    function media24(s, fim) {
      var t0 = ctx.ms(s.t0), p = s.passo_h || 1, c = s.cota || [];
      var i1 = Math.floor((fim - t0) / 36e5 / p + 1e-9), i0 = i1 - Math.round(24 / p) + 1, soma = 0, n = 0;
      for (var i = Math.max(0, i0); i <= Math.min(c.length - 1, i1); i++) if (c[i] != null) { soma += c[i]; n++; }
      return n >= 12 / p ? soma / n : null;
    }
    function ultima(s) { var c = s && s.cota || []; for (var i = c.length - 1; i >= 0; i--) if (c[i] != null) return ctx.ms(s.t0) + i * (s.passo_h || 1) * 36e5; return null; }
    function faixaQ(fx, p) { var i = 0; while (i < 3 && Math.abs(p) >= fx.lim[i]) i++; return fx.q[i]; }
    function regressao(c, ser) {
      var r = cfgE(c).reg, jus = ser[c], agora = Date.now(), lim = CFG.regras.idade_max_leitura_h * 36e5;
      var T = ultima(jus);
      if (T == null) return { motivo: "sem leituras na série" };
      if (agora - T > lim) return { motivo: "a última leitura tem mais de " + CFG.regras.idade_max_leitura_h + " h" };
      var D0 = media24(jus, T);
      if (D0 == null) return { motivo: "poucas leituras nas últimas 24 h" };
      var out = { T: T, d0: D0, h: {} }, falta = null;
      Object.keys(r.h).forEach(function (hs) {
        var x = r.h[hs], H = +hs, mons = [r.mon].concat(x.afl ? [r.afl] : []), xs = [1], ok = true;
        mons.forEach(function (m, k) {
          if (!ok) return;
          var s = ser[m], u = ultima(s), L = x.L[k];
          if (u == null || agora - u > lim) { ok = false; falta = "a estação a montante está sem leitura recente"; return; }
          var a = media24(s, T - (L - H) * 864e5), b = media24(s, T - L * 864e5);
          if (a == null || b == null) { ok = false; falta = "a estação a montante tem falhas nos últimos dias"; return; }
          xs.push(a - b);
        });
        var Dh = ok ? media24(jus, T - H * 864e5) : null;
        if (Dh == null) return;
        xs.push(D0 - Dh);
        var p = 0; xs.forEach(function (v, k) { p += x.b[k] * v; });
        var q = faixaQ(x.faixa, p);
        out.h[hs] = { p: p, q: q.map(function (v) { return p + v; }), teste: x.teste };
      });
      return Object.keys(out.h).length ? out : { motivo: falta || "dados insuficientes" };
    }
    // São Francisco: a previsão do painel Onda do São Francisco (onda/gerar_onda.py) usa também as estações de Minas e erra menos;
    // quando ela está em dia, vale no lugar da regressão daqui, para as duas páginas dizerem o mesmo
    var ONDA = {};
    function onda() {
      if (!(window.INEMA && INEMA.dados)) return Promise.resolve();
      return INEMA.dados("dados-onda", "onda/onda.json").then(function (o) {
        o.est.forEach(function (e) {
          if (!e.prev || !cfgE(e.c) || !o.teste[e.c] || Date.now() - ctx.ms(e.prev.t) > (CFG.regras.idade_max_leitura_h + 2) * 36e5) return;
          var h = {}; e.prev.h.forEach(function (z) { if (z[0] <= 3) h[z[0]] = { p: z[1], q: [z[2], z[4], z[5], z[3]] }; });
          if (!Object.keys(h).length) return;
          REG[e.c] = { T: ctx.ms(e.prev.t), d0: e.prev.n0, h: h }; ONDA[e.c] = o.teste[e.c]; ONDA.desde = o.teste_desde;
          cfgE(e.c).nivel = "A"; delete cfgE(e.c).nota;
        });
      }).catch(function () { /* sem a onda: fica a regressão daqui */ });
    }
    function calcula() {
      var cods = {};
      Object.keys(CFG.estacoes).forEach(function (c) { var r = CFG.estacoes[c].reg; if (r) { cods[c] = 1; cods[r.mon] = 1; if (r.afl) cods[r.afl] = 1; } });
      var ser = {};
      return Promise.all(Object.keys(cods).map(function (c) { return ctx.serie(c).then(function (s) { ser[c] = s; }, function () { /* sem série */ }); })).then(function () {
        Object.keys(CFG.estacoes).forEach(function (c) { if (CFG.estacoes[c].reg) REG[c] = regressao(c, ser); });
      });
    }

    // ---------------------------------------------------------------- classe de cada estação no horizonte escolhido
    // prioridade nos 3 dias: regressão (1–3 dias) > anel "potencial de cheia/estiagem" do painel > tendência da GloFAS
    function classe(e, hz) {
      var c = e.c, ce = cfgE(c);
      if (!ce || ctx.DATA() || !recente(e)) return null;
      var g = glofasDe(c), h = hz || HZ;
      if (h === 3) {
        var r = REG[c];
        if (r && r.h) {
          var u = r.h["3"] || r.h["2"] || r.h["1"], k = u.p >= CFG.regras.limiar_tend_cm ? "sobe" : u.p <= -CFG.regras.limiar_tend_cm ? "desce" : "estavel";
          var rc = refCota(c), alc = false;
          if (ce.nivel === "A" && rc && e.cota < rc[1]) Object.keys(r.h).forEach(function (hs) { if (r.d0 + r.h[hs].q[3] >= rc[1]) alc = true; });
          return { k: alc ? "ref" : k, dir: k, fonte: "reg", nivel: ce.nivel };
        }
        if (e.pot && e.pot.tipo) return { k: e.pot.tipo === "cheia" ? "sobe" : "desce", dir: e.pot.tipo === "cheia" ? "sobe" : "desce", fonte: "pot", nivel: "B" };
        if (g && g.t3) return { k: g.t3, dir: g.t3, fonte: "glofas", nivel: "B" };
        return null;
      }
      var t = h === 15 ? g && g.t15 : g && g.t30;
      return t ? { k: t, dir: t, fonte: "glofas", nivel: h === 15 && ce.nivel === "A" && !ce.nota ? "A" : "B" } : null;
    }
    function hzTxt(h) { return h === 3 ? "próximos 3 dias" : h === 15 ? "próximas 2 semanas" : "16 a 30 dias"; }

    // ---------------------------------------------------------------- mapa, legenda, cartões, filtro e dica
    function estilo(e, marcada) {
      var x = classe(e);
      if (!x) return { radius: 3.5, weight: marcada ? 3 : 1, color: marcada ? AZ : "#8a96a3", fillColor: "#dfe5eb", fillOpacity: 1, dashArray: null };
      if (x.k === "ref") return { radius: 10, weight: 3, color: AZ, fillColor: COR.ref, fillOpacity: 1, dashArray: null };
      if (x.nivel === "A") return { radius: 9, weight: marcada ? 3.2 : 1.6, color: marcada ? AZ : "#17212b", fillColor: COR[x.k], fillOpacity: 1, dashArray: null };
      return { radius: 8, weight: 3, color: COR[x.k], fillColor: "#ffffff", fillOpacity: 1, dashArray: "4 3" };
    }
    function cor(e) { var x = classe(e); return x ? COR[x.k] : "#dfe5eb"; }
    function itens() {
      return (HZ === 3 ? [[COR.ref, "faixa alcança uma cota de inundação"]] : []).concat([[COR.sobe, "↑ subida provável"], [COR.estavel, "→ estável"], [COR.desce, "↓ descida provável"], ["#dfe5eb", "sem previsão para a estação"]]);
    }
    function titulo() { return "Previsão — " + hzTxt(HZ); }
    function legenda(min) {
      return "<button type='button' class='ir-leg-tg' aria-expanded='" + !min + "' title='" + (min ? "Mostrar a legenda" : "Recolher a legenda") + "'><b>" + titulo() + "</b><em>" + (min ? "▸" : "▾") + "</em></button><div class='ir-leg-c'>" +
        itens().map(function (x) { return "<i style='background:" + x[0] + "'></i>" + x[1]; }).join("<br>") +
        "<br><i style='background:#fff;border:2px dashed #52606d'></i>anel tracejado: indicativa<br>ponto cheio: confiável (" + (HZ === 3 ? "faixa em cm" : "GloFAS na calha do São Francisco") + ")" +
        "<br><span style='color:#52606d'>experimental · " + (HZ === 3 ? "regressão a partir das estações a montante" : "GloFAS/Copernicus EMS via Open-Meteo, CC BY 4.0") + "</span></div>";
    }
    function cartoes(box) {
      if (ctx.DATA()) { box.innerHTML = "<p class='ir-pvmsg'>A previsão vale só para a situação atual. Use o botão <b>Agora</b> em “Situação em”.</p>"; return; }
      var n = { ref: 0, sobe: 0, estavel: 0, desce: 0 }, com = 0;
      ctx.EST().forEach(function (e) { var x = classe(e); if (x) { n[x.k]++; com++; } });
      var ks = (HZ === 3 ? ["ref"] : []).concat(["sobe", "estavel", "desce"]);
      box.innerHTML = ks.map(function (k) {
        return "<button type='button' class='ir-sit' data-s='prev:" + k + "' aria-pressed='" + (S.sit === "prev:" + k) + "' style='--c:" + COR[k] + "'><b>" + n[k] + "</b><span>" + SETA[k] + " " + NOME[k] + " (" + hzTxt(HZ) + ")</span></button>";
      }).join("") +
        "<button type='button' class='ir-sit' data-s='prev:sem' aria-pressed='" + (S.sit === "prev:sem") + "' style='--c:#aeb8c2'><b>" + (ctx.EST().length - com) + "</b><span>Sem previsão para a estação (cobertura parcial: " + Object.keys(CFG.estacoes).length + " estações)</span></button>" +
        "<p class='ir-pvmsg'>" + esc(AVISO) + (DAD && DAD.rodada && glofasDe(Object.keys(CFG.estacoes)[0]) ? " GloFAS: rodada de " + rodadaBR(DAD.rodada) + (idadeGlofas() > CFG.regras.rodada_normal_h ? " (atrasada: o robô não atualizou)" : "") + "." : HZ !== 3 ? " Tendência da GloFAS indisponível no momento." : "") + "</p>";
      Array.prototype.forEach.call(box.querySelectorAll("button"), function (b) {
        b.onclick = function () { S.sit = S.sit === b.dataset.s ? "" : b.dataset.s; ctx.situacoes(); ctx.atualiza(true); var x = box.querySelector("[data-s='" + b.dataset.s + "']"); if (x) x.focus(); };
      });
    }
    function filtro(e, k) { var x = classe(e); return k === "sem" ? !x : !!x && x.k === k; }
    function dica(e) {
      var x = classe(e);
      return x ? "<br><b style='color:" + COR[x.k] + "'>" + SETA[x.k] + " " + NOME[x.k] + "</b> (" + hzTxt(HZ) + ", " + (x.fonte === "reg" ? "regressão" : x.fonte === "pot" ? "potencial" : "GloFAS") + ")" : (cfgE(e.c) ? "<br>Previsão: indisponível agora" : "");
    }

    // ---------------------------------------------------------------- controle "Horizonte" (só no modo Previsão)
    function controle() {
      if (ctx.RAIZ.querySelector("#ir-phz")) return;
      var cor = ctx.RAIZ.querySelector("#ir-cor"); if (!cor) return;
      cor.insertAdjacentHTML("afterend", "<span class='ir-lab' id='ir-phzl' hidden>Horizonte</span><span class='ir-seg' id='ir-phz' role='group' aria-label='Horizonte da previsão' hidden>" +
        [[3, "3 dias"], [15, "15 dias"], [30, "30 dias"]].map(function (h) { return "<button type='button' data-h='" + h[0] + "' aria-pressed='" + (HZ === h[0]) + "'>" + h[1] + "</button>"; }).join("") + "</span>");
      Array.prototype.forEach.call(ctx.RAIZ.querySelectorAll("#ir-phz button"), function (b) {
        b.onclick = function () {
          HZ = +b.dataset.h;
          Array.prototype.forEach.call(ctx.RAIZ.querySelectorAll("#ir-phz button"), function (x) { x.setAttribute("aria-pressed", String(x === b)); });
          if (S.sit === "prev:ref" && HZ !== 3) S.sit = "";
          ctx.situacoes(); ctx.pinta(); ctx.legenda(); ctx.atualiza();
        };
      });
    }
    function modo(on) { controle(); ["#ir-phz", "#ir-phzl"].forEach(function (s) { var x = ctx.RAIZ.querySelector(s); if (x) x.hidden = !on; }); }

    // ---------------------------------------------------------------- ficha
    function selo(ce) {
      return ce.nivel === "A" ? "<span class='ir-pvselo' title='Previsão confiável: faixa em centímetros testada com dados de 2017 a 2026'><span aria-hidden='true'>●●●</span>Previsão confiável</span>"
        : "<span class='ir-pvselo ind' title='Previsão indicativa: só a tendência, sem valores'><span aria-hidden='true'>●●○</span>Previsão indicativa</span>";
    }
    function frase3(e, ce) {   // texto dos próximos 3 dias, na mesma prioridade do mapa
      var r = REG[e.c], x = classe(e, 3);
      if (!recente(e)) return "Sem previsão: a última leitura da estação tem mais de " + CFG.regras.idade_max_leitura_h + " h.";
      if (!x) return "Sem previsão para os próximos 3 dias agora" + (r && r.motivo ? " (" + r.motivo + ")" : "") + ".";
      var verbo = { sobe: "deve subir", desce: "deve descer", estavel: "deve ficar estável" }[x.dir];
      if (x.fonte === "reg" && ce.nivel === "A") {
        var hs = Object.keys(r.h).sort(), u = r.h[hs[hs.length - 1]], alvo = r.T + (+hs[hs.length - 1]) * 864e5;
        var s = "O nível " + verbo + ". Em " + dm(alvo) + ", a média de 24 h deve ficar <b>entre " + cmT(r.d0 + u.q[0]) + " e " + cmT(r.d0 + u.q[3]) + "</b> (em 8 de cada 10 casos).";
        var rc = refCota(e.c);
        if (x.k === "ref") s += " O limite superior da faixa fica acima da cota de " + rc[0] + " (" + cmT(rc[1]) + ").";
        var re = (ctx.REF()[e.c] || {}).estiagem;
        if (re != null && e.cota >= re && r.d0 + u.q[0] < re) s += " O limite inferior da faixa fica abaixo da cota de estiagem (" + cmT(re) + ").";
        return s;
      }
      if (x.fonte === "reg") return "Tendência de " + { sobe: "subida", desce: "descida", estavel: "estabilidade" }[x.dir] + " do nível (indicativa: veja só a direção, não os valores).";
      if (x.fonte === "pot") return (e.pot.tipo === "cheia" ? "Potencial de cheia" : "Potencial de estiagem") + ": " + esc(e.pot.motivo) + ".";
      return "Vazão do modelo GloFAS " + { sobe: "subindo", desce: "descendo", estavel: "estável" }[x.dir] + " (indicativo).";
    }
    function blocoGlofas(c) {
      var g = glofasDe(c), ce = cfgE(c);
      if (!ce.glofas) return "";
      if (!g) return "<p><b>Próximas semanas:</b> tendência da GloFAS indisponível no momento.</p>";
      var t = { sobe: "subida", desce: "descida", estavel: "estabilidade" };
      if (!comClasse()) return "<div class='ir-pvt'>" +
        (g.t15 ? "<b>2 semanas</b><span>" + SETA[g.t15] + " tendência de " + t[g.t15] + (ce.nivel === "A" ? "" : " (indicativo)") + "</span>" : "") +
        (g.t30 ? "<b>16 a 30 dias</b><span>" + SETA[g.t30] + " " + t[g.t30] + " (só a direção; confiança baixa)</span>" : "") + "</div>" +
        "<p class='ir-nota'>A comparação com o normal da época está suspensa: o modelo GloFAS mudou de versão em dezembro de 2026 e a referência antiga não serve para a nova.</p>";
      return "<div class='ir-pvt'><b>Agora</b><span>vazão do modelo " + CLS[g.classe] + " para a época" + (g.pct != null ? " (percentil " + g.pct + " da climatologia do modelo)" : "") + "</span>" +
        (g.t15 ? "<b>2 semanas</b><span>" + SETA[g.t15] + " tendência de " + t[g.t15] + (g.classe15 && g.classe15 !== g.classe ? (g.classe15 === "normal" ? ", voltando ao normal" : ", chegando a " + CLS[g.classe15]) : ", seguindo " + CLS[g.classe]) + (ce.nivel === "A" ? "" : " (indicativo)") + "</span>" : "") +
        (g.t30 ? "<b>16 a 30 dias</b><span>" + SETA[g.t30] + (g.t30_sazonal ? " " + t[g.t30] + " típica da época" : " " + t[g.t30]) + " (só a direção; confiança baixa)</span>" : "") + "</div>";
    }
    function emDez(p) { return p >= 100 ? 10 : Math.min(9, Math.round(p / 10)); }   // "N de cada 10" sem arredondar 96% para 10
    function placar(c, nivel) {
      var p = DAD && DAD.placar && DAD.placar[c], ce = cfgE(c), r = ce.reg, out = [];
      if (ONDA[c]) {
        var to = ONDA[c]["3"] || ONDA[c]["1"];
        out.push("<p>Teste de " + ONDA.desde.split("-").reverse().join("/") + " até hoje, com dados que não entraram no ajuste: em " + (ONDA[c]["3"] ? "3 dias" : "1 dia") + ", erro médio de " + nb(to.erro, 1) + " cm, contra " + nb(to.repetir, 1) + " cm repetindo o nível atual; o nível medido ficou dentro da faixa clara em " + emDez(to.cob80) + " de cada 10 casos.</p>" +
          "<p>1 a 3 dias: pelas mudanças já medidas rio acima, de São Romão (MG) até aqui. Veja até 8 dias na página <a href='/inema/tempo-e-clima/onda-do-sao-francisco'>Onda do São Francisco</a>.</p>");
      } else if (r) {
        var te = r.h["3"] ? r.h["3"].teste : r.h["1"].teste;
        out.push("<p>" + (nivel === "A" ? "Teste com os dados de " + te.periodo.slice(0, 4) + " a " + te.periodo.slice(13, 17) + " (anos que não entraram no ajuste): em 3 dias, erro médio de " + nb(te.mae, 1) + " cm, contra " + nb(te.mae_persist, 1) + " cm repetindo o nível atual; o nível medido ficou dentro da faixa clara em " + emDez(te.cob80) + " de cada 10 casos."
          : "Teste com os dados de " + te.periodo.slice(0, 4) + " a " + te.periodo.slice(13, 17) + ": a direção da tendência de 3 dias acertou em " + emDez(te.acerto_dir) + " de cada 10 casos; o nível ficou dentro da faixa em " + emDez(te.cob80) + " de cada 10.") + "</p>");
        var k = p && (p["3"] || p["1"]);
        if (k && k.n >= 10) out.push("<p>Últimos " + (DAD.dias_placar || 90) + " dias (" + k.n + " previsões de " + (p["3"] ? 3 : 1) + " dia" + (p["3"] ? "s" : "") + " conferidas): " +
          (nivel === "A" ? "erro médio de " + nb(k.mae, 1) + " cm (repetindo o nível atual: " + nb(k.mae_persist, 1) + " cm); " : "") + "dentro da faixa" + (nivel === "A" ? " clara" : "") + " em " + emDez(k.cob80) + " de cada 10 casos.</p>");
        else out.push("<p>Placar dos últimos 90 dias em formação" + (k ? " (" + k.n + " previsões conferidas)" : "") + ".</p>");
        out.push("<p>1 a 3 dias: regressão a partir da estação a montante (" + esc(nomeDe(r.mon)) + (r.afl ? " e, em 3 dias, " + esc(nomeDe(r.afl)) : "") + "), com as leituras horárias do painel.</p>");
      }
      if (ce.glofas) {
        var g = p && p.g15;
        out.push("<p>Semanas: GloFAS (modelo global de cheias do Copernicus)" + (comClasse() ? ", comparada com a climatologia do próprio modelo (2000–2026)" : ", só a direção da tendência") + "; a vazão do modelo não é convertida em cota." +
          (g && g.n >= 10 ? " Direção das 2 semanas nos últimos 90 dias: acerto em " + emDez(g.acerto) + " de cada 10 casos." : "") + "</p>");
      }
      if (ce.nota) out.push("<p>" + esc(ce.nota) + "</p>");
      return out.join("");
    }
    function nomeDe(c) { var e = ctx.porCod(c); return e ? e.n : c; }
    function ficha(e, el, elSelo) {
      var ce = cfgE(e.c); if (!ce || !el) return;
      if (elSelo) elSelo.innerHTML = selo(ce);
      if (ctx.DATA()) { el.innerHTML = ""; return; }
      if (S.cor !== "prev") {   // nos outros modos: uma linha de resumo e o botão para o modo Previsão
        el.innerHTML = "<div class='ir-pvl'><span><b>Próximos 3 dias:</b> " + frase3(e, ce) + "</span><button type='button' class='ir-btn' id='ir-pvver'>Ver previsão</button></div>";
        el.querySelector("#ir-pvver").onclick = function () { var b = ctx.RAIZ.querySelector("#ir-cor [data-c=prev]"); if (b) b.click(); };
        return;
      }
      var r = REG[e.c], idg = idadeGlofas(), g = glofasDe(e.c);
      var rod = g ? DAD.rodada : r && r.T ? new Date(r.T - 108e5).toISOString().slice(0, 10) : null;
      el.innerHTML = "<section class='ir-pv' aria-labelledby='ir-pvh'><h4 id='ir-pvh'>Previsão" + (rod ? " — rodada de " + rodadaBR(rod) : "") + "</h4>" +
        (g && idg > CFG.regras.rodada_normal_h ? "<p class='ir-pvold' role='note'>A tendência da GloFAS é da rodada de " + rodadaBR(DAD.rodada) + " (o robô não atualizou desde então).</p>" : "") +
        "<p><b>Próximos 3 dias:</b> " + frase3(e, ce) + "</p>" +
        (r && r.h && recente(e) ? "<figure>" + grafico(e, r, ce.nivel) + "</figure>" : "") +
        (recente(e) ? blocoGlofas(e.c) : "") +
        "<details><summary>Quão confiável é esta previsão?</summary>" + placar(e.c, ce.nivel) + "</details>" +
        "<p class='ir-pvav'><b>" + esc(AVISO) + "</b>" + (ce.grupo === "São Francisco" ? " A operação das barragens a montante pode mudar o nível rapidamente." : "") + "</p>" +
        "<p class='ir-nota'>" + (r && r.T ? "Faixa de 1 a 3 dias calculada com as leituras até " + dmh(r.T) + " (refeita a cada atualização do painel). " : "") +
        (ce.glofas ? "GloFAS/Copernicus EMS via Open-Meteo, CC BY 4.0." : "") + "</p></section>";
      // o selo e a linha de resumo voltam a valer se o usuário sair do modo
    }

    // ---------------------------------------------------------------- gráfico: 7 dias medidos + faixa de 1 a 3 dias
    function grafico(e, r, nivel) {
      var s = r._s, W = 440, H = 230, X0 = 40, X1 = 432, Y0 = 22, Y1 = 190;
      var ini = r.T - 7 * 864e5, fim = r.T + 3 * 864e5, hs = Object.keys(r.h).sort();
      var obs = [], v;
      if (s) for (var i = 0; i < s.cota.length; i++) { var t = ctx.ms(s.t0) + i * (s.passo_h || 1) * 36e5; if (t >= ini && t <= r.T) obs.push([t, s.cota[i]]); }
      // pontos da faixa no meio de cada janela de 24 h (a previsão é da média de 24 h)
      var pts = [[r.T - 432e5, r.d0, r.d0, r.d0, r.d0, r.d0]].concat(hs.map(function (h) { var u = r.h[h]; return [r.T + (+h) * 864e5 - 432e5, r.d0 + u.q[0], r.d0 + u.q[1], r.d0 + u.p, r.d0 + u.q[2], r.d0 + u.q[3]]; }));
      var ys = obs.filter(function (o) { return o[1] != null; }).map(function (o) { return o[1]; });
      pts.forEach(function (p) { ys.push(p[1], p[5]); });
      var lo = Math.min.apply(null, ys), hi = Math.max.apply(null, ys), am = Math.max(hi - lo, 10);
      var refs = [], R = ctx.REF()[e.c] || {};
      [["estiagem", "Estiagem", "#e36c09"], ["atencao", "Atenção", "#00b0f0"], ["alerta", "Alerta", "#ff33cc"], ["emergencia", "Emergência", "#7030a0"]].forEach(function (x) {
        if (R[x[0]] != null && R[x[0]] > lo - am * .6 && R[x[0]] < hi + am * .6) { refs.push([R[x[0]], x[1], x[2]]); lo = Math.min(lo, R[x[0]]); hi = Math.max(hi, R[x[0]]); }
      });
      var pad = Math.max((hi - lo) * .08, 3); lo -= pad; hi += pad;
      var px = function (t) { return X0 + (t - ini) / (fim - ini) * (X1 - X0); }, py = function (y) { return Y1 - (y - lo) / (hi - lo) * (Y1 - Y0); };
      var f = function (n) { return Math.round(n * 10) / 10; }, o = [];
      var xT = px(r.T);
      o.push("<rect x='" + f(xT) + "' y='" + Y0 + "' width='" + f(X1 - xT) + "' height='" + (Y1 - Y0) + "' fill='#f4f7fa'/>");
      o.push("<text x='" + f((xT + X1) / 2) + "' y='" + (Y0 + 12) + "' font-size='10.5' text-anchor='middle' fill='#52606d'>" + (nivel === "A" ? "PREVISÃO (faixa provável)" : "INDICATIVO (só a direção)") + "</text>");
      // grade e eixo em cm (no nível B os números valem para a cota medida; a faixa hachurada continua só indicando a direção)
      var passo = [5, 10, 20, 25, 50, 100, 200, 250, 500][0], alvo = (hi - lo) / 4;
      [5, 10, 20, 25, 50, 100, 200, 250, 500].some(function (p) { passo = p; return p >= alvo; });
      for (v = Math.ceil(lo / passo) * passo; v <= hi; v += passo) {
        o.push("<line x1='" + X0 + "' y1='" + f(py(v)) + "' x2='" + X1 + "' y2='" + f(py(v)) + "' stroke='#e4e9ee'/>");
        o.push("<text x='" + (X0 - 4) + "' y='" + f(py(v) + 4) + "' font-size='11' text-anchor='end' fill='#52606d'>" + nb(v, 0) + "</text>");
      }
      o.push("<text x='" + (X0 - 4) + "' y='" + (Y0 - 7) + "' font-size='10.5' text-anchor='end' fill='#52606d'>cm</text>");
      refs.forEach(function (x) {
        o.push("<line x1='" + X0 + "' y1='" + f(py(x[0])) + "' x2='" + X1 + "' y2='" + f(py(x[0])) + "' stroke='" + x[2] + "' stroke-width='1.5' stroke-dasharray='6 4'/>");
        o.push("<text x='" + (X0 + 4) + "' y='" + f(py(x[0]) - 4) + "' font-size='10.5' fill='#17212b' stroke='#fff' stroke-width='3' paint-order='stroke'>" + x[1] + " " + nb(x[0], 0) + " cm</text>");
      });
      var poli = function (a, b) { return pts.map(function (p) { return f(px(p[0])) + "," + f(py(p[a])); }).concat(pts.slice().reverse().map(function (p) { return f(px(p[0])) + "," + f(py(p[b])); })).join(" "); };
      if (nivel === "A") {
        o.push("<polygon points='" + poli(1, 5) + "' fill='rgba(11,79,138,.16)'/><polygon points='" + poli(2, 4) + "' fill='rgba(11,79,138,.32)'/>");
        o.push("<polyline points='" + pts.map(function (p) { return f(px(p[0])) + "," + f(py(p[3])); }).join(" ") + "' fill='none' stroke='" + AZ + "' stroke-width='1.8' stroke-dasharray='5 4'/>");
      } else {
        o.push("<defs><pattern id='ir-pvhp' width='6' height='6' patternUnits='userSpaceOnUse' patternTransform='rotate(45)'><rect width='6' height='6' fill='rgba(11,79,138,.10)'/><line x1='0' y1='0' x2='0' y2='6' stroke='rgba(11,79,138,.45)' stroke-width='1.5'/></pattern></defs>");
        o.push("<polygon points='" + poli(1, 5) + "' fill='url(#ir-pvhp)' stroke='rgba(11,79,138,.5)'/>");
      }
      // cota medida (quebra nas falhas)
      var seg = [], linhas = [];
      obs.forEach(function (q) { if (q[1] == null) { if (seg.length) linhas.push(seg); seg = []; } else seg.push(f(px(q[0])) + "," + f(py(q[1]))); });
      if (seg.length) linhas.push(seg);
      linhas.forEach(function (l) { o.push("<polyline points='" + l.join(" ") + "' fill='none' stroke='#17212b' stroke-width='2.2' stroke-linejoin='round'/>"); });
      o.push("<line x1='" + f(xT) + "' y1='" + Y0 + "' x2='" + f(xT) + "' y2='" + Y1 + "' stroke='#17212b' stroke-dasharray='3 3'/><text x='" + f(xT) + "' y='" + (Y0 - 7) + "' font-size='11' text-anchor='middle' fill='#17212b'>agora</text>");
      for (var d = Math.ceil((ini - 108e5) / 864e5) * 864e5 + 108e5; d <= fim; d += 2 * 864e5) if (px(d) > X0 + 14 && px(d) < X1 - 14) o.push("<text x='" + f(px(d)) + "' y='" + (Y1 + 14) + "' font-size='11' text-anchor='middle' fill='#52606d'>" + dm(d) + "</text>");
      var ul = pts[pts.length - 1], tit = "Cota medida em " + e.n + " nos últimos 7 dias e faixa " + (nivel === "A" ? "prevista" : "indicativa") + " para os próximos 3 dias";
      var desc = "Média das últimas 24 h: " + cmT(r.d0) + ". " + (nivel === "A" ? "Faixa prevista para " + dm(ul[0] + 432e5) + ": de " + cmT(ul[1]) + " a " + cmT(ul[5]) + " (8 em cada 10 casos)." : "Tendência de " + { sobe: "subida", desce: "descida", estavel: "estabilidade" }[classe(e, 3) ? classe(e, 3).dir : "estavel"] + ", sem valores.") +
        refs.map(function (x) { return " Cota de " + x[1].toLowerCase() + ": " + cmT(x[0]) + "."; }).join("");
      return "<svg viewBox='0 0 " + W + " " + (H - 22) + "' role='img' aria-labelledby='ir-pvgt ir-pvgd'><title id='ir-pvgt'>" + esc(tit) + "</title><desc id='ir-pvgd'>" + esc(desc) + "</desc>" + o.join("") + "</svg>" +
        "<figcaption><b style='color:#17212b'>━</b> cota medida (horária) · " + (nivel === "A" ? "<span style='color:" + AZ + "'>╌</span> valor central · faixa escura: 5 em cada 10 casos · faixa clara: 8 em cada 10 casos (média de 24 h)" : "faixa hachurada: direção provável; a largura mostra a incerteza, grande nesta estação, por isso sem valor previsto") + "</figcaption>";
    }

    // ---------------------------------------------------------------- carga
    function dados() {
      var u = window.INEMA_RIOS_PREV_DADOS;
      // INEMA.dados já recorre ao próprio ramo se o info.json falhar; sem o script comum, a reserva é o ramo no jsDelivr
      var p = u ? ctx.json(u + "previsao.json") : window.INEMA && window.INEMA.dados ? window.INEMA.dados(RAMO, "previsao.json") : ctx.json(ctx.CDN + "@" + RAMO + "/previsao.json");
      return p.catch(function () { return null; });
    }
    var pronto = Promise.all([ctx.json(CFG_URL), dados()]).then(function (r) {
      CFG = r[0]; DAD = r[1];
      return calcula().then(onda).then(function () {
        // guarda a série da estação para o gráfico
        return Promise.all(Object.keys(REG).map(function (c) { return REG[c].h ? ctx.serie(c).then(function (s) { REG[c]._s = s; }, function () { /* sem gráfico */ }) : null; }));
      });
    });

    return { pronto: pronto, cobre: function (c) { return !!cfgE(c); }, modo: modo, estilo: estilo, cor: cor, legenda: legenda, cartoes: cartoes, filtro: filtro,
      dica: dica, ficha: ficha, itens: itens, titulo: titulo, classe: classe };
  };
})();
