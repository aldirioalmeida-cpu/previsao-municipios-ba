"""
Previsão marítima para as praias dos municípios litorâneos da Bahia (painel "Mar e marés").

Fontes (via Open-Meteo, que redistribui os modelos abertos):
  ondas         Météo-France MFWAM (~8 km) — altura significativa, período, direção, swell e mar de vento
  nível do mar  Mercator Ocean / Copernicus SMOC (~8 km) — maré astronômica + efeito meteorológico
  temp. da água Mercator / Copernicus
  vento         ECMWF IFS 0,25° — vento médio e rajada a 10 m (célula de mar mais próxima)

Pontos: mar/pontos.json (praias principais do OpenStreetMap e pontos de orla), com:
  mla/mlo  célula de mar usada para ondas e maré
  z0       referência da maré: menor nível do mar em 92 dias (≈ baixa-mar de sizígia), para alturas positivas
           como numa tábua de marés.
Saída: mar.json na raiz do repositório.
"""
import datetime as dt, json, os, time, urllib.parse, urllib.request

AQUI = os.path.dirname(os.path.abspath(__file__))
UA = {"User-Agent": "inema-meteorologia-mar/1.0 (github actions)"}
FUSO = dt.timezone(dt.timedelta(hours=-3))
NDIAS = 7
MAR = ["wave_height", "wave_direction", "wave_period", "swell_wave_height", "swell_wave_direction", "swell_wave_period",
       "wind_wave_height", "sea_level_height_msl", "sea_surface_temperature"]
VENTO = ["wind_speed_10m", "wind_direction_10m", "wind_gusts_10m"]


def log(*a):
    print(time.strftime("%H:%M:%S"), *a, flush=True)


def busca(url, q, tentativas=4):
    erro = None
    for i in range(tentativas):
        try:
            with urllib.request.urlopen(urllib.request.Request(url + "?" + urllib.parse.urlencode(q), headers=UA), timeout=120) as r:
                j = json.load(r)
            return j if isinstance(j, list) else [j]
        except Exception as e:  # noqa
            erro = e; time.sleep(5 * (i + 1))
    raise RuntimeError(f"falhou {url}: {erro}")


def lotes(pts, la, lo, url, variaveis, extra):
    out = []
    for i in range(0, len(pts), 50):
        parte = pts[i:i + 50]
        q = {"latitude": ",".join(f"{p[la]:.4f}" for p in parte), "longitude": ",".join(f"{p[lo]:.4f}" for p in parte),
             "hourly": ",".join(variaveis), "timezone": "America/Bahia", "forecast_days": NDIAS}
        q.update(extra)
        out += busca(url, q)
        time.sleep(2)
    return out


def extremos(serie):
    """Preamares e baixa-mares a partir do nível horário: extremos locais refinados por uma parábola nos 3 pontos.
    Devolve [hora (em horas desde o início da série, com fração), altura (m), 'P' ou 'B']."""
    out = []
    for i in range(1, len(serie) - 1):
        a, b, c = serie[i - 1], serie[i], serie[i + 1]
        if None in (a, b, c):
            continue
        tipo = "P" if b >= a and b > c else "B" if b <= a and b < c else None
        if not tipo:
            continue
        den = a - 2 * b + c
        d = 0.5 * (a - c) / den if den else 0.0
        d = max(-0.5, min(0.5, d))
        h = b - 0.25 * (a - c) * d
        out.append([round(i + d, 2), round(h, 2), tipo])
    # remove pares de extremos muito próximos (ruído do modelo em águas rasas)
    limpo = []
    for e in out:
        if limpo and e[2] == limpo[-1][2]:
            if (e[2] == "P" and e[1] > limpo[-1][1]) or (e[2] == "B" and e[1] < limpo[-1][1]):
                limpo[-1] = e
            continue
        if limpo and e[0] - limpo[-1][0] < 2.5 and abs(e[1] - limpo[-1][1]) < 0.15:
            limpo.pop(); continue
        limpo.append(e)
    return limpo


def inteiro(v, f=1.0):
    return None if v is None else int(round(v * f))


def main():
    pts = json.load(open(os.path.join(AQUI, "pontos.json"), encoding="utf-8"))
    rm = lotes(pts, "mla", "mlo", "https://marine-api.open-meteo.com/v1/marine", MAR, {"cell_selection": "sea"})
    rv = lotes(pts, "la", "lo", "https://api.open-meteo.com/v1/forecast", VENTO, {"models": "ecmwf_ifs025", "cell_selection": "sea", "wind_speed_unit": "kmh"})
    # várias praias caem na mesma célula do modelo: guarda cada célula uma vez só
    cel, unicas = {}, []
    for p, r in zip(pts, rm):
        k = (r["latitude"], r["longitude"])
        if k not in cel:
            cel[k] = {"z0": p["z0"], "r": r}; unicas.append(k)
        p["_k"] = k
    log(f"{len(pts)} pontos, {len(unicas)} células de mar")
    t0 = rm[0]["hourly"]["time"][0]
    celulas = []
    for k in unicas:
        c = cel[k]; h = c["r"]["hourly"]
        if h["time"][0] != t0:
            raise RuntimeError("séries com início diferente")
        nivel = [None if v is None else v + c["z0"] for v in h["sea_level_height_msl"]]
        sst = [v for v in h["sea_surface_temperature"] if v is not None]
        celulas.append({
            "hs": [inteiro(v, 100) for v in h["wave_height"]],             # cm
            "tp": [inteiro(v, 10) for v in h["wave_period"]],              # décimos de s
            "dir": [inteiro(v) for v in h["wave_direction"]],              # graus (de onde vem)
            "sw": [inteiro(v, 100) for v in h["swell_wave_height"]],
            "swd": [inteiro(v) for v in h["swell_wave_direction"]],
            "swt": [inteiro(v, 10) for v in h["swell_wave_period"]],
            "ww": [inteiro(v, 100) for v in h["wind_wave_height"]],
            "nm": [inteiro(v, 100) for v in nivel],                        # cm acima da referência z0
            "mares": extremos(nivel),
            "agua": round(sum(sst) / len(sst), 1) if sst else None,
        })
        c["i"] = len(celulas) - 1
    pontos = []
    for p, r in zip(pts, rv):
        h = r["hourly"]
        pontos.append({"id": p["id"], "n": p["n"], "mun": p["mun"], "la": p["la"], "lo": p["lo"], "fonte": p["fonte"],
                       "c": cel[p["_k"]]["i"],
                       "v": [inteiro(v) for v in h["wind_speed_10m"]], "vd": [inteiro(v) for v in h["wind_direction_10m"]],
                       "raj": [inteiro(v) for v in h["wind_gusts_10m"]]})
    res = {"gerado_em": dt.datetime.now(FUSO).strftime("%Y-%m-%dT%H:%M-03:00"), "inicio": t0, "horas": len(rm[0]["hourly"]["time"]),
           "fontes": {"ondas": "Météo-France MFWAM (via Open-Meteo)", "mare": "Mercator Ocean / Copernicus SMOC (via Open-Meteo)",
                      "vento": "ECMWF IFS 0,25° (via Open-Meteo)", "praias": "OpenStreetMap"},
           "celulas": celulas, "pontos": pontos}
    saida = os.path.join(AQUI, "..", "mar.json")
    with open(saida, "w", encoding="utf-8") as f:
        json.dump(res, f, ensure_ascii=False, separators=(",", ":"))
    log(f"OK: mar.json ({os.path.getsize(saida) // 1024} KB), início {t0}")


if __name__ == "__main__":
    main()
