"""
Extremos previstos por município da Bahia, calculados direto da grade dos modelos (sem Open-Meteo).

Para cada município (malha oficial do IBGE 2024) e cada dia local (00h–24h, horário da Bahia):
  max    temperatura máxima (°C) atingida em pelo menos 10% da área do município (ver POR_AREA)
  min    temperatura mínima (°C) atingida em pelo menos 10% da área do município
  mm     maior chuva acumulada no dia (mm) entre os pixels
  raj    maior rajada (km/h) entre os pixels
  urmin  menor umidade relativa (%) entre os pixels
  v      maior vento médio do dia a 10 m (km/h) entre os pixels
  ic     maior índice de calor do dia (°C, NWS/NOAA: temperatura + umidade) entre os pixels (só ECMWF)
  mm_med chuva MÉDIA do dia no município (mm): média dos pixels ponderada pela área do município em cada pixel
         (usada pelo painel agrometeorológico)

Modelos: ECMWF IFS (open data: espelhos do Google e da Amazon e data.ecmwf.int) e NOAA GFS 0,25° (nomads.ncep.noaa.gov).
O ECMWF sai em duas grades: 0,25° (cerca de 7h30 depois da rodada) e 0,1° (≈ 11 km, publicada umas 2 horas mais tarde, a partir da
grade original de 9 km). O robô usa a de 0,1° quando ela já existe e a de 0,25° enquanto isso; "--so-ecmwf" refaz só o ECMWF
(aproveita o GFS e o ICON já publicados) quando a grade fina da mesma rodada aparece (ver verifica_rodada.py).
Um pixel "toca" o município se qualquer ponto de uma subgrade dentro dele (6×6; na grade de 0,1°, 4×4) cai no polígono.
Saída: extremos.json (na raiz do repositório, ao lado de previsao.json).
"""
import argparse, datetime as dt, json, os, tempfile, time, traceback, urllib.error, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

import numpy as np
import eccodes
from matplotlib.path import Path

AQUI = os.path.dirname(os.path.abspath(__file__))
UA = {"User-Agent": "inema-meteorologia-extremos/1.0 (github actions)"}
NDIAS = 7
FUSO = dt.timezone(dt.timedelta(hours=-3))
# grade alvo cobrindo a Bahia (centros dos pixels): usa_grade() troca as quatro variáveis; os modelos rodam um de cada vez
GRADES = {"0p25": (0.25, 6, "≈ 28 km"), "0p1": (0.1, 4, "≈ 11 km")}


def usa_grade(g):
    global GRADE, PASSO, SUB, LONS, LATS
    GRADE = g; PASSO, SUB, _ = GRADES[g]
    LONS = np.round(np.arange(-47.0, -37.0 + PASSO / 2, PASSO), 2)
    LATS = np.round(np.arange(-19.0, -8.0 + PASSO / 2, PASSO), 2)


usa_grade("0p25")


def log(*a):
    print(time.strftime("%H:%M:%S"), *a, flush=True)


def http_get(url, headers=None, tentativas=4, timeout=180):
    h = dict(UA); h.update(headers or {})
    for i in range(tentativas):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=timeout) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code == 404:
                raise
            erro = e
        except Exception as e:  # noqa
            erro = e
        time.sleep(3 * (i + 1))
    raise RuntimeError(f"falhou: {url} ({erro})")


def existe(url):
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=UA, method="HEAD"), timeout=30) as r:
            return r.status == 200
    except Exception:
        return False


GEO = {}


def geometria(gid, ni, nj):
    """latitudes e longitudes da grade, lidas uma vez por tipo de grade (na de 0,1°, com 6,5 milhões de pontos, ler em cada campo
    levava vários segundos)"""
    k = (ni, nj) + tuple(eccodes.codes_get(gid, n) for n in ("latitudeOfFirstGridPointInDegrees", "longitudeOfFirstGridPointInDegrees", "latitudeOfLastGridPointInDegrees"))
    if k not in GEO:
        GEO[k] = (eccodes.codes_get_array(gid, "distinctLatitudes"), eccodes.codes_get_array(gid, "distinctLongitudes"))
    return GEO[k]


def mensagens(raw):
    f = tempfile.TemporaryFile(); f.write(raw); f.seek(0)
    while True:
        gid = eccodes.codes_grib_new_from_file(f)
        if gid is None:
            f.close(); break
        try:
            k = {n: eccodes.codes_get(gid, n) for n in ("shortName", "typeOfLevel", "level")}
            k["stepRange"] = eccodes.codes_get_string(gid, "stepRange")
            ni, nj = eccodes.codes_get(gid, "Ni"), eccodes.codes_get(gid, "Nj")
            v = eccodes.codes_get_values(gid).reshape(nj, ni)
            miss = eccodes.codes_get(gid, "missingValue")
            v = np.where(v == miss, np.nan, v)
            la, lo = geometria(gid, ni, nj)
            yield k, v, la, lo
        finally:
            eccodes.codes_release(gid)


def para_alvo(vals, lats, lons):
    lons = np.where(lons > 180, lons - 360, lons)
    oy, ox = np.argsort(lats), np.argsort(lons)
    la, lo, v = lats[oy], lons[ox], vals[np.ix_(oy, ox)]
    iy = np.clip(np.searchsorted(la, LATS - 0.01), 0, len(la) - 1)
    ix = np.clip(np.searchsorted(lo, LONS - 0.01), 0, len(lo) - 1)
    return v[np.ix_(iy, ix)]


# ------------------------------------------------------------ pixels de cada município
COB = {}


def cobertura():
    """pixels de cada município na grade em uso (guarda o cálculo de cada grade)"""
    if GRADE not in COB:
        COB[GRADE] = _cobertura()
    return COB[GRADE]


def _cobertura():
    with open(os.path.join(AQUI, "municipios_ba.geojson"), encoding="utf-8") as f:
        gj = json.load(f)
    passo = PASSO / SUB
    off = (np.arange(SUB) + 0.5) * passo - PASSO / 2
    sx, sy = np.meshgrid(np.add.outer(LONS, off).ravel(), np.add.outer(LATS, off).ravel())
    cel_x = np.repeat(np.arange(len(LONS)), SUB)[None, :].repeat(len(LATS) * SUB, 0)
    cel_y = np.repeat(np.arange(len(LATS)), SUB)[:, None].repeat(len(LONS) * SUB, 1)
    pts = np.c_[sx.ravel(), sy.ravel()]
    cx, cy = cel_x.ravel(), cel_y.ravel()
    out = {}
    for ft in gj["features"]:
        nome = ft["properties"]["nome"]
        dentro = np.zeros(len(pts), bool)
        xs, ys = [], []
        for poli in ft["geometry"]["coordinates"]:
            for anel in poli:
                a = np.array(anel); xs.append(a[:, 0]); ys.append(a[:, 1])
                bb = (pts[:, 0] >= a[:, 0].min()) & (pts[:, 0] <= a[:, 0].max()) & (pts[:, 1] >= a[:, 1].min()) & (pts[:, 1] <= a[:, 1].max())
                if bb.any():
                    idx = np.where(bb)[0]
                    dentro[idx] ^= Path(a).contains_points(pts[idx])
        # peso de cada pixel = nº de pontos da subgrade 6×6 que caem dentro do município (≈ área do município no pixel)
        peso = {}
        for c in zip(cy[dentro].tolist(), cx[dentro].tolist()):
            peso[c] = peso.get(c, 0) + 1
        # garante ao menos o pixel do "centro" do município (municípios muito pequenos)
        mx, my = np.concatenate(xs).mean(), np.concatenate(ys).mean()
        centro = (int(np.argmin(abs(LATS - my))), int(np.argmin(abs(LONS - mx))))
        if centro not in peso:
            peso[centro] = 0 if peso else 1   # só entra na média quando nenhum ponto da subgrade caiu no município
        cel = sorted(peso)
        out[nome] = (np.array([c[0] for c in cel]), np.array([c[1] for c in cel]), np.array([peso[c] for c in cel], float))
    log(f"cobertura: {len(out)} municípios, média de {np.mean([len(v[0]) for v in out.values()]):.1f} pixels por município")
    return out


# ------------------------------------------------------------ dias locais e rodada
def dias_locais(agora):
    hoje = (agora - dt.timedelta(hours=3)).date()          # data no horário da Bahia
    ini = dt.datetime(hoje.year, hoje.month, hoje.day, 3)    # 00h local = 03 UTC
    return [hoje + dt.timedelta(days=k) for k in range(NDIAS)], ini


def janelas_de(c, ini):
    """janelas (em passos da rodada c) de cada dia local: 00h-24h da Bahia"""
    a = int((ini - c).total_seconds() // 3600)
    return [(a + 24 * k, a + 24 * (k + 1)) for k in range(NDIAS)]


def junta_hoje(manha, tarde, hm, ht):
    """Hoje com duas rodadas: 'manha' (até as 09h, rodada anterior) e 'tarde' (das 09h em diante, rodada das 12 UTC).
    Chuva soma; vento médio é ponderado pelas horas; umidade e temperatura mínimas ficam com o menor; o resto, com o maior."""
    out = {}
    for k in tarde:
        a, b = manha[k], tarde[k]
        if k == "mm":
            out[k] = np.nan_to_num(a) + b
        elif k == "v":
            out[k] = np.where(np.isfinite(a), (hm * a + ht * b) / (hm + ht), b)
        elif k in ("min", "urmin"):
            out[k] = np.fmin(a, b)
        else:
            out[k] = np.fmax(a, b)
    return out


def com_rodada_12(func, disp, ini, t_ini):
    """Rodada das 12 UTC de hoje (começa às 09h da Bahia), que o robô da tarde encontra. Devolve (rodada, dias, rodada da
    manhã) ou None se ela ainda não saiu ou não pôde ser usada: aí vale a rodada das 00 UTC, como na madrugada."""
    c = ini.replace(hour=12)
    if not disp(c, ini):
        return None
    ant = next((x for x in candidatos(ini) if x <= ini and disp(x, ini)), None)
    if ant is None:
        return None
    try:
        jan = janelas_de(c, ini)                            # hoje: de -9 h a 15 h da rodada das 12 UTC
        fim_manha = janelas_de(ant, ini)[0][0] - jan[0][0]   # passo da rodada anterior que cai nas 09h de hoje
        manha = func(ant, ini, [(janelas_de(ant, ini)[0][0], fim_manha)])[0]
        dias = func(c, ini, [(0, jan[0][1])] + jan[1:])
        dias[0] = junta_hoje(manha, dias[0], -jan[0][0], jan[0][1])
        return c, dias, ant
    except Exception as e:  # noqa
        traceback.print_exc()
        if time.time() - t_ini > 360:                       # sem tempo para refazer tudo com a rodada anterior
            raise
        log(f"rodada das 12 UTC não pôde ser usada ({e}); fica a das 00 UTC")
        return None


def candidatos(ini):
    base = ini.replace(hour=0) if ini.hour < 12 else ini.replace(hour=12)
    return [base - dt.timedelta(hours=12 * i) for i in range(4)]


# ------------------------------------------------------------ ECMWF
# Mesmos arquivos em três servidores oficiais do open data. Desde 18/12/2026 o data.ecmwf.int ficou lento para o GitHub
# (a etapa passava dos 15 min) ou nem respondia: os espelhos vêm primeiro e ele fica como último recurso.
EC_BASES = ["https://storage.googleapis.com/ecmwf-open-data",
            "https://ecmwf-forecasts.s3.eu-central-1.amazonaws.com",
            "https://data.ecmwf.int/forecasts"]


def ec_urls(c, p, ext):
    d, h = c.strftime("%Y%m%d"), c.strftime("%H")
    return [f"{b}/{d}/{h}z/ifs/{GRADE}/oper/{d}{h}0000-{p}h-oper-fc{'-sfc' if GRADE == '0p1' else ''}.{ext}" for b in EC_BASES]


def ec_disp(c, ini):
    """a rodada c já tem o último passo necessário, na grade em uso?"""
    p = max(p for p in ec_passos(c) if p <= int((ini - c).total_seconds() // 3600) + 24 * NDIAS + 6)
    return any(existe(u) for u in ec_urls(c, p, "index"))


def ec_get(c, p, ext, faixa=None):
    """Baixa de qualquer um dos servidores; faixa = (início, tamanho) em bytes."""
    erro = None
    for volta in range(2):
        for url in ec_urls(c, p, ext):
            try:
                raw = http_get(url, {"Range": f"bytes={faixa[0]}-{faixa[0] + faixa[1] - 1}"} if faixa else None, tentativas=1, timeout=45)
                if faixa and len(raw) != faixa[1]:
                    raise RuntimeError(f"recebi {len(raw)} bytes, esperava {faixa[1]}: {url}")
                return raw
            except Exception as e:  # noqa
                erro = e
    raise RuntimeError(f"ECMWF passo {p} h: nenhum servidor respondeu ({erro})")


def ec_passos(c):
    return [p for p in range(0, 145, 3)] + [p for p in range(150, 361, 6)] if c.hour in (0, 12) else []


def ec_baixar(c, p, params):
    idx = ec_get(c, p, "index").decode().splitlines()
    out = {}
    for linha in idx:
        j = json.loads(linha)
        if j.get("levtype") == "sfc" and j.get("param") in params:
            a, n = int(j["_offset"]), int(j["_length"])
            raw = ec_get(c, p, "grib2", (a, n))
            for k, v, la, lo in mensagens(raw):
                # entre 93 h e 144 h a rajada vem como 10fg3 (máxima das últimas 3 h); trata como 10fg
                out["10fg" if j["param"] == "10fg3" else j["param"]] = para_alvo(v, la, lo)
    return out


def modelo_ecmwf(c, ini, janelas=None):
    janelas = janelas or janelas_de(c, ini)             # (passo inicial, passo final) de cada dia
    a, fim = janelas[0][0], janelas[-1][1]
    passos = [p for p in ec_passos(c) if a - 6 <= p <= fim + 6]
    def um(p):
        par = ["tp", "cp", "mucape", "10fg", "10fg3", "2t", "2d", "10u", "10v"] + (["mx2t3", "mn2t3"] if p <= 144 else ["mx2t6", "mn2t6"])
        return p, ec_baixar(c, p, par)
    campos = {}
    with ThreadPoolExecutor(6) as ex:
        for p, d in ex.map(um, passos):
            campos[p] = d
    def junta(p, nome):
        d = campos.get(p, {})
        return d.get(nome)
    vazio = np.full((len(LATS), len(LONS)), np.nan)
    def pilha(lst):   # empilha só os passos que têm o campo (ex.: a rajada 10fg não sai em todos os passos)
        lst = [x for x in lst if x is not None]
        return np.array(lst) if lst else vazio[None]
    dias = []
    for i0, i1 in janelas:
        dentro = [p for p in passos if i0 < p <= i1]
        tmax = np.nanmax(pilha([junta(p, "mx2t3" if p <= 144 else "mx2t6") for p in dentro]), axis=0) - 273.15
        tmin = np.nanmin(pilha([junta(p, "mn2t3" if p <= 144 else "mn2t6") for p in dentro]), axis=0) - 273.15
        raj = np.nanmax(pilha([junta(p, "10fg") for p in dentro]), axis=0) * 3.6
        ok = [p for p in dentro if junta(p, "2t") is not None and junta(p, "2d") is not None]
        t = pilha([junta(p, "2t") for p in ok]) - 273.15
        td = pilha([junta(p, "2d") for p in ok]) - 273.15
        rh = np.clip(100 * np.exp(17.625 * td / (243.04 + td)) / np.exp(17.625 * t / (243.04 + t)), 0, 100)
        okv = [p for p in dentro if junta(p, "10u") is not None and junta(p, "10v") is not None]
        vel = np.hypot(pilha([junta(p, "10u") for p in okv]), pilha([junta(p, "10v") for p in okv])) * 3.6
        # chuva: acumulado desde o início da rodada; usa o passo disponível mais próximo das viradas de dia
        def tp_em(h):
            p = min((x for x in campos if campos[x].get("tp") is not None), key=lambda x: (abs(x - h), x))
            return campos[p]["tp"] * 1000.0
        chuva = np.maximum(tp_em(i1) - tp_em(i0), 0)
        tp = {p: campos[p]["tp"] * 1000.0 for p in campos if campos[p].get("tp") is not None}
        cp = {p: campos[p]["cp"] * 1000.0 for p in campos if campos[p].get("cp") is not None}
        cape = {p: campos[p]["mucape"] for p in campos if campos[p].get("mucape") is not None}
        trov, capemax, cp6 = potencial_tempestade(cape, cp, dentro, raj)
        dias.append({"max": tmax, "min": tmin, "mm": chuva, "raj": raj, "urmin": np.nanmin(rh, axis=0), "v": np.nanmean(vel, axis=0),
                     "mm6": max_janela(tp, dentro, 6), "trov": trov, "cape": capemax, "cp6": cp6,
                     "ic": np.nanmax(indice_calor(t, rh), axis=0)})
    return dias


# Índice de calor (heat index do NWS/NOAA): sensação de calor que combina temperatura e umidade relativa no mesmo passo.
# Equação de Rothfusz com os ajustes do NWS para umidade muito baixa ou muito alta; abaixo de ~27 °C usa a fórmula simples
# de Steadman. Calculado a cada passo de 3 h (2t e 2d) em cada pixel; guarda o maior valor do dia.
def indice_calor(t, rh):
    f = t * 9 / 5 + 32
    simples = 0.5 * (f + 61 + (f - 68) * 1.2 + rh * 0.094)
    hi = (-42.379 + 2.04901523 * f + 10.14333127 * rh - .22475541 * f * rh - .00683783 * f * f - .05481717 * rh * rh
          + .00122874 * f * f * rh + .00085282 * f * rh * rh - .00000199 * f * f * rh * rh)
    seco = (rh < 13) & (f >= 80) & (f <= 112)
    hi = np.where(seco, hi - ((13 - rh) / 4) * np.sqrt(np.clip(17 - np.abs(f - 95), 0, None) / 17), hi)
    umido = (rh > 85) & (f >= 80) & (f <= 87)
    hi = np.where(umido, hi + ((rh - 85) / 10) * ((87 - f) / 5), hi)
    hi = np.where((simples + f) / 2 >= 80, hi, simples)
    return (hi - 32) * 5 / 9


# Potencial de tempestade (painel de alertas): em cada janela de 6 h do dia, combina a instabilidade (CAPE da parcela
# mais instável, mucape, maior valor nos passos da janela) com o disparo da convecção (chuva convectiva cp nas 6 h):
#   1 amarelo   CAPE >= 1000 J/kg e chuva convectiva >= 5 mm/6 h
#   2 laranja   CAPE >= 2000 J/kg e chuva convectiva >= 15 mm/6 h
#   3 vermelho  CAPE >= 3000 J/kg e chuva convectiva >= 30 mm/6 h, ou nível 2 com rajada > 90 km/h no dia
# O nível é avaliado pixel a pixel (CAPE e chuva no mesmo lugar e na mesma janela); guarda o maior nível do dia.
TROV = [(1000, 5), (2000, 15), (3000, 30)]


def potencial_tempestade(cape, cp, dentro, raj):
    forma = (len(LATS), len(LONS))
    nivel = np.zeros(forma); capemax = np.full(forma, np.nan); cp6max = np.full(forma, np.nan); algum = False
    for p in dentro:
        if p not in cp or (p - 6) not in cp:
            continue
        cs = [cape[q] for q in cape if p - 6 < q <= p]
        if not cs:
            continue
        algum = True
        c = np.nanmax(np.array(cs), axis=0)
        chuva = np.maximum(cp[p] - cp[p - 6], 0)
        n = np.zeros(forma)
        for i, (lc, lp) in enumerate(TROV):
            n = np.where((c >= lc) & (chuva >= lp), i + 1, n)
        nivel = np.maximum(nivel, n)
        capemax = np.fmax(capemax, c); cp6max = np.fmax(cp6max, chuva)
    if not algum:
        return np.full(forma, np.nan), capemax, cp6max
    nivel = np.where((nivel == 2) & (np.nan_to_num(raj) > 90), 3, nivel)
    return nivel, capemax, cp6max


def max_janela(acum, dentro, h):
    """Maior chuva em janelas de h horas que terminam dentro do dia, a partir da chuva acumulada desde o início da rodada.
    Sem passos de h em h (ex.: ECMWF depois de 144 h, de 6 em 6 h, para h = 3) o resultado fica vazio."""
    difs = [np.maximum(acum[p] - acum[p - h], 0) for p in dentro if p in acum and (p - h) in acum]
    if not difs:
        return np.full((len(LATS), len(LONS)), np.nan)
    return np.nanmax(np.array(difs), axis=0)


# ------------------------------------------------------------ GFS
def gfs_idx(c, p):
    d, h = c.strftime("%Y%m%d"), c.strftime("%H")
    return f"https://nomads.ncep.noaa.gov/pub/data/nccf/com/gfs/prod/gfs.{d}/{h}/atmos/gfs.t{h}z.pgrb2.0p25.f{p:03d}.idx"


def gfs_baixar(c, p):
    d, h = c.strftime("%Y%m%d"), c.strftime("%H")
    q = [f"dir=%2Fgfs.{d}%2F{h}%2Fatmos", f"file=gfs.t{h}z.pgrb2.0p25.f{p:03d}",
         "var_TMAX=on", "var_TMIN=on", "var_TMP=on", "var_RH=on", "var_UGRD=on", "var_VGRD=on", "var_APCP=on", "var_GUST=on",
         "lev_2_m_above_ground=on", "lev_10_m_above_ground=on", "lev_surface=on",
         "subregion=", "toplat=-7", "leftlon=312", "rightlon=324", "bottomlat=-20"]
    raw = http_get("https://nomads.ncep.noaa.gov/cgi-bin/filter_gfs_0p25.pl?" + "&".join(q))
    out = {}
    for k, v, la, lo in mensagens(raw):
        if k["shortName"] == "tp":
            # o GFS traz duas chuvas por arquivo: a do intervalo (ex.: 6-9 h) e a acumulada desde o início (0-9 h)
            sr = k["stepRange"]; ini, fim = (sr.split("-") + [sr])[:2] if "-" in sr else ("0", sr)
            out[("tp", int(ini), int(fim))] = para_alvo(v, la, lo)
        else:
            out[(k["shortName"], k["typeOfLevel"], int(k["level"]))] = para_alvo(v, la, lo)
    return out


def modelo_gfs(c, ini, janelas=None):
    janelas = janelas or janelas_de(c, ini)
    a, fim = janelas[0][0], janelas[-1][1]
    passos = list(range(max(3, a - 3), fim + 1, 3))
    def um(p):
        time.sleep(0.3)
        return p, gfs_baixar(c, p)
    campos = {}
    with ThreadPoolExecutor(3) as ex:
        for p, d in ex.map(um, passos):
            campos[p] = d
    def g(p, *k):
        return campos.get(p, {}).get(k)
    vazio = np.full((len(LATS), len(LONS)), np.nan)
    def pilha(lst):
        lst = [x for x in lst if x is not None]
        return np.array(lst) if lst else vazio[None]
    # chuva acumulada desde o início da rodada: registro "0-p h" de cada arquivo do GFS
    A = {}
    for p in sorted(campos):
        tot = campos[p].get(("tp", 0, p))
        if tot is not None:
            A[p] = tot
    dias = []
    for i0, i1 in janelas:
        dentro = [p for p in passos if i0 < p <= i1]
        tmax = np.nanmax(pilha([g(p, "tmax", "heightAboveGround", 2) for p in dentro]), axis=0) - 273.15
        tmin = np.nanmin(pilha([g(p, "tmin", "heightAboveGround", 2) for p in dentro]), axis=0) - 273.15
        raj = np.nanmax(pilha([g(p, "gust", "surface", 0) for p in dentro]), axis=0) * 3.6
        rh = np.nanmin(pilha([g(p, "2r", "heightAboveGround", 2) for p in dentro]), axis=0)
        okv = [p for p in dentro if g(p, "10u", "heightAboveGround", 10) is not None and g(p, "10v", "heightAboveGround", 10) is not None]
        vel = np.nanmean(pilha([np.hypot(g(p, "10u", "heightAboveGround", 10), g(p, "10v", "heightAboveGround", 10)) for p in okv]), axis=0) * 3.6
        chuva = np.maximum(A.get(i1, 0) - A.get(i0, 0), 0)
        A0 = dict(A)
        if A:
            A0.setdefault(0, np.zeros_like(next(iter(A.values()))))   # início da rodada: acumulado zero
        dias.append({"max": tmax, "min": tmin, "mm": chuva, "raj": raj, "urmin": rh, "v": vel,
                     "mm6": max_janela(A0, dentro, 6)})
    return dias


# ------------------------------------------------------------ ICON (DWD) via Open-Meteo
# A grade original do ICON (icosaédrica, ~13 km) exigiria baixar centenas de arquivos globais do DWD.
# Aqui o Open-Meteo fornece o ICON global nos MESMOS pontos de 0,25° usados pelo ECMWF e pelo GFS
# (só os pixels que tocam algum município), já agregados no dia local da Bahia.
OM = "https://api.open-meteo.com/v1/forecast"
OM_VARS = {"max": "temperature_2m_max", "min": "temperature_2m_min", "mm": "precipitation_sum",
           "raj": "wind_gusts_10m_max", "urmin": "relative_humidity_2m_min", "v": "wind_speed_10m_mean"}


def icon_rodada():
    try:
        m = json.loads(http_get("https://api.open-meteo.com/data/dwd_icon/static/meta.json", tentativas=2))
        return dt.datetime.fromtimestamp(m["last_run_initialisation_time"], dt.timezone.utc).strftime("%Y-%m-%dT%HZ")
    except Exception:  # noqa
        return None


def modelo_icon(cob, datas):
    pix = sorted({(int(y), int(x)) for iy, ix, _ in cob.values() for y, x in zip(iy, ix)})
    log(f"icon: {len(pix)} pixels pelo Open-Meteo")
    dias = [{v: np.full((len(LATS), len(LONS)), np.nan) for v in OM_VARS} for _ in range(NDIAS)]
    alvo = [d.isoformat() for d in datas]
    lote = 100
    for i in range(0, len(pix), lote):
        parte = pix[i:i + lote]
        q = {"latitude": ",".join(f"{LATS[y]:.2f}" for y, x in parte), "longitude": ",".join(f"{LONS[x]:.2f}" for y, x in parte),
             "daily": ",".join(OM_VARS.values()), "models": "icon_global", "timezone": "America/Bahia",
             "start_date": alvo[0], "end_date": alvo[-1]}
        resp = json.loads(http_get(OM + "?" + urllib.parse.urlencode(q), timeout=120))
        resp = resp if isinstance(resp, list) else [resp]
        if len(resp) != len(parte):
            raise RuntimeError(f"Open-Meteo devolveu {len(resp)} pontos, esperava {len(parte)}")
        for (y, x), r in zip(parte, resp):
            d = r["daily"]
            for k, dia in enumerate(d["time"]):
                if dia not in alvo:
                    continue
                j = alvo.index(dia)
                for var, nome in OM_VARS.items():
                    val = d[nome][k]
                    if val is not None:
                        dias[j][var][y, x] = val
        time.sleep(12)   # limite por minuto do Open-Meteo
    return dias


# ------------------------------------------------------------ estatística por município
REGRA = {"max": ("max", 0), "min": ("min", 0), "mm": ("max", 1), "raj": ("max", 0), "urmin": ("min", 0), "v": ("max", 0),
         "mm6": ("max", 1),                       # maior chuva em 6 h no dia (painel de alertas)
         "trov": ("max", 0), "cape": ("max", 0), "cp6": ("max", 1),   # potencial de tempestade (só ECMWF)
         "ic": ("max", 0)}                        # maior índice de calor do dia (só ECMWF)
# Temperatura, umidade e índice de calor: o valor representa o pior caso DENTRO do município, sem pixels de borda.
# Só entram pixels com pelo menos 25% da área no município (9 dos 36 pontos da subgrade 6×6; se nenhum chega a isso,
# o de maior área) e vale o valor atingido em pelo menos 10% da área do município (percentil 90 ponderado pela área
# para máx./índice de calor; percentil 10 para mín./umidade). Decidido em 16/12/2026 depois de comparar com o
# "qualquer pixel que toca": cortou 10–20% dos alertas de temperatura, quase todos de pixels de serra ou de borda
# (ex.: Morro do Chapéu 39,6 → 36,9 °C). Chuva e tempestade continuam com o maior pixel que toca.
POR_AREA = {"max", "min", "urmin", "ic", "raj", "v"}   # rajada e vento médio incluídos em 16/12/2026
AREA_MIN = .25        # parte do pixel dentro do município
FRACAO = 0.10         # fração da área do município


# Na grade de 0,1° o maior pixel isolado é um lugar de 11 km, não de 28 km, e quase sempre chove muito em algum deles. Para o aviso
# continuar falando de uma parte do município, chuva e tempestade usam nela a mesma regra dos 10% da área.
CHUVA = {"mm", "mm6", "trov", "cape", "cp6"}


def pior_na_area(px, w, op):
    m = w >= AREA_MIN * SUB * SUB
    if not m.any():
        m = w == w.max()
    v, w = px[m], np.where(w[m] > 0, w[m], 1e-6)
    o = np.argsort(v)
    v, w = v[o], w[o]
    acum = np.cumsum(w) / w.sum()
    return float(v[min(np.searchsorted(acum, 1 - FRACAO if op == "max" else FRACAO), len(v) - 1)])


def por_municipio(dias, cob):
    out = {}
    for nome, (iy, ix, w) in cob.items():
        m = {}
        for var, (op, casas) in REGRA.items():
            if var not in dias[0]:
                continue
            vals = []
            for d in dias:
                px = d[var][iy, ix]
                ok = np.isfinite(px)
                if not ok.any():
                    vals.append(None); continue
                if var in POR_AREA or (GRADE == "0p1" and var in CHUVA):
                    x = pior_na_area(px[ok], w[ok], op)
                else:
                    x = float(px[ok].max() if op == "max" else px[ok].min())
                vals.append(round(x, casas) if casas else int(round(x)))
            m[var] = vals
        # chuva média no município: média dos pixels ponderada pela área do município em cada pixel
        med = []
        for d in dias:
            px = d["mm"][iy, ix]
            ok = np.isfinite(px) & (w > 0)
            med.append(round(float(np.average(px[ok], weights=w[ok])), 1) if ok.any() else None)
        m["mm_med"] = med
        out[nome] = m
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--saida", default="extremos.json")
    ap.add_argument("--so-ecmwf", action="store_true", help="refaz só o ECMWF e mantém o GFS e o ICON do extremos.json publicado")
    a = ap.parse_args()
    agora = dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)
    datas, ini = dias_locais(agora)
    t_ini = time.time()
    cobertura()
    res = {"gerado_em": dt.datetime.now(FUSO).strftime("%Y-%m-%dT%H:%M-03:00"), "datas": [d.isoformat() for d in datas],
           "metodo": "Temperaturas máx./mín., umidade mín., índice de calor, rajada e vento: pior valor atingido em pelo menos 10% da área do município, só com pixels que têm 25% ou mais da área dentro dele. Chuva e tempestade: na grade de 0,1° do ECMWF, a mesma regra dos 10% da área; nas grades de 0,25°, o maior valor entre os pixels que tocam o município (malha IBGE 2024); mm_med = chuva média ponderada pela área do município em cada pixel. Dia = 00h–24h no horário da Bahia.",
           "modelos": {}, "erros": {}}
    velho = {}
    if a.so_ecmwf:
        with open("extremos.json", encoding="utf-8") as f:
            velho = json.load(f)
        if velho.get("datas") != res["datas"]:
            raise SystemExit("o extremos.json publicado é de outro dia: nada a refazer")
    modelos = [("ecmwf", "ECMWF IFS", modelo_ecmwf, ec_disp)]
    if not velho:
        modelos.append(("gfs", "GFS 0,25°", modelo_gfs, lambda c, ini: existe(gfs_idx(c, int((ini - c).total_seconds() // 3600) + 24 * NDIAS))))
    for nome, rotulo, func, disp in modelos:
        usa_grade("0p25")
        try:
            if nome == "ecmwf":      # a grade fina, se a rodada mais nova já saiu nela
                nova = [ini.replace(hour=12)] if agora >= ini.replace(hour=12) else []
                nova = next((c for c in nova + [c for c in candidatos(ini) if c <= ini] if disp(c, ini)), None)
                if nova is not None:
                    usa_grade("0p1")
                    if not disp(nova, ini):
                        usa_grade("0p25")
                if velho and GRADE != "0p1":
                    raise SystemExit("a grade de 0,1° ainda não saiu: nada a refazer")
                rotulo += " " + GRADE.replace("0p", "0,") + "°"
            cob = cobertura()
            r12 = com_rodada_12(func, disp, ini, t_ini) if agora >= ini.replace(hour=12) else None
            if r12:
                c, dias, ant = r12
                log(f"{nome}: rodada {c:%d/%m %HZ} (hoje, até as 09h: {ant:%d/%m %HZ})")
            else:
                c = next((c for c in candidatos(ini) if c <= ini and disp(c, ini)), None)
                if c is None:
                    res["erros"][nome] = "nenhuma rodada disponível que cubra os 7 dias"; continue
                log(f"{nome}: rodada {c:%d/%m %HZ}")
                dias = func(c, ini)
            res["modelos"][nome] = {"nome": rotulo, "rodada": c.strftime("%Y-%m-%dT%HZ"), "grade": GRADE, "municipios": por_municipio(dias, cob)}
            if r12:
                res["modelos"][nome]["rodada_manha"] = ant.strftime("%Y-%m-%dT%HZ")
            ex = res["modelos"][nome]["municipios"].get("Salvador", {})
            log(f"{nome}: Salvador máx {ex.get('max')} mín {ex.get('min')} chuva {ex.get('mm')}")
        except Exception as e:
            traceback.print_exc()
            res["erros"][nome] = f"{type(e).__name__}: {e}"[:300]
    usa_grade("0p25"); cob = cobertura()
    if velho:
        for k in ("gfs", "icon"):
            if k in velho["modelos"]:
                res["modelos"][k] = velho["modelos"][k]
    try:
        if velho:
            raise StopIteration
        dias = modelo_icon(cob, datas)
        res["modelos"]["icon"] = {"nome": "ICON global (DWD, via Open-Meteo, pontos de 0,25°)", "rodada": icon_rodada(),
                                  "municipios": por_municipio(dias, cob)}
        ex = res["modelos"]["icon"]["municipios"].get("Salvador", {})
        log(f"icon: Salvador máx {ex.get('max')} mín {ex.get('min')} chuva {ex.get('mm')}")
    except StopIteration:
        pass
    except Exception as e:
        traceback.print_exc()
        res["erros"]["icon"] = f"{type(e).__name__}: {e}"[:300]
    # sem o ECMWF a página de alertas e a ficha por RPGA ficam vazias: se o arquivo publicado ainda tem ECMWF com
    # menos de 48 h, ele continua valendo (os painéis descartam os dias que já passaram)
    if "ecmwf" not in res["modelos"]:
        try:
            with open("extremos.json", encoding="utf-8") as f:
                ant = json.load(f)
            idade = (dt.datetime.now(dt.timezone.utc) - dt.datetime.fromisoformat(ant["gerado_em"])).total_seconds() / 3600
            manter = "ecmwf" in ant.get("modelos", {}) and idade < 48
        except Exception:  # noqa
            manter = False
        if manter:
            raise SystemExit(f"sem ECMWF nesta rodada: fica o extremos.json anterior ({idade:.0f} h) | erros: {res['erros']}")
    with open(a.saida, "w", encoding="utf-8") as f:
        json.dump(res, f, ensure_ascii=False, separators=(",", ":"))
    log(f"OK: {a.saida} ({os.path.getsize(a.saida) // 1024} KB) | erros: {res['erros']}")
    if not res["modelos"]:
        raise SystemExit("nenhum modelo gerado")


if __name__ == "__main__":
    main()
