"""Ficha integrada por RPGA (Regiões de Planejamento e Gestão das Águas da Bahia) -> rpga/resumo.json

Junta, para cada RPGA, o que os outros robôs já publicam por município (nada é baixado de novo, a não ser os rios):
  prev   previsão de 7 dias (ECMWF, extremos.json): chuva média da área e máxima entre os municípios, Tmáx, municípios com >= 50 mm em 3 dias
  chuva  chuva observada no último mês (CHIRPS, chuva/mensal.json) e a normal 1991-2020 do mesmo mês
  rios   estações fluviométricas com leitura recente (ramo fluvio-dados), pelo percentil da cota no mês
  seca   % da área em cada classe do Monitor de Secas no último mapa (secas/secas.json)
  veg    índice de saúde da vegetação VHI da última semana (vegetacao/semanal.json)
  fogo   risco de incêndio hoje e nos próximos 7 dias, focos dos últimos 7 dias (risco/risco.json)
  merge  chuva recente (MERGE/INPE, diária): últimos 7 dias e o mês até agora, média ponderada pela área (chuva/merge.json)
  solo   umidade do solo e água subterrânea (NASA GRACE-FO): percentil médio e % da área seca (solo/atual.json)
  queima área queimada (MapBiomas): o ano até o último mês publicado, os outros anos e a média de 1985 a 2025 (queimadas/*.json)
  tend   tendência de chuva (probabilidades abaixo/normal/acima do NMME) por horizonte (clima/tendencia.json)
Cada parte é independente: se uma fonte faltar ou mudar de formato, a parte fica nula e o resto sai normalmente.
Uso: python rpga/gerar_rpga.py   (na raiz do repositório)
"""
import datetime
import json
import os
import sys
import unicodedata
import urllib.request

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REPO = os.environ.get("GITHUB_REPOSITORY", "aldirioalmeida-cpu/previsao-municipios-ba")
SAIDA = os.path.join(RAIZ, "rpga", "resumo.json")
ERROS = {}


# de que ramo de dados vem cada arquivo, quando não está na pasta (depois que os dados saírem do ramo principal)
RAMO_DE = {"chuva/mensal.json": "dados-chuva", "risco/risco.json": "dados-risco", "secas/secas.json": "dados-secas",
           "vegetacao/semanal.json": "dados-vegetacao", "clima/tendencia.json": "dados-clima", "extremos.json": "dados-previsao",
           "chuva/merge.json": "dados-merge", "solo/atual.json": "dados-solo", "queimadas/mensal.json": "dados-queimadas", "queimadas/historico.json": "dados-queimadas"}
CDN = "https://cdn.jsdelivr.net/gh/%s@" % REPO


def baixar(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "inema-rpga"}), timeout=90) as f:
        return json.load(f)


def ler(rel):
    p = os.path.join(RAIZ, rel)
    if os.path.exists(p):
        with open(p, encoding="utf-8") as f:
            return json.load(f)
    ramo = RAMO_DE.get(rel)
    if ramo:
        try:
            return baixar(CDN + baixar(CDN + ramo + "/info.json")["commit"] + "/" + rel)
        except Exception as e:
            print("aviso: %s não veio do ramo %s (%s); tento o principal" % (rel, ramo, e), file=sys.stderr)
    return baixar(CDN + "main/" + rel)


def chave(s):
    s = unicodedata.normalize("NFD", s or "").encode("ascii", "ignore").decode().lower()
    return "".join(c for c in s if c.isalnum())


APELIDO = {chave("Ibirapoã"): chave("Ibirapuã"), chave("Lafayette"): chave("Lafaiete"),
           chave("Muquém de São Francisco"): chave("Muquém do São Francisco")}


def k(nome):
    c = chave(nome)
    return APELIDO.get(c, c)


def parte(nome):
    def deco(fn):
        def roda(*a):
            try:
                return fn(*a)
            except Exception as e:  # uma fonte com problema não derruba a ficha
                ERROS[nome] = "%s: %s" % (type(e).__name__, e)
                print("aviso: parte %s ficou de fora: %s" % (nome, ERROS[nome]), file=sys.stderr)
                return None
        return roda
    return deco


def r1(x):
    return None if x is None else round(x, 1)


# ---------------------------------------------------------------- RPGA e municípios
MUN = ler("comum/municipios.json")["f"]
RPGA_DE = {k(f["n"]): f["rpga"] for f in MUN}
GEO = ler("mapas/rpga_ba.geojson")["features"]
RPGAS = []
for ft in GEO:
    p = ft["properties"]
    if p["nome"] not in [r["nome"] for r in RPGAS]:
        RPGAS.append({"nome": p["nome"], "codigo": p.get("codigo"), "bacias": p.get("bacias"),
                      "gestao": p.get("gestao"), "comite": p.get("comite")})
NOMES = [r["nome"] for r in RPGAS]
MUNS = {n: sorted(f["n"] for f in MUN if f["rpga"] == n) for n in NOMES}


def por_rpga(nomes_mun, valores, pesos=None):
    """agrupa valores municipais por RPGA -> {rpga: [(valor, peso)]}"""
    g = {n: [] for n in NOMES}
    for i, nm in enumerate(nomes_mun):
        r = RPGA_DE.get(k(nm))
        v = valores[i]
        if r in g and v is not None:
            g[r].append((v, pesos[i] if pesos else 1.0))
    return g


def media(par):
    s = sum(w for _, w in par)
    return sum(v * w for v, w in par) / s if s else None


# ---------------------------------------------------------------- partes
@parte("prev")
def prevista():
    e = ler("extremos.json")
    m = e["modelos"]["ecmwf"]["municipios"]
    nomes = list(m)
    tot = [sum(x or 0 for x in m[n]["mm"]) for n in nomes]
    tmax = [max(x for x in m[n]["max"] if x is not None) for n in nomes]
    n50 = [1 if any(sum(m[n]["mm"][i:i + 3]) >= 50 for i in range(len(m[n]["mm"]) - 2)) else 0 for n in nomes]
    # chuva média: média de cada município pela área (mm_med), ponderada pela área dele. Antes era a média dos pontos mais
    # chuvosos (mm), que passava do dobro do valor certo nas bacias grandes
    med = [sum(x or 0 for x in (m[n].get("mm_med") or m[n]["mm"])) for n in nomes]
    c = ler("chuva/mensal.json"); area = {k(n): a for n, a in zip(c["mun"], c["area"])}
    peso = [area.get(k(n)) or 0 for n in nomes]
    gm = por_rpga(nomes, med, peso)
    gt, gx, g5 = por_rpga(nomes, tot), por_rpga(nomes, tmax), por_rpga(nomes, n50)
    out = {}
    for r in NOMES:
        if not gt[r]:
            continue
        out[r] = {"mm_med": r1(media(gm[r]) if media(gm[r]) is not None else media(gt[r])), "mm_max": r1(max(v for v, _ in gt[r])),
                  "tmax": max(v for v, _ in gx[r]), "n50": sum(v for v, _ in g5[r]), "n_mun": len(gt[r])}
    return {"datas": e["datas"], "rodada": e["modelos"]["ecmwf"].get("rodada"), "por": out}


@parte("chuva")
def chuva():
    c = ler("chuva/mensal.json")
    a0, m0 = map(int, c["inicio"].split("-"))
    # último mês COMPLETO: o final do CHIRPS ou, mais novo, o mês somado do diário preliminar. Antes olhava só o último
    # parcial; como ele é quase sempre o mês corrente (incompleto), caía no último final (2 meses atrás).
    par = next((p for p in reversed(c.get("parciais") or []) if p.get("completo")), None)
    if par:
        mes, val = par["mes"], par["v"]
    else:
        mes, val = c["fim"], [s[-1] for s in c["v"]]
    ano, mm = map(int, mes.split("-"))
    idx = [(y - a0) * 12 + (mm - m0) for y in range(1991, 2021)]
    norm = []
    for s in c["v"]:
        xs = [s[i] for i in idx if 0 <= i < len(s) and s[i] is not None]
        norm.append(sum(xs) / len(xs) if xs else None)
    gv, gn = por_rpga(c["mun"], val, c["area"]), por_rpga(c["mun"], norm, c["area"])
    out = {}
    for r in NOMES:
        v, n = media(gv[r]), media(gn[r])
        if v is None:
            continue
        out[r] = {"mm": r1(v), "normal": r1(n), "anom": round(100 * (v - n) / n) if n else None}
    return {"mes": mes, "preliminar": bool(par and par.get("preliminar") and par["mes"] == mes), "por": out}


def classe_rio(p):
    if p is None:
        return None
    return "muito_abaixo" if p < 10 else "abaixo" if p < 25 else "normal" if p <= 75 else "acima" if p <= 90 else "muito_acima"


@parte("rios")
def rios():
    info = baixar(CDN + "fluvio-dados/fluvio/info.json")
    est = baixar(CDN + info["commit"] + "/fluvio/estacoes.json")
    agora = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=-3))).replace(tzinfo=None)
    out = {r: {"n": 0, "classes": {}, "est": []} for r in NOMES}
    for s in est:
        r = RPGA_DE.get(k(s.get("mun")))
        if r not in out or s.get("cota") is None or not s.get("t"):
            continue
        try:
            idade = (agora - datetime.datetime.fromisoformat(s["t"][:16])).total_seconds() / 86400
        except ValueError:
            continue
        if idade > 3:          # leitura velha não entra na situação de hoje
            continue
        cl = classe_rio(s.get("pct"))
        o = out[r]
        o["n"] += 1
        if cl:
            o["classes"][cl] = o["classes"].get(cl, 0) + 1
        o["est"].append({"c": s["c"], "n": s["n"], "rio": s.get("rio"), "mun": s.get("mun"), "pct": s.get("pct"), "t": s["t"]})
    for o in out.values():
        o["est"].sort(key=lambda x: -(x["pct"] if x["pct"] is not None else -1))
        o["est"] = o["est"][:8]
    return {"commit": info["commit"], "por": {r: o for r, o in out.items() if o["n"]}}


@parte("seca")
def seca():
    s = ler("secas/secas.json")
    u = s["unid"]["rpga"]
    ult = min(len(s["meses"]), len(u["pct"])) - 1
    pct = u["pct"][ult]
    return {"mes": s["meses"][ult]["m"], "classes": ["Sem seca", "S0", "S1", "S2", "S3", "S4"],
            "por": {n: pct[i] for i, n in enumerate(u["nomes"]) if pct[i] is not None}}


@parte("veg")
def veg():
    v = ler("vegetacao/semanal.json")
    j = len(v["datas"]) - 1
    vals = [s[j] for s in v["vhi"]]
    # % da área estressada = fração de pixels com VHI < 40 (campo "est" do robô da vegetação), o mesmo cálculo do
    # painel de vegetação e da página inicial. Antes contava o município inteiro quando a MÉDIA do VHI era < 40
    # (RPGA Rio Real: 100% aqui contra 73% no painel de vegetação).
    if "est" in v:
        est = [None if s[j] is None else s[j] / 100 for s in v["est"]]
    else:
        est = [None if x is None else (1.0 if x < 40 else 0.0) for x in vals]
    gv, ge = por_rpga(v["mun"], vals, v["area"]), por_rpga(v["mun"], est, v["area"])
    out = {}
    for r in NOMES:
        m = media(gv[r])
        if m is not None:
            out[r] = {"vhi": r1(m), "estresse": round(100 * media(ge[r]))}
    return {"semana": v["datas"][j], "por": out}


@parte("fogo")
def fogo():
    f = ler("risco/risco.json")
    datas = f["datas"]
    h = datas.index(f["hoje"]) if f.get("hoje") in datas else max(i for i, t in enumerate(f["tipo"]) if t != "p")
    prox = range(h, min(h + 7, len(datas)))
    out = {r: {"hoje": [0] * len(f["classes"]), "max7": 0, "focos7": 0, "n": 0} for r in NOMES}
    # focos dos últimos 7 dias: só o satélite de referência do INPE, como no painel de Focos (antes somava todos os satélites,
    # e uma RPGA aparecia com mais focos que o estado inteiro no outro painel)
    ref7, ref_ok = {}, True
    try:
        raw = "https://raw.githubusercontent.com/%s/focos/" % REPO
        meta, ref = baixar(raw + "meta.json"), baixar(raw + "ref.json")
        d0 = datetime.date.fromisoformat(ref["d0"]); alvo = (datetime.date.fromisoformat(datas[h]) - d0).days
        nomes = [m[0] for m in meta["municipios"]]
        for lin in ref["linhas"]:
            if alvo - 6 <= lin[0] <= alvo and 0 <= lin[1] < len(nomes):
                ref7[k(nomes[lin[1]])] = ref7.get(k(nomes[lin[1]]), 0) + lin[3]
    except Exception as e:  # noqa: BLE001
        ref_ok = False
        print("aviso: focos do satélite de referência não lidos: %s" % e, file=sys.stderr)
    for i, nm in enumerate(f["mun"]):
        r = RPGA_DE.get(k(nm))
        if r not in out:
            continue
        o = out[r]
        o["n"] += 1
        c = f["classe"][i][h]
        if c is not None:
            o["hoje"][int(c)] += 1
        o["max7"] = max([o["max7"]] + [int(f["classe"][i][d]) for d in prox if f["classe"][i][d] is not None])
        o["focos7"] = o["focos7"] + ref7.get(k(nm), 0) if ref_ok else None
    return {"hoje": datas[h], "classes": f["classes"], "focos_sat": "referencia", "por": {r: o for r, o in out.items() if o["n"]}}


@parte("merge")
def merge():
    """chuva dos últimos 7 dias e do mês até agora, com a média do mês inteiro (CHIRPS 1991-2020) para dar a proporção"""
    c = ler("chuva/merge.json")
    ini, fim = datetime.date.fromisoformat(c["inicio"]), datetime.date.fromisoformat(c["fim"])
    n = (fim - ini).days + 1
    j0 = (fim.replace(day=1) - ini).days
    m = ler("chuva/mensal.json")
    area = {k(x): a for x, a in zip(m["mun"], m["area"])}
    a0, m0 = map(int, m["inicio"].split("-"))
    idx = [(y - a0) * 12 + (fim.month - m0) for y in range(1991, 2021)]
    norm = []
    for s in m["v"]:
        xs = [s[i] for i in idx if 0 <= i < len(s) and s[i] is not None]
        norm.append(sum(xs) / len(xs) if xs else None)
    # dia sem dado em algum município (arquivo do INPE que faltou) derruba só a soma que passa por ele
    def soma(v, i0):
        v = v[max(0, i0):n]
        return sum(v) if v and all(x is not None for x in v) else None
    pesos = [area.get(k(x)) or 0 for x in c["mun"]]
    v7 = [soma(v, n - 7) for v in c["v"]]
    g7, gm, gn = por_rpga(c["mun"], v7, pesos), por_rpga(c["mun"], [soma(v, j0) for v in c["v"]], pesos), por_rpga(m["mun"], norm, m["area"])
    out = {}
    for r in NOMES:
        a, b, x = media(g7[r]), media(gm[r]), media(gn[r])
        if a is None and b is None:
            continue
        mais = max(((v, nm) for v, nm in zip(v7, c["mun"]) if v is not None and RPGA_DE.get(k(nm)) == r), default=None)
        out[r] = {"d7": r1(a), "mes": r1(b), "normal": r1(x), "mais": [mais[1], r1(mais[0])] if mais else None}
    return {"fim": c["fim"], "por": out}


@parte("solo")
def solo():
    s = ler("solo/atual.json")
    u = len(s["datas"]) - 1
    a = u - 4 if u >= 4 else None
    out = {}
    for cam in ("sup", "raiz", "sub"):
        v = s["v"][cam]
        g = por_rpga(s["mun"], [x[u] for x in v], s["area"])
        b = por_rpga(s["mun"], [x[a] if a is not None else None for x in v], s["area"])
        for r in NOMES:
            m = media(g[r])
            if m is not None:       # percentil médio, % da área com percentil abaixo de 20 (seco) e o percentil médio 4 semanas antes
                out.setdefault(r, {})[cam] = [r1(m), round(100 * sum(w for x, w in g[r] if x < 20) / sum(w for _, w in g[r])), r1(media(b[r]))]
    return {"semana": s["datas"][u], "antes": s["datas"][a] if a is not None else None, "por": out}


@parte("queima")
def queima():
    """as duas fontes do MapBiomas (mensal desde 2019 e anual 1985-2025) não se emendam numa série só"""
    q, h = ler("queimadas/mensal.json"), ler("queimadas/historico.json")
    u = q["meses"][-1]
    ano, um = int(u[:4]), int(u[5:])
    ref = [a for a in sorted({int(m[:4]) for m in q["meses"]}) if a < ano]
    pos = {m: i for i, m in enumerate(q["meses"])}
    S = {r: [0.0] * len(q["meses"]) for r in NOMES}
    H = {r: [0.0] * len(h["anos"]) for r in NOMES}
    A = {r: 0.0 for r in NOMES}
    top = {}
    fora = []
    for cod, v in q["mun"].items():
        r = RPGA_DE.get(k(q["nomes"][cod]))
        if r not in S:
            fora.append(q["nomes"][cod])
            continue
        S[r] = [x + y for x, y in zip(S[r], v)]
        if cod in h["mun"]:
            H[r] = [x + y for x, y in zip(H[r], h["mun"][cod])]
        A[r] += q["area"][cod] * 100       # km2 -> ha
        x = sum(v[pos["%d-%02d" % (ano, m)]] for m in range(1, um + 1))
        if x > top.get(r, (0, ""))[0]:
            top[r] = (x, q["nomes"][cod])
    if fora:
        raise RuntimeError("municípios sem RPGA: " + ", ".join(fora[:5]))
    out = {}
    for r in NOMES:
        if not A[r]:
            continue
        ate = [sum(S[r][pos["%d-%02d" % (a, m)]] for m in range(1, um + 1)) for a in ref + [ano]]
        o = sorted(ate[:-1])
        n = len(o)
        mx = max(H[r])
        out[r] = {"ano": r1(ate[-1]), "mes": r1(S[r][-1]), "meio": r1(o[n // 2] if n % 2 else (o[n // 2 - 1] + o[n // 2]) / 2), "pct": round(100 * ate[-1] / A[r], 3),
                  "media": r1(sum(H[r]) / len(H[r])), "pior": [h["anos"][H[r].index(mx)], r1(mx)] if mx >= .05 else None, "mais": [top[r][1], r1(top[r][0])] if r in top else None}
    return {"mes": u, "ref": [ref[0], ref[-1]], "hist": [h["anos"][0], h["anos"][-1]], "por": out}


@parte("tend")
def tendencia():
    t = ler("clima/tendencia.json")
    p = ler("clima/pesos.json")
    nomes, cels = p["nomes"]["rpga"], p["n"]["rpga"]
    out = {}
    for hz in t["horizontes"]:
        d = t["nmme"]["prate"].get(hz["id"])
        if not d:
            continue
        for i, nm in enumerate(nomes):
            if nm in out and hz["id"] in out[nm]:
                continue
            res = {}
            for c in ("pb", "pn", "pa"):
                par = [(d[c][cel], w) for cel, w in cels[i] if d[c][cel] is not None]
                sw = sum(w for _, w in par)
                res[c] = round(sum(v * w for v, w in par) / sw) if sw > 0.25 else None
            if res["pb"] is not None:
                out.setdefault(nm, {})[hz["id"]] = res
    # sinal: o acerto do modelo no estado passa do que a sorte daria? (teste do robô da tendência; None = sem o teste)
    campo = ((t.get("skill_nmme") or {}).get("campo") or {}).get("prate") or {}
    return {"horizontes": [{"id": h["id"], "curto": h.get("curto"), "nome": h.get("nome"), "sinal": (campo.get(h["id"]) or {}).get("ok")} for h in t["horizontes"]],
            "por": out}


def main():
    partes = {"prev": prevista(), "chuva": chuva(), "merge": merge(), "rios": rios(), "seca": seca(), "solo": solo(), "veg": veg(), "fogo": fogo(), "queima": queima(), "tend": tendencia()}
    fichas = []
    for r in RPGAS:
        n = r["nome"]
        fi = dict(r)
        fi["municipios"] = MUNS[n]
        for nome, p in partes.items():
            fi[nome] = (p or {}).get("por", {}).get(n)
        fichas.append(fi)
    meta = {nome: {a: b for a, b in (p or {}).items() if a != "por"} if p else None for nome, p in partes.items()}
    out = {"gerado_em": datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=-3))).strftime("%Y-%m-%dT%H:%M-03:00"),
           "fontes": meta, "erros": ERROS, "rpga": fichas}
    os.makedirs(os.path.dirname(SAIDA), exist_ok=True)
    tmp = SAIDA + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, SAIDA)
    print("rpga/resumo.json: %d RPGA, partes com erro: %s" % (len(fichas), ", ".join(ERROS) or "nenhuma"))


if __name__ == "__main__":
    main()
