"""Índice das perguntas do painel Chuva nas estações -> <pasta>/perguntas.json e <pasta>/exc.json

A série diária completa tem dezenas de arquivos (um por ano). Para responder na hora "qual a maior chuva em um dia em X" sem baixar
tudo, este script guarda, por estação:
  est     [primeiro mês, maior chuva diária de cada mês, dia em que ocorreu, dias com chuva (>= 1 mm) de cada mês]
  fortes  dias com 40 mm ou mais: [dias desde 1969-01-01, mm]
  secas   as 12 maiores sequências de dias com dado e menos de 1 mm: [início (dias desde 1969-01-01), quantos dias]
  (exc.json) o que está fora do comum em estações com 15 anos ou mais de dado: [[tipo, texto, valor], ...] (tipo: "seco", "chuvoso", "dia", "estio")
  agora   [último dia com 1 mm ou mais, último com 10 mm ou mais, dias seguidos sem chuva até o último dado, último dia com dado]
Dia sem dado interrompe a sequência seca. Só biblioteca padrão.
Uso: python estacoes/resume_perguntas.py <pasta com estacoes.json e diario/>
"""
import datetime as dt
import glob
import json
import os
import sys

FORTE, SECO, NSECAS = 40.0, 1.0, 12
D0 = dt.date(1969, 1, 1)


MESES = "janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro".split()
ANOS_MIN = 15


def fora_do_comum(d, secas, estio, ult):
    """d: {dia: mm} da estação; secas: todas as sequências secas; estio: dias secos até hoje; ult: último dia com dado da rede"""
    out, k1 = [], max(d)
    if ult - k1 > 7:
        return out
    hoje = D0 + dt.timedelta(days=ult); fim = hoje.replace(day=1) - dt.timedelta(days=1)       # último mês completo
    T = {}
    for k, x in d.items():
        t = D0 + dt.timedelta(days=k)
        if t.month == fim.month:
            v = T.setdefault(t.year, [0.0, 0]); v[0] += x; v[1] += 1
    ok = {a: v[0] for a, v in T.items() if v[1] >= .95 * fim.day}
    if fim.year in ok and len(ok) > ANOS_MIN:
        v = ok.pop(fim.year); n = len(ok) + 1; nome = MESES[fim.month - 1]
        if v < min(ok.values()) - .05:
            out.append(["seco", "%s de %d foi o mais seco em %d anos de dado (desde %d)" % (nome, fim.year, n, min(ok)), round(v, 1)])
        elif v > max(ok.values()) + .05:
            out.append(["chuvoso", "%s de %d foi o mais chuvoso em %d anos de dado (desde %d)" % (nome, fim.year, n, min(ok)), round(v, 1)])
    anos = len({(D0 + dt.timedelta(days=k)).year for k in d})
    if anos >= ANOS_MIN and len(d) >= ANOS_MIN * 300:
        r = max(range(ult - 9, ult + 1), key=lambda k: d.get(k, -1))
        if d.get(r, -1) >= FORTE and d[r] >= max(d.values()):
            t = D0 + dt.timedelta(days=r)
            out.append(["dia", "a chuva de %s foi a maior em um dia em %d anos de dado" % (t.strftime("%d/%m/%Y"), anos), round(d[r], 1)])
        ant = max([n for i, n in secas if i + n <= ult - 30], default=0)
        if estio >= 30 and estio > ant:
            out.append(["estio", "%d dias seguidos sem chuva, a maior sequência em %d anos de dado" % (estio, anos), estio])
    return out


def main():
    p = sys.argv[1]
    S = {}                                       # estação -> {dia desde 1969: mm}
    for f in sorted(glob.glob(os.path.join(p, "diario", "*.json"))):
        j = json.load(open(f, encoding="utf-8"))
        k0 = (dt.date(j["ano"], 1, 1) - D0).days
        for c, v in j["est"].items():
            d = S.setdefault(c, {})
            for i, x in enumerate(v):
                if x is not None:
                    d[k0 + i] = x
    out = {"base": D0.isoformat(), "forte": FORTE, "est": {}, "fortes": {}, "secas": {}, "agora": {}}
    exc = {}
    ult = max((max(d) for d in S.values() if d), default=0)
    n1 = lambda x: int(x) if x == int(x) else round(x, 1)
    for c, d in S.items():
        if not d:
            continue
        ks = sorted(d)
        meses = {}
        for k in ks:
            dia = D0 + dt.timedelta(days=k); x = d[k]
            m = meses.setdefault(dia.year * 12 + dia.month - 1, [None, None, 0])
            if m[0] is None or x > m[0]:
                m[0], m[1] = x, dia.day
            m[2] += x >= SECO
        a, b = min(meses), max(meses)
        lin = [meses.get(m) for m in range(a, b + 1)]
        out["est"][c] = ["%04d-%02d" % (a // 12, a % 12 + 1), [None if m is None else n1(m[0]) for m in lin], [None if m is None else m[1] for m in lin], [None if m is None else m[2] for m in lin]]
        f = [[k, n1(d[k])] for k in ks if d[k] >= FORTE]
        if f:
            out["fortes"][c] = f
        secas, ini, ant = [], None, None
        for k in ks + [None]:
            if k is not None and d[k] < SECO and ini is not None and k == ant + 1:
                ant = k; continue
            if ini is not None:
                secas.append([ini, ant - ini + 1]); ini = None
            if k is not None and d[k] < SECO:
                ini = ant = k
        secas.sort(key=lambda t: (-t[1], t[0]))
        if secas and secas[0][1] >= 5:
            out["secas"][c] = [x for x in secas[:NSECAS] if x[1] >= 5]
        u1 = max((k for k in ks if d[k] >= SECO), default=None); u10 = max((k for k in ks if d[k] >= 10), default=None)
        fim, n = ks[-1], 0
        while fim - n in d and d[fim - n] < SECO:
            n += 1
        out["agora"][c] = [u1, u10, n, fim]
        x = fora_do_comum(d, secas, n, ult)
        if x:
            exc[c] = x
    dest = os.path.join(p, "perguntas.json")
    with open(dest + ".tmp", "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(dest + ".tmp", dest)
    with open(os.path.join(p, "exc.json"), "w", encoding="utf-8") as f:      # pequeno: o painel lê logo que abre
        json.dump({"dia": (D0 + dt.timedelta(days=ult)).isoformat(), "est": exc}, f, ensure_ascii=False, separators=(",", ":"))
    print("perguntas.json: %d estações, %d fora do comum, %d kB" % (len(out["est"]), len(exc), os.path.getsize(dest) // 1024))


if __name__ == "__main__":
    main()