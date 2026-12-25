"""Prepara os arquivos do painel Tempo nas estações a partir do que os outros robôs da telemetria já gravaram.

Lê: telemetria/clima (INEMA), telemetria/inmet (INMET), telemetria/chuva24 (chuva das últimas 24 h das três redes) e, se vier,
telemetria/seia_dia.json (chuva diária do SEIA, o valor oficial do dia). Não consulta nenhum serviço.

Saídas (ramo dados-tempo):
  telemetria/tempo/agora.json        estações, últimas 72 h, hoje, ontem, chuva das últimas horas
  telemetria/tempo/hist/<cod>.json   por estação: resumo de cada mês, desde o começo, e os últimos 400 dias
  telemetria/tempo/estado.json       por mês: as 5 maiores máximas, menores mínimas, menores umidades e maiores rajadas

Convencionais do INMET entram só no histórico, como estações próprias (aparelho e forma de medir diferentes).
Leitura em conferência ("susp"): continua no arquivo, com a marca, mas fica fora de recordes, médias do mês e destaques.
"""
from __future__ import annotations

import datetime as dt
import json
import math
import os
import re
import statistics
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import clima  # noqa: E402

PASTA = os.path.join(AQUI, "tempo")
UR_CONF = 10                                  # umidade mínima do dia abaixo disto: em conferência
HORAS = 72                                    # horas de temperatura, umidade e vento no arquivo agora.json
ATRASO = 3                                    # a leitura de agora pode ter no máximo estas horas
DIAS_SERIE = 400
MIN_H = 18                                    # horas para o dia entrar nas médias
JANELAS = (1, 3, 6, 12, 24)
C = {n: i for i, n in enumerate(clima.CAMPOS_DIA)}
CAMPOS_MES = ["n_t", "t_med", "tx_med", "tn_med", "tx", "dia_tx", "tn", "dia_tn", "n_ur", "ur_med", "ur_min", "dia_ur", "n_v", "v_med",
              "rajada", "dia_raj", "n_x", "n_n"]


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
    return raj is not None and (raj >= 27.8 or (raj >= 20 and med is not None and raj > 6 * max(med, 1)))


def umid_susp(r):
    return r[C["ur_min"]] is not None and r[C["ur_min"]] < UR_CONF


def cadastro():
    """{código: dados fixos}, das que têm coordenada."""
    out = {}
    cad = le("estacoes.json")
    por = {(r, e["id"]): e for r in ("goes", "celular") for e in cad[r]}
    for q, k in clima.chaves(cad).items():
        e = por[q]
        out[k] = {"rede": "INEMA", "nome": e["nome"].title() if e["nome"].isupper() else e["nome"], "mun": e["municipio"], "lat": e.get("lat"), "lon": e.get("lon")}
    for e in le("inmet_estacoes.json")["estacoes"]:
        out[e["cod"]] = {"rede": "INMET", "nome": e["nome"].title() if e["nome"].isupper() else e["nome"], "mun": e["mun"], "lat": e["lat"], "lon": e["lon"]}
        if e["tipo"] == "convencional":
            out[e["cod"]]["conv"] = 1
        if not e["ativa"]:
            out[e["cod"]]["fechada"] = 1
    for e in le("cemaden_estacoes.json")["estacoes"]:
        out[e["cod"]] = {"rede": "CEMADEN", "nome": e["nome"], "mun": e["mun"], "lat": e["lat"], "lon": e["lon"], "seia": e.get("seia")}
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


def agora_json(agora, cad, regs, dias, chuva, seia):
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
                o["hoje"] = h
        x = (dias.get(k) or {}).get(ontem)
        if x:
            o["ontem"] = x
        q = chuva.get("est", {}).get(k)
        if q:
            o["h"], o["d9"], o["n9"] = q["h"], q["desde_9h"], q["n9"]
            j = janelas(q["h"], chuva["horas"], agora)
            if j:
                o["ch"] = j
        s = (seia.get("est") or {}).get(e.get("seia") or k)
        if s and seia.get("dias") and len(s) >= seia["dias"] and s[seia["dias"] - 1] is not None:
            o["seia"] = s[seia["dias"] - 1]
        if any(c in o for c in ("t", "ur", "v", "r", "h", "hoje")):
            est[k] = o
    confere(est, cad)
    return {"gerado_em": agora.astimezone(clima.FUSO).isoformat(timespec="minutes"), "horas": chs, "campos_dia": clima.CAMPOS_DIA,
            "chuva": {"gerado_em": chuva.get("gerado_em"), "horas": chuva.get("horas", []), "fechamento": chuva.get("fechamento"),
                      "janelas": JANELAS, "erros": chuva.get("erros", {})},
            "seia_dia": (dt.date(seia["ano"], 1, 1) + dt.timedelta(days=seia["dias"] - 1)).isoformat() if seia.get("dias") else None,
            "est": est}


def confere(est, cad):
    """Marca leituras de agora para conferência: "t" muito diferente das vizinhas na mesma hora; "v" pela regra da rajada."""
    com = {k: (len(o["t"]) - 1 - next((i for i, x in enumerate(reversed(o["t"])) if x is not None), 99)) for k, o in est.items() if "t" in o}
    for k, o in est.items():
        s = set()
        if "hoje" in o and o["hoje"][C["suspeito"]]:
            s.add("t")
        i = com.get(k, -1)
        if i >= 0:
            v = sorted((km(cad[k], cad[q]), est[q]["t"][i]) for q in com if q != k and est[q]["t"][i] is not None)[:6]
            v = [t for d, t in v if d <= 200]
            if len(v) >= 4 and abs(o["t"][i] - statistics.median(v)) > 10:
                s.add("t")
        for r in (o.get("hoje"), o.get("ontem")):
            if r and vento_susp(r[C["rajada"]], r[C["vento_med"]]):
                s.add("v")
            if r and umid_susp(r):
                s.add("u")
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


def mes_de(ds, conv):
    """ds {dia: registro} de um mês -> lista na ordem de CAMPOS_MES. Médias só com dias de MIN_H horas ou mais."""
    ruim = lambda c, r: (c[0] == "t" and r[C["suspeito"]]) or (c[0] == "u" and umid_susp(r))
    g = lambda c: [(r[C[c]], int(d[8:])) for d, r in sorted(ds.items()) if r[C[c]] is not None and not ruim(c, r)]
    cheio = lambda c, h: [r[C[c]] for d, r in ds.items() if r[C[c]] is not None and r[C[h]] >= MIN_H and not ruim(c, r)]
    raj = [(r[C["rajada"]], int(d[8:])) for d, r in sorted(ds.items()) if r[C["rajada"]] is not None and not vento_susp(r[C["rajada"]], r[C["vento_med"]])]
    tm, tx, tn, um, vm = cheio("t_med", "horas_t"), cheio("t_max", "horas_t"), cheio("t_min", "horas_t"), cheio("ur_med", "horas_ur"), cheio("vento_med", "horas_vento")
    mx, mn, un, vr = max(g("t_max"), default=(None, None)), min(g("t_min"), default=(None, None)), min(g("ur_min"), default=(None, None)), max(raj, default=(None, None))
    return [len(tm), media(tm), media(tx), media(tn), mx[0], mx[1], mn[0], mn[1], len(um), media(um, 0), un[0], un[1], len(vm), media(vm), vr[0], vr[1], len(tx), len(tn)]


def historico(agora, cad, dias):
    hoje = agora.astimezone(clima.FUSO).date()
    d0 = hoje - dt.timedelta(days=DIAS_SERIE - 1)
    pasta, estado, tem = os.path.join(PASTA, "hist"), {}, {}
    os.makedirs(pasta, exist_ok=True)
    for f in os.listdir(pasta):
        os.remove(os.path.join(pasta, f))
    for k, ds in dias.items():
        if k not in cad:
            continue
        por = {}
        for d, r in ds.items():
            por.setdefault(d[:7], {})[d] = r
        conv = bool(cad[k].get("conv"))
        meses = {m: mes_de(por[m], conv) for m in sorted(por)}
        meses = {m: v for m, v in meses.items() if any(v[i] is not None for i in (1, 4, 6, 9, 10, 13, 14))}
        if not meses:
            continue
        serie = {}
        for n, c in (("tx", "t_max"), ("tn", "t_min"), ("tm", "t_med"), ("ur", "ur_med"), ("un", "ur_min"), ("raj", "rajada")):
            v = []
            for i in range(DIAS_SERIE):
                r = ds.get((d0 + dt.timedelta(days=i)).isoformat())
                ruim = r and ((n[0] == "t" and r[C["suspeito"]]) or (n[0] == "u" and umid_susp(r)) or (n == "raj" and vento_susp(r[C["rajada"]], r[C["vento_med"]])))
                v.append(None if r is None or ruim else r[C[c]])
            if any(x is not None for x in v):
                serie[n] = v
        nome = k.replace("@", "_")
        clima.Coletor._grava(os.path.join(pasta, nome + ".json"), {"cod": k, "campos": CAMPOS_MES, "meses": meses, "de": d0.isoformat(), "dias": serie,
                             "conferir": sum(1 for r in ds.values() if r[C["suspeito"]] or umid_susp(r) or vento_susp(r[C["rajada"]], r[C["vento_med"]]))})
        a = sorted(meses)
        tem[k] = [a[0], a[-1], len(meses)]
        for m, v in meses.items():
            e = estado.setdefault(m, {"tx": [], "tn": [], "ur": [], "raj": []})
            for c, i in (("tx", 4), ("tn", 6), ("ur", 10), ("raj", 14)):
                if v[i] is not None:
                    e[c].append([v[i], k, v[i + 1]])
    for e in estado.values():
        e["n"] = {c: len(e[c]) for c in ("tx", "tn", "ur", "raj")}
        for c, inv in (("tx", True), ("tn", False), ("ur", False), ("raj", True)):
            e[c] = sorted(e[c], key=lambda q: q[0], reverse=inv)[:5]
    return tem, estado


def main():
    agora = dt.datetime.now(clima.UTC)
    cad = cadastro()
    ho, hi = le("clima", "horas.json"), le("inmet", "horas.json")
    regs = {**ho.get("est", {}), **hi.get("est", {})}
    dias = {**dias_auto("clima"), **dias_auto("inmet"), **dias_conv()}
    A = agora_json(agora, cad, regs, dias, le("chuva24", "chuva24.json"), le("seia_dia.json"))
    tem, estado = historico(agora, cad, dias)
    A["cad"] = {k: {**{c: v for c, v in e.items() if c != "seia"}, **({"hist": tem[k]} if k in tem else {})} for k, e in cad.items() if k in A["est"] or k in tem}
    falta = hi.get("marcas", {}).get("passado", {})
    A["inmet"] = {"gerado_em": hi.get("gerado_em"), "faltam": sum(max(0, falta.get(e["cod"], e.get("ate", agora.year)) - e["de"] + 1) for e in le("inmet_estacoes.json")["estacoes"])}
    A["inema"] = {"gerado_em": ho.get("gerado_em")}
    os.makedirs(PASTA, exist_ok=True)
    clima.Coletor._grava(os.path.join(PASTA, "agora.json"), A)
    clima.Coletor._grava(os.path.join(PASTA, "estado.json"), {"gerado_em": A["gerado_em"], "meses": dict(sorted(estado.items()))})
    print("tempo:", {"agora": len(A["est"]), "com_temperatura": sum(1 for o in A["est"].values() if "t" in o), "com_chuva": sum(1 for o in A["est"].values() if "h" in o),
                     "historico": len(tem), "meses": len(estado), "em_conferencia": sorted(k for k, o in A["est"].items() if "susp" in o)})


if __name__ == "__main__":
    main()
