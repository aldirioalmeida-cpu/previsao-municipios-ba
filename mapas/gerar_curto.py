"""
Mapas de CURTO PRAZO (0 a 72 h) — ECMWF × GFS × ICON — para o previsor do INEMA.

Dois recortes:
  ne  Bahia em destaque e vizinhança (0,25°), de 3 em 3 horas:
      chuva em 3, 6 e 12 h · CAPE · CIN (só GFS) · índice de levantamento (LI, calculado) · índice K · Total Totals ·
      índice de Gálvez-Davison (GDI, calculado) ·
      cisalhamento 10 m–500 hPa · água precipitável · UR em 850 e 700 hPa (com vento) · UR e temperatura a 2 m · rajada
  as  América do Sul (0,5°), de 6 em 6 horas:
      pressão + vento em 850 hPa · linhas de corrente e convergência em 850 hPa · linhas de corrente e vorticidade em 700 hPa ·
      500 hPa (altura geopotencial e vorticidade) · 200 hPa (jato e divergência; linhas de corrente e vorticidade) ·
      água precipitável + vento em 850 hPa · chuva em 6 h

Fontes abertas: ECMWF Open Data (CC-BY-4.0), NOAA/NCEP GFS (NOMADS) e DWD ICON (open data).
Não usa cartopy: os contornos vêm de paises_as.json (Natural Earth), uf_br.geojson e regioes_ba.geojson.

Uso:
  python gerar_curto.py --modelo gfs|ecmwf|icon --saida DIR [--ciclo AAAA-MM-DDTHHZ] [--horas 72]
  python gerar_curto.py --juntar --saida DIR        (junta os curto_<modelo>.json em curto.json)
Saída: DIR/<modelo>_<recorte>_<variável>_<HHH>.png e DIR/curto_<modelo>.json
"""
import argparse, datetime as dt, json, os, shutil, sys, tempfile, time, traceback, urllib.request, urllib.error, warnings
from concurrent.futures import ThreadPoolExecutor

import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.colors import BoundaryNorm, ListedColormap
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
from PIL import Image

AQUI = os.path.dirname(os.path.abspath(__file__))
warnings.filterwarnings("ignore", message="Some labels were manually removed")
UA = {"User-Agent": "inema-meteorologia-mapas/1.0 (github actions)"}
NOMES = {"ecmwf": "ECMWF IFS 0,25°", "gfs": "GFS 0,25°", "icon": "ICON 13 km"}

# Grade de trabalho (0,25°): América do Sul e Atlântico tropical; o recorte "ne" é uma janela dela
LON0, LON1, LAT0, LAT1 = -82.0, -20.0, -45.0, 10.0
LONS = np.round(np.arange(LON0, LON1 + 0.001, 0.25), 2)
LATS = np.round(np.arange(LAT0, LAT1 + 0.001, 0.25), 2)
GLON, GLAT = np.meshgrid(LONS, LATS)
# Desde 16/12/2026 a figura traz só o mapa: título, horário e legenda de cores ficam no painel (HTML), legíveis no celular.
# fig = tamanho só do mapa (a proporção segue a do recorte); dens = densidade das linhas de corrente.
REC = {
    "ne": dict(ext=(-50.0, -33.5, -21.5, -6.5), passo=3, sub=1, fig=(7.4, 7.0), dens=1.3),
    "as": dict(ext=(-82.0, -20.0, -45.0, 10.0), passo=6, sub=2, fig=(8.2, 7.7), dens=1.25),
}
DIAS_SEMANA = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"]


def log(*a):
    print(time.strftime("%H:%M:%S"), *a, flush=True)


def http_get(url, headers=None, tentativas=4, timeout=120):
    h = dict(UA); h.update(headers or {})
    erro = None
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
        time.sleep(4 * (i + 1))
    raise RuntimeError(f"falhou: {url} ({erro})")


def existe(url):
    # 3 tentativas: em 16/12/2026 o data.ecmwf.int falhou de passagem e o ECMWF ficou sem rodada
    for i in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA, method="HEAD"), timeout=30) as r:
                return r.status == 200
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return False
        except Exception:
            pass
        time.sleep(5 * (i + 1))
    return False


def mensagens(raw):
    import eccodes          # importado aqui para o desenho poder ser testado sem o ecCodes
    f = tempfile.TemporaryFile()
    f.write(raw); f.seek(0)
    try:
        while True:
            gid = eccodes.codes_grib_new_from_file(f)
            if gid is None:
                break
            try:
                k = {n: eccodes.codes_get(gid, n) for n in ("shortName", "typeOfLevel", "level", "gridType")}
                try:
                    k["startStep"] = int(eccodes.codes_get(gid, "startStep"))
                except Exception:  # noqa
                    k["startStep"] = 0
                vals = eccodes.codes_get_values(gid)
                if k["gridType"] == "regular_ll":
                    ni, nj = eccodes.codes_get(gid, "Ni"), eccodes.codes_get(gid, "Nj")
                    lats = eccodes.codes_get_array(gid, "distinctLatitudes")
                    lons = eccodes.codes_get_array(gid, "distinctLongitudes")
                    vals = vals.reshape(nj, ni)
                    miss = eccodes.codes_get(gid, "missingValue")
                    vals = np.where(vals == miss, np.nan, vals)
                    yield k, vals, lats, lons
                else:
                    yield k, vals, None, None
            finally:
                eccodes.codes_release(gid)
    finally:
        f.close()


def regular_para_alvo(vals, lats, lons):
    lons = np.where(lons > 180, lons - 360, lons)
    oy = np.argsort(lats); ox = np.argsort(lons)
    lats_s, lons_s, v = lats[oy], lons[ox], vals[np.ix_(oy, ox)]
    iy = np.clip(np.searchsorted(lats_s, LATS - 0.01), 0, len(lats_s) - 1)
    ix = np.clip(np.searchsorted(lons_s, LONS - 0.01), 0, len(lons_s) - 1)
    return v[np.ix_(iy, ix)].astype(np.float32)


# ======================================================================= MODELOS
# Cada modelo devolve F[(nome, passo)] na grade de trabalho, com nomes e unidades padronizados:
#   tp mm acumulado desde o início · cape J/kg · cin J/kg · pw mm · gust m/s · t2, td2 °C · ps, msl hPa
#   u10 v10 m/s · t850 t700 t500 °C · rh850 rh700 % · u/v 850 700 500 200 m/s · z500 m
#   só para o GDI: t950 °C (no ECMWF, t1000 e t925, pois o open data não tem 950 hPa) · q950 q850 q700 q500 kg/kg (umidade específica; no ICON, calculada de rh950 rh850 rh700 rh500)

# ---------------------------------------------------------------- ECMWF
# Os mesmos arquivos em três servidores oficiais do open data. Desde 18/12/2026 o data.ecmwf.int às vezes fica lento ou fora
# para o GitHub: os espelhos do Google e da Amazon vêm primeiro e ele fica como último recurso.
EC_BASES = ["https://storage.googleapis.com/ecmwf-open-data",
            "https://ecmwf-forecasts.s3.eu-central-1.amazonaws.com",
            "https://data.ecmwf.int/forecasts"]


def ecmwf_urls(ciclo, passo, ext):
    d = ciclo.strftime("%Y%m%d"); h = ciclo.strftime("%H")
    return [f"{b}/{d}/{h}z/ifs/0p25/oper/{d}{h}0000-{passo}h-oper-fc.{ext}" for b in EC_BASES]


def ecmwf_get(ciclo, passo, ext, faixa=None):
    """Baixa de qualquer um dos servidores; faixa = (início, tamanho) em bytes."""
    erro = None
    for volta in range(2):
        for url in ecmwf_urls(ciclo, passo, ext):
            try:
                raw = http_get(url, {"Range": f"bytes={faixa[0]}-{faixa[0] + faixa[1] - 1}"} if faixa else None, tentativas=1, timeout=60)
                if faixa and len(raw) != faixa[1]:
                    raise RuntimeError(f"recebi {len(raw)} bytes, esperava {faixa[1]}: {url}")
                return raw
            except Exception as e:  # noqa
                erro = e
    raise RuntimeError(f"ECMWF passo {passo} h: nenhum servidor respondeu ({erro})")


ECMWF_PEDIDOS = [  # (param, levtype, nível, nome padronizado, fator, soma)
    ("tp", "sfc", None, "tp", 1000.0, 0), ("mucape", "sfc", None, "cape", 1, 0), ("tcwv", "sfc", None, "pw", 1, 0),
    ("10fg", "sfc", None, "gust", 1, 0), ("2t", "sfc", None, "t2", 1, -273.15), ("2d", "sfc", None, "td2", 1, -273.15),
    ("sp", "sfc", None, "ps", 0.01, 0), ("msl", "sfc", None, "msl", 0.01, 0), ("10u", "sfc", None, "u10", 1, 0),
    ("10v", "sfc", None, "v10", 1, 0),
    ("t", "pl", 850, "t850", 1, -273.15), ("t", "pl", 700, "t700", 1, -273.15), ("t", "pl", 500, "t500", 1, -273.15),
    ("r", "pl", 850, "rh850", 1, 0), ("r", "pl", 700, "rh700", 1, 0), ("gh", "pl", 500, "z500", 1, 0),
] + [(c, "pl", lv, f"{c}{lv}", 1, 0) for lv in (850, 700, 500, 200) for c in ("u", "v")]
ECMWF_PEDIDOS += [("t", "pl", lv, f"t{lv}", 1, -273.15) for lv in (1000, 925)] + [("q", "pl", lv, f"q{lv}", 1, 0) for lv in (1000, 925, 850, 700, 500)]
SO_GDI = {"t1000", "t925", "q1000", "q925", "q850", "q700", "q500"}     # se um destes falhar, perde-se só o mapa do GDI


def ecmwf_passo(ciclo, p):
    idx = ecmwf_get(ciclo, p, "index").decode().splitlines()
    out = {}
    for linha in idx:
        j = json.loads(linha)
        for par, lt, lv, nome, fat, soma in ECMWF_PEDIDOS:
            if j.get("param") == par and j.get("levtype") == lt and (lv is None or str(j.get("levelist")) == str(lv)):
                a, n = int(j["_offset"]), int(j["_length"])
                try:
                    raw = ecmwf_get(ciclo, p, "grib2", (a, n))
                except RuntimeError:
                    if nome not in SO_GDI:
                        raise
                    log(f"ECMWF: {nome} +{p} h indisponível; sem GDI neste horário"); continue
                for k, vals, la, lo in mensagens(raw):
                    out[nome] = regular_para_alvo(vals, la, lo) * fat + soma
    return out


def modelo_ecmwf(ciclo, passos):
    F = {}
    with ThreadPoolExecutor(6) as ex:
        for p, d in zip(passos, ex.map(lambda p: ecmwf_passo(ciclo, p), passos)):
            for nome, v in d.items():
                F[(nome, p)] = v
    if ("tp", 0) not in F:
        F[("tp", 0)] = np.zeros(GLON.shape, np.float32)
    return F


# ---------------------------------------------------------------- GFS
def gfs_idx(ciclo, passo):
    d = ciclo.strftime("%Y%m%d"); h = ciclo.strftime("%H")
    return f"https://nomads.ncep.noaa.gov/pub/data/nccf/com/gfs/prod/gfs.{d}/{h}/atmos/gfs.t{h}z.pgrb2.0p25.f{passo:03d}.idx"


GFS_VARS = ["APCP", "CAPE", "CIN", "PWAT", "GUST", "TMP", "DPT", "RH", "PRES", "UGRD", "VGRD", "PRMSL", "HGT", "SPFH"]
GFS_NIVEIS = ["surface", "2_m_above_ground", "10_m_above_ground", "mean_sea_level", "950_mb", "850_mb", "700_mb", "500_mb",
              "200_mb", "entire_atmosphere_%28considered_as_a_single_layer%29"]
GFS_MAPA = {  # (shortName, typeOfLevel, nível) -> (nome, fator, soma)
    ("tp", "surface", 0): ("apcp", 1, 0), ("cape", "surface", 0): ("cape", 1, 0), ("cin", "surface", 0): ("cin", 1, 0),
    ("pwat", "atmosphereSingleLayer", 0): ("pw", 1, 0), ("pwat", "entireAtmosphere", 0): ("pw", 1, 0),
    ("gust", "surface", 0): ("gust", 1, 0), ("i10fg", "surface", 0): ("gust", 1, 0),
    ("2t", "heightAboveGround", 2): ("t2", 1, -273.15), ("2d", "heightAboveGround", 2): ("td2", 1, -273.15),
    ("sp", "surface", 0): ("ps", 0.01, 0), ("prmsl", "meanSea", 0): ("msl", 0.01, 0),
    ("10u", "heightAboveGround", 10): ("u10", 1, 0), ("10v", "heightAboveGround", 10): ("v10", 1, 0),
    ("t", "isobaricInhPa", 850): ("t850", 1, -273.15), ("t", "isobaricInhPa", 700): ("t700", 1, -273.15),
    ("t", "isobaricInhPa", 500): ("t500", 1, -273.15), ("r", "isobaricInhPa", 850): ("rh850", 1, 0),
    ("r", "isobaricInhPa", 700): ("rh700", 1, 0), ("gh", "isobaricInhPa", 500): ("z500", 1, 0),
    ("t", "isobaricInhPa", 950): ("t950", 1, -273.15),
}
for _lv in (950, 850, 700, 500):
    GFS_MAPA[("q", "isobaricInhPa", _lv)] = (f"q{_lv}", 1, 0)
for _lv in (850, 700, 500, 200):
    GFS_MAPA[("u", "isobaricInhPa", _lv)] = (f"u{_lv}", 1, 0)
    GFS_MAPA[("v", "isobaricInhPa", _lv)] = (f"v{_lv}", 1, 0)


def gfs_passo(ciclo, p):
    d = ciclo.strftime("%Y%m%d"); h = ciclo.strftime("%H")
    q = [f"dir=%2Fgfs.{d}%2F{h}%2Fatmos", f"file=gfs.t{h}z.pgrb2.0p25.f{p:03d}"]
    q += [f"var_{v}=on" for v in GFS_VARS] + [f"lev_{n}=on" for n in GFS_NIVEIS]
    q += ["subregion=", "toplat=11", "leftlon=277", "rightlon=341", "bottomlat=-46"]
    raw = http_get("https://nomads.ncep.noaa.gov/cgi-bin/filter_gfs_0p25.pl?" + "&".join(q))
    out = {}
    for k, vals, la, lo in mensagens(raw):
        m = GFS_MAPA.get((k["shortName"], k["typeOfLevel"], int(k["level"])))
        # o arquivo do GFS traz duas chuvas: o "balde" (ex. 30–33 h) e o total desde o início (0–33 h); fica só o total
        if m and m[0] == "apcp" and k.get("startStep", 0) != 0:
            continue
        if m:
            out[m[0]] = regular_para_alvo(vals, la, lo) * m[1] + m[2]
    return out


def gfs_rajada(ciclo, p):
    """Maior valor entre a rajada e o vento a 10 m numa hora do GFS (m/s). A rajada do GFS é o valor do instante, não o maior da
    hora, e em parte dos pontos sai menor que o próprio vento médio."""
    d = ciclo.strftime("%Y%m%d"); h = ciclo.strftime("%H")
    q = [f"dir=%2Fgfs.{d}%2F{h}%2Fatmos", f"file=gfs.t{h}z.pgrb2.0p25.f{p:03d}", "var_GUST=on", "var_UGRD=on", "var_VGRD=on",
         "lev_surface=on", "lev_10_m_above_ground=on", "subregion=", "toplat=11", "leftlon=277", "rightlon=341", "bottomlat=-46"]
    raw = http_get("https://nomads.ncep.noaa.gov/cgi-bin/filter_gfs_0p25.pl?" + "&".join(q), tentativas=2, timeout=40)
    o = {}
    for k, vals, la, lo in mensagens(raw):
        m = GFS_MAPA.get((k["shortName"], k["typeOfLevel"], int(k["level"])))
        if m:
            o[m[0]] = regular_para_alvo(vals, la, lo)
    return np.fmax(o["gust"], np.hypot(o["u10"], o["v10"]))


def modelo_gfs(ciclo, passos):
    F, brutos = {}, {}
    def um(p):
        time.sleep(0.5)
        return gfs_passo(ciclo, p)
    with ThreadPoolExecutor(3) as ex:
        for p, d in zip(passos, ex.map(um, passos)):
            brutos[p] = d
            for nome, v in d.items():
                if nome != "apcp":
                    F[(nome, p)] = v
    # chuva acumulada desde o início da rodada (mensagem 0–N h, escolhida em gfs_passo)
    F[("tp", 0)] = np.zeros(GLON.shape, np.float32)
    for p in sorted(x for x in brutos if x > 0):
        b = brutos[p].get("apcp")
        if b is not None:
            F[("tp", p)] = np.maximum(b, 0)
    # Rajada nas 3 horas que terminam no passo: o maior valor das três saídas horárias. Se as horas do meio falharem, vale só o passo.
    falhas = []
    def hora(q):
        if len(falhas) >= 4:
            return None
        time.sleep(0.5)
        try:
            return gfs_rajada(ciclo, q)
        except Exception as e:  # noqa
            falhas.append(q); log(f"GFS: rajada de +{q} h indisponível: {e}")
    meio = [q for p in passos if p > 0 for q in (p - 2, p - 1)]
    with ThreadPoolExecutor(3) as ex:
        horas = dict(zip(meio, ex.map(hora, meio)))
    for p in passos:
        if p > 0 and ("gust", p) in F:
            g = F[("gust", p)]
            if ("u10", p) in F and ("v10", p) in F:
                g = np.fmax(g, np.hypot(F[("u10", p)], F[("v10", p)]))
            for q in (p - 2, p - 1):
                if horas.get(q) is not None:
                    g = np.fmax(g, horas[q])
            F[("gust", p)] = g
    return F


# ---------------------------------------------------------------- ICON
ICON_BASE = "https://opendata.dwd.de/weather/nwp/v1/m/icon/p"


def icon_url(ciclo, var, passo, nivel=None):
    rodada = ciclo.strftime("%Y-%m-%dT%H") + "%3A00"
    nivel_dir = f"/lvt1/100/lv1/{int(nivel) * 100}" if nivel else ""
    return f"{ICON_BASE}/{var.upper()}{nivel_dir}/r/{rodada}/s/PT{passo:03d}H00M.grib2"


def icon_valores(url):
    raw = http_get(url)
    for k, vals, la, lo in mensagens(raw):
        return vals
    raise RuntimeError("GRIB vazio: " + url)


ICON_SUP = [("TOT_PREC", None, "tp", 1, 0), ("CAPE_ML", None, "cape", 1, 0), ("TQV", None, "pw", 1, 0),
            ("VMAX_10M", None, "gust", 1, 0), ("T_2M", None, "t2", 1, -273.15), ("TD_2M", None, "td2", 1, -273.15),
            ("PS", None, "ps", 0.01, 0), ("U_10M", None, "u10", 1, 0), ("V_10M", None, "v10", 1, 0),
            ("T", 850, "t850", 1, -273.15), ("T", 700, "t700", 1, -273.15), ("T", 500, "t500", 1, -273.15),
            ("RELHUM", 850, "rh850", 1, 0), ("RELHUM", 700, "rh700", 1, 0),
            ("U", 850, "u850", 1, 0), ("V", 850, "v850", 1, 0), ("U", 700, "u700", 1, 0), ("V", 700, "v700", 1, 0),
            ("U", 500, "u500", 1, 0), ("V", 500, "v500", 1, 0),
            ("T", 950, "t950", 1, -273.15), ("RELHUM", 950, "rh950", 1, 0), ("RELHUM", 500, "rh500", 1, 0)]
ICON_SIN = [("PMSL", None, "msl", 0.01, 0), ("U", 200, "u200", 1, 0), ("V", 200, "v200", 1, 0),
            ("FI", 500, "z500", 1 / 9.80665, 0)]


def modelo_icon(ciclo, passos):
    clat = icon_valores(icon_url(ciclo, "CLAT", 0)); clon = icon_valores(icon_url(ciclo, "CLON", 0))
    if np.nanmax(np.abs(clat)) <= 3.2:
        clat, clon = np.degrees(clat), np.degrees(clon)
    clon = np.where(clon > 180, clon - 360, clon)
    sel = np.where((clon > LON0 - 1) & (clon < LON1 + 1) & (clat > LAT0 - 1) & (clat < LAT1 + 1))[0]
    _, viz = cKDTree(np.c_[clon[sel], clat[sel]]).query(np.c_[GLON.ravel(), GLAT.ravel()], k=1)
    mapa = sel[viz].reshape(GLON.shape)
    tarefas = [(p,) + t for p in passos for t in ICON_SUP] + [(p,) + t for p in passos if p % 6 == 0 for t in ICON_SIN]
    # o VMAX_10M do ICON é a maior rajada da última hora: baixa também as duas horas do meio, para ter a maior das 3 h
    tarefas += [(q, "VMAX_10M", None, "gust_h", 1, 0) for p in passos if p > 0 for q in (p - 2, p - 1)]
    def um(t):
        p, var, lv, nome, fat, soma = t
        try:
            return t, (icon_valores(icon_url(ciclo, var, p, lv))[mapa] * fat + soma).astype(np.float32)
        except (urllib.error.HTTPError, RuntimeError) as e:
            if not isinstance(e, urllib.error.HTTPError):
                log(f"ICON: {var} +{p} h indisponível: {e}")
            return t, None
    F = {}
    with ThreadPoolExecutor(10) as ex:
        for t, v in ex.map(um, tarefas):
            if v is not None:
                F[(t[3], t[0])] = v
    if ("tp", 0) not in F:
        F[("tp", 0)] = np.zeros(GLON.shape, np.float32)
    for p in passos:
        h3 = [F[("gust", p)]] + [F[("gust_h", q)] for q in (p - 2, p - 1) if ("gust_h", q) in F] if ("gust", p) in F else []
        if p > 0 and h3:
            F[("gust", p)] = np.fmax.reduce(h3)
    return {k: v for k, v in F.items() if k[0] != "gust_h"}


# ======================================================================= DERIVADOS
def ponto_orvalho(t, rh):
    a, b = 17.625, 243.04
    g = np.log(np.clip(rh, 1, 100) / 100.0) + a * t / (b + t)
    return b * g / (a - g)


def umidade_rel(t, td):
    a, b = 17.625, 243.04
    return np.clip(100 * np.exp(a * td / (b + td) - a * t / (b + t)), 0, 100)


def es_hpa(T):
    return 6.112 * np.exp(17.67 * (T - 273.15) / (T - 29.65))


def theta_e(t, rh, p=850.0):
    """Temperatura potencial equivalente (K) a partir de T (°C) e UR (%) no nível p (hPa) — Bolton (1980), eq. 43."""
    T = t + 273.15; Td = np.minimum(ponto_orvalho(t, rh), t) + 273.15
    e = 6.112 * np.exp(17.67 * (Td - 273.15) / (Td - 29.65))
    r = 1000 * 0.622 * e / (p - e)                                            # razão de mistura (g/kg)
    Tl = 1.0 / (1.0 / (Td - 56.0) + np.log(T / Td) / 800.0) + 56.0
    return T * (1000.0 / p) ** (0.2854 * (1 - 0.00028 * r)) * np.exp((3.376 / Tl - 0.00254) * r * (1 + 0.00081 * r))


def li_superficie(t2, td2, ps, t500):
    """Índice de levantamento da parcela de superfície (2 m) até 500 hPa: LI = T500 do ambiente − T500 da parcela."""
    Rd, cp, Lv, eps = 287.04, 1005.7, 2.501e6, 0.622
    T = t2 + 273.15; Td = np.minimum(td2, t2) + 273.15
    Tl = 1.0 / (1.0 / (Td - 56.0) + np.log(T / Td) / 800.0) + 56.0          # Bolton (1980)
    pl = ps * (Tl / T) ** (1 / 0.2854)
    seco = pl <= 500.0
    lp0 = np.log(np.where(seco, 600.0, pl)); lp1 = np.log(500.0); n = 24
    dl = (lp1 - lp0) / n
    def f(Tk, lp):
        p = np.exp(lp); e = es_hpa(Tk); rs = eps * e / np.maximum(p - e, 1.0)
        return (Rd * Tk + Lv * rs) / (cp + Lv * Lv * rs * eps / (Rd * Tk * Tk))
    Tp, lp = Tl.copy(), lp0.copy()
    for _ in range(n):                                                        # Runge-Kutta 2
        k1 = f(Tp, lp); k2 = f(Tp + 0.5 * dl * k1, lp + 0.5 * dl)
        Tp = Tp + dl * k2; lp = lp + dl
    Tp = np.where(seco, T * (500.0 / ps) ** 0.2854, Tp)
    return (t500 + 273.15) - Tp


def gdi(t950, t850, t700, t500, r950, r850, r700, r500, ps):
    """Índice de Gálvez-Davison (Gálvez e Davison, 2015, WPC/NOAA): potencial de convecção nos trópicos.
    Temperaturas em °C, razões de mistura em kg/kg, pressão à superfície em hPa. Mesmas constantes da MetPy (galvez_davison_index).
    Soma de quatro partes: empuxo da coluna (CBI), aquecimento em 500 hPa (MWI), inversão dos alísios (II) e correção do terreno."""
    L0, cp, k = 2.69e6, 1004.6662, 2.0 / 7.0
    T950, T850, T700, T500 = (np.asarray(t, dtype=float) + 273.15 for t in (t950, t850, t700, t500))
    th = lambda T, p: T * (1000.0 / p) ** k
    ea = th(T950, 950.0) * np.exp(L0 * r950 / (cp * T850))
    eb = (th(T850, 850.0) + th(T700, 700.0)) / 2 * np.exp(L0 * (r850 + r700) / 2 / (cp * T850)) - 10.0
    ec = th(T500, 500.0) * np.exp(L0 * r500 / (cp * T850)) - 10.0
    le, me = ea - 303.0, ec - 303.0
    cbi = np.where(le > 0, 6.5e-2 * le * me, 0.0)
    mwi = np.where(T500 > 263.15, -7.0 * (T500 - 263.15), 0.0)
    s = (T950 - T700) + (eb - ea)
    ii = np.where(s < 0, 1.5 * s, 0.0)
    return cbi + mwi + ii + 18.0 - 9000.0 / (np.asarray(ps, dtype=float) - 500.0)


def umid_esp(t, rh, p):
    """Umidade específica (kg/kg) a partir de T (°C) e UR (%) no nível p (hPa). O ICON não publica a umidade específica em níveis de pressão."""
    e = es_hpa(t + 273.15) * np.clip(rh, 0, 100) / 100.0
    return 0.622 * e / (p - 0.378 * e)


def em_950(v1000, v925):
    """valor em 950 hPa entre 1000 e 925 hPa, linear no logaritmo da pressão (ECMWF)"""
    f = np.log(1000.0 / 950.0) / np.log(1000.0 / 925.0)
    return v1000 * (1 - f) + v925 * f


def suaviza(c, s=1.5):
    c = np.where(np.isfinite(c), c, np.nanmean(c))
    return gaussian_filter(c, s)


def div_vort(u, v, s=1.5):
    R = 6.371e6; d = np.radians(0.25)
    u, v = suaviza(u, s), suaviza(v, s)
    cosf = np.cos(np.radians(GLAT))
    dudx = np.gradient(u, axis=1) / (R * cosf * d); dvdx = np.gradient(v, axis=1) / (R * cosf * d)
    dudy = np.gradient(u * cosf, axis=0) / (R * cosf * d); dvdy = np.gradient(v * cosf, axis=0) / (R * cosf * d)
    return (dudx + dvdy) * 1e5, (dvdx - dudy) * 1e5


def mascara_terreno(F, p):
    """Onde a superfície está acima de 850 hPa (pressão à superfície < 850 hPa: Andes e Planalto Boliviano), os modelos
    extrapolam os campos de 850 hPa para baixo do terreno; o mesmo vale para 700 hPa nos Andes mais altos.
    Esses pontos viram NaN e aparecem sem cor nos mapas desses níveis."""
    ps = F.get(("ps", p))
    if ps is None:
        return F
    G = dict(F)
    for nivel in (850, 700):
        abaixo = ps < nivel
        if not abaixo.any():
            continue
        for n in (f"u{nivel}", f"v{nivel}", f"t{nivel}", f"rh{nivel}"):
            if (n, p) in G:
                G[(n, p)] = np.where(abaixo, np.nan, G[(n, p)]).astype(np.float32)
    return G


def campos(F, p, hora0=0):
    """Produtos de um passo. Devolve {(recorte, variável): dict(c=campo, ...camadas extras)}.
    hora0 = hora UTC da rodada (para a chuva de 24 h, que fecha às 12 UTC = 9h da Bahia, como o dia pluviométrico)."""
    bruto = F
    F = mascara_terreno(F, p)
    g = lambda n, q=p: F.get((n, q))
    def dv_nivel(nivel, s=1.5):
        """(divergência, vorticidade) do nível, sem cor abaixo do terreno. As derivadas usam o campo inteiro do modelo:
        calculadas com o buraco da máscara, criavam faixas falsas na borda dos Andes."""
        d, v = div_vort(bruto[(f"u{nivel}", p)], bruto[(f"v{nivel}", p)], s)
        fora = ~np.isfinite(g(f"u{nivel}"))
        return np.where(fora, np.nan, d), np.where(fora, np.nan, v)
    P = {}
    if p >= 24 and (hora0 + p) % 24 == 12 and g("tp") is not None and g("tp", p - 24) is not None:
        P[("ne", "chuva24")] = dict(c=np.maximum(g("tp") - g("tp", p - 24), 0))
    # ---- chuva
    for h, nome in ((3, "chuva3"), (6, "chuva6"), (12, "chuva12")):
        if p >= h and p % h == 0 and g("tp") is not None and g("tp", p - h) is not None:
            c = np.maximum(g("tp") - g("tp", p - h), 0)
            P[("ne", nome)] = dict(c=c)
            if nome == "chuva6":
                P[("as", "chuva6")] = dict(c=c, msl=g("msl"))
    # ---- instabilidade e umidade
    vento850 = (g("u850"), g("v850")) if g("u850") is not None else None
    if g("cape") is not None:
        P[("ne", "cape")] = dict(c=np.maximum(g("cape"), 0), vec=vento850)
    if g("cin") is not None:
        P[("ne", "cin")] = dict(c=np.minimum(g("cin"), 0))
    if all(g(n) is not None for n in ("t850", "t700", "t500", "rh850", "rh700")):
        td850, td700 = ponto_orvalho(g("t850"), g("rh850")), ponto_orvalho(g("t700"), g("rh700"))
        P[("ne", "k")] = dict(c=(g("t850") - g("t500")) + td850 - (g("t700") - td700))
        P[("ne", "tt")] = dict(c=g("t850") + td850 - 2 * g("t500"))
    q = {n: g(f"q{n}") if g(f"q{n}") is not None or g(f"t{n}") is None or g(f"rh{n}") is None else umid_esp(g(f"t{n}"), g(f"rh{n}"), n)
         for n in (950, 850, 700, 500)}
    t950, q950 = g("t950"), q[950]
    if t950 is None and all(g(n) is not None for n in ("t1000", "t925", "q1000", "q925")):
        t950, q950 = em_950(g("t1000"), g("t925")), em_950(g("q1000"), g("q925"))
    if t950 is not None and q950 is not None and all(g(n) is not None for n in ("t850", "t700", "t500", "ps")) and all(q[n] is not None for n in (850, 700, 500)):
        r = [np.clip(x, 0, 0.05) / (1 - np.clip(x, 0, 0.05)) for x in (q950, q[850], q[700], q[500])]    # umidade específica → razão de mistura
        # onde a superfície passa de 850 hPa, t850 já vem sem valor (mascara_terreno) e o índice fica sem cor
        P[("ne", "gdi")] = dict(c=gdi(t950, g("t850"), g("t700"), g("t500"), *r, np.maximum(g("ps"), 600.0)).astype(np.float32))
    if all(g(n) is not None for n in ("t2", "td2", "ps", "t500")):
        P[("ne", "li")] = dict(c=li_superficie(g("t2"), g("td2"), g("ps"), g("t500")))
    if all(g(n) is not None for n in ("u500", "v500", "u10", "v10")):
        du, dv = g("u500") - g("u10"), g("v500") - g("v10")
        P[("ne", "cis")] = dict(c=np.hypot(du, dv), vec=(du, dv))
    if g("pw") is not None:
        P[("ne", "pw")] = dict(c=g("pw"), vec=vento850)
        if p % 6 == 0:
            P[("as", "pw")] = dict(c=g("pw"), vec=vento850)
    if g("rh850") is not None:
        P[("ne", "ur850")] = dict(c=np.clip(g("rh850"), 0, 100), vec=vento850)
        if g("t850") is not None:
            te = theta_e(g("t850"), g("rh850"))
            P[("ne", "te850")] = dict(c=te, vec=vento850)
            if p % 6 == 0:
                P[("as", "te850")] = dict(c=te, vec=vento850)
    if g("rh700") is not None:
        P[("ne", "ur700")] = dict(c=np.clip(g("rh700"), 0, 100), vec=(g("u700"), g("v700")) if g("u700") is not None else None)
    if g("t2") is not None:
        P[("ne", "t2")] = dict(c=g("t2"), vec=(g("u10"), g("v10")) if g("u10") is not None else None)
        if g("td2") is not None:
            P[("ne", "ur2")] = dict(c=umidade_rel(g("t2"), g("td2")))
    if g("gust") is not None and p > 0:
        P[("ne", "rajada")] = dict(c=g("gust") * 3.6)
    # ---- sinóticas (América do Sul, 6 em 6 h)
    if p % 6 == 0:
        if g("msl") is not None and vento850:
            P[("as", "pnmm850")] = dict(c=np.hypot(*vento850), msl=g("msl"), sl=vento850)
            P[("as", "sl850")] = dict(c=dv_nivel(850)[0], sl=vento850)
        if g("u700") is not None:
            P[("as", "vo700")] = dict(c=dv_nivel(700, 2.5)[1], sl=(g("u700"), g("v700")))
        if g("z500") is not None and g("u500") is not None:
            _, vo = div_vort(g("u500"), g("v500"))
            P[("as", "z500")] = dict(c=vo, z=g("z500"), vec=(g("u500"), g("v500")))
        if g("u200") is not None:
            dv, _ = div_vort(g("u200"), g("v200"))
            _, vo = div_vort(g("u200"), g("v200"), 2.5)        # mais suave: o que interessa aqui é o vórtice, não o detalhe
            P[("as", "j200")] = dict(c=np.hypot(g("u200"), g("v200")), sl=(g("u200"), g("v200")), div=dv)
            P[("as", "vo200")] = dict(c=vo, sl=(g("u200"), g("v200")))
    return P


# ======================================================================= ESTILOS
# 11 faixas e, por último, a cor de "acima". A chuva de 24 h (curto prazo) e a do dia (gerar_mapas.py) usam os mesmos limites e cores.
CHUVA_CORES = ["#d7f0d0", "#a6dba0", "#5aae61", "#1b7837", "#4fb3d9", "#1f78b4", "#08519c",
               "#6a51a3", "#8e44ad", "#c51b7d", "#7a0177", "#1f0a24"]
CHUVA24_NIVEIS = [1, 2, 5, 10, 15, 20, 30, 40, 50, 70, 100, 150]
UR_NIVEIS = list(range(0, 101, 10))                                  # umidade nos níveis de pressão: começa em 0 (ar muito seco tem cor)
UR2_NIVEIS = [0, 12, 20, 30, 40, 50, 60, 70, 80, 90, 100]            # umidade perto do chão: cortes de 12, 20 e 30 %
VENTO_NIVEIS = [10, 15, 20, 25, 30, 40, 50, 60, 70, 80, 100]         # km/h: rajada (curto prazo) e vento máximo (dia a dia)
VORT_NIVEIS = [-12, -8, -6, -4, -2, -1, 1, 2, 4, 6, 8, 12]
VORT_CORES = ["#021a3a", "#053061", "#2166ac", "#4393c3", "#92c5de", "#d1e5f0", "#ffffff", "#fddbc7", "#f4a582", "#d6604d", "#b2182b", "#67001f", "#2d000d"]
VAR = {
    # recorte Bahia e vizinhança
    "chuva3": dict(rot="Chuva em 3 h (mm)", grupo="Chuva", niveis=[0.5, 1, 2, 5, 10, 15, 20, 30, 40, 50, 70, 100], cores=CHUVA_CORES),
    "chuva6": dict(rot="Chuva em 6 h (mm)", grupo="Chuva", niveis=[0.5, 1, 2, 5, 10, 15, 20, 30, 40, 50, 70, 100], cores=CHUVA_CORES),
    "chuva12": dict(rot="Chuva em 12 h (mm)", grupo="Chuva", niveis=CHUVA24_NIVEIS, cores=CHUVA_CORES),
    "chuva24": dict(rot="Chuva em 24 h, de 12 a 12 UTC (9h a 9h da Bahia) (mm)", grupo="Chuva",
                    niveis=CHUVA24_NIVEIS, cores=CHUVA_CORES),
    "cape": dict(rot="CAPE (J/kg) · vento em 850 hPa", grupo="Convecção", niveis=[100, 250, 500, 750, 1000, 1500, 2000, 2500, 3000, 4000], cmap="YlOrRd"),
    "cin": dict(rot="CIN (J/kg) — inibição da convecção", grupo="Convecção", niveis=[-500, -300, -200, -100, -50, -25, -10], cmap="Blues_r", ext="min"),
    "li": dict(rot="Índice de levantamento LI (°C) — negativo = instável; branco = neutro (−1 a 1)", grupo="Convecção",
               niveis=[-8, -6, -4, -2, -1, 1, 2, 4, 6, 8], cores=["#67001f", "#b2182b", "#d6604d", "#f4a582", "#fddbc7", "#ffffff",
                                                                 "#d1e5f0", "#92c5de", "#4393c3", "#2166ac", "#053061"], ext="both"),
    "k": dict(rot="Índice K (°C)", grupo="Convecção", niveis=[20, 24, 28, 30, 32, 34, 36, 38, 40, 42], cmap="YlOrRd"),
    "tt": dict(rot="Total Totals (°C)", grupo="Convecção", niveis=[40, 42, 44, 46, 48, 50, 52, 54, 56], cmap="YlOrRd"),
    "gdi": dict(rot="Índice de Gálvez-Davison (GDI) — potencial de trovoadas nos trópicos", grupo="Convecção", niveis=[5, 15, 25, 35, 45],
                cores=["#e3e7ec", "#c7e3f4", "#8fd19e", "#ffe066", "#f59f3a", "#c9302c"], ext="both"),
    "cis": dict(rot="Cisalhamento 10 m–500 hPa (≈0–6 km, m/s)", grupo="Convecção", niveis=[5, 10, 15, 20, 25, 30, 35, 40], cmap="PuRd"),
    "pw": dict(rot="Água precipitável (mm) · vento em 850 hPa", grupo="Umidade e temperatura", niveis=[10, 20, 30, 35, 40, 45, 50, 55, 60, 65, 70], cmap="YlGnBu"),
    "ur850": dict(rot="Umidade relativa em 850 hPa (%) · vento", grupo="Umidade e temperatura", niveis=UR_NIVEIS, cmap="BrBG", ext="neither"),
    "te850": dict(rot="Temperatura potencial equivalente θe em 850 hPa (K) · vento", grupo="Umidade e temperatura",
                  niveis=list(range(300, 357, 4)), cmap="Spectral_r", ext="both"),
    "ur700": dict(rot="Umidade relativa em 700 hPa (%) · vento", grupo="Umidade e temperatura", niveis=UR_NIVEIS, cmap="BrBG", ext="neither"),
    "ur2": dict(rot="Umidade relativa a 2 m (%)", grupo="Umidade e temperatura", niveis=UR2_NIVEIS, cmap="BrBG", ext="neither"),
    "t2": dict(rot="Temperatura a 2 m (°C) · vento a 10 m", grupo="Umidade e temperatura", niveis=list(range(10, 41, 2)) + [42, 44], cmap="turbo", ext="both"),
    "rajada": dict(rot="Rajada a 10 m (km/h)", grupo="Vento", niveis=VENTO_NIVEIS, cmap="YlOrRd"),
    # recorte América do Sul
    "pnmm850": dict(rot="Velocidade do vento em 850 hPa (m/s) · linhas vermelhas: pressão ao nível do mar (hPa) · setas: direção do vento",
                    grupo="Sinótico", niveis=list(range(0, 26, 2)), cmap="YlGnBu"),
    "sl850": dict(rot="Linhas de corrente e divergência em 850 hPa (10⁻⁵ s⁻¹) — verde = convergência", grupo="Sinótico",
                  niveis=[-6, -4, -3, -2, -1, 1, 2, 3, 4, 6], cores=["#00441b", "#1b7837", "#5aae61", "#a6dba0", "#d9f0d3", "#ffffff",
                                                                     "#f6e8c3", "#dfc27d", "#bf812d", "#8c510a", "#543005"], ext="both"),
    "vo700": dict(rot="700 hPa: linhas de corrente e vorticidade relativa (10⁻⁵ s⁻¹) — azul = ciclônica no Hemisfério Sul", grupo="Sinótico",
                  niveis=VORT_NIVEIS, cores=VORT_CORES, ext="both"),
    "z500": dict(rot="500 hPa: altura geopotencial (dam) e vorticidade relativa (10⁻⁵ s⁻¹) — azul = ciclônica no Hemisfério Sul", grupo="Sinótico",
                 niveis=VORT_NIVEIS, cores=VORT_CORES, ext="both"),
    "vo200": dict(rot="200 hPa: linhas de corrente e vorticidade relativa (10⁻⁵ s⁻¹) — azul = ciclônica no Hemisfério Sul", grupo="Sinótico",
                  niveis=VORT_NIVEIS, cores=VORT_CORES, ext="both"),
    "j200": dict(rot="200 hPa: jato (m/s), linhas de corrente e divergência (vermelho, 10⁻⁵ s⁻¹)", grupo="Sinótico",
                 niveis=[30, 40, 50, 60, 70, 80], cmap="PuRd"),
}
VAR_AS = {"pw": VAR["pw"], "te850": VAR["te850"],"chuva6": dict(VAR["chuva6"], rot="Chuva em 6 h (mm) · pressão ao nível do mar (hPa)")}
BRANCO_NEUTRO = {"sl850", "vo700", "z500", "vo200", "li"}    # faixa central (−1 a 1) fica sem cor
DENS = {"vo700": 1.7, "j200": 2.0, "vo200": 2.2}             # linhas de corrente mais juntas, para fechar o giro dos vórtices
BARBELAS = {"cape", "cis", "pw", "ur850", "te850", "ur700", "t2", "z500"}   # mapas com barbelas de vento (nós)
BARBELAS_AS = {"pw", "te850", "z500"}
JANELA = {"chuva3": 3, "chuva6": 6, "chuva12": 12, "chuva24": 24}   # chuva acumulada nas N horas que terminam no horário do mapa
MASC850 = {"pnmm850", "sl850", "ur850", "te850", "k", "tt", "gdi"}      # usam 850 hPa: sem cor onde o terreno fica acima desse nível
MASC700 = {"vo700"}


def estilo(rec, var):
    return VAR_AS.get(var, VAR[var]) if rec == "as" else VAR[var]


def norma(est):
    nv = est["niveis"]; ext = est.get("ext", "max")
    if "cores" in est:
        cores = est["cores"]
        cm = ListedColormap(cores[1:-1] if ext == "both" else (cores[1:] if ext == "min" else cores[:len(nv) - 1]))
        if ext in ("both", "min"):
            cm.set_under(cores[0])
        cm.set_over(cores[-1])
    else:
        base = plt.get_cmap(est["cmap"])
        n = len(nv) - 1 + (ext in ("both", "max")) + (ext in ("both", "min"))
        cs = [base(x) for x in np.linspace(0.08, 0.95, n)]
        ini = 1 if ext in ("both", "min") else 0
        cm = ListedColormap(cs[ini:ini + len(nv) - 1])
        if ext in ("both", "min"):
            cm.set_under(cs[0])
        if ext in ("both", "max"):
            cm.set_over(cs[-1])
    return cm, BoundaryNorm(nv, cm.N), ext


# ======================================================================= DESENHO
def aneis_geo(geom):
    polis = geom["coordinates"] if geom["type"] == "MultiPolygon" else [geom["coordinates"]]
    return [np.array(anel) for poli in polis for anel in poli]


def carregar_geo():
    G = {}
    with open(os.path.join(AQUI, "paises_as.json"), encoding="utf-8") as f:
        G["paises"] = [np.array(a) for a in json.load(f)["aneis"]]
    with open(os.path.join(AQUI, "uf_br.geojson"), encoding="utf-8") as f:
        ufs = json.load(f)["features"]
    G["ufs"] = [a for ft in ufs for a in aneis_geo(ft["geometry"])]
    G["bahia"] = [a for ft in ufs if ft["properties"].get("nome") == "Bahia" for a in aneis_geo(ft["geometry"])]
    with open(os.path.join(AQUI, "regioes_ba.geojson"), encoding="utf-8") as f:
        G["regioes"] = [a for ft in json.load(f)["features"] for a in aneis_geo(ft["geometry"])]
    return G


CID_NE = [("Salvador", -38.50, -12.97), ("Juazeiro", -40.50, -9.41), ("Barreiras", -45.00, -12.15),
          ("V. da Conquista", -40.84, -14.86), ("Ilhéus", -39.05, -14.79), ("B. J. da Lapa", -43.42, -13.25),
          ("Irecê", -41.86, -11.30), ("T. de Freitas", -39.74, -17.54), ("Paulo Afonso", -38.21, -9.40),
          ("Aracaju", -37.07, -10.91), ("Maceió", -35.74, -9.67), ("Recife", -34.88, -8.05), ("Palmas", -48.33, -10.18),
          ("Montes Claros", -43.86, -16.73), ("Brasília", -47.88, -15.79), ("Belo Horizonte", -43.94, -19.92),
          ("Vitória", -40.31, -20.32)]
CID_AS = [("Salvador", -38.50, -12.97), ("Brasília", -47.88, -15.79), ("Manaus", -60.02, -3.12),
          ("Rio de Janeiro", -43.20, -22.91), ("Porto Alegre", -51.23, -30.03), ("Recife", -34.88, -8.05)]


class Mapa:
    """Figura de um recorte com as camadas fixas desenhadas uma só vez; cada mapa só troca o campo e os títulos."""

    def __init__(self, rec, G):
        self.rec = rec
        r = REC[rec]; x0, x1, y0, y1 = r["ext"]
        self.ext = r["ext"]
        self.fig = plt.figure(figsize=r["fig"], dpi=110)
        ax = self.fig.add_axes([0.005, 0.005, 0.99, 0.99])
        self.ax = ax
        ax.set_xlim(x0, x1); ax.set_ylim(y0, y1)
        ax.set_aspect(1 / np.cos(np.radians((y0 + y1) / 2)))
        ax.set_facecolor("#e6e8eb")
        ax.set_xticks([]); ax.set_yticks([])
        for s in ax.spines.values():
            s.set_edgecolor("#888"); s.set_linewidth(0.6)
        for a in G["paises"]:
            ax.fill(a[:, 0], a[:, 1], facecolor="#f4f3ee", edgecolor="none", zorder=0)
        if rec == "ne":   # sem véu desde 24/12/2026: ele mudava as cores fora da Bahia e a legenda deixava de valer ali
            for a in G["regioes"]:
                ax.plot(a[:, 0], a[:, 1], color="#555", lw=0.35, zorder=5)
        for a in G["paises"]:
            ax.plot(a[:, 0], a[:, 1], color="#444", lw=0.7, zorder=6)
        for a in G["ufs"]:
            ax.plot(a[:, 0], a[:, 1], color="#7a7a7a", lw=0.45, zorder=6)
        for a in G["bahia"]:            # a Bahia se destaca só pelo contorno
            if rec == "ne":
                ax.plot(a[:, 0], a[:, 1], color="white", lw=3.4, alpha=0.8, zorder=6.5)
            ax.plot(a[:, 0], a[:, 1], color="#111", lw=1.9 if rec == "ne" else 0.9, zorder=7)
        for nome, lo, la in (CID_NE if rec == "ne" else CID_AS):
            ax.plot(lo, la, "o", ms=2.6, color="#111", zorder=9)
            ax.text(lo + 0.12 * (1 if rec == "ne" else 3), la + 0.1, nome, fontsize=6.3, color="#111", zorder=9,
                    bbox=dict(boxstyle="round,pad=0.08", fc="white", ec="none", alpha=0.55))
        # rótulo mínimo dentro da imagem (para quem abre o PNG sozinho): modelo, variável e horário, num canto
        self.t1 = ax.text(0.008, 0.992, "", transform=ax.transAxes, fontsize=6.8, va="top", ha="left", zorder=12,
                          bbox=dict(boxstyle="round,pad=0.25", fc="white", ec="#999", lw=0.4, alpha=0.85))
        ax.text(0.992, 0.006, "INEMA · ECMWF Open Data (CC-BY-4.0), NOAA GFS, DWD ICON", transform=ax.transAxes,
                fontsize=5.5, color="#555", ha="right", va="bottom", zorder=12,
                bbox=dict(boxstyle="round,pad=0.15", fc="white", ec="none", alpha=0.6))
        sub = r["sub"]
        x = (LONS >= x0 - 1) & (LONS <= x1 + 1); y = (LATS >= y0 - 1) & (LATS <= y1 + 1)
        self.ix = np.where(x)[0][::sub]; self.iy = np.where(y)[0][::sub]
        self.lons, self.lats = LONS[self.ix], LATS[self.iy]
        self.jx, self.jy = np.where(x)[0], np.where(y)[0]                  # grade inteira (0,25°), para a chuva

    def corta(self, c):
        return None if c is None else np.asarray(c)[np.ix_(self.iy, self.ix)]

    def desenha(self, var, P, t1, t2, arq):
        est = estilo(self.rec, var)
        ax, din = self.ax, []
        try:
            cm, nrm, ext = norma(est)
            lons, lats, c = self.lons, self.lats, self.corta(P["c"])
            if var.startswith("chuva") and len(self.jx) != len(self.ix):   # chuva sempre em 0,25°: 1 ponto em cada 4 perdia os picos
                lons, lats, c = LONS[self.jx], LATS[self.jy], np.asarray(P["c"])[np.ix_(self.jy, self.jx)]
            # a opacidade vai na própria cor. A faixa central (−1 a 1) fica transparente e aparece o fundo: apagar os valores (NaN)
            # antes do desenho, como era até 24/12/2026, apagava também as células vizinhas e deixava a convergência em retalhos.
            op = 0.92 if self.rec == "as" else 1
            neutra = est["niveis"].index(-1) if var in BRANCO_NEUTRO else None
            cmo = ListedColormap([cm(i)[:3] + (0 if i == neutra else op,) for i in range(cm.N)])
            cmo.set_under(tuple(cm.get_under()[:3]) + (op,)); cmo.set_over(tuple(cm.get_over()[:3]) + (op,))
            cs = ax.contourf(lons, lats, c, levels=est["niveis"], cmap=cmo, norm=nrm, extend=ext, zorder=2)
            din.append(cs)
            if P.get("msl") is not None:
                m = gaussian_filter(np.nan_to_num(self.corta(P["msl"]), nan=1013.0), 2 / REC[self.rec]["sub"] + 0.5)
                cl = ax.contour(self.lons, self.lats, m, levels=np.arange(980, 1040, 2), colors="#b30000", linewidths=0.8, zorder=8)
                din += list(ax.clabel(cl, fmt="%d", fontsize=6.5, inline=True)) + [cl]
            if P.get("z") is not None:
                z = gaussian_filter(self.corta(P["z"]) / 10.0, 1.0)
                cl = ax.contour(self.lons, self.lats, z, levels=np.arange(540, 600, 3), colors="#222", linewidths=0.8, zorder=8)
                din += list(ax.clabel(cl, fmt="%d", fontsize=6.5, inline=True)) + [cl]
                if np.nanmax(z) >= 588:
                    c588 = ax.contour(self.lons, self.lats, z, levels=[588], colors="#d00", linewidths=1.6, zorder=8)
                    din.append(c588)
            if P.get("div") is not None:
                dvv = gaussian_filter(self.corta(P["div"]), 1.0)
                cl = ax.contour(self.lons, self.lats, dvv, levels=[2, 4, 6], colors="#c00000", linewidths=0.9, zorder=8)
                din.append(cl)
            if P.get("sl") is not None:
                u, v = self.corta(P["sl"][0]), self.corta(P["sl"][1])
                # o streamplot põe cada ponta de seta no eixo como um patch próprio; sp.arrows é só uma cópia agrupada,
                # que não está no desenho. Remover sp.arrows não apagava nada e as setas de todas as horas anteriores
                # ficavam acumuladas na figura reaproveitada (triângulos "parados" que não mudavam com o horário).
                antes = set(map(id, ax.patches))
                sp = ax.streamplot(self.lons, self.lats, np.ma.masked_invalid(u), np.ma.masked_invalid(v), density=DENS.get(var, REC[self.rec]["dens"]),
                                   color="#333", linewidth=0.6, arrowsize=0.8 if var in DENS else 1.0, zorder=7)
                din += [sp.lines] + [p for p in ax.patches if id(p) not in antes]
            if P.get("vec") is not None and P["vec"][0] is not None:
                k = 6 if self.rec == "ne" else 4
                u, v = self.corta(P["vec"][0])[::k, ::k], self.corta(P["vec"][1])[::k, ::k]
                lo, la = np.meshgrid(self.lons[::k], self.lats[::k])
                b = ax.barbs(lo, la, u * 1.9438, v * 1.9438, length=4.6, linewidth=0.5, color="#222", zorder=8,
                             flip_barb=la < 0, sizes=dict(emptybarb=0.0))
                din.append(b)
            self.t1.set_text(t1)
            self.fig.canvas.draw()
            img = Image.fromarray(np.asarray(self.fig.canvas.buffer_rgba())[..., :3])
            img.quantize(colors=256, method=Image.Quantize.FASTOCTREE).save(arq, optimize=False)
        finally:         # limpa mesmo se o desenho falhar: a figura é reaproveitada e a cor passava para os mapas seguintes
            for a in din:
                try:
                    a.remove()
                except Exception:  # noqa
                    pass


CURTO = {"chuva3": "chuva 3 h", "chuva6": "chuva 6 h", "chuva12": "chuva 12 h", "chuva24": "chuva 24 h (12–12 UTC)", "cape": "CAPE",
         "cin": "CIN", "li": "LI", "k": "índice K", "tt": "Total Totals", "gdi": "GDI", "cis": "cisalhamento", "pw": "água precipitável",
         "ur850": "UR 850 hPa", "te850": "θe 850 hPa", "ur700": "UR 700 hPa", "ur2": "UR 2 m", "t2": "temperatura 2 m", "rajada": "rajada",
         "pnmm850": "pressão e vento 850 hPa", "sl850": "corrente e divergência 850 hPa", "vo700": "corrente e vorticidade 700 hPa", "z500": "500 hPa", "j200": "jato e divergência 200 hPa",
         "vo200": "corrente e vorticidade 200 hPa"}


def legenda(est):
    """Escala de cores para o painel desenhar a legenda em HTML: limites, cor de cada faixa e as setas de extensão."""
    cm, nrm, ext = norma(est)
    hexa = lambda c: "#%02x%02x%02x" % tuple(int(round(x * 255)) for x in c[:3])
    faixas = [hexa(cm(i)) for i in range(cm.N)]
    return {"rot": est["rot"], "niveis": est["niveis"], "cores": faixas,
            "abaixo": hexa(cm.get_under()) if ext in ("both", "min") else None,
            "acima": hexa(cm.get_over()) if ext in ("both", "max") else None}


def rotulo_hora(ciclo, p):
    v = ciclo + dt.timedelta(hours=p); loc = v - dt.timedelta(hours=3)
    return f"{DIAS_SEMANA[loc.weekday()]} {loc:%d/%m} {loc:%H}h (hora da Bahia) · {v:%H} UTC · +{p} h"


# ======================================================================= RODADA
def disponivel(modelo, c, h):
    d, hh = c.strftime("%Y%m%d"), c.strftime("%H")
    if modelo == "ecmwf":
        return any(existe(u) for u in ecmwf_urls(c, h, "index"))
    if modelo == "gfs":
        return existe(gfs_idx(c, h))
    return existe(icon_url(c, "T_2M", h)) and existe(icon_url(c, "CLAT", 0))


def escolhe_ciclo(h, modelo):
    """Rodada mais nova (00Z ou 12Z) deste modelo com as h horas prontas. Até 16/12/2026 esperava uma rodada comum
    aos três modelos: quando um atrasava (em geral o ICON), os outros dois ficavam publicados numa rodada velha."""
    agora = dt.datetime.now(dt.timezone.utc).replace(tzinfo=None, minute=0, second=0, microsecond=0)
    base = agora.replace(hour=12 if agora.hour >= 12 else 0)
    for i in range(4):
        c = base - dt.timedelta(hours=12 * i)
        if disponivel(modelo, c, h):
            return c
    raise RuntimeError(f"{modelo}: nenhuma rodada com {h} h disponível")


def tira_vento_sem_par(F):
    """Se só u ou só v de um nível baixou, descarta os dois: perde-se aquele mapa, não o modelo inteiro."""
    for n, p in list(F):
        if n[0] in "uv" and n[1:].isdigit() and (("v" if n[0] == "u" else "u") + n[1:], p) not in F:
            F.pop((n, p), None); log(f"vento incompleto: {n} +{p} h descartado")
    return F


def gerar(modelo, ciclo, horas, saida):
    G = carregar_geo()
    passos = list(range(0, horas + 1, 3))
    log(f"{modelo}: baixando rodada {ciclo:%d/%m %HZ}, {len(passos)} passos")
    t0 = time.time()
    F = {"ecmwf": modelo_ecmwf, "gfs": modelo_gfs, "icon": modelo_icon}[modelo](ciclo, passos)
    F = tira_vento_sem_par(F)
    log(f"{modelo}: download em {time.time() - t0:.0f} s, {len(F)} campos")
    mapas = {r: Mapa(r, G) for r in REC}
    rod = f"rodada {ciclo:%d/%m %H} UTC"
    feitos = {"ne": {}, "as": {}}
    t0 = time.time()
    for p in passos:
        try:
            C = campos(F, p, ciclo.hour)
        except Exception as e:  # noqa
            log(f"passo +{p} h sem mapas: {type(e).__name__}: {e}"); continue
        for (rec, var), P in C.items():
            if p % REC[rec]["passo"]:
                continue
            arq = f"{modelo}_{rec}_{var}_{p:03d}.png"
            try:
                v = ciclo + dt.timedelta(hours=p); loc = v - dt.timedelta(hours=3)
                mapas[rec].desenha(var, P, f"{NOMES[modelo].split(' ')[0]} · {CURTO.get(var, var)} · {loc:%d/%m %H}h (BA) · +{p} h · {rod}",
                                   "", os.path.join(saida, arq))
                feitos[rec].setdefault(var, []).append(p)
            except Exception as e:  # noqa
                log(f"falhou {arq}: {type(e).__name__}: {e}")
    n = sum(len(v) for r in feitos.values() for v in r.values())
    log(f"{modelo}: {n} mapas em {time.time() - t0:.0f} s")
    return {"modelo": modelo, "rodada": ciclo.strftime("%Y-%m-%dT%HZ"), "horas": horas, "mapas": feitos}


def mantem_anterior(m, saida, anterior):
    """Modelo que falhou nesta atualização: copia os mapas e a entrada da publicação anterior (pasta 'anterior', o ramo
    mapas baixado pelo robô), para o modelo não sumir do painel. Devolve a entrada ou None."""
    try:
        with open(os.path.join(anterior, "curto.json"), encoding="utf-8") as f:
            ent = json.load(f).get("modelos", {}).get(m)
    except Exception:  # noqa
        return None
    if not ent:
        return None
    n = 0
    for arq in os.listdir(anterior):
        if arq.startswith((m + "_ne_", m + "_as_")) and arq.endswith(".png"):    # só as do curto prazo: as do dia a dia já são novas
            shutil.copy2(os.path.join(anterior, arq), os.path.join(saida, arq)); n += 1
    log(f"{m}: mantida a rodada anterior {ent.get('rodada')} ({n} mapas)")
    return ent if n else None


def mantem_dia(saida, anterior):
    """Dia a dia: modelo que ficou fora do info.json novo continua com a entrada e as figuras da publicação anterior."""
    try:
        with open(os.path.join(saida, "info.json"), encoding="utf-8") as f:
            novo = json.load(f)
        with open(os.path.join(anterior, "info.json"), encoding="utf-8") as f:
            velho = json.load(f)
    except Exception:  # noqa
        return
    voltou = []
    for m, ent in (velho.get("modelos") or {}).items():
        if m in NOMES and m not in novo["modelos"]:
            for arq in os.listdir(anterior):
                if arq.startswith(m + "_") and not arq.startswith((m + "_ne_", m + "_as_")) and arq.endswith(".png"):
                    shutil.copy2(os.path.join(anterior, arq), os.path.join(saida, arq))
            novo["modelos"][m] = ent; voltou.append(m)
    if voltou:
        with open(os.path.join(saida, "info.json"), "w", encoding="utf-8") as f:
            json.dump(novo, f, ensure_ascii=False, indent=1)
        log("dia a dia: mantida a publicação anterior de", voltou)


def juntar(saida, anterior=None):
    if anterior and os.path.isdir(anterior):
        mantem_dia(saida, anterior)
    J = {"gerado_em": dt.datetime.now(dt.timezone(dt.timedelta(hours=-3))).strftime("%Y-%m-%dT%H:%M-03:00"),
         "modelos": {}, "erros": {},
         # legenda de cores de cada variável (o painel desenha em HTML); "as" = variante do recorte América do Sul
         "variaveis": {k: dict(legenda(v), grupo=v["grupo"], janela=JANELA.get(k), barbelas=k in BARBELAS, mascara850=k in MASC850, mascara700=k in MASC700)
                       for k, v in VAR.items()},
         "variaveis_as": {k: dict(legenda(v), grupo=v["grupo"], janela=JANELA.get(k), barbelas=k in BARBELAS_AS)
                          for k, v in VAR_AS.items()},
         "recortes": {"ne": {"nome": "Bahia e vizinhança", "passo": 3}, "as": {"nome": "América do Sul", "passo": 6}}}
    for m in NOMES:
        arq = os.path.join(saida, f"curto_{m}.json")
        d = {}
        if not os.path.exists(arq):
            J["erros"][m] = "não gerado nesta atualização"
        else:
            with open(arq, encoding="utf-8") as f:
                d = json.load(f)
            if d.get("erro"):
                J["erros"][m] = d["erro"]
        if d.get("mapas") and any(d["mapas"].values()):
            J["modelos"][m] = {k: d[k] for k in ("rodada", "horas", "mapas")}
        elif anterior and os.path.isdir(anterior):
            ent = mantem_anterior(m, saida, anterior)
            if ent:
                J["modelos"][m] = ent
    with open(os.path.join(saida, "curto.json"), "w", encoding="utf-8") as f:
        json.dump(J, f, ensure_ascii=False, separators=(",", ":"))
    log("curto.json:", list(J["modelos"]), J["erros"])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--modelo", choices=list(NOMES))
    ap.add_argument("--saida", default="saida")
    ap.add_argument("--ciclo")
    ap.add_argument("--horas", type=int, default=72)
    ap.add_argument("--juntar", action="store_true")
    ap.add_argument("--anterior", help="pasta com a publicação anterior (para manter um modelo que falhou)")
    a = ap.parse_args()
    os.makedirs(a.saida, exist_ok=True)
    if a.juntar:
        return juntar(a.saida, a.anterior)
    res = {"modelo": a.modelo}
    try:
        ciclo = dt.datetime.strptime(a.ciclo, "%Y-%m-%dT%HZ") if a.ciclo else escolhe_ciclo(a.horas, a.modelo)
        res = gerar(a.modelo, ciclo, a.horas, a.saida)
    except Exception as e:  # noqa
        traceback.print_exc()
        res["erro"] = f"{type(e).__name__}: {e}"[:300]
    with open(os.path.join(a.saida, f"curto_{a.modelo}.json"), "w", encoding="utf-8") as f:
        json.dump(res, f, ensure_ascii=False)


if __name__ == "__main__":
    main()
