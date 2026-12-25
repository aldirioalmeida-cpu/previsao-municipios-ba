"""Temperatura, umidade e vento dos aeroportos da Bahia que publicam a observação de hora em hora (METAR).

Fonte: Aviation Weather Center, da NOAA (aviationweather.gov), que repassa as mensagens da Aeronáutica; sem chave.
A mensagem vem na hora cheia, com temperatura e ponto de orvalho arredondados para grau inteiro: a umidade é calculada dos dois
e pode errar uns 4 pontos. Não traz a chuva em milímetros. A rajada só é informada quando passa bem do vento médio.
Mesmas regras de telemetria/clima.py, para as redes poderem ser comparadas.

Saídas (ramo dados-aeroportos):
  telemetria/aeroportos/horas.json      valores por hora dos últimos 35 dias
  telemetria/aeroportos/dia/AAAA.json   um resumo por aeroporto e dia (0h às 24h, hora da Bahia); nunca é apagado
"""
from __future__ import annotations

import datetime as dt
import http.client
import json
import math
import os
import sys
import time
import urllib.error
import urllib.request

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import clima  # noqa: E402
import inmet  # noqa: E402

URL = "https://aviationweather.gov/api/data/metar?ids={cod}&format=json&hours={h}"
PASTA = os.path.join(AQUI, "aeroportos")
EST = {"SBSV": {"nome": "Aeroporto de Salvador", "mun": "Salvador", "lat": -12.911, "lon": -38.331},
       "SBIL": {"nome": "Aeroporto de Ilhéus", "mun": "Ilhéus", "lat": -14.816, "lon": -39.033},
       "SBPS": {"nome": "Aeroporto de Porto Seguro", "mun": "Porto Seguro", "lat": -16.439, "lon": -39.081},
       "SBLE": {"nome": "Aeroporto de Lençóis", "mun": "Lençóis", "lat": -12.482, "lon": -41.277}}
H_MAX, H_MIN = 360, 6                          # horas por pedido: o serviço devolve até 400 mensagens
NO = .514444                                   # nó -> m/s
log = inmet.log


def busca(cod: str, h: int) -> list:
    erro = "?"
    for tent in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(URL.format(cod=cod, h=h), headers={"User-Agent": "robo-tempo-e-clima"}), timeout=40) as r:
                j = json.loads(r.read().decode("utf-8") or "[]")
            if isinstance(j, list):
                return j
            erro = "resposta inesperada"
        except urllib.error.HTTPError as e:
            erro = f"HTTP {e.code}"
            if e.code in (403, 429):
                break
        except (OSError, ValueError, http.client.HTTPException) as e:
            erro = type(e).__name__
        time.sleep(5 * (tent + 1))
    raise inmet.Falha(erro)


def umidade(t, o):
    """Umidade relativa (%) pela temperatura e pelo ponto de orvalho (Magnus)."""
    f = lambda x: math.exp(17.625 * x / (243.04 + x))
    return min(100.0, 100 * f(o) / f(t))


def registros(linhas: list, ok) -> dict:
    """Mensagens -> {hora: registro no formato de clima.py}. Mais de uma na mesma hora: média, com os extremos; o vento é o da última."""
    por, out = {}, {}
    for m in linhas:
        if isinstance(m, dict) and isinstance(m.get("obsTime"), (int, float)):
            q = dt.datetime.fromtimestamp(m["obsTime"], clima.UTC)
            por.setdefault(clima.chave_hora(q), {})[q] = m           # correção da mesma hora substitui a anterior
    for s, ms in por.items():
        T, U, v, g, r = [], [], None, None, None
        for _, m in sorted(ms.items()):
            t, o = ok(m.get("temp"), "temp_ar"), inmet.num(m.get("dewp"))
            if t is not None:
                T.append(t)
                u = ok(umidade(t, o), "umidade") if o is not None and -40 < o <= t + .5 else None
                if u is not None:
                    U.append(u)
            w, z = inmet.num(m.get("wspd")), inmet.num(m.get("wgst"))
            w = ok(w * NO, "vento") if w is not None else None
            if w is not None:
                v, g = round(w, 1), ok(m.get("wdir"), "direcao") if w > 0 else None       # "VRB" (variável) e calmaria: sem direção
                z = ok(z * NO, "vento") if z is not None else None
                if z is not None and z >= w:
                    r = round(z if r is None else max(r, z), 1)
        if T or U or v is not None:
            tr = lambda a, c: [round(sum(a), 1), len(a), round(max(a), c), round(min(a), c)] if a else [0, 0, None, None]
            out[s] = [len(ms), *tr(T, 1), *tr(U, 1), v, g, r]
    return out


def main():
    with open(os.path.join(AQUI, "limites.json"), encoding="utf-8") as f:
        x = inmet.Inmet(PASTA, json.load(f)["faixas"])               # mesma guarda por hora e por dia do INMET
    agora, falhas, novas = dt.datetime.now(clima.UTC), [], 0
    lim, fut = clima.chave_hora(agora - dt.timedelta(days=clima.DIAS)), clima.chave_hora(agora + dt.timedelta(hours=1))
    for cod in EST:
        regs = x.h.setdefault(cod, {})
        h = H_MAX if not regs else min(H_MAX, max(H_MIN, math.ceil((agora - clima.hora(max(regs))).total_seconds() / 3600) + 3))
        try:
            z = registros(busca(cod, h), x.c._ok)
        except inmet.Falha as e:
            falhas.append(f"{cod} ({e})")
            continue
        for s, r in z.items():
            if lim <= s <= fut and (s not in regs or r[0] >= regs[s][0]):    # a hora cortada no começo da janela não troca a completa
                novas += s not in regs
                regs[s] = r
        for s in [s for s in regs if s < lim]:
            del regs[s]
        x.guarda(cod, regs)
        time.sleep(1)
    if len(falhas) == len(EST):
        log(f"::warning::aeroportos: o serviço não respondeu: {falhas}")
        return
    x.grava(agora, "METAR (Aeronáutica), pela NOAA")
    log("aeroportos OK", {"horas_novas": novas, "falhas": falhas})


if __name__ == "__main__":
    main()
