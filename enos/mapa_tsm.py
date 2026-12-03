"""
Mapas de anomalia da temperatura da superfície do mar (TSM) para o painel de monitoramento oceânico do INEMA.

Fonte: NOAA OISST v2.1 (AVHRR, diário, 0,25°), arquivos finais ou preliminares da NCEI. Usa a média da anomalia
diária ("anom") dos últimos 7 dias disponíveis e gera:
  enos/tsm_global.png   mapa global
  enos/tsm_bahia.png    Atlântico Sul tropical, próximo à costa da Bahia (com os limites estaduais)
e acrescenta ao enos.json o bloco "tsm" (período, climatologia e endereços das figuras).
Requer: numpy, matplotlib, netCDF4.
"""
import datetime as dt, io, json, os, re, sys, time, urllib.request
import numpy as np
import netCDF4
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.colors import BoundaryNorm, ListedColormap

PASTA = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
URL = "https://www.ncei.noaa.gov/data/sea-surface-temperature-optimum-interpolation/v2.1/access/avhrr/"
UA = {"User-Agent": "inema-tsm/1.0 (github actions)"}
DIAS = 7
NIVEIS = [-3, -2.5, -2, -1.5, -1, -0.5, 0.5, 1, 1.5, 2, 2.5, 3]
CORES = ["#053061", "#2166ac", "#4393c3", "#6fa8d6", "#92c5de", "#d1e5f0", "#ffffff",
         "#fddbc7", "#f4a582", "#e0785f", "#d6604d", "#b2182b", "#67001f"]
MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"]


def baixa(url, binario=False, tentativas=4):
    for i in range(tentativas):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r:
                b = r.read()
                return b if binario else b.decode("utf-8", "replace")
        except Exception as e:  # noqa
            print(f"  erro em {url}: {e}", file=sys.stderr)
            time.sleep(10 * (i + 1))
    raise RuntimeError("falhou: " + url)


def arquivos():
    """Últimos DIAS arquivos diários (final quando existe, senão preliminar)."""
    hoje = dt.date.today(); achados = {}
    for k in range(0, 3):      # mês atual e até dois anteriores
        ref = dt.date(hoje.year, hoje.month, 1)
        for _ in range(k):
            ref = (ref - dt.timedelta(days=1)).replace(day=1)
        pasta = f"{ref.year}{ref.month:02d}/"
        try:
            html = baixa(URL + pasta, tentativas=1)   # pasta do mês ainda não criada: 404 na hora
        except Exception:  # noqa
            continue
        for nome in set(re.findall(r"oisst-avhrr-v02r01\.(\d{8})(_preliminary)?\.nc", html)):
            d, prel = nome
            arq = f"oisst-avhrr-v02r01.{d}{prel}.nc"
            if d not in achados or (achados[d][1] and not prel):    # prefere o final
                achados[d] = (URL + pasta + arq, bool(prel))
        if len(achados) >= DIAS:
            break
    dias = sorted(achados)[-DIAS:]
    if not dias:
        raise RuntimeError("nenhum arquivo OISST encontrado")
    return [(d, achados[d][0], achados[d][1]) for d in dias]


LTM = ("https://psl.noaa.gov/thredds/ncss/grid/Datasets/noaa.oisst.v2.highres/sst.day.mean.ltm.1991-2020.nc"
       "?var=sst&time_start=0001-{md}T00:00:00Z&time_end=0001-{md}T00:00:00Z&accept=netcdf4")


def normal_9120(d):
    """Média diária 1991–2020 do OISST (NOAA/PSL) para o dia do ano de d (AAAAMMDD); 29/02 usa 28/02."""
    md = f"{d[4:6]}-{d[6:8]}"
    if md == "02-29":
        md = "02-28"
    for i in range(5):
        try:
            b = baixa(LTM.format(md=md), binario=True, tentativas=1)
            with netCDF4.Dataset("ltm", memory=b) as nc:
                return nc.variables["sst"][0, :, :].astype("f8").filled(np.nan)
        except Exception as e:  # noqa  (o PSL responde 429 quando recebe pedidos demais)
            print(f"  normal {md}: tentativa {i + 1} falhou ({e})", file=sys.stderr)
            time.sleep(30 * (i + 1))
    return None


def le_anomalias(lista):
    """Anomalia = TSM do OISST (NCEI) − normal diária 1991–2020 (PSL). Se a normal falhar, usa a anomalia da NCEI (1971–2000)."""
    soma = None; n = None; lat = lon = None; usou_9120 = True
    for d, url, prel in lista:
        b = baixa(url, binario=True)
        with netCDF4.Dataset("memoria", memory=b) as nc:
            sst = nc.variables["sst"][0, 0, :, :].astype("f8").filled(np.nan)
            an7100 = nc.variables["anom"][0, 0, :, :].astype("f8").filled(np.nan)
            if lat is None:
                lat = nc.variables["lat"][:].astype("f8"); lon = nc.variables["lon"][:].astype("f8")
        nm = normal_9120(d) if usou_9120 else None
        if nm is None or nm.shape != sst.shape:
            if usou_9120:   # recomeça com a outra base para não misturar climatologias
                print("  normal 1991–2020 indisponível: usa a anomalia da NCEI (base 1971–2000)", file=sys.stderr)
                usou_9120 = False
                return le_anomalias_7100(lista)
        a = sst - nm
        time.sleep(3)
        ok = np.isfinite(a)
        if soma is None:
            soma = np.zeros_like(a); n = np.zeros_like(a)
        soma[ok] += a[ok]; n[ok] += 1
        print(f"  {d} {'preliminar' if prel else 'final'}")
    media = np.where(n > 0, soma / np.maximum(n, 1), np.nan)
    return lat, lon, media, "1991–2020"


def le_anomalias_7100(lista):
    soma = None; n = None; lat = lon = None
    for d, url, prel in lista:
        b = baixa(url, binario=True)
        with netCDF4.Dataset("memoria", memory=b) as nc:
            a = nc.variables["anom"][0, 0, :, :].astype("f8").filled(np.nan)
            if lat is None:
                lat = nc.variables["lat"][:].astype("f8"); lon = nc.variables["lon"][:].astype("f8")
        ok = np.isfinite(a)
        if soma is None:
            soma = np.zeros_like(a); n = np.zeros_like(a)
        soma[ok] += a[ok]; n[ok] += 1
        print(f"  {d} {'preliminar' if prel else 'final'}")
    media = np.where(n > 0, soma / np.maximum(n, 1), np.nan)
    return lat, lon, media, "1971–2000"


def data_br(d):
    return f"{int(d[6:8])} {MES[int(d[4:6]) - 1]} {d[:4]}"


def figura(lat, lon, z, ext, nome, titulo, sub, contornos=None, tam=(14, 7.2), grade=30, linhas=False):
    cmap = ListedColormap(CORES); norm = BoundaryNorm([-99] + NIVEIS + [99], cmap.N)
    lo0, lo1, la0, la1 = ext
    # longitudes de -180 a 180
    lon2 = np.where(lon > 180, lon - 360, lon); ordem = np.argsort(lon2)
    lon2 = lon2[ordem]; z2 = z[:, ordem]
    sel_lo = (lon2 >= lo0 - 1) & (lon2 <= lo1 + 1); sel_la = (lat >= la0 - 1) & (lat <= la1 + 1)
    lo = lon2[sel_lo]; la = lat[sel_la]; zz = z2[np.ix_(sel_la, sel_lo)]
    fig, ax = plt.subplots(figsize=tam, dpi=110)
    ax.set_facecolor("#cfd4da")    # continente (sem dado de TSM)
    ax.pcolormesh(lo, la, np.ma.masked_invalid(zz), cmap=cmap, norm=norm, shading="nearest", rasterized=True)
    terra = np.isnan(zz).astype(float)
    ax.contour(lo, la, terra, levels=[0.5], colors="#5b6773", linewidths=0.6)
    if linhas:
        cs = ax.contour(lo, la, np.ma.masked_invalid(zz), levels=[-2, -1.5, -1, -0.5, 0.5, 1, 1.5, 2], colors="#33383d", linewidths=0.5)
        ax.clabel(cs, fmt=lambda v: f"{v:+.1f}".replace(".", ","), fontsize=8)
    for c in contornos or []:
        for anel in c["aneis"]:
            a = np.array(anel, dtype="f8")
            corte = c.get("corte")   # não desenha os trechos sobre as bordas retas do recorte dos estados vizinhos
            if corte:
                x0, y0, x1, y1 = corte; e = 1e-3
                borda = lambda p, q: (abs(p[0] - q[0]) < e and (abs(p[0] - x0) < e or abs(p[0] - x1) < e)) or (abs(p[1] - q[1]) < e and (abs(p[1] - y0) < e or abs(p[1] - y1) < e))
                pts = [a[0]]
                for k in range(1, len(a)):
                    if borda(a[k - 1], a[k]):
                        pts.append([np.nan, np.nan])
                    pts.append(a[k])
                a = np.array(pts)
            ax.plot(a[:, 0], a[:, 1], color=c["cor"], lw=c["lw"])
    ax.set_xlim(lo0, lo1); ax.set_ylim(la0, la1); ax.set_aspect("equal")
    xt = np.arange(np.ceil(lo0 / grade) * grade, lo1 + 0.1, grade); yt = np.arange(np.ceil(la0 / grade) * grade, la1 + 0.1, grade)
    ax.set_xticks(xt); ax.set_yticks(yt)
    ax.set_xticklabels([f"{abs(v):g}°{'O' if v < 0 else 'L' if v > 0 else ''}" for v in xt], fontsize=9)
    ax.set_yticklabels([f"{abs(v):g}°{'S' if v < 0 else 'N' if v > 0 else ''}" for v in yt], fontsize=9)
    ax.grid(color="#ffffff", lw=0.4, alpha=0.6)
    ax.set_title(titulo, fontsize=14, fontweight="bold", loc="left", color="#0b4f8a", pad=26)
    ax.text(0, 1.012, sub, transform=ax.transAxes, fontsize=9.5, color="#5b6773", va="bottom")
    sm = plt.cm.ScalarMappable(cmap=cmap, norm=norm)
    cb = fig.colorbar(sm, ax=ax, orientation="horizontal", fraction=0.045, pad=0.07, aspect=45,
                      boundaries=[-3.5] + NIVEIS + [3.5], ticks=NIVEIS, extend="neither")
    cb.ax.set_xticklabels([f"{v:+g}".replace(".", ",") for v in NIVEIS], fontsize=9)
    cb.set_label("Anomalia da TSM (°C)", fontsize=10)
    fig.text(0.99, 0.01, "Fonte: NOAA OISST v2.1 · INEMA/Meteorologia", ha="right", fontsize=8, color="#5b6773")
    buf = io.BytesIO(); fig.savefig(buf, format="png", bbox_inches="tight", dpi=110); plt.close(fig)
    with open(os.path.join(PASTA, "enos", nome), "wb") as f:
        f.write(buf.getvalue())
    print(f"  {nome}: {len(buf.getvalue()) // 1024} KB")


def contornos_bahia():
    out = []
    try:
        base = json.load(open(os.path.join(PASTA, "secas", "base_mapa.json"), encoding="utf-8"))
        out.append({"aneis": [a for u in base["uf"] for a in u["g"]], "cor": "#7a838c", "lw": 0.5, "corte": (-49.0, -21.0, -34.5, -6.5)})
    except Exception as e:  # noqa
        print("  sem estados vizinhos:", e, file=sys.stderr)
    try:
        lim = json.load(open(os.path.join(PASTA, "estacoes", "camadas", "limite.json"), encoding="utf-8"))
        out.append({"aneis": [a for f in lim["f"] for a in f["g"]], "cor": "#111111", "lw": 1.3})
    except Exception as e:  # noqa
        print("  sem limite da Bahia:", e, file=sys.stderr)
    return out


def main():
    lista = arquivos()
    d0, d1 = lista[0][0], lista[-1][0]
    print(f"OISST: {len(lista)} dias, {d0} a {d1}")
    lat, lon, z, clim = le_anomalias(lista)
    per = f"média de {data_br(d0)} a {data_br(d1)}" + (" (dados preliminares)" if any(p for _, _, p in lista) else "")
    base = f" · anomalia em relação a {clim}" if clim else ""
    figura(lat, lon, z, (-180, 180, -70, 75), "tsm_global.png", "Anomalia da temperatura da superfície do mar — global",
           per + base, tam=(15, 7.4), grade=60)
    figura(lat, lon, z, (-52, -20, -28, 2), "tsm_bahia.png", "Anomalia da TSM — Atlântico próximo à costa da Bahia",
           per + base, contornos=contornos_bahia(), tam=(10, 9.4), grade=5, linhas=True)
    destino = os.path.join(PASTA, "enos.json")
    doc = json.load(open(destino, encoding="utf-8"))
    doc["tsm"] = {"ini": f"{d0[:4]}-{d0[4:6]}-{d0[6:]}", "fim": f"{d1[:4]}-{d1[4:6]}-{d1[6:]}", "dias": len(lista),
                  "preliminar": any(p for _, _, p in lista), "climatologia": clim,
                  "global": "enos/tsm_global.png", "bahia": "enos/tsm_bahia.png"}
    with open(destino + ".tmp", "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(destino + ".tmp", destino)
    print("OK: enos.json com o bloco tsm")


if __name__ == "__main__":
    main()
