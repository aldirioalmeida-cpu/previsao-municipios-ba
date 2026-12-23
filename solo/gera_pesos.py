"""Pesos da média por município na grade de 0,25° do GRACE (solo/pesos.json). Roda uma vez, fora do GitHub (precisa do shapely).
Uso: python solo/gera_pesos.py    Lê comum/municipios.json; para cada município, as células que ele toca e a área de cada pedaço."""
import json
import math
import os
from shapely.geometry import Polygon, box
from shapely.ops import unary_union

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
c = json.load(open(os.path.join(RAIZ, "comum", "municipios.json"), encoding="utf-8"))
nomes, reg, area, pesos = [], [], [], []
for m in c["f"]:
    g = unary_union([Polygon(a).buffer(0) for a in m["g"] if len(a) >= 4])
    x0, y0, x1, y1 = g.bounds
    out = []
    # índices na grade global: linha = (lat + 59,875) / 0,25; coluna = (lon + 179,875) / 0,25
    for i in range(int((y0 + 60) // .25), int((y1 + 60) // .25) + 1):
        for j in range(int((x0 + 180) // .25), int((x1 + 180) // .25) + 1):
            la, lo = -60 + i * .25, -180 + j * .25
            a = g.intersection(box(lo, la, lo + .25, la + .25)).area * math.cos(math.radians(la + .125))
            if a > 1e-6:
                out.append([i, j, round(a * 1e4, 2)])
    nomes.append(m["n"]); reg.append(m.get("reg")); area.append(round(sum(x[2] for x in out), 1)); pesos.append(out)
json.dump({"mun": nomes, "reg": reg, "area": area, "cel": pesos}, open(os.path.join(RAIZ, "solo", "pesos.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(len(nomes), "municípios;", sum(map(len, pesos)), "pedaços")
