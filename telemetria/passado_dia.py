"""Resumo por dia do passado das estações celulares (2017 até o robô começar), sem os valores suspeitos e sem chuva.

Lê:    telemetria/passado/hora/<COD>.csv.gz (telemetria/passado_ftp.py) e telemetria/inmet/dia/AAAA.json (vizinhas para comparar)
Grava: telemetria/passado_dia/dia/AAAA.json    mesmo formato de telemetria/clima/dia (clima.CAMPOS_DIA); gera_tempo.py junta os dois
       telemetria/passado_dia/descartes.json   por estação: dias guardados e quantos foram descartados, por motivo

Decisão do INEMA (26/12/2026): valor suspeito é desprezado, não só marcado. O que sai:
  na hora   leitura travada (6 horas ou mais com o mesmo valor; umidade a partir de 97% não conta) e pico isolado
  no dia    sonda falhando (2 horas ou mais sem temperatura e com a umidade fixa em 100%), amplitude impossível, sensor parado, recorde ou pico
            isolado (clima.py), o que as vizinhas não confirmam (gera_tempo.marca) e extremo a mais de 7 °C do que é normal na própria estação
  no mês    sensor que falha em 5 dias ou mais e em um terço dos dias (gera_tempo.cronico) e o que se afastou do próprio normal em relação
            às vizinhas: 3 °C na média, na máxima, na mínima ou na amplitude, ou 15 pontos na umidade (sonda se descalibrando, abrigo aquecendo);
            mês com 1 ou 2 dias, nenhum completo (teste de instalação)
  na série  variável em que sobrou menos de um terço dos dias, e temperatura com média, máxima e mínima todas a mais de 2,5 °C do que a altitude
            explica (T_FORA, conferido em 27/12/2026) ou desconsiderada pelo INEMA (Boquira, 28/12/2026)
As estações de clima_fora.json não são tiradas inteiras: o defeito é recente, e a conferência acima decide dia a dia.
"""
from __future__ import annotations

import collections
import datetime as dt
import gzip
import json
import os
import statistics
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import clima  # noqa: E402
import gera_tempo as gt  # noqa: E402

FIM = "2026-11-25"                             # deste dia em diante vale o que o robô de hora em hora guardou
C = gt.C
T_CAMPOS = ("t_med", "t_max", "hora_t_max", "t_min", "hora_t_min")
U_CAMPOS = ("ur_med", "ur_min", "hora_ur_min")
D_T, D_U = 3, 15                               # afastamento do próprio normal, em relação às vizinhas
D_DIA = 7                                      # o mesmo, para a máxima ou a mínima de um dia
T_FORA = ("PM-PR-07", "PM-PR-05")              # Ipupiara: +2,6 +2,7 +2,9 °C, e a umidade travada desde o começo; Boquira: máximas ~3,5 °C acima das vizinhas


def le_horas(p):
    """{hora: [n_t, t, tx, tn, n_u, u, ux, un]}"""
    f = lambda x: float(x) if x else None
    out = {}
    with gzip.open(p, "rt", encoding="utf-8") as g:
        next(g)
        for l in g:
            v = l.rstrip("\n").split(",")
            out[v[0]] = [int(v[3]), f(v[4]), f(v[5]), f(v[6]), int(v[7]), f(v[8]), f(v[9]), f(v[10])]
    return out


def limpa_horas(H, conta):
    """Tira os dias de sonda falhando, as horas travadas e os picos isolados."""
    falha = collections.Counter(clima.dia_local(k) for k, v in H.items() if v[1] is None and v[5] is not None and v[5] >= 99.5)
    falha = {d for d, n in falha.items() if n >= 2}
    for k, v in H.items():
        if clima.dia_local(k) in falha:
            v[:] = [0, None, None, None, 0, None, None, None]
    conta["dias_sonda"] = len(falha)
    ks = sorted(H)
    qs = [clima.hora(k) for k in ks]
    for i, nome, lim in ((1, "t", 8), (5, "ur", 35)):
        ruim, ini = set(), 0
        for j in range(1, len(ks) + 1):                                      # horas seguidas com o mesmo valor
            igual = j < len(ks) and H[ks[j]][i] is not None and H[ks[j]][i] == H[ks[j - 1]][i] and qs[j] - qs[j - 1] == dt.timedelta(hours=1)
            if not igual:
                if j - ini >= 6 and H[ks[ini]][i] is not None and not (i == 5 and H[ks[ini]][i] >= 97):
                    ruim.update((k, "travada") for k in ks[ini:j])
                ini = j
        for j in range(1, len(ks) - 1):
            a, b, c = H[ks[j - 1]][i], H[ks[j]][i], H[ks[j + 1]][i]
            if None not in (a, b, c) and qs[j + 1] - qs[j - 1] == dt.timedelta(hours=2):
                if (b - a > lim and b - c > lim) or (a - b > lim and c - b > lim):
                    ruim.add((ks[j], "pico"))
        for k, m in ruim:
            conta[f"horas_{nome}_{m}"] += 1
            H[k][i - 1:i + 3] = [0, None, None, None]


def por_dia(H):
    """{AAAA-MM-DD: registro do dia}"""
    dias = {}
    for k, (nt, t, tx, tn, nu, u, ux, un) in H.items():
        if nt or nu:
            dias.setdefault(clima.dia_local(k), {})[k] = [1, (t or 0) * nt, nt, tx, tn, (u or 0) * nu, nu, ux, un, None, None, None]
    out = {}
    for d, rs in dias.items():
        r = clima.Coletor._resume(rs)
        if r and "2017-01-01" <= d <= FIM:
            out[d] = r
    return out


def tira(r, bits):
    if bits & gt.T_BIT:
        for c in T_CAMPOS:
            r[C[c]] = None
        r[C["horas_t"]] = 0
    if bits & gt.U_BIT:
        for c in U_CAMPOS:
            r[C[c]] = None
        r[C["horas_ur"]] = 0
    r[C["suspeito"]] = 0


def tem(r, bit):
    return r[C["t_med" if bit == gt.T_BIT else "ur_med"]] is not None


def aplica(dias, minhas, conta, motivo):
    """Tira o que gera_tempo marcou e soma na conta de cada estação."""
    n = 0
    for k in minhas:
        for r in dias[k].values():
            b = r[C["suspeito"]] & (gt.T_BIT | gt.U_BIT)
            for bit, nome in ((gt.T_BIT, "t"), (gt.U_BIT, "ur")):
                if b & bit and tem(r, bit):
                    conta[k][f"dias_{nome}_{motivo}"] += 1
                    n += 1
            tira(r, b)
    return n


def difere(dias, viz, k, campo, horas):
    """{dia: estação menos a mediana das vizinhas}, só com dias de MIN_H horas ou mais."""
    i, h, out = C[campo], C[horas], {}
    for d, r in dias[k].items():
        if r[i] is not None and r[h] >= gt.MIN_H:
            m = gt.mediana(viz.get(k, ()), lambda q: (lambda y: y[i] if y and y[h] >= gt.MIN_H else None)(dias[q].get(d)))
            if m is not None:
                out[d] = r[i] - m
    return out


def deriva(cad, dias, minhas, conta):
    """Mês em que a diferença para as vizinhas se afastou da diferença normal da estação (mediana de todos os meses); e, na temperatura, o
    dia em que a máxima ou a mínima passou muito do normal."""
    viz = gt.vizinhas(cad, dias)
    for k in minhas:
        for bit, campos, horas, lim, nome in ((gt.T_BIT, ("t_med", "t_max", "t_min"), "horas_t", D_T, "t"), (gt.U_BIT, ("ur_med",), "horas_ur", D_U, "ur")):
            D = {c: difere(dias, viz, k, c, horas) for c in campos}
            if nome == "t":
                D["amplitude"] = {d: x - D["t_min"][d] for d, x in D["t_max"].items() if d in D["t_min"]}
            ruins, normal = set(), {}
            for c, v in D.items():
                mes = collections.defaultdict(list)
                for d, x in v.items():
                    mes[d[:7]].append(x)
                med = {m: statistics.median(x) for m, x in mes.items() if len(x) >= 8}
                if len(med) < 6:
                    continue
                normal[c] = statistics.median(med.values())
                ruins |= {m for m, x in med.items() if abs(x - normal[c]) > lim}
            if campos[0] in normal:
                conta[k][f"normal_{nome}"] = round(normal[campos[0]], 1)
            solto = {d for c, sinal in (("t_max", 1), ("t_min", -1)) if c in normal for d, x in D[c].items() if (x - normal[c]) * sinal > D_DIA}
            for d, r in dias[k].items():
                if tem(r, bit) and (d[:7] in ruins or d in solto):
                    conta[k][f"dias_{nome}_{'deriva' if d[:7] in ruins else 'extremo'}"] += 1
                    tira(r, bit)
            if ruins:
                conta[k][f"meses_{nome}_deriva"] = len(ruins)


def restos(dias, minhas, conta):
    """Mês de teste de instalação, variável que quase não sobrou e temperatura que a altitude não explica."""
    for k in minhas:
        for bit, nome, horas in ((gt.T_BIT, "t", "horas_t"), (gt.U_BIT, "ur", "horas_ur")):
            meses = collections.defaultdict(list)
            for d, r in dias[k].items():
                if tem(r, bit):
                    meses[d[:7]].append(r)
            fica = [r for v in meses.values() for r in v]
            fora = nome == "t" and k in T_FORA or len(fica) * 3 < conta[k][f"dias_lidos_{nome}"]
            for r in fica if fora else [r for v in meses.values() if len(v) <= 2 and max(x[C[horas]] for x in v) < gt.MIN_H for r in v]:
                conta[k][f"dias_{nome}_{'serie' if fora else 'avulso'}"] += 1
                tira(r, bit)


def resto_do_mes(dias, minhas, lidos, conta):
    """Mês em que o sensor falhou em 5 dias ou mais e em um terço dos dias lidos: o que sobrou também sai."""
    for k in minhas:
        for bit, nome in ((gt.T_BIT, "t"), (gt.U_BIT, "ur")):
            bons = collections.Counter(d[:7] for d, r in dias[k].items() if tem(r, bit))
            for m, n in lidos[k, bit].items():
                if bons[m] and n - bons[m] >= 5 and (n - bons[m]) * 3 >= n:
                    conta[k][f"dias_{nome}_mes"] += bons[m]
                    for d, r in dias[k].items():
                        if d[:7] == m:
                            tira(r, bit)


def main():
    pasta = os.path.join(AQUI, "passado", "hora")
    cad, extra = gt.cadastro(), gt.le("passado_estacoes.json").get("estacoes", {})      # estações desativadas, fora do cadastro da rede
    for k, e in extra.items():
        cad.setdefault(k, {"rede": "INEMA", **e})
    conta, meu = {}, {}
    for a in sorted(os.listdir(pasta)):
        k = a[:-len(".csv.gz")]
        conta[k] = collections.Counter()
        H = le_horas(os.path.join(pasta, a))
        limpa_horas(H, conta[k])
        meu[k] = por_dia(H)
        conta[k]["dias_lidos_t"] = sum(tem(r, gt.T_BIT) for r in meu[k].values())
        conta[k]["dias_lidos_ur"] = sum(tem(r, gt.U_BIT) for r in meu[k].values())
    ref = {k: {d: r for d, r in ds.items() if "2017-01-01" <= d <= FIM} for k, ds in gt.dias_auto("inmet").items()}
    if len(ref) < 20:
        sys.exit("passado_dia: faltam os dados do INMET para comparar; nada foi gravado")
    dias, minhas = {**ref, **meu}, [k for k in meu if meu[k]]
    lidos = {(k, b): collections.Counter(d[:7] for d, r in meu[k].items() if tem(r, b)) for k in minhas for b in (gt.T_BIT, gt.U_BIT)}
    aplica(dias, minhas, conta, "sensor")                                    # o que clima.py já marca sozinho
    for _ in range(3):                                                       # de novo: sem os ruins, a mediana das vizinhas melhora
        gt.marca(cad, dias)
        a = aplica(dias, minhas, conta, "vizinhas")
        for r in (r for k in ref for r in ref[k].values() if r[C["suspeito"]] & 3):
            tira(r, r[C["suspeito"]])
        if not a:
            break
    resto_do_mes(dias, minhas, lidos, conta)
    deriva(cad, dias, minhas, conta)
    restos(dias, minhas, conta)
    grava(meu, conta, cad)


def grava(meu, conta, cad):
    saida = os.path.join(AQUI, "passado_dia")
    os.makedirs(os.path.join(saida, "dia"), exist_ok=True)
    anos = {}
    for k, ds in meu.items():
        for d, r in sorted(ds.items()):
            if tem(r, gt.T_BIT) or tem(r, gt.U_BIT):
                anos.setdefault(d[:4], {}).setdefault(k, {})[d[5:]] = r
        conta[k]["dias_t"] = sum(tem(r, gt.T_BIT) for r in ds.values())
        conta[k]["dias_ur"] = sum(tem(r, gt.U_BIT) for r in ds.values())
    for a, est in anos.items():
        clima.Coletor._grava(os.path.join(saida, "dia", a + ".json"), {"campos": clima.CAMPOS_DIA, "est": est})
    clima.Coletor._grava(os.path.join(saida, "descartes.json"), {k: dict(v) for k, v in sorted(conta.items())})
    print(f"{'estação':10s} {'T lidos':>8s} {'T ficam':>8s} {'UR lidos':>8s} {'UR ficam':>8s}  descartes")
    for k, v in sorted(conta.items()):
        if v["dias_lidos_t"] or v["dias_lidos_ur"]:
            print(f"{k:10s} {v['dias_lidos_t']:8d} {v['dias_t']:8d} {v['dias_lidos_ur']:8d} {v['dias_ur']:8d} {'' if k in cad else ' SEM COORDENADA'} "
                  + " ".join(f"{a}={b}" for a, b in v.items() if a not in ("dias_lidos_t", "dias_lidos_ur", "dias_t", "dias_ur")))


if __name__ == "__main__":
    main()
