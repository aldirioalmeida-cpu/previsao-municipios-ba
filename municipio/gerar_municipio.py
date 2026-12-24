"""Meu município -> municipio/resumo.json (ramo dados-municipio)

Junta, para cada um dos 417 municípios, o que os outros robôs já publicaram: previsão de 7 dias, chance de chuva, alertas automáticos,
rios, onda do São Francisco, reservatórios, chuva observada, seca, umidade do solo, vegetação, fogo, área queimada, campo,
mar e qualidade do ar. Não baixa nada de fora do repositório.
Usa as funções do robô da página inicial (inicio/gerar_inicio.py): mesmos limites de alerta e as mesmas cotas dos rios.
Cada parte é independente: se uma fonte falhar, ela fica de fora e aparece em "erros".
Uso: python municipio/gerar_municipio.py   (na raiz do repositório)
"""
import datetime
import json
import os
import re
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RAIZ, "inicio"))
import gerar_inicio as G   # noqa: E402

SAIDA = os.path.join(RAIZ, "municipio", "resumo.json")
HOJE = G.AGORA.date()
M = {}          # chave do município -> registro
TOP = {}        # datas e legendas comuns


def dados(ramo, arq):
    """arquivo pelo commit do info.json do ramo (o raw do ramo fica até 5 min em cache)"""
    try:
        return G.baixar(G.RAW + G.ler(ramo, "info.json")["commit"] + "/" + arq)
    except Exception:
        return G.ler(ramo, arq)


def reg(nome):
    k = G.chave(nome)
    return M.get({"lafayettecoutinho": "lafaietecoutinho"}.get(k, k))     # grafia do Monitor de Secas


def corta(v, i0, n=7):
    v = v or []
    return [v[i] if 0 <= i < len(v) else None for i in range(i0, i0 + n)]


@G.parte("previsao")
def previsao():
    p = dados("dados-previsao", "previsao.json")
    i0 = next((i for i, d in enumerate(p["datas"]) if d >= HOJE.isoformat()), len(p["datas"]))
    dias = p["datas"][i0:]
    TOP["prev"] = {"em": p.get("gerado_em"), "datas": dias}
    for nome, m in p["municipios"].items():
        r = M.setdefault(G.chave(nome), {"n": nome, "ll": [round(x, 3) for x in m["ll"]]})
        # por dia: mín, máx, chuva (mm), código do tempo, umidade mínima, UV, rajada, nebulosidade
        cols = [m["min"], m["max"], m["mm"], m["c"], m["urmin"], m.get("uv"), m.get("raj"), m.get("n")]
        r["d"] = [[c[i] if c and i < len(c) else None for c in cols] for i in range(i0, len(p["datas"]))]


@G.parte("chance")
def chance():
    c = dados("dados-chance", "chance/chance.json")
    i0 = next((i for i, d in enumerate(c["dias"]) if d >= HOJE.isoformat()), len(c["dias"]))
    TOP["chance"] = {"datas": c["dias"][i0:], "rodada": c.get("rodada"), "limiares": c["limiares"]}
    for i, nome in enumerate(c["mun"]):
        r = reg(nome)
        if r:
            r["ch"] = {k: v[i][i0:] for k, v in c["p"].items()}


@G.parte("alertas")
def alertas():
    """mesmos limites do painel de alertas, do pior ponto do município (ECMWF)"""
    e = dados("dados-previsao", "extremos.json")
    ec = e["modelos"]["ecmwf"]
    idx = [i for i, d in enumerate(e["datas"]) if d >= HOJE.isoformat()]
    TOP["alertas"] = {"datas": [e["datas"][i] for i in idx], "rodada": ec.get("rodada"), "tipos": {t[0]: [t[1], t[3]] for t in G.TIPOS}}
    for nome, x in ec["municipios"].items():
        r = reg(nome)
        if not r:
            continue
        out = []
        for i in idx:
            dia = {}
            for tid, _n, ks, _u in G.TIPOS:
                for k in ks:
                    if k == "trov":
                        a = x.get("trov")
                        v, n = None, (int(round(a[i])) if a and a[i] is not None else None)
                    else:
                        a = x.get(G.VARS[k][0])
                        v = a[i] if a else None
                        n = G.nivel(k, v)
                    if n and n > dia.get(tid, [0])[0]:
                        dia[tid] = [n, v] + (["em 6 h"] if k == "chuva6" else [])
            out.append(dia)
        r["al"] = out


@G.parte("fogo")
def fogo():
    x = dados("dados-risco", "risco/risco.json")
    idx = [i for i, d in enumerate(x["datas"]) if d >= HOJE.isoformat()]
    TOP["fogo"] = {"datas": [x["datas"][i] for i in idx], "classes": x["classes"]}
    for j, nome in enumerate(x["mun"]):
        r = reg(nome)
        if r:
            r["fg"] = [x["classe"][j][i] for i in idx]


@G.parte("focos24")
def focos():
    f = G.focos()
    if not f:
        raise RuntimeError(G.ERROS.get("focos", "sem focos"))
    TOP["focos"] = {"ate": f["ate"], "sat": f["satelite"]}
    for k, r in M.items():
        r["fo"] = f["por_mun"].get(k, 0)


@G.parte("rios")
def rios():
    refs = G.ler(None, "fluvio/cotas_referencia.json")["estacoes"]
    for s in G._fluvio():
        r = reg(s.get("mun")) if s.get("mun") else None
        if not r or s.get("cota") is None or G.idade_h(s.get("t")) > 24:
            continue
        c, v = refs.get(s["c"]) or {}, s["cota"]
        sit = "semref" if not c else "emergencia" if c.get("emergencia") is not None and v >= c["emergencia"] else \
            "alerta" if c.get("alerta") is not None and v >= c["alerta"] else "atencao" if c.get("atencao") is not None and v >= c["atencao"] else \
            "seca" if c.get("estiagem") is not None and v < c["estiagem"] else "normal"
        # código, estação, rio, nível (cm), vazão, situação, tendência, hora, marca (usina, maré, captação, verificação)
        r.setdefault("ri", []).append([s["c"], s["n"], s.get("rio"), v, s.get("vazao"), sit, s.get("tend") if G.idade_h(s.get("t")) <= 6 else None,
                                       s["t"][:16], (s.get("obs") or {}).get("k") if isinstance(s.get("obs"), dict) else bool(s.get("obs"))])


def municipios_de(txt):
    """registros dos municípios de um açude: "Sobradinho/Casa Nova/Remanso", "Anagé-Caraíbas", "Glória/Rodelas (BA) e Petrolândia (PE)" """
    r = reg(txt or "")
    if r:
        return [r]                      # inclui nomes com hífen, como Xique-Xique
    out = []
    for p in re.split(r"/|-| e ", re.sub(r"\((?!PE)[^)]*\)", "", txt or "")):
        r = reg({"livramento": "Livramento de Nossa Senhora"}.get(G.chave(p), p)) if "(" not in p else None
        if r and r not in out:
            out.append(r)
    return out


@G.parte("reservatorios")
def reservatorios():
    a = dados("dados-reservatorios", "reservatorios/atual.json")
    nomes = {f[0]: f[1] for f in a["faixas"]}
    for s in a["reservatorios"]:
        u = s.get("u")
        if u and u.get("pct") is not None and s.get("est") != "parado":     # sem leitura há mais de 30 dias: fica de fora
            achou = municipios_de(s.get("municipio"))
            if not achou:
                print("aviso: município não reconhecido no açude %s: %s" % (s["nome"], s.get("municipio")), file=sys.stderr)
            for r in achou:     # o último campo diz se a % é do volume útil (ONS) ou do volume total (SAR)
                r.setdefault("re", []).append([s["cod"], s["nome"], round(u["pct"], 1), u["d"], nomes.get(s.get("fx")), (s.get("v30") or {}).get("pp"), s.get("est"), 1 if s.get("fonte") == "ONS" else 0])


@G.parte("chuva24")
def chuva24():
    c = G.chuva()
    if not c:
        raise RuntimeError(G.ERROS.get("chuva", "sem estações"))
    TOP["est"] = {"ini": c["ini"], "fim": c["fim"]}
    for k, mm in c["por_mun"].items():
        if k in M:
            M[k]["e24"] = mm


@G.parte("chuva_mes")
def chuva_mes():
    """acumulado do mês pelo MERGE (satélite corrigido com pluviômetros) e a normal do mês inteiro (CHIRPS 1991-2020)"""
    c = dados("dados-merge", "chuva/merge.json")
    ini, fim = datetime.date.fromisoformat(c["inicio"]), datetime.date.fromisoformat(c["fim"])
    n = (fim - ini).days + 1
    j0 = (fim.replace(day=1) - ini).days
    TOP["chuva"] = {"fim": c["fim"], "dado_ate": c.get("dado_ate")}
    for i, nome in enumerate(c["mun"]):
        r = reg(nome)
        v = c["v"][i][:n]
        if not r or not v:
            continue
        mes = [x for x in v[max(0, j0):] if x is not None]
        seco = 0
        for x in reversed(v):
            if x is None or x >= 1:
                break
            seco += 1
        r["cm"] = [round(sum(mes), 1), len(mes), seco, seco >= len(v)]     # mm no mês, dias com dado, dias seguidos sem chuva (< 1 mm)


@G.parte("seca")
def seca():
    s = dados("dados-secas", "secas/secas.json")
    ok = [k for k, x in enumerate(s["pior"]) if x]   # mês sem dado por município (arquivo da ANA ilegível) não conta
    u = ok[-1]; ant = ok[-2] if len(ok) > 1 else u
    TOP["seca"] = {"mes": s["meses"][u]["m"], "pub": s["meses"][u].get("pub")}
    for i, m in enumerate(s["municipios"]):
        r = reg(m["n"])
        if r:
            r["reg"], r["ter"], r["rpga"] = m.get("reg"), m.get("ter"), m.get("rpga")
            # "pior" vai de -1 (sem seca) a 4 (S4); aqui 0 = sem seca ... 5 = S4, na ordem dos percentuais
            r["se"] = [s["pior"][u][i] + 1, [round(x) for x in s["pct"][u][i]], s["pior"][ant][i] + 1]


@G.parte("solo")
def solo():
    """percentil da umidade (0 = mais seco, 100 = mais úmido, contra 1948-2014) na última semana e quatro semanas antes"""
    s = dados("dados-solo", "solo/atual.json")
    u = len(s["datas"]) - 1
    a = u - 4 if u >= 4 else None
    TOP["solo"] = {"data": s["datas"][u], "antes": s["datas"][a] if a is not None else None}
    for i, nome in enumerate(s["mun"]):
        r = reg(nome)
        v = [s["v"][k][i][u] for k in ("sup", "raiz", "sub")]
        if r and any(x is not None for x in v):
            r["so"] = v + [s["v"][k][i][a] if a is not None else None for k in ("sup", "raiz", "sub")]


# margem do São Francisco entre Malhada e Barra: réguas que valem para cada cidade (a dela ou as vizinhas, rio acima e rio abaixo)
MARGEM = {"Malhada": ["45298000"], "Carinhanha": ["45298000"], "Serra do Ramalho": ["45298000", "45480000"], "Bom Jesus da Lapa": ["45480000"],
          "Sítio do Mato": ["45480000", "46360000"], "Paratinga": ["45480000", "46360000"], "Ibotirama": ["45480000", "46360000"],
          "Muquém do São Francisco": ["45480000", "46360000"], "Morpará": ["46360000"], "Barra": ["46998000"]}


@G.parte("onda")
def onda():
    """subida ou descida do São Francisco prevista pelas réguas rio acima (robô onda/gerar_onda.py)"""
    o = dados("dados-onda", "onda/onda.json")
    est = {}
    for e in o["est"]:
        if e["uf"] != "BA" or e.get("m") is None or G.idade_h(e["t"]) > 24:
            continue
        p = e.get("prev") or {}
        pico = min((q for w in o["ondas"] if w["tipo"] == "p" for q in w["p"] if q[0] == e["c"] and q[3] == "esperado" and q[1][:10] >= HOJE.isoformat()),
                   key=lambda q: q[1], default=None)
        # dias à frente, mudança prevista (cm) e faixa em que caem 8 de cada 10 casos
        est[e["c"]] = {"n": e["n"], "t": e["t"], "m": round(e["m"]), "d1": e.get("d1"), "cotas": e.get("cotas") or {}, "t0": p.get("t"), "n0": p.get("n0"),
                       "h": [h[:4] for h in p.get("h") or []], "pico": [pico[1], pico[2]] if pico else None}
    if not est:
        raise RuntimeError("nenhuma régua da Bahia com leitura nas últimas 24 h")
    TOP["onda"] = {"ate": o["dado_ate"], "est": est}
    for nome, cs in MARGEM.items():
        r = reg(nome)
        cs = [c for c in cs if c in est]
        if r is None:
            raise RuntimeError("município não reconhecido: " + nome)
        if cs:
            r["on"] = cs


def meio(v):
    v = sorted(v)
    n = len(v)
    return None if not n else v[n // 2] if n % 2 else (v[n // 2 - 1] + v[n // 2]) / 2


@G.parte("queimada")
def queimada():
    """área queimada (ha), MapBiomas: Monitor do Fogo (mensal, desde 2019) e Coleção 5.1 (anual, 1985-2025). As duas não se emendam."""
    q, h = dados("dados-queimadas", "queimadas/mensal.json"), dados("dados-queimadas", "queimadas/historico.json")
    u = q["meses"][-1]
    ano, um = int(u[:4]), int(u[5:])
    ref = [a for a in sorted({int(m[:4]) for m in q["meses"]}) if a < ano]
    TOP["queima"] = {"mes": u, "ref": [ref[0], ref[-1]], "hist": [h["anos"][0], h["anos"][-1]], "grupos": q["grupos"]}
    pos = {m: i for i, m in enumerate(q["meses"])}
    uso = q["uso_ano"].get(str(ano)) or {}
    for cod, v in q["mun"].items():
        r = reg(q["nomes"][cod])
        if not r:
            continue
        ate = lambda a: sum(v[pos["%d-%02d" % (a, m)]] for m in range(1, um + 1))
        x = ate(ano)
        g = max((uso.get(cod) or {}).items(), key=lambda t: t[1], default=None)
        hv = h["mun"].get(cod)
        k = max(range(len(hv)), key=lambda i: hv[i]) if hv and max(hv) >= .05 else None
        # no ano, último mês, valor do meio dos outros anos nos mesmos meses, km2, cobertura que mais queimou e a sua parte (%);
        # na Coleção 5.1: média por ano, pior ano e o valor dele
        r["aq"] = [round(x, 1), v[-1], round(meio([ate(a) for a in ref]), 1), q["area"][cod], g[0] if g and x else None, round(100 * g[1] / sum(uso[cod].values())) if g and x else None,
                   round(sum(hv) / len(hv), 1) if hv else 0, h["anos"][k] if k is not None else None, hv[k] if k is not None else None]


@G.parte("vegetacao")
def vegetacao():
    v = dados("dados-vegetacao", "vegetacao/semanal.json")
    TOP["veg"] = {"data": v["datas"][-1], "sem": v["semanas"][-1]}
    for i, nome in enumerate(v["mun"]):
        r = reg(nome)
        if r and v["vhi"][i][-1] is not None:
            r["vg"] = [round(v["vhi"][i][-1]), round(v["est"][i][-1] or 0), round(v["vhi"][i][-5]) if len(v["vhi"][i]) >= 5 and v["vhi"][i][-5] is not None else None]


def plantio(nm, chuva, bal, solo):
    """igual a plantio() em pagina/agro-v1.js: 0 favorável, 1 atenção, 2 desfavorável, 3 fora da estação chuvosa"""
    if nm is None:
        return None
    if nm < 50:
        return 3
    c, b = [x for x in chuva if x is not None], [x for x in bal if x is not None]
    if not c:
        return None
    c7, b7 = sum(c), sum(b)
    s = [x for x in solo if x is not None]
    so = sum(s) / len(s) if s else None
    if c7 >= 25 and b7 >= 0 and (so is None or so >= 20):
        return 0
    return 1 if c7 >= 15 or (so is not None and so >= 20 and c7 >= 5) else 2


@G.parte("campo")
def campo():
    a = dados("dados-previsao", "agro.json")
    i0 = next((i for i, d in enumerate(a["datas"]) if d >= HOJE.isoformat()), 0)
    TOP["campo"] = {"datas": a["datas"][i0:], "em": a.get("gerado_em")}
    mes = HOJE.month - 1
    for nome, m in a["municipios"].items():
        r = reg(nome)
        if not r:
            continue
        nm = (m.get("nm") or [None] * 12)[mes]
        solo = [None if x is None or y is None else (7 * x + 21 * y) / 28 * 100 for x, y in zip(m["sm1"], m["sm2"])]
        r["nm"] = nm
        r["ca"] = {"pl": plantio(nm, m["chuva"], m["bal"], solo), "man": m["man"][i0:], "h": m["horas"][i0:], "jan": m["jan"][i0:]}
        if m.get("pv"):
            r["ca"].update({"pv": m["pv"][i0 * 24:(i0 + 3) * 24], "it": m["it"][i0:], "ih": m["ih"][i0:]})


@G.parte("zarc")
def zarc():
    """culturas de sequeiro com plantio indicado no decêndio de hoje (risco de até 40%), sem as linhas de produção de pomar formado"""
    z = dados("dados-zarc", "zarc_ba.json")
    dec = (HOJE.month - 1) * 3 + (0 if HOJE.day <= 10 else 1 if HOJE.day <= 20 else 2)
    TOP["zarc"] = {"dec": dec}
    risco = {"2": 20, "3": 30, "4": 40}
    for cod, por in z["mun"].items():
        r = reg(z["nomes"].get(cod))
        if not r:
            continue
        out = {}
        for i, s in por.items():
            c = z["culturas"][int(i)]
            if c["manejo"] != "Sequeiro" or "rodu" in c["nome"].lower() or s[dec] not in risco:
                continue
            out[c["nome"]] = min(risco[s[dec]], out.get(c["nome"], 99))
        r["za"] = sorted(([n, x] for n, x in out.items()), key=lambda t: (t[1], t[0]))


@G.parte("mar_mun")
def mar():
    m = G.mar()
    if not m:
        raise RuntimeError(G.ERROS.get("mar", "sem mar"))
    TOP["mar"] = {"em": m["gerado_em"], "datas": G.DIAS}
    for k, v in m["por_mun"].items():
        if k in M:
            M[k]["ma"] = v


@G.parte("ar")
def ar():
    a = dados("dados-ar", "ar/status.json")
    TOP["ar"] = {"em": a["gerado_em"]}
    for s in a["estacoes"]:
        r = reg(s.get("municipio"))
        if r and s.get("pior") and G.idade_h((s.get("ultima") or "").replace(" ", "T")) <= 12:
            r.setdefault("ar", []).append([s["nome"], round(s["pior"]["iqar"]), s["pior"]["classe"], s["pior"]["pol"], s["ultima"].replace(" ", "T")])


def main():
    previsao()
    if len(M) != 417:
        raise SystemExit("::error::previsão com %d municípios" % len(M))
    for f in (chance, alertas, fogo, focos, rios, reservatorios, chuva24, chuva_mes, seca, solo, onda, vegetacao, queimada, campo, zarc, mar, ar):
        f()
    out = {"v": 1, "gerado_em": G.AGORA.strftime("%Y-%m-%dT%H:%M-03:00"), "t": TOP,
           "mun": sorted(M.values(), key=lambda r: G.chave(r["n"])), "erros": G.ERROS}
    tmp = SAIDA + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, SAIDA)
    print("municipio/resumo.json: %d kB, partes com erro: %s" % (os.path.getsize(SAIDA) // 1024, ", ".join(G.ERROS) or "nenhuma"))


if __name__ == "__main__":
    main()
