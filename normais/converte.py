"""Converte as planilhas das Normais Climatológicas do INMET (1961-1990, 1981-2010, 1991-2020) em JSON para o painel.
Uso: py -3 -I converte.py <pasta_brutos> <pasta_saida>"""
import sys, os, re, json, glob, math, unicodedata, warnings
import pandas as pd
warnings.filterwarnings("ignore")
BR, OUT = sys.argv[1], sys.argv[2]
# opcionais: normais 1931-1960 (n3160.py), estações da API do clima.inmet (coordenadas de reserva) e limites das UFs
N3160 = json.load(open(sys.argv[3], encoding="utf-8")) if len(sys.argv) > 3 else {}
APIEST = json.load(open(sys.argv[4], encoding="utf-8")) if len(sys.argv) > 4 else []
UFGEO = sys.argv[5] if len(sys.argv) > 5 else None
PER = {"1961": "1961-1990", "1981": "1981-2010", "1991": "1991-2020"}

def sa(s):
    return unicodedata.normalize("NFD", str(s)).encode("ascii", "ignore").decode().lower()

# id, grupo, nome, unidade, casas, tipo (m = 12 meses + ano; d = 36 decêndios; c = categórico; g = graus/circular),
# sub (para planilhas com 3 subcolunas por mês), regra de soma anual ("s" soma, "m" média) e chaves (padrões no nome do arquivo por período)
V = [
 ("tmed", "Temperatura", "Temperatura média compensada", "°C", 1, "m", "m", {"1961": "temperatura-media-compensada", "1981": "01-temperatura", "1991": "-tmedseca"}),
 ("tmax", "Temperatura", "Temperatura máxima", "°C", 1, "m", "m", {"1961": "temperatura-maxima", "1981": "02-temperatura", "1991": "-tmax."}),
 ("tmin", "Temperatura", "Temperatura mínima", "°C", 1, "m", "m", {"1961": "temperatura-minima", "1981": "03-temperatura", "1991": "-tmin."}),
 ("tumid", "Temperatura", "Temperatura média do bulbo úmido", "°C", 1, "m", "m", {"1981": "12-temperatura", "1991": "-tmedumid"}),
 ("torv", "Temperatura", "Temperatura do ponto de orvalho", "°C", 1, "m", "m", {"1981": "14-temperatura", "1991": "-torv"}),
 ("tx25", "Temperatura", "Dias com máxima ≥ 25 °C", "dias", 0, "m", "s", {"1981": "06-numero", "1991": "-tmaxndia25"}),
 ("tx30", "Temperatura", "Dias com máxima ≥ 30 °C", "dias", 0, "m", "s", {"1981": "07-numero", "1991": "-tmaxndia30"}),
 ("tx35", "Temperatura", "Dias com máxima ≥ 35 °C", "dias", 0, "m", "s", {"1981": "08-numero", "1991": "-tmaxndia35"}),
 ("tx40", "Temperatura", "Dias com máxima ≥ 40 °C", "dias", 0, "m", "s", {"1981": "09-numero", "1991": "-tmaxndia40"}),
 ("tn10", "Temperatura", "Dias com mínima ≤ 10 °C", "dias", 0, "m", "s", {"1981": "10-numero", "1991": "-tminndia10"}),
 ("prec", "Precipitação", "Precipitação acumulada", "mm", 1, "m", "s", {"1961": "precipitacao-acumulada_ncb", "1981": "30-precipitacao", "1991": "-prec."}),
 ("pdec", "Precipitação", "Precipitação acumulada decendial", "mm", 1, "d", "s", {"1961": "precipitacao-acumulada-decendial", "1981": "32-precipitacao", "1991": "-pdec."}),
 ("pd1", "Precipitação", "Dias com chuva ≥ 1 mm", "dias", 0, "m", "s", {"1961": "numero-dias-precipitacao", "1981": "37-numero", "1991": "-prendias1."}),
 ("pd5", "Precipitação", "Dias com chuva ≥ 5 mm", "dias", 0, "m", "s", {"1981": "38-numero", "1991": "-prendias5."}),
 ("pd10", "Precipitação", "Dias com chuva ≥ 10 mm", "dias", 0, "m", "s", {"1981": "39-numero", "1991": "-prendias10."}),
 ("pd15", "Precipitação", "Dias com chuva ≥ 15 mm", "dias", 0, "m", "s", {"1981": "40-numero"}),
 ("pd35", "Precipitação", "Dias com chuva ≥ 35 mm", "dias", 0, "m", "s", {"1981": "42-numero"}),
 ("pd50", "Precipitação", "Dias com chuva ≥ 50 mm", "dias", 0, "m", "s", {"1981": "41-numero", "1991": "-prendia50."}),
 ("pd100", "Precipitação", "Dias com chuva ≥ 100 mm", "dias", 0, "m", "s", {"1991": "-prendias100."}),
 ("pseco", "Precipitação", "Dias sem chuva (≤ 1 mm)", "dias", 0, "m", "s", {"1991": "-diasemch1."}),
 ("pdecd", "Precipitação", "Dias com chuva ≥ 1 mm no decêndio", "dias", 0, "d", "s", {"1961": "numero-dias-decendio", "1981": "35-numero", "1991": "-pdendias1."}),
 ("ss3", "Precipitação", "Períodos com 3 ou mais dias secos seguidos", "períodos", 1, "m", "s", {"1961": ("numero-periodos", 0), "1981": ("36-numero", 0), "1991": ("-pesemch.", 0)}),
 ("ss5", "Precipitação", "Períodos com 5 ou mais dias secos seguidos", "períodos", 1, "m", "s", {"1961": ("numero-periodos", 1), "1981": ("36-numero", 1), "1991": ("-pesemch.", 1)}),
 ("ss10", "Precipitação", "Períodos com 10 ou mais dias secos seguidos", "períodos", 1, "m", "s", {"1961": ("numero-periodos", 2), "1981": ("36-numero", 2), "1991": ("-pesemch.", 2)}),
 ("ur", "Umidade", "Umidade relativa média compensada", "%", 1, "m", "m", {"1961": "umidade-relativa-mensal", "1981": "24-umidade", "1991": "-ur."}),
 ("ur12", "Umidade", "Umidade relativa às 12 UTC (9 h)", "%", 1, "m", "m", {"1961": ("umidade-relativa-horaria", 0), "1981": ("27-umidade", 0), "1991": ("-urhora.", 0)}),
 ("ur18", "Umidade", "Umidade relativa às 18 UTC (15 h)", "%", 1, "m", "m", {"1961": ("umidade-relativa-horaria", 1), "1981": ("27-umidade", 1), "1991": ("-urhora.", 1)}),
 ("ur24", "Umidade", "Umidade relativa às 00 UTC (21 h)", "%", 1, "m", "m", {"1961": ("umidade-relativa-horaria", 2), "1981": ("27-umidade", 2), "1991": ("-urhora.", 2)}),
 ("pvap", "Umidade", "Pressão de vapor média (Tetens)", "hPa", 1, "m", "m", {"1981": "17-pressao", "1991": "-pvapor."}),
 ("evap", "Evaporação", "Evaporação total (Piche)", "mm", 1, "m", "s", {"1961": "evaporacao-total", "1981": "19-evaporacao", "1991": "-evap."}),
 ("etp", "Evaporação", "Evapotranspiração potencial", "mm", 1, "m", "s", {"1981": "49-evapotranspiracao", "1991": "-evapotm."}),
 ("inso", "Radiação e nuvens", "Insolação total", "horas", 1, "m", "s", {"1961": "insolacao-total", "1981": "18-insolacao", "1991": "-inso."}),
 ("neb", "Radiação e nuvens", "Nebulosidade", "décimos (0–1)", 1, "m", "m", {"1961": "nebulosidade-mensal", "1981": "20-nebulosidade", "1991": "-neb."}),
 ("neb12", "Radiação e nuvens", "Nebulosidade às 12 UTC (9 h)", "décimos (0–1)", 1, "m", "m", {"1961": ("nebulosidade-horaria", 0), "1981": ("21-nebulosidade", 0), "1991": ("-nebhora.", 0)}),
 ("neb18", "Radiação e nuvens", "Nebulosidade às 18 UTC (15 h)", "décimos (0–1)", 1, "m", "m", {"1961": ("nebulosidade-horaria", 1), "1981": ("21-nebulosidade", 1), "1991": ("-nebhora.", 1)}),
 ("neb24", "Radiação e nuvens", "Nebulosidade às 00 UTC (21 h)", "décimos (0–1)", 1, "m", "m", {"1961": ("nebulosidade-horaria", 2), "1981": ("21-nebulosidade", 2), "1991": ("-nebhora.", 2)}),
 ("pest", "Pressão", "Pressão atmosférica ao nível da estação", "hPa", 1, "m", "m", {"1961": "pressao-atmosferica", "1981": "15-pressao", "1991": "-pest."}),
 ("pnmm", "Pressão", "Pressão ao nível médio do mar", "hPa", 1, "m", "m", {"1981": "16-pressao", "1991": "-pnmm."}),
 ("vel", "Vento", "Intensidade do vento", "m/s", 1, "m", "m", {"1961": "intensidade-vento", "1981": "44-intensidade", "1991": "-ventin."}),
 ("vu", "Vento", "Componente zonal do vento (u)", "m/s", 1, "m", "m", {"1961": "componente-zonal", "1981": "45-componente", "1991": "-vtcompu."}),
 ("vv", "Vento", "Componente meridional do vento (v)", "m/s", 1, "m", "m", {"1961": "componente-meridional", "1981": "46-componente", "1991": "-vtcompv."}),
 ("dres", "Vento", "Direção resultante do vento", "graus", 0, "g", "", {"1961": "direcao-resultante", "1981": "47-direcao", "1991": "-vtdirres."}),
 ("dpre", "Vento", "Direção predominante do vento", "", 0, "c", "", {"1961": "direcao-predominante", "1981": "48-direcao", "1991": "-vtdirpre."}),
]

ARQ = {p: [(sa(os.path.basename(f)), f) for f in glob.glob(os.path.join(BR, p, "*"))] for p in PER}

def acha(p, chave):
    c = [f for n, f in ARQ[p] if chave in n]
    if len(c) != 1: raise SystemExit("arquivo ambíguo/ausente %s %s %s" % (p, chave, c))
    return c[0]

def cod(x):
    s = str(x).strip()
    if re.fullmatch(r"\d{5}(\.0)?", s): return s[:5]
    return None

def valor(x, tipo):
    s = str(x).strip()
    if s in ("", "-", "nan", "None", "--", "*"): return None
    if tipo == "c":
        s = s.upper().replace("CALMA", "C")
        return s if re.fullmatch(r"[NSEWOLC]{1,3}", s) else None
    try:
        v = float(s.replace(",", "."))
    except ValueError:
        return None
    return None if math.isnan(v) else v

NOMES = {}   # código -> (nome, uf) vindo das planilhas de dados
def le(f, tipo, sub):
    df = pd.read_excel(f, sheet_name=0, header=None, dtype=str)
    larg = df.shape[1]
    k = 3 if (larg >= 39 and tipo != "d") else 1
    n = 36 if tipo == "d" else 13
    out = {}
    for _, r in df.iterrows():
        c = cod(r.iloc[0])
        if not c: continue
        vals = []
        for i in range(n):
            col = 3 + (i * k + (sub or 0) if k == 3 else i)
            vals.append(valor(r.iloc[col], tipo) if col < larg else None)
        if all(v is None for v in vals): continue
        out[c] = vals
        NOMES.setdefault(c, (str(r.iloc[1]).strip(), str(r.iloc[2]).strip()))
    return out

def ano(vals, regra):
    """Completa o valor anual (índice 12) quando falta e os 12 meses existem."""
    if regra and vals[12] is None and all(v is not None for v in vals[:12]):
        vals[12] = round(sum(vals[:12]) if regra == "s" else sum(vals[:12]) / 12, 1)
    return vals

os.makedirs(os.path.join(OUT, "v"), exist_ok=True)
indice, usadas = [], {}
for vid, grupo, nome, un, casas, tipo, regra, chaves in V:
    ps, cont = {}, {}
    for p, ch in chaves.items():
        sub = None
        if isinstance(ch, tuple): ch, sub = ch
        d = le(acha(p, ch), tipo, sub)
        if tipo == "m": d = {c: ano(v, regra) for c, v in d.items()}
        ps[PER[p]] = d; cont[PER[p]] = len(d)
        for c in d: usadas.setdefault(c, set()).add(PER[p])
    if N3160.get(vid):
        d = {c: ano(list(v), regra) for c, v in N3160[vid].items()}
        ps = dict([("1931-1960", d)] + list(ps.items())); cont = dict([("1931-1960", len(d))] + list(cont.items()))
        for c in d: usadas.setdefault(c, set()).add("1931-1960")
    json.dump({"id": vid, "nome": nome, "un": un, "tipo": tipo, "p": ps}, open(os.path.join(OUT, "v", vid + ".json"), "w", encoding="utf-8"),
              ensure_ascii=False, separators=(",", ":"))
    indice.append({"id": vid, "g": grupo, "nome": nome, "un": un, "casas": casas, "tipo": tipo, "regra": regra, "n": cont})
    print(vid, cont)

# ---------------- estações (metadados dos três períodos; o mais recente tem prioridade)
def dms(s):
    m = re.match(r"\s*(\d+)\D+(\d+)\D*([NSEWO])", str(s))
    if not m: return None
    v = int(m.group(1)) + int(m.group(2)) / 60
    return round(-v if m.group(3) in "SWO" else v, 4)

EST = {}
NOMEUF = {}
for e in APIEST:
    try:
        EST[e["CD_ESTACAO"]] = {"c": e["CD_ESTACAO"], "n": e["DC_NOME"].strip(), "uf": e.get("UF"), "la": round(float(e["VL_LATITUDE"]), 4),
                                "lo": round(float(e["VL_LONGITUDE"]), 4), "al": None, "sit": e.get("CD_SITUACAO")}
    except (TypeError, ValueError, KeyError):
        pass
df = pd.read_excel(acha("1961", "relac_est"), header=None, dtype=str)
for _, r in df.iloc[1:].iterrows():
    c = cod(r.iloc[0])
    if not c: continue
    try: al = float(str(r.iloc[6]).replace(",", "."))
    except ValueError: al = None
    EST[c] = {"c": c, "n": str(r.iloc[1]).strip(), "uf": str(r.iloc[3]).strip(), "la": dms(r.iloc[4]), "lo": dms(r.iloc[5]), "al": al, "sit": (EST.get(c) or {}).get("sit")}
for p, ch in (("1981", "estacoes-normal"), ("1991", "normal-climatologica-estacoes")):
    df = pd.read_excel(acha(p, ch), header=None, dtype=str)
    for _, r in df.iterrows():
        c = cod(r.iloc[1])
        if not c: continue
        try:
            la, lo = round(float(r.iloc[4]), 4), round(float(r.iloc[5]), 4)
        except ValueError:
            continue
        try: al = round(float(r.iloc[6]), 1)
        except ValueError: al = None
        sit = str(r.iloc[9]).strip()
        EST[c] = {"c": c, "n": str(r.iloc[2]).strip(), "uf": str(r.iloc[3]).strip(), "la": la, "lo": lo, "al": al,
                  "sit": sit if sit != "nan" else (EST.get(c) or {}).get("sit")}

def titulo(s):
    pequenas = {"de", "da", "do", "das", "dos", "e"}
    s = re.sub(r"\.(?=\S)", ". ", str(s).strip())
    n = [0]
    def f(m):
        w = m.group(0); n[0] += 1
        return w.lower() if (w.lower() in pequenas and n[0] > 1) else w[:1].upper() + w[1:].lower()
    return re.sub(r"[^\W\d_]+", f, s)

lst, falta = [], []
for c, pers in usadas.items():
    e = EST.get(c)
    if not e or e["la"] is None:
        falta.append((c, NOMES.get(c))); continue
    e = dict(e); e["n"] = titulo(e["n"]); e["p"] = sorted(pers)
    lst.append(e)
lst.sort(key=lambda e: (e["uf"], sa(e["n"])))
json.dump(lst, open(os.path.join(OUT, "estacoes.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
json.dump({"fonte": "INMET — Normais Climatológicas do Brasil (portal.inmet.gov.br/normais; 1931-1960: clima.inmet.gov.br)", "periodos": (["1931-1960"] if N3160 else []) + list(PER.values()),
           "variaveis": indice, "estacoes": len(lst)}, open(os.path.join(OUT, "indice.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("estacoes", len(lst), "sem coordenadas:", falta)
print("BA:", {p: sum(1 for e in lst if e["uf"] == "BA" and p in e["p"]) for p in PER.values()})

# ---------------- limites das UFs (compacto: sigla e anéis externos com 3 casas)
SIG = {"Acre": "AC", "Alagoas": "AL", "Amapá": "AP", "Amazonas": "AM", "Bahia": "BA", "Ceará": "CE", "Distrito Federal": "DF", "Espírito Santo": "ES", "Goiás": "GO",
       "Maranhão": "MA", "Mato Grosso": "MT", "Mato Grosso do Sul": "MS", "Minas Gerais": "MG", "Pará": "PA", "Paraíba": "PB", "Paraná": "PR", "Pernambuco": "PE",
       "Piauí": "PI", "Rio de Janeiro": "RJ", "Rio Grande do Norte": "RN", "Rio Grande do Sul": "RS", "Rondônia": "RO", "Roraima": "RR", "Santa Catarina": "SC",
       "São Paulo": "SP", "Sergipe": "SE", "Tocantins": "TO"}
def dp(pts, tol):
    """Simplificação de Douglas-Peucker (iterativa)."""
    if len(pts) < 5: return pts
    keep = [False] * len(pts); keep[0] = keep[-1] = True; pilha = [(0, len(pts) - 1)]
    while pilha:
        i, j = pilha.pop(); (x1, y1), (x2, y2) = pts[i][:2], pts[j][:2]; dx, dy = x2 - x1, y2 - y1; L2 = dx * dx + dy * dy
        mx, k = -1, None
        for t in range(i + 1, j):
            x, y = pts[t][:2]
            d = abs(dy * x - dx * y + x2 * y1 - y2 * x1) / math.sqrt(L2) if L2 else math.hypot(x - x1, y - y1)
            if d > mx: mx, k = d, t
        if k is not None and mx > tol:
            keep[k] = True; pilha += [(i, k), (k, j)]
    return [p for p, f in zip(pts, keep) if f]

if UFGEO:
    g = json.load(open(UFGEO, encoding="utf-8")); fs = []
    for f in g["features"]:
        nome = f["properties"]["nome"]; geo = f["geometry"]
        polys = geo["coordinates"] if geo["type"] == "MultiPolygon" else [geo["coordinates"]]
        aneis = []
        for pol in polys:
            a = pol[0]
            if len(a) < 8: continue
            r = [[round(q[0], 3), round(q[1], 3)] for q in dp(a, 0.008)]
            if len(r) >= 4: aneis.append(r)
        fs.append({"uf": SIG[nome], "g": aneis})
    json.dump({"fonte": "IBGE (mapas/uf_br.geojson)", "f": fs}, open(os.path.join(OUT, "uf.json"), "w", encoding="utf-8"), separators=(",", ":"))
    print("uf.json", os.path.getsize(os.path.join(OUT, "uf.json")))