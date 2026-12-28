/* INEMA · Tempo e Clima — Uso interno (Sala de Situação).
   Monta a página dentro de #inema-interno: pede usuário e senha e, depois, mostra as ferramentas internas.
   Uso no Drupal (página /inema/tempo-e-clima/uso-interno):
     <div id="inema-interno"></div><script src="https://cdn.jsdelivr.net/gh/aldirioalmeida-cpu/previsao-municipios-ba@<commit>/interno/interno.js"></script>
   A senha é conferida no navegador contra fluvio/acesso.json (usuário + hash PBKDF2-SHA256, com sal): é uma barreira
   simples, pois a página e o código são públicos e não há servidor para validar o acesso.
   Para incluir uma ferramenta nova, acrescente um item em FERR: com "href" vira um link (a página de destino reconhece
   o login pela chave "inema-interno" do sessionStorage); com "abre" a ferramenta é montada aqui mesmo. */
(function () {
  "use strict";
  var RAIZ = document.getElementById("inema-interno");
  if (!RAIZ) return;
  var REPO = "aldirioalmeida-cpu/previsao-municipios-ba", CDN = "https://cdn.jsdelivr.net/gh/" + REPO;
  // os demais arquivos vêm do mesmo commit (ou da mesma pasta, no teste local) deste script
  var EU = (document.currentScript && document.currentScript.src) || "";
  var BASE = EU ? EU.replace(/interno\/interno\.js(\?.*)?$/, "") : CDN + "@main/";
  var ACESSO = window.INEMA_INTERNO_ACESSO || (CDN + "@main/fluvio/acesso.json");
  var CHAVE = "inema-interno";

  // ---------- ferramentas (acrescente aqui as novas) ----------
  var FERR = [
    { id: "boletins-rios", nome: "Boletins dos rios (Word)", ic: "M3 15c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 3 2M3 19c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 3 2M12 3s-4 4.5-4 7a4 4 0 0 0 8 0c0-2.5-4-7-4-7z",
      desc: "Abre a página dos rios com os botões do boletim diário e do boletim mensal (Word).",
      href: "/inema/tempo-e-clima/rios" },
    { id: "figura", nome: "Figura da previsão do tempo", ic: "M8 3v2M3.5 5.5 5 7M2 11h2M12.5 5.5 11 7M5 11a3.5 3.5 0 0 1 6.4-2M9 20a3.5 3.5 0 0 1-.4-7A5 5 0 0 1 18 12a4 4 0 0 1 .5 8z",
      desc: "Monta o mapa do boletim diário: condição por região, data, logos e exportação em PNG.",
      abre: function (area) {
        area.innerHTML = "<div id='inema-figura'></div>";
        carrega(BASE + "figura/painel.js");
      } },
    { id: "temperaturas", nome: "Previsão de temperaturas por cidades", ic: "M10 14.5V5a2 2 0 1 1 4 0v9.5a4 4 0 1 1-4 0zM12 9v8M17 5h4M17 9h3M17 13h4",
      desc: "Mínimas e máximas de 2 a 7 dias nas 21 cidades do boletim ou em todos os municípios, com planilha do Excel e imagem PNG.",
      abre: function (area) {
        area.innerHTML = "<div id='inema-prev' data-so='tabela'></div>";
        carrega(BASE + "extremos/painel.js");
      } },
    { id: "aviso", nome: "Mapa de aviso meteorológico", ic: "M12 3 2 20h20zM12 10v4M12 17v.1",
      desc: "Marca municípios em Atenção, Alerta e Alerta Máximo, com GOES ou modelos por baixo; exporta a figura e a lista.",
      abre: function (area) {
        area.innerHTML = "<div id='inema-aviso'></div>";
        carrega(BASE + "aviso/painel.js");
      } },
    { id: "telemetria", nome: "Rede telemétrica (PCDs)", ic: "M12 20v-6M8 20h8M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14",
      desc: "Última transmissão, % de transmissões, bateria, sinal e chuva de cada PCD GOES e celular, com alertas.",
      abre: function (area) {
        area.innerHTML = "<div id='inema-telemetria'></div>";
        var s = document.createElement("script"); s.src = BASE + "telemetria/painel.js"; document.body.appendChild(s);
      } },
    { id: "saude", nome: "Saúde dos dados", ic: "M3 12h4l2-5 4 10 2-5h6",
      desc: "Idade da última publicação de cada robô comparada à frequência esperada: em dia, atrasado ou parado.",
      abre: function (area) {
        area.innerHTML = "<div id='inema-saude'></div>";
        carrega(BASE + "saude/painel.js");
      } },
    { id: "tv", nome: "Modo TV da Sala", ic: "M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM8 21h8M12 17v4",
      desc: "Uma tela que se atualiza sozinha: satélite, raios e radar, rios, chuva, temperatura e vento das estações, alertas, focos, seca e reservatórios.",
      abre: function (area) {
        area.innerHTML = "<div id='inema-tv'></div>";
        carrega(BASE + "tv/painel.js");
      } }
  ];

  // ---------- estilos ----------
  var CSS =
    "#inema-interno{--az:#0b4f8a;--tx:#17212b;--tx2:#52606d;--ln:#dde3ea;--fd:#f4f7fa;font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:var(--tx);font-size:15px;line-height:1.45;max-width:1440px;margin:0 auto}" +
    "#inema-interno *{box-sizing:border-box}#inema-interno :focus-visible{outline:3px solid #0b4f8a!important;outline-offset:2px!important}" +
    "#inema-interno h2{margin:0;color:var(--az);font-size:1.3em;line-height:1.15}" +
    "#inema-interno .ii-btn{font:inherit;cursor:pointer;border:1px solid #9aa7b4;background:#fff;color:var(--tx);border-radius:10px;padding:7px 14px;min-height:40px}" +
    "#inema-interno .ii-btn.pri{background:var(--az);border-color:var(--az);color:#fff;font-weight:600}#inema-interno .ii-btn:disabled{opacity:.6;cursor:wait}" +
    "#inema-interno .ii-login{max-width:380px;margin:10px auto 30px;background:#fff;border:1px solid var(--ln);border-radius:14px;padding:20px 22px;box-shadow:0 4px 16px rgba(0,0,0,.06)}" +
    "#inema-interno .ii-login h2{display:flex;align-items:center;gap:8px;margin-bottom:6px}" +
    "#inema-interno .ii-login label{display:block;font-weight:600;margin:12px 0 0;font-size:.95em}" +
    "#inema-interno .ii-login input{display:block;width:100%;font:inherit;border:1px solid #9aa7b4;border-radius:10px;padding:8px 10px;min-height:42px;margin-top:4px}" +
    "#inema-interno .ii-login .ii-btn{width:100%;margin-top:16px}" +
    "#inema-interno .ii-nota{color:var(--tx2);font-size:.88em;margin:4px 0 0}#inema-interno .ii-erro{color:#c0392b}" +
    "#inema-interno .ii-top{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin:0 0 12px}" +
    "#inema-interno .ii-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:12px;margin:0 0 16px}" +
    "#inema-interno .ii-card{text-decoration:none;display:flex;gap:12px;align-items:flex-start;text-align:left;font:inherit;cursor:pointer;background:#fff;border:1px solid var(--ln);border-top:4px solid var(--az);border-radius:12px;padding:12px 14px;color:inherit}" +
    "#inema-interno .ii-card:hover{box-shadow:0 4px 14px rgba(11,79,138,.16)}#inema-interno .ii-card[aria-pressed=true]{background:#e8f1fb;border-color:var(--az)}" +
    "#inema-interno .ii-card b{display:block;color:var(--az);font-size:1.02em}#inema-interno .ii-card span{display:block;color:var(--tx2);font-size:.9em}" +
    "#inema-interno .ii-card svg{flex:none;margin-top:2px}";
  var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function carrega(src) { var s = document.createElement("script"); s.src = src; document.body.appendChild(s); }
  function svg(d) { return "<svg viewBox='0 0 24 24' width='26' height='26' aria-hidden='true' fill='none' stroke='#0b4f8a' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'><path d='" + d + "'/></svg>"; }
  var CAD = "<svg viewBox='0 0 24 24' width='22' height='22' aria-hidden='true' fill='none' stroke='#0b4f8a' stroke-width='2' stroke-linecap='round'><rect x='5' y='11' width='14' height='10' rx='2'/><path d='M8 11V7a4 4 0 0 1 8 0v4'/></svg>";
  function liberado() { try { return sessionStorage.getItem(CHAVE) === "ok"; } catch (e) { return false; } }

  // ---------- conferência da senha ----------
  function hexDe(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ("0" + b.toString(16)).slice(-2); }).join(""); }
  function confere(usuario, senha) {
    if (!window.crypto || !crypto.subtle) return Promise.reject(new Error("navegador sem suporte a criptografia"));
    return fetch(ACESSO, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error("acesso ainda não configurado"); return r.json(); }).then(function (a) {
      var lista = a.usuarios || [a];
      var u = lista.filter(function (x) { return x.usuario && x.usuario.toLowerCase() === usuario.trim().toLowerCase(); })[0];
      var alvo = u || lista[0] || {}, enc = new TextEncoder();   // calcula mesmo sem usuário, para não revelar quais existem
      return crypto.subtle.importKey("raw", enc.encode(senha), "PBKDF2", false, ["deriveBits"]).then(function (k) {
        return crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(alvo.sal || "x"), iterations: alvo.iteracoes || 200000 }, k, 256);
      }).then(function (bits) { return !!u && hexDe(bits) === String(u.hash).toLowerCase(); });
    });
  }

  // ---------- telas ----------
  function login() {
    RAIZ.innerHTML = "<form class='ii-login' id='ii-f' autocomplete='on'><h2>" + CAD + "Uso interno</h2>" +
      "<p class='ii-nota'>Ferramentas da Sala de Situação. Informe usuário e senha.</p>" +
      "<label>Usuário<input id='ii-u' name='username' autocomplete='username' required></label>" +
      "<label>Senha<input id='ii-s' name='password' type='password' autocomplete='current-password' required></label>" +
      "<button type='submit' class='ii-btn pri' id='ii-ok'>Entrar</button><p class='ii-nota' id='ii-st' aria-live='polite'></p></form>";
    var tent = 0, f = RAIZ.querySelector("#ii-f");
    RAIZ.querySelector("#ii-u").focus();
    f.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var b = RAIZ.querySelector("#ii-ok"), stt = RAIZ.querySelector("#ii-st"), s = RAIZ.querySelector("#ii-s");
      b.disabled = true; stt.textContent = "Conferindo…"; stt.className = "ii-nota";
      confere(RAIZ.querySelector("#ii-u").value, s.value).then(function (ok) {
        s.value = "";
        if (!ok) { tent++; stt.textContent = "Usuário ou senha incorretos."; stt.className = "ii-nota ii-erro"; return new Promise(function (r) { setTimeout(r, Math.min(8000, 600 * tent)); }); }
        try { sessionStorage.setItem(CHAVE, "ok"); } catch (e) { /* ignora */ }
        painel();
      }).catch(function (e) { stt.textContent = "Não foi possível conferir: " + e.message; stt.className = "ii-nota ii-erro"; })
        .then(function () { b.disabled = false; });
    });
  }
  var aberta = null;
  function painel() {
    RAIZ.innerHTML = "<div class='ii-top'><h2>Ferramentas de uso interno</h2><button type='button' class='ii-btn' id='ii-sair'>Sair</button></div>" +
      "<div class='ii-cards' role='group' aria-label='Ferramentas'>" + FERR.map(function (x) {
        var dentro = svg(x.ic) + "<div><b>" + esc(x.nome) + "</b><span>" + esc(x.desc) + "</span></div>";
        return x.href ? "<a class='ii-card' href='" + esc(x.href) + "'>" + dentro + "</a>" : "<button type='button' class='ii-card' data-f='" + x.id + "' aria-pressed='false'>" + dentro + "</button>";
      }).join("") + "</div><div id='ii-area'></div>";
    RAIZ.querySelector("#ii-sair").onclick = function () {
      try { sessionStorage.removeItem(CHAVE); sessionStorage.removeItem("inema-rios-boletim"); } catch (e) { /* ignora */ }
      location.hash = ""; location.reload();
    };
    Array.prototype.forEach.call(RAIZ.querySelectorAll("button.ii-card"), function (b) {
      b.onclick = function () {
        var id = b.getAttribute("data-f");
        if (aberta && aberta !== id) { location.hash = id; location.reload(); return; }   // cada ferramenta monta a sua página: troca recarregando
        abre(id);
      };
    });
    var h = location.hash.slice(1);
    if (h) abre(h);
  }
  function abre(id) {
    var x = FERR.filter(function (f) { return f.id === id; })[0]; if (!x || !x.abre || aberta === id) return;
    aberta = id;
    if (location.hash.slice(1) !== id) history.replaceState(null, "", "#" + id);
    Array.prototype.forEach.call(RAIZ.querySelectorAll(".ii-card"), function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-f") === id ? "true" : "false"); });
    x.abre(RAIZ.querySelector("#ii-area"));
  }

  if (liberado()) painel(); else login();
})();
