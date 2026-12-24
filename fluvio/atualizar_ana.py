"""
Robô do painel "Rios da Bahia": níveis (cota) e vazões das estações fluviométricas telemétricas da ANA na Bahia.

Uso: python fluvio/atualizar_ana.py --dados <pasta com o conteúdo anterior do ramo fluvio-dados>
Credenciais: ANA_IDENTIFICADOR e ANA_SENHA (segredos do GitHub).

Gera em <dados>/fluvio/:
  info.json         data da atualização, última medição, contagens
  estacoes.json     uma linha por estação: cadastro + situação atual (cota, vazão, variação em 6 e 24 h, tendência,
                    extremos de 30 dias e, quando já houver histórico, o percentil da cota no mês)
  serie/<cod>.json  série horária dos últimos 30 dias (cota em cm, vazão em m³/s, chuva em mm)
  hist/<cod>.json   histórico diário de cotas (série convencional e telemetria antiga) e percentis mensais, já sem os
                    valores impossíveis; formato compacto e regra de limpeza em historico.py
  inventario.json   cadastro das estações (renovado uma vez por semana)

Horários: os da ANA (hora de Brasília). Dados telemétricos brutos, sem consistência.
Só biblioteca padrão.
"""
import argparse, calendar, datetime as dt, glob, gzip, json, os, re, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ana import ANA, log
import historico as hz
import sinais

FUSO = dt.timezone(dt.timedelta(hours=-3))
DIAS = 30                    # dias guardados na série horária
LOTE = 10                    # estações por consulta (limite da ANA)
ORC_HIST = 40                # consultas de histórico por execução (o histórico completa aos poucos)
ANOS_HIST = 15               # anos de histórico buscados por estação
ANOS_PCT = 30                # percentis mensais calculados com os últimos 30 anos (evita réguas antigas)
MESES_ARQ = 3                # meses guardados em fluvio/mensal (o corrente e os 2 anteriores são completados)
ORC_MES = 10                 # consultas de telemetria antiga por execução para completar os meses anteriores
PRAZO_CARGA = 30 * 60        # execução de carga (--carga-dias): tempo máximo para completar os meses anteriores
ORC_LAC = 60                # janelas de 30 dias de telemetria antiga por execução normal (preenche a lacuna do histórico)
EXTRA_LAC = 12 * 60         # tempo (s) além de PRAZO_S que a execução normal pode usar só na telemetria antiga
LOTE_LAC = 5                # estações por janela de 30 dias
PAR_LAC = 3                 # janelas consultadas ao mesmo tempo
TELE_DESDE = dt.date(1999, 12, 31)   # piso da busca da telemetria antiga (a busca para antes, quando acaba o dado)
VAZIAS_FIM = 12             # janelas seguidas sem dado para dar a telemetria antiga da estação por encerrada
MAIS_VAZIAS = 60            # estação que fechou sem nenhum dado: reabre e procura mais 60 janelas (5 anos) para trás
PRAZO_TEL = 10 * 60         # até aqui (s) a telemetria pode completar a série de 30 dias
PRAZO_S = 18 * 60            # tempo máximo de consultas por execução (o histórico usa o que sobrar)


def num(x):
    try:
        v = float(str(x).replace(",", "."))
        return v if v == v else None
    except (TypeError, ValueError):
        return None


def carrega(p, padrao):
    try:
        with open(p, encoding="utf-8") as f:
            return json.load(f)
    except Exception:  # noqa
        return padrao


def salva(p, obj):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p + ".tmp", "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(p + ".tmp", p)


def hora(s):
    """'2026-12-04 06:45:00.0' -> datetime (hora de Brasília, sem fuso)"""
    return dt.datetime.strptime(s[:16], "%Y-%m-%d %H:%M")


FILTRO = 2   # versão do critério de seleção (mudar força a renovação do cadastro)
URL_TELE = "https://telemetriaws1.ana.gov.br/ServiceANA.asmx/ListaEstacoesTelemetricas?statusEstacoes=&origem="


def tipo_estacao(nome):
    """classificação pelo nome (padrão da ANA/INEMA): rio | montante | jusante | reservatorio
    montante: rio acima de açude/barragem (água que chega ao reservatório);
    jusante: rio abaixo de açude/barragem (reflete a liberação do reservatório);
    reservatorio: régua no próprio lago (nível do açude/barragem)."""
    n = re.sub(r"\s+", " ", (nome or "").upper())
    if re.search(r"\b(MONTANTE|MONT)\b", n):
        return "montante"
    if re.search(r"\b(JUSANTE|JUS)\b", n):
        return "jusante"
    if re.match(r"\s*(A[ÇC]UDE|BARRAGEM|RESERVAT[ÓO]RIO|LAGO|REPRESA)\b", n) or re.search(r"\b(BARRAMENTO|RESERVAT[ÓO]RIO)\b", n):
        return "reservatorio"
    return "rio"


def de_rio(t):
    """estação da lista pública da telemetria que mede nível de água superficial (exclui poços)"""
    return t.get("origem") != "Poços"


def lista_telemetria():
    """lista pública das estações telemétricas da ANA na Bahia, em qualquer situação -> {código: dados}"""
    import urllib.request, xml.etree.ElementTree as ET
    try:
        with urllib.request.urlopen(urllib.request.Request(URL_TELE, headers={"User-Agent": "painel-rios"}), timeout=180) as r:
            raiz = ET.fromstring(r.read())
    except Exception as ex:  # noqa
        log(f"lista pública da telemetria indisponível ({ex}); usa a anterior"); return None
    out = {}
    for tb in raiz.iter():
        if not tb.tag.endswith("Table"):
            continue
        d = {ch.tag.split("}")[-1]: (ch.text or "").strip() for ch in tb}
        if not d.get("Municipio-UF", "").endswith("-BA") or not d.get("CodEstacao"):
            continue
        out[d["CodEstacao"]] = {"n": d.get("NomeEstacao", ""), "rio": d.get("NomeRio"), "mun": d.get("Municipio-UF", "")[:-3],
                                "la": num(d.get("Latitude")), "lo": num(d.get("Longitude")), "op": ((d.get("Operadora") or "").split(" - ") + [""])[1][:40] or None,
                                "origem": d.get("Origem"), "status": d.get("StatusEstacao")}
    log(f"lista pública da telemetria: {len(out)} estações na Bahia")
    return out


URL_DADOS = "https://telemetriaws1.ana.gov.br/ServiceANA.asmx/DadosHidrometeorologicos?codEstacao={c}&dataInicio={i}&dataFim={f}"


def dados_publicos(c, ini, fim):
    """leituras da estação no serviço público da telemetria da ANA (sem senha), no formato da API nova.
    Reserva para estações que a API nova não devolve (ex.: açudes marcados "em manutenção" que seguem transmitindo).
    Só cota e vazão: a chuva desse serviço não tem o mesmo critério da API nova."""
    import urllib.request, xml.etree.ElementTree as ET
    url = URL_DADOS.format(c=c, i=ini.strftime("%d/%m/%Y"), f=fim.strftime("%d/%m/%Y"))
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "painel-rios"}), timeout=60) as r:
        raiz = ET.fromstring(r.read())
    out = []
    for tb in raiz.iter():
        if not tb.tag.endswith("DadosHidrometereologicos"):
            continue
        d = {ch.tag.split("}")[-1]: (ch.text or "").strip() for ch in tb}
        if d.get("DataHora") and num(d.get("Nivel")) is not None:
            out.append({"Data_Hora_Medicao": d["DataHora"], "Cota_Adotada": d.get("Nivel"), "Vazao_Adotada": d.get("Vazao") or None})
    return out


def cadastro(x):
    return {"c": str(x["codigoestacao"]), "n": (x.get("Estacao_Nome") or "").strip().title(),
            "rio": (x.get("Rio_Nome") or "").strip().title() or None, "mun": (x.get("Municipio_Nome") or "").strip().title() or None,
            "sub": (x.get("Sub_Bacia_Nome") or "").strip().title() or None, "bac": (x.get("Bacia_Nome") or "").strip().title() or None,
            "la": num(x.get("Latitude")), "lo": num(x.get("Longitude")), "area": num(x.get("Area_Drenagem")),
            "op": x.get("Operadora_Sigla"), "resp": x.get("Responsavel_Sigla"), "alt": num(x.get("Altitude")),
            "conv": str(x.get("Tipo_Estacao_Escala")) == "1" or bool(x.get("Data_Periodo_Escala_Inicio"))}


# ---------------------------------------------------------------- série horária
def junta(serie, regs, agora, so_vazios=False):
    """acrescenta registros de 15 min à série horária (cota e vazão: última leitura da hora; chuva: soma).
    so_vazios: só preenche as horas ainda sem valor (revisão por data de atualização, que pode trazer só parte
    dos registros de uma hora e não deve sobrescrever a soma da chuva nem a cota já guardadas)"""
    ini = (agora - dt.timedelta(days=DIAS)).replace(minute=0, second=0, microsecond=0)
    n = DIAS * 24 + 1
    velho = serie or {}
    cota, vaz, chu = [None] * n, [None] * n, [None] * n
    if velho.get("t0"):
        t0 = dt.datetime.strptime(velho["t0"], "%Y-%m-%dT%H:%M")
        desl = int((t0 - ini).total_seconds() // 3600)
        for k in range(len(velho.get("cota", []))):
            j = k + desl
            if 0 <= j < n:
                cota[j] = velho["cota"][k]; vaz[j] = velho["vazao"][k]; chu[j] = velho["chuva"][k]
    soma, ult, lidos = {}, {}, []
    for r in regs:
        try:
            t = hora(r["Data_Hora_Medicao"])
        except Exception:  # noqa
            continue
        j = int((t.replace(minute=0) - ini).total_seconds() // 3600)
        if not (0 <= j < n) or t > agora + dt.timedelta(hours=1):
            continue
        c, v, p = num(r.get("Cota_Adotada")), num(r.get("Vazao_Adotada")), num(r.get("Chuva_Adotada"))
        if cota_valida(c):
            lidos.append((t, j, c, v))
        if p is not None and 0 <= p <= LIM_CHUVA_15:    # acima disso é fisicamente implausível em 15 min
            soma.setdefault(j, {})[t] = p
    for t, j, c, v in sem_picos(lidos):
        if j not in ult or t >= ult[j][0]:
            ult[j] = (t, c, v)
    if so_vazios:
        ult = {j: x for j, x in ult.items() if cota[j] is None}
        soma = {j: d for j, d in soma.items() if chu[j] is None}
    for j, (t, c, v) in ult.items():
        cota[j] = round(c, 1); vaz[j] = round(v, 2) if v is not None else vaz[j]
    for j, d in soma.items():
        chu[j] = round(sum(d.values()), 1)
    out = {"t0": ini.strftime("%Y-%m-%dT%H:%M"), "passo_h": 1, "cota": cota, "vazao": vaz, "chuva": chu}
    # instante real da última leitura de cota (a série é horária; a tabela do boletim mostra a hora exata)
    tu = max((t for t, _c, _v in ult.values()), default=None)
    if tu is not None and (not velho.get("tu") or tu.strftime("%Y-%m-%dT%H:%M") > velho["tu"]):
        out["tu"] = tu.strftime("%Y-%m-%dT%H:%M")
    elif velho.get("tu"):
        out["tu"] = velho["tu"]
    if velho.get("espera"):
        out["espera"] = velho["espera"]                 # leituras à espera de confirmação (limpa_serie)
    if velho.get("ate"):
        out["ate"] = velho["ate"]   # até que data a série já foi completada para trás
    return out


LIM_CHUVA_15 = 60      # mm em 15 min


def cota_valida(c):
    """descarta códigos de erro (9999, 99999 etc.). Réguas de rio ficam abaixo de 5000 cm; as de açude da rede
    Açudes do Semiárido vêm em altitude da água (ex.: 49316 cm = 493,16 m), por isso o limite vai a 150000 cm."""
    return c is not None and -500 < c < 150000 and c not in (9998, 9999, 99998, 99999)


LIM_PICO = 50          # cm entre leituras vizinhas (até 1 h) para considerar pico isolado


def sem_picos(lidos):
    """remove picos isolados de cota: leitura que se afasta mais de LIM_PICO das duas vizinhas,
    enquanto as vizinhas concordam entre si (o nível vai e volta). Subidas reais não voltam e são mantidas."""
    lidos = sorted(lidos, key=lambda x: x[0])
    fora = set()
    for i in range(1, len(lidos) - 1):
        (ta, _, ca, _), (tb, _, cb, _), (tc, _, cc, _) = lidos[i - 1], lidos[i], lidos[i + 1]
        if (tc - ta) > dt.timedelta(hours=1):
            continue
        if abs(cb - ca) > LIM_PICO and abs(cb - cc) > LIM_PICO and abs(cc - ca) < LIM_PICO / 2:
            fora.add(i)
    return [x for i, x in enumerate(lidos) if i not in fora]


LIM_FORA = 1500        # cm: acima disso a leitura é de outra escala (dígito trocado, código da outra régua...)


def limpa_serie(s):
    """série horária guardada: tira a leitura isolada que está a mais de LIM_FORA das vizinhas, seja qual for o intervalo entre
    elas (nos açudes lidos 1 ou 2 vezes por dia o filtro sem_picos, de até 1 h, nunca age). A leitura mais recente não tem
    vizinha à direita: fica em espera ("espera") e só entra quando 3 leituras seguidas confirmam a escala nova."""
    if not s or not s.get("t0"):
        return 0
    t0 = dt.datetime.strptime(s["t0"], "%Y-%m-%dT%H:%M"); cota = s["cota"]; n = len(cota)
    for t, v in s.pop("espera", []):                    # devolve as que estavam em espera, para julgar de novo
        j = int((dt.datetime.strptime(t, "%Y-%m-%dT%H:%M") - t0).total_seconds() // 3600)
        if 0 <= j < n and cota[j] is None:
            cota[j] = v
    idx = [k for k, v in enumerate(cota) if v is not None]
    grupos = []                                         # trechos seguidos na mesma escala
    for k in idx:
        if grupos and abs(cota[k] - cota[grupos[-1][-1]]) <= LIM_FORA:
            grupos[-1].append(k)
        else:
            grupos.append([k])
    if len(grupos) < 2 or max(len(g) for g in grupos) < 3:
        return 0                                        # uma escala só, ou leituras demais misturadas para saber qual vale
    fora, espera = 0, []
    for g, ks in enumerate(grupos):
        ant = next((x for x in reversed(grupos[:g]) if len(x) >= 3), None); seg = next((x for x in grupos[g + 1:] if len(x) >= 3), None)
        if len(ks) >= 3 or (ant and abs(cota[ks[0]] - cota[ant[-1]]) <= LIM_FORA) or (seg and abs(cota[ks[-1]] - cota[seg[0]]) <= LIM_FORA):
            continue                                    # trecho firme, ou leitura na mesma escala do trecho firme vizinho
        if g == len(grupos) - 1:                        # as últimas leituras, ainda sem confirmação
            espera = [[(t0 + dt.timedelta(hours=k)).strftime("%Y-%m-%dT%H:%M"), cota[k]] for k in ks]
        for k in ks:
            cota[k] = None; fora += 1
            if k < len(s.get("vazao") or []):
                s["vazao"][k] = None
    if espera:
        s["espera"] = espera
    return fora


def meses_atras(agora, n):
    a, m = agora.year, agora.month - n
    while m < 1:
        a, m = a - 1, m + 12
    return a, m


def mes_vazio(a, m):
    ini = dt.datetime(a, m, 1)
    fim = dt.datetime(a + (m == 12), m % 12 + 1, 1)
    nh = int((fim - ini).total_seconds() // 3600)
    return {"t0": ini.strftime("%Y-%m-%dT%H:%M"), "passo_h": 1, "cota": [None] * nh, "vazao": [None] * nh, "chuva": [None] * nh, "janelas": []}


def mensal(P, EST, series, api, agora, t_ini, carga=False):
    """Guarda a série horária de cada mês (os 30 dias da série cobrem só parte do mês) e completa os meses
    anteriores pela telemetria da ANA, em janelas de 21 dias, para o boletim mensal."""
    meses = [meses_atras(agora, k) for k in range(MESES_ARQ)]
    arq = lambda a, m, c: os.path.join(P, "mensal", f"{a:04d}-{m:02d}", c + ".json")
    # a) copia a série dos últimos 30 dias para os meses que ela cobre
    for e in EST:
        s = series.get(e["c"])
        if not s or not s.get("t0"):
            continue
        t0 = dt.datetime.strptime(s["t0"], "%Y-%m-%dT%H:%M")
        for a, m in meses[:2]:
            mm = carrega(arq(a, m, e["c"]), None) or mes_vazio(a, m)
            m0 = dt.datetime.strptime(mm["t0"], "%Y-%m-%dT%H:%M"); n = len(mm["cota"]); mud = False
            for k in range(len(s["cota"])):
                j = int(((t0 + dt.timedelta(hours=k)) - m0).total_seconds() // 3600)
                if 0 <= j < n:
                    for campo in ("cota", "vazao", "chuva"):
                        v = (s.get(campo) or [None] * len(s["cota"]))[k]
                        if v is not None and mm[campo][j] != v:
                            mm[campo][j] = v; mud = True
            if limpa_serie(mm):
                mud = True
            if mud:
                salva(arq(a, m, e["c"]), mm)
    # b) meses anteriores: busca a telemetria antiga das estações com o mês incompleto.
    #    Por padrão, o mês corrente e os 2 anteriores; com uma carga (fluvio/mensal/carga.json, gravado por --carga-dias),
    #    desde a data pedida, e as execuções seguintes continuam até completar.
    #    Janelas por mês: 30 dias terminando no dia 30 (ou no último dia) e, nos meses de 31 dias, 2 dias terminando no 31.
    hoje = agora.date()
    cg = carrega(os.path.join(P, "mensal", "carga.json"), {})
    desde = dt.date.fromisoformat(cg["desde"]) if cg.get("desde") else dt.date(*meses[-1], 1)
    lista, (a, m) = [], (desde.year, desde.month)
    while (a, m) <= (agora.year, agora.month):
        lista.append((a, m)); a, m = (a + (m == 12), m % 12 + 1)
    pend = []
    for a, m in lista:
        ult = (dt.date(a + (m == 12), m % 12 + 1, 1) - dt.timedelta(days=1)).day
        jans = [(dt.date(a, m, min(30, ult)), "DIAS_30", 29)] + ([(dt.date(a, m, 31), "DIAS_2", 1)] if ult == 31 else [])
        for jan, rng, vol in jans:
            if jan >= hoje or jan < desde:
                continue
            for e in EST:
                s = series.get(e["c"])
                if not s or not any(v is not None for v in s["cota"]):
                    continue
                if jan - dt.timedelta(days=vol) > dt.datetime.strptime(s["t0"], "%Y-%m-%dT%H:%M").date():
                    continue                       # a série dos últimos 30 dias já cobre a janela inteira
                mm = carrega(arq(a, m, e["c"]), None)
                if mm and jan.isoformat() in mm.get("janelas", []):
                    continue
                pend.append((a, m, jan.isoformat(), rng, e["c"]))
    orc, prazo = (10 ** 6, PRAZO_CARGA) if carga else (ORC_MES, PRAZO_S)
    feitas = falhas = 0
    while pend and feitas < orc and time.time() - t_ini < prazo:
        a, m, jan, rng = pend[0][:4]
        lote = [x[4] for x in pend if x[:4] == (a, m, jan, rng)][:5 if rng == "DIAS_30" else 10]
        feitas += 1
        try:
            regs = api.get("HidroinfoanaSerieTelemetricaAdotada/v2", {"Codigos_Estacoes": ",".join(lote), "Tipo Filtro Data": "DATA_LEITURA",
                           "Data de Busca (yyyy-MM-dd)": jan, "Range Intervalo de busca": rng}, tentativas=1, timeout=150)
        except Exception as ex:  # noqa
            log(f"mensal {a}-{m:02d}: janela até {jan} falhou: {ex}")
            falhas += 1
            if falhas >= 3:
                break                              # ANA instável: continua na próxima execução
            pend = pend[len(lote):] + [x for x in pend[:len(lote)]]   # tenta as outras antes de repetir esta
            continue
        por = {}
        for r in regs:
            por.setdefault(str(r.get("codigoestacao")), []).append(r)
        for c in lote:
            mm = carrega(arq(a, m, c), None) or mes_vazio(a, m)
            m0 = dt.datetime.strptime(mm["t0"], "%Y-%m-%dT%H:%M"); n = len(mm["cota"])
            lidos, soma = [], {}
            for r in por.get(c, []):
                try:
                    t = hora(r["Data_Hora_Medicao"])
                except Exception:  # noqa
                    continue
                j = int((t.replace(minute=0) - m0).total_seconds() // 3600)
                if not 0 <= j < n:
                    continue
                cv, vv, pv = num(r.get("Cota_Adotada")), num(r.get("Vazao_Adotada")), num(r.get("Chuva_Adotada"))
                if cota_valida(cv):
                    lidos.append((t, j, cv, vv))
                if pv is not None and 0 <= pv <= LIM_CHUVA_15:
                    soma.setdefault(j, {})[t] = pv
            ult = {}
            for t, j, cv, vv in sem_picos(lidos):
                if j not in ult or t >= ult[j][0]:
                    ult[j] = (t, cv, vv)
            for j, (t, cv, vv) in ult.items():
                if mm["cota"][j] is None:
                    mm["cota"][j] = round(cv, 1)
                if vv is not None and mm["vazao"][j] is None:
                    mm["vazao"][j] = round(vv, 2)
            for j, d in soma.items():
                if mm["chuva"][j] is None:
                    mm["chuva"][j] = round(sum(d.values()), 1)
            # janela recente sem nenhum registro: pode ser falha da ANA; só fecha na 3ª vez
            vz = mm.setdefault("vazias", {})
            if not por.get(c) and jan >= (hoje - dt.timedelta(days=60)).isoformat() and vz.get(jan, 0) < 2:
                vz[jan] = vz.get(jan, 0) + 1
            else:
                vz.pop(jan, None); mm["janelas"] = sorted(set(mm.get("janelas", [])) | {jan})
            if not vz: mm.pop("vazias", None)
            salva(arq(a, m, c), mm)
        pend = [x for x in pend if not (x[:4] == (a, m, jan, rng) and x[4] in lote)]
    log(f"mensal (desde {desde.isoformat()}): {feitas} consultas da telemetria antiga; {len(pend)} janelas de estação pendentes")


def resumo(serie):
    cota = serie["cota"]; t0 = dt.datetime.strptime(serie["t0"], "%Y-%m-%dT%H:%M")
    idx = [k for k, v in enumerate(cota) if v is not None]
    if not idx:
        return {}
    u = idx[-1]
    def antes(h):
        alvo = u - h
        cand = [k for k in idx if alvo - 2 <= k <= alvo + 2]
        return min(cand, key=lambda k: abs(k - alvo)) if cand else None
    k6, k24, k48 = antes(6), antes(24), antes(48)
    dth = 6 if k6 is not None else None
    if k6 is None and len(idx) >= 2 and u - idx[-2] <= 26:
        # estações com poucas leituras por dia (ex.: açudes lidos às 7 h e às 17 h, ou só às 7 h):
        # a tendência compara com a leitura anterior; dth guarda o intervalo em horas
        k6 = idx[-2]; dth = u - k6
    d6 = round(cota[u] - cota[k6], 1) if k6 is not None else None
    d24 = round(cota[u] - cota[k24], 1) if k24 is not None else None
    d48 = round(cota[u] - cota[k48], 1) if k48 is not None else None      # tendência de 48 h no mapa do painel
    vals = [cota[k] for k in idx]
    tend = None
    if d6 is not None:
        tend = "sobe" if d6 >= 5 else "desce" if d6 <= -5 else "estavel"
    ult24 = [cota[k] for k in idx if k > u - 24]           # média das últimas 24 h até a última leitura: é ela que se compara
    m24 = round(sum(ult24) / len(ult24), 1)                # ao histórico, que é de médias diárias (a leitura do momento oscila)
    vz = serie["vazao"][u]
    jan = [v for v in serie["chuva"][max(0, u - 23):u + 1] if v is not None]
    ch24 = round(sum(jan), 1) if jan else None          # sem nenhum dado de chuva: nulo, não zero
    th = (t0 + dt.timedelta(hours=u)).strftime("%Y-%m-%dT%H:%M")
    tu = serie.get("tu")
    t = tu if tu and tu[:13] == th[:13] else th        # hora exata da última leitura, quando disponível
    return {"t": t, "cota": cota[u], "m24": m24, "vazao": vz,
            "d6": d6, "dth": dth, "d24": d24, "d48": d48, "tend": tend, "max30": max(vals), "min30": min(vals), "chuva24": ch24,
            "nchuva24": len(jan)}


# ---------------------------------------------------------------- histórico (estações convencionais)
def le_hist(itens):
    """registros da rota HidroSerieCotas -> {AAAA-MM-DD: cota}. Aceita linha mensal (Cota_01..Cota_31) ou diária."""
    out = {}
    for x in itens:
        data = x.get("Data_Hora_Dado") or x.get("Data_Hora_Medicao") or x.get("Data") or ""
        m = re.match(r"(\d{4})-(\d{2})-(\d{2})", str(data))
        if not m:
            continue
        a, mm = int(m.group(1)), int(m.group(2))
        dias = {int(k.split("_")[1]): num(v) for k, v in x.items() if re.fullmatch(r"Cota_\d\d", k)}
        if dias:
            for d, v in dias.items():
                if v is not None:
                    try:
                        out[dt.date(a, mm, d).isoformat()] = v
                    except ValueError:
                        pass
        else:
            v = num(x.get("Cota") or x.get("Cota_Adotada"))
            if v is not None:
                out[m.group(0)] = v
    return out


def percentis(diario, ano_min=0):
    """percentis 10/25/50/75/90 da cota por mês, com pelo menos 5 anos de dado no mês (só a partir de ano_min)"""
    por = {}
    for d, v in diario.items():
        if int(d[:4]) < ano_min:
            continue
        por.setdefault(int(d[5:7]), {}).setdefault(d[:4], []).append(v)
    out = {}
    for m, anos in por.items():
        if len(anos) < 5:
            continue
        vals = sorted(v for vs in anos.values() for v in vs)
        def q(p):
            k = (len(vals) - 1) * p; i = int(k); f = k - i
            return round(vals[i] + (vals[min(i + 1, len(vals) - 1)] - vals[i]) * f, 1)
        out[str(m)] = [q(.1), q(.25), q(.5), q(.75), q(.9), len(anos)]
    return out


def percentil_de(v, p):
    """posição aproximada do valor v entre os percentis [p10, p25, p50, p75, p90]"""
    pts = [(10, p[0]), (25, p[1]), (50, p[2]), (75, p[3]), (90, p[4])]
    if v <= pts[0][1]:
        return 5 if v < pts[0][1] else 10
    if v >= pts[-1][1]:
        return 95 if v > pts[-1][1] else 90
    for (a, va), (b, vb) in zip(pts, pts[1:]):
        if va <= v <= vb:
            return round(a + (b - a) * ((v - va) / (vb - va) if vb > va else .5))
    return None


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--dados", required=True)
    ap.add_argument("--carga-dias", type=int, default=0, help="completa o arquivo mensal horário dos últimos N dias (execução manual)")
    ap.add_argument("--carga-hist", type=int, default=0, help="minutos extras só para a telemetria antiga do histórico (execução manual)")
    A = ap.parse_args()
    P = os.path.join(A.dados, "fluvio")
    t_ini = time.time()
    agora = dt.datetime.now(FUSO).replace(tzinfo=None)
    if A.carga_dias > 0:
        cp = os.path.join(P, "mensal", "carga.json"); cg = carrega(cp, {})
        d0 = (agora - dt.timedelta(days=A.carga_dias)).date().replace(day=1)   # a partir do 1º dia do mês, para o boletim
        if not cg.get("desde") or d0.isoformat() < cg["desde"]:
            cg["desde"] = d0.isoformat()
        cg["pedido_em"] = agora.isoformat(timespec="minutes"); cg["dias"] = A.carga_dias
        salva(cp, cg)
        log(f"carga do arquivo mensal pedida: desde {cg['desde']}")
    api = ANA()
    INFO = carrega(os.path.join(P, "info.json"), {})

    # cadastro (uma vez por semana)
    # estações com cotas de referência (boletim da Sala de Situação) entram sempre, mesmo fora do filtro
    REF = sorted(carrega(os.path.join(os.path.dirname(os.path.abspath(__file__)), "cotas_referencia.json"), {}).get("estacoes", {}))
    inv = carrega(os.path.join(P, "inventario.json"), None)
    if not inv or inv.get("em", "") < (agora - dt.timedelta(days=7)).isoformat() or inv.get("ref") != REF or inv.get("filtro") != FILTRO:
        bruto = api.get("HidroInventarioEstacoes/v1", {"Unidade Federativa": "BA"})
        # lista pública da telemetria da ANA (todas as situações: muitas marcadas como desativadas ou em manutenção
        # seguem transmitindo). Se falhar, usa a da semana anterior.
        tele = lista_telemetria() or inv and inv.get("tele") or {}
        principais, extras, vistos = [], [], set()
        for x in bruto:
            c = str(x.get("codigoestacao"))
            if c in vistos or num(x.get("Latitude")) is None:
                continue
            fluv = x.get("Tipo_Estacao") == "Fluviometrica"
            if c in REF or (fluv and str(x.get("Tipo_Estacao_Telemetrica")) == "1" and str(x.get("Operando")) == "1"):
                vistos.add(c); principais.append(cadastro(x))
            elif ((fluv and str(x.get("Tipo_Estacao_Telemetrica")) == "1") or (c in tele and de_rio(tele[c]))):
                vistos.add(c); e = cadastro(x); e["extra"] = True; extras.append(e)
        # estações da telemetria que nem constam do inventário da ANA na Bahia: cadastro mínimo da lista pública
        for c, t in tele.items():
            if c not in vistos and de_rio(t) and t.get("la") is not None:
                vistos.add(c); extras.append({"c": c, "n": t["n"].title(), "rio": (t.get("rio") or "").title() or None,
                                              "mun": (t.get("mun") or "").title() or None, "sub": None, "bac": None, "la": t["la"], "lo": t["lo"],
                                              "area": None, "op": t.get("op"), "resp": None, "alt": None, "conv": False, "extra": True})
        faltam = [c for c in REF if c not in vistos]
        if faltam:
            log("estações com cota de referência que não estão no inventário da ANA na Bahia:", ", ".join(faltam))
        inv = {"em": agora.isoformat(timespec="minutes"), "ref": REF, "filtro": FILTRO, "tele": tele, "est": principais + extras}
        salva(os.path.join(P, "inventario.json"), inv)
        log(f"cadastro renovado: {len(principais)} estações fluviométricas telemétricas em operação e {len(extras)} outras "
            "(desativadas/em manutenção no cadastro ou só na lista da telemetria), que entram no painel se tiverem dado")
    EST = inv["est"]

    # telemetria
    series = {e["c"]: carrega(os.path.join(P, "serie", e["c"] + ".json"), None) for e in EST}
    hoje = agora.date().isoformat()
    novos = 0

    def busca(lote, data, rng, tent, to, filtro="DATA_LEITURA", so_vazios=False):
        regs = api.get("HidroinfoanaSerieTelemetricaAdotada/v2", {"Codigos_Estacoes": ",".join(lote), "Tipo Filtro Data": filtro,
                       "Data de Busca (yyyy-MM-dd)": data, "Range Intervalo de busca": rng}, tentativas=tent, timeout=to)
        por = {}
        for r in regs:
            por.setdefault(str(r.get("codigoestacao")), []).append(r)
        mudou = []
        for c in lote:
            if por.get(c) or not series[c]:
                antes = sum(v is not None for v in (series[c] or {}).get("cota") or [])
                series[c] = junta(series[c], por.get(c, []), agora, so_vazios)
                salva(os.path.join(P, "serie", c + ".json"), series[c])
                if sum(v is not None for v in series[c]["cota"]) > antes:
                    mudou.append(c)
        busca.mudou = mudou
        return len(regs)

    # 1) últimas 24 h de todas as estações (consulta leve; a ANA costuma responder em segundos)
    falhos = []
    for i in range(0, len(EST), LOTE):
        lote = [e["c"] for e in EST[i:i + LOTE]]
        if time.time() - t_ini > PRAZO_S:
            log("prazo esgotado: o restante fica para a próxima execução"); break
        try:
            novos += busca(lote, hoje, "HORA_24", 2, 90)
        except Exception as e:  # noqa
            log(f"lote {i // LOTE + 1}: falhou ({e}); mantém os dados anteriores"); falhos.append(lote)
    for lote in falhos:   # segunda chance, metade do lote por vez
        for sub in (lote[:5], lote[5:]):
            if sub and time.time() - t_ini < PRAZO_TEL:
                try:
                    novos += busca(sub, hoje, "HORA_24", 1, 90)
                except Exception as e:  # noqa
                    log(f"  repetição falhou ({e})")
    log(f"telemetria (24 h): {novos} registros")

    # 1a) revisão diária: o que entrou ou foi corrigido na ANA nos últimos 7 dias, pela data de atualização.
    # A consulta acima pega só as leituras das últimas 24 h; leituras digitadas com atraso (estações de leitura
    # diária, como os açudes) ficavam de fora para sempre (ex.: 50142300 Cabeça de Boi, 13 a 15/12/2026).
    # Só preenche horas vazias. Uma vez por dia, a partir das 8 h; se falhar algum lote, tenta de novo na próxima execução.
    rev_arq = os.path.join(P, "revisao.json")
    rev = carrega(rev_arq, {})
    if rev.get("dia", "") < hoje and agora.hour >= 8:
        n_rev, ok_rev, com = 0, True, []
        for i in range(0, len(EST), LOTE):
            if time.time() - t_ini > PRAZO_TEL:
                ok_rev = False; log("revisão: prazo esgotado; continua na próxima execução"); break
            lote = [e["c"] for e in EST[i:i + LOTE]]
            try:
                n_rev += busca(lote, hoje, "DIAS_7", 1, 120, "DATA_ULTIMA_ATUALIZACAO", True)
                com += busca.mudou
            except Exception as e:  # noqa
                ok_rev = False; log(f"revisão, lote {i // LOTE + 1}: falhou ({e})")
        log(f"revisão (atualizados na ANA em 7 dias): {n_rev} registros; horas preenchidas em {len(com)} estações"
            + (f": {', '.join(com[:20])}" + ("…" if len(com) > 20 else "") if com else ""))
        if ok_rev:
            salva(rev_arq, {"dia": hoje, "em": agora.isoformat(timespec="minutes"), "registros": n_rev, "estacoes": com})

    # 1b) reserva: estações extras (em manutenção/desativadas no cadastro) que a API nova não devolve, mas que seguem
    # transmitindo na lista pública da telemetria. As já supridas por essa via são consultadas a cada execução (3 dias);
    # as sem dado, uma vez por dia (30 dias), para não gastar tempo com estações de fato paradas.
    tele = inv.get("tele") or {}
    t_pub, n_pub, achou = time.time(), 0, []
    for e in EST:
        c = e["c"]
        if not e.get("extra") or c not in tele or not de_rio(tele[c]) or time.time() - t_pub > 4 * 60:
            continue
        s = series.get(c) or {}
        tem = any(v is not None for v in s.get("cota") or [])
        if tem and s.get("fonte") != "publica":
            continue                                           # a API nova já traz esta estação
        if not tem and (s.get("pub_tentou") or "") >= hoje:
            continue
        try:
            regs = dados_publicos(c, agora - dt.timedelta(days=3 if tem else DIAS), agora)
        except Exception as ex:  # noqa
            log(f"  serviço público, {c}: falhou ({ex})"); continue
        n_pub += 1
        if regs:
            s = junta(series.get(c), regs, agora); s["fonte"] = "publica"; achou.append(c)
            s["ate"] = (agora - dt.timedelta(days=DIAS)).date().isoformat()   # já veio o mês: não completa pela API nova
        else:
            s = dict(s or junta(None, [], agora)); s["pub_tentou"] = hoje
        series[c] = s
        salva(os.path.join(P, "serie", c + ".json"), s)
    log(f"serviço público da telemetria: {n_pub} estações consultadas; com dado: {', '.join(achou) or 'nenhuma'}")
    # daqui em diante (série de 30 dias, mensal, histórico) só as estações extras que têm algum dado
    EST = [e for e in EST if not e.get("extra") or any(v is not None for v in (series.get(e["c"]) or {}).get("cota") or [])]

    # 2) completa os 30 dias aos poucos, em janelas de 2 dias, das estações com a série incompleta
    lim = (agora - dt.timedelta(days=DIAS - 1)).date()
    pend = []
    for e in EST:
        s = series.get(e["c"])
        if not s or not any(v is not None for v in s["cota"]):
            continue                                       # sem nenhum dado recente: não insiste
        ate = dt.date.fromisoformat(s.get("ate") or hoje)
        if ate > lim:
            pend.append((ate, e["c"]))
    pend.sort(reverse=True)                                 # as mais recentes primeiro (preenche os últimos dias de todas)
    feitas = 0
    while pend and time.time() - t_ini < PRAZO_TEL:
        ate = pend[0][0]
        lote = [c for a, c in pend if a == ate][:5]
        data = (ate - dt.timedelta(days=1)).isoformat()
        try:
            n = busca(lote, data, "DIAS_2", 1, 75)
            novos += n; feitas += 1
            for c in lote:
                series[c]["ate"] = (ate - dt.timedelta(days=2)).isoformat()
                salva(os.path.join(P, "serie", c + ".json"), series[c])
        except Exception as e:  # noqa
            log(f"  janela {data} ({len(lote)} estações) falhou: {e}")
            for c in lote:   # pula a janela para não travar nela
                series[c]["ate"] = (ate - dt.timedelta(days=2)).isoformat()
        pend = sorted([(dt.date.fromisoformat(series[c].get("ate") or hoje), c) for a, c in pend], reverse=True)
        pend = [(a, c) for a, c in pend if a > lim]
    log(f"telemetria (complemento): {feitas} janelas; {len(set(c for a, c in pend))} estações ainda com série incompleta")

    # 2b) leituras isoladas de outra escala (ex.: Açude Jacurici, 227 entre 33.550 e 33.549: aparecia "+33.322 cm")
    n_lim = 0
    for e in EST:
        n = limpa_serie(series.get(e["c"]))
        if n:
            n_lim += n; log(f"  {e['c']} {e.get('n')}: {n} leitura(s) fora da escala retirada(s) da série horária")
            salva(os.path.join(P, "serie", e["c"] + ".json"), series[e["c"]])

    # 3) arquivo mensal horário (boletim mensal): fluvio/mensal/AAAA-MM/<cod>.json, com o mês corrente e os anteriores
    mensal(P, EST, series, api, agora, t_ini, carga=A.carga_dias > 0)

    # histórico vindo do banco Hidro da ANA (fluvio/hist_ana.json.gz, no ramo principal): incorpora uma vez por versão
    ano_min = agora.year - ANOS_PCT
    try:
        with gzip.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "hist_ana.json.gz"), "rt", encoding="utf-8") as g:
            BASE = json.load(g)
    except FileNotFoundError:
        BASE = {"est": {}}
    TIPO = {e["c"]: tipo_estacao(e.get("n")) for e in inv["est"]}

    def grava_h(hp, h):
        """grava o histórico: tira os valores impossíveis, recalcula os percentis e compacta (historico.py)"""
        c = os.path.basename(hp)[:-5]; ini = (h.get("lacuna") or {}).get("ini"); b = (BASE["est"].get(c) or {}).get("cota") or {}
        return hz.salva(hp, h, TIPO.get(c, "rio"), lambda d: ini is not None and d > ini and d not in b, lambda x: percentis(x, ano_min))
    nb = 0
    for e in EST:
        b = BASE["est"].get(e["c"])
        if not b:
            continue
        hp = os.path.join(P, "hist", e["c"] + ".json")
        h = hz.le(hp)
        if h.get("base") == BASE.get("versao"):
            continue
        h["diario"].update(b.get("cota") or {})            # consistido do banco prevalece sobre o que veio da API
        h["vazao"] = dict(sorted({**h.get("vazao", {}), **(b.get("vazao") or {})}.items()))
        h["diario"] = dict(sorted(h["diario"].items()))
        anos_b = {int(d[:4]) for d in (b.get("cota") or {})}
        h["anos"] = sorted(set(h["anos"]) | anos_b); h["sem"] = [a for a in h["sem"] if a not in anos_b]
        h["base"] = BASE.get("versao"); h["fonte_base"] = BASE.get("fonte")
        grava_h(hp, h); nb += 1
    if nb:
        log(f"histórico do banco Hidro incorporado em {nb} estações")

    # histórico das estações convencionais (aos poucos)
    gastos = 0
    for e in EST:
        if gastos >= ORC_HIST or time.time() - t_ini > PRAZO_S:
            break
        hp = os.path.join(P, "hist", e["c"] + ".json")
        h = hz.le(hp)
        # a leitura convencional chega à ANA com meses de atraso: os 2 últimos anos só fecham com dezembro lido; até lá, uma consulta por mês
        mes_ag, tent = agora.strftime("%Y-%m"), h.setdefault("tent", {})
        dez = {d[:4] for d in h["diario"] if d[5:7] == "12"}
        aberto = {a for a in (agora.year - 1, agora.year - 2) if not (a in h["anos"] and str(a) in dez)}
        falta = [a for a in range(agora.year - ANOS_HIST, agora.year)
                 if (a in aberto and tent.get(str(a)) != mes_ag) or (a not in aberto and a not in h["anos"] and a not in h["sem"])]
        if not falta or len([x for x in h["sem"] if x < agora.year - 2]) >= 3 and not h["anos"]:   # estação sem histórico convencional: desiste
            continue
        for a in falta[-3:]:
            if gastos >= ORC_HIST or time.time() - t_ini > PRAZO_S:
                break
            gastos += 1
            try:
                itens = api.get("HidroSerieCotas/v1", {"Código da Estação": e["c"], "Tipo Filtro Data": "DATA_LEITURA",
                                "Data Inicial (yyyy-MM-dd)": f"{a}-01-01", "Data Final (yyyy-MM-dd)": f"{a}-12-31"}, tentativas=2, timeout=90)
            except Exception as ex:  # noqa
                log(f"histórico {e['c']} {a}: {ex}"); continue
            d = le_hist(itens)
            if itens and not d:
                log(f"histórico {e['c']} {a}: formato não reconhecido; campos: {', '.join(sorted(itens[0].keys()))[:300]}")
            if a in aberto:
                tent[str(a)] = mes_ag
            lst = h["anos"] if d else h["sem"]
            if a not in lst: lst.append(a)
            if d and a in h["sem"]: h["sem"].remove(a)
            h["diario"].update(d)
        grava_h(hp, h)
    log(f"histórico: {gastos} consultas nesta execução")

    # lacuna entre o fim do histórico e os últimos 30 dias: busca a telemetria antiga em janelas de 30 dias, para trás,
    # até onde a ANA tiver dado (para depois de VAZIAS_FIM janelas seguidas sem nada), e guarda só as médias diárias
    # (sem sobrescrever dado convencional/consistido). Várias janelas por vez, em paralelo.
    from concurrent.futures import ThreadPoolExecutor
    piso = TELE_DESDE.isoformat()
    hs, pend = {}, []
    for e in EST:
        hp = os.path.join(P, "hist", e["c"] + ".json")
        h = hz.le(hp)
        lac = h.get("lacuna") or {}
        if lac and (lac.get("v") or 0) < 2:
            # versão anterior: parava 4 anos atrás (ini fora do histórico) ou depois de 6 janelas vazias
            chegou = lac["fim"] <= lac["ini"]
            limitado = lac["ini"] not in h["diario"]
            if limitado or (not chegou and lac.get("vazias", 0) >= 6):
                fim = lac["ini"] if chegou else lac["fim"]
                velhos = [d for d in h["diario"] if d < fim]
                lac.update({"ini": max(velhos) if velhos else piso, "fim": fim, "ok": False})
            lac["v"] = 2
            grava_h(hp, h)
        if lac and lac["v"] == 2:
            # estações que fecharam sem nenhum dado (um ano vazio): procura mais MAIS_VAZIAS janelas para trás
            if lac.get("ok") and not h["diario"] and lac.get("vazias", 0) >= VAZIAS_FIM:
                lac.update({"ok": False, "lim": lac["vazias"] + MAIS_VAZIAS})
            lac["v"] = 3
            grava_h(hp, h)
        if lac.get("ok"):
            continue
        if not lac:
            corte = (agora - dt.timedelta(days=DIAS)).date().isoformat()
            velhos = [d for d in h["diario"] if d < corte]
            lac = h["lacuna"] = {"ini": max(velhos) if velhos else piso,
                                 "fim": (agora - dt.timedelta(days=DIAS - 2)).date().isoformat(), "vazias": 0, "v": 3}
        hs[e["c"]] = (hp, h)
        pend.append((lac["fim"], e["c"]))
    pend.sort(reverse=True)

    def janela(fim, lote):
        return api.get("HidroinfoanaSerieTelemetricaAdotada/v2", {"Codigos_Estacoes": ",".join(lote), "Tipo Filtro Data": "DATA_LEITURA",
                       "Data de Busca (yyyy-MM-dd)": fim, "Range Intervalo de busca": "DIAS_30"}, tentativas=1, timeout=150)

    def guarda(fim, lote, regs):
        por = {}
        for r in regs:
            por.setdefault(str(r.get("codigoestacao")), []).append(r)
        for c in lote:
            hp, h = hs[c]; lac = h["lacuna"]
            lidos = []
            for r in por.get(c, []):
                try:
                    t = hora(r["Data_Hora_Medicao"])
                except Exception:  # noqa
                    continue
                cv, vv = num(r.get("Cota_Adotada")), num(r.get("Vazao_Adotada"))
                if cota_valida(cv):
                    lidos.append((t, 0, cv, vv))
            dc, dv = {}, {}
            for t, _j, cv, vv in sem_picos(lidos):
                d = t.date().isoformat()
                dc.setdefault(d, []).append(cv)
                if vv is not None and vv >= 0:
                    dv.setdefault(d, []).append(vv)
            for d, v in dc.items():
                if len(v) >= 12 and lac["ini"] < d <= fim and d not in h["diario"]:
                    h["diario"][d] = round(sum(v) / len(v), 1)
            if dv:
                hv = h.setdefault("vazao", {})
                for d, v in dv.items():
                    if len(v) >= 12 and lac["ini"] < d <= fim and d not in hv:
                        hv[d] = round(sum(v) / len(v), 2)
            lac["vazias"] = 0 if dc else lac.get("vazias", 0) + 1
            if dc:
                lac.pop("lim", None)   # achou dado: volta à regra normal (para depois de um ano vazio)
            novo = dt.date.fromisoformat(fim) - dt.timedelta(days=29)
            lac["fim"] = novo.isoformat()
            if novo <= dt.date.fromisoformat(lac["ini"]) or lac["vazias"] >= lac.get("lim", VAZIAS_FIM):   # chegou ao histórico, ou um ano sem nada
                lac["ok"] = True
            h["diario"] = dict(sorted(h["diario"].items()))
            if h.get("vazao"):
                h["vazao"] = dict(sorted(h["vazao"].items()))
            grava_h(hp, h)

    orc = 10 ** 6 if A.carga_hist > 0 else ORC_LAC
    prazo = t_ini + PRAZO_S + (60 * min(A.carga_hist, 120) if A.carga_hist > 0 else EXTRA_LAC)
    nlac = falhas = 0; t_lac = time.time(); erros = []
    while pend and nlac < orc and time.time() < prazo and falhas < 8:
        lotes, grupos = [], {}
        for f_, c in pend:
            grupos.setdefault(f_, []).append(c)
        for f_ in sorted(grupos, reverse=True):
            cs = grupos[f_]
            for k in range(0, len(cs), LOTE_LAC):
                if len(lotes) < PAR_LAC and nlac + len(lotes) < orc:
                    lotes.append((f_, cs[k:k + LOTE_LAC]))
        try:
            api.autentica()
        except Exception as ex_:  # noqa
            falhas = 8; erros.append("login: " + str(ex_)[:70])
            log(f"lacuna: sem login na ANA ({ex_}); fica para a próxima execução"); break
        with ThreadPoolExecutor(len(lotes)) as ex:
            futs = [(f_, lote, ex.submit(janela, f_, lote)) for f_, lote in lotes]
        for f_, lote, fu in futs:
            nlac += 1
            try:
                regs = fu.result()
            except Exception as ex_:  # noqa
                falhas += 1; erros.append(str(ex_)[:80])
                log(f"lacuna: janela até {f_} ({len(lote)} estações) falhou: {ex_}"); time.sleep(15); continue   # ANA instável: espera e segue
            guarda(f_, lote, regs)
        pend = sorted([(hs[c][1]["lacuna"]["fim"], c) for f_, c in pend if not hs[c][1]["lacuna"].get("ok")], reverse=True)
    mais_velho = min((hs[c][1]["lacuna"]["fim"] for _f, c in pend), default="-")
    motivo = ("concluída" if not pend else "falhas da ANA" if falhas >= 8 else "limite de janelas" if nlac >= orc else "tempo")
    INFO["lacuna"] = {"janelas": nlac, "falhas": falhas, "segundos": round(time.time() - t_lac), "pendentes": len(pend),
                      "mais_antiga": mais_velho, "parou_por": motivo, "carga_min": A.carga_hist, "erros": erros[:3]}
    log(f"lacuna do histórico: {nlac} janelas de 30 dias ({falhas} falhas); {len(pend)} estações ainda por completar; a mais adiantada já está em {mais_velho}")

    # médias diárias da telemetria entram no histórico (sem sobrescrever dado convencional/consistido),
    # para que o período livre do painel não tenha lacuna entre o fim do histórico e os últimos 30 dias
    ntele = 0
    for e in EST:
        s = series.get(e["c"])
        if not s or not s.get("cota") or not s.get("t0"):
            continue
        t0 = dt.datetime.strptime(s["t0"], "%Y-%m-%dT%H:%M")
        dias = {}
        for k, v in enumerate(s["cota"]):
            if v is not None:
                dias.setdefault((t0 + dt.timedelta(hours=k)).date().isoformat(), []).append(v)
        hp = os.path.join(P, "hist", e["c"] + ".json")
        h = hz.le(hp)
        add = {d: round(sum(v) / len(v), 1) for d, v in dias.items() if d < hoje and len(v) >= 12 and d not in h["diario"]}
        if add:
            h["diario"].update(add); h["diario"] = dict(sorted(h["diario"].items()))
            grava_h(hp, h); ntele += 1
    if ntele:
        log(f"médias diárias da telemetria acrescentadas ao histórico de {ntele} estações")

    # arquivos que ainda estão no formato ou na regra de limpeza anteriores: regrava todos de uma vez
    n_reg = n_fora = 0
    for hp in glob.glob(os.path.join(P, "hist", "*.json")):
        if not hz.atual(hp):
            try:
                n_fora += grava_h(hp, hz.le(hp, estrito=True))[0]; n_reg += 1
            except Exception as ex:  # noqa - arquivo ilegível fica como está
                log(f"histórico {os.path.basename(hp)}: não regravado ({ex})")
    if n_reg:
        log(f"histórico regravado em {n_reg} estações: {n_fora} dias com valor impossível fora da série e dos percentis")

    # situação por data (painel: escolher o dia no mapa): fluvio/dia/AAAA-MM.json com a média diária da cota de cada
    # estação e os percentis do mês. O mês corrente e o anterior são refeitos a cada execução; os outros, só se faltarem
    # ou se a regra de limpeza do histórico mudou.
    try:
        hs = {e["c"]: hz.le_limpo(os.path.join(P, "hist", e["c"] + ".json")) for e in EST}
        nd = 0
        for k in range(13):
            a, m = meses_atras(agora, k)
            arq = os.path.join(P, "dia", f"{a:04d}-{m:02d}.json")
            if k > 1 and carrega(arq, {}).get("v") == hz.FORMATO:
                continue
            nd_mes = calendar.monthrange(a, m)[1]
            est = {}
            for c, h in hs.items():
                di = h.get("diario") or {}
                v = [di.get(f"{a:04d}-{m:02d}-{d:02d}") for d in range(1, nd_mes + 1)]
                p = (h.get("pct") or {}).get(str(m))
                if any(x is not None for x in v):
                    est[c] = {"v": v, "p": p}
            salva(arq, {"mes": f"{a:04d}-{m:02d}", "v": hz.FORMATO, "gerado_em": agora.isoformat(timespec="minutes"), "est": est})
            nd += 1
        log(f"situação por data: {nd} meses gravados em fluvio/dia")
    except Exception as ex:  # noqa - não impede o resumo
        log(f"situação por data: falhou ({ex})")

    # marcas de usina, maré e leitura em verificação (sinais.py)
    MARCAS = carrega(os.path.join(os.path.dirname(os.path.abspath(__file__)), "marcas_estacoes.json"), {})
    por_rio = {}
    for e in EST:
        if e.get("rio"):
            por_rio.setdefault(e["rio"], []).append((dict(e, tipo=tipo_estacao(e.get("n"))), series.get(e["c"])))

    # resumo
    linhas, ultimo, n_extra = [], None, 0
    for e in EST:
        r = dict(e)
        s = series.get(e["c"])
        if r.pop("extra", False):
            # desativada/em manutenção no cadastro: só entra se tiver cota nos últimos 30 dias
            if not s or not any(v is not None for v in s.get("cota") or []):
                continue
            n_extra += 1
        r["tipo"] = tipo_estacao(r.get("n"))
        rede = (inv.get("tele") or {}).get(e["c"], {}).get("origem")
        if rede:
            r["rede"] = rede
        if s:
            r.update(resumo(s))
        if MARCAS.get("ativo"):
            try:
                obs = sinais.marca(r, s, [x for x in por_rio.get(r.get("rio"), []) if x[0]["c"] != r["c"]], MARCAS)
                if obs:
                    r["obs"] = obs
            except Exception as ex:  # noqa - a marca é só informativa
                log(f"marcas {e['c']}: falhou ({ex})")
        h = carrega(os.path.join(P, "hist", e["c"] + ".json"), {})
        pm = (h.get("pct") or {}).get(str(agora.month))
        if pm and r.get("cota") is not None and not hz.outra_regua(os.path.join(P, "hist", e["c"] + ".json"), r["cota"]):
            r["ref"] = pm[:5]; r["anos_ref"] = pm[5]; r["pct"] = percentil_de(r["m24"], pm)   # média de 24 h x médias diárias
        if r.get("t") and (ultimo is None or r["t"] > ultimo):
            ultimo = r["t"]
        linhas.append(r)
    linhas.sort(key=lambda r: (r.get("rio") or "~", r["n"]))
    salva(os.path.join(P, "estacoes.json"), linhas)
    rec = [r for r in linhas if r.get("t") and r["t"] >= (agora - dt.timedelta(hours=6)).strftime("%Y-%m-%dT%H:%M")]
    INFO.update({"gerado_em": dt.datetime.now(FUSO).isoformat(timespec="minutes"), "ultima_medicao": ultimo,
                 "n_estacoes": len(linhas), "n_recentes": len(rec), "n_com_historico": sum(1 for r in linhas if r.get("ref")),
                 "fonte": "ANA — Hidro Webservice (estações telemétricas; dados brutos, sem consistência)"})
    salva(os.path.join(P, "info.json"), INFO)
    log(f"OK: {len(linhas)} estações ({n_extra} delas fora de operação no cadastro, mas com dado), {len(rec)} com medição nas últimas 6 h, última medição {ultimo}")


if __name__ == "__main__":
    main()
