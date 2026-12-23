"""Qualidade do ar na Bahia (rede CETREL/INEMA) -> ar/status.json e ar/historico.json (painel de qualidade do ar).

Fontes (sem login):
- MonitorAr/MMA (backend do aplicativo, sem documentação oficial):
  https://monitorar-backend.mma.gov.br/v1/estacao/proximas?lat=..&lng=..  -> estações com o IQAr horário de cada
  poluente nas últimas ~24 h, a classe do IQAr e a última temperatura, umidade, chuva e velocidade do vento.
  Vem só o ÍNDICE (IQAr), não a concentração: a concentração é estimada aqui invertendo as faixas do IQAr
  (interpolação linear por faixa, CONAMA 506/2024 + Guia Técnico do MMA), já na média do índice (1 h, 8 h ou 24 h).
- Open-Meteo (modelo, https://open-meteo.com): direção e velocidade do vento a 10 m, hora a hora, no ponto de cada
  estação. O MonitorAr não informa a direção do vento.

Histórico: cada rodada guarda as horas novas em ar/historico.json (o MonitorAr só mostra as últimas 24 h; o
histórico começa na primeira rodada e cresce). Datas em hora local da Bahia ("AAAA-MM-DDTHH").
Só Python padrão (sem pip). Roda de hora em hora (workflow .github/workflows/qualidade-ar.yml).
"""
import datetime as dt
import json
import os
import sys
import time
import urllib.parse
import urllib.request

AQUI = os.path.dirname(os.path.abspath(__file__))
HIST = os.path.join(AQUI, "historico.json")
SAIDA = os.path.join(AQUI, "status.json")
FUSO = dt.timezone(dt.timedelta(hours=-3))          # America/Bahia (sem horário de verão)
PONTO = (-12.75, -38.40)                            # centro da RMS/Polo: o "proximas" devolve as 15 estações da BA
API = "https://monitorar-backend.mma.gov.br/v1/estacao/proximas?lat=%s&lng=%s"
OPEN_METEO = "https://api.open-meteo.com/v1/forecast"
DIAS_STATUS = 7                                     # janela hora a hora do status.json (o resto fica no histórico)
UA = {"User-Agent": "inema-tempo-e-clima/1.0 (+https://www.ba.gov.br/inema)", "Accept": "application/json"}

# nomes curtos (sem subscrito) usados no painel e no CSV
POL = {"SO₂": "SO2", "NO₂": "NO2", "O₃": "O3", "MP₁₀": "MP10", "MP₂,₅": "MP2.5", "CO": "CO"}
ORDEM = ["MP2.5", "MP10", "O3", "NO2", "SO2", "CO"]

# Faixas do IQAr: Orientação Técnica IQAr (MMA, jan/2025, Quadro 1) = Guia Técnico MMA 2026 (Quadro 17), com base
# na CONAMA 506/2024. "c" = concentrações nos limites das faixas Boa/Moderada/Ruim/Muito ruim/Péssima, na média do
# índice; µg/m³ (CO em ppm). O limite de Boa é o Padrão Final (= diretriz da OMS 2021); Moderada/Ruim é o PI-2.
# Conferido no backend: a inclinação índice x concentração bate com estas faixas (ex.: SO2 índice = conc. até 40).
CLASSES = [["Boa", 0, 40], ["Moderada", 41, 80], ["Ruim", 81, 120], ["Muito ruim", 121, 200], ["Péssima", 201, 400]]
FAIXAS = {
    "MP10":  {"media": "24 h", "un": "µg/m³", "c": [0, 45, 100, 150, 250, 600]},
    "MP2.5": {"media": "24 h", "un": "µg/m³", "c": [0, 15, 50, 75, 125, 300]},
    "O3":    {"media": "8 h",  "un": "µg/m³", "c": [0, 100, 130, 160, 200, 800]},
    "CO":    {"media": "8 h",  "un": "ppm",   "c": [0, 9, 11, 13, 15, 50]},
    "NO2":   {"media": "1 h",  "un": "µg/m³", "c": [0, 200, 240, 320, 1130, 3750]},
    "SO2":   {"media": "24 h", "un": "µg/m³", "c": [0, 40, 50, 125, 800, 2620]},
}
# Padrões da CONAMA 506/2024 (etapa PI-2, vigente desde 01/01/2025; CO já no Padrão Final) e diretriz da OMS (2021)
# na mesma média do índice. Sinalização (no índice, sem depender da inversão): "acima da OMS / Padrão Final" quando
# IQAr > 40; "acima do padrão vigente" quando IQAr > 80 (CO: > 40, porque padrão vigente = Padrão Final = 9 ppm).
# "atencao_491" = nível de Atenção da CONAMA 491/2018 (revogada pela 518/2026; conferir o Anexo I da 518) — só referência.
LIMITES = {
    "MP10":  {"padrao": 100, "etapa": "PI-2", "pf": 45, "oms": 45, "iq_padrao": 80, "atencao_491": 250},
    "MP2.5": {"padrao": 50, "etapa": "PI-2", "pf": 15, "oms": 15, "iq_padrao": 80, "atencao_491": 125},
    "O3":    {"padrao": 130, "etapa": "PI-2", "pf": 100, "oms": 100, "iq_padrao": 80, "atencao_491": 200},
    "CO":    {"padrao": 9, "etapa": "PF", "pf": 9, "oms": 9, "iq_padrao": 40, "atencao_491": 15},
    "NO2":   {"padrao": 240, "etapa": "PI-2", "pf": 200, "oms": 200, "iq_padrao": 80, "atencao_491": 1130},
    "SO2":   {"padrao": 50, "etapa": "PI-2", "pf": 40, "oms": 40, "iq_padrao": 80, "atencao_491": 800},
}


def log(*a):
    print(dt.datetime.now(FUSO).strftime("%H:%M:%S"), *a, flush=True)


def baixa_json(url, tentativas=3, timeout=120):
    erro = None
    for i in range(tentativas):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception as e:                       # noqa: BLE001 - qualquer falha de rede vira nova tentativa
            erro = e
            log("falha", url.split("?")[0], repr(e)[:160], "tentativa", i + 1)
            time.sleep(10 * (i + 1))
    raise RuntimeError("não foi possível baixar %s: %r" % (url.split("?")[0], erro))


def classe(iq):
    if iq is None:
        return None
    for nome, a, b in CLASSES:
        if iq <= b + 0.999:
            return nome
    return "Péssima"


def concentracao(pol, iq):
    """Inverte o IQAr para a concentração (interpolação linear dentro da faixa)."""
    if iq is None or pol not in FAIXAS:
        return None
    c = FAIXAS[pol]["c"]
    lim = [(0, 40), (40, 80), (80, 120), (120, 200), (200, 400)]   # índice contínuo para a inversão
    for k, (i0, i1) in enumerate(lim):
        if iq <= i1 or k == len(lim) - 1:
            v = c[k] + (min(iq, i1) - i0) * (c[k + 1] - c[k]) / (i1 - i0)
            return round(v, 2 if pol == "CO" else 1)
    return None


def hora_local(s):
    """'2026-12-16 11:00' (hora da Bahia) -> '2026-12-16T11'."""
    return s[:10] + "T" + s[11:13]


def carrega_hist():
    try:
        with open(HIST, encoding="utf-8") as f:
            h = json.load(f)
    except (OSError, ValueError):
        h = {}
    for k in ("est", "iqar", "met", "vento"):
        h.setdefault(k, {})
    return h


def busca_monitorar(h, erros):
    try:
        j = baixa_json(API % PONTO)
    except Exception as e:                           # noqa: BLE001
        erros["monitorar"] = str(e)[:300]
        return 0
    novas = 0
    for e in j:
        uf = ((e.get("municipio") or {}).get("sgUf") or "")
        if uf != "BA":
            continue
        sid = str(e["idEstacao"])
        nome = " ".join(w if w in ("II", "I") else (w.lower() if w in ("DO", "DA", "DE", "DOS", "DAS") else w.capitalize()) for w in e["noEstacao"].split())
        nome = {"Lamarao": "Lamarão", "Concordia": "Concórdia"}.get(nome, nome)
        h["est"][sid] = {"id": sid, "nome": nome, "municipio": e["municipio"]["noMunicipio"],
                         "lat": float(e["nuLatitude"]), "lon": float(e["nuLongitude"]), "fonte": e.get("noFonteDados"),
                         "tipo": (e.get("categoriaEstacao") or {}).get("descricao"),
                         "ultima": e.get("dtUltimaAtualizacao"), "sem_info_3d": bool(e.get("semInfoMaisDeTresDias"))}
        hi = h["iqar"].setdefault(sid, {})
        for p in e.get("poluentes") or []:
            nome = POL.get(p.get("noPoluente"), p.get("noPoluente"))
            hp = hi.setdefault(nome, {})
            for m in p.get("medicoes") or []:
                if m.get("indiceQualidadeAr") is None or not m.get("dtMedicao"):
                    continue
                t = hora_local(m["dtMedicao"])
                if m.get("stDadoValidado") is False or m.get("dadoValidado") in (0, False):   # invalidado pela rede
                    if hp.pop(t, None) is not None:
                        novas += 1
                    h.setdefault("invalidados", {}).setdefault(sid, {}).setdefault(nome, [])
                    if t not in h["invalidados"][sid][nome]:
                        h["invalidados"][sid][nome].append(t)
                    continue
                v = round(float(m["indiceQualidadeAr"]), 2)
                if hp.get(t) != v:
                    novas += 1
                hp[t] = v
        if e.get("dtUltimaAtualizacao"):
            t = hora_local(e["dtUltimaAtualizacao"])
            met = [e.get("temperatura"), e.get("umidade"), e.get("chuva"), e.get("vento")]
            if any(x is not None for x in met):
                h["met"].setdefault(sid, {})[t] = met
    return novas


def busca_vento(h, erros):
    est = list(h["est"].values())
    if not est:
        return
    q = {"latitude": ",".join("%.4f" % e["lat"] for e in est), "longitude": ",".join("%.4f" % e["lon"] for e in est),
         "hourly": "wind_speed_10m,wind_direction_10m", "wind_speed_unit": "ms", "past_days": 2, "forecast_days": 1,
         "timezone": "America/Bahia"}
    try:
        j = baixa_json(OPEN_METEO + "?" + urllib.parse.urlencode(q))
    except Exception as e:                           # noqa: BLE001
        erros["open_meteo"] = str(e)[:300]
        return
    if isinstance(j, dict):
        j = [j]
    agora = dt.datetime.now(FUSO).strftime("%Y-%m-%dT%H")
    for e, r in zip(est, j):
        hv = h["vento"].setdefault(e["id"], {})
        hr = r.get("hourly") or {}
        for t, vel, d in zip(hr.get("time", []), hr.get("wind_speed_10m", []), hr.get("wind_direction_10m", [])):
            t = t[:13]
            if t <= agora and vel is not None and d is not None:
                hv[t] = [int(round(d)), round(vel, 1)]


def horas(fim, n):
    t = dt.datetime.strptime(fim, "%Y-%m-%dT%H")
    return [(t - dt.timedelta(hours=k)).strftime("%Y-%m-%dT%H") for k in range(n - 1, -1, -1)]


def resumo(h):
    agora = dt.datetime.now(FUSO)
    fim = agora.strftime("%Y-%m-%dT%H")
    hs = horas(fim, 24 * DIAS_STATUS)
    est = []
    for sid, e in sorted(h["est"].items(), key=lambda kv: (kv[1]["municipio"], kv[1]["nome"])):
        hi = h["iqar"].get(sid, {})
        pols = [p for p in ORDEM if p in hi] + sorted(p for p in hi if p not in ORDEM)
        atual, serie = {}, {}
        for p in pols:
            hp = hi[p]
            ult = max(hp) if hp else None
            iq = hp.get(ult) if ult else None
            c = concentracao(p, iq)
            lim = LIMITES.get(p, {})
            atual[p] = {"t": ult, "iqar": iq, "classe": classe(iq), "conc": c,
                        "acima_padrao": classe(iq) not in (None, "Boa") and (p == "CO" or classe(iq) != "Moderada"),
                        "acima_oms": classe(iq) not in (None, "Boa")}
            serie[p] = [hp.get(t) for t in hs]
        piores = [(v["iqar"], p) for p, v in atual.items() if v["iqar"] is not None and v["t"] and v["t"] >= hs[-24]]
        pior = max(piores) if piores else None
        met = h["met"].get(sid, {})
        mu = max(met) if met else None
        ve = h["vento"].get(sid, {})
        vu = max(ve) if ve else None
        est.append(dict(e, poluentes=pols, atual=atual,
                        pior={"pol": pior[1], "iqar": pior[0], "classe": classe(pior[0])} if pior else None,
                        met_atual={"t": mu, "temp": met[mu][0], "ur": met[mu][1], "chuva": met[mu][2], "vel": met[mu][3]} if mu else None,
                        vento_atual={"t": vu, "dir": ve[vu][0], "vel": ve[vu][1]} if vu else None,
                        serie=serie,
                        vento=[ve.get(t) for t in hs],
                        met=[met.get(t) for t in hs]))
    return {"gerado_em": agora.isoformat(timespec="minutes"), "ini": hs[0], "n": len(hs),
            "classes": CLASSES, "faixas": FAIXAS, "limites": LIMITES, "ordem": ORDEM, "estacoes": est}


def main():
    h = carrega_hist()
    erros = {}
    novas = busca_monitorar(h, erros)
    busca_vento(h, erros)
    if not h["est"]:
        log("ERRO", erros)
        sys.exit(1)
    h["atualizado_em"] = dt.datetime.now(FUSO).isoformat(timespec="minutes")
    with open(HIST, "w", encoding="utf-8") as f:
        json.dump(h, f, ensure_ascii=False, separators=(",", ":"), sort_keys=True)
    doc = resumo(h)
    doc["erros"] = erros
    # hora da última medição de verdade: com a fonte fora do ar o robô roda, mas esta hora não anda (Saúde dos dados e painel usam)
    ts = [v["t"] for e in doc["estacoes"] for v in e["atual"].values() if v["t"]]
    doc["dado_ate"] = max(ts) + ":00" if ts else None
    with open(SAIDA, "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
    log("OK", {"estacoes": len(doc["estacoes"]), "valores_novos": novas, "erros": erros})


if __name__ == "__main__":
    main()
