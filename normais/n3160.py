"""Busca as normais 1931-1960 na API usada pelos Gráficos Climatológicos do INMET
(apitempo.inmet.gov.br/normais/consulta/2/<var>/<estação>). A API limita requisições: vai devagar e retoma de onde parou.
Uso: py -3 -I n3160.py <lista.json> <saida.json>"""
import sys, os, json, time, urllib.request
VARS = {"N208": "prec", "N201": "tmax", "N203": "tmed", "N202": "tmin", "N258": "ur", "N416": "pest", "N295": "evap", "N292": "inso"}
H = {"User-Agent": "Mozilla/5.0", "Referer": "https://clima.inmet.gov.br/"}
PAUSA = 2.5

def g(u):
    espera = 60
    while True:
        try:
            b = urllib.request.urlopen(urllib.request.Request(u, headers=H), timeout=40).read()
        except Exception as e:
            print("erro", e, flush=True); time.sleep(15); continue
        if b"limite de requisi" in b:
            print("limite; esperando", espera, "s", flush=True); time.sleep(espera); espera = min(espera * 2, 900); continue
        time.sleep(PAUSA)
        try: return json.loads(b) if b.strip() else []
        except ValueError: return []

def serie(v, c):
    r = g("https://apitempo.inmet.gov.br/normais/consulta/2/%s/%s" % (v, c))
    out = [None] * 13
    for x in r or []:
        try: m = int(x.get("MES_MEDICAO")); val = float(x.get("VALOR"))
        except (TypeError, ValueError, AttributeError): continue
        if 1 <= m <= 13: out[m - 1] = val
    return out if any(v is not None for v in out) else None

est = [e["c"] for e in json.load(open(sys.argv[1], encoding="utf-8"))]
saida = sys.argv[2]
res = json.load(open(saida, encoding="utf-8")) if os.path.exists(saida) else {"_feitas": []}
for i, c in enumerate(est):
    if c in res["_feitas"]: continue
    vazias = 0
    for n, (v, k) in enumerate(VARS.items()):
        if n == 2 and vazias == 2: break   # sem chuva e sem máxima: a estação não tem 1931-1960
        s = serie(v, c)
        if s: res.setdefault(k, {})[c] = s
        else: vazias += 1
    res["_feitas"].append(c)
    json.dump(res, open(saida, "w", encoding="utf-8"), separators=(",", ":"))
    print(i + 1, "/", len(est), c, sum(1 for k in VARS.values() if c in res.get(k, {})), "variáveis", flush=True)
print("fim", {k: len(res.get(k, {})) for k in VARS.values()})
