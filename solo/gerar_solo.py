"""Umidade do solo e água subterrânea (NASA GRACE-FO) -> solo/atual.json e solo/serie.json (ramo dados-solo)

Fonte: "GRACE-based drought indicators", NASA GSFC, distribuído pela Universidade de Nebraska (nasagrace.unl.edu/globaldata).
Modelo Catchment que assimila a gravidade medida pelos satélites GRACE e GRACE-FO. Um arquivo por semana (segunda-feira), 0,25°,
com o percentil (0 a 100) da água subterrânea, da umidade na zona das raízes (0 a 1 m) e da superfície (0 a 2 cm).
Média por município ponderada pela área (solo/pesos.json); célula sem dado fica de fora.
Na primeira rodada busca também o passado: toda semana dos últimos 2 anos e a última de cada mês desde 2011.
Uso: python solo/gerar_solo.py   (na raiz do repositório; precisa de numpy e netCDF4)
"""
import datetime
import json
import os
import re
import sys
import time
import urllib.request

import netCDF4
import numpy as np

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = "https://raw.githubusercontent.com/%s/" % os.environ.get("GITHUB_REPOSITORY", "aldirioalmeida-cpu/previsao-municipios-ba")
FONTE = "https://nasagrace.unl.edu/globaldata/"
VARS = {"sub": "gws_inst", "raiz": "rtzsm_inst", "sup": "sfsm_inst"}
INI_MENSAL, SEMANAS = "20110101", 104
LIMITE = float(os.environ.get("SOLO_MINUTOS", "40")) * 60      # tempo máximo buscando o passado; o que faltar fica para a próxima rodada
MAX = int(os.environ.get("SOLO_MAX", "9999"))
BA = datetime.timezone(datetime.timedelta(hours=-3))


def baixa(url, tent=3):
    for i in range(tent):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "inema-clima"}), timeout=120) as r:
                return r.read()
        except Exception as e:
            if i == tent - 1:
                raise
            print("  nova tentativa:", e, file=sys.stderr)
            time.sleep(10 * (i + 1))


def anterior():
    try:
        c = json.loads(baixa(RAW + "dados-solo/info.json"))["commit"]
        return json.loads(baixa(RAW + c + "/solo/serie.json"))
    except Exception as e:
        print("sem série anterior:", e)
        return None


def le(dia):
    """{variável: [percentil por município]} de uma semana"""
    pasta = baixa(FONTE + dia + "/").decode("utf-8", "ignore")
    m = re.search(r"GRACEDADM_CLSM025_GL_7D[\w.]*\.nc4?(?=[\"<])", pasta)
    if not m:
        raise LookupError("sem NetCDF em " + dia)
    d = netCDF4.Dataset("g.nc", memory=baixa(FONTE + dia + "/" + m.group(0)))
    try:
        if abs(float(d["lat"][0]) + 59.875) > 1e-3 or abs(float(d["lon"][0]) + 179.875) > 1e-3 or d["lat"].size != 600:
            raise RuntimeError("grade diferente em " + dia)
        # a semana é a da pasta (segunda-feira); o "time" do arquivo marca o fim desse dia (00h do seguinte)
        data = datetime.date(int(dia[:4]), int(dia[4:6]), int(dia[6:]))
        t = datetime.date(2003, 2, 2) + datetime.timedelta(days=int(round(float(d["time"][0]))))
        if abs((t - data).days) > 1:
            raise LookupError("a pasta %s repete o arquivo de %s" % (dia, t))
        campos = {k: np.ma.filled(d[v][0].astype(float), np.nan) for k, v in VARS.items()}
    finally:
        d.close()
    out = {}
    for k, g in campos.items():
        g = np.where((g < 0) | (g > 100), np.nan, g)
        out[k] = []
        for cel in P["cel"]:
            v = np.array([g[i, j] for i, j, _ in cel]); w = np.array([a for _, _, a in cel])
            ok = ~np.isnan(v)
            out[k].append(round(float((v[ok] * w[ok]).sum() / w[ok].sum()), 1) if w[ok].sum() > .3 * w.sum() else None)
        if sum(x is not None for x in out[k]) < 400:
            raise RuntimeError("%s: municípios demais sem dado em %s" % (k, dia))
    return data.isoformat(), out


P = json.load(open(os.path.join(RAIZ, "solo", "pesos.json"), encoding="utf-8"))


def main():
    t0 = time.time()
    dias = sorted(set(re.findall(r"/globaldata/(20\d{6})/", baixa(FONTE).decode("utf-8", "ignore"))))
    if len(dias) < 1000:
        raise SystemExit("::error::lista de semanas incompleta (%d)" % len(dias))
    s = anterior() or {"pastas": {}}
    tem = s["pastas"]                                                     # pasta -> [data, {var: valores}]
    ultimo_do_mes = {}
    for d in dias:
        ultimo_do_mes[d[:6]] = d
    quer = set(dias[-SEMANAS:]) | {d for d in ultimo_do_mes.values() if d >= INI_MENSAL}
    # semana que saiu da janela de 2 anos e não é a última do mês deixa de ser guardada
    for d in list(tem):
        if d not in quer:
            del tem[d]
    vazias = set(s.get("vazias") or []) & quer                             # semanas em que a NASA não publicou o arquivo (ex.: outubro de 2025)
    falta = sorted(quer - set(tem) - vazias, reverse=True)[:MAX]            # das mais novas para as mais antigas
    if not falta and os.environ.get("GITHUB_EVENT_NAME") == "schedule":
        print("nenhuma semana nova (última:", max(tem), ")")
        return False
    n = erros = 0
    for d in falta:
        if n and time.time() - t0 > LIMITE:
            break
        try:
            tem[d] = list(le(d)); n += 1
        except LookupError as e:
            print("aviso:", e, file=sys.stderr)
            if d < dias[-3]:                                               # as mais recentes ainda podem aparecer
                vazias.add(d)
        except Exception as e:
            erros += 1
            print("aviso: %s: %s" % (d, e), file=sys.stderr)
            if erros > 8:
                raise
    ord_ = sorted(tem)
    agora = datetime.datetime.now(BA).strftime("%Y-%m-%dT%H:%M-03:00")
    area = np.array(P["area"])

    def estado(v):
        v = np.array([np.nan if x is None else x for x in v], float); ok = ~np.isnan(v)
        return round(float((v[ok] * area[ok]).sum() / area[ok].sum()), 1)
    datas = [tem[d][0] for d in ord_]
    base = {"gerado_em": agora, "fonte": "NASA GRACE-FO (assimilação no modelo Catchment, NASA GSFC), distribuído pela Universidade de Nebraska-Lincoln", "mun": P["mun"], "reg": P["reg"], "area": P["area"]}
    u = ord_[-9:]
    atual = dict(base, datas=[tem[d][0] for d in u], v={k: [[tem[d][1][k][i] for d in u] for i in range(len(P["mun"]))] for k in VARS},
                 estado={k: [estado(tem[d][1][k]) for d in u] for k in VARS})
    serie = {"gerado_em": agora, "datas": datas, "estado": {k: [estado(tem[d][1][k]) for d in ord_] for k in VARS}, "vazias": sorted(vazias), "pastas": tem}
    for nome, o in (("atual", atual), ("serie", serie)):
        with open(os.path.join(RAIZ, "solo", nome + ".json"), "w", encoding="utf-8") as f:
            json.dump(o, f, ensure_ascii=False, separators=(",", ":"))
    print("solo: %d semanas novas, %d no total (%s a %s), faltam %d; serie.json %d kB" % (n, len(ord_), datas[0], datas[-1], len(quer) - len(ord_) - len(vazias), os.path.getsize(os.path.join(RAIZ, "solo", "serie.json")) // 1024))
    return True


if __name__ == "__main__":
    mudou = main()
    with open(os.environ.get("GITHUB_OUTPUT", os.devnull), "a") as f:
        f.write("mudou=%s\n" % ("true" if mudou else "false"))
