"""
Chance de chuva (%) para a Bahia, dia a dia, até 10 dias — previsão por conjunto do ECMWF (51 previsões da mesma rodada).

Fonte: ECMWF Open Data (CC-BY-4.0), produto "enfo-ep": probabilidade pronta de a chuva de 24 h ser de pelo menos 1, 10 e 50 mm (tpg1, tpg10,
tpg50), grade de 0,25°. Janelas de 24 h das 00 às 24 UTC, isto é, das 21h do dia anterior às 21h do dia na hora da Bahia.
Saída (ramo dados-chance): chance/chance.json e chance/chance_<mm>_<n>.png (n = 1 a 10). O chance.json traz também a chance média por
município (média da área), usada em outros painéis.

Uso: python mapas/gerar_chance.py --saida chance [--se-nova]     (--se-nova: sai com rodar=false se a rodada já foi publicada)
"""
import argparse
import datetime as dt
import json
import os
import sys
from concurrent.futures import ThreadPoolExecutor

import eccodes
import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI); sys.path.insert(0, os.path.join(os.path.dirname(AQUI), "chuva"))
import gerar_curto as gc                                    # noqa: E402  desenho e contornos dos mapas de curto prazo
from gerar_merge import Pesos                               # noqa: E402  média por município

BASES = ["https://storage.googleapis.com/ecmwf-open-data", "https://ecmwf-forecasts.s3.eu-central-1.amazonaws.com", "https://data.ecmwf.int/forecasts"]
LIMIARES = [1, 10, 50]
NDIAS = 10
FUSO = dt.timezone(dt.timedelta(hours=-3))
gc.VAR["chance"] = {"rot": "Chance de chuva (%)", "niveis": [10, 30, 50, 70, 90], "ext": "max", "grupo": "Chance",
                    "cores": ["#d3e6f7", "#92c0ea", "#4a90d9", "#1f5fae", "#0b3270"]}


def urls(c, ate, ext):
    d, h = c.strftime("%Y%m%d"), c.strftime("%H")
    return [f"{b}/{d}/{h}z/ifs/0p25/enfo/{d}{h}0000-{ate}h-enfo-ep.{ext}" for b in BASES]


def baixa(c, ate, ext, faixa=None):
    erro = None
    for u in urls(c, ate, ext) * 2:
        try:
            r = gc.http_get(u, {"Range": f"bytes={faixa[0]}-{faixa[0] + faixa[1] - 1}"} if faixa else None, tentativas=1, timeout=60)
            if faixa and len(r) != faixa[1]:
                raise RuntimeError("recorte com tamanho errado")
            return r
        except Exception as e:  # noqa: BLE001
            erro = e
    raise RuntimeError(f"{urls(c, ate, ext)[0].rsplit('/', 1)[-1]}: nenhum servidor respondeu ({erro})")


def rodada():
    """rodada 00 ou 12 UTC mais nova com os 10 dias prontos"""
    agora = dt.datetime.now(dt.timezone.utc).replace(tzinfo=None, minute=0, second=0, microsecond=0)
    b = agora.replace(hour=12 if agora.hour >= 12 else 0)
    for i in range(4):
        c = b - dt.timedelta(hours=12 * i)
        if any(gc.existe(u) for u in urls(c, 240 if c.hour == 0 else 360, "index")):
            return c
    raise RuntimeError("nenhuma rodada do conjunto disponível")


def janelas(c):
    """[(dia, passo inicial, passo final, arquivo)]: 10 dias, das 00 às 24 UTC, a partir do primeiro que começa na rodada ou depois"""
    a = 0 if c.hour == 0 else 12
    out = []
    for k in range(NDIAS):
        i, f = a + 24 * k, a + 24 * (k + 1)
        out.append(((c + dt.timedelta(hours=i)).date(), i, f, 240 if f <= 240 else 360))
    return out


def le(raw):
    h = eccodes.codes_new_from_message(raw)
    try:
        v = eccodes.codes_get_values(h).reshape(eccodes.codes_get(h, "Nj"), eccodes.codes_get(h, "Ni"))
        la = eccodes.codes_get_array(h, "distinctLatitudes"); lo = eccodes.codes_get_array(h, "distinctLongitudes")
        if (la[0] < la[-1]) != bool(eccodes.codes_get(h, "jScansPositively")):
            la = la[::-1]
    finally:
        eccodes.codes_release(h)
    lo = np.where(lo > 180, lo - 360, lo)
    iy = [int(abs(la - x).argmin()) for x in gc.LATS]; ix = [int(abs(lo - x).argmin()) for x in gc.LONS]
    return np.clip(v[np.ix_(iy, ix)], 0, 100)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--saida", default="chance"); ap.add_argument("--se-nova", action="store_true")
    a = ap.parse_args()
    c = rodada(); rot = c.strftime("%Y-%m-%dT%HZ")
    if a.se_nova:
        try:
            with open(os.path.join(a.saida, "chance.json"), encoding="utf-8") as f:
                igual = json.load(f)["rodada"] == rot
        except Exception:  # noqa: BLE001
            igual = False
        print("rodar=" + ("false" if igual else "true")); return
    J = janelas(c); gc.log(f"rodada {rot}: {J[0][0]} a {J[-1][0]}")
    idx = {}
    for ate in sorted({j[3] for j in J}):
        for lin in baixa(c, ate, "index").decode().splitlines():
            j = json.loads(lin)
            if str(j.get("param", "")).startswith("tpg"):
                idx[(j["param"], j["step"])] = (ate, int(j["_offset"]), int(j["_length"]))
    ped = [(mm, n, d, idx[(f"tpg{mm}", f"{i}-{f}")]) for n, (d, i, f, _a) in enumerate(J, 1) for mm in LIMIARES]
    with ThreadPoolExecutor(6) as ex:                        # só o download é paralelo (a eccodes não aceita leitura em paralelo)
        raws = list(ex.map(lambda p: baixa(c, p[3][0], "grib2", p[3][1:]), ped))
    os.makedirs(a.saida, exist_ok=True)
    M = gc.Mapa("ne", gc.carregar_geo()); P = Pesos(gc.LATS, gc.LONS)
    mun = {mm: [] for mm in LIMIARES}
    for (mm, n, d, _x), raw in zip(ped, raws):
        v = le(raw)
        mun[mm].append([None if x is None else int(round(x)) for x in P.medias(v)])
        M.desenha("chance", {"c": v}, f"ECMWF (conjunto) · chance de chover pelo menos {mm} mm · {gc.DIAS_SEMANA[d.weekday()]} {d:%d/%m} · rodada {c:%d/%m %H} UTC", "",
                  os.path.join(a.saida, f"chance_{mm}_{n}.png"))
    doc = {"gerado_em": dt.datetime.now(FUSO).isoformat(timespec="minutes"), "rodada": rot, "limiares": LIMIARES, "dias": [j[0].isoformat() for j in J],
           "legenda": gc.legenda(gc.VAR["chance"]), "fonte": "ECMWF Open Data (CC-BY-4.0), previsão por conjunto, 0,25°; 24 h das 21h do dia anterior às 21h do dia",
           "mun": P.nomes, "p": {str(mm): [[mun[mm][k][i] for k in range(len(J))] for i in range(len(P.nomes))] for mm in LIMIARES}}
    with open(os.path.join(a.saida, "chance.json"), "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
    gc.log(f"OK: {len(ped)} mapas; {sum(os.path.getsize(os.path.join(a.saida, x)) for x in os.listdir(a.saida)) // 1024} KB")


if __name__ == "__main__":
    main()
