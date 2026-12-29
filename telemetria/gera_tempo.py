"""Prepara os arquivos do painel Tempo nas estações a partir do que os outros robôs da telemetria já gravaram.

Lê: telemetria/clima (INEMA), telemetria/passado_dia (INEMA, celulares de 2017 até o robô começar), telemetria/inmet (INMET), telemetria/aeroportos (METAR), telemetria/chuva24 (chuva das últimas 24 h de INEMA, INMET,
Cemaden e ANA) e, se vierem, telemetria/seia_dia.json (chuva diária do SEIA, o valor oficial do dia) e telemetria/particulares (sigma.py).
Não consulta nenhum serviço.

Saídas (ramo dados-tempo):
  telemetria/tempo/agora.json        estações, últimas 72 h, hoje, ontem, chuva das últimas horas
  telemetria/tempo/particulares.json as particulares, no mesmo formato e com as mesmas horas; à parte, para não entrarem nas contas das redes
                                     oficiais (vizinhas, extremos, histórico) nem nos outros painéis que leem agora.json
  telemetria/tempo/particulares/     hist, dia e ano das particulares, como os de baixo, e com a chuva do dia (das 9h às 9h); sem estado.json
  telemetria/tempo/hist/<cod>.json   por estação: resumo de cada mês, desde o começo, e os últimos 400 dias
  telemetria/tempo/estado.json       por mês: as 20 maiores máximas, menores mínimas, menores umidades e maiores rajadas
  telemetria/tempo/dia/AAAA-MM.json  todas as estações, dia a dia ("p": dias com menos de 18 horas de leitura e quantas foram)
  telemetria/tempo/ano/AAAA.json     todas as estações, mês a mês

Convencionais do INMET entram só no histórico, como estações próprias (aparelho e forma de medir diferentes).
Leitura em conferência: continua no arquivo, com a marca, mas fica fora de recordes, médias do mês e destaques.
  no resumo do dia, campo "suspeito" (soma): 1 temperatura, 2 umidade, 4 rajada, 8 vento médio
  em agora.json, "susp" (letras): t temperatura, u umidade, v rajada, m vento médio, c chuva
As regras ficam só aqui e em clima.py; o painel usa a marca pronta.
"""
from __future__ import annotations

import calendar
import datetime as dt
import json
import math
import os
import re
import statistics
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import aeroportos  # noqa: E402
import clima  # noqa: E402
import sigma  # noqa: E402

PASTA = os.path.join(AQUI, "tempo")
KM = 200                                      # vizinhas: as 6 mais próximas com leitura, até esta distância; com menos de 4 não compara
CHUVA_CONF = 80                               # mm em uma hora: acima disto, em conferência
T_BIT, U_BIT, R_BIT, V_BIT = 1, 2, 4, 8
HORAS = 72                                    # horas de temperatura, umidade e vento no arquivo agora.json
ATRASO = 3                                    # a leitura de agora pode ter no máximo estas horas
DIAS_SERIE = 400
MIN_H = 18                                    # horas para o dia entrar nas médias
TOPO = 20                                     # quantos extremos de cada mês ficam no estado.json
JANELAS = (1, 3, 6, 12, 24, 48)
GRAFIA = (("Esctirório", "Escritório"), ("Quinjingue", "Quijingue"), ("Iacú", "Iaçu"), ("Morro do  Chapéu", "Morro do Chapéu"))   # erros de escrita no cadastro de origem
C = {n: i for i, n in enumerate(clima.CAMPOS_DIA)}
CAMPOS_MES = ["n_t", "t_med", "tx_med", "tn_med", "tx", "dia_tx", "tn", "dia_tn", "n_ur", "ur_med", "ur_min", "dia_ur", "n_v", "v_med",
              "rajada", "dia_raj", "n_x", "n_n", "incompleto"]
CAMPOS_CHUVA = ["chuva", "chuva_max", "dia_chuva", "n_chuva"]      # só nas particulares; n_chuva: dias com MIN_H horas ou mais


def le(*p, padrao=None):
    q = os.path.join(AQUI, *p)
    if not os.path.exists(q):
        return {} if padrao is None else padrao
    with open(q, encoding="utf-8") as f:
        return json.load(f)


def media(v, casas=1):
    return round(sum(v) / len(v), casas) if v else None


def km(a, b):
    f = math.cos(math.radians((a["lat"] + b["lat"]) / 2))
    return 111.2 * math.hypot(a["lat"] - b["lat"], (a["lon"] - b["lon"]) * f)


def vento_susp(raj, med):
    """Rajada que só um defeito explica na maior parte dos casos: 100 km/h ou mais, ou forte e muito acima do vento médio do dia."""
    return raj is not None and (raj >= 27.8 or (raj >= 20 and (med is None or raj > 6 * max(med, 1))))


def frio_demais(dif, noite):
    """dif = estação menos a mediana das vizinhas. De noite as chapadas (Piatã, Morro do Chapéu) esfriam bem mais que a volta."""
    return dif < -(14 if noite else 10)


def umid_susp(ur, med):
    """Umidade baixa que as vizinhas não confirmam. Sem vizinhas, só o que é baixo demais."""
    return ur is not None and (ur < clima.UR_PISO or (ur < 10 and (med is None or med - ur >= 15)) or (med is not None and med - ur > 35))


def vizinhas(cad, quais):
    """{estação: [as outras, da mais próxima à mais distante, até KM]}"""
    ks = [k for k in quais if k in cad]
    return {k: [q for d, q in sorted((km(cad[k], cad[q]), q) for q in ks if q != k) if d <= KM] for k in ks}


def mediana(viz, pega):
    """Mediana das 6 primeiras vizinhas com valor; None se forem menos de 4."""
    v = []
    for q in viz:
        x = pega(q)
        if x is not None:
            v.append(x)
            if len(v) == 6:
                break
    return statistics.median(v) if len(v) >= 4 else None


def marca(cad, dias, min_h=None):
    """Põe em cada resumo do dia a soma das marcas de conferência, comparando com as vizinhas no mesmo dia."""
    min_h, novas = MIN_H if min_h is None else min_h, []
    viz = vizinhas(cad, dias)
    iht, ihu, itx, itn, iun, ium, isu = (C[c] for c in ("horas_t", "horas_ur", "t_max", "t_min", "ur_min", "ur_med", "suspeito"))

    def perto(z, d, i, ih, bit, x, lo, hi):
        """Mediana das vizinhas; None também quando 4 delas já concordam com x (a mediana não teria como sair da faixa). São mais de
        um milhão de dias por rodada: por isso o atalho."""
        v, ok = [], 0
        for q in z:
            r = dias[q].get(d)
            if r and r[i] is not None and r[ih] >= min_h and not (bit and r[isu]):
                v.append(r[i])
                ok += lo <= x - r[i] <= hi
                if ok == 4:
                    return None
                if len(v) == 6:
                    break
        return statistics.median(v) if len(v) >= 4 else None
    for k, ds in dias.items():
        z = viz.get(k, ())
        for d, r in ds.items():
            b = T_BIT if r[isu] else 0
            if not b and r[itx] is not None:
                m = perto(z, d, itx, iht, 1, r[itx], -99, 10)
                b |= T_BIT if m is not None and r[itx] - m > 10 else 0
            if not b and r[itn] is not None:
                m = perto(z, d, itn, iht, 1, r[itn], -14, 99)
                b |= T_BIT if m is not None and frio_demais(r[itn] - m, True) else 0
            if r[iun] is not None and umid_susp(r[iun], perto(z, d, iun, ihu, 0, r[iun], -35, 99) if r[iun] >= 10 else mediana(z, lambda q: (
                    lambda y: y[iun] if y and y[ihu] >= min_h else None)(dias[q].get(d)))):
                b |= U_BIT
            if not b & U_BIT and r[ium] is not None and r[ihu] >= min_h:        # sensor preso em valor baixo o dia todo
                m = perto(z, d, ium, ihu, 0, r[ium], -35, 99)
                b |= U_BIT if m is not None and m - r[ium] > 35 else 0
            raj, med = r[C["rajada"]], r[C["vento_med"]]
            b |= R_BIT if vento_susp(raj, med) else 0
            b |= V_BIT if med is not None and med < .5 and raj is not None and raj >= 6 else 0
            if b != r[isu]:
                novas.append((r, b))
    for r, b in novas:                            # só no fim: a marca de uma não muda a conta da outra
        r[isu] = b


def cronico(dias, hoje):
    """Sensor com defeito não falha todo dia. Se em um mês (ou nos últimos 30 dias) a conferência pegou 5 dias ou mais e um terço dos que têm dado,
    marca todos os dias dele. Devolve {estação: bits} do que está assim nos últimos 30 dias, para marcar também o dia em curso."""
    isu, d30, agora = C["suspeito"], (hoje - dt.timedelta(days=30)).isoformat(), {}
    for k, ds in dias.items():
        grupos = {}
        for d, r in ds.items():
            grupos.setdefault(d[:7], []).append(r)
            if d >= d30:
                grupos.setdefault("30", []).append(r)
        for m, rs in grupos.items():
            bits = 0
            for bit, c in ((T_BIT, "t_max"), (U_BIT, "ur_min")):
                com = [r for r in rs if r[C[c]] is not None]
                ruins = sum(1 for r in com if r[isu] & bit)
                bits |= bit if ruins >= 5 and ruins * 3 >= len(com) else 0
            if bits:
                grupos[m] = (rs, bits)
        for m, q in grupos.items():
            if isinstance(q, tuple):
                for r in q[0]:
                    r[isu] |= q[1]
                if m == "30":
                    agora[k] = q[1]
    return agora


def cadastro(chuva=None):
    """{código: dados fixos}, das que têm coordenada. As da ANA vêm com a chuva: só entram as que têm leitura."""
    out = {}
    cad = le("estacoes.json")
    por = {(r, e["id"]): e for r in ("goes", "celular") for e in cad[r]}
    for q, k in clima.chaves(cad).items():
        e = por[q]
        out[k] = {"rede": "INEMA", "nome": e["nome"].title() if e["nome"].isupper() else e["nome"], "mun": e["municipio"], "lat": e.get("lat"), "lon": e.get("lon")}
    for k, e in le("passado_estacoes.json").get("estacoes", {}).items():      # desativadas: só no histórico
        out.setdefault(k, {"rede": "INEMA", **e, "fechada": 1})
    for e in le("inmet_estacoes.json")["estacoes"]:
        out[e["cod"]] = {"rede": "INMET", "nome": e["nome"].title() if e["nome"].isupper() else e["nome"], "mun": e["mun"], "lat": e["lat"], "lon": e["lon"]}
        if e["tipo"] == "convencional":
            out[e["cod"]]["conv"] = 1
        if not e["ativa"]:
            out[e["cod"]]["fechada"] = 1
    for e in le("cemaden_estacoes.json")["estacoes"]:
        out[e["cod"]] = {"rede": "CEMADEN", "nome": e["nome"], "mun": e["mun"], "lat": e["lat"], "lon": e["lon"], "seia": e.get("seia")}
    for k, e in aeroportos.EST.items():
        out[k] = {"rede": "AEROPORTO", **e}
    for k, e in (chuva or {}).get("est", {}).items():
        if e["rede"] == "ANA" and k not in out:
            out[k] = {c: e.get(c) for c in ("rede", "nome", "mun", "lat", "lon", "op")}
    for v in out.values():
        for a, b in GRAFIA:
            v["nome"] = v["nome"].replace(a, b)
    return {k: v for k, v in out.items() if v["lat"] is not None and v["lon"] is not None}


# ---------------- agora ----------------
def janelas(h, horas, agora):
    """Acumulados de chuva que terminam na última hora completa com leitura: {"u": chave, "a": [[mm, horas com leitura], ...]}."""
    completa = agora.replace(minute=0, second=0, microsecond=0).strftime("%Y%m%d%H")
    ult = [i for i, s in enumerate(horas) if s <= completa and h[i] is not None]
    if not ult or clima.hora(completa) - clima.hora(horas[ult[-1]]) > dt.timedelta(hours=ATRASO):
        return None
    u, a = ult[-1], []
    for n in JANELAS:
        v = [x for x in h[max(0, u - n + 1):u + 1] if x is not None]
        a.append([round(sum(v), 1), len(v)] if v else None)
    return {"u": horas[u], "a": a}


def hoje_de(regs, dia):
    """Extremos do dia ainda em curso (0h até agora), com a hora, a partir dos registros por hora."""
    r = clima.Coletor._resume({s: x for s, x in regs.items() if clima.dia_local(s) == dia})
    return None if r is None else r


def agora_json(agora, cad, regs, dias, chuva, seia, cron=None):
    chs = [(agora.replace(minute=0, second=0, microsecond=0) - dt.timedelta(hours=k)).strftime("%Y%m%d%H") for k in range(HORAS - 1, -1, -1)]
    hoje = agora.astimezone(clima.FUSO).date()
    ontem = (hoje - dt.timedelta(days=1)).isoformat()
    est = {}
    for k, e in cad.items():
        o, rs = {}, regs.get(k) or {}
        if rs and any(s in rs for s in chs):
            L = [rs.get(s) for s in chs]
            o["t"] = [round(r[clima.ST] / r[clima.NT], 1) if r and r[clima.NT] else None for r in L]
            o["ur"] = [round(r[clima.SU] / r[clima.NU]) if r and r[clima.NU] else None for r in L]
            o["v"], o["d"], o["r"] = ([r[i] if r else None for r in L] for i in (clima.VV, clima.VD, clima.VR))
            for c in ("t", "ur", "v", "d", "r"):
                if all(x is None for x in o[c]):
                    del o[c]
            h = hoje_de(rs, hoje.isoformat())
            if h:
                o["hoje"] = h = list(h)
        x = (dias.get(k) or {}).get(ontem)
        if x:
            o["ontem"] = x
        q = chuva.get("est", {}).get(k)
        if q:
            o["h"], o["d9"], o["n9"] = q["h"][-25:], q["desde_9h"], q["n9"]      # 24 horas completas e a que está em curso
            j = janelas(q["h"], chuva["horas"], dt.datetime.fromisoformat(chuva["gerado_em"]).astimezone(clima.UTC))   # hora completa quando a chuva foi lida
            if j:
                o["ch"] = j
        s = (seia.get("est") or {}).get(e.get("seia") or k)
        if s and seia.get("dias") and len(s) >= seia["dias"] and s[seia["dias"] - 1] is not None:
            o["seia"] = s[seia["dias"] - 1]
        if any(c in o for c in ("t", "ur", "v", "r", "h", "hoje")):
            est[k] = o
    passadas = (agora.astimezone(clima.FUSO).hour or 24)
    marca(cad, {k: {"hoje": o["hoje"]} for k, o in est.items() if "hoje" in o}, max(1, round(passadas * .75)))
    for k, b in (cron or {}).items():                  # sensor com defeito conhecido: a marca vale também para hoje
        if k in est and "hoje" in est[k]:
            est[k]["hoje"][C["suspeito"]] |= b
    confere(est, cad, chs)
    for k, b in (cron or {}).items():
        if k in est:
            est[k]["susp"] = "".join(sorted(set(est[k].get("susp", "")) | {x for x, q in (("t", T_BIT), ("u", U_BIT)) if b & q}))
    return {"gerado_em": agora.astimezone(clima.FUSO).isoformat(timespec="minutes"), "horas": chs, "campos_dia": clima.CAMPOS_DIA,
            "chuva": {"gerado_em": chuva.get("gerado_em"), "horas": chuva.get("horas", [])[-25:], "fechamento": chuva.get("fechamento"),
                      "janelas": JANELAS, "erros": chuva.get("erros", {})},
            "seia_dia": (dt.date(seia["ano"], 1, 1) + dt.timedelta(days=seia["dias"] - 1)).isoformat() if seia.get("dias") else None,
            "est": est}


def confere(est, cad, chs):
    """Letras de conferência das leituras de agora: compara com as vizinhas na mesma hora e junta as marcas do dia."""
    viz = vizinhas(cad, [k for k, o in est.items() if "t" in o or "ur" in o])
    for k, o in est.items():
        s = set()
        for c, letra in (("t", "t"), ("ur", "u")):
            v = o.get(c) or []
            i = next((i for i in range(len(v) - 1, max(-1, len(v) - 2 - ATRASO), -1) if v[i] is not None), None)
            if i is None:
                continue
            m, h = mediana(viz[k], lambda q: (est[q].get(c) or [None] * len(v))[i]), clima.hora(chs[i]).astimezone(clima.FUSO).hour
            if c == "ur":
                ruim = umid_susp(v[i], m)
            else:
                ruim = m is not None and (v[i] - m > 10 or frio_demais(v[i] - m, h >= 18 or h <= 8))
            if ruim:
                s.add(letra)
        for r, bits in ((o.get("hoje"), 15), (o.get("ontem"), R_BIT | V_BIT)):
            if r:
                s.update(x for x, q in (("t", T_BIT), ("u", U_BIT), ("v", R_BIT), ("m", V_BIT)) if r[C["suspeito"]] & bits & q)
        if any(x is not None and x > CHUVA_CONF for x in o.get("h", ())):
            s.add("c")
        if s:
            o["susp"] = "".join(sorted(s))


# ---------------- histórico ----------------
def dias_auto(sub):
    """{estação: {AAAA-MM-DD: registro}} de telemetria/<sub>/dia/*.json."""
    out, p = {}, os.path.join(AQUI, sub, "dia")
    for f in sorted(os.listdir(p)) if os.path.isdir(p) else ():
        if re.fullmatch(r"\d{4}\.json", f):
            for k, ds in le(sub, "dia", f)["est"].items():
                e = out.setdefault(k, {})
                for d, r in ds.items():
                    e[f"{f[:4]}-{d}"] = r
    return out


def dias_inema():
    """O que o robô guardou, completado pelo passado do FTP; no mesmo dia vale o do robô."""
    out = dias_auto("passado_dia")
    for k, ds in dias_auto("clima").items():
        out.setdefault(k, {}).update(ds)
    return out


def dias_conv():
    """As convencionais no mesmo formato das automáticas: máxima, mínima, média e umidade do dia; sem as horas."""
    out, p = {}, os.path.join(AQUI, "inmet", "conv")
    for f in sorted(os.listdir(p)) if os.path.isdir(p) else ():
        if not re.fullmatch(r"\d{4}\.json", f):
            continue
        d0 = dt.date(int(f[:4]), 1, 1)
        for k, m in le("inmet", "conv", f)["est"].items():
            for i in range(max(len(v) for v in m.values()) if m else 0):
                g = lambda c: m[c][i] if c in m and i < len(m[c]) else None
                r = [None] * len(clima.CAMPOS_DIA)
                r[C["t_max"]], r[C["t_min"]], r[C["t_med"]], r[C["ur_med"]], r[C["vento_med"]] = (g(c) for c in ("tx", "tn", "tm", "ur", "vv"))
                if all(x is None for x in r):
                    continue
                tx, tn = r[C["t_max"]], r[C["t_min"]]
                r[C["horas_t"]] = 24 if tx is not None or tn is not None or r[C["t_med"]] is not None else 0
                r[C["horas_ur"]], r[C["horas_vento"]] = (24 if r[C[c]] is not None else 0 for c in ("ur_med", "vento_med"))
                r[C["suspeito"]] = int((tx is not None and tx > 43) or (tn is not None and tn < 5) or (tx is not None and tn is not None and tx - tn > 28))
                out.setdefault(k, {})[(d0 + dt.timedelta(days=i)).isoformat()] = r
    return out


def falha_mes(com, am):
    """Regra da OMM (nº 1203): o mês não vale com 11 ou mais dias faltando ou com 5 ou mais seguidos."""
    n, falta, seg, pior = calendar.monthrange(int(am[:4]), int(am[5:]))[1], 0, 0, 0
    for d in range(1, n + 1):
        seg = 0 if d in com else seg + 1
        falta, pior = falta + (d not in com), max(pior, seg)
    return falta > 10 or pior >= 5


def mes_de(ds, am):
    """ds {dia: registro} de um mês -> lista na ordem de CAMPOS_MES. Médias só com dias de MIN_H horas ou mais.
    "incompleto" (soma): 1 média, 2 máxima, 4 mínima, 8 umidade, 16 rajada."""
    bit = {"t": T_BIT, "u": U_BIT, "r": R_BIT, "v": V_BIT}
    g = lambda c: [(r[C[c]], int(d[8:])) for d, r in sorted(ds.items()) if r[C[c]] is not None and not r[C["suspeito"]] & bit[c[0]]]
    cheio = lambda c, h: {int(d[8:]): r[C[c]] for d, r in ds.items() if r[C[c]] is not None and r[C[h]] >= MIN_H and not r[C["suspeito"]] & bit[c[0]]}
    tm, tx, tn, um, vm = cheio("t_med", "horas_t"), cheio("t_max", "horas_t"), cheio("t_min", "horas_t"), cheio("ur_med", "horas_ur"), cheio("vento_med", "horas_vento")
    raj, v, nada = g("rajada"), lambda q: list(q.values()), (None, None)
    minima = [(x, d) for d, x in sorted(tn.items())]        # a mínima de um dia pela metade é a da parte quente: só dias de MIN_H horas
    alto = lambda q: max(q, key=lambda x: x[0], default=nada)     # no empate, o primeiro dia
    mx, mn, un, vr = alto(g("t_max")), min(minima, default=nada), min(g("ur_min"), default=nada), alto(raj)
    inc = sum(b for b, q in ((1, tm), (2, tx), (4, tn), (8, um), (16, {d for _, d in raj})) if falha_mes(q, am))
    return [len(tm), media(v(tm)), media(v(tx)), media(v(tn)), mx[0], mx[1], mn[0], mn[1], len(um), media(v(um), 0), un[0], un[1], len(vm), media(v(vm)), vr[0], vr[1],
            len(tx), len(tn), inc]


def chuva_mes(v, am, ec):
    """v {dia: [mm, horas]} -> lista na ordem de CAMPOS_CHUVA e se faltam dias (menos de 80% com MIN_H horas ou mais; ec = dias que o mês em
    curso já tem). O total soma também os dias pela metade: é o mínimo que choveu."""
    cheios = sum(1 for _, n in v.values() if n >= MIN_H)
    mx = max(((x, -int(d[8:])) for d, (x, _) in v.items()), default=(None, None))
    n = ec or calendar.monthrange(int(am[:4]), int(am[5:]))[1]
    return [round(sum(x for x, _ in v.values()), 1), mx[0], -mx[1] if mx[0] else None, cheios], cheios < .8 * n


def historico(agora, cad, dias, saida=None, chuva=None):
    """Grava hist, dia e ano em saida. chuva {estação: {dia: [mm, horas]}} só vem para as particulares: a das outras é a do SEIA."""
    hoje, saida = agora.astimezone(clima.FUSO).date(), saida or PASTA
    d0 = hoje - dt.timedelta(days=DIAS_SERIE - 1)
    pasta, estado, tem = os.path.join(saida, "hist"), {}, {}
    por_dia, por_ano = {}, {}                                            # todas as estações juntas: mapa do histórico e perguntas
    for x in ("hist", "dia", "ano"):
        os.makedirs(os.path.join(saida, x), exist_ok=True)
        for f in os.listdir(os.path.join(saida, x)):
            os.remove(os.path.join(saida, x, f))
    for k, ds in dias.items():
        if k not in cad:
            continue
        por, chs, pc = {}, (chuva or {}).get(k, {}), {}
        for d, r in ds.items():
            por.setdefault(d[:7], {})[d] = r
        for d, r in chs.items():
            pc.setdefault(d[:7], {})[d] = r
        meses = {m: mes_de(por.get(m, {}), m) for m in sorted({*por, *pc})}
        if chuva is not None:
            for m, v in meses.items():
                c, falta = chuva_mes(pc[m], m, hoje.day if m == hoje.isoformat()[:7] else 0) if m in pc else ([None, None, None, 0], True)
                v[18] += 32 * falta
                v.extend(c)
        meses = {m: v for m, v in meses.items() if any(v[i] is not None for i in (1, 4, 6, 9, 10, 13, 14, 19) if i < len(v))}
        if not meses:
            continue
        serie = {}
        # média e mínima de um dia pela metade enganam (só a parte quente do dia): exigem MIN_H horas
        for n, c, h, bit in (("tx", "t_max", None, T_BIT), ("tn", "t_min", "horas_t", T_BIT), ("tm", "t_med", "horas_t", T_BIT), ("ur", "ur_med", "horas_ur", U_BIT),
                             ("un", "ur_min", None, U_BIT), ("raj", "rajada", None, R_BIT)):
            v = []
            for i in range(DIAS_SERIE):
                r = ds.get((d0 + dt.timedelta(days=i)).isoformat())
                ruim = r and (r[C["suspeito"]] & bit or (h and r[C[h]] < MIN_H))
                v.append(None if r is None or ruim else r[C[c]])
            if any(x is not None for x in v):
                serie[n] = v
        if chs:
            v = [chs.get((d0 + dt.timedelta(days=i)).isoformat()) for i in range(DIAS_SERIE)]
            serie["ch"] = [r[0] if r and (r[1] >= MIN_H or r[0] > 0) else None for r in v]      # zero com poucas horas não é "sem chuva"
        nome = k.replace("@", "_")
        clima.Coletor._grava(os.path.join(pasta, nome + ".json"), {"cod": k, "campos": CAMPOS_MES + CAMPOS_CHUVA * (chuva is not None), "meses": meses, "de": d0.isoformat(), "dias": serie,
                             "conferir": sum(1 for r in ds.values() if r[C["suspeito"]] & (T_BIT | U_BIT | R_BIT))})
        a = sorted(meses)
        tem[k] = [a[0], a[-1], len(meses)]
        for n, v in serie.items():
            for i, x in enumerate(v):
                if x is not None:
                    d = d0 + dt.timedelta(days=i)
                    q = por_dia.setdefault(d.isoformat()[:7], {}).setdefault(k, {})
                    q.setdefault(n, [None] * calendar.monthrange(d.year, d.month)[1])[d.day - 1] = x
        for i in range(DIAS_SERIE):                                      # dia com poucas horas: a máxima pode ter sido maior
            d = d0 + dt.timedelta(days=i)
            r = ds.get(d.isoformat())
            if r and r[C["t_max"]] is not None and r[C["horas_t"]] < MIN_H and k in por_dia.get(d.isoformat()[:7], {}):
                por_dia[d.isoformat()[:7]][k].setdefault("p", {})[str(d.day)] = r[C["horas_t"]]
            r = chs.get(d.isoformat())
            if r and r[0] > 0 and r[1] < MIN_H:
                por_dia[d.isoformat()[:7]][k].setdefault("pc", {})[str(d.day)] = r[1]
        for m, v in meses.items():
            por_ano.setdefault(m[:4], {}).setdefault(k, {})[m[5:]] = v
            e = estado.setdefault(m, {"tx": [], "tn": [], "ur": [], "raj": []})
            for c, i in (("tx", 4), ("tn", 6), ("ur", 10), ("raj", 14)):
                if v[i] is not None:
                    e[c].append([v[i], k, v[i + 1]])
    for e in estado.values():
        e["n"] = {c: len(e[c]) for c in ("tx", "tn", "ur", "raj")}
        for c, inv in (("tx", True), ("tn", False), ("ur", False), ("raj", True)):
            e[c] = sorted(e[c], key=lambda q: q[0], reverse=inv)[:TOPO]
    for x, q in (("dia", por_dia), ("ano", por_ano)):
        for m, est in q.items():
            clima.Coletor._grava(os.path.join(saida, x, m + ".json"), {"est": est})
    return tem, estado


def chuva_nova(agora):
    """chuva24.json, só se for desta rodada ou quase: o arquivo restaurado do ramo pode ser de dias atrás."""
    ch = le("chuva24", "chuva24.json")
    if ch.get("gerado_em") and agora - dt.datetime.fromisoformat(ch["gerado_em"]) <= dt.timedelta(hours=ATRASO):
        return ch
    return {"erros": dict.fromkeys(("INEMA", "INMET", "CEMADEN", "ANA"), "sem atualização")}


def chuva_part():
    """{estação: {AAAA-MM-DD: [mm, horas]}} de telemetria/particulares/chuva/*.json."""
    out, p = {}, os.path.join(AQUI, "particulares", "chuva")
    for f in sorted(os.listdir(p)) if os.path.isdir(p) else ():
        if re.fullmatch(r"\d{4}\.json", f):
            for k, ds in le("particulares", "chuva", f)["est"].items():
                out.setdefault(k, {}).update({f"{f[:4]}-{d}": r for d, r in ds.items()})
    return out


def limpa_chuva(ch, pc, cad, seia, hoje):
    """Tira da chuva das particulares o que as vizinhas oficiais (SEIA, as 6 mais próximas até 100 km) desmentem: pluviômetro zerado em 30 dias
    com as vizinhas somando 10 mm ou mais, e dia de 100 mm ou mais sem nenhuma vizinha com 10 mm. Devolve quantos dias saíram."""
    est, n = seia.get("est") or {}, 0
    ini = dt.date(seia["ano"], 1, 1) if seia.get("ano") else None
    of = [(e, est[c]) for k, e in cad.items() if (c := e.get("seia") or k) in est]
    val = lambda s, d: s[i] if ini and 0 <= (i := (d - ini).days) < len(s) else None
    for k, ds in ch.items():
        if k not in pc or not of:
            continue
        viz = [s for q, s in sorted(((km(pc[k], e), s) for e, s in of), key=lambda z: z[0])[:6] if q <= 100]
        for d in [d for d, r in ds.items() if r[0] >= 100]:
            v = [x for s in viz if (x := val(s, dt.date.fromisoformat(d))) is not None]
            if len(v) >= 4 and max(v) < 10:
                del ds[d]
                n += 1
        d30 = [dt.date.fromisoformat(d) for d, r in ds.items() if d >= (hoje - dt.timedelta(days=30)).isoformat() and r[1] >= MIN_H]
        if len(d30) >= 15 and not any(ds[d.isoformat()][0] for d in d30):
            somas = [sum(x) for s in viz if len(x := [y for d in d30 if (y := val(s, d)) is not None]) >= 15]
            if len(somas) >= 3 and statistics.median(somas) >= 10:
                for d in d30:
                    del ds[d.isoformat()]
                n += len(d30)
    return n


def particulares(agora, cad, regs, dias, chuva, cron, seia=None):
    """{"cad", "est"} das estações particulares, e o histórico delas em tempo/particulares. São conferidas contra todas as vizinhas, mas nada
    delas volta para as contas das oficiais. Com a Sigma parada, some o "agora" e fica o histórico."""
    P, hoje = le("particulares", "horas.json"), agora.astimezone(clima.FUSO).date()
    if not P.get("est"):
        return {"cad": {}, "est": {}}
    velho = not P.get("gerado_em") or agora - dt.datetime.fromisoformat(P["gerado_em"]) > dt.timedelta(hours=ATRASO)
    fora = sigma.repetidas(P["est"], P["regs"])
    crus = {} if velho else {k: v for k, v in P["regs"].items() if k in P["est"] and k not in fora}
    pc = {k: {"rede": "PARTICULAR", "nome": f"{e['mun']}, particular {e['n']}", "mun": e["mun"], "lat": e["lat"], "lon": e["lon"], "op": sigma.REDES[e["rede"]]}
          for k, e in P["est"].items() if k not in fora}
    pr, todos = sigma.registros(crus), {**cad, **pc}
    # histórico, com as mesmas regras das outras redes; as oficiais entram como vizinhas, em cópia
    dp, ch30 = {k: v for k, v in dias_auto("particulares").items() if k in pc}, chuva_part()
    datas = {d for ds in dp.values() for d in ds}
    marca(todos, {**{k: q for k, ds in dias.items() if (q := {d: list(ds[d]) for d in datas & ds.keys()})}, **dp})
    cron = {**(cron or {}), **cronico(dp, hoje)}
    tirados = limpa_chuva(ch30, pc, cad, seia or {}, hoje)
    tem, _ = historico(agora, pc, {**{k: {} for k in ch30}, **dp}, os.path.join(PASTA, "particulares"), ch30)
    ontem = (agora.astimezone(clima.FUSO).date() - dt.timedelta(days=1)).isoformat()
    ont = {k: {ontem: list(ds[ontem])} for k, ds in dias.items() if ontem in ds}
    for k, rs in pr.items():
        r = hoje_de(rs, ontem)
        if r:
            ont[k] = {ontem: list(r)}
    marca(todos, ont)
    ch, horas = {**chuva, "est": dict(chuva.get("est", {}))}, chuva.get("horas") or []
    if horas:
        f9 = dt.datetime.fromisoformat(chuva["fechamento"])
        for k, hs in crus.items():
            h = [hs[s][5] if s in hs else None for s in horas]
            x = [(s, v) for s, v in zip(horas, h) if v is not None and clima.hora(s) > f9]
            if any(v is not None for v in h):
                ch["est"][k] = {"h": h, "desde_9h": round(sum(v for _, v in x), 1) if x else None, "n9": sum(1 for s, _ in x if s < horas[-1])}
    est = agora_json(agora, todos, {**regs, **pr}, ont, ch, {}, cron)["est"]
    est = {k: o for k, o in est.items() if k in pc}
    return {"gerado_em_fonte": P["gerado_em"], "repetidas": len(fora), "dias_de_chuva_tirados": tirados,
            "cad": {k: {**e, **({"hist": tem[k]} if k in tem else {})} for k, e in pc.items() if k in est or k in tem}, "est": est}


def main():
    agora = dt.datetime.now(clima.UTC)
    chuva = chuva_nova(agora)
    cad = cadastro(chuva)
    ho, hi, ha = le("clima", "horas.json"), le("inmet", "horas.json"), le("aeroportos", "horas.json")
    regs = {**ho.get("est", {}), **hi.get("est", {}), **ha.get("est", {})}
    dias = {**dias_inema(), **dias_auto("inmet"), **dias_auto("aeroportos"), **dias_conv()}
    marca(cad, dias)
    cron = cronico(dias, agora.astimezone(clima.FUSO).date())
    A = agora_json(agora, cad, regs, dias, chuva, le("seia_dia.json"), cron)
    tem, estado = historico(agora, cad, dias)
    A["cad"] = {k: {**{c: v for c, v in e.items() if c != "seia"}, **({"hist": tem[k]} if k in tem else {})} for k, e in cad.items()}
    falta = hi.get("marcas", {}).get("passado", {})
    for e in le("inmet_estacoes.json")["estacoes"]:                       # passado ainda chegando: ano em que a estação começou
        if e["cod"] in A["cad"] and falta.get(e["cod"], e.get("ate", agora.year)) >= e["de"]:
            A["cad"][e["cod"]]["baixando"] = e["de"]
    A["inmet"] = {"gerado_em": hi.get("gerado_em"), "faltam": sum(max(0, falta.get(e["cod"], e.get("ate", agora.year)) - e["de"] + 1) for e in le("inmet_estacoes.json")["estacoes"])}
    A["inema"], A["aeroportos"] = {"gerado_em": ho.get("gerado_em")}, {"gerado_em": ha.get("gerado_em")}
    os.makedirs(PASTA, exist_ok=True)
    clima.Coletor._grava(os.path.join(PASTA, "agora.json"), A)
    try:
        X = particulares(agora, cad, regs, dias, chuva, cron, le("seia_dia.json"))
    except Exception as e:                                              # uma falha aqui não pode tirar do ar as redes oficiais
        print(f"::warning::particulares: {type(e).__name__}")
        X = {"cad": {}, "est": {}}
    clima.Coletor._grava(os.path.join(PASTA, "particulares.json"), {"gerado_em": A["gerado_em"], **X})
    print("particulares:", {"mostradas": len(X["est"]), "repetidas": X.get("repetidas", 0), "historico": sum("hist" in e for e in X["cad"].values()), "dias_de_chuva_tirados": X.get("dias_de_chuva_tirados", 0), "em_conferencia": sum("susp" in o for o in X["est"].values())})
    clima.Coletor._grava(os.path.join(PASTA, "estado.json"), {"gerado_em": A["gerado_em"], "meses": dict(sorted(estado.items()))})
    print("tempo:", {"agora": len(A["est"]), "com_temperatura": sum(1 for o in A["est"].values() if "t" in o), "com_chuva": sum(1 for o in A["est"].values() if "h" in o),
                     "historico": len(tem), "meses": len(estado), "cronicas": cron, "em_conferencia": sorted(k for k, o in A["est"].items() if "susp" in o)})


if __name__ == "__main__":
    main()
