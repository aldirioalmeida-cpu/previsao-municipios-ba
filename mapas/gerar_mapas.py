"""
Mapas de previsão para a Bahia com as regiões climáticas — ECMWF × GFS × ICON.

Fontes (todas abertas, sem Open-Meteo):
  ECMWF IFS 0,25°  -> open data (CC-BY-4.0): espelhos do Google e da Amazon e data.ecmwf.int, download parcial via arquivo .index
  NOAA GFS 0,25°   -> nomads.ncep.noaa.gov (filtro com recorte da América do Sul)
  DWD ICON global  -> opendata.dwd.de (grade icosaédrica ~13 km, interpolada para 0,25°)

Para cada modelo gera, para os 5 primeiros dias locais completos da rodada:
  chuva   chuva acumulada no dia (mm)
  tmax    temperatura máxima a 2 m (°C)   [máxima calculada pelo próprio modelo, como no painel Alertas]
  tmin    temperatura mínima a 2 m (°C)   [mínima calculada pelo próprio modelo]
  urmin   umidade relativa mínima a 2 m (%)
  vento   vento máximo a 10 m (km/h)
  pnmm850 pressão ao nível do mar + vento em 850 hPa (América do Sul, 12 UTC)
  v200    linhas de corrente e vento em 200 hPa (América do Sul, 12 UTC)
e ainda a análise do GFS (hora 0) de pressão + 850 hPa, usada como "carta sinótica" do modelo.

Saída: PNGs + info.json na pasta indicada (--saida), publicados no ramo "mapas".
Dia local = 00h às 24h no horário da Bahia (03 UTC a 03 UTC).
"""
import argparse, bz2, datetime as dt, io, json, os, sys, tempfile, time, traceback, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor

import numpy as np
import eccodes
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.path import Path
from matplotlib.patches import PathPatch
from scipy.ndimage import gaussian_filter
import cartopy.crs as ccrs
import cartopy.feature as cfeature
from scipy.spatial import cKDTree

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import gerar_curto as gc                  # noqa: E402  escalas de cor iguais às do curto prazo
import rodada_nova as rn                  # noqa: E402  passos dos acumulados de 10 e 15 dias
UA = {"User-Agent": "inema-meteorologia-mapas/1.0 (github actions)"}
NDIAS = 5
DIAS_ACUM = (5, 10, 15)       # chuva acumulada em n dias (ICON só chega a 7 dias: fica só com 5)

# Grade alvo (0,25°) cobrindo a América do Sul tropical/subtropical e o Atlântico
LON0, LON1, LAT0, LAT1 = -80.0, -20.0, -40.0, 8.0
LONS = np.round(np.arange(LON0, LON1 + 0.001, 0.25), 2)
LATS = np.round(np.arange(LAT0, LAT1 + 0.001, 0.25), 2)
GLON, GLAT = np.meshgrid(LONS, LATS)
EXT_BA = (-47.2, -36.8, -18.9, -8.1)       # recorte dos mapas da Bahia
EXT_AS = (-80.0, -20.0, -40.0, 8.0)        # recorte sinótico

CIDADES = [("Salvador", -38.50, -12.97), ("Juazeiro", -40.50, -9.41), ("Barreiras", -45.00, -12.15),
           ("Vitória da Conquista", -40.84, -14.86), ("Ilhéus", -39.05, -14.79), ("Bom Jesus da Lapa", -43.42, -13.25),
           ("Paulo Afonso", -38.21, -9.40), ("Irecê", -41.86, -11.30), ("Teixeira de Freitas", -39.74, -17.54)]

DIAS_SEMANA = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"]


def log(*a):
    print(time.strftime("%H:%M:%S"), *a, flush=True)


def http_get(url, headers=None, tentativas=4, timeout=120):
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
        req = urllib.request.Request(url, headers=UA, method="HEAD")
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status == 200
    except Exception:
        return False


# ---------------------------------------------------------------- leitura GRIB
def mensagens(raw):
    """Itera mensagens GRIB de um bloco de bytes, devolvendo (chaves, valores, lats, lons|None)."""
    # o ecCodes precisa de um arquivo de verdade (com fileno), não de BytesIO
    f = tempfile.TemporaryFile()
    f.write(raw); f.seek(0)
    while True:
        gid = eccodes.codes_grib_new_from_file(f)
        if gid is None:
            f.close()
            break
        try:
            k = {n: eccodes.codes_get(gid, n) for n in ("shortName", "typeOfLevel", "level", "gridType")}
            k["stepRange"] = eccodes.codes_get_string(gid, "stepRange")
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


def regular_para_alvo(vals, lats, lons):
    """Recorta/reordena uma grade regular de 0,25° para a grade alvo (vizinho mais próximo)."""
    lons = np.where(lons > 180, lons - 360, lons)
    oy = np.argsort(lats); ox = np.argsort(lons)
    lats_s, lons_s, v = lats[oy], lons[ox], vals[np.ix_(oy, ox)]
    iy = np.clip(np.searchsorted(lats_s, LATS - 0.01), 0, len(lats_s) - 1)
    ix = np.clip(np.searchsorted(lons_s, LONS - 0.01), 0, len(lons_s) - 1)
    return v[np.ix_(iy, ix)]


# ---------------------------------------------------------------- rodada e passos
def dias_da_rodada(ciclo):
    """Passos (h) de início de cada dia local completo: 00h local = 03 UTC."""
    primeiro = (3 - ciclo.hour) % 24
    if primeiro == 0:
        primeiro = 24
    return [primeiro + 24 * k for k in range(NDIAS)]


def passos_necessarios(ciclo):
    ini = dias_da_rodada(ciclo)
    return list(range(ini[0], ini[-1] + 24 + 1, 3)), ini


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


def ecmwf_baixar(ciclo, passo, pedidos):
    """pedidos: lista de (param, levtype, levelist|None). Usa o .index para baixar só os campos."""
    idx = ecmwf_get(ciclo, passo, "index").decode().splitlines()
    out = {}
    for linha in idx:
        j = json.loads(linha)
        for p, lt, lv in pedidos:
            if j.get("param") == p and j.get("levtype") == lt and (lv is None or str(j.get("levelist")) == str(lv)):
                a, n = int(j["_offset"]), int(j["_length"])
                try:
                    raw = ecmwf_get(ciclo, passo, "grib2", (a, n))
                except Exception as e:  # noqa
                    if p in ("mx2t3", "mn2t3"):          # sem a extrema do modelo, valem as saídas de 3 em 3 h
                        log(f"ECMWF: {p} +{passo} h indisponível: {e}"); continue
                    raise
                for k, vals, la, lo in mensagens(raw):
                    out[(p, lv)] = regular_para_alvo(vals, la, lo)
    return out


def modelo_ecmwf(ciclo):
    passos, ini = passos_necessarios(ciclo)
    sup = [("2t", "sfc", None), ("2d", "sfc", None), ("10u", "sfc", None), ("10v", "sfc", None), ("tp", "sfc", None),
           ("mx2t3", "sfc", None), ("mn2t3", "sfc", None)]           # máxima e mínima das 3 h que terminam no passo
    sin = [("msl", "sfc", None), ("u", "pl", 850), ("v", "pl", 850), ("u", "pl", 200), ("v", "pl", 200)]
    passos_sin = {p + 9 for p in ini} | {0}  # 12 UTC de cada dia + análise (hora 0)
    def um(p):
        if p == 0:
            return p, ecmwf_baixar(ciclo, p, sin)
        return p, ecmwf_baixar(ciclo, p, sup + (sin if p in passos_sin else []))
    campos = {}
    with ThreadPoolExecutor(6) as ex:
        for p, d in ex.map(um, sorted(set(passos) | passos_sin)):
            for (nome, lv), v in d.items():
                campos[(nome, lv, p)] = v
    F = {}
    for p in set(passos) | passos_sin:
        g = lambda n, lv=None: campos.get((n, lv, p))
        if g("2t") is not None:
            t = g("2t") - 273.15; td = g("2d") - 273.15
            F[("t2", p)] = t
            F[("rh2", p)] = np.clip(100 * np.exp(17.625 * td / (243.04 + td)) / np.exp(17.625 * t / (243.04 + t)), 0, 100)
            F[("ws10", p)] = np.hypot(g("10u"), g("10v")) * 3.6
            F[("tpacc", p)] = g("tp") * 1000.0
        for nome, v in (("tx", g("mx2t3")), ("tn", g("mn2t3"))):
            if v is not None:
                F[(nome, p)] = v - 273.15
        if g("msl") is not None:
            F[("msl", p)] = g("msl") / 100.0
            for lv in (850, 200):
                F[("u", lv, p)] = g("u", lv); F[("v", lv, p)] = g("v", lv)
    # Acumulado de 10 e 15 dias: depois de 144 h o ECMWF só tem saídas de 6 em 6 h (até 360 h); usa a saída mais
    # próxima da virada do dia e guarda o passo real em ("fim_acc", b) para o título do mapa.
    for n in DIAS_ACUM:
        if n <= NDIAS:
            continue
        b = ini[0] + 24 * n
        passo = rn.passo_longo("ecmwf", ciclo, n)
        try:
            d = ecmwf_baixar(ciclo, passo, [("tp", "sfc", None)])
            if ("tp", None) in d:
                F[("tpacc", b)] = d[("tp", None)] * 1000.0
                F[("fim_acc", b)] = passo
        except Exception as e:  # noqa
            log(f"ECMWF: acumulado de {n} dias indisponível:", e)
    return F


# ---------------------------------------------------------------- GFS (NOMADS)
def gfs_idx(ciclo, passo):
    d = ciclo.strftime("%Y%m%d"); h = ciclo.strftime("%H")
    return f"https://nomads.ncep.noaa.gov/pub/data/nccf/com/gfs/prod/gfs.{d}/{h}/atmos/gfs.t{h}z.pgrb2.0p25.f{passo:03d}.idx"


def gfs_baixar(ciclo, passo, sinotico):
    d = ciclo.strftime("%Y%m%d"); h = ciclo.strftime("%H")
    q = [f"dir=%2Fgfs.{d}%2F{h}%2Fatmos", f"file=gfs.t{h}z.pgrb2.0p25.f{passo:03d}",
         "var_TMP=on", "var_RH=on", "var_UGRD=on", "var_VGRD=on", "var_APCP=on", "var_TMAX=on", "var_TMIN=on",
         "lev_2_m_above_ground=on", "lev_10_m_above_ground=on", "lev_surface=on"]
    if sinotico:
        q += ["var_PRMSL=on", "lev_mean_sea_level=on", "lev_850_mb=on", "lev_200_mb=on"]
    q += ["subregion=", "toplat=9", "leftlon=279", "rightlon=341", "bottomlat=-41"]
    url = "https://nomads.ncep.noaa.gov/cgi-bin/filter_gfs_0p25.pl?" + "&".join(q)
    raw = http_get(url)
    out = {}
    for k, vals, la, lo in mensagens(raw):
        out[(k["shortName"], k["typeOfLevel"], int(k["level"]), k["stepRange"])] = regular_para_alvo(vals, la, lo)
    return out


def modelo_gfs(ciclo, com_analise=True):
    passos, ini = passos_necessarios(ciclo)
    passos_sin = {p + 9 for p in ini}
    todos = sorted(set(passos) | passos_sin | ({0} if com_analise else set()))
    brutos = {}
    def um(p):
        time.sleep(0.4)
        return p, gfs_baixar(ciclo, p, p in passos_sin or p == 0)
    with ThreadPoolExecutor(3) as ex:
        for p, d in ex.map(um, todos):
            brutos[p] = d
    F = {}
    for p, d in brutos.items():
        def g(n, tl, lv):
            for (sn, t, l, sr), v in d.items():
                if sn == n and t == tl and l == lv:
                    return v
            return None
        t = g("2t", "heightAboveGround", 2)
        if t is not None:
            F[("t2", p)] = t - 273.15
            F[("rh2", p)] = g("2r", "heightAboveGround", 2)
            F[("ws10", p)] = np.hypot(g("10u", "heightAboveGround", 10), g("10v", "heightAboveGround", 10)) * 3.6
        # TMAX e TMIN do GFS: janela que recomeça a cada 6 h (f003 = 0–3 h, f006 = 0–6 h). A que termina 3 h depois da virada
        # do dia (03 UTC) pega 3 h da véspera e fica de fora.
        if (p - ini[0]) % 24 != 3:
            for nome, v in (("tx", g("tmax", "heightAboveGround", 2)), ("tn", g("tmin", "heightAboveGround", 2))):
                if v is not None:
                    F[(nome, p)] = v - 273.15
        ap = g("tp", "surface", 0)
        if ap is not None:
            F[("apcp_bucket", p)] = ap
        m = g("prmsl", "meanSea", 0)
        if m is not None:
            F[("msl", p)] = m / 100.0
            for lv in (850, 200):
                F[("u", lv, p)] = g("u", "isobaricInhPa", lv); F[("v", lv, p)] = g("v", "isobaricInhPa", lv)
    # Chuva acumulada desde o início: GFS zera o "balde" a cada 6 h (f003 = 0-3 h, f006 = 0-6 h ...)
    acc, ant = 0.0, None
    for p in sorted(x for x in brutos if x > 0 and x % 3 == 0):
        b = F.get(("apcp_bucket", p))
        if b is None:
            continue
        inc = b if p % 6 == 3 else (b - F[("apcp_bucket", p - 3)] if ("apcp_bucket", p - 3) in F else b)
        acc = acc + np.maximum(inc, 0)
        F[("tpacc", p)] = acc
    gfs_longo(ciclo, ini, F)
    return F


def gfs_apcp(ciclo, passo):
    """Só a chuva (APCP) de uma saída do GFS, recortada na América do Sul."""
    d = ciclo.strftime("%Y%m%d"); h = ciclo.strftime("%H")
    q = [f"dir=%2Fgfs.{d}%2F{h}%2Fatmos", f"file=gfs.t{h}z.pgrb2.0p25.f{passo:03d}", "var_APCP=on", "lev_surface=on",
         "subregion=", "toplat=9", "leftlon=279", "rightlon=341", "bottomlat=-41"]
    raw = http_get("https://nomads.ncep.noaa.gov/cgi-bin/filter_gfs_0p25.pl?" + "&".join(q))
    for k, vals, la, lo in mensagens(raw):
        return regular_para_alvo(vals, la, lo)
    raise RuntimeError(f"APCP vazio f{passo:03d}")


def gfs_longo(ciclo, ini, F):
    """Acumulado até o fim do 10º e do 15º dia. As viradas de dia caem em passos ≡ 3 (mod 6): o arquivo desses
    passos traz o balde de 3 h; os múltiplos de 6 trazem o balde de 6 h. acc(b) = acc6(b − 3) + balde3(b)."""
    b5 = ini[0] + 24 * NDIAS
    if ("tpacc", b5) not in F or ("apcp_bucket", b5) not in F:
        return
    alvos = [ini[0] + 24 * n for n in DIAS_ACUM if n > NDIAS and ini[0] + 24 * n <= 384]
    if not alvos:
        return
    seis = list(range(b5 + 3, alvos[-1] - 3 + 1, 6))
    def um(p):
        time.sleep(0.4)
        return p, gfs_apcp(ciclo, p)
    baldes = {}
    try:
        with ThreadPoolExecutor(3) as ex:
            for p, v in ex.map(um, seis + alvos):
                baldes[p] = v
    except Exception as e:  # noqa
        log("GFS: acumulado longo indisponível:", e)
        return
    acc6 = F[("tpacc", b5)] - F[("apcp_bucket", b5)]      # acumulado até b5 − 3 (múltiplo de 6)
    for m in seis:
        acc6 = acc6 + np.maximum(baldes[m], 0)
        for b in alvos:
            if m == b - 3:
                F[("tpacc", b)] = acc6 + np.maximum(baldes[b], 0)


# ---------------------------------------------------------------- ICON (DWD)
ICON_BASE = "https://opendata.dwd.de/weather/nwp/v1/m/icon/p"


def icon_url(ciclo, var, passo, nivel=None, invariante=False):
    """Estrutura do open data do DWD desde dez/2026 (a antiga .../icon/grib/HH/var/*.grib2.bz2 foi desativada):
    .../v1/m/icon/p/VAR/r/AAAA-MM-DDTHH:00/s/PTHHHH00M.grib2 (níveis de pressão: .../VAR/lvt1/100/lv1/<Pa>/r/...)."""
    rodada = ciclo.strftime("%Y-%m-%dT%H") + "%3A00"
    v = var.upper()
    passo = 0 if invariante else passo
    nivel_dir = f"/lvt1/100/lv1/{int(nivel) * 100}" if nivel else ""
    return f"{ICON_BASE}/{v}{nivel_dir}/r/{rodada}/s/PT{passo:03d}H00M.grib2"


def icon_valores(url):
    raw = http_get(url)
    if raw[:3] == b"BZh":          # arquivos antigos vinham comprimidos
        raw = bz2.decompress(raw)
    for k, vals, la, lo in mensagens(raw):
        return vals
    raise RuntimeError("GRIB vazio: " + url)


def modelo_icon(ciclo):
    log("ICON: coordenadas das células")
    clat = icon_valores(icon_url(ciclo, "clat", 0, invariante=True))
    clon = icon_valores(icon_url(ciclo, "clon", 0, invariante=True))
    if np.nanmax(np.abs(clat)) <= 3.2:          # veio em radianos
        clat, clon = np.degrees(clat), np.degrees(clon)
    clon = np.where(clon > 180, clon - 360, clon)
    sel =np.where((clon > LON0 - 1) & (clon < LON1 + 1) & (clat > LAT0 - 1) & (clat < LAT1 + 1))[0]
    arvore = cKDTree(np.c_[clon[sel], clat[sel]])
    _, viz = arvore.query(np.c_[GLON.ravel(), GLAT.ravel()], k=1)
    mapa = sel[viz].reshape(GLON.shape)
    passos, ini = passos_necessarios(ciclo)
    passos_sin = {p + 9 for p in ini} | {0}   # 12 UTC de cada dia + análise (hora 0)
    limites = set(ini) | {ini[-1] + 24}     # chuva acumulada só nas viradas de dia
    tarefas = []
    for p in passos:
        for v in ("t_2m", "relhum_2m", "u_10m", "v_10m"):
            tarefas.append((v, p, None))
    # máxima e mínima do modelo: janelas que recomeçam a cada 6 h desde o início da rodada. Bastam as que fecham em múltiplo de
    # 6 h e a última do dia; a primeira do dia pega 3 h da véspera e fica de fora.
    extremas = [a + h for a in ini for h in (9, 15, 21, 24)]
    for p in extremas:
        tarefas += [("tmax_2m", p, None), ("tmin_2m", p, None)]
    for p in limites:
        tarefas.append(("tot_prec", p, None))
    for p in passos_sin:
        tarefas.append(("pmsl", p, None))
        for lv in (850, 200):
            tarefas += [("u", p, lv), ("v", p, lv)]
    def um(t):
        v, p, lv = t
        try:
            return t, icon_valores(icon_url(ciclo, v, p, lv))[mapa]
        except Exception as e:  # noqa
            if v in ("tmax_2m", "tmin_2m"):      # sem a extrema do modelo, valem as saídas de 3 em 3 h
                log(f"ICON: {v} +{p} h indisponível: {e}")
                return t, None
            raise
    campos = {}
    with ThreadPoolExecutor(8) as ex:
        for t, val in ex.map(um, tarefas):
            campos[t] = val
    F = {}
    for p in passos:
        F[("t2", p)] = campos[("t_2m", p, None)] - 273.15
        F[("rh2", p)] = campos[("relhum_2m", p, None)]
        F[("ws10", p)] = np.hypot(campos[("u_10m", p, None)], campos[("v_10m", p, None)]) * 3.6
    for p in extremas:
        for nome, v in (("tx", "tmax_2m"), ("tn", "tmin_2m")):
            if campos[(v, p, None)] is not None:
                F[(nome, p)] = campos[(v, p, None)] - 273.15
    for p in limites:
        F[("tpacc", p)] = campos[("tot_prec", p, None)]
    for p in passos_sin:
        F[("msl", p)] = campos[("pmsl", p, None)] / 100.0
        for lv in (850, 200):
            F[("u", lv, p)] = campos[("u", p, lv)]; F[("v", lv, p)] = campos[("v", p, lv)]
    return F


# ---------------------------------------------------------------- escolha da rodada
def ciclos_candidatos(agora):
    base = agora.replace(minute=0, second=0, microsecond=0)
    base = base.replace(hour=12 if base.hour >= 12 else 0)
    return [base - dt.timedelta(hours=12 * i) for i in range(5)]


def disponivel(modelo, ciclo):
    passos, _ = passos_necessarios(ciclo)
    ultimo = passos[-1]
    if modelo == "ecmwf":
        return any(existe(u) for u in ecmwf_urls(ciclo, ultimo, "index"))
    if modelo == "gfs":
        return existe(gfs_idx(ciclo, ultimo))
    if modelo == "icon":
        return existe(icon_url(ciclo, "t_2m", ultimo)) and existe(icon_url(ciclo, "clat", 0, invariante=True))


# ---------------------------------------------------------------- produtos diários
def produtos(F, ciclo):
    _, ini = passos_necessarios(ciclo)
    R = []
    for k, a in enumerate(ini):
        b = a + 24
        horas = [p for p in range(a, b, 3) if ("t2", p) in F]
        P = {"dia": (ciclo + dt.timedelta(hours=a)).date()}
        if horas:
            # saídas de 3 em 3 h e, por cima, as extremas que o próprio modelo guarda (o pico costuma cair entre duas saídas)
            t = [F[("t2", p)] for p in horas]
            P["tmax"] = np.nanmax(t + [F[("tx", p)] for p in range(a + 1, b + 1) if ("tx", p) in F], axis=0)
            P["tmin"] = np.nanmin(t + [F[("tn", p)] for p in range(a + 1, b + 1) if ("tn", p) in F], axis=0)
            P["urmin"] = np.clip(np.nanmin([F[("rh2", p)] for p in horas], axis=0), 0, 100)
            P["vento"] = np.nanmax([F[("ws10", p)] for p in horas], axis=0)
        if ("tpacc", b) in F:
            P["chuva"] = np.maximum(F[("tpacc", b)] - F.get(("tpacc", a), 0), 0)
        s = a + 9
        if ("msl", s) in F:
            P["sin"] = {"msl": F[("msl", s)], "u850": F[("u", 850, s)], "v850": F[("v", 850, s)],
                        "u200": F[("u", 200, s)], "v200": F[("v", 200, s)]}
        R.append(P)
    return R


# ---------------------------------------------------------------- desenho
def carregar_regioes():
    with open(os.path.join(AQUI, "regioes_ba.geojson"), encoding="utf-8") as f:
        gj = json.load(f)
    regs = []
    for ft in gj["features"]:
        aneis = [np.array(anel) for poli in ft["geometry"]["coordinates"] for anel in poli]
        regs.append((ft["properties"]["nome"], aneis))
    return regs


REGIOES = carregar_regioes()


def caminho_bahia():
    """Contorno da Bahia (todas as regiões) como um Path único, para recortar o sombreado."""
    verts, codes = [], []
    for _, aneis in REGIOES:
        for anel in aneis:
            verts += anel.tolist()
            codes += [Path.MOVETO] + [Path.LINETO] * (len(anel) - 2) + [Path.CLOSEPOLY]
    return Path(verts, codes)


CAMINHO_BA = caminho_bahia()


def titulos(ax, t1, t2):
    ax.set_title(t1, loc="left", fontsize=11, fontweight="bold", pad=17)
    ax.text(0, 1.012, t2, transform=ax.transAxes, fontsize=8.5, color="#333", va="bottom", ha="left")


def mascara_bahia():
    pts = np.c_[GLON.ravel(), GLAT.ravel()]
    dentro = np.zeros(len(pts), bool)
    for _, aneis in REGIOES:
        for anel in aneis:
            dentro ^= Path(anel).contains_points(pts, radius=0.0)
    return dentro.reshape(GLON.shape)


MASCARA = None

def cores_iguais(nome, n):
    """n cores do mapa de cores, uma por faixa. Com faixas de tamanho diferente, o matplotlib escolhe a cor pelo valor e as
    primeiras faixas saíam iguais (na diferença de chuva, de 0 a 10 mm)."""
    return [matplotlib.colors.to_hex(c) for c in plt.get_cmap(nome)(np.linspace(0, 1, n))]


ESTILOS = {
    "chuva": dict(rot="Chuva acumulada no dia (mm)", niveis=[0] + gc.CHUVA24_NIVEIS, cores=["#ffffff"] + gc.CHUVA_CORES, ext="max"),
    "tmax": dict(rot="Temperatura máxima (°C)", niveis=list(range(16, 43, 1)), cores=cores_iguais("turbo", 28), ext="both"),
    "tmin": dict(rot="Temperatura mínima (°C)", niveis=list(range(8, 31, 1)), cores=cores_iguais("turbo", 24), ext="both"),
    "urmin": dict(rot="Umidade relativa mínima (%)", niveis=gc.UR2_NIVEIS, cores=gc.legenda(gc.VAR["ur2"])["cores"], ext="neither"),
    "vento": dict(rot="Vento máximo a 10 m (km/h)", niveis=[0] + gc.VENTO_NIVEIS,       # mesmas cores da rajada do curto prazo
                  cores=["#ffffff"] + gc.legenda(gc.VAR["rajada"])["cores"] + [gc.legenda(gc.VAR["rajada"])["acima"]], ext="max"),
    "chuvaac": dict(rot="Chuva acumulada no período (mm)", niveis=[0, 5, 10, 20, 30, 50, 75, 100, 150, 200, 300, 400, 500],
                    cores=["#ffffff"] + gc.CHUVA_CORES, ext="max"),
    "difchuva": dict(rot="Diferença entre os modelos: maior − menor (mm)", niveis=[0, 2, 5, 10, 15, 20, 30, 40, 60, 80, 100],
                     cores=cores_iguais("YlOrRd", 11), ext="max"),
    "diftmax": dict(rot="Diferença entre os modelos: maior − menor (°C)", niveis=[0, 0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 6],
                    cores=cores_iguais("YlOrRd", 10), ext="max"),
}
ESTILOS["mediatmax"] = dict(ESTILOS["tmax"], rot="Temperatura máxima — média dos modelos (°C)")
ESTILOS["mediachuva"] = dict(ESTILOS["chuva"], rot="Chuva no dia — média dos modelos (mm)")
ESTILOS["mediachuvaac"] = dict(ESTILOS["chuvaac"], rot="Chuva no período — média dos modelos (mm)")
ESTILOS["maxchuva"] = dict(ESTILOS["chuva"], rot="Chuva no dia — maior valor entre os modelos (mm)")
ESTILOS["maxchuvaac"] = dict(ESTILOS["chuvaac"], rot="Chuva no período — maior valor entre os modelos (mm)")


def cmap_de(est):
    return plt.get_cmap(est["cmap"], len(est["niveis"]) - 1)


def rotulo_dia(d):
    return f"{DIAS_SEMANA[d.weekday()]} {d.strftime('%d/%m/%Y')}"


def base_mapa(ext, figsize):
    # posições fixas (sem bbox "tight"): todos os mapas do mesmo tipo saem com o mesmo tamanho e enquadramento,
    # para ficarem alinhados lado a lado na página
    fig = plt.figure(figsize=figsize, dpi=125)
    ax = fig.add_axes([0.03, 0.135, 0.94, 0.79], projection=ccrs.PlateCarree())
    ax.set_extent(ext, crs=ccrs.PlateCarree())
    ax.add_feature(cfeature.OCEAN.with_scale("50m"), facecolor="#eef3f7", zorder=0)
    ax.add_feature(cfeature.LAND.with_scale("50m"), facecolor="#f7f7f4", zorder=0)
    ax.add_feature(cfeature.STATES.with_scale("50m"), edgecolor="#9a9a9a", linewidth=0.5, zorder=3)
    ax.add_feature(cfeature.BORDERS.with_scale("50m"), edgecolor="#555", linewidth=0.7, zorder=3)
    ax.add_feature(cfeature.COASTLINE.with_scale("50m"), edgecolor="#444", linewidth=0.7, zorder=3)
    return fig, ax


def barra(fig):
    """Eixo fixo da barra de cores, embaixo do mapa."""
    return fig.add_axes([0.07, 0.07, 0.86, 0.022])


def desenha_regioes(ax, nomes=True):
    for nome, aneis in REGIOES:
        maior = max(aneis, key=len)
        for anel in aneis:
            ax.plot(anel[:, 0], anel[:, 1], color="#222", linewidth=0.8, transform=ccrs.PlateCarree(), zorder=4)
        if nomes:
            cx, cy = maior[:, 0].mean(), maior[:, 1].mean()
            ax.text(cx, cy, nome, fontsize=7.5, ha="center", va="center", color="#111", alpha=.8,
                    transform=ccrs.PlateCarree(), zorder=6,
                    bbox=dict(boxstyle="round,pad=0.15", fc="white", ec="none", alpha=.55))


def mapa_bahia(campo, var, titulo1, titulo2, arq):
    est = ESTILOS[var]
    fig, ax = base_mapa(EXT_BA, (8.2, 8.6))
    # sombreado contínuo, recortado no contorno da Bahia
    if "cores" in est:   # escala de faixas fixas (chuva): uma cor por intervalo
        cs = ax.contourf(LONS, LATS, campo, levels=est["niveis"], colors=est["cores"], extend=est["ext"],
                         transform=ccrs.PlateCarree(), zorder=1)
    else:
        cs = ax.contourf(LONS, LATS, campo, levels=est["niveis"], cmap=cmap_de(est), extend=est["ext"],
                         transform=ccrs.PlateCarree(), zorder=1)
    recorte = PathPatch(CAMINHO_BA, transform=ax.transData, facecolor="none", edgecolor="none")
    ax.add_patch(recorte)
    cs.set_clip_path(recorte)
    desenha_regioes(ax)
    for nome, lo, la in CIDADES:
        ax.plot(lo, la, "o", ms=3, color="black", transform=ccrs.PlateCarree(), zorder=7)
        ax.text(lo + 0.08, la + 0.08, nome, fontsize=6.5, transform=ccrs.PlateCarree(), zorder=7)
    cb = fig.colorbar(cs, cax=barra(fig), orientation="horizontal",
                      ticks=est["niveis"][::2] if len(est["niveis"]) > 16 else est["niveis"])
    cb.set_label(est["rot"], fontsize=9); cb.ax.tick_params(labelsize=8)
    titulos(ax, titulo1, titulo2)
    fig.savefig(arq, pil_kwargs={"optimize": True})
    plt.close(fig)


def mapa_sinotico(sin, tipo, titulo1, titulo2, arq):
    fig, ax = base_mapa(EXT_AS, (9, 7.6))
    if tipo == "pnmm850":
        u, v = sin["u850"], sin["v850"]
        vel = np.hypot(u, v)
        cm, nrm, _ = gc.norma(gc.VAR["pnmm850"])              # mesmas cores do curto prazo
        cs = ax.pcolormesh(LONS, LATS, vel, cmap=cm, norm=nrm,
                           shading="nearest", transform=ccrs.PlateCarree(), zorder=1, alpha=.85)
        ax.streamplot(LONS, LATS, u, v, density=2.2, color="#3b3b3b", linewidth=0.6, arrowsize=0.7,
                      transform=ccrs.PlateCarree(), zorder=2)
        niveis = np.arange(980, 1040, 2)
        msl = sin["msl"]
        msl = gaussian_filter(np.where(np.isfinite(msl), msl, np.nanmean(msl)), 2.5)  # tira o ruído sobre os Andes
        cl = ax.contour(LONS, LATS, msl, levels=niveis, colors="#b30000", linewidths=0.9,
                        transform=ccrs.PlateCarree(), zorder=5)
        ax.clabel(cl, fmt="%d", fontsize=7, inline=True)
        rot = "Vento em 850 hPa (m/s) · isóbaras (hPa) em vermelho"
    else:
        u, v = sin["u200"], sin["v200"]
        vel = np.hypot(u, v)
        cm, nrm, _ = gc.norma(gc.VAR["j200"])                 # mesmas cores do curto prazo; abaixo de 30 m/s fica sem cor
        cs = ax.pcolormesh(LONS, LATS, np.ma.masked_less(vel, gc.VAR["j200"]["niveis"][0]), cmap=cm, norm=nrm,
                           shading="nearest", transform=ccrs.PlateCarree(), zorder=1, alpha=.85)
        ax.streamplot(LONS, LATS, u, v, density=2.4, color="#222", linewidth=0.6, arrowsize=0.7,
                      transform=ccrs.PlateCarree(), zorder=2)
        rot = "Linhas de corrente e vento em 200 hPa (m/s)"
    desenha_regioes(ax, nomes=False)
    cb = fig.colorbar(cs, cax=barra(fig), orientation="horizontal", extend="max")
    cb.set_label(rot, fontsize=9); cb.ax.tick_params(labelsize=8)
    titulos(ax, titulo1, titulo2)
    fig.savefig(arq, pil_kwargs={"optimize": True})
    plt.close(fig)


NOMES = {"ecmwf": "ECMWF IFS 0,25°", "gfs": "GFS 0,25°", "icon": "ICON 13 km"}


def gerar_modelo(nome, ciclo, F, saida, info):
    P = produtos(F, ciclo)
    rod = f"rodada {ciclo.strftime('%d/%m %H')} UTC"
    feitos = 0
    # Análise (hora 0 da rodada)
    analise = False
    if ("msl", 0) in F and ("u", 200, 0) in F:
        sin0 = {"msl": F[("msl", 0)], "u850": F[("u", 850, 0)], "v850": F[("v", 850, 0)],
                "u200": F[("u", 200, 0)], "v200": F[("v", 200, 0)]}
        hora = f"Análise {ciclo.strftime('%d/%m/%Y %H')} UTC (hora 0)"
        mapa_sinotico(sin0, "pnmm850", f"{NOMES[nome]} · Pressão e vento em 850 hPa", hora,
                      os.path.join(saida, f"{nome}_pnmm850_an.png"))
        mapa_sinotico(sin0, "v200", f"{NOMES[nome]} · Escoamento em 200 hPa", hora,
                      os.path.join(saida, f"{nome}_v200_an.png"))
        feitos += 2; analise = True
    for k, d in enumerate(P):
        for var in ("chuva", "tmax", "tmin", "urmin", "vento"):
            if var in d:
                mapa_bahia(d[var], var, f"{NOMES[nome]} · {ESTILOS[var]['rot']}", f"{rotulo_dia(d['dia'])} · {rod}",
                           os.path.join(saida, f"{nome}_{var}_d{k}.png")); feitos += 1
        if "sin" in d:
            hora = f"{rotulo_dia(d['dia'])} 12 UTC (09h) · {rod}"
            mapa_sinotico(d["sin"], "pnmm850", f"{NOMES[nome]} · Pressão e vento em 850 hPa", hora,
                          os.path.join(saida, f"{nome}_pnmm850_d{k}.png"))
            mapa_sinotico(d["sin"], "v200", f"{NOMES[nome]} · Escoamento em 200 hPa", hora,
                          os.path.join(saida, f"{nome}_v200_d{k}.png"))
            feitos += 2
    # Chuva acumulada em 5, 10 e 15 dias (a partir das 00h do 1º dia completo)
    _, ini = passos_necessarios(ciclo)
    acum = {}
    for n in DIAS_ACUM:
        b = ini[0] + 24 * n
        if ("tpacc", b) not in F or ("tpacc", ini[0]) not in F:
            continue
        campo = np.maximum(F[("tpacc", b)] - F[("tpacc", ini[0])], 0)
        de = ciclo + dt.timedelta(hours=ini[0] - 3)                       # 00h local do 1º dia
        ate = ciclo + dt.timedelta(hours=F.get(("fim_acc", b), b) - 3)    # fim real (horário local)
        fim_txt = (ate - dt.timedelta(days=1)).strftime("%d/%m") + " 24h" if ate.hour == 0 else ate.strftime("%d/%m %Hh")
        mapa_bahia(campo, "chuvaac", f"{NOMES[nome]} · Chuva acumulada em {n} dias (mm)",
                   f"{de.strftime('%d/%m')} 00h a {fim_txt} · {rod}", os.path.join(saida, f"{nome}_chuva{n}.png"))
        acum[str(n)] = {"de": de.strftime("%Y-%m-%dT%H:00"), "ate": ate.strftime("%Y-%m-%dT%H:00")}
        feitos += 1
    info["modelos"][nome] = {"rodada": ciclo.strftime("%Y-%m-%dT%HZ"), "mapas": feitos, "analise": analise,
                             "dias": [d["dia"].isoformat() for d in P], "acumulados": acum,
                             "longo_havia": bool(F.get("longo_havia"))}
    log(f"{nome}: {feitos} mapas")
    return {"dias": {d["dia"]: {v: d[v] for v in ("chuva", "tmax") if v in d} for d in P}}


def gerar_consenso(guardados, info, saida):
    """Média, maior valor e diferença (maior − menor) entre os modelos: chuva e máxima de cada dia e chuva dos dias comuns."""
    mods = [m for m in ("ecmwf", "gfs", "icon") if m in guardados]
    if len(mods) < 2:
        return
    nomes = ", ".join(NOMES[m].split(" ")[0] for m in mods)
    datas = sorted(set.intersection(*[set(guardados[m]["dias"]) for m in mods]))
    rod = "rodadas: " + ", ".join(f"{NOMES[m].split(' ')[0]} {info['modelos'][m]['rodada'][8:10]}/{info['modelos'][m]['rodada'][5:7]} {info['modelos'][m]['rodada'][11:13]} UTC" for m in mods)
    for k, d in enumerate(datas):
        for var, med, dif in (("chuva", "mediachuva", "difchuva"), ("tmax", "mediatmax", "diftmax")):
            cs = [guardados[m]["dias"][d].get(var) for m in mods]
            if any(c is None for c in cs):
                continue
            pilha = np.stack(cs)
            mapa_bahia(np.nanmean(pilha, axis=0), med, f"Média dos modelos ({nomes}) · {ESTILOS[var]['rot']}",
                       f"{rotulo_dia(d)} · {rod}", os.path.join(saida, f"media_{var}_d{k}.png"))
            if var == "chuva":          # a média esconde o pico: mostra também o maior valor em cada ponto
                mapa_bahia(np.nanmax(pilha, axis=0), "maxchuva", f"Maior valor entre os modelos ({nomes}) · {ESTILOS[var]['rot']}",
                           f"{rotulo_dia(d)} · {rod}", os.path.join(saida, f"max_{var}_d{k}.png"))
            mapa_bahia(np.nanmax(pilha, axis=0) - np.nanmin(pilha, axis=0), dif, f"Incerteza ({nomes}) · {ESTILOS[dif]['rot']}",
                       f"{rotulo_dia(d)} · {rod}", os.path.join(saida, f"dif_{var}_d{k}.png"))
    # Chuva do período: soma só dos dias que todos os modelos têm. Até 24/12/2026 juntava os 5 dias de cada rodada, que começam em
    # datas diferentes quando um modelo está na rodada das 00 e outro na das 12 UTC.
    com = [d for d in datas if all("chuva" in guardados[m]["dias"][d] for m in mods)]
    tem5 = len(com) >= 2 and (com[-1] - com[0]).days == len(com) - 1
    if tem5:
        pilha = np.stack([np.sum([guardados[m]["dias"][d]["chuva"] for d in com], axis=0) for m in mods])
        per = f"{com[0]:%d/%m} 00h a {com[-1]:%d/%m} 24h ({len(com)} dias comuns) · {rod}"
        for est, pre, tit, campo in (("mediachuvaac", "media", f"Média dos modelos ({nomes}) · Chuva em {len(com)} dias (mm)", np.nanmean(pilha, axis=0)),
                                     ("maxchuvaac", "max", f"Maior valor entre os modelos ({nomes}) · Chuva em {len(com)} dias (mm)", np.nanmax(pilha, axis=0)),
                                     ("difchuva", "dif", f"Incerteza ({nomes}) · Chuva em {len(com)} dias: maior − menor (mm)",
                                      np.nanmax(pilha, axis=0) - np.nanmin(pilha, axis=0))):
            mapa_bahia(campo, est, tit, per, os.path.join(saida, f"{pre}_chuva5.png"))
    info["consenso"] = {"modelos": mods, "dias": [d.isoformat() for d in datas], "chuva5": tem5, "maximo": True}
    if tem5:
        info["consenso"]["periodo5"] = {"de": com[0].isoformat(), "ate": com[-1].isoformat(), "n": len(com)}
    log(f"consenso: {len(datas)} dias, modelos {mods}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--saida", default="saida")
    a = ap.parse_args()
    os.makedirs(a.saida, exist_ok=True)
    global MASCARA
    MASCARA = mascara_bahia()

    agora = dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)
    cands = ciclos_candidatos(agora)
    disp = {m: [c for c in cands if disponivel(m, c)] for m in ("ecmwf", "gfs", "icon")}
    for m, cs in disp.items():
        log(m, "rodadas disponíveis:", [c.strftime("%d/%m %HZ") for c in cs])
    comuns = [c for c in cands if all(c in disp[m] for m in disp)]
    escolha = {}
    for m in disp:
        # Desde 16/12/2026 cada modelo usa a sua rodada mais nova. Antes esperava a rodada comum aos três: quando um
        # atrasava (em geral o ICON), os outros ficavam publicados numa rodada velha. O painel casa os dias pela data.
        if disp[m]:
            escolha[m] = disp[m][0]
    info = {"gerado_em": dt.datetime.now(dt.timezone(dt.timedelta(hours=-3))).strftime("%Y-%m-%dT%H:%M-03:00"),
            "rodada_comum": comuns[0].strftime("%Y-%m-%dT%HZ") if comuns else None,
            "modelos": {}, "erros": {},
            "variaveis": {"chuva": ESTILOS["chuva"]["rot"], "tmax": ESTILOS["tmax"]["rot"], "tmin": ESTILOS["tmin"]["rot"],
                          "urmin": ESTILOS["urmin"]["rot"], "vento": ESTILOS["vento"]["rot"],
                          "pnmm850": "Pressão ao nível do mar e vento em 850 hPa (12 UTC)",
                          "v200": "Linhas de corrente e vento em 200 hPa (12 UTC)"}}

    guardados = {}
    for m, f in (("gfs", modelo_gfs), ("ecmwf", modelo_ecmwf), ("icon", modelo_icon)):
        if m not in escolha:
            info["erros"][m] = "nenhuma rodada disponível"; continue
        try:
            log(f"{m}: baixando rodada {escolha[m]:%d/%m %HZ}")
            havia = rn.longo_disponivel(m, escolha[m])     # os arquivos de 10 e 15 dias já saíram? (ver rodada_nova.sem_longo)
            F = f(escolha[m]); F["longo_havia"] = havia
            guardados[m] = gerar_modelo(m, escolha[m], F, a.saida, info)
            if m == "gfs" and ("msl", 0) in F:
                sin = {"msl": F[("msl", 0)], "u850": F[("u", 850, 0)], "v850": F[("v", 850, 0)]}
                mapa_sinotico(sin, "pnmm850", "Análise GFS · Pressão e vento em 850 hPa",
                              f"{escolha[m]:%d/%m/%Y %H} UTC (hora 0 da rodada)",
                              os.path.join(a.saida, "analise_gfs.png"))
                info["analise"] = escolha[m].strftime("%Y-%m-%dT%HZ")
            del F
        except Exception as e:
            traceback.print_exc()
            info["erros"][m] = f"{type(e).__name__}: {e}"[:300]
    try:
        gerar_consenso(guardados, info, a.saida)
    except Exception as e:  # noqa
        traceback.print_exc()
        info["erros"]["consenso"] = f"{type(e).__name__}: {e}"[:300]

    with open(os.path.join(a.saida, "info.json"), "w", encoding="utf-8") as f:
        json.dump(info, f, ensure_ascii=False, indent=1)
    log("info:", json.dumps({k: info[k] for k in ("rodada_comum", "erros")}, ensure_ascii=False))
    if not info["modelos"]:
        sys.exit("nenhum modelo gerado")


if __name__ == "__main__":
    main()
