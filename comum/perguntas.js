/* INEMA · Tempo e Clima — perguntas em linguagem comum: parte comum aos painéis (comum/perguntas.js)
   Não usa IA nem servidor: reconhece datas, lugares, limites e palavras-chave por regras, no próprio navegador. A conta fica no módulo
   de cada painel (estacoes/perguntas.js, fluvio/perguntas.js); aqui ficam a leitura do texto e a caixa com a resposta. */
(function () {
  "use strict";
  if (window.INEMA_PERG) return;
  // sedes dos 417 municípios: nome|lat|lon (dados/municipios_ba.csv)
  var MUN = "Abaíra|-13.25|-41.66;Abaré|-8.72|-39.12;Acajutiba|-11.66|-38.02;Adustina|-10.54|-38.11;Água Fria|-11.86|-38.76;Aiquara|-14.13|-39.89;Alagoinhas|-12.13|-38.42;Alcobaça|-17.52|-39.2;Almadina|-14.71|-39.64;Amargosa|-13.02|-39.6;Amélia Rodrigues|-12.39|-38.76;América Dourada|-11.44|-41.44;Anagé|-14.62|-41.14;Andaraí|-12.8|-41.33;Andorinha|-10.35|-39.84;Angical|-12.01|-44.7;Anguera|-12.15|-39.25;Antas|-10.39|-38.34;Antônio Cardoso|-12.43|-39.12;Antônio Gonçalves|-10.58|-40.28;Aporá|-11.66|-38.08;Apuarema|-13.85|-39.75;Araçás|-12.22|-38.2;Aracatu|-14.43|-41.47;Araci|-11.32|-38.96;Aramari|-12.09|-38.5;Arataca|-15.27|-39.42;Aratuípe|-13.07|-39.0;Aurelino Leal|-14.32|-39.33;Baianópolis|-12.3|-44.54;Baixa Grande|-11.95|-40.17;Banzaê|-10.58|-38.62;Barra|-11.09|-43.15;Barra da Estiva|-13.62|-41.34;Barra do Choça|-14.87|-40.58;Barra do Mendes|-11.81|-42.06;Barra do Rocha|-14.2|-39.6;Barreiras|-12.14|-45.0;Barro Alto|-11.76|-41.91;Barro Preto|-14.79|-39.48;Barrocas|-11.53|-39.08;Belmonte|-15.86|-38.88;Belo Campo|-15.03|-41.27;Biritinga|-11.61|-38.8;Boa Nova|-14.36|-40.21;Boa Vista do Tupim|-12.65|-40.61;Bom Jesus da Lapa|-13.25|-43.41;Bom Jesus da Serra|-14.37|-40.51;Boninal|-12.71|-41.83;Bonito|-11.97|-41.27;Boquira|-12.82|-42.73;Botuporã|-13.38|-42.52;Brejões|-13.1|-39.8;Brejolândia|-12.48|-43.97;Brotas de Macaúbas|-11.99|-42.63;Brumado|-14.2|-41.67;Buerarema|-14.96|-39.3;Buritirama|-10.72|-43.63;Caatiba|-14.97|-40.41;Cabaceiras do Paraguaçu|-12.53|-39.19;Cachoeira|-12.6|-38.96;Caculé|-14.5|-42.22;Caém|-11.07|-40.43;Caetanos|-14.34|-40.92;Caetité|-14.07|-42.49;Cafarnaum|-11.69|-41.47;Cairu|-13.49|-39.05;Caldeirão Grande|-11.02|-40.3;Camacan|-15.41|-39.49;Camaçari|-12.7|-38.33;Camamu|-13.94|-39.11;Campo Alegre de Lourdes|-9.52|-43.01;Campo Formoso|-10.51|-40.32;Canápolis|-13.07|-44.2;Canarana|-11.69|-41.77;Canavieiras|-15.67|-38.95;Candeal|-11.8|-39.12;Candeias|-12.67|-38.55;Candiba|-14.41|-42.87;Cândido Sales|-15.5|-41.24;Cansanção|-10.66|-39.49;Canudos|-9.9|-39.15;Capela do Alto Alegre|-11.67|-39.84;Capim Grosso|-11.38|-40.01;Caraíbas|-14.72|-41.26;Caravelas|-17.73|-39.26;Cardeal da Silva|-11.95|-37.95;Carinhanha|-14.3|-43.77;Casa Nova|-9.16|-40.97;Castro Alves|-12.76|-39.42;Catolândia|-12.31|-44.87;Catu|-12.35|-38.38;Caturama|-13.32|-42.29;Central|-11.14|-42.11;Chorrochó|-8.97|-39.1;Cícero Dantas|-10.59|-38.38;Cipó|-11.1|-38.52;Coaraci|-14.64|-39.56;Cocos|-14.18|-44.53;Conceição da Feira|-12.51|-39.0;Conceição do Almeida|-12.78|-39.17;Conceição do Coité|-11.56|-39.28;Conceição do Jacuípe|-12.33|-38.77;Conde|-11.82|-37.61;Condeúba|-14.9|-41.97;Contendas do Sincorá|-13.75|-41.05;Coração de Maria|-12.23|-38.75;Cordeiros|-15.04|-41.93;Coribe|-13.82|-44.46;Coronel João Sá|-10.29|-37.92;Correntina|-13.35|-44.63;Cotegipe|-12.02|-44.26;Cravolândia|-13.35|-39.8;Crisópolis|-11.51|-38.15;Cristópolis|-12.22|-44.42;Cruz das Almas|-12.67|-39.1;Curaçá|-8.98|-39.9;Dário Meira|-14.42|-39.9;Dias d'Ávila|-12.62|-38.29;Dom Basílio|-13.76|-41.77;Dom Macedo Costa|-12.9|-39.19;Elísio Medrado|-12.94|-39.52;Encruzilhada|-15.53|-40.91;Entre Rios|-11.94|-38.09;Érico Cardoso|-13.42|-42.13;Esplanada|-11.79|-37.94;Euclides da Cunha|-10.51|-39.02;Eunápolis|-16.37|-39.58;Fátima|-10.62|-38.22;Feira da Mata|-14.2|-44.27;Feira de Santana|-12.27|-38.97;Filadélfia|-10.74|-40.14;Firmino Alves|-14.98|-39.93;Floresta Azul|-14.86|-39.66;Formosa do Rio Preto|-11.03|-45.19;Gandu|-13.74|-39.48;Gavião|-11.47|-39.78;Gentio do Ouro|-11.43|-42.51;Glória|-9.34|-38.25;Gongogi|-14.32|-39.47;Governador Mangabeira|-12.6|-39.04;Guajeru|-14.55|-41.94;Guanambi|-14.22|-42.78;Guaratinga|-16.58|-39.78;Heliópolis|-10.68|-38.29;Iaçu|-12.77|-40.21;Ibiassucê|-14.27|-42.26;Ibicaraí|-14.86|-39.59;Ibicoara|-13.41|-41.28;Ibicuí|-14.85|-39.99;Ibipeba|-11.64|-42.02;Ibipitanga|-12.88|-42.49;Ibiquera|-12.64|-40.93;Ibirapitanga|-14.16|-39.38;Ibirapuã|-17.68|-40.11;Ibirataia|-14.06|-39.65;Ibitiara|-12.65|-42.22;Ibititá|-11.54|-41.98;Ibotirama|-12.18|-43.22;Ichu|-11.74|-39.19;Igaporã|-13.77|-42.72;Igrapiúna|-13.83|-39.14;Iguaí|-14.75|-40.09;Ilhéus|-14.79|-39.05;Inhambupe|-11.78|-38.35;Ipecaetá|-12.3|-39.31;Ipiaú|-14.12|-39.73;Ipirá|-12.16|-39.74;Ipupiara|-11.82|-42.62;Irajuba|-13.26|-40.09;Iramaia|-13.29|-40.96;Iraquara|-12.24|-41.62;Irará|-12.05|-38.76;Irecê|-11.3|-41.85;Itabela|-16.57|-39.56;Itaberaba|-12.52|-40.31;Itabuna|-14.79|-39.28;Itacaré|-14.28|-39.0;Itaeté|-12.98|-40.97;Itagi|-14.16|-40.01;Itagibá|-14.28|-39.84;Itagimirim|-16.08|-39.61;Itaguaçu da Bahia|-11.02|-42.4;Itaju do Colônia|-15.14|-39.73;Itajuípe|-14.68|-39.37;Itamaraju|-17.04|-39.54;Itamari|-13.78|-39.68;Itambé|-15.24|-40.63;Itanagra|-12.26|-38.04;Itanhém|-17.16|-40.33;Itaparica|-12.89|-38.68;Itapé|-14.89|-39.42;Itapebi|-15.96|-39.53;Itapetinga|-15.25|-40.25;Itapicuru|-11.31|-38.23;Itapitanga|-14.41|-39.57;Itaquara|-13.45|-39.94;Itarantim|-15.65|-40.06;Itatim|-12.71|-39.7;Itiruçu|-13.53|-40.15;Itiúba|-10.7|-39.84;Itororó|-15.11|-40.07;Ituaçu|-13.81|-41.3;Ituberá|-13.72|-39.15;Iuiu|-14.4|-43.56;Jaborandi|-13.61|-44.42;Jacaraci|-14.85|-42.43;Jacobina|-11.18|-40.51;Jaguaquara|-13.53|-39.96;Jaguarari|-10.26|-40.2;Jaguaripe|-13.11|-38.89;Jandaíra|-11.56|-37.78;Jequié|-13.85|-40.09;Jeremoabo|-10.07|-38.35;Jiquiriçá|-13.26|-39.57;Jitaúna|-14.01|-39.9;João Dourado|-11.35|-41.66;Juazeiro|-9.42|-40.5;Jucuruçu|-16.85|-40.16;Jussara|-11.04|-41.97;Jussari|-15.19|-39.49;Jussiape|-13.52|-41.59;Lafaiete Coutinho|-13.65|-40.21;Lagoa Real|-14.03|-42.13;Laje|-13.17|-39.42;Lajedão|-17.61|-40.34;Lajedinho|-12.35|-40.91;Lajedo do Tabocal|-13.47|-40.22;Lamarão|-11.77|-38.89;Lapão|-11.38|-41.83;Lauro de Freitas|-12.9|-38.32;Lençóis|-12.56|-41.39;Licínio de Almeida|-14.68|-42.51;Livramento de Nossa Senhora|-13.64|-41.84;Luís Eduardo Magalhães|-12.1|-45.79;Macajuba|-12.13|-40.36;Macarani|-15.56|-40.42;Macaúbas|-13.02|-42.69;Macururé|-9.16|-39.05;Madre de Deus|-12.74|-38.62;Maetinga|-14.66|-41.49;Maiquinique|-15.62|-40.26;Mairi|-11.71|-40.14;Malhada|-14.34|-43.77;Malhada de Pedras|-14.38|-41.88;Manoel Vitorino|-14.15|-40.24;Mansidão|-10.72|-44.04;Maracás|-13.44|-40.43;Maragogipe|-12.78|-38.92;Maraú|-14.1|-39.01;Marcionílio Souza|-13.01|-40.53;Mascote|-15.55|-39.3;Mata de São João|-12.53|-38.3;Matina|-13.91|-42.84;Medeiros Neto|-17.37|-40.22;Miguel Calmon|-11.43|-40.6;Milagres|-12.87|-39.86;Mirangaba|-10.96|-40.57;Mirante|-14.24|-40.77;Monte Santo|-10.44|-39.33;Morpará|-11.56|-43.28;Morro do Chapéu|-11.55|-41.16;Mortugaba|-15.02|-42.37;Mucugê|-13.01|-41.37;Mucuri|-18.07|-39.56;Mulungu do Morro|-11.96|-41.64;Mundo Novo|-11.85|-40.47;Muniz Ferreira|-13.01|-39.11;Muquém do São Francisco|-12.06|-43.55;Muritiba|-12.63|-38.99;Mutuípe|-13.23|-39.5;Nazaré|-13.02|-39.01;Nilo Peçanha|-13.6|-39.11;Nordestina|-10.82|-39.43;Nova Canaã|-14.79|-40.15;Nova Fátima|-11.6|-39.63;Nova Ibiá|-13.81|-39.62;Nova Itarana|-13.02|-40.06;Nova Redenção|-12.81|-41.08;Nova Soure|-11.23|-38.49;Nova Viçosa|-17.89|-39.37;Novo Horizonte|-12.81|-42.17;Novo Triunfo|-10.32|-38.4;Olindina|-11.35|-38.34;Oliveira dos Brejinhos|-12.31|-42.9;Ouriçangas|-12.02|-38.62;Ourolândia|-10.96|-41.08;Palmas de Monte Alto|-14.27|-43.16;Palmeiras|-12.51|-41.58;Paramirim|-13.44|-42.24;Paratinga|-12.69|-43.18;Paripiranga|-10.69|-37.86;Pau Brasil|-15.46|-39.65;Paulo Afonso|-9.4|-38.22;Pé de Serra|-11.83|-39.61;Pedrão|-12.15|-38.65;Pedro Alexandre|-10.01|-37.89;Piatã|-13.15|-41.77;Pilão Arcado|-10.01|-42.49;Pindaí|-14.49|-42.69;Pindobaçu|-10.74|-40.37;Pintadas|-11.81|-39.9;Piraí do Norte|-13.76|-39.38;Piripá|-14.94|-41.72;Piritiba|-11.73|-40.56;Planaltino|-13.26|-40.37;Planalto|-14.66|-40.47;Poções|-14.52|-40.36;Pojuca|-12.43|-38.34;Ponto Novo|-10.87|-40.13;Porto Seguro|-16.44|-39.06;Potiraguá|-15.59|-39.86;Prado|-17.34|-39.22;Presidente Dutra|-11.29|-41.98;Presidente Jânio Quadros|-14.69|-41.68;Presidente Tancredo Neves|-13.45|-39.42;Queimadas|-10.97|-39.63;Quijingue|-10.75|-39.21;Quixabeira|-11.4|-40.12;Rafael Jambeiro|-12.4|-39.5;Remanso|-9.62|-42.09;Retirolândia|-11.48|-39.42;Riachão das Neves|-11.75|-44.91;Riachão do Jacuípe|-11.81|-39.38;Riacho de Santana|-13.61|-42.94;Ribeira do Amparo|-11.04|-38.42;Ribeira do Pombal|-10.84|-38.54;Ribeirão do Largo|-15.45|-40.74;Rio de Contas|-13.59|-41.8;Rio do Antônio|-14.41|-42.07;Rio do Pires|-13.12|-42.29;Rio Real|-11.48|-37.93;Rodelas|-8.85|-38.78;Ruy Barbosa|-12.28|-40.49;Salinas da Margarida|-12.87|-38.76;Salvador|-12.97|-38.5;Santa Bárbara|-11.95|-38.97;Santa Brígida|-9.73|-38.12;Santa Cruz Cabrália|-16.28|-39.03;Santa Cruz da Vitória|-14.96|-39.81;Santa Inês|-13.28|-39.81;Santa Luzia|-15.43|-39.33;Santa Maria da Vitória|-13.39|-44.2;Santa Rita de Cássia|-11.01|-44.53;Santa Terezinha|-12.77|-39.52;Santaluz|-11.25|-39.38;Santana|-12.98|-44.05;Santanópolis|-12.03|-38.87;Santo Amaro|-12.55|-38.71;Santo Antônio de Jesus|-12.96|-39.26;Santo Estêvão|-12.43|-39.25;São Desidério|-12.36|-44.98;São Domingos|-11.46|-39.53;São Felipe|-12.84|-39.09;São Félix|-12.61|-38.97;São Félix do Coribe|-13.4|-44.18;São Francisco do Conde|-12.62|-38.68;São Gabriel|-11.22|-41.88;São Gonçalo dos Campos|-12.43|-38.97;São José da Vitória|-15.08|-39.34;São José do Jacuípe|-11.41|-39.87;São Miguel das Matas|-13.04|-39.46;São Sebastião do Passé|-12.51|-38.49;Sapeaçu|-12.72|-39.18;Sátiro Dias|-11.59|-38.59;Saubara|-12.74|-38.76;Saúde|-10.94|-40.42;Seabra|-12.42|-41.77;Sebastião Laranjeiras|-14.57|-42.94;Senhor do Bonfim|-10.46|-40.19;Sento Sé|-9.74|-41.88;Serra do Ramalho|-13.57|-43.59;Serra Dourada|-12.76|-43.95;Serra Preta|-12.16|-39.33;Serrinha|-11.66|-39.01;Serrolândia|-11.41|-40.3;Simões Filho|-12.79|-38.4;Sítio do Mato|-13.08|-43.47;Sítio do Quinto|-10.35|-38.22;Sobradinho|-9.45|-40.81;Souto Soares|-12.09|-41.64;Tabocas do Brejo Velho|-12.7|-44.01;Tanhaçu|-14.02|-41.25;Tanque Novo|-13.55|-42.49;Tanquinho|-11.97|-39.1;Taperoá|-13.53|-39.1;Tapiramutá|-11.85|-40.79;Teixeira de Freitas|-17.54|-39.74;Teodoro Sampaio|-12.29|-38.63;Teofilândia|-11.48|-38.99;Teolândia|-13.59|-39.48;Terra Nova|-12.39|-38.62;Tremedal|-14.97|-41.41;Tucano|-10.96|-38.79;Uauá|-9.83|-39.48;Ubaíra|-13.27|-39.67;Ubaitaba|-14.3|-39.32;Ubatã|-14.21|-39.52;Uibaí|-11.34|-42.13;Umburanas|-10.73|-41.32;Una|-15.28|-39.08;Urandi|-14.77|-42.65;Uruçuca|-14.6|-39.28;Utinga|-12.08|-41.09;Valença|-13.37|-39.07;Valente|-11.41|-39.46;Várzea da Roça|-11.6|-40.13;Várzea do Poço|-11.53|-40.31;Várzea Nova|-11.26|-40.94;Varzedo|-12.97|-39.39;Vera Cruz|-12.96|-38.62;Vereda|-17.22|-40.1;Vitória da Conquista|-14.86|-40.84;Wagner|-12.28|-41.17;Wanderley|-12.11|-43.9;Wenceslau Guimarães|-13.69|-39.48;Xique-Xique|-10.82|-42.72".split(";").map(function (x) { var p = x.split("|"); return { n: p[0], la: +p[1], lo: +p[2] }; });
  var MES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  var MES3 = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  var NUM = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, doze: 12, quinze: 15, vinte: 20, trinta: 30, sessenta: 60, noventa: 90, cem: 100 };

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function nb(x, c) { return x == null || isNaN(x) ? "–" : Number(x).toLocaleString("pt-BR", { minimumFractionDigits: c || 0, maximumFractionDigits: c || 0 }); }
  // texto simples: sem acento, minúsculo, vírgula decimal vira ponto e hífen, barra e pontuação junto de letra viram espaço
  function norm(s) {
    return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/(\d) ?° ?c?(?![a-z])(?! ?de )/g, "$1 graus").replace(/(\d) ?[ºª°](?= )/g, "$1 ").replace(/[ºª°]/g, "o").replace(/³/g, "3").replace(/[’'´`"“”()?!;:]/g, " ")
      .replace(/–|—/g, "-").replace(/(\d)\.(\d{3})(?!\d)/g, "$1$2").replace(/(\d),(\d)/g, "$1.$2").replace(/([a-z])[-\/.,]+/g, "$1 ").replace(/[-\/.,]+(?=[a-z])/g, " ")
      .replace(/(\d)([a-z])/g, "$1 $2").replace(/[,.](?!\d)/g, " ").replace(/[^a-z0-9.\/<>=% -]/g, " ").replace(/\s+/g, " ").trim();
  }
  var ABR = { q: "que", hj: "hoje", ta: "esta", tah: "esta", tao: "estao", qdo: "quando", qnd: "quando", qto: "quanto", qtos: "quantos", qts: "quantos", qtas: "quantas", vc: "voce", pra: "para", pro: "para o", fds: "fim de semana", amanhan: "amanha", dps: "depois", mto: "muito", xover: "chover", chuver: "chover", xuva: "chuva", xove: "chove", xoveu: "choveu", chuvendo: "chovendo", chuvenu: "chovendo", choveno: "chovendo", oje: "hoje", qnto: "quanto", qnta: "quanta", qntos: "quantos", qntas: "quantas", tbm: "tambem", tb: "tambem", vcs: "voces", kd: "onde", cade: "onde", tava: "estava", tamo: "estamos", blz: "", reservatorios: "reservatorios", n: "nao", nd: "nada", cid: "cidade", mun: "municipio", munic: "municipio", dez: "dez" };
  function abrev(s) { return norm(s).replace(/vai ?(chover|chove|chuver|xover)/g, "vai chover").replace(/\b([a-z]{4,}?)(amanha|ontem)\b/g, "$1 $2").replace(/\b(k{3,}|(ha){3,}|rs(rs)+)\b/g, " ").split(" ").map(function (w) { return Object.prototype.hasOwnProperty.call(ABR, w) ? ABR[w] : w; }).join(" "); }
  // ---------- datas (sempre AAAA-MM-DD) ----------
  function D(s) { return new Date(s + "T12:00:00Z"); }
  function iso(d) { return d.toISOString().slice(0, 10); }
  function soma(s, n) { var d = D(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); }
  function dias(a, b) { return Math.round((D(b) - D(a)) / 864e5); }
  function dim(a, m) { return new Date(Date.UTC(a, m, 0)).getUTCDate(); }
  function p2(n) { return ("0" + n).slice(-2); }
  function dt(a, m, d) { return a + "-" + p2(m) + "-" + p2(d); }
  function dBR(s) { return s ? s.slice(8, 10) + "/" + s.slice(5, 7) + "/" + s.slice(0, 4) : "–"; }
  function mesNome(a, m) { return MES[m - 1] + " de " + a; }
  function hojeBA() { return new Date(Date.now() - 3 * 36e5).toISOString().slice(0, 10); }
  function mesDe(x) { return MES3.indexOf(x.slice(0, 3)) + 1; }
  function anoDe(x) { x = +x; return x < 100 ? (x > 50 ? 1900 + x : 2000 + x) : x; }

  // tempo: {k:"per", de, ate, nome, u:"dia"|"mes"|"ano"|"int"} · {k:"cal", meses, nome, a0, a1} (mês do ano, sem dizer o ano) · {k:"anos", a0, a1, nome}
  function per(de, ate, nome, u) { return { k: "per", de: de, ate: ate, nome: nome, u: u || "int" }; }
  function tMes(a, m) { return per(dt(a, m, 1), dt(a, m, dim(a, m)), mesNome(a, m), "mes"); }
  function tAno(a) { return per(a + "-01-01", a + "-12-31", String(a), "ano"); }
  function meses(a, b) { var l = [], m = a; do { l.push(m); m = m % 12 + 1; } while (l.length < 12 && l[l.length - 1] !== b); return l; }
  // última ocorrência de um conjunto de meses seguidos (ex.: dezembro; dez-jan-fev) até a data
  function ultima(ms, hoje, nome) {
    var a = +hoje.slice(0, 4), m0 = ms[0], fim = ms[ms.length - 1];
    if (dt(a, m0, 1) > hoje) a--;
    var af = fim < m0 ? a + 1 : a;
    return per(dt(a, m0, 1), dt(af, fim, dim(af, fim)), ms.length === 1 ? mesNome(a, m0) : nome + " de " + (af === a ? a : a + "/" + af), ms.length === 1 ? "mes" : "int");
  }
  var M = "(janeiro|jan|fevereiro|fev|marco|mar|abril|abr|maio|mai|junho|jun|julho|jul|agosto|ago|setembro|set|outubro|out|novembro|nov|dezembro|dez)";
  var MLONGO = "(janeiro|jan|fevereiro|fev|marco|abril|abr|maio|junho|jun|julho|jul|agosto|setembro|outubro|novembro|nov|dezembro)";   // sem ano: evita "dez municípios", "mar", "set", "out"
  var ANO = "(19[3-9]\\d|20\\d\\d)", Nn = "(\\d{1,3}|" + Object.keys(NUM).join("|") + ")";
  function num(x) { return Object.prototype.hasOwnProperty.call(NUM, x) ? NUM[x] : +x; }

  function pascoa(y) { var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), g = b % 4, i = Math.floor((8 * b + 13) / 25), k = (19 * a + b - d - i + 15) % 30, l = Math.floor(c / 4), m2 = c % 4, n = (32 + 2 * g + 2 * l - k - m2) % 7, o = Math.floor((a + 11 * k + 22 * n) / 451), q = k + n - 7 * o + 114; return dt(y, Math.floor(q / 31), q % 31 + 1); }
  var ORDN = { primeiro: 1, segundo: 2, terceiro: 3, quarto: 4, quinto: 5, sexto: 6 };
  function tempos(txt, fim) {
    var EST4 = "(verao|outono|inverno|primavera)", s = (" " + txt + " ").replace(/(\d) o (?=(de|dia|trimestre|bimestre|semestre) )/g, "$1 ")
      // "o verão de 2024/2025 com o de 2023/2024", "dezembro de 2025 com o de 2024": repete o nome
      .replace(new RegExp("(" + EST4.slice(1, -1) + ") (de |do )?(" + ANO + " ?\\/ ?\\d{2,4}|" + ANO + ") (com|e|contra|ou|versus|x) (o |a )?(de |do )?(?=(19|20)\\d\\d)", "g"), "$1 de $3 $6 $1 de ")
      .replace(new RegExp(M + " de " + ANO + " (com|e|contra|ou|versus|x) (?:o |a )(?:de |do )?(?=(?:19|20)\\d\\d )", "g"), "$1 de $2 $3 $1 de "), L = [], h = hojeBA(), A = +h.slice(0, 4), Mh = +h.slice(5, 7);
    function tira(re, f) {
      s = s.replace(new RegExp(re, "g"), function () { var a = arguments, r = f.apply(null, a); if (r === false) return a[0]; [].concat(r || []).forEach(function (t) { L.push({ i: a[a.length - 2], t: t }); }); return " # "; });
    }
    var X = "(\\d{1,2})[\\/.-](\\d{1,2})[\\/.-](\\d{4}|\\d{2})", velho = dias(fim, h) > 1 ? " (até " + dBR(fim) + ")" : "", fest = function (md, a) { a = a ? +a : A; return a + md > h && a === A ? (A - 1) + md : a + md; };
    // datas de festa, já passadas (as que ainda vão chegar ficam com a previsão)
    tira("(?: no| do| em)? (vespera de )?natal(?: de| do ano de)?(?: " + ANO + ")?(?= )", function (_, v, a) { var x = fest(v ? "-12-24" : "-12-25", a); return per(x, x, (v ? "véspera de " : "") + "Natal de " + x.slice(0, 4), "dia"); });
    tira("(?: no| do| em)? (?:reveillon|virada do ano)(?: de| do ano de)?(?: " + ANO + ")?(?= )", function (_, a) { var x = fest("-12-31", a); return per(x, x, "réveillon, " + dBR(x), "dia"); });
    tira("(?: no| do| em)? carnaval(?: de)?(?: " + ANO + ")?(?= )", function (_, a) { var y = a ? +a : A, q = soma(pascoa(y), -47); if (!a && q > h) q = soma(pascoa(y - 1), -47); return per(soma(q, -3), q, "Carnaval de " + q.slice(0, 4)); });
    tira("(?: na| da| em)? (?:semana santa|pascoa)(?: de)?(?: " + ANO + ")?(?= )", function (_, a) { var y = a ? +a : A, q = pascoa(y); if (!a && q > h) q = pascoa(y - 1); return per(soma(q, -7), q, "Semana Santa de " + q.slice(0, 4)); });
    tira("(?: no| do)? mes d[eo] sao joao(?: de)?(?: " + ANO + ")?(?= )", function (_, a) { return a ? tMes(+a, 6) : { k: "cal", meses: [6], nome: "junho" }; });
    tira(" (mata de |d[eo] )?sao joao de " + ANO + "(?= )", function (_, p, a) { return /mata/.test(p || "") ? false : per(a + "-06-23", a + "-06-24", "São João de " + a); });
    // "há 10 anos", "2 meses atrás"; com "sem chuva" ou "não chove" a contagem é outra
    if (!/sem chuv|sem chov|nao chov|estiag/.test(s)) tira(" (?:ha |faz )?(?:uns |cerca de )?" + Nn + " (dias|semanas|meses|mes|anos|ano)( atras)?(?= )", function (z, n, u, at) {
      if (!/ (ha|faz) /.test(z) && !at) return false; n = num(n); if (/^anos?$/.test(u)) { var ta = tAno(A - n); ta.ha = (A - n) + h.slice(4).replace("-02-29", "-02-28"); L.nota = "Entendi “" + z.trim().replace(/^ha /, "há ").replace(" atras", " atrás") + "” como " + (A - n) + "."; return ta; }
      if (/^mes/.test(u)) { var i = A * 12 + Mh - 1 - n; return tMes(Math.floor(i / 12), i % 12 + 1); } var x = soma(h, -n * (u === "semanas" ? 7 : 1)); return u === "semanas" ? per(soma(x, -6), x, "semana até " + dBR(x)) : per(x, x, dBR(x), "dia");
    });
    // trimestre, bimestre e "três primeiros meses de"
    tira(" (?:no |do |de |o )?(primeiro|segundo|terceiro|quarto|quinto|sexto|[1-6]) (trimestre|bimestre)(?: de| do ano de| do)?(?: " + ANO + ")?(?= )", function (_, n, q, a) { n = ORDN[n] || +n; var t = q === "trimestre" ? 3 : 2, i = (n - 1) * t + 1, f = i + t - 1; if (f > 12) return false; a = a ? +a : dt(A, i, 1) > h ? A - 1 : A; return per(dt(a, i, 1), dt(a, f, dim(a, f)), n + "º " + q + " de " + a); });
    tira(" (?:nos |dos |os |no |o )?(?:" + Nn + " (primeir|ultim)[oa]s?|(primeir|ultim)[oa]s? " + Nn + ") meses (?:de |do ano de )" + ANO + "(?= )", function (_, n1, p1, p2_, n2, a) { var n = num(n1 || n2), u = /ultim/.test(p1 || p2_); if (!(n > 0 && n < 13)) return false; return u ? per(dt(+a, 13 - n, 1), a + "-12-31", "últimos " + n + " meses de " + a) : per(a + "-01-01", dt(+a, n, dim(+a, n)), "primeiros " + n + " meses de " + a); });
    tira(" (?:no |do |o )?(primeiro|ultimo) dia (?:de |do )(?:ano de |mes de )?(?:" + M + " (?:de )?)?" + ANO + "(?= )", function (_, p, m, a) { m = m ? mesDe(m) : p === "ultimo" ? 12 : 1; var x = dt(+a, m, p === "ultimo" ? dim(+a, m) : 1); return per(x, x, dBR(x), "dia"); });
    tira("(?: de| entre)? " + M + " (?:a|ate) " + M + " de " + ANO + " ?\\/ ?(\\d{4}|\\d{2})(?= )", function (_, m1, m2, a) { m1 = mesDe(m1); m2 = mesDe(m2); a = +a; var b = m2 < m1 ? a + 1 : a; return per(dt(a, m1, 1), dt(b, m2, dim(b, m2)), MES[m1 - 1] + " de " + a + " a " + MES[m2 - 1] + " de " + b); });
    tira("(?: no| do| e| o)*(?: mes)? retrasado(?= )", function () { var i = A * 12 + Mh - 3; return tMes(Math.floor(i / 12), i % 12 + 1); });
    if (/^ e /.test(s)) tira(" (?:n?o |d?o )?ano (?:todo|inteiro)(?= )", function () { return tAno(A); });
    tira("(?: de| entre| do dia)? " + X + " (?:a|ate|e|-) (?:o dia )?" + X + "(?= )", function (_, d1, m1, a1, d2, m2, a2) { var a = dt(anoDe(a1), m1, d1), b = dt(anoDe(a2), m2, d2); if (+m1 > 12 || +m2 > 12) return false; if (a > b) { var t = a; a = b; b = t; } return per(a, b, "de " + dBR(a) + " a " + dBR(b)); });
    tira("(?: em| no dia| dia)? " + X + "(?= )", function (_, d, m, a) { if (+m > 12 || +m < 1 || +d < 1 || +d > dim(anoDe(a), +m)) { L.nota = "A data " + _.trim().replace(/^(em|no dia|dia) /, "") + " não existe no calendário."; return []; } var x = dt(anoDe(a), m, d); return per(x, x, dBR(x), "dia"); });
    var it = function (d1, m1, a1, d2, m2, a2) { var a = a2 || a1 || (dt(A, m1, d1) > h ? A - 1 : A), b = a; if (dt(a, m1, d1) > dt(b, m2, d2)) { if (a2 && !a1) a--; else b++; } if (m1 < 1 || m2 < 1 || m1 > 12 || m2 > 12 || d1 < 1 || d2 < 1 || d1 > dim(a, m1) || d2 > dim(b, m2)) return false; return per(dt(a, m1, d1), dt(b, m2, d2), "de " + dBR(dt(a, m1, d1)) + " a " + dBR(dt(b, m2, d2))); };
    tira("(?: de| entre| do dia)?(?: o dia)? (\\d{1,2}) de " + M + "(?: de " + ANO + ")? (?:a|ate|e|ao) (?:o )?(?:dia )?(\\d{1,2}) de " + M + "(?: de " + ANO + ")?(?= )", function (z, d1, m1, a1, d2, m2, a2) { if (/ e /.test(z) && !/entre/.test(z)) return false; return it(+d1, mesDe(m1), a1 ? +a1 : 0, +d2, mesDe(m2), a2 ? +a2 : 0); });
    tira("(?: de| entre| do dia)? (\\d{1,2})\\/(\\d{1,2}) (?:a|ate|e|ao) (?:o )?(?:dia )?(\\d{1,2})\\/(\\d{1,2})(?= )", function (_, d1, m1, d2, m2) { return it(+d1, +m1, 0, +d2, +m2, 0); });
    tira("(?: em| no dia| dia| do dia) (\\d{1,2})\\/(\\d{1,2})(?= )", function (_, d, m) { d = +d; m = +m; if (m < 1 || m > 12 || d < 1) return false; var a = dt(A, m, d) > h ? A - 1 : A; if (d > dim(a, m)) { L.nota = "A data " + d + "/" + m + " não existe em " + a + "."; return []; } var x = dt(a, m, d); return per(x, x, dBR(x), "dia"); });
    tira("(?: de| entre)?(?: o dia)? (\\d{1,2})o? (?:a|ate|e) (\\d{1,2}) (?:de )?" + M + "(?: de| do)?(?: " + ANO + ")?(?= )", function (_, d1, d2, m, a) { m = mesDe(m); a = a ? +a : dt(A, m, 1) > h ? A - 1 : A; if (+d2 > 31 || +d1 > 31) return false; d2 = Math.min(+d2, dim(a, m)); if (+d1 > +d2) { var ma = m === 1 ? 12 : m - 1, aa = m === 1 ? a - 1 : a; return per(dt(aa, ma, Math.min(+d1, dim(aa, ma))), dt(a, m, d2), "de " + dBR(dt(aa, ma, Math.min(+d1, dim(aa, ma)))) + " a " + dBR(dt(a, m, d2))); } return per(dt(a, m, d1), dt(a, m, d2), "de " + d1 + " a " + d2 + " de " + mesNome(a, m)); });
    tira("(?: no| do| em)?(?: dia)? (\\d{1,2}|primeiro)o? de " + M + "(?: de| do)?(?: " + ANO + ")?(?= )", function (_, d, m, a) { d = d === "primeiro" ? 1 : +d; m = mesDe(m); a = a ? +a : dt(A, m, d) > h ? A - 1 : A; if (d < 1 || d > dim(a, m)) { L.nota = "O dia " + d + " de " + MES[m - 1] + " não existe."; return []; } var x = dt(a, m, d); return per(x, x, dBR(x), "dia"); });
    tira("(?: no| do| em)? dia (\\d{1,2})(?= )", function (_, d) { d = +d; if (d < 1 || d > 31) return false; var m = Mh, a = A; if (d > +h.slice(8) || d > dim(a, m)) { m--; if (!m) { m = 12; a--; } } if (d > dim(a, m)) { m--; if (!m) { m = 12; a--; } } var x = dt(a, m, d); if (d > +h.slice(8)) L.nota = "O dia " + d + " deste mês ainda não chegou: mostro " + dBR(x) + "."; return per(x, x, dBR(x), "dia"); });
    tira("(?: no| do)? ano hidrologico(?: de)?(?: " + ANO + "(?: ?[\\/-] ?(\\d{4}|\\d{2}))?)?(?= )", function (_, a, b) { var a0 = a ? +a : Mh >= 10 ? A : A - 1; return per(a0 + "-10-01", (a0 + 1) + "-09-30", "ano hidrológico " + a0 + "/" + (a0 + 1)); });
    // de mês a mês
    tira("(?: de| entre| desde)? " + M + "(?: de| do)?(?: " + ANO + ")? (?:a|ate|e) " + M + "(?: de| do)? " + ANO + "(?= )", function (z, m1, a1, m2, a2) {
      m1 = mesDe(m1); m2 = mesDe(m2); a2 = +a2; var ehE = / e /.test(z) && !/entre/.test(z);
      if (ehE) return [tMes(a1 ? +a1 : a2, m1), tMes(a2, m2)];          // "novembro e dezembro de 2025": dois meses
      a1 = a1 ? +a1 : m1 > m2 ? a2 - 1 : a2; return per(dt(a1, m1, 1), dt(a2, m2, dim(a2, m2)), "de " + mesNome(a1, m1) + " a " + mesNome(a2, m2));
    });
    // "dezembro do ano passado", "março deste ano"
    tira("(?: em| no| do| de)?(?: mes de)? " + M + " (?:do|de|no) (?:ano passado|ultimo ano|ano anterior)(?= )", function (_, m) { return tMes(A - 1, mesDe(m)); });
    tira("(?: em| no| do| de)?(?: mes de)? " + M + "(?: d[eo]ste ano| de " + A + ")? (?:com|e|contra) (?:o |a |d?o mesmo mes d?o )?ano passado(?= )", function (_, m) { m = mesDe(m); return [tMes(A, m), tMes(A - 1, m)]; });
    tira("(?: em| no| do| de)?(?: mes de)? " + M + " (?:deste|desse|neste|nesse|do) ano(?: atual| corrente)?(?= )", function (_, m) { return tMes(A, mesDe(m)); });
    tira(" (?:no |do |de |o )?(?:primeiro|1o?) semestre(?: de| do)?(?: " + ANO + ")?(?= )", function (_, a) { a = a ? +a : A; return per(a + "-01-01", a + "-06-30", "1º semestre de " + a); });
    tira(" (?:no |do |de |o )?(?:segundo|2o?) semestre(?: de| do)?(?: " + ANO + ")?(?= )", function (_, a) { a = a ? +a : (Mh > 6 ? A : A - 1); return per(a + "-07-01", a + "-12-31", "2º semestre de " + a); });
    tira(" (?:no |do |o )?(?:semestre (?:passado|anterior)|ultimo semestre)(?= )", function () { return Mh > 6 ? per(A + "-01-01", A + "-06-30", "1º semestre de " + A) : per((A - 1) + "-07-01", (A - 1) + "-12-31", "2º semestre de " + (A - 1)); });
    tira(" (?:no |do |o )?(?:trimestre (?:passado|anterior)|ultimo trimestre)(?= )", function () { var f = Mh === 1 ? 12 : Mh - 1, af = Mh === 1 ? A - 1 : A, i = f - 2, ai = af; if (i < 1) { i += 12; ai--; } return per(dt(ai, i, 1), dt(af, f, dim(af, f)), "de " + mesNome(ai, i) + " a " + mesNome(af, f)); });
    tira(" (?:desde|a partir de)(?: o)?(?: mes de)? " + M + "(?: de| do)?(?: " + ANO + ")?(?= )", function (_, m, a) { m = mesDe(m); a = a ? +a : m > Mh ? A - 1 : A; return per(dt(a, m, 1), fim, "desde " + mesNome(a, m)); });
    tira("(?: em| no| do| de)?(?: mes de)? " + M + "(?: de| do| em)? " + ANO + "(?: e " + ANO + ")?(?= )", function (_, m, a, b) { m = mesDe(m); return b ? [tMes(+a, m), tMes(+b, m)] : tMes(+a, m); });
    tira("(?: em| de)? (0?[1-9]|1[0-2])[\\/-]" + ANO + "(?= )", function (_, m, a) { return tMes(+a, +m); });
    // estações do ano
    // "verão passado": o último que já terminou
    tira("(?: no| do| na| da)?( ultimo| ultima)? (verao|outono|inverno|primavera)( passado| passada| anterior)?(?= )(?! de \\d| \\d| do ano| \\/)", function (z, u, e, p) {
      if (!u && !p) return false; var R = { verao: [12, 2, "verão"], outono: [3, 5, "outono"], inverno: [6, 8, "inverno"], primavera: [9, 11, "primavera"] }[e], x = ultima(meses(R[0], R[1]), h, R[2]);
      if (x.ate >= h) { var a0 = +x.de.slice(0, 4) - 1, af = +x.ate.slice(0, 4) - 1; x = per(dt(a0, R[0], 1), dt(af, R[1], dim(af, R[1])), R[2] + " de " + (a0 === af ? af : a0 + "/" + af)); } return x;
    });
    tira("(?: no| do| na| da)?(?: ultimo| ultima| passado| passada)? (verao|outono|inverno|primavera)(?: de| do)?(?: " + ANO + "(?: ?[\\/-] ?(\\d{4}|\\d{2}))?)?(?= )", function (_, e, a, b) {
      var R = { verao: [12, 2, "verão"], outono: [3, 5, "outono"], inverno: [6, 8, "inverno"], primavera: [9, 11, "primavera"] }[e], ms = meses(R[0], R[1]);
      if (!a) return { k: "cal", meses: ms, nome: R[2] };
      var af = b ? +(b.length === 2 ? a.slice(0, 2) + b : b) : +a, a0 = e === "verao" ? af - 1 : af;
      return per(dt(a0, R[0], 1), dt(af, R[1], dim(af, R[1])), R[2] + " de " + (a0 === af ? af : a0 + "/" + af));
    });
    // anos
    tira("(?: de| entre)?(?: os anos de)? " + ANO + " (?:a|ate|e|-) " + ANO + "(?= )", function (z, a, b) { if (/ e /.test(z) && !/entre/.test(z)) return [tAno(+a), tAno(+b)]; return { k: "anos", a0: Math.min(a, b), a1: Math.max(a, b), nome: "de " + Math.min(a, b) + " a " + Math.max(a, b) }; });
    tira(" " + ANO + "-" + ANO + "(?= )", function (_, a, b) { return { k: "anos", a0: +a, a1: +b, nome: "de " + a + " a " + b }; });
    tira(" " + ANO + " ?\\/ ?(\\d{4}|\\d{2})(?= )", function (_, a, b) { return per(a + "-10-01", (+a + 1) + "-09-30", "ano hidrológico " + a + "/" + (+a + 1)); });
    tira(" (?:desde|a partir de|apos|depois de)(?: o ano de| o ano)? " + ANO + "(?= )", function (z, a) { a = +a + (/apos|depois/.test(z) ? 1 : 0); return { k: "anos", a0: a, a1: A, nome: "desde " + a }; });
    tira(" (?:ate|antes de)(?: o ano de| o ano)? " + ANO + "(?= )", function (z, a) { a = +a - (/antes/.test(z) ? 1 : 0); return { k: "anos", a0: 0, a1: a, nome: "até " + a }; });
    tira("(?: na| da)? decada de (\\d{4}|\\d0)(?= )|(?: nos)? anos (\\d0)(?= )", function (_, a, b) { a = a || b; a = +a; if (a < 100) a += a >= 30 ? 1900 : 2000; return { k: "anos", a0: a, a1: a + 9, nome: "de " + a + " a " + (a + 9) }; });
    tira("(?: em| no ano de| de| do ano de| ano de)? " + ANO + "(?= )", function (_, a) { return tAno(+a); });
    // relativos
    tira(" (?:nos |nas |dos |das |os |as )?ultim[oa]s " + Nn + " (dias|semanas|meses|anos)(?= )", function (_, n, u) {
      n = num(n); if (u === "anos") return { k: "anos", a0: A - n + 1, a1: A, nome: "nos últimos " + n + " anos" };
      if (u === "meses") { var d = D(fim); d.setUTCMonth(d.getUTCMonth() - n); return per(soma(iso(d), 1), fim, "últimos " + n + " meses" + velho); }
      if (u === "semanas") return per(soma(fim, -7 * n + 1), fim, "últimas " + n + " semanas" + velho); return per(soma(fim, -n + 1), fim, "últimos " + n + " dias" + velho);
    });
    tira(" (?:nos |dos |os )?ultimos dias(?= )", function () { return per(soma(fim, -6), fim, "últimos 7 dias" + velho); });
    tira(" (?:nos |dos |os )?ultimos anos(?= )", function () { return { k: "anos", a0: A - 9, a1: A, nome: "nos últimos 10 anos" }; });
    tira(" (?:nas |das |as )?ultimas 24 (?:h|horas)(?= )", function () { return per(fim, fim, "último dia com dado (" + dBR(fim) + ")", "dia"); });
    tira("(?: na| da| a)? (?:ultima semana|semana passada|esta semana|essa semana|nesta semana|nessa semana)(?= )", function () { return per(soma(fim, -6), fim, "últimos 7 dias" + velho); });
    tira(" (?:neste|nesse|este|esse|deste|desse|no) mes(?: atual| corrente)?(?= )|(?: o| no)? mes (?:atual|corrente)(?= )", function (z) { if (/ no mes $/.test(z + " ")) return false; return tMes(A, Mh); });
    tira("(?: no| do| o)? (?:mes passado|ultimo mes|mes anterior)(?= )", function () { var m = Mh === 1 ? 12 : Mh - 1; return tMes(Mh === 1 ? A - 1 : A, m); });
    tira(" (?:neste|nesse|este|esse|deste|desse) ano(?= )|(?: o| no)? ano (?:atual|corrente)(?= )", function () { return tAno(A); });
    tira("(?: no| do| o)? (?:ano passado|ultimo ano|ano anterior)(?= )", function () { return tAno(A - 1); });
    tira(" anteontem(?= )", function () { var x = soma(h, -2); return per(x, x, "anteontem (" + dBR(x) + ")", "dia"); });
    tira(" ontem(?= )", function () { var x = soma(h, -1); return per(x, x, "ontem (" + dBR(x) + ")", "dia"); });
    tira(" hoje(?= )", function () { return per(h, h, "hoje (" + dBR(h) + ")", "dia"); });
    // mês sem ano
    tira("(?: de| entre)? " + M + " (?:a|ate|e) " + M + "(?= )", function (z, a, b) { a = mesDe(a); b = mesDe(b); if (/ e /.test(z) && !/entre/.test(z)) return [{ k: "cal", meses: [a], nome: MES[a - 1] }, { k: "cal", meses: [b], nome: MES[b - 1] }]; return { k: "cal", meses: meses(a, b), nome: MES[a - 1] + " a " + MES[b - 1] }; });
    tira("(?: em| no| do| de| nos| dos)?(?: mes de| meses de| todos os)? " + MLONGO + "s?(?= )", function (_, m) { m = mesDe(m); return { k: "cal", meses: [m], nome: MES[m - 1] }; });
    // "dezembro ... 2024 e 2025": junta o mês solto com os anos soltos
    var T = L.sort(function (a, b) { return a.i - b.i; }).map(function (x) { return x.t; }), cal = T.filter(function (t) { return t.k === "cal"; }), an = T.filter(function (t) { return t.k === "per" && t.u === "ano"; });
    if (cal.length === 1 && an.length && cal.length + an.length === T.length) {
      T = an.map(function (t) { var a = +t.nome, ms = cal[0].meses; if (ms.length === 1) return tMes(a, ms[0]); var af = ms[ms.length - 1] < ms[0] ? a : a, a0 = ms[ms.length - 1] < ms[0] ? a - 1 : a; return per(dt(a0, ms[0], 1), dt(af, ms[ms.length - 1], dim(af, ms[ms.length - 1])), cal[0].nome + " de " + (a0 === af ? af : a0 + "/" + af)); });
    } else if (cal.length === 1 && T.length === 2) {   // "dezembros desde 2010"
      var y = T.filter(function (t) { return t.k === "anos"; })[0]; if (y) T = [{ k: "cal", meses: cal[0].meses, nome: cal[0].nome + " " + y.nome, a0: y.a0, a1: y.a1 }];
    }
    return { T: T, s: s.replace(/\s+/g, " ").trim(), nota: L.nota };
  }

  // ---------- limite ("mais de 50 mm") e quantidade ("os 10 maiores") ----------
  function limite(s, unid) {   // unid: expressão das unidades aceitas
    var r = null, naoU = "(?! ?(?:dia|ano|mes|semana|hora|municip|cidade|estac|vez|rio|maior|menor|%))";
    var alto = "(?:mais|acima|maior(?:es)?|superior(?:es)?|pelo menos|no minimo|a partir|ultrapass\\w+|pass(?:ou|aram|a)|exced\\w+|>=?|igual ou maior|de)", baixo = "(?:menos|abaixo|inferior(?:es)?|menor(?:es)?|<=?|ate)";
    s = s.replace(new RegExp(" (?:entre|de) (\\d+(?:\\.\\d+)?) ?(?:" + unid + ")? (?:e|a|ate) (\\d+(?:\\.\\d+)?) ?(" + unid + ")(?![a-z0-9])"), function (_, a, b, u) { r = { op: "<>", v: Math.min(+a, +b), ate: Math.max(+a, +b), u: u }; return " # "; });
    if (!r) s = s.replace(new RegExp(" (?:exatamente |com )?(?:zero|0|nenhum|sem) ?(mm|milimetros?|focos?)(?![a-z0-9])"), function (_, u) { r = { op: "=", v: 0, u: u }; return " # "; });
    if (!r) s = s.replace(new RegExp(" (" + baixo + ") (?:de |que |do que |a |dos |os )*(\\d+(?:\\.\\d+)?) ?(" + unid + ")(?![a-z0-9])"), function (_, o, v, u) { r = { op: "<", v: +v, u: u }; return " # "; });
    if (!r) s = s.replace(new RegExp(" (" + alto + ") (?:de |que |do que |a |dos |os |ou igual a )*(\\d+(?:\\.\\d+)?) ?(" + unid + ")(?![a-z0-9])"), function (_, o, v, u) { r = { op: ">", v: +v, u: u }; return " # "; });
    if (!r) s = s.replace(new RegExp(" (mais|acima|pelo menos|a partir|menos|abaixo) (?:de |que |do que |a )*(\\d+(?:\\.\\d+)?)" + naoU + "(?= |$)"), function (z, o, v) { if (/^(19|20)\d\d$/.test(v)) return z; r = { op: /menos|abaixo/.test(o) ? "<" : ">", v: +v, u: "" }; return " # "; });
    if (!r) s = s.replace(new RegExp(" (\\d+(?:\\.\\d+)?) ?(" + unid + ")(?![a-z0-9])"), function (_, v, u) { r = { op: ">", v: +v, u: u }; return " # "; });
    return { lim: r, s: s };
  }
  // o valor cabe no limite? e como dizer o limite por extenso
  function cabe(l, x) { return x != null && (l.op === "<" ? x < l.v : l.op === "=" ? Math.abs(x) < .05 : l.op === "<>" ? x >= l.v && x <= l.ate : x >= l.v); }
  function limTxt(l, f) { return l.op === "<" ? "menos de " + f(l.v) : l.op === "=" ? f(0) : l.op === "<>" ? nb(l.v, l.v % 1 ? 1 : 0) + " a " + f(l.ate) : f(l.v) + " ou mais"; }
  function quantos(s) {
    var m = s.match(new RegExp("(?:^| )top ?(\\d{1,2})(?= |$)")) || s.match(new RegExp("(?:^| )" + Nn + " (?:maiores|menores|municipios|cidades|estacoes|territorios|regioes|bacias|rios|(?:dias|meses|anos) mais|primeir\\w+|piores|recordes|eventos)")) ||
      s.match(new RegExp("(?:maiores|menores|municipios|cidades|estacoes|rios) " + Nn + "(?= |$)"));
    var n = m ? num(m[1]) : 0; return n >= 1 && n <= 60 ? n : 0;
  }

  // ---------- lugares ----------
  function lev(a, b, mx) {   // distância de edição, com parada antecipada
    if (Math.abs(a.length - b.length) > mx) return mx + 1; var p = [], pp = null, i, j;   // letras trocadas de lugar ("salvadro") contam como um erro só
    for (j = 0; j <= b.length; j++) p[j] = j;
    for (i = 1; i <= a.length; i++) { var q = [i], mn = i; for (j = 1; j <= b.length; j++) { q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (pp && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) q[j] = Math.min(q[j], pp[j - 2] + 1); if (q[j] < mn) mn = q[j]; } if (mn > mx) return mx + 1; pp = p; p = q; }
    return p[b.length];
  }
  /* entradas: [{k: "texto normalizado", t: tipo, v: valor, nome}], na ordem de preferência entre textos iguais.
     qual = {tipo: /palavra antes que pede esse tipo/} */
  function Lugares(ent, qual, vocab) {
    var mapa = Object.create(null), chaves; ent.forEach(function (e) { if (e.k && e.k.length > 1) (mapa[e.k] = mapa[e.k] || []).push(e); });
    chaves = Object.keys(mapa).sort(function (a, b) { return b.length - a.length; });
    var ini = Object.create(null); chaves.forEach(function (k) { var w = k.split(" ")[0]; (ini[w] = ini[w] || []).push(k); });
    var PRE = "(?:(?:n[oa]s?|d[oa]s?|de|em|para|pr[oa]s?|os?|as?) )?((?:municipios?|cidades?|estac(?:ao|oes)|posto|territorios?|regi(?:ao|oes)|bacias?|biomas?|rpgas?|rios?)(?: d[eoa]s?| hidrograficas?(?: d[eoa]s?)?)? )?(?:de |do |da |em )?";
    function acha(txt) {
      var s = " " + txt + " ", out = [], usado = {};
      var w = txt.split(" "), cand = []; w.forEach(function (x) { (ini[x] || []).forEach(function (k) { if (cand.indexOf(k) < 0) cand.push(k); }); });
      cand.sort(function (a, b) { return b.length - a.length; }).forEach(function (k) {
        var re = new RegExp(" " + PRE + k.replace(/[.\/]/g, "\\$&") + "(?= )"), m = s.match(re); if (!m) return;
        var L = mapa[k], q = (m[1] || "").trim(), e = null;
        if (k === "caem" && !/ (em|de|no|esta|para) caem( |$)|^ caem /.test(s)) return;     // o verbo, não o município
        if (q) Object.keys(qual).some(function (t) { if (qual[t].test(q)) { e = L.filter(function (x) { return x.t === t; })[0]; return !!e; } return false; });
        e = e || L[0]; if (usado[e.t + e.v]) { s = s.replace(re, " # "); return; }
        usado[e.t + e.v] = 1; var i0 = (" " + txt + " ").indexOf(" " + k + " "); out.push({ e: e, i: i0 < 0 ? m.index : i0 });
        s = s.replace(re, q && !(qual[e.t] && qual[e.t].test(q)) ? " " + q + " # " : " # ");   // "estações de Seabra": "estações" continua no texto
      });
      return { L: out.sort(function (a, b) { return a.i - b.i; }).map(function (x) { return x.e; }), s: s.replace(/\s+/g, " ").trim() };
    }
    // nome escrito com erro: compara trechos de 1 a 4 palavras com os nomes
    var COMUNS = /^(tabelas?|graficos?|planilhas?|series?|serie|matriz|dados|completa|completo|historico|historica|excel|baixar|pedras?|pocos?|poco|piadas?|festas?|natal|carnaval|terremoto|geada|granizo|roupa|roupas|carro|viajar|viagem|pescar|pesca|praia|banho|passeio|estrada|enchente|chapada|sertao|semiarido|agreste|litoral|caindo|subindo|maior|menor|cruzar|cruzamento|relacao|conta|todas?|todos?|centro|noite|tarde|manha|madrugada|email|relatorio|imprimir|mostra|mostre|brasil|capital)$/;
    function parecido(txt) {
      var w = txt.split(" "), best = null;
      for (var n = Math.min(5, w.length); n >= 1; n--) for (var i = 0; i + n <= w.length; i++) {
        var p = w.slice(i, i + n).join(" "); if (p.length < 5 || /[#\d]/.test(p) || (n === 1 && (vocab.test(p) || COMUNS.test(p))) || /^(em|no|na|de|do|da|o|a|e|os|as|que|com|por|para) | (em|no|na|de|do|da|o|a|e|que)$/.test(p)) continue;
        var mx = p.length >= 9 ? 2 : 1;
        chaves.forEach(function (k) { if (mapa[k][0].t !== "mun" && mapa[k][0].t !== "rio") return; var d = lev(p, k, mx); if (d <= mx && (!best || d < best.d || (d === best.d && k.length > best.k.length))) best = { d: d, k: k, p: p, e: mapa[k][0] }; });
      }
      return best;
    }
    return { acha: acha, parecido: parecido };
  }
  function km(a, b, c, d) { var r = Math.PI / 180, x = (d - b) * r * Math.cos((a + c) / 2 * r), y = (c - a) * r; return 6371 * Math.sqrt(x * x + y * y); }

  // ---------- caixa e resposta ----------
  function css(R) {
    if (document.getElementById("inema-perg-css")) return; var st = document.createElement("style"); st.id = "inema-perg-css";
    st.textContent = [".pq{border:1px solid #bcd3e8;background:#f3f8fd;border-radius:14px;padding:14px 16px;margin:0 0 14px;color:#1d2733;line-height:1.45}", ".pq *{box-sizing:border-box}",
      ".pq form{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0}", ".pq label.t{flex:1 1 100%;font-weight:700;font-size:1.08rem;color:#0b4f8a}",
      ".pq input{font:inherit;font-size:1rem;flex:1 1 280px;min-width:0;border:1px solid #6b8399;border-radius:10px;padding:10px 12px;background:#fff;color:inherit}",
      ".pq button{font:inherit;cursor:pointer}", ".pq .ir{border:1px solid #0b4f8a;background:#0b4f8a;color:#fff;border-radius:10px;padding:10px 18px;font-weight:600}",
      ".pq .ex{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 0}", ".pq .ex button,.pq .seg button{border:1px solid #b5c9dc;background:#fff;color:#0b4f8a;border-radius:999px;padding:5px 12px;font-size:.92rem;text-align:left}", ".pq .ex button:hover,.pq .seg button:hover{border-color:#0b4f8a}",
      ".pq details.aj{margin:10px 0 0;font-size:.94rem}", ".pq summary{cursor:pointer;color:#0b4f8a;font-weight:600}", ".pq .aj h5{margin:12px 0 5px;font-size:.95rem;color:#1d2733}", ".pq .aj .ex{margin:0}",
      ".pq .rs{background:#fff;border:1px solid #d7dee6;border-radius:12px;padding:14px 16px;margin:12px 0 0;position:relative}", ".pq .rs .x{position:absolute;top:8px;right:10px;border:0;background:none;font-size:1.4rem;line-height:1;color:#5b6773;padding:4px 8px}",
      ".pq .rp{scroll-margin-top:110px}", ".pq .rs h4{margin:0 34px 6px 0;font-size:1rem;color:#5b6773;font-weight:600}", ".pq .rs .dq{font-size:1.55rem;font-weight:700;line-height:1.2;margin:0 0 6px;color:#1d2733}", ".pq .rs p{margin:0 0 8px}",
      ".pq .rs .tb{overflow-x:auto;margin:8px 0}", ".pq .rs table{border-collapse:collapse;width:100%;font-size:.94rem}", ".pq .rs th,.pq .rs td{border-bottom:1px solid #e6ebf0;padding:6px 8px;text-align:left;vertical-align:top}", ".pq .rs th{color:#44505c;background:#f5f7fa;font-weight:600}", ".pq .rs .n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}",
      ".pq .rs th,.pq .rs td,.pq .rs td *{word-break:normal!important;overflow-wrap:normal!important;hyphens:manual!important}", ".pq .rs .c{min-width:7.5em}", ".pq .rs tr.d td{background:#fff6d9}", ".pq .rs td button.lk{border:0;background:none;color:#0b4f8a;text-decoration:underline;padding:0;text-align:left}", ".pq .rs ul.nt{margin:8px 0 0;padding:0 0 0 18px;font-size:.88rem;color:#5b6773}",
      ".pq .ac{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0 0}", ".pq .ac button{border:1px solid #0b4f8a;background:#fff;color:#0b4f8a;border-radius:8px;padding:7px 12px;font-weight:600;font-size:.93rem}", ".pq .ac button:hover{background:#e8f0f8}",
      ".pq .seg{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:12px 0 0;padding:10px 0 0;border-top:1px solid #e6ebf0;font-size:.92rem}", ".pq .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}", ".pq .rs .ft{font-size:.88rem;color:#44505c;margin:0 34px 4px 0}", ".pq .rs h4:focus,.pq .rs h4:focus-visible{outline:none!important}", ".pq .op{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}", ".pq .op button{border:1px solid #0b4f8a;background:#0b4f8a;color:#fff;border-radius:10px;padding:9px 14px;font-weight:600;text-align:left}", ".pq .ac a{border:1px solid #0b4f8a;background:#fff;color:#0b4f8a;border-radius:8px;padding:7px 12px;font-weight:600;font-size:.93rem;text-decoration:none}", ".pq .ac a:hover{background:#e8f0f8}", ".pq .gf{overflow-x:auto}", ".pq .gf svg{display:block;width:100%;height:auto;min-width:420px;max-width:900px}", ".pq .mais{border:0;background:none;color:#0b4f8a;font-weight:600;padding:4px 0}",
      "@media (pointer:coarse){.pq .rs .x{min-width:44px;min-height:44px}.pq .rs td .lk,.pq .rs td a{display:inline-block;padding:10px 0!important}.pq .mais,.pq summary{min-height:44px;padding:10px 0}.pq .ex button,.pq .seg button,.pq .ac button,.pq .ac a,.pq .op button{min-height:44px}}",
      "@media (max-width:700px){.pq .rs .so{display:none}.pq .rs th.n{white-space:normal;min-width:5em}.pq .gf svg{min-width:680px}.pq{padding:12px}.pq>.ex{flex-wrap:nowrap;overflow-x:auto;padding-bottom:4px}.pq>.ex button{flex:none}.pq .ir{flex:1 1 100%}.pq .rs{padding:12px}}",
      "@media print{.pq form,.pq .ex,.pq .aj,.pq .ac,.pq .seg{display:none}}"].join("\n");
    document.head.appendChild(st);
  }
  // barras (chuva) ou linha (nível), com referência opcional
  var CORES = ["#0b4f8a", "#c2571c", "#2e7d32", "#7b3fa0", "#5b6773"];
  function grafico(g) {
    if (g.tipo === "linhas") g.val = [].concat.apply([], g.series.map(function (x) { return x.val; }));
    var n = g.tipo === "linhas" ? g.rot.length : g.val.length, W = 900, H = 240, pe = 46, pd = 8, pt = 14, pb = 40, tudo = g.val.concat(g.ref || [], g.linhas ? g.linhas.map(function (l) { return l.v; }) : []).filter(function (v) { return v != null; }); if (!tudo.length) return "";
    var mx = Math.max.apply(null, tudo), LI = /^linha/.test(g.tipo), mn = LI && !g.zero ? Math.min.apply(null, tudo) : 0; if (LI && !g.zero) { var f = (mx - mn) * .08 || 5; mx += f; mn -= f; } else mx = mx * 1.08 || 1;
    var y = function (v) { return pt + (H - pt - pb) * (1 - (v - mn) / (mx - mn)); }, lw = (W - pe - pd) / n, x = function (i) { return pe + lw * (i + .5); }, h = "", k, passo = Math.pow(10, Math.floor(Math.log10((mx - mn) / 3))), q = (mx - mn) / passo; passo *= q > 12 ? 5 : q > 6 ? 2 : 1;
    for (k = Math.ceil(mn / passo) * passo; k <= mx; k += passo) h += "<line x1='" + pe + "' x2='" + (W - pd) + "' y1='" + y(k).toFixed(1) + "' y2='" + y(k).toFixed(1) + "' stroke='#e3e8ed'/><text x='" + (pe - 6) + "' y='" + (y(k) + 4).toFixed(1) + "' font-size='13' text-anchor='end' fill='#5b6773'>" + nb(k, passo < 1 ? 1 : 0) + "</text>";
    if (g.tipo === "linhas") g.series.forEach(function (q, j) { var p = "", novo = true; q.val.forEach(function (v, i) { if (v == null) { novo = true; return; } p += (novo ? "M" : "L") + x(i).toFixed(1) + " " + y(v).toFixed(1); novo = false; }); h += "<path d='" + p + "' fill='none' stroke='" + CORES[j % 5] + "' stroke-width='2.2' stroke-linejoin='round'" + (j ? " stroke-dasharray='" + ["", "7 3", "2 3", "9 3 2 3", "4 4"][j % 5] + "'" : "") + "/>"; });
    else if (g.tipo === "linha") {
      var p = "", novo = true; g.val.forEach(function (v, i) { if (v == null) { novo = true; return; } p += (novo ? "M" : "L") + x(i).toFixed(1) + " " + y(v).toFixed(1); novo = false; });
      if (g.ref) { var r = "", nv = true; g.ref.forEach(function (v, i) { if (v == null) { nv = true; return; } r += (nv ? "M" : "L") + x(i).toFixed(1) + " " + y(v).toFixed(1); nv = false; }); h += "<path d='" + r + "' fill='none' stroke='#c2771c' stroke-width='2' stroke-dasharray='6 4'/>"; }
      h += "<path d='" + p + "' fill='none' stroke='#0b4f8a' stroke-width='2.2' stroke-linejoin='round'/>";
      if (n <= 40) g.val.forEach(function (v, i) { if (v != null) h += "<circle cx='" + x(i).toFixed(1) + "' cy='" + y(v).toFixed(1) + "' r='3' fill='#0b4f8a'><title>" + esc(g.rot[i]) + ": " + nb(v, g.c) + " " + g.un + "</title></circle>"; });
      (g.linhas || []).forEach(function (l) { h += "<line x1='" + pe + "' x2='" + (W - pd) + "' y1='" + y(l.v).toFixed(1) + "' y2='" + y(l.v).toFixed(1) + "' stroke='" + l.cor + "' stroke-width='1.6' stroke-dasharray='3 3'/><text x='" + (W - pd - 4) + "' y='" + (y(l.v) - 4).toFixed(1) + "' font-size='12' text-anchor='end' fill='" + l.cor + "'>" + esc(l.n) + "</text>"; });
    } else g.val.forEach(function (v, i) {
      var b = Math.max(1, Math.min(lw * .72, 46)), cor = g.marca === i ? "#b35f00" : "#2f7fc1";
      if (v != null) h += "<rect x='" + (x(i) - b / 2).toFixed(1) + "' y='" + y(v).toFixed(1) + "' width='" + b.toFixed(1) + "' height='" + Math.max(0, y(0) - y(v)).toFixed(1) + "' fill='" + cor + "'><title>" + esc(g.rot[i]) + ": " + nb(v, g.c == null ? 1 : g.c) + " " + g.un + (g.ref && g.ref[i] != null ? " (" + (g.refn || "média") + ": " + nb(g.ref[i], 0) + ")" : "") + "</title></rect>" + (n <= 14 ? "<text x='" + x(i).toFixed(1) + "' y='" + (y(v) - 4).toFixed(1) + "' font-size='13' text-anchor='middle' fill='#1d2733'>" + nb(v, v < 10 ? 1 : 0) + "</text>" : "");
      if (g.ref && g.ref[i] != null) h += "<line x1='" + (x(i) - b * .62).toFixed(1) + "' x2='" + (x(i) + b * .62).toFixed(1) + "' y1='" + y(g.ref[i]).toFixed(1) + "' y2='" + y(g.ref[i]).toFixed(1) + "' stroke='#c2771c' stroke-width='2.5'/>";
    });
    var salto = Math.max(1, Math.ceil(n * 62 / (W - pe - pd))); g.rot.forEach(function (t, i) { if (i % salto === 0) h += "<text x='" + x(i).toFixed(1) + "' y='" + (H - 20) + "' font-size='13' text-anchor='middle' fill='#44505c'>" + esc(t) + "</text>"; });
    return "<div class='gf' tabindex='0' role='region' aria-label='Gráfico; role para os lados'><svg viewBox='0 0 " + W + " " + H + "' role='img' aria-label='" + esc((g.titulo || "Gráfico") + ". De " + nb(Math.min.apply(null, tudo), 1) + " a " + nb(Math.max.apply(null, tudo), 1) + " " + (g.un || "") + "; os valores estão na tabela.") + "'>" + h + "</svg></div><p style='font-size:.86rem;color:#5b6773'>" + esc(g.titulo || "") + (g.tipo === "linhas" ? " · " + g.series.map(function (q, j) { return "<span style='color:" + CORES[j % 5] + ";font-weight:600'>" + (j ? "tracejado" : "cheio") + ": " + esc(q.n) + "</span>"; }).join(" · ") : "") + (g.ref ? " · <span style='color:#a85f0c'>traço laranja: " + esc(g.refn || "média") + "</span>" : "") + "</p>";
  }
  var SEQ = 0;
  function limpo(h) { return String(h || "").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;/g, "'").replace(/&quot;/g, '"'); }
  function caixa(o) {   // o = {el, exemplos, ajuda, dica, responde(texto, anterior, assunto), assunto (id do painel, para levar a pergunta de outro assunto ao campo único), baixa(nome, linhas), arquivo}
    css(); var EL = o.el, ANT = null, vez = 0, ID = "pq-i" + (SEQ++); EL.className = "pq";
    EL.innerHTML = "<form role='search'><label class='t' for='" + ID + "'>" + esc(o.titulo) + "</label><input id='" + ID + "' type='text' autocomplete='off' enterkeyhint='search' placeholder='" + esc(o.dica) + "'><button type='submit' class='ir'>Perguntar</button></form><div class='sr' role='status' aria-live='polite'></div><div class='rp'></div>" +
      "<div class='ex' role='group' aria-label='Exemplos'>" + o.exemplos.map(function (e) { return "<button type='button' data-q='" + esc(e) + "'>" + esc(e) + "</button>"; }).join("") + "</div>" +
      "<details class='aj'><summary>Tudo o que dá para perguntar</summary>" + o.ajuda.map(function (a) { return "<h5>" + esc(a[0]) + "</h5><div class='ex'>" + a[1].map(function (e) { return "<button type='button' data-q='" + esc(e) + "'>" + esc(e) + "</button>"; }).join("") + "</div>"; }).join("") + "<p style='margin:12px 0 0;color:#5b6773'>" + o.nota + "</p></details>";
    var inp = EL.querySelector("input"), rp = EL.querySelector(".rp"), sr = EL.querySelector(".sr"), R = null, NL = 10;
    function resp(txt, mod) {   // no painel: o assunto dele responde primeiro; o que for de outro assunto vai para o campo único
      if (!o.assunto) return o.responde(txt, ANT, mod);
      return campo().then(function (C) { return C.responde(txt, ANT, mod, { pagina: o.assunto, local: { id: o.assunto, responde: o.responde } }); }, function () { return o.responde(txt, ANT); });
    }
    function cl(c, j, cols) { var a = c.n ? "n" : c.t ? "c" : "", k = j > 0 && cols[j - 1].t && cols.length > 2 && /^(Território|Município)$/.test(c.t); return k ? " class='" + a + " so'" : a ? " class='" + a + "'" : ""; }
    function linha(l, i, cols) { return "<tr" + (l.d ? " class='d'" : "") + ">" + (l.c || l).map(function (v, j) { var c = cols[j] || {}, t = v && v.url ? "<a href='" + esc(v.url) + "'>" + esc(v.t) + "</a>" : v && v.est ? "<button type='button' class='lk' data-e='" + esc(v.est) + "'>" + esc(v.t) + "</button>" : v && v.q ? "<button type='button' class='lk' data-q='" + esc(v.q) + "'>" + esc(v.t) + "</button>" : typeof v === "number" ? nb(v, c.c || 0) : v == null ? "–" : esc(v); return "<td" + cl(c, j, cols) + ">" + t + "</td>"; }).join("") + "</tr>"; }
    function desenha(todas) {
      var t = R.tab, lim = todas ? (NL = NL + 100) : (NL = 10), h = "<button type='button' class='x' aria-label='Fechar a resposta'>×</button>" + (R.fonte ? "<div class='ft'><b>" + esc(R.fonte.nome) + "</b>" + (R.fonte.tipo ? " · " + esc(R.fonte.tipo) : "") + (R.fonte.ate ? " · " + esc(R.fonte.ate) : "") + "</div>" : "") + (R.titulo ? "<h4 tabindex='-1' style='outline:none!important;box-shadow:none!important'>" + esc(R.titulo) + "</h4>" : "") + (R.destaque ? "<div class='dq'>" + R.destaque + "</div>" : "") + (R.frase && R.frase.trim() ? "<p>" + R.frase.replace(/ {2,}/g, " ").trim() + "</p>" : "") + (R.graf ? grafico(R.graf) : "") + (R.graf2 ? grafico(R.graf2) : "") + (R.opcoes ? "<div class='op'>" + R.opcoes.map(function (x) { return "<button type='button' data-q='" + esc(x.q) + "' data-m='" + esc(x.m || "") + "'>" + esc(x.t) + "</button>"; }).join("") + "</div>" : "");
      if (t && t.lin.length) h += "<div class='tb' tabindex='0' role='region' aria-label='Tabela da resposta; role para os lados'><table><thead><tr>" + t.cols.map(function (c, j) { return "<th" + cl(c, j, t.cols) + ">" + esc(c.t) + "</th>"; }).join("") + "</tr></thead><tbody>" + t.lin.slice(0, lim).map(function (l, i) { return linha(l, i, t.cols); }).join("") + "</tbody></table></div>" + (t.lin.length > lim ? "<button type='button' class='mais'>Mostrar mais linhas (" + lim + " de " + t.lin.length + ")</button>" : "");
      if (R.notas && R.notas.length) h += "<ul class='nt'>" + R.notas.map(function (n) { return "<li>" + n + "</li>"; }).join("") + "</ul>";
      var ac = (R.acoes || []).slice(); h += "<div class='ac'>" + ac.map(function (a, i) { return a.url ? "<a href='" + esc(a.url) + "'>" + esc(a.t) + "</a>" : "<button type='button' data-a='" + i + "'>" + esc(a.t) + "</button>"; }).join("") + (t && t.lin.length ? "<button type='button' data-a='csv'>Baixar tabela (CSV, " + t.lin.length + (t.lin.length === 1 ? " linha" : " linhas") + ")</button>" : "") + (R.graf && window.INEMA && INEMA.png ? "<button type='button' data-a='png'>Baixar gráfico (imagem)</button>" : "") + (R.Q ? "<button type='button' data-a='link'>Copiar link da resposta</button>" : "") + "</div>";
      if (R.seguir && R.seguir.length) h += "<div class='seg'><span>Pergunte também:</span>" + R.seguir.map(function (e) { return "<button type='button' data-q='" + esc(e) + "'>" + esc(e) + "</button>"; }).join("") + "</div>";
      if (R.tambem && R.tambem.length) h += "<div class='seg'><span>A mesma pergunta em:</span>" + R.tambem.map(function (x) { return "<button type='button' data-q='" + esc(x.q) + "' data-m='" + esc(x.m) + "'>" + esc(x.t) + "</button>"; }).join("") + "</div>";
      rp.innerHTML = "<div class='rs'>" + h + "</div>";
    }
    function pergunta(txt, rola, mod) {
      txt = String(txt || "").trim(); if (!txt) return; inp.value = txt; var v = ++vez, t0 = setTimeout(function () { if (v === vez) rp.innerHTML = "<div class='rs'><p>Procurando nos dados…</p></div>"; }, 250);
      return Promise.resolve().then(function () { return resp(txt, mod); }).then(function (r) {
        clearTimeout(t0); if (v !== vez) return; R = r; if (r.Q) ANT = r.Q; desenha(false); if (r.Q && o.url) o.url(txt);
        sr.textContent = [r.fonte && r.fonte.nome, r.titulo, limpo(r.destaque), limpo(r.frase)].filter(Boolean).join(". ").slice(0, 400);   // o leitor de tela ouve o resumo, não a tabela inteira
        if (rola) { var h4 = rp.querySelector("h4"); if (h4) h4.focus({ preventScroll: true }); rp.scrollIntoView({ behavior: window.matchMedia && matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth", block: "nearest" }); } return r; })
        .catch(function (e) { clearTimeout(t0); if (v !== vez) return; if (window.console) console.error(e); R = { titulo: "Não consegui responder agora", frase: "Os dados não carregaram ou a pergunta saiu do esperado. Tente de novo ou escolha um dos exemplos." }; desenha(false); return R; });
    }
    EL.querySelector("form").addEventListener("submit", function (e) { e.preventDefault(); pergunta(inp.value, true); });
    EL.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b || b.type === "submit") return;
      if (b.classList.contains("x")) { rp.innerHTML = ""; ANT = null; vez++; if (o.url) o.url(null); inp.value = ""; inp.focus(); return; }
      if (b.classList.contains("mais")) { var j0 = NL; desenha(true); var ln = rp.querySelectorAll(".tb tbody tr")[j0]; if (ln) { ln.tabIndex = -1; ln.focus({ preventScroll: true }); } return; }
      if (b.dataset.q) { var d = b.closest("details"); if (d) d.open = false; return pergunta(b.dataset.q, true, b.dataset.m || null); }
      if (b.dataset.e) return o.abre(b.dataset.e);
      var a = b.dataset.a; if (a == null) return;
      if (a === "csv") return o.baixa(o.arquivo + ".csv", [R.tab.cols.map(function (c) { return c.t; })].concat(R.tab.lin.map(function (l) { return (l.c || l).map(function (v, j) { return v && (v.est || v.q || v.url) ? v.t : typeof v === "number" ? String(Math.round(v * 100) / 100).replace(".", ",") : v; }); })).concat([[], ["Consulta: " + limpo(R.titulo)], ["Fonte: " + (R.fonte ? [R.fonte.nome, R.fonte.tipo, R.fonte.ate].filter(Boolean).join(", ") : "INEMA, Tempo e Clima")]]));
      if (a === "png") { var sv = rp.querySelector(".gf svg"); if (!sv) return; var cp = sv.cloneNode(true), g0 = document.createElementNS("http://www.w3.org/2000/svg", "g"), tx = function (y, s, t, c) { var x = document.createElementNS("http://www.w3.org/2000/svg", "text"); x.setAttribute("x", 8); x.setAttribute("y", y); x.setAttribute("font-size", s); x.setAttribute("font-family", "sans-serif"); x.setAttribute("fill", c); x.textContent = t; return x; };   // a imagem leva o título e a fonte
        while (cp.firstChild) g0.appendChild(cp.firstChild); g0.setAttribute("transform", "translate(0,46)"); cp.setAttribute("viewBox", "0 0 900 306"); cp.setAttribute("font-family", "sans-serif"); cp.appendChild(tx(20, 17, limpo(R.titulo).slice(0, 95), "#1d2733")); cp.appendChild(tx(39, 13, limpo((R.graf.titulo || "") + (R.graf.series ? " · " + R.graf.series.map(function (q, j) { return (j ? "tracejado: " : "cheio: ") + q.n; }).join(", ") : "") + (R.fonte ? " · " + R.fonte.nome + (R.fonte.ate ? ", " + R.fonte.ate : "") : "") + " · INEMA").slice(0, 145), "#5b6773")); cp.appendChild(g0); return INEMA.png("grafico.png", cp, { largura: 900, altura: 306 }); }
      if (a === "link") { var u = o.link ? o.link(inp.value) : location.href; (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(function () { b.textContent = "Link copiado"; }, function () { window.prompt("Copie o link:", u); }); return; }
      R.acoes[+a].f();
    });
    return { pergunta: pergunta };
  }
  // pasta desta versão (mesmo commit): serve para buscar, só quando preciso, o campo único (perguntas/campo.js) e os módulos dos assuntos
  var AQUI = /^(.*\/)comum\/perguntas\.js/.exec((document.currentScript || {}).src || ""), BASE = AQUI ? AQUI[1] : "https://cdn.jsdelivr.net/gh/aldirioalmeida-cpu/previsao-municipios-ba@main/", SCR = {};
  function script(arq) { return SCR[arq] = SCR[arq] || new Promise(function (ok, er) { var s = document.createElement("script"); s.src = BASE + arq; s.onload = ok; s.onerror = function () { delete SCR[arq]; er(new Error("não carregou " + arq)); }; document.head.appendChild(s); }); }
  function campo() { return script("perguntas/campo.js").then(function () { return window.INEMA_CAMPO; }); }
  window.INEMA_PERG = { BASE: BASE, script: script, campo: campo, MUN: MUN, MES: MES, MES3: MES3, esc: esc, nb: nb, norm: norm, abrev: abrev, limpo: limpo, D: D, soma: soma, dias: dias, dim: dim, dt: dt, dBR: dBR, mesNome: mesNome, hojeBA: hojeBA, per: per, tMes: tMes, tAno: tAno, ultima: ultima, tempos: tempos, limite: limite, cabe: cabe, limTxt: limTxt, pascoa: pascoa, quantos: quantos, Lugares: Lugares, km: km, caixa: caixa };
})();
