"""Monitor de Secas (ANA) por município da Bahia.

Para cada mapa mensal do Monitor de Secas (API pública da ANA + shapefile mensal), calcula em cada um dos 417
municípios a porcentagem da área em cada categoria (sem seca, S0 fraca, S1 moderada, S2 grave, S3 extrema,
S4 excepcional) e a pior categoria presente. Também guarda a série oficial do estado (API da ANA).

Saída (pasta --saida, padrão secas/):
  secas.json    {gerado_em, fonte, meses:[{m:"AAAA-MM", id, pub}], municipios:[{n, ter, reg}],
                 pior:[[cat por município] por mês], pct:[[[%si,%s0,%s1,%s2,%s3,%s4] por município] por mês],
                 estado:[[%si,%s0,%s1,%s2,%s3,%s4] por mês]}   (cat: -1 sem seca, 0..4 = S0..S4; null sem mapa)
Uso: python secas/gerar_secas.py [--saida secas] [--max N] [--esperado AAAA-MM]
Só processa os meses que ainda não estão no arquivo (o histórico é calculado uma vez).
--esperado: termina com código 3 se esse mês ainda não saiu (o agendamento tenta de novo no dia seguinte)."""
import argparse, datetime as dt, io, json, os, sys, time, urllib.request, zipfile
import shapefile
from shapely.geometry import shape, Polygon, MultiPolygon, Point
from shapely.ops import unary_union
from shapely.validation import make_valid

AQUI = os.path.dirname(os.path.abspath(__file__)); RAIZ = os.path.dirname(AQUI)
API = "https://apimsbr.ana.gov.br/rest/cms-msne/mapa-monitor?final=true&response_format=apil5&use_fk=true&include_all_obj_fk=true&limit=300&orderBy=id,desc"
S3 = "https://ana-monitor-secas-files.s3.sa-east-1.amazonaws.com/"
UA = {"User-Agent": "inema-meteorologia-secas/1.0 (github actions)"}
CATS = ["si", "s0", "s1", "s2", "s3", "s4"]
BA_ID = 29


def log(*a): print(time.strftime("%H:%M:%S"), *a, flush=True)


def baixa(url, tent=4, timeout=180):
    erro = None
    for i in range(tent):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
                return r.read()
        except Exception as e:  # noqa
            erro = e; time.sleep(5 * (i + 1))
    raise RuntimeError(f"falhou {url}: {erro}")


def poligono(rings):
    """GeoJSON-like rings (lista de anéis [lon,lat]) -> (Multi)Polygon com buracos pela regra par-ímpar."""
    ps = [Polygon(r) for r in rings if len(r) >= 4]
    ps = [make_valid(p) for p in ps]
    out = None
    for p in sorted(ps, key=lambda g: -g.area):
        out = p if out is None else (out.difference(p) if out.contains(p.representative_point()) else out.union(p))
    return out


def le_camadas():
    def carrega(n): return json.load(open(os.path.join(RAIZ, "estacoes", "camadas", n + ".json"), encoding="utf-8"))
    mun = [(f["n"], poligono(f["g"])) for f in carrega("municipios")["f"]]
    ter = [(f["n"], poligono(f["g"])) for f in carrega("territorios")["f"]]
    reg = [(f["n"], poligono(f["g"])) for f in carrega("regioes")["f"]]
    def onde(p, lst):
        for n, g in lst:
            if g is not None and g.contains(p): return n
        return min(lst, key=lambda x: x[1].distance(p))[0]
    info = []
    for n, g in mun:
        c = g.representative_point()
        info.append({"n": n, "ter": onde(c, ter), "reg": onde(c, reg)})
    return mun, info


def camada_principal(zf):
    """O shapefile das categorias: tem o campo 'Valor' ou 'uf_codigo' e não é o '_isolado' nem o de UFs."""
    cands = []
    nomes = {x.lower(): x for x in zf.namelist()}
    for n in zf.namelist():
        nl = n.lower()
        if not nl.endswith(".shp") or "uf_brasil" in nl or "estados" in nl or "__macosx" in nl or "/._" in nl or nl.startswith("._"): continue
        b = n[:-4]
        dbf, shx = nomes.get((b + ".dbf").lower()), nomes.get((b + ".shx").lower())
        if not dbf or not shx: continue
        try:
            r = shapefile.Reader(shp=io.BytesIO(zf.read(n)), dbf=io.BytesIO(zf.read(dbf)), shx=io.BytesIO(zf.read(shx)))
            if r.shapeType not in (5, 15, 25): continue
            ks = set()
            for rec in r.records():
                k = codigo_cat({a.lower(): v for a, v in zip([f[0] for f in r.fields[1:]], rec)})
                if k is not None: ks.add(k)
        except Exception:
            continue
        if ks:
            # prefere: mais categorias num só arquivo; depois o que NÃO é '_isolado'
            cands.append((-len(ks), "isolad" in nl, n, r))
    if not cands: return None, None
    cands.sort(key=lambda c: (c[0], c[1]))
    return cands[0][2], cands[0][3]


def codigo_cat(d):
    """Índice 0..5 (si..s4) a partir dos campos do registro (uf_codigo / ind / categoria texto, ou valor numérico)."""
    for campo in ("uf_codigo", "ind", "categoria"):
        v = str(d.get(campo) or "").strip().lower()
        if v in CATS: return CATS.index(v)
    v = d.get("valor")
    try:
        k = int(str(v).strip())
        return k if 0 <= k <= 5 else None
    except Exception:
        return None


def categorias(r):
    """{índice 0..5 (si..s4): geometria} a partir dos registros do shapefile."""
    out = {}
    nomes = [f[0] for f in r.fields[1:]]
    for sr in r.iterShapeRecords():
        k = codigo_cat({a.lower(): v for a, v in zip(nomes, sr.record)})
        if k is None: continue
        try:
            g = make_valid(shape(sr.shape.__geo_interface__))
        except Exception:
            continue
        out[k] = g if k not in out else out[k].union(g)
    return out


def area_frac(g, m, am):
    try:
        return g.intersection(m).area / am
    except Exception:
        return make_valid(g).intersection(make_valid(m)).area / am


def calcula(fr, seca, aninhado):
    """fr[i][k] = fração do município i coberta pelo polígono da categoria k -> (pior, pct) por município."""
    pior, pct = [], []
    for f in fr:
        acc = [0.0] * 6     # acc[k] = fração da área em categoria >= k (k=1..5)
        for k in range(1, 6):
            acc[k] = f.get(k, 0.0) if aninhado else sum(v for j, v in f.items() if j >= k)
        acc = [min(1.0, a) for a in acc]
        for k in range(4, 0, -1): acc[k] = max(acc[k], acc[k + 1])
        isol = [1 - acc[1]] + [acc[k] - (acc[k + 1] if k < 5 else 0) for k in range(1, 6)]
        pct.append([max(0, round(100 * x)) for x in isol])
        pior.append(max([k for k in range(1, 6) if acc[k] >= .005] or [0]) - 1)   # -1 = sem seca
    return pior, pct


def estado_de(pct, areas):
    t = sum(areas)
    return [sum(a * p[c] for a, p in zip(areas, pct)) / t for c in range(6)]


def processa_mes(conteudo, mun, bbox, oficial=None):
    """Devolve (camada, leitura, pior, pct, diferença máx. para a ANA em pontos percentuais).
    Os arquivos da ANA variam: camadas acumuladas (S0 contém S1...) ou isoladas. Calcula as duas leituras e fica
    com a que confere com a área oficial do estado; sem o número oficial, decide pela sobreposição dos polígonos."""
    zf = zipfile.ZipFile(io.BytesIO(conteudo))
    nome, r = camada_principal(zf)
    if r is None: raise RuntimeError("camada de categorias não encontrada no zip")
    cat = {k: g.intersection(bbox) for k, g in categorias(r).items()}
    seca = [k for k in range(1, 6) if k in cat and not cat[k].is_empty]
    fr = [{k: area_frac(cat[k], m, m.area) for k in seca} for _, m in mun]
    areas = [m.area for _, m in mun]
    opcoes = []
    for aninh in (True, False):
        w, p = calcula(fr, seca, aninh)
        dif = max(abs(a - b) for a, b in zip(estado_de(p, areas), oficial)) if oficial else None
        opcoes.append((dif, aninh, w, p))
    if oficial:
        dif, aninh, w, p = min(opcoes, key=lambda o: o[0])
    else:
        aninh = False
        for k in seca:
            if k + 1 in cat and not cat[k + 1].is_empty and cat[k + 1].area > 0:
                aninh = cat[k].intersection(cat[k + 1]).area / cat[k + 1].area > .5; break
        dif, _, w, p = [o for o in opcoes if o[1] == aninh][0]
    return nome, ("acumulada" if aninh else "isolada"), w, p, dif


def estado_api(lista):
    """% da área da Bahia em cada categoria (isolada) por mapa, a partir da API (% da área acumulada, x100)."""
    out = {}
    for m in lista:
        a = {x["categoria"].lower(): x["area"] for x in (m.get("area") or []) if x.get("tipo_area") == 1 and x.get("area_id") == BA_ID}
        if not a: continue
        acc = [a.get(c, 0) / 10000 for c in CATS[1:]]   # a API dá % da área x 100, acumulado (S0 = S0-S4 ... S4)
        for i in range(len(acc) - 2, -1, -1): acc[i] = max(acc[i], acc[i + 1])
        isol = [1 - acc[0]] + [acc[i] - (acc[i + 1] if i + 1 < len(acc) else 0) for i in range(len(acc))]
        out[f"{m['ano']}-{m['mes']:02d}"] = [round(100 * x, 1) for x in isol]
    return out


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--saida", default=AQUI); ap.add_argument("--max", type=int, default=0)
    ap.add_argument("--esperado", default=""); A = ap.parse_args()
    arq = os.path.join(A.saida, "secas.json")
    atual = json.load(open(arq, encoding="utf-8")) if os.path.exists(arq) else None
    lista = json.loads(baixa(API, timeout=120))["data"]["list"]
    lista = [m for m in lista if m.get("shape")]
    lista.sort(key=lambda m: (m["ano"], m["mes"]))
    log(f"{len(lista)} mapas na API (de {lista[0]['ano']}-{lista[0]['mes']:02d} a {lista[-1]['ano']}-{lista[-1]['mes']:02d})")
    if A.esperado and not any(f"{m['ano']}-{m['mes']:02d}" == A.esperado for m in lista):
        log(f"mapa de {A.esperado} ainda não publicado pela ANA (os meses já publicados que faltarem são processados)")

    mun, info = le_camadas()
    feitos = {x["m"]: i for i, x in enumerate(atual["meses"])} if atual else {}
    if atual and [x["n"] for x in atual["municipios"]] != [x["n"] for x in info]:
        log("lista de municípios mudou: recalculando tudo"); atual, feitos = None, {}
    meses, pior, pct = (atual["meses"], atual["pior"], atual["pct"]) if atual else ([], [], [])
    bbox = unary_union([g for _, g in mun]).envelope.buffer(.2)
    novos = [m for m in lista if f"{m['ano']}-{m['mes']:02d}" not in feitos]
    if A.max: novos = novos[-A.max:]
    log(f"{len(novos)} meses para processar")
    est = estado_api(lista)
    for m in novos:
        chave = f"{m['ano']}-{m['mes']:02d}"
        url = S3 + m["shape"][0]["path"]
        info_m = {"m": chave, "id": m["id"], "pub": (m.get("data_criacao") or "")[:10]}
        try:
            nome, leitura, w, p, dif = processa_mes(baixa(url), mun, bbox, est.get(chave))
        except Exception as e:
            log(f"{chave}: ERRO {e}"); w = p = None; info_m["obs"] = "arquivo da ANA ilegível"; dif = None; nome = leitura = "-"
        if dif is not None and dif > 5:
            # o arquivo não confere com a área oficial do estado: não publica os valores municipais deste mês
            log(f"{chave}: {nome} não confere com a ANA (diferença {dif:.1f} pontos) – mês sem dado municipal")
            w = p = None; info_m["obs"] = "arquivo da ANA com categorias inconsistentes"
        meses.append(info_m); pior.append(w); pct.append(p)
        if w is not None:
            dist = {c: sum(1 for x in w if x == c) for c in range(-1, 5)}
            log(f"{chave}: {nome} (leitura {leitura}, diferença para a ANA {dif if dif is None else round(dif, 1)}) municípios por pior categoria {dist}")
    ordem = sorted(range(len(meses)), key=lambda i: meses[i]["m"])
    meses = [meses[i] for i in ordem]; pior = [pior[i] for i in ordem]; pct = [pct[i] for i in ordem]
    res = {"gerado_em": dt.datetime.now(dt.timezone(dt.timedelta(hours=-3))).strftime("%Y-%m-%dT%H:%M-03:00"),
           "fonte": "Monitor de Secas do Brasil (ANA e parceiros) – mapas mensais; cruzamento com a malha municipal pelo INEMA",
           "meses": meses, "municipios": info, "pior": pior, "pct": pct,
           "estado": [est.get(x["m"]) for x in meses]}
    os.makedirs(A.saida, exist_ok=True)
    with open(arq + ".tmp", "w", encoding="utf-8") as f: json.dump(res, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(arq + ".tmp", arq)
    log(f"OK: {arq} ({os.path.getsize(arq) // 1024} KB), {len(meses)} meses, último {meses[-1]['m'] if meses else '-'}")
    if A.esperado and A.esperado not in [x["m"] for x in meses]:
        sys.exit(3)


if __name__ == "__main__":
    main()
