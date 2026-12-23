"""
Resumo do histórico de cada estação do painel Rios, para a caixa de perguntas e para o destaque "Fora do comum".
Lê <pasta>/estacoes.json e <pasta>/hist/<cod>.json (série limpa) e grava <pasta>/perguntas.json. Só biblioteca padrão.

  est[c] = {i, f: 1º e último dia; n: dias; z: dia da última troca da régua (se houve);
            mx, mn: [valor, dia] do maior e do menor nível médio diário (só depois da troca da régua);
            qi: 1º dia com vazão; qn: dias; qx, qm: [valor, dia] da maior e da menor vazão;
            exc: {k: "q" (vazão) ou "n" (nível), s: -1 (baixo) ou 1 (alto), v: valor de agora, t: texto, a: anos de dado, g: 1, 2 ou 3}}
  exc só existe quando o valor de agora é o menor (ou o maior) em 5 anos ou mais, ou, para o mês, em 10 anos ou mais.
  A vazão tem preferência: não depende do zero da régua. Sem vazão, usa o nível depois da última troca da régua.
Uso: python3 fluvio/resume_perguntas.py dados/fluvio
"""
import datetime as dt, json, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import historico as hz

# réguas que mudaram de zero (reguas_e_cotas_para_conferir, 23/12/2026): dia da última troca
QUEBRAS = {"46455000": "2012-02-02", "45840000": "2016-05-03", "46550000": "2003-11-01", "53880000": "2016-05-06", "50290000": "2023-01-26",
           "50520000": "2021-05-20", "46998000": "2014-10-01", "45480000": "2014-10-16", "45298000": "2014-06-13", "53630000": "2019-10-23",
           "51890000": "2015-01-01", "47228900": "2017-12-01", "50912250": "2019-01-01", "45960001": "2001-08-08", "54945000": "2015-11-13",
           "45910001": "2019-10-17", "46490000": "2016-06-01", "46610000": "2004-10-19", "45170001": "2017-07-06"}
MESES = "janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro".split()
EPISODIO = 60       # dias antes de hoje que não contam na procura da última vez (é o mesmo episódio)


def extremos(s):
    k = sorted(s)
    a = max(k, key=lambda d: (s[d], d)); b = min(k, key=lambda d: (s[d], -int(d.replace("-", ""))))
    return [round(s[a], 2), a], [round(s[b], 2), b]


def cobertura(s, de, ate):
    n = (dt.date.fromisoformat(ate) - dt.date.fromisoformat(de)).days + 1
    return sum(1 for d in s if de <= d <= ate) / max(1, n)


def fora_do_comum(s, v, hoje, k):
    """compara o valor de agora com a série diária: devolve o destaque ou None"""
    lim = (hoje - dt.timedelta(days=EPISODIO)).isoformat()
    a = {d: x for d, x in s.items() if d < lim}
    if not a or v is None:
        return None
    ini = min(a); por = {}
    for d in a:
        por[d[:4]] = por.get(d[:4], 0) + 1
    anos = sum(1 for n in por.values() if n >= 250)
    if anos < 10:
        return None
    nome = "vazão" if k == "q" else "nível"
    mes = "%02d" % hoje.month
    no_mes = {}
    for d, x in a.items():
        if d[5:7] == mes:
            no_mes.setdefault(int(d[:4]), []).append(x)
    no_mes = {y: x for y, x in no_mes.items() if len(x) >= 20 and y < hoje.year}
    for lado, adj in ((-1, "menor"), (1, "maior")):
        bate = (lambda x: x <= v) if lado < 0 else (lambda x: x >= v)
        ds = [d for d, x in a.items() if bate(x)]
        if not ds and cobertura(a, ini, lim) >= .7:
            return {"k": k, "s": lado, "v": v, "a": anos, "g": 3, "t": "%s %s desde o início da série, em %s" % (adj, nome, ini[:4])}
        if ds:
            u = max(ds)
            if (hoje - dt.date.fromisoformat(u)).days >= 5 * 365 and cobertura(a, u, lim) >= .7:
                return {"k": k, "s": lado, "v": v, "a": anos, "g": 2, "t": "%s %s desde %s de %s" % (adj, nome, MESES[int(u[5:7]) - 1], u[:4])}
        if len(no_mes) >= 10:
            ys = [y for y, x in no_mes.items() if any(bate(q) for q in x)]
            if not ys:
                return {"k": k, "s": lado, "v": v, "a": len(no_mes), "g": 2, "t": "%s %s já %s em %s (%d anos de dado, desde %d)" % (adj, nome, "medida" if k == "q" else "medido", MESES[hoje.month - 1], len(no_mes), min(no_mes))}
            u = max(ys)
            if hoje.year - u >= 10 and sum(1 for y in no_mes if y > u) >= .7 * (hoje.year - u - 1):
                return {"k": k, "s": lado, "v": v, "a": len(no_mes), "g": 1, "t": "%s %s para %s desde %d" % (adj, nome, MESES[hoje.month - 1], u)}
    return None


def usina(e):
    """operada por usina: a vazão segue a operação, não o rio"""
    return e.get("rede") == "Setor Elétrico" or e["n"].lower().startswith(("uhe", "uhes", "pch", "cgh"))


def vazao24(P, c):
    """vazão média das últimas 24 h (série horária), com pelo menos 12 leituras; senão None"""
    try:
        s = json.load(open(os.path.join(P, "serie", c + ".json"), encoding="utf-8")).get("vazao") or []
    except Exception:  # noqa
        return None
    u = max((i for i, v in enumerate(s) if v is not None), default=-1)
    v = [x for x in s[max(0, u - 23):u + 1] if x is not None]
    return round(sum(v) / len(v), 2) if len(v) >= 12 and len(s) - u <= 24 else None


def dentro(x, y, anel):
    d, j = False, len(anel) - 1
    for i in range(len(anel)):
        (xi, yi), (xj, yj) = anel[i][:2], anel[j][:2]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            d = not d
        j = i
    return d


def lugares(E):
    """RPGA e sub-bacias de cada estação, pela mesma regra do painel (fluvio/painel.js): serve ao campo "Pergunte", que não carrega o mapa"""
    cam = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "estacoes", "camadas")
    rp, sb = (json.load(open(os.path.join(cam, f), encoding="utf-8"))["f"] for f in ("rpga.json", "subbacias.json"))
    out = {}
    for e in E:
        if e.get("la") is None:
            continue
        x, y = e["lo"], e["la"]
        r = next((f["n"] for f in rp if any(dentro(x, y, a) for a in f["g"])), None)
        if r is None:
            d, n = min((min((q[0] - x) ** 2 + (q[1] - y) ** 2 for a in f["g"] for q in a), f["n"]) for f in rp)
            r = n if d <= .01 else None
        out[e["c"]] = [r, [f["n"] for f in sb if any(dentro(x, y, a) for a in f["g"])]]
    return out


def main(P):
    E = json.load(open(os.path.join(P, "estacoes.json"), encoding="utf-8"))
    ref = max((e["t"] for e in E if e.get("t")), default=None)
    hoje = dt.date.fromisoformat(ref[:10]) if ref else dt.date.today()
    marcas = {}
    try:
        marcas = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "marcas_estacoes.json"), encoding="utf-8")).get("estacoes", {})
    except Exception:  # noqa
        pass
    out, nx = {}, 0
    for e in E:
        p = os.path.join(P, "hist", e["c"] + ".json")
        if not os.path.exists(p):
            continue
        h = hz.le_limpo(p); di, vz = h["diario"], h["vazao"]
        if not di and not vz:
            continue
        r = {}; z = QUEBRAS.get(e["c"]); n = {d: v for d, v in di.items() if not z or d >= z}
        if di:
            r.update(i=min(di), f=max(di), n=len(di))
            if z:
                r["z"] = z
            if n:
                r["mx"], r["mn"] = extremos(n)
        vz = {d: v for d, v in vz.items() if v is not None and v >= 0}
        if len(vz) >= 300:      # vazão impossível: mais de 10 vezes o valor que só 1 em cada 1.000 dias supera
            o = sorted(vz.values()); lim = 10 * o[int(.999 * (len(o) - 1))]
            if lim > 0:
                vz = {d: v for d, v in vz.items() if v <= lim}
        if vz:
            r.update(qi=min(vz), qf=max(vz), qn=len(vz)); r["qx"], r["qm"] = extremos(vz)
        # destaque: só rio (não açude nem barramento), leitura de até 24 h, sem maré nem sensor marcado
        velho = not e.get("t") or (dt.datetime.fromisoformat(ref) - dt.datetime.fromisoformat(e["t"])).total_seconds() > 86400
        if not velho and e.get("tipo") != "reservatorio" and not usina(e) and marcas.get(e["c"], {}).get("k") not in ("mare", "verif"):
            x, q24 = None, vazao24(P, e["c"])
            if q24 is not None:
                r["q24"] = q24
            if len(vz) >= 3000:
                x = fora_do_comum(vz, q24, hoje, "q")
            elif n:
                x = fora_do_comum(n, e.get("m24"), hoje, "n")
            if x:
                r["exc"] = x; nx += 1
        out[e["c"]] = r
    with open(os.path.join(P, "perguntas.json"), "w", encoding="utf-8") as f:
        try:
            loc = lugares(E)
        except Exception as x:  # noqa
            loc = {}; print("aviso: RPGA das estações não calculada:", x)
        json.dump({"dia": hoje.isoformat(), "est": out, "loc": loc}, f, ensure_ascii=False, separators=(",", ":"))
    print("perguntas.json: %d estações, %d fora do comum, %.0f kB" % (len(out), nx, os.path.getsize(os.path.join(P, "perguntas.json")) / 1024))
    return out, E


if __name__ == "__main__":
    main(sys.argv[1])
