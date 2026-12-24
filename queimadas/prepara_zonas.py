#!/usr/bin/env python3
"""Prepara queimadas/zonas.npz (rodado uma vez, no computador): quanto de cada ponto da grade das cicatrizes (quadros de ~300 m,
zoom 9) fica dentro de cada unidade de conservação e em que bioma está. O robô multiplica isso pela fração queimada do ponto.

  UCs: base do INEMA com 113 unidades federais, estaduais e municipais (a mesma do painel de focos), uc_ba.geojson
  Biomas: recorte dos biomas do IBGE usado pela plataforma do MapBiomas
uso: prepara_zonas.py uc_ba.geojson uc_ba_mapa.geojson [malha dos municípios: gera também a conferência]
"""
import json, os, re, sys, numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import gerar_queimadas as g
AQUI = os.path.dirname(os.path.abspath(__file__)); W, H, K = (g.X1 - g.X0 + 1) * 256, (g.Y1 - g.Y0 + 1) * 256, 8
UN = [("Todas as unidades de conservação", None, None), ("Unidades federais", 1, "Federal"), ("Unidades estaduais", 1, "Estadual"), ("Unidades municipais", 1, "Municipal"),
      ("Proteção integral", 2, "Proteção Integral"), ("Uso sustentável", 2, "Uso Sustentável")]


EXT = [(r"^PM (Municipal |Natural )?", "Parque Municipal "), (r"^PN ", "Parque Nacional "), (r"^PE ", "Parque Estadual "), (r"^MN Municipal ", "Monumento Natural "), (r"^MN ", "Monumento Natural "), (r"^EE ", "Estação Ecológica "),
       (r"^FN ", "Floresta Nacional "), (r"^RVS ", "Refúgio de Vida Silvestre "), (r"^RE e ", "Reserva Ecológica e "), (r"^RE ", "Reserva Extrativista "), (r"^PARQUE ", "Parque "), (r"Chapada da Diamantina", "Chapada Diamantina"), (r"Baia do Iguapé", "Baía do Iguapé"), (r"Canions", "Cânions")]


def extenso(n):
    for a, b in EXT: n = re.sub(a, b, n)
    return n


def px(lon, lat): x, y = g.tl(lon, lat); return (x - g.X0) * 256, (y - g.Y0) * 256


def cobre(geom):
    """índices e pesos (0-1) dos pontos cobertos por um polígono, com 8 x 8 subdivisões"""
    P = geom["coordinates"] if geom["type"] == "MultiPolygon" else [geom["coordinates"]]
    A = [[np.array([px(*q[:2]) for q in anel]) for anel in p] for p in P]; T = np.vstack([p[0] for p in A])
    x0, y0 = np.maximum(np.floor(T.min(0)).astype(int), 0); x1, y1 = np.minimum(np.ceil(T.max(0)).astype(int) + 1, (W, H))
    if x1 <= x0 or y1 <= y0: return np.zeros(0, "int32"), np.zeros(0, "float32")
    S = np.zeros((y1 - y0, x1 - x0), "float32")
    for p in A:   # cada parte à parte, para um furo não apagar outra parte
        im = Image.new("L", ((x1 - x0) * K, (y1 - y0) * K)); d = ImageDraw.Draw(im)
        for i, a in enumerate(p):
            if len(a) > 2: d.polygon([tuple(v) for v in (a - (x0, y0)) * K], fill=0 if i else 1)
        S += np.array(im).reshape(y1 - y0, K, x1 - x0, K).sum((1, 3)) / K / K
    y, x = np.nonzero(S); return ((y + y0) * W + x + x0).astype("int32"), np.minimum(S[y, x], 1).astype("float32")


def main():
    uc = json.load(open(sys.argv[1], encoding="utf-8"))["features"]; uc.sort(key=lambda f: f["properties"]["nome"]); ha = np.repeat(g.ha_linha()[:, None], W, 1).ravel()
    est = np.zeros(W * H, "float32")
    for f in json.load(open(os.path.join(AQUI, "..", "extremos", "municipios_ba.geojson"), encoding="utf-8"))["features"]:
        i, v = cobre(f["geometry"]); est[i] = np.minimum(1, est[i] + v)
    info, I, V, N = [], [], [], [0]
    for f in uc:
        i, v = cobre(f["geometry"]); v = np.minimum(v, est[i]); p = f["properties"]; info.append([extenso(p["nome"]), p["dominio"], p["grupo"], p["area_km2"]]); I.append(i); V.append(v); N.append(N[-1] + len(i))
        a = float((v * ha[i]).sum()) / 100; info[-1][3] = round(a, 2)
        if abs(a - p["area_km2"]) > max(1, .03 * p["area_km2"]): print("parte na Bahia:", p["nome"], round(a, 1), "km² de", p["area_km2"])
    for nome, k, val in UN:   # uniões: onde duas UCs se sobrepõem, o ponto conta uma vez
        M = np.zeros(W * H, "float32")
        for u, z in enumerate(info):
            if k is None or z[k] == val: M[I[u]] = np.maximum(M[I[u]], V[u])
        i = np.nonzero(M)[0].astype("int32"); I.append(i); V.append(M[i]); N.append(N[-1] + len(i)); info.append([nome, "", "", round(float((M[i] * ha[i]).sum()) / 100)])
    # biomas: a plataforma recorta o mapa de cobertura por bioma; o que aparece é o bioma
    L = g.quadros(os.path.join(AQUI, "..", "extremos", "municipios_ba.geojson")); B = np.zeros((H, W), "uint8"); melhor = np.zeros((H, W), "float32")
    T = [t for t in g.pla("territories?categoryId=4&page=1&pageSize=50")["territories"]]; nb = ["Caatinga", "Cerrado", "Mata Atlântica"]
    for k, n in enumerate(nb, 1):
        t = [x for x in T if x["name"].strip() == n and x["categoryId"] == 4][0]; vals = "&".join(f"pixelValue={c}" for c in (3, 6, 4, 7, 5, 49, 12, 77, 11, 84, 50, 32, 29, 15, 39, 20, 40, 62, 41, 46, 47, 35, 48, 9, 21, 23, 24, 30, 75, 91, 25, 33, 31))
        u = g.pla(f"maps/map?territoryId={t['id']}&subthemeKey=coverage_coverage-30m-droufo&legendKey=coverage-bypu14&year=2025&{vals}&propertyCode=&view3D=false&territoryCategoryId=4")["url"]
        F = g.fracao(u, L); m = F > melhor; B[m] = k; melhor[m] = F[m]; print(n, round(float((F.sum(1) * g.ha_linha()).sum()) / 100), "km² nos quadros da Bahia")
    E = est.reshape(H, W); B[E < .5] = 0; ab = [round(float((((B == k) * E).sum(1) * g.ha_linha()).sum()) / 100) for k in (1, 2, 3)]; print("biomas na Bahia (km²)", dict(zip(nb, ab)))
    np.savez_compressed(os.path.join(AQUI, "zonas.npz"), i=np.diff(np.concatenate(I).astype("int64"), prepend=0).astype("int32"), v=np.round(np.concatenate(V) * 255).astype("uint8"), n=np.array(N), bioma=B)
    json.dump({"ucs": info[:len(uc)], "unioes": info[len(uc):], "biomas": [[n, a] for n, a in zip(nb, ab)]}, open(os.path.join(AQUI, "zonas_info.json"), "w", encoding="utf-8"), ensure_ascii=False)
    print("zonas.npz", os.path.getsize(os.path.join(AQUI, "zonas.npz")) // 1024, "KB")
    g.salva(os.path.join(AQUI, "biomas.png"), B, 2)
    m = json.load(open(sys.argv[2], encoding="utf-8"))
    for x in m["features"]: x["properties"] = {"n": extenso(x["properties"]["nome"])}
    json.dump(m, open(os.path.join(AQUI, "uc_mapa.geojson"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__": main()
