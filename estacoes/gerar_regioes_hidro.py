# Gera estacoes/camadas/regioes_hidro.json: Bacia do Rio São Francisco e Bacias do Atlântico, Trecho Leste,
# na parte baiana, juntando as RPGA (rpga.json) e recortando pelo limite da Bahia (limite.json).
# As RPGA não compartilham vértices; por isso a união é feita numa grade de 0,01° (~1 km),
# com fechamento morfológico para tirar as frestas entre RPGA vizinhas, e o contorno é simplificado.
# Uso: py -I -B estacoes/gerar_regioes_hidro.py <pasta das camadas>
import json, sys, os
import numpy as np
sys.setrecursionlimit(100000)

PASTA = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), "camadas")
SF = ["Verde Grande", "Carinhanha", "Carnaíba de Dentro", "Paramirim e Santo Onofre", "Verde e Jacaré", "Riacho do Tará",
      "Salitre", "Lago de Sobradinho", "Macururé e Curaçá", "Corrente e Riachos", "Rio Grande"]
P = 0.01
LO0, LO1, LA0, LA1 = -46.8, -37.2, -18.6, -8.3
NX, NY = int(round((LO1 - LO0) / P)), int(round((LA1 - LA0) / P))
xs = LO0 + (np.arange(NX) + .5) * P

def le(n):
    with open(os.path.join(PASTA, n + ".json"), encoding="utf-8") as f: return json.load(f)

def rasteriza(aneis):
    """máscara (NY, NX) par-ímpar dos anéis, pelo centro das células"""
    m = np.zeros((NY, NX), bool)
    for j in range(NY):
        y = LA0 + (j + .5) * P
        cr = []
        for a in aneis:
            n = len(a)
            for i in range(n):
                x1, y1 = a[i]; x2, y2 = a[(i + 1) % n]
                if (y1 > y) != (y2 > y): cr.append(x1 + (y - y1) * (x2 - x1) / (y2 - y1))
        if not cr: continue
        cr.sort()
        lin = np.zeros(NX, bool)
        for k in range(0, len(cr) - 1, 2):
            lin |= (xs >= cr[k]) & (xs < cr[k + 1])
        m[j] = lin
    return m

def dilata(m, r):
    o = m.copy()
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            if dx * dx + dy * dy > r * r: continue
            o |= np.roll(np.roll(m, dy, 0), dx, 1)
    return o
def erode(m, r): return ~dilata(~m, r)

def tira_pequenos(m, minimo):
    """remove pedaços (4-vizinhança) menores que 'minimo' células"""
    vis = np.zeros_like(m); out = m.copy()
    for j0, i0 in zip(*np.nonzero(m)):
        if vis[j0, i0]: continue
        pilha = [(j0, i0)]; vis[j0, i0] = True; comp = []
        while pilha:
            j, i = pilha.pop(); comp.append((j, i))
            for dj, di in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                a, b = j + dj, i + di
                if 0 <= a < NY and 0 <= b < NX and m[a, b] and not vis[a, b]: vis[a, b] = True; pilha.append((a, b))
        if len(comp) < minimo:
            for j, i in comp: out[j, i] = False
    return out

def contorno(m):
    """anéis do contorno das células marcadas (vértices nos cantos da grade)"""
    pad = np.pad(m, 1)
    ar = {}
    def add(a, b): ar.setdefault(a, []).append(b)
    J, I = np.nonzero(m)
    for j, i in zip(J, I):
        pj, pi = j + 1, i + 1
        if not pad[pj - 1, pi]: add((i, j), (i + 1, j))          # embaixo (sul)
        if not pad[pj, pi + 1]: add((i + 1, j), (i + 1, j + 1))  # leste
        if not pad[pj + 1, pi]: add((i + 1, j + 1), (i, j + 1))  # norte
        if not pad[pj, pi - 1]: add((i, j + 1), (i, j))          # oeste
    aneis = []
    while ar:
        ini = next(iter(ar)); anel = [ini]; p = ini
        while True:
            nx = ar[p].pop()
            if not ar[p]: del ar[p]
            if nx == ini: break
            anel.append(nx); p = nx
            if p not in ar: break
        aneis.append(anel)
    return aneis

def dp(pts, tol):
    if len(pts) < 3: return pts
    a, b = np.array(pts[0]), np.array(pts[-1]); d = b - a; L = np.hypot(*d)
    arr = np.array(pts)
    v = arr - a
    dist = np.abs(d[0] * v[:, 1] - d[1] * v[:, 0]) / L if L else np.hypot(v[:, 0], v[:, 1])
    k = int(np.argmax(dist))
    if dist[k] > tol: return dp(pts[:k + 1], tol)[:-1] + dp(pts[k:], tol)
    return [pts[0], pts[-1]]

def anel_geo(anel, tol=1.2):
    # simplifica em unidades de célula (1,2 célula ≈ 1,3 km); anel fechado: divide em duas metades
    h = len(anel) // 2
    s = dp(anel[:h + 1], tol)[:-1] + dp(anel[h:] + [anel[0]], tol)[:-1]
    return [[round(LO0 + i * P, 4), round(LA0 + j * P, 4)] for i, j in s]

rp = le("rpga"); lim = le("limite")
ba = rasteriza([a for f in lim["f"] for a in f["g"]])
eh_sf = lambda n: any(k in n for k in SF)
nomes_sf = [f["n"] for f in rp["f"] if eh_sf(f["n"])]
assert len(nomes_sf) == 11, nomes_sf
sf = np.zeros((NY, NX), bool)
for f in rp["f"]:
    if eh_sf(f["n"]): sf |= rasteriza(f["g"])
sf = erode(dilata(sf, 3), 3) & ba
sf = tira_pequenos(sf, 400)
al = tira_pequenos(ba & ~sf, 400)
sf = ba & ~al          # sem frestas entre as duas
sf = tira_pequenos(sf, 400)

saida = {"nome": "Regiões hidrográficas na Bahia (Bacia do Rio São Francisco e Bacias do Atlântico, Trecho Leste), a partir das RPGA",
         "f": []}
for nome, m in (("Bacia do Rio São Francisco", sf), ("Bacias do Atlântico, Trecho Leste", al)):
    an = [anel_geo(a) for a in contorno(m) if len(a) > 40]
    saida["f"].append({"n": nome, "g": [a for a in an if len(a) >= 4]})
    print(nome, "células", int(m.sum()), "anéis", len(saida["f"][-1]["g"]), "vértices", sum(len(a) for a in saida["f"][-1]["g"]))
print("RPGA no São Francisco:", "; ".join(nomes_sf))
with open(os.path.join(PASTA, "regioes_hidro.json"), "w", encoding="utf-8") as f:
    json.dump(saida, f, ensure_ascii=False, separators=(",", ":"))
