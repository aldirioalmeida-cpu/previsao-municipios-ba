"""
Previsão de máxima e mínima da tabela de temperaturas do Uso interno (temperatura.json), nos 417 municípios.

  mínima = média do ECMWF (9 km) com o ICON, na sede do município;
  máxima = a mesma média + um ajuste ÚNICO para o estado inteiro (não corrige cidade por cidade).

Os dois modelos deixam a máxima abaixo do medido em quase toda a Bahia. O ajuste é o erro médio dos últimos 30 dias, com sinal
trocado, nas cidades que têm estação INMET ou INEMA a até 12 km da sede (média entre as cidades). É refeito a cada rodada, então
acompanha a época do ano. Teste de 21/11 a 28/12/2026, em 51 cidades: acerto até 1 °C de 23% (só ECMWF) para 59% na máxima e de
60% para 64% na mínima.

Se faltar um dos modelos num dia, usa só o outro, com o ajuste próprio dele. Sem estações suficientes, mantém o último ajuste
(até 15 dias); depois disso não gera o arquivo, e a tabela volta para o ECMWF do previsao.json.

temperatura_acomp.json guarda, nas cidades com estação, o que foi previsto na véspera pelos dois métodos, para medir o acerto.
Não altera previsao.json nem as páginas públicas. Só usa a biblioteca padrão. Uso: python temperatura/gerar_temperatura.py
"""
import csv, datetime as dt, json, math, os, sys, time, urllib.parse, urllib.request

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SAIDA, ACOMP = os.path.join(RAIZ, "temperatura.json"), os.path.join(RAIZ, "temperatura_acomp.json")
API = "https://api.open-meteo.com/v1/forecast"
CDN = "https://raw.githubusercontent.com/aldirioalmeida-cpu/previsao-municipios-ba/"
EC, IC = "ecmwf_ifs", "icon_seamless"
DIAS, JANELA, KM = 7, 30, 12
MIN_DIAS, MIN_CIDADES, LIMITE = 5, 20, (-2.0, 4.0)
FUSO = dt.timezone(dt.timedelta(hours=-3))


def baixa(url, tentativas=4):
    for i in range(tentativas):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "previsao-municipios-ba/1.0"}), timeout=90) as r:
                return json.load(r)
        except Exception as e:  # noqa: BLE001
            print(f"  erro ({e}); tentativa {i + 1}", file=sys.stderr)
            if i + 1 < tentativas:
                time.sleep(15 * (i + 1))
    raise RuntimeError("sem resposta: " + url.split("?")[0])


def modelos(pontos, **periodo):
    """{nome: {(modelo, 'max'|'min'): {data: valor}}}"""
    r = {}
    for i in range(0, len(pontos), 100):
        lote = pontos[i:i + 100]
        q = dict(latitude=",".join(str(p[1]) for p in lote), longitude=",".join(str(p[2]) for p in lote), timezone="America/Bahia",
                 daily="temperature_2m_max,temperature_2m_min", models=f"{EC},{IC}", **periodo)
        x = baixa(API + "?" + urllib.parse.urlencode(q, safe=","))
        x = x if isinstance(x, list) else [x]
        if len(x) != len(lote):
            raise RuntimeError(f"esperava {len(lote)} pontos, recebi {len(x)}")
        for p, y in zip(lote, x):
            d = y["daily"]
            r[p[0]] = {(m, c): dict(zip(d["time"], d.get(f"temperature_2m_{c}_{m}") or [])) for m in (EC, IC) for c in ("max", "min")}
        time.sleep(20)          # limite por minuto do Open-Meteo
    return r


def dentro(lo, la, aneis):
    d = False
    for a in aneis:
        j = len(a) - 1
        for i in range(len(a)):
            if (a[i][1] > la) != (a[j][1] > la) and lo < (a[j][0] - a[i][0]) * (la - a[i][1]) / (a[j][1] - a[i][1]) + a[i][0]:
                d = not d
            j = i
    return d


def cidades_com_estacao(cad, sedes):
    """{município: estação INMET/INEMA mais perto da sede, dentro do município e a até 12 km}, sem os sensores de temperatura desconsiderados"""
    fora = json.load(open(os.path.join(RAIZ, "telemetria", "clima_fora.json"), encoding="utf-8"))["estacoes"]
    malha = {f["n"]: f["g"] for f in json.load(open(os.path.join(RAIZ, "comum", "municipios.json"), encoding="utf-8"))["f"]}
    r = {}
    for k, e in cad.items():
        if e.get("rede") not in ("INMET", "INEMA") or any(s in ("temp", "temp_umid") for s in fora.get(k, {}).get("sensores", [])):
            continue
        for n, (la, lo) in sedes.items():
            km = math.hypot((e["lat"] - la) * 111, (e["lon"] - lo) * 108)
            if km <= KM and n in malha and dentro(e["lon"], e["lat"], malha[n]):
                r.setdefault(n, []).append((km, k))
    return {n: [k for _, k in sorted(v)] for n, v in r.items()}


def observado(commit, dias):
    """{estação: {data: máxima}} dos arquivos mensais do ramo dados-tempo"""
    r = {}
    for mes in sorted({d[:7] for d in dias}):
        for k, v in baixa(f"{CDN}{commit}/telemetria/tempo/dia/{mes}.json")["est"].items():
            for i, x in enumerate(v.get("tx") or []):
                d = f"{mes}-{i + 1:02d}"
                if x is not None and d in dias:
                    r.setdefault(k, {})[d] = x
    return r


def junta(m, c, d):
    """(valor, quais modelos): média dos dois, ou o que houver"""
    a, b = m[(EC, c)].get(d), m[(IC, c)].get(d)
    if a is not None and b is not None:
        return (a + b) / 2, "dois"
    return (a, "ecmwf") if a is not None else (b, "icon") if b is not None else (None, None)


def calcula_ajuste(prev, obs, est, dias):
    """ajuste do estado para a média dos dois modelos e para cada um sozinho"""
    aj, cid = {}, 0
    for tipo in ("dois", "ecmwf", "icon"):
        er = []
        for n, ks in est.items():
            for k in ks:                       # a mais perto da sede que tenha dias suficientes
                e = []
                for d in dias:
                    o = obs.get(k, {}).get(d)
                    a, b = prev[n][(EC, "max")].get(d), prev[n][(IC, "max")].get(d)
                    p = a if tipo == "ecmwf" else b if tipo == "icon" else (a + b) / 2 if a is not None and b is not None else None
                    if o is not None and p is not None:
                        e.append(p - o)
                if len(e) >= MIN_DIAS:
                    er.append(sum(e) / len(e)); break
        if len(er) < MIN_CIDADES:
            raise RuntimeError(f"só {len(er)} cidades com estação para o ajuste ({tipo})")
        aj[tipo] = round(max(LIMITE[0], min(LIMITE[1], -sum(er) / len(er))), 2)
        if tipo == "dois":
            cid = len(er)
    return aj, cid


def le(p):
    try:
        with open(p, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def grava(p, d):
    with open(p + ".tmp", "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(p + ".tmp", p)


def main():
    agora = dt.datetime.now(FUSO); hoje = agora.date()
    with open(os.path.join(RAIZ, "dados", "municipios_ba.csv"), encoding="utf-8") as f:
        mun = [(r["nome"], float(r["latitude"]), float(r["longitude"])) for r in csv.DictReader(f)]
    dias = [(hoje - dt.timedelta(i)).isoformat() for i in range(JANELA, 0, -1)]
    est = {}
    try:
        commit = baixa(CDN + "dados-tempo/info.json")["commit"]
        est = cidades_com_estacao(baixa(f"{CDN}{commit}/telemetria/tempo/agora.json")["cad"], {n: (la, lo) for n, la, lo in mun})
        passado = modelos([p for p in mun if p[0] in est], start_date=dias[0], end_date=dias[-1])
        aj, n = calcula_ajuste(passado, observado(commit, set(dias)), est, dias)
        ajuste = {**aj, "de": dias[0], "ate": dias[-1], "cidades": n}
    except Exception as e:  # noqa: BLE001
        ajuste = le(SAIDA).get("ajuste") or {}
        if not ajuste.get("ate") or (hoje - dt.date.fromisoformat(ajuste["ate"])).days > 15:
            raise
        print(f"::warning::ajuste não refeito ({e}); mantido o de {ajuste['ate']}")
    print(f"ajuste da máxima: {ajuste['dois']:+.2f} °C ({ajuste['cidades']} cidades, {ajuste['de']} a {ajuste['ate']}); só ECMWF {ajuste['ecmwf']:+.2f}, só ICON {ajuste['icon']:+.2f}")

    prev = modelos(mun, forecast_days=DIAS)
    datas = [(hoje + dt.timedelta(i)).isoformat() for i in range(DIAS)]
    saida, um_so, ec = {}, {}, {}
    for nome, *_ in mun:
        m, li = prev[nome], {"min": [], "max": []}
        for d in datas:
            mn, _ = junta(m, "min", d); mx, tipo = junta(m, "max", d)
            mx = None if mx is None else mx + ajuste[tipo]
            if tipo in ("ecmwf", "icon"):
                um_so[d] = tipo
            li["min"].append(None if mn is None else round(mn)); li["max"].append(None if mx is None else round(mx))
        saida[nome] = li
        ec[nome] = m
    ruins = [n for n, v in saida.items() if None in v["max"][:3] or None in v["min"][:3]]
    if len(saida) != len(mun) or len(ruins) > 5:
        raise RuntimeError(f"previsão incompleta: {len(ruins)} municípios sem temperatura")
    grava(SAIDA, {"gerado_em": agora.isoformat(timespec="minutes"), "modelo": "Média do ECMWF com o ICON, na sede", "ajuste": ajuste,
                  "um_modelo": um_so, "datas": datas, "municipios": saida})

    # acompanhamento: previsto na véspera (última rodada do dia) nas cidades com estação: [mín, máx, mín só ECMWF, máx só ECMWF]
    ac = le(ACOMP) or {"campos": ["min", "max", "min_ecmwf", "max_ecmwf"], "dias": {}}
    if est:
        r = lambda x: None if x is None else round(x)  # noqa: E731
        ac["dias"][datas[1]] = {"ajuste": ajuste["dois"], "est": {n: [saida[n]["min"][1], saida[n]["max"][1], r(ec[n][(EC, "min")].get(datas[1])), r(ec[n][(EC, "max")].get(datas[1]))] for n in sorted(est)}}
        ac["dias"] = {d: ac["dias"][d] for d in sorted(ac["dias"])[-400:]}
        ac["estacoes"] = {n: est[n][0] for n in sorted(est)}
        grava(ACOMP, ac)
    print(f"OK: temperatura.json, {len(saida)} municípios, {datas[0]} a {datas[-1]}" + (f"; dias com um modelo só: {um_so}" if um_so else ""))


if __name__ == "__main__":
    main()
