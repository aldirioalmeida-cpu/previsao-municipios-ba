#!/usr/bin/env python3
"""Área queimada na Bahia (dados do MapBiomas, licença CC-BY).

Duas fontes, que NÃO se somam nem se emendam numa série só (satélites e métodos diferentes):
  1. MapBiomas Monitor do Fogo  — Sentinel-2, 10 m, mês a mês desde 2019; o mês sai no mês seguinte.
     API pública: https://plataforma.monitorfogo.mapbiomas.org/api/docs/
  2. MapBiomas Fogo, Coleção 5.1 — Landsat, 30 m, ano a ano de 1985 a 2025, com a classe de cobertura.
     Planilha oficial (estatísticas) e mapas da plataforma: https://plataforma.brasil.mapbiomas.org/

Saídas (pasta queimadas/, ramo dados-queimadas):
  mensal.json      série mensal do estado e dos 417 municípios (ha) e uso do solo atingido (estado por mês; município por ano)
  historico.json   total anual 1985-2025 do estado e dos municípios e, no estado, por grupo de cobertura
  historico_uso.json  o mesmo por grupo de cobertura em cada município (só carregado quando alguém pede)
  zonas.json       área queimada por unidade de conservação (113, base do INEMA) e por bioma, por mês (Monitor) e por ano (5.1):
                   o MapBiomas não publica esse recorte por mês; o robô mede nas próprias imagens (zonas.npz, de prepara_zonas.py)
  mapas/m2026.png  cicatrizes do Monitor no ano: vermelho = último mês em que queimou (1-12); verde e azul = todos os meses, em bits (jan-ago; set-dez)
  mapas/a1985.png  cicatrizes da Coleção 5.1 no ano (0/1)
  mapas/freq.png   número de anos com fogo entre 1985 e 2025; mapas/mapas.json: limites e resumo

uso: gerar_queimadas.py --saida queimadas [--mensal] [--historico col5_estat.zip] [--mapas-anuais] [--mapas-mensais todos|novos]
Código de saída 3: nenhum mês novo publicado pelo MapBiomas.
"""
import argparse, collections, datetime, io, json, math, os, re, sys, time, unicodedata, urllib.error, urllib.request, zipfile
from concurrent.futures import ThreadPoolExecutor

MON = "https://plataforma.monitorfogo.mapbiomas.org/api/"
PLA = "https://prd.plataforma.mapbiomas.org/api/v1/brazil/"
UA = {"User-Agent": "Mozilla/5.0 (painel publico de area queimada)"}
ZOOM, OESTE, LESTE, NORTE, SUL = 9, -46.65, -37.3, -8.5, -18.36
# grupos de cobertura (classes da Coleção 11): nomes curtos para o público
GRUPOS = [("flo", "Floresta", (3, 5, 6, 49)), ("sav", "Savana e caatinga arbórea", (4, 7)),
          ("cam", "Campo e vegetação baixa", (10, 11, 12, 13, 29, 32, 50, 77, 84)),
          ("pas", "Pastagem", (15,)), ("mos", "Lavoura e pasto misturados", (21,)),
          ("agr", "Agricultura", (18, 19, 20, 35, 36, 39, 40, 41, 46, 47, 48, 62)), ("sil", "Silvicultura", (9,)),
          ("out", "Outras áreas", ())]
G_DE = {c: k for k, _, cs in GRUPOS for c in cs}


def grupo(c): return G_DE.get(int(c), "out")


def baixa(u, h=None, tent=5):
    err = None
    for k in range(tent):
        try:
            return urllib.request.urlopen(urllib.request.Request(u, headers={**UA, **(h or {})}), timeout=90).read()
        except urllib.error.HTTPError as e:
            err = e
            if e.code in (400, 404): break
        except Exception as e: err = e
        time.sleep(2 + 5 * k)
    raise RuntimeError(f"{re.sub('[?].*', '', u)}: {err}")


def mon(u): return json.loads(baixa(MON + u))
def pla(u): return json.loads(baixa(PLA + u, {"Accept": "application/json", "tenant-id": "mapbiomas"}))


def le(p):
    try:
        with open(p, encoding="utf-8") as f: return json.load(f)
    except Exception: return None


def grava(p, d, mudo=False):
    os.makedirs(os.path.dirname(p) or ".", exist_ok=True)
    with open(p, "w", encoding="utf-8") as f: json.dump(d, f, ensure_ascii=False, separators=(",", ":"))
    print("gravado", p, os.path.getsize(p) // 1024, "KB")


def agora(): return datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


# ---------- estatísticas ----------
def meses_publicados():
    anos = [int(a) for a in mon("statistics/years")]
    return [f"{a}-{int(m):02d}" for a in sorted(anos) for m in sorted(mon(f"statistics/{a}/months"))]


def uso(tipo, cod, a, m1, m2):
    s = collections.Counter()
    for x in mon(f"statistics/land-cover/{tipo}/{cod}/city?level=3&year={a}&monthStart={m1}&monthEnd={m2}"): s[grupo(x["id"])] += x["areaHa"] or 0
    return {k: round(v, 1) for k, v in s.items() if v >= .05}


def chave(n):
    n = re.sub(r"[^a-z]", "", unicodedata.normalize("NFD", n).encode("ascii", "ignore").decode().lower())
    return {"ibirapoa": "ibirapua", "lafayettecoutinho": "lafaietecoutinho"}.get(n, n)


def cadastro(L):
    """nome (o do painel) e área (km², IBGE) de cada município, pelo nome"""
    raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
    m = {chave(x[0]): (x[0], x[6]) for x in le(os.path.join(raiz, "perguntas", "mun.json"))["mun"]}
    falta = [x["name"] for x in L if chave(x["name"]) not in m]
    if falta: raise SystemExit(f"municípios sem par no cadastro: {falta}")
    return {str(x["code"]): m[chave(x["name"])][0] for x in L}, {str(x["code"]): m[chave(x["name"])][1] for x in L}


def mensal(saida):
    p = os.path.join(saida, "mensal.json"); ant = le(p) or {}
    M = meses_publicados(); cont = [f"{a}-{m:02d}" for a in range(int(M[0][:4]), int(M[-1][:4]) + 1) for m in range(1, 13)]
    cont = [x for x in cont if M[0] <= x <= M[-1]]
    if cont != M: raise SystemExit(f"meses com falha na lista do MapBiomas: {sorted(set(cont) - set(M))}")
    novo = ant.get("meses", [None])[-1] != M[-1]
    LM = mon(f"statistics/ranking/state/29/city/raw?year={M[-1][:4]}&monthStart={int(M[-1][5:])}&monthEnd={int(M[-1][5:])}"); cods = sorted(x["code"] for x in LM)
    if len(cods) != 417: raise SystemExit(f"esperava 417 municípios e vieram {len(cods)}")
    nomes, areas = cadastro(LM)
    def serie(t, c):
        d = {f"{x['year']}-{x['month']:02d}": x["areaHa"] for x in mon(f"statistics/time-series/{t}/{c}/city?monthStart=1&monthEnd=12")["monthly"]}
        return [round(d.get(m) or 0, 1) for m in M]
    est = serie("state", 29)
    with ThreadPoolExecutor(4) as ex: S = dict(zip(cods, ex.map(lambda c: serie("city", c), cods)))
    # proteção: a API já respondeu "certo" com tudo zerado? Nenhum ano completo da Bahia queima tão pouco, e mês antigo não despenca
    for a in sorted({m[:4] for m in M}):
        t = sum(v for v, m in zip(est, M) if m[:4] == a)
        if sum(m[:4] == a for m in M) == 12 and t < 50000: raise SystemExit(f"{a}: só {t:.0f} ha no estado; a resposta da API parece vazia")
    for m, v in zip(ant.get("meses") or [], ant.get("estado") or []):
        if v > 2000 and (m not in M or est[M.index(m)] < .5 * v): raise SystemExit(f"{m}: caiu de {v:.0f} ha para {est[M.index(m)] if m in M else 0:.0f} ha; confira antes de publicar")
    # conferência: a soma dos municípios tem de ser o total do estado em cada mês (tolerância: 0,5% ou 30 ha de arredondamento)
    for i, m in enumerate(M):
        s = sum(v[i] for v in S.values())
        if abs(s - est[i]) > max(30, est[i] * .005): raise SystemExit(f"{m}: soma dos municípios {s:.0f} ha x estado {est[i]:.0f} ha")
    ue = dict(ant.get("uso_mes") or {}); um = dict(ant.get("uso_ano") or {}); ant_m = set(ant.get("meses") or [])
    # os meses do ano corrente e do anterior são refeitos: o MapBiomas pode revisar
    rev = str(int(M[-1][:4]) - 1)
    for m in M:
        if m not in ue or m[:4] >= rev: ue[m] = uso("state", 29, m[:4], int(m[5:]), int(m[5:]))
    for a in sorted({m[:4] for m in M}):
        if a in um and a < rev and a in {x[:4] for x in ant_m}: continue
        ult = max(int(m[5:]) for m in M if m[:4] == a); alvo = [c for c in cods if any(v > 0 for v, m in zip(S[c], M) if m[:4] == a)]
        with ThreadPoolExecutor(4) as ex: um[a] = {str(c): r for c, r in zip(alvo, ex.map(lambda c: uso("city", c, a, 1, ult), alvo)) if r}
        print("uso", a, len(um[a]), "municípios")
    d = {"fonte": "MapBiomas Monitor do Fogo", "meses": M, "estado": est, "mun": {str(c): v for c, v in S.items()}, "nomes": nomes, "area": areas,
         "grupos": {k: n for k, n, _ in GRUPOS}, "uso_mes": ue, "uso_ano": um, "dado_ate": M[-1]}
    igual = {k: v for k, v in ant.items() if k != "gerado_em"} == d
    d["gerado_em"] = ant.get("gerado_em") if igual else agora()
    grava(p, d); print("último mês", M[-1], "| novo" if novo else "| sem mês novo", "| dados iguais" if igual else "| dados mudaram")
    return M, novo or not igual


def historico(saida, arq):
    import openpyxl
    z = zipfile.ZipFile(arq); nome = lambda t: next(n for n in z.namelist() if n.endswith(f"-{t}.xlsm"))
    def linhas(t):
        it = openpyxl.load_workbook(io.BytesIO(z.read(nome(t))), read_only=True, data_only=True, keep_links=False)["ANNUAL_FIRE_BY_COVERAGE"].iter_rows(values_only=True)
        cab = next(it); ia = [(i, int(str(c)[1:])) for i, c in enumerate(cab) if re.fullmatch(r"y\d{4}", str(c or ""))]; ig, ic = cab.index("GEOCODE"), cab.index("CLASS_ID")
        for r in it:
            if r[ig] is not None and str(r[ig]).startswith("29"): yield str(r[ig]), int(r[ic]), [float(r[i] or 0) for i, _ in ia], [a for _, a in ia]
    est, mun, anos = {}, collections.defaultdict(dict), None
    for g, c, v, anos in linhas("STATES"):
        k = grupo(c); est[k] = [a + b for a, b in zip(est.get(k, [0] * len(v)), v)]
    for g, c, v, _ in linhas("MUNICIPALITIES"):
        k = grupo(c); mun[g][k] = [a + b for a, b in zip(mun[g].get(k, [0] * len(v)), v)]
    tot = [sum(v[i] for v in est.values()) for i in range(len(anos))]; tm = {g: [sum(v[i] for v in d.values()) for i in range(len(anos))] for g, d in mun.items()}
    for i, a in enumerate(anos):
        if abs(sum(v[i] for v in tm.values()) - tot[i]) > max(5, tot[i] * .002): raise SystemExit(f"{a}: municípios e estado não batem")
    r1 = lambda v: [round(x, 1) for x in v]
    grava(os.path.join(saida, "historico.json"), {"fonte": "MapBiomas Fogo, Coleção 5.1", "anos": anos, "grupos": {k: n for k, n, _ in GRUPOS}, "estado": r1(tot),
          "estado_uso": {k: r1(est[k]) for k, _, _ in GRUPOS if k in est}, "mun": {g: r1(v) for g, v in sorted(tm.items())}, "gerado_em": agora()})
    grava(os.path.join(saida, "historico_uso.json"), {"anos": anos, "mun": {g: {k: [round(x) for x in v] for k, v in d.items() if max(v) >= .5} for g, d in sorted(mun.items())}})


# ---------- mapas das cicatrizes ----------
def tl(lon, lat):
    n = 2 ** ZOOM; return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n


X0, Y0 = (int(v) for v in tl(OESTE, NORTE)); X1, Y1 = (int(v) for v in tl(LESTE, SUL))


def limites():
    n = 2 ** ZOOM; lon = lambda x: x / n * 360 - 180; lat = lambda y: math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / n))))
    return [[lat(Y1 + 1), lon(X0)], [lat(Y0), lon(X1 + 1)]]


def quadros(malha):
    """só os quadros que tocam a Bahia (vértices da malha dos municípios e o que fica entre eles, com folga de 1 quadro)"""
    if not malha or not os.path.exists(malha): return [(x, y) for x in range(X0, X1 + 1) for y in range(Y0, Y1 + 1)]
    S = set()
    def anda(c):
        if isinstance(c[0], (int, float)): a, b = tl(c[0], c[1]); S.add((int(a), int(b)))
        else:
            for q in c: anda(q)
    for f in json.load(open(malha, encoding="utf-8"))["features"]: anda(f["geometry"]["coordinates"])
    return sorted(q for q in S if X0 <= q[0] <= X1 and Y0 <= q[1] <= Y1)


def fracao(url, L):
    """fração queimada de cada pixel (0-1): os quadros da plataforma trazem isso na transparência"""
    import numpy as np
    from PIL import Image
    A = np.zeros(((Y1 - Y0 + 1) * 256, (X1 - X0 + 1) * 256), "uint8")
    def um(t): return np.array(Image.open(io.BytesIO(baixa(url.replace("{z}", str(ZOOM)).replace("{x}", str(t[0])).replace("{y}", str(t[1]))))).convert("RGBA"))[:, :, 3]
    with ThreadPoolExecutor(12) as ex:
        for (x, y), a in zip(L, ex.map(um, L)): A[(y - Y0) * 256:(y - Y0 + 1) * 256, (x - X0) * 256:(x - X0 + 1) * 256] = a
    return A.astype("float32") / 255


def ha_linha():
    import numpy as np
    n = 256 * 2 ** ZOOM; y = (Y0 * 256 + np.arange((Y1 - Y0 + 1) * 256) + .5) / n
    return (40075016.7 / n * np.cos(np.arctan(np.sinh(math.pi * (1 - 2 * y))))) ** 2 / 1e4


def binariza(F, ha):
    """marca os pixels mais queimados até completar a área real: o desenho não aumenta nem diminui a área total"""
    import numpy as np
    alvo = float((F.sum(1) * ha).sum())
    if alvo <= 0: return F > 0, 0
    melhor = min((abs(float(((F >= c).sum(1) * ha).sum()) - alvo), c) for c in [i / 50 for i in range(1, 50)])[1]
    return F >= melhor, alvo


def salva_mes(p, A):
    """A = 12 bits, um por mês: vermelho = último mês, verde = janeiro a agosto, azul = setembro a dezembro"""
    import numpy as np
    from PIL import Image
    os.makedirs(os.path.dirname(p), exist_ok=True); u = np.zeros(A.shape, "uint8")
    for k in range(12): u[(A >> k) & 1 == 1] = k + 1
    Image.fromarray(np.dstack([u, (A & 255).astype("uint8"), (A >> 8).astype("uint8"), np.where(A > 0, 255, 0).astype("uint8")]), "RGBA").save(p, "PNG", optimize=True)
    print(os.path.basename(p), os.path.getsize(p) // 1024, "KB", flush=True)


def le_mes(p):
    import numpy as np
    from PIL import Image
    a = np.array(Image.open(p).convert("RGBA")).astype("uint16"); return a[:, :, 1] | (a[:, :, 2] << 8)


def salva(p, A, bits):
    import numpy as np
    from PIL import Image
    os.makedirs(os.path.dirname(p), exist_ok=True); im = Image.fromarray(A.astype("uint8"), "P"); im.putpalette([0, 0, 0] + [c for i in range(1, 256) for c in (i, 60, 20)])   # o vermelho guarda o valor: o painel lê e pinta
    im.save(p, "PNG", optimize=True, bits=bits, transparency=0)
    print(os.path.basename(p), os.path.getsize(p) // 1024, "KB", flush=True)


def confere(tag, medido, oficial):
    d = abs(medido - oficial)
    if d > max(3000, .1 * oficial): raise SystemExit(f"{tag}: o mapa dá {medido:.0f} ha e a estatística, {oficial:.0f} ha; não publico")
    if d > max(400, .04 * oficial): print(f"::warning::{tag}: mapa {medido:.0f} ha x estatística {oficial:.0f} ha")
    return round(medido)


class Zonas:
    """soma da área queimada em cada UC, união de UCs e bioma, a partir da fração queimada de cada ponto"""
    def __init__(self, saida):
        import numpy as np
        aqui = os.path.dirname(os.path.abspath(__file__)); z = np.load(os.path.join(aqui, "zonas.npz")); self.i, self.v, self.n, self.b = np.cumsum(z["i"].astype("int64")), z["v"] / 255, z["n"], z["bioma"]
        self.p = os.path.join(saida, "zonas.json"); self.info = le(os.path.join(aqui, "zonas_info.json")); self.d = le(self.p) or {}; self.d.update(self.info); self.ha = ha_linha()
        for k in ("mensal", "anual"): self.d.setdefault(k, {})

    def mede(self, F, tipo, tag, oficial):
        import numpy as np
        # a soma da imagem difere menos de 1% do total oficial; o fator leva os recortes ao mesmo total
        bruto = float((F.sum(1) * self.ha).sum()); fat = oficial / bruto if bruto > 0 and oficial > 0 and abs(oficial / bruto - 1) < .1 else 1
        A = F * (self.ha[:, None] * fat).astype("float32"); x = A.ravel()[self.i] * self.v; s = np.add.reduceat(np.append(x, 0), self.n[:-1]); s[np.diff(self.n) == 0] = 0
        self.d[tipo][tag] = [[round(float(q), 1) for q in s], [round(float(A[self.b == k].sum()), 1) for k in (1, 2, 3)]]

    def grava(self):
        for k in ("mensal", "anual"): self.d[k] = dict(sorted(self.d[k].items()))
        grava(self.p, self.d)


def mapas_mensais(saida, malha, quais):
    import numpy as np
    d = le(os.path.join(saida, "mensal.json")); L = quadros(malha); ha = ha_linha(); pj = os.path.join(saida, "mapas", "mapas.json")
    J = le(pj) or {}; Z = Zonas(saida); M, E = d["meses"], d["estado"]; ofi = dict(J.get("oficial") or {}); feitos = dict(J.get("mensal") or {}) if J.get("formato") == 2 else {}
    # refaz: mês novo, mês cujo total o MapBiomas revisou e os dois últimos (ou todos, a pedido)
    falta = lambda m, v: quais == "todos" or m not in feitos or m not in Z.d["mensal"] or m in M[-2:] or abs((ofi.get(m) if ofi.get(m) is not None else -1e9) - v) > max(1, .001 * v)
    for a in sorted({m[:4] for m in M}):
        p = os.path.join(saida, "mapas", f"m{a}.png"); alvo = [m for m, v in zip(M, E) if m[:4] == a and (falta(m, v) or not os.path.exists(p))]
        if not alvo: continue
        A = le_mes(p) if os.path.exists(p) and J.get("formato") == 2 else np.zeros(((Y1 - Y0 + 1) * 256, (X1 - X0 + 1) * 256), "uint16")
        for m in alvo:
            k = int(m[5:]); of = E[M.index(m)]; u = mon(f"maps/fire/monthly?year={a}&monthStart={k}&monthEnd={k}&territoryType=state&territoryCode=29")["url"]
            F = fracao(u, L); B, area = binariza(F, ha); feitos[m] = confere(m, area, of); Z.mede(F, "mensal", m, of); ofi[m] = of
            bit = np.uint16(1 << (k - 1)); A = np.where(B, A | bit, A & np.uint16(4095 ^ int(bit)))
        salva_mes(p, A); J.update(formato=2, limites=limites(), mensal=dict(sorted(feitos.items())), oficial=dict(sorted(ofi.items()))); grava(pj, J); Z.grava()


def mapas_anuais(saida, malha):
    import numpy as np
    from PIL import Image
    h = le(os.path.join(saida, "historico.json")); L = quadros(malha); ha = ha_linha(); pj = os.path.join(saida, "mapas", "mapas.json"); J = le(pj) or {}; Z = Zonas(saida); feitos = {k: v for k, v in (J.get("anual") or {}).items() if k in Z.d["anual"]}
    if all(str(a) in feitos and os.path.exists(os.path.join(saida, "mapas", f"a{a}.png")) for a in h["anos"]) and os.path.exists(os.path.join(saida, "mapas", "freq.png")):
        print("mapas anuais: nada a fazer"); return   # a atualização do mês não depende da plataforma da Coleção 5.1
    est = [t for t in pla("territories?search=Bahia&page=1&pageSize=1000")["territories"] if t["name"].strip() == "Bahia"]
    if not est: raise SystemExit("território da Bahia não encontrado na plataforma")
    T = est[0]; print("território", T)
    for a in h["anos"]:
        p = os.path.join(saida, "mapas", f"a{a}.png")
        if str(a) in feitos and os.path.exists(p): continue
        u = pla(f"maps/map?territoryId={T['id']}&subthemeKey=fogo-copia-1h7mac_annual-t5v51p&legendKey=total-burned-2yo2gt&year={a}&pixelValue=1&propertyCode=&view3D=false&territoryCategoryId={T['categoryId']}&preserveRareClass=true")["url"]
        F = fracao(u, L); Z.mede(F, "anual", str(a), h["estado"][h["anos"].index(a)]); B, area = binariza(F, ha); feitos[str(a)] = confere(str(a), area, h["estado"][h["anos"].index(a)]); salva(p, B, 1)
        J.update(limites=limites(), anual=dict(sorted(feitos.items()))); grava(pj, J); Z.grava()
    F = sum(np.array(Image.open(os.path.join(saida, "mapas", f"a{a}.png")).convert("P")).astype("uint8") for a in h["anos"]); salva(os.path.join(saida, "mapas", "freq.png"), F, 8)
    J["freq"] = {"anos": len(h["anos"]), "ha": {str(n): round(float(((F == n).sum(1) * ha).sum())) for n in range(1, int(F.max()) + 1)}}; grava(pj, J)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("--saida", default="queimadas"); ap.add_argument("--mensal", action="store_true"); ap.add_argument("--historico")
    ap.add_argument("--mapas-anuais", action="store_true"); ap.add_argument("--mapas-mensais", choices=("todos", "novos")); ap.add_argument("--malha", default="extremos/municipios_ba.geojson"); o = ap.parse_args()
    mudou = True
    if o.historico: historico(o.saida, o.historico)
    if o.mensal: _, mudou = mensal(o.saida)
    if o.mapas_mensais and (mudou or o.mapas_mensais == "todos"): mapas_mensais(o.saida, o.malha, o.mapas_mensais)
    if o.mapas_anuais: mapas_anuais(o.saida, o.malha)
    if not mudou: sys.exit(3)
