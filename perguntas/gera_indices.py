"""Índices pequenos para o campo "Pergunte" (perguntas/*.js) -> perguntas/satelite.json, focos.json e ceurh.json (ramo dados-municipio)

Os arquivos dos painéis são grandes para baixar por uma pergunta. Aqui ficam só os números que as respostas usam:
  satelite.json  chuva mensal do CHIRPS por município desde 1981, em mm inteiros, e o mês em andamento
  focos.json     focos por município e mês desde 2003 (satélite de referência) e, dia a dia, os últimos 60 dias
  ceurh.json     contagens do cadastro por município e por RPGA. Nunca leva nome, documento, empreendimento, portaria nem coordenada;
                 município com menos de 5 registros só leva o total
Cada parte é independente: se uma falhar, fica a versão publicada antes. Só biblioteca padrão. Não baixa nada de fora do repositório.
Uso: python perguntas/gera_indices.py   (na raiz do repositório)
"""
import collections
import datetime as dt
import json
import os
import sys
import urllib.request

RAW = "https://raw.githubusercontent.com/aldirioalmeida-cpu/previsao-municipios-ba/"
AQUI = os.path.dirname(os.path.abspath(__file__))
MINIMO = 5


def baixar(u):
    with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "inema-perguntas"}), timeout=180) as r:
        return json.load(r)


def base(ramo):
    try:
        return RAW + baixar(RAW + ramo + "/info.json")["commit"] + "/"
    except Exception:  # noqa
        return RAW + ramo + "/"


def grava(nome, d):
    p = os.path.join(AQUI, nome)
    with open(p + ".tmp", "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(p + ".tmp", p)
    print(nome, os.path.getsize(p) // 1024, "kB")


def satelite():
    c = baixar(base("dados-chuva") + "chuva/mensal.json")
    # abaixo de 30 mm vai com uma casa: no mês seco, arredondar para o mm inteiro muda o SPI
    r = lambda v: [None if x is None else round(x) if x >= 30 or round(x, 1) == round(x) else round(x, 1) for x in v]
    p = (c.get("parciais") or [None])[-1]
    grava("satelite.json", {"ini": c["inicio"], "fim": c["fim"], "mun": c["mun"], "v": [r(v) for v in c["v"]],
                            "parcial": p and {"mes": p["mes"], "ate": p["ate"], "v": r(p["v"])}})


def focos():
    b = RAW + "focos/"
    meta, ref = baixar(b + "meta.json"), baixar(b + "ref.json")
    mun = [m[0] if isinstance(m, list) else m for m in meta["municipios"]]
    d0 = dt.date.fromisoformat(ref["d0"])
    fim = d0 + dt.timedelta(days=max(x[0] for x in ref["linhas"]))
    if meta.get("hoje_utc"):   # dias sem foco nenhum também contam: a série vai até ontem (ou até o último foco, se for de hoje)
        fim = max(fim, dt.date.fromisoformat(meta["hoje_utc"]) - dt.timedelta(days=1))
    n = (fim.year - d0.year) * 12 + fim.month - d0.month + 1
    v = [[0] * n for _ in mun]
    rec = collections.Counter()
    for dia, m, _bio, q in ref["linhas"]:
        d = d0 + dt.timedelta(days=dia)
        v[m][(d.year - d0.year) * 12 + d.month - d0.month] += q
        if (fim - d).days < 60:
            rec[((fim - d).days, m)] += q
    grava("focos.json", {"ini": ref["d0"][:7], "fim": fim.isoformat(), "mun": mun, "v": v,
                         "dias": [[a, m, q] for (a, m), q in sorted(rec.items())]})       # [dias antes do fim, município, focos]


def ceurh():
    j = baixar(base("dados-ceurh") + "ceurh/usuarios.json")
    c, dic, hoje = j["colunas"], j["dic"], int(dt.date.today().strftime("%Y%m%d"))
    fora = {i for i, x in enumerate(dic["si"]) if x in ("Inválido", "Indeferido", "Não Outorgável")}

    def conta(col, nomes):
        out = {}
        for i in range(j["n"]):
            if c["si"][i] in fora or c[col][i] is None:
                continue
            r = out.setdefault(nomes[c[col][i]], {"n": 0, "sub": 0, "ana": 0, "dis": 0, "ven": 0, "fi": collections.Counter()})
            r["n"] += 1
            r["sub"] += c["c"][i] == "sub"
            r["ana"] += dic["or"][c["or"][i]] == "ANA" if c["or"][i] is not None else 0
            r["dis"] += dic["si"][c["si"][i]] == "Uso Insignificante" if c["si"][i] is not None else 0
            r["ven"] += bool(c["df"][i]) and c["df"][i] < hoje and dic["si"][c["si"][i]] != "Validade outorga prorrogada"
            if c["fi"][i] is not None:
                r["fi"][c["fi"][i]] += 1
        return {k: ({"n": r["n"]} if r["n"] < MINIMO else dict(r, fi=[[a, b] for a, b in r["fi"].most_common(8)])) for k, r in out.items()}

    # total do estado contado registro a registro: a soma dos municípios perde o detalhe dos que têm menos de 5
    c["ba"] = [0] * j["n"]
    grava("ceurh.json", {"data": j.get("data_ref"), "fi": dic["fi"], "mun": conta("m", dic["m"]), "rpga": conta("rp", dic["rp"]), "ba": conta("ba", ["ba"])["ba"]})


if __name__ == "__main__":
    erros = []
    for f in (satelite, focos, ceurh):
        try:
            f()
        except Exception as e:  # noqa
            erros.append(f.__name__)
            print("aviso: %s ficou de fora (%s: %s)" % (f.__name__, type(e).__name__, e), file=sys.stderr)
            nome = f.__name__ + ".json"
            try:        # mantém a versão publicada antes
                with open(os.path.join(AQUI, nome), "w", encoding="utf-8") as g:
                    json.dump(baixar(base("dados-municipio") + "perguntas/" + nome), g, ensure_ascii=False, separators=(",", ":"))
            except Exception as x:  # noqa
                print("aviso: nem a versão anterior de", nome, x, file=sys.stderr)
    if len(erros) == 3:
        sys.exit(1)
