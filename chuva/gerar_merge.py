"""
Chuva diária por município da Bahia pelo MERGE (CPTEC/INPE) — gera chuva/merge.json (ramo dados-merge).

MERGE = satélite (GPM/IMERG) corrigido com pluviômetros, grade de 0,1° (~11 km), um arquivo por dia, sem cadastro:
  https://ftp.cptec.inpe.br/modelos/tempo/MERGE/GPM/DAILY/AAAA/MM/MERGE_CPTEC_AAAAMMDD.grib2
O arquivo do dia D traz a chuva das 24 h que terminam às 12 UTC de D (9h na Bahia), o mesmo dia pluviométrico das estações.
Costuma sair no começo da tarde do próprio dia D. O CHIRPS continua sendo a série para comparar com a média desde 1981; o MERGE
serve para os últimos dias, que o CHIRPS só entrega depois de cerca de uma semana.

Valor do município = média dos pixels ponderada pela área do município dentro de cada pixel (subgrade 10×10 por pixel).
merge.json tem o formato do diario.json: inicio, fim, tipo (um caractere por dia: m = MERGE, - = sem arquivo), mun, v. Serve também
de cache: cada rodada lê só os dias que faltam e relê os REVISA últimos (o CPTEC às vezes refaz o arquivo).
"""
import argparse
import datetime as dt
import json
import os
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor

import eccodes
import numpy as np
from matplotlib.path import Path

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GEO = os.path.join(RAIZ, "extremos", "municipios_ba.geojson")
SAIDA = os.path.join(RAIZ, "chuva", "merge.json")
URL = "https://ftp.cptec.inpe.br/modelos/tempo/MERGE/GPM/DAILY/%Y/%m/MERGE_CPTEC_%Y%m%d.grib2"
UA = {"User-Agent": "inema-chuva/1.0 (github actions)"}
FUSO = dt.timezone(dt.timedelta(hours=-3))
NDIAS = 190         # dias guardados (a maior janela do painel é de 180 dias)
REVISA = 5
SUB = 10
OESTE, LESTE, SUL, NORTE = -47.0, -37.0, -18.8, -8.2


def log(*a):
    print(time.strftime("%H:%M:%S"), *a, flush=True)


def baixa(url, tentativas=4, timeout=90):
    """bytes do arquivo, ou None se ele ainda não existe (404)"""
    erro = None
    for i in range(tentativas):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            erro = e
        except Exception as e:  # noqa: BLE001
            erro = e
        time.sleep(5 * (i + 1))
    raise RuntimeError(f"falhou: {url} ({erro})")


def le(raw):
    """(chuva em mm, latitudes, longitudes) da janela da Bahia. A 1ª mensagem do arquivo é a chuva; a 2ª, o nº de pluviômetros."""
    ini = raw.find(b"GRIB")
    if ini < 0 or raw[ini + 7] != 2:
        raise RuntimeError("não é um arquivo GRIB2")
    h = eccodes.codes_new_from_message(raw[ini:ini + int.from_bytes(raw[ini + 8:ini + 16], "big")])
    try:
        v = eccodes.codes_get_values(h).reshape(eccodes.codes_get(h, "Nj"), eccodes.codes_get(h, "Ni"))
        falta = eccodes.codes_get(h, "missingValue")
        la = eccodes.codes_get_array(h, "distinctLatitudes"); lo = eccodes.codes_get_array(h, "distinctLongitudes")
        if (la[0] < la[-1]) != bool(eccodes.codes_get(h, "jScansPositively")):
            la = la[::-1]                                      # a ordem das linhas segue a varredura do arquivo
    finally:
        eccodes.codes_release(h)
    lo = np.where(lo > 180, lo - 360, lo)
    v = np.where((v == falta) | (v < 0) | (v > 1500), np.nan, v)
    iy = np.where((la >= SUL) & (la <= NORTE))[0]; ix = np.where((lo >= OESTE) & (lo <= LESTE))[0]
    return v[np.ix_(iy, ix)], la[iy], lo[ix]


class Pesos:
    """pixels e pesos (área) de cada município na grade lida"""
    def __init__(self, la, lo):
        with open(GEO, encoding="utf-8") as f:
            fs = json.load(f)["features"]
        self.la, self.lo = la, lo
        dy, dx = abs(la[1] - la[0]), abs(lo[1] - lo[0])
        off = (np.arange(SUB) + .5) / SUB - .5
        gx = (lo[:, None] + off[None, :] * dx).ravel(); gy = (la[:, None] + off[None, :] * dy).ravel()
        self.nomes, self.px, self.w = [], [], []
        for ft in fs:
            g = ft["geometry"]; pols = g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]
            c = {}
            for pol in pols:
                a = np.array(pol[0], float)[:, :2]
                kx = np.where((gx >= a[:, 0].min()) & (gx <= a[:, 0].max()))[0]; ky = np.where((gy >= a[:, 1].min()) & (gy <= a[:, 1].max()))[0]
                if not len(kx) or not len(ky):
                    continue
                X, Y = np.meshgrid(gx[kx], gy[ky]); pt = np.column_stack([X.ravel(), Y.ravel()])
                dentro = Path(a).contains_points(pt)
                for furo in pol[1:]:
                    dentro &= ~Path(np.array(furo, float)[:, :2]).contains_points(pt)
                dentro = dentro.reshape(X.shape)
                for r, q in zip(*np.nonzero(dentro)):
                    k = (ky[r] // SUB, kx[q] // SUB); c[k] = c.get(k, 0) + 1
            if not c:                                           # menor que a subgrade: pixel mais próximo do centro
                a = np.vstack([np.array(p[0], float)[:, :2] for p in pols]).mean(0)
                c = {(int(abs(la - a[1]).argmin()), int(abs(lo - a[0]).argmin())): 1}
            self.nomes.append(ft["properties"]["nome"])
            self.px.append((np.array([k[0] for k in c]), np.array([k[1] for k in c])))
            self.w.append(np.array([n * np.cos(np.radians(la[k[0]])) for k, n in c.items()]))

    def medias(self, v):
        out = []
        for (y, x), w in zip(self.px, self.w):
            z = v[y, x]; ok = np.isfinite(z)
            out.append(round(float((z[ok] * w[ok]).sum() / w[ok].sum()), 1) if ok.any() else None)
        return out


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--saida", default=SAIDA)
    a = ap.parse_args()
    hoje = dt.datetime.now(dt.timezone.utc).date()
    dias = [hoje - dt.timedelta(days=k) for k in range(NDIAS - 1, -1, -1)]
    cache, nomes = {}, None
    try:
        with open(a.saida, encoding="utf-8") as f:
            j = json.load(f)
        d0 = dt.date.fromisoformat(j["inicio"]); nomes = j["mun"]
        for k, t in enumerate(j["tipo"]):
            if t == "m":
                cache[d0 + dt.timedelta(days=k)] = [v[k] for v in j["v"]]
    except Exception as e:  # noqa: BLE001
        log("sem merge.json anterior:", e)
    ler = [d for d in dias if d not in cache or d >= hoje - dt.timedelta(days=REVISA)]
    log(f"{len(dias)} dias; {len(ler)} para ler")

    def um(d):
        try:
            return d, baixa(d.strftime(URL)), None
        except Exception as e:  # noqa: BLE001
            return d, None, f"{type(e).__name__}: {e}"
    P, erros = None, {}
    with ThreadPoolExecutor(4) as ex:
        for d, x, erro in ex.map(um, ler):
            if erro:
                erros[d.isoformat()] = erro[:200]; log(f"  {d}: {erro[:200]}")
            if x is None:
                continue
            try:                                                # a eccodes não aceita leitura em paralelo: só o download é paralelo
                v, la, lo = le(x)
            except Exception as e:  # noqa: BLE001
                erros[d.isoformat()] = f"leitura: {e}"[:200]; log(f"  {d}: {e}"); continue
            if P is None:
                P = Pesos(la, lo)
                if nomes is not None and nomes != P.nomes:      # malha mudou: o que estava guardado não vale
                    cache.clear()
                nomes = P.nomes
            if v.shape != (len(P.la), len(P.lo)):
                erros[d.isoformat()] = "grade diferente"; continue
            cache[d] = P.medias(v)
    tem = [d for d in dias if d in cache]
    if not tem:
        raise SystemExit(f"nenhum dia do MERGE disponível: {erros}")
    fim = tem[-1]; dias = [d for d in dias if d <= fim]
    doc = {"inicio": dias[0].isoformat(), "fim": fim.isoformat(), "dado_ate": fim.isoformat() + "T09:00",
           "tipo": "".join("m" if d in cache else "-" for d in dias), "mun": nomes,
           "v": [[cache[d][i] if d in cache else None for d in dias] for i in range(len(nomes))],
           "gerado_em": dt.datetime.now(FUSO).isoformat(timespec="minutes"),
           "fonte": "MERGE (CPTEC/INPE), 0,1°: satélite GPM corrigido com pluviômetros; 24 h até as 9h do dia; média ponderada pela área do município", "erros": erros}
    os.makedirs(os.path.dirname(a.saida), exist_ok=True)
    with open(a.saida + ".tmp", "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(a.saida + ".tmp", a.saida)
    log(f"OK: {doc['inicio']} a {doc['fim']}, {doc['tipo'].count('-')} dias sem arquivo, {os.path.getsize(a.saida) // 1024} KB, erros {len(erros)}")


if __name__ == "__main__":
    main()
